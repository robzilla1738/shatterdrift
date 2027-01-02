// What the hour and the weather do to a place: light, air, wind and how the picture is developed. Plain numbers; sky.ts lays them over the scene.
import type { Match } from '../core/types'
import type { SkyName } from './sky'
/** Colours are sRGB hex. All of it in the same units as the presets in sky.ts. */
export type Feel = { sun: number; power: number; sky: number; ground: number; shade: number; fog: number; fogSun: number; haze: number; hazeMax: number; mistC: number; mist: number; cloudShade: number; env: number; wind: number; exposure: number; contrast: number; saturation: number; shadows: [number, number, number]; lights: [number, number, number]; vignette: number; shafts: number
  /** Dark cloud rolling over the sky, 0..1. */ over: number; /** The sky relit: by day a burning evening, by night a red moon. */ late: number; /** Curtains of light in the night. */ veil: number; /** Rain on everything. */ wet: number }
export const SPELLS = ['late', 'gale', 'storm', 'moontide'] as const
export type Spell = (typeof SPELLS)[number]
/** Differences from the plain hour. `late` is laid on first, whatever the sky does goes over it. */
export const SPELL: Record<SkyName, Record<Spell, Partial<Feel>>> = {
  crest: {
    late: { sun: 0xffa95c, power: 4.5, sky: 0xa7a6dc, ground: 0x8a6a48, shade: 0xb093c0, fog: 0xc99a94, fogSun: 0xffa45a, haze: 0.0026, mistC: 0xf0c6b4, cloudShade: 0.22, env: 0.7, wind: 1.5, exposure: 1.36, contrast: 1.1, saturation: 1.2, shadows: [0.97, 0.95, 1.1], lights: [1.1, 1.0, 0.9], vignette: 0.26, shafts: 0.85, late: 1 },
    gale: { sun: 0xfff0d2, power: 3.5, sky: 0xaec2dc, fog: 0xb4c0c6, haze: 0.0048, mist: 0.035, cloudShade: 0.78, wind: 3.1, exposure: 1.42, contrast: 1.13, saturation: 1.02, shadows: [0.94, 1.0, 1.07], over: 0.62, shafts: 0.8 },
    storm: { sun: 0xbfd0e6, power: 1.15, sky: 0x7f92ae, ground: 0x4c5a52, shade: 0x7c8cb4, fog: 0x66788c, fogSun: 0x8fa0b2, haze: 0.0085, mistC: 0x8a9aab, mist: 0.05, cloudShade: 0.25, env: 0.95, wind: 2.3, exposure: 1.56, contrast: 1.14, saturation: 0.98, shadows: [0.9, 1.0, 1.12], lights: [0.98, 1.02, 1.05], vignette: 0.34, shafts: 0, over: 1, wet: 0.72 },
    moontide: { sun: 0xd6c8ff, power: 2.9, sky: 0x9fb4f4, shade: 0x9a92dc, fog: 0x8f9be0, fogSun: 0xd8c6ff, haze: 0.0032, cloudShade: 0.1, wind: 0.35, exposure: 1.4, saturation: 1.14, shadows: [0.93, 0.95, 1.18], lights: [1.0, 1.0, 1.07], over: 0.18, veil: 0.75 },
  },
  hollow: {
    late: { sun: 0xffa08c, power: 2.5, sky: 0x9a8fe0, ground: 0x5a4a58, shade: 0xb08ac8, fog: 0x33264c, fogSun: 0xa8546a, mistC: 0x644a7c, wind: 1.1, exposure: 1.46, contrast: 1.12, saturation: 1.14, shadows: [0.98, 0.94, 1.14], lights: [1.06, 0.98, 0.97], vignette: 0.32, shafts: 0.7, late: 1, veil: 0.35 },
    gale: { haze: 0.006, wind: 2.5, cloudShade: 0.5, mist: 0.012, over: 0.3, exposure: 1.46 },
    storm: { sun: 0x9db4dc, power: 1.3, sky: 0x86a0c8, fog: 0x22344a, fogSun: 0x3c5674, haze: 0.012, mist: 0.05, wind: 1.9, exposure: 1.66, contrast: 1.14, saturation: 1.0, vignette: 0.36, shafts: 0.1, over: 1, wet: 0.8 },
    moontide: { sun: 0xbfe6ff, power: 3.5, sky: 0x8fd4e8, ground: 0x3f7a6a, fog: 0x1b4a5c, fogSun: 0x6ad0d8, mistC: 0x4c8a9c, wind: 0.3, exposure: 1.5, saturation: 1.16, lights: [0.99, 1.02, 1.0], shafts: 0.8, veil: 1 },
  },
}
/** How late it has grown, 0 morning to 1: the sun leans in Act II, burns when the Titan wakes and is at its reddest in the last three minutes. */
export function lateness(m: Match | null) {
  if (!m || m.mode !== 'war') return 0; if (m.phase === 'overtime' || m.phase === 'over') return m.act === 3 ? 1 : 0; const c = m.clock, ramp = (a: number, b: number) => Math.min(1, Math.max(0, (a - c) / (a - b)))
  return ramp(1200, 620) * 0.3 + ramp(600, 560) * 0.35 + ramp(240, 170) * 0.35
}
const KEYS = ['sun', 'power', 'sky', 'ground', 'shade', 'fog', 'fogSun', 'haze', 'hazeMax', 'mistC', 'mist', 'cloudShade', 'env', 'wind', 'exposure', 'contrast', 'saturation', 'shadows', 'lights', 'vignette', 'shafts', 'over', 'late', 'veil', 'wet'] as const, HUES = new Set<string>(['sun', 'sky', 'ground', 'shade', 'fog', 'fogSun', 'mistC'])
/** Where each value lies in the flat list. */
export const AT = {} as Record<keyof Feel, number>; let size = 0; for (const k of KEYS) { AT[k] = size; size += HUES.has(k) || k === 'shadows' || k === 'lights' ? 3 : 1 }
const line = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const flat = (f: Feel) => { const o = new Float32Array(size); for (const k of KEYS) { const v = f[k]; if (HUES.has(k)) { const h = v as number; o[AT[k]] = line(((h >> 16) & 255) / 255); o[AT[k] + 1] = line(((h >> 8) & 255) / 255); o[AT[k] + 2] = line((h & 255) / 255) } else if (typeof v === 'number') o[AT[k]] = v; else o.set(v, AT[k]) } return o }
export class Mood {
  /** The values now; `AT` says which is which. */ readonly now: Float32Array; /** Strength of each spell, easing by itself. */ readonly w = [0, 0, 0, 0]
  /** Sky lit from within by lightning, 0..1. */ flash = 0; /** Set to hold the sky at something, whatever the match says. */ hold: Partial<Record<Spell, number>> | null = null
  private base: Float32Array; private to: { at: Int16Array; v: Float32Array }[]; private last = -99; private bolt = 0
  constructor(name: SkyName, plain: Feel) {
    this.base = flat(plain); this.now = this.base.slice()
    this.to = SPELLS.map((s) => { const q = SPELL[name][s], all = flat({ ...plain, ...q }), at: number[] = []; for (const k of Object.keys(q) as (keyof Feel)[]) { const n = HUES.has(k) || k === 'shadows' || k === 'lights' ? 3 : 1; for (let i = 0; i < n; i++) at.push(AT[k] + i) } return { at: Int16Array.from(at), v: all } })
  }
  /** True when anything moved. */
  step(m: Match | null, dt: number) {
    const W = this.w, h = this.hold, sky = m?.weather?.kind, leap = !m || Math.abs(m.t - this.last) > 1.5; let moved = this.flash > 0; if (m) this.last = m.t
    for (let i = 0; i < 4; i++) { const want = h ? h[SPELLS[i]] ?? 0 : i === 0 ? lateness(m) : sky === SPELLS[i] ? 1 : 0, was = W[i]; W[i] = leap ? want : was + Math.sign(want - was) * Math.min(Math.abs(want - was), dt * (i ? 0.22 : 0.05)); if (W[i] !== was) moved = true }
    // Sheet lightning, and a brighter flash with every bolt that strikes. Never faster than one in a second and a half.
    this.bolt -= dt; const near = m?.zones.some((z) => z.kind === 'skybolt' && z.t < 0.12); if (W[2] > 0.5 && this.bolt < 2 && (near || this.bolt <= 0)) { this.flash = near ? 1 : 0.55; this.bolt = 3.5 + ((m?.tick ?? 0) * 0.618) % 4 } else this.flash = this.flash < 0.01 ? 0 : this.flash * Math.exp(-dt * 5.5)
    if (!moved) return false; const o = this.now; o.set(this.base); for (let i = 0; i < 4; i++) { const k = W[i] * W[i] * (3 - 2 * W[i]); if (k) { const t = this.to[i]; for (let j = 0; j < t.at.length; j++) { const a = t.at[j]; o[a] += (t.v[a] - o[a]) * k } } } return true
  }
}
