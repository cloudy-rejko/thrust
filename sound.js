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
//
// Off and on: wanted() is the one place that says whether there should be sound, settle() the one place that acts on it. Whatever switches sound (a pause, a hidden page, the
// volume at 0, the M key) only sets its own flag and calls settle(). What comes back from off is built anew, see restart(). guard() looks after it while it runs, and ladder() brings back what has died.
'use strict';
(function () {
  const BOX = window.THRUST_SOUNDBOX || { note() {}, pulse() {}, since: () => [], text: () => '', save() {} }; // the black box, sound-box.js
  let ac = null, root = null, tail = null, master, comp, bus, held, beast, musicHeld, loud, verb, verbOut, musicIn, white, brown, pink, grit, gritLoud, vol = 0.7, muted = false;
  // How many sounds are playing: counted from when each is due to stop, not from the browser telling us it ended.
  // Safari does not always tell, and the count then only ever grew until every new sound was refused.
  const ends = []; function voiceOn(end) { ends.push(end); if (cur && end > cur.end) cur.end = end; }
  function voiceCount() { const now = ac ? ac.currentTime : 0; let w = 0; for (let i = 0; i < ends.length; i++) if (ends[i] > now) ends[w++] = ends[i]; ends.length = w; return w; }

  // ---- how much is sounding, and the ceiling ----
  // Every one-off sound is a group: its nodes, weighed by what they cost to work out, its loudness and its end. WEIGHT is measured (tools/scenes/sound-cost.js), in hundredths of a
  // percent of the time there is, on the owner's PC: a filter or an oscillator that moves costs many times one that stands still, so those are taken to move; body() in sleeper-voice.js says that its own do not.
  const WEIGHT = { Gain: 1, BiquadFilter: 45, WaveShaper: 4, Oscillator: 25, BufferSource: 8, StereoPanner: 1, Delay: 4 };
  const TOP = 6500, OWNMOST = 4600; let most = TOP, peakW = 0; // all of it with the music, and what the Sleeper alone may take. The heaviest ordinary late waves reach 5000 to 7000 with the music. most: where the ceiling is now, lower on a device that could not keep up, see behind()
  let cur = null, groups = [], endless = [], strain = 0, steady = [0, 0], detail = 1; const weighs = {}; // weighs: what each sound weighed the last time
  const LOUD = new Set('blastIn blastOut boltHit lance scatter blastFire backdraft sledge ringShot forks handbrake haul shellForge gunsmith parting slowBurn thunder shieldBurst swing pinHit'.split(' ')); // what the player does and what hits the ship: always played, never taken away
  function counted(ctx) { // each node a sound makes is counted where it is made, so that no sound has to say what it costs
    if (ctx.thrustCounted) return; ctx.thrustCounted = true;
    for (const k in WEIGHT) if (ctx['create' + k]) { const f = ctx['create' + k], w = WEIGHT[k], src = k === 'Oscillator' || k === 'BufferSource';
      ctx['create' + k] = function () { const n = f.call(ctx); if (cur) { cur.w += w; cur.n++; if (src) cur.src.push(n); n.connect = plugged; } return n; }; }
  }
  // A sound that is over has to be unplugged. The browser lets go of its source, but the gains, filters and shapers behind it can stay in the mix and be worked out for ever: 600 sounds in 40 s
  // left a silent mix that cost 19 % instead of 3, and no count of voices shows it (tools/scenes/sound-age.js). So every wire from a sound into what all sounds share is noted here, and pulled in sweep().
  let made = 0; const plugged = function (to) { if (cur && to.shared) cur.wires.push(this); return AudioNode.prototype.connect.apply(this, arguments); }, over = [];
  function sweep() { const now = ac.currentTime; for (let i = groups.length; i--;) if (groups[i].end <= now) { over.push(groups[i]); groups.splice(i, 1); } // half a second for what rings on in a filter
    for (let i = over.length, n = 0; i-- && n < 8;) if (over[i].end + 0.5 < now) { n++; for (const q of over[i].wires) try { q.disconnect(); } catch (e) {} over.splice(i, 1); } }
  function loadNow() { // [all, the Sleeper's part, nodes]
    const now = ac.currentTime; let a = steady[0], b = steady[0], n = steady[1], w = 0; for (const g of groups) { if (g.end <= now) { over.push(g); continue; } groups[w++] = g; if (!g.out) continue; a += g.w; n += g.n; if (g.own) b += g.w; } groups.length = w;
    if (a > H.w) H.w = a; if (n > H.n) H.n = n; if (a > peakW) peakW = a; return [a, b, n];
  }
  function fade(g, now) { try { g.out.gain.setTargetAtTime(0, now, 0.003); } catch (e) {} for (const q of g.src) try { q.stop(now + 0.013); } catch (e) {} g.end = now + 0.013; g.out = null; H.cut++; } // out in 13 ms, too soft for a click, and gone before the Sleeper's next sound begins, see LEAD
  // Makes room for a sound of this weight: the one that is heard least goes first, that is the quietest and the nearest to its end. keep: 0 anything, 1 important, 2 a warning, 3 LOUD.
  function room(need, own, keep, but) { // but: not this one
    const now = ac.currentTime, k = Math.min(strain > 1 ? 0.5 : strain ? 0.7 : 1, most / TOP); let [all, mine] = loadNow(); all += muW; // the music counts too: it reports its own weight, see music()
    const fits = () => (!own || mine + need <= OWNMOST * k) && all + need <= most; if (fits()) return true;
    const heard = g => g.v * Math.max(0.02, 1 - (now - g.t) / Math.max(0.05, g.end - g.t)) * [1, 2, 20, 99][g.keep], list = groups.filter(g => g.out && g !== but && g.keep < 3 && g.keep <= Math.max(1, keep)).sort((a, b) => heard(a) - heard(b));
    for (const g of list) { if (!g.own && all + need <= most) continue; all -= g.w; if (g.own) mine -= g.w; fade(g, now); if (fits()) return true; }
    return false;
  }

  // The music says twice a second what it weighs, in the same measure, and hears how many of its parts it may play: 2 all, 1 without the ornaments, 0 only what carries it. The sounds of the game come first.
  let may = 2, mayT = 0, muW = 0; function music(w) { muW = w; const had = may; const now = ac.currentTime, all = loadNow()[0] + w, m = strain > 1 || all > most * 1.15 ? 0 : strain || all > most ? 1 : 2; if (w > H.mu) H.mu = w; if (m < may) { may = m; mayT = now; } else if (m > may && (now - mayT > 6 || now < mayT)) { may++; mayT = now; } if (may < 2) H.thin += 0.5; if (may !== had) diary('the music plays ' + ['only what carries it', 'without its ornaments', 'all its parts'][may]); return may; }

  // An order to a parameter, from whatever is asked again and again. An order that says nothing new is not given, but once a second it is, so that nothing can stay wrong.
  function to(p, v, t, k) {
    if (!(Math.abs(v) < 1e9)) { H.bad++; return; } const d = t - p.saidT; if (d >= 0 && d < 1 && Math.abs(v - p.said) <= Math.abs(v) * 0.004) return;
    p.said = v; p.saidT = t; H.orders++; p.setTargetAtTime(v, t, k);
  }

  // ---- how it is doing, for the recording: see report() ----
  const blank = () => ({ v: 0, n: 0, w: 0, drop: 0, cut: 0, bad: 0, orders: 0, starts: 0, late: 0, gap: 0, mu: 0, thin: 0, slow: 0, frame: 0 });
  let H = blank(), T = blank(); // since the last report, and before it. v: voices, n: nodes, w: their weight, all at the peak; drop: sounds left out, cut: faded early; late, gap: seconds the sound clock fell behind, in all and at once; mu: what the music weighs, thin: seconds it played with fewer parts; slow: ms the longest sound took to put together; frame: ms, the longest time between two drawings
  const diary = (what, trouble) => BOX.note(what, trouble), ms = since => Math.round(performance.now() - since) + ' ms';
  let hushed = false, eng = null, ear = null, wind = null, wasThrust = 0, engId = 'quiet', las = null, lastError = '', meter = null, wasFiring = false;
  const lastAt = {}, built = {};
  try { engId = localStorage.getItem('thrust.sound.engine') || engId; } catch (e) {}

  function init() { if (ac) return true; if (!open()) return false; build(); if (real()) setInterval(() => { try { guard(); } catch (e) { lastError = 'guard: ' + e.message; } }, 250); return true; } // guard() has a clock of its own, for when nothing is drawn
  function open() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch (e) { ac = null; diary('no new context: ' + e.name + ' ' + e.message, true); return false; }
    openT = performance.now(); stale = ''; stumbles.length = 0; const nr = ++opened; diary('context ' + nr + ' opened' + (touching() ? ' in a touch' : ', no touch') + ': ' + ac.state + ', ' + ac.sampleRate + ' Hz' + delays() + (nr - shut > 1 ? '; ' + (nr - shut - 1) + ' older not yet closed' : ''));
    counted(ac); const own = ac; try { ac.onstatechange = () => { if (own.gone) return; diary('context ' + nr + ' is ' + own.state, own === ac && live && own.state !== 'running'); if (own !== ac) return; if (live && !renewing && own.state === 'suspended' && performance.now() - waked > 200) resume('it was stopped from outside'); }; } catch (e) {} // by a call, another app, headphones pulled out
    ends.length = 0; groups = []; for (const k in lastAt) delete lastAt[k]; frameT = -9; clock = null; verb = null; steady = [0, 0]; // a new clock begins at 0
    return true;
  }
  let raw = null, gen = 0, frameT = -9, frameKey = '';
  function samples() { // noise and the echo of the big room, made once and used by every graph after
    if (raw && raw.rate === ac.sampleRate) return raw; raw = { rate: ac.sampleRate };
    const len = Math.floor(ac.sampleRate * 3.2), ir = raw.ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.16 - 0.13 * t); d[i] = lp * 3 * Math.pow(1 - t, 2.4); } }
    const n = ac.sampleRate * 3;
    const white = raw.white = ac.createBuffer(1, n, ac.sampleRate), brown = raw.brown = ac.createBuffer(1, n, ac.sampleRate);
    const wd = white.getChannelData(0), bd = brown.getChannelData(0); let acc = 0, pk = 0;
    for (let i = 0; i < n; i++) { wd[i] = Math.random() * 2 - 1; acc = (acc + 0.07 * wd[i]) / 1.07; bd[i] = acc; pk = Math.max(pk, Math.abs(acc)); }
    for (let i = 0; i < n; i++) bd[i] /= pk; // brown noise: most of its energy is at the bottom
    const pink = raw.pink = ac.createBuffer(1, n, ac.sampleRate); // pink noise: even weight per octave, so it has a middle
    { const pd = pink.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, m = 0;
      for (let i = 0; i < n; i++) { const w = wd[i]; b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; pd[i] = b0 + b1 + b2 + w * 0.1848; m = Math.max(m, Math.abs(pd[i])); }
      for (let i = 0; i < n; i++) pd[i] /= m; }
    return raw;
  }
  function build() { // the whole mix from nothing, in the context there is
    gen++; ({ white, brown, pink } = samples()); endless = []; for (const k in built) delete built[k]; eng = null; wasThrust = 0; wasFiring = false; steady = [0, 0]; used = false; made = 0;
    master = ac.createGain(); master.gain.value = vol;
    { const a = ac.createGain(), sh = ac.createWaveShaper(), b = ac.createGain(), c = new Float32Array(4097); a.gain.value = 0.5; b.gain.value = 2; // the ceiling: up to 0.9 it changes nothing at all, above that it bends instead of clipping
      for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, m = Math.abs(x); c[i] = (m <= 0.9 ? x : Math.sign(x) * (0.9 + 0.09 * Math.tanh((m - 0.9) / 0.09))) / 2; } sh.curve = c; master.connect(a); a.connect(sh); sh.connect(b); b.connect(ac.destination); root = b; tail = ac.createAnalyser(); tail.fftSize = 2048; b.connect(tail); } // tail: listens to what leaves for the speaker, see guard()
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
    held = ac.createGain(); held.connect(pre); bus = ac.createGain(); bus.connect(held);   // everything except the blast: the blast can hush this. held: turned down while the Sleeper wants silence, see addLoop
    beast = ac.createGain(); { const l = ac.createDynamicsCompressor(); l.threshold.value = -9; l.knee.value = 6; l.ratio.value = 9; l.attack.value = 0.006; l.release.value = 0.16; const m = ac.createGain(); m.gain.value = 0.7; beast.connect(l); l.connect(m); m.connect(pre); } // the Sleeper (sleeper-voice.js) has a way of its own, with a limiter, so that however much of it sounds at once it leaves room for the rest
    loud = ac.createGain(); loud.gain.value = 0.8; loud.connect(pre); // the blast itself
    // a big dark room, so heavy sounds get a tail
    if (verb) verb.disconnect(); else { verb = ac.createConvolver(); verb.buffer = raw.ir; }
    const vg = ac.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(comp); verbOut = vg;
    musicHeld = ac.createGain(); musicHeld.connect(master); musicIn = ac.createGain(); musicIn.connect(musicHeld); // the music comes in here, so a Blast can hush it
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
    for (const n of [bus, beast, loud, verb, grit, gritLoud]) n.shared = true;
    startLoops();
  }

  // ---- off and on ----
  const wanted = () => (!hushed || tryT > performance.now()) && !muted && vol > 0, real = () => !ac.startRendering; // real: not an offline rendering, whose clock has nothing to do with the time of day
  let live = false, used = false, offT = 0, waked = 0, checked = 0, clock = null, moved = 0, badAt = -1e9, calm = 0, tapT = -1e9;
  // Is a finger or a key active just now, so that Safari lets a NEW context sound? It counts the finger that lifts, a click and a key, not the finger that lands, and for five seconds after. One that has sounded before may go on without.
  // The other browsers are content with any touch since the page was opened.
  const SAFARI = /AppleWebKit/.test(navigator.userAgent) && !/Chrom/.test(navigator.userAgent);
  const touching = () => { const a = navigator.userActivation; return a ? a.isActive || !SAFARI && !!a.hasBeenActive : performance.now() - tapT < 1000; };
  const quietly = p => { if (p && p.catch) p.catch(() => {}); };
  // Everything from nothing. fresh: in a new context too; otherwise a new mix in the old one.
  function restart(why, fresh) {
    H.starts++; const ctx = ac, nr = opened, began = performance.now(), src = endless.concat(...groups.map(g => g.src)); verb = null;
    for (const q of src) try { q.stop(); } catch (e) {} try { root.disconnect(); } catch (e) {} groups = []; over.length = ends.length = 0;
    if (fresh) { shutdown(ctx, nr); if (!open()) { ac = ctx; return false; } } // closing lets go of the device at once, only the word that it is done comes later. So the new one can be opened inside the same touch
    build(); diary('new mix ' + gen + (fresh ? ' in context ' + opened : ' in the same context') + ' (' + why + '), ' + ms(began), !/back from off/.test(why)); return true;
  }
  let opened = 0, shut = 0, openT = 0; const delays = () => { const f = (n, v) => v === undefined ? '' : ', ' + n + ' ' + Math.round(v * 1000) + ' ms'; return f('base latency', ac.baseLatency) + f('output latency', ac.outputLatency); };
  function shutdown(c, nr) { // closes a context, and says when that is done
    const a = performance.now(); c.gone = true; if (c.state === 'closed') { shut++; return Promise.resolve(); }
    try { return Promise.resolve(c.close()).then(() => { shut++; diary('context ' + nr + ' closed after ' + ms(a)); }, e => { shut++; diary('context ' + nr + ' would not close: ' + e.name, true); }); } catch (e) { shut++; diary('context ' + nr + ' would not close: ' + e.name, true); return Promise.resolve(); } }
  let wakedTouch = false; function resume(why) { waked = performance.now(); clock = null; moved = out = 0; used = true; wakedTouch = touching();
    const c = ac, a = waked, was = c.state; let done = false; const said = 'resume of context ' + opened + ' (' + (why || 'settle') + ', was ' + was + (wakedTouch ? ', in a touch)' : ', no touch)'); // how the promise ends, and when
    try { const p = c.resume(); if (p && p.then) p.then(() => { done = true; diary(said + ' kept after ' + ms(a) + ', is ' + c.state); }, e => { done = true; if (c.gone) return; diary(said + ' refused after ' + ms(a) + ': ' + e.name, true); if (c === ac && live && ill && touching() && rung < 3) { rung = 2; climb(performance.now()); } }); /* refused in a touch: no use waiting, the touch may be over */ setTimeout(() => { if (!done && c === ac && live) diary(said + ' still open after 1 s, is ' + c.state, true); }, 1000); } catch (e) { diary(said + ' failed: ' + e.name, true); } }
  // The one place that switches. What comes back gets a new context whenever a touch allows it, not a new mix in the old one: on the owner's iPad the old context stayed silent twice, and Safari may call one
  // "running", with a clock that moves, whose way to the speaker is gone. From inside the page that cannot be seen. Without a touch the old one goes on, and the ladder below looks after it.
  function settle(why) {
    if (!ac) return; const w = wanted(); if (w === live) return;
    live = w; diary((w ? 'on: ' : 'off: ') + why); if (!w) { BOX.save(); show(false);  } clearTimeout(offT); if (renewing) return;
    if (w) { well(); flat = 0; stood = flatLong = false; if (used) try { restart('back from off', touching()); } catch (e) { lastError = 'restart: ' + e.message; diary(lastError, true); } resume(why); return; } // resume() even if it says that it runs: it may still be on its way to sleep
    const c = ac, sleep = () => { if (!live && c === ac && c.state === 'running') { diary('suspend of context ' + opened); try { quietly(c.suspend()); } catch (e) {} } };
    if (hushed) sleep(); else { if (ac.state === 'running') to(master.gain, 0, ac.currentTime, 0.03); offT = setTimeout(sleep, 250); } // a pause stops the clock at once, the volume at 0 after a short fade
  }

  // ---- the ladder: whatever went wrong, it ends in sound or says so on the screen ----
  // 1 wake the context.  2 the clock does not move half a second later, or the output is flat, or a value is bad: put it to sleep and wake it, with a new mix.  3 a new context, inside a touch.
  // 4 "Sound lost. Tap to bring it back": the next touch closes everything, waits until it is closed, and starts from nothing. Every step is in the black box.
  let ill = '', illT = 0, rung = 0, stepT = 0, wait = 0, needTap = 0, lost = false, renewing = 0, tryT = 0, onLost = null;
  // stale: why the context should be replaced at the next touch though it seems to run. In Safari the way to the speaker can fall behind for good, or be lost in the background, and the page sees nothing of it.
  let stale = '', ever = false, staleT = -1e9; const stumbles = [];
  const show = on => { if (on === lost || on && !ever) return; // before the first sound of all there is nothing to lose
    lost = on; if (on) diary('on the screen: sound lost, tap to bring it back', true); if (onLost) try { onLost(on); } catch (e) {} };
  function well() { ill = ''; rung = wait = needTap = 0; show(false); }
  const breaks = now => { // what is wrong, if anything. A device may take its time to open, wireless headphones above all, so a new context is given longer
    const slow = now - openT < 4000 && !ac.ran; if (ac.state !== 'running') return now - waked > (slow ? 1500 : 500) ? ac.state === 'interrupted' ? 'interrupted' : 'asleep' : '';
    if (stood) return 'still'; if (real() && clock && !moved && now - waked > (slow ? 2000 : 600)) return 'still'; return flatLong && flat ? 'flat' : ''; };
  function ladder(now) {
    const b = breaks(now);
    if (!b) { if (ill && ac.state === 'running' && (moved > stepT || !real()) && (out > 1e-6 || ill !== 'flat' && ill !== 'renewed' && !expected())) { diary('the sound is back after ' + ((now - illT) / 1000).toFixed(1) + ' s, on step ' + rung + ' of the ladder', true); well(); } return; }
    if (!ill) { ill = b; illT = now; rung = 0; stepT = now; wait = b === 'asleep' || b === 'interrupted' ? 0 : 200; diary('trouble: ' + { asleep: 'the context does not run', interrupted: 'something else has taken the sound', still: 'the clock stands still', flat: 'the output is flat' }[b], true); if (b === 'flat') rung = 1; if (wait) return; }
    if (now - illT > 3000 && (needTap || lost) && b !== 'interrupted') show(true); if (now - stepT < wait) return; ill = b;
    if (b === 'interrupted' && !(rung > 1 && touching())) { if (rung < 1) rung = 1; stepT = now; wait = Math.min(4000, wait * 2 || 1500); resume('step 1'); return; } // a call, Siri: it ends when it ends, and only then a new context would sound
    if (b === 'asleep' && rung >= 1 && !touching()) { // a new mix is no help to a context that does not run
      if (!needTap) { needTap = now; diary('waits for a touch'); } stepT = now; wait = Math.min(10000, wait * 2 || 1500); if (ac.state !== 'closed') resume('step 1 again'); return; } // Safari: nothing but a touch helps
    if (b === 'asleep' && rung >= 1) rung = Math.max(rung, 2); climb(now);
  }
  function climb(now) {
    if (rung >= 2 && !touching()) { if (!needTap) { needTap = now; diary('step 3 waits for a touch'); } stepT = now; wait = 1500; return; }
    rung = Math.min(4, rung + 1); stepT = now; needTap = 0; wait = [0, 500, 700, 2200, 0][rung]; if (rung < 4) diary('step ' + rung + ' of the ladder' + (rung === 3 ? ', in a touch' : ''), true);
    try { if (rung === 1) { if (ac.state !== 'closed') resume('step 1'); } else if (rung === 2) { stood = flatLong = false; flat = 0; try { quietly(ac.suspend()); } catch (e) {} restart('step 2', false); resume('step 2'); } else if (rung === 3) { stood = flatLong = false; flat = 0; restart('step 3', true); resume('step 3'); } else { wait = 1e9; show(true); } } catch (e) { lastError = 'ladder: ' + e.message; diary(lastError, true); }
  }
  function touched(why) { // a finger has lifted, a click or a key: the moment in which Safari allows everything
    if (!live || renewing) return; const now = performance.now(); if (lost) { if (now - illT > 1000) renew('a touch while the sound was lost'); return; }
    if (ac.state !== 'running') { if (ac.state !== 'closed' && !(ac.woken > 0 && now - ac.woken > 400)) { if (!ac.woken) { ac.woken = now; if (ill) { needTap = 0; rung = 1; stepT = now; wait = 500; } resume(why); } } else if (ill) { rung = Math.max(2, Math.min(3, rung)); climb(now); } return; } // one try in a touch for the old context, then a new one
    if (needTap) climb(now); else if (stale && !ill) { const q = stale; stale = ''; restart(q, true); resume(q); } } // the first sound of all, and whatever has fallen asleep
  // The last step: everything goes, the context of the pause menu too, and only when that is done a new one is opened. Resolves when there is a mix again.
  async function renew(why) {
    if (renewing || !ac) return; renewing = performance.now(); diary('from nothing: ' + why, true); show(false); const old = ac, nr = opened, src = endless.concat(...groups.map(g => g.src)), rest = window.THRUST_SOUND.shutRest;
    try { for (const q of src) try { q.stop(); } catch (e) {} try { root.disconnect(); } catch (e) {} groups = []; over.length = ends.length = 0; verb = null;
      await Promise.race([Promise.all([shutdown(old, nr), rest ? rest() : 0]), new Promise(r => setTimeout(r, 400))]); if (open()) { H.starts++; build(); diary('new mix ' + gen + ' in context ' + opened + ', everything else is ' + (shut >= opened - 1 ? 'closed' : 'NOT yet closed')); } else ac = old; }
    catch (e) { lastError = 'renew: ' + e.message; diary(lastError, true); if (!ac) ac = old; } finally { renewing = 0; }
    const now = performance.now(); live = wanted(); flat = strain = 0; stood = flatLong = false; strainT = -1e9; ill = live ? 'renewed' : ''; illT = stepT = now; rung = 3; wait = 2500; needTap = 0; if (live) resume('from nothing');
  }

  // Four times a second: does the clock run, is every number still a number, does anything come out? One bad value in a filter stays in it for good and silences all that comes through it.
  const scope = new Float32Array(2048); let flatLong = false;
  function guard() {
    const now = performance.now(); if (now - checked < 240 || !ac) return; checked = now; world(); if (renewing) return; if (!live) { clock = null; return; }
    look(now); if (real()) { pulse(now); ladder(now); } peakW = 0;
  }
  function look(now) {
    if (ac.state !== 'running') { clock = null; return; }
    if (real()) { const t = ac.currentTime, off = now / 1000 - t; if (!clock || now - clock.at > 1500) clock = { off, t, at: now };
      const late = off - clock.off, first = now <= clock.at, still = !first && t <= clock.t, ran = moved; if (!still && !first) { moved = now; ac.ran = ever = true; ac.woken = 0; }
      if (ran && late > 0.03) { H.late += late; H.gap = Math.max(H.gap, late); if (late > 0.06 && !still) behind(late, now); } // the sound fell behind the time of day: the device could not keep up, and that is heard as a gap
      clock = { off: late > 0.03 ? off : Math.min(off, clock.off), t, at: now };
      if (still && moved && now - moved > 450 && !stood) { stood = true; diary('the clock stands still at ' + t.toFixed(2) + ' s though the context is ' + ac.state, true); snapshot(); if (now - calm < 1500 && mostWas) { most = mostWas; strain = 0; strainT = -1e9; } } else if (!still && !first && stood) { stood = false; diary('the clock runs again'); } if (still) return; }
    if (now - calm > 1000) best = Math.max(best, peakW + muW); if (now - calm > 15000) { calm = now; if (strain) strain--; if (most < TOP) most = Math.min(TOP, most * 1.1); }
    meter.getFloatTimeDomainData(scope); let s = 0; for (let i = 0; i < 2048; i += 3) s += scope[i]; if (!isFinite(s)) { H.bad++; diary('trouble: a bad value in the mix', true); snapshot(); const again = now - badAt < 5000 && touching(); badAt = now; restart('a bad value', again); resume('a bad value'); return; }
    // Flat: exactly nothing leaves for the speaker, though something is playing that must be heard. Only the sum inside the page can be seen: what the device makes of it cannot.
    if (!real() || !moved) return; tail.getFloatTimeDomainData(scope); let top = 0; for (let i = 0; i < 2048; i++) { const v = Math.abs(scope[i]); if (v > top) top = v; } out = top; const e = expected(); if (top > 1e-6) { flat = 0; flatLong = false; } if (top > 1e-6 || !e) return; // a moment in which silence is right proves nothing
    flat++; if (!flatLong && flat >= (e > 1 ? 5 : 12)) { flatLong = true; diary('SILENT though it should sound (' + (e > 1 ? 'voices are playing' : 'the music is playing') + ')', true); snapshot(); }
  }
  // The device could not keep up. How much is too much differs from one to the next, so the ceiling learns it: a fifth below what was playing just now, and up again a tenth for every 15 quiet seconds.
  // A stumble at a weight it has carried well before is not the fault of the sounds, so the ceiling never goes far below that.
  let best = 0, mostWas = 0; function behind(late, now) { if (now - strainT > 1500) mostWas = most; strain = Math.min(2, strain + 1); calm = strainT = now; const w = Math.max(peakW, loadNow()[0]) + muW; most = Math.max(2200, Math.min(most, Math.max(w, best) * 0.8));
    diary('the sound clock fell ' + Math.round(late * 1000) + ' ms behind, with ' + voiceCount() + ' voices, weight ' + Math.round(w) + ' with the music: strain ' + strain + ', the ceiling goes to ' + Math.round(most), true);
    stumbles.push(now); while (now - stumbles[0] > 10000) stumbles.shift(); if (stumbles.length > 2 && now - staleT > 60000) { stale = 'it keeps falling behind'; staleT = now; } }
  let flat = 0, out = 1, stood = false, strainT = -1e9, pulseT = 0, pulseAt = null, waveWas = '', musicWas = '', latWas = '', lastFrame = 0;
  const said = g => g.gain.said === undefined ? 1 : g.gain.said, player = () => { const m = window.THRUST_MUSIC; return m && m.player && m.player.sec && m.player.vol > 0.0005 ? m.player : null; };
  function expected() { // 2: a sound of the game is in its first part and loud enough, 1: only the music, 0: silence would be right
    const now = ac.currentTime; if (said(held) > 0.05) for (const g of groups) if (g.out && g.v > 0.1 && now > g.t + 0.1 && now < g.t + (g.end - g.t) * 0.6) return 2;
    return player() && said(musicHeld) > 0.05 && musicIn.gain.value > 0.05 ? 1 : 0; }
  function world() { try { if (typeof game === 'undefined') return; const w = game.title ? 'title' : game.wave + ' (' + game.wtype + ')'; if (w !== waveWas) { waveWas = w; diary(w === 'title' ? 'the title' : 'wave ' + w); } } catch (e) {} }
  const musicNow = () => { const p = player(); return p ? p.sec.id + ', side ' + p.sec.side + ', ' + p.k.living.filter(q => q.built).length + ' parts built' : 'none'; };
  function pulse(now) { // every five seconds: how it stands. That is what a fault can be compared with afterwards
    const p = window.THRUST_MUSIC && window.THRUST_MUSIC.player, m = p && p.sec ? p.sec.side + ' for mix ' + gen : ''; if (m && m !== musicWas) { diary('music: ' + (musicWas.split(' for ')[1] === m.split(' for ')[1] ? 'now side ' + p.sec.side : 'plays in mix ' + gen + ', side ' + p.sec.side)); musicWas = m; }
    if (pulseAt && now - pulseT < 5000) return; if (ac.state !== 'running') { pulseAt = null; return; } const t = ac.currentTime; let lag = ''; try { const s = ac.getOutputTimestamp(); lag = ', the speaker is ' + Math.round((t - s.contextTime - (performance.now() - s.performanceTime) / 1000) * 1000) + ' ms behind it'; } catch (e) {}
    const lat = ac.sampleRate + ' Hz' + delays(); if (lat !== latWas) { latWas = lat; diary('the device: ' + lat); }
    if (pulseAt && pulseAt.c === ac) BOX.pulse('clock +' + (t - pulseAt.t).toFixed(2) + ' s in ' + ((now - pulseT) / 1000).toFixed(2) + lag + '; ' + voiceCount() + ' voices, weight ' + Math.round(loadNow()[0]) + ' + music ' + Math.round(muW) + '; output ' + out.toFixed(3) + '; music ' + musicNow() + (strain ? '; strain ' + strain : '') + (most < TOP ? '; ceiling ' + Math.round(most) : '') + '; ' + made + ' sounds in this mix, ' + over.length + ' to unplug' + '; left out so far ' + (T.drop + H.drop) + ', cut ' + (T.cut + H.cut) + '; longest build ' + pulseAt.slow.toFixed(1) + ' ms, longest gap between drawings ' + Math.round(pulseAt.frame) + ' ms');
    pulseT = now; pulseAt = { c: ac, t, slow: 0, frame: 0 }; }
  // Where does the signal die? What every stage is set to, and a moment later what comes through it.
  function snapshot() {
    try { const S = { voices: bus, 'the hold': held, Sleeper: beast, Blast: loud, limiter: comp, 'music gate': musicIn, 'music hold': musicHeld, master, end: root }, c = ac, g = (n, p) => n + ' ' + p.value.toFixed(3);
      diary('snapshot: context ' + opened + ' ' + ac.state + ', clock ' + ac.currentTime.toFixed(2) + delays() + '; set to: ' + [['voices', bus], ['hold', held], ['Sleeper', beast], ['music gate', musicIn], ['music hold', musicHeld], ['master', master]].map(q => g(q[0], q[1].gain)).join(', ') + '; limiter ' + comp.reduction.toFixed(1) + ' dB; ' + voiceCount() + ' voices, wanted volume ' + vol + '; music ' + musicNow() + (lastError ? '; last error ' + lastError : ''), true);
      if (ac.state !== 'running') return; const taps = Object.keys(S).map(k => { const a = c.createAnalyser(); a.fftSize = 4096; S[k].connect(a); return [k, S[k], a]; });
      setTimeout(() => { try { const b = new Float32Array(4096); diary('levels: ' + taps.map(([k, n, a]) => { a.getFloatTimeDomainData(b); let m = 0, bad = false; for (const v of b) { if (!isFinite(v)) bad = true; else if (Math.abs(v) > m) m = Math.abs(v); } try { n.disconnect(a); } catch (e) {} return k + ' ' + (bad ? 'BAD' : m < 1e-6 ? 'nothing' : m.toFixed(4)); }).join(' > '), true); } catch (e) {} }, 180); } catch (e) { diary('snapshot failed: ' + e.message, true); }
  }

  function outlet(o) { // where a one-off sound goes: panned, into its bus, with some of it sent to the room
    const g = ac.createGain(); let node = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan || 0)); g.connect(p); node = p; }
    node.connect(o.loud ? loud : o.beast ? beast : bus);
    if (o.room) { const s = ac.createGain(); s.gain.value = o.room; node.connect(s); s.connect(verb); }
    if (cur) cur.out = g; return g;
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
      for (const { gain } of [bus, beast]) { gain.cancelScheduledValues(t); gain.setValueAtTime(gain.value, t); gain.linearRampToValueAtTime(0.12, t + te); gain.setValueAtTime(0.12, t + T + 0.1); gain.linearRampToValueAtTime(1, t + T + 1.1); }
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
    forks(d, t) { // Trident: the two forks leave a moment after the middle shot. The same rail, smaller: two short cracks, the second a little lower, each with its own falling shriek
      for (const [at, k] of [[0.055, 1], [0.105, 0.8]]) {
        slam(d, t + at, 0.28); boom(d, t + at, { f0: 210 * k, f1: 70 * k, dur: 0.2, gain: 0.34 });
        const q = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), s = t + at; q.type = 'sawtooth'; q.frequency.setValueAtTime(1250 * k, s); q.frequency.exponentialRampToValueAtTime(170 * k, s + 0.2);
        f.type = 'bandpass'; f.Q.value = 2.4; f.frequency.setValueAtTime(1700 * k, s); f.frequency.exponentialRampToValueAtTime(320 * k, s + 0.2);
        g.gain.setValueAtTime(0.0001, t); g.gain.setValueAtTime(0.24, s); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.23); q.connect(f); f.connect(g); g.connect(d); g.connect(grit); track(q, s, 0.24);
      }
      metal(d, t + 0.105, 165, 0.3, 0.12); },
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
    // ---- the Harker: a dish that listens. Low struck metal that rings higher as it fills ----
    hark(d, t, o) { const k = o.k || 0; metal(d, t, 74 * Math.pow(2.6, k), 0.16 + 0.1 * k, (0.16 + 0.22 * k) * o.v); boom(d, t, { f0: 70 + 70 * k, f1: 48 + 50 * k, dur: 0.14, gain: (0.3 + 0.4 * k) * o.v, body: 0.3 }); },
    harkShut(d, t, o) { for (let i = 0; i < 4; i++) rumble(d, t + i * 0.028, { white: true, lp0: 1300 - 160 * i, lp1: 400, dur: 0.045, gain: 0.55 * o.v }); boom(d, t + 0.1, { f0: 128, f1: 52, dur: 0.26, gain: 0.8 * o.v }); metal(d, t + 0.1, 92, 0.3, 0.25 * o.v); },
    harkOpen(d, t, o) { buzz(d, t, { f0: 160, f1: 300, rate0: 14, rate1: 30, dur: 0.5, gain: 0.5 * o.v, q: 2, attack: 0.05 }); metal(d, t + 0.45, 120, 0.25, 0.16 * o.v); },
    harkClank(d, t, o) { metal(d, t, 176, 0.13, 0.5 * o.v); boom(d, t, { f0: 210, f1: 88, dur: 0.16, gain: 0.8 * o.v }); rumble(d, t, { white: true, type: 'bandpass', q: 1.4, lp0: 900, lp1: 420, dur: 0.07, gain: 0.7 * o.v }); }, // folded plates: a dull knock with no ring to it
    harkIn(d, t, o) { note(d, t, 294, 0.5, 0.13 * o.v); note(d, t + 0.13, 220, 0.8, 0.13 * o.v); }, // into the ring: two notes going down, like a finger on the lips
    harkSafe(d, t, o) { note(d, t, 220, 0.4, 0.11 * o.v); note(d, t + 0.12, 330, 0.8, 0.12 * o.v); }, // out of it unheard: the same, going up
    harkHowl(d, t, o) { // an alarm horn the size of a ship: rough low tones that bend up and hold, then the ground shakes
      const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(1300, t + 0.5); lp.frequency.exponentialRampToValueAtTime(420, t + 1.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55 * o.v, t + 0.09); g.gain.setValueAtTime(0.55 * o.v, t + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      for (const f of [58, 61.5, 87]) { const q = ac.createOscillator(); q.type = 'sawtooth'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.35); q.frequency.setValueAtTime(f * 1.5, t + 1.0); q.frequency.exponentialRampToValueAtTime(f * 1.12, t + 1.6); q.connect(lp); track(q, t, 1.7); }
      const hg = ac.createGain(), hf = ac.createBiquadFilter(), vib = ac.createOscillator(), vg = ac.createGain(); hf.type = 'lowpass'; hf.frequency.value = 1500; vib.frequency.value = 5.5; vg.gain.value = 9; vib.connect(vg); track(vib, t, 1.9); // the voice over the horn: up, hold, and away, where a tablet can play it
      hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(0.3 * o.v, t + 0.12); hg.gain.setValueAtTime(0.3 * o.v, t + 1.1); hg.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
      for (const m of [1, 1.503]) { const q = ac.createOscillator(); q.type = 'triangle'; q.frequency.setValueAtTime(210 * m, t); q.frequency.exponentialRampToValueAtTime(470 * m, t + 0.45); q.frequency.setValueAtTime(470 * m, t + 1.0); q.frequency.exponentialRampToValueAtTime(260 * m, t + 1.85); vg.connect(q.frequency); q.connect(hf); track(q, t, 1.9); }
      hf.connect(hg); hg.connect(d);
      lp.connect(g); g.connect(d); g.connect(grit); boom(d, t, { f0: 60, f1: 34, dur: 1.5, gain: 1.0 * o.v, attack: 0.05 }); },
    harkerDie(d, t, o) { boom(d, t, { f0: 112, f1: 30, dur: 0.8, gain: 1.0 * o.v }); crunch(d, t, 0.5, 0.7 * o.v, 2300); metal(d, t, 104, 0.7, 0.3 * o.v); metal(d, t + 0.12, 78, 0.6, 0.2 * o.v); debris(d, t + 0.05, 16, 1.0, 0.5 * o.v, 1000); },
    packLead(d, t, o) { buzz(d, t, { f0: 78, f1: 150, rate0: 14, rate1: 22, dur: 1.7, gain: 1.7 * o.v, attack: 0.2, q: 2 }); boom(d, t, { f0: 44, f1: 36, dur: 1.7, gain: 0.9 * o.v, attack: 0.2 }); },
    // ---- the Convoy ----
    convoyCome(d, t, o) { for (let i = 0; i < 4; i++) { boom(d, t + i * 0.42, { f0: 64, f1: 40, dur: 0.36, gain: (0.45 + 0.13 * i) * o.v }); metal(d, t + i * 0.42, 88, 0.22, 0.16 * o.v); } buzz(d, t, { f0: 80, f1: 160, rate0: 10, rate1: 18, dur: 1.9, gain: 0.7 * o.v, swell: true, q: 2 }); },
    convoyGo(d, t, o) { boom(d, t, { f0: 90, f1: 32, dur: 1.4, gain: 0.9 * o.v }); buzz(d, t, { f0: 150, f1: 330, rate0: 30, rate1: 52, dur: 1.6, gain: 1.1 * o.v, swell: true, q: 2 }); rumble(d, t, { pink: true, lp0: 500, lp1: 1200, dur: 1.4, gain: 0.5 * o.v, attack: 0.3 }); },
    // ---- the Pike: a cable drawn tight, then let go ----
    pikeAim(d, t, o) { buzz(d, t, { f0: 130, f1: 620, rate0: 20, rate1: 96, dur: 1.0, gain: 1.1 * o.v, swell: true, q: 3.5 }); boom(d, t, { f0: 52, f1: 74, dur: 0.9, gain: 0.5 * o.v, attack: 0.3, body: 0.5 }); },
    pikeGo(d, t, o) { boom(d, t, { f0: 160, f1: 34, dur: 0.6, gain: 1.1 * o.v }); crunch(d, t, 0.3, 0.7 * o.v, 2600); rumble(d, t, { pink: true, type: 'bandpass', q: 0.9, lp0: 1700, lp1: 260, dur: 0.55, gain: 0.9 * o.v, attack: 0.01 }); },
    pikeStick(d, t, o) { boom(d, t, { f0: 140, f1: 44, dur: 0.45, gain: 1.1 * o.v }); metal(d, t, 176, 0.9, 0.38 * o.v); debris(d, t + 0.02, 12, 0.6, 0.6 * o.v, 1100); buzz(d, t + 0.05, { f0: 260, f1: 180, rate0: 32, rate1: 14, dur: 0.8, gain: 0.5 * o.v, q: 4 }); },
    pikeTug(d, t, o) { metal(d, t, 150, 0.22, 0.3 * o.v); crunch(d, t, 0.12, 0.4 * o.v, 1500); boom(d, t, { f0: 96, f1: 60, dur: 0.14, gain: 0.5 * o.v }); }, // stuck in a rock, it heaves
    pikeCall(d, t, o) { note(d, t, 466, 0.16, 0.30 * o.v); note(d, t + 0.15, 622, 0.22, 0.30 * o.v); metal(d, t, 233, 0.3, 0.16 * o.v); }, // one is stuck: come and get it
    pikeCaught(d, t, o) { boom(d, t, { f0: 150, f1: 40, dur: 0.5, gain: 0.8 * o.v }); note(d, t + 0.05, 392, 0.16, 0.2 * o.v); note(d, t + 0.14, 588, 0.3, 0.2 * o.v); },
    pikeDie(d, t, o) { boom(d, t, { f0: 124, f1: 34, dur: 0.6, gain: 0.95 * o.v }); crunch(d, t, 0.4, 0.75 * o.v, 2500); metal(d, t, 210, 0.45, 0.28 * o.v); debris(d, t + 0.03, 12, 0.7, 0.5 * o.v, 1300); },
    // ---- the Threader: a chain running over an edge ----
    threadJoin(d, t, o) { for (let i = 0; i < 9; i++) rumble(d, t + i * 0.07, { white: true, type: 'bandpass', q: 3, lp0: 500 + 90 * i, dur: 0.035, gain: 0.6 * o.v }); boom(d, t, { f0: 60, f1: 92, dur: 0.75, gain: 0.7 * o.v, attack: 0.2 }); },
    threadHum(d, t, o) { buzz(d, t, { f0: 210, f1: 190, rate0: 26, rate1: 26, dur: 0.46, gain: 0.5 * o.v, q: 3, attack: 0.08 }); },
    threadBite(d, t) { boom(d, t, { f0: 150, f1: 48, dur: 0.35, gain: 0.9 }); rumble(d, t, { white: true, type: 'bandpass', q: 2, lp0: 1900, lp1: 500, dur: 0.14, gain: 0.9 }); metal(d, t, 330, 0.18, 0.2); },
    threadDie(d, t, o) { for (let i = 0; i < 6; i++) { boom(d, t + i * 0.055, { f0: 150 - 12 * i, f1: 44, dur: 0.26, gain: 0.7 * o.v }); rumble(d, t + i * 0.055, { white: true, lp0: 1700 - 160 * i, lp1: 350, dur: 0.05, gain: 0.55 * o.v }); } crunch(d, t + 0.1, 0.6, 0.6 * o.v, 2200); debris(d, t + 0.2, 18, 0.9, 0.5 * o.v, 1300); },
    // ---- Burn Line, Mother Lode, Carom, Bollard, the Sink ----
    fireRoar(d, t, o) { const v = o.v * (0.3 + 0.7 * (o.k || 0)); rumble(d, t, { lp0: 240, lp1: 160, dur: 0.75, gain: 0.95 * v, roll: 0.7, attack: 0.22, shape: 1.4 }); rumble(d, t, { pink: true, type: 'bandpass', q: 0.6, lp0: 520, lp1: 380, dur: 0.6, gain: 0.35 * v, roll: 0.9, attack: 0.2, shape: 1.5 }); },
    fireBite(d, t) { slam(d, t, 0.5); boom(d, t, { f0: 104, f1: 34, dur: 0.6, gain: 1.1 }); crunch(d, t, 0.6, 0.7, 1700); rumble(d, t + 0.05, { white: true, type: 'highpass', lp0: 1500, lp1: 2600, dur: 0.45, gain: 0.16 }); },
    lodeHum(d, t, o) { boom(d, t, { f0: 41, f1: 35, dur: 1.3, gain: 0.7 * o.v, attack: 0.3, body: 0.8 }); rumble(d, t, { lp0: 170, lp1: 110, dur: 1.2, gain: 0.55 * o.v, roll: 0.8, attack: 0.3, shape: 1.6 }); }, // so much rock, turning
    lodeBreak(d, t, o) { slam(d, t, 0.9 * o.v); boom(d, t, { f0: 96, f1: 19, dur: 1.9, gain: 1.4 * o.v, big: true }); crunch(d, t, 1.4, 1.1 * o.v, 1700); crunch(d, t + 0.16, 0.9, 0.6 * o.v, 900); debris(d, t + 0.1, 34, 1.9, 0.8 * o.v, 900); rumble(d, t + 0.1, { lp0: 420, lp1: 60, dur: 2.0, gain: 0.9 * o.v, roll: 0.6 }); },
    drumHit(d, t, o) { const v = o.v; slam(d, t, 0.55 * v); boom(d, t, { f0: 132, f1: 40, dur: 0.55, gain: 1.25 * v }); metal(d, t, 74, 1.1, 0.36 * v); metal(d, t, 121, 0.6, 0.2 * v); }, // a ton of steel, struck
    drumRoll(d, t, o) { rumble(d, t, { lp0: 210, lp1: 130, dur: 0.6, gain: 0.8 * o.v, roll: 0.9, attack: 0.08, shape: 1.3 }); boom(d, t, { f0: 52, f1: 40, dur: 0.45, gain: 0.4 * o.v, attack: 0.05 }); },
    vaultKnock(d, t, o) { boom(d, t, { f0: 92, f1: 36, dur: 0.6, gain: 1.1 * o.v }); metal(d, t, 58, 0.8, 0.3 * o.v); },
    vaultCrack(d, t, o) { slam(d, t, 0.7 * o.v); boom(d, t, { f0: 112, f1: 28, dur: 0.9, gain: 1.3 * o.v }); metal(d, t, 66, 1.3, 0.4 * o.v); crunch(d, t + 0.02, 0.6, 0.7 * o.v, 1900); debris(d, t + 0.1, 10, 0.8, 0.5 * o.v, 1100); },
    vaultOpen(d, t, o) { slam(d, t, 0.9 * o.v); boom(d, t, { f0: 104, f1: 20, dur: 1.5, gain: 1.4 * o.v, big: true }); for (let i = 0; i < 4; i++) metal(d, t + 0.03 + i * 0.09, 82 - 9 * i, 0.9, 0.3 * o.v); crunch(d, t, 0.9, 0.9 * o.v, 2100); debris(d, t + 0.14, 26, 1.4, 0.7 * o.v, 1300); },
    domeFall(d, t, o) { boom(d, t, { f0: 210, f1: 38, dur: 0.6, gain: 0.9 * o.v }); buzz(d, t, { f0: 300, f1: 90, rate0: 44, rate1: 7, dur: 0.6, gain: 0.7 * o.v, q: 2 }); },
    domeRise(d, t, o) { buzz(d, t, { f0: 90, f1: 210, rate0: 8, rate1: 30, dur: 0.8, gain: 0.5 * o.v, swell: true, q: 2 }); boom(d, t + 0.78, { f0: 88, f1: 50, dur: 0.4, gain: 0.7 * o.v }); },
    bollardDie(d, t, o) { slam(d, t, 0.8 * o.v); boom(d, t, { f0: 118, f1: 24, dur: 1.1, gain: 1.3 * o.v, big: true }); metal(d, t, 70, 0.9, 0.35 * o.v); crunch(d, t, 0.8, 0.9 * o.v, 1800); debris(d, t + 0.1, 20, 1.2, 0.7 * o.v, 1000); },
    sinkHum(d, t, o) { const v = o.v * (0.25 + 0.75 * (o.k || 0)); boom(d, t, { f0: 38, f1: 31, dur: 0.95, gain: 0.95 * v, attack: 0.25, body: 0.7 }); rumble(d, t, { lp0: 140, lp1: 90, dur: 0.9, gain: 0.5 * v, roll: 0.6, attack: 0.25, shape: 1.5 }); },
    sinkEat(d, t, o) { boom(d, t, { f0: 74, f1: 18, dur: 1.2, gain: 1.1 * o.v }); crunch(d, t, 0.6, 0.6 * o.v, 900); rumble(d, t, { lp0: 600, lp1: 40, dur: 1.0, gain: 0.8 * o.v }); },
    // ---- what the later cards do ----
    coldReady(d, t) { boom(d, t, { f0: 58, f1: 78, dur: 0.22, gain: 0.45 }); metal(d, t, 150, 0.16, 0.12); },
    coldBurn(d, t) { slam(d, t, 0.45); boom(d, t, { f0: 148, f1: 34, dur: 0.7, gain: 1.15 }); rumble(d, t, { pink: true, type: 'bandpass', q: 0.7, lp0: 1700, lp1: 300, dur: 0.55, gain: 1.0, attack: 0.01 }); },
    // the late options: Stiller, Limpet, Reef
    streamIn(d, t, o) { rumble(d, t, { pink: true, type: 'bandpass', q: 1, lp0: 260, lp1: 1100, dur: 0.7, gain: 1.5 * o.v, attack: 0.25 }); boom(d, t, { f0: 70, f1: 110, dur: 0.5, gain: 0.5 * o.v, attack: 0.15, body: 0 }); }, // into the Slipstream: it takes hold
    streamOut(d, t, o) { rumble(d, t, { pink: true, type: 'bandpass', q: 1, lp0: 1000, lp1: 220, dur: 0.6, gain: 1.0 * o.v, attack: 0.06 }); },
    houndTumble(d, t, o) { buzz(d, t, { f0: 240, f1: 120, rate0: 30, rate1: 11, dur: 0.4, gain: 0.7 * o.v, q: 3 }); }, // a Hound loses its feet
    stillIn(d, t, o) { rumble(d, t, { lp0: 900, lp1: 90, dur: 0.6, gain: 0.8 * o.v }); boom(d, t, { f0: 74, f1: 30, dur: 0.7, gain: 0.9 * o.v }); }, // the engine's breath goes out of it
    stillHum(d, t, o) { buzz(d, t, { f0: 46, f1: 44, rate0: 5, rate1: 5, dur: 0.9, gain: 0.4 * o.v, attack: 0.25, q: 2 }); },
    stillDie(d, t, o) { slam(d, t, 0.8 * o.v); boom(d, t, { f0: 96, f1: 22, dur: 1.3, gain: 1.25 * o.v, big: true }); metal(d, t, 62, 1.1, 0.35 * o.v); rumble(d, t + 0.15, { lp0: 120, lp1: 900, dur: 0.7, gain: 0.6 * o.v, attack: 0.4 }); debris(d, t + 0.1, 18, 1.2, 0.6 * o.v, 900); },
    limpBite(d, t, o) { boom(d, t, { f0: 150, f1: 54, dur: 0.16, gain: 0.95 * o.v }); crunch(d, t, 0.14, 0.7 * o.v, 1300); metal(d, t + 0.02, 120, 0.2, 0.25 * o.v); },
    postSmash(d, t, o) { slam(d, t, 1.0 * o.v); boom(d, t, { f0: 120, f1: 26, dur: 1.0, gain: 1.4 * o.v, big: true }); metal(d, t, 92, 1.2, 0.4 * o.v); buzz(d, t + 0.03, { f0: 420, f1: 60, rate0: 60, rate1: 6, dur: 0.8, gain: 0.8 * o.v, q: 2 }); debris(d, t + 0.05, 16, 1.0, 0.7 * o.v, 1000); }, // a post lands, and its dome goes off
    limpCoil(d, t, o) { buzz(d, t, { f0: 150, f1: 420, rate0: 18, rate1: 46, dur: 0.45, gain: 0.7 * o.v, attack: 0.2, q: 4 }); }, // it winds up: rising, faster and faster
    limpLeap(d, t, o) { rumble(d, t, { white: true, type: 'bandpass', q: 1.5, lp0: 500, lp1: 1700, dur: 0.2, gain: 0.8 * o.v }); boom(d, t, { f0: 190, f1: 70, dur: 0.18, gain: 0.6 * o.v }); },
    limpTear(d, t, o) { rumble(d, t, { white: true, type: 'bandpass', q: 1.2, lp0: 700, lp1: 2200, dur: 0.16, gain: 0.6 * o.v }); boom(d, t, { f0: 130, f1: 50, dur: 0.22, gain: 0.7 * o.v }); },
    limpDie(d, t, o) { crunch(d, t, 0.2, 0.7 * o.v, 1700); boom(d, t, { f0: 140, f1: 44, dur: 0.26, gain: 0.75 * o.v }); },
    reefPeel(d, t, o) { const n = Math.min(12, o.n || 1); crunch(d, t, 0.16, 0.55 * o.v, 1300 + 60 * n); boom(d, t, { f0: 92 + 5 * n, f1: 50, dur: 0.2, gain: 0.6 * o.v }); debris(d, t + 0.02, 5, 0.3, 0.45 * o.v, 1500); },
    // the Dredger: everything about it is low
    dredgeCome(d, t, o) { for (let i = 0; i < 2; i++) { buzz(d, t + i * 1.5, { f0: 44, f1: 41, rate0: 22, rate1: 20, dur: 1.3, gain: 1.1 * o.v, attack: 0.2, q: 2 }); boom(d, t + i * 1.5, { f0: 52, f1: 36, dur: 1.5, gain: 1.0 * o.v, attack: 0.2 }); } rumble(d, t, { lp0: 90, lp1: 260, dur: 3.2, gain: 0.8 * o.v, attack: 0.8, roll: 0.5 }); },
    dredgeHum(d, t, o) { rumble(d, t, { lp0: 170, lp1: 150, dur: 1.1, gain: 0.55 * o.v, attack: 0.3, roll: 0.4 }); buzz(d, t, { f0: 38, f1: 37, rate0: 9, rate1: 9, dur: 1.1, gain: 0.4 * o.v, attack: 0.3, q: 2 }); },
    dredgeEat(d, t, o) { const s = o.s || 1; slam(d, t, 0.3 * s * o.v); for (let i = 0; i < 2 + s; i++) crunch(d, t + i * 0.09, 0.22, 0.5 * o.v, 1500 - 180 * i); rumble(d, t, { lp0: 700, lp1: 90, dur: 0.7, gain: 0.6 * o.v, roll: 0.7 }); },
    dredgeWarn(d, t, o) { for (let i = 0; i < 3; i++) { buzz(d, t + i * 0.34, { f0: 70, f1: 66, rate0: 30, rate1: 30, dur: 0.22, gain: 0.8 * o.v, q: 2 }); boom(d, t + i * 0.34, { f0: 66, f1: 52, dur: 0.24, gain: 0.7 * o.v }); } },
    dredgeOpen(d, t, o) { metal(d, t, 44, 1.6, 0.45 * o.v); rumble(d, t, { lp0: 260, lp1: 620, dur: 1.0, gain: 0.8 * o.v, attack: 0.15, roll: 0.6 }); slam(d, t + 0.85, 0.7 * o.v); boom(d, t + 0.85, { f0: 70, f1: 28, dur: 0.9, gain: 1.0 * o.v, big: true }); },
    podHit(d, t, o) { slam(d, t, 0.6 * o.v); metal(d, t, 84, 0.6, 0.4 * o.v); crunch(d, t, 0.3, 0.7 * o.v, 1700); },
    podBreak(d, t, o) { slam(d, t, 1.0 * o.v); boom(d, t, { f0: 116, f1: 20, dur: 1.7, gain: 1.4 * o.v, big: true }); crunch(d, t, 0.9, 1.0 * o.v, 2000); debris(d, t + 0.1, 28, 1.7, 0.8 * o.v, 850); rumble(d, t + 0.1, { lp0: 900, lp1: 60, dur: 1.6, gain: 0.9 * o.v, roll: 0.6 }); },
    bayOpen(d, t, o) { metal(d, t, 74, 0.5, 0.3 * o.v); rumble(d, t, { lp0: 160, lp1: 420, dur: 0.5, gain: 0.5 * o.v, attack: 0.15 }); },
    bayThrow(d, t, o) { boom(d, t, { f0: 105, f1: 34, dur: 0.6, gain: 1.05 * o.v }); slam(d, t, 0.5 * o.v); },
    cellBreak(d, t, o) { boom(d, t, { f0: 150, f1: 26, dur: 0.9, gain: 1.15 * o.v }); crunch(d, t, 0.35, 0.8 * o.v, 2600); rumble(d, t, { white: true, type: 'bandpass', q: 1, lp0: 2400, lp1: 500, dur: 0.4, gain: 0.4 * o.v }); debris(d, t + 0.05, 14, 0.8, 0.5 * o.v, 1600); },
    dredgeDie(d, t, o) { for (let i = 0; i < 9; i++) { boom(d, t + i * 0.11, { f0: 120 - 7 * i, f1: 20, dur: 1.1, gain: 0.8 * o.v, big: true }); if (i % 2 === 0) crunch(d, t + i * 0.11, 0.6, 0.7 * o.v, 1800); } slam(d, t + 1.0, 1.1 * o.v); boom(d, t + 1.05, { f0: 62, f1: 16, dur: 3.2, gain: 1.7 * o.v, big: true }); metal(d, t + 0.3, 40, 2.6, 0.45 * o.v); debris(d, t + 0.4, 60, 3.4, 1.0 * o.v, 800); rumble(d, t + 0.2, { lp0: 800, lp1: 40, dur: 4, gain: 1.2 * o.v, roll: 0.6 }); },
    // the Outrider
    riderCome(d, t, o) { buzz(d, t, { f0: 62, f1: 96, rate0: 20, rate1: 44, dur: 1.4, gain: 0.8 * o.v, attack: 0.3, q: 2 }); boom(d, t + 1.2, { f0: 88, f1: 34, dur: 0.9, gain: 1.0 * o.v }); },
    riderRun(d, t, o) { rumble(d, t, { lp0: 200, lp1: 760, dur: 0.6, gain: 0.55 * o.v, attack: 0.25 }); buzz(d, t, { f0: 58, f1: 84, rate0: 24, rate1: 40, dur: 0.6, gain: 0.45 * o.v, attack: 0.2, q: 2 }); },
    joustLost(d, t, o) { slam(d, t, 0.9 * o.v); boom(d, t, { f0: 110, f1: 28, dur: 0.8, gain: 1.2 * o.v }); metal(d, t, 100, 0.5, 0.35 * o.v); },
    plateOff(d, t, o) { slam(d, t, 0.8 * o.v); metal(d, t, 132, 0.7, 0.45 * o.v); crunch(d, t, 0.35, 0.8 * o.v, 2100); boom(d, t, { f0: 124, f1: 36, dur: 0.6, gain: 1.0 * o.v }); debris(d, t + 0.06, 10, 0.8, 0.5 * o.v, 1400); },
    riderDie(d, t, o) { slam(d, t, 1.0 * o.v); for (let i = 0; i < 3; i++) boom(d, t + i * 0.18, { f0: 128 - 20 * i, f1: 22, dur: 1.4, gain: 1.2 * o.v, big: true }); crunch(d, t, 0.9, 1.0 * o.v, 2200); metal(d, t + 0.1, 70, 1.4, 0.4 * o.v); debris(d, t + 0.1, 30, 2, 0.8 * o.v, 1000); },
    skimPeel(d, t, o) { rumble(d, t, { white: true, type: 'bandpass', q: 1.4, lp0: 2300, lp1: 900, dur: 0.12, gain: 0.55 * o.v }); crunch(d, t, 0.14, 0.4 * o.v, 1500); boom(d, t, { f0: 120, f1: 66, dur: 0.14, gain: 0.35 * o.v }); },
    bowThrow(d, t) { boom(d, t, { f0: 128, f1: 38, dur: 0.5, gain: 0.95 }); rumble(d, t, { pink: true, type: 'bandpass', q: 0.8, lp0: 500, lp1: 1100, dur: 0.35, gain: 0.6, attack: 0.02 }); },
    rackSwap(d, t) { metal(d, t, 96, 0.16, 0.24); boom(d, t, { f0: 84, f1: 58, dur: 0.12, gain: 0.5 }); metal(d, t + 0.09, 128, 0.18, 0.24); boom(d, t + 0.09, { f0: 96, f1: 60, dur: 0.14, gain: 0.6 }); },
    // ---- the newer cards and weapons (arms-new.js) ----
    softBurst(d, t, o) { boom(d, t, { f0: 92, f1: 40, dur: 0.26, gain: 0.75 * o.v }); rumble(d, t, { pink: true, lp0: 850, lp1: 170, dur: 0.24, gain: 1.1 * o.v, roll: 0.7, attack: 0.012 }); rumble(d, t + 0.03, { type: 'bandpass', q: 3, lp0: 520, lp1: 210, dur: 0.16, gain: 0.8 * o.v, roll: 0.6 }); }, // dull and wet, not a crack
    ploughGrit(d, t) { debris(d, t, 9, 0.24, 0.65, 1000); rumble(d, t, { pink: true, type: 'bandpass', q: 0.8, lp0: 900, lp1: 500, dur: 0.16, gain: 0.6 }); boom(d, t, { f0: 104, f1: 60, dur: 0.12, gain: 0.35 }); }, // gravel on a hull
    smoulder(d, t, o) { for (let i = 0; i < 6; i++) crunch(d, t + i * 0.09 + Math.random() * 0.04, 0.07, (0.22 + 0.07 * i) * o.v, 1300); rumble(d, t, { lp0: 150, lp1: 420, dur: 0.12, attack: 0.5, gain: 0.7 * o.v, roll: 0.6 }); }, // it creaks and gives
    smoulBreak(d, t, o) { boom(d, t, { f0: 70, f1: 24, dur: 1.0, gain: 1.1 * o.v }); rumble(d, t, { lp0: 320, lp1: 60, dur: 0.8, gain: 0.9 * o.v, roll: 0.5 }); },
    undertow(d, t) { boom(d, t, { f0: 44, f1: 96, dur: 0.75, gain: 1.35, attack: 0.05, big: true }); slam(d, t, 0.35); rumble(d, t, { pink: true, type: 'bandpass', q: 0.8, lp0: 260, lp1: 1500, dur: 0.6, gain: 1.0, attack: 0.05 }); }, // a second, deeper hit that rises with the ship
    press(d, t, o) { rumble(d, t, { type: 'bandpass', q: 2.4, lp0: 260, lp1: 620, dur: 0.12, attack: 0.4, gain: 1.1 * o.v, roll: 0.3 }); boom(d, t, { f0: 46, f1: 80, dur: 0.42, gain: 0.7 * o.v, attack: 0.25 }); boom(d, t + 0.45, { f0: 120, f1: 38, dur: 0.42, gain: 1.0 * o.v }); metal(d, t + 0.45, 88, 0.3, 0.24 * o.v); }, // a hydraulic press, and its stop
    ingot(d, t) { metal(d, t, 132, 0.6, 0.34); metal(d, t + 0.004, 199, 0.45, 0.18); boom(d, t, { f0: 150, f1: 58, dur: 0.35, gain: 0.95 }); crunch(d, t, 0.06, 0.4, 2400); }, // an anvil
    hinge(d, t) { rumble(d, t, { type: 'bandpass', q: 7, lp0: 210, lp1: 340, dur: 0.28, gain: 1.5, attack: 0.03, roll: 0.8 }); metal(d, t, 64, 0.32, 0.14); },
    backdraft(d, t) { slam(d, t, 0.8); boom(d, t, { f0: 128, f1: 30, dur: 0.55, gain: 1.3, big: true }); rumble(d, t + 0.02, { pink: true, lp0: 1900, lp1: 220, dur: 0.6, gain: 1.7, roll: 0.45, attack: 0.02, shape: 1.5 }); buzz(d, t + 0.02, { f0: 300, f1: 130, rate0: 62, rate1: 34, dur: 0.5, gain: 0.6, q: 0.9 }); }, // an afterburner lighting
    sledge(d, t, o) { const T = o.t || 0.9; slam(d, t, 0.8); boom(d, t, { f0: 96, f1: 24, dur: 1.0, gain: 1.0, big: true }); rumble(d, t + 0.03, { pink: true, type: 'bandpass', q: 0.6, lp0: 2100, lp1: 240, dur: 0.85, gain: 1.6, attack: 0.03, roll: 0.3, shape: 1.3 }); rumble(d, t + 0.06, { pink: true, type: 'bandpass', q: 0.9, lp0: 520, lp1: 380, dur: 0.3, gain: 1.5, attack: T - 0.14, roll: 0.5, shape: 1.2 }); // a slam, a falling roar, and under it one grinding push that lasts as long as the charge
      slam(d, t + 0.03, 0.8); boom(d, t + 0.012, { f0: 330, f1: 74, dur: 0.42, gain: 1.0, sweep: 0.45, big: true }); boom(d, t + 0.05, { f0: 185, f1: 58, dur: 0.7, gain: 0.9, big: true }); // the shock front: a second, harder blow whose weight lies where a tablet can play it
      crunch(d, t + 0.03, 0.5, 1.2, 1700); rumble(d, t + 0.02, { pink: true, type: 'bandpass', q: 0.9, lp0: 720, lp1: 190, dur: 0.6, gain: 1.9, attack: 0.008, roll: 0.35 }); debris(d, t + 0.14, 26, 1.1, 0.7, 1100); },
    ringShot(d, t) { slam(d, t + 0.045, 0.55); boom(d, t + 0.045, { f0: 176, f1: 58, dur: 0.3, gain: 0.9 }); crunch(d, t + 0.045, 0.3, 0.75, 1900); metal(d, t + 0.05, 124, 0.24, 0.24); debris(d, t + 0.1, 18, 0.55, 0.5, 1300); }, // right behind the Scatter's own bang: a second, wider one, and the casings ring on all round
    handbrake(d, t, o) { metal(d, t, 92, 0.16, 0.3 * o.v); rumble(d, t + 0.01, { pink: true, type: 'bandpass', q: 5, lp0: 760, lp1: 250, dur: 0.42, gain: 2.4 * o.v, attack: 0.03, roll: 0.55, shape: 1.2 }); buzz(d, t + 0.01, { f0: 520, f1: 210, rate0: 74, rate1: 30, dur: 0.36, gain: 0.7 * o.v, q: 2.2 }); boom(d, t + 0.3, { f0: 190, f1: 72, dur: 0.24, gain: 0.8 * o.v }); metal(d, t + 0.3, 138, 0.2, 0.2 * o.v); }, // over the Backdraft: everything that is not bolted down slides across with a groan, and it locks into the new course
    laneIn(d, t) { for (let i = 0; i < 2; i++) { boom(d, t + i * 0.09, { f0: 140 * (1 + 0.5 * i), f1: 210 * (1 + 0.5 * i), dur: 0.22, gain: 0.26, attack: 0.02 }); metal(d, t + i * 0.09, 156 * (1 + 0.5 * i), 0.16, 0.12); } buzz(d, t, { f0: 260, f1: 640, rate0: 30, rate1: 60, dur: 0.3, gain: 0.6, q: 2.4, attack: 0.05 }); }, // two rails begin to sing
    laneRam(d, t, o) { const k = 1 + 0.06 * ((o && o.n) || 1); metal(d, t, 176 * k, 0.2, 0.34); boom(d, t, { f0: 170 * k, f1: 96, dur: 0.16, gain: 0.6 }); }, // a rock broken in it for nothing: the rail rings, higher each time
    laneShut(d, t) { boom(d, t, { f0: 190, f1: 88, dur: 0.3, gain: 0.45, attack: 0.02 }); buzz(d, t, { f0: 560, f1: 200, rate0: 50, rate1: 18, dur: 0.28, gain: 0.7, q: 2.4 }); },
    slowBurn(d, t, o) { const T = (o && o.t) || 1.5; rumble(d, t + 0.18, { pink: true, lp0: 900, lp1: 620, dur: 0.3, attack: T - 0.3, gain: 2.6, roll: 0.35, shape: 0.6 }); rumble(d, t + 0.12, { pink: true, type: 'bandpass', q: 1.1, lp0: 1500, lp1: 1100, dur: T - 0.15, attack: 0.2, gain: 1.7, roll: 0.5, shape: 0.7 }); buzz(d, t + 0.15, { f0: 210, f1: 170, rate0: 38, rate1: 27, dur: T - 0.2, gain: 1.3, q: 1.2 }); }, // the afterburner's roar held on, with a flutter in it
    burnOut(d, t) { for (const [at, v] of [[0, 0.9], [0.09, 0.6], [0.21, 0.4]]) { boom(d, t + at, { f0: 150, f1: 58, dur: 0.12, gain: 0.55 * v }); rumble(d, t + at, { pink: true, lp0: 1300, lp1: 260, dur: 0.1, gain: 1.1 * v, attack: 0.005 }); } }, // and a cough or two when the gas runs out
    haul(d, t, o) { const T = o.t || 1; rumble(d, t + 0.12, { pink: true, type: 'bandpass', q: 1.6, lp0: 330, lp1: 620, dur: 0.22, gain: 3.4, attack: T - 0.2, roll: 0.75, shape: 1.1 }); buzz(d, t + 0.1, { f0: 260, f1: 520, rate0: 30, rate1: 52, dur: T - 0.12, gain: 3.2, q: 1.7, swell: true }); boom(d, t + 0.1, { f0: 120, f1: 205, dur: 0.3, gain: 0.45, attack: T - 0.3 }); debris(d, t + 0.2, Math.round(30 * T), T, 1.3, 1200); }, // under the Sledge's falling roar: two runners grinding through gravel, and unlike the roar it climbs until the charge ends
    haulOut(d, t) { metal(d, t, 104, 0.3, 0.3); metal(d, t + 0.05, 156, 0.26, 0.22); boom(d, t, { f0: 150, f1: 62, dur: 0.3, gain: 0.95 }); rumble(d, t + 0.02, { pink: true, type: 'bandpass', q: 0.8, lp0: 1500, lp1: 380, dur: 0.4, gain: 0.8, attack: 0.02 }); }, // the blade folds in: a double clank, and the wind goes on
    handFree(d, t) { metal(d, t, 196, 0.26, 0.26); boom(d, t, { f0: 230, f1: 110, dur: 0.18, gain: 0.55 }); }, // the ram that cost nothing: a clear ring
    cleanBreak(d, t, o) { slam(d, t, 0.45 * o.v); crunch(d, t, 0.16, 1.0 * o.v, 3000); boom(d, t, { f0: 196, f1: 46, dur: 0.34, gain: 1.05 * o.v }); metal(d, t, 176, 0.16, 0.2 * o.v); rumble(d, t + 0.03, { pink: true, type: 'bandpass', q: 0.8, lp0: 1700, lp1: 420, dur: 0.34, gain: 0.8 * o.v, attack: 0.02 }); }, // split at one stroke, and the grit runs off both sides of the bow
    swipeOut(d, t) { rumble(d, t, { pink: true, type: 'bandpass', q: 3.5, lp0: 420, lp1: 1050, dur: 0.12, gain: 2.6, attack: 0.05 }); metal(d, t + 0.04, 232, 0.2, 0.2); }, // a blade is drawn
    swipe(d, t, o) { rumble(d, t, { white: true, type: 'bandpass', q: 2.2, lp0: 2300, lp1: 520, dur: 0.17, gain: 1.7 * o.v, attack: 0.012, shape: 1.6 }); metal(d, t + 0.02, 246, 0.24, 0.22 * o.v); boom(d, t + 0.02, { f0: 172, f1: 64, dur: 0.24, gain: 0.95 * o.v }); }, // and mows: a swish, a ring of steel, a thud
    rollUp(d, t, o) { const f = 74 * Math.pow(1.09, o.n || 1); boom(d, t, { f0: f * 2, f1: f, dur: 0.2, gain: 0.75 }); metal(d, t, f * 1.5, 0.15, 0.22); }, // one more ram in the row: each knock a little higher
    rollOn(d, t) { boom(d, t, { f0: 88, f1: 176, dur: 0.4, gain: 0.95, attack: 0.03 }); buzz(d, t, { f0: 150, f1: 420, rate0: 9, rate1: 34, dur: 0.45, gain: 1.0, q: 2, attack: 0.03 }); for (let i = 0; i < 3; i++) metal(d, t + i * 0.07, 112 + 34 * i, 0.16, 0.22); }, // a heavy wheel gets going: from here on rams are free
    rollOff(d, t) { buzz(d, t, { f0: 300, f1: 90, rate0: 26, rate1: 5, dur: 0.45, gain: 0.7, q: 2 }); boom(d, t + 0.3, { f0: 84, f1: 44, dur: 0.22, gain: 0.5 }); }, // and runs down
    shellForge(d, t) { const u = t + 0.3; metal(d, u, 118, 0.7, 0.36); metal(d, u + 0.004, 177, 0.5, 0.2); boom(d, u, { f0: 176, f1: 52, dur: 0.4, gain: 1.15 }); crunch(d, u, 0.08, 0.5, 2600); rumble(d, u + 0.16, { pink: true, type: 'bandpass', q: 0.8, lp0: 2300, lp1: 700, dur: 0.5, gain: 0.9, attack: 0.04 }); metal(d, u + 0.5, 236, 0.45, 0.24); boom(d, u + 0.5, { f0: 260, f1: 118, dur: 0.24, gain: 0.7 }); }, // behind the Blast falling in: one stroke on a big anvil, the hiss of hot steel in water, and the finished shot rings
    smithTick(d, t, o) { const f = 150 + 90 * (o.k || 0); metal(d, t + 0.05, f, 0.12, 0.22); boom(d, t + 0.05, { f0: f * 1.2, f1: 84, dur: 0.1, gain: 0.4 }); }, // one more rock for the Gunsmith: a tap of a small hammer, higher the nearer the shot is
    gunsmith(d, t) { for (const [k, f, g] of [[0.05, 132, 0.8], [0.2, 148, 0.9], [0.36, 176, 1.15]]) { metal(d, t + k, f, 0.24 + 0.2 * k, 0.3 * g); boom(d, t + k, { f0: f * 1.25, f1: 62, dur: 0.2, gain: 0.8 * g }); crunch(d, t + k, 0.05, 0.4 * g, 2500); } metal(d, t + 0.62, 98, 0.16, 0.3); boom(d, t + 0.62, { f0: 128, f1: 58, dur: 0.2, gain: 1.0 }); metal(d, t + 0.7, 210, 0.3, 0.2); }, // three quick strokes, each higher, and the shot is pushed home and locked
    parting(d, t) { metal(d, t + 0.1, 132, 0.12, 0.3); boom(d, t + 0.1, { f0: 150, f1: 70, dur: 0.12, gain: 0.7 }); crunch(d, t + 0.1, 0.03, 0.4, 2500); buzz(d, t + 0.12, { f0: 170, f1: 520, rate0: 26, rate1: 90, dur: 0.24, gain: 1.5, q: 2, swell: true }); metal(d, t + 0.26, 198, 0.12, 0.3); boom(d, t + 0.26, { f0: 220, f1: 92, dur: 0.1, gain: 0.7 }); }, // behind the last shot of a weapon: the lock goes back by itself, winds up, and catches. Then the second shot
    sledgeCrack(d, t, o) { crunch(d, t, 0.12, 0.85 * o.v, 2600); boom(d, t, { f0: 150, f1: 52, dur: 0.18, gain: 0.8 * o.v }); },
    backdraftLoad(d, t) { metal(d, t, 110, 0.14, 0.26); boom(d, t, { f0: 90, f1: 60, dur: 0.14, gain: 0.5 }); rumble(d, t + 0.12, { pink: true, type: 'bandpass', q: 1.2, lp0: 420, lp1: 1300, dur: 0.1, attack: 0.18, gain: 0.7 }); boom(d, t + 0.32, { f0: 130, f1: 70, dur: 0.2, gain: 0.6 }); }, // a valve opens and the gas comes up
    sledgeLoad(d, t) { boom(d, t, { f0: 84, f1: 36, dur: 0.4, gain: 1.0 }); metal(d, t, 70, 0.4, 0.3); metal(d, t + 0.2, 98, 0.35, 0.26); boom(d, t + 0.2, { f0: 100, f1: 44, dur: 0.3, gain: 0.8 }); }, // something very heavy is bolted on
    // ---- the steps of the cards and the later ones (cards-deep.js) ----
    flip(d, t, o) { slam(d, t, 0.5 * o.v); boom(d, t, { f0: 74, f1: 168, dur: 0.34, gain: 1.1 * o.v, attack: 0.02 }); rumble(d, t, { pink: true, type: 'bandpass', q: 0.9, lp0: 420, lp1: 1700, dur: 0.4, gain: 1.1 * o.v, attack: 0.02 }); metal(d, t, 118, 0.2, 0.24 * o.v); }, // a spring lets go
    shaveKick(d, t) { rumble(d, t, { pink: true, type: 'bandpass', q: 1.6, lp0: 700, lp1: 1500, dur: 0.16, gain: 0.7, attack: 0.02 }); boom(d, t, { f0: 128, f1: 190, dur: 0.12, gain: 0.35 }); },
    thunder(d, t) { crunch(d, t, 0.14, 1.1, 3200); slam(d, t, 1.0); boom(d, t + 0.01, { f0: 210, f1: 36, dur: 0.8, gain: 1.3, big: true }); rumble(d, t + 0.05, { pink: true, lp0: 1100, lp1: 90, dur: 1.3, gain: 1.2, roll: 0.75, attack: 0.02 }); rumble(d, t + 0.35, { lp0: 420, lp1: 60, dur: 1.1, gain: 0.8, roll: 0.85, attack: 0.15 }); }, // a crack, and it rolls away
    pinReady(d, t) { for (let i = 0; i < 4; i++) metal(d, t + i * i * 0.022, 150 + 26 * i, 0.09, 0.2); boom(d, t, { f0: 96, f1: 190, dur: 0.24, gain: 0.55, attack: 0.02 }); }, // a spring is wound up
    pinHit(d, t) { metal(d, t, 262, 0.34, 0.3); metal(d, t + 0.003, 393, 0.24, 0.16); slam(d, t, 0.7); boom(d, t, { f0: 240, f1: 62, dur: 0.36, gain: 1.1 }); }, // the bumper
    lodePull(d, t) { rumble(d, t, { pink: true, type: 'bandpass', q: 2.2, lp0: 1300, lp1: 340, dur: 0.1, gain: 0.9, attack: 0.22, shape: 2 }); metal(d, t + 0.2, 142, 0.2, 0.2); boom(d, t, { f0: 60, f1: 128, dur: 0.3, gain: 0.6, attack: 0.1 }); },
    shieldBurst(d, t) { crunch(d, t, 0.3, 0.9, 3400); boom(d, t, { f0: 330, f1: 48, dur: 0.6, gain: 1.2, big: true }); slam(d, t + 0.01, 0.8); for (let i = 0; i < 6; i++) metal(d, t + 0.02 + i * 0.035, 310 - 26 * i, 0.22, 0.16); rumble(d, t + 0.03, { pink: true, type: 'bandpass', q: 0.8, lp0: 1900, lp1: 260, dur: 0.6, gain: 1.0, attack: 0.02 }); }, // glass, and a blow behind it
    arc(d, t, o) { buzz(d, t, { f0: 900, f1: 300, rate0: 96, rate1: 40, dur: 0.16, gain: 0.9 * o.v, q: 1.6 }); crunch(d, t, 0.05, 0.7 * o.v, 3600); boom(d, t, { f0: 210, f1: 90, dur: 0.12, gain: 0.5 * o.v }); },
    fault(d, t) { for (let i = 0; i < 9; i++) crunch(d, t + 0.08 + i * 0.045 + Math.random() * 0.02, 0.07, 0.75 - 0.05 * i, 1500 + 130 * i); rumble(d, t + 0.06, { lp0: 260, lp1: 90, dur: 0.6, gain: 0.8, roll: 0.7 }); }, // the cracks run off to both sides
    swing(d, t) { slam(d, t, 0.9); boom(d, t, { f0: 150, f1: 26, dur: 0.9, gain: 1.2, big: true }); crunch(d, t + 0.02, 0.4, 1.0, 1900); rumble(d, t + 0.02, { pink: true, type: 'bandpass', q: 0.7, lp0: 1500, lp1: 210, dur: 0.6, gain: 1.4, attack: 0.02, roll: 0.3 }); metal(d, t, 82, 0.4, 0.3); }, // the hammer comes down once more
    // ---- the Cairn: tons of rock drawn together, held, and thrown ----
    cairnCome(d, t, o) { boom(d, t, { f0: 40, f1: 26, dur: 2.6, gain: 1.2 * o.v, attack: 0.4, big: true }); rumble(d, t, { lp0: 90, lp1: 380, dur: 2.4, gain: 0.9 * o.v, roll: 0.8, attack: 0.8, shape: 1.4 }); for (let i = 0; i < 5; i++) crunch(d, t + 0.5 + i * 0.34, 0.3, (0.3 + 0.08 * i) * o.v, 900); },
    cairnPull(d, t, o) { rumble(d, t, { lp0: 130, lp1: 300, dur: 1.1, gain: 0.7 * o.v, roll: 0.8, attack: 0.5, shape: 1.6 }); boom(d, t + 0.1, { f0: 34, f1: 46, dur: 0.9, gain: 0.6 * o.v, attack: 0.35 }); },
    cairnKnock(d, t, o) { boom(d, t, { f0: 96, f1: 38, dur: 0.32, gain: 0.95 * o.v }); crunch(d, t, 0.18, 0.55 * o.v, 1200); },
    cairnClench(d, t, o) { rumble(d, t, { lp0: 160, lp1: 900, dur: 0.15, gain: 0.9 * o.v, attack: 1.0, shape: 2.4, roll: 0.5 }); boom(d, t, { f0: 38, f1: 88, dur: 1.15, gain: 1.0 * o.v, attack: 0.9 }); for (let i = 0; i < 8; i++) crunch(d, t + 0.1 + i * 0.12, 0.12, (0.2 + 0.07 * i) * o.v, 800 + 120 * i); },
    cairnThrow(d, t, o) { slam(d, t, 1.0 * o.v); boom(d, t, { f0: 116, f1: 20, dur: 1.7, gain: 1.5 * o.v, big: true }); crunch(d, t, 0.8, 1.0 * o.v, 1700); debris(d, t + 0.05, 30, 1.5, 0.8 * o.v, 1000); rumble(d, t, { lp0: 900, lp1: 90, dur: 1.4, gain: 1.0 * o.v, roll: 0.6 }); },
    cairnRun(d, t, o) { boom(d, t, { f0: 70, f1: 128, dur: 0.5, gain: 0.8 * o.v, attack: 0.06 }); buzz(d, t, { f0: 110, f1: 60, rate0: 26, rate1: 9, dur: 1.2, gain: 0.9 * o.v, q: 2 }); rumble(d, t, { pink: true, lp0: 700, lp1: 200, dur: 1.0, gain: 0.6 * o.v }); },
    cairnSeam(d, t, o) { slam(d, t, 0.9 * o.v); boom(d, t, { f0: 128, f1: 24, dur: 1.3, gain: 1.4 * o.v, big: true }); metal(d, t, 62, 1.4, 0.45 * o.v); metal(d, t + 0.02, 97, 1.0, 0.3 * o.v); crunch(d, t, 0.7, 0.9 * o.v, 2200); debris(d, t + 0.08, 18, 1.2, 0.6 * o.v, 1200); },
    cairnDie(d, t, o) { slam(d, t, 1.0 * o.v); for (let i = 0; i < 4; i++) boom(d, t + i * 0.16, { f0: 124 - 18 * i, f1: 18, dur: 1.8, gain: (1.4 - 0.2 * i) * o.v, big: true }); crunch(d, t, 1.6, 1.1 * o.v, 1800); debris(d, t + 0.15, 44, 2.6, 0.9 * o.v, 900); rumble(d, t + 0.1, { lp0: 700, lp1: 50, dur: 2.8, gain: 1.1 * o.v, roll: 0.6 }); metal(d, t, 48, 2.0, 0.4 * o.v); },
    // ---- the Scrambler: joints, pressure, and a cutting torch ----
    scramCome(d, t, o) { for (let i = 0; i < 6; i++) { metal(d, t + i * 0.11 + 0.03 * (i % 2), 118 + 22 * (i % 3), 0.12, 0.2 * o.v); boom(d, t + i * 0.11, { f0: 90, f1: 60, dur: 0.12, gain: 0.35 * o.v }); } slam(d, t + 0.7, 0.6 * o.v); boom(d, t + 0.7, { f0: 118, f1: 34, dur: 1.2, gain: 1.0 * o.v, big: true }); buzz(d, t + 0.75, { f0: 170, f1: 88, rate0: 26, rate1: 12, dur: 1.3, gain: 1.3 * o.v, q: 2 }); metal(d, t + 0.72, 82, 1.1, 0.3 * o.v); }, // many joints, then the weight of the thing
    scramCoil(d, t, o) { rumble(d, t, { white: true, type: 'bandpass', q: 1.6, lp0: 420, lp1: 1500, dur: 0.06, gain: 0.4 * o.v, attack: 0.3, shape: 2 }); for (let i = 0; i < 4; i++) metal(d, t + i * 0.07, 140 + 18 * i, 0.07, 0.12 * o.v); },
    scramJet(d, t, o) { boom(d, t, { f0: 170, f1: 40, dur: 0.38, gain: 1.05 * o.v }); rumble(d, t, { pink: true, type: 'bandpass', q: 0.8, lp0: 1500, lp1: 240, dur: 0.36, gain: 1.0 * o.v, attack: 0.008 }); },
    scramStop(d, t, o) { boom(d, t, { f0: 88, f1: 46, dur: 0.24, gain: 0.8 * o.v }); for (let i = 0; i < 5; i++) metal(d, t + i * 0.022, 104 + 26 * (i % 3), 0.12, 0.17 * o.v); },
    scramAim(d, t, o) { buzz(d, t, { f0: 92, f1: 350, rate0: 16, rate1: 70, dur: 1.05, gain: 0.95 * o.v, swell: true, q: 3 }); boom(d, t, { f0: 46, f1: 70, dur: 0.95, gain: 0.5 * o.v, attack: 0.4 }); },
    scramLock(d, t, o) { for (let i = 0; i < 3; i++) { boom(d, t + i * 0.15, { f0: 230 + 50 * i, f1: 130 + 30 * i, dur: 0.1, gain: 0.95 * o.v }); metal(d, t + i * 0.15, 260 + 60 * i, 0.1, 0.3 * o.v); } }, // three quick knocks, rising: it has stopped turning, get off the line
    scramRam(d, t, o) { slam(d, t, 0.8 * o.v); boom(d, t, { f0: 150, f1: 38, dur: 0.6, gain: 1.05 * o.v }); metal(d, t, 96, 0.7, 0.4 * o.v); crunch(d, t, 0.35, 0.8 * o.v, 2000); },
    scramArm(d, t, o) { crunch(d, t, 0.4, 0.9 * o.v, 2300); boom(d, t, { f0: 160, f1: 46, dur: 0.5, gain: 1.0 * o.v }); for (let i = 0; i < 5; i++) metal(d, t + 0.03 + i * 0.05, 190 - 18 * i, 0.3, 0.24 * o.v); debris(d, t + 0.06, 12, 0.8, 0.6 * o.v, 1300); }, // two arms are torn off
    scramFire(d, t, o) { boom(d, t, { f0: 138, f1: 42, dur: 0.6, gain: 1.1 * o.v }); crunch(d, t, 0.25, 0.7 * o.v, 2400); },
    scramBurn(d, t, o) { buzz(d, t, { f0: 104, f1: 98, rate0: 58, rate1: 58, dur: 0.3, gain: 0.95 * o.v, q: 1.6, attack: 0.05 }); rumble(d, t, { pink: true, type: 'bandpass', q: 0.8, lp0: 1100, lp1: 900, dur: 0.28, gain: 0.45 * o.v, attack: 0.05 }); boom(d, t, { f0: 52, f1: 50, dur: 0.28, gain: 0.45 * o.v, attack: 0.05 }); },
    scramBite(d, t) { boom(d, t, { f0: 134, f1: 50, dur: 0.26, gain: 0.9 }); rumble(d, t, { white: true, type: 'bandpass', q: 1.5, lp0: 2100, lp1: 600, dur: 0.16, gain: 0.7 }); },
    scramDie(d, t, o) { slam(d, t, 0.8 * o.v); boom(d, t, { f0: 126, f1: 26, dur: 1.3, gain: 1.15 * o.v, big: true }); boom(d, t + 0.18, { f0: 104, f1: 24, dur: 1.2, gain: 0.8 * o.v, big: true }); crunch(d, t, 0.6, 0.85 * o.v, 2300); for (let i = 0; i < 7; i++) metal(d, t + 0.05 + i * 0.06, 150 - 11 * i, 0.3, 0.2 * o.v); debris(d, t + 0.1, 18, 1.1, 0.6 * o.v, 1200); },
    // ---- the game ----
    cleared(d, t) { rumble(d, t, { lp0: 90, lp1: 700, dur: 0.1, gain: 0.9, attack: 0.45, shape: 3 }); boom(d, t + 0.45, { f0: 62, f1: 34, dur: 1.6, gain: 1.1 }); boom(d, t + 0.45, { f0: 93, f1: 51, dur: 1.2, gain: 0.5, body: 0 });
      note(d, t + 0.45, 124, 0.9, 0.2); note(d, t + 0.45, 186, 0.9, 0.14); },
    wave(d, t) { boom(d, t, { f0: 58, f1: 44, dur: 1.2, gain: 0.7, attack: 0.03 }); },
    life(d, t) { boom(d, t, { f0: 98, f1: 49, dur: 0.6, gain: 0.8 }); note(d, t, 196, 0.2, 0.2); note(d, t + 0.14, 294, 0.2, 0.2); note(d, t + 0.28, 392, 0.4, 0.2); }, // an extra ship
    over(d, t) { boom(d, t, { f0: 60, f1: 15, dur: 3.2, gain: 1.3 }); rumble(d, t, { lp0: 700, lp1: 40, dur: 3.0, gain: 1.2, roll: 0.5, attack: 0.1 }); note(d, t + 0.2, 98, 1.6, 0.2); note(d, t + 0.2, 92.5, 1.6, 0.2); }, // game over
  };
  const ROOM = { thunder: 0.7, shieldBurst: 0.45, swing: 0.5, flip: 0.25, arc: 0.3, pikeCaught: 0.4, pikeTug: 0.2, postSmash: 0.6, dredgeCome: 0.8, dredgeHum: 0.4, dredgeEat: 0.4, dredgeWarn: 0.6, dredgeOpen: 0.7, podHit: 0.4, podBreak: 0.8, bayThrow: 0.5, cellBreak: 0.5, dredgeDie: 0.9, riderCome: 0.6, plateOff: 0.45, joustLost: 0.4, riderDie: 0.8, stillIn: 0.4, stillHum: 0.4, stillDie: 0.6, limpTear: 0.25, limpDie: 0.25, reefPeel: 0.35, backdraft: 0.45, sledge: 0.5, haulOut: 0.35, shellForge: 0.45, gunsmith: 0.35, undertow: 0.5, smoulBreak: 0.4, press: 0.3, ingot: 0.3, cairnCome: 0.7, cairnPull: 0.5, cairnKnock: 0.3, cairnClench: 0.4, cairnThrow: 0.7, cairnRun: 0.5, cairnSeam: 0.6, cairnDie: 0.9, scramCome: 0.6, scramRam: 0.35, scramArm: 0.4, scramJet: 0.35, scramStop: 0.3, scramFire: 0.4, scramDie: 0.7, lodeBreak: 0.8, lodeHum: 0.5, drumHit: 0.4, vaultCrack: 0.5, vaultOpen: 0.7, vaultKnock: 0.4, domeFall: 0.4, bollardDie: 0.5, sinkEat: 0.6, sinkHum: 0.4, harkHowl: 0.8, harkClank: 0.2, harkIn: 0.5, harkSafe: 0.5, harkerDie: 0.4, packLead: 0.4, convoyCome: 0.6, convoyGo: 0.5, pikeGo: 0.35, pikeStick: 0.4, pikeDie: 0.3, threadDie: 0.35, hark: 0.35, kilnArrive: 0.6, ventBreak: 0.4, kilnDie: 0.8, courierDie: 0.35, lance: 0.5, scatter: 0.3, rock: 0.3, blastFire: 0.3, blastOut: 0.5, blastIn: 0.8, die: 0.35, boltHit: 0.45, dead: 0.7, over: 0.8, cleared: 0.6, wave: 0.5, pickup: 0.3, life: 0.4, fold: 0.25, clang: 0.3, thud: 0.25, pack: 0.35, boltBurst: 0.3, boltFire: 0.25, hull: 0.3 };
  const GAP = { shaveKick: 0.08, arc: 0.06, pinReady: 0.3, lodePull: 0.15, pikeTug: 0.1, pikeCall: 0.6, limpCoil: 0.12, limpLeap: 0.08, streamIn: 0.8, streamOut: 0.8, houndTumble: 0.12, harkClank: 0.12, harkIn: 0.6, harkSafe: 0.6, dredgeHum: 0.6, dredgeEat: 0.12, podHit: 0.1, riderRun: 0.8, plateOff: 0.1, stillHum: 0.5, limpBite: 0.06, limpDie: 0.05, reefPeel: 0.06, softBurst: 0.05, ploughGrit: 0.07, sledgeCrack: 0.04, cleanBreak: 0.05, swipe: 0.05, swipeOut: 0.5, laneIn: 0.4, laneRam: 0.05, ringShot: 0.1, rollUp: 0.05, smithTick: 0.05, smoulder: 0.05, cairnKnock: 0.06, cairnPull: 0.5, scramBurn: 0.15, scramStop: 0.08, fireRoar: 0.3, drumHit: 0.05, drumRoll: 0.2, vaultKnock: 0.15, lodeHum: 0.5, sinkHum: 0.4, sinkEat: 0.1, domeFall: 0.1, hark: 0.08, threadHum: 0.14, harkShut: 0.2, ignite: 0.3, ore: 0.035, rock: 0.03, bump: 0.12, thud: 0.05, shield: 0.06, die: 0.04, chirp: 0.1, boltBurst: 0.05, laserOn: 0.25 }; // shortest time between two of the same sound

  // ---- variants: other takes on a sound, to choose between (see soundvariants.js and sounds.html). The standard
  //      sound of each name is the one in S above; a variant replaces it only when it is picked. ----
  const VARIANTS = {}, OWN = {}, LOOPS = []; // OWN: sounds that come with a file of their own, see add: { must: never left out when much is playing }
  // detail: 1, or less when much is playing. steady: what a loop weighs that sounds all the time
  const KIT = { get mk() { return mk; }, to, get detail() { return detail; }, steady(w, n) { steady = [w, n]; }, lighter(w) { if (cur) cur.w -= w; }, get beast() { return beast; }, voice: voiceOn, get verb() { return verb; }, get ac() { return ac; }, get white() { return white; }, get pink() { return pink; }, get brown() { return brown; }, get grit() { return grit; }, get gritLoud() { return gritLoud; },
    boom, rumble, debris, buzz, metal, note, slam, crunch, track, std(name, d, t, o) { S[name](d, t, o); } };
  let picks = Object.assign({}, (window.THRUST_DEFAULTS || {}).sounds); try { Object.assign(picks, JSON.parse(localStorage.getItem('thrust.sound.picks.v2') || '{}')); } catch (e) {} // 'a' = the original sound
  const LEAD = 0.015;
  function play(name, o) {
    if (!ac || !live || ac.state !== 'running' || !S[name]) return; // a name with only variants and no standard sound is not played: add a standard one to S first
    o = o || {}; if (o.v === undefined) o.v = 1;
    if (o.v <= 0.02) return;
    const now = ac.currentTime, own = OWN[name], t = own ? now + LEAD : now, key = name + (o.size || ''); // the Sleeper's are ten times the size of the others, and Safari lets the clock run on while one is put together: without a little time ahead its first blow would begin in the middle, with a click
    if (GAP[name] && t - (lastAt[key] === undefined ? -9 : lastAt[key]) < GAP[name]) return;
    if (voiceCount() > 70 && !(own && own.must) && !LOUD.has(name)) { H.drop++; return; } // never bury the important ones
    const keep = own ? own.must : LOUD.has(name) ? 3 : 0, need = weighs[name] || (own ? 300 : 60); if (!room(need, !!own, keep) && (keep < 3 || loadNow()[1] && loadNow()[0] + muW + need > most * 1.1)) { H.drop++; return; }
    { const [, mine] = loadNow(); detail = own && (strain || mine + need > OWNMOST * 0.8 * most / TOP) ? 0.5 : 1; } // when it gets full the Sleeper's sounds are made of fewer parts, see KIT.detail
    lastAt[key] = t;
    cur = { name, t, end: t, w: 0, n: 0, src: [], wires: [], out: null, v: Math.min(1.5, o.v), own: !!own, keep: +keep };
    const d = outlet({ pan: o.pan, room: ROOM[name] || 0, loud: name === 'blastOut' || name === 'blastIn' || name === 'blastFire', beast: !!OWN[name] });
    const alt = picks[name] && VARIANTS[name] && VARIANTS[name].find(v => v.id === picks[name]); // the owner's pick for this sound, if it is not the standard one
    const began = performance.now(); try { if (alt) alt.play(d, t, o, KIT); else S[name](d, t, o); } catch (e) { lastError = name + ': ' + e.message; diary('error in the sound ' + lastError, true); /* a sound must never stop the game */ }
    { const d = performance.now() - began; if (d > H.slow) H.slow = d; if (pulseAt && d > pulseAt.slow) pulseAt.slow = d; }
    if (detail === 1) weighs[name] = Math.max(cur.w, (weighs[name] || 0) * 0.9); { const g = cur; cur = null; made++; groups.push(g); if (g.w > need) room(0, g.own, keep, g); loadNow(); } // the first time it may weigh more than was thought: then others make room before it is heard
  }

  // ---- the engine: several to choose from (see sounds.html). Each is built once, runs all the time, and is only
  //      turned up and down. build() returns set(L, t): L is thrust from 0 to 1. ----
  const mk = {
    noise(buf, rate, at) { const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; n.playbackRate.value = rate || 1; n.start(ac.currentTime, at || Math.random() * 2); endless.push(n); return n; },
    osc(type, f) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(ac.currentTime); endless.push(o); return o; },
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
      return { set(L, t) { to(nb.frequency, 300 + 700 * L, t, 0.08); to(ef.frequency, 700 + 2600 * L * L, t, 0.06); to(mix.gain, 0.5 + 0.9 * L, t, 0.06);
        to(sk.sl.frequency, 24 + 50 * L, t, 0.1); to(sk.sg.gain, 7 + 7 * L, t, 0.1); to(eg.gain, L > 0 ? 0.05 + 0.1 * L : 0, t, 0.05);
        to(xf.frequency, 900 + 1500 * L, t, 0.08); to(xg.gain, 0.1 * L * L * L, t, 0.06); } }; } },
    rumble: { name: 'Deep rumble', text: 'A heavy, steady low drone with a soft thump when it lights. No hiss. The bassiest one.', kick: 0.8, build() {
      const eg = mk.gain(0), lf = mk.filt('lowpass', 160, 0.9), ng = mk.gain(1.6), tone = mk.gain(0.5), tf = mk.filt('lowpass', 500, 0.6), tg = mk.gain(0.5);
      mk.chain(mk.noise(brown), lf, ng, eg); mk.shake(ng.gain, 7, 5);
      for (const f of [41.2, 55, 82.65]) mk.osc('sawtooth', f).connect(tone);
      mk.chain(tone, mk.drive(4), tf, tg, eg); eg.connect(bus);
      return { set(L, t) { to(lf.frequency, 130 + 300 * L, t, 0.1); to(tf.frequency, 350 + 1100 * L, t, 0.1); to(tone.gain, 0.35 + 0.5 * L, t, 0.1);
        to(eg.gain, L > 0 ? 0.075 + 0.10 * L : 0, t, 0.07); } }; } },
    turbine: { name: 'Turbine', text: 'A jet engine: a whine that spools up and down with a breath of air behind it.', build() {
      const eg = mk.gain(0), bp = mk.filt('bandpass', 400, 2.2), wg = mk.gain(0.5), a = mk.osc('sawtooth', 180), b = mk.osc('sawtooth', 182), c = mk.osc('square', 363);
      a.connect(wg); b.connect(wg); const cg = mk.gain(0.25); c.connect(cg); cg.connect(wg); mk.chain(wg, bp, eg);
      const hf = mk.filt('highpass', 2400), hg = mk.gain(0); mk.chain(mk.noise(white), hf, hg, eg);
      const mf = mk.filt('bandpass', 520, 0.6), mg = mk.gain(0.5); mk.chain(mk.noise(pink), mf, mg, eg); eg.connect(bus);
      return { set(L, t) { const f = 170 + 250 * L; // the whine is slow to follow the stick, like a rotor with weight
        to(a.frequency, f, t, 0.45); to(b.frequency, f * 1.012, t, 0.45); to(c.frequency, f * 2.02, t, 0.45); to(bp.frequency, f * 2.2, t, 0.45);
        to(hg.gain, 0.15 + 0.5 * L, t, 0.1); to(mf.frequency, 400 + 500 * L, t, 0.1); to(eg.gain, L > 0 ? 0.07 + 0.09 * L : 0, t, 0.12); } }; } },
    hum: { name: 'Ion hum', text: 'A clean electric hum that brightens with thrust. Smooth and easy on the ears over a long run.', build() {
      const eg = mk.gain(0), mix = mk.gain(0.6), lp = mk.filt('lowpass', 500, 0.8), trem = mk.gain(0.85), lfo = mk.osc('sine', 6.5), lg = mk.gain(0.15);
      for (const [ty, f, v] of [['sine', 55, 1], ['triangle', 110, 0.6], ['triangle', 110.8, 0.6], ['sine', 164.8, 0.35], ['sawtooth', 220.6, 0.12]]) { const g = mk.gain(v); mk.osc(ty, f).connect(g); g.connect(mix); }
      lfo.connect(lg); lg.connect(trem.gain); mk.chain(mix, mk.drive(2.2), lp, trem, eg);
      const af = mk.filt('bandpass', 2000, 1), ag = mk.gain(0); mk.chain(mk.noise(pink), af, ag, eg); eg.connect(bus);
      return { set(L, t) { to(lp.frequency, 350 + 1500 * L, t, 0.12); to(mix.gain, 0.45 + 0.6 * L, t, 0.1); to(lfo.frequency, 5 + 6 * L, t, 0.2);
        to(ag.gain, 0.25 * L, t, 0.1); to(eg.gain, L > 0 ? 0.055 + 0.066 * L : 0, t, 0.09); } }; } },
    torch: { name: 'Blowtorch', text: 'A throaty, fluttering burn, like an afterburner. The dirtiest one.', kick: 0.6, build() {
      const eg = mk.gain(0), f1 = mk.filt('bandpass', 180, 5), f2 = mk.filt('bandpass', 450, 3), sum = mk.gain(3), fl = mk.gain(0.6), lp = mk.filt('lowpass', 1500, 0.6), src = mk.noise(pink);
      src.connect(f1); src.connect(f2); f1.connect(sum); const g2 = mk.gain(0.6); f2.connect(g2); g2.connect(sum);
      const sk = mk.shake(fl.gain, 70, 6); mk.chain(sum, fl, mk.drive(8), lp, eg, bus);
      return { set(L, t) { to(f1.frequency, 150 + 150 * L, t, 0.08); to(f2.frequency, 380 + 380 * L, t, 0.08); to(sum.gain, 2 + 4 * L, t, 0.08);
        to(sk.sl.frequency, 45 + 60 * L, t, 0.1); to(lp.frequency, 1000 + 2200 * L, t, 0.08); to(eg.gain, L > 0 ? 0.05 + 0.07 * L : 0, t, 0.05); } }; } },
    quiet: { name: 'Nearly silent', text: 'A soft thump when the engine lights, then only a faint low breath. For when the engine should stay out of the way.', kick: 1, build() {
      const eg = mk.gain(0), lf = mk.filt('lowpass', 220, 0.8); mk.chain(mk.noise(brown), lf, eg, bus);
      return { set(L, t) { to(lf.frequency, 160 + 200 * L, t, 0.1); to(eg.gain, L > 0 ? 0.08 + 0.16 * L : 0, t, 0.08); } }; } },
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
    { const a = mk.osc('sawtooth', 220), b = mk.osc('triangle', 330), lp = mk.filt('lowpass', 700, 1.2), hot = mk.gain(0), calm = mk.gain(0); a.connect(lp); b.connect(lp); mk.chain(lp, hot, bus);
      mk.osc('sine', 220).connect(calm); mk.osc('sine', 330.6).connect(calm); calm.connect(bus); ear = { a, b, lp, hot, calm }; }
    { const f1 = mk.filt('bandpass', 420, 0.9), f2 = mk.filt('bandpass', 900, 1.6), g = mk.gain(0), g2 = mk.gain(0.5), src = mk.noise(pink); src.connect(f1); src.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g); g.connect(bus); wind = { f1, f2, g }; } // in the Slipstream, see frame() // inside a Harker's ring, see frame()
    // The laser: the ion hum (the owner's pick). A clean electric hum while the beam is on, quiet in empty space;
    // on a rock or an enemy it is louder, brighter, and its flutter quickens.
    { const tones = [], lg = mk.gain(0), mix = mk.gain(0.6), lp = mk.filt('lowpass', 500, 0.8), trem = mk.gain(0.85), lfo = mk.osc('sine', 6.5), tg = mk.gain(0.15);
      for (const [ty, f, v] of [['sine', 98, 1], ['triangle', 196, 0.6], ['triangle', 197.4, 0.6], ['sine', 294, 0.35], ['sawtooth', 392.9, 0.14]]) { const g = mk.gain(v), o = mk.osc(ty, f); tones.push(o); o.connect(g); g.connect(mix); }
      lfo.connect(tg); tg.connect(trem.gain); mk.chain(mix, mk.drive(2.2), lp, trem, lg, bus);
      las = { lg, mix, lp, lfo, tg, tones, low: false }; }
  }
  function frame(s) {
    { const n = performance.now(), d = n - lastFrame; if (lastFrame && !document.hidden) { if (d > H.frame) H.frame = d; if (pulseAt && d > pulseAt.frame) pulseAt.frame = d; } lastFrame = n; }
    try { guard(); } catch (e) { lastError = 'guard: ' + e.message; } if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, on = !s.paused && !muted, L = on ? s.thrust : 0, key = '' + on + (L > 0) + !!(on && s.laser) + !!s.hit + !!s.weak + !!s.wide + !!s.ear + !!(s.ear && s.ear.howl) + !!s.wind;
    if (key === frameKey && t - frameT < 0.03 && t >= frameT) return; frameKey = key; frameT = t; sweep(); // thirty times a second however fast the screen is, and at once when something is switched
    H.v = Math.max(H.v, voiceCount()); loadNow();
    if (ear) { // the noise meter, heard: its pitch is how full it is, going up and coming down. Harsh while the engine burns, a soft fifth while it is silent
      const q = on && !(s.ear && s.ear.howl) ? s.ear : null, k = q ? q.ear : 0, h = q ? Math.min(1, q.heard) : 0, f = 220 * Math.pow(2, 1.6 * k);
      to(ear.a.frequency, f, t, 0.03); to(ear.b.frequency, f * 1.498, t, 0.03); to(ear.lp.frequency, 700 + 1500 * k, t, 0.05);
      to(ear.hot.gain, q ? 0.13 * h * (0.45 + 0.55 * k) + 0.035 * k * (1 - h) : 0, t, 0.04); to(ear.calm.gain, q ? 0.03 * (1 - h) * (1 - k) : 0, t, 0.12); }
    if (wind) { const w = on ? s.wind : null, k = w ? w.k : 0, v = w ? w.v : 0; to(wind.g.gain, 0.5 * k * (0.45 + 0.55 * v), t, 0.12); to(wind.f1.frequency, 300 + 420 * v, t, 0.15); to(wind.f2.frequency, 700 + 900 * v, t, 0.15); } // a rush of water that rises with the speed
    if (eng) { eng.set(L, t); if (L > 0 && wasThrust <= 0 && ENGINES[engId].kick) play('ignite', { v: ENGINES[engId].kick }); }
    wasThrust = L;
    for (const f of LOOPS) { try { f(on, t, KIT); } catch (e) { lastError = 'loop: ' + e.message; } }
    const firing = on && s.laser, q = s.q === undefined ? 1 : s.q;
    if (firing && !wasFiring) play('laserOn');
    wasFiring = firing;
    const cut = firing && s.hit;
    if (las.low !== !!s.wide) { las.low = !!s.wide; for (const o of las.tones) to(o.detune, las.low ? -702 : 0, t, 0.05); } // Wide Cut: a third lower
    to(las.lg.gain, !firing ? 0 : cut ? (s.weak ? 0.06 : 0.09) : 0.025, t, 0.04);
    to(las.lp.frequency, cut ? (s.weak ? 900 : 1500 + 700 * q) : 450, t, 0.06);
    to(las.mix.gain, cut ? 1.1 : 0.5, t, 0.06);
    to(las.lfo.frequency, cut ? 13 : 6, t, 0.08); to(las.tg.gain, cut ? 0.3 : 0.12, t, 0.08);
  }

  window.THRUST_SOUND = {
    unlock(e) { // e: the event, if there is one
      // any state but running: Safari also has 'interrupted', after a call or a switch to another app
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} // iPad and iPhone: play even when the device is set to silent, as games do
      const a = e && e.type; if (a && a !== 'pointerdown' && !(a === 'pointerup' && e.pointerType === 'mouse')) tapT = performance.now(); if (!init()) return; settle(a || 'touch'); if (touching() || a !== 'pointerdown') touched(a || 'touch'); },
    play, frame,
    engines: Object.keys(ENGINES).map(id => ({ id, name: ENGINES[id].name, text: ENGINES[id].text })), setEngine: useEngine, get engine() { return engId; },
    context() { return ac && ac.state === 'running' ? ac : null; },
    // Stops the audio clock itself while the game is paused or the page is out of sight, so nothing (effects, engine,
    // music) can keep sounding from a tab nobody is looking at. Started again when play resumes.
    hush(on, why) { hushed = !!on; if (why === 'hidden' && ac) stale = 'the page was hidden'; settle(why || 'pause'); }, musicDest() { return musicIn; }, music, to, get gen() { return gen; }, // for music.js. gen: goes up with every new mix, and whatever sounds all the time has to be built into it again
    setVolume(v) { const was = vol; vol = Math.max(0, Math.min(1, v)); if (!was !== !vol) { diary('volume ' + Math.round(vol * 100)); settle('volume'); } else if (live && ac.state === 'running') to(master.gain, vol, ac.currentTime, 0.05); },
    setMuted(m) { if (muted === !!m) return; muted = !!m; diary(muted ? 'muted' : 'not muted'); settle('M key'); },
    // "Restart sound": the last step of the ladder at once, inside the touch that asks for it, and in the pause too, with a sound to hear that it works. Resolves to whether something reached the output.
    async renew(why) { if (!init()) return false; const quiet = hushed; tryT = quiet ? performance.now() + 4000 : 0; const nap = ms => new Promise(r => setTimeout(r, ms)); await renew(why || 'asked for'); let top = 0; const end = performance.now() + 2600;
      while (live && performance.now() < end) { if (ac.state === 'running' && ac.currentTime > 0.05) { if (!top) { delete lastAt.pickup; play('pickup', { type: 'shield', v: 0.8 }); } await nap(120); const l = this.level(); if (l > top) top = l; if (top > 1e-4) break; } await nap(40); }
      const heard = top > 1e-4 || !vol || muted; diary('the sound to test it: ' + (heard ? 'at the output with ' + top.toFixed(3) : 'nothing at the output'), !heard); if (heard) well(); if (quiet) { await nap(600); tryT = 0; if (hushed) settle('pause'); } return heard; },
    shutRest: null, // the music puts here how the context of the pause menu is closed
    set onLost(f) { onLost = f; }, get lost() { return lost; }, get rung() { return rung; }, get context_() { return ac; }, get opened() { return [opened, shut]; }, kit: KIT, // the last four for tests
    // how the sound is doing. report: since the last report, for the recording. health: one line, all of it
    report() { const h = H; for (const k in T) T[k] = ['v', 'n', 'w', 'gap', 'mu', 'slow', 'frame'].includes(k) ? Math.max(T[k], h[k]) : T[k] + h[k]; H = blank(); const log = BOX.since(), o = { st: ac ? ac.state : 'none', sr: ac ? ac.sampleRate : 0, v: h.v, n: h.n, w: Math.round(h.w), or: h.orders }; for (const [k, v] of [['mu', Math.round(h.mu)], ['thin', h.thin], ['drop', h.drop], ['cut', h.cut], ['bad', h.bad], ['re', h.starts], ['late', Math.round(h.late * 1000)], ['gap', Math.round(h.gap * 1000)], ['strain', strain], ['slow', Math.round(h.slow)], ['frame', Math.round(h.frame)], ['log', log.length ? log : 0], ['err', lastError]]) if (v) o[k] = v; return o; },
    health() { const q = k => T[k] + H[k], m = k => Math.max(T[k], H[k]); return (ac ? ac.state + ', ' + ac.sampleRate + ' Hz' : 'not started') + (live ? '' : ', switched off') + ' | now ' + (ac ? voiceCount() + ' voices, weight ' + Math.round(loadNow()[0]) : '-') + ' | peak ' + m('v') + ' voices, ' + m('n') + ' nodes, weight ' + Math.round(m('w')) + ', the ceiling with music ' + Math.round(most) + ' | music ' + Math.round(m('mu')) + (q('thin') ? ', ' + q('thin') + ' s with fewer parts' : '') + ' | left out ' + q('drop') + ', cut short ' + q('cut') + ' | bad values ' + q('bad') + ', restarts ' + q('starts') + ' | fell behind ' + Math.round(q('late') * 1000) + ' ms, at most ' + Math.round(m('gap') * 1000) + ' at once' + (lastError ? ' | ' + lastError : ''); },
    // One word for the pause menu, about the time before the pause: off, asleep (the device does not start), silent (nothing comes out though it should), strained (it could not keep up in the last minute), fine
    get status() { return muted || !vol ? 'off' : !ac || ill === 'asleep' || ill === 'interrupted' ? 'asleep' : lost || ill || stood || flatLong ? 'silent' : performance.now() - strainT < 60000 ? 'strained' : 'fine'; },
    // Everything the black box holds, as text. Nothing personal is in it, see sound-box.js
    text() { return BOX.text(['now: ' + this.status + ', contexts opened ' + opened + ', closed ' + shut, 'in all: ' + this.health()]); },
    get muted() { return muted; }, get running() { return !!ac && ac.state === 'running'; }, get voices() { return voiceCount(); },
    // variants: [{ id, name, text, play(d, t, o, kit) }]. d: where the sound goes; t: start time; o: the game's values; kit: the helpers above.
    addVariants(name, list) { VARIANTS[name] = (VARIANTS[name] || []).concat(list); }, variantsOf(name) { return (VARIANTS[name] || []).map(v => ({ id: v.id, name: v.name, text: v.text })); },
    setPick(name, id) { picks[name] = id || 'a'; try { localStorage.setItem('thrust.sound.picks.v2', JSON.stringify(picks)); } catch (e) {} }, get picks() { return Object.assign({}, picks); },
    // A family of sounds in a file of its own: table { name(d, t, o, kit) }, room and gap as above, must: a list of names that are played however much is sounding, warn: those of them that are the last to give way. They go through the way of the Sleeper.
    add(table, room, gap, must, warn) { for (const n in table) { S[n] = (d, t, o) => table[n](d, t, o, KIT); OWN[n] = { must: (warn || []).includes(n) ? 2 : must.includes(n) ? 1 : 0 }; } Object.assign(ROOM, room); Object.assign(GAP, gap); },
    addLoop(f) { LOOPS.push(f); }, // f(on, t, kit), once per drawn frame: for what sounds all the time
    hold(sound, music) { if (!ac) return; const t = ac.currentTime; for (const [p, v] of [[held.gain, sound], [musicHeld.gain, music]]) to(p, v, t, v < (p.said === undefined ? 1 : p.said) ? 0.07 : 0.3); }, // silence on order: how much of the other sounds and of the music may be heard, 0 to 1
    get names() { return Object.keys(S); }, get lastError() { return lastError; },
    stage(name) { return { bus, held, beast, musicIn, musicHeld, master, root, comp }[name]; }, // for tests
    level() { if (!meter) return 0; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
    // for tests: share of the output's energy in bands (below 120 Hz, 120 to 300, 300 to 1000, above 1000)
    bands() { if (!meter) return null; const b = new Float32Array(meter.frequencyBinCount); meter.getFloatFrequencyData(b); const hz = ac.sampleRate / meter.fftSize, o = [0, 0, 0, 0];
      for (let i = 1; i < b.length; i++) { const f = i * hz, p = Math.pow(10, b[i] / 10); o[f < 120 ? 0 : f < 300 ? 1 : f < 1000 ? 2 : 3] += p; }
      const s = o[0] + o[1] + o[2] + o[3] || 1; return o.map(v => Math.round(100 * v / s)); },
  };
})();
