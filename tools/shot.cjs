// Looks at the built game without a screen. usage: node tools/shot.cjs <dist> <script.json> [width height]
// The script is a list: {"call":[numbers for vm_debug]}, {"run":seconds} frames at 1/60 unseen by you, {"frames":n}, {"shot":"path.png"},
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
