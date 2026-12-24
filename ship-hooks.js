// Thrust: what a look of the player's ship and its shield is built on. The ship of the game is Anvil, in ship-anvil.js. ?ship=plain gives the old one, whose drawing is still in index.html: for tools and comparisons.
// A look only draws. It reads the state of the game and never writes to it, and it never takes a number from Math.random, so the same flight gives the same result with it and without.
//
// A look is SHIPS.add({ ... }) in a file of its own:
//   id, name, idea     what it is
//   build(st, one)     the parts for the cards fitted now: { name: one(...) or a list of them }. Called when that changes, which is between waves. See fitted()
//   life(m)            the mesh of the small tumbling ship that a spare ship is
//   model(S, m)        the ship on the layer of the rocks, in WebGL. S.part(mesh, x, y, z, turn, ...) draws a piece at a place given along the ship
//   wake(c, S)         the trail and the exhaust sparks, in the world
//   under(c, S)        what belongs under the marks: flames. The brush stands at the ship, x is where the nose points
//   shield(c, S)       the shield, the marks of the cards. The brush stands at the ship and is not turned: S.a is the nose, S.fa the flight
//   step(c, S, own, x, y, vx, vy, i)   one dot of the path preview. goal(...) its end. own: the course the ship is on, else what a Handbrake would make of it
//   forks(c), ends(c), haul(c)  the aiming lines of Trident, Two Ends and Long Haul. echo(c): between the two shots of a Parting Shot
//   scoop(c, S, R)     the reach of the scoop
//   slug(c, S, q, at, u, rgb)   a forged shot on its way to the ship: at(u) is its place, u how far it has come, rgb the colour of its weapon. The sign of the weapon is laid over it
//   stamps             pictures it paints ahead of time, see SK.stamp
//   lost(S, m), ash(c, S)   the ship that has just been lost: its pieces on the rock layer, and light over them
// S is worked out here once a drawing, see sense(). Figures in it are eased for the eye; the game's own are never touched.
'use strict';
const SHIPS = (() => {
  const all = {};
  const S = { t: 0, dt: 0, a: 0, fa: 0, off: 0, sp: 0, thr: 0, turn: 0, od: 0, gun: 0, bank: 0, // a: the nose, fa: the flight, off: the flight as seen from the nose, thr: thrust 0..1, turn: -1..1, od: Overdrive, gun: the laser is on
    sf: 1, max: 100, down: false, low: 0, fill: 0, // the shield: how full, how much a full one holds, nothing left, low: under a half 1, under a quarter 2, recharging
    hits: [], pass: { on: 0, a: 0 }, puff: 0, // hits: { a: from where, in the world; k: how hard; age; hull: it went through to the hull; ram: a rock the ship broke; free: it cost nothing; f: how much light it is worth }. pass: something goes by close. puff: a Blast has just left (1 to 0)
    ram: 0, can: 0, need: [0, 0], // ram: how near the speed is to breaking a middle rock (0..1) and then a large one (1..2). can: 0 nothing, 1 middle ones, 2 anything
    fired: { lance: 9, scatter: 9, blast: 9 }, // seconds since each left the ship and pushed it back
    born: 9, dead: null, sore: 0, // born: seconds since this ship arrived. dead: { age, x, y, vx, vy, a }. sore: 0 whole, 1 torn, 2 about to go
    stage: { bow: 0, gun: 0, drive: 0, skin: 0, cell: 0, hold: 0, all: 0 }, key: '', choked: false, gain: 0,
    cell: { on: false, q: 1, dry: false, full: 9, out: 9 } }; // the bank of the Capacitor: is there one, how full (0..1), empty and not yet worth firing again; seconds since it was full again and since it ran dry
  // which cards change which part of the ship. A better copy of a card counts as one, and a set of them makes a step: see step3
  const PARTS = { bow: ['spear', 'breaker', 'shock', 'dividend', 'bow', 'clean', 'roll', 'swipe', 'plough', 'last', 'ballast', 'pinball'], gun: ['focus', 'hot', 'pierce', 'over', 'cap', 'wide', 'rubble', 'smoul', 'close', 'headway', 'parting', 'lane', 'ends', 'fault'],
    drive: ['brake', 'keel', 'cold', 'skim', 'hinge', 'under', 'hand', 'slow', 'thunder'], hold: ['scoop', 'broad', 'shave', 'weld', 'mag', 'bloom', 'press', 'forge', 'smith', 'trident', 'ring', 'haul', 'choke', 'swing', 'fuse'] };
  const step3 = n => n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
  let now = null, seen = { t: 0, shield: 100, hull: 100, a: 0, play: false }, told = [], roll = 7;
  const chance = () => (roll = (roll * 48271) % 2147483647) / 2147483647; // a die of its own
  const near = (list, R) => { let b = null, d = R; for (const e of list) { const q = Math.hypot(wrapDelta(e.x - ship.x, WORLD_W), wrapDelta(e.y - ship.y, WORLD_H)) - (e.hitR || e.r || 0); if (q < d) { d = q; b = e; } } return b; };
  const toward = e => Math.atan2(wrapDelta(e.y - ship.y, WORLD_H), wrapDelta(e.x - ship.x, WORLD_W));

  function event(e) { // logEvent tells: called inside the step, so it only notes. Nothing here may change the game
    if (game.title && e.k !== 'alt' && e.k !== 'special') return;
    if (e.k === 'alt' || e.k === 'parting') { if (e.type in S.fired) S.fired[e.type] = 0; } else if (e.k === 'special') S.fired.blast = 0;
    else if (e.k === 'hit') { const r = rocks.find(q => q.id === e.rock); told.push({ a: r ? toward(r) : S.fa, k: clamp((e.cost || 0) / 14 + 0.25, 0.25, 1), ram: !!e.killed || (e.size === 3 && !(r && r.lode) && up('breaker') > 0 && e.impact + ramEase() >= cv('breaker')), free: !e.cost && !e.hullDmg, impact: e.impact }); }
    else if (e.k === 'bolt' && e.hit) { const q = near(enemies.filter(m => m.kind === 'sentry'), 2500); if (q) told.push({ a: toward(q), k: 1 }); }
    if (told.length > 4) told.shift();
  }
  function stage() { // what the cards have made of the ship
    let n = 0, key = ''; const T = S.stage; for (const p in PARTS) { let k = 0; for (const id of PARTS[p]) if (UP[id]) k++; T[p] = step3(k); n += k; key += T[p]; }
    T.skin = up('thick') ? 1 + best(ranksOf('thick')) : 0; T.cell = up('cells') ? 1 + best(ranksOf('cells')) : 0; T.all = n; key += (T.skin ? 1 : 0) + '' + (T.cell ? 1 : 0); return key;
  }
  function sense() { // once a drawing, before the ship is drawn
    const t = simTime, dt = clamp(t - seen.t, 0, 0.1); if (Math.abs(t - seen.t) > 1.5 || (game.state === 'play' && !seen.play)) { seen.shield = ship.shield; seen.hull = ship.hull; seen.drip = 0; told.length = S.hits.length = 0; seen.a = ship.a; } seen.t = t; S.t = t; S.dt = dt; const alive = game.state !== 'dead', ease = (k, v, s) => { S[k] += (v - S[k]) * Math.min(1, dt * s); };
    const sp = Math.hypot(ship.vx, ship.vy); S.sp = sp; S.a = ship.a; if (sp > 8) S.fa = Math.atan2(ship.vy, ship.vx); else S.fa = ship.a; S.off = wrapAngle(S.fa - ship.a); S.bank = ship.bank || 0;
    const w = dt > 0 ? wrapAngle(ship.a - seen.a) / dt : 0; if (dt > 0) seen.a = ship.a; ease('turn', clamp(w / 6, -1, 1), 14);
    ease('thr', ship.thrusting && !(ship.sledge > 0) ? ship.level * engineLeft() : 0, 16); ease('od', ship.od || 0, 10); ease('gun', beam.on ? 1 : 0, 18); S.choked = stillAt(ship.x, ship.y) < 1;
    for (const k in S.fired) S.fired[k] = Math.min(9, S.fired[k] + dt); for (let i = S.hits.length - 1; i >= 0; i--) if ((S.hits[i].age += dt) > 0.6) S.hits.splice(i, 1); S.pass.on = Math.max(0, S.pass.on - dt * 4); S.puff = Math.max(0, 1 - S.fired.blast / 0.32);
    // the shield
    S.max = shieldMax(); const f = clamp(ship.shield / S.max, 0, 1), was = seen.shield, back = f > S.sf; S.sf += (f - S.sf) * Math.min(1, dt * (back ? (f - S.sf > 0.2 ? 6 : 30) : 22)); if (Math.abs(f - S.sf) < 0.002) S.sf = f; S.down = ship.shield < 1.5 && S.born > 0.7; S.low = S.born < 0.7 || S.down ? 0 : f < 0.25 ? 2 : f < 0.5 ? 1 : 0; S.fill = alive && ship.regenWait <= 0 && f < 1 && game.state === 'play' ? 1 : 0;
    const lost = was - ship.shield, hurt = seen.hull - ship.hull; // a hit nobody told of: a bite, a beam, a wall. It came from the nearest thing, or from ahead
    seen.drip = Math.max(0, (seen.drip || 0) - dt * 1.5) + (alive && !told.length ? Math.max(0, lost) + Math.max(0, hurt) : 0); // what burns slowly adds up until it is worth a blow
    if (alive && seen.drip > 0.8 && !told.length) { const q = near(enemies, sp > 350 ? 70 : 260); told.push({ a: q ? toward(q) : S.fa, k: clamp(seen.drip / 14 + 0.25, 0.25, 1) }); seen.drip = 0; } // at speed it is what the ship flew into, and that may be gone already
    if (S.hits.length > 3) S.hits.splice(0, S.hits.length - 3);
    for (const h of told) { const hull = hurt > 0.4 || (S.down && !h.ram && !h.free), ram = !!h.ram && !hull, f = ram ? 0.3 : h.free ? 0.4 : 1, o = S.hits.find(q => q.age < 0.3 && q.ram === ram && q.hull === hull && Math.abs(wrapAngle(q.a - h.a)) < 0.7); if (o) { if (!ram) o.age = Math.min(o.age, 0.06); o.k = Math.max(o.k, h.k); continue; } S.hits.push({ a: h.a, k: h.k, ram, free: !!h.free, hull, f, age: 0, id: Math.floor(chance() * 1e6) }); } told.length = 0; // blows one on top of the other are one blow
    S.gain = alive && !S.hits.some(h => h.age < 0.35) ? clamp(ship.shieldFlash / 0.3, 0, 1) : 0; // the game lights the shield for a blow and for a gain: with no blow it is a gain
    if (sp > 350) for (const r of rocks) { const d = Math.hypot(wrapDelta(r.x - ship.x, WORLD_W), wrapDelta(r.y - ship.y, WORLD_H)) - r.hitR - SHIP_R; if (d < 30 && d > 0) { S.pass.on = 1; S.pass.a = toward(r); break; } }
    seen.shield = ship.shield; seen.hull = ship.hull; S.sore = ship.hull <= 34 ? 2 : ship.hull <= 67 ? 1 : 0;
    { const C = S.cell, on = capDrain() > 0, q = clamp(ship.charge / 100, 0, 1), dry = !!ship.dry && ship.charge < BANK.back, same = on && C.on && alive && Math.abs(q - C.q) < 0.2; C.full = same && q >= 1 && C.q < 1 ? 0 : same ? Math.min(9, C.full + dt) : 9; C.out = same && dry && !C.dry ? 0 : same ? Math.min(9, C.out + dt) : 9; C.on = on; C.q = q; C.dry = dry; } // a new wave or a new ship jumps: that is no moment to show
    // is it fast enough? The same sum as ramDmg in arms-new.js, for a fresh rock met head on
    const k = P.ramK * might() / 100 * (Math.abs(S.off) < 0.25 ? noseForce() : 1) * pinForce(), v = sp + ramEase(); S.need[0] = 1.12 * SIZES[2].hp / k; S.need[1] = 1.12 * SIZES[3].hp / (k * P.ramLarge / 100); if (up('breaker')) S.need[1] = Math.min(S.need[1], 1.12 * cv('breaker')); S.need[1] = Math.max(S.need[1], S.need[0] * 1.02); // a little to spare, for a rock is seldom met quite head on. Never 'anything' while a middle one would still throw it back
    S.can = v >= S.need[1] ? 2 : v >= S.need[0] ? 1 : 0; S.ram = v < S.need[0] ? v / S.need[0] : 1 + clamp((v - S.need[0]) / Math.max(1, S.need[1] - S.need[0]), 0, 1);
    // lost, and the next one
    if (!alive && !S.dead) S.dead = { age: 0, x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, a: ship.a, id: Math.floor(chance() * 1e6) }; else if (!alive) S.dead.age += dt; if (alive && S.dead) { S.dead = null; S.born = 0; S.hits.length = 0; S.sf = 0; }
    if (!game.title && game.state === 'play' && !seen.play && game.wave <= 1) S.born = 0; seen.play = !game.title && game.state === 'play'; S.born = Math.min(9, S.born + dt); if (S.born < 0.7) S.sf = f * clamp((S.born - 0.25) / 0.45, 0, 1);
    const key = now.id + stage(); if (key !== S.key) { S.key = key; jobs = null; } // other cards may want other pictures
    return S;
  }
  const dab = document.createElement('canvas').getContext('2d'); let jobs = null; // what a look has to paint before it is needed: one thing in a drawing
  function warm() { if (!jobs) { jobs = Object.keys(now.stamps || {}).map(k => () => SK.paint(k)); for (const k in SK.FIRES) jobs.push(() => SK.fire(k)); for (const q of SK.GLOWS) jobs.push(() => glow(dab, q, 0, 0, 1, 1)); } const t = performance.now(); for (let i = 0; i < 4 && jobs.length && performance.now() - t < 0.4; i++) safe('warm', jobs.shift()); } // what is painted already takes no time, so only one real piece of work fits into a drawing
  // The meshes. A look names every part it wants: one(name, seed, paint, options); the name says what the part depends on, so that a card that changes the bow does not build the shield again. Shaping one takes
  // 10 to 90 ms, so after the first time they are made one in a drawing, while the ship keeps its old parts, and the new set goes on when it is whole: on the page of cards nobody sees it work. What only a
  // wreck or a torn hull needs is made last, also the first time.
  const store = {}, one = (name, seed, f, o) => ({ part: now.id + ' ' + name, seed, f, o, late: /^(bit|wound)/.test(name) }); let on = null, next = null;
  const make = p => { const k = window.THRUST_KIT.Kit(p.seed); p.f(k); store[p.part] = rockGL.addMesh(k.done(p.o)); }, list = set => Object.values(set).flat().filter(p => p && p.part && store[p.part] === undefined);
  function fitted(all) {
    try {
      if (on && on.key === S.key) { if (!on.done) { const p = list(on.set); if (all) p.forEach(make); else if (p[0]) make(p[0]); on.done = all || p.length < 2; } return on.set; }
      if (!next || next.key !== S.key) next = { key: S.key, set: now.build(Object.assign({}, S.stage), one) };
      const p = list(next.set).filter(q => all || !q.late); if (all || !on) p.forEach(make); else if (p.length) { make(p[0]); if (p.length > 1) return on.set; }
      on = next; next = null; return on.set;
    } catch (e) { safe('build', () => { throw e; }); now = null; return null; } // a look that cannot be built gives the place back to today's ship
  }
  // a piece of the ship. x, y, z: where on the ship, in model units, from its middle. turn: against the nose. o: { pitch, roll, a, b, flash, s, at: [x, y, a] }. a, b: its two light channels
  let base = null;
  S.part = (p, x, y, z, turn, a, b, o) => { const id = p && p.part ? store[p.part] : p; if (id === undefined || id === null) return; const q = o || {}, at = q.at || base, c = Math.cos(at[2]), s = Math.sin(at[2]), cr = Math.cos(at[3]), sr = Math.sin(at[3]), k = SHIP_DRAW * at[4], v = y * cr - z * sr, h = y * sr + z * cr; rockGL.drawPart(id, at[0] + (x * c - v * s) * k, at[1] + (x * s + v * c) * k, h * k, k * (q.s || 1), at[2] + (turn || 0), q.pitch || 0, (q.roll || 0) + at[3], a || 0, b || 0, q.flash || 0); };
  let bad = '', falls = 0, fell = false; // three faults in a row of drawings and the look gives up: today's ship is better than none
  const safe = (what, f) => { try { return f(); } catch (e) { if (!game.lookErr) { game.lookErr = 'ship.' + what + ': ' + e.message; bad = String(e.stack); console.warn(e); } if (!fell && ++falls > 2) now = null; fell = true; } };
  const brush = (c, what, f) => { c.save(); safe(what, f); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
  const api = {
    S, all, add(v) { all[v.id] = v; }, get on() { return now; }, get trouble() { return bad; }, chance,
    use(id) { now = rockGL && all[id] ? all[id] : null; S.key = ''; falls = 0; jobs = on = next = null; if (now) { safe('sense', sense); fitted(); } return !!now; },
    event(e) { safe('event', () => event(e)); }, // it runs inside a step of the game, so whatever goes wrong here stays here
    build() { return now && fitted(true); }, // all parts at once: for tests
    life() { return safe('life', () => { const p = now.life(on ? on.set : fitted()); return p && p.part ? store[p.part] : p; }) ?? MODELS.ship; },
    model(alive) { // in the place of the ship's own model
      if (!fell) falls = 0; fell = false; safe('sense', sense); const m = now && fitted(); if (!m || !now) return; const z = S.born < 0.45 && now.land ? now.land(S.born / 0.45) : 1; base = [ship.x, ship.y, ship.a, S.bank, z]; warm(); rockGL.nextModel();
      if (alive) safe('model', () => now.model(S, m)); else safe('lost', () => now.lost(S, m, S.dead));
    },
    wake(c) { c.lineCap = 'round'; brush(c, 'wake', () => now.wake(c, S)); if (S.dead) brush(c, 'ash', () => now.ash(c, S, S.dead)); },
    sight(c, what) { safe(what, () => now[what](c, S)); },
    step(c, own, x, y, vx, vy, i) { safe('step', () => now.step(c, S, own, x, y, vx, vy, i)); },
    goal(c, own, x, y, vx, vy) { brush(c, 'goal', () => now.goal(c, S, own, x, y, vx, vy)); },
    scoop(c, R) { brush(c, 'scoop', () => now.scoop(c, S, R)); },
    get wreck() { return !!now && !!S.dead && S.dead.age < 0.55; }, // the ship is just breaking up: the words over its loss wait this long, or they would lie on it
    slug(c, q, nx, ny) { brush(c, 'slug', () => { const at = SLUGWAY(q, nx, ny), u = q.age / q.life, [x, y] = at(u); c.save(); now.slug(c, S, q, at, u, PICK[q.type].rgb); c.restore(); upIcon(q.type, x, y, 30, '#ffffff'); }); },
    draw(c) { brush(c, 'flames', () => { c.translate(ship.x, ship.y); c.rotate(ship.a); now.under(c, S); }); brush(c, 'shield', () => { c.translate(ship.x, ship.y); now.shield(c, S); }); },
  };
  return api;
})();

// ---------- small brushes, all of them cheap ----------
// Measured on the graphics chip: one arc, one straight bar or one picture costs about 0.01 ms, a line of forty points 0.2 ms and every piece more in one path 0.02 ms.
// So: whatever keeps its shape is painted once and stamped, straight lines are bars, and what belongs to the hull is in its model.
const SK = {
  arcs(c, col, w, list) { c.strokeStyle = col; c.lineWidth = w; for (const [r, a, b] of list) { c.beginPath(); c.arc(0, 0, r, a, b); c.stroke(); } },
  line(c, col, w, pts) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); },
  poly(c, col, pts) { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); },
  bar(c, x0, y0, x1, y1, w) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, a = dx / l, b = dy / l; c.transform(a, b, -b, a, x0, y0); c.fillRect(0, -w / 2, l, w); c.transform(a, -b, b, a, -(x0 * a + y0 * b), x0 * b - y0 * a); }, // a straight line, in the colour of fillStyle
  // a picture painted once, at two and a half times its size. A look lists its pictures in stamps: { name: [x0, y0, x1, y1, paint] }, from corner to corner round the ship. They are painted one in a drawing
  // as soon as the look is on (see warm), so that none is painted in the middle of a fight
  stamps: {},
  stamp(c, key, alpha) { if (alpha <= 0.004) return; const l = SHIPS.on.stamps[key], q = SK.paint(key); c.globalAlpha = Math.min(1, alpha); c.drawImage(q, l[0], l[1], l[2] - l[0], l[3] - l[1]); c.globalAlpha = 1; },
  paint(key) { const id = SHIPS.on.id + ' ' + key; let q = SK.stamps[id]; if (!q) { const l = SHIPS.on.stamps[key], K = 2.5; q = SK.stamps[id] = document.createElement('canvas'); q.width = Math.ceil((l[2] - l[0]) * K); q.height = Math.ceil((l[3] - l[1]) * K); const g = q.getContext('2d'); g.scale(K, K); g.translate(-l[0], -l[1]); g.lineJoin = 'round'; l[4](g); } return q; },
  // a jet: x is its root, it points to -x
  jet(c, x, y, w, l, bend) { c.moveTo(x, y - w); c.quadraticCurveTo(x - l * 0.45, y - w * 0.95 + bend * 0.3, x - l, y + bend); c.quadraticCurveTo(x - l * 0.45, y + w * 0.95 + bend * 0.3, x, y + w); c.closePath(); },
  // a flame from a painted picture: root at x, y, half as wide as w, l long, its tip off by bend
  FIRES: { fire: ['255,84,20', '255,170,70', '255,246,220'], cold: ['50,130,255', '130,205,255', '255,255,255'], choked: ['120,132,155', '170,180,200', '214,222,236'], sledge: ['110,145,255', '200,212,255', '255,255,255'] },
  flames: {},
  GLOWS: ['255,190,110', '255,255,246', '255,70,40', '255,240,214', '30,27,26', '255,110,36', '255,226,180', '190,222,255', '255,240,215', '255,50,30', '255,100,36', '190,150,255'], // the lights of a hit, a ram and a wreck: painted ahead, or the first hit of a run would paint them all at once
  fire(kind) {
    let q = SK.flames[kind]; if (!q) { q = SK.flames[kind] = document.createElement('canvas'); q.width = 256; q.height = 64; const g = q.getContext('2d'); [[1, 0.55], [0.7, 0.8], [0.44, 1]].forEach(([k, a], i) => { const n = 256 * (0.98 - 0.26 * i), s = g.createLinearGradient(256, 0, 256 - n, 0), rgb = SK.FIRES[kind][i]; s.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); s.addColorStop(0.45, 'rgba(' + rgb + ',' + a * 0.85 + ')'); s.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = s; g.beginPath(); SK.jet(g, 256, 32, 31 * k, n, 0); g.fill(); }); }
    return q; },
  flame(c, kind, x, y, w, l, bend) { const q = SK.fire(kind); c.save(); c.transform(1, -bend / l, 0, 1, x, y); c.drawImage(q, -l, -w, l, 2 * w); c.restore(); },
  // the bow as it glows, for a model: bands from the outer line to the inner one, both given for one side as points in the same order. hot 1: white at the edge, through orange to a dark red. Below 1 it starts later
  glowing(k, out, inn, z, hot, n = 8) { const RAMP = [[0, 0.82, 0.78, 0.68], [0.16, 0.80, 0.62, 0.36], [0.34, 0.76, 0.40, 0.13], [0.62, 0.52, 0.17, 0.065], [1, 0.20, 0.06, 0.04]], at = u => { let i = 0; while (i < 3 && u > RAMP[i + 1][0]) i++; const a = RAMP[i], b = RAMP[i + 1], q = clamp((u - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * q); }, mix = (i, u) => [out[i][0] + (inn[i][0] - out[i][0]) * u, out[i][1] + (inn[i][1] - out[i][1]) * u];
    for (const s of [1, -1]) for (let b = 0; b < n; b++) for (let i = 0; i + 1 < out.length; i++) k.slab([mix(i, b / n), mix(i + 1, b / n), mix(i + 1, (b + 1.08) / n), mix(i, (b + 1.08) / n)].map(p => [p[0], p[1] * s]), z - 0.8, z - b * 0.05, at(1 - hot + hot * (b + 0.5) / n), 2, 0, { vary: 0 });
    for (const s of [1, -1]) for (let i = 0; i + 1 < out.length; i++) for (const u of i ? [0.06, 0.55] : [0.6]) { const p = [0, 1].map(j => out[i][j] + (out[i + 1][j] - out[i][j]) * u), q = [0, 1].map(j => inn[i][j] + (inn[i + 1][j] - inn[i][j]) * u), o = [p[0] + (q[0] - p[0]) * 0.22, p[1] + (q[1] - p[1]) * 0.22], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, x = -(q[1] - o[1]) / l * 0.42, y = (q[0] - o[0]) / l * 0.42; k.slab([[o[0] + x, o[1] + y], [q[0] + x, q[1] + y], [q[0] - x, q[1] - y], [o[0] - x, o[1] - y]].map(v => [v[0], v[1] * s]), z - 0.6, z + 0.25, [0.05, 0.03, 0.028], 0.3, 0, { vary: 0 }); } }, // the seams of the plates stay dark in it
  trail(c, rgb, a, w, taper) { const n = trail.length, st = 4; c.fillStyle = 'rgb(' + rgb + ')'; for (let i = 0; i + 2 < n; i += st) { const e = Math.min(n - 2, i + st), k = e / n; c.globalAlpha = a * k; SK.bar(c, trail[i], trail[i + 1], trail[e], trail[e + 1], w * (taper ? 0.3 + 0.7 * k : 1)); } c.globalAlpha = 1; },
};
// the wreck: the pieces fly apart along the ship, v: [forward, sideways, turns], and burn out
SK.way = (v, t) => { const e = 1 - Math.exp(-t * 2.6); return [v[0] * e * 1.25, v[1] * e * 1.25, v[2] * e]; };
SK.pieces = (S, m, d, v, last) => { const t = d.age, f = Math.max(0, 1 - t / last); if (t < last + 0.15) m.bits.forEach((id, i) => { const p = SK.way(v[i], t); S.part(id, p[0], p[1], 0, p[2], 1.3 * f, f, { at: [d.x, d.y, d.a, v[i][2] * t * 0.8, 1], flash: 0.85 * Math.pow(f, 1.3) }); }); }; // they stay white hot for a while: the words over the loss dim everything else
SK.strike = (c, h, R) => { const u = h.age / 0.3; if (u >= 1) return; const f = (1 - u) * (1 - u); glow(c, '255,190,110', R, 0, 150 * f + 10, f); glow(c, '255,255,246', R, 0, 66 * f, f); c.fillStyle = 'rgba(255,226,170,' + f.toFixed(3) + ')'; for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, a = s * (0.9 + 0.8 * hash(h.id, i, 1)), v = (10 + 90 * hash(h.id, i, 2)) * u * 2, C = Math.cos(a), Z = Math.sin(a); SK.bar(c, R + C * v, Z * (v + 8), R + C * (v + 16), Z * (v + 24), 2.6); } }; // the bow goes in: white hot for an instant, sparks to both sides
SK.gouge = (c, h, f, R) => { glow(c, '255,70,40', R, 0, 84 * f + 16, 0.9 * f); SK.poly(c, 'rgba(255,236,206,' + f.toFixed(3) + ')', [[R - 2, -15], [R + 2, -3], [R - 1, 14], [R - 6, 2]]); c.fillStyle = 'rgba(255,160,84,' + f.toFixed(3) + ')'; for (let i = 0; i < 8; i++) { const a = (i - 3.5) * 0.3 + 0.3 * hash(h.id, i, 1), v = 20 + 110 * h.age * (1 + 2 * hash(h.id, i, 2)), C = Math.cos(a), Z = Math.sin(a), l = 6 + 16 * f; SK.bar(c, R - 6 + C * v, Z * v, R - 6 + C * (v + l), Z * (v + l), 2.6); } }; // through to the hull: a torn white hot slot and what flies off it
SK.fireball = (c, d, rgb, ring, v) => { const t = d.age, h = (i, q) => hash(d.id, i, q); c.translate(d.x, d.y);
  if (t < 1.1) for (let i = 0; i < 7; i++) { const a = h(i, 1) * 6.283, r = (20 + 90 * h(i, 2)) * (1 - Math.exp(-t * 3)); glow(c, '30,27,26', Math.cos(a) * r, Math.sin(a) * r, 70 + 130 * t, 0.8 * Math.min(1, t * 5) * (1 - t / 1.1)); }
  c.globalCompositeOperation = 'lighter'; const f = Math.max(0, 1 - t / 0.6); if (f > 0) { glow(c, '255,240,214', 0, 0, 460 * (0.4 + t * 1.4), f); glow(c, rgb, 0, 0, 640, 0.9 * f); SK.arcs(c, 'rgba(' + ring + ',' + f.toFixed(3) + ')', 16 * f + 2, [[40 + 330 * (1 - f * f), 0, 6.2832]]); }
  if (v && t < 1.3) { const k = 1 - t / 1.3; c.save(); c.rotate(d.a); for (const p of v) { const q = SK.way(p, t), o = SK.way(p, Math.max(0, t - 0.22)), u = SHIP_DRAW; glow(c, rgb, q[0] * u, q[1] * u, 120 * k + 30, k); glow(c, '255,240,214', q[0] * u, q[1] * u, 54 * k + 8, k); c.fillStyle = 'rgba(' + rgb + ',' + (0.7 * k).toFixed(3) + ')'; SK.bar(c, o[0] * u, o[1] * u, q[0] * u, q[1] * u, 7 * k); } c.restore(); } // every piece draws a burning track
  if (t < 1.4) { const k = 1 - t / 1.4, e = 1 - Math.exp(-t * 2.4); glow(c, rgb, 0, 0, 190, 0.9 * k); for (let i = 0; i < 16; i++) { const a = h(i, 5) * 6.283, r = (70 + 250 * h(i, 6)) * e, w = 5 + 9 * h(i, 7), x = Math.cos(a) * r, y = Math.sin(a) * r; glow(c, i % 3 ? rgb : '255,226,180', x, y, (3 * w + 14) * k + 4, 1); } } }; // embers that are still seen when the flash is over
// ---------- shapes whose size the rules set ----------
function SICKLE(c, R, back) { const h = 1.45, x0 = -R * back, r1 = Math.hypot(R * Math.cos(h) - x0, R * Math.sin(h)), b = Math.atan2(R * Math.sin(h), R * Math.cos(h) - x0); c.beginPath(); c.arc(0, 0, R, -h, h); c.arc(x0, 0, r1, b, -b, true); c.closePath(); } // Sideswipe: R is how far out it strikes
function SHIPLANE(c, f) { // Long Haul: the lane the charge would clear. The same rule as haulSight in arms-new.js. f(from, to, half its width, how bright)
  if (!up('haul') || ship.sledge > 0) return; const s = [ship.alt, ship.alt2].findIndex(q => q.type === 'sledge' && q.n > 0); if (s < 0) return; const L = Math.max(SLEDGE.speed, Math.hypot(ship.vx, ship.vy)) * cv('haul'), w = SHIP_R + HAUL.near, q = (s ? ship.altWait2 : ship.altWait) > 0 ? 0.4 : 1; c.save(); c.translate(ship.x, ship.y); c.rotate(ship.a); f(80, L, w, q); c.restore(); c.setLineDash([]);
}
function SLUGWAY(q, nx, ny) { return u => { const e = clamp(u, 0, 1), s = e * e * (3 - 2 * e); return [nx(mod(q.x + wrapDelta(ship.x - q.x, WORLD_W) * s, WORLD_W)), ny(mod(q.y + wrapDelta(ship.y - q.y, WORLD_H) * s, WORLD_H)) - 46 * Math.sin(Math.PI * e)]; }; } // a forged shot: the way it flies, as in drawSlug in arms-new.js
function SMITHY(f) { // Gunsmith: what its count tells, by the rule of smithNotches in arms-new.js. f(done, needed, colour of the weapon that gets the shot, how bright, how fresh the last one is, light in the rest when only two are left)
  if (!up('smith') || !forgeOpen()) return; const need = cv('smith'), n = GEAR.smith, near = need - n <= SMITH.near && n > 0, k = Math.max(clamp(GEAR.smithT / 0.4, 0, 1), near ? 0.75 : 0), t = k > 0 ? forgeFor() : null; if (!t) return;
  f(n, need, PICK[t].rgb, k, clamp((GEAR.smithT - SMITH.show + 0.25) / 0.25, 0, 1), near ? 0.45 + 0.35 * Math.sin(simTime * 10) : 0);
}
