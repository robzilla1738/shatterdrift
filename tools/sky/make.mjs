// Bakes public/sky/{crest,hollow}.webp from clouds.c. usage: node tools/sky/make.mjs [width=4096] [threads]
import { execFileSync as x } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import sharp from 'sharp'
const W = +(process.argv[2] ?? 4096), th = process.argv[3] ?? '4', d = fs.mkdtempSync(path.join(os.tmpdir(), 'sky-')), exe = path.join(d, 'clouds'); fs.mkdirSync('public/sky', { recursive: true })
x('cc', ['-O3', '-march=native', '-ffast-math', '-pthread', 'tools/sky/clouds.c', '-lm', '-o', exe])
for (const n of ['crest', 'hollow']) {
  const f = path.join(d, n), H = n === 'crest' ? W / 2 : W / 4; x(exe, [n, `${W}`, f, th]); const raw = sharp(fs.readFileSync(f), { raw: { width: W, height: H, channels: 4 } })
  await raw.clone().removeAlpha().webp({ quality: 93, effort: 5, smartSubsample: true }).toFile(`public/sky/${n}.webp`)
  await raw.clone().extractChannel(3).resize(n === 'crest' ? W / 4 : W / 2).webp({ quality: 85, effort: 5 }).toFile(`public/sky/${n}_mask.webp`) // apart, because browsers spoil colour that lies under a clear alpha
  console.log(n, fs.statSync(`public/sky/${n}.webp`).size >> 10, fs.statSync(`public/sky/${n}_mask.webp`).size >> 10, 'KB')
}
fs.rmSync(d, { recursive: true })
