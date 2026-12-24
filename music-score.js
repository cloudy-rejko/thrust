// Music for Thrust, the score: which wave gets the works and which the motor, how one becomes the other, and what they have in common.
//
//   the works (music-forge.js)     title, pause menu, cards, mining, a wave won, a ship lost, the end
//   the motor (music-redline.js)   bosses, minibosses, the waves that are a fight from beginning to end, and any other wave for as long as it is thick with enemies
//
// One pulse for each act (work), and every fight turns in a simple ratio to it (gear): 3 beats to 2 of the works, 4 to 3, or 5 to 3 for the duel. The tonic of an act is the same on both
// sides, E, D, B, E, and a boss stands on B flat. Between the two is a figure of a bar or two in which both pulses are heard together, so the new one is there before it takes over:
// up, with anvils that keep the old beat while drums and the bass wind up in the new one, and down, where the motor runs out over the first beats of the press.
// What stays the same on both sides: the blow of a ram, the bell and the heart of a hurt ship, the machines in the background, the hammer figure 0 1 -2 6 5.
'use strict';
(function () {
  const K = window.THRUST_MUSIC_KIT, F = window.THRUST_FORGE, R = window.THRUST_REDLINE; if (!K || !F || !R) return;
  const L = (i, line, more) => Object.assign({ i, lines: [line] }, more), TUNE = F.TUNE;
  const steps = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), words = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(' ');

  // The motor starts: g beats to one of the works. The anvil and the second hammer keep the old beat and its half to the end, on the old tonic; the toms bring the new beat, and the wire
  // plays the first three notes of the hammer figure into it: 0 1 -2, and its next note, 6, is the B flat of a boss. The first bar, with the old beat alone, only comes when a wave begins.
  function up(g) {
    const beat = g === 3 / 2 ? 4 : 3, n = g === 5 / 3 ? 15 : 12, old = Math.round(beat * g), half = old / 2 | 0, last = n - beat, anvil = steps(n, i => i % old ? '.' : '8'), second = steps(n, i => i % old === half ? '5' : '.');
    return { side: 'b', name: old + '-' + beat, bpm: 0, beat, steps: n, phrase: 2, once: 2, echo: beat, layers: [
      L('anvil', anvil + '|' + anvil), L('second', second + '|' + second), L('tom', '.'.repeat(n) + '|' + steps(n, i => i === n - 1 ? '.' : i >= last ? '8' : i % beat ? i > n / 2 ? '4' : '.' : String(5 + Math.round(2 * i / n)))),
      L('pulse', words(n, i => i % old ? '.' : '0') + ' | ' + words(n, i => i === n - 1 ? '.' : i >= last ? '0!' : i % beat ? '0,' : '0')),
      L('wire', words(n, () => '.') + ' | ' + { 12: beat === 4 ? '0 _ _ _ 1~ _ _ _ -2~ _ _ _' : '0 _ _ _ _ _ 1~ _ _ -2~ _ _', 15: '0 _ _ _ _ _ 1~ _ _ _ _ _ -2~ _ _' }[n], { v: 1.3 }),
      L('riser', words(n, () => '.') + ' | 0' + ' _'.repeat(n - 1), { v: 1.3 }) ] };
  }
  // The same inside a wave of act 2, whose beat is 4 + 5: half a bar of it is three beats of the motor
  const limp = { side: 'b', name: '9-3', bpm: 0, beat: 3, steps: 9, phrase: 1, once: 1, echo: 3, layers: [ L('anvil', '8...8....'), L('second', '..5...5..'), L('tom', '6..7..88.'), L('pulse', '0 . 0, 0 . 0, 0! 0! .'), L('wire', '0 _ _ 1~ _ _ -2~ _ _', { v: 1.3 }), L('riser', '0 _ _ _ _ _ _ _ _', { v: 1.3 }) ] };
  // The motor runs out, and the works take the weight again: the press on its own beat, the furnace under it, and the kick still in the motor's, slower to come each time
  function down(g, root, kick) {
    const beat = g === 3 / 2 ? 6 : 4, was = Math.round(beat / g), n = 12;
    return { side: 'a', name: beat + '-' + was, root, bpm: 0, beat, steps: n, phrase: 1, once: 1, echo: beat, layers: [
      L('press', beat === 6 ? '9.....7.....' : '9...7...7...', { tr: TUNE[root] }), L('furnace', '0+7', { u: n, v: 1.1 }), L('drop', '0 _ _ _ _ _ _ _ . . . .'),
      L('kick', steps(n, i => i % was ? '.' : String(7 - 4 * i / n | 0)), { tr: kick }), L('pulse', words(n, i => i % was ? '.' : i ? '0,' : '0')),
      L('anvil', steps(n, i => i && i % beat === 0 ? '7' : '.')), L('second', steps(n, i => i === n - 1 ? '6' : i === n - beat / 2 ? '5' : '.')), L('steam', '6' + '.'.repeat(n - 1)) ] };
  }

  K.score({
    work: [76, 84, 92, 84], gears: [3 / 2, 4 / 3, 5 / 3],
    // The waves that are a fight from beginning to end, by their type. Every wave with a boss is one too. All others belong to the works, and change gear only while there are many enemies
    fights: { swarm: 1, leaders: 1, labthread: 1, swarmstream: 1, swarm2: 1 },
    still: { hush: 1, hushpowder: 1, hushstill: 1 }, // the waves of the quiet rings, which never change gear
    voice: { a: [-7, 4, 2.5], b: [-8, 2.5, 3.5] }, // the weight goes where a tablet can play it: dB at 100, 250 and 850 Hz
    rank: { saw: 1, wire: 1, siren: 1, arp: 1, pad: 1, furnace: 1, riser: 1, horn: 2, stab: 2, drop: 2 }, // what is left out first when the sound engine has too much to do, then what second. The rest always plays
    swell: { // how loud each state is. act: calm and full, one number for each act or one for all; boss: whole and broken
      a: { act: [[0.78, 0.78, 0.88, 0.78], 1.16], quiet: 1.1, fallen: 1.75, title: 1.9, pause: 1.9, cards: 1.55, cleared: 1.1, lost: 1.3, over: 1.5, won: 1.1, down: 1.2 },
      b: { act: [[1.02, 0.94, 0.88, 0.92], [1.32, 1.27, 1.14, 1.3]], boss: [[1.55, 1.45, 1.55], [1.68, 1.65, 1.76]], mini: [1.42, 1.62], up: 1.35 } },
    also: { press: [-3, -1, 0, 1, 2, 5], plate: [-5, -3, 0, 3], second: [-4, -2, 0], tom: [-1, 1, 3, 5], bell: [1], heart: [-2], strike: [0, 3, 6, 10, 14, 18, 22, 25] }, // struck outside of the lines below, see hit and sting
    build(k) {
      const pump = k.bus(1), g = { pump, tune: 0, duck: (t, to) => k.duck(pump, t, to, 0.12) }; // all that steps back for a heavy blow goes through the pump
      k.lane = 'a'; Object.assign(g, F.build(k, pump)); k.lane = 'b'; Object.assign(g, R.build(k, pump)); return g;
    },
    play: { a: F, b: Object.assign({}, R, {
      enter(g, sec, m, t, s, from) {
        const was = g.tune; g.tune = TUNE[sec.root] || 0; if (sec.key !== 'up') return;
        const inside = from.key === 'act', bar = sec.steps * s, long = inside ? bar * 0.8 : bar * 1.8, a = from.root > 5 ? from.root - 12 : from.root, b = sec.root > 5 ? sec.root - 12 : sec.root; // the deepest tone goes from the old tonic to the semitone above the new one, and falls onto it with the first beat of the motor
        g.press.play(t, was, 0.95); g.drop.play(t, a, 0.85, inside ? long * 0.5 : bar); g.drop.play(t + (inside ? long * 0.5 : bar), b + 1, 0.95, inside ? long * 0.5 : bar * 0.8, 1); if (!inside) g.plate.play(t, -3, 0.9);
        g.throttle.to(500, t, 0.02); g.throttle.to(2600, t + 0.1, long * 0.7); g.water.to(9000, t, 0.02);
      } }) },
    leave(g, t) { g.throttle.to(420, t, 0.22); g.steam.play(t, 0, 0.9); }, // the throttle closes, and the air goes out
    // The ship is one of the hammers, and the heaviest, whatever plays: the n-th ram in a row. After the eighth the last four go round
    hit(g, n, t, sec) { const r = sec.root, p = (r < -3 ? r + 12 : r) + [0, 0, 3, 5, 7, 10, 12, 15][n < 9 ? n - 1 : 4 + (n - 9) % 4], v = n === 1 ? 0.8 : 0.8 + 0.03 * Math.min(8, n); g.duck(t, n === 1 ? 0.6 : 0.36); g.press.play(t, g.tune, v); g.strike.play(t, p, v); },
    sections: Object.assign({}, F.sections, R.sections, { up: [3 / 2, 4 / 3, 5 / 3].map(up).concat(limp), down: [down(3 / 2, 0, -3), down(4 / 3, -2, 2), down(4 / 3, -5, -1), down(3 / 2, 0, -3)] }),
  });
  const D = K.D, roots = [0, -2, 7]; for (const s of D.sections.up) s.roots = roots; // the way up has the tonic of what it comes from
})();
