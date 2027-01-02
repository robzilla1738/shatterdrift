// Keeps the page open and takes commands by HTTP: POST js, evaluated in node with `p` (page) and helpers.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [root, W = 800, H = 450, port = 7711] = process.argv.slice(2);
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': f.endsWith('html') ? 'text/html' : f.endsWith('wasm') ? 'application/wasm' : 'application/octet-stream' }); s.end(d); }); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H } }); const log = [];
  p.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) log.push(t.slice(0, 800)); }); p.on('pageerror', (e) => log.push('ERR ' + e.message));
  await p.addInitScript(() => { window.VM_KEEP = 1; window.VM_DRAW = 2; const G = WebGL2RenderingContext.prototype; for (const n of ['drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer', 'clear', 'generateMipmap', 'copyTexSubImage2D', 'invalidateFramebuffer', 'uniform4fv', 'useProgram', 'bindTexture', 'bindFramebuffer']) { const f = G[n]; G[n] = function (...a) { if (VM_DRAW || !window.vmReady) return f.apply(this, a); }; }
    const bd = G.bufferData; G.bufferData = function (...a) { if (VM_DRAW || !window.vmReady) return bd.apply(this, a); }; });
  await p.goto(`http://localhost:${srv.address().port}/?mute&seed=${process.env.SEED || 7}`); await p.waitForFunction('window.vmReady', null, { timeout: 240000 });
  await p.evaluate(fs.readFileSync(path.join(__dirname, 'hands.js'), 'utf8'));
  const shot = async (f, n = 2) => { const d = await p.evaluate((n) => { VM_DRAW = 2; for (let i = 0; i < n; i++) { hands(); vm.frame(1 / 60); } vm.gl.finish(); const d = vm.canvas.toDataURL('image/png'); VM_DRAW = 0; return d; }, n); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); return f; };
  const AsyncF = Object.getPrototypeOf(async function () {}).constructor;
  http.createServer((q, s) => { let t = ''; q.on('data', (d) => t += d); q.on('end', async () => { let r; try { if (t === 'quit') { s.end('bye'); await b.close(); process.exit(0); } r = await new AsyncF('p', 'shot', 'fs', t)(p, shot, fs); } catch (e) { r = 'ERR ' + String(e.stack || e).slice(0, 1500); } s.end((log.splice(0).join('\n') + '\n' + (typeof r === 'string' ? r : JSON.stringify(r))).trim() + '\n'); }); }).listen(+port, () => console.log('ready'));
  setTimeout(() => { b.close(); process.exit(0); }, 50 * 60000);
})().catch((e) => { console.log(String(e).slice(0, 2000)); process.exit(1); });
