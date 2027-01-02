// The moment after the last second: the winners stand there, large, with their names; a press moves on to the numbers.
import type { Fighter, Match } from '../core/types'
import { MAP, KIND_NAME } from '../ui/words'
const CSS = `.pod{pointer-events:auto!important;animation:pdi .6s both}@keyframes pdi{0%{opacity:0}}.pod.off{opacity:0;transition:opacity .35s}
.pod .t{position:absolute;left:0;right:0;top:8.5%;text-align:center;text-shadow:0 .4rem 3rem rgba(6,10,14,.75)}.pod .t h1{font-size:15rem;line-height:.95;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--o);animation:pdt .9s .1s both cubic-bezier(.1,.9,.2,1)}@keyframes pdt{0%{letter-spacing:.34em;opacity:0;filter:blur(1rem)}}
.pod .ln{width:54rem;height:2px;margin:1.6rem auto 1.4rem;background:linear-gradient(90deg,transparent,var(--o),transparent);animation:pdl .9s .35s both cubic-bezier(.1,.9,.2,1)}@keyframes pdl{0%{transform:scaleX(0)}}
.pod .s{display:flex;justify-content:center;align-items:center;gap:2.2rem;font-size:5.6rem;font-weight:700;font-variant-numeric:tabular-nums;animation:pdi .6s .5s both}.pod .s b:first-child{color:color-mix(in srgb,var(--us) 55%,#fff)}.pod .s b:last-child{color:color-mix(in srgb,var(--them) 55%,#fff)}.pod .s i{width:1.2rem;height:1.2rem;background:#e6eef2;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.pod .n{position:absolute;left:0;top:0;width:34rem;margin-left:-17rem;text-align:center;text-shadow:0 .2rem 1.4rem rgba(4,8,12,.95),0 0 .4rem rgba(4,8,12,.7);animation:pdi .5s both}.pod .n b{display:block;font-size:3.6rem;line-height:1.05;font-weight:700}.pod .n span{font-size:2.1rem;color:#dbe6eb}.pod .n em{display:inline-block;font-style:normal;font-size:1.9rem;font-weight:600;color:#1b1608;background:#ffd27a;padding:.25rem 1.5rem;margin-bottom:.7rem;clip-path:polygon(.8rem 0,100% 0,calc(100% - .8rem) 100%,0 100%);text-shadow:none}
.pod .g{position:absolute;inset:0;background:radial-gradient(90% 75% at 50% 48%,transparent 45%,rgba(7,11,16,.72)),linear-gradient(0deg,rgba(7,11,16,.75),transparent 32%)}.pod .k{position:absolute;right:max(7.5vw,6rem);bottom:5.5rem;font-size:2rem;color:#dbe6eb;animation:pdi .5s 1.6s both}`
export class Podium {
  private box: HTMLElement; private tags: HTMLElement[]; private t = 0; private out: (() => void) | null; private stop: () => void
  constructor(host: HTMLElement, m: Match, list: Fighter[], colours: [string, string], done: () => void) {
    if (!document.getElementById('pod-css')) { const s = document.createElement('style'); s.id = 'pod-css'; s.textContent = CSS; document.head.append(s) }
    const you = m.f[m.you], draw = m.winner !== 0 && m.winner !== 1, won = m.winner === you.team, hue = draw ? '#eef4f7' : won ? '#f4fbff' : '#ffc9c2', top = list[0]; this.out = done
    const b = (this.box = document.createElement('div')); b.className = 'ui pod'; b.style.setProperty('--us', colours[0]); b.style.setProperty('--them', colours[1]); b.style.setProperty('--o', hue)
    b.innerHTML = `<div class="g"></div><div class="t"><h1>${draw ? 'Draw' : won ? 'Victory' : 'Defeat'}</h1><div class="ln"></div><div class="s"><b>${Math.floor(m.score[0])}</b><i></i><b>${Math.floor(m.score[1])}</b></div></div>${list.map((f, i) => `<div class="n" style="animation-delay:${0.7 + i * 0.18}s">${f === top && f.score > 0 ? '<em>Finest of the fight</em>' : ''}<b></b><span>${KIND_NAME[f.kind]}, level ${f.level}</span></div>`).join('')}<div class="k">Press anything to go on</div>`
    this.tags = [...b.querySelectorAll<HTMLElement>('.n')]; this.tags.forEach((n, i) => (n.querySelector('b')!.textContent = list[i].name)); host.append(b); void MAP
    const go = (e: Event) => { if (this.t < 0.9) return; e.preventDefault(); e.stopPropagation(); this.end() }; for (const k of ['pointerdown', 'keydown'] as const) addEventListener(k, go, { capture: true }); this.stop = () => { for (const k of ['pointerdown', 'keydown'] as const) removeEventListener(k, go, { capture: true }) }
  }
  /** `at(i)` gives the picture's place for the i-th name. */
  frame(dt: number, at: (i: number) => { x: number; y: number } | null) { this.t += dt; this.tags.forEach((n, i) => { const p = at(i); if (p) n.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)` }); if (this.t > 7 || (this.t > 0.9 && navigator.getGamepads?.().some((g) => g?.buttons.some((q) => q.pressed)))) this.end() }
  end() { const f = this.out; if (!f) return; this.out = null; this.stop(); this.box.classList.add('off'); setTimeout(() => this.box.remove(), 400); f() }
}
