// Sounds, entry X.
'use strict';
(function () {
  const ID = 'x';
  const S = THRUST_SOUND;

  // ---------------------------------------------------------------- helpers
  const E2 = 82.41, B2 = 123.47, E3 = 164.81, G3 = 196.0, A3 = 220.0, B3 = 246.94;
  const D4 = 293.66, E4 = 329.63, B4 = 493.88, E5 = 659.26, B5 = 987.77, E6 = 1318.51;
  const PENT = [0, 3, 5, 7, 10];
  // Degree n of the E minor pentatonic scale, counted up from E4.
  function pent(deg) {
    const oct = Math.floor(deg / 5), step = PENT[((deg % 5) + 5) % 5];
    return E4 * Math.pow(2, (12 * oct + step) / 12);
  }
  function vol(o) { return o && o.v !== undefined ? o.v : 1; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // Attack then exponential decay on a gain.
  function ad(g, t, attack, peak, dur) {
    peak = Math.max(peak, 0.0002);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  }

  // One oscillator: optional pitch glide, optional filter (fixed or gliding), optional distortion send.
  // p: type, f0, f1, sweep (s), dur, gain, attack, lp (Hz or [from, to]), bp (Hz or [from, to]), q, grit
  function tone(kit, d, t, p) {
    const ac = kit.ac, attack = p.attack === undefined ? 0.004 : p.attack;
    const total = attack + p.dur;
    const osc = ac.createOscillator();
    osc.type = p.type || 'sine';
    osc.frequency.setValueAtTime(p.f0, t);
    if (p.f1) osc.frequency.exponentialRampToValueAtTime(p.f1, t + (p.sweep || total));
    let node = osc;
    const fspec = p.lp !== undefined ? p.lp : p.bp;
    if (fspec !== undefined) {
      const f = ac.createBiquadFilter();
      f.type = p.lp !== undefined ? 'lowpass' : 'bandpass';
      f.Q.value = p.q === undefined ? 0.8 : p.q;
      if (Array.isArray(fspec)) {
        f.frequency.setValueAtTime(fspec[0], t);
        f.frequency.exponentialRampToValueAtTime(fspec[1], t + total);
      } else f.frequency.value = fspec;
      node.connect(f); node = f;
    }
    const g = ac.createGain();
    ad(g, t, attack, p.gain, p.dur);
    node.connect(g); g.connect(d);
    if (p.grit) {
      const s = ac.createGain(); s.gain.value = p.grit;
      g.connect(s); s.connect(kit.grit);
    }
    kit.track(osc, t, total);
  }

  // Filtered noise burst. p: buf, type, f0, f1, q, dur, gain, attack
  function nz(kit, d, t, p) {
    const ac = kit.ac, attack = p.attack === undefined ? 0.002 : p.attack;
    const total = attack + p.dur;
    const src = ac.createBufferSource();
    src.buffer = p.buf || kit.pink; src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = p.type || 'bandpass'; f.Q.value = p.q === undefined ? 1 : p.q;
    f.frequency.setValueAtTime(p.f0, t);
    if (p.f1) f.frequency.exponentialRampToValueAtTime(p.f1, t + total);
    const g = ac.createGain();
    ad(g, t, attack, p.gain, p.dur);
    src.connect(f); f.connect(g); g.connect(d);
    src.start(t, Math.random() * 2);
    src.stop(t + total + 0.05);
  }

  // Two-operator FM: struck or torn metal with a tone a small speaker can play.
  // p: fc, ratio, idx (peak deviation as a multiple of fc), dur, gain, attack, grit
  function fm(kit, d, t, p) {
    const ac = kit.ac, attack = p.attack === undefined ? 0.002 : p.attack;
    const total = attack + p.dur;
    const mod = ac.createOscillator(), mg = ac.createGain(), car = ac.createOscillator(), g = ac.createGain();
    mod.frequency.value = p.fc * p.ratio;
    mg.gain.setValueAtTime(p.idx * p.fc, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(p.idx * p.fc * 0.04, 0.01), t + total);
    car.frequency.value = p.fc;
    mod.connect(mg); mg.connect(car.frequency);
    ad(g, t, attack, p.gain, p.dur);
    car.connect(g); g.connect(d);
    if (p.grit) {
      const s = ac.createGain(); s.gain.value = p.grit;
      g.connect(s); s.connect(kit.grit);
    }
    kit.track(mod, t, total); kit.track(car, t, total);
  }

  // A gain stage whose level is chopped by an LFO. Returns the gain node to route through.
  function chopper(kit, t, dur, type, rate0, rate1, depth) {
    const ac = kit.ac;
    const g = ac.createGain(); g.gain.value = 1 - depth;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.type = type;
    lfo.frequency.setValueAtTime(rate0, t);
    if (rate1 && rate1 !== rate0) lfo.frequency.exponentialRampToValueAtTime(rate1, t + dur);
    lg.gain.value = depth;
    lfo.connect(lg); lg.connect(g.gain);
    kit.track(lfo, t, dur);
    return g;
  }

  function add(name, two, text, play) {
    S.addVariants(name, [{ id: ID, name: two, text: text, play: play }]);
  }

  // =============================================================== the ship
  add('thud', 'Hull knock', 'A dull thump with a low clank of plating; a graze is a small knock, a hard hit lasts longer and adds a crunch.',
    function (d, t, o, kit) {
      const imp = o && o.impact !== undefined ? o.impact : 500;
      const k = Math.max(0, Math.min(1, (imp - 100) / 1100));
      kit.boom(d, t, { f0: 175, f1: 72, dur: 0.13 + 0.24 * k, gain: 0.2 + 0.55 * k, attack: 0.004, sweep: 0.6, body: 0.7, grit: 0.12 + 0.6 * k });
      kit.metal(d, t + 0.004, B2 * rnd(0.97, 1.03), 0.09 + 0.2 * k, 0.08 + 0.2 * k);
      if (k > 0.3) kit.crunch(d, t, 0.08 + 0.12 * k, 0.5 * k, 1600);
    });

  add('shield', 'Glass bow', 'A glassy electric "bwong" that bends downward: energy flexing, no metal and no crunch.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      tone(kit, d, t, { type: 'sine', f0: B4 * 1.5, f1: B4, sweep: 0.2, dur: 0.3, gain: 0.26 * v, attack: 0.003 });
      tone(kit, d, t, { type: 'sine', f0: E5 * 1.5 * 1.012, f1: E5 * 1.012, sweep: 0.2, dur: 0.22, gain: 0.14 * v, attack: 0.003 });
      tone(kit, d, t, { type: 'sawtooth', f0: E3 * 1.5, f1: E3, sweep: 0.16, dur: 0.24, gain: 0.3 * v, attack: 0.003, lp: [2200, 320], q: 3, grit: 0.35 });
      kit.buzz(d, t, { f0: 1700, f1: 800, rate0: 95, rate1: 45, dur: 0.16, gain: 0.2 * v, q: 2 });
    });

  add('hull', 'Frame groan', 'A bang on bare plating, then the frame itself groans loudly on two clashing notes that sag in pitch.',
    function (d, t, o, kit) {
      const ac = kit.ac;
      kit.slam(d, t, 0.5);
      kit.crunch(d, t, 0.16, 0.4, 2400);
      kit.boom(d, t, { f0: 190, f1: 75, dur: 0.26, gain: 0.6, attack: 0.003, sweep: 0.6, body: 0.6, grit: 0.6 });
      // The groan owns this sound: E against F, a semitone rub, sinking.
      const t1 = t + 0.06, dur = 0.7;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 2;
      const g = ac.createGain(); ad(g, t1, 0.06, 0.5, dur - 0.06);
      const s = ac.createGain(); s.gain.value = 0.35;
      [E3, E3 * 1.0595].forEach(function (f) {
        const osc = ac.createOscillator(); osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t1);
        osc.frequency.exponentialRampToValueAtTime(f * 0.89, t1 + dur);
        osc.connect(lp); kit.track(osc, t1, dur);
      });
      lp.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
    });

  add('dead', 'Reactor death', 'A detonation, the reactor whine sputtering down to nothing, a second burst, then rolling wreckage.',
    function (d, t, o, kit) {
      const ac = kit.ac;
      kit.slam(d, t, 0.75);
      kit.crunch(d, t, 0.5, 0.55, 2800);
      kit.boom(d, t, { f0: 190, f1: 55, dur: 1.1, gain: 0.8, attack: 0.003, sweep: 0.5, body: 0.65, grit: 1 });
      kit.metal(d, t, 110, 1.0, 0.3);
      // Power-down: a whine falling three octaves, sputtering slower and slower.
      const dur = 1.4;
      const osc = ac.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(587, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + dur);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2.5;
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(260, t + dur);
      const ch = chopper(kit, t, dur, 'square', 34, 5, 0.45);
      const g = ac.createGain(); ad(g, t, 0.03, 0.3, dur - 0.03);
      const s = ac.createGain(); s.gain.value = 0.45;
      osc.connect(lp); lp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      kit.track(osc, t, dur);
      // Second burst and the wreck.
      kit.boom(d, t + 0.42, { f0: 165, f1: 55, dur: 0.9, gain: 0.55, attack: 0.012, sweep: 0.6, body: 0.6, grit: 1 });
      kit.crunch(d, t + 0.42, 0.4, 0.4, 2000);
      kit.rumble(d, t + 0.05, { lp0: 1300, lp1: 260, dur: 2.0, gain: 0.4, attack: 0.05, roll: 0.7, pink: true });
      kit.debris(d, t + 0.5, 4, 1.5, 0.3, 700);
    });

  add('ignite', 'Soft light', 'A soft, low "fup": a quarter-second of nothing much, like a pilot flame catching.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      tone(kit, d, t, { type: 'triangle', f0: 235, f1: 160, sweep: 0.07, dur: 0.08, gain: 0.1 * v, attack: 0.008 });
      nz(kit, d, t, { buf: kit.pink, f0: 700, f1: 420, q: 0.9, dur: 0.05, gain: 0.05 * v, attack: 0.006 });
    });

  add('laserOn', 'Contact tick', 'A tiny clean electric tick that hops up an octave onto the pitch of the hum.',
    function (d, t, o, kit) {
      tone(kit, d, t, { type: 'triangle', f0: E4, f1: E5, sweep: 0.035, dur: 0.06, gain: 0.07, attack: 0.002 });
      tone(kit, d, t, { type: 'square', f0: E6, dur: 0.012, gain: 0.03, attack: 0.001, lp: 2600 });
    });

  // ========================================================== rocks and ore
  add('rock', 'Rolling break', 'A swelling boom that rolls like thunder with stones knocking after it; large is long, wide and loud, small is one short soft knock.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const size = o && o.size ? o.size : 2;
      const j = rnd(0.92, 1.08); // so several at once do not stack in phase
      if (size >= 3) {
        kit.boom(d, t, { f0: 185 * j, f1: 62, dur: 1.3, gain: 0.85 * v, attack: 0.028, sweep: 0.55, body: 0.8, grit: 1 });
        kit.rumble(d, t, { lp0: 1500, lp1: 320, dur: 1.8, gain: 0.55 * v, attack: 0.07, shape: 1.8, roll: 0.75, pink: true });
        kit.crunch(d, t + 0.012, 0.7, 0.6 * v, 1700);
        // The roll: a second, slower swell under the first.
        kit.boom(d, t + 0.17, { f0: 150 * j, f1: 55, dur: 1.0, gain: 0.5 * v, attack: 0.07, sweep: 0.7, body: 0.8, grit: 1 });
        kit.debris(d, t + 0.14, 4, 1.2, 0.36 * v, 750);
      } else if (size === 2) {
        kit.boom(d, t, { f0: 200 * j, f1: 80, dur: 0.55, gain: 0.4 * v, attack: 0.018, sweep: 0.6, body: 0.65, grit: 0.5 });
        kit.rumble(d, t, { lp0: 1300, lp1: 300, dur: 0.8, gain: 0.27 * v, attack: 0.04, shape: 2, roll: 0.55, pink: true });
        kit.crunch(d, t + 0.008, 0.25, 0.16 * v, 1600);
        kit.debris(d, t + 0.08, 3, 0.55, 0.2 * v, 850);
      } else {
        kit.boom(d, t, { f0: 245 * j, f1: 120, dur: 0.18, gain: 0.14 * v, attack: 0.008, sweep: 0.6, body: 0.5, grit: 0.2 });
        kit.rumble(d, t, { lp0: 1300, lp1: 380, dur: 0.22, gain: 0.1 * v, attack: 0.012, roll: 0.3, pink: true });
      }
    });

  add('ore', 'Climbing chime', 'A plucked chime that climbs a scale with every piece, then keeps running upward in fives that start one step higher every ten pieces; every tenth piece rings.',
    function (d, t, o, kit) {
      const n = Math.max(1, Math.floor(o && o.n ? o.n : 1));
      const i = n - 1;
      // Straight up E4 to B5 for the first nine, then rising five-note runs whose
      // starting note steps up every ten pieces until the run tops out on B5.
      let deg = i;
      if (i > 8) { const j = i - 9; deg = Math.min(4, 1 + Math.floor(j / 10)) + (j % 5); }
      const f = pent(deg);
      const tier = Math.min(5, Math.floor(i / 10));
      tone(kit, d, t, { type: 'triangle', f0: f, dur: 0.1, gain: 0.13, attack: 0.002 });
      tone(kit, d, t, { type: 'square', f0: f, dur: 0.035, gain: 0.028, attack: 0.001, lp: Math.min(2600, f * 3) });
      // A small knock under it so it lands as an object, not only a beep.
      tone(kit, d, t, { type: 'sine', f0: 330, f1: 220, sweep: 0.03, dur: 0.035, gain: 0.05, attack: 0.001 });
      // The streak thickens downward and in the middle, not upward into whistle.
      if (tier >= 1) tone(kit, d, t, { type: 'triangle', f0: f / 2, dur: 0.08, gain: 0.02 + 0.008 * tier, attack: 0.002 });
      if (tier >= 3) tone(kit, d, t + 0.015, { type: 'sine', f0: f * 1.5, dur: 0.06, gain: 0.012 + 0.004 * tier, attack: 0.002 });
      if (n % 10 === 0) {
        tone(kit, d, t, { type: 'triangle', f0: B5, dur: 0.32, gain: 0.07, attack: 0.002 });
        tone(kit, d, t + 0.03, { type: 'triangle', f0: E5, dur: 0.36, gain: 0.05, attack: 0.002 });
      }
    });

  add('pickup', 'Five signatures', 'All five end on the same two rising notes. Before them, shield: a rising glassy charge. Hull: wrench whir and two clanks. Blast: two shells chunk in under a low arming note. Lance: two wound-up steel pings. Scatter: three fast shell clacks.',
    function (d, t, o, kit) {
      const type = o && o.type ? o.type : 'shield';
      let k;
      // The shared marker: E up to B, "you got something".
      function marker(tm) {
        tone(kit, d, tm, { type: 'triangle', f0: E4, dur: 0.1, gain: 0.2, attack: 0.003 });
        tone(kit, d, tm + 0.085, { type: 'triangle', f0: B4, dur: 0.26, gain: 0.2, attack: 0.003 });
      }
      if (type === 'hull') {
        kit.buzz(d, t, { f0: 700, f1: 950, rate0: 42, rate1: 75, dur: 0.2, gain: 0.2, q: 2 });
        kit.metal(d, t, G3, 0.09, 0.22);
        kit.metal(d, t + 0.11, B3, 0.09, 0.22);
        tone(kit, d, t + 0.24, { type: 'triangle', f0: E3, dur: 0.4, gain: 0.22, attack: 0.004, grit: 0.12 });
        marker(t + 0.24);
      } else if (type === 'blast') {
        for (k = 0; k < 2; k++) {
          kit.boom(d, t + k * 0.17, { f0: 230, f1: 120, dur: 0.1, gain: 0.3, attack: 0.003, sweep: 0.6, body: 0.6, grit: 0.25 });
        }
        // Arming: a low distorted note leaning upward under the marker.
        tone(kit, d, t + 0.3, { type: 'sawtooth', f0: E2, f1: B2, sweep: 0.3, dur: 0.3, gain: 0.2, attack: 0.05, lp: 900, q: 2, grit: 0.3 });
        marker(t + 0.34);
      } else if (type === 'lance') {
        for (k = 0; k < 2; k++) {
          const tk = t + k * 0.2;
          tone(kit, d, tk, { type: 'sawtooth', f0: 165, f1: 660, sweep: 0.1, dur: 0.07, gain: 0.12, attack: 0.03, lp: 1800, q: 1 });
          fm(kit, d, tk + 0.1, { fc: k ? E5 : B4, ratio: 2.76, idx: 1.4, dur: 0.3, gain: 0.35 });
        }
        marker(t + 0.44);
      } else if (type === 'scatter') {
        const fs = [G3, A3, B3];
        for (k = 0; k < 3; k++) {
          nz(kit, d, t + k * 0.085, { buf: kit.pink, f0: 1500, q: 0.8, dur: 0.035, gain: 0.3, attack: 0.001 });
          kit.metal(d, t + k * 0.085, fs[k], 0.06, 0.2);
        }
        marker(t + 0.27);
      } else {
        // shield: the same glass as the shield hit, but bending up
        tone(kit, d, t, { type: 'sine', f0: E4, f1: E5, sweep: 0.28, dur: 0.2, gain: 0.32, attack: 0.14 });
        tone(kit, d, t, { type: 'sine', f0: B4 * 1.008, f1: B5 * 1.008, sweep: 0.28, dur: 0.2, gain: 0.16, attack: 0.14 });
        tone(kit, d, t, { type: 'sawtooth', f0: E3, f1: E4, sweep: 0.28, dur: 0.18, gain: 0.22, attack: 0.14, lp: [400, 2000], q: 2, grit: 0.2 });
        marker(t + 0.3);
      }
    });

  // ================================================================ weapons
  add('blastFire', 'Mortar thump', 'A short hollow "thoomp" from a tube with a clack of the breech: a launch, not a bang.',
    function (d, t, o, kit) {
      kit.boom(d, t, { f0: 250, f1: 100, dur: 0.13, gain: 0.34, attack: 0.003, sweep: 0.7, body: 0.6, grit: 0.25 });
      kit.metal(d, t, B3, 0.05, 0.14);
      nz(kit, d, t, { buf: kit.pink, f0: 520, f1: 300, q: 2.2, dur: 0.07, gain: 0.22, attack: 0.002 });
    });

  add('blastOut', 'Burst and draw', 'A tight explosion, then a shuddering note winds upward faster and faster as everything is drawn back in, and is gone well before the second hit.',
    function (d, t, o, kit) {
      const ac = kit.ac;
      kit.slam(d, t, 0.55);
      kit.crunch(d, t, 0.09, 0.5, 2600);
      kit.boom(d, t, { f0: 210, f1: 80, dur: 0.13, gain: 0.6, attack: 0.003, sweep: 0.7, body: 0.6, grit: 0.7 });
      // The draw: audible from 0.17 s, peaks at 0.34 s, gone by 0.43 s so the reverb has time to clear.
      const s0 = t + 0.17, s1 = t + 0.34, cut = t + 0.43, len = cut - s0;
      const osc = ac.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(E2, s0);
      osc.frequency.exponentialRampToValueAtTime(E4, cut);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
      lp.frequency.setValueAtTime(320, s0);
      lp.frequency.exponentialRampToValueAtTime(2600, cut);
      const ch = chopper(kit, s0, len, 'square', 13, 58, 0.4);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.06, s0);
      g.gain.linearRampToValueAtTime(0.28, s1);
      g.gain.linearRampToValueAtTime(0.0001, cut);
      const s = ac.createGain(); s.gain.value = 0.15;
      osc.connect(lp); lp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      kit.track(osc, s0, len);
      const src = ac.createBufferSource(); src.buffer = kit.pink; src.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(450, s0);
      bp.frequency.exponentialRampToValueAtTime(2800, cut);
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.02, s0);
      ng.gain.linearRampToValueAtTime(0.12, s1);
      ng.gain.linearRampToValueAtTime(0.0001, cut);
      src.connect(bp); bp.connect(ng); ng.connect(d);
      src.start(s0, Math.random() * 2); src.stop(cut + 0.02);
    });

  add('blastIn', 'Iron implosion', 'A colossal slam on a huge plate of steel that clashes and tears as it rings, then a long rolling tail of thunder and wreckage.',
    function (d, t, o, kit) {
      kit.slam(d, t, 0.8);
      kit.boom(d, t, { f0: 175, f1: 48, dur: 1.6, gain: 0.8, attack: 0.003, sweep: 0.45, body: 0.8, grit: 1 });
      kit.crunch(d, t, 0.7, 0.5, 2600);
      // The steel owns this sound: two plates struck a clashing interval apart,
      // a heavily modulated one between them, and a rip that slows as it dies.
      kit.metal(d, t, E2, 1.6, 0.4);
      kit.metal(d, t + 0.012, G3, 0.9, 0.35);
      fm(kit, d, t, { fc: G3 * 1.03, ratio: 1.41, idx: 5, dur: 1.3, gain: 0.4, grit: 0.3 });
      kit.buzz(d, t + 0.02, { f0: 1500, f1: 320, rate0: 72, rate1: 16, dur: 0.9, gain: 0.4, q: 1.4 });
      // The tail.
      kit.boom(d, t + 0.22, { f0: 130, f1: 50, dur: 1.5, gain: 0.45, attack: 0.09, sweep: 0.7, body: 0.8, grit: 1 });
      kit.rumble(d, t + 0.03, { lp0: 1500, lp1: 240, dur: 2.7, gain: 0.5, attack: 0.03, shape: 1.7, roll: 0.85, pink: true });
      kit.debris(d, t + 0.35, 4, 1.8, 0.32, 650);
    });

  add('lance', 'Rail crack', 'A bright whip-crack and a hard punch in the same instant, one dry slap back off the rocks, and the rail ringing for half a second.',
    function (d, t, o, kit) {
      const ac = kit.ac;
      kit.slam(d, t, 0.85);
      kit.boom(d, t, { f0: 230, f1: 70, dur: 0.3, gain: 0.75, attack: 0.002, sweep: 0.5, body: 0.65, grit: 0.9 });
      // The crack owns this sound, with one dry slap back 90 ms later.
      kit.crunch(d, t, 0.07, 0.7, 4000);
      nz(kit, d, t, { buf: kit.white, type: 'highpass', f0: 2200, q: 0.7, dur: 0.05, gain: 1.0, attack: 0.001 });
      const echo = ac.createDelay(0.2); echo.delayTime.value = 0.09;
      const eg = ac.createGain(); eg.gain.value = 0.3;
      echo.connect(eg); eg.connect(d);
      nz(kit, echo, t, { buf: kit.white, type: 'bandpass', f0: 2400, q: 0.8, dur: 0.04, gain: 0.8, attack: 0.001 });
      // A sliver of the slug leaving.
      tone(kit, d, t, { type: 'sawtooth', f0: 3520, f1: 196, sweep: 0.04, dur: 0.05, gain: 0.12, attack: 0.001, lp: [4200, 700], q: 1 });
      // The rail rings.
      fm(kit, d, t + 0.01, { fc: E3, ratio: 2.32, idx: 2.2, dur: 0.5, gain: 0.22, grit: 0.2 });
    });

  add('scatter', 'Dry twelve-gauge', 'One fat, flat bang with no tail at all: wide in the middle, over in a fifth of a second.',
    function (d, t, o, kit) {
      kit.slam(d, t, 0.7);
      kit.crunch(d, t, 0.13, 0.8, 3000);
      kit.boom(d, t, { f0: 240, f1: 82, dur: 0.13, gain: 0.9, attack: 0.002, sweep: 0.6, body: 0.7, grit: 1 });
      nz(kit, d, t, { buf: kit.pink, f0: 720, f1: 380, q: 0.9, dur: 0.07, gain: 0.55, attack: 0.001 });
      tone(kit, d, t, { type: 'triangle', f0: G3, f1: 110, sweep: 0.05, dur: 0.07, gain: 0.3, attack: 0.001, grit: 0.8 });
    });

  // ================================================================= hounds
  add('pack', 'Pack growl', 'Two throats growling out of the dark: a low fluttering snarl that swells, leans up in pitch and sinks away.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const ac = kit.ac;
      function throat(st, f0, f1, f2, rate, bp0, bp1, dur, gain) {
        const osc = ac.createOscillator(); osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f0, st);
        osc.frequency.linearRampToValueAtTime(f1, st + dur * 0.45);
        osc.frequency.linearRampToValueAtTime(f2, st + dur);
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.4;
        bp.frequency.setValueAtTime(bp0, st);
        bp.frequency.linearRampToValueAtTime(bp1, st + dur * 0.5);
        bp.frequency.linearRampToValueAtTime(bp0 * 0.85, st + dur);
        const ch = chopper(kit, st, dur, 'sawtooth', rate, rate * 0.75, 0.45);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(gain, st + dur * 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
        const s = ac.createGain(); s.gain.value = 0.55;
        osc.connect(bp); bp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
        kit.track(osc, st, dur);
      }
      throat(t, E2, 98, 73.4, 27, 420, 720, 1.15, 0.55 * v);
      throat(t + 0.22, 110, 123.5, 92.5, 34, 600, 950, 0.9, 0.4 * v);
    });

  add('bite', 'Jaw snap', 'A quick snarl cut off by a hard double clack of metal jaws and a small thump.',
    function (d, t, o, kit) {
      kit.buzz(d, t, { f0: 950, f1: 420, rate0: 62, rate1: 30, dur: 0.15, gain: 0.36, q: 1.6 });
      kit.metal(d, t + 0.03, E4, 0.05, 0.3);
      kit.crunch(d, t + 0.085, 0.05, 0.32, 2800);
      kit.metal(d, t + 0.085, B3, 0.09, 0.36);
      kit.boom(d, t + 0.085, { f0: 215, f1: 110, dur: 0.11, gain: 0.34, attack: 0.002, body: 0.5, grit: 0.4 });
    });

  add('die', 'Four deaths', 'Hound: a short snarl dropping into a small pop. Sentry: a heavy armoured boom, its gun capacitor howling down, a second burst and wreckage. Burr: brittle metal shattering into ringing shards. Magpie: a quick falling squawk and a puff.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const kind = o && o.kind ? o.kind : 'hound';
      let k;
      if (kind === 'sentry') {
        kit.slam(d, t, 0.6 * v);
        kit.boom(d, t, { f0: 165, f1: 55, dur: 0.95, gain: 0.68 * v, attack: 0.004, sweep: 0.55, body: 0.7, grit: 0.9 });
        kit.crunch(d, t, 0.5, 0.42 * v, 2400);
        // Its own layer: the gun's charge howling down as it dies.
        kit.buzz(d, t + 0.02, { f0: 900, f1: 240, rate0: 90, rate1: 10, dur: 0.8, gain: 0.42 * v, q: 1.6 });
        kit.boom(d, t + 0.19, { f0: 205, f1: 80, dur: 0.35, gain: 0.4 * v, attack: 0.004, body: 0.6, grit: 0.7 });
        kit.rumble(d, t + 0.03, { lp0: 1300, lp1: 260, dur: 1.3, gain: 0.36 * v, attack: 0.04, roll: 0.7, pink: true });
        kit.debris(d, t + 0.25, 4, 1.0, 0.3 * v, 750);
      } else if (kind === 'burr') {
        kit.crunch(d, t, 0.09, 0.26 * v, 3600);
        kit.metal(d, t, 392, 0.26, 0.32 * v);
        kit.metal(d, t + 0.02, 587 * 1.03, 0.18, 0.22 * v);
        for (k = 0; k < 4; k++) {
          fm(kit, d, t + 0.03 + k * 0.045 + rnd(0, 0.03), { fc: rnd(900, 2200), ratio: 1.83, idx: 1.2, dur: rnd(0.08, 0.22), gain: 0.1 * v });
        }
      } else if (kind === 'magpie') {
        const ac = kit.ac, dur = 0.15;
        const osc = ac.createOscillator(); osc.type = 'triangle';
        osc.frequency.setValueAtTime(E6, t);
        osc.frequency.exponentialRampToValueAtTime(B4, t + 0.13);
        const vib = ac.createOscillator(), vg = ac.createGain();
        vib.frequency.value = 46; vg.gain.value = 90;
        vib.connect(vg); vg.connect(osc.frequency);
        const g = ac.createGain(); ad(g, t, 0.003, 0.18 * v, dur);
        osc.connect(g); g.connect(d);
        kit.track(osc, t, dur); kit.track(vib, t, dur);
        kit.boom(d, t + 0.05, { f0: 330, f1: 170, dur: 0.08, gain: 0.14 * v, attack: 0.002, body: 0.4, grit: 0.15 });
        kit.crunch(d, t + 0.05, 0.05, 0.12 * v, 3200);
      } else {
        const j = rnd(0.93, 1.07);
        kit.buzz(d, t, { f0: 1200 * j, f1: 380, rate0: 52, rate1: 18, dur: 0.14, gain: 0.22 * v, q: 1.6 });
        kit.boom(d, t + 0.02, { f0: 265 * j, f1: 120, dur: 0.11, gain: 0.24 * v, attack: 0.003, sweep: 0.7, body: 0.55, grit: 0.3 });
        kit.crunch(d, t + 0.02, 0.07, 0.16 * v, 2200);
      }
    });

  // ================================================================ sentries
  add('boltFire', 'Heavy discharge', 'A deep cannon "thoom" with a thick electric snarl riding its tail: slow and heavy where the rail shot is a crack.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      kit.slam(d, t, 0.3 * v);
      kit.boom(d, t, { f0: 192, f1: 75, dur: 0.36, gain: 0.7 * v, attack: 0.003, sweep: 0.7, body: 0.7, grit: 0.9 });
      kit.buzz(d, t + 0.005, { f0: 720, f1: 260, rate0: 85, rate1: 30, dur: 0.3, gain: 0.45 * v, q: 1.6 });
    });

  add('boltHit', 'Searing slam', 'A brutal slam, then the bolt burning across the hull in a loud tearing electric sear, and a ring left in the ears.',
    function (d, t, o, kit) {
      kit.slam(d, t, 0.8);
      kit.crunch(d, t, 0.3, 0.55, 2800);
      kit.boom(d, t, { f0: 205, f1: 65, dur: 0.45, gain: 0.75, attack: 0.002, sweep: 0.55, body: 0.7, grit: 0.9 });
      // The sear owns this sound.
      kit.buzz(d, t, { f0: 2100, f1: 520, rate0: 115, rate1: 40, dur: 0.42, gain: 0.6, q: 1.5 });
      tone(kit, d, t + 0.02, { type: 'sine', f0: 1976, dur: 0.7, gain: 0.15, attack: 0.02 });
    });

  // =============================================================== the kiln
  add('kilnArrive', 'Foundry horn', 'A vast low horn swelling out of the dark with a sour note inside it, throbbing like machinery, then sagging in pitch as a far plate clangs.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const ac = kit.ac, dur = 2.8;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.3;
      lp.frequency.setValueAtTime(180, t);
      lp.frequency.linearRampToValueAtTime(980, t + 1.3);
      lp.frequency.linearRampToValueAtTime(220, t + dur);
      const ch = chopper(kit, t, dur, 'sine', 3.1, 2.4, 0.25);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.5 * v, t + 0.9);
      g.gain.setValueAtTime(0.5 * v, t + 1.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const s = ac.createGain(); s.gain.value = 0.5;
      // E and B, a sub octave for big speakers, and a quiet B flat: the sour note.
      [[E2, 'sawtooth', 1], [B2 * 1.003, 'sawtooth', 0.7], [E2 / 2, 'square', 0.5], [116.54, 'sawtooth', 0.32]].forEach(function (x) {
        const osc = ac.createOscillator(); osc.type = x[1];
        osc.frequency.setValueAtTime(x[0], t);
        osc.frequency.setValueAtTime(x[0], t + 1.8);
        osc.frequency.exponentialRampToValueAtTime(x[0] * 0.944, t + dur);
        const m = ac.createGain(); m.gain.value = x[2];
        osc.connect(m); m.connect(lp);
        kit.track(osc, t, dur);
      });
      lp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      kit.boom(d, t, { f0: 122, f1: 48, dur: 0.9, gain: 0.5 * v, attack: 0.03, sweep: 0.7, body: 0.7, grit: 1 });
      kit.metal(d, t + 0.06, E2, 1.6, 0.28 * v);
      kit.rumble(d, t, { lp0: 700, lp1: 220, dur: 2.5, gain: 0.3 * v, attack: 0.6, shape: 1.6, roll: 0.8 });
    });

  add('ventOpen', 'Port grind', 'Heavy gears ratcheting slower and slower under a scrape of steel on steel, ending in a locking clank and a short breath of steam.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const ac = kit.ac, dur = 0.75;
      kit.buzz(d, t, { f0: 260, f1: 520, rate0: 22, rate1: 8, dur: dur, gain: 0.36 * v, q: 1.5 });
      // The low grind, chopped at the same slowing rate.
      const osc = ac.createOscillator(); osc.type = 'square';
      osc.frequency.setValueAtTime(61.7, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + dur);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const ch = chopper(kit, t, dur, 'square', 22, 8, 0.5);
      const g = ac.createGain(); ad(g, t, 0.04, 0.22 * v, dur - 0.04);
      const s = ac.createGain(); s.gain.value = 0.3;
      osc.connect(lp); lp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      kit.track(osc, t, dur);
      // The scrape.
      tone(kit, d, t + 0.05, { type: 'sawtooth', f0: G3, f1: B3, sweep: 0.65, dur: 0.5, gain: 0.25 * v, attack: 0.15, bp: [850, 1100], q: 3 });
      // It locks open: a door, not a weapon.
      kit.metal(d, t + dur, 98, 0.5, 0.3 * v);
      kit.boom(d, t + dur, { f0: 172, f1: 80, dur: 0.22, gain: 0.36 * v, attack: 0.003, body: 0.6, grit: 0.4 });
      nz(kit, d, t + dur + 0.03, { buf: kit.pink, f0: 2400, f1: 1500, q: 1.2, dur: 0.3, gain: 0.1 * v, attack: 0.02 });
    });

  add('ventBreak', 'Port rupture', 'Armour plate bursting with a slam and a sour bar of steel, then pressure screaming out of the hole and falling away with bits of plate.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      kit.slam(d, t, 0.55 * v);
      kit.crunch(d, t, 0.3, 0.4 * v, 2600);
      kit.boom(d, t, { f0: 182, f1: 65, dur: 0.5, gain: 0.55 * v, attack: 0.003, sweep: 0.6, body: 0.65, grit: 0.7 });
      kit.metal(d, t, 146.8, 0.6, 0.32 * v);
      // The scream owns this sound: pressure venting, falling over half a second.
      tone(kit, d, t + 0.03, { type: 'sawtooth', f0: 1250, f1: 300, sweep: 0.55, dur: 0.55, gain: 0.3 * v, attack: 0.015, lp: [2800, 800], q: 1, grit: 0.35 });
      kit.buzz(d, t + 0.03, { f0: 950, f1: 300, rate0: 44, rate1: 12, dur: 0.5, gain: 0.26 * v, q: 1.4 });
      kit.debris(d, t + 0.15, 4, 0.8, 0.26 * v, 800);
    });

  add('kilnDie', 'Foundry collapse', 'A port bursts, three detonations walk through the hull faster and higher while the core winds up, a third of a second of nothing, then the whole foundry goes in a vast metallic boom that rolls on for two seconds.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const ac = kit.ac;
      // Stage one: the last port.
      kit.crunch(d, t, 0.2, 0.4 * v, 2600);
      kit.boom(d, t, { f0: 185, f1: 70, dur: 0.3, gain: 0.5 * v, attack: 0.003, body: 0.6, grit: 0.7 });
      // Stage two: detonations walking through it, closer together, higher, louder.
      [[0.34, 160, 0.36], [0.6, 185, 0.44], [0.82, 215, 0.52]].forEach(function (x) {
        kit.boom(d, t + x[0], { f0: x[1], f1: x[1] * 0.45, dur: 0.18, gain: x[2] * v, attack: 0.002, body: 0.6, grit: 0.7 });
      });
      // The core running away: audible from the start, peaks at 1.04 s, dead at 1.08 s.
      const s0 = t + 0.2, s1 = t + 1.04, cut = t + 1.08;
      const osc = ac.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(55, s0);
      osc.frequency.exponentialRampToValueAtTime(E4, cut);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
      lp.frequency.setValueAtTime(300, s0);
      lp.frequency.exponentialRampToValueAtTime(2800, cut);
      const ch = chopper(kit, s0, cut - s0, 'square', 9, 60, 0.4);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.05 * v + 0.0001, s0);
      g.gain.linearRampToValueAtTime(0.36 * v + 0.0001, s1);
      g.gain.linearRampToValueAtTime(0.0001, cut);
      const s = ac.createGain(); s.gain.value = 0.2;
      osc.connect(lp); lp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      kit.track(osc, s0, cut - s0);
      // Stage three, after a real gap: everything.
      const tb = t + 1.42;
      kit.slam(d, tb, 0.75 * v);
      kit.boom(d, tb, { f0: 170, f1: 45, dur: 1.9, gain: 0.8 * v, attack: 0.003, sweep: 0.45, body: 0.8, grit: 1 });
      kit.crunch(d, tb, 0.9, 0.5 * v, 2800);
      kit.metal(d, tb, 73.4, 1.8, 0.35 * v);
      kit.boom(d, tb + 0.3, { f0: 135, f1: 50, dur: 1.4, gain: 0.45 * v, attack: 0.1, sweep: 0.7, body: 0.8, grit: 1 });
      kit.rumble(d, tb + 0.03, { lp0: 1500, lp1: 240, dur: 1.9, gain: 0.5 * v, attack: 0.04, shape: 1.6, roll: 0.9, pink: true });
      kit.debris(d, tb + 0.4, 4, 1.4, 0.34 * v, 700);
    });

  // ================================================================= others
  add('zap', 'Live wire', 'A harsh stuttering mains buzz with a jolt at the front and a few sparks spitting off it.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const ac = kit.ac, dur = 0.32;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.1;
      const ch = chopper(kit, t, dur, 'square', 43, 37, 0.5);
      const g = ac.createGain(); ad(g, t, 0.004, 0.42 * v, dur - 0.004);
      const s = ac.createGain(); s.gain.value = 0.35;
      [B2, 185.0].forEach(function (f) {
        const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f;
        osc.connect(bp); kit.track(osc, t, dur);
      });
      bp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      kit.buzz(d, t, { f0: 2200, f1: 1300, rate0: 100, rate1: 100, dur: 0.28, gain: 0.36 * v, q: 2 });
      kit.boom(d, t, { f0: 225, f1: 120, dur: 0.1, gain: 0.25 * v, attack: 0.002, body: 0.5, grit: 0.4 });
      for (let k = 0; k < 3; k++) {
        nz(kit, d, t + 0.04 + k * 0.08 + rnd(0, 0.04), { buf: kit.white, type: 'highpass', f0: 3000, q: 0.7, dur: 0.012, gain: 0.28 * v, attack: 0.001 });
      }
    });

  add('courierPass', 'Armoured flyby', 'Two bright glints, then a chugging two-note engine tone rushes up, drops in pitch as it passes and is gone.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      const ac = kit.ac, dur = 1.5;
      tone(kit, d, t, { type: 'triangle', f0: B5, dur: 0.12, gain: 0.12 * v, attack: 0.002 });
      tone(kit, d, t + 0.1, { type: 'triangle', f0: E6, dur: 0.2, gain: 0.12 * v, attack: 0.002 });
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.5;
      lp.frequency.setValueAtTime(600, t);
      lp.frequency.linearRampToValueAtTime(2300, t + 0.72);
      lp.frequency.linearRampToValueAtTime(480, t + dur);
      const ch = chopper(kit, t, dur, 'square', 19, 15, 0.35);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.3 * v, t + 0.72);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const s = ac.createGain(); s.gain.value = 0.15;
      [[B3, 1], [E4 * 1.004, 0.8], [B2, 0.7]].forEach(function (x) {
        const osc = ac.createOscillator(); osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(x[0] * 1.06, t);
        osc.frequency.setValueAtTime(x[0] * 1.06, t + 0.55);
        osc.frequency.exponentialRampToValueAtTime(x[0] * 0.94, t + 0.95);
        const m = ac.createGain(); m.gain.value = x[1];
        osc.connect(m); m.connect(lp);
        kit.track(osc, t, dur);
      });
      lp.connect(ch); ch.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
    });

  add('courierDie', 'Strongbox burst', 'An armoured case cracking open with a clang, and its cargo spilling out in a tumbling cascade of chimes.',
    function (d, t, o, kit) {
      const v = vol(o); if (v < 0.002) return;
      kit.crunch(d, t, 0.2, 0.4 * v, 2800);
      kit.boom(d, t, { f0: 205, f1: 85, dur: 0.3, gain: 0.5 * v, attack: 0.003, body: 0.6, grit: 0.5 });
      kit.metal(d, t, G3, 0.4, 0.3 * v);
      for (let k = 0; k < 7; k++) {
        const deg = Math.max(2, 9 - k - Math.floor(rnd(0, 2.99)));
        tone(kit, d, t + 0.09 + k * 0.075 + rnd(0, 0.035), { type: 'triangle', f0: pent(deg), dur: 0.16, gain: (0.22 - k * 0.012) * v, attack: 0.002 });
      }
    });

  add('cleared', 'Iron resolve', 'One deep struck chord on open E that slowly darkens, with a single high note stepping up to settle on top: a weight set down.',
    function (d, t, o, kit) {
      const ac = kit.ac, dur = 2.6;
      kit.boom(d, t, { f0: E3, f1: E2, dur: 0.7, gain: 0.6, attack: 0.008, sweep: 0.5, body: 0.6, grit: 0.6 });
      kit.metal(d, t, E2, 1.6, 0.2);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(1600, t);
      lp.frequency.exponentialRampToValueAtTime(260, t + dur);
      const g = ac.createGain(); ad(g, t, 0.02, 0.4, dur - 0.02);
      const s = ac.createGain(); s.gain.value = 0.3;
      [[E2, 1], [B2 * 0.998, 0.8], [E3 * 1.004, 0.7]].forEach(function (x) {
        const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = x[0];
        const m = ac.createGain(); m.gain.value = x[1];
        osc.connect(m); m.connect(lp);
        kit.track(osc, t, dur);
      });
      lp.connect(g); g.connect(d); g.connect(s); s.connect(kit.grit);
      // D steps up to E and stays.
      tone(kit, d, t + 0.02, { type: 'triangle', f0: D4, dur: 0.5, gain: 0.16, attack: 0.01 });
      tone(kit, d, t + 0.46, { type: 'triangle', f0: E4, dur: 1.8, gain: 0.2, attack: 0.012 });
      tone(kit, d, t + 0.46, { type: 'sine', f0: B4, dur: 1.5, gain: 0.07, attack: 0.012 });
    });
})();
