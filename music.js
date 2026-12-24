// Music for Thrust: one original track, played live by a small sequencer. No sound files.
// Slow, heavy, in E minor at 96 beats a minute. It has three levels that follow the game:
//   calm   - a dark pad, a slow pulse, a lonely lead line (start screen, quiet moments, the card screen)
//   groove - drums and a muted guitar riff (ordinary play)
//   heavy  - open power chords, busier kick, crash (enemies close, shield low)
// The level only changes at the start of a bar, so it never lurches.
// A wave may bring a score of its own: THRUST_MUSIC.score, a function that returns { mode, vol 0..1, rate } or null. The Sleeper does (slScore in sleeper.js):
//   turn   - half as many beats: one huge chord a bar, a drum that beats like a heart, an anvil. It drags
//   hunt   - a gallop on one low string, a drum under every note, faster the hotter it is. It runs
// A new mode begins at once and on its first beat, and with vol 0 there is silence.
//
// THRUST_MUSIC.frame({ vol 0..1, intensity 0..1, quiet: bool })   call once per drawn frame
'use strict';
(function () {
  const BPM = 96, STEP = 60 / BPM / 4, E2 = 82.41;
  const hz = n => E2 * Math.pow(2, n / 12);
  let ac = null, gen = -1, out, mix, noise, gtr, bass, pad, delay, timer = null;
  let nextT = 0, step = 0, bar = 0, level = 0, want = 0, intensity = 0, vol = 0, phrase = null, lastRiff = -1, lastLead = -1, mode = '', rate = 1;

  // Guitar riffs, one bar of sixteen steps each. A number is a short muted note that many semitones above E;
  // [n, len] is an open chord held for len steps; null is a rest.
  const _ = null;
  const RIFFS = [
    [[0, _, 0, 0, _, 0, 3, _, 0, _, 0, 0, _, 5, 3, _], [0, _, 0, 0, _, 0, 3, _, 0, _, 0, 0, _, 6, 5, _], [0, _, 0, 0, _, 0, 3, _, 0, _, 0, 0, _, 5, 3, _], [0, 0, _, 0, 8, _, 7, _, [5, 3], _, _, 3, _, 0, 0, 0]],
    [[0, 0, _, 0, _, 0, _, 7, 6, _, 0, 0, _, 3, 5, _], [0, 0, _, 0, _, 0, _, 7, 6, _, 0, 0, _, 3, 1, _], [0, 0, _, 0, _, 0, _, 7, 6, _, 0, 0, _, 3, 5, _], [[8, 4], _, _, _, [7, 4], _, _, _, [5, 3], _, _, 6, _, 6, 5, 3]],
    [[0, _, _, 0, 0, _, 10, _, 0, _, _, 0, 0, _, 8, _], [0, _, _, 0, 0, _, 10, _, 0, _, 12, _, 10, _, 8, 7], [0, _, _, 0, 0, _, 10, _, 0, _, _, 0, 0, _, 8, _], [3, _, 3, 3, _, 5, _, 5, [6, 3], _, _, 5, _, 3, 0, 0]],
  ];
  const HEAVY = [
    [[[0, 6], _, _, _, _, _, 0, 0, [0, 4], _, _, _, 0, 0, 3, 0], [[8, 6], _, _, _, _, _, 8, 8, [8, 4], _, _, _, 8, 8, 7, 8], [[10, 6], _, _, _, _, _, 10, 10, [10, 4], _, _, _, 10, 10, 8, 10], [[6, 4], _, _, _, 6, 6, [5, 4], _, _, _, [3, 2], _, 3, 0, 0, 0]],
    [[[0, 3], _, _, 0, 0, _, [3, 3], _, _, 0, 0, _, [5, 2], _, 0, 0], [[0, 3], _, _, 0, 0, _, [3, 3], _, _, 0, 0, _, [6, 2], _, 5, 3], [[8, 3], _, _, 8, 8, _, [7, 3], _, _, 7, 7, _, [5, 2], _, 5, 5], [[3, 4], _, _, _, [5, 4], _, _, _, [6, 2], _, 6, 6, [7, 2], _, 7, 7]],
  ];
  const TURN = [
    [[0, 7], _, _, _, _, _, _, _, [1, 4], _, _, _, [0, 3], _, _, _], [[0, 7], _, _, _, _, _, _, _, [6, 4], _, _, _, [5, 3], _, _, 0], [[-2, 6], _, _, _, _, _, 0, _, [1, 7], _, _, _, _, _, _, _], [[3, 4], _, _, _, [1, 4], _, _, _, [0, 5], _, _, _, _, 0, 1, 0]];
  const HUNT = [
    [0, _, 0, 0, 0, _, 0, 0, 0, _, 0, 0, 3, _, 1, _], [0, _, 0, 0, 0, _, 0, 0, 0, _, 0, 0, 6, _, 5, _], [0, _, 0, 0, 3, _, 3, 3, 1, _, 1, 1, 6, _, 5, 3], [[8, 2], _, 8, 8, [7, 2], _, 7, 7, [6, 2], _, 6, 6, [1, 3], _, _, 1]];
  // Lead lines for the calm level: [step in a four bar phrase, semitones above E3, length in steps]
  const LEADS = [
    [[0, 12, 7], [8, 15, 6], [16, 19, 10], [28, 17, 4], [32, 15, 8], [42, 12, 4], [48, 10, 14]],
    [[0, 19, 6], [6, 22, 8], [16, 24, 12], [32, 22, 4], [36, 19, 4], [40, 17, 6], [48, 19, 14]],
    [[4, 12, 4], [8, 14, 4], [12, 15, 10], [24, 14, 6], [32, 12, 6], [40, 7, 6], [48, 12, 14]],
  ];
  const PAD = [[0, 7, 15], [8, 12, 15], [10, 14, 17], [6, 10, 13]].map(c => c.map(n => hz(n + 12))); // one chord per bar: Em, C, D, Bb

  function setup(ctx, dest) {
    if (gtr) for (const o of [...gtr.o, bass.o, bass.s, ...pad.os, pad.lfo]) try { o.stop(); } catch (e) {} // the last setup, whose mix is gone. The tune goes on where it was
    ac = ctx; dust.length = 0; clearInterval(timer);
    out = ac.createGain(); out.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    mix = ac.createGain(); mix.gain.value = 0.8; mix.connect(comp); comp.connect(out); out.connect(dest);
    const n = ac.sampleRate; noise = ac.createBuffer(1, n, n); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // the guitar: root, fifth and octave, driven hard, then a low-pass that is nearly shut for muted notes
    { const o = [ac.createOscillator(), ac.createOscillator(), ac.createOscillator(), ac.createOscillator()], pre = ac.createGain(), sh = ac.createWaveShaper(), lp = ac.createBiquadFilter(), g = ac.createGain(), cv = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(6 * x) * 0.9; }
      o[0].type = o[1].type = o[2].type = 'sawtooth'; o[3].type = 'square'; pre.gain.value = 0.3; sh.curve = cv; sh.oversample = '2x'; lp.type = 'lowpass'; lp.Q.value = 1.1; lp.frequency.value = 900; g.gain.value = 0;
      for (const q of o) { q.connect(pre); q.start(); } pre.connect(sh); sh.connect(lp); lp.connect(g);
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70; g.connect(hp); hp.connect(mix);
      gtr = { o, lp, g }; }
    // the bass: a saw an octave under the guitar, kept round
    { const o = ac.createOscillator(), s = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; s.type = 'sine';
      lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0; o.connect(lp); s.connect(lp); lp.connect(g); g.connect(mix); o.start(); s.start(); bass = { o, s, g }; }
    // the pad: three slow saws behind a low-pass that breathes
    { const lp = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), os = [];
      lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.8; g.gain.value = 0; lfo.frequency.value = 0.11; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      for (let i = 0; i < 6; i++) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.detune.value = (i % 2 ? 9 : -9); og.gain.value = 0.16; o.connect(og); og.connect(lp); o.start(); os.push(o); }
      lp.connect(g); g.connect(mix); pad = { os, g, lfo }; }
    // an echo for the lead line
    delay = ac.createDelay(1.5); delay.delayTime.value = STEP * 6; const fb = ac.createGain(); fb.gain.value = 0.42; const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 1800;
    delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(mix);
    nextT = ac.currentTime + 0.1;
    timer = setInterval(tick, 40);
  }

  // ---- drums ----
  const dust = [], over = (g, end) => { dust.push({ g, end }); }; // what is over is unplugged, or it is worked out for ever, see sweep() in sound.js
  function kick(t, v) {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.09);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(g); g.connect(mix); o.start(t); o.stop(t + 0.3); over(g, t + 0.4);
    hit(t, 0.012, 3200, 'lowpass', v * 0.5); // the beater click, which is what a small speaker plays
  }
  function hit(t, dur, f, type, v, q) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl); fl.connect(g); g.connect(mix); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); over(g, t + dur + 0.1);
  }
  function snare(t, v) {
    hit(t, 0.19, 1900, 'bandpass', v * 0.9, 0.6);
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.1);
    g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); o.connect(g); g.connect(mix); o.start(t); o.stop(t + 0.15); over(g, t + 0.25);
  }
  // ---- pitched parts ----
  function guitar(t, n, len, open, v) {
    const f = hz(n), dur = open ? len * STEP - 0.02 : 0.085;
    gtr.o[0].frequency.setValueAtTime(f, t); gtr.o[1].frequency.setValueAtTime(f * 1.004, t); gtr.o[2].frequency.setValueAtTime(f * 1.498, t); gtr.o[3].frequency.setValueAtTime(f * 2, t);
    gtr.lp.frequency.cancelScheduledValues(t); gtr.lp.frequency.setValueAtTime(open ? 3200 : 1500, t); gtr.lp.frequency.exponentialRampToValueAtTime(open ? 1500 : 420, t + (open ? dur : 0.07));
    gtr.g.gain.cancelScheduledValues(t); gtr.g.gain.setValueAtTime(0.0001, t); gtr.g.gain.linearRampToValueAtTime(v, t + 0.004);
    if (open) { gtr.g.gain.setValueAtTime(v, t + dur - 0.04); gtr.g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    else gtr.g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    bass.o.frequency.setValueAtTime(f / 2, t); bass.s.frequency.setValueAtTime(f / 2, t);
    bass.g.gain.cancelScheduledValues(t); bass.g.gain.setValueAtTime(0.0001, t); bass.g.gain.linearRampToValueAtTime(v * 0.9, t + 0.005); bass.g.gain.exponentialRampToValueAtTime(0.0001, t + (open ? dur : 0.14));
  }
  function lead(t, n, len, v) {
    const f = hz(n + 12), dur = len * STEP, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.003; vib.frequency.value = 5.2; vg.gain.value = f * 0.006; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; const g2 = ac.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.setValueAtTime(v, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(mix); lp.connect(delay);
    for (const q of [o, o2, vib]) { q.start(t); q.stop(t + dur + 0.35); }
    over(lp, t + dur + 0.6);
  }
  function pulse(t, n, v) { // the calm level's heartbeat: a soft low note
    bass.o.frequency.setValueAtTime(hz(n) / 2, t); bass.s.frequency.setValueAtTime(hz(n) / 2, t);
    bass.g.gain.cancelScheduledValues(t); bass.g.gain.setValueAtTime(0.0001, t); bass.g.gain.linearRampToValueAtTime(v, t + 0.01); bass.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  }

  function pick(list, last) { let i; do { i = Math.floor(Math.random() * list.length); } while (list.length > 1 && i === last); return i; }
  function drum(t, v, f) { // the largest drum there is, and something the size of a gate struck with it
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42); o.connect(g); g.connect(mix); o.start(t); o.stop(t + 0.45); over(g, t + 0.55);
    hit(t, 0.12, 420, 'lowpass', v * 1.1); hit(t, 0.02, 1500, 'bandpass', v * 0.4);
  }
  function anvil(t, v) { for (const [f, k] of [[196, 1], [311, 0.6], [523, 0.35]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5 * k + 0.12); o.connect(g); g.connect(mix); o.start(t); o.stop(t + 0.7); over(g, t + 0.8); } hit(t, 0.05, 2300, 'bandpass', v * 1.2, 0.8); }
  function own(s, t) { // a score that a wave has brought
    const bb = bar % 4, hunt = mode === 'hunt', ev = (hunt ? HUNT : TURN)[bb][s]; if (s === 0) pad.g.gain.setTargetAtTime(0, t, 0.3);
    if (ev !== null && ev !== undefined) { if (Array.isArray(ev)) guitar(t, ev[0], ev[1], true, hunt ? 0.55 : 0.62); else guitar(t, ev, 1, false, 0.55); }
    if (!hunt) { if (s === 0) drum(t, 1.0, 58); if (s === 2) drum(t, 0.62, 49); if (s === 8) drum(t, 0.8, 58); if (s === 10) drum(t, 0.5, 49); if (s === 12) anvil(t, 0.34); if (bb === 3 && s > 11) drum(t, 0.35 + 0.1 * (s - 12), 76); if (s === 0 && bb === 0) hit(t, 1.8, 3800, 'highpass', 0.2); return; }
    if (ev !== null && ev !== undefined) kick(t, s % 4 === 0 ? 1.0 : 0.72); if (s === 4 || s === 12) { snare(t, 0.85); hit(t, 0.1, 700, 'bandpass', 0.6); } if (s % 4 === 2) hit(t, 0.04, 6800, 'highpass', 0.1); if (s === 0 && bb % 2 === 0) hit(t, 1.0, 5000, 'highpass', 0.2); if (bb === 3 && s > 11) drum(t, 0.6, 70 + 9 * (s - 12));
  }
  function schedule(s, t) {
    if (mode) { own(s, t); phrase = null; return; }
    const b = bar % 4;
    if (s === 0) {
      level = want; // the level may change here and nowhere else
      if (b === 0 || !phrase || phrase.level !== level) { // a new four bar phrase
        if (level === 0) { lastLead = pick(LEADS, lastLead); phrase = { level, lead: LEADS[lastLead] }; }
        else if (level === 1) { lastRiff = pick(RIFFS, lastRiff); phrase = { level, bars: RIFFS[lastRiff] }; }
        else phrase = { level, bars: HEAVY[pick(HEAVY, -1)] };
        if (b !== 0) bar -= b; // a phrase always starts on its first bar
      }
      const chord = PAD[bar % 4], pv = level === 0 ? 0.5 : level === 1 ? 0.16 : 0.1;
      pad.os.forEach((o, i) => o.frequency.setTargetAtTime(chord[i % 3] * (i < 3 ? 1 : 0.5), t, 0.25));
      pad.g.gain.setTargetAtTime(pv, t, 0.6);
      if (level === 2) hit(t, 1.3, 5200, 'highpass', 0.22); // crash
    }
    const bb = bar % 4;
    if (level === 0) {
      if (s === 0) { kick(t, 0.5); pulse(t, [0, 8, 10, 6][bb], 0.5); }
      if (s === 10) pulse(t, [0, 8, 10, 6][bb], 0.3);
      if (s % 4 === 2) hit(t, 0.03, 7000, 'highpass', 0.05);
      for (const n of phrase.lead) if (n[0] === bb * 16 + s) lead(t, n[1], n[2], 0.22);
      return;
    }
    const ev = phrase.bars[bb][s], heavy = level === 2;
    if (ev !== null && ev !== undefined) {
      if (Array.isArray(ev)) guitar(t, ev[0], ev[1], true, heavy ? 0.55 : 0.5); else guitar(t, ev, 1, false, 0.5);
      if (s !== 4 && s !== 12) kick(t, s % 4 === 0 ? 0.95 : 0.75); // the kick follows the guitar
    } else if (s % 8 === 0) kick(t, 0.9);
    if (s === 4 || s === 12) snare(t, 0.8);
    if (heavy) { if (s % 2 === 0) hit(t, 0.06, 6500, 'highpass', s % 4 === 0 ? 0.13 : 0.08); }
    else if (s % 2 === 0) hit(t, 0.035, 8000, 'highpass', s % 4 === 2 ? 0.11 : 0.07);
    if (bb === 3 && s >= 12 && heavy) snare(t, 0.45 + 0.1 * (s - 12)); // a roll into the next phrase
    if (bb === 3 && s === 14 && !heavy) hit(t, 0.25, 6000, 'highpass', 0.12);  // open hat
  }
  function tick() {
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime; for (let i = dust.length; i--;) if (now > dust[i].end) { dust[i].g.disconnect(); dust.splice(i, 1); }
    if (nextT < now - 0.25) nextT = now + 0.05; // the page was asleep: pick up from here
    if (vol <= 0.001) { nextT = Math.max(nextT, now + 0.05); return; } // switched off: schedule nothing
    while (nextT < now + 0.16) {
      try { schedule(step, nextT); } catch (e) { api.lastError = String(e.message); }
      nextT += STEP / rate; if (++step >= 16) { step = 0; bar++; }
    }
  }

  const api = {
    lastError: '',
    // ctx and dest come from the sound engine once it has been unlocked by a touch or key
    frame(s) {
      const S = window.THRUST_SOUND, c = S && S.context && S.context();
      if (!c) return;
      if (gen !== S.gen || ac !== c) { gen = S.gen; setup(c, S.musicDest()); } // the first time, and whenever the sound engine has built its mix anew
      const w = api.score ? api.score() : null, m = w ? w.mode || '' : ''; if (m !== mode) { mode = m; step = bar = 0; nextT = Math.max(nextT, ac.currentTime + 0.03); } rate = w && w.rate || 1;
      vol = s.vol || 0; intensity += ((s.intensity || 0) - intensity) * 0.02;
      // some hysteresis, so the level does not flap between two phrases
      want = level === 0 ? (intensity > 0.3 ? (intensity > 0.75 ? 2 : 1) : 0) : level === 1 ? (intensity > 0.7 ? 2 : intensity < 0.18 ? 0 : 1) : (intensity < 0.5 ? (intensity < 0.18 ? 0 : 1) : 2);
      const v = vol * (w ? w.vol : 1); if (w && v <= 0) vol = 0; S.to(out.gain, v * (s.quiet ? 0.35 : 1) * 0.5, ac.currentTime, w ? 0.07 : 0.25);
    },
    score: null, get mode() { return mode; }, get level() { return level; }, get bar() { return bar; },
  };
  window.THRUST_MUSIC = api;
})();
