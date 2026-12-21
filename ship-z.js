// The player's ship, entry Z.
'use strict';
// "Breaker": a mining tug built round a split ram. Two amber armour jaws on hardened steel wear plates
// make a wide square-faced blade; the laser emitter sits recessed in the slot between them, so the ship
// both cuts and hits with the same end. Heavy bulkhead and hydraulic rams behind the blade, a raised
// cab, a radiator that glows with the engines, and three scarfed nozzles you can see into from above.
THRUST_KIT.add('ship', {
  id: 'z',
  name: 'Breaker Tug',
  text: 'A grey steel mining tug with a split amber ram for a nose, the laser hidden in the slot between the jaws, and three heavy nozzles at the back.',
  build(Kit, opt) {
    const k = Kit(4721);
    const STEEL = [0.19, 0.2, 0.21], DARK = [0.06, 0.065, 0.07], MID = [0.11, 0.115, 0.12];
    const BARE = [0.44, 0.43, 0.41], AMBER = [0.62, 0.3, 0.04];
    const GLASS = [0.012, 0.025, 0.03], HOT = [0.6, 0.17, 0.02], LAMP = [1.0, 0.55, 0.12], WORK = [1.0, 0.78, 0.45];
    const LENS = [1.0, 0.5, 0.1];
    const lerp = (a, b, t) => a + (b - a) * t;

    // a plate cut to a convex outline whose top height varies over it, with a bevelled top edge
    const wedge = (ol, z0, top, b, col, g, o) => {
      const r0 = ol.map(p => [p[0], p[1], z0]);
      const r1 = ol.map(p => [p[0], p[1], top(p[0], p[1]) - b]);
      const r2 = k.inset(ol, b).map(p => [p[0], p[1], top(p[0], p[1])]);
      return k.loft([r0, r1, r2], col, g, o);
    };
    // a round pipe along x ending in a mouth cut at a slant (tilt), so the glowing inside faces up and is seen from above
    const pipe = (xBack, xMouth, y, zc, rBody, rMouth, tilt, col, g, glowCol, glowG) => {
      const dir = Math.sign(xMouth - xBack), n = 16;
      const R = (x, r, tl) => { const o = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832, cy = Math.cos(a) * r, cz = Math.sin(a) * r; o.push([x - dir * cz * tl, y + cy, zc + cz]); } return o; };
      k.loft([R(xBack, rBody, 0), R(lerp(xBack, xMouth, 0.55), rBody * 0.92, 0), R(xMouth - dir * 0.6, rMouth, tilt), R(xMouth, rMouth, tilt), R(xMouth - dir * 0.7, rMouth * 0.6, tilt)],
        col, g, { crease: 40, cap: glowCol, capGloss: glowG });
    };
    const box = (x0, x1, ya, yb, z0, z1, col, g, bev) => k.box(x0, x1, Math.min(ya, yb), Math.max(ya, yb), z0, z1, col, g, bev);

    // ---- the ram: two jaws on steel wear plates, either side of the emitter slot
    const jawTop = (x, y) => 10.6 - (x - 5) * 0.19 - Math.max(0, Math.abs(y) - 11) * 0.22;
    k.mirror(s => {
      // square striking face at the front, wings that set the ship's width
      const plate = [[5, 2.0], [32.5, 2.0], [32.5, 8.2], [29, 12.8], [21, 18.4], [12.4, 21], [5, 21]].map(p => [p[0], p[1] * s]);
      const jaw = [[5, 2.6], [30.8, 2.6], [30.8, 7.2], [27.6, 11.2], [20, 16], [12, 19.4], [5, 19.4]].map(p => [p[0], p[1] * s]);
      k.slab(plate, 0, 4.4, BARE, 0.85, 0.9);
      wedge(jaw, 2, jawTop, 1.1, AMBER, 0.5);
      // a raised armour rib along each jaw, the line the hits run down
      const rib = [[8, 5.5], [27.5, 4.2], [29.6, 5.2], [28.2, 7.0], [9, 9.8]].map(p => [p[0], p[1] * s]);
      wedge(rib, 4, (x, y) => jawTop(x, y) + 1.3, 0.6, AMBER, 0.55);
      // bolted wear blocks at the back corners of the blade
      box(6, 10, s * 13, s * 16.4, 5, jawTop(8, 14) + 0.9, BARE, 0.8, 0.5);
      // one armour plate joint per jaw
      k.seam([[21, s * 2.6], [14.5, s * 18.4]], 0.6, 0.7);
    });
    // a bare steel bumper bar bridging the slot, so the front is one continuous hard edge
    k.box(29.6, 32.5, -2.4, 2.4, 0, 3.6, BARE, 0.85, 0.6);
    // the slot floor and the laser emitter lying in it
    k.box(4, 23, -2.1, 2.1, 0, 2.6, DARK, 0.3, 0.4);
    k.tube([[5, 3.0, 3.0, 5.0], [16, 3.0, 3.0, 5.0], [16.6, 2.4, 2.4, 5.0], [20.5, 2.4, 2.4, 5.0]], BARE, 0.8, { n: 16 });
    k.box(9, 13, -2.4, 2.4, 6.2, 8.4, MID, 0.5, 0.5); // clamp over the barrel
    pipe(20, 22.6, 0, 5.0, 2.4, 2.2, -1.1, DARK, 0.6, LENS, 2.95);
    // the emitter's lit lens block on top of the barrel, standing just proud of the jaws
    k.box(17.6, 22.4, -2.0, 2.0, 5.5, 8.4, DARK, 0.4, 0.5);
    k.box(18.3, 21.8, -1.25, 1.25, 7.6, 8.9, LENS, 2.95, 0.25);
    k.ringSeam(18.4, 0, 2.6, 10, 0.4, 0.5);

    // ---- bulkhead behind the blade, with work lamps on top
    k.box(0.5, 7, -14.5, 14.5, 0.5, 12.2, DARK, 0.45, 1.1);
    k.box(1.6, 5.9, -11.5, 11.5, 11.6, 13.0, MID, 0.5, 0.6);
    k.mirror(s => {
      box(3.0, 6.2, s * 12.0, s * 14.2, 11.4, 13.4, DARK, 0.3, 0.4);
      box(4.6, 6.6, s * 12.4, s * 13.8, 12.0, 13.6, WORK, 2.75, 0.3);
    });
    k.seam([[3.8, -14.5], [3.8, 14.5]], 0.6, 0.8);

    // ---- main hull
    k.tube([[-21, 7, 4.6, 6.2], [-18, 8.6, 5.8, 6.3], [-7, 9.6, 6.1, 6.4], [1, 9.6, 6.0, 6.4], [4, 8.6, 5.2, 6.2]], STEEL, 0.5, { n: 18, p: 2.8 });
    k.seam([[-7.5, -9.4], [-7.5, 9.4]], 0.6, 0.8);
    k.seam([[-19.5, -6], [-19.5, 6]], 0.5, 0.6);
    // hydraulic rams that back the blade
    k.mirror(s => {
      k.tube([[-9, 1.9, 1.9, 9.6], [1.5, 1.9, 1.9, 9.6]], MID, 0.55, { n: 12, y: s * 9.8 });
      k.tube([[1.5, 1.05, 1.05, 9.8], [6.5, 1.05, 1.05, 9.8]], BARE, 0.9, { n: 10, y: s * 9.8 });
      box(-10.5, -7.5, s * 8.2, s * 11.6, 6.5, 11.4, DARK, 0.4, 0.5);
    });

    // ---- the cab: a raised armoured canopy with a lit instrument slit at the front
    const cab = [[-7, -5.2], [1.5, -5.8], [5.6, -3.6], [5.6, 3.6], [1.5, 5.8], [-7, 5.2]];
    k.slab(cab, 9, 14.4, MID, 0.55, 0.9);
    const glass = k.inset(cab, 1.3);
    wedge(glass, 13, (x, y) => 16.2 - (x + 7) * 0.12 - Math.abs(y) * 0.06, 0.5, GLASS, 0.96);
    k.box(-3.2, -2.2, -4.4, 4.4, 13.5, 16.6, MID, 0.55, 0.3); // canopy frame bar
    k.box(4.9, 6.0, -2.6, 2.6, 13.2, 14.6, LAMP, 2.55, 0.2);

    // ---- radiator behind the cab: thin slits sunk between raised ribs, warming only under thrust
    k.box(-19.5, -9, -5.8, 5.8, 9, 12.4, DARK, 0.4, 0.6);
    for (let i = 0; i < 4; i++) {
      const x = -18.2 + i * 2.5;
      k.box(x + 0.9, x + 1.5, -4.0, 4.0, 11.6, 12.1, HOT, 1.4, 0);
      k.box(x + 1.5, x + 2.5, -5.2, 5.2, 11.6, 13.7, MID, 0.6, 0.35);
      k.box(x, x + 0.9, -5.2, 5.2, 11.6, 13.2, DARK, 0.5, 0.3);
    }
    k.box(-19.0, -17.6, -5.2, 5.2, 11.6, 13.7, MID, 0.6, 0.35);

    // ---- short outboard engine pods on pylons, well behind the blade wings
    k.mirror(s => {
      const y = s * 17.5;
      k.tube([[-20.5, 3.6, 3.6, 5.0], [-17.5, 4.2, 4.5, 5.0], [-7.5, 4.2, 4.5, 5.0], [-4, 3.4, 3.4, 4.8]], STEEL, 0.5, { n: 16, p: 2.4, y });
      pipe(-16, -25, y, 5.0, 3.4, 4.1, 0.6, DARK, 0.7, HOT, 1.85);
      box(-21.2, -19.6, y - 4.0, y + 4.0, 0.8, 9.7, MID, 0.55, 0.5); // clamp ring at the pod tail
      // pylons to the hull
      box(-15, -5, s * 8.5, s * 13.8, 2.4, 7.6, DARK, 0.45, 0.8);
      box(-13, -6.5, s * 9, s * 13.4, 7.0, 8.6, MID, 0.5, 0.5);
      // a running lamp sunk in a housing on the outboard side
      box(-16.5, -11.5, s * 18.6, s * 21.0, 8.0, 10.0, DARK, 0.35, 0.5);
      box(-15.8, -12.2, s * 19.2, s * 20.4, 9.2, 10.15, LAMP, 2.8, 0.15);
      k.seam([[-10, y - 4.2], [-10, y + 4.2]], 0.6, 0.8);
    });

    // ---- main engine: a bigger bell framed by a clamp, with a tail lamp above it
    pipe(-15, -25, 0, 6.3, 4.8, 5.5, 0.6, DARK, 0.7, HOT, 1.85);
    k.box(-22.2, -19.8, -6.6, 6.6, 0.6, 12.0, MID, 0.55, 0.6);
    k.box(-21.8, -20.2, -1.0, 1.0, 11.6, 12.5, LAMP, 2.7, 0.15);

    return k.done();
  },
});
