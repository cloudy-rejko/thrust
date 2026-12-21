// Enemy models, entry X.
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const KIT = window.THRUST_KIT;

  // ---------- shared parts ----------
  // a round lamp sunk in a dark collar: the collar's rim stands at z, the lamp sits 0.9 below it
  function lampIn(k, x, y, z, r, house, lamp, g, n) {
    n = n || 12;
    k.turn(x, y, [[z - 3, r + 1.4], [z, r + 1.4], [z, r + 0.35], [z - 1.3, r + 0.35]], n, house, 0.5);
    k.turn(x, y, [[z - 2.6, r], [z - 0.9, r]], n, lamp, g);
  }
  // a recess cut to an outline: a dark lip of width rim standing at zTop, its floor depth below, a lamp slab on the floor
  function slot(k, ol, zTop, depth, rim, house, lamp, g) {
    const L = (o, z) => o.map(p => [p[0], p[1], z]), inn = k.inset(ol, rim);
    k.loft([L(ol, zTop - depth - 2), L(ol, zTop), L(inn, zTop), L(inn, zTop - depth)], house, 0.45);
    if (lamp) k.slab(k.inset(ol, rim + 0.05), zTop - depth - 0.6, zTop - depth + 0.5, lamp, g, 0);
  }
  const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // an annular sector [a0, a1] between radii r0 and r1 (keep it under about 0.3 rad so its caps fan cleanly)
  function arc(a0, a1, r0, r1, steps) {
    const o = [];
    for (let i = 0; i <= steps; i++) { const a = a0 + (a1 - a0) * i / steps; o.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
    for (let i = steps; i >= 0; i--) { const a = a0 + (a1 - a0) * i / steps; o.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
    return o;
  }
  // a spine along local +x from x0, rising at elev, diamond section so its ridge catches the key light
  function spine(k, x0, z0, len, w, elev, shaft, tip, tipFrom) {
    const ce = Math.cos(elev), se = Math.sin(elev);
    const ring = (t, h) => { const cx = x0 + ce * t, cz = z0 + se * t;
      return [[cx, h, cz], [cx - se * h, 0, cz + ce * h], [cx, -h, cz], [cx + se * h, 0, cz - ce * h]]; };
    const tf = tipFrom || 0.62;
    k.loft([ring(0, w), ring(len * 0.35, w * 0.72), ring(len * tf, w * 0.42)], shaft[0], shaft[1], { crease: 0 });
    k.loft([ring(len * (tf - 0.03), w * 0.47), ring(len * 0.85, w * 0.22), ring(len, 0.12)], tip[0], tip[1], { crease: 0 });
  }

  // ---------- hound ----------
  KIT.add('hound', {
    id: 'x', name: 'Mandible Hound',
    text: 'A hunched red attack drone with two steel mandibles reaching past its nose, slanted red eyes and splayed haunch engines.',
    build(Kit) {
      const k = Kit(31);
      const RED = [0.27, 0.03, 0.022], REDD = [0.13, 0.016, 0.013], GUN = [0.05, 0.052, 0.058], GUND = [0.025, 0.026, 0.03];
      const STEEL = [0.55, 0.54, 0.52], EYE = [1, 0.3, 0.06], ENG = [1, 0.22, 0.04];
      // keel and under-frame
      k.slab([[18, 0], [12, 7.5], [-2, 9.5], [-14, 7], [-18, 0], [-14, -7], [-2, -9.5], [12, -7.5]], -5, 2, GUN, 0.4, 1);
      // haunch engines, splayed outward to the rear
      k.mirror(s => k.at(-6, 7.6 * s, -0.1 * s, () => {
        k.tube([[-12.5, 2, 2.2, 3], [-11, 3.2, 3.2, 3], [3, 3.2, 3.2, 3], [7.5, 1.8, 2, 2.6]], GUN, 0.55, { n: 12 });
        k.box(-6, 5, -2.4, 2.4, 4, 7.2, RED, 0.3, 1);                // red cowl
        k.box(-12, -8.5, -2.8, 2.8, 2.5, 6.6, GUND, 0.5, 0.7);       // nozzle collar
        lampIn(k, -10.3, 0, 7.3, 1.7, GUND, ENG, 1.9, 10);           // exhaust throat, seen from above
      }));
      // body
      k.slab([[16, 0], [12, 6.5], [2, 9], [-8, 8.5], [-13, 5], [-14.5, 0], [-13, -5], [-8, -8.5], [2, -9], [12, -6.5]], 0, 6, RED, 0.3, 1.5);
      // hunched carapace with segmented plates
      // three stepped armour plates, each overlapping the one behind it, rising toward the head
      k.slab([[-3, 5.5], [-6, 7.6], [-12, 6.2], [-14.5, 3], [-14.5, -3], [-12, -6.2], [-6, -7.6], [-3, -5.5]], 5, 9.6, RED, 0.3, 1.6);
      k.slab([[5, 6.2], [2, 8.4], [-5, 8.2], [-6.5, 5], [-6.5, -5], [-5, -8.2], [2, -8.4], [5, -6.2]], 5, 11.2, RED, 0.3, 1.6);
      k.slab([[13, 4.2], [10, 6.8], [4, 7.4], [2.6, 4], [2.6, -4], [4, -7.4], [10, -6.8], [13, -4.2]], 5, 12.6, RED, 0.3, 1.6);
      k.mirror(s => k.box(-12, -7, 3.2 * s - 1, 3.2 * s + 1, 8.6, 10.6, GUND, 0.4, 0.5)); // intake slits
      k.box(-4, 1.5, -1.2, 1.2, 10.6, 12.4, REDD, 0.4, 0.5);             // spine keel between plates
      // mandibles: steel, reaching past the nose, a gap between the points
      k.mirror(s => {
        k.slab([[9, 4 * s], [15, 11.6 * s], [21, 11.8 * s], [20, 4.6 * s]], 0.5, 5.2, STEEL, 0.7, 1.2);
        k.slab([[19.5, 4.6 * s], [21, 11.8 * s], [27, 9 * s], [29.6, 2.6 * s], [27.6, 1.3 * s], [22.5, 3.8 * s]], 0.8, 5.6, STEEL, 0.8, 1.3);
        k.slab([[11, 5.5 * s], [17, 9.4 * s], [21, 8 * s], [16, 5 * s]], 5, 6.6, GUN, 0.5, 0.6); // hinge plate
        k.turn(14, 6.8 * s, [[5, 2], [7.4, 1.8]], 8, STEEL, 0.8);       // pivot pin
      });
      // head: a low wedge with a heavy brow and slanted eyes sunk under it
      k.slab([[23.5, 0], [21, 4.2], [14, 6.6], [8.5, 5.6], [8.5, -5.6], [14, -6.6], [21, -4.2]], 0, 8.6, GUN, 0.45, 1.6);
      k.mirror(s => slot(k, [[13.2, 1.3 * s], [20.4, 0.8 * s], [18.9, 4.1 * s], [13.6, 5.6 * s]], 10.2, 1.2, 0.7, GUND, EYE, 1.95));
      k.seam([[23, 0], [19.5, 0]], 0.5, 0.6);
      return k.done();
    },
  });

  // ---------- sentry ----------
  KIT.add('sentry', {
    id: 'x', name: 'Bastion Sentry',
    text: 'An octagonal gun platform: a pale armoured brow with four red emitters across the front, one long gun, and glowing vent grilles down both sides and the back.',
    build(Kit) {
      const k = Kit(47);
      const GUND = [0.03, 0.032, 0.036], GUN = [0.06, 0.063, 0.07], DECK = [0.11, 0.11, 0.105], ARM = [0.36, 0.34, 0.29];
      const BARREL = [0.13, 0.13, 0.14], STEEL = [0.45, 0.45, 0.46], EMIT = [1, 0.09, 0.03], VENT = [1, 0.36, 0.05];
      k.slab(k.ngon(8, 34, TAU / 16), -6, 3, GUND, 0.4, 2);
      k.slab(k.ngon(8, 29.5, TAU / 16), 3, 7, DECK, 0.35, 1.2);
      for (let i = 0; i < 8; i++) { const a = TAU / 16 + i * TAU / 8; k.seam([[Math.cos(a) * 14, Math.sin(a) * 14], [Math.cos(a) * 29, Math.sin(a) * 29]], 0.7, 0.8); }
      // front armour brow, in plates
      const A0 = -0.95, A1 = 0.95, P = 5;
      for (let i = 0; i < P; i++) {
        const a0 = A0 + (A1 - A0) * i / P + 0.006, a1 = A0 + (A1 - A0) * (i + 1) / P - 0.006;
        k.slab(arc(a0, a1, 21, 35.5, 3), -3, 12.5, ARM, 0.3, 2.6);
      }
      // shield emitters on the brow
      for (const a of [-0.66, -0.3, 0.3, 0.66]) k.at(Math.cos(a) * 30, Math.sin(a) * 30, a, () => {
        k.box(-5, 4.5, -4.6, 4.6, 10, 13.4, GUN, 0.5, 1.2);
        k.box(3, 7.5, -2.6, 2.6, 9, 14.2, STEEL, 0.75, 0.8);   // emitter lip, facing out
        slot(k, rect(-3.6, 3.4, -3.1, 3.1), 16.4, 1.6, 1, GUND, EMIT, 1.95);
      });
      // vent banks on the sides and back
      for (const a of [1.92, Math.PI, -1.92]) k.at(Math.cos(a) * 22, Math.sin(a) * 22, a, () => {
        slot(k, rect(-5.5, 6.5, -10, 10), 10, 3.4, 1.4, GUN, VENT, 2.95);
        for (let j = -3; j <= 3; j++) k.box(-4.2, 5.2, j * 2.55 - 0.55, j * 2.55 + 0.55, 5, 9.4, GUND, 0.3, 0.3); // slats
      });
      for (const a of [2.55, -2.55, 1.3, -1.3]) k.at(Math.cos(a) * 26, Math.sin(a) * 26, a, () => k.box(-3, 6, -1.5, 1.5, 6, 11, GUN, 0.5, 0.6)); // heat fins
      // turret
      k.turn(0, 0, [[5, 19.5], [10, 19.5], [12, 17.4], [12.6, 15]], 18, [0.035, 0.037, 0.042], 0.35);
      k.ringSeam(0, 0, 15.6, 24, 0.7, 0.7);
      k.box(-9.5, -2, 4, 11.5, 12, 13.8, GUN, 0.45, 0.6);                // hatch
      k.seam([[-8.5, 7.7], [-3, 7.7]], 0.5, 0.5);
      k.turn(-4.5, -8, [[12, 3.2], [13.6, 3.2], [14.2, 2.4]], 10, GUN, 0.5); // round hatch
      k.seam([[-14, -2], [-2, -2]], 0.6, 0.6);
      k.box(-17, -9, -7.5, 7.5, 7, 13.5, GUND, 0.4, 1.2);                // power pack
      k.box(-15.5, -10.5, -5.6, 5.6, 13, 14.4, GUN, 0.5, 0.5);
      k.box(5, 20, -7, 7, 8, 18, ARM, 0.3, 2);                          // mantlet
      k.tube([[17, 3.6, 3.6, 14.5], [39, 3.1, 3.1, 14.5], [40, 4.8, 4.8, 14.5], [47.2, 4.8, 4.8, 14.5], [48, 3.9, 3.9, 14.5]], BARREL, 0.7, { n: 14 });
      for (const x of [26, 32]) k.tube([[x, 3.9, 3.9, 14.5], [x + 1.6, 3.9, 3.9, 14.5]], STEEL, 0.75, { n: 14 }); // cooling bands
      k.mirror(s => k.tube([[18, 1.5, 1.5, 13], [33, 1.5, 1.5, 13]], STEEL, 0.7, { n: 8, y: 3.8 * s })); // recoil cylinders, tucked under
      slot(k, rect(41.6, 46.6, -2.2, 2.2), 20.6, 1.2, 0.8, GUND, EMIT, 1.95);   // muzzle charge window
      return k.done();
    },
  });

  // ---------- burr ----------
  KIT.add('burr', {
    id: 'x', name: 'Thistle Burr',
    text: 'A bronze mine-like bead bristling with two rings of iron spines and a red iris on top; folded, the spines lie flat as scales and the iris opens on a green core.',
    build(Kit, opt) {
      const folded = !!(opt && opt.folded), k = Kit(5);
      const BODY = [0.13, 0.085, 0.045], BODYD = [0.06, 0.04, 0.024], SHAFT = [[0.085, 0.04, 0.026], 0.5], TIP = [[0.56, 0.52, 0.45], 0.85];
      const HOUSE = [0.03, 0.03, 0.032], GLOW = folded ? [0.05, 0.7, 0.12] : [1, 0.16, 0.02];
      k.turn(0, 0, [[-8, 13], [-1, 18], [5, 17], [9.5, 14], [12, 11], [12, 0.01]], 14, BODY, 0.55, { crease: 0 });
      for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU; k.seam([[Math.cos(a) * 11.5, Math.sin(a) * 11.5], [Math.cos(a) * 17.5, Math.sin(a) * 17.5]], 0.6, 0.7); }
      if (!folded) {
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * TAU, b = a + TAU / 24;
          k.at(0, 0, a, () => { k.turn(14.5, 0, [[-2, 4.2], [4, 3.6]], 8, BODYD, 0.4); spine(k, 13, 1.5, 32, 3.6, 0.07, SHAFT, TIP); });
          k.at(0, 0, b, () => spine(k, 9, 7, 25, 2.9, 0.55, SHAFT, TIP, 0.55));
        }
      } else {
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.at(Math.cos(a) * 15, Math.sin(a) * 15, a + 1.35, () => spine(k, 0, 8.6, 11, 4.2, -0.3, [BODYD, 0.45], [[0.17, 0.12, 0.07], 0.35], 0.6)); }
      }
      // crown: an iris over a lamp
      k.turn(0, 0, [[10, 11.4], [16, 11.4], [16, 6.6], [12.6, 6.6]], 18, HOUSE, 0.5);
      k.turn(0, 0, [[12, 6.3], [13.3, 6.3]], 18, GLOW, 1.95);
      for (let i = 0; i < 6; i++) k.at(0, 0, i / 6 * TAU + 0.26, () => k.box(1.8, 6.5, -1.1, 1.1, 12.8, 15.2, [0.16, 0.14, 0.12], 0.6, 0.4));
      k.turn(0, 0, [[13.8, 3.6], [16.8, 3.2], [17.8, 1.6]], 10, [0.2, 0.17, 0.13], 0.75);
      return k.done();
    },
  });

  // ---------- magpie ----------
  KIT.add('magpie', {
    id: 'x', name: 'Swallowtail Magpie',
    text: 'A slim blue-black dart with white shoulder panels and a forked tail, a gold loot pod in a violet jump ring on its back.',
    build(Kit) {
      const k = Kit(19);
      const BLK = [0.018, 0.024, 0.048], BLK2 = [0.035, 0.045, 0.08], WHT = [0.8, 0.82, 0.86], GLASS = [0.015, 0.035, 0.08];
      const GOLD = [0.8, 0.55, 0.12], RUN = [0.45, 0.85, 1], ENG = [0.35, 0.62, 1], JUMP = [0.55, 0.22, 1];
      // tail fork
      k.mirror(s => {
        k.slab([[-9, 1.2 * s], [-15, 7 * s], [-20.5, 9 * s], [-22, 4.5 * s], [-14, 0.4 * s]], 2.5, 4.5, BLK, 0.6, 0.8);
        k.slab([[-17, 6.8 * s], [-20.5, 9 * s], [-22, 4.5 * s], [-18.6, 4.4 * s]], 4.2, 5.2, WHT, 0.2, 0.4);
      });
      // wings: black with a white shoulder panel, running light at the tip
      k.mirror(s => {
        k.slab([[7, 3 * s], [-3.5, 15 * s], [-9, 14.6 * s], [-6.5, 3 * s]], 2, 4.2, BLK, 0.6, 0.8);
        k.slab([[3.5, 4.4 * s], [-4.2, 12.4 * s], [-7.4, 12 * s], [-5.6, 4.4 * s]], 4, 5.3, WHT, 0.2, 0.6);
        lampIn(k, -6.6, 13.6 * s, 5.6, 1.3, BLK, RUN, 1.95, 8);
        k.slab([[14.5, 1.6 * s], [10.5, 6.4 * s], [8.6, 6.2 * s], [9.6, 1.6 * s]], 3, 4.4, WHT, 0.2, 0.5); // canards
      });
      // fuselage
      k.tube([[-13, 2.4, 2.4, 4], [-10, 4, 3.4, 4.5], [2, 5, 4.4, 5], [12, 3.8, 3.6, 5], [18.5, 1.4, 1.6, 4.6], [20.5, 0.3, 0.5, 4.4]], BLK2, 0.65, { n: 14 });
      k.tube([[4, 0.6, 0.5, 7.4], [6.5, 2.4, 2.2, 7.6], [11, 2.2, 1.9, 7.5], [14.5, 0.5, 0.5, 7]], GLASS, 0.95, { n: 12 });
      lampIn(k, -11.4, 0, 8.1, 2.1, BLK, ENG, 1.9, 10);                  // engine
      // loot pod in its jump ring
      k.turn(-2.2, 0, [[6, 6.4], [9.2, 6.4], [9.2, 5.3], [8, 5.3]], 16, BLK, 0.5);
      k.turn(-2.2, 0, [[7.2, 5.2], [8.4, 5.2]], 16, JUMP, 2.95);
      k.ball(-2.2, 0, 9.4, 3.2, 0.75, GOLD, 0.5, 14);
      return k.done();
    },
  });

  // ---------- anchor ----------
  KIT.add('anchor', {
    id: 'x', name: 'Tuning Fork',
    text: 'A squat armoured column on three braced feet, a red crystal in its crown and two steel prongs pointing at its twin.',
    build(Kit) {
      const k = Kit(23);
      const GUND = [0.03, 0.031, 0.035], GUN = [0.065, 0.066, 0.072], OCHRE = [0.32, 0.18, 0.025], STEEL = [0.66, 0.66, 0.69];
      const CRYST = [0.6, 0.02, 0.02], TIPL = [1, 0.08, 0.04], MARK = [1, 0.55, 0.1];
      for (const a of [TAU / 6, Math.PI, -TAU / 6]) k.at(0, 0, a, () => {
        k.box(4, 18, -4.2, 4.2, -6, 3, GUN, 0.4, 1.4);
        k.box(7, 16, -2.4, 2.4, 3, 6, GUND, 0.45, 0.8);
        k.turn(18.4, 0, [[-7, 5], [2.5, 5], [4.5, 3.9]], 12, GUN, 0.45);
        k.turn(18.4, 0, [[0.4, 5.3], [1.6, 5.3]], 12, OCHRE, 0.3);           // thin hazard band
        lampIn(k, 18.4, 0, 5.4, 1.7, GUND, MARK, 2.9, 10);
      });
      k.turn(0, 0, [[-7, 14.5], [5, 14.5], [6.5, 13]], 18, GUND, 0.4);
      k.turn(0, 0, [[6.4, 13.3], [8.2, 13.3]], 18, OCHRE, 0.3);            // hazard band
      k.turn(0, 0, [[8, 11.8], [19, 11], [23, 9.4], [23, 6.4], [17.5, 6.2]], 18, GUN, 0.5);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; k.seam([[Math.cos(a) * 9.5, Math.sin(a) * 9.5], [Math.cos(a) * 11.5, Math.sin(a) * 11.5]], 0.6, 0.6); }
      for (const a of [TAU / 3, -TAU / 3, Math.PI * 0.62, -Math.PI * 0.62]) k.at(0, 0, a, () => k.loft([[[10, -1.6, -2], [17, -1.6, -2], [17, -1.6, 4], [10, -1.6, 17]], [[10, 1.6, -2], [17, 1.6, -2], [17, 1.6, 4], [10, 1.6, 17]]], GUN, 0.45, { crease: 0 }));
      k.turn(0, 0, [[16.5, 6.1], [18.2, 6.1]], 18, GUND, 0.3);              // well floor
      k.ball(0, 0, 18.4, 5, 0.75, CRYST, 1.9, 10);                       // crystal, sunk in the crown
      // the fork
      k.mirror(s => {
        k.box(6, 28, 6 * s - 2.1, 6 * s + 2.1, 10.5, 16, STEEL, 0.6, 0.9);
        k.box(6, 13, 6 * s - 3.3, 6 * s + 3.3, 9, 17, GUN, 0.5, 1);
        slot(k, rect(21.6, 27, 6 * s - 1.4, 6 * s + 1.4), 17.2, 1.0, 0.5, GUND, TIPL, 1.9);
      });
      k.box(9, 14, -3.4, 3.4, 10, 13.5, GUND, 0.5, 0.6);               // bridge between the prongs
      return k.done();
    },
  });

  // ---------- courier ----------
  KIT.add('courier', {
    id: 'x', name: 'Ram Courier',
    text: 'A long pale freighter behind a massive armoured ram, its thin flanks lined with lit cargo bays and crates.',
    build(Kit) {
      const k = Kit(61);
      const PALE = [0.5, 0.49, 0.45], PALE2 = [0.34, 0.34, 0.33], DARK = [0.04, 0.043, 0.05], DARK2 = [0.08, 0.085, 0.095];
      const BAY = [0.25, 0.7, 1], ENG = [0.4, 0.68, 1], CRATE = [0.26, 0.16, 0.04], STRIPE = [0.42, 0.11, 0.02];
      k.slab([[38, 0], [34, 7], [20, 9], [-30, 9], [-38, 6], [-39.5, 0], [-38, -6], [-30, -9], [20, -9], [34, -7]], -5, 2, DARK, 0.4, 1);
      // fins
      k.mirror(s => k.slab([[-25, 8.5 * s], [-34, 12.3 * s], [-39, 12.3 * s], [-35, 7.5 * s]], 0, 4, DARK2, 0.45, 0.8));
      // spine
      k.tube([[-33, 5, 4, 5.5], [-22, 5.8, 5, 6], [14, 5.8, 5, 6], [22, 5.4, 4.5, 6]], [0.21, 0.21, 0.205], 0.35, { n: 16, p: 3 });
      for (const x of [-20, -9, 2]) k.seam([[x, -6], [x, 6]], 0.6, 0.7);
      // flanks: a dark frame with three lit bays each
      k.mirror(s => {
        k.slab([[11, 5 * s], [11, 12.2 * s], [-24, 12.2 * s], [-27.5, 9 * s], [-27.5, 5 * s]], -2, 3.4, DARK2, 0.4, 1);
        for (const c of [4, -6.3, -16.6]) {
          slot(k, rect(c - 4.3, c + 4.3, (s > 0 ? 6.2 : -11.2), (s > 0 ? 11.2 : -6.2)), 7.6, 3, 0.9, DARK, BAY, 2.9);
          k.box(c - 1.9, c + 1.9, 8.7 * s - 1.4, 8.7 * s + 1.4, 3.6, 6, CRATE, 0.5, 0.5);   // one crate, centred
        }
        for (const x of [-1.2, -11.5]) k.box(x - 0.7, x + 0.7, Math.min(5.4 * s, 11.9 * s), Math.max(5.4 * s, 11.9 * s), 5, 8.2, PALE2, 0.4, 0.3); // ribs between bays
      });
      // engine block
      k.box(-38.5, -26, -9.4, 9.4, -2, 9.5, PALE2, 0.4, 2);
      k.box(-36, -28.5, -7, 7, 9, 11.2, DARK2, 0.4, 0.8);
      k.mirror(s => lampIn(k, -33.5, 4.6 * s, 11.8, 2.7, DARK, ENG, 1.9, 12));
      // the ram
      const nose = [[41, 0], [39.5, 5], [31, 11.6], [18, 12.4], [12, 9], [12, -9], [18, -12.4], [31, -11.6], [39.5, -5]];
      k.slab(nose, -3, 11.5, PALE, 0.35, 3);
      k.slab(k.inset(nose, 4.2), 11, 15.5, PALE, 0.4, 1.6);
      k.box(21.5, 37, -1.4, 1.4, 15, 17.2, PALE, 0.45, 0.8);
      k.mirror(s => k.slab([[33, 2.6 * s], [36, 4.4 * s], [27, 9.6 * s], [24, 7.8 * s]], 14.6, 16, STRIPE, 0.3, 0.4)); // chevron
      slot(k, rect(14.5, 20, -3.4, 3.4), 17, 1.0, 0.8, DARK, [0.03, 0.06, 0.1], 0.95);        // sensor window
      k.seam([[30, -11], [27, 0], [30, 11]], 0.6, 0.6);
      return k.done();
    },
  });

  // ---------- kiln ----------
  KIT.add('kiln', {
    id: 'x', name: 'Foundry Kiln',
    text: 'A rust-iron foundry disc: a grated furnace heart glowing at the centre, smoking stacks and copper feed pipes running out to collared ports in its armoured rim.',
    build(Kit, opt) {
      opt = opt || {};
      const R = opt.R || 115, n = opt.n || 3, k = Kit(97);
      const IRON = [0.07, 0.062, 0.055], IRON2 = [0.12, 0.1, 0.085], RUST = [0.17, 0.08, 0.04], SOOT = [0.022, 0.02, 0.019];
      const COPPER = [0.36, 0.16, 0.06], PALE = [0.26, 0.24, 0.21], TANK = [0.13, 0.12, 0.11], HEAT = [1, 0.3, 0.03], LAMPB = [1, 0.62, 0.15];
      const Rp = R - 16, Rh = Math.round(R * 0.34), Rin = R - 42, ports = [];
      for (let i = 0; i < n; i++) ports.push(i * TAU / n);
      const pol = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

      k.slab(k.ngon(60, R + 1, 0), -10, 1, IRON, 0.4, 3);
      k.slab(k.ngon(48, Rin + 2, 0), 1, 5, IRON2, 0.4, 1);
      for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * TAU; k.seam([pol(a, Rh + 7), pol(a, Rin)], 0.8, 0.8); }
      k.ringSeam(0, 0, (Rh + Rin) / 2 + 4, 64, 0.8, 0.8);

      // rim armour, in plates, broken by the ports; buttresses with running lamps between
      const gap = 33 / Rp;
      for (let i = 0; i < n; i++) {
        const s0 = ports[i] + gap, s1 = ports[i] + TAU / n - gap, span = s1 - s0, P = Math.max(2, Math.ceil(span / 0.17));
        for (let j = 0; j < P; j++) {
          const a0 = s0 + span * j / P + 0.004, a1 = s0 + span * (j + 1) / P - 0.004;
          k.slab(arc(a0, a1, Rin - 2, R + 4, 3), 1, 12 - (j % 2) * 2, j % 3 === 1 ? RUST : IRON2, 0.35, 2.4);
        }
        const B = Math.max(1, Math.round(span * R / 110));
        for (let j = 0; j < B; j++) {
          const a = s0 + span * (j + 0.5) / B;
          k.at(Math.cos(a) * R, Math.sin(a) * R, a, () => {
            k.box(-14, 11, -10, 10, -8, 16, IRON, 0.45, 2.5);
            k.box(-12, 4, -6, 6, 15, 18.5, PALE, 0.35, 1.2);
            lampIn(k, 6.5, -5.5, 16.8, 1.8, SOOT, LAMPB, 2.9, 10);
            lampIn(k, 6.5, 5.5, 16.8, 1.8, SOOT, LAMPB, 2.9, 10);
          });
        }
      }

      // port sockets: a heavy collar flattened against the hull edge, a dark recessed floor
      for (const a of ports) {
        const cx = Math.cos(a) * Rp, cy = Math.sin(a) * Rp, N = 32;
        const ringAt = (r, z, clamp) => {
          const o = [];
          for (let i = 0; i < N; i++) {
            const t = i / N * TAU; let x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r;
            const d = Math.hypot(x, y); const lim = clamp ? R + 10 : R + 11.5; if (d > lim) { x *= lim / d; y *= lim / d; }
            o.push([x, y, z]);
          }
          return o;
        };
        k.loft([ringAt(35, -6, true), ringAt(35, 14, true), ringAt(32, 17, true), ringAt(29, 17, false), ringAt(26.5, 14, false), ringAt(26, 5.2, false)], IRON2, 0.55, { crease: 40 });
        k.turn(cx, cy, [[3.5, 26.2], [5.8, 26.2]], N, SOOT, 0.1);
        for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10 * TAU, x = cx + Math.cos(t) * 30.5, y = cy + Math.sin(t) * 30.5; if (Math.hypot(x, y) < R + 6) k.turn(x, y, [[16, 1.4], [18.4, 1.1]], 6, PALE, 0.7); }
        k.ringSeam(cx, cy, 29, 40, 0.6, 0.6);
        // clamps where the collar meets the deck
        for (const d of [-1, 1]) k.at(cx, cy, a + Math.PI + d * 0.75, () => k.box(30, 40, -4, 4, 2, 13, RUST, 0.3, 1.5));
      }

      // copper feed pipes from heart to every port, a pair each
      for (const a of ports) k.at(0, 0, a, () => {
        const x0 = Rh + 4, x1 = Rp - 33;
        k.mirror(s => {
          k.tube([[x0, 3.8, 3.8, 10], [x1, 3.8, 3.8, 10]], COPPER, 0.75, { n: 12, y: 7.5 * s });
          for (let t = 0.2; t < 0.95; t += 0.3) { const x = x0 + (x1 - x0) * t; k.tube([[x, 4.7, 4.7, 10], [x + 2, 4.7, 4.7, 10]], IRON2, 0.5, { n: 12, y: 7.5 * s }); }
        });
        k.box(x0 - 2, x1, -2.5, 2.5, 4, 7, SOOT, 0.3, 0.5);
      });

      // between the pipes: stacks, tanks and gantries
      for (let i = 0; i < n; i++) {
        const m = ports[i] + Math.PI / n, half = Math.PI / n, rm = (Rh + Rin) / 2 + 3;
        const st = n > 3 ? 1 : 2;
        for (let j = 0; j < st; j++) {
          const a = m + (j - (st - 1) / 2) * (half * 0.9 / st), r = rm + (st > 1 ? (j % 2 ? 10 : -4) : 4);
          const [x, y] = pol(a, r), sr = 6.5 + (j % 2) * 1.5;
          k.turn(x, y, [[4, sr + 1.5], [8, sr + 1.5], [9, sr], [24, sr - 0.5], [26, sr + 0.7], [26, sr - 1.4], [20, sr - 1.4]], 16, IRON, 0.4);
          k.turn(x, y, [[18, sr - 1.6], [21, sr - 1.6]], 16, [0.8, 0.2, 0.02], 1.25);   // ember deep in the stack
          k.turn(x, y, [[13, sr + 0.3], [15.5, sr + 0.3]], 16, COPPER, 0.7);
        }
        k.mirror(s => {
          const [x, y] = pol(m + s * half * 0.62, Rh + 18);
          k.ball(x, y, 9, 8, 0.8, TANK, 0.3, 14);
          k.ringSeam(x, y, 5, 16, 0.6, 0.6);
        });
        k.at(0, 0, m, () => {
          k.box(Rin - 24, Rin - 4, -16, 16, 5, 9, IRON2, 0.4, 1);
          k.mirror(s => k.box(Rh + 6, Rin - 2, 13 * s - 2, 13 * s + 2, 9, 19, RUST, 0.35, 1));
          k.box(Rin - 14, Rin - 6, -15, 15, 19, 22, IRON, 0.45, 0.8);       // gantry beam
          for (let x = Rin - 22; x < Rin - 4; x += 4) k.box(x, x + 2.2, -11, 11, 9, 11.5, SOOT, 0.3, 0.3); // radiator
        });
      }

      // furnace heart: a raised drum, a grate over the glow, a copper crucible in the middle
      k.turn(0, 0, [[0, Rh + 7], [11, Rh + 7], [17, Rh + 3.5], [22, Rh], [22, Rh - 5], [10, Rh - 5]], 40, IRON2, 0.5, { crease: 40 });
      k.turn(0, 0, [[8, Rh - 5.4], [11, Rh - 5.4]], 40, HEAT, 1.95);                     // the glow, deep in the well
      for (let i = 0; i < 6; i++) k.at(0, 0, i / 6 * TAU + 0.26, () => k.box(8, Rh - 4, -3.4, 3.4, 10, 21.6, SOOT, 0.35, 1)); // heavy grate bars
      const ri = (Rh - 4 + 9) / 2;
      k.turn(0, 0, [[10, ri + 2.8], [20.6, ri + 2.8], [20.6, ri - 2.8], [10, ri - 2.8]], 40, SOOT, 0.35);
      k.turn(0, 0, [[10, 11], [24, 10], [28, 7.5], [30, 4], [30.5, 0.01]], 24, COPPER, 0.75, { crease: 50 });
      k.ringSeam(0, 0, 6, 24, 0.6, 0.7);
      for (let i = 0; i < 4; i++) k.at(0, 0, i / 4 * TAU + 0.4, () => k.box(10, 15, -2, 2, 20, 26, PALE, 0.5, 0.6)); // crucible lugs
      return k.done();
    },
  });
})();
