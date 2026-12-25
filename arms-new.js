// Thrust: the newer pickup weapons (Backdraft, and the Sledge with its shock front), the rules for what crushes a rock whole, and what the
// newer cards do to the beam, the Blast and the rams. The cards themselves are listed in cards-new.js.
// index.html calls in here at the places named in each comment.
'use strict';

// ---------- a rock and all its pieces, turned to ore at once ----------
// Never call it from inside a loop over the rocks: queue with crushLater, and step() runs crushRun once its own loop is done.
const crushQueue = [];
function pulverise(list, by, ca, sa) {
  let n = 0, first = rockId + 1;
  for (const r of list) if (rocks.includes(r) && damageRock(r, 1e6, by, ca, sa)) n++;
  for (let pass = 0; pass < 3; pass++) { const next = rockId + 1; for (const r of rocks.slice()) if (r.id >= first && !r.shed && !r.lode) damageRock(r, 1e6, by, ca, sa); first = next; } // the pieces, and their pieces
  return n;
}
function crushLater(r, by) { r.enc = null; r.doomed = true; crushQueue.push({ r, by }); }
function crushRun() {
  if (!crushQueue.length) return; const v = Math.hypot(ship.vx, ship.vy) || 1, ux = ship.vx / v, uy = ship.vy / v;
  for (const q of crushQueue.splice(0)) { const r = q.r, size = r.size; q.r.doomed = false;
    if (!pulverise([r], q.by, ux, uy)) continue;
    if (q.by === 'soft') { sfx('softBurst', r.x, r.y, { v: size / 2 }); burst(r.x, r.y, 14, 330, '#f4f1ea', 0.45); }
    else if (q.by === 'clean') { burst(r.x, r.y, 6 + 4 * size, 420, '#eaf2ff', 0.35); if (r.clean) sfx('cleanBreak', r.x, r.y, { v: 0.3 * size }); } // the halves of a Clean Break: on the spot without a sound of their own, or at the end of their flight with Heavy Bow
    else if (q.by === 'plough') { sfx('ploughGrit'); burst(mod(ship.x + ux * 34, WORLD_W), mod(ship.y + uy * 34, WORLD_H), 7, 300, '#cfc8ba', 0.35); }
    else { sfx('sledgeCrack', r.x, r.y, { v: size / 3 }); burst(r.x, r.y, 12 + 6 * size, 520, '#ffffff', 0.4); game.jolt = Math.max(game.jolt || 0, 0.05 * size); game.sledged = (game.sledged || 0) + 1; }
  }
}
// Called for every rock near the ship, before the ordinary contact. True if the ship has nothing more to do with it.
function armsRock(r, clear, speed) {
  if (r.doomed) return true;
  if (r.held || r.lode) { if (ship.sledge > 0 && clear < 6) sledgeStop(); return false; }
  if (ship.sledge > 0) { if (clear < 6) { crushLater(r, 'sledge'); return true; } return false; } // what the wall of air ahead has missed, see sledgeWall
  if (r.soft > 0 && clear < SOFT.reach && speed >= SOFT.speed) { crushLater(r, 'soft'); return true; } // Hot Rubble
  if (ploughs(r.size, speed) && clear < PLOUGH.reach && !(r.ramT > simTime - 1)) { crushLater(r, 'plough'); return true; }
  return false;
}

// ---------- the beam ----------
const SOFT = { reach: 60, speed: 300 }, SMOUL = { t: 0.6 }, CLOSE = { reach: 250, speed: 400 }, PLOUGH = { reach: 40 }; // what grows with a card's rarity is in rarity.js
const ploughs = (size, speed) => up('plough') > 0 && (size === 1 ? speed >= cv('plough') : size === 2 && up('plough+') > 0 && speed >= cv('plough') + PLOUGH2); // Plough II takes the medium rocks too
const beamCards = () => up('wide') + up('rubble') + up('smoul') + up('close') + up('headway');
const beamReach = v => P.beamRange + cv('headway') * Math.min(1000, v === undefined ? Math.hypot(ship.vx, ship.vy) : v);
const beamSheath = () => { const n = beamCards(); return n && !beam.weak ? (beamHue() + 60 + 35 * (n - 1)) % 360 : null; }; // the soft light round the core has a colour of its own once one of these cards is fitted
const closeNow = r => Math.hypot(ship.vx, ship.vy) >= CLOSE.speed && foeDist(r, ship) - r.hitR <= CLOSE.reach;
function oreFactor(r, by) { // Close Work: a rock cut close and fast pays half again as much
  if (!up('close')) return 1;
  if (by === 'gun') return (r.smoul > 0 ? r.smClose : closeNow(r)) ? cv('close') : 1;
  return by === 'soft' && Math.hypot(ship.vx, ship.vy) >= CLOSE.speed ? cv('close') : 1;
}
function beamTouched(r, ca, sa) { // after the laser has cut a rock and not broken it
  if (!up('smoul') || r.smoul > 0 || r.lode || r.hp >= cv('smoul') * r.maxHp) return;
  r.smoul = SMOUL.t; r.smx = ca; r.smy = sa; r.smClose = closeNow(r); sfx('smoulder', r.x, r.y, { v: r.size / 3 });
}
function armsRocks(dt) { // once a step: soft pieces harden, cracking rocks break
  let due = null;
  for (const r of rocks) {
    if (r.soft > 0) r.soft -= dt;
    if (r.smoul > 0) {
      if (Math.random() < 0.3) { const a = rnd(0, 6.283); particles.push({ x: r.x + Math.cos(a) * r.hitR * 0.8, y: r.y + Math.sin(a) * r.hitR * 0.8, vx: r.vx + Math.cos(a) * 45, vy: r.vy + Math.sin(a) * 45, age: 0, life: rnd(0.3, 0.6), color: '#6a6966', size: rnd(3, 6), spin: rnd(-6, 6) }); }
      if (r.smoul <= dt) (due = due || []).push(r); else r.smoul -= dt; // it keeps a little on the clock, so that oreFactor knows
    }
  }
  if (due) for (const r of due) { sfx('smoulBreak', r.x, r.y, { v: r.size / 3 }); destroyRock(r, 'gun', r.smx, r.smy); }
}
const rockSeam = r => r.smoul > 0 ? -(0.25 + 0.75 * (1 - r.smoul / SMOUL.t)) : r.soft > 0 ? (0.3 + 0.7 * Math.min(1, r.soft / Math.max(2, cv('rubble')))) * (0.78 + 0.22 * Math.sin(simTime * 15)) : 0; // for the rock shader: white seams, or dark cracks below nought

function hueTurn(rgb, deg) { // 'r,g,b' turned round the colour wheel
  const [r, g, b] = rgb.split(',').map(Number), t = deg * Math.PI / 180, c = Math.cos(t), k = (1 - c) / 3, q = 0.57735 * Math.sin(t), f = v => clamp(Math.round(v), 0, 255);
  return f(r * (c + k) + g * (k - q) + b * (k + q)) + ',' + f(r * (k + q) + g * (c + k) + b * (k - q)) + ',' + f(r * (k - q) + g * (k + q) + b * (c + k));
}
function beamDress(c) { // drawn under the beam itself, whichever look is chosen
  const sh = beamSheath(); if (sh === null) return;
  const len = Math.hypot(beam.x1 - beam.x0, beam.y1 - beam.y0), od = ship.od || 0, n = beamCards(), rgb = hueTurn('255,130,40', sh), br = 1 + 0.05 * Math.sin(simTime * 19); if (len < 4) return;
  c.save(); c.translate(beam.x0, beam.y0); c.rotate(ship.a); c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt';
  const fade = (col, a) => { const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(' + col + ',' + a.toFixed(3) + ')'); g.addColorStop(0.8, 'rgba(' + col + ',' + (a * 0.85).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + col + ',' + (beam.hit && !up('pierce') ? a * 0.8 : 0).toFixed(3) + ')'); return g; };
  const run = Math.min(110, len * 0.6), bar = (w, a) => { c.fillStyle = fade(rgb, a); c.beginPath(); c.moveTo(0, -3); c.bezierCurveTo(run * 0.35, -w * 0.35, run * 0.5, -w / 2, run, -w / 2); c.lineTo(len, -w / 2); c.lineTo(len, w / 2); c.lineTo(run, w / 2); c.bezierCurveTo(run * 0.5, w / 2, run * 0.35, w * 0.35, 0, 3); c.fill(); }, w0 = (15 + 2.5 * n + 14 * od) * br, WIDE = cv('wide');
  for (let i = 0; i < 7; i++) bar(w0 * (2.1 - 0.24 * i), (0.035 + 0.022 * i) * (1 + 0.45 * od)); // many thin layers, so that it falls off softly and shows no steps
  if (up('wide')) { // Wide Cut: a flat ribbon with two bright edges
    const fl = Math.min(130, len * 0.6); c.fillStyle = fade(rgb, 0.09); c.beginPath(); c.moveTo(0, -4); c.bezierCurveTo(fl * 0.4, -5, fl * 0.5, -WIDE, fl, -WIDE); c.lineTo(len, -WIDE); c.lineTo(len, WIDE); c.lineTo(fl, WIDE); c.bezierCurveTo(fl * 0.5, WIDE, fl * 0.4, 5, 0, 4); c.fill(); // it leaves the nose narrow and opens out
    c.strokeStyle = fade(hueTurn('255,190,130', sh), 0.75); c.lineWidth = 2;
    c.beginPath(); for (const s of [-1, 1]) { c.moveTo(4, 4 * s); c.bezierCurveTo(fl * 0.4, 5 * s, fl * 0.5, WIDE * s, fl, WIDE * s); c.lineTo(len, WIDE * s); } c.stroke();
    if (beam.hit) { const hx = (beam.hx - beam.x0) * Math.cos(ship.a) + (beam.hy - beam.y0) * Math.sin(ship.a); c.strokeStyle = 'rgba(255,244,225,0.8)'; c.lineWidth = 4; c.beginPath(); c.moveTo(hx, -WIDE * 0.85); c.lineTo(hx + 5, 0); c.lineTo(hx, WIDE * 0.85); c.stroke(); } // the cut is a slot
  }
  if (up('headway')) { // Headway: long streaks that stretch with speed
    const sp = Math.hypot(ship.vx, ship.vy), l = 40 + 0.16 * sp, gap = l + 90; c.strokeStyle = fade('255,250,238', 0.5); c.lineWidth = 1.6; c.setLineDash([l, gap - l]);
    for (const y of [-7.5, 7.5]) { c.lineDashOffset = -((simTime * (700 + sp) + (y > 0 ? gap / 2 : 0)) % gap); c.beginPath(); c.moveTo(20, y); c.lineTo(len, y); c.stroke(); }
    c.setLineDash([]);
  }
  c.restore();
}
function beamTip(c) { // Close Work: gold at the end of the beam while both conditions are met
  if (!up('close') || !beam.hit || beam.weak || !beam.gold) return;
  c.save(); c.globalCompositeOperation = 'lighter'; const q = 0.85 + 0.15 * Math.sin(simTime * 40);
  glow(c, '255,190,30', beam.hx, beam.hy, 170 * q, 0.95); glow(c, '255,225,120', beam.hx, beam.hy, 80 * q, 1);
  c.strokeStyle = 'rgba(255,214,90,0.95)'; c.lineWidth = 3; c.beginPath(); c.arc(beam.hx, beam.hy, 25 * q, 0, 6.2832); c.stroke(); c.restore();
}

// ---------- the Blast ----------
const UNDER = { push: 400 }, PRESS = { least: 4, life: 15 };
const underIn = m => foeDist(m, ship) < blastR();
function undertow(m) { // Undertow: inside the Blast when it falls in, the ship rides it out
  if (!up('under') || game.state === 'dead' || !underIn(m)) return;
  ship.vx += Math.cos(ship.a) * UNDER.push; ship.vy += Math.sin(ship.a) * UNDER.push;
  feedShield(cv('under'), 'under'); ship.shieldFlash = 0.4; game.barFlash = 'shield'; game.barFlashT = 0.6; ship.surge = 0.45;
  foeSay(tr('say.gain', { n: Math.round(cv('under')) }), COL.shield); sfx('undertow'); logEvent({ k: 'undertow', speed: Math.round(Math.hypot(ship.vx, ship.vy)) });
}
function pressOre(x, y) { // Press: the loose ore inside becomes one ingot
  if (!up('press')) return;
  const got = ores.filter(o => !o.pulled && !o.ingot && Math.hypot(wrapDelta(o.x - x, WORLD_W), wrapDelta(o.y - y, WORLD_H)) < blastR()); if (got.length < PRESS.least) return;
  let sum = 0, best = got[0], px = 0, py = 0; for (const o of got) { sum += o.value; if (o.value > best.value) best = o; px += wrapDelta(o.x - x, WORLD_W); py += wrapDelta(o.y - y, WORLD_H); }
  const set = new Set(got); ores = ores.filter(o => !set.has(o));
  px = mod(x + px / got.length * 0.4, WORLD_W); py = mod(y + py / got.length * 0.4, WORLD_H);
  ores.push({ x: px, y: py, vx: 0, vy: 0, age: 0, life: PRESS.life, value: Math.round(sum * cv('press')), color: best.color, pulled: false, ph: rnd(0, 6.283), ingot: got.length, a: rnd(0, 6.283) });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; particles.push({ x: px + Math.cos(a) * 60, y: py + Math.sin(a) * 60, vx: -Math.cos(a) * 170, vy: -Math.sin(a) * 170, age: 0, life: 0.35, color: best.color, size: 5, spin: 8 }); }
  sfx('press', px, py); logEvent({ k: 'press', n: got.length, value: Math.round(sum * cv('press')) });
}
function drawIngot(c, o, x, y) { // one faceted lump, as big as it is worth
  const z = clamp(11 + Math.sqrt(o.value) * 1.9, 14, 36), left = o.life - o.age, blink = left < 3 && !o.pulled ? 0.4 + 0.6 * Math.abs(Math.sin(o.age * 8)) : 1, a = o.a + o.age * 0.5;
  const rgb = [1, 3, 5].map(i => parseInt(o.color.slice(i, i + 2), 16)), shade = k => 'rgb(' + rgb.map(v => clamp(Math.round(v * k + (k > 1 ? 60 * (k - 1) : 0)), 0, 255)).join(',') + ')';
  c.save(); c.translate(x, y); c.globalAlpha = blink; c.globalCompositeOperation = 'lighter'; glow(c, rgb.join(','), 0, 0, z * 4.2, 0.36 + 0.08 * Math.sin(simTime * 5)); c.globalCompositeOperation = 'source-over';
  const n = 7, P0 = [], P1 = []; for (let i = 0; i < n; i++) { const t = a + i / n * 6.2832, k = 0.86 + 0.24 * hash(o.ingot, i, 4); P0.push([Math.cos(t) * z * k, Math.sin(t) * z * k * 0.86]); P1.push([Math.cos(t) * z * 0.52 - z * 0.08, Math.sin(t) * z * 0.45 - z * 0.1]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, mx = (P0[i][0] + P0[j][0]) / 2, my = (P0[i][1] + P0[j][1]) / 2, l = Math.hypot(mx, my) || 1, k = 0.52 + 0.58 * clamp((-0.68 * mx - 0.73 * my) / l, -0.55, 1); // lit from the upper left, like the rocks
    c.fillStyle = shade(k); c.beginPath(); c.moveTo(P0[i][0], P0[i][1]); c.lineTo(P0[j][0], P0[j][1]); c.lineTo(P1[j][0], P1[j][1]); c.lineTo(P1[i][0], P1[i][1]); c.closePath(); c.fill(); }
  c.fillStyle = shade(1.12); c.beginPath(); P1.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.2; c.stroke(); c.restore();
}

// ---------- rams ----------
const HINGE = { rate: Math.PI, speed: 500 }, SLIDE = { speed: 400, off: 35 * Math.PI / 180, hold: 0.5 };
const ramCost = full => (full === undefined ? 6 : full) * (1 - chainEase()); // what a ram that kills costs, 6 for an enemy
function hingeOn(speed) { // Hinge: a fast ram has just broken something
  if (!up('hinge') || speed < HINGE.speed || ship.sledge > 0) return;
  if (!(GEAR.hinge > 0)) sfx('hinge'); GEAR.hinge = cv('hinge') / HINGE.rate;
}
// Clean Break: a rock broken by a ram at this speed or more leaves only ore. `rel` is the speed against the rock, not only the part straight into it.
// Not powder (it bursts as always), not a rock a Cairn holds, not the Mother Lode. A powder piece out of a plain rock stays whole too, or it would
// burst under the ship. With Heavy Bow the halves fly on as they do without the card, and go to ore when they arrive: see gearRocks in cards-new.js.
// The rock itself counts as broken by 'ram', its pieces by 'clean', so that a recording can tell them apart.
const CLEAN = { keep: 2 }; // from this rarity a clean break costs no speed
const cleanAt = speed => up('clean') > 0 && speed + ramEase() >= cv('clean');
const cleanRam = (r, rel) => cleanAt(rel) && r.material !== 'volatile' && !r.held && !r.lode;
const cleanKeep = () => up('clean') > 0 && best(ranksOf('clean')) >= CLEAN.keep;
function cleanBreak(r, first) { // the rock is gone, its halves are the rocks from number `first` on. Called inside the loop over the rocks: it only queues
  if (r.size < 2) return; // a small rock leaves nothing anyway
  const v = Math.hypot(ship.vx, ship.vy) || 1, a = Math.atan2(ship.vy, ship.vx), x = mod(r.x, WORLD_W), y = mod(r.y, WORLD_H);
  for (const q of rocks) if (q.id >= first && q.material !== 'volatile') { if (q.thrown > 0) q.clean = true; else crushLater(q, 'clean'); }
  for (let i = 0; i < 9 + 5 * r.size; i++) { const w = a + (i % 2 ? 1 : -1) * rnd(0.18, 0.75), s = v * rnd(0.5, 1.15); particles.push({ x: x + rnd(-0.5, 0.5) * r.hitR, y: y + rnd(-0.5, 0.5) * r.hitR, vx: Math.cos(w) * s, vy: Math.sin(w) * s, age: 0, life: rnd(0.2, 0.5), color: i % 3 ? '#f2f7ff' : '#9fd0ff', size: rnd(3, 8), spin: rnd(-14, 14) }); } // the rock goes to both sides of the ship like water off a bow
  blasts.push({ x, y, age: 0, life: 0.24, R: r.hitR * 1.7, color: '225,238,255' }); sfx('cleanBreak', x, y, { v: r.size / 3 }); game.shake = Math.max(game.shake || 0, 0.04 * r.size); // not the jolt: that one is red and means a hit taken
}
// On a Roll: after two rams in a row (one in gold) every further one costs only a share of its price, as long as the next comes within cv('roll') seconds.
// It is never nothing: with the shield down the rest of the price goes to the hull, as for any ram. What counts is a
// rock broken by the hull and the ordinary machines (SHOCK_KILL, the same list as for the Sledge); bosses, Drums, posts and Vaults cost and count
// as without the card. What costs otherwise costs the same: bounces, bites, bolts, spines. A bounce ends the roll at once.
// It makes the shield wait before it recharges, as any ram does.
const ROLL = { gold: 1, usual: 2, share: [0.5, 0.4, 0.3, 0.2], rgb: '255,186,120' }; // gold, usual: rams at the full price before the cheap ones, with a legendary card and with any other. share: what a cheap one costs, by rarity
const rollNeed = () => best(ranksOf('roll')) >= 3 ? ROLL.gold : ROLL.usual;
const rollFree = () => up('roll') > 0 && GEAR.roll >= rollNeed();
const rollShare = () => rollFree() ? ROLL.share[best(ranksOf('roll'))] : 1; // On a Roll: how much of its price the next ram costs
function ramFree() { if (GEAR.pin > 0 && up('pinball')) { pinUsed(); return true; } if (!(GEAR.brake > 0)) return false; brakeUsed(); return true; } // the one free ram after a bounce with Pinball, or after an epic Handbrake, which is used up by asking
// What a ram costs after every card that makes it cheaper. price: without any card. ease: noseEase
function rollCost(price, ease) {
  if (ramFree()) { ledRam(price, [['freeram', 0]], 0); return 0; }
  const list = [['ballast', 1 - chainEase()], ['spear+', ease], ['roll', rollShare()]], cost = price * list[0][1] * list[1][1] * list[2][1]; ledRam(price, list, cost); return cost;
}
function ramPay(cost) { const c = cost === undefined ? rollCost(6, noseEase()) : ramFree() ? 0 : cost * rollShare() * noseEase(); if (c > 0) hurtShip(c, 'ram:machine'); else ship.regenWait = shieldDelay(); } // an ordinary machine has been rammed. A boss takes hurtShip(ramCost()) itself
function rollHit(on) { // a ram has just broken something that counts, and has been paid for or not
  if (!up('roll') || ship.sledge > 0) return; const was = rollFree();
  GEAR.roll++; GEAR.rollT = cv('roll');
  if (was) { const v = Math.atan2(ship.vy, ship.vx); for (let i = 0; i < 10; i++) { const w = v + Math.PI + rnd(-0.9, 0.9), s = rnd(120, 420); particles.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: ship.vx * 0.7 + Math.cos(w) * s, vy: ship.vy * 0.7 + Math.sin(w) * s, age: 0, life: rnd(0.2, 0.45), color: i % 2 ? '#ffba78' : '#fff0dc', size: rnd(2.5, 6), spin: 9 }); } }
  if (rollFree() && !was) { sfx('rollOn'); foeSay(tr('say.cheap', { n: Math.round(100 * rollShare()) }), '#ffc890'); particles[particles.length - 1].y = mod(ship.y - 62, WORLD_H); } else sfx('rollUp', null, null, { n: Math.min(9, GEAR.roll) }); // the line sits above the ring, clear of the ore figures
  logEvent({ k: 'roll', by: GEAR.braked === simTime ? 'free' : was ? 'cheap' : 'paid', n: GEAR.roll, on });
}
function rollEnd(by) { if (!(GEAR.roll > 0)) return; if (rollFree()) sfx('rollOff'); logEvent({ k: 'rollend', by, n: GEAR.roll }); GEAR.roll = 0; GEAR.rollT = 0; }
function rollRing(c) { // with the ship: two halves of a ring that turns. One is lit after the first ram, both once rams are cheap; they shrink with the time left for the next one
  if (!(GEAR.roll > 0) || !up('roll')) return;
  const on = rollFree(), left = clamp(GEAR.rollT / cv('roll'), 0, 1), n = on ? 2 : 1, a0 = simTime * (on ? 7 : 2.5) - ship.a, R = 52; c.save(); c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const s = a0 + i * Math.PI, e = s + 0.12 + 2.6 * left;
    for (const [w, a, col] of on ? [[13, 0.22, ROLL.rgb], [5, 1, ROLL.rgb], [1.8, 1, '255,250,240']] : [[4, 0.7, ROLL.rgb]]) { c.strokeStyle = 'rgba(' + col + ',' + a + ')'; c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, s, e); c.stroke(); }
    if (on) glow(c, ROLL.rgb, Math.cos(e) * R, Math.sin(e) * R, 44, 0.9); } // its leading end is the brightest
  c.restore();
}
// How much a ram takes off a rock: `impact` is the speed straight into it, (nx, ny) points from the rock to the ship. index.html asks here for every contact.
function ramDmg(r, impact, nx, ny) {
  const noseOn = Math.cos(ship.a) * -nx + Math.sin(ship.a) * -ny > 0.906, hard = impact + ramEase(); // within 25 degrees
  return r.held && hard >= 500 ? r.hp : P.ramK * might() * hard / 100 * (r.size === 3 ? P.ramLarge / 100 : 1) * (noseOn ? noseForce() : 1) * pinForce() * (r.material === 'iron' ? IRON.ram : 1) * (r.burn > 0 ? 3 : 1);
}
// Sideswipe: sliding, that is SWIPE.speed or more with the nose SWIPE.off or more off the flight, the half of the ship that goes ahead reaches further.
// It is an ordinary ram, only from further away: the same force, the same price, the same words for Clean Break, On a Roll and the rest. It strikes
// only what that ram breaks outright, so it never bounces the ship off something it would have missed, and only while the shield can pay, so it never
// costs hull. Left to the hull itself: powder, what a Cairn holds, the Mother Lode, the pieces of a rock just rammed, a Breaker's large rocks, bosses,
// Drums, posts, Vaults, Threaders and Limpets. From epic on no ram in a slide costs speed, whether by the edge or by the hull.
const SWIPE = { speed: 500, off: Math.PI / 3, keep: 2, rgb: '255,238,120' }; // keep: the rarity from which no speed is lost
const slide = { on: false, w: 0, ux: 1, uy: 0, show: 0 }; // as it is in this step. w: how much further the edge reaches. show: how far it is drawn out, 0 to 1
let cuts = []; // strokes still on screen: { x, y, a, L, age, life }
const freeNow = () => GEAR.brake > 0 || (GEAR.pin > 0 && up('pinball') > 0), swipePays = (cost, rock) => freeNow() || ship.shield >= cost * rollShare() || (!!rock && laneFree(rock)); // rock: it is one, and in an Open Lane it costs nothing
function slideStep(dt, alive, speed) { // once a step, when the ship has moved and before it meets the rocks
  const a = Math.atan2(ship.vy, ship.vx), was = slide.on; for (let i = cuts.length - 1; i >= 0; i--) if ((cuts[i].age += dt) >= cuts[i].life) cuts.splice(i, 1);
  slide.on = up('swipe') > 0 && alive && !(ship.sledge > 0) && speed >= SWIPE.speed && Math.abs(wrapAngle(ship.a - a)) >= SWIPE.off - 1e-6 && swipePays(ramCost(P.ramKillCost), {}); slide.w = slide.on ? cv('swipe') : 0; slide.ux = Math.cos(a); slide.uy = Math.sin(a);
  slide.show = clamp(slide.show + (slide.on ? dt / 0.08 : -dt / 0.14), 0, 1); if (slide.on && !was) sfx('swipeOut');
}
const slideKeep = (nx, ny) => slide.on && best(ranksOf('swipe')) >= SWIPE.keep && nx * slide.ux + ny * slide.uy < 0; // (nx, ny): from what is hit to the ship
function swipeRock(r, clear, dx, dy, dist) { // is this rock, not touched by the hull, broken by the edge now? dx, dy: from it to the ship
  if (!slide.on || clear < 0 || clear >= slide.w || r.held || r.lode || r.material === 'volatile' || r.ramT > simTime - 1 || dx * slide.ux + dy * slide.uy >= 0) return false;
  if (ploughs(r.size, Math.hypot(ship.vx, ship.vy))) { crushLater(r, 'plough'); return false; } // fast enough for Plough: small rocks are free, as far out as the edge reaches
  const nx = dx / dist, ny = dy / dist, impact = -((ship.vx - r.vx) * nx + (ship.vy - r.vy) * ny);
  return impact > 40 && ramDmg(r, impact, nx, ny) >= r.hp && swipePays(ramCost(P.ramKillCost * r.size), r);
}
function swipeCut(x, y, r, what) { // the edge has gone through something
  const a = Math.atan2(slide.uy, slide.ux), v = Math.hypot(ship.vx, ship.vy); cuts.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), a, L: r * 1.5 + 34, age: 0, life: 0.26 }); sfx('swipe', x, y, { v: clamp(0.55 + r / 130, 0.6, 1) }); logEvent({ k: 'swipe', by: what });
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, w = a + s * rnd(0.9, 1.5), k = v * rnd(0.25, 0.7); particles.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), vx: ship.vx * 0.5 + Math.cos(w) * k, vy: ship.vy * 0.5 + Math.sin(w) * k, age: 0, life: rnd(0.18, 0.4), color: i % 3 ? '#ffee78' : '#ffffff', size: rnd(3, 7), spin: rnd(-14, 14) }); }
}
// The ordinary machines, as their own step lets the hull ram them: [speed it takes, whether only the ship's own speed counts, what is left of the ship's, no price]. null: not from here, or not now
const SWIPE_FOES = {
  hound: e => [e.lead ? LEADER.ram : P.houndRam, true, 1], anchor: () => [300, true, 1], magpie: () => [0, false, 1, true],
  pike: e => e.state === 'dash' || e.state === 'stuck' ? null : [260, false, 1], burr: e => e.fold > 0 ? [300, false, 0.95, true] : null,
  sentry: (e, dx, dy) => e.state !== 'vent' && Math.abs(wrapAngle(Math.atan2(dy, dx) - e.a)) < rad(45) ? null : [220, false, 0.92],
  courier: (e, dx, dy, d) => Math.abs(dx * e.ux + dy * e.uy) < 0.72 * d ? [300, false, 0.92] : null,
  harker: e => e.shut <= 0 ? [HARK.ram, false, 0.95] : null, stiller: () => [STILL.ram, false, 0.95],
};
function swipeFoes() { // before the machines take their own step
  if (!slide.on) return;
  for (const e of enemies.slice()) { const f = SWIPE_FOES[e.kind]; if (!f || e.state === 'wait') continue;
    const dx = wrapDelta(ship.x - e.x, WORLD_W), dy = wrapDelta(ship.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1e-6, clear = d - e.r - SHIP_R; if (clear < 0 || clear >= slide.w || dx * slide.ux + dy * slide.uy >= 0) continue;
    const q = f(e, dx, dy, d); if (!q || -((ship.vx - (q[1] ? 0 : e.vx)) * dx + (ship.vy - (q[1] ? 0 : e.vy)) * dy) / d + ramEase() < q[0] || !(q[3] || swipePays(ramCost()))) continue;
    const x = e.x, y = e.y, r = e.r, kind = e.kind; if (!q[3]) ramPay(); killEnemy(e, 'ram'); swipeCut(x, y, r, kind); if (!slideKeep(dx, dy)) { ship.vx *= q[2]; ship.vy *= q[2]; } }
}
function slideEdge(c, off) { // with the ship, along its own axis: a sickle on the side that goes ahead, its rim exactly as far out as it strikes
  const u = slide.show, R = SHIP_R + (slide.w || cv('swipe')) * (0.35 + 0.65 * u), h = 1.45, x0 = -R * 0.42, r1 = Math.hypot(R * Math.cos(h) - x0, R * Math.sin(h)), b = Math.atan2(R * Math.sin(h), R * Math.cos(h) - x0);
  const blade = () => { c.beginPath(); c.arc(0, 0, R, -h, h); c.arc(x0, 0, r1, b, -b, true); c.closePath(); }; c.save(); c.rotate(off);
  c.fillStyle = 'rgba(' + SWIPE.rgb + ',' + (0.3 * u).toFixed(3) + ')'; blade(); c.fill(); c.lineCap = 'round';
  for (const [w, a, col] of [[11, 0.22, SWIPE.rgb], [4, 0.95, SWIPE.rgb], [1.6, 1, '255,255,250']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * u).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, -h, h); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,250,' + (0.8 * u).toFixed(3) + ')'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { const p = ((simTime * 2.6 + i / 3) % 1) * 2 - 1, w = p * h * 0.94; c.moveTo(Math.cos(w) * (R - 2), Math.sin(w) * (R - 2)); c.lineTo(Math.cos(w) * (R - 15), Math.sin(w) * (R - 15)); } c.stroke(); // glints that run along it
  c.restore();
}
function drawCut(c, q, x, y) { // one stroke through what was struck, across the flight: thick in the middle, a point at both ends
  const u = q.age / q.life, f = 1 - u, L = q.L * Math.min(1, 0.45 + q.age / 0.05), T = 15 * f; c.save(); c.translate(x, y); c.rotate(q.a); c.globalCompositeOperation = 'lighter';
  for (const [t, k, a, col] of [[T * 2.3, 1, 0.35, SWIPE.rgb], [T, 1, 0.95, SWIPE.rgb], [T * 0.45, 0.9, 1, '255,255,250']]) { c.fillStyle = 'rgba(' + col + ',' + (a * f).toFixed(3) + ')'; c.beginPath(); c.moveTo(-0.35 * L, -L * k); c.quadraticCurveTo(0.35 * L + t, 0, -0.35 * L, L * k); c.quadraticCurveTo(0.35 * L - t, 0, -0.35 * L, -L * k); c.fill(); }
  c.restore();
}
const hingeLeft = () => { let s = 0; for (const q of GEAR.bent) if (q[0] > simTime - 1) s += q[1]; return Math.max(0, cv('hinge') - s); }; // never more than the card's figure in any one second
function hingeStep(dt) {
  while (GEAR.bent.length && GEAR.bent[0][0] <= simTime - 1) GEAR.bent.shift();
  if (!(GEAR.hinge > 0)) return; GEAR.hinge -= dt;
  const off = wrapAngle(ship.a - Math.atan2(ship.vy, ship.vx)), t = clamp(off, -HINGE.rate * dt, HINGE.rate * dt), k = Math.min(Math.abs(t), hingeLeft()); if (k <= 0) return;
  const w = k * Math.sign(t), c = Math.cos(w), s = Math.sin(w), vx = ship.vx; ship.vx = vx * c - ship.vy * s; ship.vy = vx * s + ship.vy * c; GEAR.bent.push([simTime, k]);
}
function broadside(dt, speed) { // Broadside: how much wider the scoop is right now
  if (!up('broad')) { GEAR.slide = 0; return 1; }
  if (speed >= SLIDE.speed && Math.abs(wrapAngle(ship.a - Math.atan2(ship.vy, ship.vx))) >= SLIDE.off) GEAR.slide = SLIDE.hold; else GEAR.slide = Math.max(0, GEAR.slide - dt);
  return GEAR.slide > 0 ? cv('broad') : 1;
}

// ---------- pickup weapons: what drops ----------
const ARM_FROM = { backdraft: 7, sledge: 13 }; // the first wave each of them drops in
const armOpen = t => !ARM_FROM[t] || LAB || game.wave >= ARM_FROM[t];
function dropTable(name) { // before its first wave a weapon's weight goes to Lance and Scatter, half each, so the share of weapons never changes
  const w = Object.assign({}, DROPS[name]);
  for (const t in ARM_FROM) if (!armOpen(t)) { w.lance += w[t] / 2; w.scatter += w[t] / 2; delete w[t]; }
  if (LAB) for (const t in ARM_FROM) if (w[t]) w[t] *= 3; // the lab shows the new ones
  if (!LAB) for (const t of ['lance', 'scatter', 'backdraft', 'sledge']) if (w[t]) w[t] *= ARMS_MORE[actIdx()]; // more of the drops are weapons early in a run
  return w;
}
function labStock() { // the lab fills an empty button at the start of every wave, with a new weapon that is not carried yet
  if (!LAB || game.title) return;
  for (const i of [0, 1]) if (slotOf(i).n <= 0) { const t = Object.keys(ARM_FROM).find(k => !(slotOf(1 - i).n > 0 && slotOf(1 - i).type === k)); slotSet(i, t, SLOT[t]); showHint(t); }
}
const ARMS = { lance: (ca, sa, shot) => shotWith(shot || shotNew(), () => fireLance(ca, sa)), scatter: (ca, sa, shot) => shotWith(shot || shotNew(), () => fireScatter(ca, sa)), backdraft: (ca, sa, shot) => shotWith(shot || shotNew(), () => fireBackdraft(ca, sa)), sledge: (ca, sa, shot) => shotWith(shot || shotNew(), () => fireSledge(ca, sa)) }; // see SHOT. shot: given when this goes off as part of a shot that was fired before, see Parting Shot
function armourStops(e, ux, uy) { // the rules for pellets, for a flame that comes along (ux, uy)
  const F = FOES[e.kind], face = Math.atan2(-uy, -ux);
  if (e.kind === 'sentry') return e.state !== 'vent' && Math.abs(wrapAngle(face - e.a)) < rad(45);
  if (e.kind === 'anchor' || e.kind === 'courier') return true;
  if (e.kind === 'kiln') return !(e.phase === 'open' && Math.abs(wrapAngle(face - e.a - e.vents[e.open].a)) < ventHalf(e) + 0.15);
  return !!(F && F.pellet && F.pellet(e, { x: mod(e.x - ux * e.r, WORLD_W), y: mod(e.y - uy * e.r, WORLD_H), vx: ux * 1200, vy: uy * 1200 }));
}

// ---------- one shot, one part ----------
// A Lance, Scatter, Backdraft or Sledge shot breaks at most one part of a boss (a port, a seam, a shell, an engine or a cell, a plate); what is
// left of its damage does not carry to the next. Of a boss with a single hull (the Scrambler) it takes at most SHOT.share of the full hull.
// The second shot of a Parting Shot is the same shot as the first, so both together have one part. So is the flame that Slow Burn leaves on the engine.
// All pellets of a Scatter are one shot, and so are the front of a Sledge and the charge behind it, up to the ram that ends it (a quarter of a second longer, so that the bounce does not count as a new ram).
// The Blast is no such shot: it never sets SHOT.now, and shotOf() says null for it. Neither do the laser and an ordinary ram.
const SHOT = { share: 0.25, now: null, charge: null, end: -9 }; // charge: the Sledge shot the ship is flying, end: when that flight stopped
const shotNew = () => ({ broke: new Set(), took: new Map() });
function shotWith(s, f) { const was = SHOT.now; SHOT.now = s; try { return f(); } finally { SHOT.now = was; } }
const shotPart = () => SHOT.now && SHOT.now.k || 1; // how much of the whole shot this hit is worth, for a boss that counts in shares: less for the flame of Slow Burn
const shotOf = by => by === 'blast' ? null : SHOT.now || (by === 'ram' && SHOT.charge && (ship.sledge > 0 || simTime - SHOT.end < 0.25) ? SHOT.charge : null);
const shotDone = (e, by) => { const s = shotOf(by); return !!s && s.broke.has(e); }; // this shot has had its part of e
function shotBroke(e, by) { const s = shotOf(by); if (s) s.broke.add(e); } // called wherever a part of a boss goes
function shotShare(e, dmg, by) { const s = shotOf(by); if (!s) return dmg; const had = s.took.get(e) || 0, d = Math.min(dmg, Math.max(0, SHOT.share * e.max - had)); s.took.set(e, had + d); return d; }

// ---------- Trident: the Lance fires two forks beside the middle shot ----------
// The middle shot is the plain Lance (fireLance in index.html) and is not changed. The forks do the same to rocks and ordinary machines, along
// two shorter lines. One shot hits each thing once, however many lines cross it: `seen` is what the middle has had already. They belong to the
// same shot (SHOT.now), and on a boss only the middle counts: FORK_FOES names what a fork touches, so a new boss is safe without doing anything.
const FORK = { angle: 18 * Math.PI / 180, half: 45, steady: 2, wide: 3 }; // steady, wide: the rarity from which there is no recoil, and from which the forks are as wide as the middle
const forkRank = () => up('trident') ? best(ranksOf('trident')) : -1;
const forkHalf = () => forkRank() >= FORK.wide ? LANCE_W : FORK.half;
const lanceKick = () => up('ends') || forkRank() >= FORK.steady || laneRank() >= LANE.steady ? 0 : 170;
// The nearest of a target's wrapped places on a line from (ox, oy): how far along it is, or null. A shot can be longer than half the world is high.
function lineAlong(ox, oy, ca, sa, len, half, x, y, r) {
  const bx = wrapDelta(x - ox, WORLD_W), by = wrapDelta(y - oy, WORLD_H);
  for (const wx of [0, -WORLD_W, WORLD_W]) for (const wy of [0, -WORLD_H, WORLD_H]) { const dx = bx + wx, dy = by + wy, al = dx * ca + dy * sa; if (al > -r && al < len + r && Math.abs(dx * sa - dy * ca) < r + half) return al; }
  return null;
}
function fireForks(ox, oy, seen) { // returns [rocks, machines] they broke
  const most = cv('trident'), half = forkHalf(), a0 = ship.a, was = [BLOW.ca, BLOW.sa]; let n = 0, kills = 0;
  const lines = [-1, 1].map(s => { const ca = Math.cos(a0 + s * FORK.angle), sa = Math.sin(a0 + s * FORK.angle); return { ca, sa, len: wardStop(ox, oy, ca, sa, most, half), hits: [], rocks: [], foes: [] }; });
  for (const q of lines) { // first what each fork will hit, then the hits: a broken rock leaves pieces that are not the other fork's business
    const take = (o, r, list) => { if (seen.has(o)) return; const al = lineAlong(ox, oy, q.ca, q.sa, q.len, half, o.x, o.y, r); if (al === null) return; seen.add(o); list.push(o); if (al > 0 && al < q.len) q.hits.push({ x: ox + q.ca * al, y: oy + q.sa * al }); };
    for (const r of rocks) if (!r.lode) take(r, r.hitR, q.rocks);
    for (const e of enemies) if (FORK_FOES[e.kind] && e.state !== 'wait') take(e, e.r, q.foes);
  }
  for (const q of lines) {
    BLOW.ca = q.ca; BLOW.sa = q.sa; n += pulverise(q.rocks, 'lance', q.ca, q.sa);
    for (const e of q.foes) if (enemies.includes(e) && damageEnemy(e, LANCE_DMG * might(), 'lance')) kills++;
    lances.push({ x0: ox, y0: oy, x1: ox + q.ca * q.len, y1: oy + q.sa * q.len, age: 0, life: 0.38, hits: q.hits, w: half, fork: true });
  }
  [BLOW.ca, BLOW.sa] = was; return [n, kills];
}
function forkSight(c) { // while a Lance with forks is on the button: where they would go, so that the fan can be aimed
  if (!up('trident') || ship.alt.type !== 'lance' || !(ship.alt.n > 0)) return;
  const L = cv('trident'), q = ship.altWait > 0 ? 0.4 : 1; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a); c.translate(26, 0); c.lineCap = 'butt';
  for (const s of [-1, 1]) { c.save(); c.rotate(s * FORK.angle);
    const g = c.createLinearGradient(60, 0, L, 0); g.addColorStop(0, 'rgba(255,120,215,0)'); g.addColorStop(0.15, 'rgba(255,120,215,' + 0.34 * q + ')'); g.addColorStop(1, 'rgba(255,120,215,' + 0.2 * q + ')');
    c.strokeStyle = g; c.lineWidth = 2; c.setLineDash([14, 12]); c.beginPath(); c.moveTo(60, 0); c.lineTo(L, 0); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(255,150,225,' + 0.45 * q + ')'; c.beginPath(); c.moveTo(L, -11); c.lineTo(L, 11); c.stroke(); c.restore(); } // and where they end
  c.restore();
}

// ---------- Ring Shot: the Scatter fires all round the ship as well ----------
// The 13 pellets ahead are the plain Scatter (fireScatter in index.html) and are not changed. The ring is more of the same pellets over the rest of
// the circle, evenly spread, a little shorter. They carry the same shot (SHOT.now), so all of them together break one part of a boss at most, and
// armour, domes and the first rock stop them like any pellet.
const RINGS = { front: 0.95, near: [0.39, 0.47], far: [0.50, 0.60], steady: 2, long: 3 }; // front: the angle the plain Scatter fills. near, far: how long a pellet of the ring lives, far as in front. steady, long: the rarity from which there is no recoil, and from which the ring reaches as far as the front
const ringRank = () => up('ring') ? best(ranksOf('ring')) : -1;
const ringReach = q => q >= RINGS.long ? 700 : 550; // for the card: the middle of what the pellets reach
const scatterKick = () => ringRank() >= RINGS.steady ? 0 : 150;
let ringStars = []; // the flash of a ring, still on screen: { x, y, vx, vy, a, age, life, rays }. It moves on with the ship as it was when it fired, as the pellets do
function fireRing(a0) { // returns how many pellets it added
  const n = cv('ring'), rest = 2 * Math.PI - RINGS.front, live = ringRank() >= RINGS.long ? RINGS.far : RINGS.near, rays = [];
  for (let i = 0; i < n; i++) { const a = a0 + RINGS.front / 2 + rest * (i + 1) / (n + 1) + rnd(-0.03, 0.03), v = rnd(1150, 1400), ca = Math.cos(a), sa = Math.sin(a); rays.push(a);
    shots.push({ kind: 'pellet', ring: true, x: mod(ship.x + ca * 24, WORLD_W), y: mod(ship.y + sa * 24, WORLD_H), vx: ship.vx + ca * v, vy: ship.vy + sa * v, age: 0, life: rnd(live[0], live[1]), dmg: 170 * might(), shot: SHOT.now }); }
  ringStars.push({ x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, a: a0, age: 0, life: 0.36, rays, far: live === RINGS.far });
  sfx('ringShot'); game.shake = Math.max(game.shake || 0, 0.2); return n;
}
function drawRingPellets(c, nx, ny) { // the pellets of the ring, all in three strokes of the brush: drawn one by one like those ahead they would cost a tablet too much. They look like the pellets of the chosen look: hot slugs with a short tail
  const l = shots.filter(s => s.ring); if (!l.length) return;
  const at = l.map(s => { const v = Math.hypot(s.vx, s.vy) || 1, u = clamp(s.age / s.life, 0, 1); return { x: nx(s.x), y: ny(s.y), c: s.vx / v, s: s.vy / v, t: Math.min(v * s.age + 6, 84 * (1 - 0.3 * u)) }; });
  const tails = (w, k) => { c.beginPath(); for (const p of at) { c.moveTo(p.x + p.s * w, p.y - p.c * w); c.lineTo(p.x - p.c * p.t * k, p.y - p.s * p.t * k); c.lineTo(p.x - p.s * w, p.y + p.c * w); } c.fill(); };
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,150,30,0.42)'; tails(4.2, 1); c.fillStyle = 'rgba(255,226,130,0.7)'; tails(2.4, 0.55); for (const p of at) glow(c, '255,178,40', p.x, p.y, 40, 0.45);
  c.globalCompositeOperation = 'source-over'; for (const [a, b, col] of [[6.4, 3.5, '#ffb42a'], [5.2, 2.6, '#fff6d2']]) { c.fillStyle = col; c.beginPath(); for (const p of at) { const w = Math.atan2(p.s, p.c); c.moveTo(p.x + p.c * a, p.y + p.s * a); c.ellipse(p.x, p.y, a, b, w, 0, 6.2832); } c.fill(); }
  c.restore();
}
function drawRingStar(c, q, x, y) { // a yellow star round the ship, one ray for each pellet, the ones ahead longer than the rest, and a ring that opens behind them
  const u = clamp(q.age / q.life, 0, 1), f = (1 - u) * (1 - u), run = 1 - Math.exp(-q.age / 0.055), front = [-0.4, -0.2, 0, 0.2, 0.4].map(w => q.a + w);
  c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt';
  const ray = (a, L, w) => { const ca = Math.cos(a), sa = Math.sin(a), r1 = 34 + L * run, r0 = 30 + L * 0.7 * u, m = r0 + (r1 - r0) * 0.6; c.moveTo(ca * r0, sa * r0); c.lineTo(ca * m - sa * w, sa * m + ca * w); c.lineTo(ca * r1, sa * r1); c.lineTo(ca * m + sa * w, sa * m - ca * w); c.closePath(); };
  for (const [w, L, col] of [[11, 1, 'rgba(255,190,50,' + (0.4 * f).toFixed(3) + ')'], [6, 0.92, 'rgba(255,226,96,' + (0.75 * f).toFixed(3) + ')'], [2.4, 0.8, 'rgba(255,252,226,' + f.toFixed(3) + ')']]) {
    c.fillStyle = col; c.beginPath(); for (const a of q.rays) ray(a, (q.far ? 215 : 165) * L, w); for (const a of front) ray(a, 290 * L, w * 1.15); c.fill(); }
  const R = 46 + 190 * run; for (const [w, a] of [[26, 0.1], [9, 0.24], [2.5, 0.7]]) { c.strokeStyle = 'rgba(255,220,110,' + (a * f).toFixed(3) + ')'; c.lineWidth = w * (0.4 + 0.6 * (1 - u)); c.beginPath(); c.arc(0, 0, R, q.a + RINGS.front / 2, q.a - RINGS.front / 2 + 6.2832); c.stroke(); }
  glow(c, '255,214,90', 0, 0, 260 * f, 0.8 * f); c.restore();
}

// ---------- Backdraft: a jet out of the engine ----------
const BACK = { half: 25 * Math.PI / 180, len: 400, rock: 170, foe: 320, push: 400, loud: 0.35 };
let jets = []; // flames still on screen: { x, y, a, age, life }
function fireBackdraft(ca, sa) {
  sfx('backdraft'); const bent = up('hand') ? handTurn() : {}, was = up('slow') ? new Set(rocks) : null, b = { t: 0, half: flameHalf(), next: new Map(), hits: 0 }, kills = flameHit(ca, sa, 1, b); // Handbrake: the flight is turned before the push
  ship.vx += ca * BACK.push; ship.vy += sa * BACK.push; ship.loudT = Math.max(ship.loudT || 0, BACK.loud);
  jets.push({ x: ship.x - ca * 22, y: ship.y - sa * 22, a: Math.atan2(-sa, -ca), half: b.half, age: 0, life: 1.1, id: stepCount });
  game.shake = Math.max(game.shake || 0, 0.16); game.jolt = Math.max(game.jolt || 0, 0.1);
  logEvent(Object.assign({ k: 'alt', type: 'backdraft', kills, left: firedLeft, slot: firedBy }, bent)); // with Handbrake: turn, in degrees, and the speed that was turned
  if (was) burnLight(b, was);
}
// What a flame b does to everything in it at this moment, times k. Returns what it broke. b: { t, half, next, hits }. The flame of Slow Burn goes on
// burning: it hits each thing again only when its time has come (b.next), and blows a Threader back once.
function flameHit(ca, sa, k, b) {
  const ox = ship.x - ca * 22, oy = ship.y - sa * 22, back = Math.atan2(-sa, -ca), half = b.half; let kills = 0;
  const due = o => !(b.next.get(o) > b.t), hit = o => { b.next.set(o, b.t + BURN.tick - 1e-6); b.hits++; };
  const inCone = (x, y, r) => { const dx = wrapDelta(x - ox, WORLD_W), dy = wrapDelta(y - oy, WORLD_H), d = Math.hypot(dx, dy) || 1; return d - r < BACK.len && Math.abs(wrapAngle(Math.atan2(dy, dx) - back)) < half + Math.asin(Math.min(1, r / d)) ? [dx / d, dy / d] : null; };
  const domes = enemies.filter(e => domeUp(e) && foeDist(e, ship) > BOLLARD.dome);
  for (const r of rocks.slice()) { const q = due(r) && inCone(r.x, r.y, r.hitR); if (!q || underDome(domes, r)) continue; hit(r); if (damageRock(r, k * BACK.rock * might(), 'backdraft', q[0], q[1])) kills++; }
  for (const e of enemies.slice()) {
    if (e.state === 'wait' || enemies.indexOf(e) < 0 || !due(e)) continue;
    let q = inCone(e.x, e.y, e.r); if (!q && e.seg) for (const o of e.seg) if (o && (q = inCone(o.x, o.y, 14))) break;
    if (!q || underDome(domes, e)) continue; hit(e);
    if (e.kind === 'threader' && Math.cos(e.a) * q[0] + Math.sin(e.a) * q[1] < -0.62) { const s = SHOT.now; if (s) { if (s.blown && s.blown.has(e)) continue; (s.blown = s.blown || new Set()).add(e); } e.s = Math.max(WAKE.from + THREAD_LEN, e.s - THREAD.back); e.state = 'join'; e.t = 0.8; e.far = false; threadPose(e); e.hitFlash = 0.2; logEvent({ k: 'blownback' }); continue; } // it comes nose first: thrown back along the line
    if (armourStops(e, q[0], q[1])) { e.block = 0.25; continue; }
    if (damageEnemy(e, k * BACK.foe * might(), 'backdraft')) kills++;
  }
  return kills;
}
function drawJet(c, j, x, y) {
  c.save(); c.translate(x, y); c.rotate(j.a);
  const t = j.age, L = BACK.len, H = j.half || BACK.half, grow = Math.min(1, 0.35 + t / 0.07), f = clamp(1 - t / 0.42, 0, 1); // the flame: out in a twentieth of a second, gone in under half a second
  const smoke = clamp((t - 0.05) / 0.12, 0, 1) * clamp((1.1 - t) / 0.6, 0, 1);
  if (smoke > 0) for (let i = 0; i < 26; i++) { // smoke from the middle outward, thickest at the far end
    const h = q => hash(j.id, i, q), u = 0.35 + 0.72 * h(1), w = (h(2) - 0.5) * 1.7 * H, r0 = L * u * (1 + 0.28 * t), px = Math.cos(w) * r0, py = Math.sin(w) * r0 + (h(5) - 0.5) * 60 * t, s = (18 + 44 * h(3) * u) * (0.7 + 0.9 * t);
    c.fillStyle = 'rgba(' + (h(4) < 0.4 ? '52,60,62' : '30,34,37') + ',' + (0.42 * smoke).toFixed(3) + ')'; c.beginPath(); c.arc(px, py, s, 0, 6.2832); c.fill();
  }
  if (f > 0) {
    c.globalCompositeOperation = 'lighter'; const R = L * grow;
    for (let i = 0; i < 34; i++) { // rolling balls of fire that run out along the cone: big and turquoise far out, small and white at the bell. No straight edge anywhere
      const h = q => hash(j.id, i, q + 20), u = (i + h(1)) / 34, w = (h(2) - 0.5) * 2 * H * (0.5 + 0.45 * u) + Math.sin(t * 22 + i * 2.1) * 0.035, r = R * (0.05 + 0.93 * u) * (0.92 + 0.16 * h(3)) * (1 + 0.12 * t);
      const z = (34 + 215 * u * (0.6 + 0.6 * h(4))) * (0.85 + 0.5 * t), al = f * (u < 0.3 ? 0.68 : 0.78 - 0.34 * u), rgb = u < 0.22 ? '235,255,250' : u < 0.5 ? '120,246,222' : h(5) < 0.3 ? '255,176,96' : '40,205,185';
      glow(c, rgb, Math.cos(w) * r, Math.sin(w) * r, z, al);
    }
    for (let i = 0; i < 9; i++) { // licks of flame through it, bent, each its own length
      const h = q => hash(j.id, i, q), w = ((i + 0.5) / 9 * 2 - 1) * H * 0.8 + (h(2) - 0.5) * 0.1, r = R * (0.5 + 0.42 * h(3)), th = 5 + 9 * h(6), k = (h(7) - 0.5) * 0.3 + Math.sin(t * 26 + i) * 0.05, cw = Math.cos(w), sw = Math.sin(w), ex = Math.cos(w + k) * r, ey = Math.sin(w + k) * r, mx = cw * r * 0.55, my = sw * r * 0.55;
      const gr = c.createLinearGradient(0, 0, ex, ey); gr.addColorStop(0, 'rgba(255,255,255,' + (0.6 * f).toFixed(3) + ')'); gr.addColorStop(0.45, 'rgba(170,255,236,' + (0.4 * f).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(40,190,175,0)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(0, -3); c.quadraticCurveTo(mx - sw * th, my + cw * th, ex, ey); c.quadraticCurveTo(mx + sw * th, my - cw * th, 0, 3); c.fill();
    }
    glow(c, '255,255,255', 8, 0, 120, f); glow(c, '190,255,244', 40, 0, 190, 0.7 * f);
  }
  c.restore();
}

// ---------- Slow Burn: the Backdraft burns on ----------
// After its first hit the flame stays on the engine for cv('slow') seconds and sweeps with the ship. Whatever comes into it takes BURN.share of the
// first hit, and again every BURN.tick for as long as it is in there; pieces of a rock that has just broken get that long before their first. There is one flame:
// a new shot, or the second one of a Parting Shot, lights it afresh. It has no push of its own and is no louder than the shot was.
// It belongs to the shot that lit it (SHOT), so shot and flame together break one part of a boss. In gold the whole Backdraft is twice as wide.
const BURN = { tick: 0.25, share: 0.5, wide: 3, by: 2, out: 0.45, rgb: '90,240,214' }; // wide: the rarity from which it is wider, by: so many times. out: seconds it sputters at the end
let burning = null; // the flame on the engine: { shot, t, dur, half, next, hits, kills, id }
const flameHalf = () => up('slow') && best(ranksOf('slow')) >= BURN.wide ? BACK.half * BURN.by : BACK.half;
function burnLight(first, was) { // a Backdraft has just gone off: first is its hit, was the rocks before it. SHOT.now is still its shot
  if (burning) burnOut('again'); const b = burning = { shot: SHOT.now || shotNew(), t: 0, dur: cv('slow'), half: first.half, next: first.next, hits: 0, kills: 0, id: stepCount };
  for (const r of rocks) if (!was.has(r)) b.next.set(r, BURN.tick); // the pieces
  sfx('slowBurn', null, null, { t: b.dur }); showHint('slow');
}
function burnOut(why) { const b = burning; burning = null; logEvent({ k: 'slowburn', kills: b.kills, hits: b.hits, s: +b.t.toFixed(2), why }); if (why === 'done') sfx('burnOut'); }
function burnStep(dt) { // once a step, before the ship moves
  const b = burning; if (!b) return; if (game.state === 'dead') { burnOut('lost'); return; }
  b.t += dt; const ca = Math.cos(ship.a), sa = Math.sin(ship.a), was = new Set(rocks); b.shot.k = BURN.share;
  const n = shotWith(b.shot, () => flameHit(ca, sa, BURN.share, b)); b.shot.k = 1; b.kills += n; if (n) for (const r of rocks) if (!was.has(r)) b.next.set(r, b.t + BURN.tick);
  if (Math.random() < 60 * dt) { const w = (Math.random() - 0.5) * 1.8 * b.half + ship.a + Math.PI, d = rnd(60, 330), v = rnd(180, 420); particles.push({ x: mod(ship.x + Math.cos(w) * d, WORLD_W), y: mod(ship.y + Math.sin(w) * d, WORLD_H), vx: ship.vx * 0.4 + Math.cos(w) * v, vy: ship.vy * 0.4 + Math.sin(w) * v, age: 0, life: rnd(0.3, 0.8), color: Math.random() < 0.3 ? '#ffb060' : '#8ffbe6', size: rnd(2, 5), spin: rnd(-9, 9) }); } // embers stay behind on the way flown
  if (b.t >= b.dur - 1e-6) burnOut('done');
}
function drawBurn(c, x, y) { // (x, y): the engine. As long and as wide as it hits
  const b = burning, t = b.t, L = BACK.len, H = b.half, end = b.dur - t, f = clamp(t / 0.12, 0, 1) * (end < BURN.out ? clamp(end / 0.12, 0, 1) * (0.62 + 0.38 * Math.sin(t * 74) * Math.sin(t * 31)) : 1), n = Math.round(10 + 13 * H / BACK.half);
  c.save(); c.translate(x, y); c.rotate(ship.a + Math.PI); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { // balls of fire that run out along the cone, one after another
    const run = hash(b.id, i, 41) + t * (1.7 + hash(b.id, i, 42)), lap = Math.floor(run), u = run - lap, h = q => hash(b.id + lap, i, q + 43), w = (h(1) - 0.5) * 2 * H * (0.62 + 0.34 * u), r = L * (0.05 + 0.85 * u), z = 30 + 190 * u * (0.6 + 0.6 * h(2));
    glow(c, u < 0.2 ? '235,255,250' : u < 0.5 ? '120,246,222' : h(3) < 0.28 ? '255,176,96' : '40,205,185', Math.cos(w) * r, Math.sin(w) * r, z, f * (u < 0.3 ? 0.62 : 0.8 - 0.4 * u) * Math.min(1, (1 - u) / 0.18));
  }
  const m = Math.round(5 + 2 * H / BACK.half); c.fillStyle = 'rgba(150,255,236,' + (0.2 * f).toFixed(3) + ')'; c.beginPath();
  for (let i = 0; i < m; i++) { // tongues through it. The outer two stand on its edges
    const s = i / (m - 1) * 2 - 1, w = s * H * 0.97 + (Math.abs(s) < 1 ? Math.sin(t * 9 + i * 2.3) * 0.05 : 0), r = L * (Math.abs(s) < 1 ? 0.72 + 0.22 * Math.sin(t * 13 + i * 1.7) : 0.96), th = 9 + 4 * Math.sin(t * 17 + i), cw = Math.cos(w), sw = Math.sin(w), k = Math.sin(t * 21 + i * 1.3) * 16, mx = cw * r * 0.5 - sw * k, my = sw * r * 0.5 + cw * k;
    c.moveTo(0, 0); c.quadraticCurveTo(mx - sw * th, my + cw * th, cw * r, sw * r); c.quadraticCurveTo(mx + sw * th, my - cw * th, 0, 0); }
  c.fill(); glow(c, '255,255,255', 6, 0, 105 * f, f); glow(c, '190,255,244', 40, 0, 190, 0.6 * f); c.restore();
}

// ---------- Handbrake: the Backdraft turns the whole flight to the nose ----------
// All the speed the ship has is turned toward the nose, by the card's angle at most, and none is lost; then comes the plain Backdraft with its push of
// BACK.push. The flame itself is not changed. It happens in the moment of the shot, which is what it costs: there are two a wave. The path preview shows
// the new course while a Backdraft is on a button (see walk in index.html). From epic on the next ram within HANDB.t is free: rocks the hull breaks and
// ordinary machines, as for On a Roll. Bosses and bounces cost what they always do.
const HANDB = { free: 2, t: 1, sight: 12 * Math.PI / 180, slow: 60, rgb: '90,240,214' }; // free: the rarity from which a ram is free, t: for how long. sight, slow: the preview shows only if the nose is this far off the flight, and the ship faster than this
const handRank = () => up('hand') ? best(ranksOf('hand')) : -1;
function handCourse(vx, vy) { // the flight [vx, vy] after a shot now, and by how much it turned
  const v = Math.hypot(vx, vy), a = Math.atan2(vy, vx), most = cv('hand') * Math.PI / 180, turn = v > 1 ? clamp(wrapAngle(ship.a - a), -most, most) : 0, b = v > 1 ? a + turn : ship.a;
  return [Math.cos(b) * v + Math.cos(ship.a) * BACK.push, Math.sin(b) * v + Math.sin(ship.a) * BACK.push, turn];
}
const handSlot = () => !up('hand') ? null : ship.alt.type === 'backdraft' && ship.alt.n > 0 ? ship.altWait || 0 : ship.alt2.type === 'backdraft' && ship.alt2.n > 0 ? ship.altWait2 || 0 : null; // the button's wait, or null with no Backdraft on a button
function handSight() { // the course to show, or null when it would say nothing new
  const w = handSlot(), v = Math.hypot(ship.vx, ship.vy); if (w === null || v < HANDB.slow || Math.abs(wrapAngle(ship.a - Math.atan2(ship.vy, ship.vx))) < HANDB.sight) return null;
  return handCourse(ship.vx, ship.vy).concat(w > 0 ? 0.35 : 0.8);
}
let skids = []; // the marks of a turn, still on screen: { x, y, a, b, v, age, life }. a and b: the course before and after
function handTurn() { // called by fireBackdraft before its push
  const v = Math.hypot(ship.vx, ship.vy), a = Math.atan2(ship.vy, ship.vx), [vx, vy, turn] = handCourse(ship.vx, ship.vy), old = [ship.vx, ship.vy];
  ship.vx = vx - Math.cos(ship.a) * BACK.push; ship.vy = vy - Math.sin(ship.a) * BACK.push; sfx('handbrake', null, null, { v: 0.45 + 0.55 * clamp(v * Math.abs(turn) / 700, 0, 1) });
  if (handRank() >= HANDB.free) GEAR.brake = HANDB.t;
  if (v > 120 && Math.abs(turn) > 0.1) { skids.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), a, b: Math.atan2(vy, vx), v, age: 0, life: 0.7 });
    for (let i = 0; i < 20; i++) { const k = rnd(0.35, 1.05), s = rnd(-150, 150); particles.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: old[0] * k - Math.sin(a) * s, vy: old[1] * k + Math.cos(a) * s, age: 0, life: rnd(0.25, 0.6), color: i % 3 ? '#5af0d6' : '#eafffa', size: rnd(3, 7), spin: rnd(-12, 12) }); } } // what the ship leaves behind flies on the old way
  return { turn: Math.round(Math.abs(turn) * 180 / Math.PI), speed: Math.round(v) };
}
function brakeUsed() { // the free ram has just happened
  GEAR.brake = 0; GEAR.braked = simTime; sfx('handFree'); logEvent({ k: 'handfree' }); const a = Math.atan2(ship.vy, ship.vx);
  for (let i = 0; i < 12; i++) { const w = a + (i % 2 ? 1 : -1) * rnd(0.5, 1.5), s = rnd(160, 460); particles.push({ x: mod(ship.x + Math.cos(a) * 30, WORLD_W), y: mod(ship.y + Math.sin(a) * 30, WORLD_H), vx: ship.vx * 0.6 + Math.cos(w) * s, vy: ship.vy * 0.6 + Math.sin(w) * s, age: 0, life: rnd(0.2, 0.45), color: i % 3 ? '#5af0d6' : '#ffffff', size: rnd(3, 6), spin: 9 }); }
}
function drawSkid(c, q, x, y) { // two tyre marks: in on the old course, round, and out on the new one
  const u = q.age / q.life, f = Math.pow(1 - u, 1.4), run = 1 - Math.exp(-q.age / 0.07), L0 = 60 + 0.12 * q.v, L1 = (110 + 0.22 * q.v) * run, side = Math.sin(q.b - q.a) < 0 ? -1 : 1, c0 = Math.cos(q.a), s0 = Math.sin(q.a), c1 = Math.cos(q.b), s1 = Math.sin(q.b);
  c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const over = 26; // it slides on a little before it comes round
  for (const [w, a, col] of [[13, 0.2, HANDB.rgb], [5.5, 0.6, HANDB.rgb], [2, 0.95, '236,255,250']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * f).toFixed(3) + ')'; c.lineWidth = w; c.beginPath();
    for (const o of [-11, 11]) { c.moveTo(-c0 * L0 - s0 * o, -s0 * L0 + c0 * o); c.bezierCurveTo(c0 * over * 2.4 - s0 * o, s0 * over * 2.4 + c0 * o, c0 * over - s0 * side * 20 - s1 * o, s0 * over + c0 * side * 20 + c1 * o, c1 * L1 - s1 * o, s1 * L1 + c1 * o); } c.stroke(); }
  glow(c, HANDB.rgb, c0 * over * 0.8, s0 * over * 0.8, 150 * f, 0.6 * f); c.restore();
}
function brakeRim(c, off) { // with the ship, along its own axis: while the next ram is free a turquoise shield stands before the flight, and shrinks with the time left
  const k = clamp(GEAR.brake / HANDB.t, 0, 1), h = 0.25 + 0.85 * k; c.save(); c.rotate(off); c.lineCap = 'round';
  for (const [w, a, col] of [[14, 0.28, HANDB.rgb], [6, 0.95, HANDB.rgb], [2.2, 1, '240,255,252']]) { c.strokeStyle = 'rgba(' + col + ',' + a + ')'; c.lineWidth = w; c.beginPath(); c.arc(0, 0, 60, -h, h); c.stroke(); }
  glow(c, HANDB.rgb, 58, 0, 90, 0.5); c.restore();
}
function botBrake(objs) { // the bot turns its flight when what lies ahead of the nose is clearly worth more than what lies on its course
  const v = Math.hypot(ship.vx, ship.vy), off = Math.abs(wrapAngle(ship.a - Math.atan2(ship.vy, ship.vx))); if (!up('hand') || v < 300 || off < 0.6 || ship.sledge > 0) return false;
  const was = [ship.vx, ship.vy], stay = botRollout(BOT.lastDir, 1, objs, false).score, q = handCourse(ship.vx, ship.vy); ship.vx = q[0]; ship.vy = q[1]; const go = botRollout(ship.a, 1, objs, false).score; [ship.vx, ship.vy] = was; return go > stay + 15;
}

// ---------- Open Lane: the line of a Lance stays open ----------
// For cv('lane') seconds the line of the middle shot (never a fork of Trident) lies open, from just behind the ship to where the shot ended and as wide as
// it was. While the middle of the ship is in it, a rock that the hull breaks costs no shield. Rocks only, as for the shot: machines, bosses and
// whatever bounces the ship off cost what they always do, and so does what a Cairn holds. It is asked before On a Roll and Handbrake, so the one free
// ram of a Handbrake is kept. It counts for them and for Gunsmith as any ram does. The lane does not stay where a boss is: every piece that something
// not named in FORK_FOES comes near is gone for good. Several can be open at once. From rare on the engine pushes harder along it, either way.
const LANE = { thrust: 1.5, push: 1, steady: 2, draw: 3, pull: 460, bit: 50, near: 60, out: 0.5, rgb: '255,120,214' }; // push, steady, draw: the rarity from which it adds thrust, has no recoil, and brings the ore. bit: it goes in pieces this long
let lanes = []; // { x, y, ca, sa, len, t, dur, cut, id, rams, s }. x, y: its near end. cut: the pieces that are gone
const laneRank = () => up('lane') ? best(ranksOf('lane')) : -1;
function laneOpen(ca, sa, far = LANCE_LEN) { // the Lance has just gone off from the ship. far: how far it got
  const len = far + 66, x = ship.x - ca * 40, y = ship.y - sa * 40; lanes.push({ x: mod(x, WORLD_W), y: mod(y, WORLD_H), ca, sa, len, t: 0, dur: cv('lane'), cut: new Uint8Array(Math.ceil(len / LANE.bit)), id: stepCount, rams: 0, s: 0 });
  laneCuts(); showHint('lane');
}
function laneAt(x, y) { // the open lane this place is in, or null
  for (const l of lanes) { const al = lineAlong(l.x, l.y, l.ca, l.sa, l.len, LANCE_W, x, y, 0); if (al !== null && !l.cut[Math.min(l.cut.length - 1, Math.floor(al / LANE.bit))]) return l; } return null;
}
function laneCuts() { // what is not there any more, because a boss is
  for (const e of enemies) { if (FORK_FOES[e.kind] || e.state === 'wait') continue; const F = FOES[e.kind];
    for (const l of lanes) for (let i = 0; i < l.cut.length; i++) { if (l.cut[i]) continue; const d = (i + 0.5) * LANE.bit, x = mod(l.x + l.ca * d, WORLD_W), y = mod(l.y + l.sa * d, WORLD_H); if (F && F.touch ? F.touch(e, x, y, LANE.near) : foeDist(e, { x, y }) < e.r + LANE.near) l.cut[i] = 1; } }
  const h = game.w && game.w.lode; if (h && rocks.includes(h)) for (const l of lanes) for (let i = 0; i < l.cut.length; i++) { const d = (i + 0.5) * LANE.bit; if (!l.cut[i] && foeDist(h, { x: mod(l.x + l.ca * d, WORLD_W), y: mod(l.y + l.sa * d, WORLD_H) }) < h.hitR + LANE.near) l.cut[i] = 1; }
}
const laneFree = r => !!lanes.length && !r.held && !r.lode && !!laneAt(ship.x, ship.y); // would a ram that breaks this rock now be free?
function laneRam(r) { // it has just happened
  const l = laneAt(ship.x, ship.y); l.rams++; logEvent({ k: 'laneram', size: r.size }); sfx('laneRam', null, null, { n: Math.min(8, l.rams) }); const a = Math.atan2(l.sa, l.ca);
  for (let i = 0; i < 14; i++) { const w = a + (i % 2 ? 1 : -1) * rnd(1.1, 1.9), s = rnd(200, 520); particles.push({ x: mod(r.x, WORLD_W), y: mod(r.y, WORLD_H), vx: Math.cos(w) * s, vy: Math.sin(w) * s, age: 0, life: rnd(0.2, 0.45), color: i % 3 ? '#ff8ee0' : '#fff0fb', size: rnd(3, 7), spin: 9 }); }
}
function laneThrust(x, y, ca, sa) { // the engine, times this: full within 20 degrees of the lane, either way, and nothing more at 45
  if (!lanes.length || laneRank() < LANE.push) return 1; const l = laneAt(x, y); return l ? 1 + (LANE.thrust - 1) * clamp((Math.abs(ca * l.ca + sa * l.sa) - 0.707) / (0.94 - 0.707), 0, 1) : 1;
}
function laneStep(dt) { // once a step, before the ship moves
  if (!lanes.length) { GEAR.lane = false; return; } if (game.state === 'dead') { lanes = []; GEAR.lane = false; return; }
  for (let i = lanes.length - 1; i >= 0; i--) { const l = lanes[i]; if ((l.t += dt) >= l.dur) { lanes.splice(i, 1); logEvent({ k: 'lane', rams: l.rams, in: +l.s.toFixed(2), s: l.dur }); if (!lanes.length) sfx('laneShut'); } }
  if (stepCount % 6 === 0) laneCuts(); const l = laneAt(ship.x, ship.y), was = GEAR.lane; GEAR.lane = !!l; if (l) l.s += dt;
  if (l && !was) { sfx('laneIn'); if (!l.said) { l.said = true; foeSay(tr('say.free'), '#ffa6e6'); particles[particles.length - 1].y = mod(ship.y - 62, WORLD_H); } }
  if (laneRank() >= LANE.draw) for (const o of ores) { if (o.pulled || !laneAt(o.x, o.y)) continue; const dx = wrapDelta(ship.x - o.x, WORLD_W), dy = wrapDelta(ship.y - o.y, WORLD_H), d = Math.hypot(dx, dy) || 1, k = Math.min(1, 5 * dt); o.vx += (dx / d * LANE.pull - o.vx) * k; o.vy += (dy / d * LANE.pull - o.vy) * k; }
}
const laneLeft = l => { const e = l.dur - l.t; return e < LANE.out ? clamp(e / LANE.out, 0, 1) * (0.7 + 0.3 * Math.sin(l.t * 50)) : 1; };
function drawLanes(c, V) { // under the rocks: two rails and arrows that run between them
  const at = laneAt(ship.x, ship.y); c.lineJoin = 'round';
  for (const l of lanes) { const f = laneLeft(l) * clamp(l.t / 0.15, 0, 1), n = l.cut.length, lit = l === at ? 1 : 0.62, x0 = V.nx(l.x), y0 = V.ny(l.y), grow = Math.min(l.len, l.len * (0.3 + l.t / 0.18));
    for (const wx of [0, -WORLD_W, WORLD_W]) for (const wy of [0, -WORLD_H, WORLD_H]) { const x = x0 + wx, y = y0 + wy, ex = x + l.ca * l.len, ey = y + l.sa * l.len; if (Math.max(x, ex) < V.cx - V.hw - 90 || Math.min(x, ex) > V.cx + V.hw + 90 || Math.max(y, ey) < V.cy - V.hh - 90 || Math.min(y, ey) > V.cy + V.hh + 90) continue;
      c.save(); c.translate(x, y); c.rotate(Math.atan2(l.sa, l.ca)); c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt';
      const runs = []; for (let i = 0; i < n; i++) { if (l.cut[i]) continue; const a = i * LANE.bit, b = Math.min(grow, a + LANE.bit), q = runs[runs.length - 1]; if (b <= a) break; if (q && q[1] === a) q[1] = b; else runs.push([a, b]); }
      c.fillStyle = 'rgba(' + LANE.rgb + ',' + (0.085 * f * (0.6 + 0.6 * lit)).toFixed(3) + ')'; for (const [a, b] of runs) c.fillRect(a, -LANCE_W, b - a, 2 * LANCE_W);
      c.beginPath(); for (const [a, b] of runs) for (const s of [-LANCE_W, LANCE_W]) { c.moveTo(a, s); c.lineTo(b, s); }
      for (const [w, a, col] of [[18, 0.14, LANE.rgb], [4.5, 0.85, LANE.rgb], [1.5, 0.9, '255,240,250']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * f * lit).toFixed(3) + ')'; c.lineWidth = w; c.stroke(); }
      c.beginPath(); for (let k = -1; k < l.len / 130; k++) { const p = k * 130 + (l.t * 620) % 130; if (p < 20 || p > grow - 20 || l.cut[Math.floor(p / LANE.bit)]) continue; c.moveTo(p - 22, -30); c.lineTo(p + 10, 0); c.lineTo(p - 22, 30); } // which way the shot went
      c.strokeStyle = 'rgba(' + LANE.rgb + ',' + (0.6 * f * lit).toFixed(3) + ')'; c.lineWidth = 7; c.stroke(); c.restore(); } }
}
function laneRim(c, off) { // with the ship: a bright stroke along either side while rams are free here
  if (!GEAR.lane || !lanes.length) return; const l = laneAt(ship.x, ship.y); if (!l) return; const f = laneLeft(l); c.save(); c.rotate(off); c.lineCap = 'round';
  for (const [w, a, col] of [[11, 0.25, LANE.rgb], [4, 1, LANE.rgb], [1.5, 1, '255,245,252']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * f).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(-20, 41 * s); c.lineTo(20, 41 * s); c.lineTo(36, 29 * s); } c.stroke(); } c.restore();
}

// ---------- Sledge: a shock front that pulverises what is close ahead, and goes on with the ship as a wall of air for the whole charge ----------
// The front breaks a cone SLEDGE.reach deep at once. From then on the wall stands before the bow, SLEDGE.lead ahead of it in the middle and less at its
// sides, and does to all it meets, SLEDGE.wall to either side of the flight, what the front did. One shot, front, wall and hull (SHOT.charge): it breaks one part
// of a boss, and what does not die of it takes the blow once a charge (SLEDGED). drag: how much of the ordinary drag is left, so that the ship comes out fast.
const SLEDGE = { t: 0.76, speed: 1300, drag: 1 / 3, reach: 420, half: 40 * Math.PI / 180, wall: 175, lead: 120, back: 40, heavy: 600 }, SLEDGED = new Set(), SLEDGE_DIE = { hound: 1, magpie: 1, pike: 1 };
const SHOCK_KILL = { hound: 1, magpie: 1, pike: 1, burr: 1, sentry: 1, courier: 1, anchor: 1, threader: 1, harker: 1, limpet: 1, stiller: 1 }; // what the shock front destroys outright, armour or not. Everything else takes SLEDGE.heavy, or loses a part of itself: see hurt() of each
const FORK_FOES = Object.assign({ drum: 1, bollard: 1, vault: 1 }, SHOCK_KILL); // what a fork of the Trident touches: every machine but the bosses
let fronts = []; // shock fronts still on screen: { x, y, a, age, life, id }
// Is a round thing at (x, y) in the cone? The cone is far shorter than half the world is high, so the nearest wrapped place is the only one to try.
const roundAt = (ox, oy, R) => (x, y, r) => Math.hypot(wrapDelta(x - ox, WORLD_W), wrapDelta(y - oy, WORLD_H)) - r < R; // the same all round, for Second Swing
function coneAt(ox, oy, a, R = SLEDGE.reach) { return (x, y, r) => { const dx = wrapDelta(x - ox, WORLD_W), dy = wrapDelta(y - oy, WORLD_H), d = Math.hypot(dx, dy) || 1e-6; return d <= r || (d - r < R && Math.abs(wrapAngle(Math.atan2(dy, dx) - a)) < SLEDGE.half + Math.asin(Math.min(1, r / d))); }; }
function kilnBash(e) { // the port nearest the ship takes it twice over, open or shut
  if (shotDone(e, 'sledge')) return false; // the second Sledge of a Parting Shot
  const at = v => { const p = ventAt(e, v); return foeDist({ x: p[0], y: p[1] }, ship); }, v = e.vents.filter(q => !q.dead).sort((p, q) => at(p) - at(q))[0]; if (!v) return false; v.hp -= 2 * SLEDGE.heavy * might(); v.flash = 0.2; return v.hp <= 0 ? killVent(e, v, 'sledge') : false;
}
function shockFront(ca, sa, inCone = coneAt(ship.x, ship.y, ship.a)) { // returns what it broke. inCone: where it strikes, if not in the cone ahead
  let kills = 0; BLOW.ca = ca; BLOW.sa = sa;
  const list = rocks.filter(r => inCone(r.x, r.y, r.hitR)), n = pulverise(list, 'sledge', ca, sa); // with the pieces, and their pieces: only ore is left
  for (const r of list) if (!r.lode) burst(r.x, r.y, 8 + 5 * r.size, 620, '#ffffff', 0.4);
  for (const e of enemies.slice()) if (sledgeHits(e, inCone)) kills++;
  return [n, kills];
}
function sledgeHits(e, inside) { // the front or the wall meets a machine. True if it dies of it
  if (e.state === 'wait' || enemies.indexOf(e) < 0) return false;
  if (!inside(e.x, e.y, e.r) && !(e.kind === 'threader' && e.seg.some(o => o && inside(o.x, o.y, 14)))) return false;
  if (SHOCK_KILL[e.kind]) { killEnemy(e, 'sledge'); return true; }
  const parts = e.kind === 'dredger' || e.kind === 'slab' || e.kind === 'sleeper'; if (!parts) SLEDGED.add(e); // those ask BLOW.cone which part it is: the blow is spent on the first that is met, and crust, asked for without a size, costs nothing
  BLOW.cone = (x, y, r) => { const q = inside(x, y, r); if (q && r > 0) SLEDGED.add(e); return q; };
  return e.kind === 'kiln' ? kilnBash(e) : damageEnemy(e, SLEDGE.heavy * might(), 'sledge');
}
const wallAt = (al, off, r) => al > -SLEDGE.back - r && off < SLEDGE.wall + r && al < SLEDGE.lead * (1 - 0.6 * Math.min(1, off / SLEDGE.wall) ** 2) + r; // is it in the wall? al along the flight from the ship, off to the side of it
function sledgeWall() { // once a step of the charge, after the ship has moved
  const v = Math.hypot(ship.vx, ship.vy) || 1, ca = ship.vx / v, sa = ship.vy / v, inside = (x, y, r) => { const dx = wrapDelta(x - ship.x, WORLD_W), dy = wrapDelta(y - ship.y, WORLD_H); return wallAt(dx * ca + dy * sa, Math.abs(dx * sa - dy * ca), r); };
  const l = furrows[furrows.length - 1]; if (!l || l.id !== ship.sledgeId || Math.hypot(wrapDelta(ship.x - l.x, WORLD_W), wrapDelta(ship.y - l.y, WORLD_H)) >= 26) furrows.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), ux: ca, uy: sa, t: simTime, id: ship.sledgeId, n: furrowN++ });
  const list = rocks.filter(r => !r.doomed && !r.held && !(r.lode && SLEDGED.has(r)) && inside(r.x, r.y, r.hitR)); // what a Cairn holds is for the hull, and stops it
  if (list.length) { const p0 = particles.length; for (const r of list) if (r.lode) SLEDGED.add(r); shotWith(SHOT.charge, () => { game.sledged = (game.sledged || 0) + pulverise(list, 'sledge', ca, sa); }); for (const r of list) if (!r.lode) burst(r.x, r.y, 2 + 2 * r.size, 560, '#ffffff', 0.3); game.shake = Math.max(game.shake || 0, 0.16);
    let to = p0; for (let i = p0; i < particles.length; i++) if (particles[i].color === 'text' || i % 5 < 2) particles[to++] = particles[i]; particles.length = to; } // two in five of the splinters are plenty behind a wall this bright, and a charge through a dense field costs what a Blast in it costs
  BLOW.ca = ca; BLOW.sa = sa; shotWith(SHOT.charge, () => { for (const e of enemies.slice()) if (!SLEDGED.has(e)) sledgeHits(e, inside); });
}
function fireSledge(ca, sa) {
  SHOT.charge = SHOT.now; SLEDGED.clear(); sfx('sledge', null, null, { t: sledgeTime() }); const [n, kills] = shockFront(ca, sa); // the sound first, so that the breaking rocks cannot crowd it out
  const v = Math.max(SLEDGE.speed, Math.hypot(ship.vx, ship.vy)); ship.vx = ca * v; ship.vy = sa * v; ship.sledge = sledgeTime(); ship.sledgeId = stepCount; game.sledged = 0; ship.haul = up('haul') ? v : 0; if (ship.haul) haulGo();
  ship.loudT = Math.max(ship.loudT || 0, ship.sledge); GEAR.hinge = 0;
  game.shake = Math.max(game.shake || 0, 0.55); game.flash = { t: 0.16, rgb: '244,246,255', a: 0.3 };
  fronts.push({ x: ship.x, y: ship.y, a: ship.a, age: 0, life: 0.55, id: stepCount });
  blasts.push({ x: mod(ship.x - ca * 30, WORLD_W), y: mod(ship.y - sa * 30, WORLD_H), age: 0, life: 0.35, R: 130, color: '225,232,255' });
  logEvent({ k: 'alt', type: 'sledge', kills: n + kills, rocks: n, left: firedLeft, slot: firedBy });
}
function drawRound(c, q, x, y) { // Second Swing: the front goes out all round, as far as it breaks, and leaves a ring of powder
  const t = q.age, h = (i, k) => hash(q.id, i, k), run = clamp(t / 0.13, 0, 1), R = q.round * (0.25 + 0.75 * (1 - (1 - run) * (1 - run))), f = clamp(1 - (t - 0.11) / 0.26, 0, 1), dust = clamp(t / 0.08, 0, 1) * clamp((q.life - t) / 0.4, 0, 1);
  c.save(); c.translate(x, y);
  for (let i = 0; i < 34; i++) { const w = (i + h(i, 1)) / 34 * 6.2832, r = R * (0.45 + 0.5 * h(i, 2)) * (1 + 0.15 * t); c.fillStyle = 'rgba(' + (h(i, 4) < 0.4 ? '150,152,160' : '92,94,102') + ',' + (0.24 * dust).toFixed(3) + ')'; c.beginPath(); c.arc(Math.cos(w) * r, Math.sin(w) * r, (18 + 34 * h(i, 3)) * (0.7 + 1.1 * t), 0, 6.2832); c.fill(); }
  if (f > 0) { c.globalCompositeOperation = 'lighter'; const th = 0.4 + 0.6 * f;
    const g = c.createRadialGradient(0, 0, R * 0.3, 0, 0, R); g.addColorStop(0, 'rgba(200,212,255,0)'); g.addColorStop(1, 'rgba(214,224,255,' + (0.3 * f).toFixed(3) + ')'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 6.2832); c.fill();
    for (const [r, w, col, al] of [[R - 26 * th, 52 * th, '170,190,255', 0.28], [R - 14 * th, 28 * th, '214,224,255', 0.55], [R - 5 * th, 10 * th, '255,255,255', 1], [R * 0.68, 9, '190,204,255', 0.4]]) { c.strokeStyle = 'rgba(' + col + ',' + (al * f).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.stroke(); }
    c.lineCap = 'round'; for (let i = 0; i < 30; i++) { const w = (i + h(i, 5)) / 30 * 6.2832, r1 = R * (0.75 + 0.25 * h(i, 6)), r0 = r1 * (0.4 + 0.4 * h(i, 7)); c.strokeStyle = 'rgba(255,255,255,' + ((0.2 + 0.5 * h(i, 8)) * f).toFixed(3) + ')'; c.lineWidth = 1.5 + 3 * h(i, 9); c.beginPath(); c.moveTo(Math.cos(w) * r0, Math.sin(w) * r0); c.lineTo(Math.cos(w) * r1, Math.sin(w) * r1); c.stroke(); }
    glow(c, '255,255,255', 0, 0, 260 * f, f); }
  c.restore();
}
function drawFront(c, q, x, y) { if (q.round) { drawRound(c, q, x, y); return; } // a wall of pressure that runs out to the edge of the cone in a tenth of a second, and the dust it leaves
  const t = q.age, h = (i, k) => hash(q.id, i, k), run = clamp(t / 0.12, 0, 1), R = SLEDGE.reach * (q.k || 1) * (0.22 + 0.78 * (1 - (1 - run) * (1 - run))), f = clamp(1 - (t - 0.1) / 0.24, 0, 1), dust = clamp(t / 0.08, 0, 1) * clamp((q.life - t) / 0.4, 0, 1), H = SLEDGE.half;
  c.save(); c.translate(x, y); c.rotate(q.a);
  for (let i = 0; i < 30; i++) { // ground to powder: grey clouds, thickest at the far edge
    const u = 0.25 + 0.75 * Math.sqrt(h(i, 1)), w = (h(i, 2) - 0.5) * 1.9 * H, r = R * u * (1 + 0.18 * t), z = (16 + 46 * u * h(i, 3)) * (0.7 + 1.1 * t);
    c.fillStyle = 'rgba(' + (h(i, 4) < 0.4 ? '150,152,160' : '92,94,102') + ',' + (0.26 * dust).toFixed(3) + ')'; c.beginPath(); c.arc(Math.cos(w) * r, Math.sin(w) * r, z, 0, 6.2832); c.fill();
  }
  if (f > 0) {
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 10, 0, 0, R); g.addColorStop(0, 'rgba(200,212,255,' + (0.03 * f).toFixed(3) + ')'); g.addColorStop(0.7, 'rgba(205,216,255,' + (0.055 * f).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,' + (0.15 * f).toFixed(3) + ')');
    c.fillStyle = g; for (let i = 0; i < 5; i++) { const w = H * (1.04 - 0.09 * i); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * (1 - 0.012 * i), -w, w); c.closePath(); c.fill(); } // the pressed air behind the front, in layers, so that its sides are soft
    const crescent = (r, w, col, al) => { const at = (u, q) => c.lineTo(Math.cos(u * H * 1.06) * q, Math.sin(u * H * 1.06) * q); c.fillStyle = 'rgba(' + col + ',' + (al * f).toFixed(3) + ')'; c.beginPath(); for (let i = 0; i <= 24; i++) at(i / 12 - 1, r); for (let i = 24; i >= 0; i--) { const u = i / 12 - 1; at(u, r - w * Math.pow(1 - u * u, 0.7)); } c.closePath(); c.fill(); }; // thick in the middle, a thread at its ends
    const th = 0.4 + 0.6 * f; crescent(R + 10, 84 * th, '170,190,255', 0.3); crescent(R + 4, 46 * th, '214,224,255', 0.6); crescent(R, 20 * th, '255,255,255', 1); crescent(R * 0.72, 16, '190,204,255', 0.45); crescent(R * 0.46, 12, '190,204,255', 0.35); // the front itself, and two weaker ones behind it
    c.lineCap = 'round'; for (let i = 0; i < 22; i++) { const w = ((i + h(i, 5)) / 22 * 2 - 1) * H * 0.97, r1 = R * (0.75 + 0.3 * h(i, 6)), r0 = r1 * (0.35 + 0.4 * h(i, 7)); c.strokeStyle = 'rgba(255,255,255,' + ((0.25 + 0.55 * h(i, 8)) * f).toFixed(3) + ')'; c.lineWidth = 1.5 + 3.5 * h(i, 9); c.beginPath(); c.moveTo(Math.cos(w) * r0, Math.sin(w) * r0); c.lineTo(Math.cos(w) * r1, Math.sin(w) * r1); c.stroke(); } // grit thrown outward
    glow(c, '255,255,255', 20, 0, 240 * f, f); glow(c, '190,205,255', 60, 0, 420 * f, 0.5 * f);
  }
  c.restore();
}
// ---------- Long Haul: the charge of the Sledge goes on, and does not slow down ----------
// The front and the wall are those of any Sledge. The charge lasts as long as the card says and holds its speed all the way: no drag, no current, no pull. The
// ship comes out of it at full speed. From epic on the flight bends toward the nose, and the wall with it. It is still one shot (SHOT.charge): one part of a boss.
const HAUL = { blade: 40, turn: [0, 0, 90, 180], fade: 1.1, rgb: '214,222,255' }; // turn: degrees a second, by rarity. blade: how far beside the hull the blade is drawn. fade: how long the furrows stay
const sledgeTime = () => up('haul') ? cv('haul') : SLEDGE.t, haulLong = () => cv('haul') * SLEDGE.speed;
const sledgeFar = () => up('haul') ? haulLong() : sledgeLong(), sledgeDrag = () => ship.sledge > 0 ? SLEDGE.drag : 1; // how far a charge goes now; the drag, times this
const haulRate = () => up('haul') ? HAUL.turn[best(ranksOf('haul'))] * Math.PI / 180 : 0;
const sledgeLong = () => SLEDGE.speed * P.dragTau / SLEDGE.drag * (1 - Math.exp(-SLEDGE.t * SLEDGE.drag / P.dragTau)); // how far the plain charge goes
let furrows = [], furrowN = 0; // the two grooves a charge presses into the dust, one at each end of its wall: { x, y, ux, uy, t, id, n }, one every 26 units
function haulBend(vx, vy, dt) { // the flight one step on: turned to the nose, always as fast. The path preview asks here as well
  const a = Math.atan2(vy, vx), m = haulRate() * dt, b = a + clamp(wrapAngle(ship.a - a), -m, m); return [Math.cos(b) * ship.haul, Math.sin(b) * ship.haul];
}
function haulStep(dt) { // once a step, after drag, currents and pulls and before the ship moves
  if (!(ship.sledge > 0) || !ship.haul || game.state === 'dead') return;
  if (Math.hypot(ship.vx, ship.vy) < 0.75 * ship.haul || Math.cos(Math.atan2(ship.vy, ship.vx) - ship.haulA) < 0.6) { sledgeStop(); return; } // something has thrown it back since the last step
  [ship.vx, ship.vy] = haulBend(ship.vx, ship.vy, dt); ship.haulA = Math.atan2(ship.vy, ship.vx);
}
function haulGo() { ship.haulA = ship.a; sfx('haul', null, null, { t: ship.sledge }); }
function haulOut() { // the end of it, if nothing solid was in the way: the blade folds in and the ship flies on as fast
  const a = Math.atan2(ship.vy, ship.vx), c = Math.cos(a), s = Math.sin(a), x = mod(ship.x, WORLD_W), y = mod(ship.y, WORLD_H); sfx('haulOut'); logEvent({ k: 'haulout', speed: Math.round(ship.haul) });
  blasts.push({ x, y, age: 0, life: 0.3, R: 120, color: HAUL.rgb });
  for (let i = 0; i < 18; i++) { const w = a + (i % 2 ? 1 : -1) * rnd(0.5, 1.3), v = rnd(160, 520), o = (i % 2 ? 1 : -1) * rnd(20, 56); particles.push({ x: x - s * o, y: y + c * o, vx: ship.vx * 0.55 + Math.cos(w) * v, vy: ship.vy * 0.55 + Math.sin(w) * v, age: 0, life: rnd(0.25, 0.55), color: i % 3 ? '#d6deff' : '#ffffff', size: rnd(3, 7), spin: rnd(-12, 12) }); }
}
function haulBlade(c, off, k) { // with the ship, along its own axis: a plough blade at the bow, the mark of the card. What breaks the rocks is the wall ahead of it
  const w = SHIP_R + HAUL.blade; c.save(); c.rotate(off); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [l, a, col] of [[15, 0.2, HAUL.rgb], [6, 0.75, HAUL.rgb], [2.2, 1, '255,255,255']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * k).toFixed(3) + ')'; c.lineWidth = l; c.beginPath(); c.moveTo(-26, -w); c.quadraticCurveTo(20, -w * 0.72, 62, 0); c.quadraticCurveTo(20, w * 0.72, -26, w); c.stroke(); }
  for (const s of [-1, 1]) glow(c, HAUL.rgb, -26, s * w, 52, 0.8 * k); c.restore();
}
function drawWall(c, a, k) { // the wall of air itself, at the ship: the front that was struck, stretched along the flight. a: where the flight goes, k: how strong. As wide as what it breaks
  const at = (u, d) => { const o = u * SLEDGE.wall; c.lineTo(SLEDGE.lead * (1 - 0.6 * u * u) - d, o); }, bow = (d, w, col, al) => { c.fillStyle = 'rgba(' + col + ',' + (al * k).toFixed(3) + ')'; c.beginPath(); for (let i = 0; i <= 20; i++) at(i / 10 - 1, d); for (let i = 20; i >= 0; i--) { const u = i / 10 - 1; at(u, d + w * Math.pow(1 - u * u, 0.7) + 1.5); } c.closePath(); c.fill(); };
  c.save(); c.translate(ship.x, ship.y); c.rotate(a); c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(SLEDGE.lead, 0, -190, 0); g.addColorStop(0, 'rgba(205,216,255,' + (0.2 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(170,190,255,0)'); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 20; i++) at(i / 10 - 1, 0); c.lineTo(-190, SLEDGE.wall * 0.9); c.lineTo(-190, -SLEDGE.wall * 0.9); c.closePath(); c.fill(); // the pressed air behind it
  bow(-8, 64, '170,190,255', 0.26); bow(-3, 34, '214,224,255', 0.5); bow(0, 13, '255,255,255', 0.95); bow(52, 10, '190,204,255', 0.3);
  c.lineCap = 'round'; c.lineWidth = 2.5; for (let i = 0; i < 14; i++) { const u = ((i + hash(i, 3, stepCount >> 2)) / 14 * 2 - 1) * 0.96, l = 30 + 90 * hash(i, 5, stepCount >> 2), x = SLEDGE.lead * (1 - 0.6 * u * u) - 20 - 70 * hash(i, 7, stepCount >> 2); c.strokeStyle = 'rgba(235,240,255,' + ((0.2 + 0.4 * hash(i, 9, stepCount >> 2)) * k).toFixed(3) + ')'; c.beginPath(); c.moveTo(x, u * SLEDGE.wall); c.lineTo(x - l, u * SLEDGE.wall); c.stroke(); } // grit that streams through it
  c.restore();
}
function drawFurrows(c, nx, ny) { // two grooves in the dust, dark with a white lip, that fill up again, and the powder between them. In five shades, each side one stroke of the brush for each
  for (const q of furrows) { if (q.n % 2) continue; const t = simTime - q.t, f = clamp(t / 0.08, 0, 1) * clamp(1 - t / HAUL.fade, 0, 1), x = nx(q.x), y = ny(q.y); for (let i = 0; i < 3; i++) { const o = (hash(q.n, i, 1) - 0.5) * 1.8 * SLEDGE.wall, l = 40 * (hash(q.n, i, 2) - 0.5), z = (20 + 30 * hash(q.n, i, 3)) * (0.7 + 0.8 * t); c.fillStyle = 'rgba(' + (hash(q.n, i, 4) < 0.4 ? '150,152,160' : '92,94,102') + ',' + (0.18 * f).toFixed(3) + ')'; c.beginPath(); c.arc(x - q.uy * o + q.ux * l, y + q.ux * o + q.uy * l, z, 0, 6.2832); c.fill(); } }
  const N = 5, w = SLEDGE.wall, shade = Array.from({ length: N }, () => []);
  for (let i = 1; i < furrows.length; i++) { const p = furrows[i - 1], q = furrows[i]; if (p.id !== q.id) continue; const x0 = nx(p.x), y0 = ny(p.y), x1 = nx(q.x), y1 = ny(q.y); if (Math.abs(x1 - x0) + Math.abs(y1 - y0) > 200) continue; shade[Math.min(N - 1, Math.floor(N * (simTime - q.t) / HAUL.fade))].push([p, q, x0, y0, x1, y1]); }
  c.save(); c.lineCap = 'butt';
  for (const [l, a, col, o] of [[11, 0.5, '6,8,12', 0], [7, 0.22, HAUL.rgb, 0], [2.4, 0.95, '240,244,255', 5]]) for (let i = 0; i < N; i++) { if (!shade[i].length) continue; c.strokeStyle = 'rgba(' + col + ',' + (a * (1 - i / N)).toFixed(3) + ')'; c.lineWidth = l; c.beginPath();
    for (const [p, q, x0, y0, x1, y1] of shade[i]) for (const s of [-1, 1]) { const d = s * (w + o); c.moveTo(x0 - p.uy * d, y0 + p.ux * d); c.lineTo(x1 - q.uy * d, y1 + q.ux * d); } c.stroke(); }
  c.restore();
}
function haulSight(c) { // while a Sledge is on a button: the lane the charge would clear, and where it ends
  if (!up('haul') || ship.sledge > 0) return; const s = [ship.alt, ship.alt2].findIndex(q => q.type === 'sledge' && q.n > 0); if (s < 0) return;
  const L = Math.max(SLEDGE.speed, Math.hypot(ship.vx, ship.vy)) * cv('haul'), w = SLEDGE.wall, q = (s ? ship.altWait2 : ship.altWait) > 0 ? 0.4 : 1; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a);
  const g = c.createLinearGradient(80, 0, L, 0); g.addColorStop(0, 'rgba(' + HAUL.rgb + ',0)'); g.addColorStop(0.2, 'rgba(' + HAUL.rgb + ',' + 0.24 * q + ')'); g.addColorStop(1, 'rgba(' + HAUL.rgb + ',' + 0.34 * q + ')');
  c.strokeStyle = g; c.lineWidth = 2; c.setLineDash([26, 14]); c.beginPath(); for (const o of [-w, w]) { c.moveTo(80, o); c.lineTo(L, o); } c.stroke(); c.setLineDash([]);
  c.strokeStyle = 'rgba(' + HAUL.rgb + ',' + 0.6 * q + ')'; c.lineWidth = 3; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(L - 26, -w); c.lineTo(L + 10, 0); c.lineTo(L - 26, w); c.stroke(); c.restore();
}
// ---------- the forge: shots made out of play ----------
// Shell Forge: a Blast that breaks cv('forge') rocks, both beats and the pieces counted, makes a Lance shot. The Blast itself is not changed, it is only
// counted. The brakes, for every card that makes shots: one forged shot a WAVE, all such cards together (a wave flown again after a lost ship is the same
// wave), and none for a weapon that has FORGE.most shots already. What was found is never touched. These cards bring no floor of shots (armFloor).
const FORGE = { most: 5, hot: '255,150,70', show: 0.8 }; // most: no forged shot for a weapon with this many. show: how long the count of a Blast stays when it is over
let casts = [], slugs = []; // casts: Blasts being counted, { x, y, n, need, t, end, made }. slugs: made shots on their way to the ship, { type, x, y, age, life }
let castNow = null; // the Blast whose beat is running: destroyRock counts into it
const forgeOpen = () => !game.title && GEAR.forged !== game.wave; // has this wave still its shot to give?
const forgeRoom = t => armCount(t) < FORGE.most;
function forgeShot(t, by, x, y, n) { // one shot of weapon t. n: what it took, for the recording
  if (!forgeOpen() || !forgeRoom(t)) return false; GEAR.forged = game.wave; const to = slotAdd(t, 1);
  if (to < 2) slotFlash(to); game.barFlash = t; game.barFlashT = 0.9; if (slotOut) { game.rackT = simTime; showHint('lanceback'); }
  slugs.push({ type: t, x, y, age: 0, life: 0.55 }); foeSay(tr('say.forged', { weapon: armName(t) }), PICK[t].col); { const w = particles[particles.length - 1]; w.life = 1.4; w.y = mod(ship.y - 64, WORLD_H); } // clear of the ore figures
  burst(x, y, 26, 460, '#ffb066', 0.55); burst(x, y, 12, 300, PICK[t].col, 0.6); logEvent({ k: 'forge', by, type: t, n: armCount(t), to, rocks: n }); return true;
}
// Gunsmith: every cv('smith') large or medium rocks the ship itself breaks make one shot for the weapon fired last. What counts is a paid or free ram
// by the hull or by the edge of a Sideswipe. What does not: small rocks, the pieces of a Clean Break or of Heavy Bow, what Plough, Hot Rubble, a Sledge or a
// Shockwave crush, and rams that bounce. Once the wave has had its shot nothing is counted until the next, so nothing can be saved up; an unfinished count stays.
const SMITH = { show: 1.7, near: 2 }; // show: how long the notches stay after a ram. near: with this many left they stay on
const forgeKnown = t => armCount(t) > 0 || !!(game.run.fired && game.run.fired[t]); // a weapon this pilot has, or has fired in this run
function forgeFor() { // the weapon that was fired last, or if that is full, the one with the fewest shots that still has room. Among equals the one that is nearest to hand: first button, second, rack, then those that are empty
  const last = game.run.last; if (last && forgeKnown(last) && forgeRoom(last)) return last; const l = [...new Set([ship.alt, ship.alt2, ...ship.rack].filter(s => s.n > 0).map(s => s.type).concat(Object.keys(SLOT)))].filter(t => forgeKnown(t) && forgeRoom(t));
  return l.reduce((p, t) => p === null || armCount(t) < armCount(p) ? t : p, null);
}
function smithRam(r) { // the ship has just broken a rock by ramming it
  if (!up('smith') || r.size < 2 || !forgeOpen()) return; const need = cv('smith'), t = forgeFor(); GEAR.smith = Math.min(need, GEAR.smith + 1); GEAR.smithT = SMITH.show;
  if (GEAR.smith >= need && t && forgeShot(t, 'ram', mod(r.x, WORLD_W), mod(r.y, WORLD_H), need)) { GEAR.smith = 0; sfx('gunsmith'); } else sfx('smithTick', null, null, { k: GEAR.smith / need }); // with every weapon full the count waits at its end
  if (t) for (let i = 0; i < 5; i++) { const a = ship.a + Math.PI + rnd(-0.8, 0.8); particles.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), vx: ship.vx * 0.8 + Math.cos(a) * rnd(120, 300), vy: ship.vy * 0.8 + Math.sin(a) * rnd(120, 300), age: 0, life: rnd(0.2, 0.4), color: i % 2 ? '#ffb066' : PICK[t].col, size: rnd(2, 5), spin: 9 }); }
}
function smithNotches(c, off) { // with the ship, on the side away from its flight: one notch for each rock that is needed, lit in the colour of the weapon that will get the shot
  if (!up('smith') || !forgeOpen()) return; const need = cv('smith'), n = GEAR.smith, near = need - n <= SMITH.near && n > 0, k = Math.max(clamp(GEAR.smithT / 0.4, 0, 1), near ? 0.75 : 0), t = k > 0 ? forgeFor() : null; if (!t) return;
  const h = 1.2, w = 2 * h / need, R = 70, hot = clamp((GEAR.smithT - SMITH.show + 0.25) / 0.25, 0, 1), arc = (i, r) => { c.moveTo(Math.cos((i + 0.14) * w - h) * r, Math.sin((i + 0.14) * w - h) * r); c.arc(0, 0, r, (i + 0.14) * w - h, (i + 0.86) * w - h); };
  c.save(); c.rotate(off + Math.PI); c.lineCap = 'butt'; c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(12,14,20,' + (0.6 * k).toFixed(3) + ')'; c.lineWidth = 11; c.beginPath(); c.arc(0, 0, R, -h, h); c.stroke();
  c.strokeStyle = 'rgba(190,200,214,' + (0.4 * k).toFixed(3) + ')'; c.lineWidth = 5; c.beginPath(); for (let i = n; i < need; i++) arc(i, R); c.stroke();
  c.strokeStyle = 'rgba(' + PICK[t].rgb + ',' + k.toFixed(3) + ')'; c.lineWidth = 7; c.beginPath(); for (let i = 0; i < n; i++) arc(i, R); c.stroke(); c.globalCompositeOperation = 'lighter';
  if (hot > 0 && n) { c.strokeStyle = 'rgba(255,240,215,' + hot.toFixed(3) + ')'; c.lineWidth = 7 + 8 * hot; c.beginPath(); arc(n - 1, R); c.stroke(); }
  if (near) { c.strokeStyle = 'rgba(' + FORGE.hot + ',' + (0.35 + 0.35 * Math.sin(simTime * 10)).toFixed(3) + ')'; c.lineWidth = 9; c.beginPath(); for (let i = n; i < need; i++) arc(i, R); c.stroke(); } c.restore();
}
function castNew(x, y) { // a Blast goes off: is it worth counting?
  if (!up('forge') || !forgeOpen() || !forgeRoom('lance')) return null; const q = { x, y, n: 0, need: cv('forge'), t: 0, end: 0, made: false }; casts.push(q); return q;
}
function castBeat(q, beat, last) { // one beat of it. beat() is the Blast's own work
  castNow = q; try { beat(); } finally { castNow = null; }
  if (!q) return; if (!q.made && q.n >= q.need && forgeShot('lance', 'blast', q.x, q.y, q.n)) { q.made = true; sfx('shellForge', q.x, q.y); } if (last) q.end = 1e-6;
}
function forgeStep(dt) {
  if (GEAR.smithT > 0) GEAR.smithT -= dt;
  for (let i = casts.length - 1; i >= 0; i--) { const q = casts[i]; q.t += dt; if (q.end > 0 ? (q.end += dt) >= FORGE.show : q.t > 2) casts.splice(i, 1); } // 2 s: a Blast that was cut off by a lost ship never gets its second beat
  for (let i = slugs.length - 1; i >= 0; i--) { const q = slugs[i]; if ((q.age += dt) < q.life) continue; slugs.splice(i, 1); blasts.push({ x: mod(ship.x, WORLD_W), y: mod(ship.y, WORLD_H), age: 0, life: 0.32, R: 95, color: PICK[q.type].rgb }); }
}
function drawCast(c, q, x, y) { // round the middle of the Blast: a ring that closes with every rock, and the count. It closes white hot, or cools and is gone
  const k = clamp(q.n / q.need, 0, 1), f = q.end > 0 ? clamp(1 - q.end / FORGE.show, 0, 1) : 1, R = 84 + (q.made ? 70 * (1 - f) : 0), cold = q.end > 0 && !q.made, rgb = q.made ? '255,236,200' : cold ? '150,140,150' : FORGE.hot; if (!q.n) return;
  c.save(); c.translate(x, y); c.lineCap = 'butt'; c.strokeStyle = 'rgba(12,14,20,' + (0.6 * f).toFixed(3) + ')'; c.lineWidth = 13; c.beginPath(); c.arc(0, 0, R, 0, 6.2832); c.stroke();
  for (const [w, a] of [[15, 0.25], [7, 1]]) { c.strokeStyle = 'rgba(' + rgb + ',' + (a * f).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, -1.5708, -1.5708 + 6.2832 * k); c.stroke(); }
  c.globalCompositeOperation = 'lighter'; if (!cold) glow(c, FORGE.hot, 0, 0, (q.made ? 420 : 250) * f, 0.55 * f); c.globalCompositeOperation = 'source-over';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 38px ' + FONT; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = 'rgba(12,14,20,' + (0.75 * f).toFixed(3) + ')'; c.fillStyle = 'rgba(' + (cold ? '190,184,190' : '255,244,228') + ',' + f.toFixed(3) + ')';
  c.strokeText(q.n, 0, -7); c.fillText(q.n, 0, -7); c.font = '600 16px ' + FONT; c.strokeText('/ ' + q.need, 0, 20); c.fillText('/ ' + q.need, 0, 20); c.restore();
}
function drawSlug(c, q, nx, ny) { // the shot flies from where it was made to the ship, glowing in the colour of its weapon
  const at = u => { const e = clamp(u, 0, 1), s = e * e * (3 - 2 * e); return [nx(mod(q.x + wrapDelta(ship.x - q.x, WORLD_W) * s, WORLD_W)), ny(mod(q.y + wrapDelta(ship.y - q.y, WORLD_H) * s, WORLD_H)) - 46 * Math.sin(Math.PI * e)]; };
  const u = q.age / q.life, [x, y] = at(u), rgb = PICK[q.type].rgb; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (let i = 1; i < 9; i++) { const [a, b] = at(u - 0.022 * (i - 1)), [d, e] = at(u - 0.022 * i); if (Math.abs(a - d) + Math.abs(b - e) > 400) break; c.strokeStyle = 'rgba(' + (i < 3 ? '255,246,232' : rgb) + ',' + (0.85 * (1 - i / 9)).toFixed(3) + ')'; c.lineWidth = 15 * (1 - i / 10); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
  glow(c, FORGE.hot, x, y, 150, 0.7 * (1 - u)); glow(c, rgb, x, y, 130, 0.9); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(12,14,20,0.72)'; c.beginPath(); c.arc(x, y, 23, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(' + rgb + ',1)'; c.lineWidth = 2.5; c.stroke(); c.restore(); upIcon(q.type, x, y, 30, '#ffffff');
}
// ---------- Parting Shot: the last shot of a weapon goes off twice ----------
// When a button runs dry the same weapon fires once more LASTS.wait later, wherever the nose points then, and it costs nothing. Everything is in it that is in
// any shot of that weapon: forks, ring, turn, charge, recoil. It is the same shot (SHOT), so both together break one part of a boss. The second one is not a
// last shot itself. So often a wave: cv('parting'), every time in gold; a wave flown again after a lost ship is the same wave. A ship that is lost takes it along.
const LASTS = { wait: 0.4, always: 3 }; // always: the rarity from which there is no limit
let echoes = []; // second shots on their way: { type, shot, slot, t, a }
const lastAll = () => up('parting') ? best(ranksOf('parting')) >= LASTS.always ? Infinity : cv('parting') : 0;
const lastLeft = () => Math.max(0, lastAll() - (GEAR.lastW === game.wave ? GEAR.lastN : 0));
function lastFired(type, shot, slot) { // a weapon has just fired its last shot
  if (!(lastLeft() > 0) || game.title) return; if (GEAR.lastW !== game.wave) { GEAR.lastW = game.wave; GEAR.lastN = 0; } GEAR.lastN++;
  echoes.push({ type, shot, slot, t: LASTS.wait, a: ship.a }); sfx('parting'); showHint('parting');
}
function echoStep(dt) { // once a step, before the ship moves
  if (!echoes.length) return; if (game.state === 'dead') { echoes = []; return; }
  for (const q of echoes.slice()) { if ((q.t -= dt) > 1e-6) continue; echoes.splice(echoes.indexOf(q), 1); if (q.type === 'sledge') sledgeStop(true); // a new charge, from here
    logEvent({ k: 'parting', type: q.type, turn: Math.round(Math.abs(wrapAngle(ship.a - q.a)) * 180 / Math.PI) }); firedLeft = 0; firedBy = q.slot; ARMS[q.type](Math.cos(ship.a), Math.sin(ship.a), q.shot);
    const x = mod(ship.x, WORLD_W), y = mod(ship.y, WORLD_H); blasts.push({ x, y, age: 0, life: 0.3, R: 90, color: PICK[q.type].rgb }); burst(x, y, 10, 380, PICK[q.type].col, 0.35); }
}
function lastPips(c) { // with the ship, along its own axis. Two shells beside the button's side of the hull while the shot in that button is the last and would go off twice
  if (!up('parting') || !(lastLeft() > 0)) return; c.save(); c.globalCompositeOperation = 'source-over'; c.lineCap = 'round';
  for (const i of [0, 1]) { const s = slotOf(i); if (s.n !== 1) continue; const y = i ? 58 : -58, q = 0.75 + 0.25 * Math.sin(simTime * 7); // the first button to the left of the nose, the second to the right
    for (const x of [-9, 9]) { c.strokeStyle = 'rgba(12,14,20,0.6)'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x, y + 7); c.stroke(); c.strokeStyle = 'rgba(' + PICK[s.type].rgb + ',' + q.toFixed(3) + ')'; c.lineWidth = 5; c.stroke(); } } c.restore();
}
function echoSight(c) { // between the two shots: a ring that closes on the ship until the second goes off, and where it will go
  for (const q of echoes) { const u = clamp(1 - q.t / LASTS.wait, 0, 1), rgb = PICK[q.type].rgb, R = 118 - 70 * u; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const [w, a, col] of [[13, 0.25, rgb], [5, 1, rgb], [1.8, 1, '255,255,255']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * (0.45 + 0.55 * u)).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); for (let i = 0; i < 4; i++) { const h = 0.4 + 0.36 * u, m = Math.PI / 4 + i * Math.PI / 2; c.moveTo(Math.cos(m - h) * R, Math.sin(m - h) * R); c.arc(0, 0, R, m - h, m + h); } c.stroke(); }
    const back = q.type === 'backdraft' ? -1 : 1, L = back < 0 ? BACK.len : q.type === 'scatter' ? 560 * chokeLong() : q.type === 'sledge' ? sledgeFar() - 40 : 900, h = q.type === 'scatter' ? 0.475 : back < 0 ? flameHalf() : 0, g = c.createLinearGradient(0, 0, back * L, 0); g.addColorStop(0.1, 'rgba(' + rgb + ',0)'); g.addColorStop(0.25, 'rgba(' + rgb + ',' + (0.4 + 0.5 * u).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.strokeStyle = g; c.lineWidth = 3.5; c.beginPath(); for (const a of h ? [-h, h] : [0]) { c.moveTo(back * 70 * Math.cos(a), 70 * Math.sin(a)); c.lineTo(back * L * Math.cos(a), L * Math.sin(a)); } c.stroke(); c.restore(); }
}
function sledgeStop(again) { if (!(ship.sledge > 0)) return; if (!again) swingLater(SHOT.charge); // Second Swing
  logEvent({ k: 'sledged', rocks: game.sledged || 0, s: +(sledgeTime() - ship.sledge).toFixed(2), of: ship.haul ? sledgeTime() : undefined }); ship.sledge = ship.haul = 0; SHOT.end = simTime; }
function armsStep(dt) { // once a step, before the ship moves
  if (ship.loudT > 0) ship.loudT -= dt; ship.loud = ship.loudT > 0 ? 1 : 0;
  if (ship.surge > 0) ship.surge -= dt; if (GEAR.roll > 0 && (GEAR.rollT -= dt) <= 0) rollEnd('time');
  if (ship.sledge > 0) { if (ship.sledge <= dt) { if (ship.haul) haulOut(); sledgeStop(); } else ship.sledge -= dt;
    if (Math.random() < 0.7) { const v = Math.atan2(ship.vy, ship.vx) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 1); particles.push({ x: mod(ship.x + Math.cos(ship.a) * 20, WORLD_W), y: mod(ship.y + Math.sin(ship.a) * 20, WORLD_H), vx: ship.vx * 0.35 + Math.cos(v) * 260, vy: ship.vy * 0.35 + Math.sin(v) * 260, age: 0, life: rnd(0.2, 0.45), color: '#d9dbe2', size: rnd(2, 6), spin: 9 }); } }
  while (furrows.length && simTime - furrows[0].t > HAUL.fade) furrows.shift();
  for (let i = fronts.length - 1; i >= 0; i--) if ((fronts[i].age += dt) >= fronts[i].life) fronts.splice(i, 1);
  deepStep(dt); forgeStep(dt); echoStep(dt); burnStep(dt); laneStep(dt); if (GEAR.brake > 0) GEAR.brake -= dt; for (let i = skids.length - 1; i >= 0; i--) if ((skids[i].age += dt) >= skids[i].life) skids.splice(i, 1);
  for (let i = ringStars.length - 1; i >= 0; i--) { const q = ringStars[i]; q.x = mod(q.x + q.vx * dt, WORLD_W); q.y = mod(q.y + q.vy * dt, WORLD_H); if ((q.age += dt) >= q.life) ringStars.splice(i, 1); }
  for (let i = jets.length - 1; i >= 0; i--) { const j = jets[i]; j.age += dt; if (j.age < 0.2) { const k = 1 - j.age / 0.2, bx = ship.x + Math.cos(j.a) * 22, by = ship.y + Math.sin(j.a) * 22; j.x += wrapDelta(bx - j.x, WORLD_W) * Math.min(1, 12 * k * dt + (j.age < 0.07 ? 1 : 0)); j.y += wrapDelta(by - j.y, WORLD_H) * Math.min(1, 12 * k * dt + (j.age < 0.07 ? 1 : 0)); } // it burns at the bell for a moment, then the ship leaves it behind
    if (j.age >= j.life) jets.splice(i, 1); }
}
function sledgeFoes() { // before the enemies take their own step: what the wall meets, what still dies under the hull, and what ends the run. Anything not named here ends it, by an ordinary ram.
  if (!(ship.sledge > 0)) return; sledgeWall(); const wide = 4;
  for (const e of enemies.slice()) {
    if (e.state === 'wait') continue; const F = FOES[e.kind];
    let dies = (SLEDGE_DIE[e.kind] && !e.lead) || (e.kind === 'burr' && e.fold > 0), hit = foeDist(e, ship) < e.r + SHIP_R + (dies ? wide : e.kind === 'burr' ? 14 : e.kind === 'anchor' ? 12 : 4);
    if (e.kind === 'threader') { hit = false; for (let k = 0; k < e.seg.length && !hit; k++) { const o = e.seg[k], sx = wrapDelta(ship.x - o.x, WORLD_W), sy = wrapDelta(ship.y - o.y, WORLD_H), sd = Math.hypot(sx, sy) || 1e-6; const nose = k === 0 && (sx * Math.cos(o.a) + sy * Math.sin(o.a)) / sd > 0.62; if (sd < (k ? 14 : 18) + SHIP_R + (nose ? 4 : wide)) { hit = true; dies = !nose; } } }
    else if (F && F.sledge) { const q = F.sledge(e); hit = !!q; dies = q === 'die'; }
    if (!hit) continue;
    if (!dies) { sledgeStop(); return; }
    hurtShip(6, 'ram:machine'); killEnemy(e, 'sledge');
  }
}
function armsGlow(c) { // with the ship, along its own axis: what is fitted and ready shows on the hull
  c.globalCompositeOperation = 'lighter'; const sp = Math.hypot(ship.vx, ship.vy), off = wrapAngle(Math.atan2(ship.vy, ship.vx) - ship.a);
  if (up('plough') && sp >= cv('plough') && !(ship.sledge > 0)) { const q = clamp((sp - cv('plough')) / 120, 0.35, 1); c.save(); c.rotate(off); c.lineCap = 'round'; // Plough: a faint standing arc
    for (const [r, w, a] of [[52, 5, 0.12], [52, 1.8, 0.5]]) { c.strokeStyle = 'rgba(226,214,190,' + (a * q).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); c.arc(-4, 0, r, -0.75, 0.75); c.stroke(); } c.restore(); }
  if (cleanAt(sp) && !(ship.sledge > 0)) { const q = clamp((sp + ramEase() - cv('clean')) / 150, 0.7, 1); c.save(); c.rotate(off); c.lineCap = 'round'; c.lineJoin = 'miter'; // Clean Break: fast enough, and the bow has an edge
    for (const [w, a, col] of [[12, 0.22, '120,190,255'], [3.4, 1, '240,248,255']]) { c.strokeStyle = 'rgba(' + col + ',' + (a * q).toFixed(3) + ')'; c.lineWidth = w; c.beginPath(); c.moveTo(42, -26); c.lineTo(69, 0); c.lineTo(42, 26); c.stroke(); } c.restore(); }
  if (slide.show > 0 && up('swipe')) slideEdge(c, off); // Sideswipe
  smithNotches(c, off); lastPips(c); c.globalCompositeOperation = 'lighter'; laneRim(c, off); rollRing(c); pinRing(c); thunderCone(c, off); if (GEAR.brake > 0) brakeRim(c, off); // Handbrake: the next ram is free
  if (ship.surge > 0) glow(c, '190,150,255', -30, 0, 240 * ship.surge / 0.45, 0.8 * ship.surge / 0.45); // Undertow has just thrown it
  if (ship.sledge > 0) {
    const k = Math.min(1, ship.sledge / 0.18), t = simTime; if (ship.haul) haulBlade(c, off, k);
    for (const [w, l, col] of [[15, 190, 'rgba(120,150,255,0.32)'], [9, 150, 'rgba(205,215,255,0.6)'], [4, 105, 'rgba(255,255,255,0.95)']]) { const q = l * (0.88 + 0.12 * Math.sin(t * 90)) * k; c.fillStyle = col; c.beginPath(); c.moveTo(-24, -w); c.quadraticCurveTo(-24 - q * 0.4, -w * 0.9, -24 - q, 0); c.quadraticCurveTo(-24 - q * 0.4, w * 0.9, -24, w); c.closePath(); c.fill(); }
    glow(c, '170,190,255', -40, 0, 190 * k, 0.8); glow(c, '255,255,255', 30, 0, 92 * k, 1); glow(c, '215,225,255', 26, 0, 190 * k, 0.55 * k);
    c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const g = 40 + i * 9, sw = 30 + i * 17; c.strokeStyle = 'rgba(235,238,248,' + ((0.85 - 0.19 * i) * k).toFixed(3) + ')'; c.lineWidth = 4.5 - 0.9 * i; c.beginPath(); c.moveTo(g - 62 - i * 16, -sw); c.quadraticCurveTo(g + 24 - i * 5, 0, g - 62 - i * 16, sw); c.stroke(); } // dust pressed into a cone on the bow
  }
  c.globalCompositeOperation = 'source-over';
}
function armsReset() { deepReset(); echoes = []; burning = null; lanes = []; GEAR.lane = false; GEAR.lastW = -1; GEAR.lastN = 0; casts = []; slugs = []; castNow = null; GEAR.forged = -1; GEAR.smith = GEAR.smithT = 0; SHOT.charge = null; SLEDGED.clear(); furrows = []; cuts = []; slide.on = false; slide.show = 0; ship.haul = ship.sledge = ship.loudT = ship.loud = ship.surge = 0; GEAR.hinge = GEAR.slide = GEAR.roll = GEAR.rollT = GEAR.brake = 0; GEAR.braked = -1; GEAR.bent = []; jets = []; fronts = []; ringStars = []; skids = []; crushQueue.length = 0; }
function botArm(t, objs, inLine, cluster, sentryAhead) { // whether the bot fires a pickup weapon of kind t now
  const ca = Math.cos(ship.a), sa = Math.sin(ship.a);
  if (t === 'backdraft') { if (botBrake(objs)) return true; let n = 0; if (up('slow') && !burning) { const h = Math.cos(flameHalf()); for (const o of objs) if (o.k === 'rock' && Math.hypot(o.x, o.y) - (o.r || 0) < 330 && -(o.x * ca + o.y * sa) > Math.hypot(o.x, o.y) * h) n += o.size; if (n >= 5) return true; n = 0; } for (const o of objs) if ((o.k === 'hound' || (o.k === 'foe' && o.shoot)) && Math.hypot(o.x, o.y) < 330 && -(o.x * ca + o.y * sa) > Math.hypot(o.x, o.y) * 0.92) n++; return n >= 1; }
  if (t === 'sledge') { const far = sledgeFar(), side = SLEDGE.wall; let n = 0; for (const o of objs) { const al = o.x * ca + o.y * sa, off = Math.abs(o.x * sa - o.y * ca), rock = o.k === 'rock', near = al > 0 && Math.hypot(o.x, o.y) - (o.r || 0) < SLEDGE.reach * 0.9 && off < al * 0.8;
    if (near && o.k === 'hound') n += 2; if (rock && near) n += o.size; else if (al > 0 && al < far && off < (o.r || 0) + (rock ? 20 + side : 20)) { if (rock) n += o.size; else if (o.k !== 'hound' && o.k !== 'ore' && o.k !== 'pickup' && !SHOCK_KILL[o.k]) return false; } } return n >= 10; }
  if (t === 'scatter' && up('ring')) { let n = 0; for (const o of objs) if ((o.k === 'rock' || o.k === 'hound' || o.shoot) && Math.hypot(o.x, o.y) - (o.r || 0) < 0.8 * ringReach(ringRank())) n += o.k === 'rock' ? 1 : 1.5; if (n >= 5) return true; } // in the middle of things, wherever the nose points
  return inLine && (sentryAhead || cluster >= 3);
}
