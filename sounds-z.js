// Sounds, entry Z.
'use strict';
// The idea: everything is iron, stone or a furnace. Weight comes from low tones driven into
// distortion (so a tablet can play their overtones), struck steel, and tumbling debris.
// Noise is never left alone: it is either a few milliseconds of impact, or broken into lumps.
(() => {
  const S = THRUST_SOUND;
  // trim: the measured level correction for a sound, a number or a function of its values
  const add = (sound, name, text, play, trim) => S.addVariants(sound, [{
    id: 'z', name, text,
    play(d, t, o, k) {
      const q = o || {}, out = k.ac.createGain();
      out.gain.value = typeof trim === 'function' ? trim(q) : trim === undefined ? 1 : trim;
      out.connect(d);
      play(out, t, q, k);
    },
  }]);
  const loud = o => (o && o.v !== undefined ? o.v : 1);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- building blocks ----------
  const curves = {};
  function tanhCurve(amount) {
    if (!curves[amount]) {
      const c = new Float32Array(1025), top = Math.tanh(amount);
      for (let i = 0; i < 1025; i++) c[i] = Math.tanh((i / 512 - 1) * amount) / top;
      curves[amount] = c;
    }
    return curves[amount];
  }
  function gain(k, value) {
    const g = k.ac.createGain();
    g.gain.value = value;
    return g;
  }
  function filter(k, type, f, q) {
    const b = k.ac.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q === undefined ? 0.7 : q;
    return b;
  }
  function shaper(k, amount) {
    const s = k.ac.createWaveShaper();
    s.curve = tanhCurve(amount);
    s.oversample = '2x';
    return s;
  }
  // rise to peak, optional hold, fall by 54 dB, then truly to zero
  function env(p, t, peak, attack, dur, hold) {
    const a = Math.max(0.001, attack), h = hold || 0;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    if (h) p.setValueAtTime(peak, t + a + h);
    p.exponentialRampToValueAtTime(peak * 0.002, t + Math.max(dur, a + h + 0.02));
    p.linearRampToValueAtTime(0, t + Math.max(dur, a + h + 0.02) + 0.03);
  }
  function osc(k, type, f, t, dur) {
    const x = k.ac.createOscillator();
    x.type = type;
    x.frequency.setValueAtTime(f, t);
    k.track(x, t, dur);
    return x;
  }
  function noise(k, buf, t, dur, rate) {
    const s = k.ac.createBufferSource();
    s.buffer = buf; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
    return s;
  }

  // Heavy tone: oscillators -> distortion -> closing low-pass -> envelope. (count + 4 nodes)
  // The distortion sits before the envelope, so the overtones stay for the whole sound.
  function drive(k, d, t, p) {
    const dur = p.dur, pre = gain(k, p.push || 0.6), sh = shaper(k, p.amount || 4);
    const lp = filter(k, 'lowpass', p.lp0, p.q || 0.8), g = gain(k, 0);
    for (const m of p.voices || [1, 1.007]) {
      const x = osc(k, p.type || 'sawtooth', p.f0 * m, t, dur);
      if (p.f1) x.frequency.exponentialRampToValueAtTime(p.f1 * m, t + dur * (p.sweep || 0.8));
      x.connect(pre);
    }
    if (p.lpMid) {
      lp.frequency.setValueAtTime(p.lp0, t);
      lp.frequency.exponentialRampToValueAtTime(p.lpMid, t + p.lpAt);
      lp.frequency.exponentialRampToValueAtTime(p.lp1, t + dur);
    } else if (p.lp1) {
      lp.frequency.setValueAtTime(p.lp0, t);
      lp.frequency.exponentialRampToValueAtTime(p.lp1, t + dur * (p.lpSweep || 0.8));
    }
    env(g.gain, t, p.gain, p.attack || 0.004, dur, p.hold);
    pre.connect(sh); sh.connect(lp); lp.connect(g); g.connect(d);
  }

  // Tearing metal: frequency modulation at a clashing ratio, distorted. (6 nodes)
  function tear(k, d, t, p) {
    const c = osc(k, 'sine', p.f0, t, p.dur), m = osc(k, 'sawtooth', p.f0 * p.ratio, t, p.dur);
    const dep = gain(k, 0), sh = shaper(k, p.amount || 3), lp = filter(k, 'lowpass', p.lp || 2200, 0.7), g = gain(k, 0);
    c.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
    m.frequency.exponentialRampToValueAtTime(p.f1 * p.ratio * (p.bend || 0.8), t + p.dur);
    dep.gain.setValueAtTime(p.f0 * p.index, t);
    dep.gain.exponentialRampToValueAtTime(p.f0 * (p.index1 || 0.3), t + p.dur);
    env(g.gain, t, p.gain, p.attack || 0.004, p.dur, p.hold);
    m.connect(dep); dep.connect(c.frequency);
    c.connect(sh); sh.connect(lp); lp.connect(g); g.connect(d);
  }

  // Struck steel: clashing partials that lose their top first. hits: [[time, level, seconds], ...]
  // One bank of oscillators, struck as often as wanted. (partials + 2 nodes)
  function steel(k, d, t, p) {
    const hits = p.hits || [[0, 1, p.dur]];
    const last = hits[hits.length - 1], end = last[0] + last[2];
    const lp = filter(k, 'lowpass', p.top || 3000, 0.6), g = gain(k, 0);
    for (const r of p.partials || [1, 1.47, 2.09, 2.76]) {
      const x = osc(k, p.type || 'triangle', p.f * r, t, end);
      if (p.bend) x.frequency.exponentialRampToValueAtTime(p.f * r * p.bend, t + end);
      x.connect(lp);
    }
    hits.forEach((h, i) => {
      const next = i + 1 < hits.length ? hits[i + 1][0] : 1e9;
      const at = t + h[0], stop = Math.min(h[2], next - h[0] - 0.004), v = p.gain * h[1];
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + 0.0015);
      g.gain.exponentialRampToValueAtTime(v * 0.002, at + stop);
      g.gain.linearRampToValueAtTime(0, at + stop + 0.003);
      lp.frequency.setValueAtTime(p.top || 3000, at);
      lp.frequency.exponentialRampToValueAtTime(p.low || 500, at + stop);
    });
    lp.connect(g); g.connect(d);
  }

  // Blows: one low oscillator struck several times, each a fall from f0 to f1. It is driven
  // before its envelope and lifted around 520 Hz, so the overtones a tablet can play last as
  // long as the note does. blows: [[time, f0, f1, seconds, level, attack], ...]  (4 nodes)
  function blows(k, d, t, p) {
    const b = p.blows, last = b[b.length - 1];
    const x = osc(k, p.type || 'triangle', b[0][1], t, last[0] + last[3] + 0.02), g = gain(k, 0);
    const sh = shaper(k, p.push || 3), mid = filter(k, 'peaking', 520, 0.6);
    mid.gain.value = p.mid === undefined ? 10 : p.mid;
    b.forEach((h, i) => {
      const next = i + 1 < b.length ? b[i + 1][0] : 1e9;
      const at = t + h[0], stop = Math.min(h[3], next - h[0] - 0.006), a = h[5] || 0.004, v = 0.62 * p.gain * h[4];
      x.frequency.setValueAtTime(h[1], at);
      x.frequency.exponentialRampToValueAtTime(h[2], at + stop * 0.75);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + a);
      g.gain.exponentialRampToValueAtTime(v * 0.003, at + stop);
      g.gain.linearRampToValueAtTime(0, at + stop + 0.004);
    });
    x.connect(sh); sh.connect(mid); mid.connect(g); g.connect(d);
  }

  // Lumps: noise whose loudness is a run of separate tumbling impacts, never a steady hiss.
  // hits: [[time, level, seconds], ...], else `count` of them thin out over dur. (3 nodes)
  function lumps(k, d, t, p) {
    const n = 220, dur = p.dur, c = new Float32Array(n);
    const hits = p.hits || [];
    if (!p.hits) for (let i = 0; i < p.count; i++) {
      const u = i / p.count;
      hits.push([dur * 0.86 * Math.pow(u, 1.35) * (i ? rnd(0.9, 1.1) : 0), (i ? rnd(0.55, 1) : 1) * Math.pow(1 - u, p.fade || 1.1), rnd(0.1, 0.2) * dur + 0.03]);
    }
    const rise = p.attack || 0.004;
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1) * dur;
      let y = 0;
      for (const h of hits) if (s >= h[0]) y = Math.max(y, h[1] * Math.min(1, (s - h[0] + 0.001) / rise) * Math.exp(-(s - h[0]) / h[2] * 2.6));
      c[i] = p.gain * y * Math.min(1, (n - 1 - i) / 12);
    }
    const src = noise(k, k[p.buf || 'pink'], t, dur, p.rate), f = filter(k, p.type || 'lowpass', p.f0, p.q || 0.9), g = gain(k, 0);
    f.frequency.setValueAtTime(p.f0, t);
    f.frequency.exponentialRampToValueAtTime(p.f1 || p.f0, t + dur);
    g.gain.setValueCurveAtTime(c, t, dur);
    src.connect(f); f.connect(g); g.connect(d);
    if (p.grit) { const s = gain(k, p.grit); g.connect(s); s.connect(k.grit); }
  }

  // Pieces: many short pitched knocks from one voice. ratio adds a clashing modulator, which
  // turns a stone knock into a scrap-metal clink. (2 nodes, 4 with ratio)
  function pieces(k, d, t, p) {
    const at = [];
    if (p.at) at.push(...p.at);
    else for (let i = 0; i < p.count; i++) at.push(p.from + p.dur * Math.pow((i + rnd(0, 0.7)) / p.count, p.curve || 1.4));
    for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + 0.016);
    const len = p.len || 0.09, total = at[at.length - 1] + len, x = osc(k, p.type || 'triangle', 200, t, total), g = gain(k, 0);
    let m, dep;
    if (p.ratio) {
      m = osc(k, 'sine', 200, t, total); dep = gain(k, 0);
      m.connect(dep); dep.connect(x.frequency);
    }
    at.forEach((a, i) => {
      const s = t + a, stop = Math.min(len, (i + 1 < at.length ? at[i + 1] - a : 9) - 0.002);
      const f = p.notes ? p.notes[i % p.notes.length] : rnd(p.lo, p.hi), v = p.gain * (p.even ? 1 : rnd(0.5, 1) * (1 - 0.65 * i / at.length));
      x.frequency.setValueAtTime(f, s);
      if (!p.ratio) x.frequency.exponentialRampToValueAtTime(f * (p.drop || 0.6), s + stop);
      else { m.frequency.setValueAtTime(f * p.ratio, s); dep.gain.setValueAtTime(f * (p.index || 1.6), s); dep.gain.linearRampToValueAtTime(f * 0.1, s + stop); }
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(v, s + 0.0015);
      g.gain.exponentialRampToValueAtTime(v * 0.01, s + stop);
      g.gain.linearRampToValueAtTime(0, s + stop + 0.001);
    });
    x.connect(g); g.connect(d);
  }

  // A throat: a saw chopped by a rough flutter, distorted, through a moving mouth. (7 nodes)
  function throat(k, d, t, p) {
    const x = osc(k, 'sawtooth', p.f0, t, p.dur), l = osc(k, 'sawtooth', p.rate, t, p.dur);
    const dep = gain(k, 0.45), am = gain(k, 0.5), sh = shaper(k, 5), mouth = filter(k, 'bandpass', p.m0, p.q || 1.6), g = gain(k, 0);
    const mid = t + p.dur * (p.peak || 0.4);
    x.frequency.exponentialRampToValueAtTime(p.f0 * (p.lift || 1.25), mid);
    x.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
    l.frequency.exponentialRampToValueAtTime(p.rate1 || p.rate * 0.7, t + p.dur);
    mouth.frequency.setValueAtTime(p.m0, t);
    mouth.frequency.exponentialRampToValueAtTime(p.m1, mid);
    mouth.frequency.exponentialRampToValueAtTime(p.m2 || p.m0, t + p.dur);
    env(g.gain, t, p.gain, p.attack || 0.02, p.dur, p.hold);
    l.connect(dep); dep.connect(am.gain);
    x.connect(am); am.connect(sh); sh.connect(mouth); mouth.connect(g); g.connect(d);
  }

  // ---------- the ship ----------
  add('thud', 'Iron on stone', 'A dull, heavy knock of hull on rock, with a short damped clank and grit shaken loose when you hit hard.', (d, t, o, k) => {
    const m = clamp(((o.impact || 300) - 80) / 900, 0, 1), v = 0.32 + 0.5 * m, r = rnd(0.94, 1.06);
    blows(k, d, t, { gain: v, blows: [[0, (250 - 50 * m) * r, (105 - 40 * m) * r, 0.17 + 0.25 * m, 1, 0.002]] });
    steel(k, d, t, { f: (260 - 70 * m) * r, partials: [1, 1.47, 2.31], dur: 0.12 + 0.22 * m, gain: 0.13 * v + 0.05, top: 1500 + 900 * m, low: 350 });
    lumps(k, d, t, { count: 2 + Math.round(5 * m), dur: 0.14 + 0.42 * m, gain: 0.75 * v, f0: 1000 + 900 * m, f1: 260 });
  }, o => 0.58 + 0.12 * clamp(((o.impact || 300) - 80) / 900, 0, 1));

  add('shield', 'Swallowed blow', 'A deep electric gulp: the hit lands soft, the field bends down around it and springs back.', (d, t, o, k) => {
    const v = loud(o);
    for (const m of [1, 1.5]) {
      const x = osc(k, 'sawtooth', 164.8 * m, t, 0.55), f = filter(k, 'lowpass', 300, 5), g = gain(k, 0);
      x.frequency.exponentialRampToValueAtTime(98 * m, t + 0.13);
      x.frequency.exponentialRampToValueAtTime(164.8 * m, t + 0.42);
      f.frequency.setValueAtTime(1700, t);
      f.frequency.exponentialRampToValueAtTime(260, t + 0.14);
      f.frequency.exponentialRampToValueAtTime(1300, t + 0.33);
      f.frequency.exponentialRampToValueAtTime(300, t + 0.55);
      env(g.gain, t, 0.4 * v, 0.008, 0.55, 0.26);
      x.connect(f); f.connect(g); g.connect(d);
    }
    blows(k, d, t, { gain: 0.3 * v, blows: [[0, 230, 90, 0.24, 1, 0.006]] });
    // the skin of the field, trembling
    steel(k, d, t, { type: 'sine', f: 659.3, partials: [1, 1.012, 1.5], dur: 0.5, gain: 0.06 * v, top: 2600, low: 900, bend: 0.94 });
  }, 0.85);

  add('hull', 'Buckled plate', 'A hard metal crunch, then the frame groans and sags on a sour note: something is broken.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 0.6 * v);
    blows(k, d, t, { gain: 0.7 * v, blows: [[0, 210, 62, 0.3, 1, 0.002], [0.085, 160, 55, 0.4, 0.7, 0.002]] });
    steel(k, d, t, { type: 'square', f: 185, partials: [1, 1.414, 2.13], gain: 0.13 * v, top: 2600, low: 300, hits: [[0, 1, 0.3], [0.085, 0.8, 0.55]] });
    // the groan: two voices a tritone apart, sliding down together
    drive(k, d, t + 0.13, { voices: [1, 1.414], f0: 175, f1: 104, dur: 0.95, attack: 0.09, hold: 0.12, gain: 0.24 * v, amount: 3, lp0: 1300, lp1: 330, sweep: 1 });
    pieces(k, d, t, { count: 6, from: 0.12, dur: 0.6, lo: 300, hi: 800, ratio: 1.41, gain: 0.13 * v, len: 0.07 });
  }, 0.9);

  add('dead', 'Lights out', 'The ship bursts, tears open, and its power winds down to nothing under falling scrap.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 0.95 * v);
    blows(k, d, t, { gain: 0.95 * v, blows: [[0, 230, 60, 0.32, 0.8, 0.002], [0.24, 190, 56, 1.5, 1, 0.012]] });
    lumps(k, d, t, { dur: 2.0, gain: 1.0 * v, f0: 2300, f1: 170, hits: [[0, 0.8, 0.25], [0.24, 1, 0.6], [0.62, 0.5, 0.4], [0.95, 0.35, 0.5], [1.4, 0.2, 0.5]] });
    tear(k, d, t + 0.02, { f0: 300, f1: 90, ratio: 1.414, index: 3.5, dur: 0.8, gain: 0.32 * v, lp: 2000 });
    // the reactor running down
    drive(k, d, t + 0.45, { voices: [1, 1.012], f0: 330, f1: 41, dur: 2.4, attack: 0.25, hold: 0.7, gain: 0.2 * v, amount: 3, lp0: 1500, lp1: 180, sweep: 1 });
    pieces(k, d, t, { count: 9, from: 0.4, dur: 1.9, lo: 240, hi: 620, ratio: 1.47, gain: 0.15 * v, len: 0.13 });
  });

  add('ignite', 'Soft catch', 'A small, warm "whup" as the burner catches. Quiet enough to hear all day.', (d, t, o, k) => {
    const v = loud(o), r = rnd(0.95, 1.05);
    const x = osc(k, 'triangle', 200 * r, t, 0.2), g = gain(k, 0);
    x.frequency.exponentialRampToValueAtTime(340 * r, t + 0.05);
    x.frequency.exponentialRampToValueAtTime(230 * r, t + 0.2);
    env(g.gain, t, 0.2 * v, 0.018, 0.2);
    x.connect(g); g.connect(d);
    lumps(k, d, t, { hits: [[0, 1, 0.12]], attack: 0.015, dur: 0.17, gain: 0.2 * v, f0: 1100, f1: 400 });
  }, 0.9);

  add('laserOn', 'Contact closed', 'A tiny relay click and a breath of the laser\'s own note.', (d, t, o, k) => {
    const v = loud(o);
    pieces(k, d, t, { at: [0], notes: [740], drop: 0.35, gain: 0.13 * v, len: 0.022, even: true });
    const x = osc(k, 'triangle', 247, t, 0.13), g = gain(k, 0);
    x.frequency.exponentialRampToValueAtTime(329.6, t + 0.045);
    env(g.gain, t, 0.09 * v, 0.022, 0.13);
    x.connect(g); g.connect(d);
  });

  // ---------- rocks and ore ----------
  add('rock', 'Rolling thunderstone', 'Stone gives way with a deep swell, then rolls apart in lumps. Big ones roll for two seconds, small ones just crumble.', (d, t, o, k) => {
    const v = loud(o), size = o.size || 2, r = rnd(0.9, 1.1);
    if (size >= 3) {
      // two waves of the same blow: it swells, sinks, and heaves again
      blows(k, d, t, { gain: 1.0 * v, mid: 13, blows: [[0, 150 * r, 72 * r, 0.3, 0.8, 0.028], [0.2, 165 * r, 62 * r, 1.9, 1, 0.06]] });
      drive(k, d, t, { type: 'triangle', voices: [1, 1.36], f0: 210 * r, f1: 84 * r, dur: 1.5, attack: 0.12, hold: 0.16, gain: 0.42 * v, amount: 5, lp0: 1300, lp1: 330 });
      lumps(k, d, t, { count: 11, dur: 2.1, attack: 0.022, gain: 1.25 * v, f0: 1500, f1: 300 });
      pieces(k, d, t, { count: 10, from: 0.16, dur: 1.5, lo: 220, hi: 480, gain: 0.42 * v, len: 0.12 });
    } else if (size >= 2) {
      blows(k, d, t, { gain: 0.66 * v, mid: 13, blows: [[0, 185 * r, 66 * r, 0.75, 1, 0.018]] });
      lumps(k, d, t, { count: 7, dur: 1.0, attack: 0.014, gain: 0.8 * v, f0: 1500, f1: 340 });
      pieces(k, d, t, { count: 6, from: 0.09, dur: 0.7, lo: 260, hi: 560, gain: 0.3 * v, len: 0.09 });
    } else {
      blows(k, d, t, { gain: 0.34 * v, blows: [[0, 260 * r, 120 * r, 0.26, 1, 0.009]] });
      lumps(k, d, t, { count: 4, dur: 0.38, attack: 0.008, gain: 0.46 * v, f0: 1500, f1: 380 });
      pieces(k, d, t, { count: 3, from: 0.04, dur: 0.24, lo: 300, hi: 560, gain: 0.15 * v, len: 0.06 });
    }
  }, o => (o.size === 1 ? 0.7 : 0.85));

  // Five-note scale in E. Three octaves of the note are sounded at once under a fixed loudness
  // window, so an octave fades in below as one fades out above: the climb never has to stop.
  const SCALE = [0, 3, 5, 7, 10];
  add('ore', 'Endless climb', 'A bright little chink that steps up a scale with every piece and never runs out of room. Every fifth piece lands with extra weight.', (d, t, o, k) => {
    const n = Math.max(1, Math.round(o.n || 1)), i = n - 1, heat = Math.min(1, i / 24);
    const low = o.low ? 2 / 3 : 1, f = 164.8 * low * Math.pow(2, SCALE[i % 5] / 12), centre = 430 * low * Math.pow(2, 0.7 * heat), len = 0.13 + 0.08 * heat;
    const g = gain(k, 0);
    env(g.gain, t, 0.3 + 0.08 * heat, 0.002, len);
    g.connect(d);
    // early in a chain the window sits low; it slides up over the first 25 pieces, then stays
    const picks = [1, 2, 4, 8, 16].map(m => ({ f: f * m, w: Math.exp(-Math.pow(Math.log2(f * m / centre) / 0.85, 2)) }))
      .sort((a, b) => b.w - a.w).slice(0, 3);
    for (const p of picks) {
      const x = osc(k, 'triangle', p.f, t, len), w = gain(k, p.w);
      x.connect(w); w.connect(g);
    }
    // the stone itself, knocking into the hold
    pieces(k, d, t, { at: [0], notes: [rnd(1050, 1350)], ratio: 1.41, index: 1.2, gain: 0.07, len: 0.03, even: true });
    if (i % 5 === 0 && i > 0) steel(k, d, t, { f: 329.6, partials: [1, 1.5, 2], dur: 0.3, gain: 0.07 + 0.045 * heat, top: 2400, low: 600 });
  }, 0.8);

  add('pickup', 'Loaded and locked', 'Each one sounds like its job: a field filling up, a wrench on plate, two shells dropping, a coil charging, a shotgun being fed.', (d, t, o, k) => {
    const type = o.type || 'shield';
    if (type === 'shield') {
      // a fifth that opens like a door
      drive(k, d, t, { voices: [1, 1.5, 2.005], f0: 164.8, f1: 329.6, sweep: 0.4, dur: 0.95, attack: 0.16, hold: 0.22, gain: 0.42, amount: 1.5, push: 0.3, lp0: 250, lpMid: 2600, lpAt: 0.42, lp1: 500, q: 2 });
      steel(k, d, t + 0.36, { type: 'sine', f: 659.3, partials: [1, 1.5, 2], dur: 0.75, gain: 0.09, top: 3000, low: 900 });
    } else if (type === 'hull') {
      // clank, clank, and the bolt seats
      steel(k, d, t, { f: 294, partials: [1, 1.51, 2.4, 3.1], gain: 0.22, top: 3600, low: 500, hits: [[0, 0.8, 0.2], [0.15, 1, 0.24]] });
      steel(k, d, t + 0.3, { f: 440, partials: [1, 1.5, 2], gain: 0.2, dur: 0.6, top: 3200, low: 500 });
      blows(k, d, t, { gain: 0.4, blows: [[0, 240, 130, 0.12, 0.8, 0.002], [0.15, 240, 130, 0.12, 0.8, 0.002], [0.3, 200, 110, 0.22, 1, 0.002]] });
    } else if (type === 'blast') {
      // two heavy shells drop into the rack
      blows(k, d, t, { gain: 0.65, blows: [[0, 165, 82, 0.25, 0.9, 0.003], [0.27, 220, 98, 0.45, 1, 0.003]] });
      steel(k, d, t, { f: 220, partials: [1, 1.47, 2.2], gain: 0.13, top: 1700, low: 300, hits: [[0, 0.8, 0.22], [0.27, 1, 0.4]] });
      pieces(k, d, t, { at: [0.12, 0.39], notes: [620, 740], ratio: 1.41, gain: 0.16, len: 0.05, even: true });
    } else if (type === 'lance') {
      // a coil winds up, then two contacts snap shut
      drive(k, d, t, { voices: [1, 1.004], f0: 123.5, f1: 988, sweep: 1, dur: 0.36, attack: 0.12, hold: 0.2, gain: 0.17, amount: 3, lp0: 700, lp1: 2800, lpSweep: 1 });
      steel(k, d, t, { f: 493.9, partials: [1, 2.01, 2.76, 4], gain: 0.2, top: 5000, low: 1200, hits: [[0.36, 0.8, 0.12], [0.48, 1, 0.55]] });
      blows(k, d, t, { gain: 0.35, blows: [[0.36, 330, 160, 0.08, 0.8, 0.002], [0.48, 330, 140, 0.16, 1, 0.002]] });
    } else {
      // three cartridges, then the pump: back, forward
      pieces(k, d, t, { at: [0, 0.085, 0.17], notes: [390, 440, 494], drop: 0.55, gain: 0.36, len: 0.06, even: true });
      lumps(k, d, t, { buf: 'white', type: 'bandpass', q: 1.1, dur: 0.6, gain: 0.75, f0: 900, f1: 1500, hits: [[0.3, 0.8, 0.09], [0.34, 0.5, 0.06], [0.44, 1, 0.1]] });
      steel(k, d, t, { f: 247, partials: [1, 1.47, 2.7], gain: 0.2, top: 2800, low: 500, hits: [[0.3, 0.7, 0.1], [0.44, 1, 0.22]] });
      blows(k, d, t, { gain: 0.45, blows: [[0.3, 260, 170, 0.09, 0.7, 0.002], [0.44, 220, 105, 0.18, 1, 0.002]] });
    }
  }, o => ({ shield: 1.35, hull: 1, blast: 0.72, lance: 0.9, scatter: 0.82 }[o.type || 'shield'] || 1));

  // ---------- weapons ----------
  add('blastFire', 'Mortar tube', 'A hollow "thoomp" from a wide pipe, with a clunk of the breech behind it.', (d, t, o, k) => {
    const v = loud(o);
    blows(k, d, t, { gain: 0.7 * v, blows: [[0, 310, 98, 0.3, 1, 0.004]] });
    // the air in the pipe, sounding once
    lumps(k, d, t, { type: 'bandpass', q: 5, f0: 420, f1: 235, dur: 0.3, gain: 1.7 * v, hits: [[0, 1, 0.24]] });
    steel(k, d, t + 0.1, { f: 196, partials: [1, 1.47, 2.31], dur: 0.16, gain: 0.13 * v, top: 1600, low: 350 });
  }, 0.77);

  add('blastOut', 'Burst and haul', 'A hard explosion that is suddenly sucked backwards, rising and tightening, then cut dead: an empty moment before the collapse.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 0.8 * v);
    blows(k, d, t, { gain: 0.7 * v, blows: [[0, 270, 95, 0.17, 1, 0.002]] });
    lumps(k, d, t, { type: 'bandpass', q: 0.5, dur: 0.18, gain: 1.1 * v, f0: 1700, f1: 700, hits: [[0, 1, 0.12], [0.05, 0.6, 0.08]] });
    // the haul inward: silent at 0.12, loudest at 0.36, gone at 0.38. It has no low end, so
    // the reverb has little to hold on to, and the last 0.2 s before the collapse is empty
    const x = osc(k, 'sawtooth', 110, t + 0.12, 0.28), y = osc(k, 'sawtooth', 110 * 1.414, t + 0.12, 0.28);
    const n = noise(k, k.pink, t + 0.12, 0.28), ng = gain(k, 0.9);
    const sh = shaper(k, 4), bp = filter(k, 'bandpass', 420, 1.8), g = gain(k, 0);
    x.frequency.exponentialRampToValueAtTime(330, t + 0.37);
    y.frequency.exponentialRampToValueAtTime(466, t + 0.37);
    bp.frequency.setValueAtTime(420, t + 0.12);
    bp.frequency.exponentialRampToValueAtTime(1600, t + 0.37);
    g.gain.setValueAtTime(0.004, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.36);
    g.gain.linearRampToValueAtTime(0, t + 0.38);
    x.connect(sh); y.connect(sh); n.connect(ng); ng.connect(sh);
    sh.connect(bp); bp.connect(g); g.connect(d);
  }, 0.92);

  add('blastIn', 'The anvil falls', 'The heaviest hit in the game: a giant steel slab lands, tears itself open and rolls away for three seconds.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 1.25 * v);
    blows(k, d, t, { gain: 1.25 * v, blows: [[0, 210, 50, 0.34, 1, 0.002], [0.13, 160, 48, 2.4, 1, 0.02]] });
    tear(k, d, t, { f0: 247, f1: 58, ratio: 1.414, index: 5, index1: 0.6, dur: 1.7, hold: 0.08, gain: 0.55 * v, amount: 4, lp: 2400 });
    steel(k, d, t, { type: 'square', f: 123.5, partials: [1, 1.47, 2.09, 3.43], dur: 2.3, gain: 0.13 * v, top: 2600, low: 260, bend: 0.93 });
    lumps(k, d, t, { dur: 3.1, gain: 1.3 * v, f0: 3200, f1: 130, grit: 0.4, hits: [[0, 1, 0.5], [0.13, 0.9, 0.7], [0.42, 0.6, 0.6], [0.8, 0.5, 0.7], [1.25, 0.36, 0.7], [1.8, 0.24, 0.8], [2.4, 0.12, 0.7]] });
  });

  add('lance', 'Rail crack', 'One violent crack and a fist behind it, then the steel rail sings for a moment.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 1.25 * v);
    // the crack: everything at once, gone in 60 ms
    lumps(k, d, t, { buf: 'white', type: 'highpass', f0: 1100, f1: 700, dur: 0.1, attack: 0.0005, gain: 1.0 * v, hits: [[0, 1, 0.04], [0.022, 0.55, 0.05]] });
    drive(k, d, t, { type: 'square', voices: [1, 1.414], f0: 520, f1: 82, sweep: 0.35, dur: 0.24, attack: 0.001, gain: 0.55 * v, amount: 6, lp0: 4500, lp1: 500 });
    blows(k, d, t, { gain: 0.95 * v, blows: [[0.012, 260, 58, 0.42, 1, 0.002]] });
    steel(k, d, t + 0.01, { f: 329.6, partials: [1, 2.76, 5.4], dur: 1.1, gain: 0.3 * v, top: 5200, low: 700, bend: 0.985 });
  });

  add('scatter', 'Both barrels', 'One fat, dry bang. A bark in the middle, a kick underneath, no echo of its own.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 0.85 * v);
    blows(k, d, t, { gain: 1.0 * v, blows: [[0, 200, 76, 0.23, 1, 0.002]] });
    drive(k, d, t, { type: 'square', voices: [1, 1.19], f0: 390, f1: 130, dur: 0.13, attack: 0.001, gain: 0.42 * v, amount: 5, lp0: 2600, lp1: 500 });
    lumps(k, d, t, { buf: 'white', dur: 0.2, attack: 0.001, gain: 0.8 * v, f0: 3400, f1: 480, hits: [[0, 1, 0.09], [0.018, 0.9, 0.08], [0.037, 0.75, 0.08], [0.06, 0.5, 0.08]] });
  }, 0.63);

  // ---------- hounds, and everything that dies ----------
  add('pack', 'Three throats', 'Three low growls overlap, each opening its mouth in turn. Animals made of machinery, coming closer.', (d, t, o, k) => {
    const v = loud(o), r = rnd(0.94, 1.06);
    throat(k, d, t, { f0: 74 * r, f1: 58 * r, rate: 27, m0: 260, m1: 620, m2: 300, dur: 1.0, attack: 0.22, hold: 0.1, gain: 0.75 * v });
    throat(k, d, t + 0.34, { f0: 92 * r, f1: 70 * r, rate: 33, m0: 320, m1: 840, m2: 340, dur: 0.85, attack: 0.14, hold: 0.1, gain: 0.7 * v });
    throat(k, d, t + 0.72, { f0: 66 * r, f1: 49 * r, rate: 23, m0: 300, m1: 980, m2: 280, dur: 1.05, attack: 0.12, hold: 0.18, gain: 1.0 * v, lift: 1.5, peak: 0.3 });
  });

  add('bite', 'Steel jaws', 'Two teeth-rows clack shut on the hull, with a short snarl through them.', (d, t, o, k) => {
    const v = loud(o), r = rnd(0.95, 1.05);
    steel(k, d, t, { type: 'square', f: 410 * r, partials: [1, 1.52, 2.27], gain: 0.2 * v, top: 4200, low: 700, hits: [[0, 0.7, 0.04], [0.042, 1, 0.13]] });
    blows(k, d, t, { gain: 0.62 * v, blows: [[0, 300, 180, 0.035, 0.6, 0.001], [0.042, 250, 95, 0.17, 1, 0.002]] });
    lumps(k, d, t, { buf: 'white', dur: 0.14, attack: 0.001, gain: 0.55 * v, f0: 3000, f1: 700, hits: [[0, 0.7, 0.03], [0.042, 1, 0.08]] });
    throat(k, d, t + 0.05, { f0: 118 * r, f1: 78 * r, rate: 44, m0: 900, m1: 1200, m2: 420, dur: 0.34, hold: 0.06, peak: 0.25, gain: 0.9 * v });
  }, 0.7);

  add('die', 'Four ways to break', 'A hound chokes and pops, a Sentry comes down like a gun turret, a Burr shatters into spikes, a Magpie spins out with a rattle.', (d, t, o, k) => {
    const v = loud(o), r = rnd(0.93, 1.07);
    if (o.kind === 'sentry') {
      k.slam(d, t, 0.8 * v);
      blows(k, d, t, { gain: 0.95 * v, blows: [[0, 200, 72, 0.25, 0.85, 0.003], [0.23, 165, 56, 1.25, 1, 0.01]] });
      steel(k, d, t, { type: 'square', f: 147 * r, partials: [1, 1.47, 2.09, 2.76], gain: 0.13 * v, top: 2300, low: 260, hits: [[0, 0.8, 0.3], [0.23, 1, 1.2]] });
      lumps(k, d, t, { dur: 1.6, gain: 1.0 * v, f0: 2200, f1: 190, hits: [[0, 0.8, 0.22], [0.23, 1, 0.5], [0.55, 0.5, 0.35], [0.9, 0.3, 0.4], [1.2, 0.15, 0.3]] });
      pieces(k, d, t, { count: 6, from: 0.4, dur: 0.95, lo: 210, hi: 480, ratio: 1.47, gain: 0.17 * v, len: 0.13 });
    } else if (o.kind === 'burr') {
      // no bass blow at all: a rack of iron spikes flying apart
      blows(k, d, t, { gain: 0.45 * v, blows: [[0, 420, 190, 0.13, 1, 0.001]] });
      steel(k, d, t, { f: 587 * r, partials: [1, 1.47, 2.09, 2.76], dur: 0.55, gain: 0.2 * v, top: 5200, low: 900 });
      lumps(k, d, t, { buf: 'white', type: 'bandpass', q: 1.2, dur: 0.3, attack: 0.001, gain: 0.6 * v, f0: 2600, f1: 1100, count: 5 });
      pieces(k, d, t, { count: 13, from: 0.05, dur: 0.75, lo: 700, hi: 1900, ratio: 1.47, index: 2, gain: 0.42 * v, len: 0.1 });
    } else if (o.kind === 'magpie') {
      // a light pop, then a loose rotor running down
      blows(k, d, t, { gain: 0.42 * v, blows: [[0, 370 * r, 165 * r, 0.16, 1, 0.003]] });
      lumps(k, d, t, { dur: 0.18, gain: 0.45 * v, f0: 2200, f1: 600, count: 3 });
      const at = [];
      for (let i = 0, a = 0.06; i < 11; i++) { at.push(a); a += 0.024 * Math.pow(1.15, i); }
      pieces(k, d, t, { at, notes: at.map((a, i) => 830 * r * Math.pow(0.93, i)), ratio: 0.5, index: 1, gain: 0.42 * v, len: 0.04 });
    } else {
      blows(k, d, t, { gain: 0.6 * v, blows: [[0, 270 * r, 88 * r, 0.32, 1, 0.003]] });
      lumps(k, d, t, { dur: 0.42, gain: 0.7 * v, f0: 2000, f1: 330, count: 4 });
      throat(k, d, t + 0.02, { f0: 175 * r, f1: 62 * r, lift: 1.2, peak: 0.12, rate: 38, rate1: 15, m0: 1000, m1: 1100, m2: 300, dur: 0.45, attack: 0.008, hold: 0.09, gain: 0.9 * v });
      pieces(k, d, t, { count: 4, from: 0.1, dur: 0.34, lo: 380, hi: 800, ratio: 1.41, gain: 0.14 * v, len: 0.06 });
    }
  }, o => ({ sentry: 0.73, burr: 0.6, magpie: 0.5 }[o.kind] || 0.52));

  // ---------- sentries ----------
  add('boltFire', 'Gun carriage', 'A big slow gun: a blunt thump, then the carriage slams back on its rails.', (d, t, o, k) => {
    const v = loud(o);
    blows(k, d, t, { gain: 0.75 * v, blows: [[0, 185, 78, 0.13, 1, 0.003], [0.14, 140, 62, 0.34, 0.6, 0.003]] });
    drive(k, d, t, { type: 'square', voices: [1, 1.5], f0: 165, f1: 82, dur: 0.22, gain: 0.26 * v, amount: 4, lp0: 1500, lp1: 300 });
    lumps(k, d, t, { dur: 0.35, gain: 0.55 * v, f0: 1300, f1: 350, hits: [[0, 1, 0.12], [0.14, 0.5, 0.12]] });
    steel(k, d, t, { f: 175, partials: [1, 1.47, 2.76], gain: 0.28 * v, top: 2000, low: 350, hits: [[0.14, 1, 0.4]] });
  }, 0.6);

  add('boltHit', 'Sledgehammer', 'A sledgehammer straight through the cockpit: a blinding clang, a kick in the chest, ears left ringing.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 1.2 * v);
    blows(k, d, t, { gain: 1.0 * v, blows: [[0, 240, 55, 0.5, 1, 0.001]] });
    drive(k, d, t, { type: 'square', voices: [1, 1.06, 1.414], f0: 311, f1: 104, dur: 0.38, attack: 0.001, hold: 0.03, gain: 0.45 * v, amount: 6, lp0: 3800, lp1: 380 });
    lumps(k, d, t, { buf: 'white', dur: 0.32, attack: 0.001, gain: 0.8 * v, f0: 3600, f1: 420, hits: [[0, 1, 0.12], [0.05, 0.6, 0.18]] });
    // two close high tones beating against each other: the ears
    steel(k, d, t + 0.02, { type: 'sine', f: 1175, partials: [1, 1.018], dur: 1.0, gain: 0.1 * v, top: 4000, low: 1500, bend: 0.97 });
  }, 0.73);

  // ---------- the Kiln ----------
  add('kilnArrive', 'Foundry horn', 'A vast horn swells out of the dark while something the size of a building strikes, slowly, three times.', (d, t, o, k) => {
    const v = loud(o);
    // the horn: E and its fifth, with a voice a half-step off that will not settle
    drive(k, d, t + 0.1, { voices: [1, 1.5, 2.12], f0: 80, f1: 82.4, sweep: 0.3, dur: 3.1, attack: 0.9, hold: 0.9, gain: 0.36 * v, amount: 5, lp0: 220, lpMid: 1700, lpAt: 1.3, lp1: 260, q: 1.6 });
    blows(k, d, t, { gain: 0.9 * v, blows: [[0, 150, 73, 0.9, 0.7, 0.006], [1.0, 150, 69, 0.9, 0.85, 0.006], [2.0, 160, 62, 1.2, 1, 0.006]] });
    steel(k, d, t, { type: 'square', f: 98, partials: [1, 1.47, 2.09, 3.43], gain: 0.13 * v, top: 1500, low: 200, hits: [[0, 0.7, 0.9], [1.0, 0.85, 0.9], [2.0, 1, 1.25]] });
    lumps(k, d, t, { dur: 3.2, gain: 0.7 * v, f0: 700, f1: 260, hits: [[0, 0.7, 0.5], [0.35, 0.35, 0.4], [1.0, 0.85, 0.5], [1.4, 0.4, 0.4], [2.0, 1, 0.6], [2.4, 0.45, 0.6]] });
  }, 0.95);

  add('ventOpen', 'Port grinding', 'A bolt is thrown, a heavy door ratchets and shrieks along its track, and stops with a clang and a breath of steam.', (d, t, o, k) => {
    const v = loud(o);
    blows(k, d, t, { gain: 0.7 * v, blows: [[0, 200, 95, 0.2, 0.8, 0.002], [0.98, 170, 66, 0.4, 1, 0.002]] });
    // teeth on a rack
    const at = [];
    for (let i = 0; i < 13; i++) at.push(0.17 + i * 0.061 + rnd(0, 0.012));
    pieces(k, d, t, { at, notes: at.map((a, i) => 210 + i * 9 + rnd(-12, 12)), ratio: 1.47, index: 2.4, gain: 0.34 * v, len: 0.055, even: true });
    // the dry shriek of the track, kept low and rough
    tear(k, d, t + 0.16, { f0: 330, f1: 392, ratio: 0.071, bend: 1.5, index: 0.35, index1: 0.6, dur: 0.86, attack: 0.12, hold: 0.55, gain: 0.17 * v, lp: 1700 });
    steel(k, d, t, { type: 'square', f: 165, partials: [1, 1.47, 2.31], gain: 0.13 * v, top: 2100, low: 300, hits: [[0, 0.7, 0.16], [0.98, 1, 0.6]] });
    lumps(k, d, t + 0.99, { buf: 'white', type: 'bandpass', q: 0.8, dur: 0.6, attack: 0.02, gain: 0.32 * v, f0: 2600, f1: 900, hits: [[0, 1, 0.5]] });
  }, 0.9);

  add('ventBreak', 'Furnace door gone', 'A huge plate is blown off its hinges, rings like a cracked bell and lands somewhere behind you.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 1.0 * v);
    blows(k, d, t, { gain: 0.9 * v, blows: [[0, 215, 48, 0.8, 1, 0.002], [0.82, 150, 58, 0.45, 0.45, 0.003]] });
    steel(k, d, t, { type: 'square', f: 196, partials: [1, 1.19, 1.68, 2.76], gain: 0.24 * v, top: 3400, low: 320, bend: 0.97, hits: [[0, 1, 0.8], [0.82, 0.5, 0.18], [1.01, 0.3, 0.14], [1.16, 0.18, 0.3]] });
    lumps(k, d, t, { dur: 1.3, gain: 1.0 * v, f0: 3000, f1: 260, hits: [[0, 1, 0.4], [0.1, 0.7, 0.35], [0.35, 0.4, 0.35], [0.82, 0.35, 0.2]] });
    pieces(k, d, t, { count: 7, from: 0.12, dur: 0.6, lo: 320, hi: 900, ratio: 1.41, gain: 0.15 * v, len: 0.09 });
  }, 0.7);

  add('kilnDie', 'Foundry collapse', 'Three explosions climb through the hull, a breath, then the whole furnace goes up and rolls away in pieces.', (d, t, o, k) => {
    const v = loud(o);
    // stages at 0, 0.28 and 0.52, a held breath, the end at 1.0
    k.slam(d, t + 1.0, 1.25 * v);
    blows(k, d, t, { gain: 1.25 * v, blows: [[0, 230, 100, 0.27, 0.42, 0.002], [0.28, 215, 90, 0.23, 0.5, 0.002], [0.52, 200, 76, 0.34, 0.6, 0.002], [1.0, 185, 46, 2.35, 1, 0.006]] });
    steel(k, d, t, { type: 'square', f: 110, partials: [1, 1.47, 2.09, 3.43], gain: 0.15 * v, top: 2600, low: 220, hits: [[0, 0.5, 0.25], [0.28, 0.6, 0.22], [0.52, 0.7, 0.32], [1.0, 1, 2.0]] });
    tear(k, d, t + 1.0, { f0: 220, f1: 46, ratio: 1.414, index: 5, index1: 0.7, dur: 2.0, hold: 0.15, gain: 0.5 * v, amount: 4, lp: 2100 });
    lumps(k, d, t, { dur: 3.35, gain: 1.3 * v, f0: 2900, f1: 140, grit: 0.4, hits: [[0, 0.65, 0.2], [0.28, 0.7, 0.18], [0.52, 0.8, 0.26], [1.0, 1.15, 0.8], [1.18, 0.95, 0.7], [1.5, 0.75, 0.6], [1.85, 0.6, 0.6], [2.3, 0.42, 0.6], [2.75, 0.25, 0.6]] });
    pieces(k, d, t, { count: 9, from: 1.35, dur: 1.75, lo: 190, hi: 520, ratio: 1.47, gain: 0.34 * v, len: 0.15 });
  }, 0.8);

  // ---------- others ----------
  add('zap', 'Live rail', 'You brush a live rail: a coarse, stuttering electric snarl that burns and lets go.', (d, t, o, k) => {
    const v = loud(o);
    // mains hum torn into sparks: the breaks are uneven, so it never becomes a tone
    const n = 90, c = new Float32Array(n);
    let on = 1;
    for (let i = 0; i < n; i++) { if (Math.random() < 0.42) on = Math.random() < 0.62 ? rnd(0.6, 1) : 0.1; c[i] = 0.8 * v * (i < 5 ? 1 : on) * Math.pow(1 - i / (n - 1), 0.45); }
    const x = osc(k, 'sawtooth', 123.5, t, 0.5), y = osc(k, 'square', 174.6, t, 0.5), w = noise(k, k.white, t, 0.5), wg = gain(k, 0.35);
    const sh = shaper(k, 6), bp = filter(k, 'bandpass', 1300, 0.8), g = gain(k, 0);
    bp.frequency.setValueAtTime(1300, t);
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.5);
    g.gain.setValueCurveAtTime(c, t, 0.5);
    x.connect(sh); y.connect(sh); w.connect(wg); wg.connect(sh);
    sh.connect(bp); bp.connect(g); g.connect(d);
    blows(k, d, t, { gain: 0.24 * v, blows: [[0, 260, 110, 0.24, 1, 0.002]] });
  }, 1.1);

  add('courierPass', 'Armoured express', 'A heavy engine rushes up, drops in pitch as it passes and is gone, with cargo jingling faintly inside.', (d, t, o, k) => {
    const v = loud(o);
    for (const m of [1, 1.503]) {
      const x = osc(k, 'sawtooth', 164.8 * m, t, 2.0), sh = shaper(k, 6), lp = filter(k, 'lowpass', 420, 1.4), g = gain(k, 0);
      x.frequency.setValueAtTime(164.8 * m, t + 0.62);
      x.frequency.exponentialRampToValueAtTime(110 * m, t + 1.05);
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.exponentialRampToValueAtTime(2300, t + 0.8);
      lp.frequency.exponentialRampToValueAtTime(220, t + 1.95);
      g.gain.setValueAtTime(0.004, t);
      g.gain.exponentialRampToValueAtTime(0.27 * v, t + 0.78);
      g.gain.exponentialRampToValueAtTime(0.002, t + 1.95);
      g.gain.linearRampToValueAtTime(0, t + 2.0);
      x.connect(sh); sh.connect(lp); lp.connect(g); g.connect(d);
    }
    // wheels over joints: a beat that slows as it leaves
    blows(k, d, t, { gain: 0.17 * v, blows: [[0.2, 170, 95, 0.12, 0.3], [0.38, 170, 95, 0.12, 0.5], [0.56, 170, 95, 0.12, 0.75], [0.74, 170, 85, 0.16, 1], [0.95, 140, 72, 0.16, 0.7], [1.18, 125, 66, 0.16, 0.42], [1.43, 115, 62, 0.16, 0.22]] });
    pieces(k, d, t, { at: [0.52, 0.63, 0.7, 0.83, 0.92, 1.06], notes: [988, 784, 1175, 988, 880, 659], ratio: 2.76, index: 0.7, gain: 0.12 * v, len: 0.12, even: true });
  }, 1.4);

  add('courierDie', 'Strongbox', 'The armour cracks with a bang and the cargo pours out, chinking down over itself.', (d, t, o, k) => {
    const v = loud(o);
    k.slam(d, t, 0.7 * v);
    blows(k, d, t, { gain: 0.72 * v, blows: [[0, 225, 66, 0.55, 1, 0.002]] });
    steel(k, d, t, { type: 'square', f: 220, partials: [1, 1.47, 2.31], gain: 0.15 * v, dur: 0.5, top: 2800, low: 350 });
    lumps(k, d, t, { dur: 0.7, gain: 0.85 * v, f0: 2400, f1: 300, count: 5 });
    // the spill: the ore's own notes, tumbling downward
    const spill = [1319, 988, 1175, 880, 988, 784, 880, 659, 784, 587, 659, 494, 587, 440, 494, 392, 330];
    pieces(k, d, t, { at: spill.map((f, i) => 0.17 + 1.15 * Math.pow(i / spill.length, 1.25) + rnd(0, 0.015)), notes: spill, ratio: 2.76, index: 0.9, gain: 0.72 * v, len: 0.16 });
  }, 0.65);

  add('cleared', 'Weight set down', 'One deep strike and a thick held chord in E. The tension inside it lets go, and it fades like a breath out.', (d, t, o, k) => {
    const v = loud(o);
    blows(k, d, t, { gain: 0.8 * v, blows: [[0, 130, 82.4, 1.1, 1, 0.012]] });
    drive(k, d, t, { voices: [1, 1.004, 1.5], f0: 82.4, dur: 2.9, attack: 0.05, hold: 0.55, gain: 0.3 * v, amount: 4, lp0: 420, lpMid: 1800, lpAt: 0.65, lp1: 220 });
    // the inner voice leans on A and settles onto G sharp: the relief
    const x = osc(k, 'triangle', 440, t, 2.8), y = osc(k, 'triangle', 220, t, 2.8), g = gain(k, 0);
    for (const [s, a, b] of [[x, 440, 415.3], [y, 220, 207.65]]) {
      s.frequency.setValueAtTime(a, t + 0.5);
      s.frequency.exponentialRampToValueAtTime(b, t + 0.72);
      s.connect(g);
    }
    env(g.gain, t, 0.13 * v, 0.12, 2.8, 0.8);
    g.connect(d);
    steel(k, d, t, { type: 'sine', f: 329.6, partials: [1, 2, 2.997], dur: 2.4, gain: 0.1 * v, top: 2600, low: 500 });
  });
})();
