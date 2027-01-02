// Quick portraits: one body alone before the sky, everything else left out. usage: node tools/studio.cjs <dist> <out.png> <view> [view ...]
// A view is kind,angle,height,distance,fov[,pose][,clock]: kind 0 Vane 1 Bastion 2 Sera 3 Kael 4 golem; angle 0 faces them, 90 their left side, 180 the back; pose 0 stands, 1 cheers, 2 slumps.
// SIZE=560 sets the size of each picture; all views are laid side by side, four to a row.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [root, out, ...views] = process.argv.slice(2), S = +(process.env.SIZE || 560);
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('html') ? 'text/html' : 'application/wasm' }); s.end(d); }); }).listen(0);
(async () => {
  const t0 = Date.now(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: S, height: S } });
  p.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log(t.slice(0, 1500)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript(() => { window.VM_KEEP = 1; });
  await p.goto(`http://localhost:${srv.address().port}/?mute`); await p.waitForFunction('window.vmReady', null, { timeout: 120000 });
  const pics = [];
  for (const v of views) {
    const a = v.split(',').map(Number); while (a.length < 7) a.push(a.length === 6 ? 3 : 0);
    await p.evaluate((a) => { const q = vm.e.blood_alloc(64, 16) >>> 0, f = new Float32Array(vm.e.memory.buffer, q, 16); f.fill(0); f.set(a); vm.e.vm_debug(vm.h, q, 16); vm.e.blood_free(q, 64);
      const d = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']; const P = WebGL2RenderingContext.prototype, G = vm.gl; let vw = 0, vh = 0; G.viewport = (x, y, w, h) => { vw = w; vh = h; P.viewport.call(G, x, y, w, h); }; let i = 0; for (const k of d) G[k] = (...a) => { if (vw === vh * 4 && vh > 300 || i > 17 && vw === 128 && vh === 128) P[k].apply(G, a); }; for (; i < 30; i++) vm.frame(1 / 60); for (const k of [...d, 'viewport']) delete G[k]; }, [18, ...a]);
    for (let i = 0; i < 10; i++) await p.evaluate(() => vm.frame(1 / 240));
    pics.push((await p.screenshot({ type: 'png' })).toString('base64'));
  }
  const n = Math.min(pics.length, 4), q = await b.newPage({ viewport: { width: S * n, height: S * Math.ceil(pics.length / n) } });
  await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap">${pics.map((x) => `<img width=${S} height=${S} src="data:image/png;base64,${x}">`).join('')}`);
  await q.screenshot({ path: out }); console.log('wrote', out, Date.now() - t0, 'ms'); await b.close(); srv.close();
})();
