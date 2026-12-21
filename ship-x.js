// The player's ship, entry X.
'use strict';
// "Ram Tug": an amber plough head with two hardened steel teeth and the laser firing down the slot between
// them, a stepped steel hull with a raised cab, and three engines in a trident at the back.
THRUST_KIT.add('ship', {
  id: 'x',
  name: 'Ram Tug',
  text: 'A blunt amber plough with two steel ram teeth and the laser in the slot between them, a stepped steel hull with an armoured cab, and three heavy engines in a trident behind.',
  build(Kit, opt) {
    const k = Kit(7341);
    // paint and metal, linear light
    const STEEL = [0.14, 0.15, 0.165], DECK = [0.23, 0.24, 0.255], PALE = [0.4, 0.41, 0.42], DARK = [0.07, 0.074, 0.082], PIT = [0.025, 0.027, 0.03];
    const AMBER = [0.72, 0.31, 0.03], AMBER_D = [0.5, 0.22, 0.025], TOOTH = [0.5, 0.51, 0.53], BARE = [0.62, 0.63, 0.65];
    const SCORCH = [0.1, 0.088, 0.08], GLASS = [0.022, 0.028, 0.034];
    const FIRE = [1.0, 0.3, 0.03], LAMP = [1.0, 0.4, 0.045], BEAM = [1.0, 0.55, 0.12];
    const mir = o => o.map(p => [p[0], -p[1]]);
    const sbox = (x0, x1, ya, yb, z0, z1, c, g, b, o) => k.box(x0, x1, Math.min(ya, yb), Math.max(ya, yb), z0, z1, c, g, b, o);

    // ---- hull: a dark keel, a dark steel body, a mid-grey upper deck (the cab is the palest)
    k.slab([[-19, -8.5], [-16, -10.6], [4, -11.4], [9, -9.6], [9, 9.6], [4, 11.4], [-16, 10.6], [-19, 8.5]], -6, -2.5, DARK, 0.3, 0.6);
    k.slab([[-20, -7.5], [-17, -9.6], [3, -10.5], [11, -8.6], [11, 8.6], [3, 10.5], [-17, 9.6], [-20, 7.5]], -3, 6, STEEL, 0.5, 1.2);
    k.slab([[-18.5, -5.6], [-7, -7.6], [4, -7.6], [9.5, -5], [9.5, 5], [4, 7.6], [-7, 7.6], [-18.5, 5.6]], 6, 9.5, DECK, 0.45, 1);
    // side armour: one bolted plate a side, standing proud of the hull shoulder
    k.mirror(s => sbox(-15, -1, s * 7.9, s * 9.9, 4.5, 7.4, STEEL, 0.55, 0.6));
    // panel lines
    k.seam([[-6.5, -10.2], [-6.5, 10.2]], 0.7, 0.7).seam([[3.5, -10.4], [3.5, 10.4]], 0.7, 0.7);
    k.mirror(s => k.seam([[-18, s * 5.2], [-7, s * 7.1], [4, s * 7.1], [9, s * 4.6]], 0.6, 0.5));

    // ---- the plough: a broad amber ram head, wider than the hull, barbed at the back so it reads as an arrowhead
    k.slab([[7.5, -13.6], [12, -14.2], [22.5, -9.2], [22.5, 9.2], [12, 14.2], [7.5, 13.6]], -5, 8, AMBER_D, 0.35, 1.3, { cap: AMBER });
    // steel wear strakes on its top, a chevron pointing forward
    k.mirror(s => {
      k.slab([[9.5, s * 9.4], [20.4, s * 4.2], [20.4, s * 3.1], [9.5, s * 8.3]], 8, 9.1, DARK, 0.6, 0.35);
    });
    // the two ram teeth: hardened bare steel, taller and deeper than the plough they are bolted through
    k.mirror(s => {
      k.slab([[21.5, s * 2.3], [31, s * 2.3], [31, s * 3.5], [28, s * 6.3], [21.5, s * 9.9]], -6, 9.8, TOOTH, 0.82, 1.4, { cap: BARE, vary: 0.1 });
      // shock rams between hull and plough, in the notch behind the barb
      k.tube([[0.5, 1.5, 1.5, 2.5], [4.5, 1.5, 1.5, 2.5], [4.6, 1.0, 1.0, 2.5], [9, 1.0, 1.0, 2.5]], BARE, 0.92, { y: s * 12.1, n: 8 });
      sbox(-1.5, 1.2, s * 9.8, s * 13.2, 0, 5, DARK, 0.4, 0.8);
    });
    // the beam slot between the teeth: a dark floor with a dim lit liner, and the emitter at its root
    k.box(21.5, 30.2, -2.5, 2.5, -6, -1.5, PIT, 0.2, 0);
    k.box(23.4, 29.8, -1.5, 1.5, -1.6, -1.1, LAMP, 2.6, 0);
    // laser barrel: a spine down the middle of the plough from the cab to the slot
    k.box(8, 20.5, -2.1, 2.1, 7, 10.4, DARK, 0.55, 0.8);
    k.box(10, 12.6, -2.8, 2.8, 7, 11.1, STEEL, 0.6, 0.6);
    k.tube([[18, 2.5, 2.5, 5.5], [20.5, 2.6, 2.6, 5.5], [21.6, 2.2, 2.2, 5.2], [22.3, 2.1, 2.1, 5.2]], PIT, 0.7, { n: 10 });
    k.tube([[21.6, 1.45, 1.45, 5.2], [23.0, 1.3, 1.3, 5.2]], BEAM, 2.98, { n: 10 });

    // ---- cab: armoured, sloped at the front, with a dark wraparound screen
    const CAB = [[-4, -4.8], [3, -5.2], [8, -3.2], [8, 3.2], [3, 5.2], [-4, 4.8]];
    k.loft([k.ring(CAB, 9.5, 1, -2), k.ring(CAB, 11.6, 0.97, -2), k.ring(CAB, 15, 0.62, -2)], PALE, 0.5);
    const SCR = [[3, -4.6], [8.3, -3.2], [8.3, 3.2], [3, 4.6]];
    k.loft([k.ring(SCR, 11.3, 1, -2), k.ring(SCR, 15.2, 0.64, -2)], GLASS, 0.96, { vary: 0 });
    // roof hatch
    k.ringSeam(-1.6, 0, 1.9, 14, 0.5, 0.5);

    // ---- engine block on the after deck: a grille of fins with the heat showing between them
    k.box(-19.5, -8, -5.2, 5.2, 9, 12, DARK, 0.4, 0.7);
    k.mirror(s => sbox(-18.3, -8.6, s * 0.9, s * 2.5, 12, 12.4, FIRE, 1.3, 0));
    for (let i = 0; i < 5; i++) k.box(-18.8 + i * 2.2, -17.1 + i * 2.2, -4.7, 4.7, 11.5, 13.6, SCORCH, 0.5, 0.3);
    k.box(-19, -8.4, -0.9, 0.9, 11.5, 13.8, DARK, 0.5, 0.3);
    k.mirror(s => sbox(-19, -8.5, s * 4.2, s * 5.4, 11.5, 13.9, DARK, 0.5, 0.4));

    // ---- main engine: a heavy bell on the centreline, hot liner showing at its lip (flame at -25, 0)
    k.tube([[-17, 6.6, 6, 2.5], [-20.3, 5.0, 4.6, 2.5], [-21.3, 5.0, 4.6, 2.5], [-24.5, 6.8, 6.3, 2.5]], SCORCH, 0.68, { n: 14 });
    k.tube([[-20.4, 5.5, 5.1, 2.5], [-21.2, 5.5, 5.1, 2.5]], BARE, 0.9, { n: 14 });
    k.tube([[-23.2, 5.2, 4.8, 2.5], [-24.9, 5.0, 4.6, 2.5]], FIRE, 1.95, { n: 14 });

    // ---- outboard engines: two nacelles on short stout struts (flames at -25, +-17.5)
    k.mirror(s => {
      const y = s * 17.5;
      // strut
      k.slab([[-17.5, s * 9], [-8, s * 9], [-9.5, s * 14.6], [-17.5, s * 14.6]], -1.5, 4.2, DARK, 0.45, 0.8);
      // body: a short boxed pod, blunt bumper nose forward
      k.tube([[-5.6, 2.6, 2.4, 2.5], [-7, 3.8, 3.5, 2.5], [-17.5, 3.8, 3.5, 2.5], [-20.2, 3.2, 3.0, 2.5]], STEEL, 0.5, { y, n: 16, p: 5 });
      k.tube([[-5.2, 1.9, 1.7, 2.5], [-6.1, 2.8, 2.5, 2.5]], BARE, 0.9, { y, n: 16, p: 5 });
      k.tube([[-12.6, 4.05, 3.75, 2.5], [-10.8, 4.05, 3.75, 2.5]], DARK, 0.55, { y, n: 16, p: 5 });
      // bell overhanging its hot liner
      k.tube([[-19.6, 3.1, 3.0, 2.5], [-21, 3.2, 3.1, 2.5], [-24.5, 4.6, 4.4, 2.5]], SCORCH, 0.68, { y, n: 14 });
      k.tube([[-23.2, 3.5, 3.3, 2.5], [-24.9, 3.3, 3.1, 2.5]], FIRE, 1.95, { y, n: 14 });
      // a small running lamp sunk flush in the pod's top
      sbox(-10.2, -7.6, y - 1.5, y + 1.5, 5, 6.5, PIT, 0.3, 0.4);
      sbox(-9.6, -8.2, y - 0.8, y + 0.8, 5.5, 6.4, LAMP, 2.7, 0);
    });

    return k.done();
  },
});
