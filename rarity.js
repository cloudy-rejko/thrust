// Thrust: how strong a card is. Every card on offer rolls a rarity; the rarity multiplies its effect.
//   UP[id]        the strength fitted: the sum over the card's ranks, 1 for a common one up to 1.7 for a legendary one
//   ranksOf(id)   the rarity of each fitted rank, as 0..3
//   cv(id)        the ONE number of the card that grows with its strength (the table CARD; the beam's own cards also have hotPause, capTime, overTime, overKeep). The game and the figures on the
//                 card both read it from here, so a card cannot claim what it does not do.
// To add a card: its line in NEW_CARDS and NEW_ICONS (cards-new.js), its number in CARD and its line in FIGURES here, its words in lang-en.js,
// and cv('id') where it acts.
'use strict';

const RARITY = [ // name: an id, for the recordings and the addresses. What the card says is rarity.NAME in lang-en.js
  { name: 'common',    k: 1,    col: '#cfd8e3', rgb: '207,216,227' },
  { name: 'rare',      k: 1.2,  col: '#5aa2ff', rgb: '90,162,255' },
  { name: 'epic',      k: 1.4,  col: '#dd66ff', rgb: '221,102,255' },
  { name: 'legendary', k: 1.7,  col: '#ffcb2e', rgb: '255,203,46' },
];
const ODDS = [[0.80, 0.20, 0, 0], [0.55, 0.35, 0.10, 0], [0.38, 0.40, 0.20, 0.02], [0.25, 0.40, 0.30, 0.05]]; // act by act, so that a gold card is an event: whoever always takes the rarest gets about two in a won run. Gold comes on new cards now, hardly ever as a better copy, so its odds are a little higher than they were. The lab deals like act 4
const oddsNow = () => ODDS[LAB ? 3 : clamp(Math.floor((game.wave - 1) / ACT_LEN), 0, 3)];

// From the common figure to the legendary one, for cards with one rank. Rare is two sevenths of the way, epic four.
const between = (common, legend) => s => s > 0 ? common + (legend - common) * clamp((s - 1) / 0.7, 0, 1) : 0;
// Beam damage comes in five fixed steps: Focus, Focus II, Hot Lens, Capacitor, Overdrive. They multiply, so each gives the same share whenever it
// is taken, first or last, and all of them together stay at about twice over a minute: Capacitor's 1.7 is only there while its bank lasts. A better rarity of Focus is a larger step, once; of the others it is
// more of what the card does besides (and a little for the hand, below): Hot Lens gives the shield back sooner, Capacitor lasts longer, Overdrive builds faster and keeps more,
// Pierce carries on more. (Adding them up and bending the sum, as before, left a late card 1 to 3 per cent.)
// On top comes the hand as a whole: every beam card past the first few makes the beam a little stronger, a better rarity more. So the laser of the first two acts
// is what it was, and with a full hand it melts what it touches. free: the strength (1 for a common card, 1.7 for a legendary) that adds nothing yet. Focus II counts, as the second Focus did; the other steps do not, they bring something else.
const HAND = { ids: ['focus', 'focus+', 'hot', 'cap', 'over', 'pierce', 'wide', 'smoul', 'rubble', 'close', 'headway'], free: 3, step: 0.07, most: 0.9 }; // was free 4, step 0.027, most 0.35: with the owner's hand of the evening of 24 December that was 11 %, and the laser broke one rock in ten late in the run. Now 36 % with that hand, and up to 90 % with every beam card in a good rarity
const beamHand = () => 1 + clamp((HAND.ids.reduce((n, id) => n + up(id), 0) - HAND.free) * HAND.step, 0, HAND.most);
const beamPower = od => cv('focus') * (up('focus+') ? FOCUS2 : 1) * cv('hot') * cv('cap') * (1 + cv('over') * (od || 0)) * beamHand();
const best = g => Math.max(...g);
const hotPause = () => Math.min(shieldDelay(), 0.5); // Hot Lens: how long the shield waits after the laser stops. Half a second at any rarity: it was the whole wait after a hit (and 0.7, 0.45, 0.2 of it), and the owner would not take the card
const overTime = () => [1.2, 0.9, 0.7, 0.55][up('over') ? best(ranksOf('over')) : 0];               // Overdrive: seconds of cutting to full strength
const overKeep = () => [0.6, 0.65, 0.7, 0.75][up('over') ? best(ranksOf('over')) : 0];             // and what is left of it on a new target
const CARD = {
  trident: (s, g) => s > 0 ? [800, 940, 1090, 1300][best(g)] : 0, // how long the two forks are. See FORK in arms-new.js for what else a better one gives
  lane: (s, g) => s > 0 ? [2, 2.5, 3, 4][best(g)] : 0, // seconds the line of a Lance stays open. See LANE in arms-new.js for what else a better one gives
  ends: (s, g) => s > 0 ? [700, 850, 1000, 1300][best(g)] : 0, // how far a Lance reaches out of the tail
  fault: (s, g) => s > 0 ? [90, 110, 130, 160][best(g)] : 0, // how far beside the line of a Lance rocks go soft. See FAULT in cards-deep.js
  choke: (s, g) => s > 0 ? [1000, 1100, 1200, 1400][best(g)] : 0, // how far the pellets of a Scatter reach. See CHOKE in cards-deep.js
  swing: (s, g) => s > 0 ? [260, 300, 340, 380][best(g)] : 0, // how far the last strike of a Sledge reaches, all round
  thunder: (s, g) => s > 0 ? [1200, 1070, 950, 850][best(g)] : 0, // the speed at which the ring goes out. See THUNDER in cards-deep.js
  fuse: (s, g) => s > 0 ? [1.1, 1.4, 1.7, 2.2][best(g)] : 0, // seconds a Blast shell may fly
  pinball: (s, g) => s > 0 ? [2, 2.5, 3, 4][best(g)] : 0, // seconds after a bounce. See PIN in cards-deep.js
  ring: (s, g) => s > 0 ? [14, 17, 20, 24][best(g)] : 0, // pellets round the rest of the circle. See RINGS in arms-new.js for what else a better one gives
  hand: (s, g) => s > 0 ? [60, 95, 130, 180][best(g)] : 0, // degrees by which a Backdraft turns the flight to the nose at most. See HANDB in arms-new.js for what else a better one gives
  slow: (s, g) => s > 0 ? [1.5, 1.8, 2.1, 2.6][best(g)] : 0, // seconds the flame of a Backdraft stays on the engine. See BURN in arms-new.js for what else a better one gives
  haul: (s, g) => s > 0 ? [0.95, 1.05, 1.15, 1.3][best(g)] : 0, // seconds a Sledge's charge lasts, at full speed. See HAUL in arms-new.js for what else a better one gives
  forge: (s, g) => s > 0 ? [60, 50, 40, 30][best(g)] : 0, // rocks one Blast has to break for a Lance shot, pieces and both beats counted. The brakes are in FORGE in arms-new.js
  smith: (s, g) => s > 0 ? [18, 15, 12, 9][best(g)] : 0, // large or medium rocks the ship has to break itself for a shot. The same brakes
  parting: (s, g) => s > 0 ? [1, 2, 3, 99][best(g)] : 0, // how often a wave a last shot goes off twice. In gold there is no limit: see lastAll in arms-new.js
  clean: (s, g) => s > 0 ? [900, 800, 700, 600][best(g)] : 0, // speed against a rock from which a ram leaves only ore. See CLEAN in arms-new.js for what else a better one gives
  roll: (s, g) => s > 0 ? [2, 2.3, 2.6, 3][best(g)] : 0, // seconds in which the next ram has to come. See ROLL in arms-new.js
  swipe: (s, g) => s > 0 ? [40, 50, 60, 80][best(g)] : 0, // how much further the ship's leading side reaches in a slide. See SWIPE in arms-new.js for what else a better one gives
  brake: s => 1 + 0.6 * s,             // thrust against the motion, times this
  keel: s => 1 + 0.5 * s,              // grip, times this
  shave: s => 4 * s,                   // shield for a close pass
  spear: s => 1 + 0.25 * s,  // nose-first ram damage, times this
  breaker: between(500, 300),          // speed into a large rock that goes through
  shock: between(140, 210),            // how far the ring reaches
  dividend: s => Math.round(8 / (s || 1)), // enemies rammed for one Blast
  focus: (s, g) => g.reduce((p, q) => p * [1.10, 1.11, 1.12, 1.13][q], 1), // these four go into beamPower: the beam, times this
  hot: (s, g) => s > 0 ? [1.15, 1.2, 1.25, 1.32][best(g)] : 1, // a better one burns hotter, now that the wait is the same half second for all: see hotPause
  over: s => s > 0 ? 0.2 : 0,          // on top at full build-up, the same at any rarity, see overTime
  cap: s => s > 0 ? 1.7 : 1,           // with charge in the bank, the same at any rarity, which makes the charge last longer: capTime. How it sinks as the bank runs down: bankShare in index.html
  pierce: between(0.35, 0.6),          // the share of the beam that goes on
  bloom: s => 1 + 0.25 * s,            // Blast radius, times this
  mag: s => s,                         // Blasts a wave. Parts of one add up
  cells: between(0.7, 1.12),           // seconds off the recharge pause. This and the next two were cards of two ranks once: one now gives what both did, at each rarity
  thick: s => 40 * s,                  // shield on top
  scoop: s => 1 + 0.6 * s,             // scoop reach, times this
  weld: s => s > 0 ? Math.round(15 / s * weldAct()) : 0, // ore for one point of hull, or of shield once the hull is whole. Dearer in acts 3 and 4: WELD_ACT
  cold: s => 1 + s,                    // the first moment of a burn, times this
  skim: s => 60 * s,                   // how near a pass has to be
  bow: s => 60 * s,                    // damage of a thrown half
  last: s => 100 * s,                  // how much slower a ram may be
  ballast: between(0.10, 0.20),        // off the shield cost of a ram, for each step of the chain
  wide: between(24, 40),               // half the width of the beam
  rubble: s => 2 * s,                  // seconds the pieces stay soft
  smoul: between(0.2, 0.35),           // the share of its strength a rock may have left
  close: s => 1 + 0.5 * s,             // ore, times this
  headway: s => 0.25 * s,              // reach for each u/s
  under: s => 15 * s,                  // shield
  press: s => 1 + 0.5 * s,             // the ingot, times this
  hinge: s => between(45, 80)(s) * Math.PI / 180, // the furthest it turns the flight
  plough: between(700, 450),           // speed from which small rocks burst
  broad: s => 1 + 0.5 * s,             // scoop reach while sliding, times this
};
// Ore Weld late in a run: a ship brings in three times as much ore a second in wave 38 as in wave 9, and at one price all the way the card alone carried it (design/reviews/difficulty.md). On the card screen the
// price is that of the wave to come, the one the card will be used in.
const WELD_ACT = [1, 1, lever('weld3', 1.1, 1), lever('weld4', 1.25, 1)], weldAct = () => WELD_ACT[actIdx(game.wave + (game.state === 'pick' ? 1 : 0))];
const cv = id => CARD[id](up(id), ranksOf(id));
const capTime = () => [6.5, 7.5, 8.5, 9.5][up('cap') ? best(ranksOf('cap')) : 0]; // Capacitor: seconds of firing in a full bank
const bankTime = () => BANK.wait + 100 / (P.bankFill + 5 * P.bankSpeed); // and seconds to fill it again, at 500 u/s

// ---------- the ranks fitted ----------
const GOT = {};
const strengthOf = g => g.reduce((s, q) => s + RARITY[q].k, 0);
function ranksOf(id) { // if somebody set UP by hand (the start screen, a test), its ranks count as common
  const g = GOT[id], s = up(id); if (g && Math.abs(strengthOf(g) - s) < 1e-6) return g;
  return s > 0 ? Array(Math.min((UP_BY_ID[id] || {}).max || 1, Math.max(1, Math.round(s)))).fill(0) : [];
}
function ranksAfter(id, q) { // a free rank is filled; with none free, the weakest one is raised
  const g = ranksOf(id).slice(), i = g.indexOf(Math.min(...g));
  if (g.length < UP_BY_ID[id].max) g.push(q); else if (q > g[i]) g[i] = q;
  return g;
}
function fitCard(id, q) { if (!UP_BY_ID[id]) return []; // a card that has left the game (Afterburner, Dead Stick), out of an old list
  GOT[id] = ranksAfter(id, q || 0); UP[id] = strengthOf(GOT[id]); return GOT[id]; }
const lowest = u => { const g = ranksOf(u.id); return g.length < u.max ? -1 : Math.min(...g); }; // -1: a rank is free. An offer has to beat it
const FIRST_GAIN = 0.0999, LEAST_GAIN = 0.199; // no card is offered that changes its own figure by less than a tenth of what every ship has, and no better copy is offered that changes the card's own figure by less than a fifth of what the player has now, unless it brings a new sentence
function linesOf(id, q) { withCard.s = RARITY[q].k; withCard.g = [q]; withCard.bare = true; const none = () => ''; try { return FIGURES[id] ? [].concat(FIGURES[id](none, none)).filter(Boolean).length : 0; } finally { withCard.bare = false; } } // how many sentences the card has at rarity q. bare: without the one that says what it adds to the beam, which is a number and nothing new
const brings = (id, q) => { const g = ranksOf(id); return g.length > 0 && linesOf(id, q) > linesOf(id, best(g)); }; // does a better copy do something the one that is fitted does not?
const leastFor = u => { const low = lowest(u); if (low === 3) return 4; if (low >= 0 && stepsOf(u.id).length) return 4; let q = low < 0 ? 0 : Math.min(3, low + 2); while (q < 4 && gainOf(u.id, q) < (low < 0 ? FIRST_GAIN : LEAST_GAIN) && !brings(u.id, q)) q++; return q; }; // the lowest rarity worth offering, 4 for none. A card with a step comes back as that step and never as a better copy. Any other comes back two steps better, or in gold, and only if that is a step to feel

// ---------- how much a card would change ----------
// HEAD[id]() is the figure the card is about, or several, as things are now. gainOf puts the card in for a moment and compares; of several
// figures the largest change counts. A card without a line here is judged by its number in CARD. BASE: these change something every ship
// has, so the first one is judged too; any other card is something new the first time.
const HEAD = {
  brake: () => [P.thrust * cv('brake')], keel: () => [gripNow()], spear: () => [cv('spear')], focus: () => [beamDps()], hot: () => [beamDps(), hotPause()],
  over: () => [beamDps(1), overTime()], cap: () => [beamDps(), up('cap') ? 100 / capDrain() : 0], bloom: () => [blastR()], cells: () => [shieldDelay()], thick: () => [shieldMax()],
  scoop: () => [P.scoopBase * cv('scoop')], cold: () => [P.thrust * cv('cold')], headway: () => [beamReach(500)], broad: () => [cv('scoop') * cv('broad')],
  last: () => [P.houndRam - cv('last')], roll: () => [cv('roll'), ROLL.share[best([0, ...ranksOf('roll')])]],
};
const BASE = new Set(['brake', 'keel', 'spear', 'focus', 'hot', 'over', 'cap', 'bloom', 'cells', 'thick', 'scoop', 'cold', 'headway', 'broad', 'last']);
function gainOf(id, q) { // 0.1 is a tenth more, or a tenth less where less is better
  if (!up(id) && !BASE.has(id)) return Infinity;
  const f = HEAD[id] || (() => [cv(id)]), a = f(), b = withCard(id, ranksAfter(id, q), f), first = !up(id);
  return Math.max(...a.map((x, i) => x > 0 && !(first && i) ? Math.abs(b[i] / x - 1) : 0)); // the first card counts by its first figure alone
}

// ---------- what is on offer ----------
const special = u => !!(u.arm || u.ram || u.rack); // a weapon card, one that makes shots, or one of the new ram cards: one of all these in an offer at most
const PAIRS = { thick: 'cells', cells: 'thick' }; // never side by side
const NEVER = [['ring', 'choke'], ['lane', 'fault'], ['trident', 'ends'], ['haul', 'swing']]; // never both in one run: with one fitted, the other is not offered
const barred = u => NEVER.some(p => p.includes(u.id) && p.some(id => id !== u.id && up(id)));
// Something for a card that is already fitted takes ONE place in an offer, from wave DEEP.from on, and as often as DEEP.odds says, act by act: its step (cards-deep.js), or a better copy of a card that
// has no step. A fork takes two places, its two ways side by side. The rest are cards the ship has not got. Only when those run out, in a run flown on after the win, is there more than one.
const DEEP = { from: 8, odds: [0.3, 0.5, 0.6, 0.65], step: 3, used: 3 }; // step: how much likelier a step is than a better copy. used: a card for the Scatter, the Backdraft or the Sledge is rarer until that weapon has been fired this often
function makeOffer() {
  const first = !Object.keys(UP).length && !game.sat, odds = oddsNow(), out = [], sat = game.sat || [], least = {}, fired = game.run.fired || {};
  const top = () => out.some(c => c.q === 3 && !c.of) ? 3 : 4; // one legendary card in an offer at most. A step wears the colour of its card and does not count
  const chance = u => { if (u.of) return 1; const l = u.id in least ? least[u.id] : least[u.id] = leastFor(u); let s = 0; for (let q = l; q < top(); q++) s += odds[q]; return s; }; // that a roll is enough better than what is fitted
  const cards = UPGRADES.filter(u => (!u.from || LAB || game.wave >= u.from) && (!u.arm || armKnown(u.arm)) && (!u.knows || armKnown(u.knows)) && !barred(u) && !(first && u.id === 'hot') && chance(u) > 0);
  const fresh = cards.filter(u => !up(u.id)), held = STEPS.filter(s => up(s.of) && !deepened(s.of)).concat(cards.filter(u => up(u.id)));
  const fork = u => !!u.way, rested = u => !sat.includes(u.id); // a card passed over sits out one offer
  const open = u => chance(u) > 0 && !out.some(c => c.id === u.id || (u.of && c.of === u.of)) && !(fork(u) && out.length > 1), polite = u => open(u) && !out.some(c => PAIRS[u.id] === c.id || (special(u) && special(c))); // one weapon or ram card in an offer at most: three of them would be no choice for a player who wants something else
  const take = u => { if (u.of) { const q = best(ranksOf(u.of)); for (const s of fork(u) ? stepsOf(u.of) : [u]) out.push(offerOf(s.id, q)); return; }
    let q = least[u.id], roll = Math.random() * chance(u); while (q < top() - 1 && (roll -= odds[q]) > 0) q++; out.push(offerOf(u.id, q)); };
  // the lab shows the new ones; the three that make the strongest beam stay likely in a big pool. Of what is fitted a better copy comes back as often as a roll would beat it.
  const second = u => u.arm && UPGRADES.some(p => p !== u && p.arm === u.arm && up(p.id)); // the other card of a weapon that has one already: a little likelier, so that a way of playing can grow
  const rare = u => u.arm && u.arm !== 'lance' && !LAB && !((fired[u.arm] || 0) >= DEEP.used); // for a weapon this pilot hardly fires
  const weight = u => u.of ? DEEP.step / (fork(u) ? 2 : 1) : (up(u.id) ? 1 : rare(u) ? 1 : LAB && isNewCard(u.id) ? 12 : second(u) ? 5 : (u.id === 'pierce' || u.id === 'over' || u.id === 'cap') && game.wave >= 9 ? 6 : 3) * chance(u);
  const draw = list => { let tot = 0; for (const u of list) tot += weight(u); let roll = Math.random() * tot, pick = list[0]; for (const u of list) { roll -= weight(u); if (roll <= 0) { pick = u; break; } } take(pick); };
  if (first) { const f = cards.filter(u => u.id === 'brake' || u.id === 'keel' || u.id === 'spear'); take(f[Math.floor(Math.random() * f.length)]); }
  else if ((LAB || game.wave >= DEEP.from) && Math.random() < DEEP.odds[LAB ? 3 : clamp(Math.floor((game.wave - 1) / ACT_LEN), 0, 3)]) { const l = held.filter(u => rested(u) && open(u)); if (l.length) draw(l); }
  while (out.length < 3) { // rather one that sat out, then more of what is fitted, and last of all two weapon cards side by side, than a gap
    const from = [fresh.filter(u => rested(u) && polite(u)), fresh.filter(polite), held.filter(u => rested(u) && polite(u)), held.filter(polite), cards.concat(held).filter(open)].find(l => l.length);
    if (!from) break; draw(from);
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  { const a = out.findIndex(c => c.way), b = out.findIndex((c, i) => i > a && c.way); if (a >= 0 && b > a + 1) [out[a + 1], out[b]] = [out[b], out[a + 1]]; if (a >= 0 && out[a].way > out[a + 1].way) [out[a], out[a + 1]] = [out[a + 1], out[a]]; } // the two ways of a fork lie next to each other
  return out;
}
function offerOf(id, q) { const u = UP_BY_ID[id], low = lowest(u); return Object.assign({}, u, { q, was: low, figures: upNumbers(id, q) }); } // was: the rarity it replaces, or -1

// ---------- what a card says it does ----------
// n(f, unit, decimals) writes the value of f now and after, with the change in per cent. o(f, unit, decimals) is for a number that means
// nothing before the card is fitted: it writes both only on an upgrade. Both run the game's own functions, once as things are and once with the card in.
const SPD = () => ' ' + tr('unit.speed'), SEC = () => ' ' + tr('unit.s');
const fig = (key, vars) => tr('card.' + key, vars), laserNow = n => tr('figures.laser', { d: n(beamDps) });
const handNow = n => !withCard.bare && withCard(withCard.id, withCard.g, beamHand) > beamHand() + 0.005 && laserNow(n); // for the beam cards that are about something else: what they add to the beam, late in a run
const FIGURES = { // the sentences are in lang-en.js, card.ID.figures. A list is several sentences; what is false in it is left out
  trident: (n, o) => [fig('trident.figures', { long: o(() => cv('trident')), wide: o(() => 2 * forkHalf()) }), withCard.s >= RARITY[FORK.steady].k && fig('trident.figures.steady')],
  lane: (n, o) => [fig('lane.figures', { t: o(() => cv('lane'), SEC(), 1), long: LANCE_LEN }), withCard.s >= RARITY[LANE.push].k && fig('lane.figures.push', { n: Math.round(100 * LANE.thrust - 100) }), withCard.s >= RARITY[LANE.steady].k && fig('trident.figures.steady'), withCard.s >= RARITY[LANE.draw].k && fig('lane.figures.draw')],
  ring: (n, o) => [fig('ring.figures', { n: o(() => cv('ring')), reach: ringReach(withCard.s >= RARITY[3].k ? 3 : 0) }), withCard.s >= RARITY[RINGS.steady].k && fig('ring.figures.steady')],
  hand: (n, o) => [fig('hand.figures', { turn: o(() => cv('hand'), '\u00b0'), push: BACK.push }), withCard.s >= RARITY[HANDB.free].k && fig('hand.figures.free', { t: dec(HANDB.t) + SEC() })],
  slow: (n, o) => [fig('slow.figures', { t: o(() => cv('slow'), SEC(), 1) }), withCard.s >= RARITY[BURN.wide].k && fig('slow.figures.wide')],
  haul: (n, o) => [fig('haul.figures', { long: o(haulLong), was: Math.round(sledgeLong() / 10) * 10, v: SLEDGE.speed }), withCard.s >= RARITY[2].k && fig('haul.figures.turn', { turn: o(() => haulRate() * 180 / Math.PI, '\u00b0') })],
  forge: (n, o) => fig('forge.figures', { n: o(() => cv('forge')), most: FORGE.most }),
  smith: (n, o) => fig('smith.figures', { n: o(() => cv('smith')), most: FORGE.most }),
  parting: (n, o) => withCard.s >= RARITY[LASTS.always].k ? fig('parting.figures.gold', { t: dec(LASTS.wait) + SEC() }) : fig('parting.figures', { t: dec(LASTS.wait) + SEC(), n: withCard('parting', withCard.g, () => cv('parting')) }),
  clean: (n, o) => [fig('clean.figures', { v: o(() => cv('clean'), SPD()) }), withCard.s >= RARITY[CLEAN.keep].k && fig('clean.figures.keep'), fig('clean.figures.but')],
  roll: (n, o) => fig(withCard.s >= RARITY[3].k ? 'roll.figures.gold' : 'roll.figures', { t: o(() => cv('roll'), SEC(), 1), f: o(() => 100 * ROLL.share[best(ranksOf('roll'))], ' %') }),
  swipe: (n, o) => [fig('swipe.figures', { v: SWIPE.speed + SPD(), off: Math.round(SWIPE.off * 180 / Math.PI) + '\u00b0', w: o(() => cv('swipe')) }), withCard.s >= RARITY[SWIPE.keep].k && fig('swipe.figures.keep'), fig('swipe.figures.but')],
  brake: (n, o) => fig('brake.figures', { f: n(() => P.thrust * cv('brake')), back: o(() => 100 * flipShare(), ' %'), most: FLIP.most }),
  keel: n => fig('keel.figures', { f: n(gripNow, '', 1) }),
  shave: (n, o) => fig('shave.figures', { f: o(() => cv('shave')), near: SHAVE.near, v: SHAVE.speed, usual: SHAVE.usual, sum: o(() => SHAVE.usual * cv('shave')) }),
  spear: (n, o) => fig('spear.figures', { f: n(() => 100 * cv('spear'), ' %'), v: o(() => 30000 / (P.ramK * might() * P.ramLarge / 100 * cv('spear')), SPD(), 0, 1) }),
  breaker: (n, o) => fig('breaker.figures', { v: o(() => cv('breaker'), SPD()) }),
  shock: (n, o) => fig('shock.figures', { f: o(() => cv('shock')), rock: Math.round(90 * might()), foe: Math.round(30 * might()), hound: Math.round(50 * foeHull()) }),
  dividend: (n, o) => fig('dividend.figures', { f: o(() => cv('dividend')) }),
  focus: n => laserNow(n),
  hot: (n, o) => [!up('hot') && laserNow(n), fig('hot.figures', { t: o(hotPause, SEC(), 1) })],
  pierce: (n, o) => [fig('pierce.figures', { f: o(() => 100 * cv('pierce'), ' %') }), handNow(n)],
  over: (n, o) => fig(up('over') ? 'over.figures.again' : 'over.figures', { d: up('over') ? Math.round(beamDps(1)) : n(() => beamDps(1)), t: o(overTime, SEC(), 2), keep: o(() => 100 * overKeep(), ' %') }),
  cap: (n, o) => [!up('cap') && laserNow(n), fig('cap.figures', { t: o(() => 100 / capDrain(), SEC(), 1), full: BANK.knee, fill: dec(+bankTime().toFixed(1)) + SEC(), weak: P.bankLow })],
  bloom: n => fig('bloom.figures', { f: n(blastR) }),
  mag: (n, o) => [fig('mag.figures', { f: o(() => cv('mag'), '', 2), count: withCard.s }), withCard.s % 1 && fig('mag.figures.parts')],
  cells: n => fig('cells.figures', { t: n(shieldDelay, SEC(), 1) }),
  thick: n => fig('thick.figures', { f: n(shieldMax) }),
  scoop: n => fig('scoop.figures', { f: n(() => P.scoopBase * cv('scoop')) }),
  weld: (n, o) => fig('weld.figures', { f: o(() => cv('weld')) }),
  cold: n => fig('cold.figures', { wait: COLD.wait, f: n(() => P.thrust * cv('cold')), burn: COLD.burn }),
  skim: (n, o) => fig('skim.figures', { f: o(() => cv('skim')), d: o(() => SKIM.dmg * up('skim') * might()) }),
  bow: (n, o) => fig('bow.figures', { f: o(() => cv('bow') * might()), hound: Math.round(50 * foeHull()) }),
  last: (n, o) => fig('last.figures', { v: o(() => cv('last'), SPD()), hound: o(() => P.houndRam - cv('last'), SPD(), 0, 1) }),
  ballast: (n, o) => fig('ballast.figures', { f: o(() => 100 * cv('ballast'), ' %'), most: 100 * BALLAST.most }),
  wide: (n, o) => [fig('wide.figures', { f: o(() => 2 * cv('wide'), '', 0, 1) }), handNow(n)],
  rubble: (n, o) => [fig('rubble.figures', { t: o(() => cv('rubble'), SEC(), 1), near: SOFT.reach, v: SOFT.speed }), handNow(n)],
  smoul: (n, o) => [fig('smoul.figures', { f: o(() => 100 * cv('smoul'), ' %'), wait: SMOUL.t }), handNow(n)],
  close: (n, o) => [fig('close.figures', { near: CLOSE.reach, v: CLOSE.speed, f: o(() => 100 * (cv('close') - 1), ' %') }), handNow(n)],
  headway: n => [fig('headway.figures', { f: n(() => beamReach(500)), fast: n(() => beamReach(1000)) }), handNow(n)],
  under: (n, o) => fig('under.figures', { push: UNDER.push, f: o(() => cv('under')), near: Math.round(blastR()) }),
  press: (n, o) => fig('press.figures', { f: o(() => 100 * (cv('press') - 1), ' %'), life: PRESS.life }),
  hinge: (n, o) => fig('hinge.figures', { v: HINGE.speed, f: o(() => cv('hinge') * 180 / Math.PI, '\u00b0') }),
  plough: (n, o) => fig('plough.figures', { v: o(() => cv('plough'), SPD()) }),
  broad: n => fig('broad.figures', { f: n(() => (P.scoopBase + 6 * P.scoopSpeed) * cv('scoop') * cv('broad')) }),
  // the later cards: cards-deep.js
  thunder: (n, o) => fig('thunder.figures', { v: o(() => cv('thunder'), SPD()), rock: Math.round(THUNDER.rock * might()), foe: Math.round(THUNDER.foe * might()), r: THUNDER.ring, drop: THUNDER.drop, rest: THUNDER.rest }),
  fuse: (n, o) => fig('fuse.figures', { t: o(() => cv('fuse'), SEC(), 1) }),
  choke: (n, o) => fig('choke.figures', { r: o(() => cv('choke')), was: CHOKE.was, n: withCard('choke', withCard.g, chokeRocks) }),
  ends: (n, o) => fig('ends.figures', { r: o(() => cv('ends')) }),
  fault: (n, o) => fig('fault.figures', { w: o(() => cv('fault')), t: o(() => FAULT.t[best(ranksOf('fault'))], SEC()), near: SOFT.reach, v: SOFT.speed }),
  swing: (n, o) => fig('swing.figures', { r: o(() => cv('swing')) }),
  pinball: (n, o) => fig('pinball.figures', { t: o(() => cv('pinball'), SEC(), 1), k: withCard('pinball', withCard.g, () => PIN.k[best(ranksOf('pinball'))]) }),
  // the steps
  'keel+a': () => fig('keel+a.figures'), 'keel+b': () => fig('keel+b.figures', { n: GLIDE }), 'shave+': () => fig('shave+.figures', { push: KICK.push, most: KICK.most }),
  'spear+': n => fig('spear+.figures', { f: n(() => 100 * noseForce(), ' %') }), 'breaker+': () => fig('breaker+.figures'), 'focus+': n => [laserNow(n), fig('focus+.figures', { was: 100 * IRON.gun })], 'hot+': () => fig('hot+.figures'),
  'pierce+': () => fig('pierce+.figures', { f: Math.round(100 * cv('pierce')) }), 'over+a': () => fig('over+a.figures', { t: dec(HOLD) + SEC() }), 'over+b': () => fig('over+b.figures', { d: ARC.dmg, r: ARC.reach }), 'rubble+': () => fig('rubble+.figures', { t: dec(+cv('rubble').toFixed(1)) + SEC() }),
  'close+': () => fig('close+.figures', { near: CLOSE.reach, v: CLOSE.speed, n: Math.round(100 * CLOSE2 - 100) }), 'press+': () => fig('press+.figures', { n: PRESS2 }), 'cells+': () => fig('cells+.figures', { v: CELLS2.speed, a: P.shieldRegen, b: P.shieldRegen * CELLS2.k }),
  'thick+': () => fig('thick+.figures', { r: BREAK.R, rock: Math.round(BREAK.rock * might()), foe: Math.round(BREAK.foe * might()), rest: BREAK.rest }), 'scoop+a': () => fig('scoop+a.figures', { r: MAGNET.reach }), 'scoop+b': () => fig('scoop+b.figures', { v: LODEST.speed, r: LODEST.reach }),
  'bow+': () => fig('bow+.figures', { d: Math.round(HEAVY.rock * might()) }), 'hinge+': () => fig('hinge+.figures', { f: Math.round(cv('hinge') * 180 / Math.PI) + '\u00b0' }), 'broad+': () => fig('broad+.figures', { v: SLIDE.speed, off: Math.round(SLIDE.off * 180 / Math.PI) + '\u00b0' }),
  'plough+': () => fig('plough+.figures', { v: Math.round(cv('plough') + PLOUGH2) + SPD() }),
};
function withCard(id, g, f) { const old = UP[id], had = GOT[id]; UP[id] = strengthOf(g); GOT[id] = g; try { return f(); } finally { if (old === undefined) delete UP[id]; else UP[id] = old; if (had) GOT[id] = had; else delete GOT[id]; } } // the game's own figure, as if the card had these ranks
function upNumbers(id, q) {
  const g = ranksAfter(id, q || 0), s = strengthOf(g), had = up(id) > 0; withCard.s = s; withCard.g = g; withCard.id = id;
  const hold = t => t.replace(/ /g, '\u00a0'); // a pair of figures never breaks over two lines
  const w = (v, dp) => dec(+v.toFixed(dp || 0));
  const n = (f, unit, dp) => { const a = f(), b = withCard(id, g, f), pc = Math.round((b - a) / a * 100); return hold(w(a, dp) + ' \u2192 ' + w(b, dp) + (unit || '')) + ' ' + hold('(' + (pc >= 0 ? '+' : '\u2212') + Math.abs(pc) + ' %)'); };
  const o = (f, unit, dp, always) => hold((had || always ? w(f(), dp) + ' \u2192 ' : '') + w(withCard(id, g, f), dp) + (unit || ''));
  return sayFigures(id, g, n, o);
}
function sayFigures(id, g, n, o) {
  const arm = UP_BY_ID[id].arm, least = arm ? withCard(id, g, () => armFloor(arm)) : 0; // a weapon card says what it gives beside its effect
  return [].concat(FIGURES[id] ? FIGURES[id](n, o) : [], arm ? tr('figures.floor.' + arm, { n: least }) : []).filter(Boolean).join('. ');
}
function numbersNow(id) { // the same line for a card that is fitted: each figure once, as it is now for this ship
  const g = ranksOf(id), one = (f, unit, dp) => (dec(+f().toFixed(dp || 0)) + (unit || '')).replace(/ /g, '\u00a0'); withCard.s = strengthOf(g); withCard.g = g; withCard.id = id; return sayFigures(id, g, one, one);
}
