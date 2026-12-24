// Sounds, entry W: seven more ways for a rock to break.
'use strict';
// How these differ from entries X, Y and Z: a break is not built from oscillators while the game runs. It is computed
// once, sample by sample, into a short stereo buffer, and then only played back. That allows breaks made of dozens of
// separate little fractures, and it costs one voice per rock, so a Lance shot through a dozen rocks stays cheap.
// Nothing is recorded: every buffer comes from the sums below. Each size has a few takes, so no two breaks in a row
// are the same, and every take is levelled by the part of it that a tablet speaker can play.
(() => {
  const S = THRUST_SOUND, SR = 32000, TAKES = 4, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // What size does, the same for every variant. Index 1 small, 2 medium, 3 large.
  const PITCH = [0, 1.6, 1.25, 1], LENGTH = [0, 0.38, 0.66, 1], LEVEL = [0, 0.27, 0.53, 0.87];

  // ---------- building blocks: each adds something into a stereo pair [L, R] ----------
  const make = sec => { const n = Math.ceil(sec * SR); return [new Float32Array(n), new Float32Array(n)]; };
  const sides = pan => { const a = (clamp(pan || 0, -1, 1) + 1) * Math.PI / 4; return [Math.cos(a) * 1.414, Math.sin(a) * 1.414]; };

  // A piece of stone or ice struck once: a few clashing partials that die at once. ratios sets what it is made of.
  const STONE = [1, 1.52, 2.17, 2.83], ICE = [1, 1.71, 2.63, 3.4], SLATE = [1, 1.38, 1.93, 2.71, 3.3];
  function knock(b, at, f, decay, gain, ratios, pan) {
    const [gl, gr] = sides(pan), i0 = Math.max(0, Math.floor(at * SR));
    ratios.forEach((r, m) => {
      const hz = f * r * rnd(0.97, 1.03); if (hz > 9000) return;
      const tau = decay / (1 + 0.55 * m), n = Math.min(b[0].length - i0, Math.floor(tau * 6 * SR)), w = TAU * hz / SR, k = Math.exp(-1 / (tau * SR)), ph = rnd(0, 1);
      const c1 = 2 * k * Math.cos(w), c2 = k * k, e = gain / (1 + 0.6 * m); // a ringing filter, much cheaper than a sine per sample
      let y1 = Math.sin(ph - w) * e / k, y2 = Math.sin(ph - 2 * w) * e / c2;
      for (let i = 0; i < n; i++) { const y = c1 * y1 - c2 * y2; y2 = y1; y1 = y; const s = i < 10 ? y * i / 10 : y; b[0][i0 + i] += s * gl; b[1][i0 + i] += s * gr; }
    });
  }
  // A burst of noise between two frequencies, with a fast rise and an exponential fall. hi can close to hi1.
  function burst(b, at, p) {
    const [gl, gr] = sides(p.pan), i0 = Math.max(0, Math.floor(at * SR)), rise = (p.rise || 0.0006) * SR, n = Math.min(b[0].length - i0, Math.floor(rise + p.decay * 6 * SR));
    const kh = 1 - Math.exp(-TAU * p.lo / SR); const kd = Math.exp(-1 / (p.decay * SR));
    let a = 0, c = 0, h = 0, e = 1, kl = 1 - Math.exp(-TAU * p.hi / SR);
    for (let i = 0; i < n; i++) {
      if (p.hi1 && i % 32 === 0) kl = 1 - Math.exp(-TAU * p.hi * Math.pow(p.hi1 / p.hi, i / n) / SR);
      if (i > rise) e *= kd;
      a += (Math.random() * 2 - 1 - a) * kl; c += (a - c) * kl; h += (c - h) * kh;
      const s = (c - h) * p.gain * (i < rise ? i / rise : e);
      b[0][i0 + i] += s * gl; b[1][i0 + i] += s * gr;
    }
  }
  // The weight: a tone that falls quickly from f0 to f1, driven until a small speaker can hear its overtones.
  // rough shakes its loudness at random, so it is matter giving way and not a note.
  function weight(b, at, p) {
    const i0 = Math.floor(at * SR), n = Math.min(b[0].length - i0, Math.floor((p.decay * 6 + (p.rise || 0)) * SR)), rise = Math.max(1, (p.rise || 0.002) * SR), top = Math.tanh(p.drive || 1);
    const kd = Math.exp(-1 / (p.decay * SR)), kf = Math.exp(-1 / (p.fall * SR));
    let ph = p.phase || 0, w = 0, fall = 1, fade = 1;
    for (let i = 0; i < n; i++) {
      ph += TAU * (p.f1 + (p.f0 - p.f1) * fall) / SR; fall *= kf; if (i > rise) fade *= kd;
      w += (Math.random() * 2 - 1 - w) * 0.012;
      const e = (i < rise ? i / rise : fade) * (1 + (p.rough || 0) * w * 9);
      const x = Math.tanh((p.drive || 1) * e * (Math.sin(ph) + 0.35 * Math.sin(ph * 2.01))) / top * p.gain;
      b[0][i0 + i] += x; b[1][i0 + i] += x;
    }
  }
  // The very front of a break: one hard edge with body in the middle, over in about 15 ms.
  function snap(b, at, gain, f, pan) {
    burst(b, at, { lo: 350, hi: 5200, decay: 0.0035, gain: gain * 1.5, rise: 0.0002, pan });
    burst(b, at, { lo: 180, hi: 1900, decay: 0.011, gain: gain * 1.7, rise: 0.0004, pan });
    knock(b, at, f, 0.007, gain * 0.8, STONE, pan);
  }
  // Gravel: many tiny dull knocks, thick at first and thinning out.
  function gravel(b, at, n, dur, lo, hi, gain) {
    for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 1.7), g = gain * (1 - 0.8 * u) * rnd(0.35, 1), w = rnd(-0.8, 0.8);
      knock(b, at + u * dur, lo * Math.pow(hi / lo, Math.random()), rnd(0.004, 0.011), g, STONE, w); burst(b, at + u * dur, { lo: 300, hi: 2200, decay: 0.004, gain: g * 0.8, pan: w }); }
  }

  // Finishing a take: take out what nothing can play, clip softly for grit, and bring it to a fixed loudness, measured
  // above 150 Hz over the loudest 60 ms. So every variant is equally loud on a tablet, and a deep one is not a quiet one.
  // mid lifts everything above about 600 Hz: the part that says stone and not drum.
  function finish(b, drive, mid) {
    const n = b[0].length, kh = 1 - Math.exp(-TAU * 38 / SR), kl = 1 - Math.exp(-TAU * 6500 / SR), k150 = 1 - Math.exp(-TAU * 150 / SR), k600 = 1 - Math.exp(-TAU * 600 / SR), win = Math.floor(0.06 * SR);
    let pk = 1e-6; for (const c of b) for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(c[i]));
    const sq = new Float32Array(n);
    for (const c of b) { let h = 0, l = 0, m = 0, d = 0; for (let i = 0; i < n; i++) { l += (Math.tanh(c[i] / pk * drive) - l) * kl; h += (l - h) * kh; let x = l - h; d += (x - d) * k600; x += (x - d) * mid; c[i] = x; m += (x - m) * k150; sq[i] += (x - m) * (x - m) / 2; } }
    let sum = 0, best = 1e-9; for (let i = 0; i < n; i++) { sum += sq[i]; if (i >= win) sum -= sq[i - win]; if (sum > best) best = sum; }
    const g = 0.3 / Math.sqrt(best / win), fade = Math.floor(0.03 * SR);
    for (const c of b) for (let i = 0; i < n; i++) c[i] *= g * Math.min(1, (n - 1 - i) / fade);
    return b;
  }

  // ---------- the variants. bake(z, p, l) returns one take: z the size 1 to 3, p its pitch factor, l its length factor ----------
  const V = [
    { id: 'w1', name: 'Ice crack', text: 'One dry snap, then a run of fractures racing outward to both sides, with a heavy thump under the snap.',
      bake(z, p, l) {
        const b = make(0.12 + 0.85 * l);
        snap(b, 0, 1, 820 * p);
        weight(b, 0, { f0: 420 * p, f1: 92 * p, fall: 0.022, decay: 0.03 + 0.05 * l, gain: 0.75, drive: 2.2, rough: 0.5 });
        const n = [0, 9, 18, 30][z]; let at = 0.016, gap = 0.0045;
        for (let i = 0; i < n; i++) { // the gaps widen: the crack is slowing down as it runs away
          const u = i / n, w = (i % 2 ? 1 : -1) * (0.15 + 0.8 * u) * rnd(0.6, 1), g = 0.62 * Math.pow(1 - u, 0.8) * rnd(0.45, 1);
          knock(b, at, p * rnd(520, 1500) * (1 - 0.3 * u), rnd(0.005, 0.014), g, ICE, w);
          burst(b, at, { lo: 500, hi: 3600, decay: 0.0022, gain: g * 1.1, rise: 0.0002, pan: w });
          at += gap * rnd(0.5, 1.5); gap *= [0, 1.24, 1.15, 1.098][z];
        }
        if (z > 1) { const s = 0.075 + 0.05 * l; snap(b, s, 0.5, 620 * p, 0.35); weight(b, s, { f0: 260 * p, f1: 85 * p, fall: 0.02, decay: 0.05 * l, gain: 0.35, drive: 2, rough: 0.5 }); }
        return finish(b, 1.7, 1.6);
      } },
    { id: 'w2', name: 'Frozen lake', text: 'A crack, and the whole sheet lets go under it: a deep falling "pyoo" that sinks into a boom.',
      bake(z, p, l) {
        const b = make(0.15 + 1.05 * l), t = 0.055 + 0.07 * l;
        snap(b, 0, 0.75, 560 * p);
        // high waves outrun low ones through a sheet of ice, so a crack arrives as a fall in pitch. Three paths, never quite in step.
        [[0.004, 1, 0.8], [0.021, 0.86, 0.5], [0.047, 1.13, 0.32]].forEach(([at, f, g]) => {
          weight(b, at * (0.5 + 0.5 * l), { f0: 1050 * p * f, f1: 118 * p * f, fall: t * 0.55, decay: t * 1.15, gain: g * 0.62, drive: 1.6, rough: 1.1, rise: 0.003, phase: rnd(0, 6) }); });
        weight(b, 0.03 * l, { f0: 150 * p, f1: 58 * p, fall: 0.16 * l, decay: 0.17 * l, gain: 0.8, drive: 2.6, rough: 0.7, rise: 0.012 });
        burst(b, 0.01, { lo: 160, hi: 1500 * p, hi1: 260, decay: 0.11 * l, gain: 0.9, rise: 0.006 });
        for (let i = 0; i < z * 3; i++) knock(b, rnd(0.05, 0.45) * l, rnd(420, 900) * p, 0.008, rnd(0.1, 0.28), ICE, rnd(-0.9, 0.9));
        return finish(b, 1.5, 1.2);
      } },
    { id: 'w3', name: 'Quarry wedge', text: 'Short, hard and dry: the block splits with one flat crack, then a few heavy pieces knock together. No tail.',
      bake(z, p, l) {
        const b = make(0.12 + 0.6 * l);
        snap(b, 0, 1.1, 640 * p); snap(b, 0.009, 0.6, 430 * p); // the wedge, then the face letting go
        knock(b, 0.001, 245 * p, 0.026 + 0.012 * l, 1.0, STONE);
        weight(b, 0, { f0: 330 * p, f1: 105 * p, fall: 0.016, decay: 0.028 + 0.022 * l, gain: 0.9, drive: 3 });
        const n = z + 1; let at = 0.075 + 0.055 * l;
        for (let i = 0; i < n; i++) { const g = 0.72 * Math.pow(0.76, i) * rnd(0.8, 1.1), f = rnd(190, 330) * p, w = (i % 2 ? 1 : -1) * rnd(0.15, 0.6);
          knock(b, at, f, 0.02, g, STONE, w); knock(b, at + 0.0015, f * 1.34, 0.013, g * 0.6, STONE, w); burst(b, at, { lo: 250, hi: 2600, decay: 0.005, gain: g * 1.3, pan: w }); // two faces meet, so each knock is a pair
          at += rnd(0.06, 0.125) * (0.55 + 0.45 * l); }
        return finish(b, 2, 2.6);
      } },
    { id: 'w4', name: 'Granite press', text: 'A boulder crushed in a press: a gritty, grinding crunch thick in the middle, until the last of it gives with a thud.',
      bake(z, p, l) {
        const b = make(0.12 + 0.75 * l), D = 0.05 + 0.4 * l, give = D * 0.82;
        snap(b, 0, 0.7, 480 * p);
        weight(b, 0, { f0: 240 * p, f1: 95 * p, fall: 0.03, decay: 0.07 * l + 0.02, gain: 0.6, drive: 3, rough: 1 });
        for (let at = 0.006; at < D;) { // grains that stick and slip, each one a small failure, crowding together toward the end
          const u = at / D, g = (0.42 + 0.38 * u) * rnd(0.3, 1), w = rnd(-0.55, 0.55);
          knock(b, at, p * 230 * Math.pow(5, Math.random()), rnd(0.004, 0.012), g, STONE, w); burst(b, at, { lo: 220, hi: rnd(1200, 2600), decay: rnd(0.003, 0.008), gain: g * 1.7, pan: w });
          at += rnd(0.3, 1.7) * (0.0125 - 0.006 * u); }
        burst(b, 0.004, { lo: 200, hi: 1100 * p, decay: D * 0.45, gain: 0.55, rise: 0.02 });
        snap(b, give, 0.55, 360 * p); weight(b, give, { f0: 230 * p, f1: 76 * p, fall: 0.03, decay: 0.03 + 0.06 * l, gain: 0.95, drive: 3, rough: 0.5 });
        gravel(b, give + 0.02, z * 5, 0.24 * l, 260 * p, 800 * p, 0.3);
        return finish(b, 2.8, 1.3);
      } },
    { id: 'w5', name: 'Slate shatter', text: 'Brittle, between slate and pottery: a bright break, then flat shards dropping and clattering, low enough not to tinkle.',
      bake(z, p, l) {
        const b = make(0.15 + 0.95 * l);
        snap(b, 0, 1, 980 * p);
        for (let i = 0; i < 4; i++) knock(b, i * 0.0035, rnd(380, 760) * p, 0.024 + 0.014 * l, 0.5, SLATE, rnd(-0.5, 0.5));
        weight(b, 0, { f0: 360 * p, f1: 120 * p, fall: 0.018, decay: 0.03 + 0.03 * l, gain: 0.7, drive: 2.4 });
        const n = [0, 3, 5, 8][z];
        for (let i = 0; i < n; i++) { // every shard keeps its own pitch and bounces two or three times, quicker each time
          const f = rnd(330, 880) * Math.min(p, 1.3), w = rnd(-0.85, 0.85); let at = rnd(0.05, 0.42) * l + 0.02, gap = rnd(0.05, 0.1) * (0.5 + 0.5 * l), g = rnd(0.28, 0.55) * (1 - 0.9 * at / (l + 0.3));
          for (let k = 0; k < 3; k++) { knock(b, at, f * rnd(0.98, 1.02), 0.02, g, SLATE, w); burst(b, at, { lo: 500, hi: 3000, decay: 0.003, gain: g * 0.9, pan: w }); at += gap; gap *= 0.62; g *= 0.6; } }
        return finish(b, 1.6, 1.3);
      } },
    { id: 'w6', name: 'Iron-hearted', text: 'The heavy metal one: stone cracks over a choked, distorted low chord, a muted chug with gravel thrown off it.',
      bake(z, p, l) {
        const b = make(0.12 + 0.72 * l), n = b[0].length, D = 0.045 + 0.1 * l, root = [0, 123.47, 92.5, 82.41][z]; // E, F sharp and B: breaks that overlap make a chord, not a mess
        const saws = [[1, 0], [1.006, 0.3], [1.498, 0.1], [2.003, 0.6]].map(([r, ph]) => ({ inc: root * r / SR, ph }));
        let l1 = 0, l2 = 0, h = 0;
        for (let i = 0; i < n; i++) { const s = i / SR; let x = 0; for (const q of saws) { q.ph = (q.ph + q.inc * (1 + 0.5 * Math.exp(-s / 0.012))) % 1; x += q.ph * 2 - 1; }
          const e = Math.min(1, i / 40) * Math.exp(-s / D), hz = 320 + 2300 * Math.exp(-s / (D * 0.55)), k = 1 - Math.exp(-TAU * hz / SR); // the palm on the strings: the top goes first
          l1 += (Math.tanh(x * 2.6 * (0.25 + e)) * e - l1) * k; l2 += (l1 - l2) * k; h += (l2 - h) * 0.014; b[0][i] += (l2 - h) * 1.0; b[1][i] += (l2 - h) * 1.0; }
        snap(b, 0, 1, 600 * p); snap(b, 0.012, 0.5, 410 * p, -0.3);
        weight(b, 0, { f0: 300 * p, f1: root * 0.75, fall: 0.02, decay: 0.04 + 0.05 * l, gain: 0.8, drive: 3 });
        gravel(b, 0.03, [0, 5, 12, 22][z], 0.42 * l, 260 * p, 950 * p, 0.42);
        return finish(b, 2.4, 2.4);
      } },
    { id: 'w7', name: 'Three-step split', text: 'The crack runs through in steps, "tak, tak, KRUMM", each lower and heavier, and the last one drops the rock in halves.',
      bake(z, p, l) {
        const b = make(0.14 + 0.85 * l), gap = 0.032 + 0.03 * l, last = z === 1 ? 1 : 2, T = gap * (last === 2 ? 1.8 : 1); // a small rock splits in two steps
        snap(b, 0, 0.8, 900 * p, -0.4); knock(b, 0, 410 * p, 0.012, 0.6, STONE, -0.4); weight(b, 0, { f0: 380 * p, f1: 170 * p, fall: 0.012, decay: 0.016, gain: 0.45, drive: 2 });
        if (last === 2) { snap(b, gap, 0.85, 640 * p, 0.4); knock(b, gap, 300 * p, 0.016, 0.7, STONE, 0.4); weight(b, gap, { f0: 320 * p, f1: 130 * p, fall: 0.014, decay: 0.02, gain: 0.55, drive: 2 }); }
        snap(b, T, 1.05, 420 * p); knock(b, T, 205 * p, 0.035, 0.8, STONE);
        weight(b, T, { f0: 300 * p, f1: 68 * p, fall: 0.035, decay: 0.05 + 0.09 * l, gain: 1.15, drive: 3.2, rough: 0.8 });
        burst(b, T, { lo: 180, hi: 1900 * p, hi1: 300, decay: 0.04 + 0.07 * l, gain: 1.2, rise: 0.002 });
        gravel(b, T + 0.04, [0, 4, 9, 16][z], 0.45 * l, 230 * p, 700 * p, 0.38);
        return finish(b, 2.2, 2);
      } },
  ];

  // ---------- takes: the first is computed when it is first needed, the rest one at a time soon after ----------
  const store = {}; // id + size: { takes: [[L, R]], bufs: [AudioBuffer], last }
  function shelf(v, z) { return store[v.id + z] || (store[v.id + z] = { takes: [], bufs: [], last: -1, busy: false }); }
  function fill(v, z) { const q = shelf(v, z); if (q.busy || q.takes.length >= TAKES) return; q.busy = true;
    setTimeout(() => { q.busy = false; q.takes.push(v.bake(z, PITCH[z], LENGTH[z])); fill(v, z); }, 60); }
  function take(ac, v, z) {
    const q = shelf(v, z); if (!q.takes.length) q.takes.push(v.bake(z, PITCH[z], LENGTH[z]));
    fill(v, z);
    let i = Math.floor(Math.random() * q.takes.length); if (i === q.last) i = (i + 1) % q.takes.length; q.last = i;
    if (!q.bufs[i]) { const a = q.takes[i], n = ac.createBuffer(2, a[0].length, SR); n.getChannelData(0).set(a[0]); n.getChannelData(1).set(a[1]); q.bufs[i] = n; }
    return q.bufs[i];
  }
  let crowd = 0, crowdAt = -9; // how many breaks are sounding on top of each other: each steps back a little, so a Lance shot through a dozen does not clip
  S.addVariants('rock', V.map(v => ({ id: v.id, name: v.name, text: v.text,
    play(d, t, o, k) {
      const loud = o && o.v !== undefined ? o.v : 1; if (loud < 0.002) return;
      const z = clamp(Math.round((o && o.size) || 2), 1, 3), src = k.ac.createBufferSource(), g = k.ac.createGain();
      src.buffer = take(k.ac, v, z); src.playbackRate.value = rnd(0.93, 1.07); // breaks that overlap do not stack in step
      crowd = t < crowdAt ? 0 : crowd * Math.exp(-(t - crowdAt) / 0.18); crowdAt = t;
      g.gain.value = LEVEL[z] * loud / (1 + 0.22 * crowd); crowd += loud * z / 3; src.connect(g); g.connect(d);
      k.track(src, t, src.buffer.duration / src.playbackRate.value);
    } })));
  // If one of these is the pick, have it ready before the first rock breaks.
  const picked = V.find(v => v.id === S.picks.rock); if (picked) for (const z of [1, 2, 3]) fill(picked, z);
})();
