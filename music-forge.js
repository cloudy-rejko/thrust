// Music for Thrust, the works (Drop Forge): the music of ordinary play, of the title, the pause menu, the cards, a wave won, a ship lost, the end of a run.
// A works the size of a moon. Nothing in it is a band: it is struck, pressed, dragged and blown.
// Slow and heavy. The weight is a press (a drum of some tons), under it a bass that grinds steel on steel, and above it anvils and a horn like a shift siren.
// Each act switches on another machine, and each has a metre of its own, so that no act can be taken for another:
//   act 1  E, four beats, 76    the first shift: the press and the grinder
//   act 2  D, nine halves, 84   a second machine that limps, 4 + 5 and again 4 + 5, with a piston that never rests
//   act 3  B, twelve eight, 92  the hunters' shift: everything runs in threes
//   act 4  E, four beats, 84    all at once: blows in 3 + 3 + 5 + 2 + 3, the piston of act 2 going in fives across them, the bass an octave lower
// The tonic goes down, E, D, B, and in act 4 to the E under that: the run gets heavier. A wave won always comes home to E, where the game's own chord for it is.
// The hammer figure 0 1 -2 6 5 is in every horn line, and the motor's wire plays it too. What the works tell: a ram is a blow of the press itself, everything steps back for it, and each one in a row is struck higher; three in a row bring the horn. Enemies bring the second hammer, many of them the plates; speed brings the chain. Shield nearly gone: the grinder chokes and a bell warns, but not for long. Shield gone: everything stops for three seconds, then goes on over a heart, without its top.
// The tempos of the four acts are in music-score.js, since the fights take theirs from them. gear: 1 is that tempo.
'use strict';
(function () {
  if (!window.THRUST_MUSIC_KIT) return;
  const L = (i, lines, on, more) => Object.assign({ i, lines: [].concat(lines), on }, more);
  const work = m => !m.quiet && !m.gasp, whole = m => work(m) && !m.down && !m.warn, bar = n => Array(n).fill('.').join(' ');
  const act = (o, layers) => Object.assign({ echo: 6 }, o, { layers });

  // the drums are tuned to the tonic, or to its fifth where that would be too low to hear
  const TUNE = { 0: 0, '-2': 5, '-5': 2, 7: 2, '-6': 1, 6: 1 };
  // what a hurt ship sounds like, everywhere the same: the bell, and the heart
  const hurt = (bell, heart, q) => [ L('bell', bell, m => m.warn, { q, n: 'alarm', v: 0.75 }), L('heart', heart, m => m.down, { q, own: true, n: 'heart', dyn: m => m.downT < 9 ? 1 : 0.5 }) ];
  // what all four acts have: that, the last push, a quiet wave
  const common = (steps, low, heart, push, siren) => [ ...hurt(low, heart, 4),
    L('second', push, m => m.last && !m.gasp, { n: 'push', v: 0.62, own: true, hold: 1 }),
    L('siren', siren, m => m.last && !m.gasp, { u: steps / 2, own: true, hold: 1 }),
    L('anvil', '....3......' + '.'.repeat(steps - 11) + '|' + '.'.repeat(steps), m => m.quiet, { n: 'far', v: 0.8 }),
  ];

  window.THRUST_FORGE = {
    hurt, TUNE,
    build(k, pump) { return { tune: 0,
      press: k.drum({ f: 41.2, drop: 3.4, fall: 0.026, dec: 0.45, drive: 6, lp: 1300, body: 0.62, thump: 460, thud: 0.9, thudLen: 0.16, knock: 0.3, knockF: 1100, v: 0.62, room: 0.1 }),
      second: k.drum({ f: 87, drop: 1.9, dec: 0.36, drive: 3.5, lp: 1300, body: 0.4, thump: 450, thud: 0.6, knock: 0.35, knockF: 2100, v: 0.36, room: 0.16, pan: -0.22, to: pump }),
      anvil: k.steel({ f: 165, ratios: [1, 1.51, 2.42, 3.17, 4.35], dec: 0.5, lp: 4200, dull: 0.7, hit: 0.45, hitF: 2400, v: 0.3, room: 0.22, pan: 0.24, to: pump }),
      plate: k.steel({ f: 69, type: 'square', ratios: [1, 1.41, 1.93, 2.68, 3.35], dec: 1.2, lp: 1000, dull: 0.55, hit: 0.8, hitF: 1200, hitLen: 0.06, v: 0.3, room: 0.3, pan: 0.1 }),
      strike: k.steel({ f: 82.4, type: 'square', ratios: [1, 1.5, 2.26, 3.04, 4.1], dec: 0.5, lp: 2300, dull: 0.55, hit: 1, hitF: 1500, hitLen: 0.05, v: 0.4, room: 0.24 }),
      heart: k.drum({ f: 58, drop: 1.7, fall: 0.03, dec: 0.28, drive: 4.5, lp: 1100, body: 0.9, thump: 420, thud: 0.8, thudLen: 0.1, knock: 0.08, v: 0.6, room: 0.08 }),
      bell: k.steel({ f: 123.5, ratios: [1, 1.19, 2.01, 2.74], dec: 0.55, lp: 1500, hit: 0.25, v: 0.34, room: 0.2 }),
      piston: k.steel({ f: 104, ratios: [1, 1.63, 2.51], dec: 0.1, lp: 1700, hit: 0.9, hitF: 1500, v: 0.24, n: 2, pan: -0.34, to: pump }),
      chain: k.noise({ type: 'bandpass', f: 3300, q: 1.2, dec: 0.05, v: 0.19, n: 2, pan: 0.36, to: pump }),
      steam: k.noise({ type: 'bandpass', f: 1500, f2: 420, q: 0.6, att: 0.05, dec: 0.7, v: 0.12, room: 0.3 }),
      grind: k.tones({ n: 1, oct: 1, osc: [['sawtooth', 1, -6, 0.42], ['sawtooth', 1, 7, 0.42], ['square', 0.5, 0, 0.3]], scrape: 1.1, scrapeF: 640, drive: 3.4, top: 2300, q: 1.3, hi: 1500, mid: 620, lo: 160, fdec: 0.16, att: 0.007, rel: 0.07, v: 0.27, hp: 45, room: 0.08, to: pump }),
      drop: k.tones({ n: 1, oct: 0, osc: [['sawtooth', 1, 0, 0.5], ['sine', 1, 0, 0.3], ['sawtooth', 2, 8, 0.45]], drive: 4, top: 900, hi: 640, mid: 380, lo: 90, att: 0.01, rel: 0.09, v: 0.27, hp: 34, to: pump }),
      horn: k.tones({ n: 4, oct: 2, osc: [['sawtooth', 1, -7, 0.4], ['sawtooth', 1, 6, 0.4], ['square', 0.5, 0, 0.26]], drive: 2, top: 2200, att: 0.07, rel: 0.34, bloom: 0.2, lo: 190, hi: 1150, mid: 640, q: 1.1, vib: 4.4, vibD: 7, v: 0.13, room: 0.34, pan: -0.1 }),
      saw: k.tones({ n: 3, oct: 2, osc: [['sawtooth', 1, 0, 0.4], ['sawtooth', 1.059, 0, 0.34]], drive: 3, top: 1500, att: 0.04, rel: 0.1, lo: 260, hi: 1100, mid: 800, v: 0.075, room: 0.2, pan: 0.3, to: pump }),
      siren: k.tones({ n: 1, oct: 2, glide: 0.5, osc: [['sawtooth', 1, 0, 0.5], ['square', 0.5, 0, 0.35]], drive: 2.4, top: 1500, att: 0.5, rel: 0.6, bloom: 0.5, lo: 240, hi: 900, mid: 760, vib: 3.1, vibD: 16, v: 0.09, room: 0.4, pan: 0.2 }),
      furnace: k.tones({ n: 6, oct: 1, osc: [['sawtooth', 1, -9, 0.34], ['sawtooth', 1, 8, 0.34], ['triangle', 2, 0, 0.3]], att: 1.3, rel: 2.2, bloom: 1.8, lo: 110, hi: 420, mid: 300, fdec: 1, v: 0.15, room: 0.25 }),
    }; },
    enter(g, sec) { g.grind.open = g.horn.open = 1; g.tune = TUNE[sec.root] || 0; },
    steer(g, m) { g.grind.open = m.warn ? 0.4 : (0.55 + 1.0 * m.speed + 0.2 * m.level) * (m.down ? 0.5 : m.low ? 0.75 : 1); g.drop.open = 0.9 + 0.25 * m.level; g.horn.open = 0.85 + 0.2 * m.level; g.furnace.open = m.low ? 0.7 : 1; },
    sting(g, e, n, t, sec, m, s) {
      const r = sec.root;
      if (e === 'ram') { if (n === 3) { g.plate.play(t, 0, 0.9); g.press.play(t, g.tune, 0.7); } }
      else if (e === 'foes') { for (let i = 0; i < 3; i++) g.second.play(t + i * s, -2 * i, 0.55 + 0.15 * i); if (n > 1) g.plate.play(t + 2 * s, 0, 0.9); }
      else if (e === 'low') { g.plate.play(t, -3, 0.9); g.bell.play(t, 1, 0.9); }
      else if (e === 'down') { g.press.play(t, g.tune - 3, 1); g.plate.play(t, -5, 1); g.drop.play(t, r, 0.9, 6 * s); g.drop.play(t + 6 * s, r - 6, 0.9, 10 * s, 1); }
      else if (e === 'back') { g.horn.play(t, r, 0.7, 6 * s); g.horn.play(t, r + 7, 0.6, 6 * s); g.steam.play(t, 0, 0.8, 0.3); }
      else if (e === 'part') { g.duck(t, 0.3); g.press.play(t, g.tune, 1); g.plate.play(t, 3, 1); g.steam.play(t, 0, 1, 0.3); g.horn.play(t, r, 0.8, 8 * s); g.horn.play(t, r + 6, 0.7, 8 * s); g.horn.play(t, r + 12, 0.5, 8 * s); }
    },
    sections: {
      title: act({ bpm: 66, phrase: 8, gain: 1 }, [
        L('furnace', '0+7 _ _ _ | -2+5 _ 0+7 _', null, { u: 16, v: 0.9 }),
        L('press', '7...............|................|7......4........|................'), L('anvil', '................|........4.......|................|........3..5....', null, { v: 0.6 }),
        L('horn', '0 _ _ _ 1 _ -2 _ | _ _ _ _ . . . . | . . . . . . . . | . . . . . . . . | 0 _ _ _ 1 _ 6 _ | 5 _ _ _ _ _ . . | . . . . . . . . | . . . . . . . .', null, { u: 2, v: 0.7 }) ]),
      pause: act({ bpm: 56, phrase: 8 }, [ // the works stand still and tick as they cool
        L('furnace', '0+7 _ _ . | -2+5 _ _ .', null, { u: 16, v: 0.62 }), L('anvil', '................|..3.............|..........2.....|................|................|......3..2......|................|.............2..', null, { v: 0.5 }), L('bell', '................|................|................|4...............', null, { v: 0.45 }) ]),
      act: [
        act({ gear: 1 }, [
          L('furnace', ['0+7 _ 0+7 -2+5', '0+7 _ -4+3 -2+5'], null, { u: 16, dyn: m => m.level ? 0.4 : m.quiet ? 1.6 : 0.75 }),
          L('press', ['9......4.7......|9......4.7...3..', '9......4.7......|9.....4..7....5.', '9.........7.....|9......4.7......', '9...6...9...6.7.'], work, { run: [3], form: [0, 1, 2] }),
          L('grind', ['0! _ _ _ . . 0 . 3 _ _ 1 _ . . . | 0! _ _ _ . . 0 . -2 _ _ _ _ . 1 . | 0! _ _ _ . . 0 . 3 _ _ 1 _ . . . | 5! _ _ 3 _ _ 1 _ 0 _ _ _ _ . -2 .',
            '0! _ . 0, . 0, 1 _ _ . . 0 -2 _ _ . | 0! _ . 0, . 0, 1 _ _ . . 0 3 _ _ . | 0! _ . 0, . 0, 1 _ _ . . 0 -2 _ _ . | -4! _ _ _ _ _ -2 _ _ _ 1 _ _ _ . .',
            '0! _ _ _ _ _ _ _ . . . . 1 _ 3 _ | 0! _ _ _ _ _ _ _ . . . . 5 _ 3~ _ | 0! _ _ _ _ _ _ _ . . . . 1 _ 3 _ | -2! _ _ _ _ _ _ _ -4! _ _ _ _ _ . .',
            '0! _ _ _ _ _ _ _ . . . . . . . . | . . . . . . . . . . . . 1 _ -2 _ | 0! _ _ _ _ _ _ _ . . . . . . . . | . . . . . . . . . . . . . . . .',
            '0! . 0 0 0! . 0 0 3! _ _ 1 _ . 0 0 | 0! . 0 0 0! . 0 0 -2! _ _ 1 _ . 0 0 | 0! . 0 0 0! . 0 0 3! _ _ 1 _ . 0 0 | 0! . 0 0 0! . 0 0 5! _ _ 3 _ 1 0 .',
            '0! . 0 0 1! . 0 0 3! _ _ 1 _ . 0 0 | -2! . -2 -2 0! . 0 0 1! _ _ 0 _ . 0 0',
            '0! . 0 0 3! _ 1 0 0! . 0 0 -2! _ _ . | 0! . 0 0 5! _ 3 1 0! . 0 0 1! _ _ . | -4! . -4 -4 -4! . -2 -2 -2! _ _ 0 _ . -2 -2 | 0! . 0 0 0! . 0 1 3! _ _ 1 _ . 0 .'], work, { form: [0, 1, 0, 2, 3, 1, 0, 2], thin: 3, run: [4, 6, 5] }),
          L('anvil', ['....7.......8...', '....7.......8..4', '....7..3....8...'], m => whole(m) && (m.level > 0 || m.fast || m.grow > 0.55)),
          L('second', ['..5...5...5..55.', '..5..5....5.5.5.', '..5...5.5...5.55'], m => work(m) && m.level > 0),
          L('plate', ['........8.......|........8.....5.', '8...............|........8.......'], m => whole(m) && m.level > 1),
          L('saw', '0+6 _ . . . . . . 0+6 _ . . 1+7 _ _ . | 0+6 _ . . . . . . 0+6 _ . . -2+5 _ _ .', m => whole(m) && m.level > 1),
          L('chain', '4.6.4.6.4.6.4.66', m => whole(m) && m.fast, { q: 4, dyn: m => 0.5 + 0.5 * m.speed }),
          L('horn', '0! _ _ _ 1 _ -2 _ | _ _ _ _ . . . . | 0! _ _ _ 1 _ 6 _ | 5 _ _ _ _ _ . .', m => work(m) && m.roll && m.ramAge < 3.2, { own: true, keep: true, q: 4, u: 2 }),
          ...common(16, '7.......5.......', '9.6.....9.6.....', '3...3...3...3...|4.4.4.4.5.5.5.5.|6.6.6.6.7.7.7.7.', '0 3 | 5 6 | 8 10 | 12 _') ]),
        act({ gear: 1, steps: 18, root: -2 }, [
          L('furnace', ['0+7 0+7 -4+3 -2+5', '0+7 3+10 0+7 1+8'], null, { u: 18, dyn: m => m.level ? 0.38 : m.quiet ? 1.5 : 0.7 }),
          L('press', ['9...6....8........', '9...6....8...6....', '9...6....8...6..5.'], work, { tr: 5 }),
          L('piston', '6.4.6.4.46.4.6.4.4', m => work(m) && !m.warn, { dyn: m => 0.6 + 0.2 * m.level }),
          L('grind', ['0! _ _ 0, 3! _ _ 1 _ 0! _ _ 0, 5! _ 3 _ . | 0! _ _ 0, 3! _ _ 1 _ -2! _ _ _ _ . 0 _ . | 0! _ _ 0, 7! _ _ 6 _ 5! _ _ _ 3 _ 1 _ . | 0! _ _ 0, 3! _ _ 1 _ -4! _ _ _ -2 _ _ _ .',
            '0! . 0, . 6! _ _ 5~ _ 3! . 3, . 1 _ _ 0, . | 0! . 0, . 6! _ _ 5~ _ -2! _ _ _ . . . . . | 0! . 0, . 6! _ _ 5~ _ 8! . 8, . 7 _ 5 _ . | -4! _ _ _ -2! _ _ _ _ 0! _ _ _ _ _ _ _ .',
            '0! _ _ _ -2! _ _ _ _ 3! _ _ _ _ _ _ _ . | 0! _ _ _ -2! _ _ _ _ 5! _ _ _ 6 _ _ _ .',
            '0! . 0 0 3! _ 1 0 0 0! . 0 0 5! _ 3 0 0 | 0! . 0 0 3! _ 1 0 0 -2! . -2 -2 1! _ 0 0 0',
            '0! 0 0 1 3! _ . 1 0 0! 0 0 1 6! _ 5 3 . | 0! 0 0 1 3! _ . 1 0 -2! -2 -2 0 1! _ _ 0 . | -4! -4 -4 -2 -2! _ . -2 -2 0! 0 0 1 3! _ 1 0 . | 0! _ _ . 5! _ 3 1 0 -2! _ _ . 0! _ . 0 0'], work, { form: [0, 1, 2, 0, 1, -1, 2, 1], run: [3, 4, 1] }),
          L('anvil', ['....6........8....', '....6....4...8...4'], m => whole(m) && (m.level > 0 || m.fast || m.grow > 0.5)),
          L('second', ['..5....6...5...6.6', '..5....6...5..66.6'], m => work(m) && m.level > 0),
          L('plate', ['.............9....', '....7........9....'], m => whole(m) && m.level > 1),
          L('saw', '. . . . 0+6 _ _ . . . . . . 1+7 _ _ _ .', m => whole(m) && m.level > 1),
          L('chain', '4.6.4.6.44.6.4.6.6', m => whole(m) && m.fast, { q: 4, dyn: m => 0.5 + 0.5 * m.speed }),
          L('horn', '0! _ 1 _ 5 _ _ _ _ | 3 _ _ _ 1 _ _ _ _ | 0! _ 1 _ 6 _ _ _ _ | 5 _ _ _ _ _ _ . .', m => work(m) && m.roll && m.ramAge < 3.2, { own: true, keep: true, q: 4, u: 2 }),
          ...common(18, '7........5........', '9.6......9.6......', '3...3....3...3....|4.4.4.4.45.5.5.5.5|6.6.6.6.67.7.7.7.7', '0 5 | 3 6 | 5 8 | 12 _') ]),
        act({ gear: 1, steps: 12, beat: 3, root: -5, phrase: 4 }, [
          L('furnace', ['0+7 0+7 1+8 -2+5', '0+7 5+12 3+10 1+8'], null, { u: 12, dyn: m => m.level ? 0.36 : m.quiet ? 1.5 : 0.7 }),
          L('press', ['9.....7.....|9.....7..5..', '9.....7.....|9..5..7....5', '9....48.....|9.....7..5..'], work, { tr: 2 }),
          L('grind', ['0! . 0, 0 . 0, 1! _ 0 3 _ 1 | 0! . 0, 0 . 0, 6! _ 5 3 _ 1 | 0! . 0, 0 . 0, 1! _ 0 3 _ 1 | 8! _ _ 6 _ _ 5 _ _ 1 _ .',
            '0! _ 0, 3 _ 0, 5! _ 3 1 _ . | 0! _ 0, 3 _ 0, 6! _ 5 3 _ . | 0! _ 0, 3 _ 0, 5! _ 3 1 _ . | -2! _ _ _ _ _ 1! _ _ _ _ .',
            '0! _ _ _ _ . 0 . 0 1 _ . | 0! _ _ _ _ . 0 . 0 -2 _ . | 0! _ _ _ _ . 0 . 0 6 _ . | 5! _ _ _ _ _ 1! _ _ _ _ .',
            '0! 0 0 0 0 0 1! 0 0 3! _ 1 | 0! 0 0 0 0 0 6! 5 0 3! _ 1',
            '0! . 0 3! . 3 1! . 1 0 1 3 | 5! . 5 3! . 3 1! _ _ 0 . 0 | 0! . 0 3! . 3 6! . 6 5 3 1 | -2! . -2 0! . 0 1! _ _ -2 . .'], work, { form: [0, 2, 1, 0, 1, 2, -1, 0], run: [3, 4, 0] }),
          L('anvil', ['...7.....8..', '...7.....8.4'], m => whole(m) && (m.level > 0 || m.fast || m.grow > 0.45)),
          L('second', ['6.56.56.56.5', '6.56.56.5666', '..6..6.66..6'], m => work(m) && m.level > 0),
          L('piston', '5..5..5..5..', m => work(m) && !m.warn, { v: 0.8 }),
          L('plate', ['......9.....|......9..6..', '9...........|......9.....'], m => whole(m) && m.level > 1),
          L('saw', '0+6 _ . . . . 0+6 _ . 1+7 _ . | 0+6 _ . . . . 3+9 _ . 1+7 _ .', m => whole(m) && m.level > 1),
          L('chain', '646646646646', m => whole(m) && m.fast, { q: 3, dyn: m => 0.5 + 0.5 * m.speed }),
          L('horn', '0! _ 1 _ | 6! _ 5 _ | 3 _ 1 _ | -2 _ _ _', m => work(m) && m.roll && m.ramAge < 3.2, { own: true, keep: true, q: 3, u: 3 }),
          ...common(12, '7.....5.....', '9.6...9.6...', '3..3..3..3..|4..4..5..5..|5.55.55.55.5|6.66.66.66.6', '0 1 | 5 3 | 6 8 | 12 _').map(x => x.q ? Object.assign(x, { q: 3 }) : x) ]),
        act({ gear: 1 }, [
          L('furnace', ['0+7 1+7 0+6 -2+5', '0+7 _ 1+8 6+13'], null, { u: 16, dyn: m => m.level ? 0.36 : m.quiet ? 1.5 : 0.7 }),
          L('press', ['9..6..9....6.7..', '9..6..9....9.7..', '9..6..9....6.75.'], work, { duck: 0.3, back: 0.1 }),
          L('grind', ['0! _ . 1! _ . 0! _ _ . . 6! _ 5 _ 3 | 0! _ . 1! _ . 0! _ _ . . -2! _ -1 _ . | 0! _ . 1! _ . 3! _ _ . . 8! _ 7 _ 6 | 6! _ _ 5! _ _ 3! _ _ _ _ 1! _ 0! _ _',
            '0! _ . 0! _ . 6! _ _ _ _ 5 _ 1 _ . | 0! _ . 0! _ . 8! _ _ _ _ 7 _ 6 _ . | 0! _ . 0! _ . 6! _ _ _ _ 5 _ 1 _ . | -2! _ _ _ _ _ -4! _ _ _ _ -1 _ _ _ .',
            '0! _ _ _ _ . 1 _ _ . . 0 _ 0, 0, . | 0! _ _ _ _ . 6 _ _ . . 5~ _ 0, 0, . | 0! _ _ _ _ . 1 _ _ . . 0 _ 0, 0, . | 10! _ _ 8! _ _ 6! _ _ _ _ 5! _ 1! _ _',
            '0! 0 0 1! 0 0 0! 0 0 0 0 6! 0 5! _ 3 | 0! 0 0 1! 0 0 0! 0 0 0 0 -2! -2 -1! _ .',
            '0! 0 . 1! 1 . 0! 0 0 . 0 6! _ 5! _ . | 0! 0 . 1! 1 . 3! 3 3 . 1 0! _ -2! _ . | 0! 0 . 1! 1 . 0! 0 0 . 0 8! _ 7! _ 6 | 5! _ . 3! _ . 1! _ _ . 1 0! _ 0 . 0'], work, { form: [0, 1, 0, 2, 1, 0, 2, 1], run: [3, 4, 0] }),
          L('drop', ['0! _ . 1! _ . 0! _ _ . . . . . . . | 0! _ . 1! _ . 0! _ _ . . -2 _ . . . | 0! _ . 1! _ . 3! _ _ . . . . . . . | . . . . . . . . . . . . . 0! _ _',
            '0! _ . 0! _ . 0! _ _ . . . . . . . | 0! _ . 0! _ . 0! _ _ . . . . . . . | 0! _ . 0! _ . 0! _ _ . . . . . . . | -2! _ _ _ _ _ -4! _ _ _ _ -1 _ _ _ .',
            '0! _ _ _ _ . . . . . . 0 _ . . . | 0! _ _ _ _ . . . . . . 0 _ . . . | 0! _ _ _ _ . . . . . . 0 _ . . . | . . . . . . . . . . . . . . . .'], m => work(m) && (m.level > 0 || m.grow > 0.3), { form: [0, 1, 0, 2, 1, 0, 2, 1] }),
          L('piston', '5..4.5..4.5..4.5|..4.5..4.5..4.5.|.4.5..4.5..4.5..|4.5..4.5..4.5..4|.5..4.5..4.5..4.', m => work(m) && !m.warn, { v: 0.9 }),
          L('anvil', ['...7..7......8..', '...7..7...5..8.4'], m => whole(m) && (m.level > 0 || m.fast || m.grow > 0.4)),
          L('second', ['6..6..6....6.6.6', '6.56.56...56.656'], m => work(m) && m.level > 0),
          L('plate', ['9.........7.....', '9.....7.........|..........9..7..'], m => whole(m) && m.level > 1),
          L('saw', '0+6 _ . 1+7 _ . 0+6 _ _ . . . . . . . | 0+6 _ . 1+7 _ . 0+6 _ _ . . 6+12 _ 5+11 _ _', m => whole(m) && m.level > 1),
          L('chain', '64.64.64.646.646', m => whole(m) && m.fast, { q: 4, dyn: m => 0.5 + 0.5 * m.speed }),
          L('horn', '0+7! _ _ _ 1+8 _ -2+5 _ | 5+12 _ 3+10 _ 1+8 _ -2+5 _ | 0+7! _ _ _ 1+8 _ 6+13 _ | 5+12 _ _ _ _ _ . .', m => work(m) && m.roll && m.ramAge < 3.2, { own: true, keep: true, q: 4, u: 2, v: 0.85 }),
          ...common(16, '7.......5.......', '9.6.....9.6.....', '4..4..4....4.4..|5..5..5....5.5..|66.66.66...66.66|77.77.77...77.77', '0 6 | 5 8 | 7 10 | 13 12') ]) ],
      cleared: act({ gear: 1, once: 2 }, [ // home: E and its fifth, nothing that could rub against the game's own chord
        L('press', '9...............|................'), L('plate', '9...............|................', null, { v: 0.8 }), L('drop', '0! _ _ _ _ _ _ _ _ _ _ _ . . . . | ' + bar(16)), L('horn', '0+7+12! _ _ _ _ _ _ _ | . . . . . . . .', null, { u: 2 }), L('furnace', '0+7 0+7', null, { u: 16, v: 1.5 }), L('anvil', '........5...4...|3...............', null, { v: 0.7 }), L('steam', '....7...........|................') ]),
      fallen: act({ gear: 1, phrase: 3, once: 3 }, [ // a boss is down: the hammer figure, for once in open steps upwards
        L('press', '9.....9...9.....|9.....9.........|9...............'), L('plate', '9...............|9...............|........5.......'), L('strike', '0! _ _ _ _ _ 7! _ _ _ 12! _ _ _ _ _ | 14! _ _ _ _ _ 12! _ _ _ _ _ _ _ _ _ | . . . . . . . . . . . . . . . .'), L('drop', '0! _ _ _ _ _ 5! _ _ _ 7! _ _ _ _ _ | 9! _ _ _ _ _ 5 _ _ _ _ _ _ _ _ . | 0! _ _ _ _ _ _ _ _ _ _ _ . . . .'),
        L('horn', '0+7! _ _ 5+12! _ 7+14! _ _ | 9+16! _ _ 5+12 _ _ _ _ | 0+7+12! _ _ _ _ _ _ .', null, { u: 2 }), L('furnace', '0+7 5+12 0+7', null, { u: 16 }), L('steam', '7...............|................|5...............') ]),
      cards: [0, -2, -5, 0].map((root, n) => act({ gear: 1, root, phrase: 8, vary: 2 }, [ // the tools are laid out
        L('furnace', ['0+7 _ -2+5 _ | 0+7 _ 1+8 _', '0+7 _ 3+10 _ | 5+12 _ 1+8 _', '0+7 _ 1+8 _ | -2+5 _ 0+6 _', '0+7 _ 6+13 _ | 1+8 _ 0+6 _'][n], null, { u: 16, v: 0.85 }), L('press', ['6...............|................', '6...........4...|................', '6.....3.........|................', '6..4............|6...............'][n], null, { v: 0.8 }),
        L('anvil', ['................|....4.......3...', '......4.........|......4.....3...', '....4..3........|....4...........', '...4..4.........|...4.........3..'][n], null, { v: 0.62 }), L('drop', '0, _ _ _ _ _ . . . . . . . . . . | ' + bar(16), null, { v: 0.7 }) ])),
      lost: [0, -2, 7, 0].map(root => act({ bpm: 63, root, once: 4, then: 2 }, [ // the power is cut
        L('press', '9...............|................|................|................', null, { tr: TUNE[root] }), L('plate', '9...............|................|................|................', null, { v: 0.9 }), L('drop', '0! _ _ _ -6~ _ _ _ | -6 _ _ . . . . . | . . . . . . . . | . . . . . . . .', null, { u: 2 }),
        L('furnace', '. 0+6 _ _', null, { u: 16, v: 0.7 }), L('anvil', '................|............4...|......3.........|..........3.....', null, { v: 0.55 }) ])),
      over: act({ bpm: 58, phrase: 8, once: 8, then: 4 }, [
        L('furnace', '0+7 -2+5 -4+3 -5+2 | 0+7 _ -2+5 _', null, { u: 16, v: 0.9 }), L('horn', '0 _ _ _ 1 _ -2 _ | _ _ _ _ -4 _ _ _ | 0 _ _ _ -2 _ -4 _ | -5 _ _ _ _ _ _ . | . . . . . . . . | . . . . 0 _ -5 _ | _ _ _ . . . . . | . . . . . . . .', null, { u: 2, v: 0.7 }), L('press', '8...............|................|7...............|................|6...............|................|................|................') ]),
      won: act({ bpm: 84, phrase: 8, once: 8, then: 8 }, [ // the shift is over, and all the hammers are struck once more
        L('furnace', '0+7 5+12 -2+5 0+7 | 0+7 5+12 7+14 0+7 | 0+7 _ -2+5 _ | 0+7 _ 5+12 _', null, { u: 16, v: 0.8 }), L('press', '9......5.8......|9......5.8..5...|9......5.8......|9......5.8..5.5.|9......5.8......|9......5.8..5...|9......5.8......|9...............|7...............|................|6...............|................|7...............|................|6...............|................'),
        L('anvil', '....8.......8...|....8.......8..5|....8.......8...|....8.......8.85|....8.......8...|....8.......8..5|....8.......8...|8...............|................|....4...........|................|............3...|................|....4...........|................|................'),
        L('grind', '0! _ _ _ . . 0 . 5 _ _ 3 _ . . . | 5! _ _ _ . . 5 . 7 _ _ _ _ . . . | -2! _ _ _ . . -2 . 3 _ _ 2 _ . . . | 0! _ _ _ . . 0 . -5 _ _ _ _ . . . | 0! _ _ _ . . 0 . 5 _ _ 3 _ . . . | 5! _ _ _ . . 5 . 7 _ _ _ _ . . . | 7! _ _ _ _ _ _ _ 5 _ _ _ 2 _ _ _ | 0! _ _ _ _ _ _ _ _ _ _ _ _ _ _ . | ' + Array(8).fill(bar(16)).join(' | ')),
        L('horn', '0+7! _ _ _ 5+12 _ 3+10 _ | 5+12 _ _ _ _ _ . . | -2+5! _ _ _ 3+10 _ 2+9 _ | 0+7 _ _ _ _ _ . . | 0+7! _ _ _ 5+12 _ 7+14 _ | 9+16 _ _ _ _ _ . . | 7+14! _ _ _ 5+12 _ 2+9 _ | 0+7+12 _ _ _ _ _ _ _ | ' + bar(8) + ' | 0 _ _ _ 5 _ 3 _ | 0 _ _ _ . . . . | ' + bar(8) + ' | ' + bar(8) + ' | 0 _ _ _ 2 _ -2 _ | 0 _ _ _ _ . . . | ' + bar(8), null, { u: 2 }) ]),
    },
  };
})();
