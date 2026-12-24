// Thrust: what the ship shows of the things that act on it, and what other things show of what the ship can do to them.
// One family, so that it only has to be learned once: an arc over the ship is something it is in, an arc under the ship is
// something that holds it back, green corner marks round a thing mean "run into it now", a red crossed ring means "not with the ship".
// Everything here reads the state of the game when it draws and keeps nothing of its own, so it cannot disagree with it.
'use strict';

// ---------- one line of advice at the ship, once a run ----------
function shipTip(id, key) { // tip.ID in lang-en.js, or another key. The same place and look as the tip of Hush
  if (BOT.on || game.title || !game.run) return; const told = game.run.told || (game.run.told = {}); if (told[id]) return;
  told[id] = 1; HUSHTIP.t = HUSHTIP.life; HUSHTIP.key = key || 'tip.' + id;
}

// ---------- the pieces ----------
const CUE = { r: 66, font: 'px system-ui, sans-serif', going: 'rgba(125,255,176,' };
// An arc of segments at the ship. low: under it instead of over it. k: how much is lit. word above or below, sub in smaller type.
function cueArc(c, x, y, o) {
  if (skin('cue', c, x, y, o)) return;
  const n = 12, a0 = (o.low ? 0.08 : -0.42) * 6.2832, a1 = (o.low ? 0.42 : -0.08) * 6.2832, st = (a1 - a0) / n, side = o.low ? 1 : -1;
  c.save(); c.translate(x, y); c.lineCap = 'butt'; c.strokeStyle = 'rgba(8,11,16,0.75)'; c.lineWidth = 17; c.beginPath(); c.arc(0, 0, CUE.r, a0 - 0.05, a1 + 0.05); c.stroke(); c.lineWidth = 10;
  for (let i = 0; i < n; i++) { const j = o.low ? n - 1 - i : i, a = a0 + j * st + 0.022, b = a0 + (j + 1) * st - 0.022, f = clamp(o.k * n - i, 0, 1); // both arcs fill from the left
    c.strokeStyle = 'rgba(' + o.rgb + ',0.20)'; c.beginPath(); c.arc(0, 0, CUE.r, a, b); c.stroke();
    if (f > 0) { c.strokeStyle = o.lit || 'rgba(' + o.rgb + ',0.95)'; c.beginPath(); if (o.low) c.arc(0, 0, CUE.r, b - (b - a) * f, b); else c.arc(0, 0, CUE.r, a, a + (b - a) * f); c.stroke(); } }
  if (o.mark !== undefined) { const a = o.low ? a1 - (a1 - a0) * o.mark : a0 + (a1 - a0) * o.mark; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(Math.cos(a) * (CUE.r - 9), Math.sin(a) * (CUE.r - 9)); c.lineTo(Math.cos(a) * (CUE.r + 9), Math.sin(a) * (CUE.r + 9)); c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,11,16,0.8)'; c.lineWidth = 5; c.font = '700 17' + CUE.font; c.strokeText(o.word, 0, side * 88); c.fillStyle = o.tint; c.fillText(o.word, 0, side * 88);
  if (o.sub) { c.font = '600 14' + CUE.font; c.strokeText(o.sub, 0, side * 107); c.fillStyle = 'rgba(232,238,246,0.9)'; c.fillText(o.sub, 0, side * 107); }
  c.restore();
}
// Four corner marks that point in. go: a ram from here, at this speed and heading, does it.
function cueMarks(c, x, y, q, go, rgb) {
  const p = 0.5 + 0.5 * Math.sin(simTime * 4), r = q + (go ? 0 : 6) + 7 * p; c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = go ? CUE.going + '0.95)' : 'rgba(' + (rgb || '255,214,160') + ',0.45)'; c.lineWidth = go ? 5.5 : 3; c.beginPath();
  for (let i = 0; i < 4; i++) { const a = 0.7854 + i * 1.5708, u = Math.cos(a), v = Math.sin(a); c.moveTo(u * (r + 11) - v * 11, v * (r + 11) + u * 11); c.lineTo(u * r, v * r); c.lineTo(u * (r + 11) + v * 11, v * (r + 11) - u * 11); } c.stroke(); c.restore();
}

// ---------- Slipstream ----------
// The ship is carried like everything else, and an engine that pushes the way the current runs pushes half as hard again.
// STREAM itself is in index.html. far: out of the pilot's sight only a hard rock breaks one, or the fast rocks would win the wave alone. caught: a Hound near the ship that gets into the current tumbles: it cannot steer or bite, a slow ram
// breaks it, and so does a rock it is thrown on. snag: a rock that stands still in the current, for them to be thrown on.
const FLOWS = { tail: 0.5, rgb: '96,196,255', col: '#8fd8ff', near: 850, steer: 0.18, settle: 0.5, ram: 100, rock: 220, far: 700, snags: 7, back: 7 };
const flowIn = { k: 0, on: false, t: 0, u: 0, v: 0 }; // what the ship feels: how far it is in, 0 to 1
const streamTail = (x, y, ca, sa) => { if (!game.stream) return 1; const fl = flowAt(mod(x, WORLD_W), mod(y, WORLD_H)); return fl.s <= 0 ? 1 : 1 + FLOWS.tail * fl.s * Math.max(0, (fl.u * ca + fl.v * sa) / STREAM.speed); };
function streamShip(dt, alive) { // once a step, after the ship has moved
  if (!game.stream || game.title) { flowIn.k = 0; flowIn.on = false; return; }
  const fl = flowAt(mod(ship.x, WORLD_W), mod(ship.y, WORLD_H)), s = alive ? fl.s : 0; flowIn.u = fl.u; flowIn.v = fl.v;
  flowIn.k += (s - flowIn.k) * (1 - Math.exp(-dt * 8));
  if (!flowIn.on && s > 0.6) { flowIn.on = true; flowIn.t = simTime; if (game.state === 'play') { sfx('streamIn'); logEvent({ k: 'flowin', speed: Math.round(Math.hypot(ship.vx, ship.vy)) }); shipTip('flow', waveNow().hounds ? 'tip.flow.hounds' : 'tip.flow'); } }
  else if (flowIn.on && s < 0.2) { flowIn.on = false; if (alive) { sfx('streamOut'); logEvent({ k: 'flowout', t1: +(simTime - flowIn.t).toFixed(1), speed: Math.round(Math.hypot(ship.vx, ship.vy)) }); } }
}
const caught = e => game.stream && !(e.lead && e.stun > 0) && foeDist(e, ship) < FLOWS.near && flowAt(e.x, e.y).s > 0.5;
function streamHounds(dt) { // after the Hounds have moved
  for (const e of enemies) if (e.kind === 'hound') { const was = e.caught > 0;
    if (caught(e)) { e.caught = 0.3; if (!was) { e.roll = (e.id % 2 ? 1 : -1) * rnd(7, 11); if (foeOnScreen(e, 0)) sfx('houndTumble', e.x, e.y); logEvent({ k: 'swept' }); } } else if (e.caught > 0) e.caught -= dt;
    if (e.caught > 0) { const fl = flowAt(e.x, e.y), k = 1 - Math.exp(-dt / FLOWS.settle); e.vx += (fl.u - e.vx) * k; e.vy += (fl.v - e.vy) * k; e.a += e.roll * dt; } else if (foeDist(e, ship) < FLOWS.near) carry(e, dt); } // far from the ship they swim across it: the current is the pilot's to use, and does not win the wave alone
}
function snagRock(r, dt) { // it stands: whatever bumps it, it goes back to its place
  r.vx = r.vy = 0; r.x = mod(r.x + wrapDelta(r.snag[0] - r.x, WORLD_W) * dt, WORLD_W); r.y = mod(r.y + wrapDelta(r.snag[1] - r.y, WORLD_H) * dt, WORLD_H);
}
function newSnag(x, v) { const y = mod(streamY(x) + v * STREAM.half, WORLD_H); for (let i = rocks.length - 1; i >= 0; i--) if (!rocks[i].snag && foeDist({ x, y }, rocks[i]) < rocks[i].hitR + 150) dropRock(i); const r = makeRock(3, x, y, 0, 0, 'stone'); r.snag = [r.x, r.y]; return r; }
function snagsStep(dt) { // a broken one is replaced after a while, out of sight
  if (game.state !== 'play' || rocks.filter(r => r.snag).length >= FLOWS.snags || (game.w.snagT = (game.w.snagT || 0) + dt) < FLOWS.back) return; game.w.snagT = 0;
  for (let i = 0; i < 30; i++) { const x = rnd(0, WORLD_W), v = rnd(-0.55, 0.55), q = { x, y: mod(streamY(x) + v * STREAM.half, WORLD_H) }; if (foeDist(q, ship) < 1250 || rocks.some(r => r.snag && foeDist(q, r) < 500)) continue; newSnag(x, v); return; }
}
function streamLines(c, V, yc) { // over the painted river, under the rocks: the banks, arrows on the bed and bright streaks, all running with it
  const dir = game.stream.dir, t = simTime * STREAM.speed * dir, x0 = V.cx - V.hw - 80, x1 = V.cx + V.hw + 80, on = flowIn.k, at = (x, v) => yc(x) + v * STREAM.half * Math.hypot(1, streamSlope(x)), rgb = FLOWS.rgb;
  c.lineCap = 'butt'; c.lineJoin = 'round';
  const band = (v0, v1) => { c.beginPath(); for (let x = x0; x <= x1; x += 60) c.lineTo(x, at(x, v0)); for (let x = x1; x >= x0; x -= 60) c.lineTo(x, at(x, v1)); c.closePath(); };
  c.fillStyle = 'rgba(38,112,178,' + (0.20 + 0.08 * on).toFixed(3) + ')'; band(-1, 1); c.fill();
  c.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) { // the banks: a soft edge, a hard line, and dashes that run along it
    c.beginPath(); for (let x = x0; x <= x1; x += 48) c.lineTo(x, at(x, s * 0.97)); c.strokeStyle = 'rgba(' + rgb + ',0.10)'; c.lineWidth = 34; c.stroke(); c.strokeStyle = 'rgba(' + rgb + ',0.55)'; c.lineWidth = 3; c.stroke();
    c.setLineDash([70, 150]); c.lineDashOffset = -t; c.strokeStyle = 'rgba(214,242,255,0.75)'; c.lineWidth = 4; c.stroke(); c.setLineDash([]); }
  c.lineWidth = 9; // arrows on the bed
  const step = 480; for (let i = Math.floor((x0 - t) / step); i <= Math.ceil((x1 - t) / step); i++) { const x = i * step + t; for (const v of [-0.5, 0, 0.5]) { const X = x + (v ? 0 : 200 * dir), y = at(X, v), a = Math.atan2(streamSlope(X) * dir, dir), u = Math.cos(a), w = Math.sin(a); c.strokeStyle = 'rgba(' + rgb + ',' + (0.20 + 0.14 * on).toFixed(3) + ')'; c.beginPath(); for (const q of [0, -26]) { c.moveTo(X + u * (q - 22) - w * 26, y + w * (q - 22) + u * 26); c.lineTo(X + u * q, y + w * q); c.lineTo(X + u * (q - 22) + w * 26, y + w * (q - 22) - u * 26); } c.stroke(); } }
  const L = 2600, n = 46; c.lineCap = 'round'; // streaks, some faster than others
  for (let i = 0; i < n; i++) { const q = hash(i, 3, 21), k = 0.9 + 0.7 * hash(i, 5, 22), v = hash(i, 7, 23) * 1.8 - 0.9, x = x0 + mod(q * L + t * k - x0, L); if (x > x1) continue; const l = (70 + 130 * hash(i, 9, 24)) * k, b = x - dir * l; c.strokeStyle = 'rgba(196,232,255,' + (0.18 + 0.38 * q + 0.15 * on).toFixed(3) + ')'; c.lineWidth = 1.5 + 2.5 * hash(i, 11, 25); c.beginPath(); c.moveTo(x, at(x, v)); c.lineTo((x + b) / 2, at((x + b) / 2, v)); c.lineTo(b, at(b, v)); c.stroke(); }
}
function snagWake(c, V, r) { // the water it parts: a bow wave and two long arms
  const x = V.nx(r.x), y = V.ny(r.y); if (Math.abs(x - V.cx) > V.hw + 400 || Math.abs(y - V.cy) > V.hh + 400) return; const fl = flowAt(r.x, r.y); c.save(); c.translate(x, y); c.rotate(Math.atan2(fl.v, fl.u)); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const R = r.hitR;
  for (let i = 0; i < 3; i++) { const q = R + 14 + i * 13 + 4 * Math.sin(simTime * 7 + i), a = 0.75 - 0.2 * i; c.strokeStyle = 'rgba(214,242,255,' + a.toFixed(2) + ')'; c.lineWidth = 5 - i; c.beginPath(); c.arc(0, 0, q, Math.PI - 1.15, Math.PI + 1.15); for (const s of [-1, 1]) { c.moveTo(Math.cos(Math.PI + 1.15) * q, s * Math.sin(1.15) * q); c.lineTo(R * 3.1, s * (q + R * 0.9)); } c.stroke(); }
  c.restore();
}
function drawCaught(c, e, x, y) { // a Hound that tumbles: a swirl in the colour of the current, and the green marks: any touch does it
  c.save(); c.translate(x, y); c.rotate(simTime * 9 * (e.roll > 0 ? 1 : -1)); c.strokeStyle = 'rgba(' + FLOWS.rgb + ',0.8)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094; c.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); c.arc(0, 0, 34, a, a + 1.1); } c.stroke(); c.restore();
  if (foeDist(e, ship) < 620) cueMarks(c, x, y, 42, true);
}
function flowCue(c) { // the arc over the ship: how fast it goes the way the current runs
  if (flowIn.k < 0.05 || !game.stream) return; const l = Math.hypot(flowIn.u, flowIn.v) || 1, ux = flowIn.u / l, uy = flowIn.v / l, along = ship.vx * ux + ship.vy * uy, push = ship.level > 0 ? Math.cos(ship.a) * ux + Math.sin(ship.a) * uy : 0, on = flowIn.k;
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; // the wake it leaves: water that slides past the hull
  for (let i = 0; i < 14; i++) { const h = hash(i, 2, 31), side = (h * 2 - 1) * 92, u = (simTime * (1.5 + hash(i, 4, 32)) + h * 7) % 1, q = -170 + 340 * u, len = 40 + 60 * hash(i, 6, 33) + Math.max(0, along - 400) * 0.06, x = ship.x + ux * q - uy * side, y = ship.y + uy * q + ux * side; c.strokeStyle = 'rgba(190,230,255,' + (0.62 * on * Math.sin(Math.PI * u)).toFixed(3) + ')'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - ux * len, y - uy * len); c.stroke(); }
  const a = Math.atan2(uy, ux); c.translate(ship.x, ship.y); c.rotate(a); c.lineJoin = 'round'; c.lineWidth = 6; // three heads in front of it that run the way it is carried
  for (let i = 0; i < 3; i++) { const q = 92 + i * 24, b = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos((i / 3 - simTime * 2.2) * 6.2832), 2); c.strokeStyle = 'rgba(' + FLOWS.rgb + ',' + (b * on).toFixed(3) + ')'; c.beginPath(); c.moveTo(q - 12, -15); c.lineTo(q, 0); c.lineTo(q - 12, 15); c.stroke(); }
  c.restore(); if (on < 0.4) return;
  cueArc(c, ship.x, ship.y, { k: clamp(along / 1400, 0, 1), rgb: FLOWS.rgb, tint: along < 0 ? '#ffb054' : FLOWS.col, word: tr(along < -40 ? 'cue.against' : push > 0.35 ? 'cue.tail' : 'cue.carried'), sub: push > 0.35 ? tr('cue.tail.sub', { n: Math.max(0, Math.round(along / 10) * 10), more: Math.round(100 * FLOWS.tail * push) }) : String(Math.max(0, Math.round(along / 10) * 10)) });
}

// ---------- a wave that wants more than ore ----------
const needLeft = () => { const q = waveNow().need; return q ? Math.max(0, q.n - (game.w.broke || 0)) : 0; };
const nearestFoe = (kind, z) => { let best = null, d = 1e9; for (const e of enemies) if (e.kind === kind) { const q = foeDist(e, ship); if (q < d) { d = q; best = e; } } return best ? [{ x: best.x, y: best.y, col: FOES[kind] ? FOES[kind].col : '#bfeaff', z }] : []; }; // for a wave's points()

// ---------- Stiller: its field, felt on the ship ----------
const stillNow = () => { let q = null; for (const e of enemies) if (e.kind === 'stiller' && e.near > 0.15 && (!q || e.near > q.near)) q = e; return q; };
function stillCue(c) {
  const e = stillNow(); if (!e) return; const k = e.near, sp = Math.hypot(ship.vx, ship.vy), a = Math.atan2(ship.vy, ship.vx) + Math.PI;
  if (sp > 40) { c.save(); c.translate(ship.x, ship.y); c.rotate(a); c.lineCap = 'round'; // threads that cling to the hull and stretch out behind it
    for (let i = 0; i < 9; i++) { const y = (i - 4) * 7, l = (60 + 70 * hash(i, 1, 41)) * (0.7 + 0.3 * Math.sin(simTime * 13 + i * 2)) * clamp(sp / 420, 0.3, 1.3), w = 9 * Math.sin(simTime * 17 + i * 1.7); c.strokeStyle = 'rgba(206,218,238,' + (0.55 * k).toFixed(3) + ')'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(14 - Math.abs(y) * 0.4, y); c.quadraticCurveTo(l * 0.5, y * 1.2 + w, l, y * 0.5 - w); c.stroke(); } c.restore(); }
  if (k < 0.5) return; const ok = sp + ramEase() >= STILL.ram; // white tick: as far as the engine goes in here
  cueArc(c, ship.x, ship.y, { low: true, k: STILL.k * ship.level, mark: STILL.k, rgb: '206,218,238', tint: '#dfe8f6', word: tr('cue.half'), sub: ok ? tr('cue.half.ok') : tr('cue.half.sub', { n: Math.round(sp / 10) * 10, need: STILL.ram }) });
}
// ---------- Limpets: how many hold on, and how fast it must go to lose them ----------
function limpCue(c) {
  const n = limpetsOn(); if (!n) return; const sp = Math.hypot(ship.vx, ship.vy), off = sp >= LIMP.tear, p = 0.5 + 0.5 * Math.sin(simTime * 10);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, off ? '125,255,176' : '255,110,80', ship.x, ship.y, 210, 0.16 + 0.14 * p); c.restore();
  cueArc(c, ship.x, ship.y, { low: true, k: sp / LIMP.tear, rgb: '255,143,120', lit: off ? CUE.going + '0.95)' : 0, tint: off ? '#9dffc4' : '#ff9f8a', word: off ? tr('cue.tear') : tr('cue.held', { n }), sub: off ? tr('cue.tear.sub') : tr('cue.held.sub', { need: LIMP.tear }) });
}
// ---------- Threader: how close it is behind ----------
function threadCue(c) {
  let e = null; for (const q of enemies) if (q.kind === 'threader' && q.state === 'ride' && q.gapS < 700 && (!e || q.gapS < e.gapS)) e = q; if (!e) return false;
  const near = e.gapS < THREAD.near, open = threadOpen(e), p = Math.sin(simTime * 22) > 0; // at its side the pilot is winning: then it says so
  cueArc(c, ship.x, ship.y, { k: 1 - e.gapS / 700, rgb: near ? '255,96,60' : '180,255,90', tint: open ? '#9dffc4' : near ? (p ? '#ffffff' : '#ff7a50') : '#c8ff80', word: tr(open ? 'say.ram' : near ? 'cue.thread.near' : 'cue.thread'), sub: open ? '' : tr('cue.thread.sub') });
  return true;
}
// ---------- Drums and Bollards: where to come from, and where it will go ----------
// aimed: what the ship would do to the one it runs into if it coasted on from here, further ahead than the path preview looks.
function knockAimed() {
  if (game.knocked) return game.knocked; const v = Math.hypot(ship.vx, ship.vy); if (v < 120) return null; const ux = ship.vx / v, uy = ship.vy / v; let best = null, bd = 1100;
  for (const e of enemies) { if ((e.kind !== 'drum' && e.kind !== 'bollard') || Math.hypot(e.vx, e.vy) > 200) continue; const x = wrapDelta(e.x - ship.x, WORLD_W), y = wrapDelta(e.y - ship.y, WORLD_H), al = x * ux + y * uy, off = x * uy - y * ux, R = e.r + SHIP_R; if (al <= 0 || Math.abs(off) >= R * 0.95) continue; const far = al - Math.sqrt(R * R - off * off); if (far < bd) { bd = far; best = { e, far, off, x, y }; } }
  if (!best) return null; const e = best.e, sp = ship.level > 0 ? v : v - Math.max(0, best.far) / P.dragTau; if (sp < (e.kind === 'drum' ? 150 : BOLLARD.ram)) return null; const dx = ux * best.far - best.x, dy = uy * best.far - best.y;
  return knockTo(e, e.x, e.y, dx, dy, Math.hypot(dx, dy) || 1, ux * sp, uy * sp);
}
// The nearest Drum or Bollard on the screen and what it could best be sent into: the one that asks for the smallest detour. Thought about four times a second.
const PLAN = { t: 0, e: null, to: null };
function knockPlan() {
  if (PLAN.e && !enemies.includes(PLAN.e)) PLAN.e = null; if (PLAN.to && !(PLAN.to.kind && PLAN.to.r ? enemies : rocks).includes(PLAN.to)) PLAN.to = null;
  if (simTime < PLAN.t && PLAN.t - simTime < 1) return PLAN; PLAN.t = simTime + 0.25; let e = null, d = 950;
  for (const q of enemies) if ((q.kind === 'drum' || q.kind === 'bollard') && Math.hypot(q.vx, q.vy) < 200) { const k = foeDist(q, ship) * (q === PLAN.e ? 0.75 : 1); if (k < d) { d = k; e = q; } }
  const was = PLAN.e === e ? PLAN.to : null; PLAN.e = e; PLAN.to = null; if (!e) return PLAN; const sx = wrapDelta(e.x - ship.x, WORLD_W), sy = wrapDelta(e.y - ship.y, WORLD_H), sl = Math.hypot(sx, sy) || 1; let bs = 1e9;
  const look = (q, r, extra, max) => { const x = wrapDelta(q.x - e.x, WORLD_W), y = wrapDelta(q.y - e.y, WORLD_H), l = Math.hypot(x, y) || 1; if (l - r > max || l < e.r + r + 20) return; const turn = Math.acos(clamp((x * sx + y * sy) / l / sl, -1, 1)), s = l * 0.6 + turn * 420 + extra - (q === was ? 160 : 0); if (s < bs) { bs = s; PLAN.to = q; } };
  if (e.kind === 'drum') { for (const q of enemies) if (q.kind === 'vault') look(q, q.r, 0, KNOCK.reach); } else { for (const q of enemies) if (q !== e && (q.kind === 'sentry' || q.kind === 'bollard')) look(q, q.r, 0, 700); for (const r of rocks) if (r.size > 1) look(r, r.hitR, 350, 620); }
  return PLAN;
}
function knockCue(c, V) {
  game.aimed = null; if (game.state !== 'play' || game.title || !enemies.some(e => e.kind === 'drum' || e.kind === 'bollard')) return; const a = knockAimed(), rgb = '125,255,176'; game.aimed = a; let shown = null;
  if (a) { const good = !!(a.end && a.end.does); shown = a.e; WFX.knock(c, Object.assign({ nx: V.nx, ny: V.ny, good }, a), ENV); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; cueMarks(c, V.nx(a.x), V.ny(a.y), a.e.r + 22, good, a.kind === 'drum' ? '255,220,60' : '170,214,255');
    if (good && a.end) { const x = V.nx(a.x) + a.ux * a.len, y = V.ny(a.y) + a.uy * a.len; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(' + rgb + ',0.8)'; c.lineWidth = 3; c.setLineDash([7, 7]); c.beginPath(); c.arc(x, y, a.e.r, 0, 6.2832); c.stroke(); c.setLineDash([]); c.globalCompositeOperation = 'source-over'; } // its ghost, where it lands
    if (good) return; }
  const p = knockPlan(), e = p.e, to = p.to; if (!e || !to) return; const x = V.nx(e.x), y = V.ny(e.y), tx = wrapDelta(to.x - e.x, WORLD_W), ty = wrapDelta(to.y - e.y, WORLD_H), l = Math.hypot(tx, ty) || 1, ux = tx / l, uy = ty / l, r2 = to.hitR || to.r, col = e.kind === 'drum' ? '255,220,60' : '170,214,255', near = clamp(1.7 - foeDist(e, ship) / 560, 0.35, 1);
  c.save(); c.translate(x, y); c.rotate(Math.atan2(uy, ux)); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(' + col + ',' + (0.42 * near).toFixed(3) + ')'; c.lineWidth = 3; c.setLineDash([4, 16]); if (!shown) { c.beginPath(); c.moveTo(e.r + 14, 0); c.lineTo(l - r2 - 10, 0); c.stroke(); } c.setLineDash([]); // the way it should go
  c.beginPath(); c.arc(l, 0, r2 + 14, 0, 6.2832); c.stroke();
  for (let i = 0; i < 3; i++) { const q = -(e.r + 34 + ((2 - i) * 30 + (simTime * 46) % 30)), b = Math.sin(Math.PI * clamp((-q - e.r - 28) / 98, 0, 1)); c.strokeStyle = 'rgba(' + rgb + ',' + (0.95 * near * b).toFixed(3) + ')'; c.lineWidth = 7; c.beginPath(); c.moveTo(q - 14, -20); c.lineTo(q, 0); c.lineTo(q - 14, 20); c.stroke(); } // come from here
  c.restore();
}
function vaultCue(c, e, x, y) { // not for the ship: a ring with a bar, bright when the ship is about to fly into it; over it a small Drum that points in
  if (game.state !== 'play' || game.title) return; const dx = wrapDelta(ship.x - e.x, WORLD_W), dy = wrapDelta(ship.y - e.y, WORLD_H), d = Math.hypot(dx, dy) || 1, sp = Math.hypot(ship.vx, ship.vy), meet = !(game.aimed && game.aimed.kind === 'drum') && d < 200 + sp * 1.1 && harkMeet(e, dx, dy, d) > 40, k = clamp(1.5 - d / 900, 0.3, 1), p = 0.5 + 0.5 * Math.sin(simTime * (meet ? 16 : 3)), R = e.r + 20;
  c.strokeStyle = 'rgba(255,84,60,' + (meet ? 0.75 + 0.25 * p : 0.42 * k).toFixed(3) + ')'; c.lineWidth = meet ? 8 : 4; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.1; c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); c.arc(x, y, R, a, a + 0.5); } c.stroke();
  if (meet) { const a = Math.atan2(dy, dx), q = R + 20; c.lineWidth = 7; c.beginPath(); c.arc(x, y, q, a - 0.6, a + 0.6); c.stroke(); c.font = '700 20' + CUE.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = 'rgba(8,11,16,0.85)'; c.strokeText(tr('say.drums'), x, y + R + 26); c.fillStyle = '#ff8a74'; c.fillText(tr('say.drums'), x, y + R + 26); }
  c.save(); c.translate(x, y - R - 30 - 5 * Math.sin(simTime * 4)); c.globalAlpha = k; c.fillStyle = '#d9b93a'; c.strokeStyle = '#fff2b8'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10, 0, 6.2832); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-7, 15); c.lineTo(0, 22); c.lineTo(7, 15); c.stroke(); c.restore();
}
const lowCue = () => game.state === 'play' && (limpetsOn() > 0 || !!stillNow());

// ---------- all of it, drawn over the ship ----------
function shipCues(c) { if (game.state !== 'play' || game.title) return; if (!noiseNow() && !threadCue(c)) flowCue(c); if (limpetsOn()) limpCue(c); else stillCue(c); }
const windNow = () => game.stream && !game.title ? { k: flowIn.k, v: clamp(Math.hypot(ship.vx, ship.vy) / 1500, 0, 1) } : null;
