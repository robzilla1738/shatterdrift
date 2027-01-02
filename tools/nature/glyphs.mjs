// Carves the titan's glyph band. usage: node tools/nature/glyphs.mjs public/nature/glyph.webp   512x1024: two panels of two signs; R,G = normal, B = depth of cut
import sharp from 'sharp'
const W = 512, H = 1024, P = []
const poly = (pts, w = 26) => P.push(`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" stroke="#fff" stroke-width="${w}" fill="none" stroke-linejoin="miter" stroke-linecap="square"/>`)
const spiral = (cx, cy, s, sx, sy) => poly([[0.5, 2], [-2, 2], [-2, -2], [2, -2], [2, 0.9], [-0.8, 0.9], [-0.8, -0.8], [0.7, -0.8]].map(([x, y]) => [cx + x * s * sx, cy + y * s * sy]))
for (const y of [0, 512]) { P.push(`<rect x="52" y="${y + 26}" width="408" height="460" rx="10" stroke="#fff" stroke-width="20" fill="none"/>`); poly([[96, y + 256], [416, y + 256]], 14) }
spiral(200, 142, 42, 1, 1); poly([[330, 62], [330, 130], [400, 130], [400, 62]]); poly([[330, 218], [330, 172], [400, 172], [400, 218]])
spiral(312, 372, 42, -1, 1); poly([[112, 300], [180, 300], [180, 350], [112, 350], [112, 444], [180, 444]]); poly([[112, 396], [150, 396]])
spiral(198, 656, 42, 1, -1); poly([[330, 574], [400, 574], [400, 640], [342, 640], [342, 700], [400, 700], [400, 736]])
spiral(312, 884, 42, -1, -1); poly([[112, 812], [180, 866], [112, 916], [180, 960]])
const raw = async (blur) => (await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/>${P.join('')}</svg>`)).greyscale().blur(blur).raw().toBuffer())
const a = await raw(3.2), b = await raw(9), n = W * H, h = new Float32Array(n), lat = Float32Array.from({ length: 4096 }, (_, i) => { const s = Math.sin(i * 91.7 + 3) * 43758.5; return s - Math.floor(s) })
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, g = (p, q) => lat[((p & 63) + (q & 63) * 64)], s = (t) => t * t * (3 - 2 * t); return (g(i, j) * (1 - s(u)) + g(i + 1, j) * s(u)) * (1 - s(v)) + (g(i, j + 1) * (1 - s(u)) + g(i + 1, j + 1) * s(u)) * s(v) }
for (let i = 0; i < n; i++) { const x = i % W, y = (i / W) | 0, worn = Math.min(1, Math.max(0, (noise(x / 40, y / 40) * 0.6 + noise(x / 15, y / 15) * 0.4) * 2.6 - 0.45)); h[i] = ((a[i] * 0.75 + b[i] * 0.25) / 255) * (0.35 + 0.65 * worn) + noise(x / 9, y / 9) * 0.06 }
const o = Buffer.alloc(n * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = (p, q) => h[((q + H) % H) * W + ((p + W) % W)], dx = (g(x + 1, y) - g(x - 1, y)) * 3.2, dy = (g(x, y + 1) - g(x, y - 1)) * 3.2, l = Math.hypot(dx, dy, 1), i = (y * W + x) * 3; o[i] = 127.5 + (dx / l) * 127; o[i + 1] = 127.5 - (dy / l) * 127; o[i + 2] = Math.min(255, h[y * W + x] * 255) }
await sharp(o, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88 }).toFile(process.argv[2])
