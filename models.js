// The models of Thrust: the ship, the enemies and the pickups. Built with the kit in modelkit.js.
'use strict';
(function () {
  const Kit = window.THRUST_KIT.Kit;

  // ---- the player's ship: a mining tug with a ram prow ----
  function ship() {
    const k = Kit(7);
    const HULL = [0.21, 0.24, 0.29], PLATE = [0.12, 0.135, 0.165], DARK = [0.035, 0.04, 0.05], STEEL = [0.30, 0.32, 0.35], AMBER = [0.60, 0.25, 0.025], DECK = [0.075, 0.085, 0.105];
    const GLASS = [0.015, 0.045, 0.08], FIRE = [1.0, 0.42, 0.07], LAMP = [0.2, 0.7, 1.0];
    // wings: a swept plate each side, with a spar and radiator slats
    k.mirror(s => {
      k.slab([[7, s * 7], [0, s * 21.5], [-15, s * 21.5], [-19, s * 7]], 1.0, 3.4, PLATE, 0.45, 1.0);
      k.slab([[3, s * 8], [-2, s * 19], [-5, s * 19], [-3, s * 8]], 3.3, 4.1, HULL, 0.5, 0.4);
      for (let i = 0; i < 4; i++) k.box(-14.5 + i * 2.6, -12.9 + i * 2.6, s * 9.5, s * 15, 3.3, 3.9, DARK, 0.3, 0.2);
      k.seam([[-15, s * 15.6], [-4, s * 15.6]], 0.5, 0.5);
      // engine pod on the wing tip
      k.tube([[-22.5, 2.9, 2.9, 3.6], [-20, 3.9, 3.9, 3.8], [-9, 4.0, 4.0, 4.0], [-3, 3.2, 3.2, 3.9], [1.5, 1.4, 1.4, 3.6]], STEEL, 0.62, { y: s * 17.5, n: 12 });
      k.tube([[-24.6, 3.3, 3.3, 3.6], [-22.2, 3.5, 3.5, 3.6]], DARK, 0.7, { y: s * 17.5, n: 12 });
      k.tube([[-25.3, 2.5, 2.5, 3.6], [-24.4, 2.5, 2.5, 3.6]], FIRE, 2.0, { y: s * 17.5, n: 10 });
      k.box(-17, -11, s * 17.5 - 1.1, s * 17.5 + 1.1, 7.5, 8.4, DARK, 0.4, 0.3);  // intake grille
      k.tube([[-9.2, 4.25, 4.25, 4.0], [-8.2, 4.25, 4.25, 4.0]], AMBER, 0.6, { y: s * 17.5, n: 12 }); // marker band
      k.box(-4, -2.2, s * 21.2, s * 22.3, 2.4, 3.6, [1.0, 0.62, 0.14], 2.8, 0.2);  // wingtip lamp
    });
    // fuselage
    k.tube([[-20.5, 6.5, 3.4, 4.2], [-15, 9.8, 4.8, 4.6], [-5, 10.8, 5.4, 5.0], [7, 8.8, 5.0, 4.8], [16, 6.2, 3.9, 4.2], [22, 3.4, 2.4, 3.6]], HULL, 0.5, { n: 16, p: 3 });
    k.seam([[-10, -10.5], [-10, 10.5]], 0.5, 0.6).seam([[2, -10], [2, 10]], 0.5, 0.6).seam([[12, -7.5], [12, 7.5]], 0.5, 0.6);
    k.seam([[-18, -5.6], [1.5, -5.6]], 0.45, 0.5).seam([[-18, 5.6], [1.5, 5.6]], 0.45, 0.5);
    // main engine block
    k.tube([[-24.2, 4.6, 3.0, 4.0], [-19.5, 5.6, 3.7, 4.2]], DARK, 0.7, { n: 12, p: 3 });
    k.tube([[-25.2, 3.7, 2.1, 4.0], [-24.0, 3.7, 2.1, 4.0]], FIRE, 2.0, { n: 10, p: 3 });
    // ram prow: an amber wedge on a steel keel, the end that hits things
    k.slab([[32.5, 0], [21, -8.6], [14.5, -9.4], [12, -4.6], [12, 4.6], [14.5, 9.4], [21, 8.6]], -1.2, 1.4, DARK, 0.75, 0.6);
    k.slab([[31, 0], [20.5, -7.6], [15, -8.3], [13, -4.2], [13, 4.2], [15, 8.3], [20.5, 7.6]], 1.3, 7.0, AMBER, 0.85, 2.0);
    k.slab([[32.2, 0], [21.5, -8.2], [20.2, -7], [29.6, 0], [20.2, 7], [21.5, 8.2]], 1.2, 2.4, [0.75, 0.72, 0.66], 0.95, 0.4); // the cutting edge, worn bright
    k.seam([[29, 0], [16, 0]], 0.5, 0.7).seam([[21, -7], [17, 0], [21, 7]], 0.5, 0.6);
    // canopy: dark glass in a frame
    k.slab([[14, 0], [10.5, -4.3], [0, -5.2], [-5, -3.4], [-5, 3.4], [0, 5.2], [10.5, 4.3]], 8.2, 9.6, PLATE, 0.5, 0.6);
    k.tube([[-3.5, 2.4, 1.2, 9.9], [1, 3.6, 2.5, 10.2], [7, 3.3, 2.3, 9.9], [12, 1.4, 0.9, 9.3]], GLASS, 0.98, { n: 12 });
    k.box(11.6, 12.6, -1.0, 1.0, 9.9, 10.5, LAMP, 2.6, 0.2);
    // back: spine, hatches, pipes; nose: the laser emitter
    k.slab([[-4, -8], [-17, -7.4], [-19.5, -4], [-19.5, 4], [-17, 7.4], [-4, 8]], 8.9, 9.7, DECK, 0.4, 0.4); // engine deck, darker than the armour
    k.box(-18, -6, -1.8, 1.8, 8.6, 10.9, PLATE, 0.45, 0.7);
    k.box(-16.5, -13.5, -1.1, 1.1, 10.5, 11.2, STEEL, 0.7, 0.25);
    k.mirror(s => { k.box(-13, -7, s * 5.4 - 1.5, s * 5.4 + 1.5, 8.6, 9.5, DARK, 0.35, 0.3);
      k.tube([[-17, 0.7, 0.7, 9.2], [-6, 0.7, 0.7, 9.6]], PLATE, 0.6, { y: s * 8.2, n: 6 }); });
    k.tube([[14, 1.5, 1.3, 7.8], [18.5, 1.3, 1.2, 7.8], [24.5, 0.9, 0.9, 7.4]], STEEL, 0.8, { n: 8 });
    k.box(24.2, 25.6, -0.8, 0.8, 6.7, 8.1, [1.0, 0.86, 0.55], 2.75, 0.2);
    return k.done();
  }

  // ---- Hound: a fast biter. A low wedge of a body behind two heavy mandibles that reach further than it is long. ----
  function hound() {
    const k = Kit(3);
    const BODY = [0.20, 0.016, 0.012], JAW = [0.52, 0.035, 0.02], DARK = [0.03, 0.01, 0.01], STEEL = [0.62, 0.60, 0.58], BONE = [0.55, 0.48, 0.40], EYE = [1.0, 0.22, 0.04];
    k.mirror(s => {
      k.slab([[30.5, s * 2.0], [25.5, s * 3.2], [14, s * 6.4], [5, s * 5.6], [-3, s * 9], [3, s * 14.6], [16, s * 14], [26.5, s * 9.2]], 0.4, 5.6, JAW, 0.62, 1.6); // mandible
      k.slab([[30.2, s * 2.2], [25.5, s * 3.4], [14, s * 6.6], [14.6, s * 8.2], [25.2, s * 5.2]], 5.4, 6.3, STEEL, 0.95, 0.35); // its cutting edge
      k.slab([[20, s * 4.8], [17.5, s * 5.4], [18.2, s * 2.4]], 1.2, 3.6, STEEL, 0.95, 0.5).slab([[13.5, s * 6.4], [11, s * 6.6], [11.8, s * 3.8]], 1.2, 3.6, STEEL, 0.95, 0.5); // teeth
      k.seam([[24, s * 8.6], [6, s * 12]], 0.6, 0.6);
      k.turn(1.5, s * 9.6, [[5.4, 3.0], [6.8, 2.8], [7.2, 1.6]], 10, DARK, 0.8, { crease: 0 }); // hinge
      k.tube([[-21, 2.4, 2.2, 3.0], [-14, 3.3, 2.9, 3.2]], DARK, 0.75, { y: s * 5.4, n: 10 }); // engines
      k.tube([[-21.9, 1.7, 1.6, 3.0], [-20.8, 1.7, 1.6, 3.0]], EYE, 2.0, { y: s * 5.4, n: 8 });
      k.slab([[-4, s * 9], [-15, s * 15.5], [-18.5, s * 13], [-13, s * 7]], 1.2, 3.4, BODY, 0.5, 0.8); // rear fins
      k.box(7.2, 9.8, s * 3.3 - 0.8, s * 3.3 + 0.8, 6.2, 7.0, EYE, 2.0, 0.25); // eyes, sunk under the brow
    });
    k.tube([[-18, 7, 2.6, 3.2], [-10, 10.8, 3.9, 3.6], [0, 9.4, 4.3, 3.9], [9, 5.6, 3.3, 3.5], [13.5, 3, 2.2, 3.1]], BODY, 0.5, { n: 16, p: 3 });
    k.slab([[12, 0], [9, -5.2], [3, -6.4], [3, 6.4], [9, 5.2]], 6.6, 8.2, BODY, 0.55, 0.8); // brow plate
    k.seam([[-6, -10], [-9, 0], [-6, 10]], 0.6, 0.7).seam([[-13, -8], [-15, 0], [-13, 8]], 0.6, 0.7);
    k.slab([[2, 0], [-6, -1.6], [-17, 0], [-6, 1.6]], 7.2, 9.4, BONE, 0.7, 0.9); // spine
    return k.done();
  }

  // ---- Sentry: an armoured gun platform. Its front (+x) carries the gun and the shield horns; its sides and back vent. ----
  function sentry() {
    const k = Kit(5);
    const ARMOUR = [0.095, 0.105, 0.08], PLATE = [0.20, 0.215, 0.17], HORN = [0.40, 0.41, 0.36], DARK = [0.03, 0.032, 0.03], TRIM = [0.30, 0.22, 0.04];
    const HOT = [1.0, 0.30, 0.08], VENT = [1.0, 0.52, 0.12];
    k.turn(0, 0, [[-3.5, 25], [-0.5, 31], [5, 31], [8, 26.5]], 8, ARMOUR, 0.5, { rot: 0.3927 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + 0.3927; k.seam([[Math.cos(a) * 22.5, Math.sin(a) * 22.5], [Math.cos(a) * 30, Math.sin(a) * 30]], 0.6, 0.7); }
    k.turn(0, 0, [[8, 23.5], [10, 22.5]], 8, TRIM, 0.5, { rot: 0.3927 });
    k.ringSeam(0, 0, 19.5, 32, 0.6, 0.6);
    k.turn(0, 0, [[10, 17.6], [11.6, 17.2]], 8, DARK, 0.6, { rot: 0.3927 }); // turret collar
    k.turn(0, 0, [[11.4, 15.2], [14.4, 14.8], [16.4, 11.2], [17, 6.5]], 8, PLATE, 0.65); // an armoured cap, not a ball
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + 0.3927; k.seam([[Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * 15, Math.sin(a) * 15]], 0.5, 0.5); }
    k.turn(-6, 0, [[16.6, 3.6], [18, 3.2]], 10, DARK, 0.6); // hatch
    k.box(6, 17, -6.6, 6.6, 8.6, 16, PLATE, 0.6, 1.8); // gun mantlet
    k.tube([[15, 4.2, 4.2, 12], [19.5, 4.2, 4.2, 12], [20.5, 5.6, 5.6, 12], [26, 5.6, 5.6, 12], [27, 3.5, 3.5, 12], [42, 3.5, 3.5, 12], [43, 4.7, 4.7, 12], [47.2, 4.7, 4.7, 12]], DARK, 0.85, { n: 12, crease: 35 }); // barrel
    k.tube([[46.8, 3.1, 3.1, 12], [48.1, 3.1, 3.1, 12]], HOT, 2.0, { n: 10 }); // muzzle: glows as it charges
    const grille = (x0, x1, y0, y1, bars, alongX) => { // a vent sunk into the armour: a dark housing, the glow inside, bars across it
      k.box(x0 - 1.4, x1 + 1.4, y0 - 1.4, y1 + 1.4, 1, 8.6, DARK, 0.5, 0.6);
      k.box(x0, x1, y0, y1, 2, 8.9, VENT, 3.0, 0);
      for (let i = 1; i < bars; i++) { const f = i / bars; if (alongX) k.box(x0 + (x1 - x0) * f - 0.7, x0 + (x1 - x0) * f + 0.7, y0 - 0.6, y1 + 0.6, 7.4, 9.6, DARK, 0.5, 0.2); else k.box(x0 - 0.6, x1 + 0.6, y0 + (y1 - y0) * f - 0.7, y0 + (y1 - y0) * f + 0.7, 7.4, 9.6, DARK, 0.5, 0.2); }
    };
    k.mirror(s => {
      k.slab([[14, s * 19], [35, s * 20], [38.5, s * 27], [18, s * 31.5]], 0.5, 12, HORN, 0.6, 2.0); // shield horn: the pale, heavy front
      k.seam([[19, s * 25], [34, s * 24]], 0.6, 0.7);
      k.box(34.6, 38.6, s * 23.8 - 2.2, s * 23.8 + 2.2, 4, 10, HOT, 1.45, 0.4); // horn emitter
      grille(-14, 4, Math.min(s * 26.6, s * 30.4), Math.max(s * 26.6, s * 30.4), 6, true); // side vent
      for (let i = 0; i < 3; i++) k.box(-21 + i * 3.6, -19 + i * 3.6, s * 12 - 3.4, s * 12 + 3.4, 8.2, 9.4, DARK, 0.3, 0.3); // louvres
    });
    grille(-30.6, -26.6, -8, 8, 6, false); // the soft back
    return k.done();
  }

  // ---- pickups: small solid objects that tumble, each with a lit part in its own colour ----
  function cell() { // shield: a hexagonal power cell with a blue band
    const k = Kit(11), STEEL = [0.20, 0.23, 0.27], DARK = [0.05, 0.06, 0.08], BLUE = [0.12, 0.5, 1.0];
    k.turn(0, 0, [[-8.5, 6], [-7, 10.5], [-3, 10.5], [-2.4, 9.4]], 6, STEEL, 0.8);
    k.turn(0, 0, [[-2.4, 11.6], [2.4, 11.6]], 6, BLUE, 3.0);
    k.turn(0, 0, [[2.4, 9.4], [3, 10.5], [7, 10.5], [8.5, 6]], 6, STEEL, 0.8);
    k.turn(0, 0, [[8.4, 3.4], [9.6, 2.8]], 6, DARK, 0.7).turn(0, 0, [[-9.6, 2.8], [-8.4, 3.4]], 6, DARK, 0.7);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; k.at(Math.cos(a) * 10.9, Math.sin(a) * 10.9, a, () => k.box(-0.9, 0.9, -1.3, 1.3, -8, 8, DARK, 0.85, 0.3)); } // cage rods
    return k.done({ plain: true });
  }
  function crate() { // hull: a repair crate with an amber cross on both faces
    const k = Kit(13), STEEL = [0.22, 0.15, 0.07], EDGE = [0.10, 0.09, 0.08], AMBER = [1.0, 0.52, 0.08];
    k.box(-9.4, 9.4, -9.4, 9.4, -5.4, 5.4, STEEL, 0.55, 1.6);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) k.box(sx * 8.4 - 1.8, sx * 8.4 + 1.8, sy * 8.4 - 1.8, sy * 8.4 + 1.8, -6, 6, EDGE, 0.8, 0.6); // corner posts
    for (const z of [-1, 1]) {
      k.box(-6, 6, -1.9, 1.9, z > 0 ? 5.3 : -6.2, z > 0 ? 6.2 : -5.3, AMBER, 3.0, 0);
      k.box(-1.9, 1.9, -6, 6, z > 0 ? 5.3 : -6.2, z > 0 ? 6.2 : -5.3, AMBER, 3.0, 0);
    }
    return k.done({ plain: true });
  }
  function charge() { // blast: a violet crystal core held in a dark collar
    const k = Kit(17), DARK = [0.07, 0.06, 0.09], STEEL = [0.26, 0.24, 0.30], VIOLET = [0.5, 0.26, 1.0];
    const hex = k.ngon(6, 8.5, 0);
    k.loft([k.ring(hex, -12, 0.05), k.ring(hex, 0, 1), k.ring(hex, 12, 0.05)], VIOLET, 2.85);
    k.turn(0, 0, [[-3, 10.6], [-1.8, 12.6], [1.8, 12.6], [3, 10.6]], 6, DARK, 0.8, { rot: 0.5236 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832; k.at(0, 0, a, () => k.box(11, 14.5, -1.4, 1.4, -1.4, 1.4, STEEL, 0.85, 0.4)); } // three claws
    return k.done({ plain: true });
  }

  function lancePick() { // a long magenta rod held in two dark clamps
    const k = Kit(43), DARK = [0.07, 0.06, 0.09], ROD = [1.0, 0.18, 0.62];
    k.tube([[-14, 0.6, 0.6, 0], [-11, 2.4, 2.4, 0], [9, 2.4, 2.4, 0], [15, 0.4, 0.4, 0]], ROD, 2.9, { n: 8 });
    for (const x of [-7, 5]) k.tube([[x - 1.6, 4.4, 4.4, 0], [x + 1.6, 4.4, 4.4, 0]], DARK, 0.85, { n: 8, crease: 0 });
    return k.done({ plain: true });
  }
  function scatterPick() { // a clip of yellow shot in a dark frame
    const k = Kit(47), DARK = [0.07, 0.07, 0.06], SHOT = [1.0, 0.82, 0.10];
    k.box(-9, 9, -6.5, 6.5, -2.2, 2.2, DARK, 0.8, 1);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.ball(-5.4 + i * 5.4, -2.8 + j * 5.6, 0, 2.5, 1.3, SHOT, 2.9, 8);
    return k.done({ plain: true });
  }
  // ---- Burr: a dark seed with eight long pale spines. Folded, it is a smooth glowing bead. ----
  function spines(k, r0, r1, w, color, g, tip) {
    for (let i = 0; i < 8; i++) k.at(0, 0, i / 8 * 6.2832 + 0.3927, () => {
      const sq = (r, h) => [[r, -h, -h], [r, h, -h], [r, h, h], [r, -h, h]];
      if (tip) { k.loft([sq(r0, w), sq(r0 + (r1 - r0) * 0.3, w * 0.8), sq(r0 + (r1 - r0) * 0.88, w * 0.28)], color, g, { vary: 0.05 }); k.loft([sq(r0 + (r1 - r0) * 0.88, w * 0.28), sq(r1, 0.15)], tip, 1.9);
        k.turn(r0 + 1.5, 0, [[-3, 3.6], [-1, 4.1], [1, 4.1], [3, 3.6]], 10, [0.16, 0.14, 0.13], 0.85); } // a socket at the root
      else k.loft([sq(r0, w), sq(r0 + (r1 - r0) * 0.45, w * 0.6), sq(r1, 0.25)], color, g, { vary: 0.05 });
    });
  }
  function burr() {
    const k = Kit(19);
    k.ball(0, 0, 0, 18, 0.62, [0.04, 0.016, 0.022], 0.4, 20);
    k.turn(0, 0, [[-1.3, 18.4], [1.3, 18.4]], 20, [1.0, 0.22, 0.12], 1.7);
    k.turn(0, 0, [[10.4, 6.5], [12.2, 5.6], [12.6, 3]], 10, [0.16, 0.14, 0.13], 0.85);
    k.ringSeam(0, 0, 11.5, 28, 0.6, 0.6);
    spines(k, 14, 45, 3.0, [0.66, 0.60, 0.50], 0.92, [1.0, 0.22, 0.06]);
    return k.done();
  }
  function burrBead() {
    const k = Kit(23);
    k.ball(0, 0, 0, 16.5, 0.62, [0.06, 0.85, 0.28], 2.0, 20); // green: safe to ram now
    k.turn(0, 0, [[-2, 17.4], [0, 18.6], [2, 17.4]], 20, [0.03, 0.10, 0.05], 0.7, { crease: 0 }); // a dark rim, so the green has an edge
    spines(k, 13, 23, 3.4, [0.16, 0.14, 0.13], 0.6);
    return k.done({ plain: true });
  }
  // ---- Magpie: a narrow blue-black dart with one swept blade each side, the outer third white. ----
  function magpie() {
    const k = Kit(29), BODY = [0.035, 0.06, 0.15], WHITE = [0.95, 0.96, 1.0], GOLD = [1.0, 0.66, 0.10];
    k.mirror(s => {
      k.slab([[7, s * 2], [-11, s * 17.5], [-16, s * 16.5], [-6, s * 2]], 1.4, 2.9, BODY, 0.95, 0.6);
      k.slab([[-4.6, s * 9.4], [-11.2, s * 17.2], [-15.6, s * 16.3], [-9.6, s * 8.6]], 2.8, 3.5, WHITE, 0.6, 0.3);
    });
    k.tube([[-16, 1.6, 1.3, 2.8], [-9, 4.0, 2.5, 3.1], [2, 3.6, 2.5, 3.1], [13, 1.9, 1.5, 2.7], [23.5, 0.4, 0.4, 2.4]], BODY, 0.95, { n: 12 });
    k.tube([[-8.4, 4.25, 2.75, 3.1], [-5.6, 4.3, 2.8, 3.1]], WHITE, 0.6, { n: 12 }); // white band round the waist
    k.seam([[4, -3.4], [4, 3.4]], 0.5, 0.5);
    k.box(7.6, 9.4, -0.7, 0.7, 5.0, 5.7, [0.1, 0.95, 0.8], 3.0, 0.2);
    k.tube([[-17.8, 1.5, 1.3, 2.8], [-16.2, 1.5, 1.3, 2.8]], GOLD, 2.0, { n: 8 });
    return k.done();
  }

  // ---- Kiln: a huge armoured hauler, a blunt drum with round ports on its rim. R: hull radius, n: ports. ----
  function kiln(n, R) {
    const k = Kit(31), ARMOUR = [0.115, 0.108, 0.115], PLATE = [0.20, 0.185, 0.185], DARK = [0.03, 0.03, 0.035], TRIM = [0.40, 0.11, 0.035], HEART = [1.0, 0.36, 0.05], STEEL = [0.30, 0.29, 0.30];
    k.turn(0, 0, [[-8, R * 0.90], [-3, R], [7, R], [13, R * 0.90]], 48, ARMOUR, 0.5, { rot: 0.13, crease: 0, vary: 0.2 });
    k.turn(0, 0, [[13, R * 0.80], [17, R * 0.76]], 48, PLATE, 0.55, { crease: 0, vary: 0.18 });
    k.turn(0, 0, [[17, R * 0.60], [19, R * 0.575]], 48, TRIM, 0.55, { crease: 0, vary: 0.1 });
    k.turn(0, 0, [[19, R * 0.42], [25, R * 0.36], [29, R * 0.27], [31.5, R * 0.25], [31.5, R * 0.20], [25.5, R * 0.185]], 32, PLATE, 0.6, { rot: 0.26, crease: 40 }); // the crown, open at the top
    k.turn(0, 0, [[25.4, R * 0.18], [26.2, R * 0.18]], 20, HEART, 2.0); // the furnace throat, deep inside it
    for (let i = 0; i < 3; i++) k.at(0, 0, i * 1.0472, () => k.box(-R * 0.235, R * 0.235, -2.2, 2.2, 30.4, 32.4, DARK, 0.6, 0.5)); // a grate over the glow
    k.ringSeam(0, 0, R * 0.70, 64, 0.9, 0.8).ringSeam(0, 0, R * 0.50, 48, 0.9, 0.8).ringSeam(0, 0, R * 0.90, 72, 0.9, 0.8);
    const m = n * 4;
    for (let i = 0; i < m; i++) { const a = (i + 0.5) / m * 6.2832; // plating: radial seams, and a row of clamps round the trim
      k.seam([[Math.cos(a) * R * 0.61, Math.sin(a) * R * 0.61], [Math.cos(a) * R * 0.795, Math.sin(a) * R * 0.795]], 0.8, 0.8);
      k.seam([[Math.cos(a + 0.2) * R * 0.81, Math.sin(a + 0.2) * R * 0.81], [Math.cos(a + 0.2) * R * 0.985, Math.sin(a + 0.2) * R * 0.985]], 0.8, 0.8);
      k.at(Math.cos(a) * R * 0.555, Math.sin(a) * R * 0.555, a, () => k.box(-3, 3, -4, 4, 18.6, 20.4, STEEL, 0.75, 0.6)); }
    for (let i = 0; i < n; i++) { // each port: a dark collar set into the rim, ribs running in to the crown, pipes beside it
      const a = i / n * 6.2832;
      k.at(0, 0, a, () => {
        k.turn(R - 16, 0, [[12, 35], [21, 35], [22, 33.4], [22, 28], [15, 26]], 24, PLATE, 0.6, { crease: 20 }); // a thick collar round a sunk socket
        k.turn(R - 16, 0, [[14, 26.2], [15.4, 26.2]], 24, [0.012, 0.012, 0.014], 0.3, { crease: 0 }); // the iris
        k.mirror(sg => { k.slab([[R * 0.44, sg * 8 - 2.6], [R * 0.44, sg * 8 + 2.6], [R - 48, sg * 15 + 2.6], [R - 48, sg * 15 - 2.6]], 17, 22, PLATE, 0.5, 1.0);
          k.tube([[R * 0.62, 1.8, 1.8, 15], [R - 30, 1.8, 1.8, 15]], STEEL, 0.85, { y: sg * 31, n: 8 }); });
      });
      k.at(0, 0, a + 3.1416 / n, () => { // between ports: a running lamp and a hatch
        k.box(R - 9, R - 3, -5, 5, 13, 15, [1.0, 0.30, 0.10], 3.0, 0.4);
        k.box(R * 0.82, R * 0.93, -9, 9, 13, 14.6, PLATE, 0.5, 0.6);
        k.box(R * 0.63, R * 0.74, -7, 7, 16.6, 18.4, DARK, 0.4, 0.5);
      });
    }
    return k.done({ reach: 1.6 });
  }
  // ---- Span anchor: an upright pylon, a pale collar round a red lens, with a forked emitter (+x) facing its twin. ----
  function anchor() {
    const k = Kit(37), STEEL = [0.13, 0.12, 0.15], PALE = [0.50, 0.50, 0.55], DARK = [0.03, 0.03, 0.04], HOT = [1.0, 0.12, 0.08];
    k.turn(0, 0, [[-5, 15], [-1, 19.5], [4, 19.5], [6.5, 16.5]], 6, STEEL, 0.6, { rot: 0.5236 });
    for (const a of [2.0944, 3.1416, 4.1888]) k.at(0, 0, a, () => k.slab([[13, -2.4], [24, -1.4], [24, 1.4], [13, 2.4]], -3, 4.6, STEEL, 0.6, 1.0)); // stabilisers
    k.turn(0, 0, [[6.5, 15.4], [10, 15.8], [12, 13.4], [12, 9.8], [9, 9.2]], 24, PALE, 0.75, { crease: 30 }); // collar
    k.turn(0, 0, [[9, 9.4], [11.6, 9.0], [12.2, 6.6]], 20, DARK, 0.8, { crease: 0 }); // lens housing
    k.turn(0, 0, [[11.8, 6.4], [13.4, 5.2], [14, 2.4]], 16, HOT, 2.0); // lens
    k.mirror(s => { k.slab([[9, s * 4.4], [28, s * 3.2], [28, s * 6.4], [9, s * 10]], 1.5, 7.5, PALE, 0.75, 1.2); k.seam([[13, s * 6.6], [26, s * 4.8]], 0.5, 0.5); }); // the fork
    k.box(18, 26.5, -1.5, 1.5, 3, 6, HOT, 2.0, 0.3);
    k.box(-14, -11, -5, 5, 6.3, 7.3, HOT, 3.0, 0.2);
    return k.done();
  }
  // ---- Courier: a long armoured runner. Heavy plate on the nose and back; lit cargo bays sunk into both flanks. ----
  function courier() {
    const k = Kit(41), PLATE = [0.40, 0.43, 0.46], PALE = [0.58, 0.60, 0.63], DARK = [0.045, 0.055, 0.07], BAY = [0.15, 0.75, 1.0], FIRE = [0.4, 0.8, 1.0];
    k.tube([[-37, 8, 5, 5.5], [-31, 11.2, 6.2, 6], [9, 11.6, 6.6, 6], [26, 9.8, 5.8, 5.6], [33, 7, 4.4, 5.2]], PLATE, 0.75, { n: 16, p: 4 });
    k.tube([[23.5, 10.6, 6.5, 5.6], [32, 8.8, 5.6, 5.3], [38, 5.6, 3.9, 5.0], [40.5, 2.6, 2.0, 4.8]], DARK, 0.9, { n: 14, p: 3 }); // the armoured nose, blunt
    for (const x of [-24, -15, -6, 3, 12]) k.seam([[x, -11.6], [x, 11.6]], 0.7, 0.8); // its hull is a row of sealed sections
    k.slab([[20, -3.4], [20, 3.4], [-28, 3.4], [-28, -3.4]], 12.2, 14.2, PALE, 0.8, 0.8); // dorsal armour
    for (const x of [-19, -10.5, -1.5, 7.5]) k.seam([[x, -3.4], [x, 3.4]], 0.5, 0.5);
    k.mirror(s => {
      const y0 = Math.min(s * 10.8, s * 13.6), y1 = Math.max(s * 10.8, s * 13.6);
      k.box(-25, 21.5, y0, y1, 2.6, 9.0, DARK, 0.6, 0.5); // the bay housing along the flank
      k.box(-24, 20.5, y0 + 0.7, y1 - 0.7, 3, 9.3, BAY, 3.0, 0);
      for (let x = -19.5; x < 20; x += 5.6) k.box(x - 0.9, x + 0.9, y0 - 0.3, y1 + 0.3, 8.2, 10, DARK, 0.6, 0.2); // frames across it
      k.slab([[-30, s * 10], [-38, s * 15.5], [-41.5, s * 13.5], [-36, s * 7]], 3, 5.8, PLATE, 0.7, 0.8); // tail fins
    });
    k.tube([[-42.5, 7.6, 4.8, 5.5], [-36.5, 8.8, 5.4, 5.5]], DARK, 0.7, { n: 12, p: 3 }); // engine block
    k.tube([[-43.6, 6.2, 3.6, 5.5], [-42.3, 6.2, 3.6, 5.5]], FIRE, 2.0, { n: 10, p: 3 });
    return k.done();
  }

  // gl: what THRUST_ROCKGL.create returned. Returns mesh ids by name.
  // gl: what THRUST_ROCKGL.create returned. picks: { hound: 'x', ... } chooses another design for an enemy. Returns mesh ids by name.
  const STD = { ship: () => ship(), hound: () => hound(), sentry: () => sentry(), burr: o => o.folded ? burrBead() : burr(), magpie: () => magpie(), anchor: () => anchor(), courier: () => courier(), kiln: o => kiln(o.n, o.R) };
  function make(name, id, opt) { // one enemy model, in the design asked for; the standard one if that design is missing or broken
    const v = id && (window.THRUST_KIT.variants[name] || []).find(q => q.id === id);
    if (v) { try { const m = v.build(Kit, opt || {}); if (m && m.S && m.S.nv > 0 && m.S.nv < 65000) return m; } catch (e) { console.warn('model variant ' + name + '/' + id, e); } }
    return STD[name](opt || {});
  }
  function build(gl, picks) {
    picks = picks || {};
    const e = (name, opt) => gl.addMesh(make(name, picks[name], opt));
    return { ship: e('ship'), hound: e('hound'), sentry: e('sentry'),
      shield: gl.addMesh(cell()), hull: gl.addMesh(crate()), blast: gl.addMesh(charge()),
      burr: e('burr', { folded: false }), burrBead: e('burr', { folded: true }), magpie: e('magpie'),
      lance: gl.addMesh(lancePick()), scatter: gl.addMesh(scatterPick()), kiln: e('kiln', { n: 5, R: 115 }), furnace: e('kiln', { n: 5, R: 150 }), anchor: e('anchor'), courier: e('courier') };
  }
  window.THRUST_MODELS = { build, make, names: Object.keys(STD) };
})();
