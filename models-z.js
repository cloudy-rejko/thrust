// Enemy models, entry Z.
'use strict';
(function () {
  const TAU = Math.PI * 2, DEG = Math.PI / 180;

  // Paint and metal, linear light.
  const VOID = [0.008, 0.008, 0.011], BLACK = [0.02, 0.021, 0.026], IRON = [0.055, 0.058, 0.068], GUN = [0.11, 0.115, 0.13];
  const PLATE = [0.28, 0.285, 0.3], STEEL = [0.48, 0.49, 0.51], PALE = [0.78, 0.77, 0.73], BONE = [0.9, 0.82, 0.64];
  const RED = [0.54, 0.028, 0.017], OXIDE = [0.38, 0.032, 0.02], COPPER = [0.5, 0.19, 0.07], GOLD = [0.85, 0.48, 0.08];
  const HOT = [1, 0.07, 0.025], AMBER = [1, 0.36, 0.05], VENT = [0.9, 0.17, 0.02], ICE = [0.22, 0.6, 1];

  // Shapes the kit does not have. Every piece is convex, so its faces always point the right way.
  function tools(k) {
    const T = {
      // the four or more corners of an outline, on one side or the other
      flip: (ol, s) => ol.map(p => [p[0], p[1] * s]),
      // a chamfered hull along x. stations: [x, half width, half width of the flat top, z bottom, z shoulder, z top, y]
      hull(st, c, g, o) {
        return k.loft(st.map(s => { const y = s[6] || 0, w = s[1], t = s[2];
          return [[s[0], y - t, s[5]], [s[0], y + t, s[5]], [s[0], y + w, s[4]], [s[0], y + w * 0.75, s[3]], [s[0], y - w * 0.75, s[3]], [s[0], y - w, s[4]]]; }), c, g, o);
      },
      // a ridged blade along a path. pts: [x, y, half width, z bottom, z ridge]. c may be a list, one colour per stretch.
      blade(pts, c, g, o) {
        const rings = pts.map((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = p[2], e = p[3] + (p[4] - p[3]) * 0.4;
          return [[p[0] + nx * w * 0.6, p[1] + ny * w * 0.6, p[3]], [p[0] + nx * w, p[1] + ny * w, e], [p[0], p[1], p[4]], [p[0] - nx * w, p[1] - ny * w, e], [p[0] - nx * w * 0.6, p[1] - ny * w * 0.6, p[3]]];
        });
        for (let i = 0; i + 1 < rings.length; i++) k.loft([rings[i], rings[i + 1]], Array.isArray(c[0]) ? c[i] : c, g, o);
      },
      // a round pipe along a path of [x, y, z]
      pipe(pts, r, c, g, n) {
        n = n || 8;
        const rings = pts.map((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, out = [];
          for (let j = 0; j < n; j++) { const t = j / n * TAU; out.push([p[0] + nx * Math.cos(t) * r, p[1] + ny * Math.cos(t) * r, p[2] + Math.sin(t) * r]); }
          return out;
        });
        for (let i = 0; i + 1 < rings.length; i++) k.loft([rings[i], rings[i + 1]], c, g, { crease: 60 });
      },
      // a curved bar around (cx, cy): radii r0 to r1, angles a0 to a1, in n straight pieces
      arc(cx, cy, r0, r1, a0, a1, z0, z1, c, g, b, n, o) {
        n = n || Math.max(1, Math.ceil(Math.abs(a1 - a0) / 0.22)); b = b === undefined ? 1 : b;
        const cut = a => { const x = Math.cos(a), y = Math.sin(a), P = (r, z) => [cx + x * r, cy + y * r, z];
          return b > 0 ? [P(r0, z0), P(r1, z0), P(r1, z1 - b), P(r1 - b, z1), P(r0 + b, z1), P(r0, z1 - b)] : [P(r0, z0), P(r1, z0), P(r1, z1), P(r0, z1)]; };
        // several steps share one solid as long as the bar stays convex enough for its faces to point the right way
        const most = Math.max(1, Math.floor(1.2 * Math.acos(Math.min(1, 2 * r0 / (r0 + r1))) / (Math.abs(a1 - a0) / n)));
        for (let i = 0; i < n; i += most) { const rings = []; for (let j = i; j <= Math.min(n, i + most); j++) rings.push(cut(a0 + (a1 - a0) * j / n)); k.loft(rings, c, g, Object.assign({ vary: 0.02 }, o)); }
      },
      // a round wall with a floor inside it, in one piece. The bottom ring is repeated (it adds no faces) to keep the
      // solid's centre below the floor, so that the floor faces up.
      cup(x, y, r0, r1, z0, z1, floor, c, g, b, n, bed) {
        const top = [[z1 - b, r1], [z1, r1 - b], [z1, r0], [floor, r0]], lv = [[z0, r1]];
        while ((lv.length * z0 + 3 * z1 - b + floor) / (lv.length + 4) > floor - 1) lv.push([z0, r1]);
        k.turn(x, y, lv.concat(top), n, c, g, bed ? { cap: bed, capGloss: 0.1 } : {});
      },
      // one armour block of a ring, bevelled on every side
      block(r0, r1, a0, a1, z0, z1, c, g, b) {
        const m = Math.max(1, Math.ceil((a1 - a0) / 0.3)), ol = [];
        for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m; ol.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
        ol.push([Math.cos(a1) * r0, Math.sin(a1) * r0], [Math.cos(a0) * r0, Math.sin(a0) * r0]);
        k.slab(ol, z0, z1, c, g, b);
      },
      // a lamp sunk in a dark housing. z is the top of the lips.
      slot(x, y, yaw, len, wid, z, c, g, frame, deep) {
        const l = len / 2, w = wid / 2, e = 1.1, d = deep || 1.4, f = frame || BLACK;
        k.at(x, y, yaw, () => {
          k.box(-l - e, l + e, -w - e, w + e, z - 5, z - d - 0.3, VOID, 0.1, 0);
          k.box(-l, l, -w, w, z - 5, z - d, c, g, 0);
          k.box(-l - e, l + e, -w - e, -w, z - 5, z, f, 0.45, 0.3); k.box(-l - e, l + e, w, w + e, z - 5, z, f, 0.45, 0.3);
          k.box(-l - e, -l, -w, w, z - 5, z, f, 0.45, 0.2); k.box(l, l + e, -w, w, z - 5, z, f, 0.45, 0.2);
        });
      },
      // a round lamp in a collar
      bead(x, y, r, z, c, g, frame, n) {
        k.turn(x, y, [[z - 5, r + 1.3], [z - 1.4, r + 1.3]], n || 10, VOID, 0.1);
        k.turn(x, y, [[z - 5, r], [z - 1.2, r], [z - 0.4, r * 0.5]], n || 10, c, g);
        T.arc(x, y, r, r + 1.4, 0, TAU, z - 5, z, frame || BLACK, 0.5, 0.4, n || 10);
      },
      // a cheap lamp on a stud, and a box without a bevel underneath, for the models that need hundreds
      stud(x, y, r, z, c, g, frame) { k.turn(x, y, [[z - 4, r + 1.8], [z, r + 1]], 7, frame, 0.5); k.turn(x, y, [[z - 1, r], [z + 0.2, r]], 7, c, g); },
      crate(x0, x1, y0, y1, z0, z1, c, g, b) { const Q = (z, i) => [[x0 + i, y0 + i, z], [x1 - i, y0 + i, z], [x1 - i, y1 - i, z], [x0 + i, y1 - i, z]]; b = b || 0; k.loft(b ? [Q(z0, 0), Q(z1 - b, 0), Q(z1, b)] : [Q(z0, 0), Q(z1, 0)], c, g); },
      bolt(x, y, z, r, c) { k.turn(x, y, [[z - 1, r], [z + 0.6, r], [z + 1, r * 0.7]], 6, c || STEEL, 0.7); },
    };
    return T;
  }
  window.THRUST_KIT.tools = tools; // models-new.js builds with the same shapes

  const add = (name, title, text, build) => window.THRUST_KIT.add(name, { id: 'z', name: title, text, build });

  // ------------------------------------------------------------------ hound
  add('hound', 'Bear trap', 'Mostly jaw: two steel mandibles hung on a red skull, with burning eyes and just enough engine behind to throw it at you.', function (Kit) {
    const k = Kit(11), T = tools(k);
    // the frame, and a black throat between the jaws
    T.hull([[-19, 4, 2, -7, -1, 3], [-11, 7, 4, -7, 0, 5], [4, 9, 5, -7, 0, 4], [12, 6, 3, -5, -1, 1]], IRON, 0.4);
    k.mirror(s => {
      // haunch: a blade swept back, dark steel under a red guard
      T.blade([[3, 8 * s, 4, -5, 6], [-8, 13.5 * s, 4.2, -5, 6], [-21, 16.8 * s, 0.4, -2, 1]], GUN, 0.6);
      T.blade([[2, 9 * s, 2.6, 2, 9], [-7, 13 * s, 2.7, 2, 9], [-14.5, 15 * s, 0.6, 2, 4.5]], RED, 0.35);
      // engine
      k.tube([[-23, 3.1, 3.1, 1], [-21.5, 4, 4, 1], [-15, 4.4, 4.6, 1], [-8, 3.4, 3.8, 1]], GUN, 0.55, { y: 6 * s, n: 10 });
      k.tube([[-24.4, 2.2, 2.2, 1], [-22.6, 2.9, 2.9, 1]], HOT, 1.95, { y: 6 * s, n: 8 });
      k.box(-18, -11, s * 6 - 1.3, s * 6 + 1.3, 4, 7, IRON, 0.5, 0.6);
      // mandible: heavy at the hinge, hooked at the tip
      T.blade([[1, 9 * s, 3.4, -5, 8], [9, 13.2 * s, 4.1, -5, 10], [17, 12.6 * s, 3.6, -5, 9], [23.5, 8.6 * s, 2.4, -4, 6.5], [27, 3 * s, 0.3, -2, 1.5]], [STEEL, PALE, PALE, BONE], 0.55);
      k.turn(4, 10.6 * s, [[4, 3.4], [10.6, 3.4], [11.6, 2.5]], 8, IRON, 0.6);
      k.turn(4, 10.6 * s, [[8, 1.3], [12.4, 1.3]], 6, STEEL, 0.8);
      // teeth
      T.blade([[10.4, 11.4 * s, 2.4, 0, 8.6], [13, 4.2 * s, 0.25, 2, 4]], BONE, 0.45);
      T.blade([[15.6, 11.2 * s, 2.4, 0, 8.4], [17.8, 4 * s, 0.25, 2, 4]], BONE, 0.45);
      T.blade([[20.4, 9.4 * s, 1.9, 0, 6.6], [21.8, 3.6 * s, 0.25, 1, 3]], BONE, 0.45);
    });
    // the skull: a dark brow under two red cheek plates split by a steel keel
    T.hull([[-12, 3, 1.4, 0, 4, 7], [-6, 7, 4, 0, 5, 9.6], [2, 8.6, 5, 0, 5.4, 10], [9, 6.6, 3.6, 0, 4, 7.6], [13, 3, 1.4, 0, 2, 4]], GUN, 0.55);
    k.mirror(s => {
      k.slab(T.flip([[-14.5, 1], [-9, 6.4], [-2, 9.2], [3.4, 7.4], [9, 4], [13, 1]], s), 3, 12.6, RED, 0.38, 2.2);
      T.slot(4.4, 5.4 * s, -0.55 * s, 8, 1.6, 14, HOT, 2, BLACK, 1);
      k.seam([[-7, 1.2 * s], [-5.4, 8 * s]], 0.8, 1.5);
    });
    T.blade([[-15, 0, 1, 4, 10], [-3, 0, 1.5, 6, 16.4], [6, 0, 1.2, 4, 15], [15.5, 0, 0.2, 2, 4]], STEEL, 0.7);
    // neck plates
    for (let i = 0; i < 3; i++) k.box(-20 + i * 3.4, -17.8 + i * 3.4, -2.6 - i * 0.4, 2.6 + i * 0.4, 0, 6 + i * 1.6, i === 1 ? OXIDE : GUN, 0.5, 0.7);
    return k.done();
  });

  // ------------------------------------------------------------------ sentry
  add('sentry', 'Siege plate', 'A cannon behind a thick pale wall of armour; behind that wall there is only hot pipework and open vents.', function (Kit) {
    const k = Kit(23), T = tools(k);
    k.turn(0, 0, [[-10, 26], [-5, 30], [0, 30], [1.5, 28.5]], 16, IRON, 0.35, { crease: 0 });
    // side vents: a glowing bed under radial fins, open to the sky
    k.mirror(s => {
      const a0 = 74 * DEG, a1 = 128 * DEG;
      T.arc(0, 0, 18, 31, a0 * s, a1 * s, 0, 3.2, VENT, 2.75, 0, 5);
      T.arc(0, 0, 30.5, 33.5, (a0 - 0.03) * s, (a1 + 0.03) * s, -6, 6.5, GUN, 0.5, 1, 5);
      T.arc(0, 0, 16, 19, (a0 - 0.03) * s, (a1 + 0.03) * s, 0, 9, IRON, 0.4, 1, 5);
      for (let i = 0; i <= 7; i++) k.at(0, 0, (a0 + (a1 - a0) * i / 7) * s, () => k.box(18, 31.5, -1.35, 1.35, 0, 7.4, GUN, 0.5, 0.45));
      // rear exhaust: an open stack
      const ex = -21.5, ey = 14 * s;
      k.turn(ex, ey, [[-4, 7.5], [3, 7.5]], 14, VOID, 0.1);
      k.turn(ex, ey, [[2, 5.6], [4, 5.6], [5, 2.5]], 14, VENT, 2.75);
      T.arc(ex, ey, 5.8, 8.4, 0, TAU, -4, 10, GUN, 0.6, 0.9, 14);
      k.at(ex, ey, 0.6 * s, () => { for (const y of [-3.2, 0, 3.2]) k.box(-6, 6, y - 0.9, y + 0.9, 5, 9, GUN, 0.5, 0.3); });
      // coolant lines from the breech to the vents
      T.pipe([[-7, 8 * s, 14], [-10, 14 * s, 13], [-7, 19 * s, 10], [-6, 21 * s, 7]], 1.5, COPPER, 0.7);
      T.pipe([[-13, 6 * s, 13], [-17, 9 * s, 12], [-20, 9.5 * s, 9]], 1.5, COPPER, 0.7);
    });
    // the back: a bare transformer block
    k.box(-32, -20, -5.5, 5.5, -6, 8, IRON, 0.4, 1.4);
    for (let i = 0; i < 4; i++) k.box(-31 + i * 2.8, -29.6 + i * 2.8, -4.8, 4.8, 6, 10, GUN, 0.6, 0.4);
    // turret drum
    k.turn(0, 0, [[0, 17.5], [9, 17], [11.5, 14.5]], 20, GUN, 0.45);
    k.ringSeam(0, 0, 15.6, 40, 0.8, 1);
    // the wall: five thick blocks each side in two steps, tallest beside the gun
    k.mirror(s => {
      const B = (r0, r1, a, b, z0, z1, c, g, bv) => T.block(r0, r1, Math.min(a * s, b * s) * DEG, Math.max(a * s, b * s) * DEG, z0, z1, c, g, bv);
      B(20, 37, 9.5, 39.5, -8, 17, PALE, 0.3, 2.2);
      B(20, 35.5, 51, 71, -8, 13, PALE, 0.3, 2.2);
      B(13.5, 20.5, 17, 68, 2, 21, OXIDE, 0.35, 1.8);
      k.seam([[20 * Math.cos(24 * DEG), 20 * Math.sin(24 * DEG) * s], [36 * Math.cos(24 * DEG), 36 * Math.sin(24 * DEG) * s]], 0.9, 1.8);
      // shield emitters: a horn at each end of the arc, and a lamp in each front block
      const c = Math.cos(45 * DEG), q = Math.sin(45 * DEG) * s;
      T.blade([[19 * c, 19 * q, 2.4, 0, 19], [29 * c, 29 * q, 3.8, -4, 19], [37 * c, 37 * q, 4, -4, 17], [46 * c, 46 * q, 1.4, -2, 7]], GUN, 0.6);
      T.bead(33 * c, 33 * q, 2.7, 20.5, HOT, 2, STEEL, 12);
      T.slot(29 * Math.cos(24 * DEG), 29 * Math.sin(24 * DEG) * s, (24 * s + 90) * DEG, 8, 1.4, 18.6, HOT, 1.85);
      k.turn(29 * Math.cos(62 * DEG), 29 * Math.sin(62 * DEG) * s, [[10, 1.7], [13.4, 1.7]], 6, STEEL, 0.7);
    });
    // the gun
    k.slab([[-15, -6], [-11, -8.5], [9, -8.5], [15, -5.5], [15, 5.5], [9, 8.5], [-11, 8.5], [-15, 6]], 8, 25, GUN, 0.5, 2.2);
    k.box(-11, 6, -4.4, 4.4, 24, 28.5, PLATE, 0.5, 1.2);
    k.seam([[-6, -8], [-6, 8]], 0.8, 1.4); k.seam([[1, -8], [1, 8]], 0.8, 1.4);
    k.tube([[12, 6.4, 6.4, 17], [24, 6, 6, 17], [25, 4.6, 4.6, 17], [39, 4.4, 4.4, 17]], PLATE, 0.7, { n: 14 });
    for (const x of [16, 20.5]) k.tube([[x, 7.4, 7.4, 17], [x + 2.2, 7.4, 7.4, 17]], IRON, 0.6, { n: 14 });
    k.tube([[37, 5, 5, 17], [47, 5, 5, 17]], [0.7, 0.03, 0.012], 1.7, { n: 12 }); k.tube([[37, 2.4, 5.4, 17], [47, 2.4, 5.4, 17]], [1, 0.2, 0.07], 2, { n: 12 });
    k.tube([[34, 5.6, 5.6, 17], [35, 6.8, 6.8, 17], [39.4, 6.8, 6.8, 17]], GUN, 0.7, { n: 14 });
    k.tube([[43, 7.2, 7.2, 17], [47.4, 7.2, 7.2, 17], [48, 6.2, 6.2, 17]], GUN, 0.7, { n: 14 });
    k.mirror(s => k.box(37, 45, s > 0 ? 4.4 : -6.8, s > 0 ? 6.8 : -4.4, 13, 20, IRON, 0.6, 0.8));
    return k.done();
  });

  // ------------------------------------------------------------------ burr
  add('burr', 'Iron urchin', 'A cast-iron ball bristling with ground steel spikes; when it gives up, the spikes wrap flat round it and leave a bare green core.', function (Kit, opt) {
    const folded = !!(opt && opt.folded), k = Kit(37), T = tools(k), N = 12;
    // a curved plate of the shell: angles a0..a1 round, e0..e1 up from the rim
    const shell = (a0, a1, e0, e1, r0, r1, c, g) => {
      const P = (a, e, r) => [Math.cos(a) * Math.cos(e) * r, Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r], q = 0.05;
      const am = (a0 + a1) / 2, ring = (r, i) => [P(a0 + i, e0 + i, r), P(am, e0 + i, r), P(a1 - i, e0 + i, r), P(a1 - i, e1 - i, r), P(am, e1 - i, r), P(a0 + i, e1 - i, r)];
      k.loft([ring(r0, 0), ring(r1 - 0.8, 0), ring(r1, q)], c, g);
    };
    if (!folded) {
      const LEN = [45, 40, 44, 38, 45, 41, 43, 38, 45, 40, 44, 39];
      k.ball(0, 0, 0, 16.4, 1, [1, 0.05, 0.02], 1.9, 18); // the glow between the plates
      for (let i = 0; i < 6; i++) shell(i / 6 * TAU + 0.06, (i + 1) / 6 * TAU - 0.06, 0.62, 1.12, 13, 18.6, i % 2 ? GUN : IRON, 0.5);
      for (let i = 0; i < N; i++) shell((i - 0.5) / N * TAU + 0.05, (i + 0.5) / N * TAU - 0.05, -0.5, 0.5, 13, 18.4, i % 2 ? IRON : GUN, 0.5);
      k.turn(0, 0, [[14, 6.6], [18.4, 6.4], [19.6, 5]], 6, IRON, 0.55);
      for (let i = 0; i < N; i++) { // the long spikes: dark root, bright ground point
        const a = i / N * TAU, L = LEN[i], up = i % 2 ? 4 : -2;
        k.at(0, 0, a, () => {
          k.tube([[15, 3.9, 3.9, up], [19.4, 3.9, 3.9, up], [20.8, 3.1, 3.1, up]], BLACK, 0.6, { n: 8 });
          T.blade([[17, 0, 3.5, up - 3, up + 4], [31, 0, 2.6, up - 2, up + 3], [L, 0, 0.15, up, up + 0.3]], [GUN, PALE], 0.75);
        });
      }
      for (let i = 0; i < 6; i++) k.at(0, 0, (i + 0.5) / 6 * TAU + 0.02, () => { // short ones standing up toward the viewer
        k.tube([[10.6, 2.6, 2.6, 13], [13, 2.4, 2.4, 15]], BLACK, 0.6, { n: 8 });
        T.blade([[11, 0, 2.1, 11, 18], [17.5, 0, 1.5, 19, 23], [25, 0, 0.15, 28, 28.4]], [STEEL, PALE], 0.75);
      });
      k.turn(0, 0, [[18, 3.4], [22, 2.8], [30, 0.1]], 4, PALE, 0.7, { rot: 0.4 });
    } else {
      k.turn(0, 0, [[-12, 14], [-3, 19], [1, 19], [3, 17]], 24, IRON, 0.4);
      // the core: one smooth bead, brighter toward the middle
      for (let i = 0; i < 12; i++) { const t = i / 11, r = 14.4 * Math.sqrt(1 - t * t * 0.96); k.turn(0, 0, [[0, r], [4 + 10 * t, r]], 24, [0.01 + 0.2 * t * t * t, 0.16 + 0.84 * t * t, 0.03 + 0.2 * t * t], 1.55 + 0.42 * t); }
      T.arc(0, 0, 14.2, 16.6, 0, TAU, -2, 8.5, BLACK, 0.5, 0.7, 24);
      for (let i = 0; i < N; i++) { // the same spikes, laid flat round the rim like a closed iris
        const a = i / N * TAU, P = (r, t) => [Math.cos(a + t) * r, Math.sin(a + t) * r];
        const p = P(17.2, 0), q = P(19.8, 0.3), r = P(21.6, 0.62), e = P(22.8, 0.86);
        T.blade([[...p, 2.6, 0, 7.5], [...q, 2.4, 0, 6.5], [...r, 1.6, 0, 5], [...e, 0.3, 0, 2]], [GUN, PLATE, PALE], 0.55);
      }
      for (let i = 0; i < 3; i++) k.at(0, 0, i / 3 * TAU + 0.3, () => T.blade([[15.5, 0, 1.5, 6, 12], [10, 0, 1.2, 12, 16], [5.6, 0, 0.5, 14.6, 17]], BLACK, 0.5));
    }
    return k.done();
  });

  // ------------------------------------------------------------------ magpie
  add('magpie', 'Quick fingers', 'A little white-shouldered bird of a ship with feathered wingtips, a long forked tail and a gold purse on its back.', function (Kit) {
    const k = Kit(41), T = tools(k), INK = [0.022, 0.034, 0.085], SHEEN = [0.05, 0.15, 0.46], WHITE = [0.95, 0.96, 0.98];
    k.mirror(s => {
      // feathers: three blue blades fanned from the shoulder
      T.blade([[1, 9 * s, 2.4, -2, 3], [-7, 13 * s, 2.2, -2, 2.8], [-12, 14.2 * s, 1.7, -2, 1.8], [-15, 14.8 * s, 0.5, -1, 0]], [SHEEN, SHEEN, WHITE], 0.5);
      T.blade([[-2, 8 * s, 2.4, -2, 2.4], [-9, 10 * s, 2.1, -2, 2], [-13.4, 10.5 * s, 1.6, -2, 1.2], [-16.4, 10.7 * s, 0.5, -1, -0.4]], [SHEEN, SHEEN, WHITE], 0.5);
      // white shoulder
      k.slab(T.flip([[9, 3], [6.5, 8], [1.5, 12], [-4, 12.4], [-6, 9], [-5.5, 3]], s), 0, 5, WHITE, 0.2, 1.3);
      k.seam([[2, 4 * s], [0, 11.6 * s]], 0.7, 1);
      T.slot(1.2, 9 * s, -0.75 * s, 2.8, 0.9, 6, ICE, 1.95, INK, 0.8);
      // tail: a long fork, white-edged
      T.blade([[-9, 1.8 * s, 1.7, -1, 4], [-15, 2.6 * s, 1.5, -1, 3], [-21, 4.2 * s, 0.3, 0, 0.8]], [WHITE, SHEEN], 0.5);
      // engine beside the tail root
      k.tube([[-12.4, 1.8, 1.8, 2], [-11, 2.2, 2.2, 2], [-5, 2, 2.2, 2.6]], PLATE, 0.6, { y: 5 * s, n: 8 });
      k.tube([[-14, 1.2, 1.2, 2], [-12, 1.7, 1.7, 2]], ICE, 2, { y: 5 * s, n: 8 });
      // gold claws tucked under the chin
      T.blade([[11, 4 * s, 1.3, -1, 3.6], [16, 4.4 * s, 1.2, -1, 3.4], [20, 1.5 * s, 0.25, 0, 1]], GOLD, 0.8);
    });
    // body and head
    T.hull([[-13, 1.4, 0.5, -2, 2, 4], [-6, 3.6, 1.4, -3, 3, 7], [3, 4.6, 2, -3, 4, 9], [9, 4.2, 1.8, -3, 4, 9], [14, 3, 1.2, -2, 3, 6.4], [17, 1.2, 0.4, -1, 1.5, 3]], INK, 0.7);
    k.slab([[16, -1.4], [16, 1.4], [13, 3], [8, 3.2], [6.6, 0], [8, -3.2], [13, -3]], 5, 9.8, WHITE, 0.35, 0.9);
    T.slot(12.2, 0, Math.PI / 2, 3.2, 1.1, 10.8, ICE, 2, INK, 0.7);
    // the purse: a gold dome in a ring that blinks when it is about to jump
    k.turn(-0.5, 0, [[4, 5.2], [9.4, 5.2], [10, 4.8]], 16, INK, 0.6);
    T.arc(-0.5, 0, 4, 4.6, 0, TAU, 6, 10.4, [1, 0.45, 0.06], 2.95, 0, 16);
    k.ball(-0.5, 0, 9.5, 3.9, 0.8, GOLD, 0.85, 14);
    return k.done();
  });

  // ------------------------------------------------------------------ anchor
  add('anchor', 'Mooring post', 'A squat iron bollard on four splayed feet, wound with copper, its throat open toward its twin.', function (Kit) {
    const k = Kit(53), T = tools(k);
    k.turn(0, 0, [[-10, 13], [-6, 16.5], [0, 16.5], [2, 15]], 8, IRON, 0.4, { rot: TAU / 16 });
    for (const [a, len] of [[48, 24.5], [-48, 24.5], [135, 25], [-135, 25]]) {
      k.at(0, 0, a * DEG, () => { // a leg and its weighted foot
        T.hull([[9, 5, 3, -7, 2, 9], [16, 4.6, 2.8, -7, 1, 6], [22, 4, 2.4, -7, 0, 4]], GUN, 0.45);
        k.slab([[16.5, -5.6], [len - 2, -6.4], [len + 1, -3], [len + 1, 3], [len - 2, 6.4], [16.5, 5.6]], -8, 6, PLATE, 0.4, 1.6);
        k.box(17.4, len - 1.8, -4, -2, 5, 7, OXIDE, 0.35, 0.4); k.box(17.4, len - 1.8, 2, 4, 5, 7, OXIDE, 0.35, 0.4);
      });
      T.bead(Math.cos(a * DEG) * 20.4, Math.sin(a * DEG) * 20.4, 1.5, 8.6, AMBER, 2.95, BLACK, 8);
    }
    // copper winding round the back three quarters, in three steps
    T.arc(0, 0, 11, 15.4, 42 * DEG, 318 * DEG, 0, 8, COPPER, 0.75, 1.2, 18);
    T.arc(0, 0, 9, 13, 40 * DEG, 320 * DEG, 0, 13, IRON, 0.5, 1.2, 18);
    for (let i = 0; i < 9; i++) k.at(0, 0, (60 + i * 30) * DEG, () => k.box(10.4, 16.2, -0.9, 0.9, 2, 10, GUN, 0.6, 0.4));
    // counterweight at the back
    k.slab([[-13, -5.5], [-19, -4.4], [-21, 0], [-19, 4.4], [-13, 5.5]], -4, 15, PLATE, 0.45, 1.8);
    k.seam([[-17, -5], [-17, 5]], 0.8, 1.4);
    // the throat: a glowing trough from the core out to +x between two thick jaws
    k.box(0, 22, -4, 4, -6, 2, VOID, 0.1, 0);
    k.box(2, 22, -2.2, 2.2, 0, 3.2, [0.7, 0.03, 0.012], 1.7, 0); k.box(2, 22, -0.9, 0.9, 0, 4, [1, 0.16, 0.06], 2, 0);
    k.mirror(s => {
      k.slab(T.flip([[10.2, 3.2], [21, 3], [24, 4.6], [22, 8], [12, 9.6], [9.4, 8.6]], s), -6, 14, PALE, 0.35, 1.8);
      k.seam([[13, 3 * s], [13, 10 * s]], 0.8, 1.6);
      k.box(14.5, 20.5, s > 0 ? 4.8 : -7, s > 0 ? 7 : -4.8, 13, 15, OXIDE, 0.35, 0.4);
    });
    // the core
    k.turn(0, 0, [[0, 8.8], [9, 8.8]], 16, VOID, 0.1);
    T.arc(0, 0, 4.4, 6.4, 0, TAU, 4, 12.6, COPPER, 0.75, 0.9, 16);
    k.turn(0, 0, [[8, 4.2], [10, 4.2]], 16, [0.75, 0.035, 0.015], 1.75);
    k.turn(0, 0, [[9, 2.8], [11.5, 2.6]], 14, [1, 0.1, 0.035], 1.95);
    k.turn(0, 0, [[11, 1.4], [12.4, 1.2]], 10, [1, 0.34, 0.16], 2);
    T.arc(0, 0, 6.8, 9.4, 0, TAU, 4, 16, GUN, 0.65, 1, 16);
    return k.done();
  });

  // ------------------------------------------------------------------ courier
  add('courier', 'Armoured mail', 'A pale battering-ram nose pulling a thin rack of lit cargo: solid from the front, open from the side.', function (Kit) {
    const k = Kit(67), T = tools(k), CREAM = [0.82, 0.8, 0.72], BAY = [0.1, 0.42, 1];
    // keel
    T.hull([[-37, 5, 3, -7, 0, 5], [-24, 7, 4, -7, 1, 6], [14, 7, 4, -7, 1, 6], [30, 5, 3, -6, 0, 4]], IRON, 0.4);
    // cargo racks: three lit bays a side, with a crate in each and only a thin rail outside
    k.mirror(s => {
      const Y = (a, b) => s > 0 ? [a, b] : [-b, -a];
      k.box(-23, 13, ...Y(3.5, 11), -6, -0.5, VOID, 0.1, 0);
      for (let i = 0; i < 3; i++) {
        const x = -22 + i * 11.8;
        k.box(x + 0.6, x + 10.2, ...Y(4, 10.2), -3, 0.6, BAY, 2.85, 0);
        k.box(x + 1.6, x + 9.2, ...Y(3.6, 7.3), 0, 6.4, i === 1 ? COPPER : GOLD, 0.7, 0.9);
        k.seam([[x + 5.4, 4 * s], [x + 5.4, 7.3 * s]], 0.8, 1.2);
      }
      for (let i = 0; i < 4; i++) k.box(-23.4 + i * 11.8, -21.6 + i * 11.8, ...Y(3.5, 11.2), -4, 6.4, GUN, 0.55, 0.5);
      k.box(-23, 13.6, ...Y(10.4, 11.8), -4, 3.6, PLATE, 0.6, 0.4);
    });
    // spine over the keel
    T.hull([[-26, 3.4, 2.2, 3, 8, 11], [-20, 4, 2.6, 3, 9, 12.5], [12, 4.2, 2.8, 3, 9.5, 13.5], [18, 5, 3, 3, 9, 12]], CREAM, 0.35);
    for (const x of [-15.3, -3.5, 8.3]) k.seam([[x, -4.2], [x, 4.2]], 0.8, 1.6);
    k.box(-19, 7, -0.9, 0.9, 12, 14, OXIDE, 0.35, 0.3);
    // the nose: two layers of thick plate on a dark core, a steel cutwater in front
    T.hull([[11, 9, 6, -8, 3, 8], [18, 12.4, 8, -9, 4, 11], [30, 12, 7, -9, 3, 10], [38, 7.6, 4, -7, 1, 6], [40.5, 4, 2, -4, 0, 3]], GUN, 0.5);
    k.mirror(s => {
      k.slab(T.flip([[10, 6.5], [15, 13], [28, 13], [35, 9.8], [36, 1], [17, 1.6]], s), 2, 14, CREAM, 0.32, 2.6);
      k.slab(T.flip([[13.5, 4.4], [18, 9.6], [26, 9.4], [30, 7.6], [30, 1], [17, 1.4]], s), 10, 18, PALE, 0.3, 1.6);
      k.seam([[25, 13 * s], [27.4, 2 * s]], 0.9, 1.6);
      k.box(17, 24, s > 0 ? 11 : -12.4, s > 0 ? 12.4 : -11, 11, 13.6, OXIDE, 0.35, 0.3);
      T.bolt(17.4, 6 * s, 18, 1.1); 
    });
    k.box(15.5, 27.5, -1.3, 1.3, 12, 19.4, STEEL, 0.6, 0.6);
    // one prow across the whole front, in two steps
    k.slab([[29, -11.6], [36, -9.4], [41.4, -5], [43, 0], [41.4, 5], [36, 9.4], [29, 11.6]], -4, 15, PALE, 0.35, 3.4);
    k.slab([[27.6, -6], [34, -5], [37.6, 0], [34, 5], [27.6, 6]], 12, 19.5, CREAM, 0.35, 1.8);
    k.seam([[30.6, -12], [30.6, -6]], 0.9, 1.6); k.seam([[30.6, 6], [30.6, 12]], 0.9, 1.6);
    // engine block
    k.slab([[-24, -8], [-24, 8], [-28, 10.5], [-36, 10], [-38, 7.5], [-38, -7.5], [-36, -10], [-28, -10.5]], -6, 9, CREAM, 0.35, 2.2);
    k.box(-34.5, -27, -5, 5, 8, 12, GUN, 0.5, 1.2);
    for (let i = 0; i < 3; i++) k.box(-33.4 + i * 2.2, -32.4 + i * 2.2, -4, 4, 11, 13.4, IRON, 0.5, 0.2);
    for (const y of [-6.4, 0, 6.4]) {
      k.tube([[-41.4, 2.6, 3, 1.5], [-40, 3.1, 3.6, 1.5], [-35, 2.8, 3.4, 1.5]], GUN, 0.65, { y, n: 10 });
      k.tube([[-43, 1.6, 1.8, 1.5], [-41, 2.3, 2.6, 1.5]], ICE, 2, { y, n: 8 });
    }
    k.mirror(s => {
      k.slab(T.flip([[-27, 9], [-33, 13], [-40, 13], [-37, 9]], s), 0, 5, GUN, 0.5, 1);
      T.slot(-31.4, 7.9 * s, 0, 5, 1.4, 10.4, ICE, 1.8);
    });
    return k.done();
  });

  // ------------------------------------------------------------------ kiln
  add('kiln', 'Blast furnace', 'A round steelworks under way: an open crucible at the heart, a duct to every gate, and a rim of breaker blocks worn bright on rock.', function (Kit, opt) {
    const R = (opt && opt.R) || 115, n = (opt && opt.n) || 3, k = Kit(79), T = tools(k), step = TAU / n, pr = R - 16;
    const BUMP = [0.35, 0.35, 0.36], SOOT = [0.045, 0.043, 0.045], HULL = [0.18, 0.172, 0.168], WARM = [0.31, 0.285, 0.265], RUST = [0.35, 0.045, 0.022], MELT = [1, 0.26, 0.035], SLAG = [0.03, 0.022, 0.02];
    const rH = R * 0.29, rIn = R - 53, hs = Math.asin(33 / pr), hb = Math.acos((R * R + pr * pr - 31 * 31) / (2 * R * pr)), pol = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
    // hull pan
    k.turn(0, 0, [[-10, R - 12], [-4, R + 2], [0, R + 2], [1, R]], 46, SOOT, 0.35);

    for (let i = 0; i < n; i++) {
      const a = i * step, [px, py] = pol(pr, a);
      // ---- the gate: black socket, stepped collar (thin where it meets the rim), clamps on the inboard side
      T.cup(px, py, 26, 28, -10, 13, 1.4, WARM, 0.6, 0.8, 36, VOID);
      const m = 24;
      for (let j = 0; j < m; j++) {
        const b0 = a + j / m * TAU, b1 = a + (j + 1) / m * TAU, inb = (1 - Math.cos((b0 + b1) / 2 - a)) / 2;
        if (inb > 0.3) T.arc(px, py, 29, 34.5, b0, b1, -4, 9, j % 2 ? RUST : SOOT, 0.4, 1, 1);
      }
      for (let j = 0; j < 5; j++) { const b = a + Math.PI + (j - 2) * 0.52; k.at(px, py, b, () => { T.crate(27.4, 37, -3, 3, 0, 15.5, HULL, 0.5, 1.2); T.crate(29, 33, -1.6, 1.6, 15, 17, STEEL, 0.7); }); }

      // ---- the duct from the crucible to the gate, with a run of melt showing between its ribs
      const d0 = rH + 7, d1 = pr - 33;
      k.at(0, 0, a, () => {
        T.crate(d0, d1, -11, 11, 0, 13, HULL, 0.45, 1.5);
        T.crate(d0 + 1, d1 - 2, -3.4, 3.4, 8, 14, MELT, 1.8, 0);
        T.crate(d0, d1, -7.5, -3.4, 8, 18, WARM, 0.5, 1); T.crate(d0, d1, 3.4, 7.5, 8, 18, WARM, 0.5, 1);
        const ribs = Math.max(2, Math.round((d1 - d0) / 9));
        for (let j = 0; j <= ribs; j++) { const x = d0 + 1.5 + (d1 - d0 - 5) * j / ribs; T.crate(x - 1.3, x + 1.3, -12.5, 12.5, 2, 20, j % 2 ? HULL : PLATE, 0.6, 0.8); }
      });

      // ---- the sector between this gate and the next
      const s0 = a + hs, s1 = a + step - hs, mid = a + step / 2, wide = s1 - s0;
      const nb = 2 * Math.round((step - 2 * hb) * R / 34) + 1; // breaker blocks on the rim
      for (let j = 0; j < nb; j++) {
        // wide rams and narrow fillers, reaching out unevenly
        const at = q => a + hb + (step - 2 * hb) * (q + (q % 2 ? 0.24 : 0) - 0.24 * q / nb) / nb, b0 = at(j), b1 = at(j + 1), big = j % 2 === 0, far = [9, 6, 11, 7, 9.5][(j / 2 + i * 2) % 5];
        T.block(R - 13, R + (big ? far : 4), b0 + 0.004, b1 - 0.004, -7, big ? 8 + far * 0.6 : 9, big ? BUMP : HULL, big ? 0.55 : 0.5, 2.2);
        if (big) k.seam([pol(R - 5, b0 + 0.01), pol(R - 5, b1 - 0.01)], 1.2, 1.8);
        if (!big) { const [x, y] = pol(R - 4, (b0 + b1) / 2); T.stud(x, y, 1.6, 11.6, AMBER, 2.95, BLACK); }
      }
      T.arc(0, 0, R - 19, R - 14.5, s0, s1, 0, 15, WARM, 0.5, 1.2, Math.ceil(wide / 0.13)); // rail behind them
      T.arc(0, 0, R - 48, R - 20.5, s0 + 0.1, s1 - 0.1, 0, 7, HULL, 0.4, 1.4, Math.ceil(wide / 0.13)); // deck
      for (const q of [0.25, 0.5, 0.75]) { const t = s0 + wide * q; k.seam([pol(R - 48, t), pol(R - 20, t)], 1.1, 1.6); }

      // inner deck: plates between the ducts, stepping up to the crucible
      const w0 = a + 13.5 / rIn, w1 = a + step - 13.5 / rIn, ip = Math.max(2, Math.round((w1 - w0) / 0.42));
      for (let j = 0; j < ip; j++) {
        const b0 = w0 + (w1 - w0) * j / ip + 0.012, b1 = w0 + (w1 - w0) * (j + 1) / ip - 0.012, c = (j + i) % 3 === 1 ? RUST : HULL;
        T.block(rH + 14, rIn + 2, b0, b1, 0, 11 + (j % 2) * 2.5, c, 0.4, 1.8);
      }
      if (rIn - rH > 40) for (let j = 0; j < ip; j++) { // the larger hull carries a second row of hatches
        const t = w0 + (w1 - w0) * (j + 0.5) / ip; k.seam([pol(rH + 30, t - 0.17), pol(rH + 30, t + 0.17)], 1.1, 1.6); k.at(...pol((rH + rIn) / 2 + 9, t), t, () => { T.crate(-6, 6, -6.5, 6.5, 8, 16.5, WARM, 0.5, 1.4); T.crate(-3.4, 3.4, -4, 4, 15, 18, SOOT, 0.4, 0.6); });
      }

      // ---- what stands on the sector, different on each
      const [cx, cy] = pol(R - 34, mid), kind = i % 5;
      if (kind === 0) { // chimneys
        k.at(cx, cy, mid, () => {
          T.crate(-12, 11, -31, 31, 5, 12, WARM, 0.45, 1.6);
          for (const [y, r, h] of [[-20, 8.5, 27], [0, 10, 32], [20, 8.5, 27]]) {
            k.turn(0, y, [[8, r + 1.6], [14, r + 1.6], [16, r - 0.4]], 16, HULL, 0.5);
            k.turn(0, y, [[16, r - 2.4], [17, r - 2.4]], 12, VOID, 0.1); k.turn(0, y, [[16, r * 0.42], [18, r * 0.42]], 10, [0.55, 0.05, 0.008], 1.45);
            T.cup(0, y, r - 2.4, r, 4, h, 16.4, HULL, 0.55, 0.8, 18);
            T.cup(0, y, r - 0.8, r + 1.3, 4, h - 4, 10, PLATE, 0.65, 0.6, 18);
          }
          T.pipe([[-11, -10, 14], [-3, -10, 15], [10, -10, 13]], 2, COPPER, 0.6); T.pipe([[-11, 10, 14], [-3, 10, 15], [10, 10, 13]], 2, COPPER, 0.6);
        });
      } else if (kind === 1) { // ore hopper, with broken rock in it and a crusher drum
        k.at(cx, cy, mid, () => {
          T.crate(-12, 12, -31, 12, 5, 8, VOID, 0.1, 0);
          T.crate(-14.5, -11, -33, 14, 4, 20, RUST, 0.4, 1.2); T.crate(11, 14, -33, 14, 4, 20, RUST, 0.4, 1.2);
          T.crate(-12, 12, -34, -30.5, 4, 20, PLATE, 0.5, 1.2); T.crate(-12, 12, 11, 14.5, 4, 20, PLATE, 0.5, 1.2);
          const rock = [[-6, -25, 6], [5, -24, 5.4], [-3, -15, 6.6], [7, -14, 4.8], [-7, -5, 5.2], [3, -4, 6.6], [-4, 5, 5.4], [7, 6, 4.6], [0, -20, 4]];
          rock.forEach(([x, y, r], j) => k.turn(x, y, [[6, r], [10 + j % 3, r * 0.95], [13 + j % 3 * 1.6, r * 0.45]], 5 + j % 3, j % 4 === 2 ? [0.3, 0.17, 0.05] : [0.13, 0.135, 0.15], 0.15, { rot: j * 1.7 }));
          T.crate(-13, 13, 17, 33, 4, 11, HULL, 0.45, 1.4);
          k.tube([[-11, 6, 6, 14], [11, 6, 6, 14]], STEEL, 0.7, { y: 25, n: 12 });
          for (let x = -9; x <= 9; x += 4.5) k.tube([[x - 0.9, 7.2, 7.2, 14], [x + 0.9, 7.2, 7.2, 14]], IRON, 0.6, { y: 25, n: 10 });
        });
      } else if (kind === 2) { // radiator bank, glowing between the fins
        k.at(cx, cy, mid, () => {
          for (const y0 of [-32, 2]) {
            T.crate(-13, 12, y0, y0 + 30, 5, 9, SOOT, 0.3, 1);
            T.crate(-10, 9, y0 + 2, y0 + 28, 8, 10, [0.85, 0.15, 0.02], 1.5, 0);
            for (let y = y0 + 1.6; y < y0 + 30; y += 3.7) T.crate(-12, 11, y - 0.9, y + 0.9, 8, 18, PLATE, 0.55, 0.4);
            T.crate(-14, -10.5, y0, y0 + 30, 6, 20, RUST, 0.4, 1); T.crate(9.5, 13, y0, y0 + 30, 6, 20, HULL, 0.5, 1);
          }
        });
      } else if (kind === 3) { // tank farm
        k.at(cx, cy, mid, () => {
          for (const x of [-7.5, 6.5]) for (const y of [-19, 1.5]) {
            T.hull([[x - 6, 9.5, 7, 4, 6, 8, y], [x + 6, 9.5, 7, 4, 6, 8, y]], SOOT, 0.4);
          }
          for (const x of [-7, 7]) { const L = [[-31, 4], [-28, 6.4], [6, 6.4], [9, 4]];
            k.loft(L.map(([y, r]) => k.ngon(12, r).map(p => [x + p[0], y, 13 + p[1]])), x < 0 ? PLATE : WARM, 0.6, { crease: 50 });
            for (const y of [-21, -1]) T.crate(x - 7, x + 7, y - 1.1, y + 1.1, 6, 20.6, IRON, 0.6, 0.6); }
          k.turn(0, 23, [[5, 11], [14, 11], [19, 8], [21, 3]], 18, RUST, 0.45); k.turn(0, 23, [[18, 3], [24, 3], [25, 2]], 10, STEEL, 0.7);
          T.pipe([[-7, 8, 13], [-7, 13, 14], [-3, 16, 13]], 1.8, COPPER, 0.6); T.pipe([[7, 8, 13], [7, 13, 14], [3, 16, 13]], 1.8, COPPER, 0.6);
        });
      } else { // the bridge
        k.at(cx, cy, mid, () => {
          k.slab([[-13, -26], [9, -30], [13, -22], [13, 22], [9, 30], [-13, 26]], 5, 13, WARM, 0.45, 2);
          k.slab([[-9, -16], [6, -18], [10, -12], [10, 12], [6, 18], [-9, 16]], 12, 23, PLATE, 0.5, 2);
          T.crate(-6, 3, -8, 8, 21, 30, HULL, 0.5, 1.6);
          T.crate(-14, -10, -2, 2, 8, 26, IRON, 0.5, 0.8);
        });
        for (const y of [-12, -4, 4, 12]) { const c = Math.cos(mid), s = Math.sin(mid); T.slot(cx + 7 * c - y * s, cy + 7 * s + y * c, mid + Math.PI / 2, 5, 1.8, 24.6, AMBER, 2.8, BLACK, 1); }
      }
      // the copper main, running round the sector from duct to duct in the step between the decks
      const p0 = a + 14 / (R - 49), p1 = a + step - 14 / (R - 49), np = Math.ceil((p1 - p0) / 0.17), main = [];
      for (let j = 0; j <= np; j++) main.push([...pol(R - 49.5, p0 + (p1 - p0) * j / np), 12]);
      T.pipe(main, 2.5, COPPER, 0.6, 6);
      for (let j = 1; j < 6; j++) { const t = p0 + (p1 - p0) * j / 6; k.at(...pol(R - 49.5, t), t, () => T.crate(-3.6, 3.6, -1.3, 1.3, 4, 16, IRON, 0.6)); }
    }

    // ---- the crucible: a lake of melt with slag floating on it, walled in steel, under a heavy bridge
    for (let q = 0; q < 9; q++) { // one ragged outline, shrunk and heated step by step
      const t = q / 8, r = (rH + 1) * (1 - 0.66 * t), w = 0.13 * Math.min(1, t * 3), o = [];
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = r * (1 + w * (Math.sin(a * 3 + 1) * 0.6 + Math.sin(a * 5 + 4) * 0.4)); o.push([Math.cos(a) * d, Math.sin(a) * d]); }
      k.slab(o, 0, 4 + t * 2, [0.34 + 0.66 * Math.min(1, t * 1.5), 0.02 + 0.4 * t * t, 0.006 + 0.07 * t * t], 1.5 + 0.48 * t, 0);
    }
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 14; i++) { // slag
      const t = i / 14 * TAU + rnd() * 0.3, rr = rH * (i % 3 === 0 ? 0.62 : 0.87), sz = rH * (0.085 + rnd() * 0.07), o = [];
      for (let j = 0; j < 7; j++) { const b = j / 7 * TAU, q = sz * (0.75 + rnd() * 0.5); o.push([Math.cos(b) * q, Math.sin(b) * q * 0.75]); }
      k.at(...pol(rr, t), t + 1.57, () => k.slab(o, 3, 7, SLAG, 0.2, 0.8));
    }
    T.cup(0, 0, rH, rH + 5, -10, 26, 0.5, WARM, 0.6, 1.4, 48);
    T.cup(0, 0, rH + 3, rH + 12, -10, 19, 0.2, SOOT, 0.45, 1.4, 48);
    for (let i = 0; i < n * 4; i++) k.at(0, 0, (i + 0.5) / (n * 4) * TAU, () => { T.crate(rH + 1, rH + 14, -2.6, 2.6, 8, 24, i % 2 ? RUST : PLATE, 0.5, 1.1); });
    const rc = rH * 0.36; // the bridge: one beam toward each gap, a stirring hub in the middle
    for (let i = 0; i < n; i++) k.at(0, 0, (i + 0.5) * step, () => {
      T.crate(rc - 2, rH + 4, -3.8, 3.8, 17, 25, HULL, 0.5, 1.3); T.crate(rc, rH + 2, -1.3, 1.3, 24, 27.4, PLATE, 0.65, 0.5);
    });
    k.turn(0, 0, [[14, rc - 1], [18, rc + 1], [26, rc + 1], [28, rc - 1.4]], 24, HULL, 0.5);
    T.arc(0, 0, rc * 0.62, rc - 1.5, 0, TAU, 24, 31, PLATE, 0.6, 0.9, 20);
    k.turn(0, 0, [[26, rc * 0.62], [28.6, rc * 0.62]], 16, MELT, 1.85);
    k.at(0, 0, step / 4, () => { T.crate(-rc * 0.7, rc * 0.7, -1.2, 1.2, 28, 31.6, IRON, 0.6, 0.4); T.crate(-1.2, 1.2, -rc * 0.7, rc * 0.7, 28, 31.6, IRON, 0.6, 0.4); });
    return k.done();
  });
})();
