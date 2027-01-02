/** [opus at, opus bytes, mp3 at, mp3 bytes, seconds (of a loop: of one round), loops] */
type Clip = [number, number, number, number, number, number]
type Pack = { size: [number, number]; clips: Record<string, Clip[]> }
/** [kind, bars, opus at, opus bytes, mp3 at, mp3 bytes (0: not in the fallback), 1 if it does not run on from the part before] */
export type Part = [string, number, number, number, number, number, number?]
export type Song = { bpm: number; parts: Part[]; alias?: string }
export type Manifest = { pre: number; loop: number; packs: Record<string, Pack>; songs: Record<string, Song> }
const wait = (n: number) => new Promise((r) => setTimeout(r, n))

/** Fetches packs and songs and turns them into sound. A pack is many small sounds in one file; a song is read part by part, as it is needed. */
export class Bank {
  man!: Manifest
  /** Every sound that is ready to play. */
  readonly ready = new Map<string, { bufs: AudioBuffer[]; /** seconds of one round, or 0 */ loop: number; last: number }>()
  /** Downloads and decodings under way. */
  busy = 0
  private jobs = new Map<string, Promise<void>>(); private whole = new Map<string, ArrayBuffer>(); private ext: 'webm' | 'mp3' = 'webm'; private opened?: Promise<void>
  constructor(private ctx: BaseAudioContext, readonly base: string, force?: 'webm' | 'mp3') { this.ext = force ?? (typeof Audio !== 'undefined' && !new Audio().canPlayType('audio/webm; codecs="opus"') ? 'mp3' : 'webm') }
  open() { return (this.opened ??= this.get('manifest.json').then(async (r) => { this.man = await r.json() })) }
  private async get(file: string, init?: RequestInit) { this.busy++; try { return await this.ask(file, init) } finally { this.busy-- } }
  private async ask(file: string, init?: RequestInit) { for (let n = 0; ; n++) { try { const r = await fetch(this.base + file, init); if (r.ok) return r; throw Error(`${r.status} ${file}`) } catch (e) { if (n > 2) throw e; await wait(400 * 2 ** n) } } }
  private async decode(b: ArrayBuffer) { this.busy++; try { const a = await this.ctx.decodeAudioData(b); return this.ext === 'mp3' ? this.prompt(a) : a } finally { this.busy-- } }
  /** Every MP3 begins with the 23.5 ms of silence its coder needs; a blow cannot wait for that. */
  private prompt(a: AudioBuffer) { const n = Math.round(0.0235 * a.sampleRate), o = this.ctx.createBuffer(a.numberOfChannels, Math.max(a.length - n, 1), a.sampleRate); for (let c = 0; c < a.numberOfChannels; c++) o.copyToChannel(a.getChannelData(c).subarray(n), c); return o }
  load(pack: string) { let j = this.jobs.get(pack); if (!j) this.jobs.set(pack, (j = this.unpack(pack).catch((e) => { this.jobs.delete(pack); throw e }))); return j }
  private async unpack(pack: string) {
    await this.open(); const p = this.man.packs[pack]; if (!p) return
    const all = Object.entries(p.clips).flatMap(([n, cs]) => cs.map((c, i) => [n, c, i] as const)), made = new Map<string, AudioBuffer[]>()
    // A browser that claims Opus but cannot read it is given MP3 from then on.
    if (this.ext === 'webm' && !this.ready.size) { const c = all[0][1]; try { const r = await this.get(`${pack}.webm`), b = await r.arrayBuffer(); this.whole.set(pack, b); await this.decode(b.slice(c[0], c[0] + c[1])) } catch { this.ext = 'mp3'; this.whole.delete(pack) } }
    const k = this.ext === 'webm' ? 0 : 2, data = this.whole.get(pack) ?? (await (await this.get(`${pack}.${this.ext}`)).arrayBuffer()); this.whole.delete(pack); let at = 0
    const work = async () => { while (at < all.length) { const [n, c, i] = all[at++]; try { const b = await this.decode(data.slice(c[k], c[k] + c[k + 1])); let l = made.get(n); if (!l) made.set(n, (l = [])); l[i] = b } catch { /* one lost sound is no reason to stop */ } } }
    await Promise.all([work(), work(), work(), work(), work(), work()])
    for (const [n, bufs] of made) this.ready.set(pack.startsWith('say_') ? `${pack.slice(4)}.${n}` : n, { bufs: bufs.filter(Boolean), loop: p.clips[n][0][5] ? p.clips[n][0][4] : 0, last: -1 })
  }
  /** One of a sound's variants, never the same twice running. */
  take(name: string): AudioBuffer | null { const s = this.ready.get(name); if (!s || !s.bufs.length) return null; const n = s.bufs.length; let i = n > 1 ? Math.floor(Math.random() * (n - (s.last < 0 ? 0 : 1))) : 0; if (n > 1 && s.last >= 0 && i >= s.last) i++; s.last = i; return s.bufs[i] }
  round(name: string) { return this.ready.get(name)?.loop ?? 0 }
  song(name: string): [string, Song] { const s = this.man.songs[name]; return this.ext === 'mp3' && s?.alias ? [s.alias, this.man.songs[s.alias]] : [name, s] }
  /** Whether a part is there in the format in use. */
  has(p: Part) { return this.ext === 'webm' || p[5] > 0 }
  /** One part of a song. Asks the server for just those bytes; if it sends the whole file, that is kept and cut here. */
  async part(song: string, i: number): Promise<AudioBuffer> { this.busy++; try { return await this.cutout(song, i) } finally { this.busy-- } }
  private async cutout(song: string, i: number): Promise<AudioBuffer> {
    const s = this.man.songs[song], k = this.ext === 'webm' ? 2 : 4, at = s.parts[i][k] as number, n = s.parts[i][k + 1] as number, file = `${song}.${this.ext}`; let b = this.whole.get(file)
    if (!b) { const r = await this.get(file, { headers: { Range: `bytes=${at}-${at + n - 1}` } }), a = await r.arrayBuffer(); if (r.status === 206) return this.decode(a); this.whole.set(file, (b = a)) }
    return this.decode(b.slice(at, at + n))
  }
  /** Lets go of whole song files no longer played. */
  drop(but: string) { for (const k of this.whole.keys()) if (!k.startsWith(but + '.')) this.whole.delete(k) }
}
