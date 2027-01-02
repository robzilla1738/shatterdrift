import type { Goal, Match } from '../core/types'
/** Wells go by letter, everything else by its sign. */
export const goalMark = (m: Match, g: Goal) => { if (g.kind !== 'well') return ''; let n = 0; for (const q of m.goals) { if (q === g) break; if (q.kind === 'well') n++ } return 'ABCDEF'[n] }
