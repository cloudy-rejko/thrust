// Thrust: the newer wave types. index.html merges NEW_WAVES into WAVE_TYPES. Besides the plain figures (rocks, rich, quota,
// hounds, volatile, stream, boss) a type may have the things below. What a wave is called and says is in lang-en.js: wave.KEY.name, .line,
// .more.1 and so on (further lines for the pause menu), .broken (for one with a boss).
//   base          behave like this older type wherever the game asks for one
//   mix           { sentries, burrs, mags, spans, couriers, packScale, noPacks }: how many of the older enemies come along
//   plain         the scattered rocks carry no ore veins. leaders: every pack has a leader. pikes, threads: how many keep coming. guest: 1 for a Scrambler that drops in (a small one; the wave does not wait for it).
//   swarm         the number of Hounds to destroy, times this. most: how many Hounds at once. magGap: seconds between thieves
//   boss          true for the Kiln, or the kind of enemy that has to be beaten. thin: rocks are topped up to this share of a full field, no more
//   field(count, want)  sets its own things out before the scattered rocks; returns how many large rocks to scatter
//   clear(x, y)   may a scattered rock start there? pull(x, y): an outside force on the ship, as { u, v } in units a second squared
//   points()      places the screen edge points at: { x, y, col, z }. solid(V): a body of its own on the 3D layer. see(out, seen): for the bot
//   ownOre        true if the wave points at its own ore: then the open arrow to the nearest rocks stays away
//   need, only    need: { kind, n, name }: so many of a kind have to be broken as well as the ore, name is a key of lang-en.js; only: no ore is asked for (with a done() that says so)
//   posts         how many Bollards come along. ports: { broken, shut }: seconds the Kiln keeps all ports shut after one broke, after one shut whole
//   rounds, again rounds: 2: when the boss is beaten another one comes. again(n) brings the one of round n, and setup() calls it with roundNow()
//   setup(w)      its own enemies. step(dt, alive), done(), end(), tension(x) (the music, 0 to 1)
//   under / over  drawn below the rocks and above the enemies. map: drawn on the minimap
//   lookouts      so many Sentries more, beside the rocks with the most ore round them and out of range of where the ship appears (acts 3 and 4)
//   forgives      true: the rule of acts 3 and 4 about hull damage (OWN_SHARE in index.html) does not hold in this wave, a second after a scratch is free as in acts 1 and 2
// game.w is an empty object at the start of every wave, for whatever the type needs to remember.
'use strict';

const HUSH = { n: 6 };
const clearOfShip = make => { let best = null, far = -1; for (let t = 0; t < 40; t++) { const set = make(), m = Math.min(...set.map(q => foeDist(q, ship))); if (m > far) { far = m; best = set; } } return best; }; // places set out over the world, the nearest as far from the ship as it can be
function hushRocks(q) { const a0 = rnd(0, 6.283); for (let i = 0; i < 3; i++) { const a = a0 + (i - 1) * 0.95; makeRock(2, q.x + Math.cos(a) * 135, q.y + Math.sin(a) * 135, q.vx, q.vy, ['gold', 'rust', 'crystal'][Math.floor(Math.random() * 3)]); } q.a0 = a0; } // three rich rocks beside a dish
function hushPost(q) { // the dish, and in Dead Air a Stiller on its bare side: its field lies inside the ring
  spawnHarker(q.x, q.y, q.vx, q.vy); if (waveNow().still) spawnStiller({ x: q.x - Math.cos(q.a0) * 190, y: q.y - Math.sin(q.a0) * 190, vx: q.vx, vy: q.vy });
}
const NEW_WAVES = {
  // ---------- Hush: six Harkers, each beside three rich rocks ----------
  hush: { rocks: 0.5, quota: 0.65, plain: true,
    mix: { sentries: 0, burrs: 0, mags: 0, couriers: 0, noPacks: true },
    field(count) {
      const step = WORLD_W / HUSH.n, best = clearOfShip(() => { // spread round the world
        const off = rnd(0, WORLD_W), flip = Math.random() < 0.5 ? 1 : 0, set = [];
        for (let i = 0; i < HUSH.n; i++) set.push({ x: mod(off + i * step + rnd(-110, 110), WORLD_W), y: mod(((i + flip) % 2 ? 0.75 : 0.25) * WORLD_H + rnd(-240, 240), WORLD_H) });
        return set; });
      for (let i = rocks.length - 1; i >= 0; i--) if (rocks[i].material !== 'stone') { // the ore is beside the dishes and nowhere else: what the last wave left crumbles
        const r = rocks[i]; if (foeOnScreen(r, -120)) burst(r.x, r.y, 8 * r.size, 160, '#8b8a86', 0.7); dropRock(i); }
      ores.length = 0;
      for (let i = rocks.length - 1; i >= 0; i--) if (best.some(q => foeDist(q, rocks[i]) < 210 + rocks[i].r * 0.5)) dropRock(i); // room round each dish
      for (const q of best) {
        const va = rnd(0, 6.283); q.vx = Math.cos(va) * 14; q.vy = Math.sin(va) * 14; hushRocks(q);
      }
      game.w.posts = best; return count;
    },
    setup() { for (const q of game.w.posts || []) hushPost(q); game.w.t = 0; },
    step(dt) { // the quotas of late waves need more than these: a new post forms out of sight for each one that is spent
      if (game.state !== 'play' || !game.w.posts || countKind('harker') >= HUSH.n || (game.w.t += dt) < 6) return;
      for (let i = 0; i < 40; i++) { const x = rnd(0, WORLD_W), y = rnd(0, WORLD_H), q = { x, y, vx: 0, vy: 0 }; if (foeDist(q, ship) < 1150 || enemies.some(e => (e.kind === 'harker' || e.kind === 'stiller') && foeDist(q, e) < 700)) continue;
        for (let j = rocks.length - 1; j >= 0; j--) if (foeDist(q, rocks[j]) < 230) dropRock(j);
        hushRocks(q); hushPost(q); game.w.t = 0; break; }
    },
    tension: x => countKind('hound') ? x : Math.min(x, 0.12) }, // hardly any music until something is after you

  // ---------- Convoy: columns of Couriers on lit lanes ----------
  convoy: { rocks: 0.5, quota: 0.4,
    need: { kind: 'courier', n: 12, name: 'need.courier' }, only: true,
    done: () => needLeft() <= 0,
    mix: { sentries: 0, burrs: 0, mags: 0, couriers: 0, packScale: 0.5 },
    setup() { game.w.lanes = []; game.w.next = 2.5; game.w.n = 0; },
    step(dt) {
      const Q = game.w; if (!Q.lanes) return;
      if (game.state === 'play') { Q.next -= dt; if (Q.next <= 0 && Q.lanes.length < 2) { Q.next = 15; Q.lanes.push(convoyLane(Q.n++)); } }
      for (let i = Q.lanes.length - 1; i >= 0; i--) {
        const L = Q.lanes[i]; L.age += dt;
        if (L.warn > 0) { L.warn -= dt; if (L.warn <= 0) { sfx('convoyGo', L.x0, laneY(L, L.x0)); L.emit = 0; } }
        else if (L.left > 0) { L.emit -= dt; if (L.emit <= 0) { L.emit += 180 / 470; L.left--; laneCourier(L); } }
        else if (!enemies.some(e => e.col === L.id)) { L.fade -= dt; if (L.fade <= 0) Q.lanes.splice(i, 1); }
      }
    },
    under(c, V) { for (const L of game.w.lanes || []) WFX.lane(c, { dir: L.dir, y: x => laneY(L, x), a: Math.atan(L.sl), on: L.warn > 0 ? clamp(L.age / 0.8, 0, 1) : clamp(L.fade, 0, 1), warn: L.warn > 0, cx: V.cx, cy: V.cy, hw: V.hw, hh: V.hh }, ENV_BG); },
    map(c, mx, my, mw, mh) {
      for (const L of game.w.lanes || []) {
        c.strokeStyle = 'rgba(150,215,255,' + (L.warn > 0 && Math.sin(simTime * 12) < 0 ? 0.25 : 0.75) + ')'; c.lineWidth = 1.5; c.beginPath(); let py = null;
        for (let i = 0; i <= 40; i++) { const y = mod(laneY(L, i / 40 * WORLD_W), WORLD_H) / WORLD_H * mh; if (py === null || Math.abs(y - py) > mh / 2) c.moveTo(mx + i / 40 * mw, my + y); else c.lineTo(mx + i / 40 * mw, my + y); py = y; }
        c.stroke();
      }
    } },

  leaders: { base: 'swarm', rocks: 0.45, hounds: true, leaders: true, swarm: 1.15, mix: { sentries: 0, burrs: 0, mags: 0 } },
  swarmstream: { base: 'swarm', rocks: 0.5, hounds: true, stream: true, snags: true, swarm: 0.8, mix: { sentries: 0, burrs: 0, mags: 0 },
    step(dt) { snagsStep(dt); } }, // see cues.js
  powderthicket: { base: 'thicket', rocks: 1.3, rich: 0.4, quota: 1.15, volatile: 0.33, guest: 1, lookouts: 2 },

  // ---------- later versions of two early waves ----------
  heist2: { base: 'heist', rocks: 1.1, rich: 0.9, quota: 0.95, mix: { mags: 6 }, magGap: 4 },
  swarm2: { base: 'swarm', rocks: 0.45, hounds: true, leaders: true, swarm: 1.0, most: 24, mix: { sentries: 0, burrs: 0, mags: 0, packScale: 2 } },

  // ---------- Burn Line: a wall of fire that sweeps round the world ----------
  burnline: { rocks: 1.15, quota: 0.9,
    mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, packScale: 0.7 },
    setup() {
      const dir = Math.random() < 0.5 ? 1 : -1, y = mod(ship.y + rnd(-250, 250), WORLD_H);
      game.w.fire = { x: mod(ship.x - dir * 1700, WORLD_W), dir, gaps: [y, y + WORLD_H / 4 + rnd(-90, 90), y + WORLD_H / 2 + rnd(-90, 90), y + WORLD_H * 3 / 4 + rnd(-90, 90)].map(q => ({ y: mod(q, WORLD_H) })), age: 0, cool: 0, lap: 0, hum: 0 }; // the first gap comes roughly where the ship is
      for (const r of rocks) { r.ahead = undefined; r.burn = 0; }
      logEvent({ k: 'espawn', kind: 'fire', n: 1 });
    },
    step(dt, alive) {
      const F = game.w.fire; if (!F) return;
      F.age += dt; F.x = mod(F.x + F.dir * FIRE.speed * dt, WORLD_W); if (F.cool > 0) F.cool -= dt;
      const drift = FIRE.drift * Math.sin(F.age * 0.21); for (const g of F.gaps) g.y = mod(g.y + drift * dt, WORLD_H);
      const passed = o => { const a = wrapDelta(o.x - F.x, WORLD_W) * F.dir, was = o.ahead; o.ahead = a; return was > 0 && a <= 0 && a > -200; };
      for (const r of rocks) if (passed(r) && !fireGap(F, r.y, 0)) { r.burn = FIRE.soft; r.temp = 0.95; r.hotx = F.dir; r.hoty = 0; burst(r.x, r.y, 2 + 2 * r.size, 240, '#ffb060', 0.5); }
      for (const r of rocks) if (r.burn > 0) r.temp = Math.max(r.temp, 0.16 + 0.5 * Math.min(1, r.burn / 5)); // it stays hot on the side the fire left by
      for (const e of enemies.slice()) if ((e.kind === 'hound' || e.kind === 'pike') && passed(e) && !fireGap(F, e.y, 0)) killEnemy(e, 'fire');
      const d = Math.abs(wrapDelta(ship.x - F.x, WORLD_W));
      if (d < 1000 && (F.hum -= dt) <= 0) { F.hum = 0.42; sfx('fireRoar', F.x, mod(ship.y, WORLD_H), { k: 1 - d / 1000 }); }
      if (alive && game.state === 'play' && F.cool <= 0 && d < FIRE.half + SHIP_R * 0.5 && !fireGap(F, ship.y, SHIP_R * 0.5)) { // it burns, but it never moves the ship
        F.cool = 1; LED.by = 'fire'; const hd = foeHits(FIRE.cost, '#ffa040'); sfx('fireBite'); logEvent({ k: 'scorch', hull: +hd.toFixed(1), shield: Math.round(ship.shield), speed: Math.round(Math.hypot(ship.vx, ship.vy)) });
      }
    },
    points: () => game.w.fire ? [{ x: game.w.fire.x, y: mod(ship.y, WORLD_H), col: '#ff8a30', z: 17 }] : [],
    see(out, seen) { const F = game.w.fire; if (!F) return; for (let q = -7; q <= 7; q++) { const y = ship.y + q * 85; if (fireGap(F, y, 20)) continue; const d = seen(F.x, mod(y, WORLD_H), 40); if (d) out.push({ k: 'wire', x: d[0], y: d[1], vx: F.dir * FIRE.speed, vy: 0, r: 0 }); } },
    under(c, V) { const F = game.w.fire; if (!F) return; for (const r of rocks) if (r.burn > 0) { const k = Math.min(1, r.burn / 2.5); ENV_BG.glow('255,96,24', V.nx(r.x), V.ny(r.y), r.hitR * 4.2, 0.55 * k); } WFX.fireSmoke(c, fireView(F, V), ENV_BG); },
    over(c, V) { const F = game.w.fire; if (F) WFX.fire(c, fireView(F, V), ENV); },
    map(c, mx, my, mw, mh) { const F = game.w.fire; if (!F) return; const x = mx + F.x / WORLD_W * mw; c.fillStyle = '#ff8a30'; for (let i = 0; i < 48; i++) if (!fireGap(F, (i + 0.5) / 48 * WORLD_H, 0)) c.fillRect(x - 1.5, my + i / 48 * mh, 3, mh / 48 + 0.5); c.fillStyle = 'rgba(255,110,40,0.16)'; c.fillRect(F.dir > 0 ? Math.max(mx, x - 0.17 * mw) : x, my, Math.min(0.17 * mw, F.dir > 0 ? x - mx : mx + mw - x), mh); } },

  // ---------- Mother Lode: one huge rich rock on the move ----------
  lode: { rocks: 0.35, quota: 0.85, plain: true, ownOre: true,
    mix: { sentries: 0, burrs: 0, mags: 2, spans: 0, couriers: 0, packScale: 0.5 },
    clear: (x, y) => !game.w.lode || Math.abs(wrapDelta(y - game.w.lode.y, WORLD_H)) > 300,
    field(count) { newLode(1500); return count; },
    step(dt) {
      let L = game.w.lode;
      if (L && rocks.indexOf(L) < 0) { L = game.w.lode = null; game.w.next = 7; } // broken to the core: the next one is on its way
      if (!L) { if (game.state === 'play' && (game.w.next -= dt) <= 0) { newLode(1900); logEvent({ k: 'espawn', kind: 'lode', n: 1 }); } return; }
      const k = 1 - Math.exp(-dt * 1.5); L.vx += (L.cx - L.vx) * k; L.vy += (L.cy - L.vy) * k; // nothing turns it for long
      if ((game.w.hum = (game.w.hum || 0) - dt) <= 0 && foeDist(L, ship) < 900) { game.w.hum = 0.9; sfx('lodeHum', L.x, L.y); }
      for (const e of enemies) if (e.kind === 'magpie' && !e.near1) { e.near1 = true; if (foeDist(L, ship) > 1200) { e.x = mod(L.x - L.cx * 1.4, WORLD_W); e.y = mod(L.y + rnd(-200, 200), WORLD_H); } } // the thieves follow it
    },
    points: () => game.w.lode ? [{ x: game.w.lode.x, y: game.w.lode.y, col: '#ffc23c', z: 20 }] : [],
    under(c, V) { const L = game.w.lode; if (L) WFX.lodeUnder(c, { x: V.nx(L.x), y: V.ny(L.y), r: L.hitR, vx: L.vx, vy: L.vy, shells: L.lode }, ENV_BG); },
    over(c, V) { const L = game.w.lode; if (L) WFX.lodeOver(c, { x: V.nx(L.x), y: V.ny(L.y), r: L.hitR, k: clamp((L.hp - L.shell * (L.lode - 1)) / L.shell, 0, 1), shells: L.lode, near: clamp(1.6 - foeDist(L, ship) / 700, 0, 1) }, ENV); },
    map(c, mx, my, mw, mh) { const L = game.w.lode; if (!L) return; c.fillStyle = '#ffc23c'; c.beginPath(); c.arc(mx + L.x / WORLD_W * mw, my + L.y / WORLD_H * mh, 4 + L.lode, 0, 6.2832); c.fill(); } },

  // ---------- Carom: steel balls and sealed vaults ----------
  carom: { rocks: 0.6, quota: 0.75,
    need: { kind: 'vault', n: 1, name: 'need.vault' },
    mix: { sentries: 0, burrs: 1, mags: 0, spans: 0, couriers: 0, packScale: 0.5 },
    field(count) {
      const n = Math.min(7, 5 + Math.floor(Math.max(0, game.wave - 11) / 8)), spots = clearOfShip(() => { const off = rnd(0, WORLD_W), set = []; for (let i = 0; i < n; i++) set.push({ x: mod(off + i * WORLD_W / n + rnd(-160, 160), WORLD_W), y: mod((i % 2 ? 0.72 : 0.28) * WORLD_H + rnd(-260, 260), WORLD_H) }); return set; }); game.w.opened = [];
      game.w.vaults = spots;
      game.w.drums = spots.slice(0, 5).map((q, i) => { const a = rnd(0, 6.283), d = 480 + 30 * i; return { x: mod(q.x + Math.cos(a) * d, WORLD_W), y: mod(q.y + Math.sin(a) * d * 0.7, WORLD_H) }; }); // each within reach of a Vault
      for (let i = rocks.length - 1; i >= 0; i--) if (spots.some(q => foeDist(q, rocks[i]) < VAULT.r + rocks[i].hitR + 60)) dropRock(i);
      return count;
    },
    clear: (x, y) => !(game.w.vaults || []).concat(game.w.drums || []).some(q => foeDist(q, { x, y }) < 190), // room round each at the start
    setup() { for (const q of game.w.vaults) spawnVault(q.x, q.y); for (const q of game.w.drums) spawnDrum(q.x, q.y); game.w.count = game.w.vaults.length; game.w.t = 0; showHint('drum'); logEvent({ k: 'espawn', kind: 'vault', n: game.w.count }); },
    step(dt) {
      const Q = game.w; if (!Q.count) return;
      for (let i = Q.opened.length - 1; i >= 0; i--) if ((Q.opened[i].age += dt) > 6) Q.opened.splice(i, 1);
      if (game.state === 'play' && countKind('vault') < Q.count && (Q.t += dt) > 7) { Q.t = 0; for (let i = 0; i < 30; i++) { const x = rnd(0, WORLD_W), y = rnd(0, WORLD_H); if (foeDist({ x, y }, ship) < 1000 || rocks.some(r => foeDist({ x, y }, r) < r.hitR + 80) || enemies.some(e => foeDist({ x, y }, e) < 260)) continue; spawnVault(x, y); break; } } // opened ones are replaced, out of sight
    },
    points() { let best = null, d = 1e9; for (const e of enemies) if (e.kind === 'vault') { const q = foeDist(e, ship); if (q < d) { d = q; best = e; } } return best ? [{ x: best.x, y: best.y, col: '#ffdc3c', z: 13 }] : []; }, // the way to the nearest Vault
    under(c, V) { for (const o of game.w.opened || []) WFX.vaultScar(c, { x: V.nx(o.x), y: V.ny(o.y), a: o.a, k: o.age / 6 }, ENV_BG); } },

  // ---------- The Sink: a heavy body that bends every path near it ----------
  sink: { rocks: 0.75, quota: 1.3, plain: true,
    mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, packScale: 0.6 },
    clear: (x, y) => !game.w.sink || foeDist(game.w.sink, { x, y }) > SINK.reach + 60,
    field(count) {
      const a = Math.random() < 0.5 ? 0 : Math.PI; game.w.sink = { x: mod(ship.x + Math.cos(a) * 1250, WORLD_W), y: mod(ship.y + rnd(-250, 250), WORLD_H), turn: Math.random() < 0.5 ? 1 : -1, eat: 0 };
      for (let i = rocks.length - 1; i >= 0; i--) if (foeDist(game.w.sink, rocks[i]) < SINK.reach + 40) dropRock(i);
      for (let i = 0; i < SINK.ring; i++) sinkRock(i, i / SINK.ring * 6.283);
      return Math.max(3, count - 6);
    },
    pull: (x, y) => sinkPull(x, y),
    step(dt) {
      const K = game.w.sink; if (!K) return;
      const fall = o => { const g = sinkPull(o.x, o.y); if (g.d > SINK.reach) return g; o.vx += g.u * dt; o.vy += g.v * dt; return g; };
      for (let i = rocks.length - 1; i >= 0; i--) { const r = rocks[i], g = fall(r); if (g.d < SINK.r + r.hitR * 0.55) { burst(r.x, r.y, 10 + 8 * r.size, 260, '#c9b79a', 0.7); sfx('sinkEat', r.x, r.y, { v: 0.4 + 0.2 * r.size }); K.eat = 1; dropRock(i); } }
      for (let i = ores.length - 1; i >= 0; i--) { const o = ores[i]; if (o.pulled) continue; if (fall(o).d < SINK.r + 4) { ores.splice(i, 1); oreMissed++; } }
      for (const p of pickups) fall(p);
      for (const e of enemies.slice()) if (e.kind === 'hound' && fall(e).d < SINK.r + 14) killEnemy(e, 'rock'); // lured in: that pays triple
      if (K.eat > 0) K.eat -= dt * 1.5;
      if (game.state === 'play' && (K.t = (K.t || 0) - dt) <= 0) { K.t = 2.5; let n = 0; for (const r of rocks) if (r.size > 1 && foeDist(K, r) < SINK.reach) n++; if (n < SINK.ring - 3) sinkRock(Math.floor(rnd(0, SINK.ring)), Math.atan2(wrapDelta(K.y - ship.y, WORLD_H), wrapDelta(K.x - ship.x, WORLD_W)) + rnd(-0.9, 0.9), SINK.reach - 40); } // fresh ones come in on the far side
      const dx = wrapDelta(ship.x - K.x, WORLD_W), dy = wrapDelta(ship.y - K.y, WORLD_H), d = Math.hypot(dx, dy) || 1;
      if (d < SINK.reach && (K.hum = (K.hum || 0) - dt) <= 0) { K.hum = 0.6; sfx('sinkHum', K.x, K.y, { k: 1 - d / SINK.reach }); }
      if (d < SINK.r + SHIP_R && ship.hull > 0) {
        const v = foeBounce({ x: K.x, y: K.y, vx: 0, vy: 0 }, dx, dy, d, SINK.r + SHIP_R, P.bounceLarge);
        if (v > 40) { LED.by = 'sink'; const hd = foeHits(clamp(1.5 * P.shieldCost * v / 100, 8, 40), '#ffd9a0'); sfx('thud', null, null, { impact: Math.max(500, v) }); logEvent({ k: 'sinkhit', impact: Math.round(v), hull: +hd.toFixed(1), shield: Math.round(ship.shield) }); }
      }
    },
    points: () => game.w.sink ? [{ x: game.w.sink.x, y: game.w.sink.y, col: '#c8b8a0', z: 15 }] : [],
    see(out, seen) { const K = game.w.sink, d = K && seen(K.x, K.y, SINK.r); if (d) out.push({ k: 'foe', x: d[0], y: d[1], vx: 0, vy: 0, r: SINK.r, ram: 1e9, win: 0, lose: 45, hard: true }); },
    under(c, V) { const K = game.w.sink; if (K) WFX.sink(c, { x: V.nx(K.x), y: V.ny(K.y), r: SINK.r, reach: SINK.reach, turn: K.turn, eat: Math.max(0, K.eat) }, ENV_BG); },
    solid(V) { const K = game.w.sink; if (K && ROCKS.solid('sink', V.nx(K.x), V.ny(K.y), SINK.r, SINK_AXIS, simTime * 0.12 * K.turn)) return; if (K && rockMeshes[KIND_POOL.sink[0]]) rockGL.draw(rockMeshes[KIND_POOL.sink[0]].fine, V.nx(K.x), V.ny(K.y), SINK.r, SINK_AXIS, simTime * 0.12 * K.turn, 0, 0, 1, 0, 1); },
    over(c, V) { const K = game.w.sink; if (K) WFX.sinkOver(c, { x: V.nx(K.x), y: V.ny(K.y), r: SINK.r, eat: Math.max(0, K.eat) }, ENV); },
    map(c, mx, my, mw, mh) { const K = game.w.sink; if (!K) return; const x = mx + K.x / WORLD_W * mw, y = my + K.y / WORLD_H * mh; c.save(); c.beginPath(); c.rect(mx, my, mw, mh); c.clip(); c.strokeStyle = 'rgba(200,184,160,0.45)'; c.lineWidth = 1; for (const w of [-mw, 0, mw]) for (const q of [-mh, 0, mh]) { c.beginPath(); c.arc(x + w, y + q, SINK.reach / WORLD_W * mw, 0, 6.2832); c.stroke(); } c.fillStyle = '#c8b8a0'; c.beginPath(); c.arc(x, y, 4, 0, 6.2832); c.fill(); c.restore(); } },

  // ---------- Cairn: a boss that wears the field ----------
  cairn: { rocks: 0.85, boss: 'cairn', thin: 0.4,
    mix: { sentries: 0, burrs: 0, mags: 0, spans: 0, couriers: 0, noPacks: true },
    setup() { spawnCairn(); }, tension: x => x + (enemies.some(e => e.kind === 'cairn' && (e.phase === 'clench' || e.phase === 'open')) ? 0.45 : 0.25) },

  // one new enemy at a time, in an ordinary field (the names are from the time when they were only in the lab, and recordings have them)
  labscram: { rocks: 1.0, boss: 'scrambler', thin: 0.45, mix: { sentries: 0, burrs: 1, mags: 0, spans: 0, couriers: 0, packScale: 0.4 },
    rounds: 2, again(n) { spawnScrambler(); if (n > 1) spawnScrambler(true); }, setup() { this.again(roundNow()); }, tension: x => x + 0.3 },
  labpike: { rocks: 1.0, quota: 0.9, pikes: 2, mix: { sentries: 1, burrs: 1, mags: 0, spans: 0, couriers: 0, packScale: 0.5 } },
  labpost: { need: { kind: 'bollard', n: 3, name: 'need.bollard' }, points: () => nearestFoe('bollard', 14),
    base: 'nest', rocks: 1.0, quota: 1, rich: 0.35, posts: 4, mix: { sentries: 3, burrs: 1, mags: 0, spans: 0, couriers: 0, packScale: 0.5 } },
  labthread: { rocks: 0.9, quota: 0.9, threads: 2, mix: { sentries: 1, burrs: 1, mags: 0, spans: 0, couriers: 0, packScale: 0.5 },
    step() { const c = (director.crew || []).find(q => q.kind === 'threader'); if (c) c.keep = game.ore >= game.quota / 2 ? 2 : 1; } }, // one at a time to learn it, the second from half the ore on
};
// ---- crossings: two rules at once, and only pairs that were tried ----
const crossed = (a, b) => Object.assign({}, NEW_WAVES[a], b, { mix: Object.assign({}, NEW_WAVES[a].mix, b.mix) });
Object.assign(NEW_WAVES, {
  firethicket: crossed('burnline', { base: 'thicket', rocks: 1.4, rich: 0.4, quota: 1.4, lookouts: 3, mix: { burrs: 3, packScale: 0.5 } }),
  hushpowder: crossed('hush', { rocks: 0.6, quota: 0.8, volatile: lever('quiet', 0.15, 0.25), plain: true, forgives: true }), // one middle piece in seven is powder, it was one in four. forgives: it asks for the engine off among bursts, so the shield is down more than anywhere, and with the rule about the hull the bold pilot lost ten ships here in twenty flights
  cairnpowder: crossed('cairn', { volatile: 0.4 }),
  caromnest: crossed('carom', { base: 'nest', rocks: 0.65, quota: 1.05, mix: { sentries: 3, burrs: 1 } }),
  firekiln: crossed('burnline', { base: 'furnace', rocks: 0.8, quota: undefined, boss: true, ports: { broken: 16 }, mix: { sentries: 1, burrs: 1, packScale: 1 } }),
});
// ---- remixes: act 4 of the campaign. The one with the Reef is in late-new.js ----
Object.assign(NEW_WAVES, {
  hushstill: crossed('hush', { still: true, quota: 0.55 }),
  pikefire: crossed('burnline', { pikes: 2, quota: 1, lookouts: 3,
    step(dt, alive) { const F = game.w.fire; if (F) for (const e of enemies) if (e.kind === 'pike' && !e.led) { e.led = true; e.x = mod(ship.x + F.dir * 1300, WORLD_W); e.ahead = undefined; } // they come from the side the fire is heading for
      NEW_WAVES.burnline.step(dt, alive); } }),
  postnest: crossed('labpost', { posts: 5, guest: 1, quota: 1.1, mix: { sentries: 5, burrs: 2 },
    points() { let best = null, d = 1e9; for (const e of enemies) if (e.kind === 'sentry') { const q = foeDist(e, ship); if (q < d) { d = q; best = e; } } return best ? [{ x: best.x, y: best.y, col: FOES.bollard.col, z: 15 }] : []; } }), // the way to the nest
});
const LAB_ORDER = ['cairn', 'labscram', 'burnline', 'lode', 'carom', 'labpost', 'sink', 'powder', 'stream', 'hush', 'labpike', 'convoy', 'labthread', 'leaders', 'firethicket', 'hushpowder', 'cairnpowder', 'caromnest', 'swarmstream', 'firekiln', 'powderthicket']; // the lab's waves, in teaching order
const LAB_KIT = ['focus', 'thick', 'spear', 'scoop'];

// A lane is a straight line that closes on itself round the world: level, or climbing one world height a lap.
const laneY = (L, x) => L.y0 + L.sl * x;
function convoyLane(n) {
  const k = [0, 1, -1][n % 3] * (Math.random() < 0.5 ? 1 : -1), sl = k * WORLD_H / WORLD_W, dir = Math.random() < 0.5 ? 1 : -1;
  const x0 = ship.x - dir * 1750, near = ship.y + (Math.random() < 0.5 ? -1 : 1) * rnd(160, 380), size = Math.min(6, 4 + Math.floor((game.wave - 12) / 4) + (n > 2 ? 1 : 0));
  const L = { id: 'c' + (++enemyId), sl, dir, x0, y0: near - sl * ship.x, warn: 4, left: size, emit: 0, age: 0, fade: 1 };
  logEvent({ k: 'espawn', kind: 'convoy', n: size }); return L;
}
function laneCourier(L) {
  const q = 1 / Math.hypot(1, L.sl), ux = L.dir * q, uy = L.dir * L.sl * q;
  enemies.push({ id: ++enemyId, kind: 'courier', col: L.id, span: 11, x: mod(L.x0, WORLD_W), y: mod(laneY(L, L.x0), WORLD_H), ux, uy, vx: ux * 470, vy: uy * 470, a: Math.atan2(uy, ux), r: 28, hp: 160 * foeHull(), life: 0, state: 'run', t: 0, hitFlash: 0, block: 0, trail: [] });
}

// ---- Burn Line ----
const FIRE = { speed: 360, gap: 340, drift: 45, soft: 8, cost: 25, half: 26 };
const fireGap = (F, y, room) => F.gaps.some(g => Math.abs(wrapDelta(y - g.y, WORLD_H)) < FIRE.gap / 2 - room); // room: how much must be clear on both sides
const fireView = (F, V) => ({ x: V.nx(F.x), dir: F.dir, gaps: F.gaps, half: FIRE.gap / 2, cx: V.cx, cy: V.cy, hw: V.hw, hh: V.hh });

// ---- Mother Lode: 6000 hit points in three shells. A hit never breaks more than one of them. ----
const LODE = { shell: 2000, more: 0.03, r: [0, 118, 165, 210], speed: 260, shed: 9 };
function newLode(far) {
  const dir = Math.random() < 0.5 ? 1 : -1, r = makeRock(3, ship.x - dir * far, ship.y + rnd(-330, 330), 0, 0, 'gold'), va = rnd(-0.22, 0.22);
  r.cx = r.vx = Math.cos(va) * LODE.speed * dir; r.cy = r.vy = Math.sin(va) * LODE.speed; r.lode = 3; r.shell = LODE.shell * bossHull(25, LODE.more); r.hp = r.maxHp = 3 * r.shell; r.tumble = 0.035 * (Math.random() < 0.5 ? -1 : 1); r.tint = 1; lodeShell(r);
  for (let i = rocks.length - 1; i >= 0; i--) if (rocks[i] !== r && foeDist(rocks[i], r) < r.hitR + rocks[i].hitR + 20) dropRock(i);
  game.w.lode = r; sfx('lodeHum', r.x, r.y); return r;
}
function lodeShell(r) { r.hitR = LODE.r[r.lode]; r.radius = r.hitR * 1.1; r.kind = KIND_POOL.lode[3 - r.lode]; }
function hitLode(r, dmg, by) {
  r.hit = 0.06; if (shotDone(r, by)) return false; const floor = r.shell * (r.lode - 1); r.hp -= Math.min(dmg, 0.9 * r.shell);
  if (r.hp > floor) return false;
  const old = r.hitR; r.hp = floor; r.lode--; shotBroke(r, by); logEvent({ k: 'shell', left: r.lode, by });
  if (r.lode) lodeShell(r);
  for (let i = 0; i < LODE.shed; i++) { // the shell comes away in pieces that travel on with it
    const a = (i + rnd(-0.3, 0.3)) / LODE.shed * 6.283, v = rnd(110, 230), q = makeRock(2, r.x + Math.cos(a) * old * 0.95, r.y + Math.sin(a) * old * 0.95, r.vx + Math.cos(a) * v, r.vy + Math.sin(a) * v, ['gold', 'gold', 'rust', 'crystal'][Math.floor(Math.random() * 4)]);
    q.noHit = true; q.shed = q.loot = true; spinPiece(q, Math.cos(a), Math.sin(a));
  }
  foeOre(r.x, r.y, r.vx, r.vy, 12, 3, '#ffc23c', 420, 1.5); bossDrop(r.x, r.y);
  gravel({ x: r.x, y: r.y, vx: r.vx, vy: r.vy, hitR: old, size: 3, material: 'gold' }, by, 0, 0); burst(r.x, r.y, 60, 620, '#ffce6a', 1.1);
  blasts.push({ x: r.x, y: r.y, age: 0, life: 0.6, R: old * 1.9, color: '255,190,90' }); thump(r.x, r.y, 0.5, '255,214,140', 0.28); sfx('lodeBreak', r.x, r.y);
  if (!r.lode) { const i = rocks.indexOf(r); if (i >= 0) { endEncounter(r); rocks.splice(i, 1); logEvent({ k: 'kill', id: r.id, size: 3, by }); } addScore(1500); return true; }
  return false;
}

// ---- The Sink ----
const SINK = { r: 80, reach: 780, pull: 700, ring: 12 };
const SINK_AXIS = [0.25, 0.2, 0.947], SG = { u: 0, v: 0, d: 1e9 };
function sinkPull(x, y) { // the pull at a place: 700 at its surface, nothing at SINK.reach
  const K = game.w.sink; SG.u = SG.v = 0; SG.d = 1e9; if (!K) return SG;
  const dx = wrapDelta(K.x - x, WORLD_W), dy = wrapDelta(K.y - y, WORLD_H), d = Math.hypot(dx, dy) || 1; SG.d = d;
  if (d < SINK.reach) { const a = SINK.pull * Math.min(1, (SINK.reach - d) / (SINK.reach - SINK.r)); SG.u = dx / d * a; SG.v = dy / d * a; }
  return SG;
}
function sinkRock(i, a, far) { // one more rock on a round path: the speed that the pull there bends into a circle
  const K = game.w.sink, d = far || 235 + 75 * (i % 4) + rnd(-15, 15), v = Math.sqrt(SINK.pull * Math.max(0.12, (SINK.reach - d) / (SINK.reach - SINK.r)) * Math.min(d, SINK.reach * 0.7)) * (far ? 0.72 : 1);
  return makeRock(i % 3 === 2 ? 3 : 2, K.x + Math.cos(a) * d, K.y + Math.sin(a) * d, -Math.sin(a) * v * K.turn, Math.cos(a) * v * K.turn, ['gold', 'rust', 'crystal'][Math.floor(Math.random() * 3)]);
}

// The lab once asked for half as much again, so that a wave lasted long enough to judge it. The waves of the campaign do by themselves now.
// A wave type may set a figure of its own (long).
const LAB_LONG = 1, LAB_SWARM = 1;

// ---- a second round: some bosses do not come alone. A ship lost in the second round starts there again. ----
const ROUND = { wait: 4, hull: 15 };
const roundNow = () => { const R = game.rounds; if (R) R.t = 0; return R ? R.n : 1; };
function roundNext(dt) { // asked when no boss is left: true while another one is still to come
  const T = waveNow(), R = game.rounds = game.rounds || { n: 1, t: 0 };
  if (R.t > 0) { if ((R.t -= dt) <= 0) T.again(R.n); return true; }
  if (R.n >= (T.rounds || 1)) return false;
  R.n++; R.t = ROUND.wait; banner(() => tr('msg.another')); game.msgT = ROUND.wait; ship.shield = shieldMax(); ship.hull = Math.min(100, ship.hull + ROUND.hull); logEvent({ k: 'round', n: R.n }); return true;
}
const roundText = () => waveNow().rounds ? '    ' + tr('hud.round', { n: game.rounds ? game.rounds.n : 1, all: waveNow().rounds }) : '';
const roundWait = () => game.rounds && game.rounds.t > 0 ? tr('hud.another') : tr('hud.broken');
