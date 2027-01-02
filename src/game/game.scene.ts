// The game. Address words for looking and testing: ?auto=1 (a bot plays you) &map=crest|hollow|range &hero= &size= &tier= &seed= &skip=seconds &cam=x,y,z,tx,ty,tz &q=low|medium|high|ultra &gl=1 (WebGL2) &shot=select &live=1 (runs by itself under a robot)
import { boot, trouble } from './boot'
import { Game } from './game'
export default async function (canvas: HTMLCanvasElement, host: HTMLElement) {
  boot(); const w = window as any, q = new URLSearchParams(location.search); let g: Game, dead = false
  const fail = (title: string, text: string, e: unknown) => { if (dead) return; dead = true; document.exitPointerLock?.(); trouble(title, text, e) }
  try { g = await Game.open(canvas, host) } catch (e) { fail('This browser cannot draw the game', 'It needs WebGPU or WebGL 2. Try a current Chrome, Edge, Firefox or Safari, and check that graphics acceleration is on.', e); throw e }
  w.game = g; w.grab = (W: number, H: number) => g.grab(W, H); w.backend = g.engine.backend; let n = 0
  const lost = (e: unknown) => fail('The picture was lost', 'The graphics driver stopped answering. Your settings are safe; try again.', e); (g.engine.renderer as any).onDeviceLost = lost; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost(e) })
  const step = (dt: number, seen = true) => { try { g.frame(dt, seen); n = 0 } catch (e) { console.error(e); if (++n > 20) fail('Something broke', 'The game met a fault it could not get past. Your settings are safe; try again.', e) } }
  w.step = async (dt: number) => step(dt); w.advance = async (k: number) => { for (let i = 0; i < k; i++) { step(1 / 60, false); if (i % 240 === 239) await new Promise((r) => setTimeout(r)) } }
  try { await g.begin() } catch (e) { fail('The land would not hold', 'Part of the game could not be loaded. Check your connection, then try again.', e); throw e }
  if (!navigator.webdriver || q.has('live')) { let was = performance.now(); const loop = (t: number) => { if (dead) return; requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0.0005, (t - was) / 1000)); was = t; step(dt) }; requestAnimationFrame(loop) }
  w.ready = true
}
