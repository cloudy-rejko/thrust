// The models of the newer enemies. Built with the kit in modelkit.js and the extra shapes in models-z.js.
// Several of them are machines with moving parts: each part is its own model, and foes.js poses them every frame
// (rockGL.nextModel, then rockGL.drawPart). One model unit is one world unit.
'use strict';
(function () {
  const TAU = Math.PI * 2, DEG = Math.PI / 180, Kit = window.THRUST_KIT.Kit, tools = window.THRUST_KIT.tools;
  const VOID = [0.008, 0.008, 0.011], BLACK = [0.02, 0.021, 0.026], IRON = [0.055, 0.058, 0.068], GUN = [0.11, 0.115, 0.13];
  const PLATE = [0.28, 0.285, 0.3], STEEL = [0.48, 0.49, 0.51], PALE = [0.78, 0.77, 0.73], BONE = [0.9, 0.82, 0.64];
  const RED = [0.54, 0.028, 0.017], OXIDE = [0.38, 0.032, 0.02], COPPER = [0.5, 0.19, 0.07], HOT = [1, 0.07, 0.025], AMBER = [1, 0.36, 0.05];

  // ---- Harker: a wide dish on a squat base. The base and one petal; foes.js opens and folds eight of them. ----
  function harkBase() {
    const k = Kit(51), T = tools(k);
    for (let i = 0; i < 4; i++) k.at(0, 0, i / 4 * TAU + DEG * 45, () => { // stabiliser feet, seen between the petals
      k.slab([[12, -3.6], [27, -2.2], [31, -4], [31, 4], [27, 2.2], [12, 3.6]], -12, -7, GUN, 0.55, 1.2);
      k.box(27, 32, -4.6, 4.6, -13, -5.5, IRON, 0.5, 1.2);
    });
    k.turn(0, 0, [[-12, 17], [-8, 20], [-3, 20], [-1, 17.5]], 8, IRON, 0.5, { rot: DEG * 22.5 });
    k.turn(0, 0, [[-1, 15.5], [1.5, 15], [2, 12.5]], 16, GUN, 0.6);
    for (let i = 0; i < 8; i++) k.at(0, 0, i / 8 * TAU, () => { k.box(12, 17.5, -2.4, 2.4, -1.5, 2.6, STEEL, 0.75, 0.6); }); // hinge blocks
    // the ear itself: a stack of plates round a throat, with a lamp at the top
    k.turn(0, 0, [[1, 9.4], [4, 8.6], [4.6, 6]], 16, BLACK, 0.7);
    k.turn(0, 0, [[3, 6.6], [8, 5.2], [8.6, 4.2]], 12, COPPER, 0.75);
    k.turn(0, 0, [[8, 4.6], [10, 4.6], [10.8, 3.6]], 12, BLACK, 0.6);
    k.turn(0, 0, [[10.6, 3.2], [12.6, 2.8], [13.6, 1.4]], 12, [1, 0.62, 0.22], 2);
    for (let i = 0; i < 3; i++) k.at(0, 0, i / 3 * TAU + 0.26, () => { k.slab([[4, -1.1], [15.4, -1.5], [15.4, 1.5], [4, 1.1]], 9.4, 12, STEEL, 0.75, 0.4); k.box(13, 16.4, -2.2, 2.2, 1, 12.4, IRON, 0.6, 0.5); }); // struts that hold the ear over the bowl
    return k.done();
  }
  function harkPetal() { // hinge at x = 0, tip along +x. Eight of them side by side make one faceted bowl with thin gaps.
    const k = Kit(53), OLIVE = [0.17, 0.17, 0.15], IVORY = [0.60, 0.55, 0.43];
    const O = [[0, -5.4], [10, -9.0], [25.5, -14.6], [29, -13.4], [30, 0], [29, 13.4], [25.5, 14.6], [10, 9.0], [0, 5.4]];
    k.slab(O, -1.7, 0, PLATE, 0.5, 0.0); // the back: pale armour, seen when it folds
    k.slab(k.inset(O, 0.6), 0, 0.9, OLIVE, 0.42, 0.4); // the dark inside
    k.slab([[22.6, -11.8], [27.6, -12.2], [28.8, 0], [27.6, 12.2], [22.6, 11.8], [23.6, 0]], 0.6, 2.2, IVORY, 0.45, 0.5); // the rim, painted
    k.slab([[2, -1.4], [23, -1.7], [23, 1.7], [2, 1.4]], 0.8, 2.6, STEEL, 0.75, 0.6); // the rib
    k.mirror(s => {
      k.slab([[4, s * 4.4], [20.5, s * 8.6], [20.9, s * 7.2], [4, s * 3.4]], 0.7, 1.4, [1, 0.50, 0.16], 2, 0); // channels that light as it fills
      k.box(12.4, 13.8, s * 5.4 - 3.2, s * 5.4 + 3.2, 0.7, 1.7, GUN, 0.6, 0.2);
      k.box(6, 21, s * 6.4 - 2.4, s * 6.4 + 2.4, -2.6, -1.4, OXIDE, 0.35, 0.3); // red panels on the back
    });
    k.box(5, 25, -2, 2, -3.8, -1.4, IRON, 0.5, 0.5);
    return k.done({ plain: true });
  }

  // ---- Pack leader: a Hound grown heavy. Bone horns swept back over a broad red skull, jaws with a double hook. ----
  function leader() {
    const k = Kit(57), T = tools(k);
    T.hull([[-27, 5, 3, -8, -1, 4], [-15, 10, 6, -8, 0, 7], [6, 12, 7, -8, 0, 5], [17, 8, 4, -6, -1, 2]], IRON, 0.4);
    k.mirror(s => {
      T.blade([[2, 11 * s, 5.4, -6, 7], [-13, 18 * s, 5.4, -6, 7], [-29, 21 * s, 0.5, -2, 1]], GUN, 0.6); // haunch
      k.tube([[-33, 4.2, 4.2, 1], [-30.5, 5.4, 5.4, 1], [-21, 6, 6.2, 1], [-11, 4.6, 5, 1]], GUN, 0.55, { y: 8.4 * s, n: 12 });
      k.tube([[-34.6, 3.1, 3.1, 1], [-32.4, 3.9, 3.9, 1]], HOT, 1.95, { y: 8.4 * s, n: 10 });
      for (let i = 0; i < 3; i++) k.box(-27 + i * 4.4, -24.8 + i * 4.4, s * 8.4 - 3.4, s * 8.4 + 3.4, 5.4, 8.4, IRON, 0.5, 0.5);
      // jaw: two hooks each side
      T.blade([[1, 12 * s, 4.8, -6, 11], [12, 19 * s, 5.6, -6, 13], [24, 18 * s, 4.8, -6, 12], [33, 11.6 * s, 3, -5, 8.6], [38, 3.4 * s, 0.4, -2, 2]], [GUN, STEEL, PALE, BONE], 0.6);
      T.blade([[15, 16 * s, 3.4, 0, 12], [18.6, 5.4 * s, 0.3, 2, 5]], BONE, 0.45);
      T.blade([[23, 15.6 * s, 3.2, 0, 11], [26.4, 4.6 * s, 0.3, 2, 5]], BONE, 0.45);
      k.turn(6, 14.6 * s, [[4, 4.8], [14, 4.8], [15.4, 3.4]], 8, IRON, 0.6); k.turn(6, 14.6 * s, [[10, 1.9], [16.4, 1.9]], 6, STEEL, 0.8);
      // the horns: what tells it from the pack at any size
      T.blade([[7, 6.4 * s, 3.6, 8, 20], [-3, 12.6 * s, 3.9, 9, 23], [-16, 21 * s, 3, 10, 22], [-30, 31 * s, 0.4, 10, 14]], [PALE, BONE, BONE], 0.55);
      T.blade([[-6, 6 * s, 2.6, 8, 19], [-16, 10 * s, 2.6, 8, 19], [-31, 14 * s, 0.3, 8, 11]], BONE, 0.5);
      k.slab(T.flip([[-20, 1.4], [-12, 9], [-2, 12.8], [5, 10.4], [12.6, 5.6], [18, 1.4]], s), 4, 16.6, RED, 0.4, 3);
      T.slot(6.4, 7.6 * s, -0.55 * s, 11, 2.4, 18.4, HOT, 2, BLACK, 1.2);
      k.seam([[-10, 1.6 * s], [-7.6, 11 * s]], 1, 1.8);
    });
    T.blade([[-21, 0, 1.6, 5, 13], [-4, 0, 2.4, 8, 22.4], [9, 0, 1.8, 6, 20], [21, 0, 0.3, 3, 5]], STEEL, 0.7);
    return k.done();
  }

  // ---- Pike: one long spearhead with an engine behind it. Everything about it points one way. ----
  function pike() {
    const k = Kit(59), T = tools(k), SEAM = [1, 0.30, 0.06];
    T.blade([[52, 0, 0.3, 0, 1.4], [34, 0, 4.6, -4, 7], [16, 0, 6.4, -5, 9.6]], [PALE, STEEL], 0.85); // the head, ground bright
    k.mirror(s => {
      T.blade([[19, 5.4 * s, 1.5, -2, 5.6], [8, 10 * s, 2.6, -3, 7], [-5, 11.5 * s, 0.5, -2, 4]], PLATE, 0.7); // barbs
      k.slab([[30, s * 1.6], [15, s * 2.5], [15, s * 1.3], [30, s * 0.8]], 6.4, 9.6, SEAM, 2, 0); // the edge that lights as it aims
      T.blade([[-20, 4.6 * s, 2.4, -3, 5], [-31, 10.5 * s, 2.6, -3, 5], [-43, 14 * s, 0.3, -1, 1]], GUN, 0.6); // tail vanes
      T.blade([[-23, 5 * s, 1.1, 2, 7.6], [-31, 9.6 * s, 1.2, 2, 7.4], [-39, 12.6 * s, 0.3, 1, 3]], OXIDE, 0.4);
    });
    k.tube([[17, 4.8, 4.6, 2], [10, 5.4, 5, 2], [-26, 4.6, 4.6, 2], [-32, 5.4, 5.4, 2]], STEEL, 0.6, { n: 10, p: 3 }); // the shaft
    for (let i = 0; i < 6; i++) k.tube([[6 - i * 5.2, 6.1, 6, 2], [3.4 - i * 5.2, 6.1, 6, 2]], i % 2 === 0 ? RED : PLATE, 0.55, { n: 10, p: 3 }); // bound with iron rings
    T.blade([[13, 0, 1, 6, 11.4], [-10, 0, 1.4, 5, 10.4], [-31, 0, 0.5, 5, 8]], STEEL, 0.75);
    k.tube([[-39, 4.8, 4.8, 2], [-36, 6, 6, 2], [-30, 6.2, 6.2, 2]], GUN, 0.7, { n: 12 });
    k.tube([[-40.6, 3.7, 3.7, 2], [-38.4, 4.6, 4.6, 2]], [1, 0.42, 0.12], 2, { n: 10 });
    return k.done();
  }

  // ---- Threader: a needle nose and a string of vertebrae. Its sides are lit from end to end: that is where to hit it. ----
  const ACID = [0.42, 1.0, 0.04];
  function threadHead() {
    const k = Kit(61), T = tools(k);
    T.blade([[44, 0, 0.25, 0, 1.2], [27, 0, 3.6, -4, 6.4], [13, 0, 7, -6, 10]], [PALE, PLATE], 0.85);
    T.hull([[15, 7.6, 4.2, -6, 1, 9.4], [6, 11.6, 6.4, -7, 1, 11], [-7, 11, 6, -7, 1, 10], [-14, 7, 4, -5, 0, 7]], GUN, 0.6);
    k.mirror(s => {
      k.slab(T.flip([[13, 1.2], [8, 6.6], [-5, 6.4], [-11, 1.2]], s), 8, 13, PLATE, 0.5, 1.6);
      T.blade([[13, 8.6 * s, 1.5, -3, 6], [4, 13.8 * s, 2.3, -4, 7], [-10, 13 * s, 1.6, -3, 5]], ACID, 2); // lit ribs
      T.blade([[15.5, 9.4 * s, 1.2, 3, 8.6], [4, 13 * s, 1.5, 4, 9.6], [-9, 12 * s, 1, 3, 7.6]], BLACK, 0.7);
      k.box(7.5, 11, s * 4.6 - 0.9, s * 4.6 + 0.9, 11, 13.6, ACID, 2, 0.2);
    });
    T.blade([[12, 0, 0.9, 9, 14.6], [-10, 0, 1.4, 8, 14.6]], STEEL, 0.8);
    return k.done();
  }
  function threadSeg() { // nose along +x, about 22 long; the string gets thinner toward the tail (drawn smaller)
    const k = Kit(67), T = tools(k);
    k.tube([[-13, 3, 3, 1], [13, 3, 3, 1]], IRON, 0.6, { n: 8 }); // the spine
    T.hull([[9.6, 6, 3.4, -5, 1, 7], [4, 9.6, 5.4, -6, 1, 9.4], [-5, 8.8, 5, -6, 1, 8.8], [-9.6, 5.2, 3, -5, 0, 6]], GUN, 0.6);
    k.slab([[6.6, 0], [3, -4.4], [-5, -4], [-7.4, 0], [-5, 4], [3, 4.4]], 7.6, 11.2, PLATE, 0.5, 1.4);
    k.mirror(s => {
      T.blade([[7, 7.6 * s, 1.4, -3, 5], [0, 11.8 * s, 2.1, -4, 6.4], [-9.4, 14.4 * s, 0.5, -2, 3]], ACID, 2);
      T.blade([[7.6, 7.2 * s, 1.1, 3, 8], [0, 10.4 * s, 1.3, 3, 8.8], [-7.4, 12 * s, 0.5, 2, 5]], BLACK, 0.7);
    });
    k.turn(-1, 0, [[10.8, 1.9], [12.4, 1.6]], 6, STEEL, 0.8);
    return k.done();
  }

  // ---- Drum: a solid steel ball with one painted band. It rolls, so it has no top or bottom. ----
  const SAFETY = [1, 0.62, 0.03], SEAL = [1, 0.55, 0.10], ICE = [0.42, 0.74, 1];
  function drum() {
    const k = Kit(71), R = 40, N = 28;
    const band = (a0, a1, r, color, g) => { const lv = [], n = Math.max(2, Math.round((a1 - a0) / 9)); for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * DEG; lv.push([Math.sin(a) * r, Math.max(0.02, Math.cos(a) * r)]); } k.turn(0, 0, lv, N, color, g, { crease: 40, vary: 0 }); };
    const BRIGHT = [0.56, 0.575, 0.60], DULL = [0.33, 0.34, 0.36];
    for (const s of [-1, 1]) {
      const b = (a, c, r, col, g) => s > 0 ? band(a, c, r, col, g) : band(-c, -a, r, col, g);
      b(11, 15, R - 1.6, BLACK, 0.4); b(15, 48, R, BRIGHT, 0.82); b(48, 52, R - 1.4, BLACK, 0.4); b(52, 74, R, DULL, 0.75); b(74, 90, R - 2.2, IRON, 0.6);
      for (let i = 0; i < 6; i++) { const a = (i + (s > 0 ? 0 : 0.5)) / 6 * TAU, q = 63 * DEG; k.ball(Math.cos(a) * Math.cos(q) * R, Math.sin(a) * Math.cos(q) * R, s * Math.sin(q) * R, 3.4, 1, STEEL, 0.9, 8); } // rivets
      for (let i = 0; i < 3; i++) { const a = (i + (s > 0 ? 0.2 : 0.7)) / 3 * TAU, q = 31 * DEG; k.ball(Math.cos(a) * Math.cos(q) * (R - 1), Math.sin(a) * Math.cos(q) * (R - 1), s * Math.sin(q) * (R - 1), 5, 1, GUN, 0.6, 10); }
    }
    band(-11, 11, R + 0.8, SAFETY, 0.35);
    for (let i = 0; i < 8; i++) k.at(0, 0, i / 8 * TAU, () => { k.box(R - 3, R + 1.7, -3.6, 3.6, -6.4, 6.4, BLACK, 0.35, 0.4); }); // blocks across the band: they show it turning
    return k.done({ plain: true });
  }

  // ---- Vault: six wedge plates locked round a hub, on a hexagonal slab. Split: the plates have jumped and light comes out. ----
  function vaultShape(split) {
    const k = Kit(73), rnd = (i, q) => { const v = Math.sin(i * 91.7 + q * 47.3) * 9301.7; return v - Math.floor(v); };
    k.slab(k.ngon(6, 60, 0), -20, -4, IRON, 0.45, 3);
    k.slab(k.ngon(6, 55, 0), -5, 3, split ? [1, 0.48, 0.07] : BLACK, split ? 1.9 : 0.4, 1);
    for (let i = 0; i < 6; i++) {
      const j = split ? 1 : 0, out = 2 + j * (3 + 6 * rnd(i, 1)), tw = j * (rnd(i, 2) - 0.5) * 0.26, lift = j * 5 * rnd(i, 3); if (split && i === 2) continue; // one plate is gone
      const A = (i + 0.5) / 6 * TAU; k.at(Math.cos(A) * out, Math.sin(A) * out, A + tw, () => {
        const O = [[23, -12.2], [47.5, -26], [47.5, 26], [23, 12.2]]; // a wedge; its outer edge lies along one side of the hexagon
        k.slab(O, 0, 15, GUN, 0.55, 2.4);
        k.slab(k.inset(O, 3.2), 14, 21, i % 2 ? PLATE : [0.235, 0.24, 0.26], 0.6, 1.8);
        k.slab([[40.4, -17.5], [44.4, -19.6], [44.4, 19.6], [40.4, 17.5]], 20, 22.6, SAFETY, 0.35, 0.5); // the painted rim
        for (const s of [-1, 1]) k.turn(36, s * 13.5, [[20, 2.8], [23.4, 2.8], [24, 2.2]], 6, STEEL, 0.85);
        k.box(26.5, 35, -2.7, 2.7, 20, 25, STEEL, 0.75, 1); // a locking bar reaches in under the hub
      }, lift);
    }
    if (!split) { k.turn(0, 0, [[0, 22], [17, 22], [20, 19]], 12, SEAL, 1.9); } // the light between the plates and the hub
    k.at(split ? 4 : 0, split ? -3 : 0, split ? 0.3 : 0, () => {
      k.turn(0, 0, [[12, 19.5], [27, 19.5], [30, 16.5]], 12, IRON, 0.6);
      k.turn(0, 0, [[29, 13], [33, 12], [34, 10]], 12, STEEL, 0.8);
      for (let i = 0; i < 3; i++) k.at(0, 0, i / 3 * TAU + 0.3, () => { k.slab([[3, -2.2], [16.5, -3], [16.5, 3], [3, 2.2]], 30, 36, GUN, 0.7, 1); });
      k.turn(0, 0, [[33, 5], [38, 4.4], [39, 3]], 10, SEAL, 2);
    });
    for (let i = 0; i < 6; i++) k.at(0, 0, i / 6 * TAU, () => { k.box(51, 59, -4.6, 4.6, -16, 6 + (split ? 0 : 6), OXIDE, 0.4, 1.4); }); // corner posts
    if (split) for (let i = 0; i < 9; i++) { const a = rnd(i, 5) * 0.8 + 2.2, q = 26 + 20 * rnd(i, 6); k.ball(Math.cos(a) * q, Math.sin(a) * q, 4 + 3 * rnd(i, 7), 5 + 4 * rnd(i, 8), 0.8, [1, 0.62, 0.12], 0.8, 7); } // the ore, seen where the plate was
    return k.done({ reach: 1.6 });
  }
  const vault = () => vaultShape(false), vaultSplit = () => vaultShape(true);

  // ---- Bollard: a blunt iron post, all mass, with the emitter sunk in its head. ----
  function bollard() {
    const k = Kit(79), ROT = DEG * 22.5;
    k.slab(k.ngon(8, 42, ROT), -20, -9, IRON, 0.45, 3);
    for (let i = 0; i < 4; i++) k.at(0, 0, i / 4 * TAU, () => { // buttresses
      k.slab([[14, -8.5], [38, -11], [42.5, -6.5], [42.5, 6.5], [38, 11], [14, 8.5]], -12, 4, GUN, 0.55, 2.6);
      k.slab([[27, -5], [37, -6.4], [37, 6.4], [27, 5]], 3, 6.4, STEEL, 0.7, 1);
      k.turn(33, 0, [[5, 2.8], [9, 2.8], [9.6, 2]], 6, PALE, 0.8);
    });
    for (let i = 0; i < 4; i++) k.at(0, 0, (i + 0.5) / 4 * TAU, () => { k.slab([[22, -6], [33, -7.5], [33, 7.5], [22, 6]], -10, -3, OXIDE, 0.4, 1.4); k.box(25, 30, -4, 4, -4, -1.6, BLACK, 0.4, 0.4); });
    k.turn(0, 0, [[-9, 31], [10, 29], [14, 25.5]], 16, PLATE, 0.6);
    k.turn(0, 0, [[12, 26.8], [16, 26.8], [17, 25.4]], 16, BLACK, 0.5);
    k.turn(0, 0, [[14, 25.6], [27, 23.4], [31, 19]], 16, GUN, 0.65);
    for (let i = 0; i < 8; i++) k.at(0, 0, i / 8 * TAU + ROT, () => { k.box(17, 25.2, -2.2, 2.2, 15, 28.6, STEEL, 0.75, 0.8); }); // ribs up the head
    k.turn(0, 0, [[29, 15.6], [32.4, 15], [32.6, 13.6]], 16, ICE, 2); // the emitter: a ring of light round a dark eye
    k.turn(0, 0, [[30, 10.8], [35, 10], [37, 7]], 12, IRON, 0.7);
    k.turn(0, 0, [[36, 4.4], [39.4, 3.8], [40.2, 2.4]], 10, ICE, 2);
    k.ringSeam(0, 0, 36, 32, 1, 1.6);
    return k.done({ reach: 1.5 });
  }

  // ---- Cairn: the thing inside the heap. An old iron core in three lobes with a light in each split. ----
  const EMBER = [1, 0.40, 0.10];
  function cairnCore() {
    const k = Kit(83), T = tools(k), OLD = [0.075, 0.068, 0.062], WORN = [0.30, 0.27, 0.23];
    k.turn(0, 0, [[-26, 20], [-14, 31], [-2, 33], [6, 30]], 18, IRON, 0.45);
    k.turn(0, 0, [[4, 25], [9, 24], [10, 20]], 18, BLACK, 0.5);
    for (let i = 0; i < 3; i++) k.at(0, 0, (i + 0.5) / 3 * TAU, () => { // a lobe: a thick shell plate, two worn steps on it, and a hook to hold rock
      const O = [[6, -7], [20, -21], [33, -20], [39, -9], [39, 9], [33, 20], [20, 21], [6, 7]];
      k.slab(O, -14, 12, OLD, 0.4, 4);
      k.slab(k.inset(O, 5), 11, 18, GUN, 0.5, 2.6);
      k.slab([[17, -9], [30, -10.5], [32, 0], [30, 10.5], [17, 9]], 17, 21.4, WORN, 0.55, 1.6);
      k.mirror(s => {
        T.blade([[33, 13 * s, 3.4, -4, 9], [42, 17 * s, 3.2, -3, 8], [48, 12 * s, 0.5, -1, 3]], STEEL, 0.6);
        k.turn(25, 14 * s, [[17, 2.6], [20.6, 2.6], [21.2, 1.8]], 6, STEEL, 0.75);
      });
      k.box(20, 29, -1.6, 1.6, 20.6, 23.4, OXIDE, 0.4, 0.6);
    });
    k.turn(0, 0, [[8, 11.5], [20, 10.4], [23, 7.4]], 12, IRON, 0.6);
    k.turn(0, 0, [[22, 4.6], [25.6, 4], [26.4, 2.4]], 10, STEEL, 0.8);
    return k.done({ reach: 1.5 });
  }
  function cairnSeam() { // one split, along +x: molten light between two lips. Drawn three times, each with its own strength.
    const k = Kit(89);
    k.slab([[9, -2.4], [21, -4.4], [35, -5.4], [38, 0], [35, 5.4], [21, 4.4], [9, 2.4]], 4, 13.4, EMBER, 1.95, 1.2);
    k.slab([[12, -0.9], [34, -1.7], [36, 0], [34, 1.7], [12, 0.9]], 13, 15.6, [1, 0.78, 0.42], 2, 0.4);
    k.mirror(s => { k.slab([[10, s * 3], [22, s * 5.2], [36, s * 6.2], [36, s * 8.2], [22, s * 7], [10, s * 4.8]], 6, 16, IRON, 0.55, 0.8); });
    return k.done({ plain: true });
  }

  // ---- Scrambler: a machine built like an octopus. A soft-looking mantle behind, a lens in front, eight jointed arms. ----
  const LURE = [0.10, 0.85, 0.80], HIDE = [0.20, 0.075, 0.085], HIDE2 = [0.30, 0.12, 0.10];
  function scramBody() { // the lens looks along +x; it swims mantle first, along -x
    const k = Kit(97), T = tools(k);
    T.hull([[14, 8, 4, -6, 1, 7], [6, 14, 8, -9, 1, 12], [-6, 18, 11, -11, 1, 17], [-18, 26, 16, -13, 1, 22], [-32, 29, 18, -13, 1, 24], [-46, 24, 14, -11, 1, 19], [-56, 13, 7, -7, 1, 11]], HIDE, 0.55);
    for (let i = 0; i < 5; i++) { const x = -5 - i * 10.4, w = [14, 21, 25, 23.5, 16][i], z = [13, 17.5, 20, 17, 11.5][i]; k.slab([[x + 5, -w * 0.5], [x + 1.6, -w * 0.86], [x - 4, -w], [x - 6.4, -w * 0.5], [x - 5, 0], [x - 6.4, w * 0.5], [x - 4, w], [x + 1.6, w * 0.86], [x + 5, w * 0.5], [x + 7, 0]], z - 8, z + 4, i % 2 ? HIDE : HIDE2, 0.55, 3); k.box(x - 1.5, x + 2, -3, 3, z + 3, z + 5.4, GUN, 0.6, 0.8); } // the mantle's plates, overlapping, with a spine
    k.mirror(s => {
      k.turn(4, 11.6 * s, [[2, 6.4], [13, 6], [15, 4.4]], 12, IRON, 0.7); // the eyes, one each side
      k.turn(4.6, 12.2 * s, [[14, 3.6], [17.4, 3], [18.4, 1.6]], 10, LURE, 2);
      T.blade([[-24, 26 * s, 3, -6, 5], [-40, 35 * s, 2.6, -5, 4], [-56, 27 * s, 0.6, -3, 2]], OXIDE, 0.45); // fins
      k.turn(-20, 13.5 * s, [[15, 3.4], [23.5, 3], [24.6, 1.6]], 8, LURE, 1.9); k.turn(-33, 11 * s, [[15, 2.8], [25.5, 2.4], [26.4, 1.2]], 8, LURE, 1.9); // spots that glow in its hide
      k.tube([[-60, 4, 4, 0], [-48, 5.6, 5.6, 0]], IRON, 0.6, { y: 8 * s, n: 10 }); // jets
    });
    k.tube([[12, 7.6, 7.6, 2], [20, 7, 7, 2], [24, 7.8, 7.8, 2], [26, 6.2, 6.2, 2]], GUN, 0.7, { n: 14 }); // the mouth it burns through
    k.tube([[25, 5.2, 5.2, 2], [27.4, 4.2, 4.2, 2]], [1, 0.30, 0.42], 2, { n: 12 });
    k.turn(0, 0, [[-10, 16], [-4, 18], [0, 15]], 16, IRON, 0.5); // the ring the arms hang from
    return k.done({ reach: 1.4 });
  }
  function scramSeg() { // one joint of an arm, 18 long from its root at 0 to the next at +18. It narrows by a fifth, so that a chain of them, each a fifth smaller, is one long taper
    const k = Kit(101), T = tools(k);
    k.tube([[-1.5, 5, 4, 0], [18, 4.2, 3.4, 0]], IRON, 0.6, { n: 8 });
    T.hull([[17.5, 4.8, 3, -4, 0.6, 5], [9, 6.6, 4, -5, 0.6, 7], [0.5, 6.2, 3.8, -5, 0.6, 6.6]], HIDE, 0.55);
    k.slab([[14.5, -2.4], [14.5, 2.4], [3, 3.4], [3, -3.4]], 6, 8.6, HIDE2, 0.55, 1);
    k.turn(8.6, 0, [[8, 1.9], [9.6, 1.6]], 8, LURE, 1.9); // one light a joint
    k.turn(0, 0, [[-5, 5.4], [5.4, 5.4], [6.6, 4]], 10, GUN, 0.7);
    return k.done({ plain: true });
  }
  function scramTip() { // the hand: three hooked fingers
    const k = Kit(103), T = tools(k);
    k.turn(0, 0, [[-3, 3.6], [3.8, 3.6], [4.6, 2.6]], 8, STEEL, 0.7);
    T.blade([[0, 0, 2.6, -2, 4], [8, 0, 2, -2, 4], [17, 0, 0.3, -3, 1]], PLATE, 0.65);
    k.mirror(s => { T.blade([[1, 1.6 * s, 1.8, -2, 3], [7, 5.6 * s, 1.7, -2, 3], [14, 4.4 * s, 0.3, -3, 0]], STEEL, 0.65); });
    return k.done({ plain: true });
  }

  // ---- Pickups for the third button ----
  function backdraft() { // an engine bell in a dark collar, with a turquoise throat
    const k = Kit(107), TEAL = [0.05, 0.78, 0.62];
    k.tube([[-12, 4.6, 4.6, 0], [-9, 5.6, 5.6, 0], [-3, 5.6, 5.6, 0], [-1, 3.6, 3.6, 0]], GUN, 0.7, { n: 12 });
    k.tube([[-1, 3.6, 3.6, 0], [4, 5.4, 5.4, 0], [9, 7.6, 7.6, 0], [13, 8.8, 8.8, 0]], STEEL, 0.85, { n: 14 });
    k.tube([[2.4, 5.2, 5.2, 0], [4.2, 5.9, 5.9, 0]], TEAL, 2.9, { n: 14 }); k.tube([[8.2, 7.6, 7.6, 0], [10, 8.4, 8.4, 0]], TEAL, 2.9, { n: 14 });
    k.tube([[11.6, 7.6, 7.6, 0], [13.6, 7.2, 7.2, 0]], TEAL, 2.9, { n: 14 });
    for (let i = 0; i < 4; i++) k.at(0, 0, 0, () => { const a = i / 4 * TAU, y = Math.cos(a) * 5.8; k.box(-10.5, -4, y - 1, y + 1, Math.sin(a) * 5.8 - 1, Math.sin(a) * 5.8 + 1, COPPER, 0.8, 0.3); });
    return k.done({ plain: true });
  }
  function sledge() { // a solid block of a hammer head with white faces
    const k = Kit(109), WHITE = [0.95, 0.97, 1];
    k.box(-6, 6, -8.6, 8.6, -5.4, 5.4, IRON, 0.75, 1.6);
    k.mirror(s => { k.box(-7.2, 7.2, s * 10.4 - 2.4, s * 10.4 + 2.4, -6.6, 6.6, STEEL, 0.85, 1.2); k.box(-5.4, 5.4, s * 12.9 - 0.7, s * 12.9 + 0.7, -5, 5, WHITE, 2.9, 0.4); });
    k.box(-7, 7, -2.2, 2.2, -6.2, 6.2, WHITE, 2.7, 0.5);
    k.tube([[-14, 2.2, 2.2, 0], [-6, 2.4, 2.4, 0]], GUN, 0.7, { n: 8 });
    return k.done({ plain: true });
  }

  // ---- Stiller: a squat buoy. A wide low skirt that stands still, and a vane head that turns. ----
  const FOG = [0.62, 0.72, 0.92];
  function stillBase() {
    const k = Kit(101);
    k.turn(0, 0, [[-18, 22], [-12, 31], [-4, 33.5], [1, 31], [4, 25]], 24, GUN, 0.5);
    k.turn(0, 0, [[3, 26], [6, 25], [7, 21]], 24, BLACK, 0.5);
    for (let i = 0; i < 6; i++) k.at(0, 0, i / 6 * TAU, () => { // heavy lead weights round the skirt
      k.slab([[22, -7], [33, -8.5], [38, -5], [38, 5], [33, 8.5], [22, 7]], -12, 2.4, IRON, 0.45, 2.6);
      k.slab([[25, -4.4], [33.5, -5], [33.5, 5], [25, 4.4]], 2, 4.4, PLATE, 0.6, 1);
    });
    for (let i = 0; i < 6; i++) k.at(0, 0, (i + 0.5) / 6 * TAU, () => { k.box(26.5, 31.5, -2, 2, 0.6, 3.6, FOG, 1.9, 0.6); });
    k.ringSeam(0, 0, 28.6, 32, 0.8, 1.2);
    return k.done({ reach: 1.5 });
  }
  function stillVane() { // four broad paddles that hold the space round it down, on a turning head
    const k = Kit(103);
    k.turn(0, 0, [[2, 15], [7, 16], [12, 14.5], [14, 11]], 20, PLATE, 0.6);
    for (let i = 0; i < 4; i++) k.at(0, 0, i / 4 * TAU, () => {
      k.slab([[10, -3.4], [19, -7.6], [27.5, -7], [29.5, -3], [27.5, 2.4], [18, 3.6], [10, 3.2]], 6.4, 10.6, STEEL, 0.65, 1.4);
      k.slab([[18, -5.4], [26.4, -4.8], [27, -2.8], [18, -3]], 10.4, 11.6, FOG, 1.8, 0.4);
    });
    k.turn(0, 0, [[13, 9.4], [17, 8.6], [18, 7]], 16, BLACK, 0.6);
    k.turn(0, 0, [[17, 5.6], [20.4, 4.6], [21.4, 2.4]], 14, FOG, 2);
    return k.done({ reach: 1.4 });
  }

  // ---- Limpet: a low jointed carapace, like a wood louse made of boiler plate, with two hooks in front ----
  const SHELL = [0.115, 0.048, 0.036], SHELL2 = [0.24, 0.095, 0.062], GUM = [1, 0.30, 0.16];
  function limpBody() { // the head is along +x: that is the side that bites
    const k = Kit(107);
    k.slab([[-13, -5], [-9, -9.5], [2, -11.5], [9, -8], [11, 0], [9, 8], [2, 11.5], [-9, 9.5], [-13, 5]], -5, 0.5, IRON, 0.45, 1.4); // the foot
    const W = [[-15, 5.4, 2.2], [-9.5, 8.6, 4.4], [-3.5, 11, 6.2], [3, 10.6, 7.4]]; // plates that lap over each other, tail to head
    for (const [x, w, z] of W) k.slab([[x - 2, -w * 0.62], [x + 1, -w], [x + 6.4, -w * 0.96], [x + 8, -w * 0.4], [x + 8, w * 0.4], [x + 6.4, w * 0.96], [x + 1, w], [x - 2, w * 0.62]], z - 5, z, SHELL2, 0.6, 1.8);
    for (const [x, w, z] of W) k.slab([[x + 5.6, -w * 0.8], [x + 7, -w * 0.4], [x + 7, w * 0.4], [x + 5.6, w * 0.8], [x + 4.6, 0]], z - 1, z + 0.5, SHELL, 0.4, 0.3);
    k.slab([[-14, -1.3], [2, -1.9], [9, -1], [9, 1], [2, 1.9], [-14, 1.3]], 2, 9, SHELL, 0.55, 1); // the keel
    k.turn(4.5, 0, [[7, 3.4], [10, 2.8], [10.7, 1.4]], 10, GUM, 2);
    k.mirror(s => {
      k.slab([[8, 3 * s], [13, 5.4 * s], [19, 6.4 * s], [22, 2.2 * s], [17.5, 3.6 * s], [12, 1.8 * s]], -3, 2.4, STEEL, 0.7, 0.9);
      k.turn(9.8, 5.2 * s, [[2, 1.7], [4.6, 1.3], [5, 0.6]], 8, GUM, 1.9);
      for (let i = 0; i < 3; i++) k.slab([[-8 + i * 6, 8 * s], [-10 + i * 6, 15.5 * s], [-7.6 + i * 6, 15 * s], [-5 + i * 6, 8 * s]], -4, -0.6, STEEL, 0.55, 0.5);
    });
    return k.done({ reach: 1.2 });
  }
  function limpLeg() { // one jointed tail leg, root at 0, tip along +x
    const k = Kit(109);
    k.tube([[0, 1.9, 1.9, 0], [6, 1.5, 1.5, 0.6], [12, 1.1, 1.1, 0], [18, 0.4, 0.4, -0.6]], SHELL, 0.5, { n: 7 });
    k.turn(6, 0, [[-1.4, 2], [2.2, 2], [2.8, 1.2]], 8, SHELL2, 0.5);
    return k.done({ reach: 1 });
  }

  // ---- The Reef's crust: a clump of lumps and shards growing out along +x from the wall. Three metals. ----
  function crust(seed, body, dark, lit, sharp) {
    const k = Kit(seed); let q = seed; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; for (let i = 0; i < 5; i++) r();
    for (let i = 0; i < (sharp ? 20 : 24); i++) { // most of it is dark lumps bedded in the rock, and only a few faces shine
      const deep = r(), y = (r() - 0.5) * 66, x = 4 - 30 * deep * deep + (r() - 0.5) * 6, s = 2.6 + 6.8 * r() ** 1.8 * (1 - 0.4 * deep), col = r() < 0.45 ? dark : body, tilt = (r() - 0.5) * (sharp ? 1.5 : 6.2);
      k.at(x, y, tilt, () => {
        if (sharp) { const l = s * (1.6 + 1.3 * r()), w = s * 0.42; k.slab([[-5, -w], [l * 0.62, -w * 0.85], [l + 2, -w * 0.1], [l * 0.7, w * 0.8], [-5, w]], -8, 2 + 5 * r(), col, 0.9, w * 0.9); if (i % 5 === 0) k.slab([[0, -w * 0.3], [l * 0.7, -w * 0.2], [l, 0], [0, w * 0.3]], 3, 7.6, lit, 1.8, 0.3); }
        else { const n = 5 + Math.floor(r() * 3), O = []; for (let j = 0; j < n; j++) { const a = j / n * TAU, l = s * (0.75 + 0.5 * r()); O.push([Math.cos(a) * l * 1.25, Math.sin(a) * l * 0.85]); } k.slab(O, -8, 1.5 + 5 * r(), col, 0.85, s * 0.42); if (i % 6 === 0) k.slab(k.inset(O, s * 0.55), 4, 7.4, lit, 1.7, 0.3); }
      });
    }
    return k.done({ plain: true });
  }
  const crustGold = () => crust(211, [0.80, 0.47, 0.07], [0.30, 0.17, 0.05], [1, 0.76, 0.26], false);
  const crustCrys = () => crust(223, [0.08, 0.50, 0.44], [0.03, 0.17, 0.17], [0.35, 1, 0.9], true);
  const crustRust = () => crust(227, [0.58, 0.18, 0.05], [0.22, 0.07, 0.03], [1, 0.46, 0.16], true);

  // ---- The Dredger: a wheel excavator the size of a street, in two mirrored halves that can slide apart.
  //      Each half is a stern, two middle sections with a side bay, and a prow with one jaw. s: which side. ----
  const RUST = [0.33, 0.115, 0.045], RUST2 = [0.20, 0.075, 0.035], TAR = [0.034, 0.035, 0.04], LAMP = [1, 0.62, 0.22], FURN = [1, 0.22, 0.06], REACT = [0.30, 1, 0.74];
  const sideOf = (k, s) => ({ // everything is written for the +y half and turned over for the other
    slab: (O, ...a) => k.slab(O.map(p => [p[0], p[1] * s]), ...a),
    box: (x0, x1, y0, y1, ...a) => s > 0 ? k.box(x0, x1, y0, y1, ...a) : k.box(x0, x1, -y1, -y0, ...a),
    turn: (x, y, ...a) => k.turn(x, y * s, ...a), pipe: (st, y, c, g, n) => k.tube(st, c, g, { y: y * s, n: n || 8 }), seam: (p, w, d) => k.seam(p.map(q => [q[0], q[1] * s]), w, d),
  });
  function trenchWall(H, x0, x1) { // the inner face: rails, clamps and lamps that show when the halves part
    H.box(x0, x1, 2, 9, -30, 6, TAR, 0.5, 1); for (let x = x0 + 12; x < x1 - 8; x += 24) { H.box(x, x + 9, 1, 8, -24, 11, GUN, 0.6, 1.2); H.box(x + 13, x + 18, 1.6, 6, 4, 8, REACT, 1.7, 0.6); }
  }
  function dredgeMid(s) {
    const k = Kit(s > 0 ? 131 : 133), H = sideOf(k, s), r = (() => { let q = 77; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
    H.slab([[-81, 4], [81, 4], [81, 78], [74, 84], [-74, 84], [-81, 78]], -34, 6, TAR, 0.45, 3);
    trenchWall(H, -80, 80);
    H.slab([[-79, 12], [-30, 12], [-26, 16], [-26, 46], [-79, 46]], 4, 17, GUN, 0.55, 2.4); H.slab([[79, 12], [30, 12], [26, 16], [26, 46], [79, 46]], 4, 17, RUST2, 0.5, 2.4); // deck plates, with a gap over the bay's track
    H.slab([[-76, 17], [-38, 17], [-38, 40], [-76, 40]], 16, 21, RUST, 0.42, 1.4); H.slab([[34, 18], [72, 18], [72, 30], [34, 30]], 16, 20, PLATE, 0.6, 1.2);
    for (let i = 0; i < 5; i++) H.box(36 + i * 7.6, 40 + i * 7.6, 33, 43, 14, 20, IRON, 0.6, 0.8); // a radiator
    H.box(-25, 25, 10, 88, -8, 8, TAR, 0.4, 1.6); // the bay's throat
    for (const x of [-25, 21]) H.box(x, x + 4, 10, 90, 4, 15, STEEL, 0.65, 1.2);
    for (let i = 0; i < 4; i++) H.box(-19, 19, 20 + i * 15, 24 + i * 15, 7, 9.6, GUN, 0.5, 0.6);
    H.box(-19, 19, 78, 87, 6, 10, [0.42, 0.25, 0.08], 2.9, 1); H.box(-14, 14, 66, 70, 7.6, 10, [0.42, 0.25, 0.08], 2.9, 0.6); // the lamp that warns: channel B
    for (const x of [-79, 29]) { H.slab([[x, 50], [x + 50, 50], [x + 50, 76], [x + 44, 84], [x + 6, 84], [x, 76]], -4, 12, RUST, 0.45, 3); for (let i = 0; i < 3; i++) H.box(x + 5 + i * 15, x + 15 + i * 15, 55, 74, 11, 14.4, i % 2 ? RUST2 : GUN, 0.5, 1); }
    H.pipe([[-80, 3.4, 3.4, 20], [-30, 3.4, 3.4, 20], [-22, 3, 3, 14], [22, 3, 3, 14], [30, 3.4, 3.4, 20], [80, 3.4, 3.4, 20]], 47.5, COPPER, 0.65); H.pipe([[-80, 2, 2, 18], [80, 2, 2, 18]], 53, STEEL, 0.6, 6);
    for (let i = 0; i < 5; i++) H.box(-76 + i * 36, -72 + i * 36, 81, 86, 2, 9, LAMP, 1.5, 0.6);
    for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 140; if (Math.abs(x) > 34) H.turn(x, 14 + r() * 26, [[14, 2.6], [22 + r() * 4, 2.2], [24 + r() * 4, 1.2]], 7, STEEL, 0.7); }
    H.seam([[-81, 48], [81, 48]], 1.2, 2); H.seam([[-54, 50], [-54, 84]], 1, 1.6); H.seam([[54, 50], [54, 84]], 1, 1.6);
    return k.done({ reach: 2 });
  }
  function dredgeStern(s) {
    const k = Kit(s > 0 ? 137 : 139), H = sideOf(k, s);
    H.slab([[-336, 4], [-160, 4], [-160, 82], [-172, 91], [-300, 97], [-336, 91]], -36, 8, TAR, 0.45, 4);
    trenchWall(H, -334, -162);
    H.slab([[-322, 14], [-176, 14], [-170, 20], [-170, 50], [-322, 50]], 6, 24, GUN, 0.55, 3); // the engine house
    H.slab([[-312, 20], [-230, 20], [-226, 24], [-226, 44], [-312, 44]], 22, 31, IRON, 0.5, 2.4);
    for (let i = 0; i < 6; i++) H.box(-306 + i * 13, -299 + i * 13, 22, 42, 30, 34, i % 2 ? STEEL : GUN, 0.65, 0.8); // cooling fins
    for (let i = 0; i < 5; i++) H.box(-303 + i * 13, -301 + i * 13, 24, 40, 29.6, 31.8, [0.5, 0.11, 0.03], 2.8, 0.2); // a glow between them, while an engine runs
    H.slab([[-216, 20], [-180, 20], [-180, 46], [-216, 46]], 22, 40, PLATE, 0.6, 3); // the bridge, with its windows
    H.box(-183, -179.4, 23, 43, 31, 36, LAMP, 1.8, 0.3); H.box(-212, -186, 42.4, 46.6, 31, 36, LAMP, 1.6, 0.3); H.box(-210, -190, 26, 38, 39, 45, GUN, 0.6, 1.4); H.turn(-200, 32, [[44, 1.4], [58, 0.8]], 6, STEEL, 0.7);
    H.slab([[-332, 54], [-172, 54], [-172, 84], [-296, 91], [-332, 86]], 0, 15, RUST, 0.45, 3.4);
    for (let i = 0; i < 6; i++) H.slab([[-324 + i * 25, 58], [-306 + i * 25, 58], [-306 + i * 25, 82], [-324 + i * 25, 82]], 14, 17.6, i % 3 === 1 ? RUST2 : i % 3 ? RUST : GUN, 0.5, 1.2);
    for (const y of [26, 73]) { H.box(-340, -300, y - 12, y + 12, -20, 19, IRON, 0.5, 3); H.box(-336, -304, y - 5, y + 5, 18, 23, STEEL, 0.65, 1.4); } // where the engines hang
    H.pipe([[-300, 4, 4, 18], [-240, 4, 4, 18], [-160, 3.6, 3.6, 19]], 51, COPPER, 0.65);
    for (let i = 0; i < 5; i++) H.box(-318 + i * 32, -313 + i * 32, 88, 94, 0, 8, LAMP, 1.5, 0.6);
    H.seam([[-336, 52], [-160, 52]], 1.4, 2); H.seam([[-250, 54], [-250, 95]], 1, 1.6);
    return k.done({ reach: 2 });
  }
  function dredgeProw(s) { // its jaw reaches past the drum that grinds what goes in
    const k = Kit(s > 0 ? 141 : 143), H = sideOf(k, s);
    H.slab([[160, 4], [292, 4], [298, 44], [298, 96], [268, 98], [172, 92], [160, 84]], -36, 8, TAR, 0.45, 4);
    trenchWall(H, 162, 284);
    H.slab([[168, 14], [262, 14], [280, 26], [282, 44], [168, 48]], 6, 22, GUN, 0.55, 3);
    H.slab([[176, 18], [240, 18], [250, 30], [240, 43], [176, 43]], 20, 28, RUST2, 0.45, 2.4); H.turn(208, 30.5, [[26, 11], [31, 10], [33, 6.5]], 14, IRON, 0.6); H.turn(208, 30.5, [[32, 5], [35, 4], [36, 2]], 10, [0.5, 0.11, 0.03], 2.8);
    for (let i = 0; i < 4; i++) H.box(224 + i * 6.6, 227 + i * 6.6, 20, 41, 26, 30, STEEL, 0.6, 0.5);
    H.slab([[166, 52], [292, 48], [300, 60], [300, 92], [268, 95], [174, 88], [166, 82]], 0, 18, RUST, 0.45, 4);
    H.slab([[262, 46], [306, 44], [342, 51], [354, 64], [330, 90], [268, 96]], -26, 26, RUST, 0.5, 6); // the jaw
    H.slab([[276, 54], [320, 53], [338, 62], [322, 80], [278, 84]], 24, 31, GUN, 0.55, 2.6);
    for (let i = 0; i < 4; i++) H.slab([[280 + i * 12, 55], [286 + i * 12, 55], [280 + i * 12, 82], [274 + i * 12, 82]], 30, 32.6, i % 2 ? [0.62, 0.40, 0.05] : TAR, 0.45, 0.5); // warning stripes
    for (let i = 0; i < 5; i++) { const x = 296 + i * 11.5, y = 45 + i * 3.4; H.slab([[x - 5, y + 4], [x + 5, y + 6], [x + 1.5, y - 13 + i * 1.2]], -12, 14, STEEL, 0.75, 2.4); } // teeth along the inside
    H.slab([[336, 60], [352, 56], [368, 66], [350, 76], [336, 74]], -14, 12, STEEL, 0.7, 3); // and one great tooth in front
    H.box(284, 292, 6, 40, -20, 10, [0.6, 0.13, 0.03], 2.9, 1); // the furnace behind the drum
    for (let i = 0; i < 4; i++) H.box(178 + i * 26, 183 + i * 26, 88 + i, 94 + i, 0, 8, LAMP, 1.5, 0.6);
    H.pipe([[162, 3.4, 3.4, 20], [230, 3.4, 3.4, 20], [268, 3, 3, 16]], 47.5, COPPER, 0.65); H.seam([[160, 50], [296, 46]], 1.4, 2); H.seam([[232, 50], [232, 95]], 1, 1.6);
    return k.done({ reach: 2 });
  }
  function dredgeDrum() { // lies across the mouth and rolls: along x here
    const k = Kit(149); k.tube([[-23, 9, 9, 0], [-21, 13, 13, 0], [21, 13, 13, 0], [23, 9, 9, 0]], IRON, 0.55, { n: 12 });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + i * 0.5, x = -17 + i * 8.5, c = Math.cos(a), n = Math.sin(a); k.loft([[[x - 3, c * 12 - n * 3, n * 12 + c * 3], [x + 3, c * 12 - n * 3, n * 12 + c * 3], [x + 3, c * 12 + n * 3, n * 12 - c * 3], [x - 3, c * 12 + n * 3, n * 12 - c * 3]], [[x - 0.6, c * 20 - n * 0.6, n * 20 + c * 0.6], [x + 0.6, c * 20 - n * 0.6, n * 20 + c * 0.6], [x + 0.6, c * 20 + n * 0.6, n * 20 - c * 0.6], [x - 0.6, c * 20 + n * 0.6, n * 20 - c * 0.6]]], STEEL, 0.75); }
    return k.done({ plain: true });
  }
  function dredgePod() { // an engine as big as your ship. Channel A: fire. B: its lamps, that go out as it is hurt
    const k = Kit(151);
    k.tube([[-27, 17, 17, 0], [-23, 20, 20, 0], [-12, 19, 19, 0], [-10, 22, 22, 0], [12, 23, 23, 0], [22, 18, 18, 0], [27, 10, 10, 0]], GUN, 0.55, { n: 18 });
    k.tube([[-27.6, 15, 15, 0], [-20, 11, 11, 0]], FURN, 1.95, { n: 16 }); k.tube([[-29, 18.4, 18.4, 0], [-25, 19.6, 19.6, 0]], STEEL, 0.75, { n: 18 });
    for (const x of [-8, 0, 8]) k.tube([[x, 24.2, 24.2, 0], [x + 3.4, 24.2, 24.2, 0]], x ? RUST : IRON, 0.5, { n: 18 });
    for (let i = -1; i <= 1; i++) k.box(-14, 17, i * 9 - 1.6, i * 9 + 1.6, 19 - Math.abs(i) * 3, 27 - Math.abs(i) * 4, i ? STEEL : RUST2, 0.6, 1);
    k.box(-6, 6, -4.4, 4.4, 24, 29, LAMP, 2.9, 1); k.mirror(s => { k.box(-17, -13, 12 * s - 2, 12 * s + 2, 13, 18, LAMP, 2.8, 0.6); });
    return k.done({ reach: 1.6 });
  }
  function dredgeStump() { // what is left of one: a torn mount
    const k = Kit(153); k.tube([[-8, 15, 14, 0], [4, 18, 17, 0], [14, 15, 15, 0]], TAR, 0.35, { n: 11 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, l = 10 + (i * 7 % 5) * 3; k.at(-6, 0, 0, () => k.slab([[0, Math.cos(a) * 15 - 3], [0, Math.cos(a) * 15 + 3], [-l, Math.cos(a) * 17]], Math.sin(a) * 12 - 2, Math.sin(a) * 12 + 2, i % 3 ? IRON : RUST2, 0.4, 0.4)); }
    k.turn(-4, 2, [[12, 6], [15, 5], [16, 2]], 8, [1, 0.3, 0.08], 1.7); return k.done({ reach: 1.4 });
  }
  function dredgeCell() { // a reactor cell in a cage, held out on an arm. The arm runs along -x, back to its wall
    const k = Kit(157); k.box(-62, -14, -5, 5, -12, -3, IRON, 0.55, 1.6); k.box(-60, -16, -1.8, 1.8, -4, 0, COPPER, 0.65, 0.6);
    k.turn(0, 0, [[-14, 15], [-8, 19.6], [-2, 19]], 14, GUN, 0.55); k.ball(0, 0, 1, 13.5, 0.9, REACT, 1.92, 16);
    for (let i = 0; i < 4; i++) k.at(0, 0, i / 4 * TAU + 0.78, () => { k.slab([[7, -2], [19, -3], [21, 0], [19, 3], [7, 2]], -6, 14, STEEL, 0.7, 2.4); }); k.turn(0, 0, [[11, 5.6], [16, 5], [17, 3]], 8, IRON, 0.7);
    return k.done({ reach: 1.4 });
  }
  function dredgeStrut() { const k = Kit(159); k.box(-5, 5, -84, 84, -4, 4, IRON, 0.55, 1.4); k.box(-2, 2, -82, 82, 3, 6, STEEL, 0.65, 0.6); for (const y of [-40, 0, 40]) k.box(-7, 7, y - 6, y + 6, -4, 7, GUN, 0.6, 1.2); return k.done({ plain: true }); }

  // ---- The Outrider: a lancer. Long split prow, wings swept back, six bolted plates that come off one by one. ----
  const BLOOD = [0.30, 0.018, 0.016], COAL = [0.03, 0.03, 0.036], EYE = [1, 0.16, 0.06];
  function rider() { // nose along +x. Channel A: engines. B: the eye
    const k = Kit(163);
    k.tube([[-22, 7, 5, 0], [-14, 9.4, 7, 0], [0, 8.6, 7.4, 0.6], [12, 6, 6, 0.6], [20, 4, 4.4, 0]], COAL, 0.6, { n: 10, p: 3 });
    k.slab([[-16, -3.4], [8, -3], [15, 0], [8, 3], [-16, 3.4]], 5, 10.6, GUN, 0.6, 1.4); k.slab([[2, -2.2], [9.4, -1.6], [11, 0], [9.4, 1.6], [2, 2.2]], 9.8, 12, EYE, 2.0, 0.6);
    k.mirror(s => {
      k.slab([[10, 2.6 * s], [22, 3.4 * s], [35, 1.7 * s], [36, 0.7 * s], [22, 0.8 * s], [10, 0.8 * s]], -3, 3.4, STEEL, 0.75, 1); // the split prow
      k.slab([[4, 6 * s], [-4, 15 * s], [-20, 25 * s], [-27, 25.5 * s], [-22, 14 * s], [-18, 6 * s]], -3.4, 2, COAL, 0.55, 1.2); // a wing
      k.slab([[-6, 15 * s], [-19, 23.6 * s], [-24, 24 * s], [-18, 15 * s]], 1.6, 3, BLOOD, 0.5, 0.5);
      k.tube([[-26, 4, 4, 0], [-22, 5, 5, 0], [-8, 5, 5, 0], [-3, 3, 3, 0]], IRON, 0.65, { y: 9 * s, n: 12 }); k.tube([[-26.6, 3.4, 3.4, 0], [-23, 2.4, 2.4, 0]], EYE, 1.95, { y: 9 * s, n: 12 });
      k.box(-24, -18, 24.6 * s - 0.9, 24.6 * s + 0.9, -1, 5, STEEL, 0.7, 0.5);
    });
    return k.done({ reach: 1 });
  }
  function riderPlate(s) { const k = Kit(s > 0 ? 167 : 173); k.slab([[7.4, 5 * s], [5, 11.6 * s], [-4, 14.6 * s], [-7, 12.4 * s], [-6.6, 5 * s]], 3.4, 9, BLOOD, 0.55, 1.6); k.slab([[4, 6.4 * s], [2.6, 10.4 * s], [-3.6, 12.2 * s], [-4, 6.4 * s]], 8.6, 10, [0.42, 0.03, 0.024], 0.6, 0.6); k.turn(-4.6, 8 * s, [[8.4, 1.3], [10.6, 1]], 6, STEEL, 0.8); return k.done({ reach: 0.8 }); }

  const LIST = { dredgeMidR: () => dredgeMid(1), dredgeMidL: () => dredgeMid(-1), dredgeSternR: () => dredgeStern(1), dredgeSternL: () => dredgeStern(-1), dredgeProwR: () => dredgeProw(1), dredgeProwL: () => dredgeProw(-1), dredgeDrum, dredgePod, dredgeStump, dredgeCell, dredgeStrut, rider, riderPlateR: () => riderPlate(1), riderPlateL: () => riderPlate(-1), stillBase, stillVane, limpBody, limpLeg, crustGold, crustCrys, crustRust, backdraft, sledge, harkBase, harkPetal, leader, pike, threadHead, threadSeg, drum, vault, vaultSplit, bollard, cairnCore, cairnSeam, scramBody, scramSeg, scramTip };
  window.THRUST_NEWMODELS = {
    build(gl) { const out = {}; for (const n in LIST) out[n] = gl.addMesh(LIST[n]()); return out; },
    names: Object.keys(LIST),
  };
})();
