// The whole browser side of SHATTERDRIFT. It holds no game logic: it forwards input to the Blood module,
// replays the GPU command words Blood writes, and hands Blood's samples to the speakers.
(async () => {
  const canvas = document.getElementById('c'), cover = document.getElementById('msg'), say = document.getElementById('say'), again_ = document.getElementById('again');
  const v = '?' + document.currentScript.dataset.v, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Start again by itself after a fault, but never in a circle: a third fault within a minute waits for a tap.
  const again = (why) => {
    console.warn('restarting:', why); let past = [];
    try { past = JSON.parse(sessionStorage.getItem('restarts') || '[]').filter((t) => Date.now() - t < 60000); sessionStorage.setItem('restarts', JSON.stringify([...past, Date.now()])); } catch { past = [0, 0]; }
    if (past.length < 2) location.reload(); else ask('Something went wrong, and starting over did not help.');
  };
  const ask = (m, word) => { if (!cover.isConnected) document.body.append(cover); cover.style.opacity = 1; cover.style.pointerEvents = ''; cover.classList.add('ask'); say.textContent = m; again_.textContent = word || 'TRY AGAIN'; again_.onclick = () => location.reload(); again_.focus(); };
  const unask = () => { if (cover.classList.contains('ask')) say.textContent = ''; cover.classList.remove('ask'); };
  // Any download gets three tries, and a stalled one is dropped rather than waited for.
  const get = async (f, ms, heard) => {
    for (let k = 0; ; k++) {
      // Silence, not slowness, is what gives up: every piece that arrives starts the wait again.
      const stop = new AbortController(); let t = setTimeout(() => stop.abort(), ms * (k + 1));
      try {
        const r = await fetch(new URL(f + v, document.baseURI), { signal: stop.signal }); if (!r.ok) throw Error(f + ' ' + r.status);
        if (!r.body || !r.body.getReader) return await r.arrayBuffer();
        // Packed files do not say how large they will be once open, so a usual size stands in.
        const all = r.headers.get('content-encoding') ? 0 : +r.headers.get('content-length') || 0, rd = r.body.getReader(), got = []; let n = 0;
        for (;;) { const { done: end, value } = await rd.read(); if (end) break; got.push(value); n += value.length; clearTimeout(t); t = setTimeout(() => stop.abort(), ms * (k + 1)); heard(Math.min(1, n / (all || 2.4e6))); }
        const out = new Uint8Array(n); let o = 0; for (const p of got) { out.set(p, o); o += p.length; } return out.buffer;
      }
      catch (err) { if (k === 2) throw err; await wait(300 * (k + 1)); } finally { clearTimeout(t); }
    }
  };
  // How much of the work is really done: the download, the models and pictures, the shaders. The bar glides to each new figure and never past it.
  const part = { get: 0, make: 0, light: 0 }, WORTH = { get: 0.25, make: 0.45, light: 0.3 }, SAY = { get: 'Fetching the sky', make: 'Raising the isles', light: 'Lighting the sun' };
  const bar = document.querySelector('#bar'), fill = document.querySelector('#bar i'), pct = document.getElementById('pct'); let shownAt = 0;
  const tell = (k, x) => {
    part[k] = Math.max(part[k], Math.min(1, x)); let sum = 0; for (const n in part) sum += part[n] * WORTH[n];
    const q = Math.floor(sum * 100); if (q !== shownAt || !pct.textContent) { shownAt = q; fill.style.transform = `scaleX(${sum})`; pct.textContent = q + '%'; bar.setAttribute('aria-valuenow', q); }
    if (!cover.classList.contains('ask')) say.textContent = SAY[part.get < 1 ? 'get' : part.make < 1 ? 'make' : 'light'];
  };
  tell('get', 0); const download = get('shatterdrift.wasm', 20000, (x) => tell('get', x * 0.97)); download.catch(() => {});
  let slow = 0; const patient = () => { clearTimeout(slow); slow = setTimeout(() => ask('This is taking longer than it should. It may still start by itself.'), 45000); }; patient();
  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); if (document.hidden) document.addEventListener('visibilitychange', () => again('graphics lost'), { once: true }); else again('graphics lost'); });
  try {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.VM_KEEP });
  const fail = (m) => { ask(m); throw Object.assign(Error(m), { told: true }); };
  if (!gl) fail('Shatterdrift draws with WebGL2, and this browser is not offering it. Turning on hardware acceleration, or opening the page in a current Chrome, Edge, Firefox or Safari, usually helps.');
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  if (!hdr) fail('This graphics card cannot draw the light Shatterdrift needs. A newer device or browser will.');
  gl.getExtension('OES_texture_float_linear');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const parallel = gl.getExtension('KHR_parallel_shader_compile');

  const bytes = await download, module = await WebAssembly.compile(bytes); tell('get', 1); patient();
  const e = (await WebAssembly.instantiate(module, {})).exports;
  if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const q = new URLSearchParams(location.search);
  const touch = q.has('touch') || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);

  // ── input: a flat array of floats Blood reads every frame ──
  // 0 dt, 1-2 canvas, 3-4 mouse travel, 5 buttons held, 6 wheel, 7 touch, 8 pointer locked, 9 buttons pressed, 10-11 pointer place, 12 pointer refused, 13 player gone, 14 full screen (1 on, 2 not to be had),
  // 16+ keys (1 held, 2 pressed), 64-67 sticks, 68-69 triggers, 70 pad buttons, 80+ touches (id + 1, x, y).
  const N_IN = 128, inPtr = e.blood_alloc(N_IN * 4, 16) >>> 0;
  const keys = new Set(), pressed = new Set(), touches = new Map();
  let mdx = 0, mdy = 0, buttons = 0, struck = 0, wheel = 0, px = 0.5, py = 0.5, want = 0;
  const CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space', 'ShiftLeft', 'ControlLeft', 'KeyC', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyV', 'KeyG', 'KeyT', 'KeyB', 'KeyH', 'KeyM', 'Tab', 'Enter', 'Escape', 'KeyP', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyX', 'KeyZ'];
  const locked = () => document.pointerLockElement === canvas;
  // Inside another page's frame the browser may refuse to hand the pointer over. Then the view turns with the free pointer, keeps turning while it rests
  // against the edge, and a drag goes on past it. `held` once it has ever been ours; `away` tells Blood the player has gone.
  let refused = 0, loose = false, held = false, away = 0, escAt = -9e9, edge = [0, 0], full = false;
  const denied = () => { if (held || touch) return; if (++refused >= 2) { loose = true; canvas.style.cursor = 'crosshair'; } };
  document.addEventListener('pointerlockerror', denied);
  document.addEventListener('pointerlockchange', () => {
    if (locked()) { held = true; loose = false; canvas.style.cursor = ''; return; }
    // The browser keeps the Escape that frees the pointer to itself, so losing the pointer is what pauses.
    keys.clear(); buttons = 0; if ((want & 1) && performance.now() - escAt > 300) away = 1;
  });
  // Blood says when it wants the pointer; browsers only hand it over during a press.
  const take = (o) => { try { const r = o ? canvas.requestPointerLock(o) : canvas.requestPointerLock(); return r && r.catch ? r : Promise.resolve(); } catch (err) { return Promise.reject(err); } };
  let asking = false;
  const grab = () => {
    if (!(want & 1) || touch || locked() || loose || asking) return; asking = true;
    if (!canvas.requestPointerLock) { loose = true; return; }
    // Raw motion first; a browser without it gets the plain request. Just after Escape both are turned down for a second, so it is asked once more.
    take({ unadjustedMovement: true }).catch(() => take()).catch(() => { denied(); if (held) setTimeout(grab, 1300); }).finally(() => { asking = false; });
  };
  const wide = () => { const d = document, r = d.documentElement; try { if (d.fullscreenElement) d.exitFullscreen(); else r.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (touch && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {}); } catch {} };
  addEventListener('keydown', (ev) => { if (CODES.includes(ev.code)) { if (!ev.metaKey) ev.preventDefault(); if (!ev.repeat) { keys.add(ev.code); pressed.add(ev.code); } if (ev.code === 'Escape') escAt = performance.now(); wake(); if (ev.code !== 'Escape') grab(); } if (ev.code === 'Enter' && ev.altKey) { pressed.delete('Enter'); wide(); } });
  addEventListener('keyup', (ev) => keys.delete(ev.code));
  addEventListener('blur', () => { keys.clear(); buttons = 0; edge = [0, 0]; if (!document.hasFocus()) away = 1; });
  const place_ = (ev) => { px = ev.clientX / innerWidth; py = ev.clientY / innerHeight; if (loose) { const e = (q) => q < 0.07 ? (q - 0.07) / 0.07 : q > 0.93 ? (q - 0.93) / 0.07 : 0; edge = [Math.max(-1, Math.min(1, e(px))), Math.max(-1, Math.min(1, e(py)))]; } };
  canvas.addEventListener('pointerdown', (ev) => { if (loose && ev.pointerType === 'mouse') try { canvas.setPointerCapture(ev.pointerId); } catch {} });
  document.addEventListener('mouseleave', () => { if (!buttons) edge = [0, 0]; });
  canvas.addEventListener('mousedown', (ev) => { canvas.focus({ preventScroll: true }); ev.preventDefault(); buttons |= 1 << ev.button; struck |= 1 << ev.button; place_(ev); wake(); grab(); });
  addEventListener('mouseup', (ev) => { buttons &= ~(1 << ev.button); });
  // Some browsers report one wild jump just after the pointer is taken; it is dropped.
  addEventListener('mousemove', (ev) => { if ((locked() || loose || buttons) && Math.abs(ev.movementX) < 400 && Math.abs(ev.movementY) < 400) { mdx += ev.movementX; mdy += ev.movementY; } place_(ev); });
  canvas.addEventListener('wheel', (ev) => { wheel += ev.deltaY; ev.preventDefault(); }, { passive: false });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  // A press shorter than one frame still has to reach Blood once.
  const ended = new Set(), release = (id) => { if (touches.has(id)) ended.add(id); };
  const onTouch = (ev) => {
    ev.preventDefault(); wake();
    for (const t of ev.changedTouches) {
      if (ev.type === 'touchend' || ev.type === 'touchcancel') release(t.identifier);
      else { ended.delete(t.identifier); touches.set(t.identifier, [t.clientX / innerWidth, t.clientY / innerHeight, (t.identifier >>> 0) % 499]); }
    }
  };
  for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(n, onTouch, { passive: false });

  // ── GPU replay ──
  const P = [], T = [], TK = [], TF = [], FB = [], B = [], V = [];
  const kind = [gl.TEXTURE_2D, gl.TEXTURE_2D_ARRAY, gl.TEXTURE_3D, gl.TEXTURE_CUBE_MAP];
  const fmts = [
    [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE], [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
    [gl.R11F_G11F_B10F, gl.RGB, gl.FLOAT], [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], [gl.RGBA32F, gl.RGBA, gl.FLOAT],
    [gl.R8, gl.RED, gl.UNSIGNED_BYTE], [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]];
  const attrT = [gl.FLOAT, gl.UNSIGNED_BYTE, gl.BYTE], bufT = [gl.ARRAY_BUFFER, gl.ELEMENT_ARRAY_BUFFER, gl.UNIFORM_BUFFER];
  const none = gl.createVertexArray(), dec = new TextDecoder(), dArr = new Float32Array(32);
  let cur = null, dLo = 32, dHi = 0;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const shader = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const check = (p) => {
    p.ok = true;
    if (!gl.getProgramParameter(p.o, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(p.v), gl.getShaderInfoLog(p.f), gl.getProgramInfoLog(p.o)].join('\n');
      console.error('program ' + p.id + '\n' + log); fail('Shader ' + p.id + ' failed: ' + log.slice(0, 400));
    }
    gl.useProgram(p.o);
    for (const [i, n] of ['Frame', 'View'].entries()) { const b = gl.getUniformBlockIndex(p.o, n); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p.o, b, i); }
    for (let i = 0; i < 17; i++) { const l = gl.getUniformLocation(p.o, 's' + i); if (l) gl.uniform1i(l, i); }
    p.d = gl.getUniformLocation(p.o, 'D');
  };
  const flush = () => { if (cur && cur.d && dHi > 0) { gl.uniform4fv(cur.d, dArr, 0, 32); dHi = 0; } };
  function run(w, f, n) {
    let i = 0;
    const text = () => { const len = w[i++], s = dec.decode(new Uint8Array(w.buffer, w.byteOffset + i * 4, len).slice()); i += (len + 3) >> 2; return s; };
    while (i < n) {
      switch (w[i++]) {
        case 1: {
          const id = w[i++], d = text(), v = text(), fr = text(), head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DArrayShadow;\n';
          const p = { id, o: gl.createProgram(), v: shader(gl.VERTEX_SHADER, head + d + v), f: shader(gl.FRAGMENT_SHADER, head + d + fr) };
          gl.attachShader(p.o, p.v); gl.attachShader(p.o, p.f); gl.linkProgram(p.o); P[id] = p; break;
        }
        case 2: {
          const [id, k, fm, W, H, D, lv, fl] = w.subarray(i, i += 8), t = kind[k];
          if (T[id]) gl.deleteTexture(T[id]);
          T[id] = gl.createTexture(); TK[id] = t; TF[id] = fmts[fm]; gl.activeTexture(gl.TEXTURE17); gl.bindTexture(t, T[id]);
          const levels = lv || (Math.log2(Math.max(W, H)) | 0) + 1;
          if (k === 1 || k === 2) gl.texStorage3D(t, levels, fmts[fm][0], W, H, D); else gl.texStorage2D(t, levels, fmts[fm][0], W, H);
          gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, fl & 1 ? gl.LINEAR : gl.NEAREST);
          gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, fl & 2 ? gl.LINEAR_MIPMAP_LINEAR : fl & 1 ? gl.LINEAR : gl.NEAREST);
          for (const x of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(t, x, fl & 4 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
          if (fm === 7) { gl.texParameteri(t, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(t, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
          if (aniso && fl & 4) gl.texParameterf(t, aniso.TEXTURE_MAX_ANISOTROPY_EXT, touch ? 4 : 16);
          break;
        }
        case 3: {
          const [id, W, H, z, D, c] = w.subarray(i, i += 6), F = TF[id], t = TK[id];
          const src = F[2] === gl.FLOAT ? f.subarray(i, i + c) : new Uint8Array(w.buffer, w.byteOffset + i * 4, c * 4); i += c;
          gl.activeTexture(gl.TEXTURE17); gl.bindTexture(t, T[id]);
          if (t === gl.TEXTURE_2D) gl.texSubImage2D(t, 0, 0, z, W, H, F[1], F[2], src); else gl.texSubImage3D(t, 0, 0, 0, z, W, H, D, F[1], F[2], src);
          break;
        }
        case 4: { const id = w[i++]; gl.activeTexture(gl.TEXTURE17); gl.bindTexture(TK[id], T[id]); gl.generateMipmap(TK[id]); break; }
        case 5: {
          const [id, c, l, d, dl, ms, W, H] = w.subarray(i, i += 8);
          if (FB[id]) { gl.deleteFramebuffer(FB[id].o); for (const r of FB[id].r) gl.deleteRenderbuffer(r); }
          const fb = FB[id] = { o: gl.createFramebuffer(), r: [] }; gl.bindFramebuffer(gl.FRAMEBUFFER, fb.o);
          if (ms > 1) {
            const s = Math.min(ms, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 1);
            for (const [a, fm] of [[gl.COLOR_ATTACHMENT0, gl.RGBA16F], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) {
              const r = gl.createRenderbuffer(); fb.r.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
              gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fm, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r);
            }
          } else {
            const at = (p, x, y) => { if (!x) return; const t = TK[x]; if (t === gl.TEXTURE_2D) gl.framebufferTexture2D(gl.FRAMEBUFFER, p, t, T[x], 0); else if (t === gl.TEXTURE_CUBE_MAP) gl.framebufferTexture2D(gl.FRAMEBUFFER, p, gl.TEXTURE_CUBE_MAP_POSITIVE_X + y, T[x], 0); else gl.framebufferTextureLayer(gl.FRAMEBUFFER, p, T[x], 0, y); };
            at(gl.COLOR_ATTACHMENT0, c, l); at(gl.DEPTH_ATTACHMENT, d, dl);
            if (!c) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
          }
          const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.error('target', id, st.toString(16));
          break;
        }
        case 6: { const id = w[i++], W = w[i++], H = w[i++]; gl.bindFramebuffer(gl.FRAMEBUFFER, id ? FB[id].o : null); gl.viewport(0, 0, W, H); break; }
        case 7: { const m = w[i++]; gl.depthMask(true); gl.colorMask(true, true, true, true); st = -1; gl.clearColor(0, 0, 0, 0); gl.clear((m & 1 ? gl.COLOR_BUFFER_BIT : 0) | (m & 2 ? gl.DEPTH_BUFFER_BIT : 0)); break; }
        case 8: {
          const [s, d, W, H] = w.subarray(i, i += 4);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, FB[s].o); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, FB[d].o);
          gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
          gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); break;
        }
        case 9: {
          const id = w[i++], k = bufT[w[i++]], c = w[i++], had = B[id]; gl.bindVertexArray(null);
          if (!had) B[id] = gl.createBuffer(); gl.bindBuffer(k, B[id]); gl.bufferData(k, w.subarray(i, i + c), had ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); i += c; break;
        }
        case 10: {
          const id = w[i++], vb = w[i++], ib = w[i++], sd = w[i++], c = w[i++];
          if (V[id]) gl.deleteVertexArray(V[id]); V[id] = gl.createVertexArray(); gl.bindVertexArray(V[id]); gl.bindBuffer(gl.ARRAY_BUFFER, B[vb]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B[ib]);
          for (let a = 0; a < c; a++, i += 5) { gl.enableVertexAttribArray(w[i]); gl.vertexAttribPointer(w[i], w[i + 1], attrT[w[i + 2]], !!w[i + 3], sd, w[i + 4]); }
          gl.bindVertexArray(null); break;
        }
        case 11: { cur = P[w[i++]]; if (!cur.ok) check(cur); gl.useProgram(cur.o); dHi = 32; break; }
        case 12: { gl.activeTexture(gl.TEXTURE0 + w[i++]); const id = w[i++]; if (T[id]) gl.bindTexture(TK[id], T[id]); break; }
        case 13: { const s = w[i++]; gl.bindBufferBase(gl.UNIFORM_BUFFER, s, B[w[i++]]); break; }
        case 14: {
          const s = w[i++]; if (s === st) break; st = s; const on = (c, b) => s & b ? gl.enable(c) : gl.disable(c);
          on(gl.DEPTH_TEST, 1); gl.depthMask(!!(s & 2)); on(gl.CULL_FACE, 4); gl.cullFace(s & 32 ? gl.FRONT : gl.BACK);
          if (s & 536) { gl.enable(gl.BLEND); const a = s & 16 ? gl.ONE : s & 512 ? gl.SRC_ALPHA : gl.ONE_MINUS_SRC_ALPHA; s & 1024 ? gl.blendFuncSeparate(gl.ONE, a, gl.ZERO, gl.ONE) : gl.blendFunc(gl.ONE, a); } else gl.disable(gl.BLEND);
          on(gl.POLYGON_OFFSET_FILL, 64); if (s & 64) gl.polygonOffset(2, 3); gl.depthFunc(s & 128 ? gl.LEQUAL : gl.LESS); const c = !(s & 256); gl.colorMask(c, c, c, c); break;
        }
        case 15: { const s = w[i++] * 4; for (let k = 0; k < 4; k++) dArr[s + k] = f[i++]; dHi = 32; break; }
        case 16: { flush(); gl.bindVertexArray(V[w[i]]); gl.drawElementsInstanced(gl.TRIANGLES, w[i + 2], gl.UNSIGNED_INT, w[i + 1] * 4, w[i + 3]); i += 4; break; }
        case 17: { flush(); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLES, 0, w[i], w[i + 1]); i += 2; break; }
        case 18: {
          // Copies part of a finished picture into a texture: target, texture, from x y, to x y, size.
          const [s, t, sx, sy, dx, dy, W, H] = w.subarray(i, i += 8);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, FB[s].o); gl.activeTexture(gl.TEXTURE17); gl.bindTexture(TK[t], T[t]);
          gl.copyTexSubImage2D(TK[t], 0, dx, dy, sx, sy, W, H); break;
        }
        default: fail('bad GPU command ' + w[i - 1] + ' at ' + (i - 1) + '/' + n);
      }
    }
  }
  let st = -1;

  // ── sound: a second copy of the Blood module mixes on the audio thread ──
  // Every sound is synthesised in Blood; browsers only let it start on a press.
  let audio = null;
  const quiet = q.has('mute');
  async function startAudio() {
    if (audio || quiet) return; audio = { state: 'starting' };
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); audio.ctx = ctx; ctx.resume();
      const opt = { outputChannelCount: [2], numberOfInputs: 0, processorOptions: { bytes: bytes.slice(0) } };
      let post, node;
      if (ctx.audioWorklet) try {
        await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([document.getElementById('mixer').textContent], { type: 'text/javascript' })));
        node = new AudioWorkletNode(ctx, 'blood', opt); post = (m) => node.port.postMessage(m); audio.path = 'worklet';
      } catch (err) { console.warn('worklet:', err.message); }
      if (!node) {
        const m = new BloodMixer(bytes, ctx.sampleRate); node = ctx.createScriptProcessor(1024, 0, 2);
        node.onaudioprocess = (ev) => m.render(ev.outputBuffer.getChannelData(0), ev.outputBuffer.getChannelData(1)); post = (x) => m.take(x); audio.path = 'page';
      }
      node.connect(ctx.destination); audio.node = node; audio.post = post; audio.state = 'ready';
    } catch (err) { console.warn('no sound:', err.message); audio.state = err.message; }
  }
  function wake() { startAudio(); if (audio && audio.ctx && audio.ctx.state !== 'running' && !document.hidden) audio.ctx.resume(); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { away = 1; keys.clear(); buttons = 0; touches.clear(); }
    if (!audio || !audio.ctx) return; if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume();
  });

  // ── frame loop ──
  let cap = 1 << 22, cmd = e.blood_alloc(cap, 16) >>> 0;
  const h = e.vm_open(Number(q.get('seed') || 7) >>> 0, touch ? 1 : 0);
  // Settings and records survive a reload where the browser allows it.
  const save = 'shatterdrift.1';
  try { const v = JSON.parse(localStorage.getItem(save)); if (v && v.length === 16) { new Uint32Array(e.memory.buffer, inPtr, 16).set(v); e.vm_restore(h, inPtr, 16); } } catch {}
  const N_SND = 256, sndPtr = e.blood_alloc(N_SND * 4, 16) >>> 0;
  let last = performance.now(), trapped = false;
  let wish = '', wishAt = 0, sized = false;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, touch ? 2 : 1.5), W = Math.max(2, Math.round(innerWidth * dpr)), H = Math.max(2, Math.round(innerHeight * dpr));
    if (canvas.width === W && canvas.height === H) { wish = ''; return; }
    // While an edge is being dragged the picture only stretches; new targets are made once it rests.
    const now = performance.now(); if (wish !== W + 'x' + H) { wish = W + 'x' + H; wishAt = now; } if (sized && now - wishAt < 140) return;
    canvas.width = W; canvas.height = H; sized = true;
  }
  function frame(dt) {
    resize();
    const a = new Float32Array(e.memory.buffer, inPtr, N_IN); a.fill(0);
    a[0] = dt; a[1] = canvas.width; a[2] = canvas.height; a[3] = mdx; a[4] = mdy; a[5] = buttons; a[6] = wheel; a[7] = touch ? 1 : 0; a[8] = locked() ? 1 : 0; a[9] = struck; a[10] = px; a[11] = py; if (loose && (want & 1)) { a[3] += edge[0] * 900 * dt; a[4] += edge[1] * 500 * dt; }
    a[12] = loose ? 1 : 0; a[13] = away; a[14] = document.fullscreenElement ? 1 : document.fullscreenEnabled ? 0 : 2; mdx = mdy = wheel = struck = away = 0;
    CODES.forEach((c, k) => { a[16 + k] = pressed.has(c) ? 2 : keys.has(c) ? 1 : 0; }); pressed.clear();
    let pad = null; try { pad = [...navigator.getGamepads()].find(Boolean); } catch {}
    if (pad) { for (let k = 0; k < 4; k++) a[64 + k] = pad.axes[k] || 0; a[68] = pad.buttons[7]?.value || 0; a[69] = pad.buttons[6]?.value || 0; let m = 0; pad.buttons.forEach((b, k) => { if (b.pressed) m |= 1 << k; }); a[70] = m; }
    let k = 80; for (const t of touches.values()) { if (k > 107) break; a[k++] = t[2] + 1; a[k++] = t[0]; a[k++] = t[1]; } for (const id of ended) touches.delete(id); ended.clear();
    let n = e.vm_step(h, inPtr, N_IN) >>> 0;
    if (n * 4 > cap) { e.blood_free(cmd, cap); cap = n * 5; cmd = e.blood_alloc(cap, 16) >>> 0; if (!cmd) fail('Out of memory.'); }
    n = e.vm_pull(h, cmd, cap >> 2) >>> 0;
    run(new Uint32Array(e.memory.buffer, cmd, n), new Float32Array(e.memory.buffer, cmd, n), n);
    if (e.vm_save(h, inPtr, 16)) { try { localStorage.setItem(save, JSON.stringify([...new Uint32Array(e.memory.buffer, inPtr, 16)])); } catch {} }
    want = e.vm_want(h) >>> 0; if (want & 2) wide(); if (!(want & 1) && locked()) document.exitPointerLock();
    e.vm_sound(h, sndPtr, N_SND); if (audio && audio.post) audio.post(new Float32Array(e.memory.buffer, sndPtr, N_SND).slice());
  }
  window.vm = { e, h, frame, keys, pressed, touches, gl, canvas, audio: () => audio };

  // ── start-up: models here, pictures in workers, shaders on the driver's own threads, all at the same time ──
  const jobs = e.vm_jobs() >>> 0, room = 48 << 20, made = new Set();
  // A job's words start with what Blood wants to remember about it (where each part of a model begins), then GPU commands.
  const place = (k, w) => {
    if (made.has(k)) return; made.add(k); const c = w[0];
    if (c) { const p = e.blood_alloc(c * 4, 16) >>> 0; new Uint32Array(e.memory.buffer, p, c).set(w.subarray(1, 1 + c)); e.vm_accept(h, k, p, c); e.blood_free(p, c * 4); }
    const g = w.subarray(1 + c); run(g, new Float32Array(g.buffer, g.byteOffset, g.length), g.length); tell('make', made.size / (jobs + 1)); patient();
  };
  const draw = (k) => { const p = e.blood_alloc(room, 16) >>> 0, n = e.vm_job(k, touch ? 1 : 0, p, room >> 2) >>> 0, w = new Uint32Array(e.memory.buffer, p, n).slice(); e.blood_free(p, room); return w; };
  const code = `onmessage=async({data:{m,t,k}})=>{if(m){self.e=(await WebAssembly.instantiate(m,{})).exports;e.__wasm_call_ctors&&e.__wasm_call_ctors();self.t=t;self.p=e.blood_alloc(${room},16)>>>0;postMessage({});return}
    const n=e.vm_job(k,self.t,p,${room >> 2})>>>0,w=new Uint32Array(e.memory.buffer,p,n).slice();postMessage({k,w},[w.buffer])}`;
  const early = []; let canPlace = false, next = 0, heard = performance.now(); const crew = [];
  const order = [...Array(jobs).keys()];
  try {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    for (let i = Math.min(touch ? 2 : 4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)); i--;) {
      const c = new Worker(url); crew.push(c); c.postMessage({ m: module, t: touch ? 1 : 0 });
      c.onmessage = ({ data: { k, w } }) => { heard = performance.now(); if (w) canPlace ? place(k, w) : early.push([k, w]); if (next < jobs) c.postMessage({ k: order[next++] }); else c.idle = true; };
      c.onerror = (ev) => { ev.preventDefault(); c.terminate(); const at = crew.indexOf(c); if (at >= 0) crew.splice(at, 1); };
    }
  } catch (err) { console.warn('no workers:', err.message); }
  frame(0.016); canPlace = true; await wait(0);
  for (let i = 0; i < 2; i++) { frame(0.016); await wait(0); }
  for (const [k, w] of early) place(k, w);
  while (made.size < jobs) {
    // Workers missing or silent: draw what is left here, so the game always starts.
    if (!crew.length || performance.now() - heard > 4000) { for (const k of order) if (!made.has(k)) { place(k, draw(k)); await wait(0); } } else await wait(8);
  }
  for (const c of crew) c.terminate();
  place(jobs, draw(jobs));
  const first = P.filter((p) => p && e.vm_needs(p.id)); let left = first.slice();
  while (left.length) {
    const was = left.length;
    if (parallel) left = left.filter((p) => !gl.getProgramParameter(p.o, parallel.COMPLETION_STATUS_KHR)); else check(left.pop());
    if (left.length !== was) patient(); tell('light', 0.96 * (1 - left.length / first.length)); if (left.length) await wait(parallel ? 12 : 0);
  }
  for (const p of first) if (!p.ok) check(p);
  while (!innerWidth || !innerHeight) await wait(50);
  clearTimeout(slow); unask();
  // The first frames after this take the heroes' portraits.
  if (window.VM_KEEP) { for (let i = 0; i < 5; i++) frame(0.016); cover.remove(); window.vmReady = true; return; }
  let shown = 0, fence = null; last = performance.now();
  (function loop(now) {
    if (trapped) return; requestAnimationFrame(loop);
    if (fence) { if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) { last = now; return; } fence = null; reveal(); }
    const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)) || 0.016; last = now;
    try { frame(dt); } catch (err) { trapped = true; console.error(err); if (!gl.isContextLost() && !err.told) again(err.message); return; }
    // The curtain goes up once the graphics card has really finished a picture, never on black.
    if (++shown === 7) { tell('light', 1); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
  })(last);
  function reveal() { cover.style.opacity = 0; cover.style.pointerEvents = 'none'; performance.mark('playing'); setTimeout(() => { if (!trapped) cover.remove(); cover.style.pointerEvents = ''; }, 500); }
  } catch (err) { clearTimeout(slow); if (!err.told && !gl_lost()) again(err.message); throw err; }
  function gl_lost() { const g = canvas.getContext('webgl2'); return g && g.isContextLost(); }
})();
