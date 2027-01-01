// shot.cjs for the interface: {"quick":n} runs n frames without drawing them, {"ui":n} draws only the interface over the last full picture, TOUCH=1 makes the browser a phone. usage: node tools/shot_ui.cjs <dist> <script.json> [width height]
// The script is a list: {"call":[numbers for vm_debug]}, {"run":seconds} frames at 1/60 unseen by you, {"frames":n}, {"shot":"path.png"},
// {"peek":i}, {"key":"KeyW"} / {"up":"KeyW"}, {"press":"Space"}, {"click":[x01,y01]}, {"eval":"js"}. Software rendering: about a second or two a frame, so keep sizes small.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [root, script, W = 960, H = 540] = process.argv.slice(2);
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': f.endsWith('html') ? 'text/html' : f.endsWith('wasm') ? 'application/wasm' : 'application/octet-stream' }); s.end(d); }); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H }, ...(process.env.TOUCH ? { deviceScaleFactor: +process.env.TOUCH, hasTouch: true, isMobile: true } : {}) }); let bad = 0;
  p.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) { console.log(t.slice(0, 1500)); if (m.type() === 'error') bad = 1; } }); p.on('pageerror', (e) => { bad = 1; console.log('ERR', e.message); });
  await p.addInitScript(() => { window.VM_KEEP = 1; window.VM_DRAW = 2;
    // VM_DRAW 2 draws everything, 1 the last copy to the screen and the interface, 0 nothing.
    const G = WebGL2RenderingContext.prototype, src = G.shaderSource, att = G.attachShader, use = G.useProgram; let light = false;
    G.shaderSource = function (o, t) { o.light = /vec3 frost\(|vec2\(-1,1\)\*p/.test(t); return src.call(this, o, t); }; G.attachShader = function (p, o) { p.light = p.light || o.light; return att.call(this, p, o); };
    G.useProgram = function (p) { light = p && p.light; return use.call(this, p); };
    for (const n of ['drawArraysInstanced', 'drawElementsInstanced']) { const f = G[n]; G[n] = function (...a) { if (VM_DRAW === 2 || VM_DRAW === 1 && light) return f.apply(this, a); }; }
  }); const t0 = Date.now();
  await p.goto(`http://localhost:${srv.address().port}/?mute${process.env.TOUCH ? '&touch' : ''}`); await p.waitForFunction('window.vmReady', null, { timeout: 240000 }); console.log('loaded in', Date.now() - t0, 'ms');
  const call = (a) => p.evaluate((a) => { const q = vm.e.blood_alloc(64, 16) >>> 0, f = new Float32Array(vm.e.memory.buffer, q, 16); f.fill(0); f.set(a); vm.e.vm_debug(vm.h, q, 16); vm.e.blood_free(q, 64); }, a);
  for (const s of JSON.parse(fs.readFileSync(script, 'utf8'))) {
    if (s.call) await call(s.call);
    if (s.run) await call([3, s.run]);
    if (s.frames) for (let i = 0; i < s.frames; i++) await p.evaluate(() => { vm.frame(1 / 60); vm.gl.finish(); });
    for (const [n, d] of [[s.quick, 0], [s.ui, 1]]) if (n) await p.evaluate(([n, d]) => { VM_DRAW = d; for (let i = 0; i < n; i++) vm.frame(1 / 60); vm.gl.finish(); VM_DRAW = 2; }, [n, d]);
    if (process.env.SLOW) console.log(JSON.stringify(s), Date.now() - t0);
    if (s.move) await p.mouse.move(s.move[0] * W, s.move[1] * H);
    if (s.key) await p.evaluate((k) => { vm.keys.add(k); }, s.key); if (s.up) await p.evaluate((k) => vm.keys.delete(k), s.up); if (s.press) await p.evaluate((k) => vm.pressed.add(k), s.press);
    if (s.click) await (process.env.TOUCH ? p.touchscreen.tap(s.click[0] * W, s.click[1] * H) : p.mouse.click(s.click[0] * W, s.click[1] * H));
    if (s.eval) console.log(JSON.stringify(await p.evaluate(s.eval)));
    if (s.peek !== undefined) console.log('peek', s.peek, await p.evaluate((i) => { const q = vm.e.blood_alloc(64, 16) >>> 0; vm.e.vm_peek(vm.h, i, q, 16); return [...new Float32Array(vm.e.memory.buffer, q, 16)].map((x) => +x.toFixed(2)).join(' '); }, s.peek));
    if (s.shot) { fs.writeFileSync(s.shot, Buffer.from((await p.evaluate(() => vm.canvas.toDataURL('image/png'))).split(',')[1], 'base64')); console.log('wrote', s.shot); }
  }
  console.log('total', Date.now() - t0, 'ms'); await b.close(); srv.close(); process.exit(bad);
})().catch((e) => { console.log(String(e).slice(0, 2000)); process.exit(1); });
