// Bakes public/sky/{crest,hollow}.webp from clouds.c. usage: node tools/sky/make.mjs [width=4096] [threads]
import { execFileSync as x } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import sharp from 'sharp'
const W = +(process.argv[2] ?? 4096), th = process.argv[3] ?? '4', d = fs.mkdtempSync(path.join(os.tmpdir(), 'sky-')), exe = path.join(d, 'clouds'); fs.mkdirSync('public/sky', { recursive: true })
x('cc', ['-O3', '-march=native', '-ffast-math', '-pthread', 'tools/sky/clouds.c', '-lm', '-o', exe])
for (const n of ['crest', 'hollow']) { const f = path.join(d, n); x(exe, [n, `${W}`, f, th]); await sharp(fs.readFileSync(f), { raw: { width: W, height: n === 'crest' ? W / 2 : W / 4, channels: 4 } }).webp({ quality: 84, alphaQuality: 70, effort: 5, smartSubsample: true }).toFile(`public/sky/${n}.webp`); console.log(n, fs.statSync(`public/sky/${n}.webp`).size >> 10, 'KB') }
fs.rmSync(d, { recursive: true })
