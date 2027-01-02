// The game itself: which picture is up, what runs behind it, and every setting carried to where it works.
import * as THREE from 'three/webgpu'
import type { Hero, MapId, ModeId, Quality, Tier } from '../core/types'
import { HEROES } from '../core/types'
import { Input } from '../core/input'
import { Engine } from '../render/engine'
import { ActionCamera } from '../render/camera'
import { Sound } from '../audio'
import { UI, type Pick, type Prefs } from '../ui/ui'
import { TEAMS } from '../ui/prefs'
import { bootAt, bootDone, trouble } from './boot'
import { Cast } from './cast'
import { Feel } from './feel'
import { Fight } from './fight'
import { makeFx, type Fx } from './fx'
import { Live } from './live'
import { Podium } from './podium'
import { leanTo } from '../render/lean'
import { Watch, guess } from './tier'
import { World } from './world'
type State = 'menu' | 'busy' | 'fight' | 'pause' | 'results'
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), nap = () => new Promise<void>((r) => { let d = false; const f = () => { if (!d) { d = true; r() } }; requestAnimationFrame(f); setTimeout(f, 60) })
/** The vertical angle of a lens named, as players name it, by its width on a 4:3 screen. */
const lens = (w: number) => (2 * Math.atan(Math.tan((w * Math.PI) / 360) * 0.75) * 180) / Math.PI
export class Game {
  state: State = 'busy'; world: World | null = null; fight: Fight | null = null; fx: Fx | null = null; q = new URLSearchParams(location.search)
  readonly cam = new THREE.PerspectiveCamera(50, 1, 0.1, 2600); readonly arm = new ActionCamera(this.cam); readonly input: Input; readonly ui: UI; readonly sound: Sound; readonly cast = new Cast(); readonly feel: Feel; readonly live: Live; readonly watch: Watch
  private level: Quality = 'high'; private bloom = 0.5; private dim = 0; private redraw = 0; private asked = 0; private stale = false
  constructor(readonly engine: Engine, canvas: HTMLCanvasElement, private host: HTMLElement) {
    this.input = new Input(canvas); this.ui = new UI(host); this.ui.owned = (c) => Object.entries(this.input.binds).some(([a, l]) => a !== 'pause' && l.includes(c)); this.sound = new Sound(); this.feel = new Feel(engine, this.arm, this.input); this.live = new Live(engine, this.cast, this.cam); this.watch = new Watch(engine, (q) => this.setLevel(q)); this.input.on_ = false; this.cam.layers.enable(7)
    this.input.thumbs = this.ui.thumbs; this.level = engine.quality; this.size(); addEventListener('resize', () => this.size()); this.wire(canvas); this.settle()
  }
  static async open(canvas: HTMLCanvasElement, host: HTMLElement) {
    const q = new URLSearchParams(location.search), level = (q.get('q') as Quality) ?? null; bootAt(0.08); const e = await Engine.create(canvas, level ?? (await guess()), { forceWebGL: q.has('gl') }); if (navigator.webdriver && !q.has('live')) e.auto = false
    const g = new Game(e, canvas, host); g.watch.on &&= !level; bootAt(0.2); return g
  }
  /** From nothing to the title, or straight into what the address asks for. */
  async begin() {
    const q = this.q, U = this.ui, m = q.get('map') as MapId | null, h = q.get('hero') as Hero | null, P = U.pick; if (h && HEROES.includes(h)) P.hero = h; if (m) { P.map = m; P.mode = m === 'range' ? 'range' : 'war' } if (q.get('mode')) P.mode = q.get('mode') as ModeId; if (q.get('size')) P.size = +q.get('size')! as 1; if (q.get('tier')) P.tier = +q.get('tier')! as Tier
    const load = this.sound.load().catch((e) => console.info('No sound:', e)); void load; this.keys()
    if (q.has('auto') || q.has('skip') || q.has('play') || (m && !q.has('shot'))) { bootDone(); await this.start({ ...P }); return }
    await this.stand(P.map === 'range' ? 'crest' : P.map, (x) => bootAt(0.2 + x * 0.6)); bootAt(0.85, 'Opening the sky'); const shot = q.get('shot') === 'select' ? 'select' : 'title'; await this.live.open(this.world!, shot, P.hero); this.live.frame(0); this.world!.view.update(0, 0.01, this.cam.position, null, this.cam); await this.warm(); this.draw(0); this.state = 'menu'; U.show(shot); this.sound.music('menu'); bootDone()
  }
  private get still() { return navigator.webdriver && !this.q.has('live') }
  /** Makes sure a place is loaded and standing, at the level wished for. */
  private async stand(id: MapId, say: (x: number, w: string) => void) {
    if (this.world?.id === id && !this.stale) { say(1, 'Coming back'); return } this.live.close(); this.cast.leave(); this.cast.forget(); this.fx?.dispose(); this.fx = null; this.world?.dispose(); this.world = null; this.stale = false
    leanTo(this.level); this.world = await World.load(this.engine, id, this.level, say); this.bloom = this.engine.grade.bloom; this.glow()
  }
  private async warm() { const e = this.engine; await e.warm(this.world!.scene, this.cam, this.cast.waiting).catch((x) => console.warn('warming', x)); this.watch.rest() }
  private loading = false
  async start(p: Pick) {
    if (this.loading) return; this.loading = true; this.wakeUp(); const run = ++this.asked, U = this.ui; this.state = 'busy'; this.input.on_ = false; const map: MapId = p.mode === 'range' ? 'range' : p.map; U.show('loading', { map }); U.progress(0.02, 'Carving the land'); if (!this.fight) this.sound.music('select'); await nap(); const t0 = performance.now()
    try {
      this.endFight(); await this.stand(map, (x, w) => U.progress(x * 0.5, w)); this.live.close(); const w = this.world!; await nap()
      const seed = this.q.get('seed') ? +this.q.get('seed')! : (Date.now() ^ (run * 7919)) & 0x7fffffff; U.progress(0.52, 'Laying the effects'); this.fx ??= await makeFx(this.engine, w.scene, TEAMS[this.ui.prefs.teams]); U.progress(0.6, 'Calling the squads')
      const T = { engine: this.engine, cam: this.cam, arm: this.arm, input: this.input, cast: this.cast, fx: this.fx, feel: this.feel, sound: this.sound, ui: U }, f = new Fight(T, w, { mode: p.mode, size: p.size, hero: p.hero, tier: p.tier, seed, auto: this.q.has('auto') }); U.map(w.data); U.begin()
      await this.cast.enter(f.m, w.scene, p.mode === 'war' ? ['golem', 'golem', 'titan'] : [], (x) => U.progress(0.6 + x * 0.22, 'Calling the squads')); void this.sound.prepare(map, [...new Set(f.m.f.map((o) => o.kind))]); const skip = +(this.q.get('skip') ?? 0); if (skip) f.skip(skip); const c = this.q.get('cam'); if (c) f.still = c.split(',').map(Number)
      this.fight = f; this.settle(); f.frame(0); this.sound.listen(f.m); U.progress(0.86, 'Opening the sky'); await nap(); await this.warm(); this.engine.render(w.scene, this.cam, 0); U.progress(1, 'Ready'); if (!this.still) await wait(Math.max(0, 900 - (performance.now() - t0)))
      this.sound.music(''); U.show('hud', { match: f.m }); this.state = 'fight'; this.input.clear(); this.input.on_ = true; if (this.input.device !== 'touch' && !f.m.f[f.m.you].bot) this.input.lock(); this.watch.rest()
    } catch (e) { trouble('The land would not hold', 'This place could not be loaded. Check your connection, then try again.', e) } finally { this.loading = false }
  }
  private endFight() { this.podium?.end(); if (!this.fight) return; this.cast.leave(); this.fight.dispose(); this.fight = null; this.sound.leave(); this.feel.reset(); this.input.unlock(); this.input.on_ = false; this.fx?.dispose(); this.fx = null }
  private async home(shot: 'title' | 'select' = 'title') { this.state = 'busy'; this.endFight(); await this.live.open(this.world!, shot, this.ui.pick.hero); this.dim = 1; this.state = 'menu'; this.sound.music('menu') }
  private podium: Podium | null = null
  private async results() {
    const f = this.fight!, m = f.m, U = this.ui; this.state = 'busy'; this.input.on_ = false; this.input.unlock(); this.cast.leave(); this.fx!.kit.root.visible = false; const squad = await this.live.open(this.world!, 'results', f.hero, m); this.feel.reset(); this.dim = 1; U.show('none'); this.state = 'results'; if (m.winner === 0) this.sound.voice(f.hero, 'win')
    this.podium = new Podium(this.host, m, squad, TEAMS[U.prefs.teams], U.prefs.calm, () => { this.podium = null; U.show('results', { match: m }) })
  }
  private wire(canvas: HTMLCanvasElement) {
    const U = this.ui, S = this.sound, wake = () => S.unlock(); for (const k of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(k, wake, { capture: true })
    U.on('start', (p) => void this.start(p)); U.on('restart', () => void this.start({ ...U.pick })); U.on('cue', (c) => S.ui(c.cue, c.x)); U.on('relic', (r) => this.fight?.take(r.i))
    U.on('pick', (p) => { if (this.live.shot === 'select' && this.live.shot) { const was = this.hero; void this.live.choose(p.hero); if (p.hero !== was) S.voice(p.hero, 'pick'); this.hero = p.hero } })
    U.on('screen', (s) => { if (this.state === 'results' && s === 'select') { void this.home('select'); return } if (this.state !== 'menu') return; const want = s === 'select' ? 'select' : 'title'; if (this.live.shot !== want && (s === 'select' || s === 'title' || s === 'play')) { this.dim = 0.9; this.hero = U.pick.hero; void this.live.open(this.world!, want, U.pick.hero).then(() => this.cast.stock(HEROES)); S.music(want === 'select' ? 'select' : 'menu') } })
    U.on('pause', () => { if (this.state !== 'fight') return; this.state = 'pause'; this.redraw = 1; this.input.on_ = false; this.input.unlock(); S.ctx instanceof AudioContext && void S.ctx.suspend() })
    U.on('resume', () => { if (this.state !== 'pause') return; this.wakeUp(); this.state = 'fight'; this.input.clear(); this.input.on_ = true; if (this.input.device !== 'touch') this.input.lock() })
    U.on('quit', () => { if (this.state === 'busy') return; this.wakeUp(); void this.home() }); U.on('setting', ({ key }) => this.settle(key)); U.on('device', () => this.keys()); U.on('bind', (b) => { if (b) this.input.bind(b.a as Parameters<Input['label']>[0], b.code); else this.input.reset(); this.keys() })
    addEventListener('blur', () => { if (this.state === 'fight' && !this.still && !this.q.has('live')) U.ask() }); document.addEventListener('visibilitychange', () => { const c = S.ctx as AudioContext; if (this.state === 'pause') return; if (document.hidden) { if (U.prefs.mute || this.state !== 'fight') void c.suspend?.() } else void c.resume?.() })
    let x = 0; canvas.addEventListener('pointerdown', (e) => { if (this.live.shot === 'select') { this.live.held = true; x = e.clientX } }); addEventListener('pointermove', (e) => { if (this.live.held) { this.live.twist((e.clientX - x) * 0.011); x = e.clientX } }); addEventListener('pointerup', () => (this.live.held = false))
  }
  private hero: Hero = 'wren'
  private wakeUp() { const c = this.sound.ctx as AudioContext; void c.resume?.(); this.engine.lens.blur = 0 }
  /** Carries settings to where they work. */
  private settle(key?: keyof Prefs) {
    const P = this.ui.prefs, e = this.engine, all = key === undefined, is = (...k: (keyof Prefs)[]) => all || k.includes(key!)
    if (is('master', 'music', 'sfx', 'voice', 'ambient', 'ui', 'mute')) this.sound.setVolumes(P); if (is('fov')) this.arm.style.fov = lens(P.fov); if (is('shake', 'calm')) this.arm.motion = P.shake * (P.calm ? 0.25 : 1); if (is('calm')) this.live.calm = P.calm
    if (is('sens')) this.input.sens = P.sens; if (is('padSens')) this.input.padSens = P.padSens; if (is('invertY')) this.input.invertY = P.invertY; if (is('rumble')) this.feel.rumble = P.rumble; if (is('flash', 'calm')) this.feel.flash = this.cast.flash = P.flash && !P.calm
    if (is('teams')) { this.cast.team = TEAMS[P.teams]; this.cast.retint(this.fight?.m ?? null); this.fx?.teams(...TEAMS[P.teams]) } if (is('glow')) this.glow(); if (is('scale') && e.sharp !== P.scale) { e.sharp = P.scale; this.size() }
    if (this.fight) { this.fight.help = P.aimHelp; this.fight.holdSlide = P.holdSlide }
    if (is('quality') && !this.q.has('q')) { this.watch.on = P.quality === 'auto'; if (key === 'quality' && P.quality === 'auto') { Watch.forget(); void guess().then((q) => this.setLevel(q)) } else if (P.quality !== 'auto') this.setLevel(P.quality) } this.redraw = 1
  }
  private setLevel(q: Quality) { if (q === this.level) return; this.level = q; this.engine.setQuality(q); this.glow(); this.stale = !!this.world && this.world.quality !== q; this.redraw = 1; this.watch.rest() }
  private glow() { leanTo(this.level, this.world?.quality); this.engine.grade.bloom = this.ui?.prefs.glow === false ? this.bloom * 0.3 : this.bloom }
  private keys() {
    const I = this.input, A: [string, Parameters<Input['label']>[0]][] = [['basic', 'attack'], ['alt', 'alt'], ['q', 'q'], ['e', 'e'], ['r', 'r'], ['shift', 'shift'], ['jump', 'jump'], ['crouch', 'crouch'], ['dodge', 'dodge'], ['use', 'use'], ['relic', 'relic'], ['forward', 'forward'], ['back_', 'back'], ['left', 'left'], ['right', 'right']], was = I.device
    for (const d of ['keys', 'pad'] as const) { I.device = d; this.ui.keyNames(d, Object.fromEntries(A.map(([k, a]) => [k, I.label(a)]))) } I.device = 'keys'; this.ui.keyNames('keys', { move: (['forward', 'left', 'back', 'right'] as const).map((a) => I.label(a)).join(' ') }); I.device = was
  }
  private size() { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.engine.resize(w, h); this.redraw = 1 }
  /** One picture further. */
  frame(dt: number, seen = true) {
    this.blind = !seen; const e = this.engine, w = this.world; if (!seen) e.calm(dt); if (this.state === 'busy' || !w) { this.sound.frame(dt); return }
    if (this.state === 'fight') { const f = this.fight!; f.frame(dt); this.watch.frame(dt); this.draw(dt); if (f.over > 4.2) void this.results(); else if (f.over > 3.6) e.lens.fade = (f.over - 3.6) / 0.6; return }
    if (this.state === 'pause') { if (this.redraw > 0 || e.lens.blur < 0.98) { e.lens.focus = 0.4; e.lens.blur = Math.min(1, e.lens.blur + dt * 5); this.redraw -= dt; e.render(w.scene, this.cam, 0) } return }
    this.sound.frame(dt); this.live.frame(dt); this.podium?.frame(dt, (i) => this.live.under(i)); this.dim = Math.max(0, this.dim - dt * 2.4); e.lens.fade = this.dim; w.view.update((w.t += dt), dt, this.cam.position, null, this.cam); this.watch.frame(dt); this.draw(dt)
  }
  private blind = false
  private draw(dt: number) { if (this.world && !this.blind) this.engine.render(this.world.scene, this.cam, dt) }
  grab(w: number, h: number) { return this.engine.grab(this.world!.scene, this.cam, w, h) }
}
