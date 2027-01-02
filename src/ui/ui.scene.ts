import type { Ev, Hero, Match } from '../core/types'
import { mapArt } from './art'
import { FakeEye, fakeMap, fakeMatch } from './fake'
import { UI, type Screen } from './ui'
/** A match played by the true rules, every body a bot. */
async function realMatch(hero: string, map: string, seed: number) { const S = await import('../sim'), data = map === 'hollow' ? (await import('../world/hollow_land')).hollowData() : (await import('../world/crest_plan')).crestData(); return { m: S.createMatch({ map: data, mode: 'war', size: map === 'hollow' ? 2 : 3, tier: 1, hero: hero as Hero, seed, auto: true }), data, tick: S.tickMatch } }
/** The interface alone over a painted backdrop: ?scene=ui&screen=hud|title|play|select|results|pause|relic|dead|board|settings|controls|loading, and &hero= &map= &tab= &say= &dev=, or &real=1&fast=60&seed=7 for a true match among bots (&guide=1 as if you were new to it) */
export default async function (canvas: HTMLCanvasElement, host: HTMLElement) {
  const q = new URLSearchParams(location.search), want = q.get('screen') ?? 'hud', map = q.get('map') === 'hollow' ? 'hollow' : 'crest', w = window as any
  const g = canvas.getContext('2d')!, im = new Image(), paint = () => { canvas.width = innerWidth; canvas.height = innerHeight; const k = Math.max(canvas.width / im.width, canvas.height / im.height); g.drawImage(im, (canvas.width - im.width * k) / 2, (canvas.height - im.height * k) / 2, im.width * k, im.height * k) }
  im.src = q.get('bg') ?? 'data:image/svg+xml,' + encodeURIComponent(mapArt(map).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1024" ')); await im.decode(); paint()
  const real = q.get('real') ? await realMatch(q.get('hero') ?? 'wren', map, +(q.get('seed') ?? 7)) : null, m: Match = real?.m ?? fakeMatch(map), eye = new FakeEye(), ui = new UI(host); addEventListener('resize', () => { paint(); eye.size() })
  const h = q.get('hero'); if (h) { if (!real) m.f[0].kind = h as 'wren'; ui.pick.hero = h as 'wren' } if (q.get('dev')) ui.use(q.get('dev') as 'pad'); if (q.get('place')) ui.setPref('hudPlace', q.get('place')); ui.pick.map = map
  ui.map(real?.data ?? fakeMap()); ui.begin(); ui.on('cue', (c) => { (w.cues ??= []).push(c.cue) }); ui.on('start', () => { ui.begin(); ui.show('hud') }); ui.on('relic', (r) => m.f[0].relics.push(r.id)); ui.on('quit', () => {})
  const p = (x: number, y: number, z: number) => ({ x, y, z }), hit = (who: number, other: number, dmg: number, mag: number, el: 'aether' | 'ice' | 'fire' | 'stone'): Ev => ({ k: 'hit', who, other, p: p(m.f[other].p.x, 1.3, m.f[other].p.z), d: p(0, 0, 1), mag, dmg, what: 'basic', el })
  const say = q.get('say') ?? '', plan: [number, () => Ev[]][] = [
    [0.02, () => say === 'act' ? [{ k: 'match', what: 'act', team: -1, x: 2 }] : say === 'titan' ? [{ k: 'match', what: 'titanWakes', team: -1, x: 0 }] : say === 'count' ? [{ k: 'match', what: 'count', team: -1, x: 3 }] : [{ k: 'ko', who: 3, other: 2, p: p(0, 0, 0), how: 'abyss' }]],
    [0.05, () => [hit(0, 4, 9, 12, 'aether'), { k: 'ko', who: 1, other: 5, p: p(0, 0, 0), how: 'ring' }]], [0.35, () => [hit(0, 4, 7, 14, 'ice')]], [0.6, () => [hit(0, 4, 24, 30, 'stone'), hit(3, 0, 6, 12, 'ice')]], [0.7, () => say ? [] : [{ k: 'match', what: 'goalTaken', team: 0, x: 0 }]], [0.75, () => [hit(0, 3, 11, 16, 'ice')]], [0.9, () => say ? [] : [{ k: 'ko', who: 0, other: 4, p: p(0, 0, 0), how: 'shatter' }]], [0.95, () => [hit(0, 3, 13, 25, 'aether')]],
  ]
  let t = 0, at = 0; const f = m.f[0]
  if (want === 'dead') { f.stance = 'dead'; f.backT = 4.6; plan.unshift([0, () => [{ k: 'ko', who: 4, other: 0, p: p(0, 0, 0), how: 'shatter' }]]) }
  if (q.get('hp')) { f.hp = +q.get('hp')!; f.broken = f.hp < 1 } if (q.get('ult')) f.ult = +q.get('ult')!
  if (q.get('mode')) m.mode = 'range'
  if (q.get('off')) { f.p = p(-70, 3, 0); f.grounded = false; f.stance = 'air' }
  if (!real) (m as unknown as { rules: object }).rules = { src: { wells: [520, 455], 'knock-outs': [310, 295], crown: [214, 181], camps: [60, 40], shrines: [48, 30], elders: [16, 32], titan: [40, 60] } }
  if (want === 'results') { m.winner = q.get('lost') ? 1 : 0; m.phase = 'over'; m.score = [1240, 1105]; m.clock = 0; ui.show('hud'); ui.hud(m, eye, 0.016); let v = 0; for (const c of [1500, 1200, 1100, 900, 620, 450, 330, 180]) { m.clock = c; m.tick++; m.events = [{ k: 'match', what: (['lead', 'goalTaken', 'lead', 'goalTaken', 'titanWakes', 'titanFalls', 'lead', 'surge'] as const)[v], team: v % 3 ? 1 : 0, x: 3, p: m.goals[3].p }]; v++; ui.hear(m) } for (let i = 0; i < 120; i++) { m.clock = 1800 - i * 15; m.phase = 'play'; m.score = [1000 + 70 * Math.sin(i / 11) + 40 * Math.sin(i / 4) + i * 1.1, 1000]; ui.hud(m, eye, 0.001) } m.score = [1240, 1105]; m.clock = 0; m.phase = 'over' }
  ui.show((['relic', 'dead', 'board'].includes(want) ? 'hud' : want) as Screen, { match: m, map, tab: +(q.get('tab') ?? 0) })
  if (want === 'relic') ui.offer(['cloak', 'anklets', 'mantle'], 20); if (want === 'loading') ui.progress(0.62)
  w.step = async (dt: number) => {
    if (real) { const n = Math.round(dt * 60 * +(q.get('fast') ?? 1)) || 1; const y = m.f[0], me = (on: boolean) => { if (q.get('guide')) y.bot = on }; for (let i = 0; i < n; i++) { real.tick(m); me(false); ui.hear(m); me(true) } eye.follow(y.p, Math.atan2(y.aim.x, y.aim.z)); me(false); ui.hud(m, eye, dt); me(true); if (m.phase === 'over' && ui.screen === 'hud') ui.show('results'); return }
    const quiet = q.get('quiet'); dt = q.get('dt') ? +q.get('dt')! : dt; t += dt; m.t += dt; m.clock -= dt; m.tick++; m.events = []; while (!quiet && plan[at] && plan[at][0] <= t) { m.events.push(...plan[at][1]()); at++ }
    f.cd.q = Math.max(0, 3.1 - t); f.cd.shift = Math.max(0, 0.8 - t); if (want === 'dead') f.backT = Math.max(0, 4.6 - t); f.v.x = 4; m.f[3].p.x = -3.4 + Math.sin(t) * 0.8
    const a = performance.now(); ui.hud(m, eye, dt); w.cost = (w.cost ?? 0) * 0.95 + (performance.now() - a) * 0.05; if (want === 'board') ui.board(true); if (q.get('slow')) await new Promise((r) => setTimeout(r, dt * 1000))
  }
  w.grab = async () => g.getImageData(0, 0, canvas.width, canvas.height).data; w.backend = 'page'; w.ui = ui; w.m = m; await document.fonts.load('600 20px Drift'); ui.hud(m, eye, 0.001); w.ready = true
  if (!navigator.webdriver) { let was = performance.now(); const loop = (n: number) => { void w.step(Math.min(0.05, (n - was) / 1000)); was = n; requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
}
