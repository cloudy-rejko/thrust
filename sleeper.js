// Thrust: The Sleeper, the final boss, wave 40. "The old reef", "The Turn", "The Chase" and "The last ram". It lies asleep under a reef that has grown
// on it, until the ship has broken the four golden knots. Then it swims, it turns after the ship, its joints
// open on the outside of the bend, and it lunges, slaps with its tail and shakes rocks off its back. After three cut cables it hunts the ship until it boils
// and has to open its gills. With both gill banks wrecked it lies still with its jaws open, and the ship goes in there at full speed, through the spine and out at the tail.
// The shapes and the skin of everything it is made of, whole and wounded, are in sleeper-body.js, its sounds in sleeper-voice.js. Design: design/brainstorm/boss-critique.md (sections 2, 5 and 6) and boss-animal.md.
//
// What index.html needs to know (everything else is in this file):
//   FOES.sleeper, NEW_WAVES.sleeper   by the contracts at the top of foes.js and waves-new.js. One enemy, eight solid pieces.
//   sleepMore()   builds one more mesh while the loading bar is up, true while there is one left to build. field() builds what is missing
//   ?lab=31       starts it. ?lab=31&phase=3 at a phase: 1 is the old reef, 2 the turn, 3 the chase with the cables cut already, 4 the last ram. Without it they come in a row
//   spread: true  in FOES: the body is far longer than any circle, so e.r is huge. Every Blast, Lance or cone therefore asks hurt(), which looks for
//                 a cable in reach by itself; anything that asks "does it touch" has to call touch(e, x, y, r)
//
// The enemy e:
//   e.path        where the head has been, a point every SLEEP.gap units, in unwrapped coordinates. e.hx, e.hy, e.h: the head now, unwrapped, and its course
//   e.b[0..7]     the pieces, head first: x, y (front joint, wrapped), a, vx, vy, w (what offWall and offRock want), cx, cy, R (a circle round it)
//   e.j[1..3]     the joints with cables, behind pieces 1, 2 and 3: bend, side (which flank gapes: -1 left, 1 right), k (0 shut, 1 wide open), gap (how far the plates are drawn apart, follows k)
//   e.c[0..5]     the cables: n (joint), s (side), hp, cut, open, m (the clamp over it: 0 bare, 1 shut), spent (held shut until the body was straight), go (a ram from here cuts it) and way (along this line), ax ay bx by (its two ends, wrapped)
//   e.turn, tgt   a turn is always a half turn, from level to level: which way, and the course it ends on. e.lean, e.next: it has made up its mind and shows it
//   e.att         the attack it is in, one at a time: { k: 'lunge' | 'blade' | 'shake', t, s: 'tell' | 'go' | 'end' ... }, see slAttack. e.wait: time to the next, e.calm: harmless until then
//   e.state       'swim', then 'ride' while the ship is inside it, then 'wreck'. The wave is won SLEEP.die.all seconds after that, and only so
//   e.phase       1, 2, 3 or 4. How a phase begins, fresh or after a lost ship, is in SLBEGIN
//                 What belongs to the old reef (e.nap) stands at "the old reef", what belongs to the chase alone (e.ch, e.g, e.bank, e.pad, e.cam) and to the last ram (e.heart, e.fin) is explained there
// Scars: game.run.sleep keeps the knots, the cables, the gills and the speed still needed at the end of the last beast of this wave, so that a lost ship finds them as they were, at the calm beginning of the same phase.
'use strict';
const SLEEP = {
  len: [460, 560, 520, 520, 460, 320, 260, 400], // the pieces: head, shoulder, trunk 1, trunk 2, hips, two of tail, blade
  prof: [ // half the width along each piece, x from its front joint. The outline and the mesh both come from here
    [[0, 88], [-16, 116], [-60, 146], [-150, 158], [-240, 162], [-330, 166], [-430, 146], [-486, 122]],
    [[34, 96], [10, 150], [-40, 200], [-110, 230], [-320, 230], [-480, 216], [-588, 206]],
    [[-16, 96], [-22, 150], [-52, 192], [-84, 206], [-190, 215], [-400, 208], [-548, 196]],
    [[-16, 88], [-22, 138], [-52, 176], [-84, 188], [-190, 195], [-400, 183], [-548, 164]],
    [[-16, 72], [-22, 114], [-50, 146], [-80, 155], [-170, 160], [-340, 136], [-486, 112]],
    [[30, 52], [6, 82], [-30, 100], [-160, 94], [-346, 74]],
    [[24, 32], [4, 52], [-30, 64], [-150, 54], [-284, 38]],
    [[24, 14], [0, 30], [-60, 34], [-240, 24], [-400, 8]]],
  phases: { 1: 'reef', 2: 'turn', 3: 'chase', 4: 'heart' }, first: 1, // what can be started with &phase=, and where it begins
  gap: 14,             // units between two points of the path
  speed: 420, far: 160, turnV: 350, radius: 500, bank: 1.9, // cruise, how much faster when the ship is far off, its speed in a turn, how tight it turns, how quickly a turn builds up (radians a second squared)
  tall: 1490, slope: 0.12, // the most it may plan to measure from top to bottom (it ends up a little over, up to 1550): the world is 2880 high and a screen up to 1330, so there is always more than a screen between its lowest part and its own top across the seam. And how steeply it swims between two turns
  late: 0.7, lateOff: 1.5, // it turns to where the ship was this long ago: engine on, engine off
  start: 0.85, lean: 0.45, breath: 2.2, // a turn begins at this angle to the ship; the lamps and the head show it for so long before the body follows; the least time between two turns: without that it would circle round a ship for ever, always open, and nobody would see that it is the bend that opens it
  pass: 380, room: 430, // it aims beside the ship, not at it; how far it keeps from its own body
  shut: 0.30, wide: 0.62, bare: 0.40, stretch: 80, straight: 0.15, clamp: 2.2, linger: 2.5, reach: 1100, // bend of a joint in radians where it starts to part and where it is wide open; from this share on the cable is bare; how far the plates draw apart; below this share the joint counts as straight, and a clamp closes over the cable in so long; it stands still for up to so long while a ship within reach is coming at it from outside
  hp: 800, need: 3, r: 24, ram: 600, half: 400, gunMost: 330, sure: 80, // a cable; how many to cut; its thickness; ram speed that cuts it, and that does half; most laser damage a second; the green line shows only with this much ram speed to spare, for the cable does not keep still
  share: { lance: 1, sledge: 1, backdraft: 0.5, scatter: 0.07, bow: 0.4, blast: { out: 0.34, in: 0.22, crush: 0 } }, // what the pickup weapons take, as a share of a whole cable
  flinch: 2.0, clench: 3.4, // after a cut it does nothing for so long, and holds every joint shut for so long: one cable for each bend
  rage: { most: [0, 12, 19], turnV: 660, breath: 0.5, wait: 0.8 }, // after the first cut it is angry: every joint clamped, it swims faster and hunts until it has lunged once, after the second cut twice, or for so long at most. Its side line is red then
  wait: [1.4, 1.0, 0.7], calm: 4, touch: 10, // time between two attacks, by cables cut; harmless at the start; the most any touch of its body costs, but for the jaws and the blade. All costs are final: no act factor
  lunge: { near: 330, far: 1400, len: [1500, 1200, 950], half: 215, off: 1.15, aim: 0.95, lock: 0.6, lead: 900, v: 1400, cost: 90 }, // the lane follows the ship for aim seconds, then stands for lock seconds, then it comes. It aims where the ship will be by then if it just flies on, up to lead ahead of it
  blade: { r: 700, half: 1.05, tell: 1.1, go: 0.3, cost: 60, linger: 0.4 },
  shake: { tell: 1.4, v: 420, cost: 40, near: 130, linger: 1.3, again: 7, len: 780 },
  supply: { every: 50, first: 24, life: 24, list: ['blast', 'lance', 'sledge', 'scatter'] }, // something useful comes off its back on a clock, whoever is winning

  chase: { calm: 4, scream: 2.7, boil: 1.3, shut: 0.8, hurt: 2.4, rest: 1.8, // seconds: harmless at the start of the phase; the scream that begins it; from boiling to open; closing; reeling after a wrecked bank; before the first snap of a new run
    base: 520, cruise: 900, turnV: 860, least: 620, v: [1200, 1290], hot: 200, gap: 430, push: 0.9, lead: 1.5, // its speed: at first, with the ship not in front of it, in a half turn, and in pursuit: the ship's own speed and a share of what the gap is over or under. At most v, by banks wrecked, and hot more when it is hot
    radius: 465, steep: 0.95, fold: 1380, lean: 0.35, // how steeply it dives after the ship; how tall it may make itself by that; from this angle off its level course, and this far behind the head, the ship counts as passed, and it turns: the ship is then in front of it again when it has come round
    round: { v: 1450, t: 3.6, y: 700, run: 1200, other: 1150, steep: 0.6, level: 500, lost: 1.5, brake: 330, with: 200, room: 350 }, // a ship behind it, see slWhich: its speed when it runs on round the world, within how many seconds that has to bring it back; how much higher or lower the ship may be for braking (y) and for running on (run: it draws level on the way), and from where a turn away from the ship is as good; how steeply it draws level with it; after so long it turns in any case; what it brakes to
    heat: { run: [0.72, 1.0], rock: [0, 0.2, 0.45, 1.0], snap: 4, blade: 4, ear: 1500, after: 5, miss: 60 }, // a second while the ship is within ear; for each rock by size; for each snap and slap. What is left after a wrecked bank, and after an opening that brought nothing
    open: [7, 5.5], more: 1.5, moreMost: 3, away: { from: 700, to: 1700, most: 2 }, // away: up to two seconds more for a ship that is far off when they open, nothing for one that is near // how long the gills stay open, and how much longer after each opening that brought nothing
    snap: { near: 200, slack: 150, far: 950, most: 2100, off: 0.6, half: 215, aim: 0.65, lock: 0.5, lead: 0.3, v: 1700, run: 0.7, wait: [1.7, 1.2], cost: 90 },
    gill: { x: [-150, -245, -340, -435], len: 84, hp: 300, need: 2, ram: 600, two: 1000 }, // a louvre; how many wreck a bank; ram speed that breaks one, and that takes the next one too
    share: { lance: 1, sledge: 1, backdraft: 1, scatter: 0.12, bow: 0.5, blast: { out: 0.6, in: 0.4, crush: 0 } },
    jet: { first: 1.5, tell: 1.15, on: 0.9, both: 2.9, one: 2.4, len: 260, x0: -100, x1: -490, cost: 22, each: 0.35 }, // the banks blow in turn: the first time, how long it glows before, how long it burns, how often with two banks and with one
    pad: { x: -84, y: 178, up: 0.3, fold: 3.2 }, field: 46, view: 1.15, look: 80 },

  heart: { need: 900, least: 600, miss: 75, hp: 600, step: 100, // the speed of the ram into the open jaws, and the least it can come down to: miss less for each ram that failed and each time the jaws were open in vain, step less for so much damage (hp) by the laser or a weapon
    fall: 2.7, beat: 1.4, open: 9, hold: 1.6, cough: 0.8, level: 0.7, // seconds: from the wrecked bank to the open jaws, the one heartbeat in between, how long the jaws stay open and how much longer for a ship that is on its way in, how long they are shut after a ram that was too slow, and before they open again
    off: 0.6, x: 14, half: 72, lane: { len: 900, half: 100, clear: 1500 }, back: 950, wide: 340, // how far to the side it can lunge from here; the mouth: how far before the brow it counts and half its width; the lane, and how far out no rock stays; the ship is thrown out at this speed; within so much beside the mouth a ram counts as one that missed it
    share: { lance: 1, sledge: 1, backdraft: 0.5, scatter: 0.07, bow: 0.5, blast: { out: 0.6, in: 0.4, crush: 0 } } },
  stuck: { after: [40, 100, 100, 100], again: 45 }, // seconds without any progress, by phase, until it says plainly what to do, and until it says it again. The reef is short: from its 75th second on the knots break by themselves
  ride: { sharp: 0.75, v: 1700, lean: 520, room: 0.36, tail: 150, burst: 150, zoom: 0.86, boom: 0.17 }, // boom: seconds from one explosion round the ship to the next // through the spine: speed, how fast the ship can move sideways in there and how much of the width it has, how far past the tail it is let go, how far behind the ship a piece blows, the view a little closer
  die: { last: 2.3, all: 3.6 }, // after that: the last big blow, and then silence until the wave is won

  nap: { // phase 1: it sleeps, and a reef has grown on it
    knots: [[2, 1, 2], [0, 1, 1], [1, -1, 2], [4, -1, 4]], // behind which piece each sits, on which flank (1: where the ship starts), and the piece whose half of the reef falls with it
    r: 34, out: 36, hp: 900, ram: 860, loose: 380, half: 300, // a knot: its thickness, how far it stands out, laser damage; the ram that breaks it, and while the reef is swollen; from half on it does half the work
    share: { lance: 1, sledge: 1, backdraft: 1, scatter: 0.12, bow: 0.5, blast: { out: 1, in: 0, crush: 0 } }, // one shot, one knot. A Blast also strips all the crust it reaches
    every: [5.2, 4.8, 4.4, 4.0], breath: [0.2, 0.4, 0.55, 0.8], swell: [18, 26, 34, 40], loosen: 0.35, cost: 5, // a breath, by knots broken; in it, as shares: the crust brightens until the first, swells until the second, stays until the third, sinks until the fourth; how far; from which share the knots sit loose; what it costs to be touched by it
    heart: [2.4, 2.1, 1.8, 1.5], // seconds from one beat of its heart to the next, by knots broken
    step: 90, horns: 2, most: 75, hold: 14, after: 9, unheld: 40, hush: 1.5, // hold, after, unheld: no first breath before so many seconds, nor so soon after the first crust came off, but after so long in any case
     roar: 0.9, few: 0.5, // one stretch of crust each so many units; with which knot the horns rise; after so long the knots begin to break by themselves, one a breath; the silence, and the breaking off, in seconds; so much of the field is there at first, the rest comes off its back
    lie: { D: 1750, off: 520, amp: 110, len: 520 } }, // the ship starts beside this place of the body, so far from its middle; the body lies in a wave so high and so long

  col: '#c3ccd6', green: '#7dffb0' };
const SLCUM = [0]; SLEEP.len.forEach((l, i) => SLCUM.push(SLCUM[i] + l)); const SLBODY = SLCUM[8];
const SLPHASE = (() => { const q = +((/[?&]phase=(\d+)/.exec(location.search) || [])[1] || SLEEP.first); return SLEEP.phases[q] ? q : SLEEP.first; })();
const slEase = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const slWide = (i, x) => { const P = SLEEP.prof[i]; if (x >= P[0][0]) return P[0][1]; for (let k = 1; k < P.length; k++) if (x >= P[k][0]) { const u = (P[k - 1][0] - x) / (P[k - 1][0] - P[k][0]); return P[k - 1][1] + (P[k][1] - P[k - 1][1]) * u; } return P[P.length - 1][1]; };
const SLHULL = SLEEP.prof.map(P => { const o = []; for (const p of P) o.push(p[0], p[1]); for (let k = P.length - 1; k >= 0; k--) o.push(P[k][0], -P[k][1]); return o; });
const SLMID = SLEEP.prof.map(P => (P[0][0] + P[P.length - 1][0]) / 2), SLR = SLEEP.prof.map((P, i) => Math.max(...P.map(p => Math.hypot(p[0] - SLMID[i], p[1]))));
{ const o = [[-34, 30], [70, 40], [200, 66], [330, 78], [418, 52]], P = []; for (const p of o) P.push(p[0], p[1]); for (const p of o.slice().reverse()) P.push(p[0], -p[1]); SLHULL.push(P, P); SLMID.push(192, 192); SLR.push(240, 240); } // 8 and 9: the paddles, from the hinge outward

// ---------- the meshes, see sleeper-body.js ----------
let sleepMesh = null; // [pieces 0..7, joint]
function sleepMore() { // 0 to 7 the pieces, 8 the drum in a joint, 9 a horn, 10 and 11 the jaws, left and right, 12 a paddle, 13 a louvre, 14 a stretch of the hollow spine, 15 the throat, from 16 on the reef, see SLREEF
  if (!rockGL || !window.THRUST_KIT) return false; sleepMesh = sleepMesh || []; const i = sleepMesh.length; if (i >= SLREEF.all) return false; sleepMesh.push(rockGL.addMesh(i < SLSKIN.COUNT ? SLSKIN.build(i) : slReefBuild(i))); return i < SLREEF.all - 1;
}
const slLampX = (i, q) => { const P = SLEEP.prof[i], x0 = i ? P[0][0] : -128, x1 = P[P.length - 1][0]; return x0 - 70 - q * (x0 - x1 - 130) / 6; };
const SLHORNS = [[-196, 62], [-250, 96], [-316, 70]]; // on the crown, mirrored
function sleepBuild() { while (sleepMore()); }

// ---------- its body ----------
const slOn = (b, x, y) => { const c = Math.cos(b.a), s = Math.sin(b.a); return [b.x + x * c - y * s, b.y + x * s + y * c]; };
function slAt(e, D, out) { // the place on the path D behind the head
  const p = e.path, n = p.length, lx = p[n - 2], ly = p[n - 1], rem = Math.hypot(e.hx - lx, e.hy - ly);
  if (D <= rem) { const u = rem > 1e-6 ? D / rem : 0; out[0] = e.hx + (lx - e.hx) * u; out[1] = e.hy + (ly - e.hy) * u; return out; }
  const q = (D - rem) / SLEEP.gap, k = Math.floor(q), i = n - 2 - k * 2; if (i < 2) { out[0] = p[0]; out[1] = p[1]; return out; }
  const u = q - k; out[0] = p[i] + (p[i - 2] - p[i]) * u; out[1] = p[i + 1] + (p[i - 1] - p[i + 1]) * u; return out;
}
const SLA = [0, 0], SLB = [0, 0];
function slSwim(e, D, out) { // the same with the sideways stroke, which grows toward the tail
  slAt(e, Math.max(0, D - 40), SLA); slAt(e, D + 40, SLB); const dx = SLA[0] - SLB[0], dy = SLA[1] - SLB[1], l = Math.hypot(dx, dy) || 1, u = D / SLBODY, o = (7 + 66 * u * u) * Math.sin(e.beat - u * 5.4);
  slAt(e, D, out); out[0] -= dy / l * o; out[1] += dx / l * o; return out;
}
function slPose(e, dt) { // every piece from the path; dt 0: only place it, no speeds
  const F = [0, 0], G = [0, 0], T = [0, 0]; let ext = 0;
  for (let i = 0; i < 8; i++) {
    const b = e.b[i]; if (i >= 2 && i <= 4) ext += SLEEP.stretch * e.j[i - 1].gap; // a bent joint draws the plates apart, along the path
    slSwim(e, SLCUM[i] + ext, F); slSwim(e, SLCUM[i] + ext + SLEEP.len[i], G); let a = Math.atan2(F[1] - G[1], F[0] - G[0]);
    if (i > 5 && e.tail) { if (i === 7) { F[0] = T[0]; F[1] = T[1]; } a += e.tail * (i === 6 ? 0.7 : 1.2); T[0] = F[0] - Math.cos(a) * SLEEP.len[i]; T[1] = F[1] - Math.sin(a) * SLEEP.len[i]; } // the slap: the last two pieces swing about their joint
    if (e.rattle > 0) a += e.rattle * 0.022 * Math.sin(simTime * 61 + i * 2.1);
    if (i === 0) { b.raw = a; a += e.look; F[0] = G[0] + Math.cos(a) * SLEEP.len[0]; F[1] = G[1] + Math.sin(a) * SLEEP.len[0]; } // the head looks round before the body follows
    if (b.hang > 0 || b.kick > 0) a += b.hang * 0.05 * Math.sin(simTime * 1.9 + i) + b.kick * (i > 4 ? 0.07 : 0.13) * Math.sin((1 - b.kick) * 12); // a piece whose cable is gone hangs loose, and swings at first
    if (dt > 0) { b.vx = (F[0] - b.ux) / dt; b.vy = (F[1] - b.uy) / dt; b.w = wrapAngle(a - b.a) / dt; b.hang += (b.limp - b.hang) * dt; if (b.kick > 0) b.kick = Math.max(0, b.kick - dt * 0.6); } else b.vx = b.vy = b.w = 0;
    b.ux = F[0]; b.uy = F[1]; b.a = a; b.x = mod(F[0], WORLD_W); b.y = mod(F[1], WORLD_H); slMid(b, i);
  }
  for (let n = 1; n <= 3; n++) { const j = e.j[n]; j.bend = wrapAngle(e.b[n].a - e.b[n + 1].a); j.side = j.bend > 0 ? -1 : 1; j.k = slEase(Math.abs(j.bend), SLEEP.shut, SLEEP.wide); }
}
function slMid(b, i) { b.cx = mod(b.x + SLMID[i] * Math.cos(b.a), WORLD_W); b.cy = mod(b.y + SLMID[i] * Math.sin(b.a), WORLD_H); b.R = SLR[i]; }
function slCableAt(e, c) { // the two ends of a cable, at the outer edge of the gap, and the way out of it
  const A = e.b[c.n], B = e.b[c.n + 1], P = SLEEP.prof[c.n], x1 = P[P.length - 1][0], w = Math.min(slWide(c.n, x1), slWide(c.n + 1, -60)) * 0.97, p = slOn(A, x1 + 26, c.s * w), q = slOn(B, -52, c.s * w); c.ax = p[0]; c.ay = p[1]; c.bx = q[0]; c.by = q[1];
  const m = Math.atan2(Math.sin(A.a) + Math.sin(B.a), Math.cos(A.a) + Math.cos(B.a)) + c.s * Math.PI / 2; c.nx = Math.cos(m); c.ny = Math.sin(m);
  c.x = mod(c.ax + wrapDelta(c.bx - c.ax, WORLD_W) / 2 + c.nx * 14, WORLD_W); c.y = mod(c.ay + wrapDelta(c.by - c.ay, WORLD_H) / 2 + c.ny * 14, WORLD_H); // it bows out a little, so that a ram meets it before the plates
  c.vx = (A.vx + B.vx) / 2; c.vy = (A.vy + B.vy) / 2;
}
const SLNEAR = { d: 0, x: 0, y: 0 };
function slCableNear(c, x, y) { // distance from a place to the middle line of a cable, which has a knee at (c.x, c.y)
  let best = 1e9; const px = wrapDelta(x - c.x, WORLD_W), py = wrapDelta(y - c.y, WORLD_H);
  for (let k = 0; k < 2; k++) { const ex = wrapDelta((k ? c.bx : c.ax) - c.x, WORLD_W), ey = wrapDelta((k ? c.by : c.ay) - c.y, WORLD_H), u = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1), 0, 1), d = Math.hypot(px - ex * u, py - ey * u); if (d < best) best = d; }
  return best;
}
const slCore = (e, n) => { const A = e.b[n], B = e.b[n + 1], p = slOn(A, SLEEP.prof[n][SLEEP.prof[n].length - 1][0] + 20, 0), q = slOn(B, -20, 0), x = mod(p[0] + wrapDelta(q[0] - p[0], WORLD_W) / 2, WORLD_W), y = mod(p[1] + wrapDelta(q[1] - p[1], WORLD_H) / 2, WORLD_H); return [x, y, slWide(n + 1, -30) * 0.66]; }; // the drum in the middle of a joint: x, y, radius
const slCuts = e => { let n = 0; for (const c of e.c) if (c.cut) n++; return n; };
const slBeast = () => enemies.find(e => e.kind === 'sleeper') || null;

function spawnSleeper(at) { // at: { x, y, dir }: where the head starts, swimming level
  const e = { id: ++enemyId, kind: 'sleeper', phase: SLPHASE, state: 'swim', t: 0, x: 0, y: 0, vx: 0, vy: 0, a: 0, r: 1e6, hp: 1e9, hitFlash: 0, block: 0,
    hx: at.x, hy: at.y, h: at.dir > 0 ? 0 : Math.PI, om: 0, v: SLEEP.speed, goal: SLEEP.speed, des: at.dir > 0 ? 0 : Math.PI, path: [], beat: rnd(0, 6), look: 0, turn: 0, tgt: 0, next: 0, lean: 0, deny: 0, glide: 3.4, thinkT: 0, lag: SLEEP.late, hist: [], shove: 0, cry: 0, gun: 0, aim: null, px: ship.x, py: ship.y,
    att: null, wait: 1.5, calm: SLEEP.calm, tail: 0, rattle: 0, rage: 0, rageT: 0, jawT: 1.5, mouth: 0, near: 0, behind: 0, had: 0, idle: 0, help: 0, owe: '', supply: SLEEP.supply.first, given: 0, wrong: null, horn: [0, 0, 0, 0, 0, 0],
    b: SLEEP.len.map(() => ({ x: 0, y: 0, ux: 0, uy: 0, a: 0, vx: 0, vy: 0, w: 0, cx: 0, cy: 0, R: 0, limp: 0, hang: 0, kick: 0, dark: [0, 0], block: 0 })), j: [null, 1, 2, 3].map(n => n && { bend: 0, side: 1, k: 0, gap: 0 }), c: [] };
  for (let n = 1; n <= 3; n++) for (const s of [-1, 1]) e.c.push({ n, s, hp: SLEEP.hp, cut: 0, open: false, m: 1, slack: 0, spent: false, way: null, go: false, lit: 0, flash: 0, wait: 0, hot: 0, goT: 0, seen: 0, ax: 0, ay: 0, bx: 0, by: 0, x: 0, y: 0, nx: 0, ny: 0, vx: 0, vy: 0 });
  const lie = SLEEP.nap.lie; for (let D = SLBODY + 500; D >= 0; D -= SLEEP.gap) e.path.push(at.x - at.dir * D, at.nap ? at.y + lie.amp * (Math.cos(D / lie.len) - Math.cos(lie.D / lie.len)) : at.y + 46 * Math.sin(D / 560) * (D < 600 ? D / 600 : 1)); if (at.nap) e.hy = e.path[e.path.length - 1]; // it lies in a gentle S to begin with, asleep in a longer one
  for (let i = 0; i < 60; i++) e.hist.push(ship.x, ship.y);
  const old = game.run && game.run.sleep; if (old && old.wave === game.wave && game.deaths > old.deaths) old.c.forEach((q, i) => { e.c[i].hp = q.hp; if (q.cut === 1) slScar(e, e.c[i]); }); // a scar is a scar: what the lost ship cut stays cut
  slPose(e, 0); const was = old && old.wave === game.wave && game.deaths > old.deaths ? old.e : null; slPads(e); SLBEGIN[slNext()](e, was, at);
  if (game.run) game.run.sleep = { wave: game.wave, deaths: game.deaths, c: e.c, e };
  slPose(e, 0); for (const c of e.c) slCableAt(e, c); if (e.phase === 1) slNapPlace(e); e.x = e.b[0].x; e.y = e.b[0].y; enemies.push(e); logEvent({ k: 'espawn', kind: 'sleeper', phase: e.phase, cuts: slCuts(e), banks: e.ch ? e.ch.round : undefined, knots: e.phase === 1 ? slBroken(e) : undefined }); if (e.phase > 2) logEvent({ k: 'sleepphase', phase: e.phase, at: +game.waveT.toFixed(1), fresh: 1 }); return e;
}
const SLBEGIN = { // the calm start of each phase, for a beast that is put into the field in it. was: the one the lost ship fought, or null if the address asked for this phase
  1(e, was, at) { e.phase = 1; slNapSet(e, was, at.side || 1); },
  2(e) { e.phase = 2; },
  3(e, was) { if (!slCuts(e)) for (const i of [0, 3, 4]) slScar(e, e.c[i]); slChase(e, true); if (was && was.ch) { for (let i = 0; i < 8; i++) { e.g[i].hp = was.g[i].hp; e.g[i].cut = was.g[i].cut; e.g[i].cutT = -9; } e.bank.forEach((q, i) => { q.dead = was.bank[i].dead; }); e.ch.round = was.ch.round; e.ch.fails = was.ch.fails; } },
  4(e, was) { SLBEGIN[3](e, was); for (const q of e.bank) q.dead = true; for (const g of e.g) g.cut = g.cut || 2; e.ch.round = 2; slLast(e, was || null); },
};

// ---------- where it goes ----------
// The rule that makes it fit: it swims level or nearly so, and it turns by half turns only, from level to level. Before it begins anything it flies it ahead
// in its head (slPlan) and asks whether the whole body then still fits (slFits): no higher than SLEEP.tall, and never near itself, across a seam or not.
const slLevel = h => Math.round(h / Math.PI) * Math.PI; // the level course nearest to a course
const slWideAt = D => { for (let i = 0; i < 8; i++) if (D <= SLCUM[i + 1]) return slWide(i, SLCUM[i] - D); return 0; }, SLPAD = Array.from({ length: 40 }, (_, k) => slWideAt(k * 112) + (k * 112 > 1500 ? 14 : 6) + (k * 112 > 2400 ? 26 : 0)); // half its width along the body, and what the stroke adds
function slDrive(q, dt) { // one step of the head. The beast itself goes through here, and every plan
  q.v += (q.goal - q.v) * Math.min(1, dt * (q.fast ? 2.2 : 1.4)); const bank = SLEEP.bank * (q.fast ? Math.max(1, (q.v / 460) ** 2) : 1), most = q.v / (q.fast ? SLEEP.chase.radius : SLEEP.radius), rem = (q.tgt - q.h) * q.turn;
  const plan = q.turn ? q.turn * Math.min(most, Math.sqrt(Math.max(0, rem) * 1.5 * bank)) : clamp(Math.sign(wrapAngle(q.des - q.h)) * Math.sqrt(Math.abs(wrapAngle(q.des - q.h)) * 1.2 * bank) * Math.min(1, Math.abs(wrapAngle(q.des - q.h)) * 12), -most, most); // back to level as tight as it can: at a slope every moment makes it taller
  q.om += clamp(plan - q.om, -bank * dt, bank * dt); q.h += q.om * dt; q.hx += Math.cos(q.h) * q.v * dt; q.hy += Math.sin(q.h) * q.v * dt;
}
function slPlan(e, o) { // where the head would go: a half turn, or towards another course for a while
  const q = Object.assign({ hx: e.hx, hy: e.hy, h: e.h, om: e.om, v: e.v, turn: 0, tgt: 0, des: slLevel(e.h), goal: SLEEP.speed + SLEEP.far, n: 9, fast: e.fast }, o), out = [];
  for (let i = 0; i < 70; i++) { slDrive(q, 0.08); slDrive(q, 0.08); out.push(q.hx, q.hy); if (q.turn && (q.tgt - q.h) * q.turn < 0.04) { q.turn = 0; q.des = q.tgt; q.n = i + 3; } else if (!q.turn && i >= q.n) break; } return out;
}
function slLane(e, a, len, v = 620) { // the same for a lunge: straight on, then back to level
  const x0 = e.b[0].ux, y0 = e.b[0].uy, out = [], q = { hx: x0 + Math.cos(a) * len, hy: y0 + Math.sin(a) * len, h: a, om: 0, v, turn: 0, tgt: 0, des: slLevel(a), goal: SLEEP.speed + SLEEP.far, fast: e.fast };
  for (let d = 100; d <= len; d += 100) out.push(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d); for (let i = 0; i < 18; i++) { slDrive(q, 0.08); slDrive(q, 0.08); out.push(q.hx, q.hy); } return out;
}
function slFits(e, plan, room = SLEEP.room, tall = SLEEP.tall - (e.fast ? 45 : 0), more = 4) {
  const p = e.path, n = p.length / 2, L = SLBODY + 3 * SLEEP.stretch, end = Math.min(n, L / SLEEP.gap), run = []; let s = 0, x = e.hx, y = e.hy, now = 0;
  for (let i = 0; i < plan.length; i += 2) { s += Math.hypot(plan[i] - x, plan[i + 1] - y); x = plan[i]; y = plan[i + 1]; run.push(s); }
  for (let m = -1; m < run.length; m += 2) { const go = m < 0 ? 0 : run[m]; let lo = 1e9, hi = -1e9;
    for (let i = 0; i <= m; i++) { const w = SLPAD[Math.round((go - run[i]) / 112)] || 0, q = plan[i * 2 + 1]; if (q - w < lo) lo = q - w; if (q + w > hi) hi = q + w; }
    for (let k = 0; k < end; k += 8) { const D = go + k * SLEEP.gap; if (D > L) break; const i = (n - 1 - k) * 2, w = SLPAD[Math.round(D / 112)] || 0, q = p[i + 1]; if (q - w < lo) lo = q - w; if (q + w > hi) hi = q + w;
      if (m >= 0 && D > 1000) { const dx = wrapDelta(p[i] - plan[m * 2], WORLD_W), dy = wrapDelta(q - plan[m * 2 + 1], WORLD_H); if (dx * dx + dy * dy < room * room) return false; } }
    if (m < 0) now = hi - lo; else if (hi - lo > Math.max(tall, now + more)) return false; } // from a shape that is already too tall, anything that makes it no taller is allowed
  return true;
}
function slSteer(e, dt, alive) {
  // it knows where the ship was a moment ago. Engine off, that moment gets longer
  if (stepCount % 6 === 0 && alive) { e.hist.push(ship.x, ship.y); if (e.hist.length > 240) e.hist.splice(0, 80); }
  e.lag += clamp((ship.level > 0 ? SLEEP.late : SLEEP.lateOff) - e.lag, -dt, dt * 0.8); const back = Math.min(e.hist.length / 2 - 1, Math.round(e.lag * 20)), i = e.hist.length - 2 - back * 2;
  const sx = wrapDelta(e.hist[i] - e.hx, WORLD_W), sy = wrapDelta(e.hist[i + 1] - e.hy, WORLD_H), sd = Math.hypot(sx, sy) || 1, bear = Math.atan2(sy, sx), rel = wrapAngle(bear - e.h), A = e.att; e.see = bear; e.rel = rel; e.sd = sd;
  if (A && A.k === 'lunge') slLunge(e, A, dt, alive); else if (e.phase === 4) slRest(e, dt); else if (e.phase === 3) slHunt(e, dt, alive);
  else {
    if (e.glide > 0) e.glide -= dt; e.goal = e.rage > 0 ? SLEEP.rage.turnV : e.turn || e.lean > 0 ? SLEEP.turnV : SLEEP.speed + SLEEP.far * clamp((sd - 1300) / 900, 0, 1);
    if (e.lean > 0) { if ((e.lean -= dt) <= 0) { const tgt = slLevel(e.h) + e.next * Math.PI; if (slFits(e, slPlan(e, { turn: e.next, tgt, goal: e.rage > 0 ? SLEEP.rage.turnV : SLEEP.turnV }))) { e.turn = e.next; e.tgt = tgt; e.turnT = simTime; logEvent({ k: 'sleepturn', d: Math.round(sd), side: e.turn }); } } }
    else if (!e.turn && (e.thinkT -= dt) <= 0) { e.thinkT = 0.1; const lvl = slLevel(e.h);
      if (e.glide <= 0 && alive && Math.abs(rel) > SLEEP.start && !(A && A.k === 'blade') && !(!A && e.jawT <= 0 && e.owe !== 'gift' && slLungeNow(e))) { // toward the ship. If there is no room on that side, it goes the other way about only for a ship that is well behind it, and not at once
        const s = rel > 0 ? 1 : -1, fits = k => slFits(e, slPlan(e, { turn: k, tgt: lvl + k * Math.PI, goal: e.rage > 0 ? SLEEP.rage.turnV : SLEEP.turnV })); let go = fits(s) ? s : 0; if (!go) { e.deny += 0.1; if (e.deny > 1.2 && Math.abs(rel) > 1.7 && fits(-s)) go = -s; } if (go) { e.next = go; e.lean = SLEEP.lean; e.deny = 0; sfx('slTurn', e.b[1].cx, e.b[1].cy, { v: 0.5 }); } } else e.deny = 0;
      const up = Math.cos(lvl), dy = sy - Math.sign(sy) * SLEEP.pass * clamp((1500 - sd) / 500, 0, 1), tilt = clamp(dy / 1500, -SLEEP.slope, SLEEP.slope) * up; e.des = lvl; for (const k of [tilt, tilt / 2, 0, SLEEP.slope, -SLEEP.slope]) if (slFits(e, slPlan(e, { des: lvl + k, n: 14 }), 340)) { e.des = lvl + k; break; } } // in between it only leans a little toward the ship's height, and passes beside it
    slDrive(e, dt); if (e.turn && (e.tgt - e.h) * e.turn < 0.03) { logEvent({ k: 'sleepturned', s: +(simTime - e.turnT).toFixed(1) }); e.des = e.tgt; e.turn = 0; e.glide = Math.max(e.glide, e.rage > 0 ? SLEEP.rage.breath : SLEEP.breath); }
    const eye = e.flinch > 0 ? 0 : e.lean > 0 ? e.next * 0.4 : clamp(rel, -0.2, 0.2); e.look += (eye - e.look) * dt * (e.lean > 0 ? 5 : 2.2);
  }
  const p = e.path; for (;;) { const n = p.length, dx = e.hx - p[n - 2], dy = e.hy - p[n - 1], l = Math.hypot(dx, dy); if (l < SLEEP.gap) break; p.push(p[n - 2] + dx / l * SLEEP.gap, p[n - 1] + dy / l * SLEEP.gap); } if (p.length > 1200) p.splice(0, p.length - 640);
  e.beat += dt * (e.v < 200 ? 0.5 : e.fast ? 1.2 + e.v / 260 : 1.7 + 0.9 * Math.abs(e.om) * SLEEP.radius / Math.max(200, e.v)); const wild = e.flinch > 0 || (A && A.k === 'lunge') || (e.phase >= 3 && e.ch.m !== 'run'); // the horns: they find the ship first, or lie flat
  for (let k = 0; k < 6; k++) e.horn[k] += wrapAngle((wild ? e.b[0].a + Math.PI + (k % 2 ? 0.3 : -0.3) : (e.see === undefined ? bear : e.see) + 0.12 * Math.sin(simTime * (1.1 + 0.17 * k) + k * 2)) - e.horn[k]) * Math.min(1, dt * (5 + (k * 7) % 4));
}

// ---------- what it does to you: one thing at a time, chosen by where the ship is ----------
// lunge   ship ahead: the body stops and stays curled, a lane follows the ship for 1 s, stands still for 0.5 s, then the jaws come along it. Way out: sideways off the lane
// blade   ship behind the tail: it cocks for 1.1 s over a marked wedge, then slaps through it. Way out: out of the wedge, or further than 700
// shake   ship hangs on its flank, after a cut, and on the supply clock: it rattles for 1.4 s and shows the lanes, then rocks fly along them. Way out: between two lanes, or level with head or tail
function slStart(e, k, more) { e.att = Object.assign({ k, s: 'tell', t: 0, hit: 0, v: 0, miss: 1e9 }, more); logEvent({ k: 'satk', a: k, d: Math.round(e.sd || 0), v: Math.round(Math.hypot(ship.vx, ship.vy)) }); }
function slDone(e, how) { const A = e.att; if (!A) return; logEvent({ k: 'satkend', a: A.k, how: how || (A.hit ? 'hit' : 'dodged'), v: Math.round(A.v || Math.hypot(ship.vx, ship.vy)), miss: Math.round(Math.min(A.miss, 9999)), ids: A.ids }); e.att = null; e.des = slLevel(e.h); e.tail = 0; e.rattle = 0; if (A.k === 'lunge' && how !== 'broken' && e.rage > 0 && --e.rage === 0) slCool(e); if (e.phase === 3 && how !== 'broken') slHeat(e, SLEEP.chase.heat[A.k] || 0); e.wait = e.phase === 3 ? SLEEP.chase.snap.wait[Math.min(1, e.ch.round)] : e.rage > 0 ? SLEEP.rage.wait : SLEEP.wait[Math.min(slCuts(e), 2)]; e.jawT = A.k === 'lunge' ? e.wait : 0.6; }
function slCool(e) { e.rage = 0; e.glide = Math.max(e.glide, 1.6); logEvent({ k: 'sleepcool' }); } // it has had its go

function slBite(e, cost, ux, uy, v) { // it has the ship: the price, and a throw
  foeHits(cost / foeBite()); ship.vx = ux * v; ship.vy = uy * v; e.shove = 0.9; game.shake = Math.max(game.shake || 0, 0.25); limpetScrape(); if (ship.sledge > 0) sledgeStop();
}
function slLungeFits(e, a) { for (const len of SLEEP.lunge.len) if (slFits(e, slLane(e, a, len), 440, SLEEP.tall - (e.phase === 4 ? 400 : 110))) return len; return 0; } // in the last ram it lunges from rest, runs a little further, and then lies still in that shape
function slLungeAim(e) { const S = SLEEP.lunge, off = e.phase === 4 ? SLEEP.heart.off : S.off, x = wrapDelta(ship.x - e.b[0].x, WORLD_W), y = wrapDelta(ship.y - e.b[0].y, WORLD_H), v = Math.hypot(ship.vx, ship.vy) || 1, k = Math.min(S.lock + 0.1 + Math.hypot(x, y) / S.v, S.lead / v); return clamp(wrapAngle(Math.atan2(y + ship.vy * k, x + ship.vx * k) - e.h), -off, off); } // where the ship will be if it does nothing about it
function slLungeNow(e) { // could it go for the ship from here? By where the ship is now, not where it was: near the end of a turn or swimming straight, the ship within reach of the turned head, and the lane fits the world
  if (e.calm > 0 || e.flinch > 0 || (e.turn && Math.abs(e.tgt - e.h) > 1.2)) return null; const S = SLEEP.lunge, x = wrapDelta(ship.x - e.b[0].x, WORLD_W), y = wrapDelta(ship.y - e.b[0].y, WORLD_H), d = Math.hypot(x, y); if (d < S.near || d > S.far || Math.abs(wrapAngle(Math.atan2(y, x) - e.h)) > S.off + 0.15) return null;
  const a = e.h + slLungeAim(e), len = slLungeFits(e, a); return len >= d + 100 ? [a, len] : null;
}
function slLunge(e, A, dt, alive) {
  const S = SLEEP.lunge; A.t += dt; e.look += (wrapAngle(A.a - (e.b[0].raw || e.b[0].a)) - e.look) * Math.min(1, dt * 7);
  if (A.s === 'tell') { e.v += (30 - e.v) * Math.min(1, dt * 7); e.om *= Math.exp(-dt * 8); e.mouth += (1 - e.mouth) * Math.min(1, dt * 4);
    if (A.t < S.aim) { if (alive && (e.thinkT -= dt) <= 0) { e.thinkT = 0.05; const a = A.a + clamp(wrapAngle(e.h + slLungeAim(e) - A.a), -0.12, 0.12), len = slLungeFits(e, a); if (len) { A.a = a; A.len = len; } } }
    else if (!A.lock) { A.lock = 1; slCry('slLock', e.b[0].x, e.b[0].y, 1, 0.7); }
    if (A.t >= S.aim + S.lock) { A.s = 'go'; A.run = 0; A.v = Math.hypot(ship.vx, ship.vy); slNeck(e); e.h = e.b[0].a; e.om = 0; e.turn = 0; e.des = slLevel(A.a); slCry('slLungeGo', e.b[0].x, e.b[0].y, 1, 0.5); }
  } else if (A.s === 'go') { e.v += (S.v - e.v) * (1 - Math.exp(-dt * 11)); A.run += e.v * dt; if (A.run > A.len - 240) { A.s = 'end'; slCry('slJaws', e.b[0].x, e.b[0].y, 1, 0.3); game.jolt = Math.max(game.jolt || 0, e.sd < 700 ? 0.12 : 0); } }
  else { e.v += (SLEEP.speed - e.v) * Math.min(1, dt * 4); e.mouth += (0 - e.mouth) * Math.min(1, dt * 16); if (e.v < 620) { e.glide = Math.max(e.glide, e.rage > 1 ? 0.6 : 2.0); slDone(e); return; } }
  if (A.s !== 'tell') { const L = toBody(e.b[0], ship.x, ship.y); A.miss = Math.min(A.miss, Math.hypot(Math.max(0, L[0] - 40, -190 - L[0]), Math.max(0, Math.abs(L[1]) - 180))); }
  if (A.s !== 'tell') { const ca = Math.cos(e.h), sa = Math.sin(e.h), smash = []; for (const r of rocks) { const x = wrapDelta(r.x - e.b[0].x, WORLD_W), y = wrapDelta(r.y - e.b[0].y, WORLD_H), al = x * ca + y * sa; if (al > -60 - r.hitR && al < 50 + r.hitR && Math.abs(x * sa - y * ca) < 170 + r.hitR && !r.doomed) smash.push(r); } for (const r of smash) damageRock(r, 1e6, 'jaws', ca, sa); } // what stands in the lane is crushed
  e.hx += Math.cos(e.h) * e.v * dt; e.hy += Math.sin(e.h) * e.v * dt;
}
function slNeck(e) { // the head has turned about its neck: put the path where the head now lies, so that the body follows it from there without a kink back
  const p = e.path, b = e.b[0], L = SLEEP.len[0], n = p.length - 2 * Math.round(L / SLEEP.gap); p.length = n; const px = p[n - 2], py = p[n - 1], far = Math.hypot(b.ux - px, b.uy - py), k = Math.floor(far / SLEEP.gap); for (let i = 1; i <= k; i++) p.push(px + (b.ux - px) * i / k, py + (b.uy - py) * i / k); e.hx = b.ux; e.hy = b.uy;
}
function slJaws(e) { // do the jaws have the ship?
  const A = e.att; if (!A || (A.k !== 'lunge' && A.k !== 'snap') || A.s === 'tell') return false; const b = e.b[0], L = toBody(b, ship.x, ship.y), x = L[0], y = L[1];
  if (A.hit || e.v < 700 || x < -170 || x > 40 + SHIP_R || Math.abs(y) > 172 + SHIP_R) return false; const s = y < 0 ? -1 : 1, c = Math.cos(b.a), q = Math.sin(b.a); A.hit = 1; A.v = Math.hypot(ship.vx, ship.vy);
  ship.x += -q * s * (200 - Math.abs(y)); ship.y += c * s * (200 - Math.abs(y)); slBite(e, A.k === 'snap' ? SLEEP.chase.snap.cost : SLEEP.lunge.cost, (c - q * s * 0.9) / 1.35, (q + c * s * 0.9) / 1.35, 1500); sfx('slHit'); return true; // out of the side of the mouth, and well ahead of it
}
const slTailAt = e => { const b = e.b[6], a = e.b[5].a + Math.PI; return [b.x, b.y, a, wrapDelta(ship.x - b.x, WORLD_W), wrapDelta(ship.y - b.y, WORLD_H)]; };
function slBladeFits(e) { // the slap sticks out of the body: only where that does not bring it near the seam
  const p = e.path, n = p.length / 2; let lo = 1e9, hi = -1e9; for (let k = 0; k < SLBODY / SLEEP.gap && k < n; k += 8) { const y = p[(n - 1 - k) * 2 + 1], w = SLPAD[Math.round(k * SLEEP.gap / 112)] || 0; lo = Math.min(lo, y - w); hi = Math.max(hi, y + w); }
  if (e.turn) for (const y of [e.hy + SLEEP.radius * (Math.cos(e.h) - Math.cos(e.tgt)) * e.turn]) { lo = Math.min(lo, y - 230); hi = Math.max(hi, y + 230); }
  if (e.phase === 3) for (let D = SLCUM[6], end = Math.max(300, D - e.v * 1.7); D > end; D -= 112) { const i = (n - 1 - Math.round(D / SLEEP.gap)) * 2, j = i + 16; if (i < 0 || j >= p.length) continue; const y = p[i + 1], a = Math.atan2(y - p[j + 1], p[i] - p[j]); for (const d of [-SLEEP.blade.half, 0, SLEEP.blade.half]) { const q = y + Math.sin(a + d) * 660; lo = Math.min(lo, q - 30); hi = Math.max(hi, q + 30); } } // at the speed of the chase the tail is somewhere else by the time it strikes
  const y = e.b[6].uy, a = e.b[5].a + Math.PI; for (const d of [-SLEEP.blade.half, 0, SLEEP.blade.half]) { const q = y + Math.sin(a + d) * 660; lo = Math.min(lo, q - 30); hi = Math.max(hi, q + 30); } return hi - lo < SLEEP.tall - (e.phase === 3 ? 60 : 0);
}
function slAttack(e, dt, alive) {
  const n = slCuts(e), A = e.att; if (e.calm > 0) { e.calm -= dt; return; } if (e.phase === 3 && !(A && A.k === 'lunge') && !slHuntBite(e, dt, alive)) return; if (e.flinch > 0) return; if (e.phase !== 3 && alive && (e.supply -= dt) <= 0 && e.owe !== 'gift') e.owe = 'gift';
  if (!A) { if (e.wait > 0) e.wait -= dt; if (e.jawT > 0) e.jawT -= dt;
    const T = slTailAt(e), td = Math.hypot(T[3], T[4]), ta = Math.abs(wrapAngle(Math.atan2(T[4], T[3]) - T[2])); e.behind = td < SLEEP.blade.r - 20 && ta < SLEEP.blade.half ? e.behind + dt : Math.max(0, e.behind - dt * 2);
    let near = 1e9; if (stepCount % 6 === 0) { for (let i = 0; i < 6; i++) { const b = e.b[i]; if (foeDist({ x: b.cx, y: b.cy }, ship) > b.R + SLEEP.shake.near) continue; const L = toBody(b, ship.x, ship.y); near = Math.min(near, nearEdge(SLHULL[i], L[0], L[1]).d); } e.near = near < SLEEP.shake.near ? e.near + dt * 6 : Math.max(0, e.near - dt * 9); }
    if (!alive) return; // the lunge first, and on a clock of its own: it is the one that matters, and the ship is seldom where it can reach it
    { const q = stepCount % 12 === 0 && e.jawT <= 0 && e.owe !== 'gift' ? slLungeNow(e) : null; if (q) { const a = q[0], len = q[1]; slStart(e, 'lunge', { a, len }); e.turn = 0; e.lean = 0; e.thinkT = 0; slCry('slLunge', e.b[0].x, e.b[0].y, 1, 0.65); return; } }
    if (e.wait > 0 || e.lean > 0) return;
    if (e.owe && (e.owe !== 'gift' || e.supply < -8 || foeDist(e.b[2], ship) < 1300)) { slShakeUp(e, e.owe); return; } // a gift waits a while for a ship that is far away
    if (e.behind > SLEEP.blade.linger && slBladeFits(e)) { const s = wrapAngle(Math.atan2(T[4], T[3]) - T[2]) < 0 ? -1 : 1; e.behind = 0; slStart(e, 'blade', { side: s }); slCry('slBlade', T[0], T[1], 1, 0.7); return; }
    if (e.near > SLEEP.shake.linger && simTime > (e.shookT || -99) + SLEEP.shake.again) slShakeUp(e, ''); return; }
  if (A.k === 'lunge') return; A.t += dt; // the lunge is steering, see slLunge
  if (A.k === 'blade') { const S = SLEEP.blade, T = slTailAt(e), d = Math.hypot(T[3], T[4]), f = wrapAngle(Math.atan2(T[4], T[3]) - T[2]);
    if (A.t < S.tell) e.tail = -A.side * S.half * 0.85 * slEase(A.t, 0, S.tell * 0.75);
    else if (A.t < S.tell + S.go) { if (A.s === 'tell') { A.s = 'go'; A.v = Math.hypot(ship.vx, ship.vy); slCry('slBladeGo', T[0], T[1], 1, 0.45); } const was = e.tail / 0.85, now = A.side * S.half * (2 * slEase(A.t, S.tell, S.tell + S.go) - 1); e.tail = now * 0.85; A.miss = Math.min(A.miss, Math.abs(f) < S.half ? Math.max(0, d - S.r) : 200);
      if (!A.hit && alive && d < S.r + SHIP_R && (f - was + 0.12 * A.side) * A.side > 0 && (now + 0.12 * A.side - f) * A.side > 0) { A.hit = 1; const u = T[3] / (d || 1), w = T[4] / (d || 1); slBite(e, S.cost, (u * 0.6 - w * A.side * 0.8), (w * 0.6 + u * A.side * 0.8), 1100); sfx('slHit'); } }
    else if (A.t < S.tell + S.go + 0.7) e.tail = A.side * S.half * 0.85 * (1 - slEase(A.t, S.tell + S.go, S.tell + S.go + 0.7)); else slDone(e); return; }
  const S = SLEEP.shake; if (A.t < S.tell) { e.rattle = slEase(A.t, 0, 0.4) * (1 + A.t); if (!A.half && A.t > S.tell - 0.45) { A.half = 1; slCry('slKnock', A.x, A.y, 1, 0.6); } return; } e.rattle = 0; slPose(e, 0); slThrow(e, A, alive); slDone(e); // from the still body: the trembling would throw them out of their lanes
}
function slShakeUp(e, owe) { // which lanes: two on each side of every big piece, one where a bend would make them cross: there is always room for a ship between them
  const L = []; for (let i = 1; i < 5; i++) for (const s of [-1, 1]) for (const u of i < 4 && ![e.j[i - 1], e.j[i]].some(j => j && j.k > 0.15 && j.side !== s) ? [0.28, 0.74] : [0.5]) L.push({ i, s, x: -SLEEP.len[i] * (u + rnd(-0.05, 0.05)) }); let q = e.b[2], d = 1e9; for (const b of e.b) { const l = foeDist({ x: b.cx, y: b.cy }, ship); if (l < d) { d = l; q = b; } }
  slStart(e, 'shake', { lanes: L, why: owe, x: q.cx, y: q.cy }); if (owe === 'gift') e.supply = SLEEP.supply.every; e.owe = ''; e.near = 0; e.shookT = simTime; slCry(owe === 'wake' ? 'slStir' : 'slShake', q.cx, q.cy, 1, 0.6);
}
const slLaneAt = (e, l) => { const b = e.b[l.i], p = slOn(b, l.x, l.s * (slWide(l.i, l.x) + 20)), a = b.a + l.s * Math.PI / 2; return [p[0], p[1], Math.cos(a), Math.sin(a), b]; };
function slThrow(e, A, alive) {
  const S = SLEEP.shake, full = fieldSize() > 56; A.ids = [rockId + 1]; A.v = Math.hypot(ship.vx, ship.vy);
  A.lanes.forEach((l, k) => { const [x, y, ux, uy, b] = slLaneAt(e, l), dx = wrapDelta(ship.x - x, WORLD_W), dy = wrapDelta(ship.y - y, WORLD_H), al = dx * ux + dy * uy, off = Math.abs(dx * uy - dy * ux); burst(x, y, 9, 420, '#cfc8ba', 0.7);
    if (alive && !A.hit && al > -30 && al < 130 && off < 62) { A.hit = 1; slBite(e, S.cost, ux, uy, 800); return; } if (full && k % 3) return; // right in front of the plate: the rock has no room to be dodged, it takes the ship along
    const wx = b.vx - wrapDelta(y - b.y, WORLD_H) * b.w, wy = b.vy + wrapDelta(x - b.x, WORLD_W) * b.w; spinPiece(makeRock(2, x + ux * 34, y + uy * 34, wx + ux * S.v, wy + uy * S.v, hash(k, simTime | 0, 5) < 0.4 ? ['gold', 'rust', 'crystal'][k % 3] : 'stone'), ux, uy); if (off < 62 && al > 0) A.miss = 0; else A.miss = Math.min(A.miss, Math.max(0, off - 62)); });
  A.ids.push(rockId); if (A.why !== 'wake') slCry('slThrow', A.x, A.y, 1, 0.4); game.jolt = Math.max(game.jolt || 0, foeDist(A, ship) < 900 ? 0.15 : 0); if (A.why === 'gift') slGift(e);
}
function slGift(e) { // the clock: what the ship needs most, thrown off on the side it is on
  const P1 = SLEEP.supply, sh = ship.shield / shieldMax(), type = ship.hull < 55 ? 'hull' : sh < 0.4 ? 'shield' : P1.list[e.given % P1.list.length]; let q = null, d = 1e9; e.given++;
  for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { const p = slOn(e.b[i], -SLEEP.len[i] * 0.5, s * (slWide(i, -SLEEP.len[i] * 0.5) + 44)), l = foeDist({ x: p[0], y: p[1] }, ship); if (l < d) { d = l; q = p; } }
  const u = wrapDelta(ship.x - q[0], WORLD_W) / (d || 1), v = wrapDelta(ship.y - q[1], WORLD_H) / (d || 1), sp = clamp(d / 5, 60, 190); pickups.push({ type, x: q[0], y: q[1], vx: u * sp, vy: v * sp, age: 0, life: P1.life, gift: true }); logEvent({ k: 'supply', type, d: Math.round(d) });
}

// ---------- the cables ----------
function slScar(e, c) { // a cable that was cut before this beast was put into the field: only what is left of it
  c.cut = 1; c.open = c.go = false; c.hp = 0; c.cutT = simTime - 9; for (let i = c.n + 1; i < 8; i++) if (i === c.n + 1) { e.b[i].limp = e.b[i].hang = Math.min(2, e.b[i].limp + 1); e.b[i].dark[c.s < 0 ? 0 : 1] = 1; }
}
function slCut(e, c, by, speed) {
  c.cut = 1; c.open = c.go = false; c.hp = 0; c.cutT = simTime; const n = slCuts(e), over = n >= SLEEP.need, x = c.x, y = c.y; e.flinch = SLEEP.flinch; e.clench = SLEEP.clench; e.glide = Math.max(e.glide, SLEEP.flinch); e.thinkT = 0; if (e.att && !(e.att.k === 'lunge' && e.att.s !== 'tell')) { slDone(e, 'broken'); e.mouth = 0; } e.lean = 0; e.wait = 0.4; e.owe = e.owe || 'cut'; if (!over) { e.rage = n; e.rageT = SLEEP.rage.most[n] || 12; } // it breaks off what it was winding up, and shakes itself when it has got over it. A half turn it has begun it finishes: that is what keeps it level
  for (const q of e.c) if (q.open) { q.open = q.go = false; q.spent = true; }
  for (let i = c.n + 1; i < 8; i++) { if (e.b[i].kick < 0.02) e.b[i].kick = 1; if (i === c.n + 1) { e.b[i].limp = Math.min(2, e.b[i].limp + 1); e.b[i].dark[c.s < 0 ? 0 : 1] = 1; } } // the piece behind it goes limp, and its lamps on that side go out
  slCry('slCut', x, y, 1, 0.7); if (!over) e.cry = 0.4; burst(x, y, 60, 760, '#b9ffd6', 1); burst(x, y, 30, 420, '#ffe2b0', 1.2); thumpAt(x, y, 260, '125,255,176'); thumpAt(x, y, 130, '255,255,255'); thump(x, y, 0.4, '190,255,220', 0.2); game.jolt = Math.max(game.jolt || 0, by === 'ram' ? 0.15 : 0);
  foeOre(x, y, c.vx * 0.3 + c.nx * 160, c.vy * 0.3 + c.ny * 160, 9, 2, '#8affd0', 220); addScore(800); bossDrop(x + c.nx * 190, y + c.ny * 190); particles.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: c.vx * 0.5, vy: c.vy * 0.5 - 60, age: 0, life: 1.6, color: 'text', text: n + ' / ' + SLEEP.need, tint: '#9dffc4' });
  logEvent({ k: 'cablecut', by, v: Math.round(speed || 0), j: c.n, side: c.s, n, at: +game.waveT.toFixed(1), d: Math.round(foeDist(c, ship)) }); if (over) slChase(e);
}
function slHit(e, c, dmg, by, speed) { // returns true if that cut it. One shot of a pickup weapon, with everything that belongs to it, has one part of the beast: see SHOT in arms-new.js
  if (shotDone(e, by)) return false;
  if (c.knot) return slKnotHit(e, c, dmg, by, speed); if (c.gill) return slGillHit(e, c, dmg, by, speed); if (c.heart) return slHeartHit(e, c, dmg, by);
  if (c.cut || !c.open || e.state !== 'swim') return false; c.hp -= dmg; c.flash = 0.12; if (c.hp <= 0) { shotBroke(e, by); slCut(e, c, by, speed); return true; }
  if (by !== 'gun') { sfx('slTwang', c.x, c.y); logEvent({ k: 'cablehit', by, v: Math.round(speed || 0), left: Math.round(c.hp) }); } else if (!(c.gunT > simTime - 1)) { logEvent({ k: 'cablehit', by, v: 0, left: Math.round(c.hp) }); }
  if (by === 'gun') c.gunT = simTime; return false;
}
function slEnd(e, by) { // the ship is out at the tail: what has not come apart yet does so now
  e.state = 'wreck'; e.t = 0; e.by = by; for (const c of e.c) { c.open = c.go = false; if (!c.cut) { c.cut = 2; c.cutT = simTime; } }
  for (let i = 0; i < 8; i++) if (!e.b[i].free) slLoose(e, i); sfx('slOut'); game.shake = 0.6; game.flash = { t: 0.35, rgb: '255,236,200', a: 0.3 }; addScore(4000); game.run.kills++;
  logEvent({ k: 'sleepend', by, at: +game.waveT.toFixed(1) }); logEvent({ k: 'ekill', kind: 'sleeper', by, speed: Math.round(Math.hypot(ship.vx, ship.vy)) });
}
function slGo(e, c) { c.way = null; // and by which line: c.way, for the drawing
  // would the ship cut this cable if the controls stay as they are? It flies the path preview forward, up to a second, against the moving body
  const need = c.knot ? slKnotNeed(c) + 25 : (c.heart ? c.need - SLEEP.sure : c.gill ? (c.hp <= SLEEP.chase.gill.hp / 2 ? SLEEP.half : SLEEP.chase.gill.ram) : c.hp <= SLEEP.hp / 2 ? SLEEP.half : SLEEP.ram) + SLEEP.sure; let x = wrapDelta(ship.x - c.x, WORLD_W), y = wrapDelta(ship.y - c.y, WORLD_H), vx = ship.vx, vy = ship.vy; const d0 = Math.hypot(x, y), v0 = Math.hypot(vx - c.vx, vy - c.vy); if (d0 > 1300 || (v0 < 200 && !(ship.level > 0))) return false;
  const way = [], left = c.knot ? (c.wide && c.hp > SLEEP.nap.hp / 2 && v0 < SLEEP.nap.ram ? c.left : 9) : c.heart ? 9 : c.gill ? c.last - 0.1 : c.m > 0 ? (1 - c.m) * SLEEP.clamp + (c.slack > 0 ? c.slack : 0) : 9; // the clamp may be faster
  const dt = 1 / 40, ca = Math.cos(ship.a), sa = Math.sin(ship.a), L = ship.level, f = Math.exp(-dt / P.dragTau), g = 1 - Math.exp(-gripNow() * L * dt), th = P.thrust * L * dt;
  for (let i = 0; i < 44; i++) { if (i * dt > left) return false; if (i % 3 === 0) way.push(c.x + x + c.vx * i * dt, c.y + y + c.vy * i * dt); if (L > 0) { vx += ca * th; vy += sa * th; const lat = -vx * sa + vy * ca; vx += sa * lat * g; vy -= ca * lat * g; } vx *= f; vy *= f;
    const rx = vx - c.vx, ry = vy - c.vy, n = Math.max(1, Math.ceil(Math.hypot(rx, ry) * dt / 18)); for (let q = 0; q < n; q++) { x += rx * dt / n; y += ry * dt / n; const wx = c.x + x, wy = c.y + y;
      if (Math.abs(x) < 260 && Math.abs(y) < 260 && slCableNear(c, wx, wy) < (c.r || SLEEP.r) + SHIP_R) { if (Math.hypot(rx, ry) + ramEase() < need || (c.heart && !slInto(c, rx, ry))) return false; way.push(wx + c.vx * i * dt, wy + c.vy * i * dt); c.way = way; return true; }
      for (const b of e.b) { const bx = wrapDelta(wx - b.cx, WORLD_W), by = wrapDelta(wy - b.cy, WORLD_H); if (bx * bx + by * by > (b.R + SHIP_R) ** 2) continue; const l = toBody(b, wx, wy); if (nearEdge(slOut(e, e.b.indexOf(b)), l[0], l[1]).d < SHIP_R) return false; }
      if (c.gill) for (let i = 0; i < 2; i++) if (slPadUp(e, i)) { const l = toBody(e.pad[i], wx, wy); if (nearEdge(SLHULL[8], l[0], l[1]).d < SHIP_R) return false; } } } // the plates are in the way
  return false;
}
function slCables(e, dt, alive) {
  let cap = SLEEP.gunMost * dt; e.gun = cap; // the laser's allowance for the next step
  if (e.phase >= 3) { for (let n = 1; n <= 3; n++) e.j[n].gap *= Math.exp(-dt * 5); for (const c of e.c) { const x = c.x, y = c.y; slCableAt(e, c); c.vx = wrapDelta(c.x - x, WORLD_W) / dt; c.vy = wrapDelta(c.y - y, WORLD_H) / dt; c.lit *= Math.exp(-dt * 6); } if (e.phase === 3) slStepChase(e, dt, alive); else slStepLast(e, dt, alive); return; } // no cable shows any more
  if (e.rage > 0) { e.clench = Math.max(e.clench, 0.3); if (e.flinch <= 0 && !e.att && (e.rageT -= dt) <= 0) slCool(e); } if (e.clench > 0) e.clench -= dt; if (e.flinch > 0 && (e.flinch -= dt) <= 0 && e.rage > 0) slCry('slAngry', e.b[0].x, e.b[0].y, 1, 0.5);
  if (e.cry > 0 && (e.cry -= dt) <= 0) slCry('slHurt', e.b[0].x, e.b[0].y, 1, 0.6, { n: slCuts(e) }); // its answer
  for (let n = 1; n <= 3; n++) { const j = e.j[n]; let want = 0; for (const c of [e.c[n * 2 - 2], e.c[n * 2 - 1]]) if (!c.cut && !c.spent && e.clench <= 0) want = Math.max(want, j.side === c.s ? j.k : 0, c.open ? 1 - c.m : 0); j.gap += (want - j.gap) * (1 - Math.exp(-dt * 5)); }
  for (const c of e.c) {
    const j = e.j[c.n], out = j.side === c.s ? j.k : 0; if (c.flash > 0) c.flash -= dt; if (c.wait > 0) c.wait -= dt; c.hot = Math.max(0, c.hot - dt * 4); { const x = c.x, y = c.y; slCableAt(e, c); const u = wrapDelta(c.x - x, WORLD_W) / dt, v = wrapDelta(c.y - y, WORLD_H) / dt; if (Math.hypot(u, v) < 2000) { c.sx = c.sx === undefined ? u : c.sx + (u - c.sx) * 0.2; c.sy = c.sy === undefined ? v : c.sy + (v - c.sy) * 0.2; c.vx = c.sx; c.vy = c.sy; } } if (c.cut) continue; // its own speed, with the swing of the joint in it
    if (e.clench > 0 && (out > SLEEP.straight || c.m < 1)) c.spent = true; else if (out < SLEEP.straight && c.m >= 1) c.spent = false; // held shut until the body has been straight there once
    if (c.spent) c.m = Math.min(1, c.m + dt / 0.4); else if (out > SLEEP.bare) { c.m = Math.max(0, c.m - dt / 0.3); c.slack = SLEEP.linger; } // bare for as long as the body is bent there
    else if (c.m < 1 && out < SLEEP.straight) { const x = wrapDelta(ship.x - c.x, WORLD_W), y = wrapDelta(ship.y - c.y, WORLD_H), d = Math.hypot(x, y) || 1, come = -((ship.vx - c.vx) * x + (ship.vy - c.vy) * y) / d; // straight again: the clamp slides over it, but waits a while for a ship that is on its way
      if (alive && c.slack > 0 && d < SLEEP.reach && x * c.nx + y * c.ny > 0 && come > 80) c.slack -= dt; else c.m = Math.min(1, c.m + dt / SLEEP.clamp); }
    const was = c.open; c.open = c.m < 1 && !c.spent; c.lit += ((c.open ? 1 - 0.6 * c.m : c.spent ? 0 : out * 0.6) - c.lit) * (1 - Math.exp(-dt * 6));
    if (c.open && !was) { c.openT = simTime; sfx('slOpen', c.x, c.y, { v: 0.8 }); burst(c.x, c.y, 10, 260, '#8fffc0', 0.6); logEvent({ k: 'cableopen', j: c.n, side: c.s, d: Math.round(foeDist(c, ship)) }); c.seen = 0; }
    if (c.open && !c.seen && stepCount % 6 === 0 && foeOnScreen(c, 20)) { c.seen = 1; logEvent({ k: 'cablesee', j: c.n, d: Math.round(foeDist(c, ship)) }); } // the pilot has it on the screen
    if (!c.open) { if (was && e.clench <= 0) sfx('slShut', c.x, c.y, { v: 0.6 }); if (was) logEvent({ k: 'cableshut', j: c.n, s: +(simTime - c.openT).toFixed(1) }); c.go = false; c.way = null; }
    else if ((stepCount + c.n) % 4 === 0) { const g = alive && slGo(e, c); if (g && !c.go && simTime > c.goT) { c.goT = simTime + 1; logEvent({ k: 'cablego', j: c.n, v: Math.round(Math.hypot(ship.vx - c.vx, ship.vy - c.vy)) }); } c.go = g; }
  }
}
function slReached(e, by) { // the nearest bare cable that a pickup weapon gets at: only ever one
  let best = null, bd = 1e9; for (const c of slAims(e)) { if (!c.open || (c.heart && !slAhead(e))) continue; const d = foeDist(c, ship); let ok = false;
    if (by === 'blast') ok = foeDist(c, BLOW) < blastR() * (BLOW.tag === 'out' ? 1 : 0.85) + (c.r || SLEEP.r) + 20;
    else if (by === 'sledge') ok = BLOW.cone(c.x, c.y, 50);
    else if (by === 'lance') { const bx = wrapDelta(c.x - ship.x, WORLD_W), by1 = wrapDelta(c.y - ship.y, WORLD_H); for (const wy of [0, -WORLD_H, WORLD_H]) { const al = bx * BLOW.ca + (by1 + wy) * BLOW.sa; if (al > 0 && al < LANCE_LEN && Math.abs(bx * BLOW.sa - (by1 + wy) * BLOW.ca) < LANCE_W + 40) ok = true; } }
    else { const a = Math.atan2(wrapDelta(c.y - ship.y, WORLD_H), wrapDelta(c.x - ship.x, WORLD_W)); ok = d - 50 < BACK.len && Math.abs(wrapAngle(a - ship.a - Math.PI)) < flameHalf() + Math.asin(Math.min(1, 50 / d)); }
    if (ok && d < bd) { bd = d; best = c; } } return best;
}

// ---------- the ship against it ----------
function slShip(e, dt) {
  const tx = ship.x, ty = ship.y, mx = tx - e.px, my = ty - e.py, far = Math.hypot(mx, my), n = far > 120 ? 1 : Math.max(1, Math.ceil(far / 9)), near = []; // near: which pieces could be reached at all
  for (let i = 0; i < 8; i++) { const b = e.b[i], dx = wrapDelta(tx - b.cx, WORLD_W), dy = wrapDelta(ty - b.cy, WORLD_H), q = b.R + SHIP_R + 60; if (dx * dx + dy * dy < q * q) near.push(i); } if (e.phase === 3) for (let i = 0; i < 2; i++) if (slPadUp(e, i) && foeDist({ x: e.pad[i].cx, y: e.pad[i].cy }, ship) < 340) near.push(8 + i); if (!near.length) return;
  for (let k = 1; k <= n; k++) { const u = n > 1 ? k / n : 1; ship.x = n > 1 ? e.px + mx * u : tx; ship.y = n > 1 ? e.py + my * u : ty; // in small bites, so that no speed goes through a plate
    if (e.state === 'swim' && slJaws(e)) return;
    if (e.state === 'swim') for (const c of slAims(e)) if (c.open && !(c.wait > 0) && slCableNear(c, ship.x, ship.y) < (c.r || SLEEP.r) + SHIP_R && (!c.heart || slInto(c, ship.vx - c.vx, ship.vy - c.vy))) { if (c.heart) slTry(e, c); else slRam(e, c); return; }
    if (slWalls(e, near, dt)) return; }
  ship.x = tx; ship.y = ty;
}
function slRam(e, c) {
  const rx = ship.vx - c.vx, ry = ship.vy - c.vy, v = Math.hypot(rx, ry), hard = v + ramEase(), vn = rx * c.nx + ry * c.ny; if (c.knot) { slKnotRam(e, c, v, hard); return; } c.wait = 0.3; if (ship.sledge > 0) sledgeStop();
  if (vn < 0) { ship.vx -= 1.7 * vn * c.nx; ship.vy -= 1.7 * vn * c.ny; } const out = (ship.vx - c.vx) * c.nx + (ship.vy - c.vy) * c.ny; if (out < 220) { ship.vx += (220 - out) * c.nx; ship.vy += (220 - out) * c.ny; } // back out the way it came
  if (hard < SLEEP.half) { hurtShip(Math.max(0.5, P.shieldCost * Math.min(v, 200) / 100), 'bounce:machine'); sfx(c.gill ? 'slLouvreHit' : 'slTwang', null, null, { v: 0.6 }); foeSay(tr('say.sleeper'), '#ffd6a0'); logEvent({ k: c.gill ? 'gillhit' : 'cablehit', by: 'slow', v: Math.round(v), left: Math.round(c.hp) }); return; }
  hurtShip(ramCost(), 'ram:boss'); limpetScrape(); game.jolt = Math.max(game.jolt || 0, 0.12); if (!(c.gill ? slGillRam(e, c, hard, v) : slHit(e, c, hard >= SLEEP.ram ? SLEEP.hp : SLEEP.hp / 2, 'ram', v))) burst(c.x, c.y, 24, 480, '#d8ffe8', 0.7); else hingeOn(v);
}
const SLWALL = { d: 0, nx: 0, ny: 0 }, SLDRUM = { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, block: 0 };
function slWalls(e, near, dt) { // out of every plate it is in; true if it touched one
  let hit = false, cost = 0, own = 0, first = -1, two = false; const vx0 = ship.vx, vy0 = ship.vy;
  // a ship that runs into it bounces as off a rock; one that is only nudged is carried along, not flung
  for (let round = 0; round < 3; round++) { let any = false;
    for (const i of near) { const b = slBody(e, i), L = toBody(b, ship.x, ship.y), N = nearEdge(slOut(e, i), L[0], L[1]); if (N.d >= SHIP_R) continue;
      const c = Math.cos(b.a), s = Math.sin(b.a), nx = N.nx * c - N.ny * s, ny = N.nx * s + N.ny * c, v = offWall(b, N, SHIP_R + 0.2, -(ship.vx * nx + ship.vy * ny) > 150 ? P.bounce : 0); if (v > cost) { cost = v; own = -(vx0 * nx + vy0 * ny); } b.block = 0.15; any = hit = true; if (first >= 0 && first !== i) two = true; first = i; }
    if (e.state === 'swim') for (let n = 1; n <= 6; n++) { if (!near.includes(n) || !near.includes(n + 1)) continue; const q = slCore(e, n), dx = wrapDelta(ship.x - q[0], WORLD_W), dy = wrapDelta(ship.y - q[1], WORLD_H), d = Math.hypot(dx, dy) || 1; if (d >= q[2] + SHIP_R) continue; // the drum in a gap
      SLDRUM.x = q[0]; SLDRUM.y = q[1]; SLDRUM.vx = (e.b[n].vx + e.b[n + 1].vx) / 2; SLDRUM.vy = (e.b[n].vy + e.b[n + 1].vy) / 2; SLWALL.d = d - q[2]; SLWALL.nx = dx / d; SLWALL.ny = dy / d; const v = offWall(SLDRUM, SLWALL, SHIP_R + 0.2, P.bounce); if (v > cost) { cost = v; own = -(vx0 * dx + vy0 * dy) / d; } any = hit = true; }
    if (!any) break; }
  if (e.phase === 3 && first === 0 && e.v > 400 && !(e.shove > 0)) { const b = e.b[0], L = toBody(b, ship.x, ship.y), k = (L[1] < 0 ? -1 : 1) * 420; ship.vx -= Math.sin(b.a) * k; ship.vy += Math.cos(b.a) * k; } // the brow shoulders the ship aside, it does not shovel it along
  if (two && e.phase === 2) for (const c of e.c) if (foeDist(c, ship) < 260 && e.j[c.n].side === c.s) { const o = (ship.vx - c.vx) * c.nx + (ship.vy - c.vy) * c.ny; if (o < 260) { ship.vx += (260 - o) * c.nx; ship.vy += (260 - o) * c.ny; } } // between two plates that close: squeezed out, not crushed
  if (!hit) return false; if (ship.sledge > 0) sledgeStop(); if (e.phase === 1 && first >= 0) slBreathed(e, first); if (e.phase === 4 && first === 0) slBeside(e, vx0, vy0);
  if (cost > 40 && !(e.shove > 0)) { e.shove = 1.2; const v = own < 150 ? cost * 0.4 : cost; wallHurts(e, Math.max(45, v), clamp(P.shieldCost * own / 200, 2, SLEEP.touch), e.phase === 1 ? 'oldreef' : 'sleeper'); // any touch but the jaws and the blade costs 10 at most
    if (own >= 150 && e.phase > 1) slWrong(e, first < 0 ? 0 : first > 7 ? 1 : first, own); }
  return true;
}

function slWrong(e, i, v) { // the wrong spot: it rings dull, and a mark runs along the body to the nearest bare cable, if there is one
  const L = toBody(e.b[i], ship.x, ship.y), D = clamp(SLCUM[i] - L[0], SLCUM[i], SLCUM[i + 1]); let to = null, d = 1e9; for (const c of e.c) if (c.open) { const q = Math.abs(SLCUM[c.n + 1] - D); if (q < d) { d = q; to = c; } }
  e.wrong = { t: 1.5, D, to }; sfx('slClank', null, null, { v: clamp(v / 900, 0.4, 1) }); const x = mod(ship.x, WORLD_W), y = mod(ship.y, WORLD_H); burst(x, y, 16, 430, '#ffcf9a', 0.35); burst(x, y, 7, 260, '#8e979f', 0.6); logEvent({ k: 'wrongspot', v: Math.round(v), to: to ? to.n : 0, far: to ? Math.round(d) : 0 });
}

// ---------- the chase, phase 3 ----------
// After the third cut it screams, folds its paddles over its gills and wants only the ship. It cannot be hurt while it runs, but it runs hot, by itself and by
// every rock its brow goes through. At 100 it boils, stands still and lifts its paddles: then the gill banks on both sides of its shoulder lie open.
//   e.ch      m: 'scream' | 'run' | 'boil' | 'open' | 'shut' | 'hurt', t: time in it, heat 0 to 100, round: banks wrecked, fails: openings that brought nothing,
//             out: how far the paddles are lifted, left: how long the gills stay open, far: the side that blows first, rocks, snaps: counted since the last time it boiled
//   e.g[0..7] the louvres, four on the left, then four on the right. They have the fields of a cable (hp, cut, open, ax ... way), so everything that finds, marks and hits a cable finds these
//   e.bank    left and right: dead (wrecked: it burns and has no paddle any more), jet: is it blowing, glow: 0 to 1 before it does
//   e.pad     the paddles as bodies, solid only while they are lifted
//   e.cam     what the camera does meanwhile, see slCamera
const slAims = e => e.phase === 1 ? e.nap.k : e.phase === 4 ? [e.heart] : e.phase === 3 ? e.g : e.c, slBody = (e, i) => i < 8 ? e.b[i] : e.pad[i - 8], slHunting = () => { const e = slBeast(); return e && e.phase === 3 && e.state === 'swim' ? e : null; };
function slChase(e, fresh) { // into the chase. fresh: it was put into the field like this
  const C = SLEEP.chase; e.phase = 3; e.fast = true; e.rage = 0; e.flinch = 0; e.lean = 0; e.owe = ''; e.mouth = 0; e.near = e.behind = 0; e.wait = 1.2; e.calm = fresh ? C.calm : 0; e.deny = 0;
  for (const c of e.c) { c.open = c.go = false; c.way = null; c.m = 1; c.spent = true; c.lit = 0; }
  e.ch = { m: fresh ? 'run' : 'scream', way: '', lost: 0, t: 0, heat: 0, round: 0, fails: 0, out: 0, left: 0, far: 1, u: 0, rocks: 0, snaps: 0, ran: 0, beat: 1, sum: [0, 0, 0], rest: 0 };
  e.g = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) e.g.push({ gill: true, i, s, hp: C.gill.hp, cut: 0, open: false, m: 0, slack: 0, way: null, go: false, flash: 0, wait: 0, hot: 0, goT: 0, ax: 0, ay: 0, bx: 0, by: 0, x: 0, y: 0, nx: 0, ny: 0, vx: 0, vy: 0 });
  e.bank = [-1, 1].map(s => ({ s, dead: false, jet: false, glow: 0, burnT: 0 })); if (!e.pad) slPads(e); e.span = slSpan(e); e.cam = { w: 0, ox: cam.ox, oy: cam.oy, k: 1, zoom: 0 };
  if (fresh) return; logEvent({ k: 'sleepphase', phase: 3, at: +game.waveT.toFixed(1), fresh: 0 }); slSay(() => tr('msg.sleeper.1'), () => tr('msg.sleeper.2'), 5);
}
function slSay(a, b, t) { if (game.title) return; banner(a, b); game.msgT = t; } // through banner(), so that a change of language makes this one again, not the one before
function slSpan(e, pads) { // how far the body reaches: top, bottom, left, right, in unwrapped coordinates
  const p = e.path, n = p.length / 2; let u = e.hy, d = e.hy, l = e.hx, r = e.hx; for (let k = 0; k < SLBODY / SLEEP.gap && k < n; k += 8) { const x = p[(n - 1 - k) * 2], y = p[(n - 1 - k) * 2 + 1], w = SLPAD[Math.round(k * SLEEP.gap / 112)] || 0; if (y - w < u) u = y - w; if (y + w > d) d = y + w; if (x < l) l = x; if (x > r) r = x; }
  if (pads) { u = Math.min(u, e.b[1].uy - 430); d = Math.max(d, e.b[1].uy + 430); } return [u, d, l, r];
}
function slPads(e) { // the two paddles, hinged at the shoulder: folded back over the gills, or lifted forward beside the head
  const b = e.b[1], P = SLEEP.chase.pad, k = e.ch ? e.ch.out : 0; e.pad = e.pad || [-1, 1].map(s => ({ s, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, cx: 0, cy: 0, R: 0, block: 0 }));
  for (const q of e.pad) { const p = slOn(b, P.x, q.s * P.y); q.x = mod(p[0], WORLD_W); q.y = mod(p[1], WORLD_H); q.a = b.a + q.s * (P.fold - (P.fold - P.up) * k) + (k > 0.9 ? 0.03 * Math.sin(simTime * 13 + q.s) : 0); q.vx = b.vx; q.vy = b.vy; slMid(q, 8); if (q.block > 0) q.block -= 1 / 120; }
}
const slPadUp = (e, i) => !!e.ch && e.ch.m === 'open' && e.ch.out > 0.9 && !e.bank[i].dead; // only then is it in the way
function slGillAt(e, g) { // a louvre lies along the flank of the shoulder and stands off from it a little
  const b = e.b[1], G = SLEEP.chase.gill, x = G.x[g.i], h = G.len / 2, y = q => g.s * (slWide(1, q) + 6), p = slOn(b, x + h, y(x + h)), q = slOn(b, x - h, y(x - h)); g.ax = p[0]; g.ay = p[1]; g.bx = q[0]; g.by = q[1]; const a = b.a + g.s * Math.PI / 2; g.nx = Math.cos(a); g.ny = Math.sin(a);
  g.x = mod((g.ax + wrapDelta(g.bx - g.ax, WORLD_W) / 2) + g.nx * 16, WORLD_W); g.y = mod((g.ay + wrapDelta(g.by - g.ay, WORLD_H) / 2) + g.ny * 16, WORLD_H); g.vx = b.vx - wrapDelta(g.y - b.y, WORLD_H) * b.w; g.vy = b.vy + wrapDelta(g.x - b.x, WORLD_W) * b.w;
}
function slDive(e, des, more = 1) { // where the head would go on this course for a moment longer, and then back to level as tight as it can
  const q = { hx: e.hx, hy: e.hy, h: e.h, om: e.om, v: e.v, turn: 0, tgt: 0, des, goal: e.goal, fast: true }, out = [], lvl = slLevel(e.h); for (let i = 0; i < 26; i++) { if (i === more) q.des = lvl; slDrive(q, 0.05); slDrive(q, 0.05); slDrive(q, 0.05); out.push(q.hx, q.hy); if (i > 7 && Math.abs(q.h - lvl) < 0.05) break; } return out;
}
function slMode(e, m) { e.ch.m = m; e.ch.t = 0; }
function slWhich(e, x, y, lvl) { // the ship is not in front of it. What brings it there again? on: run on, for the world has no end, and the ship comes up ahead. turn: a half turn, if that brings it to the ship's height, with the ship ahead or, when it flies on, soon coming round the other way. wait: the ship flies the same way and would slip past the head during a turn: brake, and let it come by. '': none of these yet, so it draws level with the ship's height
  const C = SLEEP.chase, R = C.round, u = Math.cos(lvl), back = -x * u, vs = ship.vx * u, close = R.v + 60 * e.ch.round - vs, far = mod(x * u, WORLD_W), T = C.lean + 2.4 - 0.15 * e.ch.round, to = back - vs * T, side = Math.abs(y + ship.vy * T * 0.6) - 2.1 * C.radius;
  if (back > 150 && close > 200 && far / close < R.t && Math.abs(y) < R.run) return 'on'; if (Math.abs(side) < R.room + 0.7 * Math.max(0, to) && (to > 250 || (WORLD_W + to) / (R.v + vs) < R.t)) return 'turn'; return vs > R.with && Math.abs(y) < R.y ? 'wait' : '';
}
function slHunt(e, dt, alive) { // the head in the chase
  const C = SLEEP.chase, c = e.ch, x = wrapDelta(ship.x - e.hx, WORLD_W), y = wrapDelta(ship.y - e.hy, WORLD_H), d = Math.hypot(x, y) || 1, lvl = slLevel(e.h), bear = Math.atan2(y, x), rel = wrapAngle(bear - e.h), off = wrapAngle(bear - lvl), hot = c.heat / 100; let A = e.att; e.see = bear; e.rel = rel; e.sd = d; c.t += dt; if (c.rest > 0) c.rest -= dt;
  if (stepCount % 3 === 0) e.span = slSpan(e, c.out > 0.1);
  if (c.m === 'run') { const lost = alive && e.calm <= 0 && !e.turn && e.lean <= 0 && Math.abs(off) > 1.2, was = c.way; if (!lost) { c.way = ''; c.lost = 0; } else { c.lost += dt; if (stepCount % 10 === 0) c.way = slWhich(e, x, y, lvl); } const on = c.way === 'on', wait = c.way === 'wait'; if (on && was !== 'on') { logEvent({ k: 'sleepround', d: Math.round(d) }); if (!(simTime - c.called < 5)) { c.called = simTime; slCry('slHunt', e.b[0].x, e.b[0].y, 0.6, 0.35); } }
    const ahead = Math.abs(rel) < 1.15, vs = ship.vx * Math.cos(e.h) + ship.vy * Math.sin(e.h), top = C.v[c.round] + C.hot * hot;
    e.goal = !alive || e.calm > 0 ? C.base : A && A.k === 'snap' && A.s === 'end' ? 640 : e.turn || e.lean > 0 ? C.turnV + 90 * c.round : on ? C.round.v + 60 * c.round : wait ? C.round.brake : ahead ? clamp(vs + C.push * (Math.min(d, x * Math.cos(lvl) * C.lead) - C.gap * (1 - 0.35 * hot)), C.least, top) : C.cruise; // its speed leans on the gap: a slow ship is caught up with, a fast one is hunted hard but never simply overrun
    if (A && A.k === 'snap' && slSnap(e, A, dt, alive)) { /* it steers itself */ }
    else if (e.lean > 0) { if ((e.lean -= dt) <= 0) { const tgt = lvl + e.next * Math.PI; if (slFits(e, slPlan(e, { turn: e.next, tgt, goal: C.turnV + 90 * c.round }))) { e.turn = e.next; e.tgt = tgt; e.turnT = simTime; logEvent({ k: 'sleepturn', d: Math.round(d), side: e.turn }); } } slDrive(e, dt); }
    else { if (!e.turn && (e.thinkT -= dt) <= 0) { e.thinkT = 0.08; A = e.att;
        if (lost && (c.way === 'turn' || (c.way === '' && c.lost > (Math.abs(y) < C.round.y ? 2 : 1) * C.round.lost)) && c.rest <= 0 && !A && c.heat < 100) { const s = off > 0 ? 1 : -1, fits = k => slFits(e, slPlan(e, { turn: k, tgt: lvl + k * Math.PI, goal: C.turnV + 90 * c.round })); const go = fits(s) ? s : (e.deny += 0.08) > 0.4 && Math.abs(y) > C.round.other && fits(-s) ? -s : 0; if (go) { e.next = go; e.lean = C.lean; e.deny = 0; sfx('slTurn', e.b[1].cx, e.b[1].cy, { v: 0.4 }); } } else e.deny = 0;
        const want = alive && c.heat < 100 && e.lean <= 0 && !(e.att && e.att.k === 'blade') ? Math.abs(off) < 1.2 ? clamp(off, -C.steep, C.steep) : clamp(y / C.round.level, -1, 1) * C.round.steep * Math.cos(lvl) : 0; e.des = lvl; for (const k of [want, want * 0.7, want * 0.4, want * 0.15]) if (slFits(e, slDive(e, lvl + k), 340, C.fold, 0)) { e.des = lvl + k; break; } } // it comes after the ship as steeply as the world has room for
      slDrive(e, dt); }
    if (e.turn && (e.tgt - e.h) * e.turn < 0.03) { logEvent({ k: 'sleepturned', s: +(simTime - e.turnT).toFixed(1) }); e.des = e.tgt; e.turn = 0; c.rest = 0.6; }
    slCrush(e); if (alive && e.calm <= 0) { c.ran += dt; if (d < C.heat.ear) { slHeat(e, C.heat.run[c.round] * dt); if (stepCount % 24 === 0) { c.sum[0] += d; c.sum[1] += Math.hypot(ship.vx, ship.vy); c.sum[2]++; } } }
    if (c.heat >= 100 && !e.att && !e.turn && e.lean <= 0) { const s = slSpan(e, true); if (s[1] - s[0] < SLEEP.tall + 40) slBoil(e); }
  } else { const go = c.m === 'scream' ? (c.t < 1.2 ? 150 : C.base) : c.m === 'hurt' && c.t > C.hurt - 0.7 ? 300 : 0; e.goal = go; if (!e.turn) e.des = lvl; if (!go) { e.v *= Math.exp(-dt * 3.4); e.om *= Math.exp(-dt * 3.4); if (e.v < 3) e.v = e.om = 0; } slDrive(e, dt); if (e.turn && (e.tgt - e.h) * e.turn < 0.03) { e.des = e.tgt; e.turn = 0; } }
  const eye = c.m !== 'run' ? 0 : e.lean > 0 ? e.next * 0.4 : clamp(rel, -0.2, 0.2) * (e.att ? 0 : 1); e.look += (eye - e.look) * dt * (e.lean > 0 ? 6 : 3); const jaw = e.att && e.att.k === 'snap' && e.att.s !== 'end' ? 1 : c.m === 'open' ? 0.45 + 0.12 * Math.sin(simTime * 5) : c.m === 'scream' && c.t > 0.9 ? 1 : 0.12; e.mouth += (jaw - e.mouth) * Math.min(1, dt * (jaw < e.mouth ? 14 : 5));
}
function slHeat(e, n) { const c = e.ch, was = c.heat; if (c.m !== 'run') return; c.heat = Math.min(100, c.heat + n); if (was < 70 && c.heat >= 70) slCry('slHot', e.b[0].x, e.b[0].y, 1, 0.6); if (was < 100 && c.heat >= 100) { const q = c.sum[2] || 1; logEvent({ k: 'heatfull', n: ++c.full || (c.full = 1), s: +c.ran.toFixed(1), rocks: c.rocks, snaps: c.snaps, gap: Math.round(c.sum[0] / q), v: Math.round(c.sum[1] / q) }); } }
function slCrush(e) { // what its brow goes through is dust, and every rock makes it hotter
  if (e.v < 300) return; const b = e.b[0], ca = Math.cos(b.a), sa = Math.sin(b.a), hit = []; for (const r of rocks) { const x = wrapDelta(r.x - b.x, WORLD_W), y = wrapDelta(r.y - b.y, WORLD_H), al = x * ca + y * sa; if (al > -90 - r.hitR && al < 46 + r.hitR && Math.abs(x * sa - y * ca) < 150 + r.hitR && !r.doomed && !r.lode) hit.push(r); }
  for (const r of hit) { if (!rocks.includes(r)) continue; const n = r.size, X = r.x, Y = r.y; pulverise([r], 'jaws', ca, sa); e.ch.rocks += n === 3 ? 1 : 0; if (e.calm <= 0) slHeat(e, SLEEP.chase.heat.rock[n]); burst(X, Y, 8 + 8 * n, 620, '#ffb070', 0.6); burst(X, Y, 5 * n, 380, '#d8d2c6', 0.9); if (n < 3) continue; thumpAt(X, Y, 190, '255,150,70'); sfx('slEat', X, Y); if (foeDist(r, ship) < 700) game.jolt = Math.max(game.jolt || 0, 0.07); }
}
function slField(e, dt) { // the field stays thick enough to lead it through: new rocks drift in ahead of the ship, out of sight
  const C = SLEEP.chase, c = e.ch; if ((c.fill = (c.fill || 0) - dt) > 0) return; c.fill = 0.35; if (fieldSize() >= C.field) return; const a0 = Math.atan2(ship.vy, ship.vx);
  for (let i = 0; i < 8; i++) { const a = a0 + rnd(-1, 1), d = rnd(1320, 1560), p = { x: mod(ship.x + Math.cos(a) * d, WORLD_W), y: mod(ship.y + Math.sin(a) * d, WORLD_H) }; if (foeOnScreen(p, -130) || e.b.some(b => foeDist({ x: b.cx, y: b.cy }, p) < b.R + 140) || rocks.some(r => foeDist(r, p) < r.hitR + 130)) continue; makeRock(3, p.x, p.y, rnd(-70, 70), rnd(-70, 70)); return; }
}
function slBoil(e) { slMode(e, 'boil'); const b = e.b[0]; slCry('slBoil', b.x, b.y, 1, 0.6); shipTip('gills'); }
function slStepChase(e, dt, alive) { // the heat, the gills, the clock. After the head and the body have moved
  const C = SLEEP.chase, c = e.ch, b = e.b[1]; e.gun = SLEEP.gunMost * dt; slField(e, dt);
  if (c.m === 'scream') { if (c.t - dt < 0.95 && c.t >= 0.95) { const h = e.b[0]; slCry('slScream', h.x, h.y, 1, 0.75); thumpAt(h.x, h.y, 900, '255,120,50'); thumpAt(h.x, h.y, 420, '255,220,170'); game.shake = Math.max(game.shake || 0, 0.6); game.flash = { t: 0.3, rgb: '255,120,50', a: 0.3 }; for (const r of rocks) { const d = foeDist(r, h); if (d < 900 && d > 1) { const v = 260 * (1 - d / 900); r.vx += wrapDelta(r.x - h.x, WORLD_W) / d * v; r.vy += wrapDelta(r.y - h.y, WORLD_H) / d * v; } } } if (c.t > C.scream) slMode(e, 'run'); }
  if (c.m === 'boil') { c.out = slEase(c.t, C.boil - 0.45, C.boil); if (stepCount % 5 === 0) { const p = slOn(b, rnd(-440, -90), rnd(-150, 150)); particles.push({ x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H), vx: b.vx * 0.3 + rnd(-90, 90), vy: b.vy * 0.3 + rnd(-90, 90), age: 0, life: 1.1, color: 'dust', size: rnd(30, 70) }); }
    if (c.t >= C.boil) { slMode(e, 'open'); c.out = 1; c.u = 0; c.all = c.left = C.open[c.round] + Math.min(C.moreMost, c.fails * C.more) + C.away.most * clamp((foeDist({ x: b.cx, y: b.cy }, ship) - C.away.from) / (C.away.to - C.away.from), 0, 1); const L = toBody(b, ship.x, ship.y); c.far = L[1] < 0 ? 1 : -1; c.brk = 0; slCry('slGills', b.cx, b.cy, 1, 0.5); burst(b.cx, b.cy, 40, 700, '#8fffc0', 0.8); logEvent({ k: 'bankopen', n: c.round + 1, s: c.left, d: Math.round(foeDist({ x: b.cx, y: b.cy }, ship)), v: Math.round(Math.hypot(ship.vx, ship.vy)), left: e.bank.filter(q => !q.dead).length }); if (e.supply <= 0) { e.supply = SLEEP.supply.every; slGift(e); } } }
  else if (c.m === 'open') { c.u += dt; c.left -= dt; c.heat = C.heat.miss + (100 - C.heat.miss) * clamp(c.left / c.all, 0, 1); if (c.left <= 0) { slMode(e, 'shut'); c.fails++; logEvent({ k: 'bankshut', broken: c.brk }); slCry('slGillsShut', b.cx, b.cy, 1, 0.4); } }
  else if (c.m === 'shut') { c.out = 1 - slEase(c.t, 0, C.shut); if (c.t >= C.shut) slAgain(e, C.heat.miss); }
  else if (c.m === 'hurt') { c.out = Math.max(0, c.out - dt * 2); e.rattle = 1.6 * Math.max(0, 1 - c.t / 1.2); if (c.t >= C.hurt) { e.rattle = 0; slAgain(e, C.heat.after); const h = e.b[0]; thumpAt(h.x, h.y, 600, '255,120,50'); } }
  slLost(e, dt); slPads(e); for (const g of e.g) { slGillAt(e, g); if (g.flash > 0) g.flash -= dt; if (g.wait > 0) g.wait -= dt; g.hot = Math.max(0, g.hot - dt * 4); }
  for (let i = 0; i < 2; i++) { const q = e.bank[i], s = q.s, J = C.jet, was = q.jet; q.jet = false; q.glow = 0; q.next = 9;
    if (c.m === 'open' && !q.dead) { const one = e.bank[1 - i].dead, T = one ? J.one : J.both, t0 = J.first + (one || s === c.far ? 0 : T / 2); for (let t = t0; t < c.all; t += T) if (c.u < t) { q.next = t - c.u; q.glow = clamp(1 - q.next / J.tell, 0, 1); break; } else if (c.u < t + J.on) { q.jet = true; q.next = 0; q.lit = t + J.on - c.u; break; }
      if (q.jet && !was) { const p = slOn(b, -290, s * 300); sfx('slFire', p[0], p[1]); q.burnT = 0; }
      if (q.glow > 0 && !q.lights) { const p = slOn(b, -290, s * 300); slCry('slKindle', p[0], p[1], 1, 0.4); } q.lights = q.glow > 0; // it begins to glow
      if (q.jet && alive) { const L = toBody(b, ship.x, ship.y), y = L[1] * s; if (L[0] < J.x0 && L[0] > J.x1 && y > 120 && y < slWide(1, L[0]) + J.len) { const a = b.a + s * Math.PI / 2; ship.vx += Math.cos(a) * 1500 * dt; ship.vy += Math.sin(a) * 1500 * dt; if ((q.burnT -= dt) <= 0) { q.burnT = J.each; foeHits(J.cost / foeBite(), '#ffb050'); logEvent({ k: 'burnt', cost: J.cost }); } } } }
    for (let k = 0; k < 4; k++) { const g = e.g[i * 4 + k], op = c.m === 'open' && !q.dead && !g.cut && !q.jet; g.open = op; if (!op) { g.go = false; g.way = null; } else if ((stepCount + k) % 4 === 0) { g.last = Math.min(c.left, q.next); const go = alive && slGo(e, g); if (go && !g.go && simTime > g.goT) { g.goT = simTime + 1; logEvent({ k: 'gillgo', v: Math.round(Math.hypot(ship.vx, ship.vy)) }); } g.go = go; } } }
  if (c.m === 'run' && (c.beat -= dt) <= 0) { c.beat = 1 - 0.55 * c.heat / 100; if (!(P.music > 0)) sfx('slHeart', null, null, { v: 0.5 + 0.3 * c.heat / 100, fast: c.heat / 100 }); } // its heart, faster the hotter it is. With the music on the drum of the gallop is its heart, and two would trip over each other
}
function slAgain(e, heat) { const c = e.ch; slCry('slHunt', e.b[0].x, e.b[0].y, 1, 0.6); slMode(e, 'run'); c.heat = heat; c.out = 0; c.ran = 0; c.rocks = c.snaps = 0; c.sum = [0, 0, 0]; e.wait = SLEEP.chase.rest; e.thinkT = 0; c.rest = 0; }
function slSnapNow(e) { // is the ship in front of the jaws, and does the lane fit?
  const S = SLEEP.chase.snap; if (e.turn || e.lean > 0 || e.ch.heat >= 100 || e.sd < slSnapNear(e) || e.sd > slSnapFar(e) || Math.abs(e.rel) > S.off) return false; const to = clamp(e.rel, -0.5, 0.5); for (const q of [to, to * 0.5, 0]) if (Math.abs(e.rel - q) * e.sd < 140 && slSnapFits(e, e.h + q, e.v * (S.aim + S.lock) + S.v * S.run)) return true; return false;
}
const slSnapNear = e => { const S = SLEEP.chase.snap; return Math.max(S.near, (e.v - ship.vx * Math.cos(e.h) - ship.vy * Math.sin(e.h)) * (S.aim + S.lock) - S.slack); }; // and not so near that it has rolled past a slow ship before the jaws come
const slSnapFar = e => { const S = SLEEP.chase.snap; return Math.max(S.far, Math.min(S.most, (e.v - ship.vx * Math.cos(e.h) - ship.vy * Math.sin(e.h)) * (S.aim + S.lock) + 350)); }; // head on they close at twice the speed: then it has to begin that much sooner, so that the lane is seen for as long as ever
const slSnapFits = (e, a, len) => slFits(e, slLane(e, a, len, SLEEP.chase.snap.v * 0.8), 420, SLEEP.tall - 40, 0);
function slSnap(e, A, dt, alive) { // the jaws, at full speed: the lane points where the head points, then it stands still for a moment, then the head shoots along it. True if it steers itself
  const S = SLEEP.chase.snap, b = e.b[0]; A.t += dt; if (A.s !== 'tell') { const L = toBody(b, ship.x, ship.y); A.miss = Math.min(A.miss, Math.hypot(Math.max(0, L[0] - 40, -190 - L[0]), Math.max(0, Math.abs(L[1]) - 180))); }
  if (A.s === 'tell') {
    if (A.t < S.aim) { const k = S.lead, w = Math.atan2(wrapDelta(ship.y - e.hy, WORLD_H) + (ship.vy - e.v * Math.sin(e.h)) * k, wrapDelta(ship.x - e.hx, WORLD_W) + (ship.vx - e.v * Math.cos(e.h)) * k); A.a = e.h; if ((e.thinkT -= dt) <= 0) { e.thinkT = 0.06; const to = clamp(wrapAngle(w - e.h), -0.5, 0.5); for (const q of [to, to * 0.5, 0]) if (slSnapFits(e, e.h + q, e.v * (S.aim - A.t + S.lock) + S.v * S.run)) { e.des = e.h + q; break; } } slDrive(e, dt); A.a = e.h; A.len = e.v * S.lock + S.v * S.run; return true; }
    if (!A.lock) { A.lock = 1; A.a = e.h; if (!slSnapFits(e, e.h, e.v * S.lock + S.v * S.run)) { slDone(e, 'broken'); e.wait = 0.8; return false; } A.x = e.hx; A.y = e.hy; A.len = e.v * S.lock + S.v * S.run; slCry('slLock', b.x, b.y, 1, 0.7); }
    if (A.t >= S.aim + S.lock) { A.s = 'go'; A.v = Math.hypot(ship.vx, ship.vy); slCry('slLungeGo', b.x, b.y, 1, 0.5); }
  } else if (A.s === 'go') { if (Math.hypot(e.hx - A.x, e.hy - A.y) > A.len - 150) { A.s = 'end'; A.t = 0; slCry('slJaws', b.x, b.y, 1, 0.3); } }
  else { if (A.t > 0.5) { slDone(e); return false; } e.des = slLevel(e.h); e.goal = 720; slDrive(e, dt); e.v += (720 - e.v) * Math.min(1, dt * 3.6); return true; } // past its lane it straightens at once: at a slope every moment makes it taller
  e.om *= Math.exp(-dt * 12); e.h += wrapAngle(A.a - e.h) * Math.min(1, dt * 12); if (A.s === 'go') e.v += (S.v + 60 * e.ch.round - e.v) * (1 - Math.exp(-dt * 10)); e.hx += Math.cos(e.h) * e.v * dt; e.hy += Math.sin(e.h) * e.v * dt; return true;
}
function slHuntBite(e, dt, alive) { // when it snaps. True if the older attacks may be asked too: the blade for a ship behind it, the shake for one that hangs on its flank
  const c = e.ch, S = SLEEP.chase.snap; e.owe = ''; e.jawT = 9; if (alive && e.supply > 0) e.supply -= dt; if (c.m !== 'run' || (e.att && e.att.k === 'snap')) return false; if (e.att || !alive) return true;
  if (e.wait <= dt && stepCount % 6 === 0 && slSnapNow(e)) { slStart(e, 'snap', { a: e.h, len: S.v * S.run + 400 }); c.snaps++; e.thinkT = 0; slCry('slSnap', e.b[0].x, e.b[0].y, 1, 0.7); return false; } return true;
}
function slGillHit(e, g, dmg, by, speed) { // returns true if that broke it
  const C = SLEEP.chase; if (g.cut || !g.open || e.state !== 'swim' || shotDone(e, by)) return false; g.hp -= dmg; g.flash = 0.12; const v = Math.round(speed || 0); if (g.hp <= 0) { shotBroke(e, by); slGillBreak(e, g, by, v); return true; }
  if (by !== 'gun' || !(g.gunT > simTime - 1)) logEvent({ k: 'gillhit', by, v, left: Math.round(g.hp) }); if (by === 'gun') g.gunT = simTime; else sfx('slLouvreHit', g.x, g.y); return false;
}
function slGillBreak(e, g, by, v) {
  const q = e.bank[g.s < 0 ? 0 : 1], C = SLEEP.chase, c = e.ch; g.cut = 1; g.open = g.go = false; g.way = null; g.hp = 0; g.cutT = simTime; c.brk++; const n = e.g.filter(o => o.s === g.s && o.cut).length, x = g.x, y = g.y;
  slCry('slLouvre', x, y, 1, 0.6); burst(x, y, 44, 700, '#b9ffd6', 0.9); burst(x, y, 30, 520, '#ffb060', 1.1); thumpAt(x, y, 190, '125,255,176'); foeOre(x, y, g.nx * 160, g.ny * 160, 6, 2, '#8affd0', 200); addScore(600); game.jolt = Math.max(game.jolt || 0, by === 'ram' ? 0.12 : 0.05);
  logEvent({ k: 'gillbreak', by, v, side: g.s, i: g.i, n, at: +game.waveT.toFixed(1), d: Math.round(foeDist(g, ship)) }); if (n >= C.gill.need) slWreckBank(e, q, by); else particles.push({ x: mod(x + g.nx * 60, WORLD_W), y: mod(y + g.ny * 60, WORLD_H), vx: g.nx * 60, vy: g.ny * 60 - 40, age: 0, life: 1.4, color: 'text', text: n + ' / ' + C.gill.need, tint: '#9dffc4' });
}
function slWreckBank(e, q, by) { // a wrecked bank never closes again. It burns for the rest of the fight
  const c = e.ch, C = SLEEP.chase, p = slOn(e.b[1], -290, q.s * 250), x = p[0], y = p[1]; q.dead = true; q.jet = false; c.round++; c.fails = 0; for (const g of e.g) if (g.s === q.s) { g.open = g.go = false; g.cut = g.cut || 2; } for (const g of e.g) { g.open = g.go = false; g.way = null; }
  slCry('slBank', x, y, 1, 0.7); burst(x, y, 90, 900, '#ffb060', 1.4); burst(x, y, 50, 620, '#ffe6bc', 1); thumpAt(x, y, 420, '255,150,70'); thumpAt(x, y, 200, '255,255,255'); thump(x, y, 0.5, '255,190,120', 0.3); game.jolt = Math.max(game.jolt || 0, 0.12); foeOre(x, y, 0, 0, 10, 2, '#ffc24a', 260); addScore(1500); { const o = slOn(e.b[1], -290, q.s * 430); bossDrop(o[0], o[1]); }
  logEvent({ k: 'bankwreck', by, side: q.s, n: c.round, at: +game.waveT.toFixed(1), left: +c.left.toFixed(1) }); if (c.round >= 2) slLast(e); else { slMode(e, 'hurt'); e.wait = 2; slDropPad(e, q.s); }
}
function slGillRam(e, g, hard, v) { // a ram breaks one; a really fast one goes along the bank and takes the next one with it
  const C = SLEEP.chase.gill, more = hard >= C.two ? e.g.filter(o => o !== g && o.s === g.s && o.open).sort((a, b) => Math.abs(a.i - g.i) - Math.abs(b.i - g.i))[0] : null, done = slGillHit(e, g, hard >= C.ram ? C.hp : C.hp / 2, 'ram', v); if (more && more.open) slGillHit(e, more, C.hp, 'ram', v); return done;
}
function slCamera(dt) { // the pilot has to see what is behind as well as what is ahead: a wider view, and it looks ahead only as far as the brow stays in the picture
  const e = slBeast(), m = e && e.cam; if (!m) return; if (!m.raw && m.zoom) cam.zoom = m.zoom; m.raw = false; const live = e.phase >= 3 && e.state !== 'wreck' && game.state !== 'dead', C = SLEEP.chase, c = e.ch; m.zoom = cam.zoom; m.w = clamp(m.w + (live ? dt / 1.4 : -dt / 1.6), 0, 1); if (!live && m.w <= 0) { e.cam = null; return; }
  const s = viewBase() * cam.zoom, hw = W / 2 / s, hh = H / 2 / s, v = Math.hypot(ship.vx, ship.vy), ux = v > 1 ? ship.vx / v : 0, uy = v > 1 ? ship.vy / v : 0, look = Math.min(v * P.lookAhead, VIEW_H * 0.36), tx = ux * look, ty = uy * look; let gx = tx, gy = ty;
  if (live && e.phase === 4) { const q = slLook(e, look, ux, uy); if (q) { gx = q[0]; gy = q[1]; } }
  else if (live && (c.m === 'open' || c.m === 'boil')) { const g = e.g.filter(o => !e.bank[o.s < 0 ? 0 : 1].dead).sort((p, q) => foeDist(p, ship) - foeDist(q, ship))[0], x = wrapDelta(g.x - ship.x, WORLD_W), y = wrapDelta(g.y - ship.y, WORLD_H), q = Math.hypot(x, y) || 1, k = Math.min(300, q * 0.5) / q; gx = x * k; gy = y * k; } // where to turn to
  else if (live && look > 20) { const half = Math.min(hw / Math.max(0.01, Math.abs(ux)), hh / Math.max(0.01, Math.abs(uy))) * m.k, back = -(wrapDelta(e.b[0].x - ship.x, WORLD_W) * ux + wrapDelta(e.b[0].y - ship.y, WORLD_H) * uy); if (back > 0) { const k = clamp(half - back - 170, Math.min(look, C.look), look); gx = ux * k; gy = uy * k; } }
  const f = 1 - Math.exp(-dt / 0.38); m.ox += (tx + (gx - tx) * m.w - m.ox) * f; m.oy += (ty + (gy - ty) * m.w - m.oy) * f; cam.ox = m.ox; cam.oy = m.oy;
  if (e.state === 'ride' || m.k < 1) m.k += (Math.min(1.01, e.state === 'ride' ? SLEEP.ride.zoom : 1.01) - m.k) * (1 - Math.exp(-dt / 0.35)); else m.k = slViewGo(m.k, e, hw, hh, m.w, dt); cam.zoom = m.zoom / m.k;
}
function slViewGo(k, e, hw, hh, w, dt) { const to = slViewK(e, hw, hh, w), S = e.span; k += (to - k) * (1 - Math.exp(-dt / (to < k ? 0.3 : 1.3))); return S ? clamp(Math.min(k, (WORLD_H - (S[1] - S[0]) - 80) / (2 * hh), (WORLD_W - (S[3] - S[2]) - 80) / (2 * hw)), 1, 2) : k; } // it follows gently, but not a moment later than it must
function slViewK(e, hw, hh, w) { // how much wider than usual. Never so wide that the far end of the body comes into the picture across a seam
  const S = e.span; if (!S) return 1; let u = S[0], d = S[1]; if (e.turn || e.lean > 0) { const s = e.turn || e.next, t = e.turn ? e.tgt : slLevel(e.h) + s * Math.PI, y = e.hy + SLEEP.chase.radius * 1.06 * (Math.cos(e.h) - Math.cos(t)) * s; u = Math.min(u, y - 240); d = Math.max(d, y + 240); }
  return clamp(Math.min(1 + (SLEEP.chase.view - 1) * w, (WORLD_H - (d - u) - 120) / (2 * hh), (WORLD_W - (S[3] - S[2]) - 120) / (2 * hw)), 1, 2);
}

// ---------- the last ram, phase 4 ----------
// Both gill banks are wrecked. The paddle drops, the lights go out, the heart beats once, and the jaws fall open on a clear lane. In at speed: the ship goes
// through the whole spine and out at the tail, and the beast dies behind it. Too slow, and the heart throws it out again, unhurt. After 9 s in vain the jaws
// snap shut for one more lunge, and then they open again. Nothing regrows, and every failure lowers the speed that is needed: nobody is stuck here.
//   e.heart   the way in, with the fields of a cable (open, ax ... way), so that beam, weapons and the green line find it. need: the speed it takes now
//   e.fin     m: 'fall' the lights go out | 'open' | 'cough' it has thrown the ship out | 'bite' the lunge, see slLunge | 'level' it straightens out again | 'ride' the ship is inside,
//             t: time in it, left: how long the jaws stay open, show: how clearly the lane is drawn, tries, opens: counted, tried: a ram in this opening, glow: the beat of the heart, 1 falling to 0,
//             in the ride D: how far along the spine from the brow, v, side: how far off its middle, lean: speed sideways
const slNeed = e => Math.max(0, Math.round(e.heart.need - ramEase())); // the speed to show: Last Light makes every ram count for more
const slInto = (c, rx, ry) => { const v = Math.hypot(rx, ry); return v > 60 && -(rx * c.nx + ry * c.ny) > 0.55 * v; }; // it goes in from the front, not across
function slLast(e, was) { // was: undefined when the second bank has just gone. Otherwise the beast is put into the field like this, see SLBEGIN
  const H = SLEEP.heart, fresh = was !== undefined; if (e.att) slDone(e, 'broken'); e.phase = 4; if (!fresh) slCry('slLights', e.b[2].cx, e.b[2].cy, 0.9, 0.6); e.fast = true; e.rage = e.flinch = e.lean = e.calm = e.tail = 0; e.owe = ''; e.wrong = null; slMode(e, 'dead'); e.ch.heat = 0;
  e.heart = { heart: true, hp: 1, need: was && was.heart ? was.heart.need : H.need, cut: 0, open: false, m: 0, slack: 0, way: null, go: false, flash: 0, wait: 0, hot: 0, goT: 0, ax: 0, ay: 0, bx: 0, by: 0, x: 0, y: 0, nx: 0, ny: 0, vx: 0, vy: 0 };
  e.fin = { m: 'fall', t: 0, left: 0, show: 0, tries: 0, opens: 0, tried: 0, glow: 0, beat: 0, at: 0, D: 0, v: 0, side: 0, lean: 0, most: 0 }; slHeartAt(e); e.span = slSpan(e);
  if (fresh) return; e.rattle = 1.6; logEvent({ k: 'sleepphase', phase: 4, at: +game.waveT.toFixed(1), fresh: 0 });
  slDropPad(e, slLastBank(e));
}
function slDropPad(e, s) { // a wrecked bank has no paddle any more: it breaks off, and drifts away until it falls apart
  const q = e.pad.find(o => o.s === s) || e.pad[0], b = e.b[1], a = b.a + q.s * Math.PI / 2; e.lost = { x: q.x, y: q.y, a: q.a, vx: b.vx * 0.4 + Math.cos(a) * 150, vy: b.vy * 0.4 + Math.sin(a) * 150, w: q.s * 0.7, t: 0 };
}
const slLastBank = e => { let s = 1, t = -1; for (const g of e.g) if (g.cut === 1 && g.cutT > t) { t = g.cutT; s = g.s; } return s; };
function slHeartAt(e) { // across the open mouth, a little before the brow
  const k = e.heart, b = e.b[0], H = SLEEP.heart, p = slOn(b, H.x, -H.half), q = slOn(b, H.x, H.half), m = slOn(b, H.x, 0); k.ax = mod(p[0], WORLD_W); k.ay = mod(p[1], WORLD_H); k.bx = mod(q[0], WORLD_W); k.by = mod(q[1], WORLD_H); k.x = mod(m[0], WORLD_W); k.y = mod(m[1], WORLD_H); k.nx = Math.cos(b.a); k.ny = Math.sin(b.a); k.vx = b.vx; k.vy = b.vy;
}
function slAhead(e) { const L = toBody(e.b[0], ship.x, ship.y); return L[0] > 60 && Math.abs(L[1]) < 60 + L[0] * 0.6; } // the ship is in front of the open mouth
const slWayIn = e => { const p = slOn(e.b[0], SLEEP.heart.lane.len * 0.78, 0); return { x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H) }; }; // where to begin the run
function slLook(e, look, ux, uy) { // for slCamera: at the mouth when the ship is in front of it, else at the start of the lane
  const F = e.fin; if (F.m === 'bite') return null; if (F.m === 'ride') return [ux * look * 0.7, uy * look * 0.7]; if (F.show < 0.05) return null; const p = slAhead(e) ? e.heart : slWayIn(e), x = wrapDelta(p.x - ship.x, WORLD_W), y = wrapDelta(p.y - ship.y, WORLD_H), q = Math.hypot(x, y) || 1, k = Math.min(300, q * 0.5) / q; return [x * k, y * k];
}
function slLaneFree(e) { // its own body must not lie across the lane
  const b = e.b[0]; for (let d = 160; d <= SLEEP.heart.lane.clear; d += 130) { const p = slOn(b, d, 0); for (let i = 2; i < 8; i++) { const q = e.b[i]; if (foeDist({ x: q.cx, y: q.cy }, { x: p[0], y: p[1] }) > q.R + 130) continue; const L = toBody(q, p[0], p[1]); if (nearEdge(SLHULL[i], L[0], L[1]).d < 130) return false; } } return true;
}
function slRest(e, dt) { // the head: it lies still. After a lunge it first straightens out, for at a slope the next one would not fit the world
  const F = e.fin, lvl = slLevel(e.h), off = Math.abs(wrapAngle(e.h - lvl)), swim = F.m === 'level' ? (off > 0.06 || F.t < 0.3 || F.block || (F.t < 3 && e.span[1] - e.span[0] > 850)) && F.t < 9 : F.m === 'fall' && F.t > 0.8 && F.t < 9 && F.block; e.des = lvl; if (stepCount % 12 === 0) F.block = !slLaneFree(e);
  e.goal = swim ? (off > 0.3 ? 460 : 820) : 0; if (!swim) { e.v *= Math.exp(-dt * 3.4); e.om *= Math.exp(-dt * 3.4); if (e.v < 3) e.v = e.om = 0; } slDrive(e, dt); if (e.turn && (e.tgt - e.h) * e.turn < 0.03) { e.des = e.tgt; e.turn = 0; }
  e.look += (0 - e.look) * Math.min(1, dt * 3); const jaw = F.m === 'open' ? 1.12 + 0.05 * F.glow : F.m === 'fall' && F.t > SLEEP.heart.fall - 0.35 && !F.block ? 0.7 : 0.05; e.mouth += (jaw - e.mouth) * Math.min(1, dt * (jaw < e.mouth ? 16 : 6)); if (stepCount % 6 === 0) e.span = slSpan(e);
}
function slBeat(e, v, name = 'slHeart') { const b = e.b[0]; e.fin.glow = 1; slCry(name, b.x, b.y, v, 0.45); }
function slFin(e, m) { e.fin.m = m; e.fin.t = 0; }
function slLost(e, dt) {
  if (e.lost) { const q = e.lost; q.t += dt; q.x = mod(q.x + q.vx * dt, WORLD_W); q.y = mod(q.y + q.vy * dt, WORLD_H); q.a += q.w * dt; if (q.t > 2.4) { const c = Math.cos(q.a) * 190, s = Math.sin(q.a) * 190; burst(q.x + c, q.y + s, 40, 420, '#8e979f', 1.1); burst(q.x + c, q.y + s, 14, 300, '#ffb060', 0.8); sfx('slPad', q.x + c, q.y + s, { v: 0.8 }); e.lost = null; } }
}
function slStepLast(e, dt, alive) { // the clock of the last ram. After the head and the body have moved
  const H = SLEEP.heart, F = e.fin, k = e.heart, h = e.b[0]; F.t += dt; e.gun = SLEEP.gunMost * dt; slPads(e); slHeartAt(e); k.wait = Math.max(0, k.wait - dt); k.hot = Math.max(0, k.hot - dt * 4); k.flash = Math.max(0, k.flash - dt); F.glow = Math.max(0, F.glow - dt * 1.7); if (F.m !== 'fall' || F.t > 1.2) e.rattle = 0; else e.rattle = 1.6 * (1 - F.t / 1.2);
  slLost(e, dt);
  const show = F.m === 'open' ? 1 : F.m === 'cough' ? 0.75 : F.m === 'level' && F.t > 0.5 && !F.block ? 0.35 : F.m === 'fall' && F.t > H.fall - 0.7 && !F.block ? 0.5 : 0; F.show += (show - F.show) * Math.min(1, dt * 7);
  if (F.m === 'fall' ? F.t > 0.6 : F.m !== 'bite') slSweep(e, dt); k.open = F.m === 'open' && e.mouth > 0.6;
  if (F.m === 'fall') { if (!F.beat && F.t >= H.beat) { F.beat = 1; slBeat(e, 1, 'slLastHeart'); thumpAt(h.x, h.y, 420, '255,210,140'); } if (F.t >= H.fall && !F.block && e.v < 40) slYawn(e); }
  else if (F.m === 'level') { if (F.t >= H.level && !F.block && e.v < 40) slYawn(e); }
  else if (F.m === 'cough') { if (F.t >= H.cough) { slFin(e, 'open'); sfx('slGape', h.x, h.y, { v: 0.6 }); } }
  else if (F.m === 'bite') { if (!e.att) { slFin(e, 'level'); F.block = true; } }
  else if (F.m === 'open') {
    if (alive) { const L = toBody(h, ship.x, ship.y), x = L[0], y = Math.abs(L[1]), come = -((ship.vx - k.vx) * k.nx + (ship.vy - k.vy) * k.ny); if (F.left < 0.4 && x > 0 && x < 1500 && y < 160 && come > 350 && F.held < H.hold) F.held += dt; else F.left -= dt; } // the last moment waits for a ship that is on its way in
    if ((F.next -= dt) <= 0) { F.next = 1.15 - 0.6 * (1 - clamp(F.left / H.open, 0, 1)); slBeat(e, 0.8); }
    if ((stepCount & 3) === 0) { const g = alive && k.open && slGo(e, k); if (g && !k.go && simTime > k.goT) { k.goT = simTime + 1; logEvent({ k: 'heartgo', v: Math.round(Math.hypot(ship.vx - k.vx, ship.vy - k.vy)) }); } k.go = g; if (!g) k.way = null; }
    if (F.left <= 0) slGape(e, alive); }
  if (!k.open) { k.go = false; k.way = null; }
}
function slYawn(e) { // the jaws open
  const H = SLEEP.heart, F = e.fin, h = e.b[0]; slFin(e, 'open'); F.left = H.open; F.held = 0; F.next = 0; F.tried = 0; F.opens++; if (F.opens === 1) { F.at = simTime; slSay(() => tr('msg.sleeper.3'), () => tr('msg.sleeper.4', { n: slNeed(e) }), 6); }
  slCry('slGape', h.x, h.y, 1, 0.6); logEvent({ k: 'heartopen', n: F.opens, need: Math.round(e.heart.need), d: Math.round(foeDist(h, ship)), v: Math.round(Math.hypot(ship.vx, ship.vy)) });
}
function slGape(e, alive) { // nobody came: the jaws shut, and it lunges once more
  const F = e.fin, h = e.b[0], k = e.heart; k.open = k.go = false; k.way = null; logEvent({ k: 'heartshut', n: F.opens, tries: F.tried }); if (!F.tried) slLess(e, SLEEP.heart.miss); slCry('slJaws', h.x, h.y, 0.8, 0.4); e.om = 0; e.thinkT = 0;
  const to = slLungeAim(e); let a = 0, len = 0; if (alive) for (const q of [e.h + to, e.h + to * 0.6, e.h + to * 0.3, slLevel(e.h)]) if ((len = slLungeFits(e, q))) { a = q; break; }
  if (!len) { slFin(e, 'level'); return; } slFin(e, 'bite'); slStart(e, 'lunge', { a, len }); slCry('slLunge', h.x, h.y, 1, 0.65);
}
function slLess(e, n) { const k = e.heart; k.need = Math.max(SLEEP.heart.least, k.need - n); }
function slSweep(e, dt) { // its breath keeps the lane clear of rocks: they are blown out sideways
  const L = SLEEP.heart.lane, h = e.b[0], ca = Math.cos(h.a), sa = Math.sin(h.a); for (const r of rocks) { const x = wrapDelta(r.x - h.x, WORLD_W), y = wrapDelta(r.y - h.y, WORLD_H), al = x * ca + y * sa, off = y * ca - x * sa, w = L.half + r.hitR + 30; if (al < -40 || al > L.clear + r.hitR || Math.abs(off) > w) continue;
    const s = off < 0 ? -1 : 1, v = (r.vy * ca - r.vx * sa) * s, more = Math.min(1100 * dt, Math.max(0, 300 - v)); r.vx -= sa * s * more; r.vy += ca * s * more; }
}
function slHeartHit(e, k, dmg, by) { // damage down the throat does not kill it: it makes the way in easier
  if (!k.open || e.state !== 'swim') return false; const was = k.need, shot = shotOf(by); if (shot) { const had = shot.took.get(k) || 0; dmg = Math.min(dmg, SLEEP.heart.hp - had); if (!(dmg > 0)) return false; shot.took.set(k, had + dmg); } /* one shot, one step at most */ slLess(e, dmg * SLEEP.heart.step / SLEEP.heart.hp); k.flash = 0.12; if (by !== 'gun' || !(k.gunT > simTime - 1)) { k.gunT = simTime; logEvent({ k: 'hearthit', by, need: Math.round(k.need) }); } if (by !== 'gun') sfx('slHeartHit', k.x, k.y);
  if (Math.floor(was / 50) !== Math.floor(k.need / 50) && k.need < was) burst(k.x, k.y, 14, 380, '#ffe2a0', 0.7); return false;
}
function slTry(e, k) { // the ship is at the mouth, coming in
  const H = SLEEP.heart, F = e.fin, v = Math.hypot(ship.vx - k.vx, ship.vy - k.vy); if (v + ramEase() >= k.need) { slIn(e, k, v); return; }
  if (ship.sledge > 0) sledgeStop(); k.wait = 0.5; const h = e.b[0]; ship.vx = k.vx + k.nx * H.back; ship.vy = k.vy + k.ny * H.back; if (v > 300) slFailed(e, 'slow', v, 0); slFin(e, 'cough'); F.left = Math.max(F.left, 5); F.glow = 1; // thrown out the way it came, unhurt: it costs a fright and the way back
  foeSay(tr('say.sleeper'), '#ffd6a0'); sfx('slCough'); thumpAt(k.x, k.y, 460, '255,190,110'); thumpAt(k.x, k.y, 200, '255,255,255'); burst(k.x, k.y, 40, 900, '#ffd08a', 0.6); game.shake = Math.max(game.shake || 0, 0.45); e.shove = 0.6; limpetScrape();
}
function slFailed(e, how, v, off) { const F = e.fin; F.tries++; F.tried++; logEvent({ k: 'hearttry', how, v: Math.round(v), need: Math.round(e.heart.need), off: Math.round(off) }); slLess(e, SLEEP.heart.miss); }
function slBeside(e, vx, vy) { // a ram that went for the mouth and met the brow beside it
  const k = e.heart; if (!k.open || k.wait > 0) return; const L = toBody(e.b[0], ship.x, ship.y), x = L[0], y = L[1], rx = vx - k.vx, ry = vy - k.vy, v = Math.hypot(rx, ry); if (v < 400 || x < -190 || Math.abs(y) > SLEEP.heart.wide || !slInto(k, rx, ry)) return; k.wait = 0.4; slFailed(e, 'beside', v, y);
}

// ---------- the ride through the spine, and the end ----------
const SLP = [[0, 0], [0, 0], [0, 0]];
function slSpine1(e, D, o) { let i = 0; while (i < 7 && D > SLCUM[i + 1]) i++; const b = e.b[i], x = SLCUM[i] - D, c = Math.cos(b.a), s = Math.sin(b.a); o[0] = b.x + x * c; o[1] = b.y + x * s; return o; }
function slSpine(e, D, out) { // a place on the middle line of the still body, D behind the brow, with its kinks rounded off
  const m = slSpine1(e, D, SLP[1]), a = slSpine1(e, D - 90, SLP[0]), b = slSpine1(e, D + 90, SLP[2]), ax = wrapDelta(a[0] - m[0], WORLD_W), ay = wrapDelta(a[1] - m[1], WORLD_H), bx = wrapDelta(b[0] - m[0], WORLD_W), by = wrapDelta(b[1] - m[1], WORLD_H); out[0] = m[0] + (ax + bx) / 4; out[1] = m[1] + (ay + by) / 4; out[2] = Math.atan2(by - ay, bx - ax); return out;
}
function slIn(e, k, v) { // it is in
  const F = e.fin, h = e.b[0], L = toBody(h, ship.x, ship.y); F.D = -L[0]; F.side = L[1]; F.v = Math.max(v, 900); F.lean = 0; F.tries++; if (ship.sledge > 0) sledgeStop(); logEvent({ k: 'heartin', v: Math.round(v), need: Math.round(k.need), tries: F.tries, opens: F.opens, s: +(simTime - F.at).toFixed(1), at: +game.waveT.toFixed(1) });
  slRideLight(); e.state = 'ride'; slFin(e, 'ride'); k.open = k.go = false; k.way = null; e.mouth = 1.2; e.look = 0; e.lost = null; for (const b of e.b) { b.vx = b.vy = b.w = 0; b.kick = 0; } game.msgT = Math.min(game.msgT, 0.3); addScore(3000); hingeOn(v); limpetScrape();
  sfx('slIn'); thumpAt(k.x, k.y, 620, '255,190,110'); thumpAt(k.x, k.y, 260, '255,255,255'); burst(k.x, k.y, 90, 1100, '#ffd08a', 1); burst(k.x, k.y, 40, 700, '#ffffff', 0.6); game.flash = { t: 0.3, rgb: '255,240,210', a: 0.45 }; game.shake = Math.max(game.shake || 0, 0.5);
}
const SLQ = [0, 0, 0];
function slRide(e, dt) { // nothing in here can go wrong: the ship is carried along the spine, and leans to the side it points to
  const R = SLEEP.ride, F = e.fin; F.t += dt; F.v += (R.v - F.v) * (1 - Math.exp(-dt * 5)); F.D += F.v * dt; ship.grace = 1; const [x, y, a] = slSpine(e, F.D, SLQ); F.a = a; const rel = wrapAngle(ship.a - a), lean = clamp(rel, -0.8, 0.8), D = clamp(F.D, 0, SLBODY - 1), wide = Math.max(0, slWideAt(D) * R.room - 10);
  F.lean += (Math.sin(lean) / 0.717 * R.lean - F.lean) * (1 - Math.exp(-dt * 9)); F.side = clamp(F.side + F.lean * dt, -Math.max(wide, Math.abs(F.side) - 300 * dt), Math.max(wide, Math.abs(F.side) - 300 * dt)); F.most = Math.max(F.most, Math.abs(F.side)); ship.a = a + clamp(rel, -0.9, 0.9) * Math.exp(-dt * 3.5);
  const nx = -Math.sin(a), ny = Math.cos(a); ship.x += wrapDelta(x + nx * F.side - ship.x, WORLD_W); ship.y += wrapDelta(y + ny * F.side - ship.y, WORLD_H); ship.vx = Math.cos(a) * F.v + nx * F.lean * 0.5; ship.vy = Math.sin(a) * F.v + ny * F.lean * 0.5;
  for (let i = 0; i < 7; i++) if (!e.b[i].free && F.D > SLCUM[i + 1] + R.burst) slLoose(e, i);
  if ((F.boom = (F.boom || 0) - dt) <= 0 && F.D < SLBODY - 200) { F.boom = R.boom; F.booms = (F.booms || 0) + 1; const sd = F.booms % 2 ? 1 : -1, off = wide + rnd(50, 150), ah = rnd(180, 520), bx = mod(ship.x + Math.cos(a) * ah + nx * sd * off, WORLD_W), by = mod(ship.y + Math.sin(a) * ah + ny * sd * off, WORLD_H); // its insides blow up round the ship as it goes through: left and right in turn, ahead, so that the ship flies past each one
    blasts.push({ x: bx, y: by, age: 0, life: 0.45, R: rnd(150, 230), color: F.booms % 3 ? '255,150,70' : '255,215,150' }); thumpAt(bx, by, 260, '255,190,120'); burst(bx, by, 18, 700, '#ffc070', 0.9); slCry('slPiece', bx, by, 0.5, 0.3, { n: F.booms % 7 }); game.shake = Math.max(game.shake || 0, 0.28); }
  if (stepCount % 5 === 0) burst(ship.x, ship.y, 2, 520, '#ffc880', 0.5); if (!F.jet && F.D > SLBODY - 1300) { F.jet = 1; const t = slSpine(e, SLBODY - 1, [0, 0, 0]), ca = Math.cos(t[2]), sa = Math.sin(t[2]), hit = []; for (const r of rocks) { const dx = wrapDelta(r.x - t[0], WORLD_W), dy = wrapDelta(r.y - t[1], WORLD_H), al = dx * ca + dy * sa; if (al > -60 && al < 1500 && Math.abs(dy * ca - dx * sa) < 130 + r.hitR && !r.lode) hit.push(r); } pulverise(hit, 'jaws', ca, sa); } // the fire is out at the tail first, and clears the way
  if (F.D > SLBODY + R.tail) { logEvent({ k: 'rideend', s: +F.t.toFixed(2), side: Math.round(F.most) }); ship.vx = Math.cos(a) * F.v; ship.vy = Math.sin(a) * F.v; e.fin.m = 'out'; slEnd(e, 'ram'); }
}
let slLean = false;
function slRideLight() { // for the two seconds of the ride, where everything flies past at 1700, the rocks and the body are drawn at three quarters of the size and large rocks with the mesh of the small ones: about 4 ms of 20 on an old chip. It asks at every drawing, so it ends with the ride however that ends
  if (slLean || !rockGL) return; slLean = true; const B = rockGL.begin, D = rockGL.draw, gl = glCanvas.getContext('webgl'), on = () => { const e = slBeast(); return !!e && e.state === 'ride'; }; let lean = false;
  rockGL.begin = function (w, h, ...r) { // never by another size of the canvas: that makes the chip stop for 60 to 120 ms. It paints into the lower left corner, and the page blows the corner up
    const was = lean, k = SLEEP.ride.sharp; lean = on(); B.call(this, w, h, ...r); if (lean) gl.viewport(0, 0, Math.round(w * k), Math.round(h * k)); if (lean !== was) { glCanvas.style.transformOrigin = '0 100%'; glCanvas.style.transform = lean ? 'scale(' + 1 / k + ')' : ''; } };
  rockGL.draw = function (id, ...a) { if (lean) { const m = rockMeshes.find(m => m.fine === id); if (m) id = m.light; } return D.call(this, id, ...a); };
}
function slLoose(e, i) { // one piece comes off the rest, and burns
  const b = e.b[i], s = i % 2 ? 1 : -1, v = 70 + 30 * (i % 3), p = slOn(b, -SLEEP.len[i], 0); b.free = simTime; b.vx = b.vx * 0.5 - Math.sin(b.a) * s * v; b.vy = b.vy * 0.5 + Math.cos(b.a) * s * v; b.w = s * (0.07 + 0.04 * (i % 4)) * (i > 4 ? 2 : 1); b.dark = [1, 1];
  slCry('slPiece', b.cx, b.cy, 0.95, 0.5, { n: i }); thumpAt(p[0], p[1], 300, i % 2 ? '255,170,90' : '255,225,170'); burst(p[0], p[1], 24, 760, '#ffc070', 1.1); burst(b.cx, b.cy, 12, 520, '#d8d2c6', 1.0); for (const q of [-1, 1]) foeOre(b.cx - Math.sin(b.a) * q * 60, b.cy + Math.cos(b.a) * q * 60, Math.sin(b.a) * q * 90, -Math.cos(b.a) * q * 90, 3, 2, '#ffc24a', 200); addScore(250); game.shake = Math.max(game.shake || 0, 0.2);
}
function slDrift(e, dt) { // the pieces that are loose
  const f = Math.exp(-dt * 0.22); e.b.forEach((b, i) => { if (!b.free) return; b.vx *= f; b.vy *= f; b.x = mod(b.x + b.vx * dt, WORLD_W); b.y = mod(b.y + b.vy * dt, WORLD_H); b.a += b.w * dt; slMid(b, i); }); for (const c of e.c) slCableAt(e, c);
}
function slBotLast(e, put) { // what the bot goes for: the start of the lane, and from there the mouth
  const k = e.heart; if (e.fin.show < 0.3 || e.state !== 'swim') return; const L = toBody(e.b[0], ship.x, ship.y), x = L[0], y = Math.abs(L[1]); if (k.open && x > 200 && y < 90 + (x - 200) * 0.15) put(k.x + k.nx * 30, k.y + k.ny * 30, k.vx, k.vy, { r: 60, ram: Math.max(300, k.need - ramEase()), win: 200, lose: 6, goal: 0.2, shoot: true });
  else { const w = slWayIn(e); put(w.x, w.y, 0, 0, { r: 0, ram: 1e9, win: 0, lose: 0, goal: 0.2 }); }
}


// ---------- the enemy ----------
FOES.sleeper = { no: 20, col: SLEEP.col, rgb: '195,204,214', dot: 0, arrow: false, big: true, boom: 0, ore: 0, score: 0, dieSfx: 'slOut', waveOnly: true, noBurst: true, spread: true,
  get pipName() { const e = slBeast(); return !e || e.phase === 1 ? 'pips.knots' : e.phase === 4 ? 'pips.heart' : e.phase === 3 ? 'pips.gills' : 'pips.cables'; }, pips: e => { if (e.phase === 1) return e.nap.k.map(k => ({ dead: !!k.cut, open: k.wide })).sort((a, b) => b.dead - a.dead); if (e.phase === 4) return [{ dead: e.state !== 'swim', open: e.heart.open }]; if (e.phase === 3) return e.bank.map(q => ({ dead: q.dead || e.state !== 'swim', open: e.ch.m === 'open' && !q.dead })); const n = slCuts(e), open = e.c.some(c => c.open); return [0, 1, 2].map(i => ({ dead: e.state !== 'swim' || i < n, open: open && i === n })); },
  mark: e => e.phase === 1 ? 500 + slBroken(e) * 10 + (e.nap.m === 'sleep' ? 0 : 1) : e.phase === 4 ? (e.state === 'swim' ? 400 : e.state === 'ride' ? 420 : 430) + (e.heart.open ? 1 : 0) : e.phase === 3 ? (e.state === 'swim' ? 200 : 300) + e.ch.round * 10 + (e.ch.m === 'open' ? 1 : 0) : (e.state === 'swim' ? 0 : 100) + slCuts(e) * 10 + e.c.filter(c => c.open).length,
  step(e, dt, alive) {
    e.t += dt; if (e.shove > 0) e.shove -= dt; if (e.block > 0) e.block -= dt; for (const b of e.b) if (b.block > 0) b.block -= dt;
    if (e.cam && e.cam.zoom) { cam.zoom = e.cam.zoom; e.cam.raw = true; } if (e.phase < 3) slPads(e); if (e.nap && e.nap.live) slCrumble(e); // see slCamera
    if (e.phase === 1) { slPose(e, dt); slNap(e, dt, alive); }
    else if (e.state === 'swim') {
      slSteer(e, dt, alive); slPose(e, dt); if (e.phase < 4) slAttack(e, dt, alive); slCables(e, dt, alive); if (e.wrong && (e.wrong.t -= dt) <= 0) e.wrong = null;
    } else if (e.state === 'ride') { slDrift(e, dt); slRide(e, dt); }
    else { // adrift
      slDrift(e, dt); ship.grace = Math.max(ship.grace || 0, 0.5); const k = Math.floor(e.t / 0.28); if (k !== e.pop && k < 8 && k > 0) { e.pop = k; const p = slOn(e.b[k - 1], SLEEP.prof[k - 1][SLEEP.prof[k - 1].length - 1][0], 0); thumpAt(p[0], p[1], 260, k % 2 ? '255,170,90' : '255,225,170'); burst(p[0], p[1], 34, 620, '#ffc070', 1.2); foeOre(p[0], p[1], 0, 0, 5, 2, '#ffc24a', 260); sfx('slPiece', p[0], p[1], { v: 0.4, n: 7 - k }); }
      if (e.t >= SLEEP.die.last && !e.gone) { e.gone = 1; const h = e.b[0]; sfx('slLast'); for (const [R, col] of [[900, '255,150,70'], [520, '255,226,170'], [240, '255,255,255']]) thumpAt(h.cx, h.cy, R, col); burst(h.cx, h.cy, 90, 1000, '#ffcf8a', 1.8); thump(h.cx, h.cy, 0.7, '255,226,180', 0.35); game.jolt = 0; for (const b of e.b) b.out = 1; } // the last blow, and then nothing more
      if (e.t > SLEEP.die.all) game.w.beaten = true;
    }
    slStuck(e, dt, alive); e.x = e.b[0].x; e.y = e.b[0].y; e.vx = e.b[0].vx; e.vy = e.b[0].vy; e.a = e.b[0].a;
    for (const r of rocks) for (let i = 0; i < 8; i++) { const b = e.b[i], q = b.R + r.hitR, dx = wrapDelta(r.x - b.cx, WORLD_W); if (dx > q || dx < -q) continue; const dy = wrapDelta(r.y - b.cy, WORLD_H); if (dy > q || dy < -q || dx * dx + dy * dy > q * q) continue; offRock(b, slOut(e, i), r, r.hitR * 0.92); }
    for (const p of pickups) for (let i = 0; i < 8; i++) if (Math.abs(wrapDelta(p.x - e.b[i].cx, WORLD_W)) < e.b[i].R + 24) offRock(e.b[i], slOut(e, i), p, 24);
    if (alive && e.state !== 'ride') slShip(e, dt); e.px = ship.x; e.py = ship.y;
  },
  hurt(e, dmg, by) {
    if (e.state !== 'swim') return false; const Z = e.phase === 1 ? SLEEP.nap : e.phase === 4 ? SLEEP.heart : e.phase === 3 ? SLEEP.chase : SLEEP, S = Z.share[by], H = e.phase === 3 ? Z.gill.hp : Z.hp;
    if (by === 'gun') { const c = e.aim; if (c) { const q = Math.min(dmg, e.gun); e.gun -= q; c.hot = Math.min(1, c.hot + (dmg > q * 1.02 ? 0.08 : 0.045)); slHit(e, c, q, by); } return false; }
    if (by === 'scatter' || by === 'bow') { if (e.aim) slHit(e, e.aim, S * H, by); return false; }
    if (S === undefined) return false; if (e.phase === 1) slPeelBy(e, by); const c = slReached(e, by), k = by === 'blast' ? S[BLOW.tag] || 0 : S; if (c && k) slHit(e, c, k * H * shotPart(), by); return false;
  },
  touch(e, x, y, r) { // for shells and pellets, and for a rock that was thrown
    e.aim = null; if (e.state === 'ride') return false; for (const c of slAims(e)) if (c.open && slCableNear(c, x, y) < (c.r || SLEEP.r) + r) { e.aim = c; return true; }
    for (let i = 0; i < 8; i++) { const b = e.b[i], dx = wrapDelta(x - b.cx, WORLD_W), dy = wrapDelta(y - b.cy, WORLD_H); if (dx * dx + dy * dy > (b.R + r) ** 2) continue; const L = toBody(b, x, y); if (nearEdge(slOut(e, i), L[0], L[1]).d < r) return true; }
    if (e.phase === 3) for (let i = 0; i < 2; i++) if (slPadUp(e, i)) { const L = toBody(e.pad[i], x, y); if (nearEdge(SLHULL[8], L[0], L[1]).d < r) return true; } return false;
  },
  pellet: (e, s) => s.kind === 'pellet' && !e.aim, // Backdraft asks here too: that one looks for a cable by itself
  sledge: () => null, // the plates end the run, in step
  beam(e, ox, oy, ca, sa, wide = 0) {
    let best = beamReach(), hit = null; const max = best; e.aim = null; if (e.state === 'ride') return null;
    for (const c of slAims(e)) { if (!c.open) continue; for (let q = 0; q <= 4; q++) { const u = q / 4 * 2 - 1, ex = u < 0 ? c.ax : c.bx, ey = u < 0 ? c.ay : c.by, dx = wrapDelta(c.x - ox, WORLD_W) + wrapDelta(ex - c.x, WORLD_W) * Math.abs(u), dy = wrapDelta(c.y - oy, WORLD_H) + wrapDelta(ey - c.y, WORLD_H) * Math.abs(u), al = dx * ca + dy * sa, off = Math.abs(dx * sa - dy * ca), r = (c.r || SLEEP.r) + 6; if (al <= 0 || off > r + wide) continue; const d = Math.max(0, al - Math.sqrt(Math.max(0, r * r - Math.min(off, r) ** 2))); if (d < best) { best = d; hit = c; } } }
    for (let i = 0; i < (e.phase === 3 ? 10 : 8); i++) { if (i > 7 && !slPadUp(e, i - 8)) continue; const b = slBody(e, i), bx = wrapDelta(b.cx - ox, WORLD_W); let by = wrapDelta(b.cy - oy, WORLD_H);
      for (let k = 0; k < (max > 1000 ? 2 : 1); k++) { if (k) by -= Math.sign(by) * WORLD_H; const al = bx * ca + by * sa, off = Math.abs(bx * sa - by * ca); if (off > b.R || al < -b.R || al > best + b.R) continue; // a long beam also meets what lies past the wrap
        const c = Math.cos(b.a), s = Math.sin(b.a), jx = bx - SLMID[i] * c, jy = by - SLMID[i] * s, x = -(jx * c + jy * s), y = jx * s - jy * c, t = rayEdge(slOut(e, i), x, y, ca * c + sa * s, sa * c - ca * s, best); if (t >= 0 && t < best) { best = t; hit = 'hull'; e.lit = i; } } }
    if (e.phase === 3) for (const q of e.bank) if (q.jet) { const b = e.b[1], c = Math.cos(b.a), s = Math.sin(b.a), jx = wrapDelta(b.x - ox, WORLD_W), jy = wrapDelta(b.y - oy, WORLD_H), J = SLEEP.chase.jet, y0 = q.s * 226, y1 = q.s * (226 + J.len), t = rayEdge([J.x0, y0, J.x1, y0, J.x1, y1, J.x0, y1], -(jx * c + jy * s), jx * s - jy * c, ca * c + sa * s, sa * c - ca * s, best); if (t > 0 && t < best) { best = t + Math.min(60, best - t); hit = 'hull'; e.lit = -1; } } // the fire swallows it
    if (!hit) return null; if (hit === 'hull') { return { d: best, blocked: true, part: 'hull', ang: 0 }; } e.aim = hit; return { d: best, part: 'cable', ang: 0 };
  },
  lit(e, dt, h) { const b = h.blocked && e.lit >= 0 && slBody(e, e.lit); if (b) b.block = 0.05; if (b && e.phase === 1) slMelt(e, e.lit, dt, h); },
  see(e) { // for the bot: circles down the body, and the bare cables as goals
    const out = [], put = (x, y, vx, vy, q) => out.push(Object.assign({ x: wrapDelta(x - ship.x, WORLD_W), y: wrapDelta(y - ship.y, WORLD_H), vx, vy }, q));
    e.b.forEach((b, i) => { const n = i > 4 ? 2 : 3; for (let k = 0; k < n; k++) { const x = -SLEEP.len[i] * (k + 0.5) / n, p = slOn(b, x, 0); put(p[0], p[1], b.vx, b.vy, { r: slWide(i, x) * 0.95, ram: 1e9, win: 0, lose: 30, hard: true }); } });
    const A = e.att; if (A && A.k === 'lunge') { const b = e.b[0], a = A.s === 'tell' ? A.a : e.h; for (let d = 120; d < A.len; d += 220) put(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 0, 0, { r: SLEEP.lunge.half, ram: 1e9, win: 0, lose: SLEEP.lunge.cost }); }
    if (A && A.k === 'blade' && A.t < SLEEP.blade.tell + SLEEP.blade.go) { const T = slTailAt(e); for (const d of [200, 480]) put(T[0] + Math.cos(T[2]) * d, T[1] + Math.sin(T[2]) * d, 0, 0, { r: d * 0.8, ram: 1e9, win: 0, lose: SLEEP.blade.cost }); }
    if (A && A.k === 'snap' && A.s !== 'end') for (let d = 120; d < A.len; d += 220) put(e.b[0].x + Math.cos(A.a) * d, e.b[0].y + Math.sin(A.a) * d, 0, 0, { r: SLEEP.chase.snap.half, ram: 1e9, win: 0, lose: 45 });
    if (e.phase === 3) for (const q of e.bank) if (q.jet || q.glow > 0.4) for (const x of [-170, -290, -410]) { const p = slOn(e.b[1], x, q.s * 350); put(p[0], p[1], 0, 0, { r: 130, ram: 1e9, win: 0, lose: 12 }); }
    if (e.phase === 4) slBotLast(e, put); else for (const c of slAims(e)) if (c.open) put(c.x + c.nx * 10, c.y + c.ny * 10, c.vx, c.vy, { r: 46, ram: c.knot ? SLEEP.nap.ram : SLEEP.ram, win: 90, lose: 6, goal: 0.6, shoot: true }); return out;
  },
  under(c2, e, x, y, V) { // a cold light in every gap that has opened, under the plates
    if (e.phase === 1) slReefUnder(c2, e, V);
    for (const c of e.c) if (c.lit > 0.03 && !c.cut) { const X = V.nx(c.x), Y = V.ny(c.y); if (Math.abs(X - V.cx) < V.hw + 260 && Math.abs(Y - V.cy) < V.hh + 260) ENV_BG.glow('60,255,160', X + c.nx * 10, Y + c.ny * 10, 460, 0.55 * c.lit); }
    if (e.phase === 3 && e.state === 'swim') slChaseUnder(c2, e, V); if (e.phase === 4) slLastUnder(c2, e, V); if (e.state === 'swim' && e.att && e.att.k !== 'snap') slWarn(c2, e, V);
  },
  model(e, x, y, V) { slModel(e, V); },
  draw(c, e, x, y, V) { slDraw(c, e, V); } };

// ---------- how it looks ----------
function slModel(e, V) {
  if (!sleepMesh) return; const live = e.state === 'swim', seen = (x, y, r) => Math.abs(x - V.cx) < V.hw + r && Math.abs(y - V.cy) < V.hh + r; rockGL.nextModel(); // one slice for the whole body: each piece lies a little higher than the one behind it
  const N = e.nap && e.nap.live ? e.nap : null; if (N) slReefModel(e, V, seen); // the reef first: what lies under it is then not worked out
  slSkin(e); if (e.phase >= 3) slLastModel(e, V, seen);
  { const b = e.b[1], X = V.nx(b.x), Y = V.ny(b.y); if (e.pad && live && seen(X, Y, 800)) { for (const q of e.pad) if ((!N || !slHalf(N, 1, q.s).on) && (!e.bank || !e.bank[q.s < 0 ? 0 : 1].dead)) rockGL.drawPart(sleepMesh[12], V.nx(q.x), V.ny(q.y), 52, 1, q.a, 0, 0, 0, 0, q.block > 0 ? 0.05 : 0); // the paddles, and the louvres under them, which swing open
    if (e.phase === 3 && e.ch.out > 0.3) for (const g of e.g) if (!g.cut && !e.bank[g.s < 0 ? 0 : 1].dead) { const x = SLEEP.chase.gill.x[g.i] + 42, p = slOn(b, x, g.s * (slWide(1, x) - 8)); rockGL.drawPart(sleepMesh[13], V.nx(p[0]), V.ny(p[1]), 30, 1, b.a - g.s * 0.42 * e.ch.out, 0, 0, 0, 0, g.flash > 0 ? 0.6 : 0); } } }
  if (live || e.state === 'ride') for (let n = 1; n <= 6; n++) { if (e.b[n].free || (!slBare(N, n) && !slBare(N, n + 1))) continue; const q = slCore(e, n), X = V.nx(q[0]), Y = V.ny(q[1]); if (seen(X, Y, 200)) rockGL.drawPart(sleepMesh[8], X, Y, -90 - n * 6, q[2] / 100, e.b[n].a, 0, 0, 0, 0, 0); }
  for (let i = 7; i >= 0; i--) { const b = e.b[i], X = V.nx(b.cx), Y = V.ny(b.cy); if (!seen(X, Y, b.R)) continue; const bare = slBare(N, i); if (!bare && !(i === 0 && N.rise > 0)) continue; const last = e.phase === 4 ? slLamp(e, i) : -1;
    const run = 0.5 + 0.5 * Math.sin(simTime * (e.lean > 0 ? 12 : e.phase === 3 ? 9 : 5) + i * 1.25), to = e.turn || (e.lean > 0 ? e.next : 0), low = e.phase === 3 && e.ch.m === 'scream' ? (e.ch.t < 0.9 ? 0 : 1.6) : e.calm > 0 || (e.att && e.att.k !== 'blade') ? 0.12 : e.flinch > 0 ? 0.1 : 1, lamp = s => e.phase === 1 ? slNapLamp(e, i, s) : last >= 0 ? last : (live ? (b.dark[s < 0 ? 0 : 1] ? (hash(Math.floor(simTime * 14), i, s + 3) > 0.93 ? 0.5 : 0) : 0.18 + (to === s ? 1.1 : to ? 0.2 : 0.4) * run * run * low) : 0); // the lamps run toward the head, brighter on the side it turns to, and first of all while it makes up its mind
    if (bare) rockGL.drawPart(sleepMesh[i], X - SLMID[i] * Math.cos(b.a), Y - SLMID[i] * Math.sin(b.a), -i * 7, 1, b.a, 0, slSag(e, i), lamp(-1), lamp(1), b.block > 0 ? 0.03 : 0);
    if (i === 0) { const a = b.a, op = 0.5 * e.mouth, ca = Math.cos(a), sa = Math.sin(a); // the jaws, hinged at the cheeks, and the crown of horns
      if (bare) for (const s of [-1, 1]) { const h = s * op, hx = -170, hy = s * 128, c = Math.cos(h), q = Math.sin(h), x = hx - (hx * c - hy * q), y = hy - (hx * q + hy * c); rockGL.drawPart(sleepMesh[s < 0 ? 10 : 11], X - SLMID[0] * ca + x * ca - y * sa, Y - SLMID[0] * sa + x * sa + y * ca, 1, 1, a + h, 0, 0, 0, 0, 0); }
      if (bare && e.mouth > 0.03) { const F = e.fin, k = e.state === 'wreck' ? 0 : e.state === 'ride' ? 1 : F ? 0 : e.phase === 3 ? 0.35 + 0.006 * e.ch.heat : clamp(e.mouth, 0, 1); rockGL.drawPart(sleepMesh[15], X - SLMID[0] * ca, Y - SLMID[0] * sa, -14, 1, a, 0, 0, F && F.m === 'bite' ? 1 : k, F && F.m !== 'bite' && live ? 0.25 + 0.75 * F.glow : 0, 0); } // the throat: red when it hunts, pale gold at the end
      const up = N ? N.rise : 1; if (up > 0) for (let k = 0; k < 6; k++) { const [px, py] = SLHORNS[k >> 1], y = k % 2 ? py : -py; rockGL.drawPart(sleepMesh[9], X - SLMID[0] * ca + px * ca - y * sa, Y - SLMID[0] * sa + px * sa + y * ca, N && slHalf(N, 0, k % 2 ? 1 : -1).on ? -20 + 116 * up : 26, (0.8 - 0.08 * (k >> 1)) * (0.4 + 0.6 * up), live ? e.horn[k] : a + Math.PI, 0, 0, 0, 0, 0); } } }
  if (N) { rockGL.nextModel(); rockGL.nextModel(); } // the horns stand out of the reef two slices high
  if (e.state === 'ride') { rockGL.nextModel(); rockGL.nextModel(); } // the open spine stands nearly two slices high: the ship goes above that, so that it is seen in there
}
const SLZONES = ['fl', 'fr', 'rl', 'rr', 'gl', 'gr'];
function slWounds(e, i, z) { // what has been done to a zone of a piece, see zones in sleeper-body.js
  const s = z & 1 ? 1 : -1; if (z > 3) { let n = 0; if (i === 1 && e.g) { for (let k = 0; k < 4; k++) if (e.g[(s < 0 ? 0 : 4) + k].cut) n |= 1 << k; if (e.bank[s < 0 ? 0 : 1].dead) n |= 16; } return n; }
  const n = z < 2 ? i - 1 : i; return (n > 0 && n < 4 && e.c[n * 2 - (s < 0 ? 2 : 1)].cut === 1 ? 1 : 0) | (e.b[i].free ? 2 : 0);
}
const slSoon = (e, i, z, n) => { if (z > 3) return n; if (e.phase === 4) return n | 2; const k = z < 2 ? i - 1 : i, c = k > 0 && k < 4 ? e.c[k * 2 - (z & 1 ? 1 : 2)] : null; return c && c.open && !c.cut ? n | 1 : n; }; // what will soon have happened to it: a bare cable will be cut, and once the jaws open everything comes apart
function slSkin(e) { // shows what is new, with a millisecond of painting in each drawing. In between it paints ahead. Everything at once if the beast has not been drawn for a while: a new one may bring the scars of the last one
  const S = SLSKIN, all = !(simTime - e.skin < 0.25) && !(e.nap && e.nap.live); e.skin = simTime; if (!S.SKIN[7]) return;
  for (let i = 0; i < 8; i++) for (let z = 0; z < 6; z++) { const n = slWounds(e, i, z), key = SLZONES[z], s = z & 1 ? 1 : -1; if (!S.SKIN[i].zone[key] || S.SKIN[i].torn[key] === n) continue; if (!S.work(i, key, n, all ? 1e9 : 0.6)) return; if (i < 5) for (let k = 0; k < 7; k++) S.lamp(i, s, k, slDark(e, i, k, s)); S.show(sleepMesh[i], i, key); if (!all) return; }
  for (let i = 0; i < 8; i++) for (let z = 0; z < 4; z++) { const n = slWounds(e, i, z), next = slSoon(e, i, z, n); if (next !== n && S.SKIN[i].zone[SLZONES[z]] && S.SKIN[i].zone[SLZONES[z]].made !== next) { S.work(i, SLZONES[z], next, 0.4); return; } }
}
const slDark = (e, i, k, s) => (i > 0 && i < 4 && k > 4 && e.c[i * 2 - (s < 0 ? 2 : 1)].cut === 1) || (i > 1 && i < 5 && k < 3 && e.c[i * 2 - (s < 0 ? 4 : 3)].cut === 1) || (i === 1 && k > 0 && k < 6 && !!e.g && e.bank[s < 0 ? 0 : 1].dead); // a lamp beside a cut cable or over a wrecked bank: torn out, the side line has a dead stretch there
function slSag(e, i) { // the piece behind a cut joint sags to that side; one that has come off rolls over slowly. Only its look: its place and its outline are the same
  const b = e.b[i]; if (b.free) return 0.24 * (i % 2 ? 1 : -1) * slEase(simTime - b.free, 0, 4); let k = 0; if (i > 1 && i < 5) { if (e.c[i * 2 - 4].cut === 1) k += 1; if (e.c[i * 2 - 3].cut === 1) k -= 1; } return k ? k * (0.085 * Math.min(1, b.hang) + 0.012 * Math.sin(simTime * 1.9 + i)) : 0;
}
function slRope(c, p, wd, col) { // a thick ribbed cable along points
  const line = () => { c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke(); }; c.lineCap = 'butt'; c.setLineDash([]); c.strokeStyle = '#040506'; c.lineWidth = wd; line(); c.strokeStyle = '#1a1f24'; c.lineWidth = wd * 0.8; line(); c.strokeStyle = '#3d464e'; c.setLineDash([4, 7]); line(); c.setLineDash([]); c.strokeStyle = col; c.lineWidth = wd * 0.2; line();
}
function slClamp(c, q, x, y, ax, ay, bx, by, m) { // two steel sleeves slide over the cable from both ends and meet in the middle. What is still green is how much time is left
  c.lineCap = 'butt'; for (const [px, py] of [[ax, ay], [bx, by]]) { const l = Math.hypot(x - px, y - py) || 1, ux = (x - px) / l, uy = (y - py) / l, k = l * m, ex = px + ux * k, ey = py + uy * k; const ln = (w, col, a, b) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(px + ux * a, py + uy * a); c.lineTo(px + ux * b, py + uy * b); c.stroke(); };
    ln(66, '#07090b', -14, k + 3); ln(58, '#4b5158', -12, k); ln(30, '#626a72', -12, k); for (let d = 14; d < k - 6; d += 22) ln(58, 'rgba(10,12,15,0.6)', d, d + 4); if (m < 1) { ln(62, '#ffc46a', Math.max(0, k - 9), k); } }
}
function slShow(e, V, D) { // a place on the back of the body, on the screen
  let i = 0; while (i < 7 && D > SLCUM[i + 1]) i++; const b = e.b[i], l = SLCUM[i] - D, X = V.nx(b.cx), Y = V.ny(b.cy); return [X + (l - SLMID[i]) * Math.cos(b.a), Y + (l - SLMID[i]) * Math.sin(b.a), b.a];
}
function slLine(c, e, V, col, from, to) { // the side line in a colour of its own, from one share of its length to another, tail 0, head 1
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (const [w, a] of [[34, 0.28], [13, 1]]) { c.strokeStyle = 'rgba(' + col + ',' + a + ')'; c.lineWidth = w; c.beginPath();
    for (let i = 0; i < 5; i++) { const b = e.b[i], X = V.nx(b.cx), Y = V.ny(b.cy); if (Math.abs(X - V.cx) > V.hw + b.R || Math.abs(Y - V.cy) > V.hh + b.R) continue; const ca = Math.cos(b.a), sa = Math.sin(b.a); for (let k = 0; k < 7; k++) { const u = 1 - (i * 7 + k) / 34; if (u < from || u > to) continue; const x = slLampX(i, k); for (const s of [-1, 1]) { if (slDark(e, i, k, s)) continue; const y = s * slWide(i, x) * 0.74, l = x - SLMID[i]; c.moveTo(X + (l + 16) * ca - y * sa, Y + (l + 16) * sa + y * ca); c.lineTo(X + (l - 16) * ca - y * sa, Y + (l - 16) * sa + y * ca); } } } c.stroke(); } c.restore();
}
function slWarn(c, e, V) { // the ground plan of an attack, under everything
  const A = e.att; c.save(); c.lineJoin = 'round'; c.lineCap = 'butt';
  if (A.k === 'lunge') { const b = e.b[0], S = SLEEP.lunge, lock = A.t >= S.aim, w = S.half, k = lock ? 1 : slEase(A.t, 0, 0.35), p = 0.5 + 0.5 * Math.sin(simTime * (lock ? 30 : 9)); if (A.s === 'end') { c.restore(); return; } const x0 = A.s === 'go' ? A.run : 0; c.translate(V.nx(b.x), V.ny(b.y)); c.rotate(A.s === 'go' ? e.h : A.a); const L = A.len - x0;
    c.fillStyle = 'rgba(255,70,40,' + (lock ? 0.26 + 0.12 * p : 0.10 * k).toFixed(3) + ')'; c.fillRect(0, -w, L, 2 * w); c.strokeStyle = 'rgba(255,' + (lock ? '110,70' : '176,96') + ',' + (lock ? 0.95 : 0.75 * k).toFixed(3) + ')'; c.lineWidth = lock ? 9 : 5; if (!lock) c.setLineDash([46, 30]); c.beginPath(); c.moveTo(0, -w); c.lineTo(L, -w); c.lineTo(L, w); c.lineTo(0, w); c.stroke(); c.setLineDash([]);
    c.lineWidth = lock ? 18 : 10; c.beginPath(); for (let d = 90 + (simTime * (lock ? 900 : 380)) % 190; d < L - 40; d += 190) { c.moveTo(d - 50, -w * 0.62); c.lineTo(d + 20, 0); c.lineTo(d - 50, w * 0.62); } c.strokeStyle = 'rgba(255,' + (lock ? '130,90,0.65)' : '176,96,0.32)'); c.stroke(); }
  else if (A.k === 'blade') { const T = slTailAt(e), S = SLEEP.blade, k = clamp(A.t / S.tell, 0, 1), go = A.t > S.tell; if (A.t > S.tell + S.go) { c.restore(); return; } c.translate(V.nx(T[0]), V.ny(T[1])); c.rotate(T[2]); if (A.side < 0) c.scale(1, -1); // it sweeps from -half to half
    c.fillStyle = 'rgba(255,90,50,' + (go ? 0.34 : 0.08 + 0.16 * k).toFixed(3) + ')'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, S.r, -S.half, S.half); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,130,80,0.9)'; c.lineWidth = 6; c.stroke();
    c.fillStyle = 'rgba(255,120,70,0.22)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, S.r, -S.half, -S.half + 2 * S.half * k); c.closePath(); c.fill(); c.lineWidth = 11; c.strokeStyle = 'rgba(255,170,110,0.75)'; c.beginPath(); for (const r of [300, 460, 620]) for (let i = 0; i < 4; i++) { const a = -S.half * 0.8 + ((i + (simTime * 1.6) % 1) / 4) * S.half * 1.7, x = Math.cos(a) * r, y = Math.sin(a) * r, tx = -Math.sin(a), ty = Math.cos(a), ux = Math.cos(a), uy = Math.sin(a); c.moveTo(x - tx * 26 - ux * 26, y - ty * 26 - uy * 26); c.lineTo(x, y); c.lineTo(x - tx * 26 + ux * 26, y - ty * 26 + uy * 26); } c.stroke(); } // arrows the way it will go
  else if (A.k === 'shake') { const k = clamp(A.t / SLEEP.shake.tell, 0, 1), hot = A.half ? 0.5 + 0.5 * Math.sin(simTime * 34) : 0, L = SLEEP.shake.len; for (const l of A.lanes) { const [x, y, ux, uy] = slLaneAt(e, l), X = V.nx(x), Y = V.ny(y); if (Math.abs(X - V.cx) > V.hw + L || Math.abs(Y - V.cy) > V.hh + L) continue; c.save(); c.translate(X, Y); c.rotate(Math.atan2(uy, ux));
      c.fillStyle = 'rgba(255,190,90,' + (0.07 + 0.10 * k + 0.12 * hot).toFixed(3) + ')'; c.fillRect(0, -56, L * (0.35 + 0.65 * k), 112); c.strokeStyle = 'rgba(255,200,110,' + (0.4 + 0.5 * k).toFixed(3) + ')'; c.lineWidth = 4; c.beginPath(); for (const s of [-56, 56]) { c.moveTo(0, s); c.lineTo(L * (0.35 + 0.65 * k), s); } c.stroke(); c.lineWidth = 9; c.beginPath(); for (let d = 60 + (simTime * 300) % 130; d < L * (0.35 + 0.65 * k); d += 130) { c.moveTo(d - 24, -26); c.lineTo(d, 0); c.lineTo(d - 24, 26); } c.stroke(); c.restore(); } }
  c.restore();
}
function slSigns(c, e, V) { // over the body: its mood on the side line, the light in the throat, the way to a bare cable, and the green line
  const A = e.att, live = e.state === 'swim'; if (!live) return;
  if (A && A.k === 'lunge' && A.s !== 'end') { const k = clamp(A.t / (SLEEP.lunge.aim + SLEEP.lunge.lock * 0.4), 0, 1); slLine(c, e, V, A.t < SLEEP.lunge.aim ? '255,150,60' : '255,60,30', 0, k); const p = slOn(e.b[0], -40, 0), x = V.nx(p[0]), y = V.ny(p[1]); c.globalCompositeOperation = 'lighter'; glow(c, '255,90,40', x, y, 300 * k, 0.75 * k); c.globalCompositeOperation = 'source-over'; } // it fills from the tail: at the head, it goes
  else if (A && A.k === 'blade') slLine(c, e, V, '255,150,60', 0, 0.25 + 0.1 * Math.sin(simTime * 20)); else if (A && A.k === 'shake') { if (Math.sin(simTime * (A.half ? 60 : 30)) > 0) slLine(c, e, V, '255,190,90', 0, 1); } else if (e.calm > 0) slLine(c, e, V, '120,96,60', 0, 1); else if (e.rage > 0 && e.flinch <= 0) slLine(c, e, V, '255,60,30', 0, 1);
  const W = e.wrong; if (W && W.to && W.to.open) { const D1 = SLCUM[W.to.n + 1], dir = Math.sign(D1 - W.D) || 1, n = Math.max(2, Math.min(9, Math.floor(Math.abs(D1 - W.D) / 95))), f = Math.min(1, W.t / 0.4); c.save(); c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[20, 'rgba(6,14,10,0.75)'], [10, '']]) for (let i = 0; i < n; i++) { const q = slShow(e, V, W.D + (D1 - W.D) * (i + 0.5) / n), b = Math.pow(0.5 + 0.5 * Math.cos((i / 4 - simTime * 2.4) * 6.2832), 2), a = q[2] + (dir > 0 ? Math.PI : 0), ca = Math.cos(a), sa = Math.sin(a); c.lineWidth = w; c.strokeStyle = col || 'rgba(125,255,176,' + ((0.5 + 0.5 * b) * f).toFixed(3) + ')'; c.beginPath(); c.moveTo(q[0] - 22 * ca + 34 * sa, q[1] - 22 * sa - 34 * ca); c.lineTo(q[0] + 14 * ca, q[1] + 14 * sa); c.lineTo(q[0] - 22 * ca - 34 * sa, q[1] - 22 * sa + 34 * ca); c.stroke(); } c.restore(); }
  slGreen(c, e.c);
}
function slGreen(c, list) { // the path line is green when this course and speed will cut
  for (const q of list) if (q.go && q.way && game.state === 'play') { const w = q.way, ox = ship.x - wrapDelta(ship.x - w[0], WORLD_W), oy = ship.y - wrapDelta(ship.y - w[1], WORLD_H); c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [lw, col] of [[13, 'rgba(6,20,12,0.5)'], [6, 'rgba(125,255,176,0.95)']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(ship.x, ship.y); for (let i = 2; i < w.length; i += 2) c.lineTo(ox + w[i] - w[0], oy + w[i + 1] - w[1]); c.stroke(); } c.restore(); }
}
function slHelp(c, e, V) { // the next thing to hit, for a ship that gets nowhere: rings that close on it
  if (!(e.help > simTime) || e.state !== 'swim') return; const q = slAims(e).filter(k => !k.cut && (k.open || k.knot)).sort((a, b) => foeDist(a, ship) - foeDist(b, ship))[0]; if (!q || !foeOnScreen(q, 60)) return; const x = V.nx(q.x), y = V.ny(q.y); c.save(); c.strokeStyle = q.knot ? '#ffc23c' : SLEEP.green; c.lineWidth = 7;
  for (let i = 0; i < 3; i++) { const u = (simTime * 0.7 + i / 3) % 1; c.globalAlpha = 0.85 * Math.sin(u * 3.1416); c.beginPath(); c.arc(x, y, 70 + 190 * (1 - u), 0, 6.2832); c.stroke(); } c.restore();
}
function slDraw(c, e, V) { slHelp(c, e, V);
  if (e.phase === 1) { slReefDraw(c, e, V); return; }
  if (e.phase === 4) slLastDraw(c, e, V); else if (e.phase === 3) { slChaseDraw(c, e, V); if (e.state === 'swim' && e.att && e.att.k !== 'snap') { const A = e.att; if (A.k === 'blade') slLine(c, e, V, '255,220,150', 0, 0.25 + 0.1 * Math.sin(simTime * 20)); else if (Math.sin(simTime * (A.half ? 60 : 30)) > 0) slLine(c, e, V, '255,220,150', 0, 1); } } else slSigns(c, e, V);
  for (const q of e.c) {
    const x = V.nx(q.x), y = V.ny(q.y); if (Math.abs(x - V.cx) > V.hw + 300 || Math.abs(y - V.cy) > V.hh + 300) continue; const ax = x + wrapDelta(q.ax - q.x, WORLD_W), ay = y + wrapDelta(q.ay - q.y, WORLD_H), bx = x + wrapDelta(q.bx - q.x, WORLD_W), by = y + wrapDelta(q.by - q.y, WORLD_H);
    if (q.cut) { if (q.cut === 1 || e.t < 3) { const age = simTime - q.cutT, wild = 0.25 + Math.exp(-age * 0.9), t = simTime * 11; // two loose ends that whip and spit sparks
        for (const [px, py, k] of [[ax, ay, 1], [bx, by, -1]]) { const w = Math.sin(t + k + q.n) * 30 * wild, tx = -q.ny * k * q.s, ty = q.nx * k * q.s, ex = px + tx * 8 + q.nx * (34 + w), ey = py + ty * 8 + q.ny * (34 + w); slRope(c, [px - q.nx * 26, py - q.ny * 26, px + q.nx * 6 + tx * 26, py + q.ny * 6 + ty * 26, ex, ey], 24, 'rgba(150,165,180,0.28)');
          c.globalCompositeOperation = 'lighter'; glow(c, '255,190,110', ex, ey, 60, 0.35 + 0.4 * Math.sin(t * 2.7 + k) ** 2); for (let i = 0; i < 3; i++) { const u = (simTime * 2.1 + hash(q.n, i, 3)) % 1, d = hash(i, Math.floor(simTime * 2.1 + hash(q.n, i, 3)), q.n) * 6.283; c.fillStyle = 'rgba(255,226,176,' + (1 - u).toFixed(2) + ')'; c.fillRect(ex + Math.cos(d) * 80 * u, ey + Math.sin(d) * 80 * u, 5, 5); } c.globalCompositeOperation = 'source-over'; } } continue; }
    if (q.lit < 0.04) continue; const core = slCore(e, q.n), mx = V.nx(core[0]), my = V.ny(core[1]), L = q.lit, p = 0.5 + 0.5 * Math.sin(simTime * 7);
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(mx, my, 10, mx, my, 270); g.addColorStop(0, 'rgba(40,255,150,' + (0.16 * L).toFixed(3) + ')'); g.addColorStop(1, 'rgba(60,255,160,' + (0.62 * L).toFixed(3) + ')'); c.fillStyle = g; c.beginPath(); c.moveTo(mx, my); c.lineTo(ax, ay); c.lineTo(x, y); c.lineTo(bx, by); c.closePath(); c.fill(); // the wedge between the plates
    if (!q.open) { c.globalCompositeOperation = 'source-over'; continue; } glow(c, '70,255,165', x, y, 330, (0.55 + 0.2 * p) * L); c.globalCompositeOperation = 'source-over';
    const m = q.m, sag = m > 0 ? 5 * Math.sin(simTime * 34) * (1 - m) : 0, worn = 1 - q.hp / SLEEP.hp; slRope(c, [ax, ay, x + q.nx * (14 + sag), y + q.ny * (14 + sag), bx, by], 40 - 16 * worn, q.flash > 0 && q.hot < 0.2 ? '#ffffff' : 'rgba(170,255,210,0.8)');
    if (m > 0.01) slClamp(c, q, x, y, ax, ay, bx, by, m);
    if (q.hot > 0.05) { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,' + Math.round(190 + 60 * q.hot) + ',' + Math.round(110 + 140 * q.hot) + ',' + (0.8 * q.hot).toFixed(3) + ')'; c.lineWidth = 16; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(x, y, bx, by); c.stroke(); c.globalCompositeOperation = 'source-over'; } // the laser heats it; white is as fast as it goes
    if (worn > 0.01) { c.strokeStyle = 'rgba(8,11,16,0.8)'; c.lineWidth = 9; c.lineCap = 'butt'; const X = x + q.nx * 64, Y = y + q.ny * 64; c.beginPath(); c.arc(X, Y, 17, 0, 6.2832); c.stroke(); c.strokeStyle = 'rgba(157,255,196,0.95)'; c.lineWidth = 5; c.beginPath(); c.arc(X, Y, 17, -1.5708, -1.5708 + 6.2832 * (1 - worn)); c.stroke(); } // how much of it is left
    if (game.state === 'play') cueMarks(c, x, y, 74, q.go, '226,236,230');
  }
  if (e.state === 'swim' && Math.random() < 0.3) for (const q of e.c) if (q.cut === 1 && Math.random() < 0.3) { const b = e.b[q.n + 1], p = slOn(b, -48 + rnd(-30, 30), q.s * slWide(q.n + 1, -60) * rnd(0.6, 0.95)); particles.push({ x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H), vx: b.vx * 0.4 + q.nx * 50, vy: b.vy * 0.4 + q.ny * 50, age: 0, life: 1.1, color: 'dust', size: rnd(24, 50) }); } // smoke out of every torn corner
}
function slMap(c, mx, my, mw, mh) { // the body as it is bent, with its open joints
  const e = slBeast(); if (!e) return; const nap = e.phase === 1, kx = mw / WORLD_W, ky = mh / WORLD_H; c.save(); c.beginPath(); c.rect(mx, my, mw, mh); c.clip(); c.lineCap = 'round'; c.lineJoin = 'round';
  const b0 = e.b[0]; for (const wx of [-mw, 0, mw]) for (const wy of [-mh, 0, mh]) { let x = b0.x, y = b0.y; const at = (px, py) => [mx + wx + px * kx, my + wy + py * ky];
    for (let i = 0; i < 8; i++) { const b = e.b[i]; x += wrapDelta(b.x - x, WORLD_W); y += wrapDelta(b.y - y, WORLD_H); const l = SLEEP.len[i] - 40, p = at(x, y), q = at(x - Math.cos(b.a) * l, y - Math.sin(b.a) * l); c.strokeStyle = nap ? 'rgba(150,140,128,0.95)' : e.phase === 3 && e.state === 'swim' ? (i === 0 ? '#ff5a34' : 1 - i / 8 < e.ch.heat / 100 ? '#ff9a4a' : 'rgba(168,180,194,0.95)') : i ? 'rgba(168,180,194,' + (e.state === 'swim' ? 0.95 : 0.45) + ')' : '#ffffff'; c.lineWidth = Math.max(1.6, 2 * slWide(i, -SLEEP.len[i] / 2) * kx * 0.85); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } }
  if (nap) for (const k of e.nap.k) if (!k.cut) { c.fillStyle = '#ffc23c'; c.fillRect(mx + k.x * kx + k.nx * 2 - 2, my + k.y * ky + k.ny * 2 - 2, 4, 4); }
  for (const q of nap ? [] : e.phase === 3 ? e.g.filter(g => g.i === 1 && e.ch.m === 'open' && !e.bank[g.s < 0 ? 0 : 1].dead) : e.c) if (q.open || q.gill) { c.fillStyle = SLEEP.green; const z = 3.4 + 1.1 * Math.sin(simTime * 8); c.beginPath(); c.arc(mx + q.x * kx + q.nx * 3, my + q.y * ky + q.ny * 3, z, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(4,20,12,0.8)'; c.lineWidth = 1; c.stroke(); }
  if (e.phase === 4 && e.fin.show > 0.3 && e.state === 'swim') { const h = e.heart, L = SLEEP.heart.lane.len, x = mx + h.x * kx, y = my + h.y * ky; c.strokeStyle = SLEEP.green; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + h.nx * L * kx, y + h.ny * L * ky); c.stroke(); } // the way in
  c.restore();
}
function slPoints() { const out = slPointsAll(), e = slBeast(); if (e && e.help > simTime) for (const q of out) if (q.col === SLEEP.green || q.col === '#ffc23c') q.z = 34 + 8 * Math.sin(simTime * 9); return out; } // larger for a ship that gets nowhere, see slStuck
function slPointsAll() { // arrows at the edge of the screen: green to the nearest bare cable if none is in view, grey to the body if none of it is
  const e = slBeast(); if (!e || e.state !== 'swim') return []; if (e.phase === 1) { const k = e.nap.k.filter(o => !o.cut).sort((a, b) => foeDist(a, ship) - foeDist(b, ship)); return k.length && e.nap.m === 'sleep' && !k.some(o => foeOnScreen(o, 10)) ? [{ x: k[0].x, y: k[0].y, col: '#ffc23c', z: 15 }] : []; } const out = [], open = slAims(e).filter(c => c.open).sort((a, b) => foeDist(a, ship) - foeDist(b, ship));
  const A = e.att, hd = e.b[0]; if (A && (A.k === 'lunge' || A.k === 'snap') && A.s !== 'end' && !foeOnScreen(hd, 40)) out.push({ x: hd.x, y: hd.y, col: '#ff5a34', z: 30 + 5 * Math.sin(simTime * 20) }); // the head, winding up out of sight
  for (const p of pickups) if (p.gift && !foeOnScreen(p, 10)) out.push({ x: p.x, y: p.y, col: PICK[p.type].col, z: 14 });
  if (e.phase === 4) { if (e.fin.show > 0.3 && !(foeOnScreen(e.heart, 30) && slAhead(e))) { const q = slWayIn(e); if (!foeOnScreen(q, 40)) out.push({ x: q.x, y: q.y, col: SLEEP.green, z: 24 + 3 * Math.sin(simTime * 9) }); } }
  else if (open.length && !open.some(c => foeOnScreen(c, 20))) out.push({ x: open[0].x, y: open[0].y, col: SLEEP.green, z: 21 + 3 * Math.sin(simTime * 9) });
  if (e.phase === 3 && e.ch.m === 'run' && !out.some(q => q.x === hd.x) && !foeOnScreen(hd, -40)) out.push({ x: hd.x, y: hd.y, col: '#ff9440', z: 14 + 16 * clamp(1.4 - (e.sd || 1500) / 1200, 0, 1) }); // where the jaws are, larger the nearer they come
  if (!out.length && !(e.phase === 3 && foeOnScreen(hd, -40)) && !e.b.some(b => foeOnScreen({ x: b.cx, y: b.cy }, -60))) { let q = null, d = 1e9; for (const b of e.b) { const l = foeDist({ x: b.cx, y: b.cy }, ship); if (l < d) { d = l; q = b; } } out.push({ x: q.cx, y: q.cy, col: SLEEP.col, z: 20 }); } return out;
}

// ---------- how the chase looks ----------
function slChaseUnder(c, e, V) { // under the rocks: the furnace light out of its throat, the lane of the jaws, the ground under the gills
  const q = e.ch, C = SLEEP.chase, b = e.b[0], X = V.nx(b.x), Y = V.ny(b.y), near = clamp(1.25 - (e.sd || 900) / 1100, 0, 1), hot = q.heat / 100, k = q.m === 'run' ? 0.30 + 0.45 * near + 0.2 * hot : q.m === 'scream' ? slEase(q.t, 0.9, 1.3) : q.m === 'boil' ? 0.9 : q.m === 'open' ? 0.25 : 0.12, f = 0.9 + 0.1 * Math.sin(simTime * 37) * Math.sin(simTime * 23);
  if (Math.abs(X - V.cx) < V.hw + 1500 && Math.abs(Y - V.cy) < V.hh + 1500) { const L = 1250 * (0.6 + 0.4 * hot); c.save(); c.translate(X, Y); c.rotate(b.a); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, k * f); c.drawImage(slGlowShape('cone'), -60, -470, L + 60, 940); c.globalAlpha = 1; c.restore(); } // it falls past the ship and grows brighter as the head gains on it
  const A = e.att; if (A && A.k === 'snap' && A.s !== 'end') { const lock = !!A.lock, w = C.snap.half, x = lock ? wrapDelta(A.x - b.x, WORLD_W) + X : X, y = lock ? wrapDelta(A.y - b.y, WORLD_H) + Y : Y, from = lock ? Math.max(0, (X - x) * Math.cos(A.a) + (Y - y) * Math.sin(A.a)) : 0, p = 0.5 + 0.5 * Math.sin(simTime * (lock ? 30 : 9)), a = lock ? 1 : slEase(A.t, 0, 0.25); c.save(); c.translate(x, y); c.rotate(A.a); const L = A.len; // the lane: it points where the head points, then it stands still
    c.fillStyle = 'rgba(255,70,40,' + (lock ? 0.26 + 0.12 * p : 0.12 * a).toFixed(3) + ')'; c.fillRect(from, -w, L - from, 2 * w); c.strokeStyle = 'rgba(255,' + (lock ? '110,70' : '176,96') + ',' + (lock ? 0.95 : 0.8 * a).toFixed(3) + ')'; c.lineWidth = lock ? 9 : 6; if (!lock) c.setLineDash([46, 30]); c.beginPath(); c.moveTo(from, -w); c.lineTo(L, -w); c.lineTo(L, w); c.lineTo(from, w); c.stroke(); c.setLineDash([]);
    c.lineWidth = lock ? 18 : 10; c.beginPath(); for (let d = 90 + (simTime * (lock ? 900 : 380)) % 190; d < L - 40; d += 190) if (d > from) { c.moveTo(d - 50, -w * 0.62); c.lineTo(d + 20, 0); c.lineTo(d - 50, w * 0.62); } c.strokeStyle = 'rgba(255,' + (lock ? '130,90,0.65)' : '176,96,0.36)'); c.stroke(); c.restore(); }
  const s = e.b[1], SX = V.nx(s.x), SY = V.ny(s.y); if (q.m !== 'open' || Math.abs(SX - V.cx) > V.hw + 900 || Math.abs(SY - V.cy) > V.hh + 900) return; c.save(); c.translate(SX, SY); c.rotate(s.a);
  for (const o of e.bank) { if (o.dead) continue; const J = C.jet, y0 = o.s * 226, y1 = o.s * (226 + J.len), w = J.x0 - J.x1; if (o.glow > 0 || o.jet) { c.fillStyle = 'rgba(255,' + (o.jet ? '110,40,0.30)' : '150,60,' + (0.08 + 0.16 * o.glow).toFixed(3) + ')'); c.fillRect(J.x1, Math.min(y0, y1), w, J.len); c.fillStyle = 'rgba(255,130,50,0.30)'; const h = J.len * o.glow; if (!o.jet) c.fillRect(J.x1, o.s > 0 ? y0 : y0 - h, w, h); c.strokeStyle = 'rgba(255,150,80,0.9)'; c.lineWidth = 6; c.strokeRect(J.x1, Math.min(y0, y1), w, J.len); } // where the fire will be: it fills outward for a second
    else ENV_BG.glow('60,255,160', (J.x0 + J.x1) / 2, o.s * 250, 640, 0.5); }
  c.restore();
}
const SLSHAPES = {}, SLSLOT = { gill: [40, 255, 150], hot: [255, 140, 48], ember: [255, 84, 24, 1] };
function slGlowShape(k) { // soft light, worked out once: the slot of a gill (SLSLOT: its colour, and whether it is broken), the cone from the throat, red or, at the end, pale gold ('heart'), and a tongue of fire. Both run along +x
  if (SLSHAPES[k]) return SLSHAPES[k]; const slot = SLSLOT[k], w = slot ? 200 : 256, h = slot ? 152 : 128, q = SLSHAPES[k] = document.createElement('canvas'); q.width = w; q.height = h; const g = q.getContext('2d'), im = g.createImageData(w, h); if (!im || !im.data) return q;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = (y + 0.5 - h / 2) / (h / 2), i = (y * w + x) * 4; let a, r, gr, b; if (slot) { const X = x / 2 - 50, Y = y / 2 - 38, d = Math.max(Math.abs(X) - 37, Math.abs(Y) - 25), fin = Math.abs(((X / 12.6) % 1 + 1) % 1 - 0.5) * 2, n = slNoise(X / 11, Y / 9, 5) + 0.5 * slNoise(X / 4, Y / 4, 6); a = d > 0 ? 0.4 * Math.exp(-d * 0.28) : slot[3] ? clamp(0.30 + 1.5 * n, 0, 1) * (1 - 0.6 * slEase(fin, 0.4, 0.8)) * clamp(0.3 - d * 0.06, 0, 1) : 1 - 0.75 * slEase(fin, 0.5, 0.75); const t = d > 0 ? 0 : slot[3] ? clamp(1.7 * n - 0.15, 0, 0.8) : 0.4 * (1 - Math.abs(Y) / 25); r = slot[0] + (255 - slot[0]) * t; gr = slot[1] + (255 - slot[1]) * t * 0.8; b = slot[2] + (255 - slot[2]) * t * 0.5; } else if (k !== 'fire') { const z = v / (0.17 + 0.68 * u); a = 0.95 * Math.exp(-3.1 * z * z) * Math.pow(1 - u, 1.7) * Math.min(1, u * 14); const t = Math.max(0, 1 - u * 4) * Math.exp(-6 * z * z); r = 255; gr = 96 + 100 * t; b = 38 + 90 * t; if (k === 'heart') { gr = 206 + 40 * t; b = 132 + 90 * t; } }
    else { const z = v / (0.12 + 0.88 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), 0.8) * (1 - 0.55 * u)), t = Math.exp(-3.6 * z * z) * (1 - u * 0.75); a = Math.exp(-2.4 * z * z) * Math.min(1, u * 12) * Math.pow(1 - u, 0.55); r = 255; gr = 70 + 185 * Math.pow(t, 1.3); b = 20 + 200 * Math.pow(t, 3.2); }
    im.data[i] = r; im.data[i + 1] = gr; im.data[i + 2] = b; im.data[i + 3] = 255 * a; }
  g.putImageData(im, 0, 0); return q;
}
function slFlame(c, x, y, a, len, w, k) { // one tongue of fire, flickering
  const l = len * (0.92 + 0.10 * Math.sin(simTime * 47 + k * 9) + 0.08 * Math.sin(simTime * 83 + k * 5)), z = 1 + 0.18 * Math.sin(simTime * 61 + k * 7); c.save(); c.translate(x, y); c.rotate(a + 0.05 * Math.sin(simTime * 29 + k * 3)); c.drawImage(slGlowShape('fire'), -8, -w * z, l, 2 * w * z); c.globalAlpha = 0.6; c.drawImage(slGlowShape('fire'), -8, -w * 0.55, l * 0.7, 1.1 * w); c.restore();
}
function slArc(c, e) { // the same gauge at the ship, for eyes that are busy there: how hot it is, and once it stands still how long the gills stay open
  const q = e.ch; if (game.state !== 'play' || e.calm > 0 || q.m === 'scream' || q.m === 'shut' || q.m === 'hurt') return; const open = q.m === 'open', n = 14, r = 66, a0 = -2.62, step = 2.1 / n, k = open ? clamp(q.left / q.all, 0, 1) : q.heat / 100, p = 0.5 + 0.5 * Math.sin(simTime * 16), hot = !open && k > 0.8; c.save(); c.translate(ship.x, ship.y); c.lineCap = 'butt';
  c.strokeStyle = 'rgba(8,11,16,0.7)'; c.lineWidth = 15; c.beginPath(); c.arc(0, 0, r, a0 - 0.05, a0 + 2.15); c.stroke(); c.lineWidth = 9; for (let i = 0; i < n; i++) { const f = clamp(k * n - i, 0, 1), a = a0 + i * step + 0.02, b = a0 + (i + 1) * step - 0.02; c.strokeStyle = open ? 'rgba(125,255,176,0.2)' : 'rgba(255,170,110,0.2)'; c.beginPath(); c.arc(0, 0, r, a, b); c.stroke(); if (f > 0) { c.strokeStyle = open ? (k < 0.3 && p > 0.5 ? '#ffffff' : '#7dffb0') : q.m === 'boil' ? (p > 0.5 ? '#ffffff' : '#ff6a36') : i < n * 0.4 ? '#ffc466' : i < n * 0.75 ? '#ff9440' : '#ff4a2e'; c.beginPath(); c.arc(0, 0, r, a, a + (b - a) * f); c.stroke(); } }
  c.fillStyle = open ? '#7dffb0' : hot ? '#ff6a36' : '#ffb054'; c.font = '700 17px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,11,16,0.8)'; const t = open ? tr('say.gills') : q.m === 'boil' ? tr('say.boils') : tr('cue.heat'), ls = t.split('\n'); ls.forEach((l, i) => { const y = -86 - (ls.length - 1 - i) * 19; c.strokeText(l, 0, y); c.fillText(l, 0, y); }); c.restore(); // a text may have two lines: the last one stands where one line stood
}
function slChaseDraw(c, e, V) { // over the body
  const q = e.ch, live = e.state === 'swim', b = e.b[1], X = V.nx(b.x), Y = V.ny(b.y), seen = Math.abs(X - V.cx) < V.hw + 900 && Math.abs(Y - V.cy) < V.hh + 900, ca = Math.cos(b.a), sa = Math.sin(b.a), at = (x, y) => [X + x * ca - y * sa, Y + x * sa + y * ca];
  if (live && e.phase === 3) { const A = e.att, p = 0.5 + 0.5 * Math.sin(simTime * 20), k = q.heat / 100; // its side line is the gauge: orange from the tail to the head
    if (q.m === 'scream') { if (q.t > 0.9) slLine(c, e, V, p > 0.5 ? '255,240,220' : '255,70,30', 0, slEase(q.t, 0.9, 1.5)); } else if (e.calm > 0) slLine(c, e, V, '120,96,60', 0, 1); else if (q.m === 'boil') slLine(c, e, V, p > 0.5 ? '255,250,235' : '255,110,40', 0, 1); else if (k > 0.01) slLine(c, e, V, q.m === 'open' ? '255,190,110' : k > 0.8 && p > 0.6 ? '255,120,60' : '255,' + Math.round(165 - 85 * k) + ',50', 0, k);
    const h = slOn(e.b[0], -40, 0), hx = V.nx(h[0]), hy = V.ny(h[1]), g = q.m === 'scream' ? slEase(q.t, 0.9, 1.2) : A && A.k === 'snap' ? 1 : 0.35 + 0.3 * k; if (Math.abs(hx - V.cx) < V.hw + 300 && Math.abs(hy - V.cy) < V.hh + 300) { c.globalCompositeOperation = 'lighter'; glow(c, '255,90,40', hx, hy, 230 + 230 * g, 0.75 * g); if (A && A.k === 'snap' && A.lock) glow(c, '255,220,170', hx, hy, 210, 0.8); c.globalCompositeOperation = 'source-over'; } }
  if (seen) { c.lineCap = 'round';
    for (const o of e.bank) { const f = live ? (q.m === 'open' ? 1 : 0) : 0; if (!o.dead && !f) continue;
      for (const g of e.g) { if (g.s !== o.s) continue; const gx = SLEEP.chase.gill.x[g.i], y = o.s * (slWide(1, gx) - 26), m = at(gx, y), w = SLEEP.chase.gill.len; c.save(); c.translate(m[0], m[1]); c.rotate(b.a); c.globalCompositeOperation = 'lighter'; // light out of the slot behind the louvre, past its fins: green to strike, orange before it blows, embers when it is broken
          const fl = 0.75 + 0.25 * Math.sin(simTime * 31 + g.i * 2), lit = (k, a) => { if (a > 0.01) { c.globalAlpha = Math.min(1, a); c.drawImage(slGlowShape(k), -w / 2 - 8, -38, w + 16, 76); } }; if (g.cut) lit('ember', (o.dead ? 0.95 : 0.6) * fl * (e.gone ? Math.max(0.12, 1 - (e.t - SLEEP.die.last) * 1.5) : 1)); else if (o.jet) { lit('hot', 1); lit('hot', 0.5); } else { lit('gill', (0.8 + 0.2 * Math.sin(simTime * 7)) * (1 - o.glow)); lit('hot', o.glow); } c.restore(); }
      if (o.dead && live) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const m = at(SLEEP.chase.gill.x[i], o.s * 215); slFlame(c, m[0], m[1], b.a + Math.PI - o.s * (Math.PI - 2.2) * (e.v > 200 ? 0.35 : 1), (90 + 30 * (i % 2)) * (e.phase === 4 ? Math.max(0.4, 1 - e.fin.t / 3) : 1), 26, i + 10 * o.s); } const m = at(-290, o.s * 210); glow(c, '255,110,40', m[0], m[1], 420, 0.5 + 0.12 * Math.sin(simTime * 19)); c.globalCompositeOperation = 'source-over'; if (Math.random() < 0.35) particles.push({ x: mod(m[0], WORLD_W), y: mod(m[1], WORLD_H), vx: b.vx * 0.25 + rnd(-40, 40), vy: b.vy * 0.25 + rnd(-40, 40), age: 0, life: 1.8, color: 'dust', size: rnd(36, 78) }); }
      if (o.jet) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const gx = SLEEP.chase.gill.x[i], m = at(gx, o.s * (slWide(1, gx) - 6)); slFlame(c, m[0], m[1], b.a + o.s * Math.PI / 2, SLEEP.chase.jet.len, 52, i); } const m = at(-290, o.s * 330); glow(c, '255,140,60', m[0], m[1], 760, 0.55); c.globalCompositeOperation = 'source-over'; } }
    let mark = null, md = 1e9; if (e.phase === 3) for (const g of e.g) { if (!g.open) continue; const d = foeDist(g, ship); if (d < md) { md = d; mark = g; } }
    for (const g of e.g) { if (!g.open) continue; const x = V.nx(g.x), y = V.ny(g.y), worn = 1 - g.hp / SLEEP.chase.gill.hp, l = [x + wrapDelta(g.ax - g.x, WORLD_W), y + wrapDelta(g.ay - g.y, WORLD_H), x + wrapDelta(g.bx - g.x, WORLD_W), y + wrapDelta(g.by - g.y, WORLD_H)]; c.globalCompositeOperation = 'lighter'; glow(c, '70,255,165', x, y, 170, 0.55); if (g.hot > 0.05 || g.flash > 0) { c.strokeStyle = g.flash > 0 && g.hot < 0.2 ? '#ffffff' : 'rgba(255,' + Math.round(190 + 60 * g.hot) + ',' + Math.round(110 + 140 * g.hot) + ',' + (0.9 * g.hot).toFixed(3) + ')'; c.lineWidth = 15; c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); } c.globalCompositeOperation = 'source-over';
      if (worn > 0.01) { const px = x + g.nx * 52, py = y + g.ny * 52; c.strokeStyle = 'rgba(8,11,16,0.8)'; c.lineWidth = 9; c.beginPath(); c.arc(px, py, 17, 0, 6.2832); c.stroke(); c.strokeStyle = 'rgba(157,255,196,0.95)'; c.lineWidth = 5; c.beginPath(); c.arc(px, py, 17, -1.5708, -1.5708 + 6.2832 * (1 - worn)); c.stroke(); }
      if (game.state === 'play' && (g === mark || g.go)) cueMarks(c, x, y, 52, g.go, '226,236,230'); } }
  if (live && e.phase === 3) { slGreen(c, e.g); slArc(c, e); }
}

// ---------- how the last ram looks ----------
function slLamp(e, i) { // the side line: it goes out, stretch by stretch from the tail, and stays dark. In the ride it lights up around the ship, and dies with the piece
  const F = e.fin, b = e.b[i]; if (b.free) { const t = simTime - b.free; return Math.max(0, 1 - t / 1.4) * (Math.sin(t * 40 + i) > -0.2 ? 0.8 : 0); }
  if (F.m === 'ride') return clamp(1.2 - Math.abs(F.D - SLCUM[i] - SLEEP.len[i] / 2) / 500, 0, 1); if (F.m === 'fall' && !(F.opens > 0) && F.t < 1) return F.t < (8 - i) * 0.11 ? (Math.sin(F.t * 90 + i * 2) > 0 ? 0.6 : 0.1) : 0; return i === 0 ? 0.12 * F.glow : 0;
}
function slLastModel(e, V, seen) { // the paddle that has dropped off, and the hollow spine round the ship, opened to the eye
  if (e.lost) { const q = e.lost; if (seen(V.nx(q.x), V.ny(q.y), 500)) rockGL.drawPart(sleepMesh[12], V.nx(q.x), V.ny(q.y), -120, 1, q.a, 0, 0.35 * q.t, 0, 0, 0); } if (e.state !== 'ride' || !sleepMesh[14]) return; const F = e.fin;
  for (let i = 0; i < 8; i++) { const b = e.b[i]; if (b.free) continue; const L = SLEEP.len[i]; for (let x = 0; x < L - 20;) { const w = slWide(i, -x - 40), z = clamp(w * 0.46, 24, 88) / 94, n = 104 * z, D = SLCUM[i] + x + n / 2, d = D - F.D; if (d > -230 && d < 1050) { const p = slOn(b, -x - n / 2, 0), X = V.nx(mod(p[0], WORLD_W)), Y = V.ny(mod(p[1], WORLD_H)), on = clamp(1 - d / 900, 0.08, 1); if (seen(X, Y, 120)) rockGL.drawPart(sleepMesh[14], X, Y, Math.min(58, w * 0.42) + 14 - i * 7, z, b.a, 0, 0, on, 0.25 + 0.75 * Math.exp(-Math.abs(d) / 130), 0); } x += n; } }
}
function slLastUnder(c, e, V) { // on the ground: the lane, the light out of the throat, and the speed it takes written at the start
  const F = e.fin, H = SLEEP.heart, k = e.heart, b = e.b[0]; if (e.state !== 'swim' || F.show < 0.02) return; const X = V.nx(b.x), Y = V.ny(b.y); if (Math.abs(X - V.cx) > V.hw + 1700 || Math.abs(Y - V.cy) > V.hh + 1700) return;
  const L = H.lane.len, w = H.lane.half, a = F.show, fast = Math.hypot(ship.vx - k.vx, ship.vy - k.vy) + ramEase() >= k.need && slAhead(e), rgb = k.go ? '125,255,176' : fast ? '190,255,205' : '255,226,170', ca = Math.cos(b.a), sa = Math.sin(b.a), p = 0.5 + 0.5 * F.glow;
  c.save(); c.translate(X, Y); c.rotate(b.a); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a * (0.5 + 0.5 * F.glow)); c.drawImage(slGlowShape('heart'), -70, -300, 1050, 600); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(' + rgb + ',' + ((k.go ? 0.24 : 0.09) * a).toFixed(3) + ')'; c.fillRect(30, -w, L - 30, 2 * w); c.strokeStyle = 'rgba(' + rgb + ',' + ((k.go ? 0.95 : 0.7) * a).toFixed(3) + ')'; c.lineWidth = k.go ? 9 : 6; c.lineJoin = 'round'; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(40, s * w); c.lineTo(L, s * w); c.lineTo(L + 230, s * (w + 170)); } c.stroke(); // it opens like a funnel at the far end
  c.lineWidth = k.go ? 17 : 11; c.lineCap = 'round'; const go = k.go ? 900 : 330, gap = 150; c.beginPath(); for (let d = L + 120 - (simTime * go) % gap; d > 90; d -= gap) { const q = w * (d > L ? 0.62 + (d - L) / 230 : 0.62); c.moveTo(d + 34, -q); c.lineTo(d - 20, 0); c.lineTo(d + 34, q); } c.strokeStyle = 'rgba(' + rgb + ',' + ((k.go ? 0.75 : 0.34) * a).toFixed(3) + ')'; c.stroke(); c.restore(); // chevrons that run in
  const tx = X + ca * (L + 150), ty = Y + sa * (L + 150); c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 104px system-ui, sans-serif'; c.lineWidth = 14; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,11,16,0.85)'; c.strokeText(slNeed(e), tx, ty); c.fillStyle = 'rgba(' + rgb + ',0.95)'; c.fillText(slNeed(e), tx, ty); c.restore();
}
function slSpeedArc(c, e) { // at the ship: how fast it is, with the mark it has to pass. Under the ship, where the noise and heat arcs never are
  const F = e.fin, k = e.heart; if (game.state !== 'play' || !(F.m === 'open' || F.m === 'cough') || F.show < 0.3) return; const v = Math.round(Math.hypot(ship.vx - k.vx, ship.vy - k.vy)), need = slNeed(e), ok = v >= need, ahead = slAhead(e), full = need * 1.25;
  cueArc(c, ship.x, ship.y, { low: true, k: v / full, mark: need / full, rgb: ok ? '125,255,176' : '255,190,110', lit: ok ? SLEEP.green : undefined, tint: ok && k.go ? SLEEP.green : '#ffe0a8', word: k.go ? tr('say.ram') : ahead && !ok && v > 250 ? tr('say.faster') : tr('say.flyin'), sub: tr('cue.half.sub', { n: v, need }) });
}
function slLastDraw(c, e, V) { // over the body
  const F = e.fin, k = e.heart, h = e.b[0], X = V.nx(k.x), Y = V.ny(k.y), near = Math.abs(X - V.cx) < V.hw + 500 && Math.abs(Y - V.cy) < V.hh + 500, onS = (x, y, r) => Math.abs(x - V.cx) < V.hw + r && Math.abs(y - V.cy) < V.hh + r;
  slChaseDraw(c, e, V); if (e.state === 'swim') { slSigns(c, e, V);
    if (F.show > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const on = F.show * (0.25 + 0.55 * F.glow); for (const [w, q] of [[30, 0.25], [8, 0.9]]) { c.strokeStyle = 'rgba(255,214,150,' + (on * q).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); for (let i = 0; i < 8; i++) { const b = e.b[i], x = V.nx(b.cx), y = V.ny(b.cy); if (!onS(x, y, b.R)) continue; const ca = Math.cos(b.a), sa = Math.sin(b.a), r = SLEEP.len[i] / 2 - 30; for (let u = -r; u < r - 40; u += 90) { c.moveTo(x + u * ca, y + u * sa); c.lineTo(x + (u + 46) * ca, y + (u + 46) * sa); } } c.stroke(); } c.restore(); } // one broken line of light down the whole spine: that is where it goes
    if (near) { const g = F.m === 'open' || F.m === 'cough' ? 0.55 + 0.45 * F.glow : F.m === 'fall' ? 0.7 * F.glow : 0.15, p = slOn(h, -78, 0), x = V.nx(mod(p[0], WORLD_W)), y = V.ny(mod(p[1], WORLD_H)); c.globalCompositeOperation = 'lighter'; glow(c, '255,190,110', x, y, 430 * (0.8 + 0.3 * g), 0.8 * g); glow(c, '255,246,220', x, y, 170, 0.95 * g); if (k.hot > 0.05 || k.flash > 0) glow(c, '255,255,255', X, Y, 200, Math.max(k.hot, k.flash > 0 ? 0.6 : 0)); c.globalCompositeOperation = 'source-over';
      if (k.open && game.state === 'play') { cueMarks(c, X, Y, 108, k.go, '255,226,170'); const u = clamp(F.left / SLEEP.heart.open, 0, 1); c.lineWidth = 12; c.strokeStyle = 'rgba(8,11,16,0.6)'; c.beginPath(); c.arc(X, Y, 172, 0, 6.2832); c.stroke(); c.lineWidth = 6; c.strokeStyle = u < 0.3 && Math.sin(simTime * 20) > 0 ? '#ffffff' : 'rgba(255,214,140,0.95)'; c.beginPath(); c.arc(X, Y, 172, -1.5708, -1.5708 + 6.2832 * u); c.stroke(); } } // the ring: how long the jaws stay open
    slGreen(c, [k]); slSpeedArc(c, e); }
  else if (e.state === 'ride') { const a = F.a === undefined ? ship.a : F.a, ca = Math.cos(a), sa = Math.sin(a), sx = ship.x, sy = ship.y; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, '255,170,80', sx - ca * 190, sy - sa * 190, 420, 0.6);
    for (let i = 0; i < 3; i++) slFlame(c, sx - ca * 78 + sa * (i - 1) * 34, sy - sa * 78 - ca * (i - 1) * 34, a + Math.PI + (i - 1) * 0.12, 420 + 90 * (i === 1 ? 1 : 0), 62, i);
    c.strokeStyle = 'rgba(255,220,160,0.75)'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 16; i++) { const u = (hash(i, 7, 3) + simTime * (2.4 + hash(i, 2, 9))) % 1, off = (hash(i, 5, 1) - 0.5) * 150, x = 620 - 900 * u, l = 90 + 70 * hash(i, 1, 1); if (Math.abs(off) < 34 && x > -60 && x - l < 60) continue; c.moveTo(sx + x * ca - off * sa, sy + x * sa + off * ca); c.lineTo(sx + (x - l) * ca - off * sa, sy + (x - l) * sa + off * ca); } c.stroke(); c.restore(); } // sparks that stream past
  for (let i = 0; i < 8; i++) { const b = e.b[i]; if (!b.free) continue; const t = simTime - b.free, f = b.out ? 0.25 : 1; for (const [q, w] of [[-0.06, 1], [-0.96, 0.8]]) { const p = slOn(b, SLEEP.len[i] * q, 0), x = V.nx(mod(p[0], WORLD_W)), y = V.ny(mod(p[1], WORLD_H)), r = slWide(i, SLEEP.len[i] * q); if (!onS(x, y, 300)) continue; c.globalCompositeOperation = 'lighter'; glow(c, '255,120,45', x, y, r * 2.6, (0.35 + 0.65 * Math.exp(-t * 1.6)) * w * f * (0.85 + 0.15 * Math.sin(simTime * 23 + i * 3 + q))); if (t < 2.6 && !b.out) slFlame(c, x, y, b.a + (q > -0.5 ? 0 : Math.PI), r * 2.4, r * 0.7, i + 3 * w); c.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.05) particles.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: b.vx * 0.5 + rnd(-40, 40), vy: b.vy * 0.5 + rnd(-40, 40), age: 0, life: 1.7, color: 'dust', size: rnd(40, 90) }); } } // both broken ends of every loose piece burn, then smoke
}

// ---------- the old reef, phase 1 ----------
// It lies asleep under a reef that has grown on it, as long as itself. Nothing says so: the wave is called "The Old Reef" (sleepNames) until it wakes. The crust peels as
// in the wave of the Reef, and four golden knots sit where the pieces meet. Now and then the whole reef swells, and splits along its back: it breathes. While it does, the knots sit
// loose and a slower ram takes one. Every knot takes a stretch of the reef with it, and there is steel under it. With the last one it wakes.
//   e.nap     m: 'sleep' | 'hush' silence | 'shake' cracks run up to the head and the lanes of the rocks show | 'roar' the crust breaks off | 'done' phase 2 has begun, the last pieces still fall
//             amp: how far it swells now, more with every knot that is gone. t: time in it, s: time since the phase began, u: where in a breath it is, 0 to 1 (below 0: before the first), w[0..7]: how far each piece is swollen, lit: how bright the crust is, live: something of the reef is left to draw
//             k[0..3] the knots, with the fields of a cable. wide: loose, a slow ram will do, for left seconds more. sh: the stretches of reef, left and right half of each big piece: on, off (when it broke loose), due
//             seg: the crust, a stretch every S.step along both edges, out[0..7]: the outline of each piece as it is now, which is what is solid. rise: how far the horns are out
const slNapOn = () => { const e = slBeast(); return e && e.phase === 1 ? e : null; }, slBroken = e => { let n = 0; for (const k of e.nap.k) if (k.cut) n++; return n; };
function slNext() { // the phase the next beast begins in: the one the lost ship was in, never back to sleep once it has stirred, or what the address asks for
  const o = game.run && game.run.sleep; return o && o.wave === game.wave && game.deaths > o.deaths && o.e ? (o.e.phase === 1 && o.e.nap.m !== 'sleep' ? 2 : o.e.phase) : SLPHASE;
}
const slAsleep = () => { const e = slBeast(); return e ? e.phase === 1 : slNext() === 1; };
function sleepNames(T) { // until it wakes, the wave has another name and another line
  for (const f of ['name', 'line']) { const was = Object.getOwnPropertyDescriptor(T, f).get; Object.defineProperty(T, f, { enumerable: true, configurable: true, get: () => slAsleep() ? tr(f === 'name' ? 'wave.oldreef.name' : 'wave.oldreef.line') : was() }); }
}
const slNoise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), q = v => v * v * (3 - 2 * v), u = q(x - i), v = q(y - j), a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v - 0.5; };
let slReefT = null;
function slReefW(s, D) { // half the width of the reef along the body: it bridges the notches between the pieces, so that nothing of them shows
  if (!slReefT) slReefT = [-1, 1].map(side => { const T = []; for (let D = -60; D <= 3560; D += 15) { let w = 0; for (let d = -75; d <= 75; d += 25) w = Math.max(w, slWideAt(clamp(D + d, 1, SLBODY - 1))); const k = clamp(w / 150, 0.4, 1); w = (w + 20 + (34 * slNoise(D / 210, 3, 41 + side) + 26 * slNoise(D / 82, 7, 43 + side) + 13 * slNoise(D / 33, 9, 47 + side)) * k) * Math.sqrt(clamp((D + 58) / 150, 0.12, 1)) * Math.sqrt(clamp((3548 - D) / 110, 0.1, 1)); T.push(w); } return T; });
  const T = slReefT[s < 0 ? 0 : 1], q = clamp((D + 60) / 15, 0, T.length - 1.001), i = Math.floor(q); return T[i] + (T[i + 1] - T[i]) * (q - i);
}
const slReefX = i => { const P = SLEEP.prof[i]; return [i ? P[0][0] + 14 : 46, P[P.length - 1][0] - (i < 7 ? 16 : 20)]; }; // from where to where the reef of a piece reaches: a little over the next one
function slReefMesh(i, s) { // the rock on one half of a piece, or on the whole of a thin one (s: 0). Only its face is there: nobody sees it from below
  const U = 130, [x0, x1] = slReefX(i), nx = Math.ceil((x0 - x1) / 12), ny = s ? 21 : 18, pos = [], nor = [], col = [], gloss = [], faces = [], y0 = [], n = nx + 1, m = ny + 1;
  for (let a = 0; a < n; a++) { const at = x0 + (x1 - x0) * a / nx, end = a < 5 ? 1 - a / 5 : a > nx - 5 ? (nx - a) / 5 - 1 : 0; // both ends are ragged: they reach out under or over the next one, never less than they have to
    for (let b = 0; b < m; b++) { const x = at + (end > 0 && !i ? 0 : end) * (34 * (0.5 + slNoise(b / 2.3, i, 63 + (s || 0))) + 16 * (0.5 + slNoise(b, i, 66 + (s || 0)))), D = SLCUM[i] - x, mid = 20 * slNoise(D / 70, 2, 61) + 11 * slNoise(D / 21, 5, 62), wl = slReefW(-1, D), wr = slReefW(1, D); let t = b / ny, y; if (s) y = s * (s * mid + ((s < 0 ? wl : wr) - s * mid) * (1 - Math.pow(1 - t, 1.5))); else { t = t * 2 - 1; const q = Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.5)); y = q * (q < 0 ? wl : wr); }
      const w = y < 0 ? wl : wr, e = Math.min(1, Math.abs(y) / w), dome = 1 - Math.pow(e, 5), warp = slNoise(D / 120, y / 120, 71), ledge = slNoise(D / 170 + warp, y / 62 + warp, 72) * 5, st = Math.floor(ledge) + Math.min(1, (ledge - Math.floor(ledge)) * 3), cleft = Math.max(0, 1 - Math.abs(slNoise(D / 175 + 3, y / 145 + warp, 73)) * 11), rough = slNoise(D / 31, y / 31, 74) + 0.55 * slNoise(D / 13, y / 13, 75);
      let z = -44 + dome * (76 + 30 * slNoise(D / 140, y / 140, 76) + 8 * st - 14 * cleft + 9 * rough); if (e < 0.8) z = Math.max(z, 18); if (s) z -= 12 * Math.exp(-Math.abs(y - mid) / 9);
      const rim = clamp((e - 0.5) / 0.42, 0, 1), vein = clamp((0.10 - Math.abs(slNoise(D / 64 + warp, y / 64 + 2 * warp, 77))) * 13, 0, 1) * (0.12 + 0.88 * rim), tone = clamp(0.5 + 0.8 * rough + 0.11 * st + 0.5 * slNoise(D / 90, y / 90, 78), 0, 1), dark = (0.55 + 0.7 * tone) * (1 - 0.6 * cleft), old = clamp(slNoise(D / 260, y / 190, 79) * 2.4 + 0.3, 0, 1);
      pos.push(x / U, y / U, z / U); nor.push(0, 0, 0); const C = [0.215 - 0.035 * old, 0.205 - 0.015 * old, 0.19 + 0.045 * old], O = [0.08, 0.46, 0.40]; for (let q = 0; q < 3; q++) col.push(C[q] * dark * (1 - vein) + O[q] * vein); gloss.push(0.7 * vein); } }
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const p = a * m + b, q = p + m; faces.push(p, q, q + 1, p, q + 1, p + 1); }
  for (let f = 0; f < faces.length; f += 3) { const [a, b, c] = [faces[f] * 3, faces[f + 1] * 3, faces[f + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; if (Z < 0) { X = -X; Y = -Y; Z = -Z; } for (const q of [a, b, c]) { nor[q] += X; nor[q + 1] += Y; nor[q + 2] += Z; } }
  for (let q = 0; q < nor.length; q += 3) { const l = Math.hypot(nor[q], nor[q + 1], nor[q + 2]) || 1; nor[q] /= l; nor[q + 1] /= l; nor[q + 2] *= 30 / U / l; } // see drawShell
  return { S: { nv: pos.length / 3, faces }, pos, nor, col, gloss, meanR: 1, glow: 0.35, flip: 1, tex: null };
}
function slShards(seed, n, wide, fan, len, col, deep) { // crystals that grow out along +x from a line of this width. Channel A lights some of their edges
  const k = window.THRUST_KIT.Kit(seed); let q = seed; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; for (let i = 0; i < 5; i++) r();
  for (let i = 0; i < n; i++) { const u = (i + r()) / n - 0.5, y = u * wide, back = r() ** 2 * deep, l = len[0] + (len[1] - len[0]) * r() ** 1.7 * (1 - 0.5 * back / (deep + 1)), w = l * (0.11 + 0.05 * r()), C = r() < 0.42 ? col[1] : col[0];
    k.at(-6 - back + r() * 5, y, u * 2 * fan + (r() - 0.5) * 0.9, () => { const z = 4 + 22 * r(); k.slab([[-8, -w], [l * 0.66, -w * 0.8], [l, 0], [l * 0.72, w * 0.75], [-8, w]], z - 20, z, C, 0.9, w * 0.85); if (i % 3 === 0) k.slab([[0, -w * 0.22], [l * 0.7, -w * 0.16], [l * 0.92, 0], [0, w * 0.22]], z - 2, z + 0.8, col[2], 1.8, 0.4); }); }
  return k.done({ plain: true });
}
const SLREEF = { shell: 16, crust: 29, knot: 31, all: 33 }; // where their meshes begin in sleepMesh: 10 halves, 3 whole ones, 2 clumps, the knot whole and cracked
function slReefBuild(i) { // called by sleepMore
  const TEAL = [[0.08, 0.50, 0.44], [0.03, 0.17, 0.17], [0.35, 1, 0.9]], GOLD = [[0.80, 0.47, 0.07], [0.34, 0.19, 0.05], [1, 0.76, 0.26]], q = i - SLREEF.shell;
  return i >= SLREEF.knot ? (i === SLREEF.knot ? slShards(311, 40, 84, 1.05, [44, 128], GOLD, 34) : slShards(313, 17, 58, 0.9, [22, 66], GOLD, 26)) : i >= SLREEF.crust ? slShards(i === SLREEF.crust ? 331 : 347, 17, 92, 0.25, [15, 52], TEAL, 24) : q < 10 ? slReefMesh(q >> 1, q % 2 ? 1 : -1) : slReefMesh(q - 5, 0);
}
function slNapSet(e, was, side) { // was: the beast the lost ship fought. side: the flank the ship starts at
  const S = SLEEP.nap, o = was && was.nap; e.calm = 0; e.v = e.om = 0; e.horn = e.horn.map(() => e.h + Math.PI);
  const N = e.nap = { m: 'sleep', t: 0, s: 0, u: -0.45, breaths: 0, w: [0, 0, 0, 0, 0, 0, 0, 0], amp: S.swell[0], lit: 0, live: true, rise: 0, k: [], sh: [], seg: [], out: SLEEP.len.map(() => []), hit: 0, peel: 0, run: 0, gone: 0, near: 1e9, groan: 0, shot: { by: '', t: -9 }, heart: 1.2, side: o ? o.side : side, late: 0 };
  for (let i = 0; i < 8; i++) for (const s of i < 5 ? [-1, 1] : [0]) N.sh.push({ i, s, on: true, off: 0, due: 0, mesh: SLREEF.shell + (i < 5 ? i * 2 + (s > 0 ? 1 : 0) : 5 + i) });
  S.knots.forEach(([n, q, fall], i) => N.k.push({ knot: true, i, n, s: q * N.side, fall, r: S.r, hp: S.hp, cut: 0, open: true, wide: false, left: 0, m: 0, slack: 0, way: null, go: false, flash: 0, wait: 0, hot: 0, goT: 0, seen: 0, ax: 0, ay: 0, bx: 0, by: 0, x: 0, y: 0, nx: 0, ny: 0, vx: 0, vy: 0 }));
  for (const s of [-1, 1]) for (let D = 30; D < SLBODY - 30; D += S.step) { let i = 0; while (i < 7 && D > SLCUM[i + 1]) i++; const w = slReefW(s, D); if (N.k.some(k => k.s === s && Math.abs(SLCUM[k.n + 1] - D) < 78)) continue; N.seg.push({ i, s, x: SLCUM[i] - D, y: s * (w - 5), a: s * (Math.PI / 2 - Math.atan2(slReefW(s, D + 40) - slReefW(s, D - 40), 80) * 0.8), amt: 1, cut: 0, z: 0.88 + 0.34 * hash(N.seg.length, 3, 5) }); }
  for (const y of [-52, 36]) N.seg.push({ i: 0, s: y < 0 ? -1 : 1, x: 40, y, a: y / 120, amt: 1, cut: 0, z: 1 }); // and two on the brow
  if (o) { o.k.forEach((k, i) => { if (k.cut) { N.k[i].cut = 1; N.k[i].open = false; } else N.k[i].hp = k.hp; }); o.sh.forEach((h, i) => { if (!h.on) { N.sh[i].on = false; N.sh[i].off = -9; } }); o.seg.forEach((g, i) => { if (g.amt < 1 && N.seg[i]) N.seg[i].amt = 0; }); if (slBroken(e) >= S.horns) N.rise = 1; }
  slNapPlace(e);
}
const slHalf = (N, i, s) => N.sh.find(h => h.i === i && (h.s === s || !h.s));
function slNapPlace(e) { // the outline of every piece, and where the knots are
  const N = e.nap; for (let i = 0; i < 8; i++) { const [x0, x1] = slReefX(i), o = N.out[i], n = i < 5 ? 11 : 8; o.length = 0; e.b[i].R = SLR[i] + 85;
    for (const s of [1, -1]) { const h = slHalf(N, i, s), up = h.on ? N.w[i] : 0; for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * (s > 0 ? k : n - k) / n; o.push(x, s * (h.on ? slReefW(s, SLCUM[i] - x) + up : slWide(i, x))); } } }
  for (const k of N.k) { const D = SLCUM[k.n + 1], b = e.b[k.n], w = slReefW(k.s, D) + N.w[k.n] + SLEEP.nap.out, x = SLCUM[k.n] - D, p = slOn(b, x, k.s * w), q = slOn(b, x + 34, k.s * (w - 8)), r = slOn(b, x - 34, k.s * (w - 8)), a = b.a + k.s * Math.PI / 2; k.x = mod(p[0], WORLD_W); k.y = mod(p[1], WORLD_H); k.ax = q[0]; k.ay = q[1]; k.bx = r[0]; k.by = r[1]; k.nx = Math.cos(a); k.ny = Math.sin(a); }
}
const slOut = (e, i) => e.phase === 1 && i < 8 ? e.nap.out[i] : SLHULL[i]; // what is solid of a piece now
const slSegAt = (e, g) => slOn(e.b[g.i], g.x, g.y + (g.i < 5 ? g.s : 0) * e.nap.w[g.i]);
function slPeel(e, g, by) { // one stretch of crust comes away
  if (e.nap.mined === undefined) e.nap.mined = e.nap.s;
  const N = e.nap, p = slSegAt(e, g), x = mod(p[0], WORLD_W), y = mod(p[1], WORLD_H), a = e.b[g.i].a + g.a, ca = Math.cos(a), sa = Math.sin(a), fell = by === 'fall'; g.amt = 0; N.gone++;
  if (!fell || N.gone % 2) ores.push({ x, y, vx: ca * (fell ? rnd(60, 190) : 120), vy: sa * (fell ? rnd(60, 190) : 120), age: 0, life: P.oreLife * 1.4, value: REEF.value, color: '#40f2d9', pulled: by === 'skim' || by === 'blast', crust: 1, ph: rnd(0, 6.283) });
  if (foeOnScreen({ x, y }, -60)) { burst(x, y, 6, 330, '#40f2d9', 0.45); for (let i = 0; i < 3; i++) particles.push({ x, y, vx: ship.vx * (fell ? 0 : 0.3) + ca * rnd(40, 200) + rnd(-80, 80), vy: ship.vy * (fell ? 0 : 0.3) + sa * rnd(40, 200) + rnd(-80, 80), age: 0, life: rnd(0.4, 0.8), color: '#40f2d9', size: rnd(5, 11), spin: rnd(-9, 9) }); }
}
function slSkim(e, dt, alive) { // as in the wave of the Reef: close and fast, and what is beside the ship peels
  const N = e.nap, S = SLEEP.nap; if (N.peel > 0) N.peel -= dt; N.near = 1e9; if (!alive) return;
  for (let i = 0; i < 8; i++) { const b = e.b[i]; if (foeDist({ x: b.cx, y: b.cy }, ship) > b.R + 230) continue; const L = toBody(b, ship.x, ship.y), d = nearEdge(N.out[i], L[0], L[1]).d - SHIP_R; if (d < N.near) { N.near = d; N.at = i; } }
  N.skim = N.near < REEF.near && Math.hypot(ship.vx, ship.vy) >= REEF.speed; if (!N.skim) return;
  for (const g of N.seg) if (g.amt > 0 && Math.abs(g.i - N.at) < 2) { const p = slSegAt(e, g); if (Math.hypot(wrapDelta(p[0] - ship.x, WORLD_W), wrapDelta(p[1] - ship.y, WORLD_H)) > SHIP_R + REEF.near + 14) continue; slPeel(e, g, 'skim'); N.run = (N.peel > 0 ? N.run : 0) + 1; N.peel = 0.4; sfx('slCrust', null, null, { n: N.run }); logEvent({ k: 'crust', by: 'skim', n: N.run }); }
}
function slPeelBy(e, by) { // a Blast, a Lance or a Sledge shakes off all it reaches
  let n = 0; for (const g of e.nap.seg) { if (!g.amt) continue; const p = slSegAt(e, g), q = { x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H) }; if (by === 'blast' ? foeDist(q, BLOW) < blastR() : by === 'sledge' ? BLOW.cone(q.x, q.y, 0) : by === 'lance' && beamOff(q.x, q.y) < 70) { slPeel(e, g, by); n++; } } if (n) logEvent({ k: 'crust', by, n });
}
function slMelt(e, i, dt, h) { // the laser melts it off
  const N = e.nap, x = ship.x + Math.cos(ship.a) * (26 + h.d), y = ship.y + Math.sin(ship.a) * (26 + h.d); let best = null, bd = 74; for (const g of N.seg) { if (!g.amt || Math.abs(g.i - i) > 1) continue; const p = slSegAt(e, g), d = Math.hypot(wrapDelta(p[0] - x, WORLD_W), wrapDelta(p[1] - y, WORLD_H)); if (d < bd) { bd = d; best = g; } }
  if (best && (best.cut += dt * beamDps() / 205) > REEF.melt) { slPeel(e, best, 'gun'); sfx('slCrust', x, y, { n: 1 }); logEvent({ k: 'crust', by: 'gun', n: 1 }); }
}
function slShed(e, h) { // a stretch of the reef breaks loose, with the crust on it
  if (!h.on) return; const N = e.nap, b = e.b[h.i], [x0, x1] = slReefX(h.i), seen = foeOnScreen({ x: b.cx, y: b.cy }, -b.R); h.on = false; h.off = simTime; for (const g of N.seg) if (g.amt && g.i === h.i && (g.s === h.s || !h.s)) slPeel(e, g, 'fall');
  sfx('slShed', b.cx, b.cy, { v: 0.7 }); if (!seen) return;
  for (let i = 0; i < (h.i < 5 ? 30 : 12); i++) { const x = rnd(x1, x0), s = h.s || (i % 2 ? 1 : -1), y = s * slWide(h.i, x) * rnd(0.15, 1.05), p = slOn(b, x, y), a = b.a + s * Math.PI / 2 + rnd(-0.6, 0.6), v = rnd(60, 330); particles.push({ x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H), vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rnd(0.8, 1.7), color: ['#6d6a64', '#57554f', '#837e74', '#4b4e50'][i % 4], size: rnd(9, 34), spin: rnd(-5, 5) }); if (i % 5 === 0) particles.push({ x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H), vx: Math.cos(a) * v * 0.4, vy: Math.sin(a) * v * 0.4, age: 0, life: rnd(1, 1.8), color: 'dust', size: rnd(40, 80) }); }
}
const slKnotNeed = k => k.hp <= SLEEP.nap.hp / 2 ? SLEEP.nap.half : k.wide ? SLEEP.nap.loose : SLEEP.nap.ram; // the speed that breaks it now
function slKnotHit(e, k, dmg, by, v) { // returns true if that broke it. One shot of a weapon breaks one knot at most: what is left of it does no more
  const N = e.nap, S = SLEEP.nap, shot = by !== 'gun' && by !== 'ram' && by !== 'slow' && by !== 'time'; if (k.cut || shotDone(e, by) || N.m !== 'sleep' || (shot && N.shot.by === by && simTime - N.shot.t < (by === 'sledge' ? 2 : 0.4))) return false; const was = k.hp; k.hp -= dmg; k.flash = 0.12;
  if (k.hp <= 0) { shotBroke(e, by); if (shot) { N.shot.by = by; N.shot.t = simTime; } slKnotBreak(e, k, by, v); return true; }
  if (was > S.hp / 2 && k.hp <= S.hp / 2) { burst(k.x, k.y, 34, 560, '#ffc23c', 0.8); for (let i = 0; i < 8; i++) { const a = Math.atan2(k.ny, k.nx) + rnd(-1.2, 1.2), q = rnd(90, 420); particles.push({ x: k.x, y: k.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, age: 0, life: rnd(0.5, 1), color: i % 3 ? '#e59a22' : '#ffe2a0', size: rnd(10, 22), spin: rnd(-9, 9) }); } foeOre(k.x, k.y, k.nx * 130, k.ny * 130, 4, 2, '#ffc23c', 200); sfx('slKnotHit', k.x, k.y); }
  if (by !== 'gun' || !(k.gunT > simTime - 1)) logEvent({ k: 'knothit', i: k.i, by, v: Math.round(v || 0), left: Math.round(k.hp) }); if (by === 'gun') k.gunT = simTime; return false;
}
function slKnotBreak(e, k, by, v) {
  const N = e.nap, S = SLEEP.nap, x = k.x, y = k.y; k.cut = 1; k.open = k.go = k.wide = false; k.way = null; k.hp = 0; const n = slBroken(e), a0 = Math.atan2(k.ny, k.nx);
  slCry('slKnot', x, y, 1, 0.5); burst(x, y, 60, 820, '#ffc23c', 1); burst(x, y, 24, 460, '#fff0c0', 0.8); thumpAt(x, y, 230, '255,196,70'); thumpAt(x, y, 110, '255,250,225'); for (let i = 0; i < 20; i++) { const a = a0 + rnd(-1.5, 1.5), q = rnd(120, 620); particles.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, age: 0, life: rnd(0.6, 1.3), color: i % 3 ? '#e59a22' : '#ffe2a0', size: rnd(12, 32), spin: rnd(-9, 9) }); }
  foeOre(x, y, k.nx * 190, k.ny * 190, 12, 4, '#ffc23c', 260); addScore(500); game.jolt = Math.max(game.jolt || 0, by === 'ram' ? 0.13 : 0.05); particles.push({ x, y, vx: k.nx * 60, vy: k.ny * 60 - 50, age: 0, life: 1.5, color: 'text', text: n + ' / ' + S.knots.length, tint: '#ffd678' });
  logEvent({ k: 'knotbreak', i: k.i, by, v: Math.round(v || 0), wide: N.w[k.n] > N.amp * S.loosen ? 1 : 0, n, at: +N.s.toFixed(1), d: Math.round(foeDist(k, ship)) });
  const h = slHalf(N, k.fall, k.s); if (h) h.due = simTime + 0.28; N.groan = 0.55; if (n === S.horns) N.up = simTime + 1.2; if (n >= S.knots.length) slWake(e, by === 'time' ? 'time' : 'knots');
}
function slKnotRam(e, k, v, hard) { // fast enough and the ship goes clean through it, along the wall. Otherwise it bounces off
  const S = SLEEP.nap, by = ship.sledge > 0 ? 'sledge' : 'ram', need = slKnotNeed(k); k.wait = 0.35; if (ship.sledge > 0) sledgeStop(); limpetScrape();
  if (hard >= need) { hurtShip(ramCost(4), 'ram:boss'); if (slKnotHit(e, k, S.hp, by, v)) { ship.vx *= 0.88; ship.vy *= 0.88; hingeOn(v); return; } }
  const vn = ship.vx * k.nx + ship.vy * k.ny; if (vn < 0) { ship.vx -= 1.6 * vn * k.nx; ship.vy -= 1.6 * vn * k.ny; } const out = ship.vx * k.nx + ship.vy * k.ny; if (out < 170) { ship.vx += (170 - out) * k.nx; ship.vy += (170 - out) * k.ny; } if (hard >= need) return;
  hurtShip(ramCost(4), 'ram:boss'); game.jolt = Math.max(game.jolt || 0, 0.1); if (hard < S.half) { sfx('slDull'); foeSay(tr('say.sleeper'), '#ffd6a0'); logEvent({ k: 'knothit', i: k.i, by: 'slow', v: Math.round(v), left: Math.round(k.hp) }); return; }
  slKnotHit(e, k, S.hp / 2, 'ram', v);
}
function slBreath(u) { // how far it is swollen, 0 to 1, along one breath
  const B = SLEEP.nap.breath; return u < B[0] ? 0 : u < B[1] ? slEase(u, B[0], B[1]) : u < B[2] ? 1 : u < B[3] ? 1 - slEase(u, B[2], B[3]) : 0;
}
function slNap(e, dt, alive) { // the clock of phase 1
  const N = e.nap, S = SLEEP.nap, n = slBroken(e), B = S.breath, h0 = e.b[0]; N.t += dt; N.s += dt; e.gun = SLEEP.gunMost * dt; if (stepCount % 6 === 0 && alive) { e.hist.push(ship.x, ship.y); if (e.hist.length > 240) e.hist.splice(0, 80); }
  let q = null, qd = 1e9; for (const b of e.b) { const d = foeDist({ x: b.cx, y: b.cy }, ship); if (d < qd) { qd = d; q = b; } } // q: the piece nearest to the ship, where its sounds come from
  if (N.groan > 0 && (N.groan -= dt) <= 0) { sfx('slSteel', q.cx, q.cy, { v: 0.6 + 0.12 * n }); if (n === 3) N.tremble = 0.9; }
  if (N.m === 'sleep') { if ((N.heart -= dt) <= 0) { N.heart = SLEEP.nap.heart[Math.min(n, 3)]; slCry('slHeart', q.cx, q.cy, 0.55 + 0.12 * n, 0.4, { fast: 0.15 * n }); }
    const every = S.every[Math.min(n, 3)], was = N.u, held = !N.breaths && N.u < 0 && !n && N.s < S.unheld && (N.s < S.hold || N.mined === undefined || N.s - N.mined < S.after); if (!held) N.u += dt / every; // the first breath is held back: the reef lies still until it has been mined for a while, or a knot is gone
    if (was < 0 && N.u >= 0 || N.u >= 1) { if (N.u >= 1) { N.u -= 1; N.breaths++; } N.hit = 0; sfx('slBreathIn', q.cx, q.cy, { v: 0.6 + 0.12 * n }); if (N.s > S.most) { const k = N.k.filter(o => !o.cut)[0]; if (k) slKnotHit(e, k, 1e6, 'time', 0); } }
    if (was < B[0] && N.u >= B[0]) logEvent({ k: 'breath', n: N.breaths, d: Math.round(Math.min(N.near, 9999)) }); if (was < B[2] && N.u >= B[2]) sfx('slBreathOut', q.cx, q.cy, { v: 0.55 + 0.12 * n });
    N.amp += (S.swell[Math.min(n, 3)] - N.amp) * Math.min(1, dt * 2); for (let i = 0; i < 8; i++) N.w[i] = i < 5 ? N.amp * slBreath(N.u - i * 0.014) : 0; N.lit = N.u < 0 ? 0 : slEase(N.u, 0, B[0]) * (1 - slEase(N.u, B[2], B[3]));
    for (const k of N.k) { if (k.flash > 0) k.flash -= dt; if (k.wait > 0) k.wait -= dt; k.hot = Math.max(0, k.hot - dt * 4); if (k.cut) continue; const u = N.u - k.n * 0.014; k.wide = N.w[k.n] > N.amp * S.loosen; k.left = k.wide ? Math.max(0, (B[3] - (B[3] - B[2]) * S.loosen - u) * every) : 0;
      if (!k.seen && stepCount % 6 === 0 && foeOnScreen(k, 20)) { k.seen = 1; logEvent({ k: 'knotsee', i: k.i, d: Math.round(foeDist(k, ship)) }); }
      if ((stepCount + k.i) % 4 === 0) { const g = alive && slGo(e, k); if (g && !k.go && simTime > k.goT) { k.goT = simTime + 1; logEvent({ k: 'knotgo', i: k.i, v: Math.round(Math.hypot(ship.vx, ship.vy)) }); } k.go = g; if (!g) k.way = null; } }
  } else for (let i = 0; i < 8; i++) N.w[i] *= Math.exp(-dt * 6);
  if (N.tremble > 0) N.tremble -= dt; e.rattle = N.m === 'sleep' || N.m === 'hush' ? Math.max(0, N.tremble || 0) * 0.8 : e.rattle;
  if (N.up && simTime >= N.up) { if (!N.rise) { slCry('slHorns', h0.x, h0.y, 1, 0.45); for (const [x, y] of SLHORNS) for (const s of [-1, 1]) { const p = slOn(h0, x, y * s); burst(p[0], p[1], 8, 240, '#8a857b', 0.8); } logEvent({ k: 'horns', at: +N.s.toFixed(1), seen: foeOnScreen(h0, 0) ? 1 : 0 }); } N.rise = Math.min(1, N.rise + dt / 1.6); }
  { const bear = Math.atan2(wrapDelta(ship.y - h0.y, WORLD_H), wrapDelta(ship.x - h0.x, WORLD_W)); e.see = bear; for (let k = 0; k < 6; k++) e.horn[k] += wrapAngle((N.rise > 0.5 ? bear + 0.10 * Math.sin(simTime * (0.9 + 0.17 * k) + k * 2) : e.h + Math.PI) - e.horn[k]) * Math.min(1, dt * (2 + (k * 7) % 3)); // the horns: they follow the ship while everything else lies still
    if (N.m !== 'sleep' && N.m !== 'hush') e.look += (clamp(wrapAngle(bear - e.h), -0.2, 0.2) * (N.m === 'roar' ? 1 : 0.5) - e.look) * Math.min(1, dt * 2.2); }
  if (N.m === 'hush') { if (N.t >= 0.75 && N.t - dt < 0.75) sfx('slLastHeart'); // the silence, and one heartbeat in it
    if (N.t >= S.hush) { N.m = 'shake'; N.t = 0; slShakeUp(e, 'wake'); if (!N.up) N.up = simTime; } }
  else if (N.m === 'shake') { const A = e.att; A.t += dt; e.rattle = slEase(A.t, 0, 0.5) * (1 + 1.2 * A.t); if (!A.half && A.t > SLEEP.shake.tell - 0.45) { A.half = 1; slCry('slKnock', A.x, A.y, 1, 0.6); } if (A.t >= SLEEP.shake.tell) slBurst(e, alive); }
  else if (N.m === 'roar') { e.mouth = N.t < 0.55 ? Math.min(1, e.mouth + dt * 9) : Math.max(0, e.mouth - dt * 3); e.rattle = 1.5 * Math.max(0, 1 - N.t / S.roar); if (N.t >= S.roar) { slUp(e); return; } }
  slNapPlace(e); slSkim(e, dt, alive);
}
function slWake(e, by) { const N = e.nap; N.m = 'hush'; N.t = 0; N.lit = 0; for (const k of N.k) { k.open = k.go = false; k.way = null; } logEvent({ k: 'sleepwake', by, s: +N.s.toFixed(1), breaths: N.breaths, crust: N.gone, all: N.seg.length }); }
function slBurst(e, alive) { // the shake: small rocks along the lanes that were shown, and the reef comes off from the tail to the head
  const N = e.nap, h = e.b[0]; e.rattle = 0; slPose(e, 0); slThrow(e, e.att, alive); /* from the still body: the trembling would throw them out of their lanes */ slDone(e); N.m = 'roar'; N.t = 0; e.wokeT = simTime; for (const q of N.sh) if (q.on) q.due = simTime + (7 - q.i) * 0.075 + 0.05 * hash(q.i, q.s + 2, 3);
  slCry('slWake', h.x, h.y, 1, 0.9); thumpAt(h.x, h.y, 800, '255,214,150'); thumpAt(h.x, h.y, 380, '255,246,225'); game.shake = Math.max(game.shake || 0, 0.55); game.flash = { t: 0.25, rgb: '255,236,200', a: 0.22 };
  slSay(() => tr('wave.sleeper.name'), () => tr('wave.sleeper.line'), 5);
}
function slRubble(e, h) { // what the reef was made of drifts off in large rocks: the field of the rest of the fight. None where the ship is
  if (!(game.w.owed > 0) || h.i > 5) return; const b = e.b[h.i]; for (const u of [0.25, 0.75]) { if (!(game.w.owed > 0)) return; const s = h.s || (hash(h.i, 2, 9) < 0.5 ? 1 : -1), x = -SLEEP.len[h.i] * u, p = slOn(b, x, s * (slWide(h.i, x) + 104)), q = { x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H) }, a = b.a + s * Math.PI / 2 + rnd(-0.3, 0.3), v = rnd(70, 150); if (foeDist(q, ship) < 330 || rocks.some(r => foeDist(r, q) < r.hitR + 90)) continue; game.w.owed--; makeRock(3, q.x, q.y, Math.cos(a) * v, Math.sin(a) * v); }
}
function slUp(e) { // and it swims: the cable phase begins, at its calm start
  const N = e.nap; N.m = 'done'; e.phase = 2; e.att = null; e.rattle = e.mouth = 0; e.calm = SLEEP.calm; e.wait = 1.5; e.jawT = 1.5; e.glide = 3.4; e.thinkT = 0; e.v = 0; e.supply = SLEEP.supply.first; for (let i = 0; i < 8; i++) { N.w[i] = 0; e.b[i].R = SLR[i]; } if (game.w.owed > 0) spawnWave(game.w.owed); game.w.owed = 0; logEvent({ k: 'sleepphase', phase: 2, at: +game.waveT.toFixed(1), fresh: 0 }); // what could not come off its back is out there, out of sight
}
function slCrumble(e) { // after it has woken: the last of the reef falls, whatever it does by then
  const N = e.nap; let left = N.m !== 'done'; for (const h of N.sh) { if (h.on && h.due && simTime >= h.due) { slShed(e, h); slRubble(e, h); } if (h.on || simTime - h.off < 1) left = true; } N.live = left;
}
function slBreathed(e, i) { // the reef swells against the ship: pushed off, and scratched
  const N = e.nap, b = e.b[i], L = toBody(b, ship.x, ship.y), s = L[1] < 0 ? -1 : 1, u = N.u - i * 0.014; if (N.m !== 'sleep' || i > 4 || u < SLEEP.nap.breath[0] || u > SLEEP.nap.breath[1] || !slHalf(N, i, s).on) return;
  const nx = Math.cos(b.a + s * Math.PI / 2), ny = Math.sin(b.a + s * Math.PI / 2), o = ship.vx * nx + ship.vy * ny; if (o < 230) { ship.vx += (230 - o) * nx; ship.vy += (230 - o) * ny; } if (N.hit) return; N.hit = 1; foeHits(SLEEP.nap.cost / foeBite(), '#8ff0dc'); logEvent({ k: 'breathhit', n: N.breaths, cost: SLEEP.nap.cost });
}

// ---------- how the old reef looks ----------
const slBare = (N, i) => !N || !slHalf(N, i, -1).on || !slHalf(N, i, 1).on || N.w[i] > 1.5; // something of the steel under it can be seen
function slReefModel(e, V, seen) { // over the hull, in the slice of the body
  const N = e.nap, stage = 0.05 * Math.max(0, slBroken(e) - 1); for (const h of N.sh) { const b = e.b[h.i], fall = h.on ? 0 : simTime - h.off; if (!h.on && (h.off < 0 || fall > 0.3)) continue; const X = V.nx(b.cx), Y = V.ny(b.cy); if (!seen(X, Y, b.R + 90)) continue;
    const ca = Math.cos(b.a), sa = Math.sin(b.a), up = h.s * (N.w[h.i] + fall * 320), wave = N.m === 'shake' ? slEase(e.att ? e.att.t : 9, (7 - h.i) * 0.13, (7 - h.i) * 0.13 + 0.45) : N.m === 'roar' || N.m === 'done' ? 1 : 0;
    rockGL.drawShell(sleepMesh[h.mesh], X - SLMID[h.i] * ca - up * sa, Y - SLMID[h.i] * sa + up * ca, -h.i * 7, 130, b.a + fall * 0.25 * h.s, 1 - 1.4 * fall, -Math.min(1, stage + wave + fall * 3)); }
  const glint = N.m === 'sleep' ? 0.5 + 0.12 * Math.sin(simTime * 1.3) + 1.5 * N.lit : N.m === 'hush' ? 0.15 : 0.3;
  for (const g of N.seg) { if (!g.amt) continue; const p = slSegAt(e, g), X = V.nx(p[0]), Y = V.ny(p[1]); if (seen(X, Y, 45)) rockGL.drawPart(sleepMesh[SLREEF.crust + (g.z > 1.05 ? 1 : 0)], X, Y, 2 - g.i * 7, g.z, e.b[g.i].a + g.a, 0, 0, glint * (g.cut ? 1 + 3 * g.cut : 1), 0, 0); }
  for (const k of N.k) { if (k.cut) continue; const X = V.nx(k.x), Y = V.ny(k.y); if (seen(X, Y, 130)) { const b = e.b[k.n], w = SLEEP.nap.out + 10; rockGL.drawPart(sleepMesh[k.hp <= SLEEP.nap.hp / 2 ? SLREEF.knot + 1 : SLREEF.knot], X - k.nx * w, Y - k.ny * w, 34 - k.n * 7, 1 + 0.05 * N.w[k.n] / N.amp, Math.atan2(k.ny, k.nx), 0, 0, 0.7 + 0.15 * Math.sin(simTime * 2 + k.i) + 1.4 * (k.wide ? 1 : 0.5 * N.lit) + 2 * k.hot, 0, k.flash > 0 ? 0.35 : 0); } }
}
function slReefUnder(c, e, V) { // a halo of its ore round the reef, in seven faint strokes along the crust that is left
  const N = e.nap, on = N.m === 'sleep' ? 0.75 + 0.9 * N.lit : 0.2; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round'; c.beginPath(); let pen = false, last = null;
  for (const g of N.seg) { const p = g.amt && slSegAt(e, g), X = p && V.nx(p[0]), Y = p && V.ny(p[1]), see = p && Math.abs(X - V.cx) < V.hw + 180 && Math.abs(Y - V.cy) < V.hh + 180; if (!see) { pen = false; last = null; continue; } if (pen && last && Math.hypot(X - last[0], Y - last[1]) < 170) c.lineTo(X, Y); else { c.moveTo(X - 1, Y); c.lineTo(X, Y); } pen = true; last = [X, Y]; }
  c.strokeStyle = 'rgba(70,240,215,' + (0.021 * on).toFixed(4) + ')'; for (const w of [238, 204, 172, 141, 111, 82, 54]) { c.lineWidth = w; c.stroke(); }
  for (const k of N.k) if (!k.cut) { const X = V.nx(k.x), Y = V.ny(k.y); if (Math.abs(X - V.cx) < V.hw + 250 && Math.abs(Y - V.cy) < V.hh + 250) ENV_BG.glow('255,180,60', X, Y, 480, k.wide ? 0.6 : 0.34 + 0.1 * N.lit); } c.restore();
}
function slReefDraw(c, e, V) { // over the body: the light in the crack along its back, the knots, the line to skim inside of
  const N = e.nap, S = SLEEP.nap, n = slBroken(e), wide = N.w[2] / N.amp; c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
  if (wide > 0.02) { c.beginPath(); let pen = false; for (let i = 0; i < 5; i++) { const b = e.b[i], X = V.nx(b.cx), Y = V.ny(b.cy); if (!slHalf(N, i, -1).on || !slHalf(N, i, 1).on || Math.abs(X - V.cx) > V.hw + b.R || Math.abs(Y - V.cy) > V.hh + b.R) { pen = false; continue; } const ca = Math.cos(b.a), sa = Math.sin(b.a), l = SLEEP.len[i] / 2 - 24; if (pen) c.lineTo(X + l * ca, Y + l * sa); else c.moveTo(X + l * ca, Y + l * sa); c.lineTo(X - l * ca, Y - l * sa); pen = true; }
    c.strokeStyle = 'rgba(255,140,50,' + (0.085 * wide).toFixed(4) + ')'; for (const w of [3.4, 2.7, 2.1, 1.6, 1.1, 0.7, 0.35]) { c.lineWidth = Math.max(2, w * N.w[2]); c.stroke(); } }
  if (n >= S.horns && N.m === 'sleep' && game.state !== 'dead') { let q = null, d = 760; for (let D = 120; D < SLCUM[5]; D += 60) { const p = slShow(e, V, D), l = Math.hypot(p[0] - ship.x, p[1] - ship.y); if (l < d) { d = l; q = p; } } if (q) glow(c, '255,170,90', q[0], q[1], 340, 0.5 * (1 - d / 760)); } // a light under the stone follows the ship
  for (const k of N.k) { if (k.cut) continue; const X = V.nx(k.x), Y = V.ny(k.y); if (Math.abs(X - V.cx) > V.hw + 200 || Math.abs(Y - V.cy) > V.hh + 200) continue; c.globalCompositeOperation = 'lighter'; glow(c, '255,190,80', X, Y, 250, (k.wide ? 0.5 : 0.22) + 0.5 * k.hot); c.globalCompositeOperation = 'source-over'; const d = foeDist(k, ship);
    if (k.hp < S.hp) { const px = X + k.nx * 104, py = Y + k.ny * 104; c.strokeStyle = 'rgba(8,11,16,0.8)'; c.lineWidth = 9; c.beginPath(); c.arc(px, py, 17, 0, 6.2832); c.stroke(); c.strokeStyle = 'rgba(255,214,120,0.95)'; c.lineWidth = 5; c.beginPath(); c.arc(px, py, 17, -1.5708, -1.5708 + 6.2832 * (1 - k.hp / S.hp)); c.stroke(); }
    if (game.state === 'play' && (k.go || (d < 520 && N.m === 'sleep'))) cueMarks(c, X, Y, 82, k.go, '255,214,130'); }
  c.globalCompositeOperation = 'source-over'; slGreen(c, N.k);
  if (N.near < 200 && N.m === 'sleep' && game.state === 'play') { const k = clamp((200 - N.near) / 120, 0, 1), o = REEF.near + SHIP_R; c.strokeStyle = N.skim ? 'rgba(70,240,215,0.7)' : 'rgba(226,232,240,' + (0.4 * k).toFixed(3) + ')'; c.lineWidth = N.skim ? 3 : 2; c.setLineDash([9, 13]); // the line to stay inside, as in the wave of the Reef
    for (const s of [-1, 1]) { c.beginPath(); let pen = false; for (let D = -40; D <= SLBODY; D += 45) { let i = 0; while (i < 7 && D > SLCUM[i + 1]) i++; if (!slHalf(N, i, s).on) { pen = false; continue; } let w = 0; for (const d of [-45, 0, 45]) w += slReefW(s, D + d) / 3; const p = slOn(e.b[i], SLCUM[i] - D, s * (w + N.w[i] + o)), X = V.nx(p[0]), Y = V.ny(p[1]); if (Math.hypot(X - ship.x, Y - ship.y) > 330) { pen = false; continue; } if (pen) c.lineTo(X, Y); else c.moveTo(X, Y); pen = true; } c.stroke(); } c.setLineDash([]); }
}

// ---------- help for a ship that gets nowhere ----------
function slStuck(e, dt, alive) { // nothing has been cut, broken or worn down for so long: say plainly what to do here, and again as long as nothing comes of it. e.help: until when the next thing to hit is marked larger
  if (e.state !== 'swim') return; const S = SLEEP.stuck, k = e.phase; let n = k * 1000; for (const q of slAims(e)) n += q.cut ? 100 : q.heart ? 0 : 100 * (1 - q.hp / (q.knot ? SLEEP.nap.hp : q.gill ? SLEEP.chase.gill.hp : SLEEP.hp)); // the last ram: there is only one thing that counts
 
  if (!(n < e.had + 20) || !e.had) { e.had = n; e.idle = 0; e.help = 0; return; } if (alive) e.idle += dt; if (e.idle < S.after[k - 1] || (k === 1 && e.nap.m !== 'sleep') || game.msgT > 0.5) return;
  e.idle = S.after[k - 1] - S.again; e.help = simTime + 30; logEvent({ k: 'sleephelp', phase: k }); slSay(() => tr('msg.sleeper.help.' + k), () => tr('msg.sleeper.how.' + k, { n: k === 2 ? SLEEP.ram : k === 4 ? slNeed(e) : 0 }), 8);
}

// ---------- how it sounds: the sounds themselves are in sleeper-voice.js ----------
function slCry(name, x, y, v = 1, least = 0.12, more) { // a sound of its own at a place, like sfx, but never fainter than this share: a warning has to be heard from wherever the head is
  const k = clamp(1.3 - Math.hypot(wrapDelta(x - ship.x - cam.ox, WORLD_W), wrapDelta(y - ship.y - cam.oy, WORLD_H)) / 1000, 0.12, 1); sfx(name, x, y, Object.assign({ v: v * Math.max(k, least) / k }, more));
}
const slVO = { phase: 0, m: '', near: 0, close: 0, pan: 0, v: 0, turn: 0, heat: 0, swell: 0, glow: 0, ride: 0, hold: 1, music: 1 };
function slVoice() { // what sounds all the time, asked for once a drawing: see LOOP in sleeper-voice.js
  const e = game.state === 'play' && !game.title && !SHOW ? slBeast() : null; if (!e) return null; const o = slVO, c = e.ch, F = e.fin, N = e.nap; let q = e.b[0], d = 1e9; for (const b of e.b) { const l = foeDist({ x: b.cx, y: b.cy }, ship) - b.R * 0.7; if (l < d) { d = l; q = b; } } if (e.phase === 3 && e.sd < 1500) q = e.b[0];
  o.phase = e.phase; o.m = e.state; o.near = clamp(1 - d / 1100, 0, 1); o.pan = wrapDelta(q.cx - ship.x - cam.ox, WORLD_W) / 800; o.v = clamp(e.v / 900, 0, 1); o.turn = e.turn || e.lean > 0 ? 1 : 0; o.swell = e.phase === 1 ? N.w[2] / N.amp : 0;
  o.heat = c && c.m === 'run' ? c.heat / 100 : 0; o.close = c && (c.m === 'run' || c.m === 'scream') ? clamp(1.25 - (e.sd || 1500) / 1200, 0, 1) * (Math.abs(e.rel || 0) < 1.3 ? 1 : 0.5) : 0; o.glow = F ? F.glow : 0; o.ride = e.state === 'ride' ? clamp(F.D / SLBODY, 0.02, 1) : 0;
  o.hold = e.phase === 1 && N.m === 'hush' ? 0.25 : e.phase === 3 && c.m === 'scream' && c.t < 0.95 ? 0.35 : F && F.m === 'fall' ? (F.t < SLEEP.heart.beat + 0.7 ? 0.35 : 0.7) : e.gone ? 0.1 : 1; return o; // where it wants silence, everything else has to be quiet too
}
const slSO = { mode: '', vol: 0, rate: 1 };
function slScore() { // the music of this wave, see THRUST_MUSIC.score: nothing under the reef, a heavy march with the cables, a gallop in the chase, nothing at the end
  const e = game.state === 'play' && !game.title ? slBeast() : null; if (!e) return null; const o = slSO, c = e.ch; o.mode = 'rest'; o.vol = 0; o.rate = 1; if (e.state !== 'swim') return o;
  if (e.phase === 2 || (e.phase === 1 && e.nap.m === 'roar')) { o.mode = 'turn'; o.vol = e.flinch > 0 ? 0.6 : 1; o.rate = 1 + 0.07 * slCuts(e) + (e.rage > 0 ? 0.08 : 0); }
  else if (e.phase === 3 && !(c.m === 'scream' && c.t < 0.95)) { o.mode = 'hunt'; o.vol = c.m === 'run' || c.m === 'scream' ? 1 : 0.55; o.rate = 1.2 + 0.0024 * c.heat + 0.05 * c.round; } return o;
}
if (window.THRUST_SOUND && THRUST_SOUND.sleeper) THRUST_SOUND.sleeper(slVoice); if (window.THRUST_MUSIC) THRUST_MUSIC.score = slScore;

// ---------- its wave ----------
NEW_WAVES.sleeper = { boss: 'sleeper', rocks: 0.35, get thin() { return slNapOn() ? 0.01 : 0.45; }, mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, noPacks: true },
  field(count) { sleepBuild(); if (slNext() === 1) return slLie(count); const dir = Math.random() < 0.5 ? 1 : -1, s = Math.random() < 0.5 ? 1 : -1, at = game.w.sleep = { x: ship.x - dir * 1000, y: ship.y + s * 440, dir }; // it swims past the ship first, close enough to see how large it is
    for (let i = rocks.length - 1; i >= 0; i--) if (!this.clear(rocks[i].x, rocks[i].y)) dropRock(i); return count; },
  clear(x, y) { const q = game.w.sleep; if (!q || Math.abs(wrapDelta(y - q.y, WORLD_H)) > (q.nap ? 500 : 360)) return true; const u = wrapDelta(x - q.x, WORLD_W) * q.dir; return u > 1500 && u < WORLD_W - SLBODY - 200; }, // no rock in it, nor right in front of it
  setup() { const e = spawnSleeper(game.w.sleep); if (e.phase > 1 && e.phase < 4) sfx('slHunt', null, null, { v: 0.7 }); },
  done: () => !!game.w.beaten,
  camera: slCamera,
  points: slPoints, map: slMap };
LAB_ORDER.push('sleeper');
function slLie(count) { // where it sleeps: beside the ship, on the side the ship is not flying to, so that nobody comes out of the last wave into a wall
  const L = SLEEP.nap.lie, dir = Math.random() < 0.5 ? 1 : -1, s = Math.abs(ship.vy) > 60 ? -Math.sign(ship.vy) : -1, at = game.w.sleep = { x: ship.x + dir * L.D, y: ship.y + s * L.off, dir, nap: true, side: -s * dir };
  for (let i = rocks.length - 1; i >= 0; i--) if (!NEW_WAVES.sleeper.clear(rocks[i].x, rocks[i].y)) dropRock(i); const few = Math.round(count * SLEEP.nap.few); game.w.owed = count - few; return few;
}
const slNapLamp = (e, i, s) => { const N = e.nap; if (slHalf(N, i, s).on) return 0; if (N.m === 'hush') return 0; if (N.m === 'shake') return 1.3 * slEase(e.att ? e.att.t : 9, (7 - i) * 0.13, (7 - i) * 0.13 + 0.2); if (N.m === 'roar') return 1.3; const near = slBroken(e) >= SLEEP.nap.horns ? clamp(1.3 - foeDist({ x: e.b[i].cx, y: e.b[i].cy }, ship) / 620, 0, 1) : 0; return 0.10 + 0.16 * N.w[i] / N.amp + 0.7 * near; }; // the lamps on its bare flanks: dull, a little brighter with each breath, and later they know where the ship is
