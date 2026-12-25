// Thrust: what hurts the ship and what fills it again, counted (LED), and a few levers to compare today's game with the one before the rules of acts 3 and 4. Loaded first of the game's own files.
// Nothing here is seen by a player. The counts go into STATS and, once a wave, into the recording ('led' in the events cleared, dead and over).
// The levers are for the tools and act only if the address asks for them:
//   ?hard=old           the game as it was before those rules, to the last digit. The others can stand behind it: ?hard=old,grace,quiet:0.15 is the old game with these two alone
//   grace:0 or grace    the rule about hull damage in acts 3 and 4, off or on (hullPays in index.html). own:0.33 its share, OWN_SHARE
//   quiet:0.25          powder among the pieces in Quiet Powder (hushpowder in waves-new.js)
//   weld3:2, weld4:3    what Ore Weld costs in acts 3 and 4, times its price (WELD_ACT in rarity.js)
//   sentries:0          so many Sentries on the lookout in every wave that has some (lookouts in waves-new.js), instead of its own number
// Why the rules are there and what they were measured to do: design/reviews/difficulty.md.
'use strict';

const HARD = {}; // lever -> number
for (const q of ((/[?&]hard=([\w.:,-]+)/.exec(location.search) || [])[1] || '').split(',')) { const [k, v] = q.split(':'); if (k) HARD[k] = v === undefined ? 1 : +v; }
const lever = (k, now, was) => k in HARD ? HARD[k] : HARD.old ? was : now; // now: the rule of today. was: what the game did before

// ---------- the ledger ----------
const LED = { by: '', w: null }; // by: who is acting just now, set round the loops over machines, bursts and bolts, so that hurtShip can say who it was
const ledNew = () => ({ n: 0, s: 0, lost: {}, hits: {}, hull: {}, waived: {}, back: {}, over: 0, mend: 0, saved: {}, base: 0, paid: 0, rams: 0, low: 1e9, lowHull: 100, quarter: 0, empty: 0, charge: 0, full: 0, fast: 0 });
const ledNow = () => LED.w && LED.w.n === game.wave ? LED.w : (LED.w = Object.assign(ledNew(), { n: game.wave }));
const ledAdd = (what, by, v) => { if (!(v > 0) || game.title) return; const o = ledNow()[what]; o[by] = (o[by] || 0) + v; const k = what + ':' + by; STATS[k] = (STATS[k] || 0) + v; };
// again: the hull had been hit less than a second before. What it loses then is the work of the rule of acts 3 and 4 (hullPays in index.html) and has a cause of its own: again:ram:rock, again:bounce:machine, again:bolt
function ledHurt(by, fromShield, hull, waived, again) { if (game.title) return; const w = ledNow(); w.hits[by] = (w.hits[by] || 0) + 1; ledAdd('lost', by, fromShield); ledAdd('hull', again ? 'again:' + by : by, hull); ledAdd('waived', by, waived); }
function feedShield(n, by) { // every gain of shield but the plain recharge goes through here
  const was = ship.shield; ship.shield = Math.min(shieldMax(), ship.shield + n); ledAdd('back', by, ship.shield - was); if (!game.title) ledNow().over += n - (ship.shield - was);
}
function ledStep(dt, speed) { // once a step in flight
  if (game.title || game.state !== 'play') return; const w = ledNow(), top = shieldMax(), s = ship.shield; w.s += dt; if (s < w.low) w.low = s; if (ship.hull < w.lowHull) w.lowHull = ship.hull;
  if (s < top / 4) w.quarter += dt; if (s < 1) w.empty += dt; if (s >= top) w.full += dt; else if (!(ship.regenWait > 0)) w.charge += dt; if (speed >= 600) w.fast += dt;
}
function ledRam(base, parts, paid) { // a ram that broke something. base: its price without any card. parts: [card, share of the price it leaves], in the order they act
  if (game.title) return; const w = ledNow(); w.rams++; w.base += base; w.paid += paid; let p = base; for (const [id, k] of parts) if (k < 1) { ledAdd('saved', id, p * (1 - k)); p *= k; }
}
function ledOut() { const w = ledNow(), r = o => { if (typeof o === 'number') return Math.round(o * 10) / 10; const q = {}; for (const k in o) q[k] = r(o[k]); return q; }; return r(w); } // for the recording
