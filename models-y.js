// Enemy models, entry Y.
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const add = (name, v) => window.THRUST_KIT.add(name, Object.assign({ id: 'y' }, v));
  // a one-sided outline (nose to tail along +y) made whole by mirroring it
  const sym = pts => pts.concat(pts.slice().reverse().filter(p => p[1] !== 0).map(p => [p[0], -p[1]]));
  const side = (ol, s) => ol.map(p => [p[0], p[1] * s]);
  const lo = (a, b) => Math.min(a, b), hi = (a, b) => Math.max(a, b);

  // A curved plate: part of a ring round (cx, cy) from radius r0 to r1 and angle a0 to a1, from z0 up to z1.
  // o.parts splits it into separate plates with o.gap (radians) between them. o.closed: a full ring, no end bevels.
  function arc(k, cx, cy, r0, r1, a0, a1, z0, z1, col, g, o) {
    o = o || {};
    const parts = o.parts || 1, gap = o.gap || 0, span = (a1 - a0) / parts, rm = (r0 + r1) / 2;
    const b = o.b === undefined ? Math.min(1.2, (z1 - z0) * 0.4, (r1 - r0) * 0.3) : o.b;
    const P = (r, a, z) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
    const Q = (ra, rb, aa, ab, z) => [P(ra, aa, z), P(rb, aa, z), P(rb, ab, z), P(ra, ab, z)];
    for (let i = 0; i < parts; i++) {
      const s0 = a0 + i * span + gap / 2, s1 = a0 + (i + 1) * span - gap / 2;
      const m = Math.max(1, Math.ceil((s1 - s0) / (o.step || 0.16) - 1e-6));
      for (let j = 0; j < m; j++) {
        const p = s0 + (s1 - s0) * j / m, q = s0 + (s1 - s0) * (j + 1) / m;
        const pt = j === 0 && !o.closed ? p + b / rm : p, qt = j === m - 1 && !o.closed ? q - b / rm : q;
        k.loft(b > 0 ? [Q(r0, r1, p, q, z0), Q(r0, r1, p, q, z1 - b), Q(r0 + b, r1 - b, pt, qt, z1)] : [Q(r0, r1, p, q, z0), Q(r0, r1, p, q, z1)], col, g, { vary: o.vary === undefined ? 0.05 : o.vary });
      }
    }
  }
  // A lamp sunk in a housing: a glowing bed at height zb inside four walls that rise to zt.
  function sunk(k, x0, x1, y0, y1, zb, zt, rail, hcol, hg, lcol, lg) {
    const z0 = zb - 3, bv = rail * 0.28;
    k.box(x0 + rail, x1 - rail, y0 + rail, y1 - rail, z0, zb, lcol, lg, 0);
    k.box(x0, x1, y0, y0 + rail, z0, zt, hcol, hg, bv);
    k.box(x0, x1, y1 - rail, y1, z0, zt, hcol, hg, bv);
    k.box(x0, x0 + rail, y0 + rail, y1 - rail, z0, zt, hcol, hg, bv);
    k.box(x1 - rail, x1, y0 + rail, y1 - rail, z0, zt, hcol, hg, bv);
  }
  // A vent: a glowing bed under n slats that lie across x, in a frame.
  function louvres(k, x0, x1, y0, y1, zb, zt, n, hcol, hg, lcol, lg, scol) {
    const rail = 1.6;
    sunk(k, x0, x1, y0, y1, zb, zt, rail, hcol, hg, lcol, lg);
    const w = (x1 - x0 - 2 * rail) / (3 * n + 1); // slats are twice as wide as the gaps between them
    for (let i = 0; i < n; i++) { const x = x0 + rail + w * (3 * i + 1); k.box(x, x + 2 * w, y0 + rail, y1 - rail, zb - 1, zt - 0.3, scol || hcol, hg, 0.5); }
  }

  // ---------------------------------------------------------------- hound
  add('hound', {
    name: 'Iron Jaw',
    text: 'A blood-red armoured skull behind two bare steel mandibles with teeth, slanted eyes under a brow, swept shoulder blades and twin engine troughs.',
    build(Kit) {
      const k = Kit(11);
      const iron = [0.06, 0.06, 0.07], red = [0.4, 0.034, 0.022], redDk = [0.17, 0.02, 0.016], steel = [0.5, 0.5, 0.54], dark = [0.016, 0.016, 0.02], eye = [1, 0.09, 0.025];
      // keel
      k.slab(sym([[16, 3], [13, 8.5], [4, 10], [-6, 12], [-15, 13], [-21, 10], [-22, 4]]), -4, 3.5, iron, 0.45, 1.2);
      // rear body
      k.tube([[-21, 9, 3, 2], [-8, 8.5, 4.5, 3.5]], iron, 0.45, { p: 2.6 });
      k.mirror(s => {
        // mandible: a hooked blade of bare steel
        k.slab(side([[6, 11.6], [16, 12.4], [22.5, 10.2], [25, 5], [24, 3], [20, 5], [13, 4.4], [7, 4]], s), -1.5, 7, steel, 0.85, 2);
        // teeth on its inner edge
        for (const t of [[16.6, 4.9], [21.2, 4.6]])
          k.loft([[[t[0] - 2.5, t[1] * s, -1.5], [t[0] + 2.5, t[1] * s, -1.5], [t[0], t[1] * s, 6.5]], [[t[0] + 0.5, 0.9 * s, 1.5], [t[0] + 0.8, 0.9 * s, 1.5], [t[0] + 0.65, 0.9 * s, 1.9]]], [0.62, 0.62, 0.64], 0.9, { vary: 0 });
        // jaw hinge
        k.turn(7.5, 8.6 * s, [[3, 4.2], [8.2, 4.2], [9.4, 2.6]], 8, iron, 0.6);
        // shoulder blade, swept back
        k.slab(side([[3, 8.5], [-5, 13.5], [-16, 16.8], [-21.5, 15.2], [-19, 11], [-12, 10.6], [-5, 6.5]], s), 2.5, 7.5, red, 0.35, 1.6);
        k.slab(side([[-4, 12], [-15.5, 15.2], [-18, 13], [-11, 11.6]], s), 7.5, 9, redDk, 0.35, 0.7);
        // engine: an open trough, glowing inside
        k.tube([[-25, 3.2, 2.6, 2.6], [-14, 3.2, 2.6, 2.6]], iron, 0.6, { y: 7.3 * s, n: 8 });
        sunk(k, -25, -15, lo(4.6 * s, 10 * s), hi(4.6 * s, 10 * s), 5.2, 9, 1.7, dark, 0.6, eye, 1.9);
      });
      // skull
      k.tube([[-9, 7.5, 5, 4], [0, 8.5, 6.5, 5], [8, 7, 5.5, 4.5], [13.5, 3.2, 3, 3.5]], red, 0.38, { p: 2.6, n: 14 });
      // snout plate
      k.slab(sym([[15.5, 0], [13, 2.6], [8, 3.4], [8, 0]]), 6, 10.6, redDk, 0.4, 1);
      // eyes: slanted slits on dark pads, under a brow
      k.mirror(s => k.at(6.6, 4.5 * s, -0.5 * s, () => {
        k.box(-4.6, 4.4, -2.9, 2.9, 5, 9.6, redDk, 0.3, 0.6);
        sunk(k, -3.6, 3.4, -2.1, 2.1, 10, 12.3, 1.15, dark, 0.3, eye, 1.95);
        k.box(-5, 2.2, lo(1.6 * s, 3.8 * s), hi(1.6 * s, 3.8 * s), 5, 13.8, redDk, 0.38, 0.8);
      }));
      // spine
      k.tube([[-21, 2.4, 2, 6], [-11, 3.6, 4, 7.6], [-2, 3.2, 3.2, 9.6], [3, 1.6, 1.5, 10]], iron, 0.55, { n: 8, p: 1.6 });
      for (const x of [-16, -11, -6]) k.box(x - 1.1, x + 1.1, -4.6, 4.6, 5, 9.4 + (x + 16) * 0.2, dark, 0.5, 0.5);
      k.seam([[1.5, -8], [3.5, 0], [1.5, 8]], 0.7, 0.6);
      k.seam([[-8, -7.5], [-8, 7.5]], 0.7, 0.6);
      return k.done();
    },
  });

  // ---------------------------------------------------------------- sentry
  add('sentry', {
    name: 'Bulwark Gun',
    text: 'Two tall slabs of armour with hazard-yellow caps and shield emitters flank a long heavy gun; the sides and back are low, dark and open, all glowing louvres and pipes.',
    build(Kit) {
      const k = Kit(23);
      const hull = [0.042, 0.046, 0.052], arm = [0.24, 0.25, 0.24], yel = [0.42, 0.25, 0.022], gun = [0.085, 0.085, 0.095], cop = [0.34, 0.13, 0.04], dark = [0.015, 0.015, 0.018];
      const lampA = [1, 0.1, 0.03], lampB = [1, 0.2, 0.02];
      // deck
      k.slab(sym([[27, 10], [15, 28], [-8, 33], [-25, 25], [-34, 9]]), -5, 4, hull, 0.4, 1.5);
      k.mirror(s => {
        // glacis: the armour of the front
        k.slab(side([[37, 5.5], [36, 14], [27, 29], [14, 35], [5, 27], [13, 14], [15, 5.5]], s), 1, 14, arm, 0.3, 2.6);
        k.slab(side([[32, 16.5], [24.5, 28.5], [15, 32], [10, 26], [16.5, 15.5]], s), 14, 17.6, yel, 0.3, 1.2);
        k.slab(side([[35, 6.6], [34.2, 13], [17.5, 13], [17.5, 6.6]], s), 14, 16.4, arm, 0.3, 0.9);
        k.seam([[9, 26 * s], [16, 14.5 * s]], 0.7, 0.6);
        // shield emitter
        k.at(24, 22.5 * s, 0.72 * s, () => {
          k.box(-4.4, 0.4, -3.1, 3.1, 6, 23.6, gun, 0.6, 1.2);
          k.box(0, 4.4, -3.1, 3.1, 6, 18, gun, 0.6, 0);
          sunk(k, 0, 4.4, -3.1, 3.1, 19.8, 22.2, 1.1, gun, 0.6, lampA, 1.95);
        });
        // side vent
        louvres(k, -19, 3, lo(15.5 * s, 27.5 * s), hi(15.5 * s, 27.5 * s), 5.2, 8.6, 4, dark, 0.5, lampB, 2.9, gun);
        // pipes from the turret to the vent
        for (const x of [-10, -4]) k.at(x, 9.5 * s, s * Math.PI / 2, () => k.tube([[0, 1.9, 1.9, 5.6], [7, 1.9, 1.9, 5.6]], cop, 0.8, { n: 8 }));
        k.tube([[-21, 2, 2, 5.6], [-13, 2, 2, 5.6]], cop, 0.8, { n: 8, y: 7 * s });
        k.box(4, 9, lo(9 * s, 15 * s), hi(9 * s, 15 * s), 3, 9, hull, 0.45, 1);
      });
      // back vent
      k.at(-25.5, 0, Math.PI / 2, () => louvres(k, -12.5, 12.5, -5.5, 5.5, 5.2, 8.6, 5, dark, 0.5, lampB, 2.9, gun));
      // turret
      k.turn(-2, 0, [[3, 14.5], [13, 14.5], [17.5, 12], [19.5, 8]], 16, gun, 0.55);
      k.turn(-2, 0, [[3, 16.6], [7, 16.6], [8, 15.6]], 16, hull, 0.45);
      arc(k, -2, 0, 9.2, 12.6, 0.95, TAU - 0.95, 12, 19.8, arm, 0.3, { parts: 4, gap: 0.12, step: 0.3, b: 1 });
      k.ringSeam(-2, 0, 6.2, 20, 0.8, 0.7);
      k.box(-14, -8.5, -6, 6, 12, 20.6, gun, 0.6, 1);
      for (const y of [-4, 0, 4]) k.box(-15.4, -8, y - 1, y + 1, 12, 22.2, [0.3, 0.3, 0.32], 0.8, 0.3);
      // mantlet and gun
      k.box(9, 21, -8.5, 8.5, 3, 17, arm, 0.3, 2.2);
      k.tube([[6, 5.6, 5.6, 11], [26, 5.1, 5.1, 11], [26.6, 6.8, 6.8, 11], [33, 6.8, 6.8, 11], [33.6, 4.3, 4.3, 11], [41, 4.3, 4.3, 11]], gun, 0.72, { n: 12 });
      // muzzle: two heavy collars with the glow down in the gap between them
      k.tube([[40.4, 6.2, 6.2, 11], [43.4, 6.2, 6.2, 11]], gun, 0.75, { n: 12 });
      k.tube([[45.6, 6.2, 6.2, 11], [48, 6.2, 6.2, 11]], gun, 0.75, { n: 12 });
      k.tube([[43.4, 3.4, 3.4, 11], [45.6, 3.4, 3.4, 11]], lampA, 1.95, { n: 10 });
      for (const x of [28, 30.2, 32.4]) k.box(x - 0.6, x + 0.6, -7.4, 7.4, 4, 18.2, dark, 0.5, 0.2);
      k.seam([[-30, -9], [-20, -18], [-20, 18], [-30, 9]], 0.7, 0.6);
      return k.done();
    },
  });

  // ---------------------------------------------------------------- burr
  add('burr', {
    name: 'Sea Mine',
    text: 'An iron mine with sixteen bare steel spines and a hot seam under its cap; lasered, the spines draw in to stubs and the cap splits into petals over a green core.',
    build(Kit, opt) {
      const folded = !!(opt && opt.folded), k = Kit(31);
      const iron = [0.085, 0.078, 0.072], rust = [0.2, 0.085, 0.04], steel = [0.52, 0.52, 0.52], collar = [0.15, 0.14, 0.13], dark = [0.015, 0.015, 0.016];
      const hot = [1, 0.16, 0.025], green = [0.02, 0.8, 0.09], capIron = [0.11, 0.1, 0.092];
      // shell
      k.turn(0, 0, [[-7, 11], [-3, 16.5], [2, 18], [6, 17], [8.2, 14.6]], 16, iron, 0.42);
      arc(k, 0, 0, 14.2, 16.8, 0, TAU, 5, 10.4, iron, 0.5, { closed: true, step: 0.4 });
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU, long = i % 2 === 0;
        k.at(0, 0, a, () => {
          if (long) {
            k.box(13.5, 20, -5.2, 5.2, -3, 8.6, collar, 0.45, 1.4);
            if (folded) k.tube([[13, 4.2, 3.6, 4.4], [19, 3.8, 3.2, 4.4], [22.8, 2.6, 2.2, 4.4]], steel, 0.85, { n: 6, p: 1.25, crease: 1 });
            else k.tube([[13, 4.4, 3.8, 4.4], [20, 3.7, 3.3, 4.6], [26, 2.5, 2.3, 4.6], [45, 0.3, 0.3, 3.6]], steel, 0.85, { n: 6, p: 1.25, crease: 1 });
          } else {
            k.box(14, 19.2, -3.4, 3.4, -2, 6.4, collar, 0.45, 1);
            if (!folded) k.tube([[14, 3, 2.6, 3.4], [20, 2.3, 2, 3.4], [33, 0.3, 0.3, 2.8]], steel, 0.85, { n: 6, p: 1.25, crease: 1 });
            else k.box(15.5, 20.2, -1.8, 1.8, 0, 7.2, dark, 0.4, 0.5);
          }
        });
      }
      if (!folded) {
        // the seam under the cap, where it glows
        k.turn(0, 0, [[7.6, 14.3], [8.9, 14.3]], 16, hot, 1.9);
        k.turn(0, 0, [[8, 13], [11, 13], [11.8, 12.2]], 16, rust, 0.35);
        k.turn(0, 0, [[11, 11.4], [12.4, 11.2], [14.2, 8.2], [14.8, 4]], 16, capIron, 0.45);
        k.turn(0, 0, [[14, 3.6], [16.2, 3.6], [16.8, 2.4]], 8, steel, 0.8, { rot: Math.PI / 8 });
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.seam([[Math.cos(a) * 4.5, Math.sin(a) * 4.5], [Math.cos(a) * 11.5, Math.sin(a) * 11.5]], 0.7, 0.6); }
      } else {
        // open: green bed, the cap drawn back as eight petals, the core bare
        k.turn(0, 0, [[7.6, 14.3], [8.9, 14.3]], 16, green, 1.9);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; arc(k, 0, 0, 8.4, 15.4, a - 0.26, a + 0.26, 7, 12.4, capIron, 0.45, { step: 0.3 }); arc(k, 0, 0, 6.9, 8.8, a - 0.3, a + 0.3, 7, 13.6, steel, 0.85, { step: 0.3, b: 0.6 }); }
        k.ball(0, 0, 9, 6, 0.6, green, 1.95, 16);
        for (const a of [Math.PI / 8, Math.PI * 5 / 8]) k.at(0, 0, a, () => k.box(-7, 7, -0.9, 0.9, 7, 13.2, dark, 0.4, 0.3));
      }
      return k.done();
    },
  });

  // ---------------------------------------------------------------- magpie
  add('magpie', {
    name: 'Pied Dart',
    text: 'A blue-black dart with white swept wings, a long forked tail and two polished gold loot canisters on its back.',
    build(Kit) {
      const k = Kit(41);
      const black = [0.012, 0.02, 0.06], white = [0.64, 0.65, 0.68], gold = [0.52, 0.3, 0.035], sheen = [0.03, 0.13, 0.22], dark = [0.012, 0.014, 0.022];
      const lampA = [0.03, 0.3, 1], lampB = [0.4, 0.05, 1];
      k.mirror(s => {
        // wing: white, black along the leading edge and at the tip
        k.slab(side([[10, 3], [4, 9], [-5, 15.4], [-11.5, 15.4], [-8, 8], [-10, 3]], s), 0.5, 3.4, white, 0.35, 0.9);
        k.slab(side([[11.5, 2.5], [5, 9.2], [-4, 15.8], [-5, 14.9], [4, 8.3], [9.6, 2.5]], s), 0.5, 4.4, black, 0.45, 0.5);
        sunk(k, -11.2, -6.6, lo(12.4 * s, 15.8 * s), hi(12.4 * s, 15.8 * s), 3.7, 5.2, 0.95, black, 0.45, lampA, 1.95);
        // tail feather
        k.slab(side([[-9, 0.8], [-20, 2.9], [-20, 6.2], [-11, 3.6]], s), 1, 3.2, sheen, 0.9, 0.7);
        k.slab(side([[-15, 3.9], [-20, 5], [-20, 6.2], [-14, 4.6]], s), 3.2, 3.9, white, 0.35, 0.3);
        // loot
        k.tube([[-9, 2.2, 2.2, 5.6], [-8.2, 3, 3, 5.6], [1.6, 3, 3, 5.6], [2.4, 2.2, 2.2, 5.6]], gold, 0.92, { n: 10, y: 7 * s });
        k.box(-4, -2.8, lo(3.8 * s, 10.2 * s), hi(3.8 * s, 10.2 * s), 3, 8.9, black, 0.45, 0.3);
      });
      // body
      k.tube([[-13, 2.4, 2.4, 3], [-5, 4.2, 3.8, 3.6], [6, 4.4, 4.2, 4], [14, 3, 3, 3.6], [20, 0.6, 0.7, 3]], black, 0.45, { n: 12 });
      // white bib and steel beak
      k.slab(sym([[13.5, 0], [11, 3.2], [7, 3.6], [8, 0]]), 4, 8.1, white, 0.35, 0.8);
      k.tube([[15, 1.9, 1.7, 3.4], [20.4, 0.35, 0.35, 3]], [0.5, 0.5, 0.52], 0.9, { n: 6 });
      k.ball(10.4, 0, 7, 2.6, 0.6, [0.02, 0.06, 0.12], 0.97, 10);
      // jump coil on the back
      sunk(k, -2.6, 3.4, -2, 2, 8.4, 10.2, 1, dark, 0.6, lampB, 2.95);
      // engine in the tail boom
      sunk(k, -20, -14.4, -2.3, 2.3, 4.2, 6, 1.05, dark, 0.6, lampA, 1.95);
      return k.done();
    },
  });

  // ---------------------------------------------------------------- anchor
  add('anchor', {
    name: 'Tripwire Post',
    text: 'A squat iron bollard on three buttresses with a hazard-striped base; a red core sits in a yoke that opens toward its twin, between two bright rails.',
    build(Kit) {
      const k = Kit(53);
      const iron = [0.055, 0.055, 0.062], plate = [0.23, 0.23, 0.24], yel = [0.42, 0.25, 0.022], dark = [0.014, 0.014, 0.016], steel = [0.48, 0.48, 0.5], gun = [0.09, 0.09, 0.1];
      const lampA = [1, 0.07, 0.025], lampB = [1, 0.5, 0.06];
      k.slab(k.ngon(8, 21, Math.PI / 8), -5, 4, iron, 0.4, 1.5);
      for (let i = 0; i < 8; i++) arc(k, 0, 0, 12.8, 19.2, i * TAU / 8, (i + 1) * TAU / 8, 3, 5.6, i % 2 ? yel : dark, 0.3, { b: 0.4, closed: true, step: 0.3 });
      for (const a of [Math.PI, 1.26, -1.26]) k.at(0, 0, a, () => {
        k.slab([[8, -5.6], [19, -4.8], [23, -2.6], [23, 2.6], [19, 4.8], [8, 5.6]], -2, 11, plate, 0.35, 1.8);
        k.box(8, 13.5, -4.2, 4.2, 11, 14, plate, 0.35, 1);
        sunk(k, 15, 21.4, -3, 3, 11.6, 14, 1.6, gun, 0.5, lampB, 2.95);
      });
      // tower
      k.turn(0, 0, [[4, 12.6], [13, 12.6], [16, 10.2]], 12, gun, 0.6);
      // yoke, open to +x
      arc(k, 0, 0, 4.8, 10.2, 0.62, TAU - 0.62, 15, 24.5, plate, 0.5, { step: 0.4 });
      k.ball(0, 0, 17.4, 4, 0.75, lampA, 1.95, 12);
      // rails and the glowing channel between them
      k.mirror(s => {
        k.box(4.5, 23.8, lo(2 * s, 5 * s), hi(2 * s, 5 * s), 2, 19.4, steel, 0.85, 0.9);
        k.box(16, 20, lo(6 * s, 8 * s), hi(6 * s, 8 * s), 2, 12, gun, 0.6, 0.6);
      });
      k.box(4, 22.6, -2, 2, 4, 7, lampA, 1.7, 0);
      k.box(16.6, 18.4, -2, 2, 4, 14, gun, 0.6, 0.2);
      return k.done();
    },
  });

  // ---------------------------------------------------------------- courier
  add('courier', {
    name: 'Bone Runner',
    text: 'A long bone-white runner: a thick layered ram for a nose, a thin spine with open, lit bays of gold crates along both flanks, and a twin engine block.',
    build(Kit) {
      const k = Kit(67);
      const pale = [0.52, 0.52, 0.48], pale2 = [0.24, 0.25, 0.26], frame = [0.045, 0.05, 0.06], ram = [0.15, 0.15, 0.16], crate = [0.5, 0.3, 0.035], dark = [0.014, 0.015, 0.02];
      const lampA = [0.05, 0.3, 1], lampB = [0.02, 0.25, 1];
      // nose: heavy, in layers
      k.tube([[6, 10.6, 6, 5], [16, 13, 7.5, 5.5], [30, 11.6, 7, 5], [37, 8, 5, 4.5], [41, 3.4, 3, 4]], pale, 0.4, { p: 3, n: 16 });
      k.slab(sym([[39, 0], [34, 6.6], [20, 10.6], [10.5, 9.8], [10.5, 0]]), 10, 14.6, pale, 0.4, 1.6);
      k.slab(sym([[33, 0], [29, 4.6], [16, 7], [14, 0]]), 14.6, 17, pale2, 0.4, 1);
      // the ram: a dark steel prow standing proud of the nose, and a strake down each side
      k.slab(sym([[45, 0], [41.5, 6], [33, 11.6], [29.5, 10.6], [36.5, 5], [38.5, 0]]), -1, 12, ram, 0.82, 1.8);
      k.mirror(s => k.slab(side([[10, 11.8], [30, 10.6], [30, 12.8], [16, 13.4], [10, 13.2]], s), -1, 6, ram, 0.82, 1));
      k.box(6, 9.5, -12.4, 12.4, -1, 12.6, ram, 0.7, 1.2);
      k.seam([[20.5, -10.2], [20.5, 10.2]], 0.8, 0.7);
      // spine
      k.tube([[-24, 4.4, 5, 4.6], [8, 4.4, 5, 4.6]], frame, 0.5, { p: 4, n: 8 });
      k.slab(sym([[7, 3.2], [-22, 3.2]]), 9, 11.6, pale, 0.4, 0.9);
      for (const x of [-12, -2]) k.seam([[x, -3.4], [x, 3.4]], 0.7, 0.6);
      // cargo bays
      k.mirror(s => {
        k.box(-21, 7, lo(4 * s, 10.4 * s), hi(4 * s, 10.4 * s), 0, 3.4, lampB, 2.92, 0);
        k.box(-22, 7, lo(10.2 * s, 11.6 * s), hi(10.2 * s, 11.6 * s), -1, 6.2, pale2, 0.4, 0.4);
        for (let i = 0; i < 3; i++) { const x = -22 + i * 9.5; k.box(x, x + 2, lo(4 * s, 11 * s), hi(4 * s, 11 * s), -1, 7.6, pale, 0.4, 0.5); }
        for (let i = 0; i < 3; i++) { const x = -22 + i * 9.5 + 5.75; k.box(x - 2.9, x + 2.9, lo(4.9 * s, 9.4 * s), hi(4.9 * s, 9.4 * s), 1, 7.2, crate, 0.9, 0.9); }
      });
      // engine block
      k.tube([[-41, 9, 6, 5], [-31, 11, 7, 5.5], [-22, 9.4, 6.4, 5]], pale2, 0.4, { p: 3, n: 14 });
      k.mirror(s => {
        k.tube([[-43, 4.4, 4.4, 5], [-38, 4, 4, 5]], ram, 0.8, { n: 10, y: 5.6 * s });
        sunk(k, -41, -34, lo(3.2 * s, 8 * s), hi(3.2 * s, 8 * s), 12, 14.4, 1.4, dark, 0.6, lampA, 1.95);
        for (const x of [-29.5, -26.5]) k.box(x - 0.9, x + 0.9, lo(3 * s, 11.6 * s), hi(3 * s, 11.6 * s), 2, 12.4 - (x + 29.5) * 0.15, pale, 0.5, 0.3);
      });
      k.box(-31, -23, -2.2, 2.2, 8, 13.6, frame, 0.5, 0.8);
      return k.done();
    },
  });

  // ---------------------------------------------------------------- kiln
  add('kiln', {
    name: 'Flying Foundry',
    text: 'A crucible glows under a spoked grate at the centre, molten runners feed each port, smokestacks and cooling fins fill the deck, and the rim is thick plate set with crusher teeth.',
    build(Kit, opt) {
      opt = opt || {};
      const R = opt.R || 115, n = opt.n || 3, k = Kit(79);
      const f = R / 115, step = TAU / n, pc = R - 16;
      const soot = [0.04, 0.038, 0.036], iron = [0.075, 0.07, 0.066], plate = [0.2, 0.15, 0.115], plate2 = [0.33, 0.29, 0.25], steel = [0.4, 0.4, 0.41], dark = [0.012, 0.012, 0.013], cop = [0.33, 0.13, 0.04], pale = [0.25, 0.245, 0.23], fin = [0.2, 0.2, 0.21];
      const fire = [1, 0.27, 0.025], lampB = [1, 0.32, 0.02];
      const hr = 30 * f, rIn = hr + 13, rOut = R - 30, hp = Math.asin(31 / pc);
      // deck
      k.slab(k.ngon(40, R - 3, 0), -7, 1, soot, 0.3, 2);

      // rim: two layers of plate between the ports, lamps in the gaps, teeth outside
      for (let i = 0; i < n; i++) {
        const a0 = i * step + hp, a1 = (i + 1) * step - hp, P = Math.max(2, Math.round((a1 - a0) / 0.45)), sp = (a1 - a0) / P;
        arc(k, 0, 0, R - 30, R, a0, a1, 0, 9, plate, 0.35, { parts: P, gap: 0.014, b: 1.6, vary: 0.12 });
        arc(k, 0, 0, R - 24, R - 6, a0 + 0.02, a1 - 0.02, 9, 15, plate2, 0.35, { parts: P, gap: 0.075, b: 1.6, vary: 0.1 });
        arc(k, 0, 0, R - 35, R - 30, a0 + 0.03, a1 - 0.03, 0, 5, iron, 0.5, { b: 1 });
        for (let j = 0; j < P; j++) {
          const am = a0 + (j + 0.5) * sp;
          // crusher tooth
          k.at(Math.cos(am) * (R - 3), Math.sin(am) * (R - 3), am, () => {
            k.slab([[-7, -14], [5, -11], [13, -4], [13, 4], [5, 11], [-7, 14]], -5, 13, steel, 0.8, 3);
            k.box(-12, -3, -9, 9, 12, 19, iron, 0.5, 1.6);
          });
          // running lamp, sunk between two plates
          if (j > 0) { const g = a0 + j * sp; arc(k, 0, 0, R - 19, R - 12, g - 0.02, g + 0.02, 6, 9.4, lampB, 2.95, { b: 0, closed: true }); }
          // hatch on the plate
          for (const d of [-0.11, 0.11]) k.at(Math.cos(am + d) * (R - 15), Math.sin(am + d) * (R - 15), am + d, () => { k.box(-4.5, 4.5, -6, 6, 15, 17, plate, 0.35, 0.8); k.turn(0, 0, [[17, 2.6], [18.6, 2.6]], 8, steel, 0.8); });
        }
      }

      // ports: a dark socket in a tall collar, clamped to the hull
      for (let i = 0; i < n; i++) {
        const a = i * step;
        k.at(Math.cos(a) * pc, Math.sin(a) * pc, a, () => {
          k.turn(0, 0, [[-6, 26], [1.5, 26]], 24, dark, 0.2);
          arc(k, 0, 0, 24.6, 28, 0, TAU, -5, 17, iron, 0.6, { closed: true, step: 0.36, b: 1.2 });
          arc(k, 0, 0, 28, 34.5, 1.0, TAU - 1.0, 0, 10.5, plate2, 0.35, { parts: 5, gap: 0.05, step: 0.3, b: 1.4 });
        });
        // three clamps hold each collar to the hull (a frame inside a frame does not add up, so these are placed from the hull)
        for (const c of [Math.PI, Math.PI * 0.56, -Math.PI * 0.56]) k.at(Math.cos(a) * pc, Math.sin(a) * pc, a + c, () => { k.box(25.5, 36, -5, 5, 0, 20, steel, 0.75, 1.6); k.turn(31.5, 0, [[20, 2.8], [21.8, 2.8]], 8, iron, 0.6); });
      }

      // furnace heart
      k.turn(0, 0, [[0, hr - 3], [3, hr - 3]], 32, fire, 1.92);
      arc(k, 0, 0, hr - 4, hr + 7, 0, TAU, 0, 25, iron, 0.45, { closed: true, step: 0.25, b: 2.2 });
      arc(k, 0, 0, hr + 7, hr + 13, 0, TAU, 0, 12, plate, 0.35, { parts: 2 * n, gap: 0.05, step: 0.26, b: 1.4 });
      const spokes = 2 * n, boss = 11 * f;
      for (let i = 0; i < spokes; i++) k.at(0, 0, (i + 0.5) * TAU / spokes, () => k.box(boss - 2, hr - 2, -3.2, 3.2, 1, 16, iron, 0.5, 1.2));
      arc(k, 0, 0, hr * 0.56, hr * 0.56 + 4.5, 0, TAU, 1, 13, iron, 0.5, { closed: true, step: 0.32, b: 1 });
      k.turn(0, 0, [[1, boss], [22, boss], [27.5, boss * 0.74], [30, boss * 0.4]], 12, plate2, 0.4);
      k.turn(0, 0, [[30, boss * 0.34], [32.5, boss * 0.34], [33.2, boss * 0.2]], 8, steel, 0.8);
      for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; k.turn(Math.cos(a) * (hr + 1.5), Math.sin(a) * (hr + 1.5), [[24, 2.4], [26.6, 2.4], [27.2, 1.5]], 6, steel, 0.8); }

      // runners: open channels of molten metal from the heart to each port, strapped down
      for (let i = 0; i < n; i++) k.at(0, 0, i * step, () => {
        const x0 = hr + 5, x1 = pc - 29;
        k.box(x0, x1, -3.8, 3.8, 0, 5, fire, 1.5, 0);
        k.mirror(s => k.box(x0, x1, lo(3.6 * s, 11 * s), hi(3.6 * s, 11 * s), 0, 13.5, plate, 0.4, 1.4));
        const m = Math.max(1, Math.round((x1 - x0 - 16) / 13));
        for (let j = 0; j < m; j++) { const x = x0 + 10 + (x1 - x0 - 16) * (j + 0.5) / m - 3; k.box(x, x + 6, -12.6, 12.6, 0, 16.5, iron, 0.5, 1.4); }
      });

      // between the runners: stacks, pipes, cooling fins, tanks
      const rS = rIn + 14;
      for (let i = 0; i < n; i++) {
        const am = (i + 0.5) * step;
        k.at(Math.cos(am) * rS, Math.sin(am) * rS, am, () => k.mirror(s => {
          k.turn(0, 11.5 * s, [[0, 12.6], [5, 12.6], [6.5, 11.2]], 8, plate, 0.35);
          arc(k, 0, 11.5 * s, 4.4, 10, 0, TAU, 0, 31, iron, 0.5, { closed: true, step: 0.53, b: 1.6 });
          // one mouth in each pair is lit, deep down; the other is soot
          if (s > 0) k.turn(0, 11.5 * s, [[4, 4.6], [9, 4.6]], 10, fire, 1.7); else k.turn(0, 11.5 * s, [[4, 4.6], [16, 4.6]], 10, dark, 0.2);
          k.tube([[-16, 2.6, 2.6, 5], [-8, 2.6, 2.6, 5]], cop, 0.8, { n: 8, y: 11.5 * s });
        }));
        // cooling fins
        const L = rOut - rIn - 31, nf = Math.floor(L / 5.5);
        k.at(0, 0, am, () => {
          for (let j = 0; j < nf; j++) {
            const rf = rIn + 30 + j * 5.5, w = Math.min(24, rf * Math.sin(step / 2) - 19);
            if (w > 6) k.box(rf, rf + 2.6, -w, w, 0, 8.5 - (j % 2) * 1.5, fin, 0.7, 0.6);
          }
          if (nf > 0) k.box(rIn + 28, rOut - 0.5, -3, 3, 0, 11, plate, 0.4, 1.2);
          // a frame round the fin field
          const w0 = Math.min(24, (rIn + 30) * Math.sin(step / 2) - 19);
          if (nf > 1 && w0 > 6) { k.mirror(s => k.box(rIn + 28, rIn + 31 + nf * 5.5, lo(w0 * s, (w0 + 3) * s), hi(w0 * s, (w0 + 3) * s), 0, 10.5, plate, 0.4, 1)); k.box(rIn + 26.5, rIn + 29.5, -w0 - 3, w0 + 3, 0, 10.5, plate, 0.4, 1); }
        });
        // tanks, where there is room
        if (rS * step * 0.3 >= 35) for (const sg of [-1, 1]) {
          const at = am + sg * step * 0.3, rt = rS + 7;
          k.at(Math.cos(at) * rt, Math.sin(at) * rt, at, () => {
            k.turn(0, 0, [[0, 11.6], [3, 11.6]], 10, iron, 0.5);
            k.ball(0, 0, 6, 10, 0.8, pale, 0.5, 14);
            k.box(-1.3, 1.3, -10.6, 10.6, 0, 12, iron, 0.5, 0.4);
            k.ball(14, 0, 4.5, 6, 0.8, pale, 0.5, 12);
            k.tube([[-12, 2, 2, 4], [-9, 2, 2, 4]], cop, 0.8, { n: 8 });
            // ingots racked by the rim, where the deck is deep enough
            if (rOut - rt > 40) for (let j = 0; j < 4; j++) k.box(24, 38, -13 + j * 7, -8.5 + j * 7, 0, 5 + (j % 2), j === 2 ? cop : steel, 0.75, 0.9);
          });
        }
      }
      return k.done();
    },
  });
})();
