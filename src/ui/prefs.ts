import type { Quality } from '../core/types'
export type Prefs = {
  quality: Quality | 'auto'; scale: number; fov: number; shake: number; flash: boolean; glow: boolean; fps: boolean
  master: number; music: number; sfx: number; voice: number; ambient: number; ui: number; mute: boolean
  sens: number; padSens: number; invertY: boolean; aimHelp: number; rumble: boolean; holdSlide: boolean
  teams: 'blue-red' | 'blue-orange' | 'teal-pink' | 'yellow-violet'; hudSize: number; hudPlace: 'corner' | 'centre'; mapTurns: boolean; numbers: boolean; calm: boolean; hints: boolean; tags: boolean; cross: 'hero' | 'dot' | 'cross'
}
export const DEFAULTS: Prefs = {
  quality: 'auto', scale: 1, fov: 72, shake: 1, flash: true, glow: true, fps: false,
  master: 0.9, music: 0.7, sfx: 0.9, voice: 0.9, ambient: 0.8, ui: 0.7, mute: false,
  sens: 1, padSens: 1, invertY: false, aimHelp: 0.5, rumble: true, holdSlide: true,
  teams: 'blue-red', hudSize: 1, hudPlace: 'corner', mapTurns: true, numbers: true, calm: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, hints: true, tags: true, cross: 'hero',
}
/** What the player chose last time, over the defaults. Kept in this browser only. */
export const loadPrefs = (): Prefs => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('shatterdrift.prefs') ?? '{}') } } catch { return { ...DEFAULTS } } }
export const savePrefs = (p: Prefs) => { try { localStorage.setItem('shatterdrift.prefs', JSON.stringify(p)) } catch { /* private window */ } }
/** Your side's colour and theirs. */
export const TEAMS: Record<Prefs['teams'], [string, string]> = { 'blue-red': ['#4db2ff', '#ff4f42'], 'blue-orange': ['#4aa3ff', '#ff9a2b'], 'teal-pink': ['#3fe0c8', '#ff5fa8'], 'yellow-violet': ['#ffd84a', '#a98bff'] }
