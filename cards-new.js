// Thrust: the newer upgrade cards, and the rules of the two pickup weapons. index.html appends NEW_CARDS to UPGRADES and
// asks here for the drawing on the card (NEW_ICONS) and what each card does in flight. How strong a card is, and the figures
// printed on it, are in rarity.js. What it is called and says: card.ID.name and card.ID.text in lang-en.js.
//   from    the first wave after which a card may be offered. The lab offers all of them from the start.
//   ram     one of the new ram cards. An offer holds one weapon or ram card at most, see makeOffer in rarity.js
//   rack    a card that makes shots for the weapons, or is for all of them. One of weapon, rack and ram cards in an offer. No floor of shots comes with it: see the forge in arms-new.js
//   knows   offered only once this weapon has been fired in this run, or 'any' of them
//   arm     a weapon card: the pickup weapon it belongs to. It is offered once that weapon has been fired in this run, see armKnown.
// A lab address may fit cards from the start:  ?lab&cards=cold,bow:epic,pierce:legendary   (all:rare fits every card)
// and load weapons:  &slot=scatter,sledge   (the first two on the buttons, any more on the rack; the Lance always on the first)
'use strict';

const NEW_CARDS = [
  // the pickup weapons
  { id: 'trident', max: 1, from: 3, arm: 'lance' },
  { id: 'lane',    max: 1, from: 11, arm: 'lance' },
  { id: 'ends',    max: 1, from: 6, arm: 'lance' },
  { id: 'fault',   max: 1, from: 14, arm: 'lance' },
  { id: 'ring',    max: 1, from: 5, arm: 'scatter' },
  { id: 'choke',   max: 1, from: 7, arm: 'scatter' },
  { id: 'hand',    max: 1, from: 9, arm: 'backdraft' },
  { id: 'slow',    max: 1, from: 13, arm: 'backdraft' },
  { id: 'haul',    max: 1, from: 15, arm: 'sledge' },
  { id: 'swing',   max: 1, from: 18, arm: 'sledge' },
  // the forge: they make shots. Not for one weapon only, so they bring no floor of shots
  { id: 'forge', max: 1, from: 10, rack: true, knows: 'lance' },
  { id: 'smith', max: 1, from: 14, rack: true, knows: 'any' },
  // for every weapon. No floor either
  { id: 'parting', max: 1, from: 16, rack: true, knows: 'any' },
  // rams
  { id: 'clean',  max: 1, from: 5, ram: true },
  { id: 'roll',   max: 1, from: 8, ram: true },
  { id: 'swipe',  max: 1, from: 12, ram: true },
  { id: 'pinball', max: 1, from: 6, ram: true },
  // flight, rams, ore
  { id: 'thunder', max: 1, from: 10 },
  { id: 'cold',   max: 1, from: 20 },
  { id: 'skim',   max: 1, from: 20 },
  { id: 'bow',    max: 1, from: 20 },
  { id: 'last',   max: 1, from: 20 },
  { id: 'ballast', max: 1, from: 20 },
  // the beam
  { id: 'wide',    max: 1, from: 9 },
  { id: 'rubble',  max: 1, from: 11 },
  { id: 'smoul',   max: 1, from: 13 },
  { id: 'close',   max: 1, from: 17 },
  { id: 'headway', max: 1, from: 19 },
  // the Blast, the rams, the scoop
  { id: 'fuse',    max: 1, from: 8 },
  { id: 'under',   max: 1, from: 9 },
  { id: 'press',   max: 1, from: 13 },
  { id: 'hinge',   max: 1, from: 15 },
  { id: 'plough',  max: 1, from: 15 },
  { id: 'broad',   max: 1, from: 17 },
];
const NEW_ICONS = { // L(x0, y0, x1, y1) a line, A(cx, cy, r, a0, a1) an arc, in a box from -1 to 1
  trident(L, A) { L(-0.95, 0, 0.95, 0); L(0.95, 0, 0.62, -0.24); L(0.95, 0, 0.62, 0.24); L(-0.5, 0, 0.6, -0.72); L(0.6, -0.72, 0.2, -0.7); L(0.6, -0.72, 0.42, -0.36); L(-0.5, 0, 0.6, 0.72); L(0.6, 0.72, 0.2, 0.7); L(0.6, 0.72, 0.42, 0.36); },
  lane(L, A) { L(-0.95, -0.62, 0.95, -0.62); L(-0.95, 0.62, 0.95, 0.62); for (const x of [-0.62, 0, 0.62]) { L(x - 0.16, -0.3, x + 0.14, 0); L(x + 0.14, 0, x - 0.16, 0.3); } },
  ring(L, A) { A(0, 0, 0.2, 0, 6.2832); L(0.32, 0, 0.98, 0); L(0.3, -0.1, 0.92, -0.32); L(0.3, 0.1, 0.92, 0.32); for (let i = 1; i < 9; i++) { const a = 0.35 + i * 0.6203, c = Math.cos(a), s = Math.sin(a); L(0.34 * c, 0.34 * s, 0.7 * c, 0.7 * s); } },
  hand(L, A) { L(-0.95, 0.72, -0.12, 0.72); A(-0.12, 0.12, 0.6, 0, 1.5708); L(0.48, 0.12, 0.48, -0.86); L(0.48, -0.9, 0.16, -0.52); L(0.48, -0.9, 0.8, -0.52); L(-0.95, 0.3, -0.2, 0.3); A(-0.2, 0.1, 0.2, 0, 1.5708); L(0, 0.1, 0, -0.3); },
  slow(L, A) { L(0.95, 0, 0.42, -0.3); L(0.95, 0, 0.42, 0.3); L(0.42, -0.3, 0.42, 0.3); L(0.34, -0.16, -0.5, -0.8); L(-0.5, -0.8, -0.36, -0.42); L(-0.36, -0.42, -0.92, -0.42); L(-0.92, -0.42, -0.56, 0); L(-0.56, 0, -0.92, 0.42); L(-0.92, 0.42, -0.36, 0.42); L(-0.36, 0.42, -0.5, 0.8); L(-0.5, 0.8, 0.34, 0.16); L(0.2, 0, -0.26, 0); },
  haul(L, A) { L(-0.95, -0.62, 0.3, -0.62); L(-0.95, 0.62, 0.3, 0.62); L(0.3, -0.62, 0.95, 0); L(0.95, 0, 0.3, 0.62); L(-0.6, 0, 0.45, 0); L(0.45, 0, 0.12, -0.26); L(0.45, 0, 0.12, 0.26); L(-0.95, -0.24, -0.7, -0.24); L(-0.95, 0.24, -0.7, 0.24); },
  forge(L, A) { L(-0.95, -0.3, 0.95, -0.3); L(0.95, -0.3, 0.6, -0.58); L(0.95, -0.3, 0.6, -0.02); L(-0.6, 0.12, 0.45, 0.12); L(0.45, 0.12, 0.12, 0.46); L(0.12, 0.46, 0.12, 0.62); L(0.12, 0.62, 0.42, 0.9); L(0.42, 0.9, -0.52, 0.9); L(-0.52, 0.9, -0.24, 0.62); L(-0.24, 0.62, -0.24, 0.46); L(-0.24, 0.46, -0.6, 0.12); L(-0.4, -0.58, -0.62, -0.92); L(-0.05, -0.62, -0.05, -0.98); L(0.28, -0.58, 0.48, -0.92); },
  smith(L, A) { L(-0.95, 0.2, 0.6, 0.2); L(0.6, 0.2, 0.95, 0.34); L(0.95, 0.34, 0.25, 0.52); L(0.25, 0.52, 0.25, 0.66); L(0.25, 0.66, 0.5, 0.92); L(0.5, 0.92, -0.7, 0.92); L(-0.7, 0.92, -0.45, 0.66); L(-0.45, 0.66, -0.45, 0.5); L(-0.45, 0.5, -0.95, 0.2); L(0.9, -0.78, 0, -0.38); L(-0.13, -0.74, 0.13, -0.02); L(-0.13, -0.74, -0.42, -0.63); L(-0.42, -0.63, -0.16, 0.09); L(-0.16, 0.09, 0.13, -0.02); L(-0.62, -0.02, -0.86, -0.16); L(-0.6, -0.26, -0.78, -0.48); },
  parting(L, A) { L(-0.95, 0.5, -0.1, 0.5); L(-0.1, 0.5, -0.36, 0.28); L(-0.1, 0.5, -0.36, 0.72); A(-0.1, -0.02, 0.24, 0, 6.2832); L(0.12, -0.18, 0.86, -0.86); L(0.86, -0.86, 0.5, -0.84); L(0.86, -0.86, 0.84, -0.5); L(-0.9, -0.62, -0.9, -0.16); L(-0.62, -0.62, -0.62, -0.16); A(-0.1, -0.02, 0.62, 0.35, 1.0); },
  clean(L, A) { L(-0.95, 0, -0.1, 0); L(-0.1, 0, -0.42, -0.26); L(-0.1, 0, -0.42, 0.26); A(0.3, 0, 0.52, -1.25, 1.25); A(0.3, 0, 0.52, 1.9, 4.38); L(0.3, -0.86, 0.3, 0.86); A(0.86, -0.62, 0.07, 0, 6.2832); A(0.98, 0, 0.07, 0, 6.2832); A(0.86, 0.62, 0.07, 0, 6.2832); },
  roll(L, A) { A(0, 0, 0.66, 3.5, 6.0); A(0, 0, 0.66, 0.36, 2.86); L(0.64, -0.2, 0.36, -0.42); L(0.64, -0.2, 0.86, -0.48); L(-0.64, 0.2, -0.36, 0.42); L(-0.64, 0.2, -0.86, 0.48); A(0, 0, 0.13, 0, 6.2832); L(-0.95, -0.9, -0.5, -0.9); L(-0.25, -0.9, 0.2, -0.9); L(0.45, -0.9, 0.9, -0.9); },
  swipe(L, A) { A(0, 0, 0.92, -1.32, 1.32); A(-0.86, 0, 1.41, -0.68, 0.68); L(-0.12, -0.52, 0.14, 0.4); L(0.14, 0.4, -0.38, 0.4); L(-0.38, 0.4, -0.12, -0.52); L(-0.95, -0.4, -0.55, -0.4); L(-0.95, 0, -0.6, 0); L(-0.95, 0.4, -0.65, 0.4); },
  cold(L, A) { L(-0.95, 0, -0.45, 0); L(-0.8, -0.35, -0.5, -0.35); L(-0.8, 0.35, -0.5, 0.35); L(-0.1, -0.5, 0.9, 0); L(0.9, 0, -0.1, 0.5); L(-0.1, 0.5, 0.15, 0); L(0.15, 0, -0.1, -0.5); },
  skim(L, A) { A(0, 0.55, 0.62, 3.5, 5.95); L(-0.95, -0.45, 0.95, -0.45); L(0.95, -0.45, 0.65, -0.68); L(0.95, -0.45, 0.65, -0.22); A(-0.3, -0.18, 0.07, 0, 6.2832); A(0.05, -0.24, 0.07, 0, 6.2832); },
  bow(L, A) { L(-0.9, -0.5, -0.2, 0); L(-0.2, 0, -0.9, 0.5); A(0.35, -0.42, 0.24, 0, 6.2832); A(0.35, 0.42, 0.24, 0, 6.2832); L(0.7, -0.5, 0.98, -0.58); L(0.7, 0.5, 0.98, 0.58); },
  last(L, A) { A(0, 0, 0.85, -1.57, -0.7); L(0, -0.4, 0.16, -0.1); L(0.16, -0.1, 0.45, 0); L(0.45, 0, 0.16, 0.1); L(0.16, 0.1, 0, 0.45); L(0, 0.45, -0.16, 0.1); L(-0.16, 0.1, -0.45, 0); L(-0.45, 0, -0.16, -0.1); L(-0.16, -0.1, 0, -0.4); },
  ballast(L, A) { A(-0.72, 0.5, 0.2, 0, 6.2832); A(-0.3, 0.18, 0.2, 0, 6.2832); A(0.12, -0.14, 0.2, 0, 6.2832); L(0.3, -0.3, 0.42, -0.4); A(0.35, -0.3, 0.6, -1.9, 0.75); L(-0.5, 0.35, -0.48, 0.32); L(-0.1, 0.03, -0.06, 0); },
  wide(L, A) { L(-0.95, 0, -0.55, -0.45); L(-0.55, -0.45, 0.95, -0.45); L(-0.95, 0, -0.55, 0.45); L(-0.55, 0.45, 0.95, 0.45); L(-0.5, 0, 0.95, 0); },
  rubble(L, A) { A(-0.4, -0.35, 0.3, 0, 6.2832); A(0.4, 0.4, 0.3, 0, 6.2832); L(-0.55, -0.45, -0.25, -0.25); L(0.25, 0.5, 0.55, 0.3); L(-0.8, 0.8, 0.75, -0.75); L(0.75, -0.75, 0.4, -0.7); L(0.75, -0.75, 0.7, -0.4); },
  smoul(L, A) { A(0, 0, 0.8, 0, 6.2832); L(-0.1, -0.8, 0.15, -0.35); L(0.15, -0.35, -0.2, 0); L(-0.2, 0, 0.1, 0.35); L(0.1, 0.35, -0.05, 0.8); L(-0.2, 0, -0.55, 0.15); L(0.15, -0.35, 0.5, -0.2); },
  close(L, A) { A(0.5, 0, 0.42, 0, 6.2832); L(-0.95, 0, 0.05, 0); L(-0.6, -0.65, -0.3, -0.4); L(-0.6, 0.65, -0.3, 0.4); L(0.5, -0.2, 0.7, 0); L(0.7, 0, 0.5, 0.2); L(0.5, 0.2, 0.3, 0); L(0.3, 0, 0.5, -0.2); },
  headway(L, A) { L(-0.95, 0, 0.95, 0); L(0.95, 0, 0.62, -0.3); L(0.95, 0, 0.62, 0.3); L(-0.95, -0.4, -0.35, -0.4); L(-0.15, -0.4, 0.3, -0.4); L(-0.95, 0.4, -0.35, 0.4); L(-0.15, 0.4, 0.3, 0.4); },
  under(L, A) { A(0, 0, 0.85, 0.9, 5.4); L(-0.35, 0, 0.95, 0); L(0.95, 0, 0.6, -0.32); L(0.95, 0, 0.6, 0.32); A(0, 0, 0.42, 1.2, 5.1); },
  press(L, A) { L(-0.75, -0.8, 0.75, -0.8); L(-0.75, 0.8, 0.75, 0.8); L(0, -0.8, 0, -0.45); L(0, 0.8, 0, 0.45); L(-0.5, 0.25, -0.3, -0.25); L(-0.3, -0.25, 0.3, -0.25); L(0.3, -0.25, 0.5, 0.25); L(0.5, 0.25, -0.5, 0.25); },
  hinge(L, A) { A(-0.1, 0.1, 0.2, 0, 6.2832); L(-0.95, 0.75, -0.25, 0.22); L(0.03, -0.03, 0.55, -0.85); L(0.55, -0.85, 0.2, -0.7); L(0.55, -0.85, 0.62, -0.48); A(0.45, 0.35, 0.3, 0, 6.2832); },
  plough(L, A) { A(-0.5, 0, 0.8, -0.95, 0.95); L(-0.9, -0.3, -0.25, 0); L(-0.25, 0, -0.9, 0.3); L(0.55, -0.55, 0.8, -0.75); L(0.6, -0.1, 0.95, -0.12); L(0.6, 0.25, 0.92, 0.35); L(0.5, 0.6, 0.72, 0.85); },
  broad(L, A) { L(0, -0.35, 0.28, 0.35); L(0.28, 0.35, 0, 0.18); L(0, 0.18, -0.28, 0.35); L(-0.28, 0.35, 0, -0.35); A(0, 0, 0.85, -0.7, 0.7); A(0, 0, 0.85, 2.44, 3.84); L(-0.6, -0.8, 0.6, -0.8); L(0.6, -0.8, 0.35, -0.98); L(0.6, -0.8, 0.35, -0.62); },
};
const isNewCard = id => id in NEW_ICONS;

// ---------- what they do in flight ----------
const SHAVE = { near: 28, speed: 350, usual: 12 }; // Close Shave: how near and how fast a pass has to be. usual: passes in a wave, from the owner's won run (486 in 40 waves)
const COLD = { wait: 0.8, burn: 0.4 }, BALLAST = { most: 0.6 };
const GEAR = { coast: 0, cold: 0, armed: false, hinge: 0, bent: [], slide: 0, roll: 0, rollT: 0, brake: 0, braked: -1, forged: -1, smith: 0, smithT: 0, lastW: -1, lastN: 0, lane: false }; // from hinge on: see arms-new.js. roll: rams in a row, rollT: seconds left for the next. brake: seconds left for the free ram after a Handbrake, braked: when the last one was. forged: the wave that has had its forged shot. smith: rocks counted for the next one, smithT: how long its notches still show. lastN: last shots that went off twice in wave lastW
function gearReset() { GEAR.coast = GEAR.cold = 0; GEAR.armed = false; armsReset(); }
function gearThrust(dt, level) { // once a step: how much stronger the engine is right now
  if (level > 0) {
    if (GEAR.armed) { GEAR.cold = COLD.burn; GEAR.armed = false; sfx('coldBurn'); }
    GEAR.coast = 0;
  } else { GEAR.coast += dt; if (up('cold') && !GEAR.armed && GEAR.coast >= COLD.wait) { GEAR.armed = true; sfx('coldReady'); } }
  if (GEAR.cold > 0) GEAR.cold -= dt;
  return gearAhead(0);
}
const gearAhead = t => GEAR.cold > t ? cv('cold') : 1; // the same, t seconds from now, for the path preview
const ramEase = () => up('last') && ship.shield < 25 && ship.hull > 0 ? cv('last') : 0; // Last Light: every ram counts as this much faster
const chainEase = () => up('ballast') ? Math.min(BALLAST.most, cv('ballast') * (game.mult - 1)) : 0; // Ballast: the share off the cost of a ram kill
const SKIM = { dmg: 60 }, skimHits = []; // the pass also cracks the rock: so much for each unit of strength, times the act. Struck once the loop over the rocks is done
function skimRun() { for (const r of skimHits.splice(0)) if (rocks.includes(r) && !r.lode && !r.held) damageRock(r, SKIM.dmg * up('skim') * might(), 'skim', ship.vx, ship.vy); }
function skimRock(r) { // Skimmer: a thin shell of it comes away and follows the ship
  if (r.skimmed > simTime) return; r.skimmed = simTime + 5;
  const o = ORE_KIND[r.material] || ORE_KIND.stone, dx = wrapDelta(ship.x - r.x, WORLD_W), dy = wrapDelta(ship.y - r.y, WORLD_H), d = Math.hypot(dx, dy) || 1, x = mod(r.x + dx / d * r.hitR, WORLD_W), y = mod(r.y + dy / d * r.hitR, WORLD_H);
  ores.push({ x, y, vx: ship.vx * 0.6 + dx / d * 120, vy: ship.vy * 0.6 + dy / d * 120, age: 0, life: P.oreLife, value: o.value, color: o.color, pulled: true, ph: 0 });
  for (let i = 0; i < 9; i++) particles.push({ x, y, vx: ship.vx * rnd(0.2, 0.9) + rnd(-90, 90), vy: ship.vy * rnd(0.2, 0.9) + rnd(-90, 90), age: 0, life: rnd(0.25, 0.6), color: i % 3 ? '#a9a7a1' : o.color, size: rnd(3, 7), spin: rnd(-12, 12) });
  skimHits.push(r); sfx('skimPeel', x, y); logEvent({ k: 'skim', id: r.id });
}
function bowThrow(first) { // Heavy Bow: the halves of the rock just rammed go on ahead of the ship
  const v = Math.hypot(ship.vx, ship.vy) || 1, a = Math.atan2(ship.vy, ship.vx); let i = 0;
  for (const q of rocks) if (q.id >= first) { const w = a + (i++ % 2 ? 0.15 : -0.15); q.vx = Math.cos(w) * (v + 330); q.vy = Math.sin(w) * (v + 330); q.thrown = 1; q.flung = 0; q.noHit = true; q.temp = Math.max(q.temp, 0.3); }
  if (i) sfx('bowThrow');
}
function gearRocks(dt) { // pieces on their way
  if (!up('bow')) return;
  for (const q of rocks) { if (!(q.thrown > 0)) continue;
    q.thrown -= dt; if (Math.random() < 0.35) particles.push({ x: q.x + rnd(-0.6, 0.6) * q.hitR, y: q.y + rnd(-0.6, 0.6) * q.hitR, vx: q.vx * 0.35, vy: q.vy * 0.35, age: 0, life: rnd(0.25, 0.5), color: Math.random() < 0.5 ? '#ffb070' : '#8b8a86', size: rnd(3, 7), spin: rnd(-9, 9) });
    for (const e of enemies.slice()) if (FOES[e.kind] && FOES[e.kind].spread ? FOES[e.kind].touch(e, q.x, q.y, q.hitR) : foeDist(e, q) < e.r + q.hitR) { q.thrown = 0; burst(mod((q.x + e.x) / 2, WORLD_W), q.y, 12, 380, '#ffd9a0', 0.4); sfx('thud', e.x, e.y, { impact: 600 }); logEvent({ k: 'bow', kind: e.kind }); damageEnemy(e, cv('bow') * might(), 'bow'); break; }
    if (q.thrown <= 0) { q.thrown = 0; q.vx *= 0.45; q.vy *= 0.45; if (q.clean) crushLater(q, 'clean'); } } // Clean Break: what flew on goes to ore where it ends
}
function gearFlame(c, fl) { // drawn with the engine flames, along the ship's own axis
  if (!(GEAR.cold > 0)) return; const len = 92 * (0.86 + 0.14 * Math.sin(simTime * 88)) + fl;
  for (const [w, col] of [[12, 'rgba(70,150,255,0.42)'], [6.5, 'rgba(150,215,255,0.8)'], [2.6, 'rgba(255,255,255,0.95)']]) { c.fillStyle = col; c.beginPath(); c.moveTo(-24, -w); c.quadraticCurveTo(-24 - len * 0.45, -w * 0.9, -24 - len * (0.6 + 0.033 * w), 0); c.quadraticCurveTo(-24 - len * 0.45, w * 0.9, -24, w); c.closePath(); c.fill(); }
  c.fillStyle = 'rgba(235,248,255,0.8)'; for (let i = 1; i < 4; i++) { const x = -24 - len * 0.2 * i; c.beginPath(); c.ellipse(x, 0, 5 - i * 0.7, 3.4 - i * 0.6, 0, 0, 6.2832); c.fill(); } // the bright knots of a jet at full pressure
  glow(c, '90,170,255', -34, 0, 150, 0.8);
}
function gearGlow(c) { // with the ship, whether the engine runs or not
  c.globalCompositeOperation = 'lighter';
  if (GEAR.armed) { const q = 0.6 + 0.4 * Math.sin(simTime * 9); glow(c, '90,170,255', -26, 0, 56, 0.75 * q); glow(c, '230,245,255', -26, 0, 20, q); } // Cold Burn is ready
  if (ramEase()) { const q = 0.6 + 0.4 * Math.sin(simTime * 14); glow(c, '255,70,40', 22, 0, 74, 0.7 * q); c.strokeStyle = 'rgba(255,150,110,' + (0.8 * q).toFixed(3) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(2, 0, 30, -0.62, 0.62); c.stroke(); } // Last Light: the bow burns
  c.globalCompositeOperation = 'source-over';
}

// ---------- the pickup weapons: two buttons and a rack ----------
// ship.alt is what the first of the two buttons fires (C), ship.alt2 the second (V). Everything else the ship owns waits in ship.rack, the
// next one first. Nothing is ever thrown away: a pickup of a kind that is owned adds its shots wherever that weapon is, a new kind goes to an
// empty button, or to the end of the rack. A button that runs dry takes the next weapon from the rack, so the rack is empty whenever a button is.
// The Lance is pinned to the first button: whenever the ship owns Lance shots they are there, never on the second button or the rack. When it
// runs empty the next weapon from the rack stands in for it. The moment a Lance is picked up it is back, and the stand-in goes to the second
// button if that is empty, otherwise to the end of the rack, with all its shots.
// The cycle button (F) puts the next weapon on the second button and what was there at the end of the rack. The first button is never
// changed by it: that is the one weapon a pilot can fire without looking. There is no upper limit on shots.
const SLOT = { lance: 2, scatter: 3, backdraft: 2, sledge: 1 }; // how many shots a pickup of each kind brings
const REFILL_WAIT = 0.6, inSlot = t => t in SLOT, slotOf = i => i ? ship.alt2 : ship.alt; // REFILL_WAIT: a button that has just changed by itself does not fire for this long, or a second tap would waste a shot of the new weapon
const armName = t => tr('arm.' + t);
const rackNow = () => ship.rack.map(s => [s.type, s.n]); // for the recording
function slotSet(i, t, n) { const s = { type: t, n }; if (i) ship.alt2 = s; else ship.alt = s; return s; }
let slotOut = null; // what a Lance has just sent off the first button: [kind, shots, where to]
function slotAdd(t, n) { // returns where the shots went: 0 or 1 for a button, 2 for the rack
  slotOut = null;
  if (t === 'lance' && ship.alt.n > 0 && ship.alt.type !== 'lance') {
    const s = ship.alt, to = ship.alt2.n > 0 ? 2 : 1; slotSet(0, t, n); if (to === 1) ship.alt2 = s; else ship.rack.push(s); slotOut = [s.type, s.n, to];
    for (const i of to === 1 ? [0, 1] : [0]) { const w = i ? 'altWait2' : 'altWait'; ship[w] = Math.max(ship[w] || 0, REFILL_WAIT); slotFlash(i); } // a thumb already on its way down fires nothing
    return 0;
  }
  for (const i of [0, 1]) if (slotOf(i).n > 0 && slotOf(i).type === t) { slotOf(i).n += n; return i; }
  const r = ship.rack.find(s => s.type === t); if (r) { r.n += n; return 2; }
  for (const i of [0, 1]) if (slotOf(i).n <= 0) { slotSet(i, t, n); return i; }
  ship.rack.push({ type: t, n }); return 2;
}
let slotGot = null; // for the recording: where the last pickup went
function slotLoad(t) { // returns the line to show
  const to = slotAdd(t, SLOT[t]); slotGot = { to, n: to < 2 ? slotOf(to).n : ship.rack.find(s => s.type === t).n, rack: rackNow() }; if (slotOut) slotGot.out = slotOut;
  showHint(t); if (to === 2) showHint('rack');
  if (slotOut) { game.rackT = simTime; sfx('rackSwap', null, null, { v: 0.7 }); showHint('lanceback'); }
  return tr(to === 2 ? 'got.rack' : slotOut ? 'got.first' : 'got.arm', { weapon: armName(t), n: SLOT[t] });
}
// A weapon card means a floor of shots: at the start of every wave, after a lost ship, and the moment the card is taken, the weapon is filled up
// to this many. It only fills up, so a shot not fired is a shot not refilled, and saving gains nothing. What was found stays on top.
const FLOOR = { lance: 2, scatter: 2, backdraft: 2, sledge: 1 }; // with one card for the weapon. A second one makes it one more, and that is the most
const armFloor = t => { const n = UPGRADES.filter(u => u.arm === t && up(u.id)).length; return n ? FLOOR[t] + (n > 1 ? 1 : 0) : 0; };
const armCount = t => [ship.alt, ship.alt2, ...ship.rack].reduce((n, s) => n + (s.type === t ? Math.max(0, s.n) : 0), 0);
function armFill() { // the Lance first, so that it finds its button
  if (game.title) return;
  for (const t in FLOOR) { const had = armCount(t), n = armFloor(t) - had; if (n <= 0) continue;
    const to = slotAdd(t, n); if (to < 2) slotFlash(to); game.barFlash = t; game.barFlashT = 0.9; if (slotOut) { game.rackT = simTime; sfx('rackSwap', null, null, { v: 0.7 }); showHint('lanceback'); }
    logEvent({ k: 'floor', type: t, had, n: had + n, to }); }
}
const slotFlash = i => { (game.slotT = game.slotT || [])[i] = simTime; }; // a ring runs out from a button whose weapon has just changed
function slotCycle() { // never fires, and never brings the Lance: that is never on the rack
  if (!ship.rack.length) return;
  const out = ship.alt2, next = ship.rack.shift(); ship.rack.push(out); ship.alt2 = next; game.rackT = simTime; slotFlash(1); sfx('rackSwap', null, null, { v: 0.7 });
  logEvent({ k: 'cycle', type: next.type, n: next.n, out: out.type, rack: rackNow() });
}
function slotKind(t, ca, sa) { // the key of one weapon, on a PC: fires it from the button it is on. From the rack it comes to the second button first, as if F had been pressed often enough, and is bound by the rest of that button like everything there: quicker to ask for than with F and V, but nothing F and V could not do
  const i = [0, 1].find(q => slotOf(q).n > 0 && slotOf(q).type === t); if (i !== undefined) { slotFire(i, ca, sa); return; }
  if (!ship.rack.some(s => s.type === t && s.n > 0) || ship.altWait2 > 0) return; const out = ship.alt2.type;
  while (ship.alt2.type !== t) { ship.rack.push(ship.alt2); ship.alt2 = ship.rack.shift(); } game.rackT = simTime; slotFlash(1); sfx('rackSwap', null, null, { v: 0.7 });
  logEvent({ k: 'cycle', type: t, n: ship.alt2.n, out, rack: rackNow(), kind: 1 }); if (KIND_FIRES) slotFire(1, ca, sa);
}
let firedLeft = 0, firedBy = 0; // for the recording: shots left, and which button
const armKnown = t => LAB || START > 1 || !!(game.run.fired && (t === 'any' || game.run.fired[t])); // has this weapon been fired in this run? A card for one the player has never used would say nothing to them
function slotFire(i, ca, sa) {
  const s = slotOf(i), w = i ? 'altWait2' : 'altWait'; if (s.n <= 0 || ship[w] > 0) return;
  const shot = shotNew(); firedLeft = --s.n; firedBy = i; ship[w] = 0.35; { const f = game.run.fired = game.run.fired || {}; f[s.type] = (f[s.type] || 0) + 1; game.run.last = s.type; } /* how often, and which was the last: the cards ask */ ARMS[s.type](ca, sa, shot); if (s.n <= 0) lastFired(s.type, shot, i); // Parting Shot, see arms-new.js
  if (s.n <= 0 && ship.rack.length) { // empty: the next one moves up
    const next = ship.rack.shift(); slotSet(i, next.type, next.n); slotFlash(i); ship[w] = REFILL_WAIT; game.rackT = simTime; game.rackGone = simTime; game.barFlash = next.type; game.barFlashT = 0.9; sfx('rackSwap', null, null, { v: 0.7 });
    logEvent({ k: 'reload', slot: i, type: next.type, n: next.n, out: s.type, rack: rackNow() });
  }
}
const ARM_ICONS = { // as NEW_ICONS: a few strokes in a box from -1 to 1
  lance(L, A) { L(-0.95, 0, 0.95, 0); L(0.95, 0, 0.5, -0.35); L(0.95, 0, 0.5, 0.35); L(-0.6, -0.4, 0.1, -0.4); L(-0.6, 0.4, 0.1, 0.4); },
  scatter(L, A) { L(-0.9, 0, 0.8, -0.8); L(-0.9, 0, 0.95, -0.28); L(-0.9, 0, 0.95, 0.28); L(-0.9, 0, 0.8, 0.8); },
  backdraft(L, A) { L(0.95, -0.4, 0.4, -0.4); L(0.4, -0.4, 0.1, -0.7); L(0.1, -0.7, 0.1, 0.7); L(0.1, 0.7, 0.4, 0.4); L(0.4, 0.4, 0.95, 0.4); L(-0.15, -0.5, -0.7, -0.75); L(-0.15, 0, -0.95, 0); L(-0.15, 0.5, -0.7, 0.75); },
  sledge(L, A) { L(0, -0.75, 0.75, -0.75); L(0.75, -0.75, 0.75, 0.75); L(0.75, 0.75, 0, 0.75); L(0, 0.75, 0, -0.75); L(0, 0, -0.95, 0); },
};
function armChip(c, S, x, y, first) { // one racked weapon: its sign and its shots. x, y: the middle. The next one to come is brighter
  const A = PICK[S.type], hot = game.barFlash === S.type && game.barFlashT > 0 && Math.sin(game.barFlashT * 22) > 0, w = 46, h = 28;
  c.globalAlpha = first ? 1 : 0.62; c.fillStyle = 'rgba(14,18,25,0.62)'; c.strokeStyle = hot ? '#ffffff' : 'rgba(' + A.rgb + ',' + (first ? 0.75 : 0.3) + ')'; c.lineWidth = first ? 1.5 : 1;
  c.beginPath(); c.rect(x - w / 2, y - h / 2, w, h); c.fill(); c.stroke();
  upIcon(S.type, x - 10, y, 17, hot ? '#ffffff' : A.col);
  c.fillStyle = hot ? '#ffffff' : '#e4ebf3'; c.font = '700 ' + (S.n > 99 ? 10 : 13) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S.n, x + 12, y + 0.5); c.globalAlpha = 1;
}
function cycleGlyph(c, x, y, r, col) { // two arrows chasing each other. They turn half round when the weapon changes
  const k = clamp((simTime - (game.rackT === undefined ? -9 : game.rackT)) / 0.22, 0, 1); c.save(); c.translate(x, y); c.rotate(Math.PI * (k - 1) * (2 - k)); c.strokeStyle = c.fillStyle = col; c.lineWidth = Math.max(1.5, r / 4.4); c.lineCap = 'butt';
  for (const q of [0, Math.PI]) { c.save(); c.rotate(q); c.beginPath(); c.arc(0, 0, r, 0.35, 2.45); c.stroke(); const a = 2.45; c.translate(Math.cos(a) * r, Math.sin(a) * r); c.rotate(a + Math.PI / 2); c.beginPath(); c.moveTo(r * 0.62, 0); c.lineTo(-r * 0.08, -r * 0.48); c.lineTo(-r * 0.08, r * 0.48); c.closePath(); c.fill(); c.restore(); }
  c.restore();
}
function drawRackTouch(c, b) { // the cycle button and what is waiting. A small square, so that a thumb and an eye tell it from the round fire buttons
  if (!ship.rack.length) return;
  const q = b.cycle, held = btnPtr.cycle !== null, z = q.r, dx = b.alt2.x - q.x, dy = b.alt2.y - q.y, l = Math.hypot(dx, dy);
  c.fillStyle = held ? 'rgba(207,216,227,0.34)' : 'rgba(14,18,25,0.62)'; c.strokeStyle = 'rgba(207,216,227,0.75)'; c.lineWidth = 1.5; c.beginPath(); c.rect(q.x - z, q.y - z, 2 * z, 2 * z); c.fill(); c.stroke();
  cycleGlyph(c, q.x, q.y, z * 0.5, '#dfe7f0');
  { const m = (z * 1.12 + l - b.alt2.r) / 2; c.save(); c.translate(q.x + dx / l * m, q.y + dy / l * m); c.rotate(Math.atan2(dy, dx)); c.strokeStyle = 'rgba(' + PICK[ship.rack[0].type].rgb + ',0.85)'; c.lineWidth = 2.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (const o of [-4, 4]) { c.moveTo(o - 3, -6); c.lineTo(o + 3, 0); c.lineTo(o - 3, 6); } c.stroke(); c.restore(); } // which button it changes
  ship.rack.forEach((S, i) => armChip(c, S, q.x - z - 31 - i * 51, q.y, i === 0));
  c.textAlign = 'left';
}
function drawRackKeys(c, x, y) { // the same for a keyboard, under the two weapons at the upper left
  const key = CTL.first('cycle'), w = key ? keyCap(c, key, x + 0.5, y + 0.5, 13, '#cfd8e3', capWord) : 0; x += Math.max(0, w - 13);
  cycleGlyph(c, x + 27, y, 5.5, '#cfd8e3');
  ship.rack.forEach((S, i) => armChip(c, S, x + 64 + i * 51, y, i === 0)); c.textAlign = 'left';
}
function labFit() { // cards and weapons asked for in the address
  const q = k => (new RegExp('[?&]' + k + '=([\\w,:+]+)').exec(location.search) || [])[1] || '';
  for (const c of q('cards').split(',')) {
    const [id, r] = c.split(':'), lv = Math.max(0, RARITY.findIndex(x => x.name === r));
    if (id === 'steps') { for (const s of STEPS) if (up(s.of) && s.way !== 'b') fitCard(s.id, best(ranksOf(s.of))); } else if (id === 'all') for (const u of UPGRADES) for (let i = 0; i < u.max; i++) fitCard(u.id, lv); else if (UP_BY_ID[id]) fitCard(id, lv);
  }
  for (const t of q('slot').split(',')) if (inSlot(t)) slotAdd(t, 3 * SLOT[t]);
}
