// Sound for Thrust, third version. The engine has several variants to choose from: see sounds.html.
// Lesson from version two: sounds made only of low sines and low-passed brown noise vanish on tablet speakers
// (little comes out below about 150 Hz) and what is left sounds like wind. So every heavy sound now also has
// a layer that small speakers can play: distortion on the low tone, a crack, and a crunch of brighter noise.
// (Second version notes follow.) Everything is synthesised in the browser with the Web Audio API: no sound files.
// The brief: meaty, bassy, heavy. The target: explosions that keep about 80 % of their
// energy below 120 Hz and almost nothing above 1 kHz, and that swell and roll instead of clicking.
// So the big sounds here are built from low sine "booms" and dark, rolling noise, pushed through a soft clipper
// for grit. Small rewards (pickups) may carry a short low tone, but nothing plays a tune.
//
// THRUST_SOUND.unlock()            call from a touch or key press (browsers only start audio after one)
// THRUST_SOUND.play(name, opts)    a one-off sound. opts: v (loudness 0..1), pan (-1..1), plus per-sound values
// THRUST_SOUND.frame(state)        once per drawn frame: engine and laser, which sound continuously
'use strict';
(function () {
  let ac = null, master, comp, bus, loud, verb, verbOut, musicIn, white, brown, pink, grit, gritLoud, vol = 0.7, muted = false;
  // How many sounds are playing: counted from when each is due to stop, not from the browser telling us it ended.
  // Safari does not always tell, and the count then only ever grew until every new sound was refused.
  const ends = []; function voiceOn(end) { ends.push(end); }
  function voiceCount() { const now = ac ? ac.currentTime : 0; let w = 0; for (let i = 0; i < ends.length; i++) if (ends[i] > now) ends[w++] = ends[i]; ends.length = w; return w; }
  let hushed = false, eng = null, wasThrust = 0, engId = 'quiet', las = null, lastError = '', meter = null, wasFiring = false;
  const lastAt = {}, built = {};
  try { engId = localStorage.getItem('thrust.sound.engine') || engId; } catch (e) {}

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch (e) { ac = null; return false; }
    master = ac.createGain(); master.gain.value = muted ? 0 : vol; master.connect(ac.destination);
    meter = ac.createAnalyser(); meter.fftSize = 2048; meter.smoothingTimeConstant = 0; master.connect(meter); // for tests: is anything coming out?
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.025; comp.release.value = 0.12; // slow enough to let a transient through
    comp.connect(master);
    // the tone of the whole game: a soft clipper for grit, more bottom, less top
    const drive = ac.createWaveShaper(), cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(1.5 * x) / Math.tanh(1.5); } // near-linear for quiet sounds, so quiet stays quiet; only the big ones are squashed
    drive.curve = cv; drive.oversample = '2x';
    const low = ac.createBiquadFilter(); low.type = 'peaking'; low.frequency.value = 200; low.Q.value = 0.8; low.gain.value = 4; // weight where a tablet can still play it
    const mid = ac.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 480; mid.Q.value = 0.6; mid.gain.value = 5; // body that small speakers can reproduce
    const high = ac.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 5000; high.gain.value = -2;
    const sub = ac.createBiquadFilter(); sub.type = 'highpass'; sub.frequency.value = 35; // nothing can play this; it only eats headroom
    drive.connect(sub); sub.connect(low); low.connect(mid); mid.connect(high); high.connect(comp);
    const pre = ac.createGain(); pre.gain.value = 0.42; pre.connect(drive); // headroom: an explosion should be several times louder than the engine
    bus = ac.createGain(); bus.connect(pre);   // everything except the blast: the blast can hush this
    loud = ac.createGain(); loud.gain.value = 0.8; loud.connect(pre); // the blast itself
    // a big dark room, so heavy sounds get a tail
    const len = Math.floor(ac.sampleRate * 3.2), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.16 - 0.13 * t); d[i] = lp * 3 * Math.pow(1 - t, 2.4); } }
    verb = ac.createConvolver(); verb.buffer = ir;
    const vg = ac.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(comp); verbOut = vg;
    musicIn = ac.createGain(); musicIn.connect(master); // the music comes in here, so a Blast can hush it
    const n = ac.sampleRate * 3;
    white = ac.createBuffer(1, n, ac.sampleRate); brown = ac.createBuffer(1, n, ac.sampleRate);
    const wd = white.getChannelData(0), bd = brown.getChannelData(0); let acc = 0, pk = 0;
    for (let i = 0; i < n; i++) { wd[i] = Math.random() * 2 - 1; acc = (acc + 0.07 * wd[i]) / 1.07; bd[i] = acc; pk = Math.max(pk, Math.abs(acc)); }
    for (let i = 0; i < n; i++) bd[i] /= pk; // brown noise: most of its energy is at the bottom
    pink = ac.createBuffer(1, n, ac.sampleRate); // pink noise: even weight per octave, so it has a middle
    { const pd = pink.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, m = 0;
      for (let i = 0; i < n; i++) { const w = wd[i]; b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; pd[i] = b0 + b1 + b2 + w * 0.1848; m = Math.max(m, Math.abs(pd[i])); }
      for (let i = 0; i < n; i++) pd[i] /= m; }
    // grit: a hard distortion that low tones are also sent through, which gives them overtones a small speaker can play
    grit = ac.createGain(); grit.gain.value = 1;
    { const sh = ac.createWaveShaper(), c2 = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c2[i] = Math.tanh(7 * x); }
      sh.curve = c2; sh.oversample = '2x';
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.5;
      const og = ac.createGain(); og.gain.value = 0.6;
      grit.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(og); og.connect(bus); }
    gritLoud = ac.createGain(); // the same for the Blast, on its own path, so hushing everything else does not hush the Blast
    { const sh = ac.createWaveShaper(), c2 = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c2[i] = Math.tanh(6 * x); }
      sh.curve = c2; sh.oversample = '2x';
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 150;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500; lp.Q.value = 0.5;
      const og = ac.createGain(); og.gain.value = 0.5;
      gritLoud.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(og); og.connect(loud); }
    startLoops();
    return true;
  }

  function outlet(o) { // where a one-off sound goes: panned, into its bus, with some of it sent to the room
    const g = ac.createGain(); let node = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan || 0)); g.connect(p); node = p; }
    node.connect(o.loud ? loud : bus);
    if (o.room) { const s = ac.createGain(); s.gain.value = o.room; node.connect(s); s.connect(verb); }
    return g;
  }
  function track(src, t, dur) { voiceOn(t + dur + 0.05); src.start(t); src.stop(t + dur + 0.05); }
  // A boom: a low sine that drops in pitch, with a little body an octave up.
  function boom(d, t, o) {
    const a = o.attack || 0.006, osc = ac.createOscillator(), g = ac.createGain();
    osc.frequency.setValueAtTime(o.f0, t); osc.frequency.exponentialRampToValueAtTime(Math.max(14, o.f1 || o.f0 * 0.4), t + a + o.dur * (o.sweep || 0.8));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.dur);
    osc.connect(g); g.connect(d); track(osc, t, a + o.dur);
    if (o.grit !== 0) { const gg = ac.createGain(); gg.gain.value = (o.grit === undefined ? 0.8 : o.grit); g.connect(gg); gg.connect(o.big ? gritLoud : grit); }
    if (o.body !== 0) { const b = ac.createOscillator(), bg = ac.createGain(); b.type = 'triangle';
      b.frequency.setValueAtTime(o.f0 * 2, t); b.frequency.exponentialRampToValueAtTime(Math.max(28, (o.f1 || o.f0 * 0.4) * 2), t + a + o.dur * 0.6);
      bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(o.gain * (o.body || 0.55), t + a); bg.gain.exponentialRampToValueAtTime(0.0001, t + a + o.dur * 0.6);
      b.connect(bg); bg.connect(d); track(b, t, a + o.dur * 0.6); }
  }
  // A rumble: dark noise through a low-pass that closes, with a loudness that rolls instead of falling smoothly.
  function rumble(d, t, o) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), a = o.attack || 0.01, dur = a + o.dur;
    src.buffer = o.white ? white : o.pink ? pink : brown; src.loop = true; src.playbackRate.value = o.rate || 1;
    f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8; f.frequency.setValueAtTime(o.lp0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, o.lp1 || o.lp0), t + dur);
    const n = Math.max(8, Math.floor(dur * 90)), c = new Float32Array(n); let w = 1;
    for (let i = 0; i < n; i++) { const x = i / n * dur, env = x < a ? x / a : Math.pow(1 - (x - a) / o.dur, o.shape || 2.2);
      if (o.roll) w += ((0.45 + 1.1 * Math.random()) - w) * 0.35; c[i] = o.gain * env * (o.roll ? 1 - o.roll + o.roll * w : 1); }
    c[n - 1] = 0; g.gain.setValueAtTime(0, t); g.gain.setValueCurveAtTime(c, t, dur);
    src.connect(f); f.connect(g); g.connect(d);
    voiceOn(t + dur + 0.05); src.start(t, Math.random() * 2); src.stop(t + dur + 0.05);
  }
  // Loose debris: a run of dull knocks that thins out.
  function debris(d, t, n, dur, gain, lp) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), c = new Float32Array(Math.floor(dur * 160));
    for (let k = 0; k < n; k++) { const at = Math.floor(Math.pow(Math.random(), 1.5) * (c.length - 5)), a = gain * (1 - at / c.length) * (0.4 + 0.6 * Math.random()); c[at] = a; c[at + 1] = a * 0.7; c[at + 2] = a * 0.35; c[at + 3] = a * 0.1; }
    src.buffer = white; src.loop = true; src.playbackRate.value = 0.5; f.type = 'lowpass'; f.frequency.value = (lp || 700) * 2.2; f.Q.value = 1.5;
    g.gain.setValueAtTime(0, t); g.gain.setValueCurveAtTime(c, t, dur); src.connect(f); f.connect(g); g.connect(d);
    voiceOn(t + dur + 0.05); src.start(t, Math.random() * 2); src.stop(t + dur + 0.05);
  }
  // A buzz: dark noise chopped at a low rate, for anything electrical or snarling. rate0 to rate1 in Hz.
  function buzz(d, t, o) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), chop = ac.createGain(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), a = o.attack || 0.01;
    src.buffer = pink; src.loop = true; f.type = 'bandpass'; f.Q.value = o.q || 1.5;
    f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(o.f1 || o.f0, t + a + o.dur);
    lfo.type = 'square'; lfo.frequency.setValueAtTime(o.rate0, t); lfo.frequency.exponentialRampToValueAtTime(o.rate1 || o.rate0, t + a + o.dur);
    chop.gain.value = 0.5; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(chop.gain);
    g.gain.setValueAtTime(0.0001, t);
    if (o.swell) { g.gain.exponentialRampToValueAtTime(o.gain, t + a + o.dur * 0.94); g.gain.linearRampToValueAtTime(0.0001, t + a + o.dur); }
    else { g.gain.linearRampToValueAtTime(o.gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.dur); }
    src.connect(f); f.connect(chop); chop.connect(g); g.connect(d);
    voiceOn(t + a + o.dur + 0.05); src.start(t, Math.random() * 2); src.stop(t + a + o.dur + 0.05); lfo.start(t); lfo.stop(t + a + o.dur + 0.05);
  }
  // Struck metal, kept low: a few clashing square partials under a low-pass.
  function metal(d, t, f, dur, gain) {
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(d);
    for (const m of [1, 1.41, 2.32]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(f * m, t); o.frequency.exponentialRampToValueAtTime(f * m * 0.93, t + dur);
      g.gain.setValueAtTime(gain / m, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / m + 0.05); o.connect(g); g.connect(lp); track(o, t, dur); }
  }
  // A short, low, plain tone: the only "beep" in the game, for small rewards.
  function note(d, t, f, dur, gain) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(d); track(o, t, dur);
  }

  // A slam: the hard front edge of a big hit. A sine that drops from 1200 to 110 Hz in 30 ms and a tick of bright
  // noise, both starting at full level with no fade-in.
  function slam(d, t, gain) {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(1200, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.03);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(g); g.connect(d); g.connect(gritLoud); track(o, t, 0.08);
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = white; f.type = 'highpass'; f.frequency.value = 1500;
    ng.gain.setValueAtTime(gain * 0.8, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.025); n.connect(f); f.connect(ng); ng.connect(d);
    voiceOn(t + 0.04); n.start(t, Math.random()); n.stop(t + 0.04);
  }
  // The part of an explosion a small speaker can play: a sharp crack, then a crunch of mid noise that rolls off.
  function crunch(d, t, dur, gain, top) {
    rumble(d, t, { white: true, type: 'bandpass', q: 0.7, lp0: top || 2200, lp1: (top || 2200) * 0.6, dur: Math.min(0.09, dur * 0.2), gain: gain * 1.4, attack: 0.002 });
    rumble(d, t, { pink: true, lp0: (top || 2200) * 1.3, lp1: 260, dur, gain: gain * 2.3, roll: 0.5, attack: 0.004, shape: 2.6 });
  }
  const ORE_SCALE = [0, 2, 4, 7, 9];
  const S = {
    // ---- the ship ----
    thud(d, t, o) { const k = Math.min(1, (o.impact || 400) / 900); // bouncing off something solid
      boom(d, t, { f0: 92 - 20 * k, f1: 30, dur: 0.45 + 0.4 * k, gain: 0.7 + 0.4 * k }); rumble(d, t, { lp0: 420, lp1: 80, dur: 0.3 + 0.2 * k, gain: 0.7 + 0.4 * k }); crunch(d, t, 0.2 + 0.2 * k, 0.4 + 0.4 * k, 1500); },
    shield(d, t, o) { const v = o.v || 1; // the shield soaking a hit: a low electrical thump
      boom(d, t, { f0: 130, f1: 52, dur: 0.28, gain: 0.6 * v }); buzz(d, t, { f0: 320, f1: 140, rate0: 58, dur: 0.22, gain: 0.9 * v }); },
    hull(d, t) { // the hull itself taking damage: a heavy crunch
      rumble(d, t, { white: true, lp0: 1000, lp1: 110, dur: 0.5, gain: 0.9, roll: 0.5 }); boom(d, t, { f0: 74, f1: 26, dur: 0.6, gain: 1 }); metal(d, t, 82, 0.35, 0.2); },
    dead(d, t) {
      boom(d, t, { f0: 70, f1: 18, dur: 2.4, gain: 1.2 }); rumble(d, t, { lp0: 1100, lp1: 50, dur: 2.2, gain: 1.4, roll: 0.6, attack: 0.05 });
      debris(d, t + 0.1, 40, 2.0, 0.7, 600); crunch(d, t, 1.6, 1.0, 2400); },
    // ---- rocks: crack, a low body, then rubble. Bigger rocks are lower, longer and louder. ----
    rock(d, t, o) { const z = o.size || 1, v = o.v === undefined ? 1 : o.v;
      if (z === 3) { boom(d, t, { f0: 66, f1: 22, dur: 1.4, gain: 1.1 * v, attack: 0.012 }); rumble(d, t, { lp0: 480, lp1: 60, dur: 1.2, gain: 1.3 * v, roll: 0.55, attack: 0.03 });
        rumble(d, t, { white: true, lp0: 1100, lp1: 300, dur: 0.07, gain: 0.5 * v }); debris(d, t + 0.05, 26, 1.5, 0.6 * v, 620); crunch(d, t, 1.0, 0.75 * v, 1700); }
      else if (z === 2) { boom(d, t, { f0: 88, f1: 30, dur: 0.75, gain: 0.85 * v }); rumble(d, t, { lp0: 560, lp1: 90, dur: 0.6, gain: 1.0 * v, roll: 0.5 });
        rumble(d, t, { white: true, lp0: 1300, lp1: 400, dur: 0.05, gain: 0.4 * v }); debris(d, t + 0.04, 12, 0.8, 0.45 * v, 760); crunch(d, t, 0.55, 0.6 * v, 2100); }
      else { boom(d, t, { f0: 118, f1: 42, dur: 0.38, gain: 0.6 * v }); rumble(d, t, { lp0: 700, lp1: 140, dur: 0.28, gain: 0.7 * v }); crunch(d, t, 0.26, 0.45 * v, 2600); if (Math.random() < 0.5) debris(d, t + 0.03, 5, 0.4, 0.35 * v, 900); } },
    bump(d, t, o) { boom(d, t, { f0: 72, f1: 34, dur: 0.3, gain: 0.5 * o.v, body: 0.15 }); rumble(d, t, { lp0: 300, lp1: 90, dur: 0.15, gain: 0.4 * o.v }); }, // two rocks knocking together
    ore(d, t, o) { // one piece scooped: a short bright pluck that climbs a scale as the chain grows, then rings at the top
      const n = Math.max(0, (o.n || 1) - 1), k = n < 15 ? n : 12 + (n % 3), f = 330 * Math.pow(2, (Math.floor(k / 5) * 12 + ORE_SCALE[k % 5]) / 12);
      const a = ac.createOscillator(), b = ac.createOscillator(), g = ac.createGain(); a.type = 'triangle'; b.type = 'sine'; a.frequency.value = f; b.frequency.value = f * 2.005;
      const bg = ac.createGain(); bg.gain.value = 0.35;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      a.connect(g); b.connect(bg); bg.connect(g); g.connect(d); track(a, t, 0.17); track(b, t, 0.17);
      rumble(d, t, { white: true, type: 'bandpass', q: 2, lp0: 1500, dur: 0.02, gain: 0.25 }); },
    pickup(d, t, o) { // each kind has its own short signature, so it can be told by ear
      const tone = (type, f0, f1, at, dur, gain) => { const q = ac.createOscillator(), g = ac.createGain(); q.type = type; q.frequency.setValueAtTime(f0, t + at); q.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
        g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(gain, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur); q.connect(g); g.connect(d); track(q, t + at, dur); };
      if (o.type === 'shield') { // a clean rising sweep with a shimmer: charging up
        tone('sine', 330, 990, 0, 0.32, 0.3); tone('triangle', 660, 1980, 0.04, 0.3, 0.12); note(d, t + 0.3, 988, 0.25, 0.16); boom(d, t, { f0: 150, f1: 110, dur: 0.25, gain: 0.3, grit: 0 });
      } else if (o.type === 'hull') { // two wrench knocks on metal, the second lower: a repair
        metal(d, t, 420, 0.14, 0.32); rumble(d, t, { white: true, type: 'bandpass', q: 1, lp0: 1800, dur: 0.03, gain: 0.5 });
        metal(d, t + 0.13, 280, 0.22, 0.36); rumble(d, t + 0.13, { white: true, type: 'bandpass', q: 1, lp0: 1300, dur: 0.03, gain: 0.5 }); boom(d, t + 0.13, { f0: 140, f1: 70, dur: 0.25, gain: 0.4 });
      } else { // blast: a dirty growl that winds up and snaps shut: a shell being loaded
        tone('sawtooth', 55, 330, 0, 0.3, 0.3); tone('square', 82, 494, 0, 0.3, 0.12); buzz(d, t, { f0: 300, f1: 1400, rate0: 24, rate1: 90, dur: 0.3, gain: 0.7, swell: true, q: 2 });
        boom(d, t + 0.31, { f0: 110, f1: 45, dur: 0.3, gain: 0.7 }); rumble(d, t + 0.31, { white: true, type: 'bandpass', q: 1, lp0: 1500, dur: 0.04, gain: 0.6 });
      } },
    ignite(d, t, o) { boom(d, t, { f0: 92, f1: 44, dur: 0.24, gain: 0.5 * o.v, body: 0.3 }); rumble(d, t, { pink: true, lp0: 1000, lp1: 220, dur: 0.13, gain: 0.4 * o.v }); }, // the engine lighting
    laserOn(d, t) { boom(d, t, { f0: 120, f1: 58, dur: 0.12, gain: 0.35, body: 0.2 }); rumble(d, t, { lp0: 900, lp1: 200, dur: 0.08, gain: 0.35 }); }, // the beam igniting
    // ---- the blast: a cannon, an explosion, a held breath while everything is pulled in, then the big one ----
    blastFire(d, t) { // short and dry: the shell leaving
      slam(d, t, 0.6); boom(d, t, { f0: 170, f1: 55, dur: 0.18, gain: 0.8, big: true }); crunch(d, t, 0.15, 0.45, 2200);
      const q = ac.createOscillator(), g = ac.createGain(); q.type = 'square'; q.frequency.setValueAtTime(110, t); q.frequency.exponentialRampToValueAtTime(70, t + 0.12);
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); q.connect(g); g.connect(gritLoud); track(q, t, 0.13); },
    blastOut(d, t) { // T is the time to the collapse; the game uses the same figure (BLAST_T)
      const T = 0.6, te = 0.18, th = 0.27, cut = T - 0.09;
      // the wavefront leaving: a slam, two short booms, and a chopped snarl as the ring races out
      slam(d, t, 0.8); boom(d, t, { f0: 140, f1: 45, dur: 0.35, gain: 0.9, big: true }); boom(d, t, { f0: 230, f1: 110, dur: 0.15, gain: 0.45, big: true, body: 0 });
      buzz(d, t, { f0: 500, f1: 1800, rate0: 90, rate1: 30, dur: te, gain: 0.6, q: 1.2 });
      // everything else drops away for the whole event, music too
      bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0.12, t + te);
      bus.gain.setValueAtTime(0.12, t + T + 0.1); bus.gain.linearRampToValueAtTime(1, t + T + 1.1);
      musicIn.gain.cancelScheduledValues(t); musicIn.gain.setValueAtTime(musicIn.gain.value, t); musicIn.gain.linearRampToValueAtTime(0.25, t + te);
      musicIn.gain.setValueAtTime(0.25, t + cut); musicIn.gain.linearRampToValueAtTime(0, t + cut + 0.005); musicIn.gain.setValueAtTime(0, t + T); musicIn.gain.linearRampToValueAtTime(0.4, t + T + 0.3); musicIn.gain.linearRampToValueAtTime(1, t + T + 1.6);
      // the fall back in: two low saws held on one pitch, through distortion, with a shudder that speeds up as a
      // filter opens. Nothing rises in pitch, so it is a strain, not a siren.
      const g = ac.createGain(), lp = ac.createBiquadFilter(), trem = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(200, t + th); lp.frequency.exponentialRampToValueAtTime(1400, t + cut);
      lfo.type = 'square'; lfo.frequency.setValueAtTime(12, t + th); lfo.frequency.exponentialRampToValueAtTime(60, t + cut); trem.gain.value = 0.55; lg.gain.value = 0.45; lfo.connect(lg); lg.connect(trem.gain);
      g.gain.setValueAtTime(0.0001, t + th); g.gain.exponentialRampToValueAtTime(0.8, t + cut - 0.005); g.gain.linearRampToValueAtTime(0, t + cut);
      for (const fr of [55, 82.5]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; og.gain.value = 0.5; o.connect(og); og.connect(lp); track(o, t + th, cut - th + 0.02); }
      const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = pink; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 1; nf.frequency.setValueAtTime(300, t + th); nf.frequency.exponentialRampToValueAtTime(900, t + cut); ng.gain.value = 0.9;
      n.connect(nf); nf.connect(ng); ng.connect(lp); voiceOn(t + cut + 0.03); n.start(t + th, Math.random()); n.stop(t + cut + 0.03);
      lp.connect(trem); trem.connect(g); g.connect(d); g.connect(gritLoud); lfo.start(t + th); lfo.stop(t + cut + 0.03);
      // then nothing at all for a moment: no tail, no room, no music. The silence is what makes the hit big.
      verbOut.gain.cancelScheduledValues(t); verbOut.gain.setValueAtTime(0.3, t + cut); verbOut.gain.linearRampToValueAtTime(0, t + cut + 0.005); verbOut.gain.setValueAtTime(0, t + T - 0.004); verbOut.gain.linearRampToValueAtTime(0.3, t + T);
    },
    blastIn(d, t) { // the collapse: a slam, a body, and a metallic tearing that sags and slows for two seconds
      const hit = (at, k) => { slam(d, t + at, 1.0 * k); boom(d, t + at, { f0: 180, f1: 60, dur: 0.25, gain: 0.8 * k, big: true }); };
      hit(0, 1); hit(0.11, 0.5); // the second, smaller one is its own echo off something enormous
      boom(d, t, { f0: 70, f1: 42, dur: 1.6, gain: 0.8, big: true, grit: 1.2, sweep: 0.9 }); boom(d, t, { f0: 50, f1: 16, dur: 2.2, gain: 0.3, grit: 0 });
      rumble(d, t, { pink: true, lp0: 2200, lp1: 120, dur: 2.5, gain: 0.9, roll: 0.7, attack: 0.012 });
      // the tear: five square waves at ratios that do not fit together (so it sounds like metal, not a chord),
      // all sagging in pitch, chopped by a saw that slows from a snarl to a judder, then driven hard
      const sh = ac.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; cv[i] = Math.tanh(9 * x); }
      sh.curve = cv; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(400, t + 2.2);
      const g = ac.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
      const am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); am.gain.value = 0.5; lg.gain.value = 0.5; lfo.type = 'sawtooth'; lfo.frequency.setValueAtTime(140, t); lfo.frequency.exponentialRampToValueAtTime(18, t + 2.0); lfo.connect(lg); lg.connect(am.gain);
      am.connect(sh); sh.connect(lp); lp.connect(g); g.connect(d); lfo.start(t); lfo.stop(t + 2.6);
      for (const m of [1, 1.47, 2.09, 2.76, 3.41]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'square';
        o.frequency.setValueAtTime(73 * m, t); o.frequency.exponentialRampToValueAtTime(73 * m * 0.7, t + 1.8); og.gain.value = 0.22; o.connect(og); og.connect(am); track(o, t, 2.5); }
      for (const fr of [41.2, 61.7, 82.4]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; // the old chord, kept low under the tear
        o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * 0.84, t + 2.0); og.gain.value = 0.1; o.connect(og); og.connect(am); track(o, t, 2.2); }
      debris(d, t + 0.25, 34, 1.9, 0.6, 560);
    },
    lance(d, t) { // a rail shot: a hard crack, a falling shriek, and a low punch under it
      slam(d, t, 0.9); boom(d, t, { f0: 150, f1: 40, dur: 0.5, gain: 0.9 });
      const q = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); q.type = 'sawtooth'; q.frequency.setValueAtTime(1800, t); q.frequency.exponentialRampToValueAtTime(140, t + 0.28);
      f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.28);
      g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); q.connect(f); f.connect(g); g.connect(d); g.connect(grit); track(q, t, 0.33);
      rumble(d, t, { pink: true, lp0: 3000, lp1: 300, dur: 0.5, gain: 0.5, attack: 0.003 }); },
    scatter(d, t) { // a shotgun: one fat dry bang
      slam(d, t, 0.7); boom(d, t, { f0: 130, f1: 48, dur: 0.22, gain: 0.9 }); crunch(d, t, 0.22, 0.8, 2600); debris(d, t + 0.02, 9, 0.25, 0.4, 1600); },
    // ---- enemies ----
    sentryCharge(d, t, o) { buzz(d, t, { f0: 90, f1: 460, rate0: 26, rate1: 84, dur: 0.7, gain: 1.3 * o.v, swell: true, q: 2.5 }); }, // winding up its shot: a growl that climbs for 0.7 s
    boltFire(d, t, o) { boom(d, t, { f0: 150, f1: 36, dur: 0.34, gain: 0.9 * o.v }); rumble(d, t, { white: true, lp0: 1500, lp1: 160, dur: 0.2, gain: 0.7 * o.v }); },
    boltBurst(d, t, o) { crunch(d, t, 0.3, 0.5 * o.v, 2000); boom(d, t, { f0: 96, f1: 30, dur: 0.5, gain: 0.8 * o.v }); rumble(d, t, { lp0: 900, lp1: 90, dur: 0.4, gain: 0.9 * o.v, roll: 0.4 }); },
    boltHit(d, t) { // a bolt catching the ship: this one has to hurt
      boom(d, t, { f0: 118, f1: 20, dur: 1.1, gain: 1.4 }); rumble(d, t, { white: true, lp0: 1700, lp1: 90, dur: 0.8, gain: 1.2, roll: 0.5 }); buzz(d, t, { f0: 420, f1: 110, rate0: 64, rate1: 30, dur: 0.4, gain: 1.0 }); },
    vent(d, t, o) { rumble(d, t, { white: true, type: 'bandpass', q: 0.7, lp0: 900, lp1: 400, dur: 0.7, gain: 0.3 * o.v, attack: 0.04 }); },
    clang(d, t, o) { const v = o.v || 1; metal(d, t, o.f || 120, 0.5, 0.35 * v); boom(d, t, { f0: 96, f1: 34, dur: 0.4, gain: 0.8 * v }); rumble(d, t, { white: true, lp0: 1200, lp1: 300, dur: 0.06, gain: 0.5 * v }); },
    pack(d, t, o) { buzz(d, t, { f0: 110, f1: 170, rate0: 21, rate1: 27, dur: 1.0, gain: 1.4 * o.v, attack: 0.12, q: 2 }); boom(d, t, { f0: 52, f1: 44, dur: 0.9, gain: 0.5 * o.v, attack: 0.1, body: 0 }); }, // a Hound pack arriving: a growl
    bite(d, t) { rumble(d, t, { white: true, lp0: 1300, lp1: 300, dur: 0.07, gain: 0.8 }); rumble(d, t + 0.08, { white: true, lp0: 1000, lp1: 250, dur: 0.09, gain: 0.8 }); boom(d, t, { f0: 130, f1: 55, dur: 0.25, gain: 0.6 }); },
    die(d, t, o) { const v = o.v || 1;
      if (o.kind === 'sentry') { boom(d, t, { f0: 78, f1: 20, dur: 1.5, gain: 1.2 * v }); rumble(d, t, { lp0: 1200, lp1: 60, dur: 1.3, gain: 1.4 * v, roll: 0.55 }); metal(d, t, 74, 0.7, 0.3 * v); debris(d, t + 0.05, 20, 1.2, 0.5 * v, 650); crunch(d, t, 1.0, 0.9 * v, 2200); }
      else if (o.kind === 'burr') { boom(d, t, { f0: 120, f1: 38, dur: 0.5, gain: 0.8 * v }); debris(d, t, 18, 0.6, 0.6 * v, 1300); metal(d, t, 160, 0.3, 0.2 * v); }
      else if (o.kind === 'magpie') { boom(d, t, { f0: 160, f1: 56, dur: 0.32, gain: 0.7 * v }); debris(d, t, 10, 0.4, 0.5 * v, 1500); note(d, t + 0.05, 330, 0.2, 0.15 * v); }
      else { boom(d, t, { f0: 128, f1: 38, dur: 0.42, gain: 0.8 * v }); rumble(d, t, { lp0: 900, lp1: 120, dur: 0.3, gain: 0.8 * v }); crunch(d, t, 0.3, 0.6 * v, 2400); } },
    fold(d, t) { // a Burr's spines snapping in: a mechanical shunk, a latch, and one low note that says "now"
      rumble(d, t, { white: true, lp0: 1500, lp1: 500, dur: 0.05, gain: 0.7 }); boom(d, t, { f0: 170, f1: 80, dur: 0.14, gain: 0.6 });
      rumble(d, t + 0.11, { white: true, lp0: 1200, lp1: 400, dur: 0.04, gain: 0.6 }); metal(d, t + 0.11, 196, 0.3, 0.22); note(d, t + 0.11, 392, 0.3, 0.18); },
    chirp(d, t, o) { buzz(d, t, { f0: 760, f1: 520, rate0: 76, rate1: 52, dur: 0.1, gain: 0.9 * o.v, q: 5 }); }, // a Magpie: a short dry rasp
    jump(d, t, o) { buzz(d, t, { f0: 130, f1: 820, rate0: 18, rate1: 70, dur: 1.5, gain: 1.0 * o.v, swell: true, q: 3 }); },
    gone(d, t, o) { rumble(d, t, { type: 'bandpass', q: 2, lp0: 800, lp1: 90, dur: 0.4, gain: 1.0 * o.v }); boom(d, t, { f0: 90, f1: 30, dur: 0.4, gain: 0.5 * o.v }); },
    // ---- the Kiln, the Span, the Courier: first takes ----
    kilnArrive(d, t, o) { boom(d, t, { f0: 46, f1: 38, dur: 2.4, gain: 0.9 * o.v, attack: 0.5 }); buzz(d, t, { f0: 90, f1: 130, rate0: 9, rate1: 14, dur: 2.2, gain: 0.9 * o.v, attack: 0.5, q: 2 }); },
    ventOpen(d, t, o) { metal(d, t, 110, 0.5, 0.3 * o.v); rumble(d, t, { white: true, type: 'bandpass', q: 0.8, lp0: 500, lp1: 1400, dur: 0.6, gain: 0.5 * o.v, attack: 0.08 }); boom(d, t, { f0: 80, f1: 50, dur: 0.4, gain: 0.5 * o.v }); },
    ventBreak(d, t, o) { boom(d, t, { f0: 96, f1: 24, dur: 1.2, gain: 1.2 * o.v }); crunch(d, t, 0.8, 0.9 * o.v, 2400); metal(d, t, 88, 0.8, 0.35 * o.v); debris(d, t + 0.05, 22, 1.2, 0.6 * o.v, 800); },
    kilnDie(d, t, o) { for (const at of [0, 0.22, 0.5]) { boom(d, t + at, { f0: 84 - 30 * at, f1: 18, dur: 2.2, gain: 1.2 * o.v }); crunch(d, t + at, 1.4, 0.9 * o.v, 2200); }
      rumble(d, t, { lp0: 1400, lp1: 40, dur: 3.2, gain: 1.4 * o.v, roll: 0.6, attack: 0.05 }); metal(d, t + 0.1, 62, 1.6, 0.35 * o.v); debris(d, t + 0.2, 60, 3, 0.7 * o.v, 600); },
    zap(d, t, o) { buzz(d, t, { f0: 900, f1: 300, rate0: 110, rate1: 50, dur: 0.3, gain: 1.2 * o.v, q: 2 }); boom(d, t, { f0: 140, f1: 50, dur: 0.3, gain: 0.7 * o.v }); },
    courierPass(d, t, o) { buzz(d, t, { f0: 240, f1: 520, rate0: 40, rate1: 70, dur: 1.2, gain: 0.8 * o.v, swell: true, q: 3 }); },
    courierDie(d, t, o) { boom(d, t, { f0: 110, f1: 30, dur: 0.8, gain: 1.0 * o.v }); crunch(d, t, 0.6, 0.8 * o.v, 2600); metal(d, t, 140, 0.6, 0.3 * o.v); debris(d, t + 0.04, 16, 0.9, 0.5 * o.v, 1100); },
    // ---- the game ----
    cleared(d, t) { rumble(d, t, { lp0: 90, lp1: 700, dur: 0.1, gain: 0.9, attack: 0.45, shape: 3 }); boom(d, t + 0.45, { f0: 62, f1: 34, dur: 1.6, gain: 1.1 }); boom(d, t + 0.45, { f0: 93, f1: 51, dur: 1.2, gain: 0.5, body: 0 });
      note(d, t + 0.45, 124, 0.9, 0.2); note(d, t + 0.45, 186, 0.9, 0.14); },
    wave(d, t) { boom(d, t, { f0: 58, f1: 44, dur: 1.2, gain: 0.7, attack: 0.03 }); },
    life(d, t) { boom(d, t, { f0: 98, f1: 49, dur: 0.6, gain: 0.8 }); note(d, t, 196, 0.2, 0.2); note(d, t + 0.14, 294, 0.2, 0.2); note(d, t + 0.28, 392, 0.4, 0.2); }, // an extra ship
    over(d, t) { boom(d, t, { f0: 60, f1: 15, dur: 3.2, gain: 1.3 }); rumble(d, t, { lp0: 700, lp1: 40, dur: 3.0, gain: 1.2, roll: 0.5, attack: 0.1 }); note(d, t + 0.2, 98, 1.6, 0.2); note(d, t + 0.2, 92.5, 1.6, 0.2); }, // game over
  };
  const ROOM = { kilnArrive: 0.6, ventBreak: 0.4, kilnDie: 0.8, courierDie: 0.35, lance: 0.5, scatter: 0.3, rock: 0.3, blastFire: 0.3, blastOut: 0.5, blastIn: 0.8, die: 0.35, boltHit: 0.45, dead: 0.7, over: 0.8, cleared: 0.6, wave: 0.5, pickup: 0.3, life: 0.4, fold: 0.25, clang: 0.3, thud: 0.25, pack: 0.35, boltBurst: 0.3, boltFire: 0.25, hull: 0.3 };
  const GAP = { ignite: 0.3, ore: 0.035, rock: 0.03, bump: 0.12, thud: 0.05, shield: 0.06, die: 0.04, chirp: 0.1, boltBurst: 0.05, laserOn: 0.25 }; // shortest time between two of the same sound

  // ---- variants: other takes on a sound, to choose between (see soundvariants.js and sounds.html). The standard
  //      sound of each name is the one in S above; a variant replaces it only when it is picked. ----
  const VARIANTS = {}, KIT = { get ac() { return ac; }, get white() { return white; }, get pink() { return pink; }, get brown() { return brown; }, get grit() { return grit; }, get gritLoud() { return gritLoud; },
    boom, rumble, debris, buzz, metal, note, slam, crunch, track, std(name, d, t, o) { S[name](d, t, o); } };
  let picks = Object.assign({}, (window.THRUST_DEFAULTS || {}).sounds); try { Object.assign(picks, JSON.parse(localStorage.getItem('thrust.sound.picks.v2') || '{}')); } catch (e) {} // 'a' = the original sound
  function play(name, o) {
    if (!ac || ac.state !== 'running' || muted || !S[name]) return; // a name with only variants and no standard sound is not played: add a standard one to S first
    o = o || {}; if (o.v === undefined) o.v = 1;
    if (o.v <= 0.02) return;
    const t = ac.currentTime, key = name + (o.size || '');
    if (GAP[name] && t - (lastAt[key] || -9) < GAP[name]) return;
    if (voiceCount() > 70 && name !== 'blastIn' && name !== 'blastOut' && name !== 'boltHit' && name !== 'lance' && name !== 'scatter' && name !== 'blastFire') return; // never bury the important ones
    lastAt[key] = t;
    const d = outlet({ pan: o.pan, room: ROOM[name] || 0, loud: name === 'blastOut' || name === 'blastIn' || name === 'blastFire' });
    const alt = picks[name] && VARIANTS[name] && VARIANTS[name].find(v => v.id === picks[name]); // the owner's pick for this sound, if it is not the standard one
    try { if (alt) alt.play(d, t, o, KIT); else S[name](d, t, o); } catch (e) { lastError = name + ': ' + e.message; /* a sound must never stop the game */ }
  }

  // ---- the engine: several to choose from (see sounds.html). Each is built once, runs all the time, and is only
  //      turned up and down. build() returns set(L, t): L is thrust from 0 to 1. ----
  const mk = {
    noise(buf, rate, at) { const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; n.playbackRate.value = rate || 1; n.start(ac.currentTime, at || Math.random() * 2); return n; },
    osc(type, f) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(ac.currentTime); return o; },
    gain(v) { const g = ac.createGain(); g.gain.value = v; return g; },
    filt(type, f, q) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; },
    drive(k) { const sh = ac.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh(k * (i / 255.5 - 1)); sh.curve = cv; return sh; },
    chain() { for (let i = 0; i + 1 < arguments.length; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; },
    shake(target, hz, depth) { const sl = mk.filt('lowpass', hz), sg = mk.gain(depth); mk.chain(mk.noise(white, 0.37), sl, sg); sg.connect(target); return { sl, sg }; }, // slow random wobble of a gain
  };
  const ENGINES = {
    rocket: { name: 'Rocket roar', text: 'Rough mid noise with a crackle and a hiss on top.', build() {
      const tone = mk.gain(0.1), mix = mk.gain(0.6), ef = mk.filt('lowpass', 600), eg = mk.gain(0), nb = mk.filt('bandpass', 400, 0.5), rough = mk.gain(0.7);
      for (const f of [82.41, 82.9, 123.47]) mk.osc('sawtooth', f).connect(tone);
      tone.connect(mix); const sk = mk.shake(rough.gain, 38, 8); mk.chain(mk.noise(pink), nb, rough, mix, mk.drive(3.5), ef, eg, bus);
      const xf = mk.filt('bandpass', 1200, 0.8), xg = mk.gain(0); mk.chain(mk.noise(pink), xf, xg, bus);
      return { set(L, t) { nb.frequency.setTargetAtTime(300 + 700 * L, t, 0.08); ef.frequency.setTargetAtTime(700 + 2600 * L * L, t, 0.06); mix.gain.setTargetAtTime(0.5 + 0.9 * L, t, 0.06);
        sk.sl.frequency.setTargetAtTime(24 + 50 * L, t, 0.1); sk.sg.gain.setTargetAtTime(7 + 7 * L, t, 0.1); eg.gain.setTargetAtTime(L > 0 ? 0.05 + 0.1 * L : 0, t, 0.05);
        xf.frequency.setTargetAtTime(900 + 1500 * L, t, 0.08); xg.gain.setTargetAtTime(0.1 * L * L * L, t, 0.06); } }; } },
    rumble: { name: 'Deep rumble', text: 'A heavy, steady low drone with a soft thump when it lights. No hiss. The bassiest one.', kick: 0.8, build() {
      const eg = mk.gain(0), lf = mk.filt('lowpass', 160, 0.9), ng = mk.gain(1.6), tone = mk.gain(0.5), tf = mk.filt('lowpass', 500, 0.6), tg = mk.gain(0.5);
      mk.chain(mk.noise(brown), lf, ng, eg); mk.shake(ng.gain, 7, 5);
      for (const f of [41.2, 55, 82.65]) mk.osc('sawtooth', f).connect(tone);
      mk.chain(tone, mk.drive(4), tf, tg, eg); eg.connect(bus);
      return { set(L, t) { lf.frequency.setTargetAtTime(130 + 300 * L, t, 0.1); tf.frequency.setTargetAtTime(350 + 1100 * L, t, 0.1); tone.gain.setTargetAtTime(0.35 + 0.5 * L, t, 0.1);
        eg.gain.setTargetAtTime(L > 0 ? 0.075 + 0.10 * L : 0, t, 0.07); } }; } },
    turbine: { name: 'Turbine', text: 'A jet engine: a whine that spools up and down with a breath of air behind it.', build() {
      const eg = mk.gain(0), bp = mk.filt('bandpass', 400, 2.2), wg = mk.gain(0.5), a = mk.osc('sawtooth', 180), b = mk.osc('sawtooth', 182), c = mk.osc('square', 363);
      a.connect(wg); b.connect(wg); const cg = mk.gain(0.25); c.connect(cg); cg.connect(wg); mk.chain(wg, bp, eg);
      const hf = mk.filt('highpass', 2400), hg = mk.gain(0); mk.chain(mk.noise(white), hf, hg, eg);
      const mf = mk.filt('bandpass', 520, 0.6), mg = mk.gain(0.5); mk.chain(mk.noise(pink), mf, mg, eg); eg.connect(bus);
      return { set(L, t) { const f = 170 + 250 * L; // the whine is slow to follow the stick, like a rotor with weight
        a.frequency.setTargetAtTime(f, t, 0.45); b.frequency.setTargetAtTime(f * 1.012, t, 0.45); c.frequency.setTargetAtTime(f * 2.02, t, 0.45); bp.frequency.setTargetAtTime(f * 2.2, t, 0.45);
        hg.gain.setTargetAtTime(0.15 + 0.5 * L, t, 0.1); mf.frequency.setTargetAtTime(400 + 500 * L, t, 0.1); eg.gain.setTargetAtTime(L > 0 ? 0.07 + 0.09 * L : 0, t, 0.12); } }; } },
    hum: { name: 'Ion hum', text: 'A clean electric hum that brightens with thrust. Smooth and easy on the ears over a long run.', build() {
      const eg = mk.gain(0), mix = mk.gain(0.6), lp = mk.filt('lowpass', 500, 0.8), trem = mk.gain(0.85), lfo = mk.osc('sine', 6.5), lg = mk.gain(0.15);
      for (const [ty, f, v] of [['sine', 55, 1], ['triangle', 110, 0.6], ['triangle', 110.8, 0.6], ['sine', 164.8, 0.35], ['sawtooth', 220.6, 0.12]]) { const g = mk.gain(v); mk.osc(ty, f).connect(g); g.connect(mix); }
      lfo.connect(lg); lg.connect(trem.gain); mk.chain(mix, mk.drive(2.2), lp, trem, eg);
      const af = mk.filt('bandpass', 2000, 1), ag = mk.gain(0); mk.chain(mk.noise(pink), af, ag, eg); eg.connect(bus);
      return { set(L, t) { lp.frequency.setTargetAtTime(350 + 1500 * L, t, 0.12); mix.gain.setTargetAtTime(0.45 + 0.6 * L, t, 0.1); lfo.frequency.setTargetAtTime(5 + 6 * L, t, 0.2);
        ag.gain.setTargetAtTime(0.25 * L, t, 0.1); eg.gain.setTargetAtTime(L > 0 ? 0.055 + 0.066 * L : 0, t, 0.09); } }; } },
    torch: { name: 'Blowtorch', text: 'A throaty, fluttering burn, like an afterburner. The dirtiest one.', kick: 0.6, build() {
      const eg = mk.gain(0), f1 = mk.filt('bandpass', 180, 5), f2 = mk.filt('bandpass', 450, 3), sum = mk.gain(3), fl = mk.gain(0.6), lp = mk.filt('lowpass', 1500, 0.6), src = mk.noise(pink);
      src.connect(f1); src.connect(f2); f1.connect(sum); const g2 = mk.gain(0.6); f2.connect(g2); g2.connect(sum);
      const sk = mk.shake(fl.gain, 70, 6); mk.chain(sum, fl, mk.drive(8), lp, eg, bus);
      return { set(L, t) { f1.frequency.setTargetAtTime(150 + 150 * L, t, 0.08); f2.frequency.setTargetAtTime(380 + 380 * L, t, 0.08); sum.gain.setTargetAtTime(2 + 4 * L, t, 0.08);
        sk.sl.frequency.setTargetAtTime(45 + 60 * L, t, 0.1); lp.frequency.setTargetAtTime(1000 + 2200 * L, t, 0.08); eg.gain.setTargetAtTime(L > 0 ? 0.05 + 0.07 * L : 0, t, 0.05); } }; } },
    quiet: { name: 'Nearly silent', text: 'A soft thump when the engine lights, then only a faint low breath. For when the engine should stay out of the way.', kick: 1, build() {
      const eg = mk.gain(0), lf = mk.filt('lowpass', 220, 0.8); mk.chain(mk.noise(brown), lf, eg, bus);
      return { set(L, t) { lf.frequency.setTargetAtTime(160 + 200 * L, t, 0.1); eg.gain.setTargetAtTime(L > 0 ? 0.08 + 0.16 * L : 0, t, 0.08); } }; } },
  };
  function useEngine(id) {
    if (!ENGINES[id]) id = 'quiet';
    engId = id; try { localStorage.setItem('thrust.sound.engine', id); } catch (e) {}
    if (!ac) return;
    if (eng) eng.set(0, ac.currentTime); // the old one goes quiet; it is kept, so switching back is instant
    try { eng = built[id] || (built[id] = ENGINES[id].build()); } catch (e) { lastError = 'engine ' + id + ': ' + e.message; eng = null; }
    wasThrust = 0;
  }

  // ---- engine and laser: they run all the time and are only turned up and down ----
  function startLoops() {
    const t = ac.currentTime;
    useEngine(engId);
    // The laser: the ion hum (the owner's pick). A clean electric hum while the beam is on, quiet in empty space;
    // on a rock or an enemy it is louder, brighter, and its flutter quickens.
    { const lg = mk.gain(0), mix = mk.gain(0.6), lp = mk.filt('lowpass', 500, 0.8), trem = mk.gain(0.85), lfo = mk.osc('sine', 6.5), tg = mk.gain(0.15);
      for (const [ty, f, v] of [['sine', 98, 1], ['triangle', 196, 0.6], ['triangle', 197.4, 0.6], ['sine', 294, 0.35], ['sawtooth', 392.9, 0.14]]) { const g = mk.gain(v); mk.osc(ty, f).connect(g); g.connect(mix); }
      lfo.connect(tg); tg.connect(trem.gain); mk.chain(mix, mk.drive(2.2), lp, trem, lg, bus);
      las = { lg, mix, lp, lfo, tg }; }
  }
  function frame(s) {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, on = !s.paused && !muted, L = on ? s.thrust : 0;
    if (eng) { eng.set(L, t); if (L > 0 && wasThrust <= 0 && ENGINES[engId].kick) play('ignite', { v: ENGINES[engId].kick }); }
    wasThrust = L;
    const firing = on && s.laser, q = s.q === undefined ? 1 : s.q;
    if (firing && !wasFiring) play('laserOn');
    wasFiring = firing;
    const cut = firing && s.hit;
    las.lg.gain.setTargetAtTime(!firing ? 0 : cut ? (s.weak ? 0.06 : 0.09) : 0.025, t, 0.04);
    las.lp.frequency.setTargetAtTime(cut ? (s.weak ? 900 : 1500 + 700 * q) : 450, t, 0.06);
    las.mix.gain.setTargetAtTime(cut ? 1.1 : 0.5, t, 0.06);
    las.lfo.frequency.setTargetAtTime(cut ? 13 : 6, t, 0.08); las.tg.gain.setTargetAtTime(cut ? 0.3 : 0.12, t, 0.08);
  }

  window.THRUST_SOUND = {
    unlock() { // any state but running: Safari also has 'interrupted', after a call or a switch to another app
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} // iPad and iPhone: play even when the device is set to silent, as games do
      if (init() && ac.state !== 'running' && !hushed) { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } },
    play, frame,
    engines: Object.keys(ENGINES).map(id => ({ id, name: ENGINES[id].name, text: ENGINES[id].text })), setEngine: useEngine, get engine() { return engId; },
    context() { return ac && ac.state === 'running' ? ac : null; },
    // Stops the audio clock itself while the game is paused or the page is out of sight, so nothing (effects, engine,
    // music) can keep sounding from a tab nobody is looking at. Started again when play resumes.
    hush(on) { hushed = !!on; if (!ac) return; if (on && ac.state === 'running') ac.suspend(); else if (!on && ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } }, musicDest() { return musicIn; }, // for music.js
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (ac && !muted) master.gain.setTargetAtTime(vol, ac.currentTime, 0.05); },
    setMuted(m) { muted = !!m; if (ac) master.gain.setTargetAtTime(muted ? 0 : vol, ac.currentTime, 0.03); },
    get muted() { return muted; }, get running() { return !!ac && ac.state === 'running'; }, get voices() { return voiceCount(); },
    // variants: [{ id, name, text, play(d, t, o, kit) }]. d: where the sound goes; t: start time; o: the game's values; kit: the helpers above.
    addVariants(name, list) { VARIANTS[name] = (VARIANTS[name] || []).concat(list); }, variantsOf(name) { return (VARIANTS[name] || []).map(v => ({ id: v.id, name: v.name, text: v.text })); },
    setPick(name, id) { picks[name] = id || 'a'; try { localStorage.setItem('thrust.sound.picks.v2', JSON.stringify(picks)); } catch (e) {} }, get picks() { return Object.assign({}, picks); },
    names: Object.keys(S), get lastError() { return lastError; },
    level() { if (!meter) return 0; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
    // for tests: share of the output's energy in bands (below 120 Hz, 120 to 300, 300 to 1000, above 1000)
    bands() { if (!meter) return null; const b = new Float32Array(meter.frequencyBinCount); meter.getFloatFrequencyData(b); const hz = ac.sampleRate / meter.fftSize, o = [0, 0, 0, 0];
      for (let i = 1; i < b.length; i++) { const f = i * hz, p = Math.pow(10, b[i] / 10); o[f < 120 ? 0 : f < 300 ? 1 : f < 1000 ? 2 : 3] += p; }
      const s = o[0] + o[1] + o[2] + o[3] || 1; return o.map(v => Math.round(100 * v / s)); },
  };
})();
