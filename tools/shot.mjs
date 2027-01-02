// Pictures of the running game. usage: node tools/shot.mjs <out.png> [query] [WxH] [steps] [js to run first]
// Serves dist/ itself (build first). Steps = frames of 1/60 s through window.step before the picture. GL=1 tests the WebGL2 fallback. RAW=1 waits for real time instead of stepping. TOUCH=1 is a phone.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')
const [out, query = '', size = '960x540', steps = '3', js = ''] = process.argv.slice(2), [W, H] = size.split('x').map(Number), root = process.env.DIST || 'dist'
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webm': 'audio/webm', '.json': 'application/json', '.woff2': 'font/woff2' }
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); s.end(d) }) }).listen(0)
const gpu = process.env.GL ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--disable-gpu-sandbox']
const t0 = Date.now(), b = await chromium.launch({ args: [...gpu, '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); let bad = 0
const p = await b.newPage({ viewport: { width: W, height: H }, ...(process.env.TOUCH ? { hasTouch: true, isMobile: true } : {}) })
p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') { console.log(m.type(), t.slice(0, 900)); if (m.type() === 'error') bad = 1 } }); p.on('pageerror', (e) => { bad = 1; console.log('PAGE ERROR', e.message) })
await p.goto(`http://localhost:${srv.address().port}/?${query}`); await p.waitForFunction('window.ready', null, { timeout: +(process.env.WAIT || 90000) }); console.log('ready', Date.now() - t0, 'ms', await p.evaluate('window.backend'))
if (js) console.log('js', JSON.stringify(await p.evaluate(js)))
if (process.env.RAW) await p.waitForTimeout(+process.env.RAW * 1000); else for (let i = 0; i < +steps; i++) await p.evaluate('window.step(1/60)')
// Headless WebGPU has no screen to copy from, so the scene's window.grab(w, h) reads the picture out of graphics memory (rgba, top row first) and it is laid under the interface.
await p.evaluate(async () => { const c = document.getElementById('view'), d = document.createElement('canvas'), a = await window.grab(c.width, c.height); d.width = c.width; d.height = c.height; d.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; d.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(a), c.width, c.height), 0, 0); c.after(d) })
await p.screenshot({ path: out }); console.log('wrote', out, Date.now() - t0, 'ms'); await b.close(); srv.close(); process.exit(bad)
