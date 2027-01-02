// The first thing seen, before any code of weight has come, and the last when nothing works: plain markup that needs nothing else.
const CSS = `.bt0{position:fixed;inset:0;z-index:50;display:grid;place-content:center;justify-items:center;gap:26px;background:radial-gradient(120% 90% at 50% 38%,#1c2a38,#0b1018 70%);color:#e8f0f4;font:500 15px/1.5 "Barlow Condensed","Roboto Condensed",system-ui,sans-serif;letter-spacing:.02em;transition:opacity .9s;pointer-events:auto;text-align:center}
.bt0 svg{width:min(112px,22vw);overflow:visible;filter:drop-shadow(0 0 22px #6fe3c455)}.bt0 .l{fill:none;stroke:#dff6ee;stroke-width:2.2;stroke-linejoin:round;stroke-dasharray:260;animation:bt1 1.9s cubic-bezier(.3,.7,.2,1) both}.bt0 .c{fill:#7ff0c8;transform-origin:50px 50px;animation:bt2 2.2s ease-in-out infinite}
.bt0 .b{width:min(230px,52vw);height:3px;background:#ffffff1f;transform:skewX(-24deg);overflow:hidden}.bt0 .b i{display:block;height:100%;background:linear-gradient(90deg,#57d7a8,#d8fff0);transform-origin:0 0;transform:scaleX(.03);transition:transform .5s}
.bt0 p{margin:0;opacity:.72;max-width:44ch}.bt0 h1{margin:0;font-size:30px;font-weight:600;letter-spacing:.01em}.bt0 button{font:inherit;font-size:17px;padding:10px 26px;border:1px solid #8ff0cf88;background:#123028;color:#eafff7;cursor:pointer}.bt0 button+button{margin-left:10px;border-color:#ffffff33;background:#1a232d}.bt0 button:focus-visible{outline:2px solid #d8fff0;outline-offset:3px}
@keyframes bt1{0%{stroke-dashoffset:260}to{stroke-dashoffset:0}}@keyframes bt2{50%{transform:scale(.8);opacity:.55}}@media(prefers-reduced-motion:reduce){.bt0 *{animation:none!important}}`
const MARK = '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="l" d="M50 4 88 28v44L50 96 12 72V28Z"/><path class="c" d="M50 27 66 50 50 73 34 50Z"/></svg>'
let box: HTMLElement | null = null
export function boot() {
  if (!document.getElementById('bt-css')) { const s = document.createElement('style'); s.id = 'bt-css'; s.textContent = CSS; document.head.append(s) }
  box?.remove(); box = document.createElement('div'); box.className = 'bt0'; box.setAttribute('role', 'status'); box.innerHTML = `${MARK}<div class="b"><i></i></div><p>Waking the titan</p>`; document.body.append(box)
}
export const bootAt = (x: number, say?: string) => { const b = box?.querySelector<HTMLElement>('.b i'); if (b) b.style.transform = `scaleX(${Math.max(0.03, Math.min(1, x))})`; const p = box?.querySelector('p'); if (p && say) p.textContent = say }
export const bootDone = () => { const b = box; box = null; if (!b) return; b.style.opacity = '0'; b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 950) }
/** Something is beyond mending: says so in plain words and offers the ways on. */
export function trouble(title: string, text: string, e?: unknown) {
  if (e) console.error(e); boot(); const b = box!; b.setAttribute('role', 'alert'); b.innerHTML = `<h1></h1><p></p><div></div>`; b.querySelector('h1')!.textContent = title; b.querySelector('p')!.textContent = text
  const go = (name: string, f: () => void) => { const n = document.createElement('button'); n.textContent = name; n.onclick = f; b.querySelector('div')!.append(n); return n }, u = new URL(location.href)
  go('Try again', () => location.reload()).focus(); if (!u.searchParams.has('gl')) go('Use simpler graphics', () => { u.searchParams.set('gl', '1'); u.searchParams.set('q', 'low'); location.href = u.href })
}
