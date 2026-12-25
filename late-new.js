// Thrust: the late options. Stiller, Limpet, The Reef, The Dredger and The Outrider. Loaded after waves-new.js: it adds to FOES,
// NEW_WAVES and LAB_ORDER, by the contracts at the top of foes.js and waves-new.js. In the campaign they come from wave 13 on.
// Two of them are not round. Such an enemy has a further function in FOES:
//   touch(e, x, y, r)   is something of radius r, at (x, y), in contact with it? For shots, instead of the circle.
'use strict';
Object.assign(FOE_ARRIVE, { dredger: 'dredgeCome', outrider: 'riderCome' });

// ---------- shapes that are not round: outlines in a body's own frame, as flat lists x, y, x, y ... ----------
const EDGE = { d: 0, nx: 0, ny: 0, i: 0, k: 0 }, LOC = [0, 0];
function toBody(b, x, y) { const dx = wrapDelta(x - b.x, WORLD_W), dy = wrapDelta(y - b.y, WORLD_H), c = Math.cos(b.a), s = Math.sin(b.a); LOC[0] = dx * c + dy * s; LOC[1] = dy * c - dx * s; return LOC; }
function nearEdge(P, x, y) { // the nearest place on an outline: how far (below 0 inside), which way is out, on which edge and how far along it
  let best = 1e18, inside = false; const n = P.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = P[j], ay = P[j + 1], bx = P[i], by = P[i + 1], ex = bx - ax, ey = by - ay, k = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), px = x - ax - ex * k, py = y - ay - ey * k, q = px * px + py * py;
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    if (q < best) { best = q; EDGE.i = j / 2; EDGE.k = k; EDGE.nx = px; EDGE.ny = py; if (q < 1e-6) { const l = Math.hypot(ex, ey) || 1; EDGE.nx = ey / l; EDGE.ny = -ex / l; } }
  }
  const l = Math.hypot(EDGE.nx, EDGE.ny) || 1, s = inside ? -1 : 1; EDGE.nx *= s / l; EDGE.ny *= s / l; EDGE.d = s * Math.sqrt(best); return EDGE;
}
function rayEdge(P, ox, oy, ux, uy, max) { // where a ray first meets an outline. -1 if it does not
  let best = max, hit = -1; const n = P.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = P[j] - ox, ay = P[j + 1] - oy, ex = P[i] - P[j], ey = P[i + 1] - P[j + 1], den = ux * ey - uy * ex; if (Math.abs(den) < 1e-9) continue;
    const t = (ax * ey - ay * ex) / den, u = (ax * uy - ay * ux) / den; if (t >= 0 && t < best && u >= 0 && u <= 1) { best = t; hit = t; }
  }
  return hit;
}
function offWall(e, N, reach, amount) { // the ship is thrown off a wall. N: from nearEdge, in the body's frame. Returns the speed it came in with
  const c = Math.cos(e.a), s = Math.sin(e.a), nx = N.nx * c - N.ny * s, ny = N.nx * s + N.ny * c, rx = wrapDelta(ship.x - e.x, WORLD_W), ry = wrapDelta(ship.y - e.y, WORLD_H), wx = e.vx - ry * (e.w || 0), wy = e.vy + rx * (e.w || 0);
  const vn = (ship.vx - wx) * nx + (ship.vy - wy) * ny, gap = reach - N.d; ship.x += nx * gap; ship.y += ny * gap;
  if (vn < 0) { const k = (1 + amount / 100) * vn; ship.vx -= k * nx; ship.vy -= k * ny; }
  if (amount && vn < -40) rollEnd('bounce'); // On a Roll. Without an amount it is only nudged along
  return -vn;
}
function wallHurts(e, v, most, kind) { // the price of hitting something that does not give
  if (v <= 40) return; hurtShip(clamp(P.shieldCost * v / 100, 0.5, most), 'bounce:machine'); limpetScrape(); if (e.block !== undefined) e.block = 0.15;
  sfx('thud', null, null, { impact: v }); game.jolt = Math.max(game.jolt || 0, clamp(v / 2500, 0, 0.25)); logEvent({ k: 'wall', on: kind, impact: Math.round(v) });
}
function offRock(e, P, r, reach) { // a loose thing is pushed out of an outline
  const L = toBody(e, r.x, r.y), N = nearEdge(P, L[0], L[1]); if (N.d >= reach) return false;
  const c = Math.cos(e.a), s = Math.sin(e.a), nx = N.nx * c - N.ny * s, ny = N.nx * s + N.ny * c, gap = reach - N.d; r.x = mod(r.x + nx * gap, WORLD_W); r.y = mod(r.y + ny * gap, WORLD_H);
  const vn = (r.vx - e.vx) * nx + (r.vy - e.vy) * ny; if (vn < 0) { r.vx -= 1.4 * vn * nx; r.vy -= 1.4 * vn * ny; } return true;
}

// ---------- Stiller: a buoy in whose field the engine gives half ----------
// Half of everything: half thrust for the ship in it, half strength for a laser on whatever lies in it. In its own wave it stands before its
// ore, on the side the ship comes from, and once that ore is gone it goes after the ship, to where the ship is heading.
const STILL = { r: 42, n: 6, field: 330, hp: 420, ram: 450, k: 0.5, gun: 0.6, dull: 0.5, wake: 1150, stand: 190, guard: 190, hunt: 300, need: 4 };
function stillAt(x, y) { for (const e of enemies) if (e.kind === 'stiller' && Math.hypot(wrapDelta(e.x - x, WORLD_W), wrapDelta(e.y - y, WORLD_H)) < STILL.field) return STILL.k; return 1; } // what is left of the thrust at a place
const stillDull = (r, dt) => { if (!enemies.some(e => e.kind === 'stiller' && foeDist(e, r) < STILL.field + r.hitR * 0.5)) return 1; if (game.state === 'play' && (dullT += dt) > 0.5) shipTip('dull'); return STILL.dull; }; // what is left of the laser on a rock
let dullT = 0;
const engineLeft = () => (enemies.some(e => e.kind === 'stiller') ? stillAt(ship.x, ship.y) : 1) * limpetDrag();
function spawnStiller(home) {
  const p = home || { x: rnd(0, WORLD_W), y: rnd(0, WORLD_H), vx: 0, vy: 0 };
  enemies.push({ id: ++enemyId, kind: 'stiller', x: mod(p.x, WORLD_W), y: mod(p.y, WORLD_H), vx: p.vx || 0, vy: p.vy || 0, a: rnd(0, 6.283), r: STILL.r, hp: STILL.hp * foeHull(), on: 0, near: 0, hum: 0, hitFlash: 0, block: 0, home: p.guard ? [p.x, p.y] : null, look: rnd(0, 1), hunt: false, said: 0 });
}
function stillMove(e, dt, alive, dx, dy, d) { // only the ones that guard ore
  if ((e.look -= dt) <= 0) { e.look = 1; const was = e.hunt; e.hunt = !rocks.some(r => r.material !== 'stone' && r.size > 1 && foeDist(r, { x: e.home[0], y: e.home[1] }) < 330); if (e.hunt && !was) { harkSay(e, tr('say.hunts'), '#dfe8f6', 1, 60); logEvent({ k: 'stillhunt' }); } }
  let tx, ty, v; if (e.hunt) { tx = dx + ship.vx * 1.1; ty = dy + ship.vy * 1.1; v = STILL.hunt; } // where the ship will be, not where it is
  else { tx = wrapDelta(e.home[0] - e.x, WORLD_W); ty = wrapDelta(e.home[1] - e.y, WORLD_H); v = STILL.guard; if (alive && d < STILL.wake) { const l = Math.hypot(wrapDelta(ship.x - e.home[0], WORLD_W), wrapDelta(ship.y - e.home[1], WORLD_H)) || 1; tx += wrapDelta(ship.x - e.home[0], WORLD_W) / l * STILL.stand; ty += wrapDelta(ship.y - e.home[1], WORLD_H) / l * STILL.stand; } }
  { const l = Math.hypot(tx, ty) || 1, ux = tx / l, uy = ty / l; if (l > 40) for (const r of rocks) { // round a rock, not against it
    const x = wrapDelta(r.x - e.x, WORLD_W), y = wrapDelta(r.y - e.y, WORLD_H), q = Math.hypot(x, y) || 1, al = x * ux + y * uy; if (q > r.hitR + e.r + 46 || al <= 0 || al > l + r.hitR) continue;
    const c = x * uy - y * ux; if (Math.abs(c) > r.hitR + e.r) continue; const s = c >= 0 ? 1 : -1, hug = q < r.hitR + e.r + 14 ? 0.35 : 0; tx = (-y / q * s - x / q * hug) * l; ty = (x / q * s - y / q * hug) * l; break; } }
  const l = Math.hypot(tx, ty) || 1, w = alive && game.state === 'play' ? v * Math.min(1, l / 90) : 0, k = 1 - Math.exp(-dt * 1.8); e.vx += (tx / l * w - e.vx) * k; e.vy += (ty / l * w - e.vy) * k;
}
FOES.stiller = { no: 15, col: '#d5dbe6', rgb: '205,215,232', dot: 5, arrow: false, boom: 150, ore: 9, score: 260, dieSfx: 'stillDie', waveOnly: true,
  mark: e => e.near > 0.5 ? 1 : 0,
  step(e, dt, alive, dx, dy, d) {
    if (e.home) stillMove(e, dt, alive, dx, dy, d);
    e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); e.a += (e.hunt ? 1.1 : 0.35) * dt; foeAside(e); if (e.block > 0) e.block -= dt;
    e.on = Math.min(1, e.on + dt * 1.5); const inside = alive && d < STILL.field; e.near += ((inside ? 1 : 0) - e.near) * (1 - Math.exp(-dt * 9));
    if (inside && !e.was) { sfx('stillIn', e.x, e.y); logEvent({ k: 'stilled', speed: Math.round(Math.hypot(ship.vx, ship.vy)) }); game.jolt = Math.max(game.jolt || 0, 0.08); shipTip('still'); } e.was = inside;
    if (inside && (e.hum -= dt) <= 0) { e.hum = 0.7; sfx('stillHum', e.x, e.y); }
    if (!alive || d >= e.r + SHIP_R) return;
    const v = -((ship.vx - e.vx) * dx + (ship.vy - e.vy) * dy) / d;
    if (v + ramEase() >= STILL.ram) { ramPay(); killEnemy(e, 'ram'); ship.vx *= 0.95; ship.vy *= 0.95; return; }
    if (v > 40) { hurtShip(Math.max(0.5, P.shieldCost * v / 100), 'bounce:machine'); e.block = 0.2; sfx('clang', null, null, { f: 120, v: clamp(v / 450, 0.3, 1) }); harkSay(e, tr('say.faster'), '#ffc98a'); logEvent({ k: 'stillbounce', impact: Math.round(v) }); }
    foeBounce(e, dx, dy, d, e.r + SHIP_R, P.bounce);
  },
  hurt(e, dmg, by) { if (by === 'gun' && !e.soft) { e.soft = true; const q = damageEnemy(e, dmg * STILL.gun, by); e.soft = false; return q; } }, // its field dulls the laser too
  see: () => ({ ram: STILL.ram, win: 40, lose: 16, hard: true, goal: 0.75, shoot: true }),
  under(c, e, x, y, V) {
    if (Math.abs(x - V.cx) > V.hw + STILL.field || Math.abs(y - V.cy) > V.hh + STILL.field) return;
    const R = STILL.field * (1 - (1 - e.on) ** 3); if (R < 50) return; // its first moment
    const q = e.near, g = c.createRadialGradient(x, y, R * 0.1, x, y, R); g.addColorStop(0, 'rgba(150,162,184,' + (0.10 + 0.05 * q) + ')'); g.addColorStop(0.8, 'rgba(150,162,184,' + (0.13 + 0.07 * q) + ')'); g.addColorStop(1, 'rgba(176,190,214,' + (0.20 + 0.10 * q) + ')');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(206,218,238,' + (0.22 + 0.2 * q) + ')'; // dust that hangs in it, dead still, while everything else drifts
    for (let i = 0; i < 90; i++) { const a = hash(e.id, i, 1) * 6.283, l = Math.sqrt(hash(e.id, i, 2)) * (R - 14), w = 1.2 + 2.6 * hash(e.id, i, 3) ** 2; c.fillRect(x + Math.cos(a) * l - w / 2, y + Math.sin(a) * l - w / 2, w, w); }
    const rim = c.createRadialGradient(x, y, R - 46, x, y, R); rim.addColorStop(0, 'rgba(196,210,234,0)'); rim.addColorStop(1, 'rgba(196,210,234,' + (0.26 + 0.2 * q) + ')'); c.strokeStyle = rim; c.lineWidth = 46; c.beginPath(); c.arc(x, y, R - 23, 0, 6.2832); c.stroke();
    c.strokeStyle = 'rgba(222,231,245,' + (0.5 + 0.35 * q) + ')'; c.lineWidth = 2 + 1.5 * q; c.beginPath(); c.arc(x, y, R, 0, 6.2832); c.stroke(); // a clear edge
  },
  model(e, x, y) { const fl = e.hitFlash > 0 ? 0.6 : e.block > 0 ? 0.25 : 0; rockGL.nextModel(); rockGL.drawPart(MODELS.stillBase, x, y, 0, 1.28, -e.a * 0.4, 0, 0, 0.5 + 0.5 * e.near, 0, fl); rockGL.drawPart(MODELS.stillVane, x, y, 4, 1.28, e.a, 0, 0, 0.65 + 0.35 * e.near, 0, fl); },
  draw(c, e, x, y) { c.globalCompositeOperation = 'lighter'; glow(c, '190,206,236', x, y, 150 + 50 * e.near, 0.22 + 0.2 * e.near); c.globalCompositeOperation = 'source-over';
    const dx = wrapDelta(ship.x - e.x, WORLD_W), dy = wrapDelta(ship.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1; if (d < 760 && game.state === 'play') cueMarks(c, x, y, 62, harkMeet(e, dx, dy, d) + ramEase() >= STILL.ram, '206,218,238'); } }; // green: a ram from here does it

// ---------- Limpet: small, and it holds on ----------
// It cannot swim as fast as the ship flies, so it leaps: close by it coils, keeping pace with the ship (the tell), then jumps at it, once and
// nearly straight. Some sit on rocks, on the side away from the ship, until it comes near or breaks the rock: a dashed ring marks those.
// Held, each takes 18 % of the thrust and drinks the shield. The way out is speed kept up (one goes every third of a second), or rock.
const LIMP = { r: 16, hp: 15, speed: 520, ram: 650, most: 3, drag: 0.18, drain: 4, tear: 700, each: 0.33, near: 330, wake: 270, coil: 0.5, leap: 820, bend: 1500, last: 0.55, rest: 1.6, nests: 6, crew: 3, bow: 420 };
let limpetT = 0;
const limpetsOn = () => { let n = 0; for (const e of enemies) if (e.kind === 'limpet' && e.state === 'stuck') n++; return n; };
const limpetDrag = () => 1 - LIMP.drag * limpetsOn();
function spawnLimpets(n, from, quiet) { const p = from || spawnAway(1250); for (let i = 0; i < n; i++) enemies.push({ id: ++enemyId, kind: 'limpet', x: mod(p[0] + rnd(-90, 90), WORLD_W), y: mod(p[1] + rnd(-90, 90), WORLD_H), vx: 0, vy: 0, a: rnd(0, 6.283), r: LIMP.r, hp: LIMP.hp, state: 'fly', at: 0, off: 0, t: 0, ph: rnd(0, 6.283), hitFlash: 0, block: 0 }); if (!quiet) logEvent({ k: 'espawn', kind: 'limpet', n }); }
function limpetNest(r, n) { // n of them on a rock
  for (let i = 0; i < n; i++) { spawnLimpets(1, [r.x, r.y], true); const e = enemies[enemies.length - 1]; e.state = 'perch'; e.rock = r; e.side = (i - (n - 1) / 2) * 0.62; e.pa = rnd(0, 6.283); }
}
function limpetNests(first) { // keeps a number of rocks inhabited; later ones out of sight
  const has = new Set(enemies.filter(e => e.kind === 'limpet' && e.state === 'perch').map(e => e.rock)); let n = LIMP.nests - has.size;
  const free = rocks.filter(r => r.size === 3 && !has.has(r) && !r.lode && foeDist(r, ship) > (first ? 620 : 1150)).sort((a, b) => foeDist(a, ship) - foeDist(b, ship));
  for (let i = 0; i < free.length && n > 0; i++) { if ([...has].some(q => foeDist(q, free[i]) < 520)) continue; has.add(free[i]); limpetNest(free[i], LIMP.crew); n--; }
}
const limpetReady = (e, d, room) => d < room && !(e.off > 0) && game.state === 'play' && enemies.reduce((n, o) => n + (o.kind === 'limpet' && (o.state === 'coil' || o.state === 'leap') ? 1 : 0), limpetsOn()) < LIMP.most + 1;
const limpetGlow = () => !LAB && game.wave < 20 && waveNow().glow || LIMP.coil; // the first meeting gives more warning
function limpetCoil(e) { e.state = 'coil'; e.glow = limpetGlow(); e.t = e.glow * rnd(0.9, 1.25); e.rock = null; sfx('limpCoil', e.x, e.y); logEvent({ k: 'limpcoil' }); }
function limpetOff(e, by) { // torn away: it breaks up behind the ship
  const a = ship.a + e.at; e.state = 'fly'; e.vx = ship.vx * 0.4 + Math.cos(a) * 240; e.vy = ship.vy * 0.4 + Math.sin(a) * 240; logEvent({ k: 'limpoff', by }); sfx('limpTear', e.x, e.y); killEnemy(e, by); }
function limpetScrape() { let n = 0; for (const e of enemies.slice()) if (e.kind === 'limpet' && e.state === 'stuck') { limpetOff(e, 'rock'); n++; } return n; } // the hull has touched something hard: all of them go
function limpetMeets(e, dx, dy, d, shipSpeed) { // it touches the ship: run down by the bow, or it holds on
  const own = -(ship.vx * dx + ship.vy * dy) / d, rel = Math.hypot(ship.vx - e.vx, ship.vy - e.vy); // a leap is fast by itself: there only the ship's own speed into it counts
  if ((e.state === 'fly' ? rel + ramEase() >= LIMP.ram : own + ramEase() >= LIMP.bow && Math.cos(ship.a) * -dx + Math.sin(ship.a) * -dy > 0.8 * d) || ship.sledge > 0) { ramPay(2); killEnemy(e, 'ram'); return; }
  if (limpetsOn() >= LIMP.most) { e.state = 'fly'; e.off = 1; e.vx = ship.vx * 0.5 - dx / d * 260; e.vy = ship.vy * 0.5 - dy / d * 260; return; } // no room left
  e.state = 'stuck'; e.at = wrapAngle(Math.atan2(-dy, -dx) - ship.a);
  for (let k = 0; k < 4; k++) for (const o of enemies) if (o !== e && o.kind === 'limpet' && o.state === 'stuck') { const q = wrapAngle(e.at - o.at); if (Math.abs(q) < 1.25) e.at = wrapAngle(o.at + (q < 0 ? -1.25 : 1.25)); } // side by side, not on top of each other
  limpetT = LIMP.each; ship.vx *= 0.88; ship.vy *= 0.88; game.jolt = Math.max(game.jolt || 0, 0.12); sfx('limpBite'); logEvent({ k: 'limpon', n: limpetsOn(), speed: Math.round(shipSpeed) });
}
FOES.limpet = { no: 16, col: '#ff8f78', rgb: '255,140,112', dot: 3, arrow: true, boom: 46, ore: 1, score: 40, dieSfx: 'limpDie', waveOnly: true,
  mark: e => ({ stuck: 1, perch: 2, coil: 3, leap: 4 }[e.state] || 0),
  step(e, dt, alive, dx, dy, d, shipSpeed) {
    if (e.off > 0) e.off -= dt;
    if (e.state === 'perch') { // it creeps round to the far side of its rock
      const r = e.rock; if (rocks.indexOf(r) < 0) { e.vx = r.vx + Math.cos(e.pa) * 120; e.vy = r.vy + Math.sin(e.pa) * 120; if (alive && d < 800) limpetCoil(e); else e.state = 'fly'; return; } // its rock is gone
      const sx = wrapDelta(ship.x - r.x, WORLD_W), sy = wrapDelta(ship.y - r.y, WORLD_H), sd = Math.hypot(sx, sy), want = Math.atan2(-sy, -sx) + e.side, q = wrapAngle(want - e.pa); if (sd < 1500) e.pa += clamp(q, -1.1 * dt, 1.1 * dt);
      e.x = mod(r.x + Math.cos(e.pa) * (r.hitR + 5), WORLD_W); e.y = mod(r.y + Math.sin(e.pa) * (r.hitR + 5), WORLD_H); e.vx = r.vx; e.vy = r.vy; e.a = e.pa + 1.57;
      if (alive && limpetReady(e, sd - r.hitR, LIMP.wake)) limpetCoil(e); return;
    }
    if (e.state === 'coil') { // the tell: it keeps pace and shows where it will go
      e.t -= dt; const k = 1 - Math.exp(-dt * 7); e.vx += (ship.vx * 0.94 - e.vx) * k; e.vy += (ship.vy * 0.94 - e.vy) * k; e.a = Math.atan2(dy, dx); e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); foeAside(e);
      if (!alive || d > 620) { e.state = 'fly'; e.off = 0.6; return; }
      if (e.t <= 0) { e.state = 'leap'; e.t = LIMP.last; e.vx = ship.vx + dx / d * LIMP.leap; e.vy = ship.vy + dy / d * LIMP.leap; sfx('limpLeap', e.x, e.y); }
      if (d < e.r + SHIP_R + 4) limpetMeets(e, dx, dy, d, shipSpeed); return;
    }
    if (e.state === 'leap') { // it can bend its jump a little: a hard turn or a burst of thrust gets away
      e.t -= dt; e.vx += dx / d * LIMP.bend * dt; e.vy += dy / d * LIMP.bend * dt; e.a = Math.atan2(e.vy - ship.vy, e.vx - ship.vx); e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H);
      if (rocks.some(r => foeDist(r, e) < r.hitR + 6)) { killEnemy(e, 'rock'); return; } // it splashes on a rock in between
      if (e.t <= 0) { e.state = 'fly'; e.off = LIMP.rest; logEvent({ k: 'limpmiss' }); return; }
      if (alive && d < e.r + SHIP_R + 4) limpetMeets(e, dx, dy, d, shipSpeed); return;
    }
    if (e.state === 'stuck') {
      if (!alive) { e.state = 'fly'; return; }
      const a = ship.a + e.at; e.x = mod(ship.x + Math.cos(a) * 25, WORLD_W); e.y = mod(ship.y + Math.sin(a) * 25, WORLD_H); e.vx = ship.vx; e.vy = ship.vy; e.a = a + Math.PI;
      ledAdd('lost', 'limpet', Math.min(ship.shield, LIMP.drain * dt)); ship.shield = Math.max(0, ship.shield - LIMP.drain * dt); ship.regenWait = Math.max(ship.regenWait, 0.4); // it drinks the shield, never the hull
      if (e === enemies.find(o => o.kind === 'limpet' && o.state === 'stuck')) { // the first one keeps the clock for all
        if (shipSpeed >= LIMP.tear || ship.sledge > 0) { limpetT -= dt; if (limpetT <= 0) { limpetT = LIMP.each; limpetOff(e, 'speed'); if (!limpetsOn()) foeSay(tr('say.loose'), '#9dffc4'); } } else limpetT = Math.min(LIMP.each, limpetT + dt); }
      return;
    }
    if (alive) { // it swims after the ship with a little lead, in short strokes, and keeps off the others
      const lead = Math.min(0.6, d / 900), tx = dx + ship.vx * lead, ty = dy + ship.vy * lead, tl = Math.hypot(tx, ty) || 1, stroke = 620 + 520 * Math.max(0, Math.sin(simTime * 7 + e.ph)); let ax = tx / tl, ay = ty / tl;
      for (const o of enemies) if (o !== e && o.kind === 'limpet' && o.state === 'fly') { const ox = wrapDelta(e.x - o.x, WORLD_W), oy = wrapDelta(e.y - o.y, WORLD_H), od = Math.hypot(ox, oy) || 1; if (od < 70) { ax += ox / od * (1 - od / 70) * 1.5; ay += oy / od * (1 - od / 70) * 1.5; } }
      const v = Math.hypot(e.vx, e.vy); if (v > 60) for (const r of rocks) { const rx = wrapDelta(r.x - e.x, WORLD_W), ry = wrapDelta(r.y - e.y, WORLD_H), al = (rx * e.vx + ry * e.vy) / v; if (al < 0 || al > 200 + r.hitR) continue; const side = (rx * e.vy - ry * e.vx) / v; if (Math.abs(side) < r.hitR + 30) { const k = side >= 0 ? 1 : -1; ax -= e.vy / v * k * 1.2; ay += e.vx / v * k * 1.2; break; } }
      e.vx += ax * stroke * dt; e.vy += ay * stroke * dt; const v2 = Math.hypot(e.vx, e.vy); if (v2 > LIMP.speed) { e.vx *= LIMP.speed / v2; e.vy *= LIMP.speed / v2; }
    }
    const f = Math.exp(-dt * 0.5); e.vx *= f; e.vy *= f; e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); foeAside(e);
    const want = Math.atan2(e.vy, e.vx); e.a = wrapAngle(e.a + clamp(wrapAngle(want - e.a), -7 * dt, 7 * dt));
    if (alive && limpetReady(e, d, LIMP.near)) { limpetCoil(e); return; }
    if (alive && d < e.r + SHIP_R + 4 && !(e.off > 0)) limpetMeets(e, dx, dy, d, shipSpeed);
  },
  sledge: e => e.state !== 'stuck' && foeDist(e, ship) < e.r + SHIP_R + 8 ? 'die' : null,
  beam(e, ox, oy, ca, sa, wide = 0) { // the ones on the hull are behind the muzzle
    if (e.state === 'stuck') return null; const dx = wrapDelta(e.x - ox, WORLD_W), dy = wrapDelta(e.y - oy, WORLD_H), along = dx * ca + dy * sa, off = Math.abs(dx * sa - dy * ca), r = e.r + Math.max(0, along) * 0.03 + wide;
    return off < r && along > 0 && along < beamReach() ? { d: Math.max(0, along - e.r) } : null;
  },
  see: e => e.state === 'stuck' || e.state === 'perch' ? null : ({ ram: LIMP.ram, win: 9, lose: 9, shoot: true }),
  model(e, x, y) {
    const on = e.state === 'stuck', s = Math.sin(simTime * (on ? 9 : 14) + e.ph), sc = 1.25; if (on) return; // the ones that hold on are drawn over the ship
    rockGL.nextModel(); rockGL.drawPart(MODELS.limpBody, x, y, 0, sc, e.a, 0, 0.1 * s, 0.8 + 0.2 * s, 0, e.hitFlash > 0 ? 0.7 : 0);
    for (let i = -1; i <= 1; i++) rockGL.drawPart(MODELS.limpLeg, x - Math.cos(e.a) * 9, y - Math.sin(e.a) * 9, -2, sc, e.a + Math.PI + i * 0.5 + 0.3 * Math.sin(simTime * 14 + e.ph + i), 0, 0, 0, 0, 0);
  },
  under(c, e, x, y, V) { if (e.state === 'perch' && e.side <= -0.3 || e.state === 'perch' && LIMP.crew < 2) { const r = e.rock, X = V.nx(r.x), Y = V.ny(r.y), R = r.hitR + 26; if (Math.abs(X - V.cx) > V.hw + R || Math.abs(Y - V.cy) > V.hh + R) return; // an inhabited rock
    const p = 0.5 + 0.5 * Math.sin(simTime * 3 + e.ph), near = clamp((LIMP.wake + 260 - foeDist(r, ship) + r.hitR) / 260, 0, 1); ENV_BG.glow('255,120,90', X, Y, R * 3, 0.16 + 0.12 * p + 0.25 * near); c.strokeStyle = 'rgba(255,143,120,' + (0.45 + 0.2 * p + 0.35 * near).toFixed(3) + ')'; c.lineWidth = 2.5 + 2 * near; c.setLineDash([12, 12]); c.lineDashOffset = simTime * (14 + 60 * near); c.beginPath(); c.arc(X, Y, R, 0, 6.2832); c.stroke(); c.setLineDash([]); } },
  draw(c, e, x, y) {
    if (e.state === 'stuck') return; c.globalCompositeOperation = 'lighter'; glow(c, '255,120,90', x, y, 62, e.state === 'perch' ? 0.6 : 0.35);
    if (e.state === 'coil') { const k = clamp(1 - e.t / (e.glow || LIMP.coil), 0, 1), dx = wrapDelta(ship.x - e.x, WORLD_W), dy = wrapDelta(ship.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; glow(c, '255,190,150', x, y, 60 + 70 * k, 0.9); // a ring that closes in on it, and the line it will take
      c.strokeStyle = 'rgba(255,170,140,' + (0.5 + 0.5 * k).toFixed(3) + ')'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 22 + 46 * (1 - k), 0, 6.2832); c.stroke(); c.lineWidth = 3; c.setLineDash([10, 9]); c.lineDashOffset = -simTime * 120; c.beginPath(); c.moveTo(x + ux * 24, y + uy * 24); c.lineTo(x + ux * Math.max(24, d - 46), y + uy * Math.max(24, d - 46)); c.stroke(); c.setLineDash([]); }
    if (e.state === 'leap') { const vx = e.vx - ship.vx, vy = e.vy - ship.vy, v = Math.hypot(vx, vy) || 1; c.strokeStyle = 'rgba(255,170,140,0.8)'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - vx / v * 74, y - vy / v * 74); c.stroke(); } } };
function limpetsOnHull(x, y) { // after the ship's own model: they sit on top of it
  for (const e of enemies) if (e.kind === 'limpet' && e.state === 'stuck') { const a = ship.a + e.at, s = Math.sin(simTime * 9 + e.ph), px = x + Math.cos(a) * (23 + s), py = y + Math.sin(a) * (23 + s); rockGL.nextModel(); rockGL.drawPart(MODELS.limpBody, px, py, 0, 1.12, a + Math.PI, 0, 0, 0.6 + 0.6 * Math.max(0, s), 0, 0);
    for (let i = -1; i <= 1; i++) rockGL.drawPart(MODELS.limpLeg, px - Math.cos(a) * 3, py - Math.sin(a) * 3, 3, 0.95, a + Math.PI + i * 0.9, 0, 0, 0, 0, 0); }
}

// ---------- The Reef: slabs of rock, 700 by 260, of three shapes, with an ore crust that peels ----------
const REEF = { n: 3, walls: 6, // n: shapes, each a heavy mesh. walls: how many stand in the field
  half: 130, long: 350, near: 80, speed: 450, back: 12, melt: 0.22, value: 5, kinds: [['gold', '#ffc23c', '255,190,70', [0.62, 0.36, 0.06]], ['crystal', '#40f2d9', '70,240,215', [0.10, 0.50, 0.44]], ['rust', '#ff7a30', '255,126,58', [0.55, 0.17, 0.05]]] };
let reefShapes = null;
function reefBuild(upto = REEF.n) { // three rock bodies made from a finely divided sphere: pushed out to a long slab, then broken up by noise that is not stretched with it
  reefShapes = reefShapes || []; if (reefShapes.length >= Math.min(REEF.n, upto)) return reefShapes;
  const grad = (x, y, z, s) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), q = v => v * v * (3 - 2 * v), fx = q(x - xi), fy = q(y - yi), fz = q(z - zi), h = (a, b, c) => hash(xi + a + 57 * (zi + c), yi + b, s), l = (a, b, t) => a + (b - a) * t; return l(l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy), l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy), fz) - 0.5; };
  for (let n = reefShapes.length; n < upto; n++) {
    const look = [rockLook(BASALT, { shape: 'round', craters: 0, lumps: 0, ridge: 0, strata: { freq: 5, tone: [2.4, 2.2, 2.0] } }), rockLook(SLATE, { shape: 'round', craters: 0, lumps: 0, ridge: 0 }), rockLook(STONE, { shape: 'round', craters: 0, lumps: 0, ridge: 0, strata: { freq: 7, tone: [0.45, 0.42, 0.42] } })][n];
    const m = R3.build(900 + n * 31, look, 6), V = m.S.nv, D = m.S.dirs, p = m.pos, seed = 11 + n * 7, A = REEF.long / REEF.half, bend = [0.16, -0.12, 0.09][n], holes = []; for (let i = 0; i < 13; i++) holes.push([(hash(n, i, 31) - 0.5) * 2 * A * 0.86, (hash(n, i, 32) - 0.5) * 1.5, 0.10 + 0.34 * hash(n, i, 33) ** 2.2]);
    for (let i = 0; i < V; i++) {
      const x = D[i * 3], y = D[i * 3 + 1], z = D[i * 3 + 2], k = Math.pow(Math.abs(x) ** 3.6 + Math.abs(y) ** 3.6 + Math.abs(z) ** 3.6, -1 / 3.6), bx = x * k * A, by = y * k, bz = z * k * 0.55;
      const big = grad(bx * 0.95 + seed, by * 0.95, bz * 0.95, seed), mid = grad(bx * 2.3, by * 2.3 + seed, bz * 2.3, seed + 3), ridge = 1 - Math.abs(2 * grad(bx * 1.5 + 9, by * 1.5, bz * 1.5 + seed, seed + 5)) * 1.6, fine = grad(bx * 6, by * 6, bz * 6, seed + 9);
      const out = 0.50 * big + 0.26 * mid + 0.10 * ridge + 0.09 * fine - 0.06; p[i * 3] = bx + x * out; p[i * 3 + 1] = by * (1 - 0.10 * (bx / A) ** 2) + y * out + bend * Math.cos(bx * 0.9) - bend * 0.5;
      // its face: broken ledges, a few long clefts, craters, and rubble, tall enough to throw shade
      const w = grad(bx * 1.1 + 20, by * 1.1, seed, seed + 13), ledge = grad(bx * 0.8 + 3 * w, by * 2.1 + 2 * w, seed, seed + 15) * 5, st = Math.floor(ledge) + Math.min(1, (ledge - Math.floor(ledge)) * 3.2), cleft = Math.max(0, 1 - Math.abs(grad(bx * 0.75 + 5, by * 0.9 + w, seed, seed + 17)) * 11), rough = grad(bx * 4.2, by * 4.2, bz * 4.2, seed + 19) + 0.55 * grad(bx * 10, by * 10, bz * 10, seed + 21);
      let pitZ = 0; for (const h of holes) { const d = Math.hypot(bx - h[0], by - h[1]) / h[2]; if (d < 1.35) pitZ += d < 1 ? h[2] * (0.42 * d * d - 0.34) : h[2] * 0.08 * (1.35 - d) / 0.35; }
      p[i * 3 + 2] = bz + z * (out * 0.5 + 0.105 * st - 0.30 * cleft + 0.20 * rough + pitZ);
      const rim = clamp(1 - Math.min(1 - Math.abs(by) * 0.98, (A - Math.abs(bx)) * 0.9) / 0.42, 0, 1), vein = clamp((0.13 - Math.abs(grad(bx * 1.9 + 31, by * 1.9 + 2 * w, bz, seed + 23))) * 11, 0, 1) * rim, pit = (0.5 + 0.75 * clamp(0.5 + 0.9 * rough + 0.13 * st, 0, 1)) * (1 - 0.55 * cleft);
      for (let q = 0; q < 3; q++) m.col[i * 3 + q] = m.col[i * 3 + q] * pit * (1 - vein) + REEF.kinds[n][3][q] * vein; m.gloss[i] = Math.max(m.gloss[i] * (1 - vein), 0.75 * vein); if (m.glow) m.glow[i] = 0; // seams of its ore run in from the rim
    }
    const F = m.S.faces, N = m.nor; N.fill(0);
    for (let i = 0; i < m.S.nf; i++) { const a = F[i * 3] * 3, b = F[i * 3 + 1] * 3, c = F[i * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = (uy * vz - uz * vy) * m.flip, y = (uz * vx - ux * vz) * m.flip, z = (ux * vy - uy * vx) * m.flip; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    for (let i = 0; i < V; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
    m.meanR = 1;
    const B = 72, rad = new Float32Array(B), O = []; // its outline from above, which is also what is solid
    for (let i = 0; i < V; i++) { const x = p[i * 3] / A, y = p[i * 3 + 1], q = Math.floor(((Math.atan2(y, x) / 6.28319 + 1) % 1) * B) % B, l = Math.hypot(x, y); if (l > rad[q]) rad[q] = l; }
    for (let i = 0; i < B; i++) { const a = (i + 0.5) / B * 6.28319, l = rad[i] || rad[(i + 1) % B]; O.push(Math.cos(a) * l * A * REEF.half, Math.sin(a) * l * REEF.half); }
    const seg = []; let len = 0; const L = []; for (let i = 0; i < B; i++) { const j = (i + 1) % B, l = Math.hypot(O[j * 2] - O[i * 2], O[j * 2 + 1] - O[i * 2 + 1]); L.push(l); len += l; }
    const count = Math.round(len / 60), st = len / count; let at = st / 2, i = 0, gone = 0; for (let k = 0; k < count; k++, at += st) { while (gone + L[i] < at) { gone += L[i]; i++; } const j = (i + 1) % B, q = (at - gone) / L[i], ex = O[j * 2] - O[i * 2], ey = O[j * 2 + 1] - O[i * 2 + 1]; seg.push({ x: O[i * 2] + ex * q, y: O[i * 2 + 1] + ey * q, a: Math.atan2(-ex, ey) }); }
    reefShapes.push({ mesh: rockGL ? rockGL.addMesh(m) : null, P: O, seg });
  }
  return reefShapes;
}
const reefMore = () => { const n = reefShapes ? reefShapes.length : 0; if (n >= REEF.n) return false; reefBuild(n + 1); return true; }; // one more slab while the loading bar is up: each takes a moment to make
function reefPeel(e, g, by) { // one stretch of crust, 60 long, comes away
  g.amt = 0; g.t = REEF.back + rnd(0, 1.5); const c = Math.cos(e.a), s = Math.sin(e.a), K = REEF.kinds[e.n], q = g.at, x = e.x + q.x * c - q.y * s, y = e.y + q.x * s + q.y * c, na = e.a + q.a;
  ores.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: Math.cos(na) * 120, vy: Math.sin(na) * 120, age: 0, life: P.oreLife * 1.4, value: REEF.value, color: K[1], pulled: by === 'skim', crust: 1, ph: rnd(0, 6.283) });
  burst(x, y, 7, 330, K[1], 0.45); for (let i = 0; i < 3; i++) particles.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: ship.vx * 0.3 + Math.cos(na) * rnd(40, 200) + rnd(-80, 80), vy: ship.vy * 0.3 + Math.sin(na) * rnd(40, 200) + rnd(-80, 80), age: 0, life: rnd(0.4, 0.8), color: K[1], size: rnd(4, 9), spin: rnd(-9, 9) });
}
FOES.slab = { no: 17, col: '#ffc98a', rgb: '255,201,138', dot: 1, arrow: false, boom: 0, ore: 0, score: 0, dieSfx: 'rock', waveOnly: true, noBurst: true,
  mark: e => Math.round(e.a * 57.3),
  step(e, dt, alive, dx, dy, d, shipSpeed) {
    e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); e.a += e.w * dt; const shape = reefShapes[e.n];
    for (const g of e.seg) if (g.amt < 1) { if (g.t > 0) g.t -= dt; else g.amt = Math.min(1, g.amt + dt / 1.5); }
    for (const r of rocks) if (foeDist(e, r) < e.r + r.hitR) offRock(e, shape.P, r, r.hitR * 0.92);
    for (const o of enemies.slice()) if (o !== e && o.kind !== 'slab' && o.state !== 'stuck' && foeDist(e, o) < e.r + o.r) { const L = toBody(e, o.x, o.y); if (nearEdge(shape.P, L[0], L[1]).d < o.r * 0.7) { if (o.kind === 'hound') killEnemy(o, 'rock'); else offRock(e, shape.P, o, o.r); } } // a Hound that follows you too close ends on the wall
    for (const p of pickups) if (foeDist(e, p) < e.r + 20) offRock(e, shape.P, p, 24);
    if (e.peel > 0) e.peel -= dt;
    if (!alive || d > e.r + 120) return;
    const L = toBody(e, ship.x, ship.y), lx = L[0], ly = L[1], N = nearEdge(shape.P, lx, ly), clear = N.d - SHIP_R;
    e.skim = clear < REEF.near && shipSpeed >= REEF.speed ? 1 : 0; e.gap = clear;
    if (e.skim) for (const g of e.seg) if (g.amt > 0.95 && Math.hypot(g.at.x - lx, g.at.y - ly) < SHIP_R + REEF.near + 6) { // close and fast: what is beside the ship peels
      reefPeel(e, g, 'skim'); e.run = (e.peel > 0 ? e.run : 0) + 1; e.peel = 0.35; sfx('reefPeel', null, null, { n: e.run }); logEvent({ k: 'peel', by: 'skim', n: e.run }); }
    if (clear >= 0) return;
    const v = offWall(e, N, SHIP_R, P.bounceLarge); if (ship.sledge > 0) sledgeStop(); wallHurts(e, v, 40, 'reef');
  },
  hurt(e, dmg, by) { // a Blast or a Lance shakes the crust off, it does not go to waste
    if (by !== 'blast' && by !== 'lance' && by !== 'sledge') return false; const c = Math.cos(e.a), s = Math.sin(e.a);
    for (const g of e.seg) { if (g.amt < 0.95) continue; const x = e.x + g.at.x * c - g.at.y * s, y = e.y + g.at.x * s + g.at.y * c; if (by === 'blast' ? foeDist({ x, y }, BLOW) < blastR() : by === 'sledge' ? BLOW.cone(x, y, 0) : beamOff(x, y) < 70) { reefPeel(e, g, by); logEvent({ k: 'peel', by, n: 1 }); } }
    return false;
  },
  touch(e, x, y, r) { if (foeDist(e, { x, y }) > e.r + r) return false; const L = toBody(e, x, y); return nearEdge(reefShapes[e.n].P, L[0], L[1]).d < r; },
  sledge: () => null, pellet: () => true, // the wall itself ends the run, in step
  beam(e, ox, oy, ca, sa) {
    const L = toBody(e, ox, oy), x = L[0], y = L[1], c = Math.cos(e.a), s = Math.sin(e.a), t = rayEdge(reefShapes[e.n].P, x, y, ca * c + sa * s, sa * c - ca * s, beamReach());
    if (t < 0) return null; HITAT[0] = x + (ca * c + sa * s) * t; HITAT[1] = y + (sa * c - ca * s) * t; return { d: t, blocked: true, part: 'wall', ang: Math.atan2(HITAT[1], HITAT[0]) };
  },
  lit(e, dt, h) { // the laser melts it off, at about a third of the pace, and it has to be collected
    const L = toBody(e, ship.x + Math.cos(ship.a) * (26 + h.d), ship.y + Math.sin(ship.a) * (26 + h.d)); let best = null, bd = 60; for (const g of e.seg) { const q = Math.hypot(g.at.x - L[0], g.at.y - L[1]); if (g.amt > 0.95 && q < bd) { bd = q; best = g; } }
    if (best && (best.cut = (best.cut || 0) + dt * beamDps() / 205) > REEF.melt) { best.cut = 0; reefPeel(e, best, 'gun'); sfx('reefPeel', e.x, e.y, { n: 1 }); logEvent({ k: 'peel', by: 'gun', n: 1 }); }
  },
  see(e) { // for the bot: a wall made of circles, and a line of ore just off it
    const out = [], c = Math.cos(e.a), s = Math.sin(e.a), X = wrapDelta(e.x - ship.x, WORLD_W), Y = wrapDelta(e.y - ship.y, WORLD_H);
    for (let i = -4; i <= 4; i++) { const x = i * 62; out.push({ x: X + x * c, y: Y + x * s, r: Math.abs(i) === 4 ? 104 : 126, ram: 1e9, win: 0, lose: 60, hard: true, vx: e.vx, vy: e.vy }); }
    for (const g of e.seg) if (g.amt > 0.95) { const x = g.at.x + Math.cos(g.at.a) * 66, y = g.at.y + Math.sin(g.at.a) * 66; out.push({ k: 'skim', x: X + x * c - y * s, y: Y + x * s + y * c, vx: e.vx, vy: e.vy, r: 0, value: 3 }); }
    return out;
  },
  model(e, x, y) { rockGL.draw(reefShapes[e.n].mesh, x, y, REEF.half, SPIN_Z, e.a, 0, 0, 1, 0, 1); },
  draw(c, e, x, y, V) {
    const ca = Math.cos(e.a), sa = Math.sin(e.a), K = REEF.kinds[e.n], seen = (px, py) => Math.abs(px - V.cx) < V.hw + 40 && Math.abs(py - V.cy) < V.hh + 40;
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < e.seg.length; i++) { const g = e.seg[i]; if (g.amt <= 0) continue; const px = x + g.at.x * ca - g.at.y * sa, py = y + g.at.x * sa + g.at.y * ca; if (seen(px, py)) glow(c, K[2], px, py, 120, (0.26 + 0.06 * Math.sin(simTime * 2 + i)) * g.amt); }
    if (e.gap < 200 && game.state === 'play') { // the line to stay inside, only when the ship is near
      const k = clamp((200 - e.gap) / 120, 0, 1), hot = e.skim, n = e.seg.length; c.globalCompositeOperation = 'source-over'; c.strokeStyle = hot ? 'rgba(' + K[2] + ',0.7)' : 'rgba(226,232,240,' + (0.4 * k).toFixed(3) + ')'; c.lineWidth = hot ? 3 : 2; c.setLineDash([9, 13]); c.beginPath(); let pen = false, qx = 0, qy = 0;
      for (let i = 0; i <= n + 2; i++) { const o = REEF.near + SHIP_R; let lx = 0, ly = 0; for (let j = -2; j <= 2; j++) { const g = e.seg[(i + j + n) % n].at; lx += (g.x + Math.cos(g.a) * o) / 5; ly += (g.y + Math.sin(g.a) * o) / 5; } // evened out over five stretches
        const px = x + lx * ca - ly * sa, py = y + lx * sa + ly * ca, near = Math.hypot(px - ship.x, py - ship.y) < 330; if (near) { if (pen) c.quadraticCurveTo(qx, qy, (qx + px) / 2, (qy + py) / 2); else c.moveTo(px, py); } pen = near; qx = px; qy = py; } c.stroke(); c.setLineDash([]); }
  } };
const HITAT = [0, 0], SPIN_Z = [0, 0, 1], beamOff = (x, y) => { const dx = wrapDelta(x - ship.x, WORLD_W), dy = wrapDelta(y - ship.y, WORLD_H); return dx * BLOW.ca + dy * BLOW.sa > 0 ? Math.abs(dx * BLOW.sa - dy * BLOW.ca) : 1e9; };
function reefCrust(V) { // on the lit layer: clusters of crystal along the edge, only those in view
  for (const e of enemies) if (e.kind === 'slab') { const ca = Math.cos(e.a), sa = Math.sin(e.a), x = V.nx(e.x), y = V.ny(e.y); if (Math.abs(x - V.cx) > V.hw + 400 || Math.abs(y - V.cy) > V.hh + 400) continue; const M = MODELS[['crustGold', 'crustCrys', 'crustRust'][e.n]]; rockGL.nextModel();
    for (let i = 0; i < e.seg.length; i++) { const g = e.seg[i]; if (g.amt <= 0.02) continue; const px = x + g.at.x * ca - g.at.y * sa, py = y + g.at.x * sa + g.at.y * ca; if (Math.abs(px - V.cx) > V.hw + 40 || Math.abs(py - V.cy) > V.hh + 40) continue; rockGL.drawPart(M, px - Math.cos(e.a + g.at.a) * 7, py - Math.sin(e.a + g.at.a) * 7, 2, g.amt * (0.92 + 0.3 * hash(e.n, i, 4)), e.a + g.at.a + (hash(e.n, i, 5) - 0.5) * 0.5, 0, 0, (0.55 + 0.2 * Math.sin(simTime * 2.4 + i * 1.7)) * (g.cut ? 1 + 3 * g.cut : 1), 0, 0); } }
}

// ---------- their waves ----------
Object.assign(NEW_WAVES, {
  labstill: { rocks: 0.85, quota: 1.25, plain: true,
    need: { kind: 'stiller', n: STILL.need, name: 'need.stiller' },
    points: () => nearestFoe('stiller', 13),
    mix: { sentries: 0, burrs: 1, mags: 0, spans: 0, couriers: 0, packScale: 0.6 },
    field(count) { // six of them, each in the middle of its own ring of rich rocks
      const set = clearOfShip(() => { const off = rnd(0, WORLD_W), set = []; for (let i = 0; i < STILL.n; i++) set.push({ x: mod(off + i * WORLD_W / STILL.n + rnd(-90, 90), WORLD_W), y: mod((i % 2 ? 0.73 : 0.27) * WORLD_H + rnd(-220, 220), WORLD_H) }); return set; });
      for (let i = rocks.length - 1; i >= 0; i--) if (set.some(q => foeDist(q, rocks[i]) < 330)) dropRock(i);
      for (const q of set) { stillRocks(q); q.guard = true; } game.w.still = set; return Math.max(4, count - 9);
    },
    clear: (x, y) => !(game.w.still || []).some(q => foeDist(q, { x, y }) < 370),
    setup() { for (const q of game.w.still) spawnStiller(q); game.w.t = 0; showHint('stiller'); logEvent({ k: 'espawn', kind: 'stiller', n: STILL.n }); },
    step(dt) { if (game.state !== 'play' || !game.w.still || countKind('stiller') >= STILL.n || (game.w.t += dt) < 9) return; game.w.t = 0;
      for (let i = 0; i < 40; i++) { const q = { x: rnd(0, WORLD_W), y: rnd(0, WORLD_H), guard: true }; if (foeDist(q, ship) < 1250 || enemies.some(e => e.kind === 'stiller' && foeDist(q, e) < 760)) continue; for (let j = rocks.length - 1; j >= 0; j--) if (foeDist(q, rocks[j]) < 330) dropRock(j); stillRocks(q); spawnStiller(q); break; } } },

  limpets: { rocks: 1.0, quota: 0.9, glow: 0.7,
    mix: { sentries: 1, burrs: 0, mags: 0, spans: 0, couriers: 0, packScale: 0.35 },
    setup() { game.w.t = 5; game.w.nest = 6; limpetNests(true); showHint('limpet'); logEvent({ k: 'espawn', kind: 'limpet', n: countKind('limpet') }); },
    step(dt) { if (game.state !== 'play' || game.w.t === undefined) return; if ((game.w.nest -= dt) <= 0) { game.w.nest = 6; limpetNests(); }
      if (enemies.filter(e => e.kind === 'limpet' && e.state !== 'perch').length < 3 && (game.w.t -= dt) <= 0) { game.w.t = 9; const a = Math.hypot(ship.vx, ship.vy) > 80 ? Math.atan2(ship.vy, ship.vx) : ship.a; // and a loose shoal, from three sides, mostly from where the ship is heading
        for (const q of [-1.1, 0, 1.1]) { const b = a + q + rnd(-0.25, 0.25); spawnLimpets(2, [ship.x + Math.cos(b) * 1200, ship.y + Math.sin(b) * 1200], q !== 0); } } } },

  reef: { rocks: 0.3, quota: 1.1, plain: true, ownOre: true, thin: 0.35,
    mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, packScale: 0.7 },
    field(count) {
      reefBuild(); const off = mod(ship.x + 640, WORLD_W), set = []; game.w.reef = set;
      for (let i = 0; i < REEF.walls; i++) set.push({ n: i % REEF.n, x: mod(off + i * WORLD_W / REEF.walls, WORLD_W), y: mod(ship.y + (i % 2 ? WORLD_H / 2 : 0) + (Math.random() < 0.5 ? 1 : -1) * rnd(200, 380), WORLD_H), a: rnd(-0.55, 0.55), w: (Math.random() < 0.5 ? -1 : 1) * rnd(0.012, 0.022) });
      for (let i = rocks.length - 1; i >= 0; i--) if (set.some(q => foeDist(q, rocks[i]) < 460)) dropRock(i); return count;
    },
    clear: (x, y) => !(game.w.reef || []).some(q => foeDist(q, { x, y }) < 470),
    setup() { for (const q of game.w.reef) enemies.push({ id: ++enemyId, kind: 'slab', n: q.n, x: q.x, y: q.y, vx: rnd(-6, 6), vy: rnd(-4, 4), a: q.a, w: q.w, r: 385, hp: 1e9, seg: reefShapes[q.n].seg.map(at => ({ at, amt: 1, t: 0, cut: 0 })), gap: 1e9, skim: 0, peel: 0, run: 0, hitFlash: 0, block: 0 }); showHint('slab'); logEvent({ k: 'espawn', kind: 'slab', n: REEF.walls }); },
    points: () => { let best = null, d = 1e9; for (const e of enemies) if (e.kind === 'slab') { const q = foeDist(e, ship); if (q < d) { d = q; best = e; } } return best && d > 700 ? [{ x: best.x, y: best.y, col: '#ffc98a', z: 14 }] : []; },
    solid(V) { reefCrust(V); },
    map(c, mx, my, mw, mh) { c.save(); c.beginPath(); c.rect(mx, my, mw, mh); c.clip(); for (const e of enemies) if (e.kind === 'slab') for (const w of [-mw, 0, mw]) for (const q of [-mh, 0, mh]) { c.save(); c.translate(mx + e.x / WORLD_W * mw + w, my + e.y / WORLD_H * mh + q); c.rotate(e.a); c.fillStyle = 'rgba(150,140,128,0.9)'; c.strokeStyle = REEF.kinds[e.n][1]; c.lineWidth = 1.2; const Q = reefShapes[e.n].P, l = mw / WORLD_W; c.beginPath(); for (let i = 0; i < Q.length; i += 6) c.lineTo(Q[i] * l, Q[i + 1] * l); c.closePath(); c.fill(); c.stroke(); c.restore(); } c.restore(); } },
});
NEW_WAVES.limpreef = crossed('reef', { quota: 0.75,
  step(dt) { // a handful at a time drops off the nearest wall that is not right beside the ship
    if (game.state !== 'play' || countKind('limpet') >= 4 || (game.w.t = (game.w.t === undefined ? 2.5 : game.w.t) - dt) > 0) return; game.w.t = 6;
    let wall = null, d = 1e9; for (const e of enemies) if (e.kind === 'slab') { const q = foeDist(e, ship); if (q > 480 && q < d) { d = q; wall = e; } } if (!wall) return;
    const g = wall.seg.map(s => ({ s, p: outOf(wall, s.at.x + Math.cos(s.at.a) * 30, s.at.y + Math.sin(s.at.a) * 30) })).sort((a, b) => foeDist({ x: a.p[0], y: a.p[1] }, ship) - foeDist({ x: b.p[0], y: b.p[1] }, ship))[0]; // on the side that faces the ship
    spawnLimpets(4 + Math.floor(Math.random() * 3), g.p); showHint('limpet');
  } });
function stillRocks(q) { const a0 = rnd(0, 6.283); for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * 6.283, l = i % 2 ? 150 : 215; makeRock(i % 2 ? 2 : 3, q.x + Math.cos(a) * l, q.y + Math.sin(a) * l, 0, 0, ['gold', 'rust', 'crystal'][Math.floor(Math.random() * 3)]); } }
LAB_ORDER.push('labstill', 'limpets', 'reef');

// ---------- The Dredger: 700 long. Four engines at the stern, a mouth in front, and a trench down its middle ----------
const DREDGE = { hull: [-338, 2, -338, 92, -300, 98, -170, 92, -160, 84, 160, 84, 172, 94, 270, 100, 330, 92, 356, 64, 340, 50, 300, 44, 292, 2], // one half; the other is its mirror
  pods: [[-352, 26], [-352, -26], [-346, 73], [-346, -73]], podR: 26, podHp: 950, more: 0.03, podRam: 260, blow: { blast: 130, lance: 550, sledge: 550 }, cellBlow: { blast: 60, lance: 200, sledge: 260 }, pellet: 0.4, ram: 500, speed: 300, slow: 220, gap: 76, cellR: 20, cellHp: 380, cellRam: 450, bays: [-80, 80], push: 640, hit: 40 };
const podsLeft = e => { let n = 0; for (const p of e.pods) if (p.hp > 0) n++; return n; };
const cellAt = (e, i) => [-230 + i * 92, (i % 2 ? -1 : 1) * Math.min(38, e.open * DREDGE.gap - 14)];
const outOf = (e, x, y) => { const c = Math.cos(e.a), s = Math.sin(e.a); return [e.x + x * c - y * s, e.y + x * s + y * c]; };
function hullNear(e, x, y) { // the nearest place on either half
  let d = 1e9, nx = 0, ny = 0; for (const s of [1, -1]) { const N = nearEdge(DREDGE.hull, x, s * y - e.open * DREDGE.gap); if (N.d < d) { d = N.d; nx = N.nx; ny = s * N.ny; } } EDGE.d = d; EDGE.nx = nx; EDGE.ny = ny; return EDGE;
}
function wakeAt(e, x, y) { // the push behind the engines, in the hull's own frame: sideways, in a slow wobble
  const far = -x - 372; if (far < 0 || far > 700) return 0; const w = 105 + far * 0.10, k = 1 - Math.abs(y) / w; if (k <= 0) return 0;
  return DREDGE.push * Math.sin(simTime * 1.5 + x * 0.0085) * Math.min(1, k * 2) * (1 - far / 700) * podsLeft(e) / 4;
}
function spawnDredger() {
  const dir = Math.random() < 0.5 ? 1 : -1;
  enemies.push({ id: ++enemyId, kind: 'dredger', x: mod(ship.x - dir * 1500, WORLD_W), y: mod(ship.y + (Math.random() < 0.5 ? -1 : 1) * 330, WORLD_H), vx: dir * DREDGE.speed, vy: 0, a: dir > 0 ? 0 : Math.PI, base: dir > 0 ? 0 : Math.PI, w: 0, r: 372, hp: 1e9,
    podHp: DREDGE.podHp * bossHull(30, DREDGE.more), pods: DREDGE.pods.map(() => ({ hp: DREDGE.podHp * bossHull(30, DREDGE.more), flash: 0, out: 0 })), cells: [0, 1, 2, 3, 4, 5].map(() => ({ hp: DREDGE.cellHp * bossHull(30, DREDGE.more), flash: 0 })), phase: 'haul', open: 0, t: 0, drum: 0, eat: 0, hold: 0, bay: null, bayT: 3, bayN: 0, hum: 0, hitFlash: 0, block: 0, aim: null });
  showHint('dredger'); sfx('dredgeCome'); logEvent({ k: 'espawn', kind: 'dredger' });
}
function podHurt(e, i, dmg, by) {
  const p = e.pods[i]; if (!(p.hp > 0) || shotDone(e, by)) return false; p.hp -= dmg; p.flash = 0.12; if (p.hp > 0) return false; shotBroke(e, by);
  const [x, y] = outOf(e, ...DREDGE.pods[i]), n = podsLeft(e); sfx('podBreak', x, y); burst(x, y, 50, 620, '#ffb060', 1); thumpAt(x, y, 230, '255,160,80'); game.shake = Math.max(game.shake || 0, 0.25); foeOre(x, y, e.vx * 0.3, e.vy * 0.3, 7, 2, '#ff9a6a', 180); addScore(300); bossDrop(x, y);
  logEvent({ k: 'pod', left: n, by }); foeSay(n ? tr('say.engines', { n }) : tr('say.drift'), '#ffc890');
  if (n === 2) { e.bayT = 1.5; sfx('dredgeWarn', e.x, e.y); }
  if (!n) { e.phase = 'shut'; e.t = 2.2; e.bay = null; sfx('dredgeWarn', e.x, e.y); for (const q of [-1, 1]) if (Math.random() < 0.8) pickups.push({ type: q < 0 ? 'shield' : 'blast', x: mod(x, WORLD_W), y: mod(y + q * 40, WORLD_H), vx: q * 40, vy: q * 60, age: 0, life: 18 }); }
  return true;
}
function cellHurt(e, i, dmg, by) {
  const q = e.cells[i]; if (!(q.hp > 0) || e.open < 0.6 || shotDone(e, by)) return false; q.hp -= dmg; q.flash = 0.12; if (q.hp > 0) return false; shotBroke(e, by);
  const [x, y] = outOf(e, ...cellAt(e, i)), n = e.cells.filter(c => c.hp > 0).length; sfx('cellBreak', x, y); burst(x, y, 40, 560, '#8affd0', 0.9); thumpAt(x, y, 170, '120,255,205'); foeOre(x, y, 0, 0, 5, 2, '#8affd0', 150); addScore(400); bossDrop(x, y);
  logEvent({ k: 'cell', left: n, by }); if (!n) killEnemy(e, by); else if (n <= 3 && !e.half && e.phase === 'open') { e.half = true; e.t = Math.min(e.t, 0.3); foeSay(tr('say.shuts'), '#ffc890'); } // half of them gone: it shuts once more, so one flight through is not the end of it
  return true;
}
const thumpAt = (x, y, R, color) => blasts.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), age: 0, life: 0.45, R, color });
FOES.dredger = { no: 18, col: '#ff9f5a', rgb: '255,160,90', dot: 0, arrow: true, big: true, boom: 520, ore: 0, score: 4000, dieSfx: 'dredgeDie', waveOnly: true, noBurst: true,
  pips: e => e.phase === 'haul' ? e.pods.map(p => ({ dead: !(p.hp > 0), open: false })) : e.cells.map(c => ({ dead: !(c.hp > 0), open: e.open > 0.6 })), get pipName() { return enemies.some(e => e.kind === 'dredger' && e.phase === 'haul') ? 'pips.engines' : 'pips.cells'; },
  mark: e => podsLeft(e) * 10 + e.cells.filter(c => c.hp > 0).length,
  step(e, dt, alive, dx, dy, d, shipSpeed) {
    const n = podsLeft(e), C = Math.cos(e.a), S = Math.sin(e.a); if (e.block > 0) e.block -= dt; if (e.hit > 0) e.hit -= dt; if (e.eat > 0) e.eat -= dt; for (const p of e.pods) if (p.flash > 0) p.flash -= dt; for (const c of e.cells) if (c.flash > 0) c.flash -= dt;
    e.t -= dt; e.drum += dt * (n ? 5 : 1.2);
    if (e.phase === 'haul') { // it leans toward the ship, never far from level
      const want = clamp(wrapAngle(Math.atan2(dy, dx) - e.base), -0.42, 0.42), aim = Math.cos(wrapAngle(Math.atan2(dy, dx) - e.base)) > 0.2 ? want : 0, sp = n > 2 ? DREDGE.speed : DREDGE.slow;
      e.w += (clamp(wrapAngle(e.base + aim - e.a), -0.13, 0.13) - e.w) * dt * 0.8; e.a += e.w * dt; const v = Math.hypot(e.vx, e.vy), v2 = v + (sp - v) * dt * 0.7; e.vx = Math.cos(e.a) * v2; e.vy = Math.sin(e.a) * v2;
      if (n <= 2 && alive) { // the side bays: a lamp, then a rock, or two Hounds
        if (e.bay) { if ((e.bay.t -= dt) <= 0) { const [x, y] = outOf(e, e.bay.x, e.bay.s * 116), ux = -S * e.bay.s, uy = C * e.bay.s; e.bayN++;
            if (e.bayN % 3 === 0 && countKind('hound') < 5) for (let i = 0; i < 2; i++) { spawnHound(mod(x + ux * 30, WORLD_W), mod(y + uy * 30 + i * 24, WORLD_H)); const h = enemies[enemies.length - 1]; h.vx = ux * 380 + e.vx; h.vy = uy * 380 + e.vy; }
            else { const r = makeRock(2, x + ux * 26, y + uy * 26, ux * 400 + e.vx, uy * 400 + e.vy, 'stone'); r.flung = 2.5; spinPiece(r, ux, uy); }
            sfx('bayThrow', x, y); e.bay = null; e.bayT = 2.2; } }
        else if ((e.bayT -= dt) <= 0) { const side = -dx * S + dy * C > 0 ? 1 : -1; e.bay = { x: DREDGE.bays[e.bayN % 2], s: side, t: 0.7 }; sfx('bayOpen', e.x, e.y); } // on the side the ship is on
      }
    } else { // adrift: its two halves slide apart and close again
      const f = Math.exp(-dt * 0.5); e.vx = e.vx * f + Math.cos(e.a) * 14 * dt; e.vy = e.vy * f + Math.sin(e.a) * 14 * dt; e.w += (0.035 - e.w) * dt * 0.4; e.a += e.w * dt;
      const L = toBody(e, ship.x, ship.y), inside = alive && Math.abs(L[0]) < 350 && Math.abs(L[1]) < 2 + e.open * DREDGE.gap; e.inside = inside;
      if (e.phase === 'shut' && e.t < 1 && !e.warned) { e.warned = true; sfx('dredgeWarn', e.x, e.y); }
      if (e.phase === 'shut' && e.t <= 0) { e.phase = 'opening'; e.warned = false; sfx('dredgeOpen', e.x, e.y); logEvent({ k: 'dredgeopen' }); }
      if (e.phase === 'opening') { e.open = Math.min(1, e.open + dt / 0.8); if (e.open >= 1) { e.phase = 'open'; e.t = 6; } }
      if (e.phase === 'open' && e.t < 1.3 && !e.warned) { e.warned = true; sfx('dredgeWarn', e.x, e.y); }
      if (e.phase === 'open' && e.t <= 0) { e.phase = 'closing'; sfx('dredgeOpen', e.x, e.y); }
      if (e.phase === 'closing') { const stop = inside ? (SHIP_R + 7) / DREDGE.gap : 0; e.open = Math.max(Math.min(e.open, stop), e.open - dt / 0.9); // it cannot close on a ship, but it grinds on it
        if (inside && e.open <= stop + 0.01) { hurtShip(14 * dt); if (Math.random() < 0.3) burst(mod(ship.x, WORLD_W), mod(ship.y, WORLD_H), 2, 300, '#ffd9a0', 0.3); } else if (e.open <= 0) { e.phase = 'shut'; e.t = 3; e.warned = false; } }
    }
    e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H);
    if ((e.hum -= dt) <= 0) { e.hum = 0.9; if (n) sfx('dredgeHum', ...outOf(e, -330, 0)); }
    // the mouth: rocks and ore are drawn in and gone; everything else is shouldered aside
    for (let i = rocks.length - 1; i >= 0; i--) { const r = rocks[i]; if (foeDist(e, r) > 700) continue; const L = toBody(e, r.x, r.y), x = L[0], y = L[1];
      if (n && x > 300 && x < 660 && Math.abs(y) < 60 + (x - 300) * 0.35) { const k = 420 * dt; r.vx += -C * k * 0.6 + S * Math.sign(y) * k * Math.min(1, Math.abs(y) / 40); r.vy += -S * k * 0.6 - C * Math.sign(y) * k * Math.min(1, Math.abs(y) / 40); }
      if (n && x > 285 && x < 375 + r.hitR * 0.92 && Math.abs(y) < 62) { const s = r.size; burst(r.x, r.y, 14 * s, 380, '#a59d90', 0.7); for (let q = 0; q < 2 * s; q++) particles.push({ x: r.x, y: r.y, vx: -C * 120 + rnd(-90, 90), vy: -S * 120 + rnd(-90, 90), age: 0, life: 0.7, color: 'dust', size: rnd(16, 34) }); dropRock(i); e.hold = Math.min(60, e.hold + s); e.eat = 0.4; sfx('dredgeEat', r.x, r.y, { s }); logEvent({ k: 'eaten', size: s }); continue; }
      if (foeDist(e, r) < e.r + 110 + r.hitR) { const N = hullNear(e, x, y); if (N.d < r.hitR * 0.92) { const nx = N.nx * C - N.ny * S, ny = N.nx * S + N.ny * C, gap = r.hitR * 0.92 - N.d; r.x = mod(r.x + nx * gap, WORLD_W); r.y = mod(r.y + ny * gap, WORLD_H); const vn = (r.vx - e.vx) * nx + (r.vy - e.vy) * ny; if (vn < 0) { r.vx -= 1.3 * vn * nx; r.vy -= 1.3 * vn * ny; } } } }
    if (n) for (let i = ores.length - 1; i >= 0; i--) { const o = ores[i]; if (o.pulled || foeDist(e, o) > 640) continue; const L = toBody(e, o.x, o.y); if (L[0] > 290 && L[0] < 600 && Math.abs(L[1]) < 130) { o.vx -= C * 900 * dt; o.vy -= S * 900 * dt; o.vx += S * L[1] * 6 * dt; o.vy -= C * L[1] * 6 * dt; if (L[0] < 345 && Math.abs(L[1]) < 55) { ores.splice(i, 1); e.hold = Math.min(60, e.hold + 1); } } }
    for (const o of enemies.slice()) if (o.kind === 'hound' && foeDist(e, o) < e.r + 90) { const L = toBody(e, o.x, o.y), N = hullNear(e, L[0], L[1]); if (N.d < 6) killEnemy(o, 'rock'); }
    if (!alive || d > e.r + 130) return;
    const L = toBody(e, ship.x, ship.y), lx = L[0], ly = L[1];
    if (n && lx > 288 && lx < 372 && Math.abs(ly) < 58) { if (!(e.hit > 0)) { e.hit = 0.8; const hd = foeHits(DREDGE.hit, '#ff9f5a'); ship.vx = e.vx + C * 620 + S * ly * 4; ship.vy = e.vy + S * 620 - C * ly * 4; limpetScrape(); sledgeStop(); sfx('dredgeEat', null, null, { s: 3 }); logEvent({ k: 'mouth', hull: +hd.toFixed(1), shield: Math.round(ship.shield) }); } return; }
    for (let i = 0; i < 4; i++) { if (!(e.pods[i].hp > 0)) continue; const P0 = DREDGE.pods[i], ox = lx - P0[0], oy = ly - P0[1], od = Math.hypot(ox, oy) || 1; if (od >= DREDGE.podR + SHIP_R) continue;
      const nx = (ox * C - oy * S) / od, ny = (ox * S + oy * C) / od, v = -((ship.vx - e.vx) * nx + (ship.vy - e.vy) * ny);
      if (v + ramEase() >= DREDGE.ram) { hurtShip(ramCost(), 'ram:boss'); game.jolt = Math.max(game.jolt || 0, 0.2); logEvent({ k: 'podram', v: Math.round(v) }); if (podHurt(e, i, DREDGE.podRam * might(), 'ram')) { ship.vx *= 0.8; ship.vy *= 0.8; return; } sfx('podHit'); }
      else if (v > 40) { rollEnd('bounce'); hurtShip(Math.max(0.5, P.shieldCost * v / 100), 'bounce:machine'); sfx('clang', null, null, { f: 95, v: clamp(v / 500, 0.3, 1) }); }
      const gap = DREDGE.podR + SHIP_R - od; ship.x += nx * gap; ship.y += ny * gap; if (v > 0) { const k = (1 + P.bounce / 100) * v; ship.vx += k * nx; ship.vy += k * ny; } sledgeStop(); return; }
    if (e.open > 0.6) for (let i = 0; i < 6; i++) { if (!(e.cells[i].hp > 0)) continue; const q = cellAt(e, i), ox = lx - q[0], oy = ly - q[1], od = Math.hypot(ox, oy) || 1; if (od >= DREDGE.cellR + SHIP_R) continue;
      const v = Math.hypot(ship.vx - e.vx, ship.vy - e.vy); if (v + ramEase() >= DREDGE.cellRam && !shotDone(e, 'ram')) { hurtShip(ramCost(), 'ram:boss'); game.jolt = Math.max(game.jolt || 0, 0.12); cellHurt(e, i, 1e4, 'ram'); return; } // straight through it, whatever the angle
      const nx = (ox * C - oy * S) / od, ny = (ox * S + oy * C) / od, vn = (ship.vx - e.vx) * nx + (ship.vy - e.vy) * ny, gap = DREDGE.cellR + SHIP_R - od; ship.x += nx * gap; ship.y += ny * gap; if (vn < 0) { ship.vx -= 1.3 * vn * nx; ship.vy -= 1.3 * vn * ny; if (vn < -40) { rollEnd('bounce'); hurtShip(2); sfx('clang', null, null, { f: 210, v: 0.4 }); } } return; }
    const N = hullNear(e, lx, ly); if (N.d >= SHIP_R) return;
    const v = offWall(e, N, SHIP_R, P.bounce); if (ship.sledge > 0) sledgeStop(); wallHurts(e, v, 30, 'dredger');
  },
  hurt(e, dmg, by) {
    if (by === 'gun' || by === 'scatter') { const q = e.aim; if (!q) return false; if (by === 'scatter') dmg *= DREDGE.pellet; return q[0] === 'pod' ? podHurt(e, q[1], dmg, by) && false : cellHurt(e, q[1], dmg, by) && !enemies.includes(e); }
    if (by !== 'blast' && by !== 'lance' && by !== 'sledge') return false;
    const near = (x, y) => { const q = outOf(e, x, y), o = { x: q[0], y: q[1] }; return by === 'blast' ? foeDist(o, BLOW) < blastR() + 20 : by === 'sledge' ? BLOW.cone(o.x, o.y, 20) : beamOff(o.x, o.y) < 70 + 20; };
    const pods = DREDGE.pods.map((p, i) => e.pods[i].hp > 0 && near(...p)), cells = e.cells.map((c, i) => c.hp > 0 && e.open > 0.6 && near(...cellAt(e, i)));
    if (by !== 'blast') { // one shot breaks one part: the nearest comes first, and once one is broken the rest is spent
      const away = q => { const o = outOf(e, ...q); return foeDist({ x: o[0], y: o[1] }, ship); }, list = []; pods.forEach((y, i) => { if (y) list.push([away(DREDGE.pods[i]), podHurt, i, DREDGE.blow[by]]); }); cells.forEach((y, i) => { if (y) list.push([away(cellAt(e, i)), cellHurt, i, DREDGE.cellBlow[by]]); });
      for (const q of list.sort((a, b) => a[0] - b[0])) if (enemies.includes(e)) q[1](e, q[2], q[3] * might(), by); return !enemies.includes(e);
    }
    pods.forEach((y, i) => { if (y) podHurt(e, i, DREDGE.blow[by] * might(), by); }); cells.forEach((y, i) => { if (y && enemies.includes(e)) cellHurt(e, i, DREDGE.cellBlow[by] * might(), by); }); return !enemies.includes(e);
  },
  touch(e, x, y, r) {
    if (foeDist(e, { x, y }) > e.r + 100) return false; const L = toBody(e, x, y), lx = L[0], ly = L[1]; e.aim = null;
    for (let i = 0; i < 4; i++) if (e.pods[i].hp > 0 && Math.hypot(lx - DREDGE.pods[i][0], ly - DREDGE.pods[i][1]) < DREDGE.podR + r) { e.aim = ['pod', i]; return true; }
    if (e.open > 0.6) for (let i = 0; i < 6; i++) { const q = cellAt(e, i); if (e.cells[i].hp > 0 && Math.hypot(lx - q[0], ly - q[1]) < DREDGE.cellR + r) { e.aim = ['cell', i]; return true; } }
    return hullNear(e, lx, ly).d < r;
  },
  pellet: e => !e.aim, sledge: () => null,
  beam(e, ox, oy, ca, sa, wide = 0) {
    const L = toBody(e, ox, oy), x = L[0], y = L[1], c = Math.cos(e.a), s = Math.sin(e.a), ux = ca * c + sa * s, uy = sa * c - ca * s; let best = beamReach(), hit = null;
    const round = (px, py, r, what) => { const al = (px - x) * ux + (py - y) * uy, off = Math.abs((px - x) * uy - (py - y) * ux); if (al < 0 || off > r + wide) return; const d = Math.max(0, al - Math.sqrt(Math.max(0, r * r - Math.min(off, r) ** 2))); if (d < best) { best = d; hit = what; } };
    for (let i = 0; i < 4; i++) if (e.pods[i].hp > 0) round(...DREDGE.pods[i], DREDGE.podR, ['pod', i]); if (e.open > 0.6) for (let i = 0; i < 6; i++) if (e.cells[i].hp > 0) round(...cellAt(e, i), DREDGE.cellR, ['cell', i]);
    for (const q of [1, -1]) { const t = rayEdge(DREDGE.hull, x, q * y - e.open * DREDGE.gap, ux, q * uy, best); if (t >= 0 && t < best) { best = t; hit = 'hull'; } }
    if (!hit) return null; if (hit === 'hull') return { d: best, blocked: true, part: 'hull', ang: Math.atan2(y + uy * best, x + ux * best) }; e.aim = hit; return { d: best, part: hit[0], ang: 0 };
  },
  see(e) { // for the bot: circles along the hull, the engines or the cells as goals, and the mouth as a place to stay out of
    const X = wrapDelta(e.x - ship.x, WORLD_W), Y = wrapDelta(e.y - ship.y, WORLD_H), c = Math.cos(e.a), s = Math.sin(e.a), out = [], put = (x, y, q) => out.push(Object.assign({ x: X + x * c - y * s, y: Y + x * s + y * c, vx: e.vx, vy: e.vy }, q)), n = podsLeft(e), open = e.open > 0.6;
    for (let i = -3; i <= 3; i++) if (open) for (const q of [1, -1]) put(i * 100, q * (e.open * DREDGE.gap + 50), { r: 46, ram: 1e9, win: 0, lose: 35, hard: true }); else put(i * 100, 0, { r: 92, ram: 1e9, win: 0, lose: 35, hard: true });
    if (n) put(345, 0, { r: 80, ram: 1e9, win: 0, lose: 80, hard: true });
    DREDGE.pods.forEach((p, i) => { if (e.pods[i].hp > 0) put(p[0], p[1], { r: DREDGE.podR, ram: DREDGE.ram, win: 45, lose: 12, hard: true, goal: 0.4, shoot: true }); });
    if (open) e.cells.forEach((q, i) => { if (q.hp > 0) put(...cellAt(e, i), { r: DREDGE.cellR, ram: DREDGE.cellRam, win: 60, lose: 10, goal: 0.3, shoot: true }); });
    return out;
  },
  onDie(e) {
    game.shake = 0.6; game.flash = { t: 0.35, rgb: '255,200,140', a: 0.35 };
    for (let i = 0; i < 9; i++) { const q = outOf(e, -330 + i * 82, (i % 2 ? 1 : -1) * 50); blasts.push({ x: mod(q[0], WORLD_W), y: mod(q[1], WORLD_H), age: -0.11 * i, life: 0.55, R: 210, color: i % 2 ? '255,150,70' : '255,210,140' }); burst(q[0], q[1], 26, 620, '#ffb060', 1.4); foeOre(q[0], q[1], 0, 0, 3 + Math.round(e.hold / 9), 2, '#ffc24a', 260); } // it gives back what it ate
    pickups.push({ type: 'life', x: e.x, y: e.y, vx: 0, vy: 0, age: 0, life: 20 });
  },
  under(c, e, x, y, V) {
    if (Math.abs(x - V.cx) > V.hw + 1150 || Math.abs(y - V.cy) > V.hh + 1150) return; const n = podsLeft(e); c.translate(x, y); c.rotate(e.a);
    if (n) { // the wake: it bulges to the side it pushes to
      const g = c.createLinearGradient(-372, 0, -1072, 0); g.addColorStop(0, 'rgba(255,170,95,' + 0.20 * n / 4 + ')'); g.addColorStop(0.25, 'rgba(190,150,130,' + 0.13 * n / 4 + ')'); g.addColorStop(1, 'rgba(150,150,170,0)'); c.fillStyle = g;
      const bend = l => 58 * Math.sin(simTime * 1.5 + l * 0.0085) * clamp((-l - 372) / 160, 0, 1); c.beginPath(); for (let l = -337; l >= -1072; l -= 35) c.lineTo(l, bend(l) + 96 + (-l - 372) * 0.06); for (let l = -1072; l <= -337; l += 35) c.lineTo(l, bend(l) - 96 - (-l - 372) * 0.06); c.closePath(); c.fill();
      c.lineCap = 'round'; for (let i = 0; i < 26; i++) { const k = (hash(e.id, i, 1) + simTime * (0.55 + 0.3 * hash(e.id, i, 2))) % 1, l = -380 - 660 * k, yy = (hash(e.id, i, 3) - 0.5) * 170 + bend(l), q = bend(l - 50) - bend(l); c.strokeStyle = 'rgba(255,205,160,' + (0.34 * Math.sin(k * 3.14) * n / 4).toFixed(3) + ')'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(l, yy); c.lineTo(l - 50, yy + q); c.stroke(); }
      c.globalCompositeOperation = 'lighter'; DREDGE.pods.forEach((p, i) => { if (e.pods[i].hp > 0) { const f = 0.85 + 0.15 * Math.sin(simTime * 40 + i * 2); glow(c, '255,130,60', p[0] - 40, p[1], 170 * f, 0.5); } });
      const m = c.createRadialGradient(330, 0, 20, 360, 0, 270); m.addColorStop(0, 'rgba(255,70,30,0.30)'); m.addColorStop(1, 'rgba(255,70,30,0)'); c.fillStyle = m; c.beginPath(); c.moveTo(310, -48); c.lineTo(610, -150); c.lineTo(610, 150); c.lineTo(310, 48); c.closePath(); c.fill(); // what lies in front of the mouth
    }
    if (e.open > 0) { c.globalCompositeOperation = 'source-over'; const w = e.open * DREDGE.gap, warn = e.phase === 'open' && e.t < 1.3 || e.phase === 'closing', g = c.createLinearGradient(0, -w, 0, w), col = warn ? '255,80,50' : '90,255,200', q = warn ? 0.4 + 0.3 * Math.sin(simTime * 22) : 0.26; g.addColorStop(0, 'rgba(' + col + ',' + q + ')'); g.addColorStop(0.3, 'rgba(' + col + ',' + q * 0.22 + ')'); g.addColorStop(0.7, 'rgba(' + col + ',' + q * 0.22 + ')'); g.addColorStop(1, 'rgba(' + col + ',' + q + ')'); c.fillStyle = g; c.fillRect(-330, -w, 616, 2 * w); // light from the lamps along both walls; a red pulse before it shuts
      c.fillStyle = 'rgba(' + col + ',' + (0.35 + q) + ')'; for (const l of [-352, 306]) for (let i = 0; i < 3; i++) { const k = (simTime * 1.4 + i / 3) % 1, o = (l < 0 ? -1 : 1) * (90 - 90 * k); c.globalAlpha = Math.sin(k * 3.14); c.beginPath(); const u = l < 0 ? 1 : -1; c.moveTo(l + o + u * 14, 0); c.lineTo(l + o - u * 6, -20); c.lineTo(l + o - u * 12, -20); c.lineTo(l + o + u * 8, 0); c.lineTo(l + o - u * 12, 20); c.lineTo(l + o - u * 6, 20); c.closePath(); c.fill(); } c.globalAlpha = 1; } // arrows at both ends: in here
  },
  model(e, x, y) {
    const c = Math.cos(e.a), s = Math.sin(e.a), n = podsLeft(e), part = (id, lx, ly, z, a, r, eA, eB, fl, sc) => rockGL.drawPart(id, x + lx * c - ly * s, y + lx * s + ly * c, z, sc || 1, e.a + a, 0, r, eA, eB, fl), warn = e.phase !== 'haul' && e.warned, lamp = warn ? 0.5 + 0.5 * Math.sin(simTime * 24) : 0.55, fl = e.block > 0 ? 0.04 : 0, o = e.open * DREDGE.gap;
    rockGL.nextModel(); if (e.open > 0) for (let i = 0; i < 5; i++) part(MODELS.dredgeStrut, -260 + i * 130, 0, -34, 0, 0, lamp, 0, 0);
    for (const q of [1, -1]) { const k = q > 0 ? 'R' : 'L'; part(MODELS['dredgeStern' + k], 0, q * o, 0, 0, 0, lamp, n ? 1 : 0.15, fl);
      for (let i = 0; i < 2; i++) { const bx = DREDGE.bays[i], b = e.bay && e.bay.x === bx && e.bay.s === q ? 1.2 : n && n <= 2 ? 0.4 : 0.12; part(MODELS['dredgeMid' + k], bx, q * o, 0, 0, 0, lamp, b, fl); }
      part(MODELS['dredgeProw' + k], 0, q * o, 0, 0, 0, lamp, n ? 0.8 + (e.eat > 0 ? 0.8 : 0) : 0.1, fl); part(MODELS.dredgeDrum, 318, q * (o + 24), -4, Math.PI / 2, e.drum * q, 0, n ? 0.8 : 0.1, e.eat > 0 ? 0.4 : 0); }
    DREDGE.pods.forEach((p, i) => { const sd = Math.sign(p[1]) * o, q = e.pods[i]; if (q.hp > 0) part(MODELS.dredgePod, p[0], p[1] + sd, 6, 0, 0, 0.8 + 0.3 * Math.sin(simTime * 30 + i), q.hp / e.podHp, q.flash > 0 ? 0.6 : 0); else part(MODELS.dredgeStump, p[0], p[1] + sd, 0, 0, 0, 0.3 + 0.2 * Math.sin(simTime * 5 + i), 0, 0); });
    if (e.open > 0.3) e.cells.forEach((q, i) => { const p = cellAt(e, i); if (q.hp > 0) part(MODELS.dredgeCell, p[0], p[1], -6, i % 2 ? Math.PI / 2 : -Math.PI / 2, 0, 0.75 + 0.25 * Math.sin(simTime * 9 + i), 0, q.flash > 0 ? 0.6 : 0); });
  },
  draw(c, e, x, y) {
    c.translate(x, y); c.rotate(e.a); c.globalCompositeOperation = 'lighter'; const n = podsLeft(e);
    DREDGE.pods.forEach((p, i) => { if (e.pods[i].hp > 0) { const f = 0.8 + 0.3 * Math.random(), l = (e.phase === 'haul' && n > 2 ? 74 : 54) * f; for (const [w, k, col] of [[17, 1, 'rgba(255,110,40,0.45)'], [10, 0.7, 'rgba(255,190,110,0.7)'], [4.5, 0.42, 'rgba(255,250,230,0.95)']]) { c.fillStyle = col; c.beginPath(); c.moveTo(p[0] - 27, p[1] - w); c.quadraticCurveTo(p[0] - 27 - l * k * 0.5, p[1] - w * 0.8, p[0] - 27 - l * k, p[1]); c.quadraticCurveTo(p[0] - 27 - l * k * 0.5, p[1] + w * 0.8, p[0] - 27, p[1] + w); c.closePath(); c.fill(); } } });
    if (n) glow(c, '255,80,35', 322, 0, 150 + 60 * (e.eat > 0 ? 1 : 0), 0.45 + 0.35 * (e.eat > 0 ? 1 : 0)); if (e.bay) glow(c, '255,190,90', e.bay.x, e.bay.s * 88, 130, 0.9 * (1 - e.bay.t / 0.7)); if (e.open > 0.6) e.cells.forEach((q, i) => { if (q.hp > 0) { const p = cellAt(e, i); glow(c, '110,255,200', p[0], p[1], 105, 0.5 + 0.15 * Math.sin(simTime * 9 + i)); } });
    if (e.phase === 'haul') DREDGE.pods.forEach((p, i) => { const k = e.pods[i].hp / e.podHp; if (k > 0 && k < 1) { c.strokeStyle = 'rgba(255,200,130,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(p[0], p[1], 33, -1.57, -1.57 + 6.283 * k); c.stroke(); } }); // how much of an engine is left
  } };

// ---------- The Outrider: a ship like yours, flown by the same rules ----------
const RIDER = { r: 22, thrust: 1700, plates: 5, row: 6, win: 100, cost: 25, spin: 0.8, safe: 2.3, burn: 1.5, think: 0.09, late: 3, bold: 520, far: 760, gun: 400, more: 0.02 }; // row: so many plates lie on the hull, the others on top of them and go first. // gun: the laser damage that burns a plate off, at wave 35
const plateHull = () => RIDER.gun * bossHull(35, RIDER.more);
function spawnRider() {
  const p = spawnAway(1300), a = Math.atan2(wrapDelta(ship.y - p[1], WORLD_H), wrapDelta(ship.x - p[0], WORLD_W));
  enemies.push({ id: ++enemyId, kind: 'outrider', x: p[0], y: p[1], vx: Math.cos(a + 0.9) * 500, vy: Math.sin(a + 0.9) * 500, a: a + 0.9, r: RIDER.r, hp: 1e9, plates: RIDER.plates, state: 'wide', t: 2.6, dir: a, level: 1, thinkT: 0, side: 1, spin: 0, spinV: 0, seen: [], soak: 0, pel: 0, grace: 0, trail: [], bank: 0, hitFlash: 0, block: 0, stats: { rock: 0, hits: 0, wins: 0, losses: 0, draws: 0 } });
  showHint('outrider'); sfx('riderCome'); logEvent({ k: 'espawn', kind: 'outrider' });
}
function riderFly(q, dir, level, dt, burn) { // one step of its flight: the ship's own rules, with a little less thrust
  q.a += clamp(wrapAngle(dir - q.a), -rad(P.touchTurn) * dt, rad(P.touchTurn) * dt); const c = Math.cos(q.a), s = Math.sin(q.a);
  if (level > 0) { const th = RIDER.thrust * level * (burn ? RIDER.burn : 1) * dt; q.vx += c * th; q.vy += s * th; const lat = -q.vx * s + q.vy * c, g = 1 - Math.exp(-P.grip * level * dt); q.vx += s * lat * g; q.vy -= c * lat * g; }
  const f = Math.exp(-dt / P.dragTau); q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt;
}
function riderThink(e, dx, dy, d) { // it tries 35 moves in its head, each 1.3 seconds long, and takes the best
  const N = 26, dt = 0.05, near = []; for (const r of rocks) { const x = wrapDelta(r.x - e.x, WORLD_W), y = wrapDelta(r.y - e.y, WORLD_H); if (Math.hypot(x, y) < 1500) near.push([x, y, r.vx, r.vy, r.hitR + e.r + 10]); }
  const seen = e.seen[0] || { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy }, late = e.seen.length * RIDER.think; // it sees the ship as it was a moment ago, and reckons from there
  const f = Math.exp(-dt / P.dragTau), sx = [], sy = [], sv = []; { let x = wrapDelta(seen.x - e.x, WORLD_W) + seen.vx * late, y = wrapDelta(seen.y - e.y, WORLD_H) + seen.vy * late, vx = seen.vx, vy = seen.vy; const th = ship.thrusting ? P.thrust * ship.level * 0.8 : 0, c = Math.cos(ship.a), s = Math.sin(ship.a); for (let i = 0; i < N; i++) { if (i < 9) { vx += c * th * dt; vy += s * th * dt; } vx *= f; vy *= f; x += vx * dt; y += vy * dt; sx.push(x); sy.push(y); sv.push([vx, vy]); } } // it takes it that the ship goes on as it is
  // where it wants to be: on the ship when it strikes, or out to the side to get up speed
  const run = e.state === 'run', bold = run && d < RIDER.bold, shipA = Math.atan2(dy, dx), wideA = shipA + Math.PI + e.side * 1.1;
  let best = -1e9, bd = e.dir, bl = 1;
  const go = (dir, level) => {
    const q = { x: 0, y: 0, vx: e.vx, vy: e.vy, a: e.a }; let sc = 0, near0 = 1e9;
    for (let i = 0; i < N; i++) {
      riderFly(q, dir, level, dt, e.burn > i * dt); const t = (i + 1) * dt, soon = 1 - 0.5 * i / N; let hit = false;
      for (const r of near) { const rx = q.x - r[0] - r[2] * t, ry = q.y - r[1] - r[3] * t; const rd = Math.hypot(rx, ry) - r[4]; if (rd < 0) { sc -= 260 * soon; hit = true; break; } if (rd < 40) sc -= (1 - rd / 40) * 5 * soon; }
      if (hit) break;
      const ox = sx[i] - q.x, oy = sy[i] - q.y, od = Math.hypot(ox, oy) || 1; if (od < near0) near0 = od;
      if (od < e.r + SHIP_R + 16) { const mine = (q.vx * ox + q.vy * oy) / od, his = -(sv[i][0] * ox + sv[i][1] * oy) / od, k = mine - his; sc += (!run ? -150 : k > RIDER.win ? 130 + Math.min(80, k * 0.12) : k < -40 ? (bold && k > -320 ? -25 : -150) : bold ? 25 : -40) * soon; break; } // who comes out ahead
      const on = -(ox * Math.cos(ship.a) + oy * Math.sin(ship.a)) / od; if (i < 12 && od < 600 && on > 0.985 && Math.cos(q.a - Math.atan2(oy, ox)) < 0.6) sc -= 3; // not along the ship's nose with its side showing
    }
    const v = Math.hypot(q.vx, q.vy), gx = run ? sx[N - 1] : dx + Math.cos(wideA) * RIDER.far, gy = run ? sy[N - 1] : dy + Math.sin(wideA) * RIDER.far, g0 = Math.hypot(run ? dx : gx, run ? dy : gy), g1 = Math.hypot(gx - q.x, gy - q.y);
    sc += (g0 - g1) * (run ? 0.10 : 0.07) - (run ? near0 * 0.09 : 0) - Math.max(0, 720 - v) * 0.07 - Math.abs(wrapAngle(dir - e.dir)) * 5 - (level !== e.level ? 3 : 0); // smooth hands: it does not like to change its mind
    if (sc > best) { best = sc; bd = dir; bl = level; }
  };
  for (let i = 0; i < 16; i++) { const a = e.dir + i / 16 * 6.2832; go(a, 1); go(a, 0.5); } for (const q of [-0.18, 0.18]) go(e.dir + q, 1); go(e.a, 0);
  e.dir = wrapAngle(bd); e.level = bl;
}
function plateOff(e, n, by) {
  if (e.grace > 0 || shotDone(e, by)) return false; shotBroke(e, by); e.plates = Math.max(0, e.plates - n); e.grace = RIDER.safe; e.soak = 0; e.stats.losses++; sfx('plateOff', e.x, e.y); burst(e.x, e.y, 22, 480, '#ff6a4a', 0.7); thumpAt(e.x, e.y, 90, '255,110,80'); foeOre(e.x, e.y, e.vx * 0.3, e.vy * 0.3, 4 * n, 2, '#ff9a6a', 160);
  for (let i = 0; i < 5; i++) particles.push({ x: e.x, y: e.y, vx: e.vx * 0.4 + rnd(-260, 260), vy: e.vy * 0.4 + rnd(-260, 260), age: 0, life: rnd(0.7, 1.2), color: i % 2 ? '#7a2018' : '#3c3f48', size: rnd(8, 15), spin: rnd(-12, 12) });
  logEvent({ k: 'plate', left: e.plates, by, speed: Math.round(Math.hypot(ship.vx, ship.vy)) }); addScore(250); bossDrop(e.x, e.y);
  if (!e.plates) { killEnemy(e, by); return true; } foeSay(tr('say.plates', { n: e.plates }), '#ff9a80'); return false;
}
function riderSpin(e, t) { e.spin = t; e.spinV = (Math.random() < 0.5 ? -1 : 1) * 13; e.state = 'wide'; e.t = t + rnd(1.0, 1.5); e.side = Math.random() < 0.5 ? 1 : -1; }
FOES.outrider = { no: 19, col: '#ff5a48', rgb: '255,96,76', dot: 6, arrow: true, big: true, boom: 260, ore: 14, score: 3000, dieSfx: 'riderDie', waveOnly: true, noBurst: true,
  pips: e => Array.from({ length: RIDER.plates }, (v, i) => ({ dead: i >= e.plates, open: false })), pipName: 'pips.plates', mark: e => e.plates * 10 + (e.spin > 0 ? 2 : e.state === 'run' ? 1 : 0),
  step(e, dt, alive, dx, dy, d, shipSpeed) {
    if (e.grace > 0) e.grace -= dt; if (e.pel > 0) e.pel -= dt; if (e.soak > 0) e.soak = Math.max(0, e.soak - 25 * dt); if (e.block > 0) e.block -= dt; const a0 = e.a;
    if (e.spin > 0) { e.spin -= dt; e.a += e.spinV * dt; e.spinV *= Math.exp(-dt * 0.8); const f = Math.exp(-dt / P.dragTau); e.vx *= f; e.vy *= f; e.x += e.vx * dt; e.y += e.vy * dt; e.on = 0; if (e.spin <= 0) { e.dir = e.a; e.burn = 1.3; sfx('riderRun', e.x, e.y); } }
    else {
      if ((e.t -= dt) <= 0) { if (e.state === 'run') { e.state = 'wide'; e.t = rnd(0.7, 1.2); const L = -dx * e.vy + dy * e.vx; e.side = L > 0 ? 1 : -1; } else { e.state = 'run'; e.t = rnd(2.6, 3.8); sfx('riderRun', e.x, e.y); } }
      if (e.state === 'run' && e.passed && d > 260) { e.state = 'wide'; e.t = rnd(0.7, 1.2); e.passed = false; } if (d < 130) e.passed = true; // a pass that missed: out again, and round
      if ((e.thinkT -= dt) <= 0) { e.thinkT = RIDER.think; e.seen.push({ x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy }); if (e.seen.length > RIDER.late) e.seen.shift(); if (alive) riderThink(e, dx, dy, d); else e.level = 0.4; }
      if (e.burn > 0) e.burn -= dt; riderFly(e, e.dir, e.level, dt, e.burn > 0); e.on = e.level * (e.burn > 0 ? 1.7 : 1); // out of a spin it burns hard to get clear
    }
    e.x = mod(e.x, WORLD_W); e.y = mod(e.y, WORLD_H); e.bank += (clamp(-wrapAngle(e.a - a0) / dt * 0.16, -0.75, 0.75) - e.bank) * Math.min(1, dt * 7);
    if (stepCount % 5 === 0) { e.trail.push(e.x, e.y); if (e.trail.length > 60) e.trail.splice(0, 2); }
    for (const r of rocks) { const rx = wrapDelta(e.x - r.x, WORLD_W), ry = wrapDelta(e.y - r.y, WORLD_H), rd = Math.hypot(rx, ry) || 1e-6, reach = r.hitR + e.r - 3; if (rd >= reach) continue; // it bounces off rocks as anyone does
      const nx = rx / rd, ny = ry / rd, vn = (e.vx - r.vx) * nx + (e.vy - r.vy) * ny; e.x = mod(e.x + nx * (reach - rd), WORLD_W); e.y = mod(e.y + ny * (reach - rd), WORLD_H); if (vn < 0) { e.vx -= 1.4 * vn * nx; e.vy -= 1.4 * vn * ny; if (vn < -120) { e.stats.rock++; sfx('bump', e.x, e.y); burst(e.x, e.y, 6, 240, '#b9b2a6', 0.4); logEvent({ k: 'riderrock', v: Math.round(-vn) }); } } }
    if (e.touch > 0) e.touch -= dt; if (!alive || d >= e.r + SHIP_R || e.touch > 0 || e.grace > 0) return; // one contact at a time, and none while it is still reeling: every plate takes a new pass
    e.touch = 0.45; const nx = dx / d, ny = dy / d, mine = -(ship.vx * nx + ship.vy * ny), its = e.vx * nx + e.vy * ny, k = mine - its + ramEase(), close = mine + its, gap = e.r + SHIP_R - d; // the faster nose wins
    ship.x += nx * gap * 0.5; ship.y += ny * gap * 0.5; e.x = mod(e.x - nx * gap * 0.5, WORLD_W); e.y = mod(e.y - ny * gap * 0.5, WORLD_H); if (close <= 0) return;
    e.stats.hits++; const won = k >= RIDER.win ? 1 : k <= -RIDER.win ? -1 : 0; if (won <= 0) rollEnd('bounce'); logEvent({ k: 'joust', won, mine: Math.round(mine), its: Math.round(its) }); game.shake = Math.max(game.shake || 0, 0.18); if (ship.sledge > 0) sledgeStop();
    if (won > 0) { hurtShip(ramCost(), 'ram:boss'); ship.vx *= 0.85; ship.vy *= 0.85; e.vx = -nx * (420 + mine * 0.75); e.vy = -ny * (420 + mine * 0.75); if (plateOff(e, 1, 'ram')) return; riderSpin(e, RIDER.spin); }
    else if (won < 0) { e.stats.wins++; const hd = foeHits(RIDER.cost, '#ff7a5a'); ship.vx += nx * its * 0.8; ship.vy += ny * its * 0.8; e.vx *= 0.5; e.vy *= 0.5; e.state = 'wide'; e.t = rnd(1.6, 2.3); sfx('joustLost'); logEvent({ k: 'riderhit', hull: +hd.toFixed(1), shield: Math.round(ship.shield) }); }
    else { e.stats.draws++; const v = close * 0.6; ship.vx += nx * v; ship.vy += ny * v; e.vx -= nx * v; e.vy -= ny * v; hurtShip(4, 'bounce:machine'); e.state = 'wide'; e.t = rnd(0.7, 1.1); sfx('clang', null, null, { f: 120, v: 0.9 }); }
  },
  hurt(e, dmg, by) { // the same things that work on anyone
    e.hitFlash = 0.1; if (e.grace > 0 && by !== 'blast') return false;
    if (by === 'gun') { if ((e.soak += dmg) >= plateHull()) return plateOff(e, 1, by); return false; }
    if (by === 'scatter') { if ((e.soak += dmg * 0.4) >= plateHull() && !(e.pel > 0)) { e.pel = 0.6; return plateOff(e, 1, by); } return false; }
    if (by === 'lance' || by === 'sledge') { const q = plateOff(e, 1, by); if (!q) riderSpin(e, 0.6); return q; }
    if (by === 'blast') { const a = Math.atan2(wrapDelta(e.y - BLOW.y, WORLD_H), wrapDelta(e.x - BLOW.x, WORLD_W)); e.vx += Math.cos(a) * 420; e.vy += Math.sin(a) * 420; if (!(e.spin > 0.6)) riderSpin(e, 1.2); return false; }
    return plateOff(e, 1, by);
  },
  blocked: (e, ca, sa) => !(e.spin > 0) && -(ca * Math.cos(e.a) + sa * Math.sin(e.a)) > 0.77, pellet: (e, s) => { const v = Math.hypot(s.vx, s.vy) || 1; return FOES.outrider.blocked(e, s.vx / v, s.vy / v); },
  see: e => ({ ram: e.spin > 0 || Math.cos(Math.atan2(wrapDelta(ship.y - e.y, WORLD_H), wrapDelta(ship.x - e.x, WORLD_W)) - Math.atan2(e.vy, e.vx)) < 0.5 ? 200 : 900, win: 55, lose: 28, goal: 0.45, shoot: true }),
  under(c, e, x, y, V) { c.lineCap = 'round'; for (let k = 2; k < e.trail.length; k += 2) { c.strokeStyle = 'rgba(255,90,66,' + (0.4 * k / e.trail.length).toFixed(3) + ')'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(V.nx(e.trail[k - 2]), V.ny(e.trail[k - 1])); c.lineTo(V.nx(e.trail[k]), V.ny(e.trail[k + 1])); c.stroke(); } },
  model(e, x, y) { rockGL.nextModel(); rockGL.drawPart(MODELS.rider, x, y, 0, 1.12, e.a, 0, e.bank, e.on > 0 ? Math.min(1.2, 0.6 + 0.4 * e.on) : 0.1, e.state === 'run' ? 1 : 0.5, e.hitFlash > 0 ? 0.5 : 0);
    const c = Math.cos(e.a), s = Math.sin(e.a); for (let i = 0; i < e.plates; i++) { const q = i % 2 ? -1 : 1, on = i >= RIDER.row, r = Math.floor((on ? i - RIDER.row : i) / 2), k = on ? 1.4 : 1.12; rockGL.drawPart(q > 0 ? MODELS.riderPlateR : MODELS.riderPlateL, x + (12 - r * 15) * 1.12 * c, y + (12 - r * 15) * 1.12 * s, on ? 3 : 0, k, e.a, 0, e.bank, on ? 1 : 0.7, 0, e.grace > 0 && Math.sin(simTime * 40) > 0 ? 0.5 : 0); } },
  draw(c, e, x, y, V) {
    if (!(e.spin > 0)) { // its own path preview, in red: 0.9 seconds of what it means to do
      const q = { x, y, vx: e.vx, vy: e.vy, a: e.a }; c.fillStyle = e.state === 'run' ? 'rgba(255,110,84,0.95)' : 'rgba(255,110,84,0.5)'; for (let i = 1; i <= 27; i++) { riderFly(q, e.dir, e.level, 1 / 30); if (i % 3 === 0) c.fillRect(q.x - 2.5, q.y - 2.5, 5, 5); }
      c.strokeStyle = c.fillStyle; c.lineWidth = 2.5; c.beginPath(); c.arc(q.x, q.y, 17, 0, 6.2832); c.stroke();
    }
    c.translate(x, y); if (e.soak > 5) { c.strokeStyle = 'rgba(255,200,130,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 38, -1.57, -1.57 + 6.283 * Math.min(1, e.soak / RIDER.gun)); c.stroke(); }
    c.rotate(e.a); c.globalCompositeOperation = 'lighter'; if (e.on > 0) for (const sy of [-9, 9]) { const l = (26 + 12 * Math.random()) * e.on; c.fillStyle = 'rgba(255,60,40,0.5)'; c.beginPath(); c.moveTo(-26, sy - 5); c.lineTo(-26 - l * 1.4, sy); c.lineTo(-26, sy + 5); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,225,205,0.9)'; c.beginPath(); c.moveTo(-26, sy - 2.4); c.lineTo(-26 - l * 0.7, sy); c.lineTo(-26, sy + 2.4); c.closePath(); c.fill(); glow(c, '255,90,60', -30, sy, 46 * (0.6 + e.on * 0.5), 0.8); }
    if (e.spin > 0) { c.rotate(-e.a); for (let i = 0; i < 3; i++) glow(c, '255,220,150', Math.cos(simTime * 7 + i * 2.1) * 34, Math.sin(simTime * 7 + i * 2.1) * 34, 20, 0.8); }
  } };

Object.assign(NEW_WAVES, {
  dredger: { rocks: 0.75, boss: 'dredger', thin: 0.45,
    mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, noPacks: true }, rounds: 2, again() { spawnDredger(); }, setup() { this.again(roundNow()); }, tension: x => x + 0.35,
    clear: (x, y) => !enemies.some(e => e.kind === 'dredger' && foeDist(e, { x, y }) < 520),
    pull(x, y) { const e = enemies.find(q => q.kind === 'dredger'); if (!e || foeDist(e, { x, y }) > 1100) return NOPULL; const L = toBody(e, x, y), k = wakeAt(e, L[0], L[1]); return { u: -Math.sin(e.a) * k, v: Math.cos(e.a) * k }; },
    map(c, mx, my, mw, mh) { const e = enemies.find(q => q.kind === 'dredger'); if (!e) return; const l = mw / WORLD_W; c.save(); c.beginPath(); c.rect(mx, my, mw, mh); c.clip(); for (const w of [-mw, 0, mw]) for (const h of [-mh, 0, mh]) { c.save(); c.translate(mx + e.x * l + w, my + e.y * l + h); c.rotate(e.a); c.fillStyle = '#c9703a'; for (const s of [1, -1]) { c.beginPath(); for (let i = 0; i < DREDGE.hull.length; i += 2) c.lineTo(DREDGE.hull[i] * l, s * (DREDGE.hull[i + 1] + e.open * DREDGE.gap) * l); c.closePath(); c.fill(); } c.fillStyle = '#ffd0a0'; DREDGE.pods.forEach((p, i) => { if (e.pods[i].hp > 0) c.fillRect(p[0] * l - 1.2, p[1] * l - 1.2, 2.4, 2.4); }); c.restore(); } c.restore(); } },

  outrider: { rocks: 0.5, boss: 'outrider', thin: 0.35,
    mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, noPacks: true }, setup() { spawnRider(); }, tension: x => x + 0.4 },
});
const NOPULL = { u: 0, v: 0 };
LAB_ORDER.push('dredger', 'outrider');
// The lab's playing order for the next playthrough: what changed most and what was never played comes first.
LAB_ORDER.splice(0, LAB_ORDER.length, 'hush', 'labscram', 'labstill', 'limpets', 'reef', 'dredger', 'outrider', 'carom', 'labpike', 'labthread', 'labpost', 'powder', 'sink', 'burnline', 'stream', 'hushpowder', 'cairn', 'lode', 'convoy', 'leaders', 'firethicket', 'cairnpowder', 'caromnest', 'swarmstream', 'firekiln', 'powderthicket',
  'hushstill', 'pikefire', 'limpreef', 'postnest'); // the remixes of the campaign, last so that the old numbers stay
