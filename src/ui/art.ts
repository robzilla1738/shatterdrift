import type { MapId } from '../core/types'
// The wordmark, drawn in code, and the pictures of the maps.
const L: Record<string, [string, number]> = {
  S: ['M63 10H21L10 21V38L21 50H52L63 62V79L52 90H8', 72], H: ['M10 0V100M62 0V100M10 50H62', 72], A: ['M2 100L36 -6L70 100', 72], T: ['M0 10H66M33 10V100', 66], E: ['M62 10H10V90H62M10 50H52', 66], R: ['M10 100V10H50L62 22V46L50 58H10M34 58L62 100', 70], D: ['M10 10H46L64 28V72L46 90H10Z', 74], I: ['M10 0V100', 20], F: ['M62 10H10V100M10 52H50', 64],
}
const set = (word: string, x: number, gap: number) => { let d = ''; for (const c of word) { const [p, w] = L[c]; d += `<path transform="translate(${x} 0)" d="${p}"/>`; if (c === 'A') d += `<path transform="translate(${x} 0)" class="gem" d="M36 54L47 70L36 86L25 70Z"/>`; x += w + gap } return { d, x } }
export function logo() {
  const a = set('SHATTER', 0, 14), b = set('DRIFT', a.x + 10, 17), W = b.x, crack = 'L0 58L60 66L88 52L150 70L182 55L250 74L290 56L330 71L384 52L420 68L470 50L520 66L560 54L' + W + ' 60'
  return `<svg class="logo" viewBox="-6 -16 ${W + 40} 136" role="img" aria-label="Shatterdrift"><defs><clipPath id="lu"><path d="M-20 -40${crack}V-40Z"/></clipPath><clipPath id="ld"><path d="M-20 160${crack}V160Z"/></clipPath><linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="100"><stop stop-color="#fff"/><stop offset=".55" stop-color="#dfeaf0"/><stop offset="1" stop-color="#9fb4c2"/></linearGradient><linearGradient id="lh" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="100"><stop stop-color="#d6ffe2"/><stop offset=".6" stop-color="#7dffae"/><stop offset="1" stop-color="#35c98a"/></linearGradient></defs>
    <g fill="none" stroke-miterlimit="8"><g stroke="url(#lg)" stroke-width="19" clip-path="url(#lu)">${a.d}</g><g stroke="url(#lg)" stroke-width="19" clip-path="url(#ld)" transform="translate(7 5)">${a.d}</g><g stroke="url(#lh)" stroke-width="9">${b.d}</g></g>
    <g fill="#eaf4f8"><path d="M${a.x - 22} -4L${a.x - 8} -14L${a.x - 10} 2Z"/><path d="M${a.x - 24} 116L${a.x - 8} 108L${a.x - 2} 120Z"/><path d="M196 -8L208 -14L206 -3ZM330 108L342 112L332 118Z"/></g></svg>`
}
/** A view of each place, taken in the game itself (docs/UI.md says how); it fills its box. The Proving Ground is a corner of the Crest. */
export const MAP_ART: Record<MapId, string> = { crest: 'maps/crest.webp', hollow: 'maps/hollow.webp', range: 'maps/crest.webp' }
export const mapArt = (id: MapId) => `<img class="art" src="${MAP_ART[id]}" alt="" decoding="async" draggable="false">`
