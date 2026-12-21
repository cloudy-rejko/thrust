// Sounds, entry Y.
'use strict';

(function () {
  // ---- pitches (the game is in E) ----
  const D2 = 73.42, E2 = 82.41, F2 = 87.31, G2 = 98.0, A2 = 110.0, Bb2 = 116.54, B2 = 123.47;
  const D3 = 146.83, E3 = 164.81, G3 = 196.0, A3 = 220.0, B3 = 246.94;
  const D4 = 293.66, E4 = 329.63, Gs4 = 415.3, B4 = 493.88;
  const E5 = 659.26, G5 = 783.99, A5 = 880.0, B5 = 987.77, D6 = 1174.66, E6 = 1318.51;
  const T = 0.0001;

  // ---- small private toolkit ----
  function V(o) { return o && o.v !== undefined ? Math.max(0, o.v) : 1; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function jit(a) { return 1 - a + Math.random() * 2 * a; }

  // pts: [[dt, value], ...] relative to t; first is set, the rest are exponential ramps.
  function shape(param, t, pts) {
    param.setValueAtTime(Math.max(pts[0][1], T), t + pts[0][0]);
    for (let i = 1; i < pts.length; i++) {
      param.exponentialRampToValueAtTime(Math.max(pts[i][1], T), t + pts[i][0]);
    }
  }
  // attack, hold, decay envelope
  function adsr(a, peak, h, dec) { return [[0, T], [a, peak], [a + h, peak], [a + h + dec, T]]; }

  function filt(ac, n, t, s) {
    const f = ac.createBiquadFilter();
    f.type = s.type || 'lowpass';
    f.Q.setValueAtTime(s.q === undefined ? 0.7 : s.q, t);
    if (s.pts) shape(f.frequency, t, s.pts); else f.frequency.setValueAtTime(s.f, t);
    n.connect(f);
    return f;
  }
  // amplitude modulation: gain swings between 1 - depth and 1
  function amod(kit, n, t, end, m) {
    if (!m) return n;
    const ac = kit.ac, g = ac.createGain(), lfo = ac.createOscillator(), dg = ac.createGain();
    lfo.type = m.type || 'square';
    if (m.fpts) shape(lfo.frequency, t, m.fpts); else lfo.frequency.setValueAtTime(m.f, t);
    g.gain.setValueAtTime(1 - m.depth / 2, t);
    dg.gain.setValueAtTime(m.depth / 2, t);
    lfo.connect(dg); dg.connect(g.gain); n.connect(g);
    kit.track(lfo, t, end);
    return g;
  }
  function finish(kit, d, t, n, p, pts) {
    const ac = kit.ac, g = ac.createGain();
    shape(g.gain, t, pts);
    n.connect(g);
    if (p.dry !== 0) g.connect(d);
    if (p.grit) { const s = ac.createGain(); s.gain.setValueAtTime(p.grit, t); g.connect(s); s.connect(kit.grit); }
    return g;
  }
  // one oscillator voice: { type, f | fpts, lp, lp2, am, pts | (a, g, h, dur), grit, dry }
  function tone(kit, d, t, p) {
    const ac = kit.ac;
    const pts = p.pts || adsr(p.a || 0.004, p.g, p.h || 0, p.dur);
    const end = pts[pts.length - 1][0];
    const o = ac.createOscillator();
    o.type = p.type || 'sine';
    if (p.fpts) shape(o.frequency, t, p.fpts); else o.frequency.setValueAtTime(p.f, t);
    let n = o;
    if (p.lp) n = filt(ac, n, t, p.lp);
    if (p.lp2) n = filt(ac, n, t, p.lp2);
    n = amod(kit, n, t, end, p.am);
    finish(kit, d, t, n, p, pts);
    kit.track(o, t, end);
  }
  // one looping-noise voice: { buf: 'white'|'pink'|'brown', lp, lp2, am, pts | (a, g, h, dur), grit }
  function hiss(kit, d, t, p) {
    const ac = kit.ac;
    const pts = p.pts || adsr(p.a || 0.002, p.g, p.h || 0, p.dur);
    const end = pts[pts.length - 1][0];
    const s = ac.createBufferSource();
    s.buffer = kit[p.buf || 'pink'];
    s.loop = true;
    let n = s;
    if (p.lp) n = filt(ac, n, t, p.lp);
    if (p.lp2) n = filt(ac, n, t, p.lp2);
    n = amod(kit, n, t, end, p.am);
    finish(kit, d, t, n, p, pts);
    s.start(t, Math.random() * 2.5);
    s.stop(t + end + 0.05);
  }
  function add(name, id, title, text, play) {
    THRUST_SOUND.addVariants(name, [{ id: id, name: title, text: text, play: play }]);
  }
  const ID = 'y';

  // =====================================================================
  // THE SHIP
  // =====================================================================

  add('thud', ID, 'Hull knock',
    'A dull stony knock with a short ring of the ship\'s own hull plating under it; a light touch is a soft tok, a hard ram is a heavy clanging slam.',
    function (d, t, o, kit) {
      const v = V(o);
      const k = clamp01(((o && o.impact !== undefined ? o.impact : 400) - 100) / 1100);
      // soft knocks sit at 200-400 Hz (audible on a tablet); hard rams drop lower and heavier
      kit.boom(d, t, { f0: (225 - 80 * k) * jit(0.04), f1: 70 - 15 * k, dur: 0.14 + 0.3 * k, gain: Math.min(0.65, 0.15 + 0.5 * k) * v, attack: 0.003, body: 0.7, grit: 0.5 + 0.5 * k });
      kit.metal(d, t + 0.004, (k < 0.4 ? B2 : G2) * jit(0.05), 0.18 + 0.35 * k, (0.12 + 0.16 * k) * v);
      hiss(kit, d, t, { buf: 'brown', lp: { type: 'lowpass', q: 0.9, pts: [[0, 1700], [0.15 + 0.2 * k, 260]] },
        a: 0.002, g: (0.18 + 0.25 * k) * v, dur: 0.1 + 0.22 * k, grit: 0.15 * k * v });
      if (k > 0.45) kit.slam(d, t, Math.min(0.25, (k - 0.3) * 0.5) * v);
    });

  add('shield', ID, 'Glass ward',
    'A firm thump caught by the shield: a snap of electric crackle and a wobbling glassy E and B ring that dies within half a second.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.boom(d, t, { f0: G3, f1: G2, dur: 0.25, gain: 0.42 * v, attack: 0.003, body: 0.4, grit: 0.35 });
      kit.buzz(d, t, { f0: 2200, f1: 700, rate0: 110, rate1: 40, dur: 0.22, gain: 0.25 * v });
      tone(kit, d, t, { type: 'sine', fpts: [[0, E5], [0.45, E5 * 0.94]], am: { type: 'sine', f: 22, depth: 0.6 },
        a: 0.003, g: 0.13 * v, dur: 0.45 });
      tone(kit, d, t + 0.01, { type: 'sine', fpts: [[0, B5], [0.35, B5 * 0.94]], a: 0.003, g: 0.07 * v, dur: 0.35 });
    });

  add('hull', ID, 'Plating tears',
    'A hard metal smash and crunch, then the hull groans and stutters down in two clashing tones while sparks spit: the sound of the ship actually breaking.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.55 * v);
      kit.metal(d, t, A2, 0.55, 0.45 * v);
      kit.crunch(d, t, 0.3, 0.45 * v, 2000);
      // stuttering creak: two saws a tritone apart sagging downwards
      tone(kit, d, t + 0.03, { type: 'sawtooth', fpts: [[0, D3], [0.6, 92]], lp: { type: 'bandpass', f: 650, q: 3 },
        am: { type: 'square', fpts: [[0, 17], [0.6, 11]], depth: 0.7 },
        pts: [[0, T], [0.03, 0.24 * v], [0.2, 0.22 * v], [0.62, T]], grit: 0.35 * v });
      tone(kit, d, t + 0.05, { type: 'sawtooth', fpts: [[0, 208], [0.55, 130]], lp: { type: 'bandpass', f: 800, q: 3 },
        pts: [[0, T], [0.04, 0.12 * v], [0.2, 0.1 * v], [0.55, T]], grit: 0.2 * v });
      kit.buzz(d, t + 0.05, { f0: 3000, f1: 1500, rate0: 140, rate1: 70, dur: 0.25, gain: 0.18 * v });
    });

  add('dead', ID, 'Ship lost',
    'A huge blast with a second fuel explosion right behind it, wreckage tumbling, and the ship\'s systems whining down two octaves into silence.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.85 * v);
      kit.boom(d, t, { f0: 115, f1: 34, dur: 1.7, gain: 0.82 * v, attack: 0.003, body: 0.8, grit: 1.0 });
      kit.crunch(d, t, 1.1, 0.75 * v, 2400);
      kit.metal(d, t + 0.02, E2, 1.3, 0.35 * v);
      kit.boom(d, t + 0.28, { f0: 90, f1: 30, dur: 1.2, gain: 0.55 * v, attack: 0.02, body: 0.7, grit: 0.9 });
      kit.rumble(d, t, { lp0: 1800, lp1: 110, dur: 2.6, gain: 0.7 * v, attack: 0.05, roll: 0.55 });
      // power-down whine, E4 falling to E1
      tone(kit, d, t + 0.05, { type: 'sawtooth', fpts: [[0, E4], [1.4, E2 / 2]], lp: { type: 'lowpass', q: 4, pts: [[0, 2400], [1.4, 200]] },
        pts: [[0, T], [0.01, 0.2 * v], [0.12, 0.2 * v], [1.45, T]], grit: 0.25 * v });
      kit.debris(d, t + 0.15, 7, 2.2, 0.4 * v, 900);
    });

  add('ignite', ID, 'Soft whump',
    'A small soft puff with a little rounded thump in it, like a gas ring catching: short enough to fade into the background.',
    function (d, t, o, kit) {
      const v = V(o);
      hiss(kit, d, t, { buf: 'pink', lp: { type: 'bandpass', q: 1.2, pts: [[0, 450], [0.09, 950]] }, a: 0.004, g: 0.15 * v, dur: 0.09 });
      tone(kit, d, t, { type: 'sine', fpts: [[0, E3 * 1.3], [0.07, E3 * 0.75]], a: 0.003, g: 0.18 * v, dur: 0.1, grit: 0.08 * v });
    });

  add('laserOn', ID, 'Tick up',
    'A tiny tick and a quick upward chirp that lands on the laser\'s own E.',
    function (d, t, o, kit) {
      const v = V(o);
      hiss(kit, d, t, { buf: 'white', lp: { type: 'highpass', f: 3000 }, a: 0.0005, g: 0.05 * v, dur: 0.012 });
      tone(kit, d, t, { type: 'triangle', fpts: [[0, B4], [0.035, E5]], a: 0.002, g: 0.09 * v, dur: 0.06 });
    });

  // =====================================================================
  // ROCKS AND ORE
  // =====================================================================

  add('rock', ID, 'Rolling stone',
    'A low swelling boom that rolls and lurches as the rock comes apart, with a dull crunch and a few chunks knocking away; a large rock rolls on for two seconds, a small one is a short thump.',
    function (d, t, o, kit) {
      const v = V(o);
      const size = o && o.size ? o.size : 2;
      const j = jit(0.08);
      if (size >= 3) {
        kit.boom(d, t, { f0: 110 * j, f1: 40, dur: 1.25, gain: 0.8 * v, attack: 0.02, sweep: 0.9, body: 0.9, grit: 0.95 });
        kit.boom(d, t + 0.11, { f0: 80 * j, f1: 34, dur: 1.0, gain: 0.45 * v, attack: 0.04, body: 0.8, grit: 0.9 });
        kit.rumble(d, t, { lp0: 1100, lp1: 140, dur: 2.0, gain: 0.6 * v, attack: 0.06, shape: 1.6, roll: 0.65 });
        // the roll again, in the band a tablet speaker actually plays
        kit.rumble(d, t + 0.02, { lp0: 500, lp1: 220, type: 'bandpass', q: 1, dur: 1.7, gain: 0.35 * v, attack: 0.05, shape: 1.6, roll: 0.7 });
        kit.crunch(d, t, 0.8, 0.6 * v, 1600);
        kit.debris(d, t + 0.08, 5, 1.3, 0.3 * v, 800);
      } else if (size === 2) {
        kit.boom(d, t, { f0: 140 * j, f1: 55, dur: 0.75, gain: 0.42 * v, attack: 0.012, body: 0.8, grit: 0.85 });
        kit.rumble(d, t, { lp0: 1300, lp1: 180, dur: 1.1, gain: 0.4 * v, attack: 0.035, roll: 0.45 });
        kit.rumble(d, t + 0.01, { lp0: 600, lp1: 260, type: 'bandpass', q: 1, dur: 0.9, gain: 0.2 * v, attack: 0.03, roll: 0.5 });
        kit.crunch(d, t, 0.4, 0.35 * v, 1700);
        kit.debris(d, t + 0.05, 3, 0.7, 0.2 * v, 900);
      } else {
        kit.boom(d, t, { f0: 180 * j, f1: 75, dur: 0.3, gain: 0.22 * v, attack: 0.006, body: 0.5, grit: 0.7 });
        kit.rumble(d, t, { lp0: 1600, lp1: 260, dur: 0.4, gain: 0.2 * v, attack: 0.015, roll: 0.2 });
        kit.crunch(d, t, 0.14, 0.15 * v, 1900);
        kit.debris(d, t + 0.03, 2, 0.3, 0.14 * v, 1100);
      }
    });

  // Endless rising scale (Shepard tone) on E minor pentatonic: every pickup steps up,
  // the chain never runs out of top, and it gets brighter and louder as the streak grows.
  const PENTA = [0, 3, 5, 7, 10];
  add('ore', ID, 'Endless climb',
    'A short round blip that steps up the E minor pentatonic with every piece in the chain and never runs out of top; long streaks get brighter and louder, with a little extra chime every tenth piece.',
    function (d, t, o, kit) {
      const v = V(o);
      const i = Math.max(0, ((o && o.n) || 1) - 1);
      const base = E3 * Math.pow(2, PENTA[i % 5] / 12);
      const c = 2.0 + Math.min(i, 24) / 24; // weight centre, log2 above E3: E5 rising toward E6
      const lvl = (0.16 + 0.09 * Math.min(i, 30) / 30) * v;
      for (let k = 0; k < 4; k++) {
        const f = base * Math.pow(2, k);
        const L = Math.log2(f / E3);
        const w = Math.exp(-((L - c) * (L - c)) / (2 * 0.7 * 0.7));
        if (w < 0.04) continue;
        tone(kit, d, t, { type: k === 1 ? 'triangle' : 'sine', fpts: [[0, f * 0.94], [0.025, f], [0.14, f]],
          a: 0.003, g: lvl * w, dur: 0.13 });
      }
      if (i >= 9 && (i + 1) % 10 === 0) {
        tone(kit, d, t + 0.06, { type: 'triangle', f: B5, a: 0.002, g: 0.08 * v, dur: 0.22 });
        tone(kit, d, t + 0.06, { type: 'sine', f: E6, a: 0.002, g: 0.06 * v, dur: 0.3 });
      }
    });

  add('pickup', ID, 'Five signatures',
    'Shield: a whine charging up into a glassy bell. Hull: three climbing wrench clanks and a solid two note tone. Blast: two heavy shells chunking into the breech and a low growl. Lance: two rising capacitor whines and a bright ping. Scatter: a shotgun pump rack and three quick notes.',
    function (d, t, o, kit) {
      const type = (o && o.type) || 'shield';
      if (type === 'shield') {
        tone(kit, d, t, { type: 'sawtooth', fpts: [[0, E3], [0.3, E4]], lp: { type: 'bandpass', q: 5, pts: [[0, 400], [0.3, 2200]] },
          pts: [[0, T], [0.28, 0.38], [0.36, T]], grit: 0.08 });
        tone(kit, d, t + 0.28, { type: 'sine', f: E5, am: { type: 'sine', f: 7, depth: 0.25 }, a: 0.003, g: 0.28, h: 0.05, dur: 0.5 });
        tone(kit, d, t + 0.28, { type: 'sine', f: B5, a: 0.003, g: 0.17, h: 0.05, dur: 0.45 });
        tone(kit, d, t + 0.29, { type: 'sine', f: E6, a: 0.003, g: 0.08, dur: 0.4 });
      } else if (type === 'hull') {
        kit.metal(d, t, G3, 0.12, 0.15);
        kit.metal(d, t + 0.09, A3, 0.12, 0.15);
        kit.metal(d, t + 0.18, B3, 0.14, 0.17);
        kit.boom(d, t + 0.18, { f0: 200, f1: 120, dur: 0.12, gain: 0.16, body: 0.3, grit: 0.5 });
        kit.note(d, t + 0.27, E4, 0.35, 0.11);
        kit.note(d, t + 0.27, B4, 0.35, 0.08);
      } else if (type === 'blast') {
        kit.boom(d, t, { f0: 160, f1: 80, dur: 0.14, gain: 0.26, body: 0.6, grit: 0.7 });
        kit.metal(d, t, D3, 0.12, 0.13);
        kit.boom(d, t + 0.15, { f0: 150, f1: 75, dur: 0.16, gain: 0.28, body: 0.6, grit: 0.7 });
        kit.metal(d, t + 0.15, D3 * 0.94, 0.14, 0.14);
        tone(kit, d, t + 0.3, { type: 'square', f: E3, lp: { type: 'lowpass', f: 700, q: 1.5 }, am: { type: 'square', f: 24, depth: 0.5 },
          a: 0.01, g: 0.1, h: 0.08, dur: 0.3, grit: 0.3 });
      } else if (type === 'lance') {
        tone(kit, d, t, { type: 'sine', fpts: [[0, 600], [0.17, 2400]], a: 0.01, g: 0.15, h: 0.12, dur: 0.05, grit: 0.06 });
        hiss(kit, d, t + 0.17, { buf: 'white', lp: { type: 'highpass', f: 2500 }, a: 0.0005, g: 0.25, dur: 0.012 });
        tone(kit, d, t + 0.2, { type: 'sine', fpts: [[0, 700], [0.17, 2800]], a: 0.01, g: 0.16, h: 0.12, dur: 0.05, grit: 0.06 });
        hiss(kit, d, t + 0.37, { buf: 'white', lp: { type: 'highpass', f: 2500 }, a: 0.0005, g: 0.27, dur: 0.012 });
        tone(kit, d, t + 0.38, { type: 'sine', f: E6, a: 0.002, g: 0.1, dur: 0.3 });
      } else if (type === 'scatter') {
        hiss(kit, d, t, { buf: 'white', lp: { type: 'bandpass', f: 1800, q: 2 }, a: 0.001, g: 0.35, dur: 0.04 });
        kit.metal(d, t, B3, 0.08, 0.18);
        hiss(kit, d, t + 0.11, { buf: 'white', lp: { type: 'bandpass', f: 1100, q: 2 }, a: 0.001, g: 0.38, dur: 0.05 });
        kit.metal(d, t + 0.11, G3, 0.1, 0.2);
        kit.note(d, t + 0.24, G5 / 2, 0.08, 0.1);
        kit.note(d, t + 0.29, B4, 0.08, 0.1);
        kit.note(d, t + 0.34, D4 * 2, 0.12, 0.11);
      } else {
        kit.note(d, t, E5, 0.2, 0.12);
      }
    });

  // =====================================================================
  // WEAPONS
  // =====================================================================

  add('blastFire', ID, 'Tube thoonk',
    'A hollow mortar thoonk with a short chuff of air and a faint rising whirr as the shell spins away.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.boom(d, t, { f0: 210, f1: 95, dur: 0.2, gain: 0.35 * v, attack: 0.003, body: 0.5, grit: 0.6 });
      hiss(kit, d, t, { buf: 'pink', lp: { type: 'bandpass', q: 1.5, pts: [[0, 500], [0.12, 1500]] }, a: 0.003, g: 0.2 * v, dur: 0.12 });
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, A3], [0.15, E4]], lp: { type: 'lowpass', f: 1200, q: 1 }, a: 0.005, g: 0.08 * v, dur: 0.15, grit: 0.15 * v });
    });

  add('blastOut', ID, 'Burst and draw',
    'A sharp explosion, then a strained metallic ratcheting that winds upward faster and faster as if the air is being sucked back in, and is cut off dead just before the collapse.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.75 * v);
      kit.boom(d, t, { f0: 140, f1: 55, dur: 0.32, gain: 0.75 * v, attack: 0.002, sweep: 0.6, body: 0.6, grit: 0.9 });
      kit.crunch(d, t, 0.22, 0.55 * v, 2400);
      // the strain: two saws a semitone apart winding up, ratchet speeding up, cut at 0.52 s
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, A2], [0.14, A2], [0.5, E4]],
        lp: { type: 'bandpass', q: 3, pts: [[0, 300], [0.14, 300], [0.5, 1800]] },
        am: { type: 'square', fpts: [[0, 12], [0.14, 12], [0.5, 42]], depth: 0.6 },
        pts: [[0, T], [0.14, T], [0.46, 0.3 * v], [0.52, T]], grit: 0.4 * v });
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, A2 * 1.06], [0.14, A2 * 1.06], [0.5, E4 * 1.06]],
        lp: { type: 'bandpass', q: 3, pts: [[0, 320], [0.14, 320], [0.5, 1900]] },
        pts: [[0, T], [0.14, T], [0.46, 0.16 * v], [0.52, T]] });
      hiss(kit, d, t, { buf: 'pink', lp: { type: 'bandpass', q: 1.2, pts: [[0, 400], [0.12, 400], [0.5, 3500]] },
        pts: [[0, T], [0.12, T], [0.47, 0.16 * v], [0.52, T]] });
    });

  add('blastIn', ID, 'Tearing collapse',
    'A colossal hit at the centre that rings like a struck hull and tears apart in a fluttering, ripping metallic roar, then rolls away for three seconds.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 1.0 * v);
      kit.boom(d, t, { f0: 105, f1: 30, dur: 2.3, gain: 1.0 * v, attack: 0.003, sweep: 0.9, body: 0.8, grit: 1.0 });
      kit.crunch(d, t, 1.1, 0.8 * v, 2600);
      kit.metal(d, t + 0.005, G2, 2.0, 0.42 * v);
      kit.rumble(d, t + 0.02, { lp0: 1600, lp1: 90, dur: 3.0, gain: 0.75 * v, attack: 0.03, shape: 1.8, roll: 0.7 });
      // the tear: E2 and F2 saws pulling apart in pitch so the beating speeds up, the E one fluttering
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, E2], [2.4, E2 * 0.8]], lp: { type: 'lowpass', q: 2, pts: [[0, 3000], [2.6, 160]] },
        am: { type: 'square', fpts: [[0, 31], [2.6, 7]], depth: 0.75 },
        pts: [[0, T], [0.004, 0.22 * v], [0.15, 0.22 * v], [2.6, T]], grit: 0.5 * v });
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, F2], [2.2, F2 * 1.12]], lp: { type: 'lowpass', q: 2, pts: [[0, 2600], [2.2, 150]] },
        pts: [[0, T], [0.004, 0.14 * v], [0.1, 0.14 * v], [2.2, T]], grit: 0.3 * v });
      // ripping texture
      kit.buzz(d, t + 0.01, { f0: 1800, f1: 350, rate0: 60, rate1: 12, dur: 1.2, gain: 0.35 * v });
    });

  add('lance', ID, 'Rail crack',
    'A whip-crack and a hard punch in the same instant, the pitch plunging from a shriek to the floor, with a buzzing electric ring left hanging for half a second.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 1.1 * v);
      hiss(kit, d, t, { buf: 'white', lp: { type: 'highpass', f: 1800 }, a: 0.0005, g: 0.85 * v, dur: 0.035 });
      kit.boom(d, t, { f0: 1100, f1: 55, dur: 0.35, gain: 0.9 * v, attack: 0.001, sweep: 0.12, body: 0.5, grit: 1.0 });
      kit.crunch(d, t, 0.22, 0.6 * v, 3600);
      kit.metal(d, t, E4, 0.35, 0.2 * v);
      tone(kit, d, t + 0.005, { type: 'sawtooth', fpts: [[0, E5], [0.5, E4]], lp: { type: 'lowpass', q: 4, pts: [[0, 4000], [0.5, 900]] },
        am: { type: 'sine', f: 55, depth: 0.5 }, a: 0.002, g: 0.12 * v, dur: 0.5, grit: 0.1 * v });
    });

  add('scatter', ID, 'Dry bang',
    'One fat, dry, close shotgun bang: a punch and a crack with a chuff of pellets and no tail at all.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.95 * v);
      kit.boom(d, t, { f0: 190, f1: 70, dur: 0.16, gain: 0.9 * v, attack: 0.002, sweep: 0.5, body: 0.75, grit: 1.0 });
      kit.crunch(d, t, 0.12, 0.85 * v, 2800);
      hiss(kit, d, t, { buf: 'pink', lp: { type: 'bandpass', f: 1400, q: 0.9 }, a: 0.001, g: 0.35 * v, h: 0.01, dur: 0.07 });
    });

  // =====================================================================
  // HOUNDS
  // =====================================================================

  add('pack', ID, 'Pack growl',
    'Two low, clashing growls rattling in and overlapping, rising a little and then sinking, like a pack snarling somewhere out of sight.',
    function (d, t, o, kit) {
      const v = V(o);
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, A2], [0.5, B2], [1.25, G2]], lp: { type: 'bandpass', f: 520, q: 2.5 },
        am: { type: 'square', fpts: [[0, 26], [1.25, 19]], depth: 0.8 },
        pts: [[0, T], [0.35, 0.35 * v], [0.75, 0.3 * v], [1.25, T]], grit: 0.5 * v });
      tone(kit, d, t + 0.22, { type: 'sawtooth', fpts: [[0, Bb2], [0.45, A2 * 1.03], [1.05, F2]], lp: { type: 'bandpass', f: 700, q: 3 },
        am: { type: 'square', fpts: [[0, 33], [1.05, 24]], depth: 0.8 },
        pts: [[0, T], [0.3, 0.25 * v], [0.6, 0.2 * v], [1.05, T]], grit: 0.4 * v });
      kit.buzz(d, t + 0.1, { f0: 380, f1: 300, rate0: 24, rate1: 30, dur: 1.1, gain: 0.25 * v });
    });

  add('bite', ID, 'Double snap',
    'A vicious double snap of metal jaws: crunch, then a clanking chomp with a snarl through it.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.21 * v);
      kit.crunch(d, t, 0.1, 0.38 * v, 3200);
      kit.buzz(d, t, { f0: 900, f1: 500, rate0: 70, rate1: 45, dur: 0.18, gain: 0.3 * v });
      kit.slam(d, t + 0.075, 0.18 * v);
      kit.metal(d, t + 0.075, 233.08, 0.14, 0.22 * v);
      kit.boom(d, t + 0.075, { f0: 180, f1: 90, dur: 0.15, gain: 0.3 * v, attack: 0.002, body: 0.5, grit: 0.8 });
    });

  add('die', ID, 'Four deaths',
    'Hound: a quick crunchy pop with a dying electric snarl. Sentry: a big armoured blast that cooks off twice and clangs. Burr: a brittle pop that shatters into ringing metal shards. Magpie: a light pop, a squawk, and a few tiny untuned clicks of stolen glitter.',
    function (d, t, o, kit) {
      const v = V(o);
      const kind = (o && o.kind) || 'hound';
      const j = jit(0.07);
      if (kind === 'sentry') {
        kit.slam(d, t, 0.52 * v);
        kit.boom(d, t, { f0: 115 * j, f1: 40, dur: 1.1, gain: 0.62 * v, attack: 0.003, body: 0.8, grit: 1.0 });
        kit.metal(d, t, G2, 0.9, 0.3 * v);
        kit.crunch(d, t, 0.5, 0.45 * v, 2200);
        kit.boom(d, t + 0.16, { f0: 85 * j, f1: 34, dur: 0.8, gain: 0.36 * v, attack: 0.01, body: 0.7, grit: 0.9 });
        kit.rumble(d, t, { lp0: 1400, lp1: 140, dur: 1.4, gain: 0.4 * v, attack: 0.03, roll: 0.45 });
        kit.debris(d, t + 0.1, 4, 1.0, 0.22 * v, 1000);
      } else if (kind === 'burr') {
        kit.boom(d, t, { f0: 210 * j, f1: 90, dur: 0.2, gain: 0.2 * v, attack: 0.002, body: 0.4, grit: 0.7 });
        kit.crunch(d, t, 0.14, 0.22 * v, 3400);
        kit.metal(d, t, D4, 0.3, 0.17 * v);
        const shards = [1270, 1630, 1980, 2310, 2870];
        for (let i = 0; i < shards.length; i++) {
          tone(kit, d, t + 0.01 + Math.random() * 0.22, { type: 'triangle', f: shards[i] * jit(0.05),
            a: 0.001, g: 0.07 * v, dur: 0.12 + Math.random() * 0.12 });
        }
      } else if (kind === 'magpie') {
        kit.boom(d, t, { f0: 320 * j, f1: 140, dur: 0.14, gain: 0.3 * v, attack: 0.002, body: 0.4, grit: 0.6 });
        kit.crunch(d, t, 0.09, 0.22 * v, 3000);
        tone(kit, d, t, { type: 'sawtooth', fpts: [[0, 1400], [0.11, 520]], lp: { type: 'lowpass', f: 1600, q: 1 },
          a: 0.002, g: 0.12 * v, dur: 0.11, grit: 0.1 * v });
        // stolen glitter: short untuned clicks, not notes
        for (let i = 0; i < 3; i++) {
          tone(kit, d, t + 0.07 + i * 0.05 + Math.random() * 0.03, { type: 'square', f: 2500 + Math.random() * 1500,
            lp: { type: 'bandpass', f: 3200, q: 2 }, a: 0.0005, g: 0.07 * v, dur: 0.03 });
        }
      } else {
        kit.boom(d, t, { f0: 250 * j, f1: 100, dur: 0.2, gain: 0.22 * v, attack: 0.002, body: 0.5, grit: 0.75 });
        kit.crunch(d, t, 0.14, 0.2 * v, 2400);
        tone(kit, d, t, { type: 'sawtooth', fpts: [[0, D4 * j], [0.2, A2]], lp: { type: 'bandpass', f: 800, q: 2 },
          am: { type: 'square', fpts: [[0, 40], [0.2, 18]], depth: 0.8 },
          a: 0.003, g: 0.22 * v, dur: 0.2, grit: 0.3 * v });
      }
    });

  // =====================================================================
  // SENTRIES
  // =====================================================================

  add('boltFire', ID, 'Charged thoom',
    'A deep heavy thoom with a buzzing electric snarl sliding down an octave behind it.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.boom(d, t, { f0: 165, f1: 70, dur: 0.38, gain: 0.4 * v, attack: 0.004, body: 0.6, grit: 0.9 });
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, E4], [0.3, E3]], lp: { type: 'bandpass', q: 3, pts: [[0, 1400], [0.3, 400]] },
        am: { type: 'square', fpts: [[0, 60], [0.32, 25]], depth: 0.7 },
        a: 0.003, g: 0.15 * v, h: 0.02, dur: 0.3, grit: 0.3 * v });
    });

  add('boltHit', ID, 'Searing slam',
    'A brutal metal slam that knocks the wind out, a searing electric burn crackling down over half a second, and a faint ringing in the ears after.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.7 * v);
      kit.boom(d, t, { f0: 150, f1: 48, dur: 0.6, gain: 0.62 * v, attack: 0.002, body: 0.9, grit: 1.0 });
      kit.crunch(d, t, 0.4, 0.85 * v, 2600);
      kit.metal(d, t, A2, 0.6, 0.32 * v);
      kit.buzz(d, t, { f0: 1500, f1: 350, rate0: 95, rate1: 22, dur: 0.55, gain: 0.5 * v });
      tone(kit, d, t + 0.05, { type: 'sine', f: E6 * 1.5, a: 0.08, g: 0.03 * v, h: 0.1, dur: 0.8 });
    });

  // =====================================================================
  // THE KILN
  // =====================================================================

  add('kilnArrive', ID, 'Foundry horn',
    'A slow, enormous horn in a sour tritone swelling out of a rumble, with two vast hull plates clanging: something huge and hot has arrived.',
    function (d, t, o, kit) {
      const v = V(o);
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, E2], [3.1, E2 * 0.97]], lp: { type: 'lowpass', q: 1.5, pts: [[0, 180], [0.9, 950], [3.1, 200]] },
        pts: [[0, T], [0.9, 0.32 * v], [1.6, 0.26 * v], [3.2, T]], grit: 0.45 * v });
      tone(kit, d, t + 0.08, { type: 'sawtooth', fpts: [[0, Bb2], [3.0, Bb2 * 0.97]], lp: { type: 'lowpass', q: 1.5, pts: [[0, 180], [0.9, 900], [3.0, 200]] },
        pts: [[0, T], [0.9, 0.22 * v], [1.5, 0.18 * v], [3.05, T]], grit: 0.35 * v });
      kit.metal(d, t, D2, 1.4, 0.35 * v);
      kit.metal(d, t + 1.1, 69.3, 1.2, 0.3 * v);
      kit.rumble(d, t, { lp0: 400, lp1: 160, dur: 3.1, gain: 0.5 * v, attack: 0.9, roll: 0.3 });
      kit.boom(d, t + 0.3, { f0: 70, f1: 40, dur: 1.6, gain: 0.6 * v, attack: 0.25, body: 0.6, grit: 0.9 });
    });

  add('ventOpen', ID, 'Port grinds',
    'A clank, a ratcheting metal grind for most of a second, then a heavy lock-open clunk and a quick hiss of hot gas.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.2 * v);
      kit.metal(d, t, D3, 0.3, 0.25 * v);
      tone(kit, d, t + 0.02, { type: 'sawtooth', fpts: [[0, G2], [0.8, B2]], lp: { type: 'bandpass', f: 600, q: 1.5 },
        am: { type: 'square', fpts: [[0, 14], [0.8, 22]], depth: 0.85 },
        pts: [[0, T], [0.06, 0.15 * v], [0.75, 0.15 * v], [0.85, T]], grit: 0.3 * v });
      kit.buzz(d, t + 0.02, { f0: 450, f1: 700, rate0: 14, rate1: 22, dur: 0.8, gain: 0.12 * v });
      kit.metal(d, t + 0.82, A2, 0.4, 0.25 * v);
      kit.boom(d, t + 0.82, { f0: 140, f1: 70, dur: 0.25, gain: 0.25 * v, attack: 0.002, body: 0.5, grit: 0.7 });
      hiss(kit, d, t + 0.84, { buf: 'white', lp: { type: 'bandpass', f: 2500, q: 0.8 }, a: 0.02, g: 0.08 * v, dur: 0.45 });
    });

  add('ventBreak', ID, 'Port ripped',
    'A heavy explosion with a big metal clang and a shrieking tear as the armoured port rips away, chunks of it clattering off.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.62 * v);
      kit.boom(d, t, { f0: 130, f1: 48, dur: 0.8, gain: 0.62 * v, attack: 0.002, body: 0.85, grit: 1.0 });
      kit.metal(d, t, D3, 0.8, 0.38 * v);
      kit.crunch(d, t, 0.45, 0.52 * v, 2400);
      tone(kit, d, t + 0.01, { type: 'sawtooth', fpts: [[0, 700], [0.5, 180]], lp: { type: 'bandpass', q: 4, pts: [[0, 2000], [0.5, 500]] },
        a: 0.003, g: 0.18 * v, h: 0.05, dur: 0.45, grit: 0.35 * v });
      kit.debris(d, t + 0.1, 4, 0.9, 0.24 * v, 1000);
    });

  add('kilnDie', ID, 'Foundry falls',
    'A chain of explosions marching through the hull, three hits in under a second, then the final enormous blast and the foundry\'s dying roar sliding down into a three second rolling rumble.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.8 * v);
      kit.boom(d, t, { f0: 120, f1: 45, dur: 0.9, gain: 0.7 * v, attack: 0.002, body: 0.8, grit: 1.0 });
      kit.boom(d, t + 0.42, { f0: 100, f1: 38, dur: 0.9, gain: 0.7 * v, attack: 0.003, body: 0.8, grit: 1.0 });
      kit.metal(d, t + 0.42, G2, 1.2, 0.4 * v);
      kit.boom(d, t + 0.8, { f0: 140, f1: 55, dur: 0.6, gain: 0.6 * v, attack: 0.003, body: 0.7, grit: 1.0 });
      kit.slam(d, t + 1.25, 1.0 * v);
      kit.boom(d, t + 1.25, { f0: 82, f1: 30, dur: 1.85, gain: 1.05 * v, attack: 0.003, sweep: 0.9, body: 0.85, grit: 1.0 });
      kit.crunch(d, t + 1.25, 0.9, 0.8 * v, 2600);
      kit.rumble(d, t, { lp0: 1800, lp1: 90, dur: 2.9, gain: 0.8 * v, attack: 0.02, shape: 1.4, roll: 0.8 });
      tone(kit, d, t + 1.26, { type: 'sawtooth', fpts: [[0, B2], [1.7, E2 / 2]], lp: { type: 'lowpass', q: 2, pts: [[0, 2200], [1.7, 150]] },
        a: 0.004, g: 0.25 * v, h: 0.1, dur: 1.6, grit: 0.5 * v });
    });

  // =====================================================================
  // OTHERS
  // =====================================================================

  add('zap', ID, 'Beam burn',
    'A hard electric crack, then a fat mains-hum buzz with a sizzle on top, for under half a second: being burned, not hit.',
    function (d, t, o, kit) {
      const v = V(o);
      hiss(kit, d, t, { buf: 'white', lp: { type: 'highpass', f: 2000 }, a: 0.0005, g: 0.35 * v, dur: 0.02 });
      kit.boom(d, t, { f0: 300, f1: 150, dur: 0.12, gain: 0.25 * v, attack: 0.002, body: 0.4, grit: 0.5 });
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, E3], [0.4, E3 * 0.97]], lp: { type: 'bandpass', f: 900, q: 2 },
        am: { type: 'square', fpts: [[0, 47], [0.4, 31]], depth: 0.9 },
        a: 0.002, g: 0.3 * v, h: 0.1, dur: 0.3, grit: 0.55 * v });
      kit.buzz(d, t, { f0: 2600, f1: 1200, rate0: 130, rate1: 70, dur: 0.4, gain: 0.35 * v });
    });

  add('courierPass', ID, 'Rich flyby',
    'Two bright glints to say "treasure", then a heavy turbine roar that rises, peaks and drops in pitch as it races past.',
    function (d, t, o, kit) {
      const v = V(o);
      tone(kit, d, t, { type: 'triangle', f: B5, a: 0.002, g: 0.08 * v, h: 0.03, dur: 0.35 });
      tone(kit, d, t + 0.08, { type: 'triangle', f: E6, a: 0.002, g: 0.08 * v, h: 0.03, dur: 0.4 });
      const roar = [[0, T], [0.8, 0.26 * v], [1.0, 0.26 * v], [2.2, T]];
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, B2 * 1.12], [0.75, B2 * 1.05], [1.4, B2 * 0.86], [2.2, B2 * 0.83]],
        lp: { type: 'lowpass', q: 2, pts: [[0, 500], [0.85, 2200], [2.2, 300]] },
        am: { type: 'sine', f: 38, depth: 0.3 }, pts: roar, grit: 0.3 * v });
      tone(kit, d, t, { type: 'sawtooth', fpts: [[0, E3 * 1.12], [0.75, E3 * 1.05], [1.4, E3 * 0.86], [2.2, E3 * 0.83]],
        lp: { type: 'lowpass', q: 2, pts: [[0, 500], [0.85, 2000], [2.2, 300]] },
        pts: [[0, T], [0.8, 0.16 * v], [1.0, 0.16 * v], [2.2, T]] });
      hiss(kit, d, t, { buf: 'pink', lp: { type: 'bandpass', q: 1.5, pts: [[0, 600], [0.9, 2000], [2.2, 500]] },
        pts: [[0, T], [0.85, 0.12 * v], [1.0, 0.12 * v], [2.2, T]] });
    });

  add('courierDie', ID, 'Cargo spills',
    'A solid armoured bang and clang, then a glittering trickle of bright notes tumbling out and slowing down like coins spilling.',
    function (d, t, o, kit) {
      const v = V(o);
      kit.slam(d, t, 0.48 * v);
      kit.boom(d, t, { f0: 150, f1: 60, dur: 0.5, gain: 0.5 * v, attack: 0.002, body: 0.7, grit: 0.9 });
      kit.metal(d, t, G3, 0.5, 0.25 * v);
      kit.crunch(d, t, 0.25, 0.35 * v, 2600);
      const spill = [E6, D6, B5, A5, B5, G5, E5];
      let dt = 0.22;
      for (let i = 0; i < spill.length; i++) {
        tone(kit, d, t + dt, { type: 'triangle', f: spill[i], a: 0.001, g: (0.13 - i * 0.008) * v, dur: 0.18 });
        dt += (0.06 + i * 0.018) * jit(0.3);
      }
    });

  add('cleared', ID, 'Heavy resolve',
    'A warm low thud and a slow-blooming E power chord, with a soft major third rising above it: the weight comes off.',
    function (d, t, o, kit) {
      kit.boom(d, t, { f0: E2, f1: 55, dur: 1.0, gain: 0.55, attack: 0.02, body: 0.6, grit: 0.8 });
      const lp = { type: 'lowpass', q: 1, pts: [[0, 200], [0.6, 1300], [2.8, 250]] };
      tone(kit, d, t, { type: 'sawtooth', f: E2, lp: lp, pts: [[0, T], [0.35, 0.16], [1.0, 0.13], [3.0, T]], grit: 0.25 });
      tone(kit, d, t, { type: 'sawtooth', f: B2, lp: lp, pts: [[0, T], [0.35, 0.13], [1.0, 0.1], [3.0, T]] });
      tone(kit, d, t, { type: 'sawtooth', f: E3, lp: lp, pts: [[0, T], [0.35, 0.11], [1.0, 0.09], [2.9, T]] });
      tone(kit, d, t + 0.45, { type: 'sine', f: Gs4, a: 0.25, g: 0.09, h: 0.4, dur: 1.6 });
      tone(kit, d, t + 0.45, { type: 'sine', f: B4, a: 0.3, g: 0.06, h: 0.3, dur: 1.5 });
      tone(kit, d, t + 0.6, { type: 'sine', f: E5, a: 0.3, g: 0.05, h: 0.3, dur: 1.4 });
    });
})();
