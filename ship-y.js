// The player's ship, entry Y.
'use strict';
// A breaker: a split ram of worn steel and amber plate, carried on polished recoil pistons in front of a
// stout grey hull. The mining laser fires through the slot between the two halves of the ram.
// The key light is low (about 21 degrees), so big top faces slope gently (they stay lit at every heading)
// and the bevels do the sparkling. Heights step down outward from the cab so nothing sits in full shadow.
THRUST_KIT.add('ship', {
  id: 'y',
  name: 'Split Ram',
  text: 'A tough little mining tug built behind a split amber ram on shock-absorbing pistons, with the laser firing through the gap in the ram.',
  build(Kit) {
    const k = Kit(4177);
    const AMBER = [0.62, 0.265, 0.028], STEEL = [0.50, 0.50, 0.49], PALE = [0.47, 0.475, 0.48], MID = [0.17, 0.18, 0.195],
      DARK = [0.075, 0.08, 0.09], PIT = [0.028, 0.03, 0.035], CHROME = [0.62, 0.63, 0.65], GUN = [0.13, 0.135, 0.145],
      SCORCH = [0.17, 0.14, 0.12], GLASS = [0.018, 0.035, 0.05],
      // lamps are squared by the renderer, so these stay deep; only the small cores are allowed to run hot
      EMBER = [0.72, 0.16, 0.02], FIRE = [0.95, 0.34, 0.05], HOT = [1.0, 0.56, 0.16], COIL = [0.95, 0.37, 0.05], LAMP = [0.95, 0.56, 0.2], CABIN = [0.13, 0.40, 0.48];

    const flip = (ol, s) => ol.map(p => [p[0], p[1] * s]);
    const sym = half => half.concat(half.slice().reverse().map(p => [p[0], -p[1]])); // half an outline (y > 0) to a whole one
    // a plate whose top is the sloping plane f(x, y)
    const plate = (ol, f, thick, bev, col, g, o) => {
      const put = (l, d) => l.map(p => [p[0], p[1], f(p[0], p[1]) - d]);
      return k.loft([put(ol, thick), put(ol, bev * 0.9), put(k.inset(ol, bev), 0)], col, g, o);
    };
    const rod = (x0, x1, y, z, r, col, g, n) => k.tube([[x0, r, r, z], [x1, r, r, z]], col, g, { y, n: n || 10 });

    // ---- the ram: two halves with a slot between them ----
    const top = (x, y) => 6.6 - 0.14 * (x - 9) - 0.07 * (Math.abs(y) - 3.2);
    k.mirror(s => {
      const steel = [[31.6, 0.9], [32.2, 2.4], [30.8, 5.6], [25.6, 10.4], [17, 14.9], [9.6, 17.2], [7.4, 15.6], [7.4, 3.9], [10, 3.3], [22.6, 3.3], [25.6, 1.2]];
      plate(flip(steel, s), top, 10, 1.5, STEEL, 0.5);
      const f1 = (x, y) => top(x, y) + 1.3, f2 = (x, y) => top(x, y) + 1.48;
      plate(flip([[27.6, 2.5], [27.6, 6.6], [24.4, 9.4], [16.4, 13.5], [10.4, 15.1], [9, 14], [9, 5], [10, 4.2], [22.6, 4.0], [25.6, 2.5]], s), f1, 3, 0.8, AMBER, 0.24, { vary: 0.03 });
      // one dark band a side: together they make a chevron that points the way she flies
      plate(flip([[17.6, 5.0], [13.4, 13.3], [10.4, 14.1], [14.4, 5.0]], s), f2, 0.8, 0.12, PIT, 0.15, { vary: 0 });
      // the steel lip is made of replaceable shoes
      k.seam([[27.4, 6.2 * s], [30.0, 8.6 * s]], 0.9, 0.8);
      k.seam([[20.4, 11.2 * s], [21.9, 14.0 * s]], 0.9, 0.8);
      k.seam([[12.8, 14.2 * s], [13.7, 17.2 * s]], 0.9, 0.8);
      // scars from work
      k.seam([[30.4, 2.6 * s], [28.4, 4.3 * s]], 0.4, 0.35);
      k.seam([[24.8, 5.6 * s], [22.8, 7.6 * s]], 0.4, 0.3);
      for (const b of [[25.8, 4.4], [10.8, 6.4]]) k.turn(b[0], b[1] * s, [[f1(b[0], b[1]) - 0.5, 0.85], [f1(b[0], b[1]) + 0.55, 0.7]], 6, GUN, 0.6);
    });
    k.box(8, 29.5, -4, 4, -5, 0.4, MID, 0.4, 0.8);            // floor of the slot, ties the halves together
    k.box(4.2, 8.4, -14.6, 14.6, -4.6, 4.4, GUN, 0.45, 1.2);  // the yoke the ram is bolted to
    k.mirror(s => { k.box(4.0, 8.0, 7.6 * s - 0.9, 7.6 * s + 0.9, 3, 5.6, MID, 0.4, 0.5); k.box(4.0, 8.0, 13 * s - 0.9, 13 * s + 0.9, 3, 5.6, MID, 0.4, 0.5); });

    // ---- the mining laser, in the slot ----
    k.tube([[4, 3.6, 3.6, 3], [9.4, 3.6, 3.6, 3], [10.2, 2.9, 2.9, 3]], GUN, 0.55, { n: 12 });
    rod(10, 18, 0, 3, 2.3, COIL, 2.75, 10);                    // lit coil, seen as thin lines between heavy rings
    for (const x of [10.0, 12.7, 15.4]) k.tube([[x, 2.7, 2.7, 3], [x + 0.3, 3, 3, 3], [x + 1.6, 3, 3, 3], [x + 1.9, 2.7, 2.7, 3]], GUN, 0.6, { n: 10 });
    k.tube([[17.8, 2.7, 2.7, 3], [18.3, 3.15, 3.15, 3], [20.2, 3.15, 3.15, 3], [20.8, 2.5, 2.5, 3]], STEEL, 0.6, { n: 12 });
    k.tube([[20.4, 1.9, 1.9, 3], [21.6, 1.7, 1.7, 3]], COIL, 2.8, { n: 12 });
    k.ball(21.6, 0, 3.2, 1.25, 1, HOT, 3.0, 10);
    k.mirror(s => k.box(23.6, 24.6, s > 0 ? 0.5 : -3, s > 0 ? 3 : -0.5, 0, 2.0, GUN, 0.5, 0.3)); // ties across the slot, clear of the beam

    // ---- recoil gear between ram and hull ----
    k.tube([[-1, 5.2, 4.2, 0], [5, 5.2, 4.2, 0]], PIT, 0.2, { n: 10, p: 3 });
    k.box(1.6, 2.7, -5.9, 5.9, -4, 5.0, GUN, 0.5, 0.35);
    k.mirror(s => {
      rod(-2, 5.4, 10.1 * s, 2, 1.65, CHROME, 0.75, 12);
      k.tube([[-11.5, 1.6, 1.6, 2], [-10.6, 2.45, 2.45, 2], [-1.0, 2.45, 2.45, 2]], MID, 0.45, { y: 10.1 * s, n: 12 });
      k.tube([[-1.9, 2.8, 2.8, 2], [-0.3, 2.8, 2.8, 2], [0.1, 2.3, 2.3, 2]], STEEL, 0.6, { y: 10.1 * s, n: 12 });
      rod(-8.6, -7.6, 10.1 * s, 2, 2.7, DARK, 0.4, 12);
    });

    // ---- hull ----
    k.slab(sym([[1.5, 6.4], [-1, 8.6], [-15, 8.6], [-19, 6]]), -6, 3.2, DARK, 0.3, 1.4);
    const deck = sym([[2.6, 4.6], [0, 7.4], [-12, 7.4], [-17.4, 5]]);
    k.slab(deck, 2, 8.4, MID, 0.34, 1.9);
    k.mirror(s => {
      // pale shoulder plates, split from the deck by a dark line
      k.slab(flip([[1, 5.5], [-0.6, 6.4], [-9.4, 6.4], [-10.6, 5.5]], s), 8, 9.1, PALE, 0.3, 0.4);
      k.seam([[-11.4, 3.4 * s], [-11.4, 7.6 * s]], 0.6, 1);
      k.turn(-14.6, 4.7 * s, [[8, 0.8], [9.2, 0.65]], 6, STEEL, 0.6);
    });

    // ---- cab: a dark wrap of glass under an armoured roof ----
    const sill = sym([[6.2, 2.5], [3.0, 4.7], [-6.4, 4.9], [-8.4, 3.8]]), brow = sym([[1.7, 1.9], [0.1, 3.1], [-5.8, 3.4], [-7.2, 2.7]]);
    const lift = (ol, z) => ol.map(p => [p[0], p[1], z]);
    k.loft([lift(sill, 6.5), lift(sill, 8.9)], GUN, 0.5);
    k.loft([lift(k.inset(sill, 0.45), 8.8), lift(brow, 12.3)], GLASS, 0.85, { vary: 0 });
    { // instrument light in the windscreen
      const P = (t, y, d) => [5.5 - 3.8 * t + 0.68 * d, y, 8.8 + 3.5 * t + 0.73 * d];
      const q = d => [P(0.16, -1.6, d), P(0.16, 1.6, d), P(0.4, 1.5, d), P(0.4, -1.5, d)];
      k.loft([q(-0.3), q(0.12)], CABIN, 2.6, { vary: 0 });
    }
    k.slab(k.inset(brow, -0.35), 12.1, 13.5, PALE, 0.3, 0.6);
    k.slab([[-3.6, -2.9], [-3.6, 2.9], [-5.6, 2.8], [-5.6, -2.8]], 13.2, 13.75, AMBER, 0.24, 0.2, { vary: 0 }); // band across the roof
    k.ringSeam(-1.3, 0, 1.4, 12, 0.5, 0.6);
    k.mirror(s => { // struts
      k.loft([[[3.1, 4.5 * s, 8.7], [2.3, 4.8 * s, 8.7], [2.3, 4.4 * s, 9.6], [3.1, 4.1 * s, 9.6]], [[0.6, 3.0 * s, 12.2], [-0.2, 3.3 * s, 12.2], [-0.2, 3.0 * s, 13.0], [0.6, 2.7 * s, 13.0]]], MID, 0.4);
      k.box(-3.4, -2.5, 3.0 * s - (s < 0 ? 1.8 : 0), 3.0 * s + (s > 0 ? 1.8 : 0), 8.6, 11.6, MID, 0.4, 0.2);
    });
    k.mirror(s => { // work lamps on the shoulders, looking forward past the cab
      k.turn(1.0, 5.6 * s, [[7.5, 1.6], [9.5, 1.6], [9.9, 1.2]], 10, GUN, 0.5);
      k.turn(1.0, 5.6 * s, [[9.5, 0.75], [10.0, 0.7]], 10, LAMP, 2.9);
    });

    // ---- radiator over the reactor ----
    k.box(-17, -9.4, -4.3, 4.3, 7.8, 8.9, PIT, 0.2, 0.2);
    for (let i = 0; i < 4; i++) k.box(-11.0 - i * 1.85, -10.0 - i * 1.85, -4.0, 4.0, 8.5, 10.7 - i * 0.25, STEEL, 0.45, 0.25);
    k.box(-17.2, -9.2, -0.7, 0.7, 8.5, 11.2, GUN, 0.5, 0.3);
    // odds and ends, one side only
    k.box(-16.4, -12.4, -8.3, -6.0, 3, 6.6, AMBER, 0.24, 0.5);
    k.turn(-13.4, 7.4, [[3, 0.6], [8.6, 0.45], [8.8, 1.2], [9.3, 1.35], [9.3, 1.0], [9.0, 0.3]], 12, GUN, 0.35);

    // ---- engines: the burn shows from above between the hoops of an open bell ----
    const engine = (x0, y, z, r0, r1, hoops) => {
      const x1 = -25.7, len = x0 - x1;
      const core = [EMBER, FIRE, HOT]; // dull red at the root, hot at the mouth
      for (let i = 0; i < 3; i++) { const a = x0 + 0.5 - i / 3 * (len - 0.3), r = (r0 + (r1 - r0) * i / 3) * 0.66; k.tube([[a, r, r, z], [a - (len - 0.3) / 3, r * 1.04, r * 1.04, z]], core[i], 1.97, { y, n: 10 }); }
      for (let i = 0; i < hoops; i++) {
        const t = i / (hoops - 1), a = x0 - t * (len - 1.8), r = r0 + (r1 - r0) * Math.pow(t, 0.8);
        k.tube([[a, r, r, z], [a - 0.35, r + 0.25, r + 0.25, z], [a - 1.45, r + 0.25, r + 0.25, z], [a - 1.8, r, r, z]], i === hoops - 1 ? STEEL : SCORCH, 0.6, { y, n: 12 });
      }
      k.box(x1 + 0.7, x0, y - 0.7, y + 0.7, z + r0 * 0.7, z + r1 + 0.35, GUN, 0.5, 0.2);
    };
    k.tube([[-16, 5.6, 5.6, 1.5], [-18.4, 5.9, 5.9, 1.5], [-19, 5.2, 5.2, 1.5]], MID, 0.45, { n: 14 });
    engine(-19, 0, 1.5, 4.6, 6.0, 3);
    k.mirror(s => {
      const y = 17.5 * s;
      k.box(-13.6, -8.4, s > 0 ? 6 : -15, s > 0 ? 15 : -6, -3, 1.6, DARK, 0.35, 0.8);      // pylon, under the piston
      k.box(-14.6, -13.2, s > 0 ? 7 : -14.5, s > 0 ? 14.5 : -7, -1, 2.6, STEEL, 0.5, 0.4); // feed pipe behind it
      k.box(-8.2, -4.6, s > 0 ? 6.8 : -14.6, s > 0 ? 14.6 : -6.8, 2.5, 5.2, STEEL, 0.45, 0.7); // saddle: clamps piston and pod to the hull
      // flat-sided pod with a chopped wedge nose
      k.tube([[-1.6, 4.4, 4.4, 0.8], [-13.2, 4.4, 4.4, 0.8], [-17.6, 3.6, 3.6, 0.8]], MID, 0.38, { y, n: 8, crease: 20 });
      k.tube([[3.0, 2.2, 1.5, -0.4], [2.2, 2.9, 2.1, -0.2], [-1.4, 4.75, 4.6, 0.8], [-2.8, 4.75, 4.6, 0.8]], STEEL, 0.5, { y, n: 8, crease: 20 });
      k.slab([[-3.2, y - 2.7], [-3.2, y + 2.7], [-12.4, y + 2.7], [-13.8, y + 1.4], [-13.8, y - 1.4], [-12.4, y - 2.7]], 4.4, 6.5, PALE, 0.3, 0.7);
      k.slab([[-5.0, y - 2.0], [-5.0, y + 2.0], [-7.6, y + 2.0], [-7.6, y - 2.0]], 6.2, 6.85, AMBER, 0.24, 0.2, { vary: 0 });
      k.seam([[-9.4, y - 2.8], [-9.4, y + 2.8]], 0.6, 1);
      engine(-17.6, y, 0.8, 3.4, 4.3, 3);
      k.box(-6.6, -2.8, 21.2 * s - 0.9, 21.2 * s + 0.9, 1.6, 4.3, GUN, 0.5, 0.3);          // side lamp in its housing
      k.box(-5.4, -4.0, 21.2 * s - 0.4, 21.2 * s + 0.4, 3.8, 4.45, LAMP, 2.7, 0.1);
    });

    return k.done();
  },
});
