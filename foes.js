// Thrust: the newer enemies. index.html calls the functions here at the right moments; the names it does not find in
// this file (ship, enemies, game, killEnemy ...) are its own, reached when a function runs, not when this file loads.
//
// FOES[kind]:
//   no            its number in the flight recordings
//   col, rgb      its colour (arrows, minimap, sparks) as '#rrggbb' and as 'r,g,b'
//   dot, arrow    size on the minimap; whether an arrow points at it from the screen edge
//   boom, ore, score, dieSfx   what happens when it dies; onDie(e, by) for anything more
//   waveOnly      it leaves when its wave ends. noBurst: a Powder Field burst passes it by
//   step(e, dt, alive, dx, dy, d, shipSpeed)   one step. dx, dy, d point from it to the ship
//   hurt(e, dmg, by)     return undefined to take the damage the usual way, or true (dead) or false (nothing more to do)
//   blocked(e, ca, sa)   does it stop the laser coming along (ca, sa)? lit(e, dt, hit): the laser is on it this step
//   beam(e, ox, oy, ca, sa, wide)    for shapes a circle does not fit: { d, blocked, part } or null. wide: half the width of a broad beam
//   sledge(e)     'die' if the ship's Sledge kills it on this contact, 'end' if it stops the ship. Without it, any contact ends the run
//   pellet(e, s)  true if a Scatter pellet does nothing to it
//   under / draw / model       drawn below the rocks, above everything, and as a lit model
//   big           a large arrow. pips(e), pipName   for a boss: its parts as { dead, open }, shown at the top, and the key of their name in lang-en.js
//   see(e, d)     what the bot makes of it: { ram, win, lose, hard, goal, shoot }, see botRollout
'use strict';
const FOE_ARRIVE = { leader: 'packLead', convoy: 'convoyCome', threader: 'threadJoin', bollard: 'domeRise', cairn: 'cairnCome', scrambler: 'scramCome' }; // sounds on arrival

// ---------- shared ----------
const foeDist = (a, b) => { const x = wrapDelta(a.x - b.x, WORLD_W), y = wrapDelta(a.y - b.y, WORLD_H); return Math.sqrt(x * x + y * y); }; // a good deal faster than Math.hypot, and it is called for every rock
const hurtText = (hull, shield) => hull > 0 ? tr('say.hull', { n: Math.round(hull) }) : tr('say.shield', { n: Math.round(shield) }); // what a hit has cost
function foeSay(text, tint) { particles.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: ship.vx * 0.6, vy: ship.vy * 0.6 - 80, age: 0, life: 1.0, color: 'text', text, tint: tint || COL.hit }); }
function foeHits(cost, spark) { // the ship takes a proper hit: the view jolts, the bar flashes, the loss floats up. Returns the hull damage.
  cost *= foeBite(); const hd = hurtShip(cost);
  game.jolt = 0.3; game.barFlash = hd > 0 ? 'hull' : 'shield'; game.barFlashT = 0.6;
  burst(mod(ship.x, WORLD_W), mod(ship.y, WORLD_H), 18, 520, spark || '#ff7a6a', 0.5); sfx(hd > 0 ? 'hull' : 'shield');
  foeSay(hurtText(hd, cost));
  return hd;
}
function foeBounce(e, dx, dy, d, reach, amount) { // the ship is thrown back off something solid. Returns the speed it came in with.
  const nx = dx / d, ny = dy / d, vn = (ship.vx - e.vx) * nx + (ship.vy - e.vy) * ny, clear = d - reach;
  ship.x -= nx * clear; ship.y -= ny * clear;
  if (vn < 0) { const k = (1 + amount / 100) * vn; ship.vx -= k * nx; ship.vy -= k * ny; }
  if (vn < -40) rollEnd('bounce'); // On a Roll
  return -vn;
}
function foeAside(e) { // rocks shoulder it aside
  for (const r of rocks) {
    const rx = wrapDelta(e.x - r.x, WORLD_W); if (rx > r.hitR + e.r || rx < -r.hitR - e.r) continue; const ry = wrapDelta(e.y - r.y, WORLD_H), rd = Math.hypot(rx, ry) || 1e-6;
    if (rd < r.hitR + e.r) { e.x = mod(e.x + rx / rd * (r.hitR + e.r - rd), WORLD_W); e.y = mod(e.y + ry / rd * (r.hitR + e.r - rd), WORLD_H); }
  }
}
function dropRock(i) { logEvent({ k: 'gone', id: rocks[i].id }); rocks.splice(i, 1); }
function foeOnScreen(e, margin) {
  const s = Math.sqrt(W * H / (VIEW_W * VIEW_H)) * cam.zoom; // not viewBase(): enemies ask this before they strike, and that must be the same on a phone with its wider view
  return Math.abs(wrapDelta(e.x - ship.x - cam.ox, WORLD_W)) < W / 2 / s - margin && Math.abs(wrapDelta(e.y - ship.y - cam.oy, WORLD_H)) < H / 2 / s - margin;
}
function foeOre(x, y, vx, vy, n, value, color, speed, life) {
  for (let k = 0; k < n; k++) {
    const a = rnd(0, 6.283), v = rnd(0.25, 1) * speed;
    ores.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, age: 0, life: P.oreLife * (life || 1), value, color, pulled: false, ph: rnd(0, 6.283) });
  }
}

// ---------- the ship's wake: the exact line it flew, by distance ----------
const WAKE = { p: [], s: 0, KEEP: 3400, // p: x, y and distance along the line, three numbers a point; x is the ship's own unwrapped x
  reset() { this.p.length = 0; },
  step(alive) {
    const p = this.p, n = p.length;
    if (!alive) { p.length = 0; return; }
    if (!n) { p.push(ship.x, ship.y, this.s); return; }
    const d = Math.hypot(ship.x - p[n - 3], ship.y - p[n - 2]);
    if (d > 300) { p.length = 0; return; } // the ship was put somewhere else
    if (d < 8) return;
    this.s += d; p.push(ship.x, ship.y, this.s);
    let cut = 0; while (this.s - p[cut + 5] > this.KEEP) cut += 3;
    if (cut > 90) p.splice(0, cut);
  },
  get from() { return this.p.length ? this.p[2] : this.s; },
  get len() { return this.s - this.from; },
  index(s) { const p = this.p; let a = 0, b = p.length / 3 - 1; while (a < b) { const m = (a + b) >> 1; if (p[m * 3 + 2] < s) a = m + 1; else b = m; } return a; }, // the first point at or past s
  at(s, o) { // where the line is at distance s, and which way it runs there
    const p = this.p; if (p.length < 6) { o.x = ship.x; o.y = ship.y; o.a = ship.a; return o; }
    const i = Math.max(1, this.index(s)) * 3, x0 = p[i - 3], y0 = p[i - 2], s0 = p[i - 1], x1 = p[i], y1 = p[i + 1], s1 = p[i + 2], k = clamp((s - s0) / (s1 - s0 || 1), 0, 1);
    o.x = x0 + (x1 - x0) * k; o.y = y0 + (y1 - y0) * k; o.a = Math.atan2(y1 - y0, x1 - x0); return o;
  } };

const FOES = {};

// ---------- Harker: an open dish that listens for the engine ----------
// Inside its ring, thrust fills the dish (part thrust in proportion). Full, it howls for Hounds and stays shut for a while.
// Coasting is silent. A ram, a Blast, a Lance or a Scatter breaks an open one without a sound; the laser only glances off.
// The howl is the one thing that shuts it. What the ship shows of all this is noiseMeter, at the end of this part.
const HARK = { hear: 480, fill: 0.5, drain: 2.2, shut: 4, call: 4, hp: 140, ram: 300 }; // call: how long the Hounds it called are marked
function spawnHarker(x, y, vx, vy) {
  enemies.push({ id: ++enemyId, kind: 'harker', x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: vx || 0, vy: vy || 0, a: rnd(0, 6.283), r: 34, hp: HARK.hp, ear: 0, heard: 0, shut: 0, open: 1, tick: 0, hitFlash: 0, block: 0, inside: false, howled: false, said: 0, call: null });
}
function harkSay(e, text, tint, wait, up) { // one short word above the dish
  if (e.said > simTime) return false; e.said = simTime + (wait || 1.1);
  particles.push({ x: e.x, y: mod(e.y - (up || 34), WORLD_H), vx: 0, vy: -26, age: 0, life: 1.2, color: 'text', text, tint }); return true;
}
function harkClank(e, v) { // a hit on the folded plates: sparks, a dull knock, and why
  e.block = 0.22; if (harkSay(e, tr('say.shut'), '#c3d0de', 0.8)) { sfx('harkClank', e.x, e.y, { v }); burst(e.x, e.y, 14, 340, '#dfe8f2', 0.4); }
}
function harkHowl(e) {
  e.ear = 0; e.shut = HARK.shut; e.howl = 1.1; e.howled = true;
  const n = Math.max(0, Math.min(game.wave >= 20 ? 5 : 3, houndCap() + 2 - countKind('hound')));
  const from = Math.atan2(wrapDelta(e.y - ship.y, WORLD_H), wrapDelta(e.x - ship.x, WORLD_W)) + rnd(-0.45, 0.45), p = [ship.x + Math.cos(from) * 1350, ship.y + Math.sin(from) * 1350]; // from behind the dish, so that they come past the thing that called them
  for (let k = 0; k < n; k++) { spawnHound(mod(p[0] + rnd(-90, 90), WORLD_W), mod(p[1] + rnd(-90, 90), WORLD_H)); const h = enemies[enemies.length - 1]; h.caller = e.id; h.callEnd = simTime + HARK.call; }
  e.call = n ? { x: mod(p[0], WORLD_W), y: mod(p[1], WORLD_H), t: 0 } : null; e.said = 0; harkSay(e, tr(n ? 'say.called' : 'say.howl'), '#ffe6c8', 1.5, 66);
  thump(e.x, e.y, 0.2, '255,120,50', 0.16); burst(e.x, e.y, 26, 520, '#ffb070', 0.6);
  sfx('harkShut', e.x, e.y); sfx('harkHowl', e.x, e.y); logEvent({ k: 'howl', n }); if (n > 0) logEvent({ k: 'espawn', kind: 'hound', n, called: 1 });
}
// How fast the ship would meet the dish if it coasted from here, 0 if it would miss. Drag takes the way still to go, divided by dragTau, off its speed.
function harkMeet(e, dx, dy, d) {
  const vx = ship.vx - e.vx, vy = ship.vy - e.vy, v = Math.hypot(vx, vy) || 1, miss = Math.abs(dx * vy - dy * vx) / v, along = -(dx * vx + dy * vy) / v, R = e.r + SHIP_R;
  return along <= 0 || miss >= R ? 0 : Math.max(0, v - Math.max(0, along - Math.sqrt(R * R - miss * miss)) / P.dragTau) * Math.sqrt(1 - miss * miss / (R * R)); // a glancing touch counts for less
}
FOES.harker = { no: 7, col: '#f2d9a4', rgb: '255,206,140', dot: 5, arrow: false, boom: 120, ore: 8, score: 220, dieSfx: 'harkerDie', waveOnly: true,
  mark: e => e.shut > 0 ? 1 : 0,
  step(e, dt, alive, dx, dy, d) {
    e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); e.a += 0.10 * dt; foeAside(e);
    if (e.block > 0) e.block -= dt;
    if (e.howl > 0) e.howl -= dt;
    if (e.call) { const was = e.call.t; e.call.t += dt; if (was < 0.7 && e.call.t >= 0.7) sfx('pack'); if (e.call.t > HARK.call) e.call = null; } // the pack answers after the howl, not in it
    if (e.shut > 0) { e.shut -= dt; if (e.shut <= 0) { e.shut = 0; e.howled = false; sfx('harkOpen', e.x, e.y); } }
    e.open += ((e.shut > 0 ? 0 : 1) - e.open) * (1 - Math.exp(-dt * (e.shut > 0 ? 16 : 5)));
    const near = alive && game.state === 'play' && d < HARK.hear;
    if (near !== e.inside) { // over the edge of the ring
      e.inside = near;
      if (near && e.shut <= 0) { sfx('harkIn', null, null, { v: 0.8 }); if (!game.run.hushTold && !BOT.on) { game.run.hushTold = true; HUSHTIP.t = HUSHTIP.life; HUSHTIP.key = 'tip.hush'; } }
      else if (!near && alive && !e.howled && game.state === 'play') sfx('harkSafe', null, null, { v: 0.8 }); // out again, unheard
    }
    const hears = near && e.shut <= 0 && (ship.level > 0 || ship.loud > 0), noise = Math.max(ship.level, ship.loud || 0); // a Sledge or a Backdraft is as loud as full thrust
    e.heard += ((hears ? noise : 0) - e.heard) * (1 - Math.exp(-dt * 10));
    if (hears) { e.ear += noise * dt / HARK.fill; e.tick -= dt; if (e.tick <= 0) { e.tick = 0.1; sfx('hark', e.x, e.y, { k: Math.min(1, e.ear) }); } }
    else e.ear = Math.max(0, e.ear - dt / HARK.drain);
    if (e.ear >= 1) harkHowl(e);
    if (alive && d < e.r + SHIP_R) {
      const impact = -((ship.vx - e.vx) * dx + (ship.vy - e.vy) * dy) / d;
      if (e.shut <= 0 && impact + ramEase() >= HARK.ram) { ramPay(); killEnemy(e, 'ram'); ship.vx *= 0.95; ship.vy *= 0.95; return; }
      if (impact > 40) { hurtShip(Math.max(0.5, P.shieldCost * impact / 100), 'bounce:machine'); logEvent({ k: 'hbounce', impact: Math.round(impact), shut: e.shut > 0 ? 1 : 0 });
        if (e.shut > 0) { e.said = 0; harkClank(e, clamp(impact / 500, 0.5, 1)); } else { e.block = 0.2; harkSay(e, tr('say.faster'), '#ffc98a'); sfx('clang', null, null, { f: 150, v: clamp(impact / 500, 0.3, 1) }); } }
      foeBounce(e, dx, dy, d, e.r + SHIP_R, P.bounce);
    }
  },
  hurt(e, dmg, by) {
    if (by === 'burst') { if (e.shut <= 0) harkHowl(e); return false; } // the noise of a burst is as good as an engine
    if (e.shut > 0) { harkClank(e, 0.7); return false; }
  },
  blocked: () => true,
  lit(e) { if (e.shut > 0) harkClank(e, 0.45); else harkSay(e, tr('say.ram'), '#9dffc4', 2.2); }, // the laser does nothing to it: say what does
  see: e => ({ ram: e.shut > 0 ? 1e9 : HARK.ram, win: 32, lose: 14, hard: true, goal: e.shut > 0 ? 3 : 0.9 }),
  under(c, e, x, y, V) { if (Math.abs(x - V.cx) < V.hw + HARK.hear && Math.abs(y - V.cy) < V.hh + HARK.hear) WFX.hearing(c, { x, y, r: HARK.hear, ear: e.ear, heard: e.heard, open: e.open, inside: e.inside, sx: ship.x, sy: ship.y }, ENV_BG); },
  model(e, x, y) {
    const fl = e.block > 0 ? (e.shut > 0 ? 0.35 : 0.08) : e.hitFlash > 0 ? 0.6 : 0, lit = e.shut > 0 ? 0.02 : 0.5 + 0.9 * e.ear, sc = 1.18;
    rockGL.nextModel(); rockGL.drawPart(MODELS.harkBase, x, y, 0, sc, e.a, 0, 0, lit, 0.5, fl);
    for (let i = 0; i < 8; i++) { // petals: open they lie tilted up, shut they fold over the ear
      const a = e.a + i / 8 * 6.2832, sway = 0.05 * Math.sin(simTime * 1.7 + i * 0.8 + e.id) + 0.10 * e.heard * Math.sin(simTime * 26 + i), up = (i & 1 ? 0.30 : 0.38) + sway + (1 - e.open) * 1.95;
      rockGL.drawPart(MODELS.harkPetal, x + Math.cos(a) * 14.5 * sc, y + Math.sin(a) * 14.5 * sc, (i & 1) * 1.2, sc, a, up, 0, lit, 0, fl);
    }
  },
  draw(c, e, x, y, V) {
    const dx = wrapDelta(ship.x - e.x, WORLD_W), dy = wrapDelta(ship.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1;
    if (Math.abs(x - V.cx) < V.hw + 90 && Math.abs(y - V.cy) < V.hh + 90) { c.save(); WFX.dish(c, { x, y, open: e.open, ear: e.ear, shut: e.shut / HARK.shut, hit: Math.min(1, Math.max(0, e.block) / 0.2), go: game.state === 'play' && d < HARK.hear * 1.6 && harkMeet(e, dx, dy, d) + ramEase() >= HARK.ram }, ENV); c.restore(); }
    if (e.howl > 0) WFX.howl(c, { x, y, k: 1 - e.howl / 1.1 }, ENV);
    if (e.call) { // the line the call runs out on, and the Hounds that come of it
      const hs = []; for (const h of enemies) if (h.caller === e.id && h.callEnd > simTime && Math.cos(h.a) * wrapDelta(e.x - h.x, WORLD_W) + Math.sin(h.a) * wrapDelta(e.y - h.y, WORLD_H) < 0) hs.push(V.nx(h.x), V.ny(h.y));
      WFX.called(c, { x, y, tx: x + wrapDelta(e.call.x - e.x, WORLD_W), ty: y + wrapDelta(e.call.y - e.y, WORLD_H), t: e.call.t, life: HARK.call, hounds: hs }, ENV);
    }
  } };
// The same hearing, shown on the ship: the fullest dish that is listening to it now, or null outside every ring.
// Not a copy with a life of its own: it reads the dishes, so it cannot disagree with them.
const HUSHTIP = { t: 0, life: 4, key: '' };
function noiseNow() {
  let q = null; if (game.state !== 'play' || game.title) return q;
  for (const e of enemies) if (e.kind === 'harker' && e.inside && (e.shut <= 0 || e.howl > 0.35)) { const ear = e.howl > 0.35 ? 1 : e.ear; if (!q || ear > q.ear) q = { ear, heard: e.heard, howl: e.howl > 0.35 }; }
  return q;
}
function noiseMeter(c) { const q = noiseNow(), view = W / (viewBase() * cam.zoom); // view: how much of the world is as wide as the screen
  if (q) { c.save(); WFX.noise(c, Object.assign({ x: ship.x, y: ship.y, burning: ship.level > 0 || ship.loud > 0 }, q), ENV); c.restore(); } if (HUSHTIP.t > 0) WFX.tip(c, { x: ship.x, y: ship.y - (q ? 124 : flowIn.k > 0.4 ? 148 : 78), text: tr(HUSHTIP.key), room: 0.8 * view, mid: ship.x + cam.ox, half: view / 2 - 14, a: Math.min(1, HUSHTIP.t / 0.4, (HUSHTIP.life - HUSHTIP.t) / 0.2) }, ENV); }

// ---------- the pack leader: a Hound of 150 hit points ----------
const LEADER = { hp: 150, ram: 420, scatter: 4 };
function spawnLedPack(count) {
  const a = rnd(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI);
  let lead = null;
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? -1 : 1, x = ship.x + Math.cos(a) * 1450 * side + rnd(-90, 90), y = ship.y + Math.sin(a) * 1450 * side + rnd(-90, 90); // half the pack from each side
    spawnHound(mod(x, WORLD_W), mod(y, WORLD_H));
    const h = enemies[enemies.length - 1]; h.pack = true; h.flank = side; h.boss = lead;
    if (!lead) { lead = h; h.lead = true; h.r = 32; h.hp = LEADER.hp * foeHull(); h.boss = null; }
  }
  logEvent({ k: 'espawn', kind: 'leader', n: 1 });
}
const AIM = [0, 0];
function packAim(e, tx, ty, d, dt) { // where a Hound of a led pack is heading
  AIM[0] = tx; AIM[1] = ty;
  if (e.scat > 0) { e.scat -= dt; AIM[0] = -tx; AIM[1] = -ty; }
  else if (!e.lead && e.boss && d > 300) { const w = Math.min(420, d * 0.7) * e.flank, l = Math.hypot(tx, ty) || 1; AIM[0] = tx - ty / l * w; AIM[1] = ty + tx / l * w; } // it swings wide and comes in from the side
  return AIM;
}
function leaderDown(e) {
  let n = 0;
  for (const h of enemies) if (h.boss === e) { h.boss = null; h.scat = LEADER.scatter; h.stun = 0; n++; }
  thump(e.x, e.y, 0.2, '255,120,90', 0.12);
  if (n) logEvent({ k: 'scatter', n });
}
function spillCargo(e) { foeOre(e.x, e.y, e.vx * 0.25, e.vy * 0.25, Math.ceil(game.quota / 18), 3, '#8fe0ff', 230, 1.6); } // a sixth of the quota

// ---------- Pike: a lancer that crosses your path at 1500 u/s ----------
// It keeps abreast of the ship, draws a line to where the ship is going, and a second later flies along it. It never
// corrects: a turn makes it miss. If it meets a rock it is stuck in it for a while: then any hit kills it, while a free one takes a second of laser.
const PIKE = { hp: 240, tell: 1.0, speed: 1500, over: 620, cost: 34, stuck: 6.5, ore: 11, gives: 20, call: 1.2, hush: 3 }; // gives: shield for one caught in a rock. call: how often a stuck one calls. hush: so long no other Pike strikes, so that there is time to go there
const pikeTug = e => { const n = 1 - e.t / PIKE.stuck, q = simTime * (3 + 6 * n * n) + e.id; return Math.max(0, Math.sin(q)) ** 2; }; // it pulls in heaves, more and more often
function spawnPike() {
  const p = spawnAway(1300);
  enemies.push({ id: ++enemyId, kind: 'pike', x: p[0], y: p[1], vx: 0, vy: 0, a: 0, r: 22, hp: PIKE.hp * foeHull(), state: 'hang', t: 1.6, side: Math.random() < 0.5 ? 1 : -1, rise: rnd(-200, 200), hitFlash: 0, block: 0, ux: 1, uy: 0, len: 0, left: 0, struck: false, rock: null });
  logEvent({ k: 'espawn', kind: 'pike', n: 1 });
}
function pikeClear(x, y, ux, uy, len) { // no large or medium rock on the line, up to where it means to meet the ship
  for (const r of rocks) { if (r.size === 1) continue; const dx = wrapDelta(r.x - x, WORLD_W), dy = wrapDelta(r.y - y, WORLD_H), al = dx * ux + dy * uy; if (al > 0 && al < len && Math.abs(dx * uy - dy * ux) < r.hitR + 20) return false; }
  return true;
}
FOES.pike = { no: 8, col: '#ff8a4a', rgb: '255,130,70', dot: 3, arrow: true, boom: 90, ore: 6, score: 180, dieSfx: 'pikeDie',
  mark: e => ({ hang: 0, tell: 2, dash: 3, stuck: 1 }[e.state] || 0),
  step(e, dt, alive, dx, dy, d) {
    e.t -= dt; if (e.block > 0) e.block -= dt;
    if (e.state === 'hang') {
      const sp = d < 1300 ? 1.6 : 2.4; // it holds a place beside the ship, on the side it is already on
      if (Math.abs(dx) > 300) e.side = dx < 0 ? 1 : -1;
      const wx = clamp(ship.vx * 0.92 + (dx + e.side * 760 + cam.ox * 0.6) * sp, -1050, 1050), wy = clamp(ship.vy * 0.92 + (dy + e.rise + cam.oy * 0.5) * sp, -900, 900), k = 1 - Math.exp(-dt * 2.6);
      e.vx += (wx - e.vx) * k; e.vy += (wy - e.vy) * k;
      e.a += clamp(wrapAngle(Math.atan2(dy, dx) - e.a), -5 * dt, 5 * dt);
      if (e.t <= 0 && alive && game.state === 'play' && d > 430 && d < 1100 && foeOnScreen(e, 40) && !(director.pikeGap > 0)) { // the line is drawn once and stays where it is
        const x0 = e.x + e.vx / 9, y0 = e.y + e.vy / 9; let T = PIKE.tell + d / PIKE.speed, ax = 0, ay = 0;
        for (let i = 0; i < 3; i++) { ax = wrapDelta(ship.x - x0, WORLD_W) + ship.vx * T; ay = wrapDelta(ship.y - y0, WORLD_H) + ship.vy * T; T = PIKE.tell + Math.hypot(ax, ay) / PIKE.speed; }
        const l = Math.hypot(ax, ay) || 1;
        if (e.t > -4 && !pikeClear(x0, y0, ax / l, ay / l, l)) { if ((e.look = (e.look || 0) - dt) <= 0) { e.look = 0.7; e.rise = rnd(-320, 320); } } // a rock stands in the way: it shifts and looks again, for four seconds at most
        else {
        e.ux = ax / l; e.uy = ay / l; e.cross = l; e.len = Math.min(l + PIKE.over, 1900); e.lx = x0; e.ly = y0;
        e.state = 'tell'; e.t = PIKE.tell; director.pikeGap = 1.5; sfx('pikeAim', e.x, e.y); }
      }
    } else if (e.state === 'tell') {
      const f = Math.exp(-dt * 9); e.vx *= f; e.vy *= f; e.a += clamp(wrapAngle(Math.atan2(e.uy, e.ux) - e.a), -9 * dt, 9 * dt);
      if (e.t <= 0) { e.state = 'dash'; e.left = e.len; e.struck = false; e.x = mod(e.lx, WORLD_W); e.y = mod(e.ly, WORLD_H); e.vx = e.ux * PIKE.speed; e.vy = e.uy * PIKE.speed; e.a = Math.atan2(e.uy, e.ux); sfx('pikeGo', e.x, e.y); logEvent({ k: 'pdash' }); }
    } else if (e.state === 'dash') {
      e.left -= PIKE.speed * dt;
      for (const r of rocks) {
        const rx = wrapDelta(r.x - e.x, WORLD_W), ry = wrapDelta(r.y - e.y, WORLD_H), rd = Math.hypot(rx, ry);
        if (rd > r.hitR + 14 || rx * e.ux + ry * e.uy < 0) continue;
        if (r.size === 1) { destroyRock(r, 'pike', e.ux, e.uy); break; } // it goes through small ones
        e.state = 'stuck'; e.t = PIKE.stuck; e.rock = r; e.ox = -rx - e.ux * 12; e.oy = -ry - e.uy * 12; r.vx += e.ux * 60; r.vy += e.uy * 60; r.hit = 0.2;
        burst(mod(e.x + e.ux * 30, WORLD_W), mod(e.y + e.uy * 30, WORLD_H), 16, 420, '#ffd0a0', 0.4); thump(e.x, e.y, 0.12, '255,150,90', 0.05); sfx('pikeStick', e.x, e.y); e.said = 0; e.heave = 0.4; e.call = 0.5; director.pikeGap = Math.max(director.pikeGap || 0, PIKE.hush); harkSay(e, tr('say.stuck'), '#9dffc4', 1, 58); shipTip('pstuck'); logEvent({ k: 'pstuck' }); break;
      }
      if (e.state === 'dash' && e.left <= 0) { e.state = 'slow'; e.t = 0.45; }
    } else if (e.state === 'slow') {
      const f = Math.exp(-dt * 7); e.vx *= f; e.vy *= f; if (e.t <= 0) { e.state = 'hang'; e.t = rnd(2.0, 3.0); e.rise = rnd(-220, 220); }
    } else if (e.state === 'stuck') {
      const r = e.rock;
      if (r && rocks.indexOf(r) < 0) { e.rock = null; e.vx = r.vx - e.ux * 60; e.vy = r.vy - e.uy * 60; } // the rock breaks round it: it drifts, dazed, for as long as it would have been stuck
      {
        if (e.rock) { e.x = mod(r.x + e.ox, WORLD_W); e.y = mod(r.y + e.oy, WORLD_H); e.vx = r.vx; e.vy = r.vy; } else { const f = Math.exp(-dt * 0.8); e.vx *= f; e.vy *= f; e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); }
        if ((e.call -= dt) <= 0 && e.t > 0.6 && d < 2400) { e.call = PIKE.call; sfx('pikeCall', null, null, { v: clamp(1.15 - d / 3200, 0.45, 1) }); } // heard wherever the ship is
        if ((e.heave -= dt) <= 0 && e.t > 0.2) { e.heave = 0.22 + 0.5 * e.t / PIKE.stuck; sfx('pikeTug', e.x, e.y, { v: clamp(1.2 - d / 1400, 0.2, 1) }); burst(mod(e.x + e.ux * 26, WORLD_W), mod(e.y + e.uy * 26, WORLD_H), 5, 260, '#ffd0a0', 0.35); }
        if (e.t <= 0) { e.state = 'slow'; e.t = 0.7; e.rock = null; e.vx = -e.ux * 420; e.vy = -e.uy * 420; sfx('clang', e.x, e.y, { f: 260, v: 0.5 }); }
      }
    }
    if (e.state !== 'stuck') { e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); if (e.state === 'hang') foeAside(e); }
    if (!alive || enemies.indexOf(e) < 0) return;
    const sx = wrapDelta(ship.x - e.x, WORLD_W), sy = wrapDelta(ship.y - e.y, WORLD_H), sd = Math.hypot(sx, sy) || 1e-6;
    if (e.state === 'dash') { // anywhere along its length counts
      const al = sx * e.ux + sy * e.uy, off = Math.abs(sx * e.uy - sy * e.ux);
      if (!e.struck && off < SHIP_R + 12 && al > -44 && al < 50) { e.struck = true; const hd = foeHits(PIKE.cost, '#ffb070'); sfx('boltHit'); logEvent({ k: 'piked', hull: +hd.toFixed(1), shield: Math.round(ship.shield), speed: Math.round(Math.hypot(ship.vx, ship.vy)) }); }
      return;
    }
    if (sd < e.r + SHIP_R + (e.state === 'stuck' ? 10 : 0)) {
      const toward = -((ship.vx - e.vx) * sx + (ship.vy - e.vy) * sy) / sd;
      if (toward + ramEase() >= (e.state === 'stuck' ? 30 : 260)) { const held = e.state === 'stuck'; if (!held) ramPay(); killEnemy(e, 'ram'); if (held) { ship.vx *= 0.35; ship.vy *= 0.35; } return; } // the blow goes into the Pike: the ship stops short of the rock
      e.vx -= sx / sd * 300 * dt * 8; e.vy -= sy / sd * 300 * dt * 8; // a gentle touch only pushes it off
    }
  },
  onDie(e) { if (e.state === 'stuck') { foeOre(e.x, e.y, -e.ux * 120, -e.uy * 120, PIKE.ore, 2, '#ff9a6a', 200); feedShield(PIKE.gives, 'pike'); game.barFlash = 'shield'; game.barFlashT = 0.5; e.said = 0; harkSay(e, tr('say.caught', { n: PIKE.gives }), '#9dffc4', 1, 30); thump(e.x, e.y, 0.2, '190,255,214', 0.1); sfx('pikeCaught', e.x, e.y); logEvent({ k: 'pcaught' }); } },
  hurt(e, dmg, by) { if (e.state === 'stuck') { killEnemy(e, by); return true; } }, // caught: whatever hits it
  blocked: e => e.state === 'dash', // too fast for the laser to bite
  see(e, d) {
    const out = [{ ram: e.state === 'stuck' ? 30 : 260, win: e.state === 'stuck' ? 40 : 26, lose: 2, goal: e.state === 'stuck' ? 0.4 : 1.3, shoot: true }];
    if (e.state === 'tell') for (let q = -1; q <= 1; q++) out.push({ k: 'aim', x: d[0] + e.ux * (e.cross + q * 130), y: d[1] + e.uy * (e.cross + q * 130), vx: 0, vy: 0, r: 60 });
    return out;
  },
  draw(c, e, x, y, V) {
    if (e.state === 'tell') { c.save(); WFX.pikeLine(c, { x: V.nx(e.lx), y: V.ny(e.ly), ux: e.ux, uy: e.uy, len: e.len, cross: e.cross, k: 1 - e.t / PIKE.tell }, ENV); c.restore(); }
    if (e.state === 'dash') { c.save(); WFX.pikeDash(c, { x, y, ux: e.ux, uy: e.uy, gone: e.len - e.left }, ENV); c.restore(); }
    c.globalCompositeOperation = 'lighter';
    if (e.state === 'stuck') { // an opening: marked as such, its bare engine at the tail, and how long it lasts
      const g = pikeTug(e), tx = x - e.ux * (50 + 8 * g), ty = y - e.uy * (50 + 8 * g), left = clamp(e.t / PIKE.stuck, 0, 1), late = e.t < 1.1;
      if (g > 0.5) glow(c, '255,190,120', x + e.ux * 30, y + e.uy * 30, 60, g); glow(c, '125,255,176', tx, ty, 74 + 20 * g, 0.85);
      c.globalCompositeOperation = 'source-over'; c.fillStyle = '#eafff2'; c.beginPath(); c.arc(tx, ty, 6 + 3 * g, 0, 6.2832); c.fill(); cueMarks(c, x - e.ux * 14, y - e.uy * 14, 58, true);
      c.lineCap = 'butt'; c.strokeStyle = 'rgba(8,11,16,0.6)'; c.lineWidth = 7; c.beginPath(); c.arc(x - e.ux * 14, y - e.uy * 14, 50, 0, 6.2832); c.stroke(); c.strokeStyle = late ? 'rgba(255,140,90,0.95)' : 'rgba(125,255,176,0.95)'; c.lineWidth = 4; c.beginPath(); c.arc(x - e.ux * 14, y - e.uy * 14, 50, -1.5708, -1.5708 + 6.2832 * left); c.stroke();
    } else glow(c, '255,120,50', x - Math.cos(e.a) * 54, y - Math.sin(e.a) * 54, e.state === 'dash' ? 120 : 50, 0.8);
  },
  model(e, x, y) {
    const g = e.state === 'stuck' ? pikeTug(e) : 0, shake = g * 0.22 * Math.sin(simTime * 23), aim = e.state === 'tell' ? 1 - e.t / PIKE.tell : e.state === 'dash' ? 1 : 0;
    rockGL.drawModel(MODELS.pike, x - e.ux * 9 * g, y - e.uy * 9 * g, 1.36, e.a + shake, 0, 0.35 + 1.1 * aim, 0, e.hitFlash > 0 ? 0.7 : 0);
  } };

// ---------- Threader: it rides the line the ship flew ----------
// It gains on whoever just flies on (gain, up to top), so sooner or later it has to be met: a loop back across the line, and its long side
// lies open. It winds round the rocks the ship flew past and breaks small ones. Its head is plated: nothing goes through that.
const THREAD = { hp: 110, back: 900, lost: 2600, speed: 560, gain: 130, top: 1100, cost: 15, join: 2, rest: 2.6, segs: 6, gap: 21, ram: 260, near: 260, plate: 0.5 };
const THREAD_LEN = 27 + THREAD.segs * THREAD.gap;
function spawnThreader() {
  enemies.push({ id: ++enemyId, kind: 'threader', x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: 0, vy: 0, a: 0, r: 26, hp: THREAD.hp * foeHull(), state: 'wait', t: 3, s: 0, seg: [], touch: 0, hitFlash: 0, block: 0, slack: 0 });
}
function threadPose(e) { // the head and the vertebrae, each at its own place on the line, and pushed aside where a rock stands on it
  const near = rocks.filter(r => r.size > 1 && foeDist(e, r) < r.hitR + 230);
  for (let k = 0; k <= THREAD.segs; k++) { const o = e.seg[k] || (e.seg[k] = { x: 0, y: 0, a: 0, r: 14, vx: 0, vy: 0 }); WAKE.at(e.s - (k ? 27 + (k - 1) * THREAD.gap : 0), o); const x = o.x, y = o.y;
    for (const r of near) { const rx = wrapDelta(o.x - r.x, WORLD_W), ry = wrapDelta(o.y - r.y, WORLD_H), rd = Math.hypot(rx, ry) || 1e-6, room = r.hitR + 17; if (rd < room) { o.x += rx / rd * (room - rd); o.y += ry / rd * (room - rd); } }
    o.ox = (o.ox || 0) + (o.x - x - (o.ox || 0)) * 0.12; o.oy = (o.oy || 0) + (o.y - y - (o.oy || 0)) * 0.12; o.x = x + o.ox; o.y = y + o.oy; } // it bends out and back smoothly
  for (let k = 0; k <= THREAD.segs; k++) { const o = e.seg[k], p = e.seg[Math.max(0, k - 1)], q = e.seg[Math.min(THREAD.segs, k + 1)]; if (Math.abs(o.ox) + Math.abs(o.oy) > 2) o.a = Math.atan2(p.y - q.y, p.x - q.x); }
  const go = e.state === 'ride' ? e.v || THREAD.speed : 0; for (const o of e.seg) { o.vx = Math.cos(o.a) * go; o.vy = Math.sin(o.a) * go; }
  e.x = mod(e.seg[0].x, WORLD_W); e.y = mod(e.seg[0].y, WORLD_H); e.a = e.seg[0].a; e.vx = Math.cos(e.a) * go; e.vy = Math.sin(e.a) * go;
}
const threadStart = e => Math.max(WAKE.from + THREAD_LEN, WAKE.s - THREAD.back - e.slack);
FOES.threader = { no: 9, col: '#b4ff50', rgb: '180,255,90', dot: 4, arrow: true, boom: 100, ore: 8, score: 220, dieSfx: 'threadDie',
  mark: e => ({ wait: 0, join: 1, ride: 2 }[e.state]),
  step(e, dt, alive, dx, dy, d) {
    if (e.block > 0) e.block -= dt;
    if (e.touch > 0) e.touch -= dt;
    e.t -= dt;
    if (!alive || WAKE.len < THREAD_LEN + 60) { if (e.state !== 'wait') { e.state = 'wait'; e.t = 3; } }
    if (e.state === 'wait') { // nowhere yet: it waits for a line long enough to ride
      e.x = mod(ship.x, WORLD_W); e.y = mod(ship.y, WORLD_H); e.vx = e.vy = 0;
      if (alive && e.t <= 0 && WAKE.len > THREAD.back * 0.7) { e.state = 'join'; e.t = 1.2; e.s = threadStart(e); threadPose(e); if (!e.met) { e.met = true; logEvent({ k: 'espawn', kind: 'threader', n: 1 }); } }
      return;
    }
    if (e.state === 'join') { // it holds still and glows, then sets off
      if (e.t <= 0) { e.state = 'ride'; if (e.far) { e.far = false; e.s = threadStart(e); } }
    } else {
      const sp = Math.hypot(ship.vx, ship.vy); e.v = clamp(sp + THREAD.gain, THREAD.speed, THREAD.top); e.gapS = WAKE.s - e.s;
      e.s = Math.min(e.s + e.v * dt, WAKE.s + 8);
      if (WAKE.s - e.s > THREAD.lost) { e.state = 'join'; e.t = THREAD.join; e.far = true; }
      if (e.gapS < 700) shipTip('thread');
      if ((e.hum = (e.hum || 0) - dt) <= 0 && d < 800) { e.hum = clamp(e.gapS / 1400, 0.16, 0.5); sfx('threadHum', e.x, e.y); } // quicker the closer it is
    }
    e.s = Math.max(e.s, WAKE.from + THREAD_LEN); threadPose(e);
    if (e.state === 'ride') for (const r of rocks.slice()) if (r.size === 1 && foeDist(e, r) < r.hitR + 14) destroyRock(r, 'thread', e.vx, e.vy); // small ones do not stop it
    if (!alive) return;
    for (let k = 0; k <= THREAD.segs; k++) {
      const o = e.seg[k], sx = wrapDelta(ship.x - o.x, WORLD_W), sy = wrapDelta(ship.y - o.y, WORLD_H), sd = Math.hypot(sx, sy) || 1e-6;
      if (sd > (k ? 14 : 18) + SHIP_R) continue;
      const nose = k === 0 && (sx * Math.cos(o.a) + sy * Math.sin(o.a)) / sd > 0.62, toward = -(ship.vx * sx + ship.vy * sy) / sd;
      if (!nose && toward + ramEase() >= THREAD.ram) { ramPay(); killEnemy(e, 'ram'); ship.vx *= 0.95; ship.vy *= 0.95; return; }
      if (e.touch > 0 || !nose) break; // a slow brush along its side does nothing to either
      e.touch = 1; const hd = foeHits(THREAD.cost, '#c8ff80'); sfx('threadBite'); logEvent({ k: 'pricked', hull: +hd.toFixed(1), shield: Math.round(ship.shield), speed: Math.round(Math.hypot(ship.vx, ship.vy)) });
      e.s = Math.max(WAKE.from + THREAD_LEN, e.s - THREAD.back); e.state = 'join'; e.t = THREAD.rest; e.far = false; threadPose(e); break;
    }
  },
  hurt(e) { if (e.state === 'wait') return false; },
  beam(e, ox, oy, ca, sa, wide = 0) {
    if (e.state === 'wait') return null;
    let best = null;
    for (let k = 0; k <= THREAD.segs; k++) {
      const o = e.seg[k], dx = wrapDelta(o.x - ox, WORLD_W), dy = wrapDelta(o.y - oy, WORLD_H), along = dx * ca + dy * sa, off = Math.abs(dx * sa - dy * ca), r = k ? 14 : 18;
      if (off >= r + wide || along + r <= 0) continue;
      const near = Math.max(0, along - Math.sqrt(r * r - Math.min(off, r) ** 2));
      if (near < beamReach() && (!best || near < best.d)) best = { d: near, blocked: k === 0 && ca * Math.cos(o.a) + sa * Math.sin(o.a) < -THREAD.plate };
    }
    return best;
  },
  see(e, d) { if (e.state === 'wait') return null; const out = [{ ram: 1e9, win: 0, lose: 18 }]; // the plated head, and its open side
    for (let k = 2; k <= THREAD.segs; k += 2) { const o = e.seg[k]; if (o) out.push({ x: d[0] + wrapDelta(o.x - e.x, WORLD_W), y: d[1] + wrapDelta(o.y - e.y, WORLD_H), r: 14, ram: THREAD.ram, win: 26, lose: 0, goal: k === 4 ? (e.gapS < 600 ? 0.8 : 1.6) : 0, shoot: true }); } return out; },
  under(c, e, x, y, V) { if (e.state !== 'wait') WFX.thread(c, { p: WAKE.p, i: WAKE.index(e.s), nx: V.nx, ny: V.ny, x, y, join: e.state === 'join' }, ENV_BG); },
  model(e, x, y, V) {
    if (e.state === 'wait') return;
    const lit = e.state === 'join' ? 0.5 + 0.5 * Math.sin(simTime * 18) : 0.85, fl = e.hitFlash > 0 ? 0.6 : e.block > 0 ? 0.3 : 0;
    for (let k = THREAD.segs; k >= 1; k--) { const o = e.seg[k], q = Math.sin(simTime * 16 - k * 1.1); rockGL.drawModel(MODELS.threadSeg, V.nx(o.x), V.ny(o.y), 1.12 - 0.085 * k, o.a, 0.16 * q, lit * (1 - 0.06 * k) + 0.2 * q, 0, fl); }
    rockGL.drawModel(MODELS.threadHead, x, y, 1.12, e.a, 0, lit, 0, fl);
  },
  draw(c, e, x, y, V) {
    if (e.state === 'wait') return;
    c.globalCompositeOperation = 'lighter';
    if (e.state === 'join') { const k = 0.5 + 0.5 * Math.sin(simTime * 18); glow(c, '170,255,80', x, y, 150 + 60 * k, 0.5); }
    for (let k = 1; k <= THREAD.segs; k += 2) { const o = e.seg[k]; glow(c, '150,255,60', V.nx(o.x), V.ny(o.y), 54, 0.35); }
    c.globalCompositeOperation = 'source-over'; threadMarks(c, e, x, y, V);
  } };
// What to hit and what not: the plated head carries a red bracket, the length of its side two rails, which turn green when a coast from here
// runs into it fast enough.
const threadOpen = e => e.seg.some((o, k) => { if (!k) return false; const dx = wrapDelta(ship.x - o.x, WORLD_W), dy = wrapDelta(ship.y - o.y, WORLD_H), d = Math.hypot(dx, dy) || 1; return d < 620 && harkMeet(o, dx, dy, d) + ramEase() >= THREAD.ram; });
function threadMarks(c, e, x, y, V) {
  if (e.state !== 'ride' || foeDist(e, ship) > 900) return; const go = threadOpen(e), p = 0.5 + 0.5 * Math.sin(simTime * 5), near = e.gapS < THREAD.near; c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = go ? CUE.going + '0.95)' : 'rgba(200,255,140,' + (0.4 + 0.2 * p).toFixed(3) + ')'; c.lineWidth = go ? 5.5 : 3;
  for (const s of [-1, 1]) { c.beginPath(); for (let k = 1; k <= THREAD.segs; k++) { const o = e.seg[k], q = s * (25 + (go ? 4 * p : 0)); c.lineTo(V.nx(o.x) - Math.sin(o.a) * q, V.ny(o.y) + Math.cos(o.a) * q); } c.stroke(); } // the open sides
  c.save(); c.translate(x, y); c.rotate(e.a); c.strokeStyle = 'rgba(255,84,52,' + (near ? 0.75 + 0.25 * p : 0.7).toFixed(3) + ')'; c.lineWidth = near ? 7 : 4.5; c.beginPath(); c.arc(-4, 0, 34, -0.75, 0.75); c.stroke(); // the plated nose
  if (near) { c.globalCompositeOperation = 'lighter'; glow(c, '255,110,60', 20, 0, 90 + 30 * p, 0.8); } c.restore();
}

// ---------- things the hull knocks along: the Drum and the Bollard ----------
// What is hit leaves along the ship's own line of flight, not along the line between the two, so the path preview is the
// aim. Square on it gets 1.15 of the ship's speed, a glancing touch 0.7. A Drum bends toward a Vault close to its line.
// A Bollard bends the same way toward a Sentry or another Bollard. What of this the pilot sees is knockCue, in cues.js.
const KNOCK = { keep: 0.7, cost: 6, square: 1.15, glance: 0.7, reach: 1000, cone: Math.cos(13 * Math.PI / 180) };
const BLOW = { x: 0, y: 0, tag: '', ca: 1, sa: 0, cone: () => false }; // where the last Blast went off, which way the last Lance or Sledge went, and what lay in the Sledge's cone
const KO = { ux: 1, uy: 0, sp: 0, vault: null };
function knockLine(kind, x, y, dx, dy, d, vx, vy) { // x, y: the thing hit; dx, dy, d: from it to the ship; vx, vy: the ship's speed
  const sp = Math.hypot(vx, vy) || 1; KO.ux = vx / sp; KO.uy = vy / sp; KO.vault = null;
  KO.sp = sp * (KNOCK.glance + (KNOCK.square - KNOCK.glance) * clamp(-(KO.ux * dx + KO.uy * dy) / d * 1.15, 0, 1));
  if (kind === 'bollard') { let best = KNOCK.cone, to = null; for (const e of enemies) if (e.kind === 'sentry' || e.kind === 'bollard') { const vx1 = wrapDelta(e.x - x, WORLD_W), vy1 = wrapDelta(e.y - y, WORLD_H), l = Math.hypot(vx1, vy1), c = l > 1 ? (vx1 * KO.ux + vy1 * KO.uy) / l : 0; if (l > 60 && l < (KO.sp - BOLLARD.smash) * BOLLARD.drag && c > best) { best = c; to = [vx1 / l, vy1 / l]; } } if (to) { KO.ux = to[0]; KO.uy = to[1]; } }
  if (kind === 'drum') {
    let best = KNOCK.cone;
    for (const e of enemies) if (e.kind === 'vault') {
      const vx1 = wrapDelta(e.x - x, WORLD_W), vy1 = wrapDelta(e.y - y, WORLD_H), l = Math.hypot(vx1, vy1) || 1, c = (vx1 * KO.ux + vy1 * KO.uy) / l;
      if (l < KNOCK.reach && c > best) { best = c; KO.vault = e; }
    }
    if (KO.vault) { const e = KO.vault, l = Math.hypot(wrapDelta(e.x - x, WORLD_W), wrapDelta(e.y - y, WORLD_H)) || 1; KO.ux = wrapDelta(e.x - x, WORLD_W) / l; KO.uy = wrapDelta(e.y - y, WORLD_H) / l; }
  }
  return KO;
}
function knockAhead(list, x, y, vx, vy, t) { // does the path preview meet one of them here? Then where does it go?
  for (const e of list) {
    if (e.kind !== 'drum' && e.kind !== 'bollard') continue;
    const ex = e.x + e.vx * t, ey = e.y + e.vy * t, dx = wrapDelta(x - ex, WORLD_W), dy = wrapDelta(y - ey, WORLD_H), d = Math.hypot(dx, dy);
    if (d > e.r + SHIP_R || d < 1) continue;
    const sp = Math.hypot(vx, vy); if (sp < (e.kind === 'drum' ? 150 : BOLLARD.ram) || vx * dx + vy * dy >= 0) continue;
    return knockTo(e, ex, ey, dx, dy, d, vx, vy);
  }
  return null;
}
function knockTo(e, ex, ey, dx, dy, d, vx, vy) { // e, met at (ex, ey) by a ship that is at dx, dy, d from it and flies at vx, vy: how far it goes and what it lands on
    const k = knockLine(e.kind, ex, ey, dx, dy, d, vx, vy), o = { e, x: ex, y: ey, ux: k.ux, uy: k.uy, kind: e.kind, len: 0, end: null };
    if (k.vault) { const v = k.vault; o.len = Math.hypot(wrapDelta(v.x - ex, WORLD_W), wrapDelta(v.y - ey, WORLD_H)) - v.r; const at = k.sp - o.len / DRUM.drag; o.end = { x: v.x, y: v.y, r: v.r, does: vaultTakes(v, at) }; }
    else if (e.kind === 'drum') o.len = Math.min(KNOCK.reach, k.sp * 1.1);
    else { // a post: does something solid stand in its way while it is still fast enough to break?
      o.len = Math.max(60, (k.sp - BOLLARD.smash) * BOLLARD.drag); let hit = null;
      const look = (q, r) => { const qx = wrapDelta(q.x - ex, WORLD_W), qy = wrapDelta(q.y - ey, WORLD_H), al = qx * k.ux + qy * k.uy, off = Math.abs(qx * k.uy - qy * k.ux), rr = r + e.r; if (off >= rr || al <= 0) return; const near = al - Math.sqrt(rr * rr - off * off); if (near < o.len) { o.len = Math.max(0, near); hit = q; o.end = { x: q.x, y: q.y, r, does: q.kind && near > (k.sp - BOLLARD.smash - 70) * BOLLARD.drag ? 0 : 2 }; } }; // a Sentry backs off: no green on the last of its reach
      for (const r of rocks) if (r.size > 1) look(r, r.hitR);
      for (const q of enemies) if (q !== e && (q.kind === 'sentry' || q.kind === 'bollard')) look(q, q.r);
    }
    return o;
}
function knockShip(e, dx, dy, d, alive) { // the ship runs into it. True if it was knocked away.
  const vn = -(ship.vx * dx + ship.vy * dy) / d, sp = Math.hypot(ship.vx, ship.vy);
  if (e.cool > 0 || vn < 0.12 * sp || sp < (e.kind === 'drum' ? 150 : BOLLARD.ram)) return false;
  const k = knockLine(e.kind, e.x, e.y, dx, dy, d, ship.vx, ship.vy), gap = e.r + SHIP_R + 3 - d;
  e.vx = k.ux * k.sp; e.vy = k.uy * k.sp; e.cool = 0.25; e.x = mod(e.x - dx / d * gap, WORLD_W); e.y = mod(e.y - dy / d * gap, WORLD_H);
  hurtShip(KNOCK.cost, 'knock'); ship.vx *= KNOCK.keep; ship.vy *= KNOCK.keep; game.jolt = Math.max(game.jolt || 0, 0.12);
  burst(mod(e.x + dx / d * e.r, WORLD_W), mod(e.y + dy / d * e.r, WORLD_H), 12, 420, '#ffe9b0', 0.35); thump(e.x, e.y, 0.1, '255,240,200', 0.05);
  sfx('drumHit', e.x, e.y, { v: clamp(k.sp / 900, 0.35, 1) }); logEvent({ k: 'knock', kind: e.kind, speed: Math.round(sp), out: Math.round(k.sp), aim: k.vault ? 1 : 0 });
  return true;
}
function apart(e, o, r, share) { // two solid things that overlap: e gives way by its share. Returns the speed they close at, or 0.
  const dx = wrapDelta(e.x - o.x, WORLD_W), dy = wrapDelta(e.y - o.y, WORLD_H), d = Math.hypot(dx, dy) || 1e-6, gap = e.r + r - d; if (gap <= 0) return 0;
  const ux = dx / d, uy = dy / d, vn = (e.vx - o.vx) * ux + (e.vy - o.vy) * uy;
  e.x = mod(e.x + ux * gap * share, WORLD_W); e.y = mod(e.y + uy * gap * share, WORLD_H); o.x = mod(o.x - ux * gap * (1 - share), WORLD_W); o.y = mod(o.y - uy * gap * (1 - share), WORLD_H);
  if (vn >= 0) return 1e-3;
  const j = -1.55 * vn; e.vx += ux * j * share; e.vy += uy * j * share; o.vx -= ux * j * (1 - share); o.vy -= uy * j * (1 - share);
  return -vn;
}

// ---------- Drum: a steel ball. Nothing hurts it; it breaks whatever it is sent through ----------
const DRUM = { r: 40, drag: 6, plough: 240, kill: 300, blast: 700, lance: 1200 };
function spawnDrum(x, y) { enemies.push({ id: ++enemyId, kind: 'drum', x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: rnd(-12, 12), vy: rnd(-12, 12), a: 0, r: DRUM.r, hp: 1e9, q: [Math.cos(0.4), Math.sin(0.4), 0, 0], cool: 0, wake: 0, hitFlash: 0, block: 0 }); }
FOES.drum = { no: 10, col: '#ffdc3c', rgb: '255,216,70', dot: 4, arrow: false, boom: 90, ore: 0, score: 0, dieSfx: 'clang', waveOnly: true, noBurst: true,
  mark: e => Math.hypot(e.vx, e.vy) >= DRUM.kill ? 1 : 0,
  step(e, dt, alive, dx, dy, d) {
    if (e.cool > 0) e.cool -= dt; if (e.block > 0) e.block -= dt;
    const f = Math.exp(-dt / DRUM.drag); e.vx *= f; e.vy *= f;
    e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H);
    let sp = Math.hypot(e.vx, e.vy);
    if (sp > 1) { // it rolls
      const h = sp * dt / DRUM.r / 2, s = Math.sin(h), bx = -e.vy / sp * s, by = e.vx / sp * s, c = Math.cos(h), [w, x, y, z] = e.q;
      e.q[0] = c * w - bx * x - by * y; e.q[1] = c * x + bx * w + by * z; e.q[2] = c * y + by * w - bx * z; e.q[3] = c * z + bx * y - by * x;
      const l = 1 / Math.hypot(...e.q); for (let i = 0; i < 4; i++) e.q[i] *= l;
    }
    if (sp > 260 && (e.wake -= dt) <= 0) { e.wake = 0.55; sfx('drumRoll', e.x, e.y, { v: clamp(sp / 900, 0.3, 1) }); }
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i]; if (!r || foeDist(e, r) > r.hitR + e.r) continue;
      sp = Math.hypot(e.vx, e.vy);
      if (sp >= DRUM.plough && !r.lode) { const k = [1, 0.97, 0.95, 0.88][r.size]; destroyRock(r, 'drum', e.vx, e.vy); e.vx *= k; e.vy *= k; }
      else apart(e, r, r.hitR, r.hitR * r.hitR / (r.hitR * r.hitR + 9000));
    }
    for (const o of enemies.slice()) {
      if (o === e || o.state === 'wait' || foeDist(e, o) > e.r + o.r + (o.skin || 0)) continue;
      if (o.kind === 'drum') { if (o.id > e.id) { const v = apart(e, o, o.r, 0.5); if (v > 60) sfx('drumHit', e.x, e.y, { v: clamp(v / 900, 0.2, 0.8) }); } }
      else if (o.kind === 'vault') vaultHit(o, e);
      else if (o.kind === 'kiln' || o.kind === 'bollard') { const v = apart(e, o, o.r, o.kind === 'kiln' ? 1 : 0.5); if (o.kind === 'bollard' && v >= BOLLARD.smash) killEnemy(o, 'drum'); }
      else if (o.ward > 0) { if (apart(e, o, o.r + o.skin, 1) > 60) scramStop(o, 'drum'); } // off a Scrambler's shield it rolls away
      else if (Math.hypot(e.vx, e.vy) >= DRUM.kill && (o.vx - e.vx) * wrapDelta(o.x - e.x, WORLD_W) + (o.vy - e.vy) * wrapDelta(o.y - e.y, WORLD_H) < 0) { killEnemy(o, 'drum'); e.vx *= 0.96; e.vy *= 0.96; }
    }
    if (!alive) return;
    const sx = wrapDelta(ship.x - e.x, WORLD_W), sy = wrapDelta(ship.y - e.y, WORLD_H), sd = Math.hypot(sx, sy) || 1e-6;
    if (sd >= e.r + SHIP_R || knockShip(e, sx, sy, sd)) return;
    const ux = sx / sd, uy = sy / sd, gap = e.r + SHIP_R - sd, vn = (ship.vx - e.vx) * ux + (ship.vy - e.vy) * uy; // a push, or it rolls into the ship: it gives way, the ship does not
    e.x = mod(e.x - ux * gap, WORLD_W); e.y = mod(e.y - uy * gap, WORLD_H);
    if (vn < 0) { e.vx += 1.3 * vn * ux; e.vy += 1.3 * vn * uy; if (-vn > 200 && !(e.cool > 0)) { e.cool = 0.4; hurtShip(KNOCK.cost, 'knock'); sfx('drumHit', e.x, e.y, { v: 0.5 }); } }
  },
  hurt(e, dmg, by) {
    if (by === 'blast' && BLOW.tag === 'out') { const bx = wrapDelta(e.x - BLOW.x, WORLD_W), by1 = wrapDelta(e.y - BLOW.y, WORLD_H), l = Math.hypot(bx, by1) || 1; e.vx = bx / l * DRUM.blast; e.vy = by1 / l * DRUM.blast; sfx('drumHit', e.x, e.y, { v: 0.8 }); logEvent({ k: 'thrown', by }); }
    if (by === 'lance' || by === 'sledge') { e.vx = BLOW.ca * DRUM.lance; e.vy = BLOW.sa * DRUM.lance; sfx('drumHit', e.x, e.y, { v: 1 }); logEvent({ k: 'thrown', by }); }
    return false;
  },
  blocked: () => true, pellet: () => true,
  see(e, d) { // the bot goes round behind it, on the line to the nearest Vault, then through it
    let v = null, l = 950; if (Math.hypot(e.vx, e.vy) < 150) for (const q of enemies) if (q.kind === 'vault') { const k = foeDist(q, e); if (k < l) { l = k; v = q; } }
    if (!v) return { ram: 200, win: 0, lose: 3 }; const ux = wrapDelta(v.x - e.x, WORLD_W) / l, uy = wrapDelta(v.y - e.y, WORLD_H) / l, dl = Math.hypot(d[0], d[1]) || 1;
    if ((d[0] * ux + d[1] * uy) / dl > 0.975) return { ram: 380, win: 45, lose: 4, goal: 0.3 }; return [{ ram: 200, win: 0, lose: 12 }, { x: d[0] - ux * 300, y: d[1] - uy * 300, r: -99, goal: 0.5 }];
  },
  under(c, e, x, y) { WFX.drumTrack(c, { x, y, r: e.r, vx: e.vx, vy: e.vy }, ENV_BG); },
  model(e, x, y) { const q = e.q, s = Math.hypot(q[1], q[2], q[3]) || 1; rockGL.drawSpin(MODELS.drum, x, y, 1, s > 1e-4 ? [q[1] / s, q[2] / s, q[3] / s] : [1, 0, 0], 2 * Math.atan2(s, q[0]), 1, 0, e.block > 0 ? 0.12 : 0); } };

// ---------- Vault: a sealed block of ore that only a Drum opens ----------
const VAULT = { r: 68, crack: 380, open: 650, tired: 60 };
function spawnVault(x, y) { enemies.push({ id: ++enemyId, kind: 'vault', x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: rnd(-7, 7), vy: rnd(-7, 7), a: rnd(0, 6.283), r: VAULT.r, hp: 1e9, cracks: 0, age: 0, cool: 0, jar: 0, said: 0, hitFlash: 0, block: 0 }); }
function vaultSplit(v) { v.cracks++; burst(v.x, v.y, 26, 460, '#ffd98a', 0.7); foeOre(v.x, v.y, 0, 0, 3, 3, '#ffd24a', 260); }
function vaultBash(v) { // the shock front of a Sledge does what a fair hit with a Drum does: the first cracks it, the second opens it. True if it is open
  v.cool = 0.3; v.jar = 1; const does = v.cracks > 0 ? 2 : 1; logEvent({ k: 'vault', speed: 0, does, by: 'sledge' });
  if (does === 2) { killEnemy(v, 'sledge'); return true; }
  vaultSplit(v); sfx('vaultCrack', v.x, v.y); return false;
}
const vaultTakes = (v, sp) => sp < VAULT.crack ? 0 : sp >= VAULT.open || v.cracks > 0 || v.age > VAULT.tired ? 2 : 1; // 0 nothing, 1 it cracks, 2 it opens
function vaultHit(v, drum) {
  const sp = apart(drum, v, v.r, 0.97); drum.vx *= 0.4; drum.vy *= 0.4; if (sp < 60 || v.cool > 0) return; // it stops there, ready for a second run
  const does = vaultTakes(v, sp); v.cool = 0.3; v.jar = 1; drum.hitFlash = 0.1;
  logEvent({ k: 'vault', speed: Math.round(sp), does });
  if (does === 2) { killEnemy(v, 'drum'); return; }
  if (does) vaultSplit(v);
  sfx(does ? 'vaultCrack' : 'vaultKnock', v.x, v.y); thump(v.x, v.y, does ? 0.22 : 0.08, '255,220,140', does ? 0.1 : 0.03);
}
FOES.vault = { no: 11, col: '#ffdc3c', rgb: '255,214,110', dot: 7, arrow: false, boom: 200, ore: 0, score: 400, dieSfx: 'vaultOpen', waveOnly: true, noBurst: true,
  mark: e => e.cracks,
  step(e, dt, alive, dx, dy, d) {
    e.age += dt; if (e.cool > 0) e.cool -= dt; if (e.block > 0) e.block -= dt; if (e.jar > 0) e.jar = Math.max(0, e.jar - dt * 2.2);
    e.vx *= Math.exp(-dt); e.vy *= Math.exp(-dt); e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); e.a += 0.05 * dt;
    for (const r of rocks) if (foeDist(e, r) < e.r + r.hitR) apart(e, r, r.hitR, r.lode ? 1 : 0.03); // it stands, the rocks go round
    if (!alive || d >= e.r + SHIP_R) return;
    const v = foeBounce(e, dx, dy, d, e.r + SHIP_R, P.bounceLarge);
    if (v > 40) { hurtShip(clamp(P.shieldCost * v / 100, 0.5, 25), 'bounce:machine'); e.block = 0.2; harkSay(e, tr('say.drums'), '#ff9f8a', 1.2, 60); sfx('vaultKnock', e.x, e.y); logEvent({ k: 'vbounce', impact: Math.round(v) }); }
  },
  hurt: (e, dmg, by) => by === 'sledge' && vaultBash(e), blocked: () => true, pellet: () => true,
  onDie(e) { // a fifth of the quota comes out
    const share = Math.max(30, (game.quota1 || game.quota) / 5), value = share > 100 ? 5 : 3; foeOre(e.x, e.y, 0, 0, Math.ceil(share / value), value, '#ffd24a', 330, 1.7);
    thump(e.x, e.y, 0.45, '255,226,150', 0.3); burst(e.x, e.y, 60, 620, '#ffd98a', 1.1); if (game.w.opened) game.w.opened.push({ x: e.x, y: e.y, a: e.a, age: 0 });
  },
  see: () => ({ ram: 1e9, win: 0, lose: 38, hard: true }),
  model(e, x, y) { const j = e.jar * 0.03 * Math.sin(simTime * 70), old = e.age > VAULT.tired ? 0.5 + 0.5 * Math.sin(simTime * 5) : 0; rockGL.drawModel(e.cracks ? MODELS.vaultSplit : MODELS.vault, x, y, VAULT.r / 60, e.a + j, 0, e.cracks || old > 0 ? 0.65 + 0.35 * Math.sin(simTime * 7 + e.id) : 0.5, 0, e.block > 0 ? 0.15 : 0); },
  draw(c, e, x, y) { c.globalCompositeOperation = 'lighter'; glow(c, '255,205,90', x, y, e.cracks ? 250 : 170, e.cracks ? 0.55 + 0.12 * Math.sin(simTime * 7 + e.id) : 0.16); c.globalCompositeOperation = 'source-over'; vaultCue(c, e, x, y); } };

// ---------- Bollard: a post whose dome stops the laser and Scatter for all that stand under it ----------
// The post is as hard as its dome: the laser and Scatter do a third to it. What strikes a blow (the hull, a Lance, a Blast, a Sledge) throws it
// instead, and what it lands on goes with it: postSmash. That is always the quickest way and pays best.
const BOLLARD = { r: 42, dome: 260, hp: 500, ram: 300, drag: 1.5, smash: 250, down: 3, soak: 0.33, blast: 750, lance: 1050, burst: 190, hurt: 260, ore: 10 };
function postThrow(e, ux, uy, v, by) { e.vx = ux * v; e.vy = uy * v; e.slide = 1; e.down = 0; e.cool = 0.25; sfx('drumHit', e.x, e.y, { v: 0.9 }); sfx('domeFall', e.x, e.y); logEvent({ k: 'thrown', by, kind: 'bollard' }); return false; }
function postSmash(e, o) { // it lands: the charge of its dome goes off
  const v = Math.round(Math.hypot(e.vx, e.vy)), n = o && o.kind ? o.kind : 'rock'; killEnemy(e, 'rock'); harkSay(e, tr(n === 'sentry' ? 'say.both' : 'say.smashed'), '#cfe8ff', 1, 20);
  foeOre(e.x, e.y, e.vx * 0.15, e.vy * 0.15, BOLLARD.ore, 3, '#9fd0ff', 300, 1.4); blasts.push({ x: e.x, y: e.y, age: 0, life: 0.55, R: BOLLARD.burst * 1.5, color: '150,205,255' }); thump(e.x, e.y, 0.4, '190,225,255', 0.22); burst(e.x, e.y, 60, 700, '#cfe8ff', 0.9); sfx('postSmash', e.x, e.y); logEvent({ k: 'smash', on: n, v });
  for (const q of enemies.slice()) if (q.kind !== 'vault' && q.kind !== 'drum' && foeDist(q, e) < BOLLARD.burst + q.r) damageEnemy(q, BOLLARD.hurt * might(), 'post');
  for (const r of rocks.slice()) if (foeDist(r, e) < BOLLARD.burst * 0.6 + r.hitR) damageRock(r, BOLLARD.hurt * might(), 'post', wrapDelta(r.x - e.x, WORLD_W), wrapDelta(r.y - e.y, WORLD_H));
}
function spawnBollard(home) {
  const p = home ? [home.x, home.y] : spawnAway(1200), a = rnd(0, 6.283), off = home ? 100 + (home.hitR || home.r || 0) : 0;
  enemies.push({ id: ++enemyId, kind: 'bollard', x: mod(p[0] + Math.cos(a) * off, WORLD_W), y: mod(p[1] + Math.sin(a) * off, WORLD_H), vx: 0, vy: 0, a: rnd(0, 6.283), r: BOLLARD.r, hp: BOLLARD.hp * foeHull(), max: BOLLARD.hp * foeHull(), dome: 1, down: 0, slide: 0, rip: 0, ripA: 0, home, cool: 0, said: 0, hitFlash: 0, block: 0 });
  logEvent({ k: 'espawn', kind: 'bollard', n: 1 });
}
function bollardHome() { // a Sentry without one, or a rich rock away from the ship
  const free = o => !enemies.some(e => e.kind === 'bollard' && foeDist(e, o) < 640);
  const s = enemies.filter(e => e.kind === 'sentry' && free(e)); if (s.length) return s[Math.floor(Math.random() * s.length)];
  let best = null, bd = 1e9; for (const r of rocks) { if (r.size < 2 || r.lode || !free(r)) continue; const d = Math.abs(foeDist(r, ship) - 1100) * (r.material === 'stone' ? 3 : 1) + (r.material === 'stone' ? 400 : 0); if (d < bd) { bd = d; best = r; } }
  return best;
}
const domeUp = e => e.kind === 'bollard' && e.down <= 0 && e.slide <= 0;
const underDome = (list, o) => !!list && list.some(b => foeDist(b, o) < BOLLARD.dome);
function domeBlast(x, y, radius, tag) { // the first beat of a Blast knocks out every dome it touches. Returns the ones that still sheltered what is under them.
  if (tag !== 'out') return null;
  let list = null;
  for (const e of enemies) if (domeUp(e)) { const d = foeDist(e, { x, y }); if (d - BOLLARD.dome > radius) continue; e.down = BOLLARD.down; sfx('domeFall', e.x, e.y); logEvent({ k: 'domedown' }); if (d > BOLLARD.dome) (list = list || []).push(e); }
  return list;
}
function domeStops(s, dt) { // a Scatter pellet that crosses into a dome
  for (const e of enemies) if (domeUp(e)) {
    const dx = wrapDelta(s.x - e.x, WORLD_W), dy = wrapDelta(s.y - e.y, WORLD_H), R = BOLLARD.dome;
    if (dx * dx + dy * dy < R * R && Math.hypot(dx - s.vx * dt, dy - s.vy * dt) >= R) { e.rip = 0.25; e.ripA = Math.atan2(dy, dx); return true; }
  }
  return false;
}
FOES.bollard = { no: 12, col: '#9fd0ff', rgb: '150,205,255', dot: 6, arrow: false, boom: 170, ore: 6, score: 320, dieSfx: 'bollardDie', noBurst: false,
  mark: e => e.slide > 0 ? 2 : e.down > 0 ? 1 : 0,
  step(e, dt, alive, dx, dy, d) {
    if (e.cool > 0) e.cool -= dt; if (e.block > 0) e.block -= dt; if (e.rip > 0) e.rip -= dt;
    if (e.down > 0 && e.slide <= 0) { e.down -= dt; if (e.down <= 0) sfx('domeRise', e.x, e.y); }
    e.dome += ((domeUp(e) ? 1 : 0) - e.dome) * (1 - Math.exp(-dt * (domeUp(e) ? 4 : 14)));
    e.a += 0.12 * dt;
    if (e.slide > 0) { // knocked along: heavy, and anything solid breaks it
      const f = Math.exp(-dt / BOLLARD.drag); e.vx *= f; e.vy *= f; const sp = Math.hypot(e.vx, e.vy);
      if (sp < 90) { e.slide = 0; e.down = Math.max(e.down, 0.8); }
      if (sp > 160 && Math.random() < 0.5) particles.push({ x: e.x, y: e.y, vx: e.vx * 0.2, vy: e.vy * 0.2, age: 0, life: 0.5, color: 'dust', size: 18 });
      e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H);
      if (sp >= BOLLARD.smash) {
        for (const r of rocks.slice()) if (foeDist(e, r) < e.r + r.hitR) { if (r.size === 1) { destroyRock(r, 'post', e.vx, e.vy); continue; } damageRock(r, 320, 'post', e.vx, e.vy); postSmash(e, r); return; }
        for (const o of enemies.slice()) if (o !== e && foeDist(e, o) < e.r + o.r && o.state !== 'wait') {
          if (o.kind === 'hound' || o.kind === 'magpie') { killEnemy(o, 'drum'); continue; }
          if (o.kind === 'sentry' || o.kind === 'bollard') killEnemy(o, 'rock'); postSmash(e, o); return; }
      }
    } else {
      const h = e.home; if (h && (h.hitR ? rocks : enemies).indexOf(h) < 0) e.home = null;
      const hv = e.home || { vx: 0, vy: 0 }; e.vx += (hv.vx - e.vx) * dt; e.vy += (hv.vy - e.vy) * dt; // it drifts along with what it guards
      if (e.home) { const hx = wrapDelta(h.x - e.x, WORLD_W), hy = wrapDelta(h.y - e.y, WORLD_H), hd = Math.hypot(hx, hy) || 1; if (hd > 200) { e.vx += hx / hd * 60 * dt; e.vy += hy / hd * 60 * dt; } }
      e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); foeAside(e);
    }
    if (!alive || d >= e.r + SHIP_R) return;
    if (knockShip(e, dx, dy, d)) { e.slide = 1; e.down = 0; sfx('domeFall', e.x, e.y); return; }
    const v = foeBounce(e, dx, dy, d, e.r + SHIP_R, P.bounce);
    if (v > 40 && !(e.cool > 0)) { harkSay(e, tr('say.faster'), '#ffc98a', 1, 50); hurtShip(Math.max(0.5, P.shieldCost * v / 100), 'bounce:machine'); sfx('clang', null, null, { f: 140, v: clamp(v / 500, 0.3, 1) }); }
  },
  hurt(e, dmg, by) {
    if (by === 'burst' && domeUp(e)) return false;
    if (by === 'blast') { if (BLOW.tag !== 'out') return false; const x = wrapDelta(e.x - BLOW.x, WORLD_W), y = wrapDelta(e.y - BLOW.y, WORLD_H), l = Math.hypot(x, y) || 1; return postThrow(e, x / l, y / l, BOLLARD.blast, by); }
    if (by === 'lance' || by === 'sledge') return postThrow(e, BLOW.ca, BLOW.sa, BOLLARD.lance, by);
    if ((by === 'gun' || by === 'scatter' || by === 'backdraft') && !e.soft) { e.block = 0.12; e.soft = true; const q = damageEnemy(e, dmg * BOLLARD.soak, by); e.soft = false; return q; }
  },
  lit(e, dt, h) { if (h.part === 'dome') { e.rip = 0.25; e.ripA = h.ang; harkSay(e, tr('say.flyin'), '#cfe8ff', 2.6, 60); } else harkSay(e, tr('say.ram'), '#9dffc4', 2, 50); },
  beam(e, ox, oy, ca, sa, wide = 0) {
    const dx = wrapDelta(e.x - ox, WORLD_W), dy = wrapDelta(e.y - oy, WORLD_H), along = dx * ca + dy * sa, off = Math.abs(dx * sa - dy * ca), shut = domeUp(e) && Math.hypot(dx, dy) > BOLLARD.dome, r = shut ? BOLLARD.dome : e.r;
    if (off >= r + wide || along + r <= 0) return null;
    const near = Math.max(0, along - Math.sqrt(r * r - Math.min(off, r) ** 2)); if (near >= beamReach()) return null;
    return shut ? { d: near, blocked: true, part: 'dome', ang: Math.atan2(sa * near - dy, ca * near - dx) } : { d: near };
  },
  see: e => ({ ram: 300, win: 26, lose: 12, hard: false, goal: e.slide > 0 ? 3 : 1.2, shoot: true }),
  under(c, e, x, y, V) { if (e.dome > 0.02 && Math.abs(x - V.cx) < V.hw + 280 && Math.abs(y - V.cy) < V.hh + 280) WFX.domeFloor(c, { x, y, r: BOLLARD.dome, k: e.dome }, ENV_BG); },
  model(e, x, y) { rockGL.drawModel(MODELS.bollard, x, y, 1, e.a, 0, 0.15 + 0.85 * e.dome, 0, e.hitFlash > 0 ? 0.4 : 0); },
  draw(c, e, x, y, V) { if (Math.abs(x - V.cx) < V.hw + 280 && Math.abs(y - V.cy) < V.hh + 280) WFX.dome(c, { x, y, r: BOLLARD.dome, k: e.dome, up: domeUp(e), down: e.down, rip: Math.max(0, e.rip) / 0.25, ripA: e.ripA, hurt: 1 - clamp(e.hp / e.max, 0, 1) }, ENV); } };

// ---------- Cairn: a core inside a turning heap of real rocks ----------
// It gathers rocks, carries them as armour, then clenches and throws the lot. Between the throw and the next heap the core is bare
// and runs. Its three seams break one at a time: at most one for each time round. The rocks stay rocks: they can be cut, rammed and mined.
const CAIRN = { r: 38, reach: 900, pull: 250, full: 12, gather: 8, strip: 6, clench: 1.15, near: 700, fling: 420, bare: 4, seam: 550, more: 0.03, ram: 450, open: 50 * Math.PI / 180, turn: 0.32 };
const rockShare = r => r.size === 3 ? 1 : r.size === 2 ? 0.5 : 0.25; // in large rocks
const cairnSeams = () => 5; // each is one time round: gather, strip, throw, run. Five for both Cairns: six and seven dragged
const cairnSeam = () => CAIRN.seam * bossHull(20, CAIRN.more);
function spawnCairn() {
  const p = spawnAway(1500), e = { id: ++enemyId, kind: 'cairn', x: p[0], y: p[1], vx: 0, vy: 0, a: rnd(0, 6.283), r: CAIRN.r, hp: 1e9, vents: Array.from({ length: cairnSeams() }, (v, i, n = cairnSeams()) => ({ a: i / n * 6.2832, hp: cairnSeam(), dead: false, flash: 0 })), phase: 'gather', t: 5, immune: false, heap: [], rad: 60, hitFlash: 0, block: 0, hum: 0 };
  enemies.push(e);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; cairnHold(e, makeRock(i % 3 === 2 ? 2 : 3, e.x + Math.cos(a) * 130, e.y + Math.sin(a) * 130, 0, 0)); }
  logEvent({ k: 'espawn', kind: 'cairn', n: 1 });
}
function cairnPlace(e, r) { const dx = wrapDelta(r.x - e.x, WORLD_W), dy = wrapDelta(r.y - e.y, WORLD_H), c = Math.cos(-e.a), s = Math.sin(-e.a); r.hx = dx * c - dy * s; r.hy = dx * s + dy * c; } // its place, turning with the core
function cairnHold(e, r) { r.held = e; r.tail = 0; r.flung = 0; r.noHit = false; cairnPlace(e, r); } // the rock joins the heap
function cairnDrop(e, r, v) { // lets one go, outward at v
  const dx = wrapDelta(r.x - e.x, WORLD_W), dy = wrapDelta(r.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1; r.held = null; r.tail = 0; r.flung = 0.6; r.vx = e.vx * 0.3 + dx / d * v; r.vy = e.vy * 0.3 + dy / d * v;
}
function cairnBroke(r, by, first) { // a rock of the heap has just been broken. first: the lowest id of its pieces
  const e = r.held; r.held = null;
  const dx = wrapDelta(r.x - e.x, WORLD_W), dy = wrapDelta(r.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1;
  for (const q of rocks) if (q.id >= first) { q.vx = dx / d * rnd(90, 190) + rnd(-60, 60); q.vy = dy / d * rnd(90, 190) + rnd(-60, 60); q.flung = 0.8; }
  if (by !== 'ram') return;
  let far = null, best = -0.6; for (const q of rocks) if (q.held === e && !q.tail) { const qx = wrapDelta(q.x - e.x, WORLD_W), qy = wrapDelta(q.y - e.y, WORLD_H), c = (qx * dx + qy * dy) / d / (Math.hypot(qx, qy) || 1); if (c < best) { best = c; far = q; } }
  if (far) { cairnDrop(e, far, 330); sfx('cairnKnock', far.x, far.y); burst(far.x, far.y, 10, 300, '#c9b79a', 0.5); } // the blow goes through: one leaves on the far side
}
function cairnSpot(e) { // the thickest patch of loose rock within reach of one run
  let best = null, bs = -1;
  for (const r of rocks) { if (r.held || r.size < 2) continue; const d = foeDist(r, e); if (d < 600 || d > 1900) continue; let n = 0; for (const q of rocks) if (!q.held && foeDist(q, r) < 420) n += rockShare(q); n *= clamp(foeDist(r, ship) / 700, 0.4, 1.3); if (n > bs) { bs = n; best = r; } }
  return best || { x: mod(e.x + 1400, WORLD_W), y: e.y };
}
function cairnRun(e, t) { // the core breaks cover
  e.phase = 'open'; e.t = t; const q = cairnSpot(e); e.tx = q.x; e.ty = q.y; e.rad = 60; sfx('cairnRun', e.x, e.y);
  if (e.vents.some(v => v.dead)) { const p = spawnAway(1300), m = Math.max(0, Math.min(2, 4 - countKind('hound'))); for (let i = 0; i < m; i++) spawnHound(mod(p[0] + rnd(-80, 80), WORLD_W), mod(p[1] + rnd(-80, 80), WORLD_H)); if (m) logEvent({ k: 'espawn', kind: 'hound', n: m }); }
}
function cairnFacing(e) { let v = null, bd = 9; const at = Math.atan2(wrapDelta(ship.y - e.y, WORLD_H), wrapDelta(ship.x - e.x, WORLD_W)); for (const q of e.vents) if (!q.dead) { const d = Math.abs(wrapAngle(e.a + q.a - at)); if (d < bd) { bd = d; v = q; } } return v; } // the whole seam nearest the ship
function cairnCrack(e, by) { // a seam goes. Returns true if it was the last
  const v = cairnFacing(e); if (!v) return false; v.dead = true; v.hp = 0; e.immune = true; shotBroke(e, by);
  const left = e.vents.filter(q => !q.dead).length;
  burst(e.x, e.y, 46, 620, '#ffb070', 1.0); blasts.push({ x: e.x, y: e.y, age: 0, life: 0.5, R: 230, color: '255,150,70' }); thump(e.x, e.y, 0.4, '255,200,150', 0.22);
  foeOre(e.x, e.y, 0, 0, 10, 2, '#ff9a6a', 300, 1.4); bossDrop(e.x, e.y); addScore(500); sfx('cairnSeam', e.x, e.y); logEvent({ k: 'seam', by, left });
  for (const r of rocks) if (r.held === e) cairnDrop(e, r, rnd(150, 230));
  if (!left) { killEnemy(e, by); return true; }
  e.split = false; cairnRun(e, 2.6); return false;
}
function cairnThrow(e, heap, dead) {
  heap.sort((p, q) => p.id - q.id); let n = 0;
  const lanes = []; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283; if (e.gaps.every(g => Math.abs(wrapAngle(a - g)) > CAIRN.open / 2 + 0.13)) lanes.push(a); } // every way out but the two openings
  for (const r of heap) {
    if (dead >= 2 && n < 4 && r.size === 2) { r.tail = ++n; continue; } // the last seam keeps four behind it
    const own = Math.atan2(wrapDelta(r.y - e.y, WORLD_H), wrapDelta(r.x - e.x, WORLD_W)); let a = own, bd = 9; for (const l of lanes) { const q = Math.abs(wrapAngle(l - own)); if (q < bd) { bd = q; a = l; } }
    a += rnd(-0.05, 0.05); const v = CAIRN.fling * rnd(0.93, 1.12); r.held = null; r.flung = 1.5; r.vx = Math.cos(a) * v; r.vy = Math.sin(a) * v; spinKick(r, 0.6, r.vx, r.vy); r.x = mod(e.x + Math.cos(a) * 80, WORLD_W); r.y = mod(e.y + Math.sin(a) * 80, WORLD_H);
  }
  blasts.push({ x: e.x, y: e.y, age: 0, life: 0.45, R: 330, color: '255,170,90' }); burst(e.x, e.y, 60, 700, '#e0c8a0', 0.9); thump(e.x, e.y, 0.5, '255,210,160', 0.2); sfx('cairnThrow', e.x, e.y); logEvent({ k: 'throw', n: heap.length });
}
FOES.cairn = { no: 13, col: '#ffa04a', rgb: '255,150,70', dot: 8, arrow: true, big: true, boom: 420, ore: 24, score: 3000, dieSfx: 'cairnDie', waveOnly: true,
  mark: e => ({ gather: 0, strip: 1, clench: 2, open: 3 }[e.phase] || 0),
  pips: e => e.vents.map(v => ({ dead: v.dead, open: !v.dead && !e.immune && e.phase === 'open' })), pipName: 'pips.seams',
  step(e, dt, alive, dx, dy, d) {
    if (e.block > 0) e.block -= dt; for (const v of e.vents) if (v.flash > 0) v.flash -= dt;
    e.t -= dt; const heap = e.heap; heap.length = 0; let load = 0, dead = 0; for (const r of rocks) if (r.held === e) { heap.push(r); load += rockShare(r); } for (const v of e.vents) if (v.dead) dead++;
    // ---- the four things it does
    if (e.phase === 'gather') {
      if ((e.look = (e.look || 0) - dt) <= 0) { e.look = 0.5; const q = cairnSpot(e); e.tx = q.x; e.ty = q.y; }
      const qx = wrapDelta(e.tx - e.x, WORLD_W), qy = wrapDelta(e.ty - e.y, WORLD_H), ql = Math.hypot(qx, qy) || 1, k = 1 - Math.exp(-dt * 1.4); e.vx += (qx / ql * 60 - e.vx) * k; e.vy += (qy / ql * 60 - e.vy) * k;
      let coming = 0;
      if (load < CAIRN.full - 0.3) for (const r of rocks) {
        if (r.held || r.flung > 0) continue; const rx = wrapDelta(e.x - r.x, WORLD_W), ry = wrapDelta(e.y - r.y, WORLD_H), rd = Math.hypot(rx, ry) || 1; if (rd > CAIRN.reach) continue; coming++;
        const j = 1 - Math.exp(-dt * 1.7); r.vx += (rx / rd * CAIRN.pull + e.vx - r.vx) * j; r.vy += (ry / rd * CAIRN.pull + e.vy - r.vy) * j;
        if (rd < 74 + 64 * Math.sqrt(load) + r.hitR * 0.55 && load + rockShare(r) <= CAIRN.full + 0.3) { cairnHold(e, r); load += rockShare(r); burst(r.x, r.y, 4, 160, '#c9b79a', 0.4); sfx('cairnKnock', r.x, r.y, { v: 0.35 + 0.15 * r.size }); }
      }
      if ((e.hum -= dt) <= 0 && d < 1300) { e.hum = 0.8; sfx('cairnPull', e.x, e.y); }
      e.old = (e.old || 0) + dt; if (e.t <= 0 || (e.old > 3.2 && (load >= CAIRN.full - 0.3 || !coming))) { e.phase = 'strip'; e.t = CAIRN.strip; e.old = 0; e.immune = false; for (const v of e.vents) if (!v.dead) v.hp = cairnSeam(); }
    } else if (e.phase === 'strip') {
      const k = 1 - Math.exp(-dt * 1.4), w = d > 350 ? 75 : 0; e.vx += (dx / d * w - e.vx) * k; e.vy += (dy / d * w - e.vy) * k;
      if (load <= 1.6) cairnRun(e, CAIRN.bare); // stripped to nothing: it runs early
      else if (e.t <= 0 && alive && d < CAIRN.near && game.state === 'play') { e.phase = 'clench'; e.t = CAIRN.clench; e.split = false; const at = Math.atan2(dy, dx) + rnd(-1.2, 1.2); e.gaps = [at, at + Math.PI + rnd(-0.6, 0.6)]; sfx('cairnClench', e.x, e.y); thump(e.x, e.y, 0.1, '255,170,90', 0.04); } // one opening is always close to the ship
      else if (e.t < -9) { e.phase = 'gather'; e.t = 3; }
    } else if (e.phase === 'clench') {
      const f = Math.exp(-dt * 4); e.vx *= f; e.vy *= f;
      if (!e.split && e.t < CAIRN.clench * 0.5) { e.split = true; sfx('rock', e.x, e.y, { size: 3 }); // large ones crack in two
        for (const r of heap) if (r.size === 3) { const ca = Math.cos(e.a), sa = Math.sin(e.a), hx = r.hx, hy = r.hy, l = Math.hypot(hx, hy) || 1; endEncounter(r); dropRock(rocks.indexOf(r)); burst(r.x, r.y, 8, 260, '#ffb070', 0.4);
          for (const s of [-1, 1]) { const ux = hx - hy / l * 26 * s, uy = hy + hx / l * 26 * s, q = makeRock(2, e.x + ux * ca - uy * sa, e.y + ux * sa + uy * ca, 0, 0, r.material); q.temp = 0.35; spinPiece(q, ux * ca - uy * sa, ux * sa + uy * ca); cairnHold(e, q); } }
        return; }
      if (e.t <= 0) { e.split = false; cairnThrow(e, heap, dead); cairnRun(e, CAIRN.bare); return; }
    } else { // open: the bare core on the run
      const qx = wrapDelta(e.tx - e.x, WORLD_W), qy = wrapDelta(e.ty - e.y, WORLD_H), ql = Math.hypot(qx, qy) || 1, sp = (dead ? 620 : 540) * clamp(ql / 260, 0.12, 1), k = 1 - Math.exp(-dt * 3);
      e.vx += (qx / ql * sp - e.vx) * k; e.vy += (qy / ql * sp - e.vy) * k;
      if (e.t <= 0) { e.phase = 'gather'; e.t = CAIRN.gather; e.rad = 60; for (const r of heap) { r.tail = 0; cairnPlace(e, r); } }
    }
    // ---- the core and its heap move
    const run = e.phase === 'open', shake = e.phase === 'clench' ? 1 - Math.max(0, e.t) / CAIRN.clench : 0;
    e.a += (run ? 2.6 : CAIRN.turn * (1 + 0.6 * shake)) * dt; e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H);
    if (e.phase === 'gather' || (e.phase === 'strip' && e.t > CAIRN.strip - 1.5)) { // the rocks settle against each other
      for (const r of heap) { const l = Math.hypot(r.hx, r.hy) || 1, m = Math.min(l, 150 * dt); r.hx -= r.hx / l * m; r.hy -= r.hy / l * m; }
      for (let i = 0; i < heap.length; i++) { const p = heap[i];
        for (let j = i + 1; j < heap.length; j++) { const q = heap[j], qx = q.hx - p.hx, qy = q.hy - p.hy, l = Math.hypot(qx, qy) || 1, gap = 0.80 * (p.hitR + q.hitR) - l; if (gap > 0) { const m = Math.min(gap, 200 * dt) / 2 / l; p.hx -= qx * m; p.hy -= qy * m; q.hx += qx * m; q.hy += qy * m; } }
        const l = Math.hypot(p.hx, p.hy) || 1, gap = CAIRN.r + p.hitR * 0.72 - l; if (gap > 0) { p.hx += p.hx / l * gap; p.hy += p.hy / l * gap; } }
    }
    const ca = Math.cos(e.a), sa = Math.sin(e.a), v = Math.hypot(e.vx, e.vy) || 1, sq = 1 - 0.07 * shake; let rad = 60;
    for (const r of heap) { let x, y, w = CAIRN.turn; if (r.held !== e) continue;
      if (run) { // the tail
        const back = 78 + r.tail * 74, side = Math.sin(simTime * 3 + r.tail) * 26, tx = wrapDelta(r.x - e.x, WORLD_W), ty = wrapDelta(r.y - e.y, WORLD_H), k = 1 - Math.exp(-dt * 7); w = 0;
        x = tx + (-e.vx / v * back - e.vy / v * side - tx) * k; y = ty + (-e.vy / v * back + e.vx / v * side - ty) * k; }
      else { x = (r.hx * ca - r.hy * sa) * sq; y = (r.hx * sa + r.hy * ca) * sq; if (shake > 0) { x += Math.sin(simTime * 90 + r.id) * 2.5 * shake; y += Math.cos(simTime * 83 + r.id) * 2.5 * shake; } rad = Math.max(rad, Math.hypot(x, y) + r.hitR * 0.6); }
      r.x = mod(e.x + x, WORLD_W); r.y = mod(e.y + y, WORLD_H); r.vx = e.vx - y * w; r.vy = e.vy + x * w; }
    e.rad = rad;
    if (run) for (const r of rocks.slice()) if (!r.held && !(r.flung > 0) && foeDist(r, e) < e.r + r.hitR) { // small ones break on it, the big ones it shoulders aside
      if (r.size === 1) destroyRock(r, 'cairn', e.vx, e.vy); else { const rx = wrapDelta(r.x - e.x, WORLD_W), ry = wrapDelta(r.y - e.y, WORLD_H), l = Math.hypot(rx, ry) || 1; r.vx += rx / l * 3000 * dt; r.vy += ry / l * 3000 * dt; } }
    else if (e.phase !== 'gather') for (const r of rocks) if (!r.held && !(r.flung > 0)) { const rx = wrapDelta(r.x - e.x, WORLD_W), ry = wrapDelta(r.y - e.y, WORLD_H), l = Math.hypot(rx, ry) || 1; if (l < rad + r.hitR * 0.4) { const j = 1 - Math.exp(-dt * 4); r.vx += (e.vx + rx / l * 160 - r.vx) * j; r.vy += (e.vy + ry / l * 160 - r.vy) * j; } } // loose rocks are nudged clear of the heap
    // ---- the ship against the core itself
    if (!alive) return;
    const sx = wrapDelta(ship.x - e.x, WORLD_W), sy = wrapDelta(ship.y - e.y, WORLD_H), sd = Math.hypot(sx, sy) || 1e-6; if (sd >= e.r + SHIP_R) return;
    const impact = -((ship.vx - e.vx) * sx + (ship.vy - e.vy) * sy) / sd;
    const chase = -((ship.vx - e.vx * 0.5) * sx + (ship.vy - e.vy * 0.5) * sy) / sd; // running away from the blow only half helps it: a ship at speed can catch it from behind
    if (Math.max(impact, chase) + ramEase() >= CAIRN.ram && !e.immune) { hurtShip(ramCost(), 'ram:boss'); game.jolt = Math.max(game.jolt || 0, 0.15); if (!cairnCrack(e, 'ram')) { ship.vx *= 0.8; ship.vy *= 0.8; } return; }
    if (e.immune && e.phase === 'open' && e.t > 2.2) return; // the ship that just broke it passes through
    if (impact > 40 && !(e.block > 0)) { hurtShip(Math.max(0.5, P.shieldCost * impact / 100), 'bounce:machine'); e.block = 0.2; sfx('clang', null, null, { f: 100, v: clamp(impact / 600, 0.3, 1) }); sfx('thud', null, null, { impact }); logEvent({ k: 'cbounce', impact: Math.round(impact) }); }
    foeBounce(e, sx, sy, sd, e.r + SHIP_R, P.bounceLarge);
  },
  hurt(e, dmg, by) {
    if (e.immune || by === 'burst' || by === 'shock' || (by === 'blast' && e.phase !== 'open')) { e.block = Math.max(e.block, 0.1); return false; }
    if (by === 'lance' || by === 'sledge') return cairnCrack(e, by);
    if (by === 'blast') dmg = Math.min(dmg, 0.34 * cairnSeam()); // all three beats of a Blast break a seam, one does not
    const v = cairnFacing(e); if (!v) return false; for (const q of e.vents) if (!q.dead) q.hp -= dmg; v.flash = 0.1; e.hitFlash = 0.1; // the core turns, so the damage counts on all of them alike
    return v.hp <= 0 ? cairnCrack(e, by) : false;
  },
  blocked: e => e.immune,
  onDie(e) { for (const r of rocks) if (r.held === e) cairnDrop(e, r, rnd(200, 320));
    thump(e.x, e.y, 0.7, '255,220,180', 0.5); game.jolt = 0; for (let q = 0; q < 5; q++) blasts.push({ x: mod(e.x + rnd(-110, 110), WORLD_W), y: mod(e.y + rnd(-110, 110), WORLD_H), age: -0.08 * q, life: 0.45, R: 150, color: '255,150,70' });
    burst(e.x, e.y, 110, 760, '#ffb070', 1.5); pickups.push({ type: 'blast', x: e.x, y: e.y, vx: 0, vy: 0, age: 0, life: 20 }); },
  see: e => ({ ram: e.immune ? 1e9 : CAIRN.ram, win: 60, lose: 22, hard: true, goal: e.immune ? 3 : e.phase === 'open' ? 0.35 : 0.8, shoot: !e.immune }),
  under(c, e, x, y, V) {
    if (e.phase === 'gather' && Math.abs(x - V.cx) < V.hw + CAIRN.reach && Math.abs(y - V.cy) < V.hh + CAIRN.reach) { c.save(); WFX.cairnPull(c, { x, y, r: CAIRN.reach, rad: e.rad, k: clamp(e.t / 1.2, 0, 1) }, ENV_BG); c.restore(); }
    if (e.phase === 'clench') { c.save(); WFX.cairnFan(c, { x, y, rad: e.rad, gaps: e.gaps, open: CAIRN.open, k: 1 - Math.max(0, e.t) / CAIRN.clench }, ENV_BG); c.restore(); }
    if (!e.immune) ENV_BG.glow('255,120,40', x, y, 2.6 * e.rad + 90, 0.30 + 0.10 * Math.sin(simTime * 3) + (e.phase === 'clench' ? 0.35 : 0)); // light leaks out between the rocks
  },
  model(e, x, y) {
    const fl = e.hitFlash > 0 ? 0.5 : e.block > 0 ? 0.15 : 0; rockGL.nextModel(); rockGL.drawPart(MODELS.cairnCore, x, y, 0, 1, e.a, 0, 0, 0, 0, fl);
    for (const v of e.vents) rockGL.drawPart(MODELS.cairnSeam, x, y, 0, 1, e.a + v.a, 0, 0, v.dead ? 0.02 : e.immune ? 0.22 : 0.75 + 0.25 * Math.sin(simTime * 6 + v.a) + (v.flash > 0 ? 0.4 : 0), 0, fl);
  },
  draw(c, e, x, y) {
    c.globalCompositeOperation = 'lighter';
    if (!e.immune) for (const v of e.vents) if (!v.dead) { const a = e.a + v.a; glow(c, v.flash > 0 ? '255,240,210' : '255,140,50', x + Math.cos(a) * 26, y + Math.sin(a) * 26, e.phase === 'open' ? 84 : 58, 0.75); }
    if (e.phase === 'open') WFX.cairnRun(c, { x, y, r: e.r, vx: e.vx, vy: e.vy, k: clamp(e.t / CAIRN.bare, 0, 1), hot: !e.immune }, ENV);
  } };

// ---------- Scrambler: a machine built like an octopus ----------
// It jumps in short hops, mantle first, and stops dead. Then a thin line, then a beam that follows the ship more slowly than
// the ship can circle. Rocks stop the beam, and it cuts them. While it aims and burns it is anchored: that is the time to ram it.
// It is a miniboss: one at a time, seldom, with a hull that takes a while. Two arms come off with every quarter of it. Below half it
// takes turns between the beam that follows and a burst of three quick hops with a beam that sweeps across, always the way it showed.
// hp grows by "more" a wave from wave "from" on, up to "most" times. hold: how long the line stands still, solid, before it burns.
// ward: a heavy hit (SCRAM_HEAVY) counts in full, and then a shield stands round it for so many seconds, see "its shield" below. The texts name the figure: hint.scrambler, wave.labscram.line, wave.postnest.more.2.
const SCRAM = { guest: 0.254, hp: 4250, more: 0.035, hop: 440, dash: 0.24, coil: 0.38, aim: 1.5, hold: 0.45, burn: 2.0, cool: 1.2, reach: 720, slew: 0.95, track: 0.5, cost: 13, tick: 0.35, ram: 300, ramHit: 170, ramMost: 340, gun: 1.6, pellet: 0.4, ward: 5, dome: 88, few: 200, chain: 3, quick: 0.2, off: 0.62, sweep: 0.62, segs: 6, seg: 17.5, taper: 0.83, root: [0.42, 1.05, 1.75, 2.5] };
const SCRAM_ARM = [0, 1, 2, 3, 4, 5].reduce((l, k) => l + SCRAM.seg * 1.35 * Math.pow(SCRAM.taper, k), 14); // how far an arm reaches, straight
const SCRAM_LOSE = [[3, 6], [7, 2], [1, 5]]; // which arms go at three quarters, half and a quarter of the hull. The front pair, which frames the beam, stays to the end
const scramRoot = i => (i < 4 ? 1 : -1) * SCRAM.root[i % 4]; // where each of the eight arms hangs on the body
function spawnScrambler(guest) { // guest: it drops in on another wave. A fifth of the hull, no banner, a smaller reward
  const p = spawnAway(1250), e = { id: ++enemyId, kind: 'scrambler', x: p[0], y: p[1], vx: 0, vy: 0, ux: 1, uy: 0, a: rnd(0, 6.283), r: 30, hp: 1, max: 1, left: 4, turn: 0, chain: 0, sw: 0, ramT: 0, warm: 0, state: 'rest', t: 0.4, bx: 1, by: 0, len: SCRAM.reach, hops: 0, bite: 0, shy: 0, grip: null, arms: [], ph: rnd(0, 6.283), squash: 0, hitFlash: 0, block: 0, hum: 0 };
  e.guest = !!guest; e.hp = e.max = Math.round(SCRAM.hp * bossHull(15, SCRAM.more) * (guest ? SCRAM.guest : 1));
  for (let i = 0; i < 8; i++) e.arms.push({ h: scramRoot(i), c: 0, w: 0, s: 1, off: false });
  enemies.push(e); logEvent({ k: 'espawn', kind: 'scrambler', n: 1, guest: guest ? 1 : undefined });
}
// ---- its shield ----
// It is there so that this fight is laser work between heavy hits: two shots of a big weapon never count one right after the other. While it stands nothing at all does damage, and it lasts no longer for being hit.
// The laser and a ram never raise it. A Scatter does, since the whole of it close by is worth a Lance, but not one or two stray pellets (few: the damage of one shot from which it counts as heavy).
// The hit that raised it counts to its end: the pellets of that Scatter, which land within a moment, the second beat of that Blast, and the charge behind the front of that Sledge. So after a Blast or a Sledge it is first seen to close, and its seconds run from the collapse, or from the end of the charge.
const SCRAM_HEAVY = { lance: 1, blast: 1, sledge: 1, backdraft: 1, scatter: 1 };
const scramOwn = (e, by) => { const W = e.wardOf; return by === 'blast' ? W.x === BLOW.x && W.y === BLOW.y && e.wardT < BLAST_T + 0.1 : !!W.shot && shotOf(by) === W.shot && (by === 'scatter' ? e.wardT < 0.25 : by === 'ram' && e.ward > SCRAM.ward); }; // is this still the hit that raised it?
function scramWard(e, by) {
  const wait = by === 'blast' && BLOW.tag === 'out' ? BLAST_T : by === 'sledge' ? ship.sledge > 0 ? ship.sledge : sledgeTime() : 0; e.ward = SCRAM.ward + wait; e.wardT = 0; e.wardOf = { x: BLOW.x, y: BLOW.y, shot: shotOf(by) }; e.skin = SCRAM.dome - e.r;
  sfx('harkShut', e.x, e.y, { v: 1 }); logEvent({ k: 'scramward', by, left: Math.round(100 * e.hp / e.max), guest: e.guest ? 1 : undefined });
}
function scramStop(e, by) { // something met the shield: it flares, and the word over it says why nothing happened
  e.block = 0.2; if (by === 'gun') return; if (harkSay(e, tr('say.warded'), '#cdb8ff', 0.8, 104)) sfx('harkClank', e.x, e.y, { v: 0.8 });
  if (SCRAM_HEAVY[by] && !(e.wasted > simTime)) logEvent({ k: 'scramwaste', by, t0: +e.ward.toFixed(1) }); if (SCRAM_HEAVY[by]) e.wasted = simTime + 0.7;
}
function scramWardStep(e, dt) { if (!(e.ward > 0)) return; e.ward -= dt; e.wardT += dt; if (e.ward > 0) return; e.ward = e.skin = 0; e.wardOf = null; e.open = 0.35; sfx('domeFall', e.x, e.y, { v: 0.8 }); burst(e.x, e.y, 26, 460, '#cdb8ff', 0.5); }
// How far a Lance gets along its line: it ends on a shield. Used for the forks and the tail shot too.
function wardStop(ox, oy, ca, sa, len, half) {
  let to = len; for (const e of enemies) if (e.kind === 'scrambler' && e.ward > 0) { const al = lineAlong(ox, oy, ca, sa, len, half, e.x, e.y, SCRAM.dome); if (al !== null && al > -e.r) to = Math.min(to, Math.max(0, al - SCRAM.dome * 0.9)); } return to;
}
function scramHurt(e, dmg, by) { // returns true if that was the end of it
  if (e.ward > 0 && !scramOwn(e, by)) { scramStop(e, by); return false; }
  if (by === 'scatter') dmg *= SCRAM.pellet; // a whole Scatter at close range would be the end of it
  if (by === 'gun') dmg *= SCRAM.gun; // a firefight, not a knocking game: the laser bites deeper (gun), a ram takes two fifths of what it took (ramHit, ramMost: they were 420 and 840)
  dmg = shotShare(e, dmg, by); if (!(dmg > 0)) return false; // no pickup weapon takes more than a quarter of it in one shot: see SHOT
  e.hp -= dmg; if (by === 'gun') e.warm = 0.1; else e.hitFlash = 0.12;
  if (e.hp <= 0.001) { killEnemy(e, by); return true; }
  while (e.left > 1 && e.hp <= e.max * (e.left - 1) / 4 + 0.001) { // another quarter gone: two arms are torn off
    e.left--;
    for (const i of SCRAM_LOSE[3 - e.left]) { e.arms[i].off = true; const a = e.a + e.arms[i].h, x = mod(e.x + Math.cos(a) * 60, WORLD_W), y = mod(e.y + Math.sin(a) * 60, WORLD_H);
      burst(x, y, 16, 420, '#7ff5e6', 0.6); for (let k = 0; k < 7; k++) particles.push({ x: mod(e.x + Math.cos(a) * (30 + 14 * k), WORLD_W), y: mod(e.y + Math.sin(a) * (30 + 14 * k), WORLD_H), vx: e.vx + Math.cos(a) * rnd(60, 260), vy: e.vy + Math.sin(a) * rnd(60, 260), age: 0, life: rnd(0.8, 1.5), color: k % 2 ? '#5a2a2c' : '#8d9298', size: rnd(6, 13), spin: rnd(-9, 9) }); }
    if (!e.guest) bossDrop(e.x, e.y); foeOre(e.x, e.y, 0, 0, e.guest ? 2 : 4, 2, '#ff9a6a', 240); blasts.push({ x: e.x, y: e.y, age: 0, life: 0.35, R: 130, color: '80,240,220' }); thump(e.x, e.y, 0.2, '160,255,240', 0.08); sfx('scramArm', e.x, e.y); logEvent({ k: 'scramarm', left: e.left, by });
    if (e.left === 2) { e.turn = 1; e.chain = SCRAM.chain; e.sw = Math.random() < 0.5 ? 1 : -1; if (e.state === 'rest' || e.state === 'cool') { e.state = 'rest'; e.t = 0.1; } } // half gone: now it means it
  }
  if (SCRAM_HEAVY[by] && !(e.ward > 0) && (by !== 'scatter' || !shotOf(by) || shotOf(by).took.get(e) >= SCRAM.few)) scramWard(e, by);
  return false;
}
function scramHop(e, tx, ty) { // coil, then jet to a place, given from where it is now
  const l = Math.hypot(tx, ty) || 1; e.ux = tx / l; e.uy = ty / l; e.far = Math.min(SCRAM.hop, l); e.state = 'coil'; e.t = e.chain > 0 ? SCRAM.quick : SCRAM.coil; e.grip = null; sfx('scramCoil', e.x, e.y);
}
function scramGoal(e, dx, dy) { // where it would like to be: beside the ship's path, a good beam's length off, close to a rock to hold
  const sv = Math.hypot(ship.vx, ship.vy), a = (sv > 120 ? Math.atan2(ship.vy, ship.vx) : Math.atan2(-dy, -dx)) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 1.3), R = rnd(400, 540);
  let gx = dx + ship.vx * 0.45 + Math.cos(a) * R, gy = dy + ship.vy * 0.45 + Math.sin(a) * R; const m = Math.min(1, SCRAM.hop / (Math.hypot(gx, gy) || 1)); gx *= m; gy *= m;
  let best = null, bd = 230; for (const r of rocks) { if (r.size < 2 || r.held) continue; const q = Math.hypot(wrapDelta(r.x - e.x, WORLD_W) - gx, wrapDelta(r.y - e.y, WORLD_H) - gy); if (q < bd) { bd = q; best = r; } }
  if (best) { const rx = wrapDelta(best.x - e.x, WORLD_W), ry = wrapDelta(best.y - e.y, WORLD_H), rl = Math.hypot(rx, ry) || 1, off = best.hitR + e.r + 26; if (rl > off + 60) { gx = rx - rx / rl * off; gy = ry - ry / rl * off; } }
  return [gx, gy];
}
const scramWall = (e, ux, uy) => rocks.some(r => { const rx = wrapDelta(r.x - e.x, WORLD_W), ry = wrapDelta(r.y - e.y, WORLD_H), al = rx * ux + ry * uy; return al > 0 && al < 210 + r.hitR && Math.abs(rx * uy - ry * ux) < r.hitR; }); // its own rock is in the way: it hops again, up to three times
function scramArms(e, dt) { // every arm has a heading, a curl and a stretch of its own, and is always on its way to the next
  const going = Math.atan2(e.uy, e.ux), g = e.grip, beaming = e.state === 'aim' || e.state === 'burn', ga = g ? Math.atan2(wrapDelta(g.y - e.y, WORLD_H), wrapDelta(g.x - e.x, WORLD_W)) - e.a : 0, gd = g ? foeDist(g, e) - g.hitR : 0;
  for (let i = 0; i < 8; i++) {
    const m = e.arms[i], side = i < 4 ? 1 : -1, n = i % 4, root = scramRoot(i), q = simTime * 1.9 + e.ph + i * 1.7, front = beaming && n === 0; let h, c, w = 0.16, s = 1, rate = 5;
    if (e.state === 'coil') { const k = clamp(1 - e.t / SCRAM.coil, 0, 1); h = root; c = side * (0.42 + 0.34 * k); w = 0.04; s = 1 - 0.2 * k; rate = 9; } // drawn in, like a spring
    else if (e.state === 'dash') { h = going + Math.PI - e.a + side * (0.08 + 0.07 * n); c = -side * 0.03; w = 0.05; s = 1.16; rate = 26; } // all of them trail in one bundle
    else if (e.state === 'brake') { h = root * 0.92; c = -side * 0.10; w = 0.03; s = 1.2; rate = 22; } // thrown wide to stop
    else if (front) { h = side * (0.50 + 0.03 * Math.sin(simTime * 9 + i)); c = -side * 0.26; w = 0.03; s = 1.02; rate = 7; } // the front pair frames the beam
    else if (beaming) { h = root; c = side * 0.12 + 0.05 * Math.sin(q); w = 0.07; s = 1.08; rate = 7; } // the rest brace
    else if (e.state === 'cool') { h = root; c = side * 0.34; w = 0.07; s = 0.94; } // spent, they hang
    else { h = root + 0.10 * Math.sin(q * 0.7); c = side * (0.20 + 0.26 * Math.sin(q * 0.55 + n)); w = 0.16; } // at rest they wander
    if (g && !front && e.state !== 'coil' && e.state !== 'dash') { const off = wrapAngle(ga - root); if (Math.abs(off) < 1.15) { h = ga - clamp(off, -0.5, 0.5); c = clamp(off, -0.6, 0.6) * 0.33; w = 0.02; s = clamp((gd + 8) / SCRAM_ARM, 0.62, 1.3); rate = 12; } } // the nearest arms hold on to the rock
    if (e.ward > 0 && !front) s *= 0.8; // under its shield it keeps them in
    const k = 1 - Math.exp(-dt * rate); m.h = wrapAngle(m.h + wrapAngle(h - m.h) * k); m.c += (c - m.c) * k; m.w += (w - m.w) * k; m.s += (s - m.s) * k;
  }
}
FOES.scrambler = { no: 14, col: '#3ff0dc', rgb: '80,240,220', dot: 7, arrow: true, big: true, boom: 260, ore: 16, score: 1500, dieSfx: 'scramDie',
  pips: e => [0, 1, 2, 3].map(i => ({ dead: i >= e.left, open: false })), pipName: 'pips.hull', // in its own wave: the quarters of its hull
  mark: e => ({ rest: 0, cool: 0, coil: 1, dash: 1, brake: 1, aim: 2, burn: 3 }[e.state] || 0),
  step(e, dt, alive, dx, dy, d) {
    e.t -= dt; scramWardStep(e, dt); if (e.open > 0) e.open -= dt; if (e.block > 0) e.block -= dt; if (e.shy > 0) e.shy -= dt; if (e.bite > 0) e.bite -= dt; if (e.ramT > 0) e.ramT -= dt; if (e.warm > 0) e.warm -= dt;
    if (e.left < 4 && Math.random() < dt * 9 * (4 - e.left)) { const m = SCRAM_LOSE[Math.floor(Math.random() * (4 - e.left))][Math.random() < 0.5 ? 0 : 1], a = e.a + e.arms[m].h; particles.push({ x: mod(e.x + Math.cos(a) * 44, WORLD_W), y: mod(e.y + Math.sin(a) * 44, WORLD_H), vx: e.vx + Math.cos(a) * rnd(40, 200) + rnd(-60, 60), vy: e.vy + Math.sin(a) * rnd(40, 200) + rnd(-60, 60), age: 0, life: rnd(0.25, 0.6), color: Math.random() < 0.4 ? '#7ff5e6' : '#ffb070', size: 3 }); } // the stumps spit sparks
    if (e.grip && (rocks.indexOf(e.grip) < 0 || e.grip.held || foeDist(e.grip, e) > e.grip.hitR + 130)) e.grip = null;
    const to = Math.atan2(dy, dx), face = (a, k) => { e.a = wrapAngle(e.a + clamp(wrapAngle(a - e.a), -k * dt, k * dt)); }, stop = k => { const g = e.grip, f = Math.exp(-dt * k), gx = g ? g.vx : 0, gy = g ? g.vy : 0; e.vx = gx + (e.vx - gx) * f; e.vy = gy + (e.vy - gy) * f; };
    if (e.state === 'rest') {
      stop(6); face(to, 5); const closing = alive && d < 330 ? -((ship.vx - e.vx) * dx + (ship.vy - e.vy) * dy) / d : 0;
      if (closing > 380 && e.shy <= 0) { e.shy = 5; const s = Math.random() < 0.5 ? 1 : -1; scramHop(e, (-dy * s - dx * 0.3) / d * 300, (dx * s - dy * 0.3) / d * 300); e.t = 0.16; } // startled: it jets aside, but only now and then
      else if (e.t <= 0 && alive) {
        if (e.hops > 0 && !(e.chain > 0) && d < 660 && d > 230 && game.state === 'play' && foeOnScreen(e, 30) && (e.hops > 3 || !scramWall(e, dx / d, dy / d))) { e.state = 'aim'; e.t = SCRAM.aim; e.held = false; const a = to - e.sw * SCRAM.off; e.bx = Math.cos(a); e.by = Math.sin(a); sfx('scramAim', e.x, e.y); }
        else { const g = scramGoal(e, dx, dy); scramHop(e, g[0], g[1]); }
      }
    } else if (e.state === 'coil') { stop(5); face(Math.atan2(-e.uy, -e.ux), 13); // it turns its back to where it is going
      if (e.t <= 0) { e.state = 'dash'; e.t = SCRAM.dash; const v = e.far / SCRAM.dash; e.vx = e.ux * v; e.vy = e.uy * v; sfx('scramJet', e.x, e.y); burst(mod(e.x - e.ux * 30, WORLD_W), mod(e.y - e.uy * 30, WORLD_H), 14, 300, '#7ff5e6', 0.5); for (let i = 0; i < 4; i++) particles.push({ x: mod(e.x - e.ux * 20 * i, WORLD_W), y: mod(e.y - e.uy * 20 * i, WORLD_H), vx: -e.ux * 90, vy: -e.uy * 90, age: 0, life: 0.55, color: 'dust', size: 22 }); }
    } else if (e.state === 'dash') { let hit = false; for (const r of rocks) if (r.size > 1 && foeDist(r, e) < r.hitR + e.r + 8 && wrapDelta(r.x - e.x, WORLD_W) * e.ux + wrapDelta(r.y - e.y, WORLD_H) * e.uy > 0) { hit = true; break; }
      if (e.t <= 0 || hit) { e.state = 'brake'; e.t = 0.2; e.hops++; e.vx *= 0.25; e.vy *= 0.25; sfx('scramStop', e.x, e.y); }
    } else if (e.state === 'brake') { stop(18); face(to, 7);
      if (e.t <= 0) { e.state = 'rest'; if (e.chain > 0) e.chain--; e.t = e.chain > 0 ? 0.03 : d > 720 ? 0.12 : rnd(0.35, 0.6); let bd = 125; e.grip = null; for (const r of rocks) { if (r.size < 2 || r.held) continue; const q = foeDist(r, e) - r.hitR; if (q < bd) { bd = q; e.grip = r; } } if (e.grip) sfx('clang', e.x, e.y, { f: 210, v: 0.25 }); }
    } else if (e.state === 'aim' || e.state === 'burn') {
      stop(6); const burning = e.state === 'burn', at = Math.atan2(e.by, e.bx), lim = (burning ? SCRAM.track : e.t > SCRAM.hold ? SCRAM.slew : 0) * dt, na = burning && e.sw ? at + e.sw * SCRAM.sweep * dt : at + clamp(wrapAngle(to - (burning ? 0 : e.sw * SCRAM.off) - at), -lim, lim); // the line chases, stands still for its last moment, then the beam follows slowly. A sweep starts to one side and crosses at a steady pace
      if (!burning && !e.held && e.t <= SCRAM.hold) { e.held = true; sfx('scramLock', e.x, e.y); }
      e.bx = Math.cos(na); e.by = Math.sin(na); face(na, 12);
      let len = SCRAM.reach, rock = null; const ox = e.x + e.bx * 30, oy = e.y + e.by * 30;
      for (const r of rocks) { const rx = wrapDelta(r.x - ox, WORLD_W), ry = wrapDelta(r.y - oy, WORLD_H), al = rx * e.bx + ry * e.by, off = Math.abs(rx * e.by - ry * e.bx); if (off >= r.hitR || al < 0) continue; const near = Math.max(0, al - Math.sqrt(r.hitR * r.hitR - off * off)); if (near < len) { len = near; rock = r; } }
      e.len = len;
      if (burning) {
        if ((e.hum -= dt) <= 0) { e.hum = 0.22; sfx('scramBurn', e.x, e.y); }
        if (rock) { rock.temp = Math.min(1, rock.temp + 1.2 * dt); rock.hotx = -e.bx; rock.hoty = -e.by; damageRock(rock, 170 * dt, 'scram', e.bx, e.by); }
        const px = wrapDelta(ship.x - ox, WORLD_W), py = wrapDelta(ship.y - oy, WORLD_H), al = px * e.bx + py * e.by, off = Math.abs(px * e.by - py * e.bx);
        if (alive && e.bite <= 0 && al > -10 && al < len + SHIP_R && off < SHIP_R + 7) { e.bite = SCRAM.tick; const hd = foeHits(SCRAM.cost, '#ff8fa0'); game.jolt = 0.2; sfx('scramBite'); logEvent({ k: 'burned', hull: +hd.toFixed(1), shield: Math.round(ship.shield), speed: Math.round(Math.hypot(ship.vx, ship.vy)) }); }
        if (e.t <= 0) { e.state = 'cool'; e.t = SCRAM.cool; e.hops = 0; sfx('vent', e.x, e.y); }
      } else if (e.t <= 0) { e.state = 'burn'; e.t = SCRAM.burn; e.hum = 0; sfx('scramFire', e.x, e.y); logEvent({ k: 'scramfire', sweep: e.sw ? 1 : 0 }); }
    } else { stop(5); face(to, 1.2); if (e.t <= 0) { e.state = 'rest'; e.t = 0.3; if (e.left <= 2) { e.turn = 1 - e.turn; e.chain = e.turn ? SCRAM.chain : 0; e.sw = e.turn ? (Math.random() < 0.5 ? 1 : -1) : 0; } } } // cool: spent for a moment. Below half its hull the two ways take turns
    e.squash += ((e.state === 'dash' ? 1 : e.state === 'coil' ? -1 : 0) - e.squash) * (1 - Math.exp(-dt * 14));
    e.x = mod(e.x + e.vx * dt, WORLD_W); e.y = mod(e.y + e.vy * dt, WORLD_H); if (e.state !== 'dash') foeAside(e); scramArms(e, dt);
    if (!alive) return; const sx = wrapDelta(ship.x - e.x, WORLD_W), sy = wrapDelta(ship.y - e.y, WORLD_H), sd = Math.hypot(sx, sy) || 1e-6; if (sd >= e.r + SHIP_R + 4) return;
    const own = e.state === 'dash' ? 0 : 1, toward = -((ship.vx - e.vx * own) * sx + (ship.vy - e.vy * own) * sy) / sd;
    const hard = toward + ramEase();
    if (hard >= SCRAM.ram && !(e.ramT > 0)) { // a good ram takes a fifth to a third of the hull, throws both back, and there is no beam this time
      const dmg = might() * Math.min(SCRAM.ramMost, SCRAM.ramHit + 0.84 * (hard - SCRAM.ram)), off = e.ward > 0 && !scramOwn(e, 'ram'), cut = e.state === 'aim' || e.state === 'burn'; hurtShip(ramCost(), 'ram:boss'); e.ramT = 0.5; logEvent({ k: 'scramram', dmg: off ? 0 : Math.round(dmg), cut: cut ? 1 : 0, ward: off ? 1 : undefined }); // under the shield it does no damage, but it still throws both back and stops the beam
      if (scramHurt(e, dmg, 'ram')) { ship.vx *= 0.95; ship.vy *= 0.95; return; } e.ward = Math.min(e.ward || 0, SCRAM.ward); // the end of a charge: now it is shut
      foeBounce(e, sx, sy, sd, e.r + SHIP_R + 4, P.bounce); e.vx = -sx / sd * 520; e.vy = -sy / sd * 520; e.state = 'cool'; e.t = 0.9; e.hops = 0; e.grip = null; game.shake = Math.max(game.shake || 0, 0.25); burst(mod(ship.x - sx / sd * 20, WORLD_W), mod(ship.y - sy / sd * 20, WORLD_H), 22, 520, '#d8fffa', 0.5); sfx('scramRam', e.x, e.y); return; }
    if (e.state === 'dash') return; const v = foeBounce(e, sx, sy, sd, e.r + SHIP_R + 4, P.bounce); if (v > 60) { hurtShip(Math.max(0.5, P.shieldCost * v / 100), 'bounce:machine'); sfx('clang', null, null, { f: 190, v: 0.4 }); }
    if ((e.state === 'rest' || e.state === 'cool') && !(e.ramT > 0)) scramHop(e, -sx / sd * 340, -sy / sd * 340); // touched: it is gone
  },
  hurt: (e, dmg, by) => scramHurt(e, dmg, by),
  onDie(e) { // the reward of a miniboss: a heap of ore, and mostly a pickup
    foeOre(e.x, e.y, 0, 0, e.guest ? 5 : 14, 3, '#ffc23c', 340, 1.5); thump(e.x, e.y, 0.5, '190,255,245', 0.28); burst(e.x, e.y, 60, 640, '#b9fff4', 1.0);
    for (let q = 0; q < 3; q++) blasts.push({ x: mod(e.x + rnd(-60, 60), WORLD_W), y: mod(e.y + rnd(-60, 60), WORLD_H), age: -0.09 * (q + 1), life: 0.4, R: 120, color: '255,160,90' });
    if (Math.random() < (e.guest ? 0.3 : 0.8)) pickups.push({ type: rollDrop(dropTable('courier')), x: e.x, y: e.y, vx: 0, vy: 0, age: 0, life: 18 });
  },
  pellet: (e, s) => { if (!(e.ward > 0) || (s.shot && s.shot === e.wardOf.shot && e.wardT < 0.25)) return false; scramStop(e, s.shot ? 'scatter' : 'flame'); return true; },
  blocked: (e, ca, sa) => e.ward > 0 || e.state === 'dash' || (e.state === 'burn' && ca * e.bx + sa * e.by < -0.82), // its beam eats what comes at it from in front
  see(e, d) {
    const up = e.ward > 0, out = [{ ram: up && e.state !== 'aim' && e.state !== 'burn' ? 1e9 : SCRAM.ram, win: up ? 12 : 30, lose: 12, goal: e.state === 'dash' ? 3 : 0.9, shoot: !up }]; // behind its shield there is nothing to shoot at, and a ram is only good against the beam
    if (e.state === 'aim' || e.state === 'burn') for (let q = 90; q < e.len; q += 80) out.push({ k: 'wire', x: d[0] + e.bx * q, y: d[1] + e.by * q, vx: 0, vy: 0, r: 0 });
    return out;
  },
  model(e, x, y) {
    const fl = e.hitFlash > 0 ? 0.6 : e.block > 0 && !(e.ward > 0) ? 0.3 : e.warm > 0 ? 0.16 : 0, sc = 1.2 * (1 + 0.03 * Math.sin(simTime * 2.4 + e.ph)) * (1 + 0.05 * e.squash), lit = e.state === 'cool' ? 0.25 : e.held && e.state === 'aim' ? 1.4 : e.state === 'aim' ? 0.6 + 0.5 * Math.sin(simTime * 26) : e.state === 'burn' ? 1.2 : 0.55 + 0.25 * Math.sin(simTime * 3 + e.ph);
    rockGL.nextModel();
    for (let i = 0; i < 8; i++) { const m = e.arms[i], root = e.a + scramRoot(i); let px = x + Math.cos(root) * 13, py = y + Math.sin(root) * 13, h = e.a + m.h, z = -5 - (i & 1) * 2.5, q = 1.35;
      for (let k = 0; k <= (m.off ? 1 : SCRAM.segs); k++) { h += k ? m.c * (0.45 + 0.22 * k) + m.w * (0.5 + 0.2 * k) * Math.sin(simTime * 3.1 + e.ph + i * 1.3 - k * 0.95) : m.w * 0.5 * Math.sin(simTime * 2.2 + i); const l = SCRAM.seg * m.s * q; // the curl tightens toward the hand
        rockGL.drawPart(k < SCRAM.segs ? MODELS.scramSeg : MODELS.scramTip, px, py, z, q * (0.9 + 0.1 * m.s), h, 0, 0, m.off ? 0 : lit * (0.5 + 0.5 * Math.sin(simTime * 7 - k * 1.1 + i)), 0, fl); px += Math.cos(h) * l; py += Math.sin(h) * l; z -= 0.6; q *= SCRAM.taper; } }
    rockGL.drawPart(MODELS.scramBody, x - Math.cos(e.a) * 3 * e.squash, y - Math.sin(e.a) * 3 * e.squash, 0, sc, e.a, 0, 0.05 * Math.sin(simTime * 1.3 + e.ph), lit, 0, fl);
  },
  draw(c, e, x, y) {
    const g = { x: x + e.bx * 30, y: y + e.by * 30, ux: e.bx, uy: e.by, len: e.len };
    if (e.sw && (e.state === 'aim' || e.state === 'burn')) { c.save(); WFX.scramSweep(c, Object.assign({}, g, { len: SCRAM.reach, turn: e.sw * SCRAM.sweep * (e.state === 'aim' ? SCRAM.burn : Math.max(0, e.t)), k: e.state === 'aim' ? 1 - e.t / SCRAM.aim : 1 }), ENV); c.restore(); }
    if (e.state === 'aim') { c.save(); WFX.scramLine(c, Object.assign({ k: 1 - e.t / SCRAM.aim, held: e.t <= SCRAM.hold, h: clamp(1 - e.t / SCRAM.hold, 0, 1) }, g), ENV); c.restore(); }
    if (e.state === 'burn') { c.save(); WFX.scramBeam(c, Object.assign({ k: 1 - e.t / SCRAM.burn, stopped: e.len < SCRAM.reach }, g), ENV); c.restore(); }
    { const w = 104, bx = x - w / 2, by = y - 124, q = clamp(e.hp / e.max, 0, 1); c.globalCompositeOperation = 'source-over'; // its hull, with a notch where arms come off
      c.fillStyle = 'rgba(6,10,14,0.72)'; c.fillRect(bx - 3, by - 3, w + 6, 13); c.fillStyle = 'rgba(120,150,185,0.28)'; c.fillRect(bx, by, w, 7); c.fillStyle = q > 0.5 ? '#3ff0dc' : q > 0.25 ? '#ffc23c' : '#ff6a4a'; c.fillRect(bx, by, w * q, 7);
      if (e.warm > 0 || e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(bx, by, w * q, 7); } c.fillStyle = 'rgba(6,10,14,0.9)'; for (let k = 1; k < 4; k++) c.fillRect(bx + w * k / 4 - 1, by, 2, 7); }
    if (e.ward > 0 || e.open > 0) { c.save(); WFX.scramWard(c, { x, y, r: SCRAM.dome, left: e.ward, all: SCRAM.ward, age: e.wardT, hit: clamp(e.block / 0.2, 0, 1), open: e.ward > 0 ? 0 : 1 - e.open / 0.35 }, ENV); c.restore(); }
    c.globalCompositeOperation = 'lighter'; glow(c, '60,235,215', x + Math.cos(e.a) * 4, y + Math.sin(e.a) * 4, 90, e.state === 'cool' ? 0.12 : 0.3);
    if (e.state === 'dash' || e.state === 'brake') glow(c, '120,255,240', x - e.ux * 46, y - e.uy * 46, 130, e.state === 'dash' ? 0.8 : 3 * Math.max(0, e.t));
  } };

// ---------- who comes when ----------
// In the campaign the newer enemies come where a wave type names them (pikes, threads, posts, guest). Only after it, in the plain old types from
// the bag, do they drop in by chance.
// director.crew: kinds that keep turning up during a wave. keep: how many at once, left: how many more may come, t: seconds to the next.
function newFoesForWave(w, ty, T) {
  const mixed = !T.boss && !T.hounds && !T.base && ['open', 'thicket', 'heist', 'gate', 'nest'].includes(ty);
  let pikes = 0, threads = 0, posts = 0, scrams = T.guest || 0;
  if (mixed && !LAB) { // Pikes from wave 11, Threaders from wave 13, never both in one wave
    if (w >= 11 && ty !== 'heist') pikes = w >= 21 ? (Math.random() < 0.5 ? 2 : 0) : ty === 'nest' ? 2 : 1;
    if (w >= 13 && ty === 'heist') threads = 1; else if (w >= 21 && !pikes) threads = w >= 26 ? 2 : 1;
    if (w >= 16 && (ty === 'open' || ty === 'gate' || ty === 'thicket') && (game.scramW === undefined || w <= game.scramW || w - game.scramW >= 3)) { scrams = 1; pikes = threads = 0; game.scramW = w; } // a Scrambler from wave 16: no Pikes or Threaders beside it, and at least two waves without one after it. (w <= scramW: the same wave again, or a new run)
  }
  if (!LAB && game.wtype === 'nest' && w >= 16) posts = w >= 19 ? 2 : 1; // Bollards guard the nests from wave 16
  if (T.posts) posts = T.posts;
  thinOut('bollard', posts); for (let i = countKind('bollard'); i < posts; i++) spawnBollard(bollardHome());
  if (T.pikes) pikes = T.pikes;
  if (T.threads) threads = T.threads;
  director.pikeGap = 0;
  director.crew = [
    { kind: 'pike', keep: pikes, left: pikes * (T.pikes ? 9 : 2), t: T.pikes ? 2.5 : 7, gap: T.pikes ? 6 : 9, spawn: spawnPike },
    { kind: 'threader', keep: threads, left: threads * (T.threads ? 3 : 2), t: T.threads ? 0.5 : 6, gap: 8, spawn: spawnThreader },
    { kind: 'scrambler', keep: scrams, left: scrams, t: 4, gap: 20, spawn: () => spawnScrambler(true) }];
  for (let i = enemies.length - 1; i >= 0; i--) if (['pike', 'threader', 'scrambler'].includes(enemies[i].kind)) enemies.splice(i, 1); // fresh ones for the new wave
}
function newFoesStep(dt) {
  if (director.pikeGap > 0) director.pikeGap -= dt;
  if (game.state !== 'play' || !director.crew) return;
  for (const c of director.crew) {
    if (c.left <= 0 || countKind(c.kind) >= c.keep) continue;
    c.t -= dt; if (c.t > 0) continue;
    c.spawn(); c.left--; const n = countKind(c.kind);
    if (c.kind === 'threader' && n > 1) enemies[enemies.length - 1].slack = 700; // the second one rides well behind the first
    c.t = n < c.keep ? 3 : c.gap;
  }
}
