// Thrust: the last screens, a won run and a lost one. The cards the ship carries stand there as a row of small signs; this shows the card behind a sign, as it lay on the
// card screen, with its figures as they are now for this ship. A card that has gone a step deeper shows both: the card, and beside it its step.
// With a mouse: while the cursor is over the sign, and a click there does not leave the screen. By touch: a tap on the sign shows it, a tap on the sign or on the card puts it away. Anywhere else a click or a tap does what it always did.
// Both rows of signs (ownedRow in index.html, K.ownedRow in skin.js) leave in PEEK.lay where they stand. The card itself is drawn by the skin (its part 'peek'), or by plainCard in index.html.
'use strict';

const PEEK = {
  lay: null, own: { x: 0, y: 0, over: false }, last: null, moved: false, tap: '', shown: [], // lay: { ids, cx, y, z, gap, per, rows }, y: the middle of the upper row. own: a mouse on a tablet. last: where the mouse was at the last drawing. moved: it has been moved since the screen came up, so that a cursor that happens to rest there covers nothing. tap: the card a finger has asked for. shown: where the cards stand now
  up: () => !game.title && (game.state === 'won' || (game.state === 'dead' && game.over && !SHIPS.wreck)),
  mouse() { return CTL.on ? CTL.mouse : this.own; }, // on a PC the place always comes from CTL, never from an event: while the cursor is locked in the game, events only say how far the mouse went
  off() { this.lay = this.last = null; this.moved = false; this.tap = ''; this.shown = []; },
  spot(i) { const L = this.lay, r = Math.floor(i / L.per), n = r === L.rows - 1 ? L.ids.length - L.per * r : L.per; return { x: L.cx + (i - r * L.per - (n - 1) / 2) * L.gap, y: L.y + r * (L.z + 11), z: L.z }; },
  at(x, y, more) { // the card whose sign is there, or ''. The signs stand side by side without a gap between them, more: how far beside the row still counts
    const L = this.lay; if (!L || !L.ids.length) return ''; const h = L.z + 11, r = clamp(Math.floor((y - L.y - 3) / h + 0.5), 0, L.rows - 1), n = r === L.rows - 1 ? L.ids.length - L.per * r : L.per;
    if (Math.abs(y - L.y - 3 - r * h) > h / 2 + more || Math.abs(x - L.cx) > n * L.gap / 2 + more) return ''; return L.ids[r * L.per + clamp(Math.floor((x - L.cx) / L.gap + n / 2), 0, n - 1)];
  },
  now() { const M = this.mouse(); return !this.up() ? '' : this.tap || (this.moved && M.over ? this.at(M.x, M.y, 0) : ''); },
  look() { const M = this.mouse(), l = this.last; if (l && (l[0] !== M.x || l[1] !== M.y)) { this.moved = true; this.tap = ''; } this.last = [M.x, M.y]; }, // once a drawing
  press(e) { // a click or a tap on the game. true: it was meant for a sign or a card, and nothing else may come of it
    if (!this.up()) return false; if (e.pointerType === 'mouse') { if (!CTL.on) this.own = { x: e.clientX, y: e.clientY, over: true }; const M = this.mouse(); this.moved = true; return !!this.at(M.x, M.y, 3); }
    const id = this.at(e.clientX, e.clientY, 8);
    if (id) { this.tap = this.tap === id ? '' : id; return true; }
    if (this.tap && this.shown.some(b => e.clientX > b.x - 8 && e.clientX < b.x + b.w + 8 && e.clientY > b.y - 8 && e.clientY < b.y + b.h + 8)) { this.tap = ''; return true; } return false;
  },
  cards(id) { // what a skin needs to draw them, the same fields as on the card screen: see K.cards
    const step = STEPS.find(s => s.of === id && up(s.id)), g = ranksOf(id), q = best(g), max = UP_BY_ID[id].max;
    return [id].concat(step ? step.id : []).map((v, i) => { const u = Object.assign({}, UP_BY_ID[v], { q, was: -1, way: '', figures: numbersNow(v) }), pips = [];
      if (u.max > 1) for (let k = 0; k < max; k++) pips.push(k < g.length ? { col: RARITY[g[k]].col } : { free: true });
      return { u, i, q, R: RARITY[q], got: false, gone: false, sel: false, t: 99, out: 0, pips, rarity: tr(u.of ? 'pick.step' : 'rarity.' + RARITY[q].name).toUpperCase(), step: '' }; });
  },
  place(n, at) { // n cards above the signs, as near to the one they belong to as the screen allows: all the signs stay in sight
    const T = SMALL.on && SMALL.tall && !!SKIN.on, small = SMALL.on && !!SKIN.on, L = this.lay, room = W - safeL - safeR, top = 8 + safeT, end = L.y - L.z / 2 - 12, gap = small ? 12 : 18;
    if (T) { const w = room - 46, h = Math.min(168, (end - top - (n - 1) * gap) / n); return Array.from({ length: n }, (_, i) => ({ x: safeL + 23, y: end - (n - i) * h - (n - 1 - i) * gap, w, h })); } // held upright: lying down, one above the other
    const w = small ? Math.min(236, (room - 24 - 2 * gap) / 3) : Math.min(300, room * 0.27), h = Math.min(small ? 300 : 360, small ? 1e9 : H * (H < 500 ? 0.6 : 0.52), end - top), tw = n * w + (n - 1) * gap, x = clamp(at.x - tw / 2, safeL + 10, W - safeR - 10 - tw - (small ? SMALL.pause + 12 + (document.getElementById('fs').style.display === 'block' ? 38 : 0) : 0)); // on a phone it leaves the page's buttons at the upper right free
    return Array.from({ length: n }, (_, i) => ({ x: x + i * (w + gap), y: end - h, w, h }));
  },
  draw() { // after a last screen: the sign that is asked for is marked, and its card stands over it
    this.look(); const id = this.now(), i = this.lay ? this.lay.ids.indexOf(id) : -1; this.shown = []; if (i < 0) return;
    const at = this.spot(i), l = this.cards(id), boxes = this.shown = this.place(l.length, at); l.forEach((c, k) => { c.b = boxes[k]; c.short = c.b.h < 260 && !SMALL.on; });
    if (skin('peek', at, l)) return;
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; const z = at.z / 2 + 4; ctx.fillRect(at.x - z, at.y - z, 2 * z, 2 * z); ctx.strokeRect(at.x - z, at.y - z, 2 * z, 2 * z);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (const c of l) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 30; ctx.fillStyle = '#141a24'; ctx.fillRect(c.b.x, c.b.y, c.b.w, c.b.h); ctx.restore(); plainCard(c.u, c.b, { y: c.b.y, a: 1, t: 0, ranks: ranksOf(id), still: true }); } ctx.textAlign = 'left';
  },
};
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') PEEK.own = { x: e.clientX, y: e.clientY, over: e.target === canvas }; });
document.documentElement.addEventListener('mouseleave', () => { if (!document.pointerLockElement) PEEK.moved = false; }); // out of the window: no card, until the mouse is back and moves
