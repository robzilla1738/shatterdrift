// Who was finest: one answer for the podium, the results and the squad that stands there.
import { HEROES, type Fighter, type Hero, type Match } from '../core/types'
const worth = (f: Fighter) => f.score + f.kos * 20 + f.rescues * 15 + f.assists * 5
const heroes = (m: Match) => m.f.filter((f) => HEROES.includes(f.kind as Hero))
/** The squad on the podium, finest first: the winners, or after a draw the squad of whoever did most. */
export const honoured = (m: Match): Fighter[] => { const all = heroes(m).sort((a, b) => worth(b) - worth(a)), side = m.winner === 0 || m.winner === 1 ? m.winner : all[0]?.team ?? 0; return all.filter((f) => f.team === side) }
export const finest = (m: Match): Fighter | undefined => honoured(m)[0]
