// A pair of hands: real DOM key and mouse events, eyes that see only what a player would, late.
(() => {
  const e = vm.e, q = e.blood_alloc(64 * 4, 16) >>> 0, F = (i) => { const a = new Float32Array(e.memory.buffer, q, 64); a.fill(0); e.vm_peek(vm.h, i, q, 64); return [...a]; };
  const K = new Set(), key = (c, on) => { if (on === K.has(c)) return; on ? K.add(c) : K.delete(c); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  const btn = (b, on) => { const k = 'M' + b; if (on === K.has(k)) return; on ? K.add(k) : K.delete(k); (on ? vm.canvas : window).dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup', { button: b, clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true })); };
  const look = (x, y) => dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(x), movementY: Math.round(y), clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true }));
  const press = (c) => { key(c, true); setTimeout(() => 0); P.up.push([c, P.n + 4]); };
  const P = window.P = { style: 'idle', n: 0, up: [], log: [], past: [], skill: 1, st: null };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), R = (() => { let s = 12345; return () => (s = (s * 1103515245 + 12345) >>> 0 & 0x7fffffff) / 0x7fffffff; })();
  const EV = 'HIT WALL SHATTER KO JUMP AIRJUMP LAND SLIDE DODGE MANTLE WALLJUMP TECH CAST FIRE BOUNCE PARRY RAIL_ON RAIL_OFF GEYSER SPAWN STEP ZONE ZONE_END HOOK DEFLECT RELIC LEVEL SHARD MATCH SPIKE RESCUE HEAL'.split(' ');
  const NAME = ['VANE', 'BASTION', 'SERA', 'KAEL', 'GOLEM', 'TITAN'], HOW = ['ring', 'abyss', 'shatter', 'sky', 'broken'], ACT = ['-', 'basic', 'Q', 'W', 'E', 'R', 'dodge', '', 'riposte', 'knee', '', 'slam', 'sweep', 'roar', 'beam'];
  window.peek = F; window.key = key; window.btn = btn; window.look = look; window.press = press;
  window.fresh = () => { P.st = { t: 0, dead: 0, stun: 0, longest: 0, run: 0, gang: 0, dry: 0, driest: 0, dealt: 0, took: 0, hits: 0, kos: [], deaths: [], big: 0, falls: 0, ring: [], home: 0, out: 0, wasOut: false, press: 0, lastHit: -9, by: {} }; P.log = []; };
  fresh();
  // What just happened, as the player would notice.
  const watch = () => {
    const m = F(902), you = m[0], n = m[1], S = P.st, me = F(you); S.t += 1 / 60; const t = m[2];
    const s2 = F(903); // stop, stun, grounded, cd0..3, back_t, dodges, jumps, flying
    if (me[7] === 9) { S.dead += 1 / 60; S.run = 0; } else if (s2[1] > 0) { S.stun += 1 / 60; S.run += 1 / 60; S.longest = Math.max(S.longest, S.run); } else if (s2[2]) S.run = 0;
    S.dry += 1 / 60; S.driest = Math.max(S.driest, S.dry);
    for (let k = 0; k < n; k++) { const v = F(1000 + k), kd = EV[v[0]], who = v[1], o = v[2], mag = v[3], x = v[4], what = ACT[v[5]];
      if (kd === 'HIT' && (who === you || o === you)) { S.dry = 0; if (who === you) { S.hits++; S.by[what] = (S.by[what] || 0) + 1; if (mag > 30) S.big++; } else { S.took++; S.ring.push([t, who, what, mag, x]); if (S.ring.length > 12) S.ring.shift(); } }
      if (kd === 'KO') { if (who === you) { S.kos.push(+t.toFixed(0)); S.dry = 0; } if (o === you) { const r = S.ring.filter((a) => t - a[0] < 6); S.deaths.push({ t: +t.toFixed(1), how: HOW[x], by: who < 99 ? NAME[F(who)[11]] + ' ' + what : 'nobody', pct: +me[6].toFixed(0), foes: new Set(r.map((a) => a[1])).size, blows: r.length, last: r.slice(-1).map((a) => a[2] + ' ' + a[3].toFixed(0) + ' m/s ' + (t - a[0]).toFixed(1) + 's before')[0], style: P.style }); S.ring = []; S.dry = 0; } }
      if (['MATCH', 'TECH', 'RESCUE', 'PARRY', 'SPIKE'].includes(kd) && (kd === 'MATCH' || who === you || o === you)) P.log.push(t.toFixed(1) + ' ' + kd + (kd === 'MATCH' ? ' ' + x : '')); }
    return [you, me, s2];
  };
  window.hands = () => {
    P.n++; P.up = P.up.filter(([c, t]) => t > P.n || (key(c, false), false));
    const [you, me, s] = watch(); const m = F(902), N = m[3], yaw = m[4], pitch = m[5];
    const seen = []; for (let i = 0; i < N; i++) if (i !== you) { const f = F(i); if (f[12] !== me[12] && f[7] !== 9) seen.push([i, ...f]); }
    P.past.push(seen); if (P.past.length > 18) P.past.shift();
    if (m[6]) { if (P.n % 60 === 0) press('Digit2'); }
    if (P.style === 'idle') { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft']) key(c, false); btn(0, false); return; }
    const old = P.past[0] || [], near = old.map((f) => [Math.hypot(f[1] - me[0], f[3] - me[2]), f]).sort((a, b) => a[0] - b[0])[0];
    const aimAt = (x, y, z, k, err) => { const dx = x - me[0], dz = z - me[2], dy = y - me[1] - 1.5, want = Math.atan2(dx, dz) + err, wp = Math.atan2(dy, Math.hypot(dx, dz)), g = 0.0011 + 0.00036 * 5; look(Math.max(-90, Math.min(90, -wrap(want - yaw) * k / g)), Math.max(-50, Math.min(50, -(wp - pitch) * k / g))); return Math.abs(wrap(want - yaw)); };
    const go = (x, z) => { const d = wrap(Math.atan2(x - me[0], z - me[2]) - yaw); key('KeyW', Math.cos(d) > 0.38); key('KeyS', Math.cos(d) < -0.38); key('KeyA', Math.sin(d) > 0.38); key('KeyD', Math.sin(d) < -0.38); };
    const halt = () => { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) key(c, false); };
    if (me[7] === 9) { halt(); return; }
    const k = P.skill, off = s[11] > 0; // over nothing
    if (off) { P.offT = (P.offT || 0) + 1; if (!P.st.wasOut) { P.st.out++; P.st.wasOut = true; } } else { P.offT = 0; if (P.st.wasOut && s[2]) { P.st.wasOut = false; P.st.home++; } }
    if (P.style === 'run') { const a = P.n / 200; if (near) { const d = Math.atan2(me[0] - near[1][1], me[2] - near[1][3]) + Math.sin(a * 3) * 0.9, r = Math.hypot(me[0], me[2]); const tx = r > 28 ? 0 : me[0] + Math.sin(d) * 9, tz = r > 28 ? 0 : me[2] + Math.cos(d) * 9; aimAt(tx, me[1] + 1.5, tz, 0.2, 0); go(tx, tz); } if (R() < 0.02) press('Space'); return; }
    if (off && P.offT > (k > 1.5 ? 6 : 20)) { // the way home: the arrow on the screen
      aimAt(s[12], s[13] + 1, s[14], 0.25, 0); go(s[12], s[14]); btn(0, false); if (!s[1]) { if (P.offT % 26 === 0) press('Space'); if (P.offT % 26 === 13) press('ShiftLeft'); if (P.offT % 50 === 40) press('KeyE'); } return; }
    if (!near) { halt(); btn(0, false); return; }
    const [far, f] = near, kind = me[11], melee = kind === 1 || kind === 3; P.wob = (P.wob || 0) * 0.97 + (R() - 0.5) * 0.05 / k;
    if (P.style === 'mash') { aimAt(f[1], f[2] + 1, f[3], 0.15, P.wob * 2); go(f[1], f[3]); btn(0, P.n % 9 < 4); if (R() < 0.05) press(['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Space', 'ShiftLeft'][Math.floor(R() * 6)]); return; }
    // 'play': come near, hold the button, throw what is ready with some thought.
    const miss = aimAt(f[1], f[2] + (f[7] === 4 ? 1.2 : 1), f[3], 0.12 * k, P.wob);
    const want = melee ? 2 : 9; if (far > want + 1) go(f[1], f[3]); else if (far < want - 3) go(2 * me[0] - f[1], 2 * me[2] - f[3]); else { const a = Math.atan2(f[1] - me[0], f[3] - me[2]) + (Math.floor(P.n / 90) % 2 ? 1.57 : -1.57); go(me[0] + Math.sin(a) * 5, me[2] + Math.cos(a) * 5); }
    btn(0, far < (melee ? 5 : 26) && miss < 0.5);
    P.cool = (P.cool || 0) - 1; if (P.cool < 0 && miss < 0.2) { const c = [s[3], s[4], s[5], s[6]]; let z = '';
      if (c[3] <= 0 && f[7] > 80 && far < (kind === 1 ? 12 : kind === 0 ? 15 : 7)) z = 'KeyR'; else if (c[0] <= 0 && far < (kind === 3 ? 12 : 18) && far > 2) z = 'KeyQ'; else if (c[1] <= 0 && far < 5 && kind !== 3) z = 'KeyF'; else if (c[2] <= 0 && far > 8 && kind !== 2) z = 'KeyE'; if (z) { press(z); P.cool = 60 / k; } }
    if (R() < 0.006 * k) press('Space'); key('ControlLeft', far > 16 && P.n % 160 < 50); if (R() < 0.004 * k && far < 6) press('ShiftLeft');
  };
  // Plays `s` seconds unseen. Returns a line about it.
  window.play = (s, style, skill) => { if (style) P.style = style; if (skill) P.skill = skill; VM_DRAW = 0; const t0 = performance.now(); for (let i = 0; i < s * 60; i++) { hands(); vm.frame(1 / 60); if (F(901)[5] !== 1) break; } return say() + ' [' + (performance.now() - t0).toFixed(0) + ' ms]'; };
  window.say = () => { const S = P.st, m = F(902), you = m[0], f = F(you), g = F(904); return `t ${m[2].toFixed(0)} score ${g[0]}:${g[1]} ${NAME[f[11]]} ${f[6].toFixed(0)}% k/d/a ${f[9]}/${f[10]}/${g[2]} dead ${S.dead.toFixed(0)}s stun ${S.stun.toFixed(0)}s longest ${S.longest.toFixed(1)}s quietest ${S.driest.toFixed(0)}s hits ${S.hits} big ${S.big} took ${S.took} out ${S.out} home ${S.home}`; };
  window.begin = (mode, hero, tier) => { const a = new Float32Array(e.memory.buffer, q, 16); a.fill(0); a.set([2, mode, hero, tier, 0, 1 + Math.floor(R() * 9999)]); e.vm_debug(vm.h, q, 16); fresh(); P.past = []; };
})();
window.trace = (n) => { const o = []; const h = window.hands; window.hands = () => { h(); const y = peek(902)[0], a = peek(y), s = peek(903); if (s[11] > 0) o.push([P.offT, ...a.slice(0, 6).map((x) => +x.toFixed(1)), 'pct' + a[6].toFixed(0), 'st' + a[7], 'act' + a[8], 'stun' + s[1], 'cdE' + s[5].toFixed(1), 'j' + s[9], 'd' + s[8], 'home', +s[12].toFixed(1), +s[13].toFixed(1), +s[14].toFixed(1), [...P.up.map((u) => u[0])].join('+')].join(' ')); else if (a[7] === 9 && o.length) { if (!P.tr) P.tr = []; P.tr.push(o.slice(-220).filter((_, k) => k % 8 === 0)); o.length = 0; } else o.length = 0; }; };
