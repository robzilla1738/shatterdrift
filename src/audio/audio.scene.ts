import { createMatch, flatMap, tickMatch } from '../sim'
import type { Hero, MapId, Match } from '../core/types'
import { Sound } from './index'
import type { Bus } from './mix'
import { eyeOf, meter } from './meter'
const MIND: Record<string, string> = { core: 'Movement, blows, interface', wild: 'Golems, Titan, cliffs, goals', amb: 'Air', cues: 'Written cues' }
const BUSES: Bus[] = ['music', 'fx', 'voice', 'amb', 'ui'], TINT = ['#e9b44c', '#e4572e', '#f4f1de', '#7fb7a3', '#8fb8de']
const stage = (map: MapId, hero: Hero, seed: number) => createMatch({ mode: 'war', map: { ...flatMap(), id: map }, size: 3, seed, hero, tier: 2, auto: true })

/** Every sound under a button, the score's moods, a fight between bots to listen to, and `meter()`, which takes whole matches through the engine for tools/audio/measure.mjs. */
export default async function (canvas: HTMLCanvasElement, ui: HTMLElement) {
  const s = new Sound(), w = window as any, g = canvas.getContext('2d', { willReadFrequently: true })!; canvas.width = innerWidth; canvas.height = innerHeight; let fight: Match | null = null, mood = '', song = ''
  const taps = BUSES.map((b) => { const a = s.ctx.createAnalyser(); a.fftSize = 1024; s.mix.bus[b].connect(a); return a }), all = s.ctx.createAnalyser(); all.fftSize = 4096; all.smoothingTimeConstant = 0.7; s.mix.tap.connect(all); const wave = new Float32Array(1024), bins = new Uint8Array(2048)
  ui.innerHTML = `<style>#au{position:fixed;inset:150px 0 0;overflow:auto;padding:0 20px 24px;font:13px system-ui;color:#f4f1de;pointer-events:auto}#au h3{margin:14px 0 6px;font-size:13px;color:#e9b44c}#au button{font:inherit;color:inherit;background:#22343c;border:1px solid #3d5660;border-radius:5px;padding:3px 8px;margin:0 4px 4px 0;cursor:pointer}#au button:hover{background:#31505c}#au label{margin-right:16px}#st{position:fixed;top:122px;left:20px;font:13px system-ui;color:#f4f1de}</style><div id="st"></div><div id="au"></div>`
  const box = ui.querySelector('#au')!, st = ui.querySelector('#st')!, row = (t: string) => { const h = document.createElement('h3'); h.textContent = t; const d = document.createElement('div'); box.append(h, d); return d }, btn = (d: Element, t: string, f: () => void) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { s.unlock(); f() }; d.append(b) }
  await s.load(); for (const p of ['wild', 'amb', 'cues', 'wren', 'vane', 'bastion', 'sera', 'kael', 'say_wren', 'say_vane', 'say_bastion', 'say_sera', 'say_kael', 'say_herald']) await s.bank.load(p)
  const top = row('Play'); for (const map of ['crest', 'hollow'] as MapId[]) btn(top, `Bot fight on ${map}`, () => { s.score.stop(0.3); s.leave(); fight = stage(map, (['wren', 'vane', 'bastion', 'sera', 'kael'] as Hero[])[Math.floor(Math.random() * 5)], Date.now() & 0xffff); for (let i = 0; i < 1200; i++) tickMatch(fight) })
  btn(top, 'Last three minutes', () => { if (fight) fight.clock = 185 }); btn(top, 'Stop', () => { fight = null; song = ''; s.leave(); s.music('') }); btn(top, 'Menu theme', () => { fight = null; song = ''; s.leave(); s.music('menu') }); btn(top, 'Hero select', () => { fight = null; song = ''; s.leave(); s.music('select') })
  for (const n of Object.keys(s.bank.man.songs)) if (n !== 'theme' && n !== 'select') { const d = row(n); for (const k of new Set(s.bank.man.songs[n].parts.map((p) => p[0]))) btn(d, k, () => { fight = null; song = n; mood = k }) }
  const v = row('Volumes'); for (const k of ['master', 'music', 'sfx', 'voice', 'ambient', 'ui'] as const) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String({ master: 0.9, music: 0.7, sfx: 0.9, voice: 0.9, ambient: 0.8, ui: 0.7 }[k]); i.oninput = () => s.setVolumes({ [k]: +i.value }); l.append(k + ' ', i); v.append(l) }
  for (const [p, q] of Object.entries(s.bank.man.packs)) { const d = row(`${MIND[p] ?? p} (${p})`); for (const [n, c] of Object.entries(q.clips)) btn(d, n + (c.length > 1 ? ` ×${c.length}` : ''), () => { const k = p.startsWith('say_') ? `${p.slice(4)}.${n}` : n; if (c[0][5]) { const t0 = performance.now(), f = () => { s.mix.hold(77, k, null); if (performance.now() - t0 < 3000) requestAnimationFrame(f) }; f() } else s.mix.play(k) }) }
  const draw = () => {
    const W = canvas.width; g.fillStyle = '#14222a'; g.fillRect(0, 0, W, canvas.height); all.getByteFrequencyData(bins); g.fillStyle = '#4f8f8b'; const n = 120, x0 = 420, bw = (W - x0 - 20) / n; for (let i = 0; i < n; i++) { const a = Math.floor(2 * 900 ** (i / n)), b = Math.max(a + 1, Math.floor(2 * 900 ** ((i + 1) / n))); let m = 0; for (let k = a; k < b; k++) m = Math.max(m, bins[k]); g.fillRect(x0 + i * bw, 110 - m * 0.36, bw - 1, m * 0.36) }
    taps.forEach((a, i) => { a.getFloatTimeDomainData(wave); let e = 1e-9; for (const q of wave) e += q * q; const l = Math.max(0, 1 + (10 * Math.log10(e / 1024)) / 60); g.fillStyle = '#22343c'; g.fillRect(90, 16 + i * 19, 300, 12); g.fillStyle = TINT[i]; g.fillRect(90, 16 + i * 19, 300 * l, 12); g.font = '13px system-ui'; g.fillText(BUSES[i], 20, 27 + i * 19) })
  }
  w.step = async (dt: number) => { if (fight) { tickMatch(fight); s.hear(fight, eyeOf(fight), dt) } else { if (song) s.score.want(song, mood); s.frame(dt) } st.textContent = fight ? `${s.status} · clock ${Math.ceil(fight.clock)} · ${fight.phase}` : s.status; draw() }
  let last = performance.now(), owed = 0; const loop = (t: number) => { requestAnimationFrame(loop); owed += Math.min((t - last) / 1000, 0.1); last = t; for (let n = 0; owed > 1 / 60; n++) { owed -= 1 / 60; if (n < 4) void w.step(1 / 60) } }; requestAnimationFrame(loop)
  w.grab = async (W: number, H: number) => new Uint8Array(g.getImageData(0, 0, W, H).data.buffer); w.sound = s; w.stage = stage; w.tick = tickMatch; w.backend = 'canvas'; w.ready = true

  /** Whole matches, heard by tools/audio/measure.mjs. */
  w.meter = async (o: unknown) => { const h = document.createElement('div'); document.body.append(h); s.score.stop(0); fight = null; try { return await meter(h, o as never) } finally { h.remove() } }
}
