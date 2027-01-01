// The proving ground of src/lab.blood, driven from node without a page. Needs release/shatterdrift.wasm (sh build.sh).
const fs = require('fs'), path = require('path');
exports.B = { ATTACK: 1, Q: 2, W: 4, E: 8, R: 16, JUMP: 32, CROUCH: 64, DODGE: 128, RELIC: 256, USE: 512 };
exports.HERO = ['VANE', 'BASTION', 'SERA', 'KAEL'];
exports.EV = 'HIT WALL SHATTER KO JUMP AIRJUMP LAND SLIDE DODGE MANTLE WALLJUMP TECH CAST FIRE BOUNCE PARRY RAIL_ON RAIL_OFF GEYSER SPAWN STEP ZONE ZONE_END HOOK DEFLECT RELIC LEVEL SHARD MATCH SPIKE RESCUE HEAL'.split(' ');
const mod = new WebAssembly.Module(fs.readFileSync(process.env.WASM || path.join(__dirname, '../release/shatterdrift.wasm')));
exports.lab = (seed = 7) => {
  const e = new WebAssembly.Instance(mod, {}).exports; if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const h = e.vm_lab_open(seed), q = e.blood_alloc(256, 16) >>> 0, mem = () => new Float32Array(e.memory.buffer, q, 64);
  const call = (...a) => { mem().fill(0); mem().set(a); e.vm_lab(h, q, 64); };
  const held = [0, 0, 0, 0];
  const g = {
    e, log: [],
    put: (i, kind, p, { yaw = 0, pct = 0, relic = 0, level = 1 } = {}) => call(0, i, kind, ...p, yaw, pct, relic, level),
    pad: (i, { go = [0, 0], aim = [0, 0, 1], held: b = 0, hit } = {}) => { const n = hit === undefined ? b & ~held[i] : hit; held[i] = b; call(1, i, ...go, ...aim, b, n); },
    push: (i, v) => call(3, i, ...v), rail: (a, b) => call(4, ...a, ...b),
    map: (k) => call(5, k), sever: (i) => call(6, i), steps: (n) => call(2, n),
    list: (from) => { const a = []; for (let k = 0; ; k++) { const n = e.vm_lab_peek(h, from + k, q, 64); if (k >= n) return a; a.push([...mem().slice(0, 7)]); } }, marks: () => g.list(1000), rails: () => g.list(2000), geysers: () => g.list(3000),
    run: (n = 1, each) => { for (let k = 0; k < n; k++) { call(2, 1); const s = g.see(0); for (const x of s.ev) g.log.push(x); if (each && each(s, k) === false) break; } return g.see(0); },
    see: (i) => {
      mem().fill(0); const n = e.vm_lab_peek(h, i, q, 64), m = mem(), v = [m[3], m[4], m[5]];
      return { p: [m[0], m[1], m[2]], v, h: Math.hypot(v[0], v[2]), pct: m[6], state: m[7], act: m[8], act_t: m[9], stop: m[10], stun: m[11], ground: m[12] > 0, mag: m[13], cd: [m[14], m[15], m[16], m[17]], falls: m[18], kos: m[19], charge: m[20], proj: m[21], zone: m[22], yaw: m[23],
        ev: [...Array(n)].map((_, k) => ({ kind: exports.EV[m[24 + k * 4]], who: m[25 + k * 4], mag: m[26 + k * 4], x: m[27 + k * 4] })) };
    },
  };
  g.run(1); return g;
};
