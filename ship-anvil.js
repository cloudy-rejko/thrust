// The ship of the game, "Anvil": a hull that is a hammer. One great steel blade, a dark iron body bolted behind it, one big engine. Its shield is iron too: six plates on a rail that ride round
// the hull, open at the bow, and take the blows one after the other. Cold grey at rest; what is hot is in use. See ship-hooks.js for how a look is written.
'use strict';
{
  const IRON = [0.088, 0.094, 0.108], GUN = [0.165, 0.175, 0.195], STEEL = [0.50, 0.515, 0.535], CHEEK = [0.66, 0.67, 0.68], EDGE = [0.90, 0.90, 0.89], PIT = [0.018, 0.019, 0.022], PAINT = [0.60, 0.235, 0.028], BONE = [0.62, 0.58, 0.50], SOOT = [0.075, 0.066, 0.06], COPPER = [0.46, 0.19, 0.075];
  const ARM = [0.17, 0.18, 0.20], FIRE = [1, 0.32, 0.04], LAMP = [1, 0.55, 0.16], GLASS = [0.02, 0.028, 0.036];
  const WRECK = [[150, 130, 3], [150, -120, -2.4], [-30, 70, 0.7], [-150, -40, 1.6]];
  const flip = (o, s) => o.map(p => [p[0], p[1] * s]);

  // ---- the pieces of the hull. Each is built alone for the wreck, and all of them into one mesh for the ship ----
  function blade(k, st, side) { // side: one half of it, or both
    for (const s of side ? [side] : [1, -1]) {
      k.slab(flip([[32, 0], [32, 4.5], [20.5, 19.5], [10.5, 23], [4.5, 21.5], [13.5, 10], [16, 0]], s), -5.5, 2.5, GUN, 0.5, 1.2);
      k.slab(flip([[29.5, 0.4], [29.5, 4], [19, 17.8], [10.6, 20.8], [6.5, 19.8], [15, 9.4], [17.5, 0.4]], s), 2, 8.2, CHEEK, 0.5, 2.3); // the cheek, sloped to the light
      k.slab(flip([[34, 0], [34, 4.6], [21.2, 21.2], [11, 24.8], [10.2, 22.4], [19.6, 18.6], [30.6, 3.6], [30.6, 0]], s), -3.5, 5.6, EDGE, 0.86, 1.3, { vary: 0.12 }); // the striking edge, worn bright
      k.seam(flip([[26.4, 2], [26.4, 8.4]], s), 0.8, 0.8).seam(flip([[15.2, 11], [20.6, 15.6]], s), 0.8, 0.8);
      for (const b of [[23.2, 6], [14.6, 16]]) k.turn(b[0], b[1] * s, [[7.4, 1.5], [9.2, 1.3], [9.6, 0.7]], 6, EDGE, 0.7); // bolts as big as fists
      k.tube([[2, 1.9, 1.9, 1.5], [9, 1.9, 1.9, 1.5], [9.2, 1.2, 1.2, 1.5], [15.5, 1.2, 1.2, 1.5]], EDGE, 0.9, { y: s * 9.6, n: 8 }); // the recoil rams it rides on
      if (st.bow >= 1) k.slab(flip([[29.8, 7.6], [34.6, 14.4], [22.2, 18.4], [23.4, 14.2]], s), -3.4, 6.6, EDGE, 0.9, 1.7); // one great tooth on each side
      if (st.bow >= 2) k.slab(flip([[27, 2.4], [18.4, 14.4], [12.4, 16.8], [15.2, 11.2], [21.4, 2.4]], s), 7.8, 10.6, GUN, 0.6, 1.1); // a second plate on the cheek
      if (st.bow >= 3) k.slab(flip([[24.6, 4.4], [18, 13], [16.8, 12.4], [23, 4]], s), 10.4, 11.3, FIRE, 1.55, 0); // heat that never leaves it
    }
  }
  function body(k, st) {
    k.slab([[-19, -8], [-15, -10.4], [6, -10], [15, -6.5], [15, 6.5], [6, 10], [-15, 10.4], [-19, 8]], -6, 4.5, IRON, 0.45, 1.4);
    k.slab([[-17, -6.6], [-13, -8.4], [5, -8.2], [13.5, -4.6], [13.5, 4.6], [5, 8.2], [-13, 8.4], [-17, 6.6]], 4, 8.4, GUN, 0.45, 1.4);
    k.mirror(s => { k.slab(flip([[4.4, 4.2], [-3.6, 5.2], [-12.2, 5.4], [-12.2, 7.6], [4, 7.4]], s), 8, 9.3, PAINT, 0.28, 0.4, { vary: 0.03 }); k.seam([[-4, 4 * s], [-4, 8.2 * s]], 0.7, 0.8); }); // all that is left of its paint
    // the cab: a slot of glass under a thick roof
    k.loft([k.ring([[-3, -4], [6, -4.4], [10.5, -2.4], [10.5, 2.4], [6, 4.4], [-3, 4]], 8.2, 1, 2), k.ring([[-3, -4], [6, -4.4], [10.5, -2.4], [10.5, 2.4], [6, 4.4], [-3, 4]], 11, 0.88, 2)], GLASS, 0.95, { vary: 0 });
    k.slab([[-3.6, -3.7], [5, -3.9], [8.2, -2], [8.2, 2], [5, 3.9], [-3.6, 3.7]], 10.8, 13, BONE, 0.3, 0.9);
    k.box(6.4, 7.4, -1.6, 1.6, 12.7, 13.3, PIT, 0.3, 0.1);
    // the laser: a heavy barrel over the blade
    const n = st.gun; k.box(9, 26, -1.9, 1.9, 6.5, 10.4, IRON, 0.6, 0.7); for (let i = 0; i < 2 + n; i++) k.box(11.4 + i * 2.7, 12.9 + i * 2.7, -2.9 - 0.25 * n, 2.9 + 0.25 * n, 6, 11.2 + 0.3 * n, n > 1 ? COPPER : STEEL, 0.75, 0.5);
    k.tube([[24, 2.4, 2.4, 7.6], [28.6, 2.2 + 0.25 * n, 2.2 + 0.25 * n, 7.4], [29.4, 1.8, 1.8, 7.4]], STEEL, 0.8, { n: 10 }); k.tube([[28.6, 1.25, 1.25, 7.6], [30, 1.1, 1.1, 7.6]], LAMP, 2.95, { n: 8 });
    if (n >= 1) k.box(10, 25, -0.45, 0.45, 10.3, 11.2 + 0.4 * n, LAMP, 2.35 + 0.15 * n, 0);
    if (st.cell) for (let i = 0; i < 3; i++) k.box(-1.4 - i * 2.4, 0 - i * 2.4, -10.9, 10.9, 1, 5.4, COPPER, 0.8, 0.4); // coils for Fast Cells
    if (st.hold >= 1) k.mirror(s => k.box(-12, -5, Math.min(s * 9.6, s * 12.6), Math.max(s * 9.6, s * 12.6), -2, 5, STEEL, 0.5, 0.8)); if (st.hold >= 2) k.mirror(s => { k.box(-10.6, -6.4, s * 11.2 - 0.9, s * 11.2 + 0.9, 4.8, 5.6, PAINT, 0.3, 0.1); k.box(-3, 1.4, Math.min(s * 9.6, s * 12), Math.max(s * 9.6, s * 12), -1, 4, GUN, 0.5, 0.7); });
  }
  function stern(k, st) {
    const w = st.drive; k.tube([[-15, 7, 6.4, 1.5], [-18, 5.6, 5.2, 1.5], [-20, 6.4, 6, 1.5], [-26.4, 8.6 + 0.3 * w, 8, 1.5]], SOOT, 0.6, { n: 16 }); k.tube([[-20.4, 7.1, 6.7, 1.5], [-21.8, 7.5, 7.1, 1.5]], EDGE, 0.8, { n: 16 });
    k.tube([[-24, 6.6, 6.2, 1.5], [-26.9, 6.4, 6, 1.5]], FIRE, 2, { n: 14 }); // the liner, seen when it burns
    k.box(-18, -8.6, -4.4, 4.4, 8, 10.2, PIT, 0.3, 0.4); for (let i = 0; i < 4; i++) k.box(-17.3 + i * 2.2, -16.1 + i * 2.2, -4.8, 4.8, 9.6, 11.6, SOOT, 0.55, 0.3); k.mirror(s => k.box(-17.6, -9, s * 2.2 - 0.7, s * 2.2 + 0.7, 10, 10.5, FIRE, 1.35, 0));
    k.mirror(s => { k.tube([[-7, 2.4, 2.4, 2], [-8.4, 3.4, 3.4, 2], [-18, 3.4, 3.4, 2], [-22.6, 4 + 0.35 * w, 4, 2]], w > 1 ? STEEL : GUN, 0.6, { y: s * 12.6, n: 12 }); k.tube([[-21, 3, 3, 2], [-23.1, 2.9, 2.9, 2]], FIRE, 2, { y: s * 12.6, n: 10 }); k.box(-16, -10, Math.min(s * 8, s * 11), Math.max(s * 8, s * 11), -1, 4, IRON, 0.4, 0.6);
      if (w >= 1) k.tube([[-13.8, 3.9, 3.9, 2], [-12, 3.9, 3.9, 2]], COPPER, 0.8, { y: s * 12.6, n: 12 }); if (w >= 3) k.slab(flip([[-10, 15], [-20, 20.5], [-24, 20], [-19, 15]], s), 0.5, 3, STEEL, 0.6, 0.8); });
  }
  // the shield: six long plates that hang on an iron rail, open at the bow, so that the way in says where the blade points. Four arms carry the rail, they come out between the plates. A plate: its middle at the
  // origin, its face to +x. Where one has gone there is bare rail, and nothing else: no crumbs. In the rail lies a seam that glows red there when little is left
  const LAY = [0.85, 1.715, 2.58], FAR = 41, HALF = 0.41, PLATES = 6, RIM = FAR * 1.2, bow = (r0, r1, a0, a1, n, c = 0) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([Math.cos(a) * r1 - c, Math.sin(a) * r1]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; o.push([Math.cos(a) * r0 - c, Math.sin(a) * r0]); } return o; };
  function plate(k, thick) { const r0 = FAR - 4.6 - thick; k.slab(bow(r0, FAR + 2.8, -HALF, HALF, 8, FAR), -3.6, 2.4, IRON, 0.5, 1); k.slab(bow(r0 + 1.4, FAR - 2.2, -HALF * 0.93, HALF * 0.93, 8, FAR), 2.2, 3.8, GUN, 0.5, 0.6);
    if (thick) k.slab(bow(r0 - 1.4, r0 + 1, -HALF * 0.8, HALF * 0.8, 6, FAR), 0, 4.8, GUN, 0.6, 0.4); k.slab(bow(FAR - 2, FAR + 2.6, -HALF * 0.985, HALF * 0.985, 8, FAR), 2.2, 4.2, [0.30, 0.52, 0.82], 3, 0, { vary: 0 }); k.slab(bow(FAR - 4.2, FAR - 2.6, -HALF * 0.5, HALF * 0.5, 4, FAR), 3.4, 4, [0.42, 0.13, 0.05], 2, 0, { vary: 0 }); } // a dark plate, one unbroken rim of cold light; along its middle a line of heat when it is struck
  function rail(k) { const a0 = LAY[0] - HALF + 0.04, a1 = LAY[2] + HALF - 0.02;
    k.mirror(s => { for (let i = 0; i < 11; i++) k.slab(flip(bow(FAR - 5.2, FAR - 3.2, a0 + (a1 - a0) * i / 11, a0 + (a1 - a0) * (i + 1.04) / 11, 1), s), -6, -3.4, ARM, 0.55, 0); k.slab(flip([[6.4, 20], [12, 20.6], [13.2, FAR - 6.6], [10.4, FAR - 6]], s), -6.4, -3, ARM, 0.5, 0.8); k.slab(flip([[-15.6, 13.6], [-10.4, 13.6], [-16.6, FAR - 9.6], [-20.6, FAR - 11.6]], s), -6.4, -3, ARM, 0.5, 0.8); }); }
  function seam(k) { k.slab(bow(FAR - 5, FAR - 3.4, -HALF * 0.8, HALF * 0.8, 8, FAR), -3.5, -2.8, [0.78, 0.13, 0.05], 2, 0, { vary: 0 }); } // the bare stretch of rail where a plate has gone
  const spot = i => [LAY[i >> 1] * (i % 2 ? -1 : 1), FAR]; // plate 0 and 1 beside the bow, 4 and 5 at the stern. The stern goes bare first
  // heat along the striking edge. One: a red rim, it breaks middle rocks. Two: the whole blade, white at its edge, it breaks anything
  const heat = k => SK.glowing(k, [[35.4, 0], [35.4, 5.1], [21.9, 22.2]], [[32.2, 0], [32.2, 4], [19.9, 19.7]], 7, 0.62, 4);
  const heat2 = k => { SK.glowing(k, [[35.4, 0], [35.4, 5.1], [21.9, 22.2], [10.8, 26]], [[26, 0], [26, 2.4], [16.8, 16], [8.8, 20]], 9.4, 1); };
  const col = (rgb, a) => 'rgba(' + rgb + ',' + a.toFixed(3) + ')', COLD = '172,206,236', HANDS = '90,240,214', YEL = '255,232,112';
  const bowLine = (d, w) => [[-0.5 * d + 11 * 1.2, -(25 + w) * 1.2], [21.4 * 1.2 + d * 0.7, -(21.4 + w * 0.7) * 1.2], [34 * 1.2 + d, -4.8 * 1.2], [34 * 1.2 + d, 4.8 * 1.2], [21.4 * 1.2 + d * 0.7, (21.4 + w * 0.7) * 1.2], [-0.5 * d + 11 * 1.2, (25 + w) * 1.2]];

  SHIPS.add({
    id: 'anvil', name: 'Anvil', idea: 'The ship is a hammer: one great steel blade with a dark iron body bolted behind it. The shield is six long iron plates on a rail round it, open at the bow, that are knocked off, stern first; the gaps tell how much is left.',
    build(st, one) {
      const cut = 'hull ' + [st.bow, st.gun, st.drive, st.hold, st.cell ? 1 : 0], th = st.skin ? 1.6 : 0, T = th ? ' thick' : '', old = { bow: 2, gun: 1, drive: 1, hold: 1, cell: 0 }, round = (k, i, f) => { const [a, r] = spot(i); k.at(Math.cos(a) * r, Math.sin(a) * r, a, () => f(k, th)); };
      return { hull: one(cut, 911, k => { stern(k, st); body(k, st); blade(k, st); }, { reach: 1.2 }), bits: [one('bit 1', 912, k => blade(k, old, 1)), one('bit 2', 913, k => blade(k, old, -1)), one('bit 3', 914, k => body(k, old)), one('bit 4', 915, k => stern(k, old))],
        plate: one('plate' + T, 916, k => plate(k, th)), rail: one('rail', 919, rail), ring: one('ring' + T, 920, k => { rail(k); for (let i = 0; i < PLATES; i++) round(k, i, plate); }), gone: [0, 1, 2, 3, 4, 5].map(n => one('gone ' + n, 921 + n, k => { for (let i = n; i < PLATES; i++) round(k, i, seam); })),
        wound: one('wound', 930, k => { for (const [x, y, r] of [[8, 13, 1.1], [-8, -6, 0.6], [22, -12, 0.9], [-12, 4, 0.4]]) k.at(x, y, r, () => { k.slab([[-4, -2], [1, -3], [5, 0], [0, 2.4]], 6, 10.2, PIT, 0.2, 0.2); k.slab([[-2.6, -0.9], [3.4, -0.2], [0, 1]], 9.8, 10.9, FIRE, 1.9, 0); }); }), heat: one('heat', 931, heat), heat2: one('heat 2', 932, heat2) };
    },
    stamps: {
      ram: [20, -40, 70, 40, g => { for (const [w, rgb, h] of [[11, 'rgba(12,8,6,0.8)', 0.6], [7, 'rgb(255,104,36)', 0.56], [2, 'rgb(255,214,160)', 0.52]]) { g.strokeStyle = rgb; g.lineWidth = w; g.beginPath(); g.arc(0, 0, RIM + 8, -h, h); g.stroke(); } }], // the edge of the ring that meets the rock is hot
      bare: [-54, -54, 54, 54, g => { for (const [w, rgb] of [[8, 'rgba(20,6,5,0.75)'], [3.6, 'rgb(255,58,34)']]) for (const s of [1, -1]) { g.strokeStyle = rgb; g.lineWidth = w; g.beginPath(); g.arc(0, 0, RIM - 5, s > 0 ? 0.47 : -2.94, s > 0 ? 2.94 : -0.47); g.stroke(); } }], // no plate left: the rail itself burns, thin and unbroken, inside of where the plates were
      clean: [32, -44, 130, 44, g => { g.lineJoin = 'miter'; for (const w of [1, 0]) for (const y of [-17, 0, 17]) { const x = y ? 88 : 94, l = y ? 18 : 26, e = w * 3; SK.poly(g, w ? 'rgba(7,10,16,0.7)' : 'rgb(206,232,255)', [[x - e, y - 3.4 - e], [x + l + 2 * e, y], [x - e, y + 3.4 + e]]); } }],
      sledge: [-12, -56, 78, 56, g => { for (let i = 0; i < 3; i++) SK.line(g, 'rgba(235,240,252,' + (0.8 - 0.22 * i) + ')', 4.4 - 1.2 * i, bowLine(8 + 9 * i, 2 + 4 * i)); }],
    },
    life: m => m.hull,
    land: u => 1 + 1.5 * (1 - u) * (1 - u), // the next one is dropped into place
    model(S, m) {
      const kick = S.hits.reduce((q, h) => h.ram || Math.cos(h.a - S.a) > 0.7 ? Math.max(q, (1 - h.age / 0.18) * h.k) : q, 0), back = -3 * Math.max(0, kick) - 3.5 * Math.max(0, 1 - Math.min(S.fired.lance, S.fired.blast, S.fired.scatter) / 0.12), hot = Math.max(0, 1 - S.born / 0.9);
      S.part(m.hull, back, 0, 0, 0, Math.max(0.10 + 0.95 * S.thr, hot, 0.9 * (ship.sledge > 0), burning ? 1.1 : 0), 0.45 + 0.4 * S.gun + 0.35 * S.od, { flash: ship.flash > 0 ? 0.05 : 0.25 * hot });
      if (S.sore) S.part(m.wound, back, 0, S.sore > 1 ? 1.2 : 0, 0, S.sore > 1 ? 0.75 + 0.25 * Math.sin(S.t * 11) : 0.4, 0);
      const ahead = Math.abs(S.off) < 0.6, struck = S.hits.reduce((q, h) => h.ram ? Math.max(q, 1 - h.age / 0.35) : q, 0), edge = ship.sledge > 0 ? 0 : Math.max(ramEase() && S.can ? 0.7 + 0.3 * Math.sin(S.t * 14) : ahead ? (S.can ? 0.42 + 0.22 * S.ram : clamp((S.ram - 0.75) / 0.25, 0, 1) * 0.3) : S.can ? 0.75 : 0, struck); // the blade: heat along its edge says what it breaks. A red rim: middle rocks. The whole blade: anything. The hot arc at the side it flies to says the same, both ask S.can
      if (edge > 0.02) S.part(S.can > 1 ? m.heat2 : m.heat, back, 0, 0, 0, edge, 0);
      // the plates: all in one piece while they are whole and at peace, one by one while not
      const q = S.sf * PLATES, n = Math.floor(q + 1e-3), low = S.down || S.low > 1, busy = S.hits.some(h => !h.ram) || S.pass.on > 0 || S.puff > 0, at = [ship.x, ship.y, ship.a, 0, 1], face = S.low > 1 ? 0.75 + 0.35 * Math.sin(S.t * 17) : busy ? 0.7 : n < PLATES ? 0.62 : 0.45;
      if (n < PLATES || busy) S.part(m.rail, 0, 0, 0, 0, 0, 0, { at }); if (n < PLATES && !S.down && S.low) S.part(m.gone[n], 0, 0, 0, 0, low ? 1.7 + 0.8 * Math.sin(S.t * 8) : 1.1, 0, { at }); // the bare rail. Red and restless while the last plates go
      if (n === PLATES && !busy) S.part(m.ring, 0, 0, 0, 0, 0, face, { at });
      else for (let i = 0; i < PLATES && i <= q; i++) { let [a, r] = spot(i), warm = 0; const whole = i < n ? 1 : q - n; if (whole < (S.fill ? 0.12 : n ? 0.4 : 0.02) || S.down) break; r += 8 * Math.sin(3.14 * S.puff); warm = 0.8 * S.puff; // a Blast leaves: the plates are blown a little way out and swing back
        for (const h of S.hits) { if (h.ram) continue; const d = wrapAngle(h.a - S.a - a), k = h.k * h.f * Math.max(0, 1 - h.age / 0.42); a += d * k * 0.3 * Math.max(0, 1 - Math.abs(d) / 2.2); if (Math.abs(d) < 1.1) { r -= 8 * k * (1 - Math.abs(d) / 1.1) * Math.max(0, 1 - h.age / 0.12); warm = Math.max(warm, k * (1.3 - Math.abs(d))); } }
        if (S.pass.on > 0) { const d = Math.abs(wrapAngle(S.pass.a - S.a - a)); if (d < 0.8) { r += 2.5 * S.pass.on; warm = Math.max(warm, 0.35 * S.pass.on); } }
        if (whole < 1) { const u = 1 - whole; r += S.fill ? 8 * u * u : 3 * u; warm = Math.max(warm, S.fill ? 0.9 : 0.5); } // it comes in hot from outside, or hangs loose
        S.part(m.plate, Math.cos(a) * r, Math.sin(a) * r, 0, a, warm, face, { at, s: whole < 1 ? 0.45 + 0.55 * whole : 1 }); }
    },
    wake(c, S) {
      SK.trail(c, '255,150,80', 0.3, 3, true); c.globalCompositeOperation = 'lighter';
      for (const s of sparks) { const t = 1 - s.age / s.life; if (t > 0.1) glow(c, s.hot ? '190,215,255' : t > 0.55 ? '255,190,110' : '255,96,34', s.x, s.y, (7 + 12 * (1 - t)) * (s.hot ? 1.35 : 1), 0.8 * t); } // the dearest thing about the ship at full speed: some forty of them, so they are small, and one that is nearly out is left out
    },
    under(c, S) { // flames: one broad root, two small ones. It turns by short jets from the ends of the blade
      const D = 1.2, th = S.thr; if (S.gun > 0.05 || S.fired.lance < 0.15) { c.globalCompositeOperation = 'lighter'; glow(c, '255,190,110', 30 * D, 0, 26 + 20 * S.od, 0.7 * S.gun); }
      if (th > 0.03) { const fl = 0.86 + 0.14 * Math.sin(S.t * 97) * Math.sin(S.t * 61), l = (18 + 46 * th) * fl, b = -S.turn * 9 * th, kind = S.choked ? 'choked' : 'fire'; c.globalCompositeOperation = 'lighter';
        SK.flame(c, kind, -26 * D, 0, 7.8 * D, l * (S.choked ? 0.6 : 1), b); for (const s of [-1, 1]) SK.flame(c, kind, -22.6 * D, s * 12.6 * D, 3.4 * D, l * 0.5, b * 0.5);
        glow(c, S.choked ? '150,165,195' : '255,130,50', -31 * D, 0, 60 + 40 * th, S.choked ? 0.35 : 0.6 * th); }
      if (Math.abs(S.turn) > 0.25) { c.globalCompositeOperation = 'lighter'; const s = Math.sign(S.turn), k = Math.abs(S.turn); c.fillStyle = 'rgba(214,226,242,' + (0.55 * k).toFixed(3) + ')'; c.beginPath(); c.moveTo(14 * D, -s * 25 * D); c.lineTo(10 * D - 4, -s * (25 * D + 17 * k)); c.lineTo(8 * D, -s * 23 * D); c.closePath(); c.fill(); }
      if (GEAR.armed || GEAR.cold > 0) { c.globalCompositeOperation = 'lighter'; const q = 0.65 + 0.35 * Math.sin(S.t * 9); if (GEAR.cold > 0 && ship.thrusting) { SK.flame(c, 'cold', -26 * D, 0, 13, 130, 0); glow(c, '90,170,255', -46, 0, 150, 0.8); } else if (GEAR.armed) { SK.flame(c, 'cold', -26 * D, 0, 9, 46 + 8 * q, 0); glow(c, '90,170,255', -36, 0, 84, 0.9); c.fillStyle = 'rgba(200,232,255,' + (0.95 * q).toFixed(2) + ')'; c.fillRect(-36, -10, 3.5, 20); } } // Cold Burn: a blue bar across the bell; then a blue flame
      if (ship.surge > 0) glow(c, '190,150,255', -36, 0, 230 * ship.surge / 0.45, 0.8 * ship.surge / 0.45);
    },
    shield(c, S) {
      const T = S.t; c.lineCap = 'butt'; c.lineJoin = 'round';
      c.save(); c.rotate(S.a);
      if (S.can && Math.abs(S.off) < 0.6 && !(ship.sledge > 0)) { c.globalCompositeOperation = 'lighter'; glow(c, '255,100,36', 28, 0, 90, S.can > 1 ? 0.42 : 0.2); c.globalCompositeOperation = 'source-over'; } // the shimmer off a hot blade
      if (S.down) { const q = 0.8 + 0.2 * Math.sin(T * 12); SK.stamp(c, 'bare', q); c.globalCompositeOperation = 'lighter'; glow(c, '255,50,30', -6, 0, 88, 0.6 * q); c.globalCompositeOperation = 'source-over'; } // bare: the hull glows red
      if (ramEase()) { const q = 0.6 + 0.4 * Math.sin(T * 14); c.globalCompositeOperation = 'lighter'; glow(c, '255,50,26', -4, 0, 120, 0.5 * q); c.globalCompositeOperation = 'source-over'; } // Last Light: the body behind the blade glows red. The blade itself keeps to what it can break
      if (S.gain > 0) for (const s of [1, -1]) SK.arcs(c, 'rgba(214,238,255,' + S.gain.toFixed(3) + ')', 2 + 5 * S.gain, [[RIM + 1.5, s > 0 ? 0.44 : -2.98, s > 0 ? 2.98 : -0.44]]); // shield has come back in one piece, a pickup or a card: the whole rim lights up
      c.restore();
      c.save(); c.rotate(S.fa);
      marks(c, S); c.restore();
      cells(c, S); count(c, S); shells(c, S); roll(c, S); const side = clamp((Math.abs(S.off) - 0.3) / 0.2, 0, 1); if (S.can > 1 && side > 0 && !(ship.sledge > 0)) { c.save(); c.rotate(S.fa); SK.stamp(c, 'ram', side); c.restore(); } blows(c, S); // it breaks anything and does not fly where it points: the ring is hot at the side it flies to. An arc on the ring and no bar beside it, for that looked like a second bow. Straight ahead, and for middle rocks, the blade says it alone
    },
    step(c, S, own, x, y, vx, vy) { const v = Math.hypot(vx, vy) || 1, ux = vx / v, uy = vy / v, k = own ? 4.5 : 8; if (own) c.fillRect(x - 1.6, y - 1.6, 3.2, 3.2); else { c.beginPath(); c.moveTo(x + ux * k, y + uy * k); c.lineTo(x - ux * 4 - uy * 6, y - uy * 4 + ux * 6); c.lineTo(x - ux * 4 + uy * 6, y - uy * 4 - ux * 6); c.fill(); } },
    goal(c, S, own, x, y, vx, vy) { const h = own ? null : handSight(), q = h ? h[3] / 0.8 : 1, a = Math.atan2(vy, vx); c.translate(x, y); c.rotate(a); c.lineJoin = 'miter'; SK.line(c, own ? 'rgba(214,222,232,0.6)' : col(HANDS, 0.85 * q), 2.2, [[-2, -11], [8, 0], [-2, 11]]); },
    forks(c, S) { if (!up('trident') || ship.alt.type !== 'lance' || !(ship.alt.n > 0)) return; const L = cv('trident'), q = ship.altWait > 0 ? 0.4 : 1; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a); c.translate(26, 0); c.lineCap = 'butt'; c.setLineDash([22, 10]); for (const s of [-1, 1]) { c.save(); c.rotate(s * FORK.angle); SK.line(c, 'rgba(255,120,215,' + 0.3 * q + ')', 2.4, [[70, 0], [L, 0]]); c.setLineDash([]); SK.line(c, 'rgba(255,170,232,' + 0.6 * q + ')', 3, [[L - 12, -12], [L, 0], [L - 12, 12]]); c.setLineDash([22, 10]); c.restore(); } c.setLineDash([]); c.restore(); },
    ends(c, S) { const L = endsReach(), q = ship.altWait > 0 ? 0.4 : 1; if (!L) return; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a + Math.PI); c.lineCap = 'butt'; c.lineJoin = 'miter'; c.setLineDash([22, 10]); SK.line(c, 'rgba(255,120,215,' + 0.3 * q + ')', 2.4, [[72, 0], [L, 0]]); c.setLineDash([]); SK.line(c, 'rgba(255,170,232,' + 0.6 * q + ')', 3, [[L - 12, -12], [L, 0], [L - 12, 12]]); c.restore(); }, // Two Ends: Trident's line, out of the stern
    haul(c, S) { SHIPLANE(c, (x, L, w, q) => { c.setLineDash([30, 12]); c.strokeStyle = 'rgba(204,214,236,' + 0.3 * q + ')'; c.lineWidth = 3; c.beginPath(); for (const o of [-w, w]) { c.moveTo(80, o); c.lineTo(L, o); } c.stroke(); c.setLineDash([]); SK.line(c, 'rgba(226,232,246,' + 0.65 * q + ')', 5, [[L - 30, -w], [L + 6, -w * 0.3], [L + 6, w * 0.3], [L - 30, w]]); }); },
    echo(c, S) { // Parting Shot, between the two shots: a second edge falls onto the blade through the open bow, so that it covers no plate, and when it has landed the second shot goes off. Behind the ship for a Backdraft. The line says where it will go
      for (const q of echoes) { const u = clamp(1 - q.t / LASTS.wait, 0, 1), rgb = PICK[q.type].rgb, back = q.type === 'backdraft' ? -1 : 1, L = back < 0 ? BACK.len : q.type === 'scatter' ? 560 : q.type === 'sledge' ? sledgeFar() - 40 : 900, h = q.type === 'scatter' ? 0.475 : back < 0 ? flameHalf() : 0, d = 92 * (1 - u * u) + 6, o = [[22 + d, -21], [34 + d, -6], [34 + d, 6], [22 + d, 21]];
        c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a); c.scale(back, 1); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'miter'; c.lineCap = 'butt'; SK.line(c, 'rgba(' + rgb + ',' + (0.5 + 0.5 * u).toFixed(3) + ')', 8, o); SK.line(c, 'rgba(255,255,255,' + (0.3 + 0.7 * u).toFixed(3) + ')', 2.4, o);
        const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0.1, 'rgba(' + rgb + ',0)'); g.addColorStop(0.25, 'rgba(' + rgb + ',' + (0.4 + 0.5 * u).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); for (const a of h ? [-h, h] : [0]) SK.line(c, g, 3.5, [[70 * Math.cos(a), 70 * Math.sin(a)], [L * Math.cos(a), L * Math.sin(a)]]); c.restore(); } },
    scoop(c, S, R) { c.setLineDash([3, 13]); c.lineWidth = GEAR.slide > 0 ? 5 : 2; c.strokeStyle = 'rgba(255,206,120,' + (GEAR.slide > 0 ? 0.8 : game.chainN > 0 ? 0.34 : 0.13) + ')'; c.stroke(); },
    slug(c, S, q, at, u, rgb) { // a forged shot flies in: a glowing billet that sheds scale, the sign of its weapon on a plate with cut corners
      const [x, y] = at(u); c.globalCompositeOperation = 'lighter'; glow(c, FORGE.hot, x, y, 170, 0.8 * (1 - u) + 0.15); for (let i = 1; i < 7; i++) { const a = at(u - 0.03 * (i - 1)), b = at(u - 0.03 * i); if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 400) break; c.fillStyle = 'rgba(' + (i < 3 ? '255,226,170' : rgb) + ',' + (0.9 * (1 - i / 7)).toFixed(3) + ')'; SK.bar(c, a[0], a[1], b[0], b[1], 17 - 2 * i); }
      c.fillStyle = 'rgba(255,190,110,0.9)'; for (let i = 0; i < 5; i++) { const b = at(u - 0.05 - 0.04 * i), s = 14 * (hash(i, 7, Math.floor(S.t * 20)) - 0.5) * (1 + i * 0.5); c.fillRect(b[0] + s - 2, b[1] - s - 2, 4, 4); } c.globalCompositeOperation = 'source-over';
      const oct = r => [[r, r * 0.45], [r * 0.45, r], [-r * 0.45, r], [-r, r * 0.45], [-r, -r * 0.45], [-r * 0.45, -r], [r * 0.45, -r], [r, -r * 0.45]].map(p => [x + p[0], y + p[1]]); SK.poly(c, 'rgb(' + rgb + ')', oct(25)); SK.poly(c, 'rgb(22,21,22)', oct(21.5)); },
    lost(S, m, d) { const t = d.age, f = Math.max(0, 1 - t / 1.1); if (t > 1.25) return;
SK.pieces(S, m, d, WRECK, 1.2);
      for (let i = 0; i < PLATES; i++) { const [a, r] = spot(i), q = r + 190 * (1 - Math.exp(-t * 2.6)); S.part(m.plate, Math.cos(a) * q, Math.sin(a) * q, 0, a + t * (i % 2 ? 5 : -4), f * 0.8, 0, { at: [d.x, d.y, d.a, 0, 1], s: 0.4 + 0.6 * f }); } },
    ash(c, S, d) { SK.fireball(c, d, '255,110,36', '255,190,120', WRECK); },
  });

  function marks(c, S) { // the cards that show at the side the ship flies to. The brush is turned to the flight
    const sp = S.sp, T = S.t; c.lineCap = 'butt'; c.lineJoin = 'miter';
    if (cleanAt(sp) && !(ship.sledge > 0)) SK.stamp(c, 'clean', 1); // Clean Break: three splitting spikes ahead of everything
    if (slide.show > 0 && up('swipe')) { const u = slide.show, R = SHIP_R + (slide.w || cv('swipe')) * (0.35 + 0.65 * u); SICKLE(c, R, 0.62); c.fillStyle = 'rgba(46,42,30,' + (0.72 * u).toFixed(3) + ')'; c.fill(); SK.arcs(c, col(YEL, 0.25 * u), 11, [[R, -1.45, 1.45]]); SK.arcs(c, col(YEL, u), 4.5, [[R, -1.45, 1.45]]); c.fillStyle = 'rgba(255,240,170,' + (0.6 * u).toFixed(3) + ')'; for (let i = -3; i <= 3; i++) { const a = i * 0.4, C = Math.cos(a), Z = Math.sin(a), k = R - 13 + Math.abs(i); SK.bar(c, C * (R - 3), Z * (R - 3), C * k, Z * k, 2); } } // Sideswipe: a forged sickle, its rim exactly as far out as it strikes
    if (up('plough') && sp >= cv('plough') && !(ship.sledge > 0)) { const q = clamp((sp - cv('plough')) / 120, 0.4, 1); SK.arcs(c, 'rgba(226,214,190,' + (0.75 * q).toFixed(3) + ')', 3.4, [-0.84, 0.44].map(a => [66, a, a + 0.4])); } // Plough: two scraper blades, low before the bow
    { const u = ship.sledge > 0 ? 0 : thunderNear(); if (u > 0) for (const s of [1, -1]) { const l = 26 + 74 * u, o = [[90, s * 53], [90 - l * 0.8, s * (53 + l * 0.62)]]; SK.line(c, 'rgba(8,12,18,' + (0.6 * u).toFixed(3) + ')', 9, o); SK.line(c, 'rgba(206,224,244,' + (0.25 + 0.6 * u).toFixed(3) + ')', 4.5, o); if (u > 0.85) SK.line(c, 'rgba(255,255,255,' + ((u - 0.85) / 0.15).toFixed(3) + ')', 1.8, o); } } // Thunderclap: the air parts in two straight walls on both sides of the flight, longer the nearer the clap is, with a white core just before it. They stand clear of the plate of a Handbrake and the runners of an Open Lane. Nothing while it rests
    { const u = pinLeft(); if (u > 0) { const w = 0.12 + 0.3 * u, blink = u < 0.3 && Math.sin(T * 26) < 0 ? 0.35 : 1, o = []; for (let i = 0; i <= 6; i++) { const a = w * (i / 3 - 1), R = i % 2 ? 77 : 65; o.push([R * Math.cos(a), R * Math.sin(a)]); } SK.line(c, 'rgba(5,16,16,0.7)', 10, o); SK.line(c, col(HANDS, blink), 4.6, o); SK.line(c, 'rgba(236,255,251,' + blink + ')', 1.6, o); } } // Pinball: a pressed spring before the bow, turquoise, for the ram on it is free. It narrows with the time that is left. It lies between the two blades of the Plough, and under the plate of a Handbrake without touching it
    if (GEAR.brake > 0) { const h = 0.22 + 0.8 * clamp(GEAR.brake / HANDB.t, 0, 1); SK.arcs(c, 'rgba(5,16,16,0.7)', 15, [[88, -h * 0.85, h * 0.85]]); SK.arcs(c, col(HANDS, 0.95), 8, [[88, -h * 0.85, h * 0.85]]); SK.arcs(c, 'rgba(236,255,251,1)', 2.2, [[91, -h * 0.85, h * 0.85]]); } // Handbrake: one turquoise plate, the next ram is on it
    if (GEAR.lane && lanes.length) { const l = laneAt(ship.x, ship.y), f = l ? laneLeft(l) : 0; if (f > 0) for (const y of [-64, 64]) { c.fillStyle = 'rgba(20,6,16,' + (0.7 * f).toFixed(3) + ')'; c.fillRect(-26, y - 6, 66, 12); c.fillStyle = 'rgba(' + LANE.rgb + ',' + f.toFixed(3) + ')'; c.fillRect(-23, y - 3.5, 60, 7); c.fillStyle = 'rgba(255,240,250,' + f.toFixed(3) + ')'; c.fillRect(-23, y - 1, 60, 2); } } // Open Lane: two straight runners along the flight while rams are free here
    if (ship.sledge > 0) { const k = Math.min(1, ship.sledge / 0.18), w = SHIP_R + HAUL.blade; c.globalCompositeOperation = 'lighter';
      SK.flame(c, 'sledge', -28, 0, 17, 200 * (0.88 + 0.12 * Math.sin(T * 90)) * k + 1, 0); glow(c, '190,206,255', 34, 0, 120 * k, 0.35 * k);
      if (ship.haul) { c.lineJoin = 'round'; for (const [l, a, rgb] of [[15, 0.22, HAUL.rgb], [6, 0.85, HAUL.rgb], [2.4, 1, '255,255,255']]) SK.line(c, 'rgba(' + rgb + ',' + (a * k).toFixed(3) + ')', l, [[-26, -w], [30, -w * 0.72], [62, -13], [62, 13], [30, w * 0.72], [-26, w]]); }
      SK.stamp(c, 'sledge', k); c.globalCompositeOperation = 'source-over'; } // the Sledge: the air stands before the blade in the shape of the blade
  }
  // what is told on the hull itself, so that nothing more hangs round the ship. The brush is turned to the nose and leans with the hull
  const onHull = (c, S, f) => { c.save(); c.rotate(S.a); c.scale(1, Math.cos(S.bank)); c.lineCap = 'butt'; c.lineJoin = 'miter'; f(); c.restore(); }, SEAM = [[5.6, 20.6], [14.4, 9.8], [16.6, 2.6]].map(p => p.map(v => v * 1.2)), LONG = [0, 1].map(i => Math.hypot(SEAM[i + 1][0] - SEAM[i][0], SEAM[i + 1][1] - SEAM[i][1]));
  const along = (u, s) => { const l = u * (LONG[0] + LONG[1]), i = l > LONG[0] ? 1 : 0, q = (l - i * LONG[0]) / LONG[i], p = [0, 1].map(j => SEAM[i][j] + (SEAM[i + 1][j] - SEAM[i][j]) * q), o = SEAM.slice(0, i + 1).concat([p]); return o.map(v => [v[0], v[1] * s]); }; // the back edge of the blade from its tip, the share u of it
  // Capacitor: the bank is three slots of light in the deck, and they burn down toward the gun. The upper half of the charge is in the two outer ones: while they burn the beam has its full strength. The lower half is in
  // the middle one: alone, and yellow, it says that the beam sinks. Empty: no light at all, one red frame round the deck that blinks. So the shape tells it without the colour. Straight and pale along the hull, where the
  // shield is round and blue and the heat of the blade lies across the bow
  const DECK = [-21.5, 13], SLOTS = [[-8.8, 4.2], [8.8, 4.2], [0, 6]];
  function cells(c, S) {
    const C = S.cell; if (!C.on) return; const [x0, x1] = DECK, L = x1 - x0, up2 = clamp(C.q * 100 / BANK.knee, 0, 1), up1 = clamp((C.q * 100 - BANK.knee) / (100 - BANK.knee), 0, 1), full = Math.max(0, 1 - C.full / 0.5), out = Math.max(0, 1 - C.out / 0.4), calm = C.q >= 1 && !beam.on ? 0.6 + 0.4 * full : 1;
    onHull(c, S, () => { c.translate(0, -10 * Math.sin(S.bank)); // the deck lies higher than the middle of the ship: in a turn it leans to the side
      c.fillStyle = 'rgba(9,7,7,0.9)'; for (const [y, w] of SLOTS) c.fillRect(x0 - 1, y - w / 2 - 1, L + 2, w + 2);
      c.fillStyle = 'rgba(' + (up1 > 0 ? '255,238,206' : '255,190,70') + ',' + calm.toFixed(3) + ')'; if (!C.dry || !beam.on) for (const [y, w] of SLOTS) { const l = L * (y ? up1 : up2); if (l > 0.3) c.fillRect(x1 - l, y - w / 2, l, w); }
      if (C.dry) { const d = 9 * out * out, q = out > 0 ? 1 : 0.74 + 0.26 * Math.sin(S.t * 16); c.strokeStyle = 'rgba(' + (out > 0.5 ? '255,214,196' : '255,92,72') + ',' + q.toFixed(3) + ')'; c.lineWidth = 3 + 1.6 * out; c.strokeRect(x0 - d, -11.5 - d, L + 2 * d, 23 + 2 * d); } // the moment it runs dry: the frame claps shut round the deck
      if (full > 0) { const u = 1 - full, d = 12 * u; c.globalCompositeOperation = 'lighter'; glow(c, '255,240,214', x0 + L * Math.min(1, u * 1.6), 0, 74, full); c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(255,246,228,' + full.toFixed(3) + ')'; c.lineWidth = 2.6; c.strokeRect(x0 - d, -11.5 - d, L + 2 * d, 23 + 2 * d); } // full again: a light runs to the gun and the frame opens
    });
  }
  function count(c, S) { // Gunsmith: the back edge of the blade fills from both tips in the colour of the weapon that gets the shot. When it closes behind the nose, the shot is made. It follows the outline, so the blade stays one shape
    SMITHY((n, need, rgb, k, hot, near) => onHull(c, S, () => { const u = 0.1 + 0.9 * n / need; for (const s of [1, -1]) { SK.line(c, near ? 'rgba(' + FORGE.hot + ',' + near.toFixed(3) + ')' : 'rgba(120,124,132,' + (0.7 * k).toFixed(3) + ')', 3, along(1, s)); if (n) SK.line(c, 'rgba(' + rgb + ',' + k.toFixed(3) + ')', 4.2, along(u, s));
      if (hot && n) { const p = along(u, s).pop(); c.globalCompositeOperation = 'lighter'; glow(c, '255,240,215', p[0], p[1], 46 * hot, hot); c.globalCompositeOperation = 'source-over'; } } }));
  }
  function shells(c, S) { // Parting Shot: the shot in this button is the last and would go off twice. A round with a cut through its middle lies ready on the pod of that side, left for the first button, right for the second
    if (!up('parting') || !(lastLeft() > 0)) return; for (const i of [0, 1]) { const s = slotOf(i); if (s.n !== 1) continue; const q = 0.84 + 0.16 * Math.sin(S.t * 7), y = (i ? 1 : -1) * 15.2; onHull(c, S, () => { c.fillStyle = 'rgba(' + PICK[s.type].rgb + ',' + q.toFixed(3) + ')'; c.fillRect(-22, y - 2.4, 8, 4.8); c.fillRect(-12, y - 2.4, 8, 4.8); }); }
  }
  function roll(c, S) { // On a Roll: a gold wire inside the rail, from the stern round to the blade, as long as the time that is left. Faint after a ram; bright with a white core when rams are free. Thin and unbroken, or it would pass for a plate. It blinks before it is gone
    if (!(GEAR.roll > 0) || !up('roll')) return; const free = rollFree(), left = clamp(GEAR.rollT / cv('roll'), 0, 1), h = 2.45 * left, a = left < 0.3 && Math.sin(S.t * 26) < 0 ? 0.3 : 1, wire = [[RIM - 12, Math.PI - h, Math.PI + h]]; c.save(); c.rotate(S.a); SK.arcs(c, 'rgba(255,190,84,' + a * (free ? 1 : 0.6) + ')', free ? 3.4 : 1.8, wire); if (free) SK.arcs(c, 'rgba(255,248,226,' + a + ')', 1.2, wire); c.restore();
  }
  function blows(c, S) { // what has just struck: sparks off the plate on that side, thrown the way they really go
    for (const h of S.hits) { const u = h.age / 0.4; if (u >= 1) continue; const f = (1 - u) * (1 - u), R = h.hull ? 26 : RIM + 2, r2 = (q, i) => hash(h.id, i, q); c.save(); c.rotate(h.a); c.globalCompositeOperation = 'lighter';
      if (h.hull || h.ram) { if (h.ram) SK.strike(c, h, 46); else SK.gouge(c, h, f, R); c.restore(); continue; }
      glow(c, h.free ? '255,200,130' : '190,222,255', R, 0, 52 * f * h.k + 16, 0.7 * f * h.f); SK.arcs(c, 'rgba(255,255,255,' + ((1 - u) * h.f).toFixed(3) + ')', 2 + 3.5 * h.k * (1 - u), [[R, -0.4 * h.k - 0.08, 0.4 * h.k + 0.08]]);
      c.fillStyle = 'rgba(255,214,160,' + f.toFixed(3) + ')'; for (let i = 0; i < 8; i++) { const a = (i % 2 ? 1 : -1) * (0.5 + 1.0 * r2(1, i)), v = (26 + 60 * r2(2, i)) * h.k * (1 - f * 0.6) * 1.4, x = R + Math.cos(a) * v * 0.45, y = Math.sin(a) * (8 + v); SK.bar(c, x, y, x - Math.cos(a) * 12 * f, y - Math.sin(a) * 15 * f, 2); } c.restore(); }
  }
}
