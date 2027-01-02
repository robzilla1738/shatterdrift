// Looks at the built game without a screen. usage: node tools/shot.cjs <dist> <script.json> [width height]
// The script is a list: {"call":[numbers for vm_debug]}, {"run":seconds} frames at 1/60 unseen by you, {"frames":n}, {"shot":"path.png"},
// {"warm":n} n thirtieths of a second with nothing drawn but the horizon: quick, use it to get past fades, then {"frames":4} before a shot. {"line":[0,1,2],"cam":[dist,height,look,fov]} stands
// fighters side by side at your spawn with a camera in front. vm_debug 8,1 hides the interface; 9,1 before a start lets a bot play you through your own camera.
// {"peek":i}, {"key":"KeyW"} / {"up":"KeyW"}, {"press":"Space"}, {"click":[x01,y01]}, {"eval":"js"}. Software rendering: about a second or two a frame, so keep sizes small.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [root, script, W = 960, H = 540] = process.argv.slice(2);
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': f.endsWith('html') ? 'text/html' : f.endsWith('wasm') ? 'application/wasm' : 'application/octet-stream' }); s.end(d); }); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H } }); let bad = 0;
  p.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) { console.log(t.slice(0, 1500)); if (m.type() === 'error') bad = 1; } }); p.on('pageerror', (e) => { bad = 1; console.log('ERR', e.message); });
  await p.addInitScript(() => { window.VM_KEEP = 1; }); const t0 = Date.now();
  await p.goto(`http://localhost:${srv.address().port}/?mute`); await p.waitForFunction('window.vmReady', null, { timeout: 240000 }); console.log('loaded in', Date.now() - t0, 'ms');
  const call = (a) => p.evaluate((a) => { const q = vm.e.blood_alloc(64, 16) >>> 0, f = new Float32Array(vm.e.memory.buffer, q, 16); f.fill(0); f.set(a); vm.e.vm_debug(vm.h, q, 16); vm.e.blood_free(q, 64); }, a);
  for (const s of JSON.parse(fs.readFileSync(script, 'utf8'))) {
    if (s.warm) await p.evaluate((n) => { const d = ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']; const P = WebGL2RenderingContext.prototype, G = vm.gl; let vw = 0, vh = 0; G.viewport = (x, y, w, h) => { vw = w; vh = h; P.viewport.call(G, x, y, w, h); }; let i = 0; n *= 2; for (const k of d) G[k] = (...a) => { if (vw === vh * 4 && vh > 300 || i > n - 13 && vw === 128 && vh === 128) P[k].apply(G, a); }; for (; i < n; i++) vm.frame(1 / 60); for (const k of [...d, 'viewport']) delete G[k]; }, s.warm); if (s.line) { const q = await p.evaluate(() => { const q = vm.e.blood_alloc(64, 16) >>> 0; vm.e.vm_peek(vm.h, 0, q, 16); return [...new Float32Array(vm.e.memory.buffer, q, 3)]; }); const l = Math.hypot(q[0], q[2]), d = [-q[0] / l, -q[2] / l], y = Math.atan2(d[0], d[1]); for (let i = 0; i < s.line.length; i++) { const k = (i - (s.line.length - 1) / 2) * 1.9; await call([5, s.line[i], q[0] - d[1] * k, q[1], q[2] + d[0] * k, y]); } const c = s.cam; await call([0, q[0] + d[0] * c[0], q[1] + c[1], q[2] + d[1] * c[0], q[0], q[1] + c[2], q[2], c[3]]); }
    if (s.call) await call(s.call);
    if (s.run) await call([3, s.run]);
    if (s.frames) for (let i = 0; i < s.frames; i++) await p.evaluate(() => { vm.frame(1 / 60); vm.gl.finish(); });
    if (s.key) await p.evaluate((k) => { vm.keys.add(k); }, s.key); if (s.up) await p.evaluate((k) => vm.keys.delete(k), s.up); if (s.press) await p.evaluate((k) => vm.pressed.add(k), s.press);
    if (s.click) await p.mouse.click(s.click[0] * W, s.click[1] * H);
    if (s.eval) console.log(JSON.stringify(await p.evaluate(s.eval)));
    if (s.peek !== undefined) console.log('peek', s.peek, await p.evaluate((i) => { const q = vm.e.blood_alloc(64, 16) >>> 0; vm.e.vm_peek(vm.h, i, q, 16); return [...new Float32Array(vm.e.memory.buffer, q, 16)].map((x) => +x.toFixed(2)).join(' '); }, s.peek));
    if (s.shot) { await p.screenshot({ path: s.shot }); console.log('wrote', s.shot); }
  }
  console.log('total', Date.now() - t0, 'ms'); await b.close(); srv.close(); process.exit(bad);
})().catch((e) => { console.log(String(e).slice(0, 2000)); process.exit(1); });
