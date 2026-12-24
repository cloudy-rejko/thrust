// Music for Thrust: the conductor that plays the score. All of it is synthesised, there are no sound files.
// One score with two gears. The works (music-forge.js) is the music of ordinary play, the motor (music-redline.js) the music of the fights. music-score.js says which wave gets
// which, holds the figures that join them, and gives every fight a tempo in a simple ratio to the works of its act.
// It sits in front of THRUST_MUSIC (music.js). ?music=plain in the address passes everything on to the old single track, for comparing.
// The final boss keeps its own score (THRUST_MUSIC.score, slScore in sleeper.js): while it plays this one is silent, and the old player plays it as before.
//
// How it is written: design/music-handover.md. In short: a section is a tempo, a tonic and a list of layers. A layer is an instrument, one or more lines of notes, and a rule that
// says when it plays: on: m => m.level > 0. m is how the game stands, in the words of a musician (see READING). Layers come and go at the start of a bar (or beat), sections change on a beat.
//
// What is struck (drums, steel, bursts of noise) is always the same sound, so it is worked out once when the page loads and then only replayed: see bake(). What holds its tone sounds live:
// it is built when its side of the score comes in, a piece at a time, and taken down when the side has gone.
'use strict';
(function () {
  const base = window.THRUST_MUSIC, S = window.THRUST_SOUND; if (!base || !S) return;
  const AHEAD = 0.16, E1 = 41.203; let D = null;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, hz = n => E1 * Math.pow(2, n / 12); // note 0 is the lowest E of a bass, 41 Hz

  // ---------- the instruments ----------
  const RAW_ = {};
  function toolbox(ac, live, dry) { // dry: without room and echo, for bake()
    let q = 91; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647; // its own chance, so that it takes nothing from the game's
    const k = { ac, live, lane: 'a', outs: [], sweeps: [] }, now = () => live ? ac.currentTime : -1;
    const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
    const filt = (type, f, r) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = r || 0.7; return b; };
    const osc = (type, f, det) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f || 100; if (det) o.detune.value = det; o.start(); k.srcs.push(o); return o; };
    const drive = d => { const s = ac.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) c[i] = Math.tanh(d * (i / 511.5 - 1)) / Math.tanh(d); s.curve = c; return s; }; // no oversampling: it costs ten times as much, and what comes in has been through a low filter already
    const chain = (...n) => { for (let i = 0; i + 1 < n.length; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
    k.srcs = []; const made = RAW_[ac.sampleRate] = RAW_[ac.sampleRate] || {}; if (!made.noise) { made.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = made.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; } k.noiseBuf = made.noise; // kept for the next time: the mix is built anew after every pause
    const white = rate => { const n = ac.createBufferSource(); n.buffer = k.noiseBuf; n.loop = true; n.playbackRate.value = rate || 1; n.start(0, rnd()); k.srcs.push(n); return n; };
    k.mix = gain(1);
    // the room: a big dark one, and an echo in time with the music
    // One channel, since a second one costs twice as much; the width comes from a second reflection, a little later, on the other side
    k.room = gain(1); k.room.channelCount = 1; k.room.channelCountMode = 'explicit'; if (!dry) { const len = Math.floor(ac.sampleRate * 1.9); if (!made.ir) { made.ir = ac.createBuffer(1, len, ac.sampleRate); const d = made.ir.getChannelData(0); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((rnd() * 2 - 1) - lp) * (0.34 - 0.26 * t); d[i] = lp * Math.pow(1 - t, 2.2); } }
      const cv = ac.createConvolver(), late = ac.createDelay(0.1), side = v => { if (!ac.createStereoPanner) return gain(1); const p = ac.createStereoPanner(); p.pan.value = v; return p; }; late.delayTime.value = 0.019; cv.buffer = made.ir; chain(k.room, filt('highpass', 110), cv, side(-0.75), gain(0.62), k.mix); chain(cv, late, side(0.75), gain(0.58), k.mix); }
    if (!dry) { const inn = k.echo = gain(1), d = k.delay = ac.createDelay(2), fb = gain(0.36), lp = filt('lowpass', 1700); chain(inn, d, lp, fb, d); chain(lp, filt('highpass', 180), k.mix); d.delayTime.value = 0.4; } else k.echo = gain(1);
    k.bus = (v, to) => { const g = gain(v === undefined ? 1 : v); g.connect(to || k.mix); return g; };
    k.sweep = (type, f, r, to) => { // a filter a whole group goes through, which the state of the game turns
      const b = filt(type, f, r); let was = f; k.sweeps.push({ b, to: to || k.mix, on: false }); slow(b.frequency); b.to = (v, t, tau) => { if (Math.abs(v / was - 1) < 0.03) return; was = v; b.frequency.setTargetAtTime(v, t, tau || 0.3); }; return b; };
    k.fader = (v, to) => { const g = gain(v); g.connect(to || k.mix); let was = v; g.to = (x, t, tau) => { if (Math.abs(x - was) < 0.01) return; was = x; g.gain.setTargetAtTime(x, t, tau || 0.3); }; return g; };
    k.duck = (g, t, to, back) => { if (t < g.till && to > g.to_) return; g.to_ = to; g.till = t + 0.05 + back * 1.5; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(to, t, 0.006); g.gain.setTargetAtTime(1, t + 0.05, back); }; // a drum pushes the rest aside
    function outlet(o) { const g = gain(o.v === undefined ? 1 : o.v); let n = g; if (ac.createStereoPanner && !dry) { n = ac.createStereoPanner(); n.pan.value = o.pan || 0; } else n = gain(1); const outs = [n]; n.connect(o.to || k.mix); g.connect(n); for (const [v, to] of [[o.room, k.room], [o.echo, k.echo]]) if (v) { const q = gain(v); n.connect(q); q.connect(to); outs.push(q); } k.outs.push(...outs); return g; }
    // A voice that is silent is unplugged, and a browser computes nothing for what is not plugged in. voices: every voice there is, looked through once a second
    k.voices = []; k.shots = Array.from({ length: 10 }, () => ({ g: null, end: 0 })); let shot = 0; const plug = (x, from, to) => { x.from = from; x.to = to; x.on = false; x.w = 0; k.voices.push(x); return x; }, wake = x => { if (!x.on) { x.on = true; x.from.connect(x.to); } };
    k.dust = []; k.rest = t => { for (let i = k.dust.length; i--;) if (t > k.dust[i].end) { k.dust[i].g.disconnect(); k.dust.splice(i, 1); } /* a struck note that is over is unplugged, or it is worked out for ever, see sweep() in sound.js */ for (let i = 0; i < k.voices.length; i++) { const x = k.voices[i]; if (x.on && t > x.end + 0.3) { x.on = false; x.from.disconnect(); } } };
    k.hush = (t, tau) => { for (let i = 0; i < k.voices.length; i++) { const x = k.voices[i]; if (x.g && x.end > t + tau * 3) { x.g.cancelScheduledValues(t); x.g.setTargetAtTime(0, t, tau); x.end = t + tau * 7; } else if (x.gs && x.end > t + 0.6) { for (let j = 0; j < x.gs.length; j++) { x.gs[j].cancelScheduledValues(t); x.gs[j].setTargetAtTime(0, t, tau * 1.5); } x.end = t + tau * 9; } } for (const x of k.shots) if (x.g && x.end > t + 0.6) { x.g.setTargetAtTime(0, t, tau * 1.5); x.end = t; } }; // whatever is still held lets go
    const slow = p => { try { p.automationRate = 'k-rate'; } catch (e) {} return p; }; // a filter that is worked out anew for every single sample costs ten times as much, and nobody hears the difference
    // Every loudness is moved by setTargetAtTime: it starts from wherever the value is, so a note that cuts another short makes no click.
    const env = (p, t, v, a) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, a / 3); };
    const fall = (p, t, d) => p.setTargetAtTime(0, t, d / 4.6);
    function free(vs, t) { // the voice that has been quiet the longest. Its old schedule is thrown away now and then, for browsers that never do it themselves
      let b = vs[0]; for (let i = 1; i < vs.length; i++) if (vs[i].end < b.end) b = vs[i];
      if (live && ++b.n > 24 && b.end < now() - 0.05) { b.n = 0; for (let i = 0; i < b.ps.length; i++) b.ps[i].cancelScheduledValues(0); } return b; }
    // A drum: a tone that falls onto its pitch, driven hard so that a small speaker plays its overtones, with a thump of dark noise and a knock. note: how far above f it is tuned
    k.drum = o => { const out = outlet(o), sh = drive(o.drive || 3), lp = filt('lowpass', o.lp || 1400), vs = []; chain(sh, lp, out); const src = white(0.7);
      for (let i = 0; i < (o.n || 2); i++) { const a = osc('sine', o.f), b = osc('triangle', o.f * 2.76), g = gain(0), bg = gain(0), tf = filt('lowpass', o.thump || 520, 0.9), tg = gain(0), cf = filt('bandpass', o.knockF || 1700, 0.8), cg = gain(0), sum = gain(1), top = gain(1); chain(a, g, sum); chain(b, bg, sum); chain(src, tf, tg, top); chain(src, cf, cg, top); vs.push({ a, b, g: g.gain, bg: bg.gain, tg: tg.gain, cg: cg.gain, end: 0, n: 0, ps: [g.gain, bg.gain, tg.gain, cg.gain, a.frequency, b.frequency], p: plug({ end: 0 }, sum, sh), q: plug({ end: 0 }, top, out) }); }
      return { kind: 'drum', play(t, n, v) { const x = free(vs, t), f = o.f * Math.pow(2, n / 12), d = o.dec || 0.4; x.end = t + d * 1.3; wake(x.p); wake(x.q); x.p.end = x.q.end = x.end;
        x.a.frequency.cancelScheduledValues(t); x.a.frequency.setValueAtTime(f * (o.drop || 2.6), t); x.a.frequency.setTargetAtTime(f, t, o.fall || 0.022); x.b.frequency.cancelScheduledValues(t); x.b.frequency.setValueAtTime(f * 2.76, t);
        env(x.g, t, v, 0.004); fall(x.g, t + 0.012, d); env(x.bg, t, v * (o.body === undefined ? 0.3 : o.body), 0.003); fall(x.bg, t + 0.008, d * 0.45); env(x.tg, t, v * (o.thud === undefined ? 0.8 : o.thud), 0.003); fall(x.tg, t + 0.01, o.thudLen || 0.12); env(x.cg, t, v * (o.knock === undefined ? 0.4 : o.knock), 0.0015); fall(x.cg, t + 0.004, 0.025); return x.end; } }; };
    // Struck steel: tones that do not fit together, the high ones gone first, and the blow itself
    k.steel = o => { const out = outlet(o), lp = filt('lowpass', o.lp || 3200), hp = filt('highpass', o.hp || 90), vs = [], rs = o.ratios || [1, 1.483, 2.317, 2.94, 3.86], src = white(1.1); chain(lp, hp, out);
      for (let i = 0; i < (o.n || 2); i++) { const os = [], gs = [], sum = gain(1), top = gain(1); for (let j = 0; j < rs.length; j++) { const a = osc(j ? 'sine' : o.type || 'triangle', o.f * rs[j]), g = gain(0); chain(a, g, sum); os.push(a.frequency); gs.push(g.gain); } const bf = filt('bandpass', o.hitF || 2100, 0.9), bg = gain(0); chain(src, bf, bg, top); vs.push({ os, gs, bg: bg.gain, end: 0, n: 0, ps: os.concat(gs, [bg.gain]), p: plug({ end: 0, gs }, sum, lp), q: plug({ end: 0 }, top, out) }); }
      return { kind: 'steel', play(t, n, v) { const x = free(vs, t), f = o.f * Math.pow(2, n / 12), d = o.dec || 0.5; x.end = t + d * 1.3; wake(x.p); wake(x.q); x.p.end = x.end; x.q.end = t + 0.3; for (let j = 0; j < rs.length; j++) { x.os[j].cancelScheduledValues(t); x.os[j].setValueAtTime(f * rs[j], t); env(x.gs[j], t, 0.5 * v / Math.pow(j + 1, o.dull || 0.8), 0.003); fall(x.gs[j], t + 0.008, d / (1 + 0.5 * j)); } env(x.bg, t, v * (o.hit === undefined ? 0.5 : o.hit), 0.0015); fall(x.bg, t + 0.004, o.hitLen || 0.03); return x.end; } }; };
    // Noise through a filter that may travel: hats, chains, claps, gusts. note: how far the filter is moved, in semitones
    k.noise = o => { const out = outlet(o), vs = [], src = white(o.rate || 1); for (let i = 0; i < (o.n || 2); i++) { const f = filt(o.type || 'bandpass', o.f, o.q || 0.8), g = gain(0); chain(src, f, g); slow(f.frequency); vs.push(plug({ f: f.frequency, g: g.gain, end: 0, n: 0, ps: [f.frequency, g.gain] }, g, out)); }
      return { kind: 'noise', play(t, n, v, dur) { const x = free(vs, t), f = o.f * Math.pow(2, n / 12), long = o.hold ? dur : 0, a = o.att === true ? long * 0.9 : o.att || 0.002, d = o.dec || 0.05; x.end = t + a + Math.max(0, long - a) + d; wake(x); x.f.cancelScheduledValues(t); x.f.setValueAtTime(f, t); if (o.f2) x.f.exponentialRampToValueAtTime(o.f2, t + Math.max(a, long) + d * 0.5);
        x.g.cancelScheduledValues(t); if (a > 0.3) for (let j = 1; j < 9; j++) x.g.setTargetAtTime(v * j / 8, t + a * (j - 1) / 8, a / 20); else if (o.att) x.g.setTargetAtTime(v, t, a / 3); else x.g.setTargetAtTime(v, t, a / 3); fall(x.g, t + Math.max(a * (o.att ? 1 : 3), long), d); return x.end; } }; };
    // Tones that hold: basses, horns, bows, pads, arpeggios. A note: rise, hold while it lasts, let go. The filter opens with the note (lo to hi) and sinks to mid.
    k.tones = (o, ins_) => { const out = outlet(o), vs = [], a0 = o.att || 0, os = o.osc || [['sawtooth', 1, 0, 0.5], ['sawtooth', 1, 7, 0.5]], fly = { open: 1 }, src = o.scrape ? white(0.8) : null, hp = filt('highpass', o.hp || 40);
      if (o.drive && !o.each) chain(hp, drive(o.drive), filt('lowpass', o.top || 3000, 0.5), out); else hp.connect(out);
      const voice = i => { const sum = gain(1), lp = filt('lowpass', 400, o.q || 0.9), fs = []; let g = gain(0); const vg = a0 > 0.3 ? slow(g.gain) : g.gain, ps = [vg, lp.frequency]; for (const [type, m, det, v] of os) { const a = osc(type, 100, det); chain(a, gain(v), sum); fs.push([a.frequency, m]); ps.push(a.frequency); }
        if (o.vib) { const l = osc('sine', o.vib + i * 0.37), d = gain(o.vibD || 6); l.connect(d); for (const x of k.srcs.slice(-os.length - 1, -1)) d.connect(slow(x.detune)); } // looked at 375 times a second, not 48000 times: that alone was half the cost of the horn
        if (src) { const sq = osc('square', 100), sg = gain(0.5), ng = gain(0.5); chain(sq, sg, ng.gain); chain(src, ng, filt('bandpass', o.scrapeF || 700, 0.7), gain(o.scrape), sum); fs.push([sq.frequency, 1]); ps.push(sq.frequency); } // noise chopped at the pitch of the note: steel dragged over steel
        if (o.each) { const sh = drive(o.drive); chain(sum, lp, g, sh); g = sh; } else chain(sum, lp, g); for (const x of fs) slow(x[0]); slow(lp.frequency); vs.push(plug({ fs, lp: lp.frequency, g: vg, end: 0, n: 0, ps }, g, hp)); }; voice(0); fly.more = () => vs.length < (o.n || 2) && (voice(vs.length), true); // the other voices are built after the first, one at a time
      fly.kind = 'tones'; fly.play = (t, n, v, dur, slide) => { if (vs.length < (o.n || 2) && free(vs, t).end > t - 0.05) ins_.more(); const x = vs.length === 1 ? vs[0] : free(vs, t), f = hz(n + 12 * (o.oct || 0)), a = o.att || 0.006, rel = o.rel || 0.08, len = o.dec ? Math.min(dur, o.len || dur) : dur; if (vs.length === 1 && live && ++x.n > 40 && x.end < now() - 0.05) { x.n = 0; for (let i = 0; i < x.ps.length; i++) x.ps[i].cancelScheduledValues(0); }
        for (let i = 0; i < x.fs.length; i++) { const p = x.fs[i][0]; p.cancelScheduledValues(t); if (slide || o.glide) p.setTargetAtTime(f * x.fs[i][1], t, slide ? 0.045 : o.glide); else p.setValueAtTime(f * x.fs[i][1], t); }
        const op = fly.open, hi = clamp((o.hi || 900) * op * (0.55 + 0.45 * v), 60, 9000), mid = clamp((o.mid || o.hi * 0.6 || 500) * op, 50, 8000), lo = clamp((o.lo || 200) * (0.5 + 0.5 * op), 40, 6000); x.lp.cancelScheduledValues(t); if (a < 0.04) x.lp.setTargetAtTime(hi, t, 0.004); else { x.lp.setTargetAtTime(lo, t, 0.02); x.lp.setTargetAtTime(hi, t + 0.05, Math.max(0.03, (o.bloom || a) / 2)); } x.lp.setTargetAtTime(a < 0.04 ? mid : Math.min(mid, hi), t + (a < 0.04 ? 0.014 : Math.max(0.06, o.bloom || a) * 1.6), o.fdec || 0.12);
        x.g.cancelScheduledValues(t); x.g.setTargetAtTime(v, t, a / 3); if (o.dec) x.g.setTargetAtTime(v * (o.sus || 0), t + a * 1.2, o.dec / 3); x.g.setTargetAtTime(0, t + Math.max(a * 1.4, len - Math.min(0.02, len * 0.1)), rel / 3); x.end = t + Math.max(a * 1.4, len) + rel * 1.4; wake(x); return x.end; };
      return fly; };
    // Struck things: the sounds bake() has made, replayed. A note between two of them is played a little faster or slower.
    function struck(kind, o) { const key = keyOf(kind, o); let x = null; return { kind, key, o, open: 1, play(t, n, v) { const all = BAKED[key]; if (!all) return; const set = v < 0.68 && all.soft.length ? all.soft : all.hard; if (!x) { const from = k.outs.length, out = outlet(o); x = plug({ end: 0 }, gain(1), out); x.w = 2 * k.outs.splice(from).length; }
        let b = set[0]; for (let i = 1; i < set.length; i++) if (Math.abs(set[i].n - n) < Math.abs(b.n - n)) b = set[i]; const rate = Math.pow(2, (n - b.n) / 12), s = ac.createBufferSource(), g = ac.createGain(), end = t + b.buf.duration / rate; s.buffer = b.buf; if (rate !== 1) s.playbackRate.value = rate; g.gain.value = v / b.v; s.connect(g); g.connect(x.from); s.start(t); if (live) k.dust.push({ g, end: end + 0.1 });
        x.end = Math.max(x.end, end); wake(x); if (end > t + 0.9) { const q = k.shots[shot = (shot + 1) % k.shots.length]; q.g = g.gain; q.end = end; } } }; }
    // What holds its tone is built when it is first needed, and can be taken down again
    function living(kind, make, o) { let real = null, mine = null; const ins = { kind, open: 1, side: k.lane, get built() { return !!real; }, rings: now => !!mine && mine.voices.some(x => x.end > now - 0.1), make() { if (!real) { mine = { srcs: [], voices: [], outs: [] }; ins.keep(() => { real = make(o, ins); return true; }); k.built = (k.built || 0) + 1; return true; } return ins.more(); }, // true: there was something to build
        more: () => !!real.more && ins.keep(real.more), keep(f) { const a = k.srcs.length, b = k.voices.length, c = k.outs.length, did = f(), each = o.osc ? o.osc.length * 3 + 6 + (o.vib ? 3 : 0) + (o.scrape ? 12 : 0) + (o.each ? 2 : 0) : 10; mine.srcs.push(...k.srcs.splice(a)); mine.outs.push(...k.outs.splice(c)); for (const x of k.voices.slice(b)) { x.w = each; mine.voices.push(x); } return did; },
        play(t, n, v, dur, slide) { if (!real) ins.make(); real.open = ins.open; real.play(t, n, v, dur, slide); }, stop(t) { if (mine) for (const q of mine.srcs) try { q.stop(t); } catch (e) {} },
        free() { if (!real) return false; ins.stop(ac.currentTime); for (const x of mine.voices) { if (x.on) x.from.disconnect(); const i = k.voices.indexOf(x); if (i >= 0) k.voices.splice(i, 1); } for (const q of mine.outs) q.disconnect(); real = mine = null; return true; } }; k.living.push(ins); return ins; }
    k.living = []; k.synth = { drum: k.drum, steel: k.steel, noise: k.noise }; for (const kind of ['drum', 'steel', 'noise', 'tones']) { const make = k[kind]; k[kind] = o => kind === 'tones' || o.hold ? living(kind, make, o) : struck(kind, o); }
    k.weigh = () => { let w = BASE_W; for (let i = 0; i < k.voices.length; i++) if (k.voices[i].on) w += k.voices[i].w; return w; };
    Object.assign(k, { gain, filt, osc, drive, chain, white, outlet }); return k;
  }

  // ---------- what is struck, worked out once ----------
  // Each drum, each piece of steel and each burst of noise is played once by the instruments above, into a buffer: at the notes the score asks for (no note is more than two semitones from
  // one of them), a drum also softly, since it is driven less then. One after the other, off the main thread, while the page loads. Kept for as long as the page is open, whatever becomes of the mix.
  const BAKED = window.THRUST_STRUCK = window.THRUST_STRUCK || {}, BRATE = 48000, BASE_W = 260, SKIP = { to: 1, v: 1, room: 1, pan: 1, echo: 1 };
  function keyOf(kind, o) { return kind + JSON.stringify(o, (k, v) => SKIP[k] ? undefined : v); }
  async function bake() {
    const Off = window.OfflineAudioContext; if (!D || !Off) return; prepare(D); const jobs = {}, rig = D.build(toolbox(new Off(1, 128, BRATE), false, true)), note = (ins, n) => { if (ins && ins.key) (jobs[ins.key] = jobs[ins.key] || { ins, notes: new Set() }).notes.add(n); };
    for (const sec of D.list) for (const L of sec.layers) for (const T of L.tables) for (const p of T.p) if (p) for (const n of p) for (const root of T.drums ? [0] : sec.roots || [sec.root]) note(rig[L.i], n + (L.tr || 0) + root);
    for (const name in rig) { const ins = rig[name]; if (ins && ins.key) for (const n of (D.also || {})[name] || [0]) note(ins, n); }
    for (const key in jobs) { if (BAKED[key]) continue; const { ins, notes } = jobs[key], o = Object.assign({}, ins.o, { room: 0, echo: 0, pan: 0, v: 1, to: undefined, n: 1 }), at = []; for (const n of [...notes].sort((a, b) => a - b)) if (!at.length || n > at[at.length - 1].hi) at.push({ n, hi: n + 4 }); for (const q of at) { q.n = Math.max(...[...notes].filter(n => n <= q.n + 2)); }
      const levels = ins.kind === 'drum' ? [0.45, 0.9] : [0.9], long = 0.06 + Math.max((o.dec || 0.4) * 1.45, (o.thudLen || 0) * 1.5, 0.08) + (o.att || 0), ac = new Off(1, Math.ceil(BRATE * long * at.length * levels.length) + 128, BRATE), k = toolbox(ac, false, true), real = k.synth[ins.kind](o); k.mix.connect(ac.destination); let i = 0;
      for (const v of levels) for (const q of at) real.play(long * i++, q.n, v, 0);
      const all = (await ac.startRendering()).getChannelData(0), len = Math.floor(BRATE * long); i = 0; const set = { hard: [], soft: [] };
      for (const v of levels) for (const q of at) { const from = Math.round(BRATE * long * i++); let end = len, top = 0; for (let j = 0; j < len; j++) { const a = Math.abs(all[from + j]); if (a > top) top = a; } while (end > 256 && Math.abs(all[from + end - 1]) < top * 0.0015) end--; const buf = ac.createBuffer(1, end, BRATE), d = buf.getChannelData(0), f = Math.min(480, end >> 2); for (let j = 0; j < end; j++) d[j] = all[from + j] * (end - j < f ? (end - j) / f : 1); (v < 0.6 ? set.soft : set.hard).push({ n: q.n, v, buf }); }
      BAKED[key] = set; }
  }

  // ---------- the notes ----------
  // A drum line is one sign for each step: 1 to 9 how hard, a point for a rest. "9..4 .7.. | ...". Spaces and bars are only for the eye.
  // A line of tones is words: 0 a note so many semitones above the tonic, _ goes on holding it, . a rest, 0+7+12 several at once. After it: ! hard, , soft, ~ slides there from the note before.
  // u: how many steps a sign stands for (4: one for each beat; 16: one for each bar of sixteen).
  function compile(text, u) {
    const drums = /^[.\d\s|]+$/.test(text) && /[.\d]{3}/.test(text), w = drums ? text.replace(/[\s|]/g, '').split('') : text.replace(/\|/g, ' ').trim().split(/\s+/), n = w.length * u, L = { len: n, v: new Float32Array(n), d: new Uint16Array(n), p: new Array(n).fill(null), s: new Uint8Array(n), text, drums };
    for (let i = 0; i < w.length; i++) { const c = w[i], s = i * u; if (c === '.' || c === '_') continue; if (drums) { L.v[s] = c / 9; L.p[s] = [0]; L.d[s] = u; continue; }
      const m = /^([-\d+]+)([!,~]*)$/.exec(c); if (!m) throw new Error('music: ' + c + ' in ' + text); L.p[s] = m[1].split('+').map(Number); L.v[s] = /!/.test(m[2]) ? 1 : /,/.test(m[2]) ? 0.5 : 0.76; L.s[s] = /~/.test(m[2]) ? 1 : 0; let d = 1; while (i + d < w.length && w[i + d] === '_') d++; L.d[s] = d * u; }
    return L;
  }
  function prepare(D) { // the texts of the score into tables, once
    if (D.ready) return; D.ready = true; D.list = []; D.wrong = [];
    for (const key in D.sections) for (const [i, sec] of [].concat(D.sections[key]).entries()) { sec.key = key; sec.id = Array.isArray(D.sections[key]) ? key + (sec.name || i + 1) : key; sec.side = sec.side || 'a'; sec.steps = sec.steps || 16; sec.beat = sec.beat || 4; sec.phrase = sec.phrase || 4; sec.root = sec.root || 0; D.list.push(sec);
      for (const L of sec.layers) { L.n = L.n || L.i; L.v = L.v === undefined ? 1 : L.v; L.tables = L.lines.map(x => compile(x, L.u || 1)); for (const T of L.tables) if (T.len % sec.steps) D.wrong.push(sec.id + '/' + L.n + ': ' + T.len + ' % ' + sec.steps + ' > 0: ' + T.text.slice(0, 40)); } }
    if (D.wrong.length) console.warn(D.wrong.join('\n'));
  }

  // ---------- how the game stands, for a musician ----------
  // READING, what a rule may ask:
  //   scene  title pause play boss mini cards cleared lost over won, or silent     act 0 to 3    wave    grow 0 to 1: how far into the act
  //   level  0 nobody near, 1 enemies near, 2 many or bad     heat 0 to 1 the same without steps     quiet  a wave that wants hardly any music
  //   speed  0 to 1      fast  true while it is high     rams  how many in a row, up to 8      roll  three or more
  //   low    the shield is nearly gone      down  it is gone      last  the end of the wave is near      part  how much of a boss is broken, 0 to 1
  //   gasp   the shield went just now, three seconds long: everything stops. After that the music goes on, without its top. Not more often than every 25 seconds: a shield near zero comes and goes
  //   ramAge  seconds since the last ram     downT  seconds since the shield went
  //   warn   the shield is nearly gone, but only for the first nine seconds: a pilot who likes to ram flies like that a third of the time, and a warning that never ends is none
  //   bars   since the section began     fight  the wave is one of the motor's     geared  it is not, but it has become one: many of them for some seconds, see GEAR
  const RAW = () => ({ scene: 'title', act: 0, wave: 1, heat: 0, speed: 0, rams: 0, shield: 1, left: 0, part: 0, quiet: false, fight: false, still: false, who: -1 }), FAST = [0.56, 0.62, 0.7, 0.74]; // FAST: what counts as fast in each act, since the ship gets faster with its cards
  function reading() { return { scene: 'title', act: 0, wave: 1, grow: 0, level: 0, heat: 0, quiet: false, speed: 0, fast: false, rams: 0, roll: false, low: false, down: false, last: false, part: 0, bars: 0, calmT: 0, slowT: 0, wellT: 0, lowT: 0, downT: 0, rollT: 0, ramAge: 99, ramsWas: 0, gaspT: 99, gaspOn: false, gasp: false, warn: false, fight: false, geared: false, fury: 0, hotT: 0, coolT: 0, gearT: 99 }; }
  const GEAR = { up: 0.44, wait: 3, down: 0.2, rest: 4, least: 14, gap: 18, first: 9 }; // from which fury on, for how many seconds, the works change into the motor's gear; under how many enemies, for how long, they change back; how long either lasts at least. first: how much of the gap a new wave starts with
  function read(m, r, dt) { // steps up at once, steps down only after a while: the music must not flap
    m.scene = r.scene; m.act = r.act; m.wave = r.wave; m.grow = clamp(((r.wave - 1) % 10) / 9, 0, 1); m.quiet = r.quiet; m.part = r.part; m.rams = Math.min(8, r.rams); if (r.rams >= 3) m.rollT = 3.5; else m.rollT -= dt; m.roll = m.rollT > 0; m.last = r.left >= 0.85; if (r.rams > m.ramsWas) m.ramAge = 0; else m.ramAge += dt; m.ramsWas = r.rams;
    m.heat += (r.heat - m.heat) * Math.min(1, dt * 3); m.speed += (r.speed - m.speed) * Math.min(1, dt * 2.5);
    const l = r.heat >= 0.4 ? 2 : r.heat >= 0.11 ? 1 : 0; /* one Burr far off is nobody */ if (l >= m.level) { m.level = l; m.calmT = 0; } else if ((m.calmT += dt) > 4) { m.level--; m.calmT = 2; }
    if (m.speed > FAST[Math.min(3, r.act)]) { m.fast = true; m.slowT = 0; } else if (m.speed < FAST[Math.min(3, r.act)] - 0.12 && m.fast && (m.slowT += dt) > 1.6) m.fast = false;
    if (r.shield <= 0.01) m.down = true; else if (r.shield > 0.12) m.down = false; if (r.shield < 0.22) { m.low = true; m.wellT = 0; } else if (r.shield > 0.4 && (m.wellT += dt) > 0.8) m.low = false;
    m.lowT = m.low ? m.lowT + dt : 0; m.downT = m.down ? m.downT + dt : 0; m.gaspT += dt; if (m.down && m.downT <= dt) { m.gaspOn = m.gaspT > 25; if (m.gaspOn) m.gaspT = 0; } m.gasp = m.down && m.gaspOn && m.downT < 3.2; m.warn = m.low && !m.down && m.lowT < 9;
    m.fury = m.heat + (m.low ? 0.14 : 0) + (m.fast ? 0.07 : 0) + (m.roll ? 0.05 : 0); m.gearT += dt; if (m.heat > 0.1 && m.fury > GEAR.up) m.hotT += dt; else m.hotT = Math.max(0, m.hotT - 2 * dt); m.coolT = m.heat < GEAR.down ? m.coolT + dt : 0; // going down asks for the enemies alone: a low shield and speed would hold the motor on when nobody is near
    if (r.scene !== 'play' || r.fight || r.quiet || r.still) { m.geared = false; m.hotT = 0; if (r.scene !== 'play') m.gearT = GEAR.first; } else if (!m.geared && m.hotT > GEAR.wait && m.gearT > GEAR.gap && !m.gasp && !m.last) { m.geared = true; m.gearT = 0; } else if (m.geared && m.coolT > GEAR.rest && m.gearT > GEAR.least) { m.geared = false; m.gearT = 0; }
    m.fight = r.fight || m.geared;
  }

  // ---------- the player ----------
  const URGENT = { lost: 2, over: 2, silent: 2, boss: 1, mini: 1, cleared: 1, fallen: 1, title: 1, pause: 1, won: 1, play: 1 }; // 2: on the next step, 1: on the next beat, the rest with the next bar
  const ACTION = { act: 1, fight: 1, boss: 1, mini: 1 }, TURN = { up: 1, down: 1 };
  function player(ac, dest, live) {
    prepare(D); const k = toolbox(ac, live), rig = D.build(k), m = reading(), r = RAW(), P = { m, r, rig, k, may: 2, thinT: 0, sec: null, bar: 0, step: 0, nextT: 0, solo: '', lastError: '', log: [], keep: !live, vol: 0 };
    // the end of the way: glue, room for what matters, the volume
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -9; comp.ratio.value = 2.5; comp.knee.value = 8; comp.attack.value = 0.012; comp.release.value = 0.18;
    const scoop = k.filt('peaking', 520, 0.45), yield_ = k.gain(1), swell = k.gain(1), out = k.gain(0); let swellWas = 1, side = '', left = null; const todo = []; scoop.gain.value = 0; const low = k.filt('lowshelf', 100), body = k.filt('peaking', 250, 0.7), face = k.filt('peaking', 850, 0.6), tone = (x, t) => { const v = D.voice[x]; [low, body, face].forEach((f, i) => { if (t < 0) f.gain.value = v[i]; else f.gain.setTargetAtTime(v[i], t, 0.15); }); }; tone('a', -1); // the weight goes where a tablet can play it
    k.chain(k.mix, k.filt('highpass', 34), low, body, face, comp, swell, scoop, yield_, out); out.connect(dest); // scoop: the middle steps back while a warning sounds
    let lastT = -1, lastVol = -1, stepS = 0.1, rams0 = 0, hits0 = 0, gasp0 = false, low0 = false, down0 = false, part0 = 0, level0 = 0, foesT = 0; const due = { ram: -1, low: -1, down: -1, back: -1, part: -1, foes: -1 }, live_ = {};
    const want = [], WANT = 6; for (let i = 0; i < WANT; i++) want.push({ d: 0, w: 0, end: 0 }); // every request for room keeps its own end, and the deepest that still runs counts
    P.give = (depth, long, t, wide) => { let q = want[0]; for (let i = 1; i < WANT; i++) if (want[i].end < q.end) q = want[i]; q.d = depth; q.w = depth * (wide !== undefined ? wide : depth < 9 ? 0.25 : 0.5); q.end = t + long;
      scoop.gain.cancelScheduledValues(t); yield_.gain.cancelScheduledValues(t); let at = t, tau = 0.02;
      for (let n = 0; n <= WANT; n++) { let d = 0, w = 0, next = Infinity; for (let i = 0; i < WANT; i++) { const x = want[i]; if (x.end > at + 0.001) { if (x.d > d) d = x.d; if (x.w > w) w = x.w; if (x.end < next) next = x.end; } } scoop.gain.setTargetAtTime(-d, at, tau); yield_.gain.setTargetAtTime(Math.pow(10, -w / 20), at, tau); if (next === Infinity) break; at = next; tau = 0.22; } };
    P.out = out; P.volume = (v, t, tau) => { if (Math.abs(v - lastVol) < 0.0005) return; lastVol = v; P.vol = v; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(v * 0.5, t, tau || 0.2); };
    const pick = name => { const S = D.sections, a = Math.min(3, r.act); return name === 'play' ? (m.fight ? S.fight : S.act)[a] : name === 'boss' ? S.boss[r.who >= 0 ? r.who : Math.min(2, a)] : name === 'mini' ? S.mini[r.who >= 0 ? r.who : a > 2 ? 1 : 0] : Array.isArray(S[name]) ? S[name][a] : S[name]; };
    const gearOf = sec => sec.late && r.act > 2 ? sec.late : sec.gear, bpmOf = sec => sec.gear ? D.work[Math.min(3, r.act)] * gearOf(sec) : sec.bpm; // every fight is so many beats to so many of the works
    const of = x => x.length ? x[Math.min(r.act, x.length - 1)] : x;
    // Which side of the score is there: the other one goes when its last tones are over, a piece at a time, so that never both are at work
    const lives = (x, sec) => k.living.filter(q => q.side === x && (!sec || sec.layers.some(L => rig[L.i] === q)));
    function come(x, sec) { if (x !== side) { if (side && live) left = { side, at: ac.currentTime + 3 }; side = x; if (left && left.side === x) left = null; if (x === 'b') for (const q of k.sweeps) if (!q.on) { q.on = true; q.b.connect(q.to); } tone(x, P.nextT); } if (live) { todo.length = 0; for (const q of lives(x, sec)) if (!q.built) todo.push(q); } }
    function clear(now) { if (!left || now < left.at) return; let rings = false; for (const q of lives(left.side)) if (q.rings(now)) rings = true; else if (q.free()) return; if (rings) return; if (left.side === 'b') for (const q of k.sweeps) if (q.on) { q.on = false; q.b.disconnect(); } left = null; }
    function enter(sec, t) { const from = P.sec, to = P.to; k.hush(t, from && from.side === 'b' && sec.side === 'a' ? 0.16 : URGENT[sec.key] ? 0.07 : 0.22); if (from && from.side === 'b' && !TURN[from.key] && sec.side === 'a' && D.leave) D.leave(rig, t);
      if (TURN[sec.key]) { sec.bpm = bpmOf(to); sec.root = sec.key === 'down' ? to.root : from.root < -3 ? from.root + 12 : from.root; } /* on the way up the old tonic holds to the end, and the new one is the news */ else sec.bpm = bpmOf(sec); come(TURN[sec.key] ? to.side : sec.side, TURN[sec.key] ? to : sec); P.fresh = !!(from && TURN[from.key]); P.sec = sec; P.step = 0; P.bar = TURN[sec.key] ? (from.key === 'act' || from.key === 'fight' ? sec.once - 1 : 0) : sec.vary ? r.wave * sec.vary % sec.phrase : 0; m.bars = 0; stepS = 60 / sec.bpm / sec.beat; P.stepS = stepS; for (const L of sec.layers) { L.live = false; L.T = null; }
      if (sec.echo) k.delay.delayTime.setTargetAtTime(sec.echo * stepS, t, 0.02); const g = D.play[sec.side]; if (g.enter) g.enter(rig, sec, m, t, stepS, from); if (P.keep) P.log.push({ t: +t.toFixed(4), section: sec.id, bpm: +sec.bpm.toFixed(2), beat: stepS * sec.beat, side: sec.side }); }
    function one(t) { // one step of the score
      let sec = P.sec; const want = r.scene, u = URGENT[want] || 0;
      if (want === 'silent') { P.after = true; if (sec) { k.hush(t, 0.3); P.sec = null; if (P.keep) P.log.push({ t: +t.toFixed(4), section: 'silent' }); } return 0.05; }
      let goal = pick(want); if (want === 'cleared' && (sec ? ACTION[sec.key] && sec.key !== 'act' && sec.key !== 'fight' || sec.key === 'fallen' : P.after)) goal = D.sections.fallen; if (want === 'cleared' && sec && (sec.key === 'cards' || (sec.key === 'cleared' || sec.key === 'fallen') && P.bar >= sec.once)) goal = pick('cards'); // the cadence is played once, and what follows it is the card screen, even before that is there
      const action = want === 'play' || want === 'boss' || want === 'mini';
      if (!sec) { P.after = false; enter(goal, t); sec = P.sec; }
      else if (goal !== sec) {
        if (TURN[sec.key] && action) { if (P.bar >= sec.once) { enter(goal, t); sec = P.sec; } } // the figure is played out, and leads into what it was for
        else { const inside = want === 'play' && (sec.key === 'act' || sec.key === 'fight'), busy = (sec.key === 'cleared' || sec.key === 'fallen') && P.bar < (action ? 1 : sec.once) && u < 2; // a cadence is played to its end, unless the next wave is there
          if (!busy && (u === 2 || P.step === 0 || u === 1 && !inside && P.step % sec.beat === 0)) { P.to = goal; const f = !action || TURN[sec.key] || goal.side === sec.side ? null : goal.side === 'b' ? 'up' : inside ? 'down' : null; enter(!f ? goal : f === 'down' ? D.sections.down[Math.min(3, r.act)] : D.sections.up[inside && sec.steps === 18 ? 3 : D.gears.indexOf(gearOf(goal))], t); sec = P.sec; } } }
      else if (sec.once && P.bar >= sec.once) P.bar = sec.then || 0; // it stays on its last bars
      const s = P.step, bar = P.bar, mine = D.play[sec.side], W = D.swell[sec.side];
      if (s % sec.beat === 0) { const act = sec.key === 'act' || sec.key === 'fight', b = sec.key === 'boss' || sec.key === 'mini', B = W[sec.key] || W.boss, w0 = act ? of(W.act[0]) * (m.quiet ? W.quiet || 1 : 1) : 0, x = act ? w0 + (of(W.act[1]) - w0) * Math.min(1, 0.32 * m.level + 0.2 * (m.fast ? 1 : 0) + 0.16 * (m.roll ? 1 : 0) + (m.last ? 0.3 : 0)) : b ? of(B[0]) + (of(B[1]) - of(B[0])) * Math.min(1, 1.3 * m.part) : W[sec.key] || 1; // the whole breathes: a fight is about 6 dB louder than calm mining
        if (Math.abs(x - swellWas) > 0.01) { const down = x < swellWas; swellWas = x; swell.gain.setTargetAtTime(x, t, bar || s || down ? 0.35 : 0.05); }
        if (mine.steer) mine.steer(rig, m, t, sec, stepS, bar); }
      const turn = s % sec.beat === 0 && m.gasp !== gasp0; if (turn) { gasp0 = m.gasp; if (gasp0) k.hush(t, 0.06); }
      if (r.rams > rams0 && (r.rams < 9 || r.rams % 4 === 0)) due.ram = m.rams; rams0 = r.rams; if (m.down && !down0) { if (m.gaspOn) due.down = 1; } else if (m.low && !low0 && !m.down) due.low = 1; if (!m.low && low0) due.back = 1; low0 = m.low; down0 = m.down; if (m.part > part0 + 0.01) due.part = m.part; part0 = m.part; if (m.level > level0 && t > foesT) { due.foes = m.level; foesT = t + 20; } /* not each time one comes and goes */ level0 = m.level;
      if (!P.solo) for (const e in due) if (due[e] >= 0 && (e === 'ram' || s % (e === 'down' ? sec.beat : 2) === 0)) { const v = due[e]; due[e] = -1; m.togo = sec.steps - s; if (ACTION[sec.key]) { mine.sting(rig, e, v, t, sec, m, stepS); if (P.keep) P.log.push({ t: +t.toFixed(4), sting: e, n: v }); } }
      const ph = Math.floor(bar / sec.phrase) + r.wave * 3;
      for (let i = 0; i < sec.layers.length; i++) { const L = sec.layers[i];
        if (s === 0 || turn || L.q && s % L.q === 0) { const on = P.solo ? L.n === P.solo : (!L.on || L.on(m)) && !(P.may < 2 && ACTION[sec.key] && (D.rank[L.i] || 9) <= 2 - P.may); if (on !== !!L.live) { const here = bar * sec.steps + s; if (L.keep && !on && L.live) L.pos = Math.ceil((here - L.t0) / sec.steps) * sec.steps; L.live = on; L.at = bar; L.t0 = here - (L.keep && L.pos || 0); if (P.keep) P.log.push({ t: +t.toFixed(4), layer: L.n, on }); } if (s === 0 || !L.T || L.pick && L.q && s % L.q === 0) { const f = L.form, j = L.pick ? L.pick(m) : f ? f[ph % f.length] : ph % L.tables.length, busy = m.level || m.fast || P.fresh && bar < sec.phrase, run = L.run && m.fast ? L.run[ph % L.run.length] : -1; L.T = run >= 0 ? L.tables[run] : j < 0 && !P.solo && !busy ? null : L.tables[j === L.thin && busy ? 0 : Math.max(0, j) % L.tables.length]; } }
        if (!L.live || !L.T) continue; const T = L.T; let x = bar * sec.steps + s; if (L.own) { x -= L.t0; if (L.hold && x >= T.len) { const h = L.hold * sec.steps; x = T.len - h + (x - T.len) % h; } } x %= T.len; const v = T.v[x]; if (v <= 0) continue;
        const ps = T.p[x], ins = rig[L.i], vel = v * L.v * (L.dyn ? L.dyn(m) : 1) * (bar === L.at && bar > 0 && !L.q && !L.own ? 0.82 : 1), dur = T.d[x] * stepS; if (vel <= 0.01) continue;
        for (let j = 0; j < ps.length; j++) ins.play(t, ps[j] + (L.tr || 0) + (T.drums ? 0 : sec.root), vel, dur, T.s[x]); if (L.duck) k.duck(rig.pump, t, 1 - L.duck * v, L.back || 0.09); if (P.keep) P.log.push({ t: +t.toFixed(4), i: L.n, p: ps.length === 1 ? ps[0] : ps.slice(), v: +vel.toFixed(2), d: +dur.toFixed(3) }); }
      if (++P.step >= sec.steps) { P.step = 0; P.bar++; m.bars = P.bar; } return stepS / (P.rate || 1);
    }
    let looked = 0; P.tick = now => { if (live) { if (now > looked + 0.5) { looked = now; k.rest(now); P.weight = P.vol > 0.0005 ? k.weigh() : 0; if (S.music) { P.may = S.music(P.weight); if (P.may < 2) P.thinT += 0.5; } } if (todo.length) { while (todo.length && !todo[0].make()) todo.shift(); } else clear(now); } if (P.vol <= 0.0005) { P.nextT = Math.max(P.nextT, now + 0.05); return; } if (P.nextT < now - 0.25) P.nextT = now + 0.06; else if (P.nextT < now + 0.005) P.nextT = now + 0.02;
      while (P.nextT < now + AHEAD) { try { P.nextT += one(P.nextT); } catch (e) { P.lastError = String(e && e.message || e); P.nextT += 0.2; } } };
    P.hear = now => { const dt = lastT < 0 ? 0.02 : clamp(now - lastT, 0, 0.25); lastT = now; if (dt > 0) read(m, r, dt);
      if (r.rams > hits0 && P.sec && !P.solo && P.vol > 0.0005 && (ACTION[P.sec.key] || TURN[P.sec.key])) { try { D.hit(rig, r.rams, now + 0.005, P.sec, m); } catch (e) { P.lastError = String(e); } if (P.keep) P.log.push({ t: +(now + 0.005).toFixed(4), sting: 'hit', n: r.rams }); } hits0 = r.rams; }; // the blow of a ram does not wait for the beat, what grows out of it does
    P.resume = o => { Object.assign(m, o.m); Object.assign(r, o.r); if (!o.sec || TURN[o.sec.key]) return; const sec = o.sec, bar = o.bar, was = P.nextT; P.nextT = ac.currentTime + 0.05; enter(sec, P.nextT); P.bar = bar; gasp0 = m.gasp; low0 = m.low; down0 = m.down; rams0 = hits0 = r.rams; part0 = m.part; level0 = m.level; }; // the mix was built anew, after a pause for one: it goes on with the bar it was in
    P.restart = () => { P.sec = null; P.after = false; P.bar = P.step = 0; rams0 = hits0 = 0; gasp0 = low0 = down0 = false; part0 = level0 = 0; Object.assign(m, reading()); lastT = -1; };
    P.end = t => { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.05); P.dead = true; for (const s of k.srcs) { try { s.stop(t + 0.5); } catch (e) {} } for (const q of k.living) q.stop(t + 0.5); if (live) setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 800); };
    return P;
  }

  // ---------- what the game tells it ----------
  const raw = RAW(); let ramWas = 0, ramN = 0, ramT = -9, partAt = 0, broke = 0;
  const MINI = { scrambler: 0, outrider: 1 }, BIG = { true: 0, cairn: 1, dredger: 2 };
  function sense(s) { // reads the game itself, so that the game needs to say no more than it does today. s: what musicFrame says
    if (typeof game === 'undefined' || typeof waveNow === 'undefined') return raw;
    const st = game.state, W = waveNow(), t = typeof simTime === 'number' ? simTime : performance.now() / 1000; raw.wave = Math.max(1, game.wave || 1); raw.act = typeof actIdx === 'function' ? actIdx() : 0;
    raw.scene = game.title ? 'title' : st === 'pick' ? 'cards' : st === 'won' ? 'won' : st === 'dead' ? (game.over ? 'over' : 'lost') : st === 'cleared' ? 'cleared' : W.boss ? (MINI[W.boss] !== undefined ? 'mini' : W.boss === 'sleeper' ? 'silent' : 'boss') : 'play';
    raw.fight = !!(W.boss || D.fights[game.wtype]); raw.still = !!D.still[game.wtype]; raw.who = !W.boss ? -1 : MINI[W.boss] !== undefined ? MINI[W.boss] : BIG[W.boss] === undefined ? -1 : BIG[W.boss];
    const full = typeof shieldMax === 'function' ? shieldMax() : 100, rest = 0.34 + 0.012 * Math.min(game.wave, 20); raw.shield = ship.shield / full; raw.quiet = !W.boss && s.intensity < 0.16 && st === 'play';
    raw.heat = st === 'play' ? clamp(((s.intensity || 0) - rest - (ship.shield < 30 ? 0.15 : 0)) / 0.6, 0, 1) : 0; raw.speed = clamp((Math.abs(ship.vx) > Math.abs(ship.vy) ? Math.abs(ship.vx) + 0.4 * Math.abs(ship.vy) : Math.abs(ship.vy) + 0.4 * Math.abs(ship.vx)) / 1400, 0, 1);
    const n = (STATS['kill:ram'] || 0) + (STATS['kill:clean'] || 0) + (STATS['ekill:ram'] || 0); if (n > ramWas) { if (t - ramT > 0.22 || t < ramT) { ramN = t - ramT < 4 && t >= ramT ? ramN + 1 : 1; ramT = t; } } else if (t - ramT > 4 || t < ramT) ramN = 0; /* what breaks in one blow is one ram */ ramWas = n; raw.rams = st === 'play' ? ramN : 0;
    if (st !== 'play') { raw.left = 0; raw.part = 0; partAt = 0; }
    else if (W.boss) { raw.left = 0; if (t > partAt || t < partAt - 1) { partAt = t + 0.5; const e = enemies.find(q => q.kind === (W.boss === true ? 'kiln' : W.boss)), F = FOES[W.boss], v = !e ? null : F ? F.pips(e) : e.vents; if (v && v.length) { broke = 0; for (const p of v) if (p.dead) broke++; raw.part = broke / v.length; } } }
    else raw.left = W.hounds ? game.swarmKills / Math.max(1, game.swarmGoal) : W.only && W.need ? 1 - needLeft() / W.need.n : W.need && needLeft() > 0 ? Math.min(0.8, game.ore / game.quota) : game.ore / Math.max(1, game.quota);
    return raw;
  }

  // ---------- in front of THRUST_MUSIC ----------
  let P = null, timer = null, old = false, gate = null; const plain = /[?&]music=plain/.test(location.search), frame0 = base.frame, play0 = S.play, dest0 = S.musicDest;
  function stop() { if (P) { try { P.end(P.k.ac.currentTime); } catch (e) {} P = null; } } // the context may be closed already
  // The old player keeps its tones running for as long as the page is open. It gets a door of its own, which is only open while it has something to play.
  S.musicDest = function () { const to = dest0.call(S), ac = S.context(); if (plain || !ac) return to; gate = { g: ac.createGain(), to, open: false, at: 0 }; return gate.g; };
  // Warnings that sound softer than the music: while one is heard the middle of the music steps back. [how many dB, how many seconds, how much of it over the whole width]
  const WAY = { ore: [7, 0.3, 0], pack: [4, 0.3], backdraft: [4, 0.3], rock: [3, 0.2], scatter: [5, 0.25], lance: [3, 0.25], sentryCharge: [13, 0.8, 0.75], limpCoil: [13, 0.6, 0.7], pikeAim: [6, 1.1], scramAim: [6, 1.1], scramLock: [5, 0.5], cairnClench: [6, 1.2], dredgeWarn: [6, 1], hark: [6, 0.3], harkIn: [6, 0.9], harkSafe: [6, 0.9], kilnArrive: [5, 2], pikeCall: [7, 0.5], threadHum: [6, 0.5], chirp: [4, 0.2], shield: [12, 0.3, 0.4], hull: [7, 0.45], boltHit: [6, 0.8], bite: [5, 0.3], dead: [6, 1.6], pickup: [4, 0.5], cleared: [4, 1.4], life: [5, 0.8] };
  S.play = function (name, o) { if (P && WAY[name] && !(o && o.v !== undefined && o.v < 0.15)) P.give(WAY[name][0], WAY[name][1], P.k.ac.currentTime, WAY[name][2]); return play0.call(S, name, o); };
  let gen = -1; base.frame = function (s) {
    if (plain || !D) return frame0(s);
    const w = base.score ? base.score() : null, ac = S.context && S.context();
    if (w || old) { frame0(w ? s : QUIET); old = true; if (gate && ac) { if (w) gate.at = ac.currentTime + 2; const open = ac.currentTime < gate.at; if (open !== gate.open) { gate.open = open; if (open) gate.g.connect(gate.to); else gate.g.disconnect(); } } if (!w && gate && !gate.open) old = false; } // the last boss has a score of its own, and the old player plays it. Otherwise it only fades, if it was playing
    if (!ac) return; if (!P || gen !== S.gen || P.k.ac !== ac) { const was = P; stop(); gen = S.gen; P = player(ac, dest0.call(S), true); if (was) P.resume(was); if (!timer) timer = setInterval(() => { if (P && P.k.ac.state === 'running') P.tick(P.k.ac.currentTime); }, 40); } // gen: the sound engine has built its mix anew, and what sounds has to go into the new one
    const t = ac.currentTime, x = sense(s); Object.assign(P.r, x); if (w) P.r.scene = 'silent'; if (base.hook) base.hook(P.r, s); P.hear(t); P.volume(s.vol || 0, t, w ? 0.12 : 0.2);
  };
  const QUIET = { vol: 0, intensity: 0 };

  // ---------- the pause menu ----------
  // The game stops the clock of its sound while it is paused, and that stays so. The piece for the pause menu has a small sound engine of its own, which only runs while the menu is open.
  // It is closed when the menu is left, not only put to sleep: on an iPad two contexts share one way to the speaker, and in flight there should be one alone.
  let pac = null, pout = null, PP = null, ptimer = null, restOn = 0; const box = what => { if (window.THRUST_SOUNDBOX) window.THRUST_SOUNDBOX.note('pause menu: ' + what); };
  const shutRest = S.shutRest = () => { if (ptimer) { clearInterval(ptimer); ptimer = null; } if (!pac) return Promise.resolve(); const c = pac; clearTimeout(c.off); if (PP) try { PP.end(c.currentTime); } catch (e) {} pac = pout = PP = null; c.onstatechange = null; box('its context is closed'); try { return Promise.resolve(c.close()).catch(() => {}); } catch (e) { return Promise.resolve(); } };
  base.rest = function (loud, vol) { // loud: 0, or how loud the music is to be; vol: the volume of the whole game. Called from the menu, that is from a touch or a key, which is when a browser lets sound begin
    restOn = !plain && D && loud > 0 && !document.hidden ? loud : 0;
    if (!restOn) { if (PP) PP.volume(0, pac.currentTime, 0.05); if (pac) { clearTimeout(pac.off); pac.off = setTimeout(() => { if (!restOn) shutRest(); }, 250); } if (ptimer) { clearInterval(ptimer); ptimer = null; } return; }
    try { if (!pac) { pac = new (window.AudioContext || window.webkitAudioContext)(); const c = pac; box('a context of its own, ' + c.state + ', ' + c.sampleRate + ' Hz'); c.onstatechange = () => box('its context is ' + c.state); pout = pac.createGain(); pout.gain.value = 0.7; pout.connect(pac.destination); } clearTimeout(pac.off); if (pac.state !== 'running') pac.resume().catch(() => {}); } catch (e) { return; }
    if (!PP) PP = player(pac, pout, true); if (!ptimer) PP.restart(); pout.gain.setTargetAtTime(vol, pac.currentTime, 0.05); Object.assign(PP.r, raw, { scene: 'pause' }); PP.volume(restOn, pac.currentTime, 0.3); PP.hear(pac.currentTime);
    if (!ptimer) ptimer = setInterval(() => { if (!PP || pac.state !== 'running') return; PP.volume(S.muted ? 0 : restOn, pac.currentTime, 0.1); PP.tick(pac.currentTime); }, 40);
  };
  if (window.document && document.addEventListener) { document.addEventListener('visibilitychange', () => { if (document.hidden) base.rest(0); }); }

  Object.defineProperty(base, 'player', { get: () => P }); base.plain = plain;
  window.THRUST_MUSIC_KIT = {
    score(x) { D = x; this.D = D; if (!plain) this.ready = new Promise(ok => setTimeout(ok, 0)).then(bake).catch(e => { base.lastError = 'bake: ' + e; }); }, ready: null, D: null, GEAR, player, prepare: () => prepare(D), reading, read, RAW, sense, compile, hz, WAY, baked: BAKED,
    get log() { return P ? P.log : []; }, get lastError() { return P ? P.lastError : ''; },
  };
})();
