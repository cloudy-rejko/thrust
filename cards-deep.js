// Thrust: the cards go deeper. The steps of cards that are already fitted (STEPS), and what they and seven later cards do in flight.
//   A step is a card of its own that needs another one: keel+a is what Keel can learn. It has no rarity to roll, it wears that of its card: rarity says how STRONG a card came, a step says what MORE it does.
//   Most cards with a step have one ("Shave II"). A few fork: two ways lie side by side, and whoever takes one never sees the other. up('keel+a') asks whether it is fitted, as for any card.
//   way: 'a' or 'b' for a fork. Its words are card.ID.text and card.ID.figures in lang-en.js, a way also has card.ID.name. When a step is offered: makeOffer in rarity.js.
// In an address: ?lab&cards=keel:epic,keel+a     all:epic,steps fits every card with its step, of a fork the first way
'use strict';

const STEPS = ['keel+a', 'keel+b', 'shave+', 'spear+', 'breaker+', 'focus+', 'hot+', 'pierce+', 'over+a', 'over+b', 'rubble+', 'close+', 'press+', 'cells+', 'thick+', 'scoop+a', 'scoop+b', 'bow+', 'hinge+', 'broad+', 'plough+']
  .map(id => ({ id, of: id.slice(0, id.indexOf('+')), way: id.slice(id.indexOf('+') + 1), max: 1 }));
const stepsOf = id => STEPS.filter(s => s.of === id), rootId = id => id.replace(/\+.*/, ''), deepened = id => STEPS.some(s => s.of === id && up(s.id));
function stepWords(s) { // the name comes from the card, so it never has to be written twice
  Object.defineProperty(s, 'name', { enumerable: true, configurable: true, get: () => s.way ? tr('pick.way', { name: tr('card.' + s.of + '.name'), way: tr('card.' + s.id + '.name') }) : tr('pick.deeper', { name: tr('card.' + s.of + '.name') }) });
  return trWords(s, 'card.' + s.id, ['text']);
}

// ---------- signs of the later cards ----------
Object.assign(NEW_ICONS, {
  thunder(L, A) { A(-0.75, 0, 0.55, -1.15, 1.15); A(-0.75, 0, 1.0, -0.95, 0.95); A(-0.75, 0, 1.5, -0.72, 0.72); L(-0.95, 0, -0.35, 0); L(-0.35, 0, -0.62, -0.2); L(-0.35, 0, -0.62, 0.2); },
  fuse(L, A) { A(0.3, 0.25, 0.55, 0, 6.2832); L(-0.1, -0.15, -0.4, -0.42); L(-0.4, -0.42, -0.28, -0.7); L(-0.28, -0.7, -0.6, -0.86); L(-0.74, -0.98, -0.88, -0.98); L(-0.7, -0.74, -0.86, -0.66); L(-0.92, -0.84, -0.98, -0.82); L(0.3, 0, 0.3, 0.5); L(0.05, 0.25, 0.55, 0.25); },
  choke(L, A) { L(-0.95, -0.3, 0.1, -0.16); L(-0.95, 0.3, 0.1, 0.16); L(-0.95, -0.3, -0.95, 0.3); L(0.1, -0.16, 0.1, 0.16); L(0.25, -0.1, 0.95, -0.34); L(0.25, 0, 0.98, 0); L(0.25, 0.1, 0.95, 0.34); A(0.62, 0, 0.17, 0, 6.2832); },
  ends(L, A) { L(-0.95, 0, 0.95, 0); L(0.95, 0, 0.58, -0.32); L(0.95, 0, 0.58, 0.32); L(-0.95, 0, -0.58, -0.32); L(-0.95, 0, -0.58, 0.32); A(0, 0, 0.26, 0, 6.2832); },
  fault(L, A) { L(-0.95, 0, 0.95, 0); L(-0.8, -0.5, -0.45, -0.3); L(-0.45, -0.3, -0.2, -0.62); L(-0.2, -0.62, 0.15, -0.34); L(0.15, -0.34, 0.42, -0.6); L(0.42, -0.6, 0.85, -0.36); L(-0.8, 0.4, -0.5, 0.62); L(-0.5, 0.62, -0.18, 0.32); L(-0.18, 0.32, 0.2, 0.62); L(0.2, 0.62, 0.48, 0.34); L(0.48, 0.34, 0.85, 0.56); },
  swing(L, A) { L(-0.95, -0.42, -0.6, -0.42); L(-0.6, -0.42, -0.6, 0.42); L(-0.6, 0.42, -0.95, 0.42); L(-0.6, 0, 0.1, 0); A(0.0, 0, 0.42, -0.8, 0.8); A(0.0, 0, 0.72, -0.8, 0.8); A(0.0, 0, 1.0, -0.62, 0.62); },
  pinball(L, A) { A(0.62, 0.55, 0.32, 0, 6.2832); L(-0.95, -0.6, 0.3, 0.3); L(0.3, 0.3, 0.12, -0.92); L(0.12, -0.92, -0.16, -0.6); L(0.12, -0.92, 0.42, -0.66); L(0.72, -0.1, 0.8, 0.1); L(0.92, 0.14, 0.86, 0.26); },
});

// ---------- how the ship flies ----------
// Keel: Rails gives back the speed that the grip takes out of a slide, as much of it as the nose is on the flight. Keel: Glide lets the ship run on with the engine off.
// Broadside II: a slide costs no speed at all. The path preview asks the same three functions.
const GLIDE = 3; // so many times longer until a speed has faded, engine off
const sliding = (vx, vy) => { const v = Math.hypot(vx, vy); return v >= SLIDE.speed && Math.abs(wrapAngle(ship.a - Math.atan2(vy, vx))) >= SLIDE.off; };
function gripKeep(v0, vx, vy) { // v0: the speed before the grip took its part. What the flight has to be multiplied by
  const v = Math.hypot(vx, vy); if (!(v > 1) || v >= v0) return 1; const k = up('broad+') && sliding(vx, vy) ? 1 : up('keel+a') ? clamp((vx * Math.cos(ship.a) + vy * Math.sin(ship.a)) / v, 0, 1) : 0; return 1 + (v0 / v - 1) * k;
}
const dragEase = (level, vx, vy) => up('broad+') && sliding(vx, vy) ? 0 : up('keel+b') && !(level > 0) ? 1 / GLIDE : 1; // the drag, times this

// Retro Brake: what the engine takes off the flight while it burns against it is remembered, and when the ship stands still a share of it is thrown the way the nose points.
const FLIP = { least: 220, most: 750, past: 70, hold: 0.35, back: 0.7 }; // least: less than this braked away throws nothing. hold: seconds of not braking until it is forgotten. back: how straight against the flight, as a cosine. past: it goes off when the ship already moves this fast the new way, so that whoever only wants to stop can let go in time
const brakeShare = (vx, vy, ca, sa) => { const v = Math.hypot(vx, vy); return clamp((-(vx * ca + vy * sa) / (v || 1) - 0.707) / (0.94 - 0.707), 0, 1) * clamp((v - 150) / 150, 0, 1); }; // how much of the stronger thrust: full within 20 degrees of straight back, nothing at 45, and less when nearly at rest
const flipStart = () => ({ v: 0, t: 0 });
function flipStep(q, vx, vy, ca, sa, dv, dt) { // q: what has been braked away. dv: what the engine adds in this step. Returns the push, or 0. Called after the engine
  const v = Math.hypot(vx, vy), along = vx * ca + vy * sa; if (dv > 0 && v > 1 && -along / v >= FLIP.back) { q.v += dv; q.t = FLIP.hold; return 0; }
  if (q.v > 0 && dv > 0 && along >= 0) { if (along < FLIP.past) return 0; if (q.v < FLIP.least) { q.v = q.t = 0; return 0; } const p = Math.min(FLIP.most, q.v * flipShare()); q.v = q.t = 0; return p; }
  if ((q.t -= dt) <= 0) q.v = q.t = 0; return 0;
}
const flipShare = () => between(0.5, 0.85)(up('brake'));
function flipGo(p, ca, sa) { // it happens
  ship.vx += ca * p; ship.vy += sa * p; ship.surge = Math.max(ship.surge || 0, 0.3); sfx('flip', null, null, { v: clamp(p / 500, 0.4, 1) }); logEvent({ k: 'flip', push: Math.round(p) });
  for (let i = 0; i < 16; i++) { const w = ship.a + Math.PI + rnd(-0.5, 0.5), s = rnd(200, 620); particles.push({ x: mod(ship.x - ca * 20, WORLD_W), y: mod(ship.y - sa * 20, WORLD_H), vx: Math.cos(w) * s, vy: Math.sin(w) * s, age: 0, life: rnd(0.2, 0.5), color: i % 3 ? '#bfe6ff' : '#ffffff', size: rnd(3, 7), spin: 9 }); }
}
const KICK = { push: 60, most: 1500 }; // Close Shave II
function shaveKick() { const v = Math.hypot(ship.vx, ship.vy); if (!(v > 1) || v >= KICK.most) return; const k = 1 + Math.min(KICK.push, KICK.most - v) / v; ship.vx *= k; ship.vy *= k; sfx('shaveKick');
  const a = Math.atan2(ship.vy, ship.vx); for (let i = 0; i < 6; i++) { const w = a + Math.PI + rnd(-0.25, 0.25), s = rnd(60, 240); particles.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: ship.vx * 0.5 + Math.cos(w) * s, vy: ship.vy * 0.5 + Math.sin(w) * s, age: 0, life: rnd(0.15, 0.35), color: i % 2 ? '#6fc3ff' : '#e8f6ff', size: rnd(2, 5), spin: 9 }); } }

// Thunderclap: the ship passes a speed and a ring goes out. It is ready again once the ship has been THUNDER.drop slower, and THUNDER.rest later.
const THUNDER = { ring: 250, rock: 120, foe: 40, rest: 6, drop: 300, rgb: '226,240,255' };
function thunderStep(dt, speed) {
  if (!up('thunder')) return; const v = cv('thunder'); if (GEAR.boomT > 0) GEAR.boomT -= dt; if (speed < v - THUNDER.drop) GEAR.boom = true;
  if (!GEAR.boom || GEAR.boomT > 0 || speed < v || game.state === 'dead') return; GEAR.boom = false; GEAR.boomT = THUNDER.rest;
  shockQueue.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), maxRock: rockId, R: THUNDER.ring, rock: THUNDER.rock, foe: THUNDER.foe, by: 'thunder', color: THUNDER.rgb });
  sfx('thunder'); thump(ship.x, ship.y, 0.3, THUNDER.rgb, 0.12); logEvent({ k: 'thunder', speed: Math.round(speed) }); const a = Math.atan2(ship.vy, ship.vx);
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, w = a + s * rnd(1.75, 2.5), q = rnd(200, 620); particles.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: ship.vx * 0.55 + Math.cos(w) * q, vy: ship.vy * 0.55 + Math.sin(w) * q, age: 0, life: rnd(0.25, 0.6), color: i % 3 ? '#e2f0ff' : '#9fd0ff', size: rnd(3, 8), spin: rnd(-9, 9) }); } }
const thunderNear = () => up('thunder') && GEAR.boom && !(GEAR.boomT > 0) ? clamp((Math.hypot(ship.vx, ship.vy) / cv('thunder') - 0.72) / 0.28, 0, 1) : 0; // how near the clap is, 0 to 1. Nothing while it rests
const pinLeft = () => GEAR.pin > 0 && up('pinball') ? clamp(GEAR.pin / cv('pinball'), 0, 1) : 0; // the share of its time a loaded ram has left
function thunderCone(c, off) { // the old ship only, as pinRing and backSight; Anvil's are in ship-anvil.js.  // with the ship: the air piles up ahead of the bow, thicker the nearer the speed is. Nothing while it rests
  const u = thunderNear(); if (!(u > 0)) return;
  c.save(); c.rotate(off); c.lineCap = 'round'; for (const [r, k] of [[44, 1], [58, 0.7], [74, 0.45]]) { const h = 0.35 + 0.75 * u; for (const [w, a] of [[9, 0.18], [2.6, 0.85]]) { c.strokeStyle = 'rgba(' + THUNDER.rgb + ',' + (a * u * k).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); c.arc(-10, 0, r, -h, h); c.stroke(); } } c.restore();
}

// ---------- rams ----------
// Pinball: for cv('pinball') seconds after the ship bounced off a rock, its next ram hits PIN.k times as hard and costs nothing. Rocks and ordinary machines, as for On a Roll; the bosses do not ask ramDmg.
const PIN = { k: [2, 2, 2, 3], rgb: '255,196,72' };
const pinForce = () => GEAR.pin > 0 && up('pinball') ? PIN.k[best(ranksOf('pinball'))] : 1;
function pinUsed() { GEAR.pin = 0; sfx('pinHit'); logEvent({ k: 'pinhit' }); const a = Math.atan2(ship.vy, ship.vx);
  for (let i = 0; i < 14; i++) { const w = a + rnd(-1.2, 1.2), s = rnd(200, 560); particles.push({ x: mod(ship.x + Math.cos(a) * 26, WORLD_W), y: mod(ship.y + Math.sin(a) * 26, WORLD_H), vx: ship.vx * 0.6 + Math.cos(w) * s, vy: ship.vy * 0.6 + Math.sin(w) * s, age: 0, life: rnd(0.2, 0.45), color: i % 3 ? '#ffc448' : '#fff4d6', size: rnd(3, 7), spin: 9 }); } }
function bouncedOff(impact) { // the ship has just been thrown back by a rock
  if (!(impact > 40) || ship.sledge > 0) return;
  if (up('pinball')) { if (!(GEAR.pin > 0)) sfx('pinReady'); GEAR.pin = cv('pinball'); }
  if (up('hinge+')) { if (!(GEAR.hinge > 0)) sfx('hinge'); GEAR.hinge = cv('hinge') / HINGE.rate; } // Hinge II
}
function pinRing(c) { // with the ship: a coiled spring round it that runs out with the time
  const u = pinLeft(); if (!(u > 0)) return; const n = 64, q = 0.8 + 0.2 * Math.sin(simTime * 16); c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  for (let i = 0; i <= Math.round(n * u); i++) { const a = -Math.PI / 2 - ship.a + i / n * 6.2832, r = 46 + (i % 4 < 2 ? 4 : -4); if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  for (const [w, a, col] of [[10, 0.22, PIN.rgb], [3.4, 1, PIN.rgb], [1.2, 1, '255,250,232']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * q).toFixed(3) + ')'; c.lineWidth = w; c.stroke(); } c.restore();
}
const noseForce = () => cv('spear') + (up('spear+') ? SPEAR2 : 0); // Spearhead with its step: a ram nose first, times the plain one
const NOSE = 0.906; // within 25 degrees, as for Spearhead
const noseEase = (nx, ny) => { if (!up('spear+')) return 1; const v = Math.hypot(ship.vx, ship.vy) || 1, dot = nx === undefined ? (Math.cos(ship.a) * ship.vx + Math.sin(ship.a) * ship.vy) / v : -(Math.cos(ship.a) * nx + Math.sin(ship.a) * ny); return dot > NOSE ? 0.5 : 1; }; // Spearhead II. (nx, ny): from the rock to the ship; without them the nose has to be on the flight
const SPEAR2 = 0.2, PLOUGH2 = 250; // Spearhead II: nose-first rams, that much more of the plain force. Plough II: so much faster than for the small rocks
const HEAVY = { rock: 150 }; // Heavy Bow II: what a thrown half does to the first rock it meets, times the act
function bowRocks() { // the halves against rocks. Collected first: breaking one changes the list
  if (!up('bow+')) return; const hits = [];
  for (const q of rocks) { if (!(q.thrown > 0) || q.thrown > 0.9) continue; // a tenth of a second to get clear of each other
    for (const r of rocks) { if (r === q || r.thrown > 0 || r.held || r.doomed) continue; const dx = wrapDelta(q.x - r.x, WORLD_W), rr = q.hitR + r.hitR; if (dx > rr || dx < -rr) continue; const dy = wrapDelta(q.y - r.y, WORLD_H); if (dx * dx + dy * dy < rr * rr) { hits.push([q, r]); break; } } }
  for (const [q, r] of hits) { q.thrown = 1e-6; burst(mod(q.x, WORLD_W), mod(q.y, WORLD_H), 10, 360, '#ffd9a0', 0.35); sfx('thud', r.x, r.y, { impact: 500 }); if (rocks.includes(r)) damageRock(r, HEAVY.rock * might(), 'bow', q.vx, q.vy); }
}
const LODEST = { speed: 800, reach: 420 }; let lodeAt = []; // Wide Scoop: Lodestone
function lodePull(x, y, speed) { if (up('scoop+b') && speed >= LODEST.speed) lodeAt.push([x, y]); }
function lodeRun() { // once the rocks of this step have gone to ore
  if (!lodeAt.length) return; let n = 0; for (const [x, y] of lodeAt.splice(0)) for (const o of ores) if (!o.pulled && Math.hypot(wrapDelta(o.x - x, WORLD_W), wrapDelta(o.y - y, WORLD_H)) < LODEST.reach) { o.pulled = true; n++; }
  if (n) { sfx('lodePull'); blasts.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), age: 0, life: 0.3, R: LODEST.reach * 0.7, color: '255,206,110' }); }
}
const MAGNET = { reach: 900, speed: 420 }; // Wide Scoop: Magnet

// ---------- the shield ----------
const BREAK = { R: 280, rock: 160, foe: 60, rest: 10, stun: 1.6 }; // Thick Shield II: a shield that breaks goes off
function shieldStep(dt, alive) { // after everything that can hurt the ship in this step
  if (GEAR.burstT > 0) GEAR.burstT -= dt; const was = GEAR.shieldWas; GEAR.shieldWas = ship.shield; if (!up('thick+') || !alive || !(was > 0) || ship.shield > 0 || GEAR.burstT > 0) return;
  GEAR.burstT = BREAK.rest; ship.grace = Math.max(ship.grace, 1); const x = mod(ship.x, WORLD_W), y = mod(ship.y, WORLD_H); for (const e of enemies) if (e.kind === 'hound') { const dx = wrapDelta(e.x - x, WORLD_W), dy = wrapDelta(e.y - y, WORLD_H), d = Math.hypot(dx, dy) || 1; if (d < BREAK.R + e.r) { e.stun = Math.max(e.stun || 0, BREAK.stun); e.vx = dx / d * 520; e.vy = dy / d * 520; } }
  shockQueue.push({ x, y, maxRock: rockId, R: BREAK.R, rock: BREAK.rock, foe: BREAK.foe, by: 'shieldburst', color: '111,195,255' }); sfx('shieldBurst'); thump(x, y, 0.4, '150,210,255', 0.25); logEvent({ k: 'shieldburst' });
}
const CELLS2 = { speed: 600, k: 2 }, regenNow = speed => P.shieldRegen * (up('cells+') && speed >= CELLS2.speed ? CELLS2.k : 1); // Fast Cells II
const PRESS2 = 25; // Press II: shield for an ingot

// ---------- the beam ----------
// Pierce II goes through the armour of ordinary machines: it does the share of the beam that Pierce carries on, and does not stop there. Bosses, posts and Drums stop it as ever.
const THROUGH = { sentry: 1, courier: 1, burr: 1, threader: 1 };
const beamThrough = e => up('pierce+') > 0 && !!THROUGH[e.kind];
const CLOSE2 = 1.25, HOLD = 1.5, FOCUS2 = 1.12; // Close Work II: the beam, times this, while its end is gold. Overdrive: Held Heat, seconds. Focus II: the beam, times this
function odFade(dt) { if (up('over+a') && (GEAR.odHold = (GEAR.odHold || 0) - dt) > 0) return; ship.od = Math.max(0, (ship.od || 0) - dt * 2.5); }
const ironCut = () => up('focus+') ? 1 : IRON.gun; // Focus II cuts iron like any rock
const ARC = { from: 0.95, reach: 300, dmg: 120, rgb: '255,214,140' }; let arcs = []; const arcQueue = []; // Overdrive: Arc. arcs: still on screen
function arcFrom(r) { if (up('over+b') && r.size > 1 && (ship.od || 0) >= ARC.from) arcQueue.push({ x: r.x, y: r.y, id: rockId }); } // the beam at full strength has just broken this rock. Only queued: the beam is still going through its list
function arcRun() {
  for (const q of arcQueue.splice(0)) { let to = null, bd = ARC.reach; for (const r of rocks) { if (r.held || r.lode || r.id > q.id - 2) continue; const d = foeDist(r, q) - r.hitR; if (d < bd) { bd = d; to = r; } } // not its own two pieces
    if (!to) continue; arcs.push({ x: mod(q.x, WORLD_W), y: mod(q.y, WORLD_H), dx: wrapDelta(to.x - q.x, WORLD_W), dy: wrapDelta(to.y - q.y, WORLD_H), age: 0, life: 0.26, id: stepCount + to.id }); sfx('arc', to.x, to.y); to.temp = Math.min(1, (to.temp || 0) + 0.4); damageRock(to, ARC.dmg, 'gun', to.x - q.x, to.y - q.y); }
}
function drawArc(c, q, x, y) { // a bolt with kinks that thins out
  const f = 1 - q.age / q.life, n = 7, l = Math.hypot(q.dx, q.dy) || 1; c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y); for (let i = 1; i <= n; i++) { const u = i / n, o = i < n ? (hash(q.id, i, Math.floor(q.age * 50)) - 0.5) * 46 : 0; c.lineTo(x + q.dx * u - q.dy / l * o, y + q.dy * u + q.dx / l * o); }
  for (const [w, a, col] of [[13, 0.25, ARC.rgb], [5, 0.9, ARC.rgb], [2, 1, '255,255,246']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * f).toFixed(3) + ')'; c.lineWidth = w * (0.4 + 0.6 * f); c.stroke(); } glow(c, ARC.rgb, x + q.dx, y + q.dy, 90 * f, 0.8 * f); c.restore();
}

// ---------- the Blast: Long Fuse ----------
// The shell flies through rocks, for as long as the card says. The button once more, and it goes off where it is; at the first machine or at the end of its time it goes off by itself. The Blast is not changed.
const fuseShell = () => up('fuse') ? shots.find(s => s.kind === 'blast' && s.fuse && s.age >= 0.15 && s.age < s.life) || null : null;
function fuseNow() { const s = fuseShell(); if (!s) return false; logEvent({ k: 'fuse', t: +s.age.toFixed(2) }); s.age = s.life; return true; }
function fuseMark(c, s, x, y) { // round the shell: how far the Blast will reach, and the time it has left
  const u = clamp(1 - s.age / s.life, 0, 1), R = blastR(), q = 0.7 + 0.3 * Math.sin(simTime * 18); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(190,150,255,' + (0.5 * q).toFixed(3) + ')'; c.lineWidth = 2; c.setLineDash([16, 14]); c.lineDashOffset = -simTime * 60; c.beginPath(); c.arc(x, y, R, 0, 6.2832); c.stroke(); c.setLineDash([]);
  c.lineCap = 'butt'; for (const [w, a, col] of [[8, 0.3, '183,140,255'], [3, 1, '240,230,255']]) { c.strokeStyle = 'rgba(' + col + ',' + a + ')'; c.lineWidth = w; c.beginPath(); c.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + 6.2832 * u); c.stroke(); } c.restore();
}
function botFuse(s) { let n = 0; for (const r of rocks) if (foeDist(r, s) < blastR() * 0.85) n += r.size; return n >= 9 || s.age > s.life - 0.1; }

// ---------- the pickup weapons ----------
// Long Choke: the pellets of the Scatter fly further and go through rocks, each time with two thirds of their force. Never with Ring Shot.
const CHOKE = { through: [1, 1, 2, 2], keep: 2 / 3, was: 700 };
const chokeLong = () => up('choke') ? cv('choke') / CHOKE.was : 1, chokeRocks = () => up('choke') ? CHOKE.through[best(ranksOf('choke'))] : 0;
function pelletOn(s, r) { if (!(s.through > 0)) return false; s.through--; s.dmg *= CHOKE.keep; (s.past = s.past || []).push(r.id); return true; } // does this pellet fly on after rock r?
// Two Ends: the Lance fires out of the tail too, as wide as ahead. To rocks and ordinary machines the same; never on a boss (FORK_FOES), and never with Trident.
function fireBack(ox, oy, seen) { // returns what it broke
  const a = ship.a + Math.PI, ca = Math.cos(a), sa = Math.sin(a), x0 = ox + ca * 52, y0 = oy + sa * 52, len = wardStop(x0, y0, ca, sa, cv('ends'), LANCE_W), was = [BLOW.ca, BLOW.sa], hits = []; let n = 0;
  const on = (o, r) => { if (seen.has(o)) return false; const al = lineAlong(x0, y0, ca, sa, len, LANCE_W, o.x, o.y, r); if (al === null) return false; seen.add(o); if (al > 0 && al < len) hits.push({ x: x0 + ca * al, y: y0 + sa * al }); return true; };
  const list = rocks.filter(r => !r.lode && on(r, r.hitR)), foes = enemies.filter(e => FORK_FOES[e.kind] && e.state !== 'wait' && on(e, e.r)); BLOW.ca = ca; BLOW.sa = sa;
  n += pulverise(list, 'lance', ca, sa); for (const e of foes) if (enemies.includes(e) && damageEnemy(e, LANCE_DMG * might(), 'lance')) n++;
  lances.push({ x0, y0, x1: x0 + ca * len, y1: y0 + sa * len, age: 0, life: 0.38, hits, w: LANCE_W }); [BLOW.ca, BLOW.sa] = was; return n;
}
const endsReach = () => up('ends') && ship.alt.type === 'lance' && ship.alt.n > 0 ? cv('ends') + 26 : 0; // while such a Lance is on the button: how far it reaches behind, else 0
function backSight(c) {
  const L = endsReach(), q = ship.altWait > 0 ? 0.4 : 1; if (!L) return; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a + Math.PI); c.strokeStyle = 'rgba(255,120,215,' + 0.3 * q + ')'; c.lineWidth = 2; c.setLineDash([14, 12]); c.beginPath(); c.moveTo(60, 0); c.lineTo(L, 0); c.stroke(); c.setLineDash([]); c.strokeStyle = 'rgba(255,150,225,' + 0.45 * q + ')'; c.beginPath(); c.moveTo(L, -11); c.lineTo(L, 11); c.stroke(); c.restore();
}
// Fault Line: the rocks beside the line of a Lance crack and stay soft, as after Hot Rubble: fly through them. Never with Open Lane. Not powder, not what a Cairn holds.
const FAULT = { t: [3, 3, 4, 5], rgb: '255,170,225' };
function faultOpen(ox, oy, ca, sa, far = LANCE_LEN) { // after the shot itself. far: how far it got
  let n = 0; const t = FAULT.t[best(ranksOf('fault'))]; for (const r of rocks) { if (r.held || r.lode || r.material === 'volatile' || lineAlong(ox, oy, ca, sa, far, LANCE_W + cv('fault'), r.x, r.y, r.hitR) === null) continue; r.soft = Math.max(r.soft || 0, t); n++; }
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, d = rnd(Math.min(60, far), far), o = s * (LANCE_W + rnd(0, cv('fault'))); particles.push({ x: mod(ox + ca * d - sa * o, WORLD_W), y: mod(oy + sa * d + ca * o, WORLD_H), vx: -sa * s * rnd(30, 160), vy: ca * s * rnd(30, 160), age: 0, life: rnd(0.4, 0.9), color: i % 3 ? '#ffaae1' : '#fff1fa', size: rnd(3, 8), spin: rnd(-9, 9) }); }
  if (n) { sfx('fault'); showHint('fault'); } logEvent({ k: 'fault', n });
}
// Second Swing: where the charge of a Sledge ends, by itself or on something solid, its front strikes once more, all round the ship: what stood beside the wall, and what the ship would fly into. The same shot, so one part of a boss for all of it. Never with Long Haul.
let swings = []; // waiting for the next step: a charge can end inside the loop over the rocks
function swingLater(s) { if (up('swing') && s) swings.push({ shot: s, t: 0.06 }); }
function swingStep(dt) {
  if (!swings.length) return; if (game.state === 'dead') { swings = []; return; } const q = swings[0]; if ((q.t -= dt) > 0) return; swings.shift(); const ca = Math.cos(ship.a), sa = Math.sin(ship.a), R = cv('swing'); sfx('swing');
  const [n, kills] = shotWith(q.shot, () => shockFront(ca, sa, roundAt(ship.x, ship.y, R))); fronts.push({ x: ship.x, y: ship.y, a: ship.a, age: 0, life: 0.55, id: stepCount, round: R }); game.shake = Math.max(game.shake || 0, 0.4); logEvent({ k: 'swing', kills: n + kills });
}
const armToButton = t => { const i = ship.rack.findIndex(s => s.type === t); if (i < 0 || t === 'lance') return; const [s] = ship.rack.splice(i, 1); if (ship.alt2.n > 0) ship.rack.unshift(ship.alt2); ship.alt2 = s; slotFlash(1); }; // a card for a weapon puts it on the second button, or it would wait on the rack unseen

// ---------- once a step ----------
function deepReset() { GEAR.flip = flipStart(); GEAR.boom = false; GEAR.boomT = GEAR.pin = GEAR.burstT = GEAR.odHold = 0; GEAR.shieldWas = 0; skimHits.length = 0; arcs = []; swings = []; lodeAt = []; arcQueue.length = 0; }
function deepStep(dt) { // from armsStep, before the ship moves
  if (GEAR.pin > 0) GEAR.pin -= dt; swingStep(dt); for (let i = arcs.length - 1; i >= 0; i--) if ((arcs[i].age += dt) >= arcs[i].life) arcs.splice(i, 1);
}
