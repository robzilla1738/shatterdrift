// How sparing the picture must be right now: one place that bodies, plants, grass and shadow maps all read, so a slower machine is helped in the middle of a match, not at the next one.
import type { Quality } from '../core/types'
export const lean = {
  /** Distances at which finer shapes give way, against those made for a strong machine. */ detail: 1,
  /** Share of the blades of grass that are drawn. */ grass: 1,
  /** Shadow maps wait this much longer between redraws. */ sun: 1,
  /** Metres beyond which a body throws no shadow. */ shade: 46,
  /** Stones standing near one another are drawn together in squares this much wider: fewer draws, a little more behind the lens. Read while a place is built. */ join: 1,
}
/** True in a frame that redraws a wide shadow map: other dear things wait for the next. */
export const turn = { busy: false }
/** Called with true before the mirror's picture is taken and with false after it: figures stand there in their lightest shape. */
export const mirrored = new Set<(on: boolean) => void>()
const SET: Record<Quality, typeof lean> = { low: { detail: 0.4, grass: 0.45, sun: 2, shade: 16, join: 4 }, medium: { detail: 0.62, grass: 0.75, sun: 1.5, shade: 28, join: 1.7 }, high: { detail: 1, grass: 1, sun: 1, shade: 46, join: 1 }, ultra: { detail: 1.7, grass: 1, sun: 1, shade: 60, join: 1 } }
const ORDER: Quality[] = ['low', 'medium', 'high', 'ultra']
/** `built`: the level the land was made for; it may already stand thinner by itself. */
export function leanTo(q: Quality, built: Quality = q) { const s = SET[q]; Object.assign(lean, s); if (ORDER.indexOf(built) <= ORDER.indexOf(q)) lean.grass = 1 }
