// Thrust: the look of the interface sits on top of the game as a skin. A skin is one file (skin-heat.js: Red Heat, the look of the game) that draws the parts of the interface its own way.
// The game asks at each part:   if (skin('hud', UW, UH, speed)) return;
// The plain drawing below that line runs with ?skin=plain in the address (for tools and comparisons), if the skin lacks that part, or if its drawing fails.
// How something new gets its place in it: design/ui-handover.md.
//
// Parts a skin may have, each called with ctx as the game left it and put back afterwards:
//   hud(UW, UH, speed)  map(x, y, w, h)  glass(x, y, w, h)  arrow(o)  aim(col)  touch(buttons)  stick(o)  banner(alpha)  hint(id, alpha)
//   (besides these: warm(), which makes the pictures that play will need and that are kept, and under(x), how far down from the top the skin's hud reaches at x, for K.edge)
//   tip(c, d)  cue(c, x, y, o)  float(p, x, y, f)  mult(x, y)  title()  pick()  dead()  won()  idle()  load(share)
// and besides: css (for the pause menu and the two page buttons), dress() after the menu is filled, on() when it is put on.
'use strict';

const SKINS = {}; // id -> skin
const SKIN = { id: '', on: null, off: {}, t: 0, dt: 0, fixed: null }; // t, dt: the skin's own clock, in seconds. It runs on while the game stands still. fixed: set by a test that wants a certain moment
const SKIN_MARK = 10.0625;
function skin(part, ...a) {
  const S = SKIN.on; if (!S || !S[part] || SKIN.off[part]) return false;
  const now = SKIN.fixed === null ? performance.now() / 1000 : SKIN.fixed; if (now !== SKIN.t) { SKIN.dt = Math.min(0.1, Math.max(0, now - SKIN.t)); SKIN.t = now; K.frame(); }
  ctx.save(); ctx.miterLimit = SKIN_MARK; let ok = true; // the mark: after an error it shows which states are the skin's own and have to be taken back. Its parts leave miterLimit alone
  try { ok = S[part](...a) !== false; } catch (e) { SKIN.off[part] = true; while (ctx.miterLimit === SKIN_MARK) ctx.restore(); if (!game.lookErr) { game.lookErr = 'skin ' + SKIN.id + '/' + part + ': ' + e.message; console.warn(e); } return false; } // that part is the plain one from here on
  ctx.restore(); return ok;
}
function setSkin(id) { // 'heat', or '' for the plain look
  const S = SKINS[id] || null; if (SKIN.id) document.body.classList.remove('skin', 'skin-' + SKIN.id);
  SKIN.on = S; SKIN.id = S ? id : ''; SKIN.off = {}; K.res = dpr; K.clear(); if (S) document.body.classList.add('skin', 'skin-' + id);
  let css = document.getElementById('skincss'); if (!css) { css = document.createElement('style'); css.id = 'skincss'; document.head.append(css); } css.textContent = S ? PAGE_CSS + (S.css || '') : '';
  trPage(); dressPage();
}
const PAGE_CSS = 'body.skin #menu { scrollbar-width: thin; scrollbar-color: rgba(200,190,170,.35) transparent; } body.skin #pause, body.skin #fs { min-height: 30px; padding-top: 0; padding-bottom: 0; } body.skin #pause::after, body.skin #fs::after { content: ""; position: absolute; inset: -7px -3px; } body.skin #menu .big { min-height: 46px; padding-top: 0; padding-bottom: 0; margin-top: 9px; } body.skin #menu .row, body.skin #menu label.chk { margin-top: 10px; }'; // never smaller to the finger than in the plain look
const dressPage = () => { const S = SKIN.on; if (S && S.dress && !SKIN.off.dress) try { S.dress(); } catch (e) { SKIN.off.dress = true; game.lookErr = game.lookErr || 'skin ' + SKIN.id + '/dress: ' + e.message; console.warn(e); } }; // the letters of the skin in the pause menu and on the page's buttons
if (typeof MutationObserver === 'function') new MutationObserver(() => { if (document.getElementById('pause').textContent.trim()) dressPage(); }).observe(document.getElementById('pause'), { childList: true }); // the game writes Pause or Resume anew each time

// ---------- the kit: what every skin needs ----------
const K = {
  // ----- pictures kept from frame to frame -----
  RISES: ['#ffffff', '#c9d8ee', '#dfe7f1', '#ffc23c', '#ff7a30', '#ff9a6a', '#ffd24a'], // the usual colours of the gains that rise over what broke
  temp: [], // canvases that only help to make a picture: given back as soon as it is made
  store: new Map(), res: 1, bytes: 0, n: 0, ROOM: 60e6,
  clear() { K.free(() => true); for (const n in K.plates) K.plates[n].c.width = 0; K.plates = {}; K.state = {}; K.cold = true; },
  free(f) { for (const [k, s] of K.store) if (f(s)) { K.bytes -= 4 * s.c.width * s.c.height; s.c.width = s.c.height = 0; K.store.delete(k); } }, // a canvas of no size gives its memory back at once
  frame() {
    K.n++; if (K.res !== dpr) { K.res = dpr; K.free(() => true); K.cold = true; dressPage(); }
    if (K.cold) { K.cold = false; if (SKIN.on.warm) { K.keep = true; try { SKIN.on.warm(); } catch (e) { game.lookErr = game.lookErr || 'skin ' + SKIN.id + '/warm: ' + e.message; console.warn(e); } finally { K.keep = false; } } }
    if (K.bytes > K.ROOM || K.store.size > 900) { const old = [...K.store.values()].filter(s => !s.keep && s.at < K.n - 90).map(s => s.at).sort((a, b) => a - b), to = old[old.length >> 1]; if (to !== undefined) K.free(s => !s.keep && s.at <= to); } // the half that has gone unused for longest
    K.scale = H < 500 ? 0.8 : 1;
  },
  // A picture w by h with pad round it, drawn once by draw(g) with 0, 0 at its inner corner.
  spr(key, w, h, pad, draw) {
    let s = K.store.get(key); if (s) { s.at = K.n; return s; }
    const c = document.createElement('canvas'), z = K.res; c.width = Math.max(1, Math.ceil((w + 2 * pad) * z)); c.height = Math.max(1, Math.ceil((h + 2 * pad) * z));
    const g = c.getContext('2d'); g.scale(z, z); g.translate(pad, pad); g.lineCap = 'round'; g.lineJoin = 'round'; const temp = K.temp.length; draw(g, w, h); while (K.temp.length > temp) K.temp.pop().width = 0; s = { c, w, h, pad, W: c.width / z, H: c.height / z, at: K.n, keep: K.keep }; K.bytes += 4 * c.width * c.height; K.store.set(key, s); return s;
  },
  // A plate: many small things that stand still, on one picture that is drawn again only when key changes. The key must hold everything draw looks at. Draws where the things stand on the screen, and gives back what draw returned.
  plates: {},
  plate(name, key, x, y, w, h, draw) {
    const z = K.res; let s = K.plates[name]; key += '|' + x + ',' + y; if (!s || s.z !== z || s.w !== w || s.h !== h) { if (s) s.c.width = 0; const c = document.createElement('canvas'); c.width = Math.ceil(w * z); c.height = Math.ceil(h * z); s = K.plates[name] = { c, g: c.getContext('2d'), z, w, h, key: null, info: null }; }
    if (s.key !== key) { const g = s.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s.c.width, s.c.height); g.setTransform(z, 0, 0, z, -x * z, -y * z); g.save(); K.on(g, () => { s.info = draw(); }); g.restore(); s.key = key; }
    ctx.drawImage(s.c, x, y, s.c.width / z, s.c.height / z); return s.info;
  },
  put(s, x, y, a, g) { g = g || ctx; if (a !== undefined && a < 1) { if (a <= 0) return; const was = g.globalAlpha; g.globalAlpha = was * a; g.drawImage(s.c, x - s.pad, y - s.pad, s.W, s.H); g.globalAlpha = was; } else g.drawImage(s.c, x - s.pad, y - s.pad, s.W, s.H); },
  rnd(seed) { let s = seed * 7919 + 13; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }, // the same row of numbers every time, for wear and scratches

  // ----- the letters: drawn, not a font, so that they are the same on every device and have every Czech accent -----
  // Each is a width and its strokes on a grid 8 wide and 12 high: two digits a point (base 16), '!' a hard corner, 'z' closed. The style rounds or cuts the other corners.
  GLYPH: {
    A: [8, '0c!40!8c!|18!78!'], B: [8, '06!00!707606!|06!868c0c!06!'], C: [8, '8280000c8c8a'], D: [8, '00!808c0c!00!'], E: [7, '70!00!0c!7c!|06!66!'], F: [7, '70!00!0c!|06!66!'], G: [8, '8280000c8c86!46!'],
    H: [8, '00!0c!|80!8c!|06!86!'], I: [0, '00!0c!'], J: [7, '70!7c0c09!'], K: [8, '00!0c!|80!07!|34!8c!'], L: [7, '00!0c!7c!'], M: [10, '0c!00!57!a0!ac!'], N: [8, '0c!00!8c!80!'], O: [8, '00808c0cz'], P: [8, '0c!00!808707!'], Q: [8, '00808c0cz|59!9d!'],
    R: [8, '0c!00!808707!|47!8c!'], S: [8, '82800006868c0c0a'], T: [8, '00!80!|40!4c!'], U: [8, '00!0c8c80!'], V: [8, '00!4c!80!'], W: [12, '00!3c!62!9c!c0!'], X: [8, '00!8c!|80!0c!'], Y: [8, '00!46!80!|46!4c!'], Z: [8, '00!80!0c!8c!'],
    0: [8, '00808c0cz'], 1: [8, '12!40!4c!'], 2: [8, '020080850c!8c!'], 3: [8, '0100808636!|36!868c0c0b!'], 4: [8, '6c!60!08!88!'], 5: [8, '80!00!05!858c0c0b!'], 6: [8, '8180000c8c8606!'], 7: [8, '00!80!3c!'], 8: [8, '00808606z|06868c0cz'], 9: [8, '860600808c0c0b!'],
    '.': [0, '0b!0c!'], ',': [1, '1b!0d!'], ':': [0, '03!04!|0a!0b!'], '-': [5, '06!56!'], '\u2212': [6, '06!66!'], '\u2013': [6, '06!66!'], '/': [5, '0c!50!'], '\u00d7': [6, '03!69!|63!09!'], '+': [8, '06!86!|42!4a!'], '%': [9, '0c!90!|00!30!33!03!z|69!99!9c!6c!z'], '!': [0, '00!08!|0b!0c!'],
    '?': [8, '0200808547!48!|4b!4c!'], "'": [0, '00!02!'], '(': [3, '30!02!0a!3c!'], ')': [3, '00!32!3a!0c!'], '=': [6, '04!64!|08!68!'], '\u2192': [8, '06!86!|52!86!5a!'], '&': [8, '8c!13205063080c5c87!'], '\u2713': [8, '07!3b!81!'],
  },
  ACCENT: { '\u0301': [[-0.6, -2.4], [1.8, -4.6]], '\u030c': [[-2.4, -4.5], [0, -2.5], [2.4, -4.5]], '\u030a': 'ring', '\u0308': 'dots' },
  goalX: UW => UW / 2 - (!SMALL.on && H < 500 && touchUI && ship.rack.length ? 14 : 0), // the wide rack of a phone comes close to what the wave wants
  drawn: t => { for (const ch of t.toUpperCase().normalize('NFD')) if (!(ch in K.GLYPH) && !(ch in K.ACCENT) && !/\s/.test(ch)) return false; return true; },
  // Some pairs stand too far apart for the eye: in twelfths of the height, for styles with kern on.
  // A stroke that ends flat (E, F, L, T) leaves half its thickness more of a gap than one that turns a corner: ext styles take that back.
  kern(a, b, st) { let k = 0; if (!a || !b) return 0; if (st.ext) k -= st.w / 2 * (('EFLTZ7'.includes(a) ? 1 : 0) + ('TZ7'.includes(b) ? 1 : 0)); if (!st.kern) return k; const L = 'TYVW7'.includes(a), R = 'TYVW'.includes(b); return k - st.kern * (L && 'AJ,.'.includes(b) || a === 'A' && R || a === 'L' && R ? 1.6 : L || R ? 0.7 : a === 'L' || a === 'A' || b === 'A' || b === 'J' ? 0.45 : 0); },
  wide(text, h, st) { const u = h / 12, k = st.wide || 1; let x = 0, before = ''; for (const ch of text.toUpperCase().normalize('NFD')) { if (ch in K.ACCENT) continue; const G = K.GLYPH[ch]; x += ((G ? G[0] * k : 4.5 * k) + (G ? st.gap : 0) + K.kern(before, ch, st)) * u; before = ch; } return Math.max(1, x - st.gap * u); },
  path(text, h, st, x0) { // all letters as one Path2D, baseline at y = h, from x0
    const all = new Path2D(), marks = new Path2D(), u = h / 12, k = (st.wide || 1) * u, R = st.r * u, ext = st.ext ? st.w / 2 * u : 0; let x = x0 || 0, last = 0, p = all, before = '';
    for (const ch of text.toUpperCase().normalize('NFD')) {
      if (ch in K.ACCENT) { const A = K.ACCENT[ch], cx = last; p = st.marks ? marks : all; if (A === 'ring') { p.moveTo(cx + 1.3 * u, -3.4 * u); p.arc(cx, -3.4 * u, 1.3 * u, 0, 6.2832); } else if (A === 'dots') { for (const s of [-1.6, 1.6]) { p.moveTo(cx + s * u, -3.2 * u); p.lineTo(cx + s * u, -3 * u); } } else A.forEach(([a, b], i) => i ? p.lineTo(cx + a * u, b * u) : p.moveTo(cx + a * u, b * u)); continue; }
      p = all; const G = K.GLYPH[ch]; x += K.kern(before, ch, st) * u; before = ch; if (!G) { x += 4.5 * k; continue; }
      for (const s of G[1].split('|')) {
        const q = [], z = s.endsWith('z'); for (const m of s.matchAll(/([0-9a-f])([0-9a-f])(!?)/g)) q.push([x + parseInt(m[1], 16) * k, parseInt(m[2], 16) * u, !!m[3]]);
        const n = q.length, at = i => q[(i + n) % n]; if (ext && !z) for (const [e, f] of [[q[0], q[1]], [q[n - 1], q[n - 2]]]) { const dy = e[1] - f[1], dx = e[0] - f[0]; if (Math.abs(dy) > u && (e[1] < 0.1 * u && dy < 0 || e[1] > 11.9 * u && dy > 0)) { e[0] += dx / Math.abs(dy) * ext; e[1] += Math.sign(dy) * ext; } } // ends without caps reach as far up and down as the strokes that lie along the edge
        if (z) { const a = at(0), b = at(1); p.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } else p.moveTo(q[0][0], q[0][1]);
        for (let i = 1; i <= (z ? n : n - 1); i++) { const c = at(i); if (c[2] || (!z && i === n - 1)) { p.lineTo(c[0], c[1]); continue; }
          const a = at(i - 1), b = at(i + 1), la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]), end = (j, l) => !z && (j === 0 || j === n - 1) ? l : l / 2, r = Math.min(R, end(i - 1, la), end(i + 1, lb));
          if (st.cut) { p.lineTo(c[0] + (a[0] - c[0]) / la * r, c[1] + (a[1] - c[1]) / la * r); p.lineTo(c[0] + (b[0] - c[0]) / lb * r, c[1] + (b[1] - c[1]) / lb * r); } else p.arcTo(c[0], c[1], b[0], b[1], r); }
        if (z) p.closePath();
      }
      last = x + G[0] * k / 2; x += G[0] * k + st.gap * u;
    }
    K.marks = marks; return all; // st.marks: the accents by themselves, in K.marks
  },
  // A word as a picture. st: { w: thickness, r: corner, cut, wide, gap, kern, ext, marks, pad, paint(g, path, h, col, u) }, all in twelfths of the height h of a capital.
  word(text, h, st, col) {
    h = Math.round(h * 4) / 4; const key = 'w' + st.id + h + col + text; let s = K.store.get(key); if (s) { s.at = K.n; return s; }
    if (!K.drawn(text)) return K.spr(key, (ctx.save(), ctx.font = '700 ' + h * 1.35 + 'px ' + FONT, K.tmp = ctx.measureText(text).width, ctx.restore(), K.tmp), h, h * 0.6, g => { g.font = '700 ' + h * 1.35 + 'px ' + FONT; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(text, 0, h); });
    return K.spr(key, K.wide(text, h, st), h, Math.ceil(h * (st.pad || 0.55) + 3), g => { g.lineWidth = st.w * h / 12; g.lineCap = st.cap || 'round'; g.lineJoin = st.join || 'round'; g.miterLimit = st.miter || 3; const p = K.path(text, h, st); st.paint(g, p, h, col, h / 12); });
  },
  digits(h, st, col) { for (const c of '0123456789/+\u00d7') K.word(c, Math.round(h * 4) / 4, st, col); }, // makes them ahead of time, so that no frame of play has to
  // Writes it. y: the middle of the capitals. al: 'l', 'c' or 'r'. room: the widest it may be, it gets smaller for that. Returns the width.
  say(text, x, y, h, st, col, al, a, room) {
    if (!text) return 0; let w = K.wide(text, h, st); if (room && w > room) { h *= room / w; w = room; }
    const s = K.word(text, h, st, col); K.put(s, Math.round(al === 'c' ? x - s.w / 2 : al === 'r' ? x - s.w : x), Math.round(y - s.h / 2), a); return w;
  },
  // The letters as one shape cut off level at the top and the bottom line, as a picture of its own: pointed joins (M, N, A) stay in the line. For the large styles.
  band(p, marks, w, h, thick, col) { const u = h / 12, z = K.res, pad = Math.ceil(h * 0.6 + 3), c = document.createElement('canvas'); K.temp.push(c); c.width = Math.ceil((w + 2 * pad) * z); c.height = Math.ceil((h + 2 * pad) * z); const g = c.getContext('2d'); g.scale(z, z); g.translate(pad, pad); g.lineWidth = thick * u; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.miterLimit = 4; g.strokeStyle = col; g.save(); g.beginPath(); g.rect(-pad, -thick / 2 * u, w + 2 * pad, h + thick * u); g.clip(); g.stroke(p); g.restore(); g.lineWidth = thick * 0.8 * u; g.lineCap = 'square'; g.stroke(marks); return { c, pad, g, put: (q, x, y) => q.drawImage(c, (x || 0) - pad, (y || 0) - pad, c.width / z, c.height / z) }; },
  scoreFit(UW, w) { if (!touchUI || H >= 500 || !ship.rack.length) return 1; const b = buttons().cycle; return Math.min(1, (UW + safeL - 16 - (b.x + b.r + 8)) / w); }, // on a phone the button that turns the rack stands beside the score
  // For numbers that change all the time: one picture a digit, all digits equally wide. A new picture for each new number would cost far more than the rest of the hud.
  nums(text, x, y, h, st, col, al, a) { const u = h / 12, k = st.wide || 1, dw = c => /\d/.test(c) ? (8 * k + st.gap + (st.air || 0)) * u : /\s/.test(c) ? 3.4 * k * u : ((K.GLYPH[c] || [4])[0] * k + st.gap + (st.air || 0) * 2) * u; let w = -(st.gap + (st.air || 0)) * u; for (const c of text) w += dw(c); let q = al === 'r' ? x - w : al === 'c' ? x - w / 2 : x; for (const c of text) { if (!/\s/.test(c)) K.put(K.word(c, h, st, col), q, Math.round(y - h / 2), a); q += dw(c); } return w; },
  // A line with a number in it that changes, 'ORE  432 / 745': the words are kept as pictures, the numbers come from their digits. Else like say.
  run(text, x, y, h, st, col, al, a, room) { let w = K.wide(text, h, st); if (room && w > room) { h *= room / w; w = room; } h = Math.round(h * 4) / 4; const u = h / 12, k = st.wide || 1, gap = 4.5 * k * u; let q = al === 'c' ? x - w / 2 : al === 'r' ? x - w : x;
    for (const part of text.match(/\d|[^\d\s]+|\s/g) || []) { if (/\s/.test(part)) { q += gap; continue; } K.put(K.word(part, h, st, col), Math.round(q), Math.round(y - h / 2), a); q += K.wide(part, h, st) + st.gap * u; } return w; },

  // ----- body text in the font of the device -----
  font(z, bold) { ctx.font = (bold || 500) + ' ' + z + 'px ' + FONT; },
  text(t, x, y, z, col, al, bold, room, edge) { K.font(z, bold); if (room) fitType(t, room); ctx.textAlign = al === 'r' ? 'right' : al === 'l' ? 'left' : 'center'; ctx.textBaseline = 'middle'; if (edge) { ctx.lineJoin = 'round'; ctx.lineWidth = edge; ctx.strokeStyle = 'rgba(5,7,10,0.85)'; ctx.strokeText(t, x, y); } ctx.fillStyle = col; ctx.fillText(t, x, y); },
  lines(t, z, bold, room) { K.font(z, bold); return wrapLines(t, room); },
  // Text in a box: broken into lines, smaller if it is too long, set from the top or in the middle.
  box(t, x, y, w, h, z, col, al, lead) { if (!t) return; lead = lead || 1.3; let l; for (let i = 0; i < 12; i++) { K.font(z); l = ['']; for (const v of t.split(' ')) { const q = l[l.length - 1] ? l[l.length - 1] + ' ' + v : v; if (ctx.measureText(q).width > w && l[l.length - 1]) l.push(v); else l[l.length - 1] = q; } if (l.length * z * lead <= h) break; z *= 0.95; } ctx.textAlign = al || 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; l.forEach((q, i) => ctx.fillText(q, al === 'center' ? x + w / 2 : x, y + (i + 0.5) * z * lead)); return l.length * z * lead; },

  // ----- movement. Each value has a name and keeps its state here -----
  state: {},
  glide(key, to, rate) { const s = K.state[key] || (K.state[key] = { x: to }); if (SKIN.t !== s.at) { s.at = SKIN.t; s.x += (to - s.x) * (1 - Math.exp(-SKIN.dt * rate)); } return s.x; },
  since(key, v) { const s = K.state[key] || (K.state[key] = { v, t: -99 }); if (s.v !== v) { s.was = s.v; s.v = v; s.t = SKIN.t; } return SKIN.t - s.t; }, // seconds since it changed last
  enter(key) { const s = K.state['e' + key] || (K.state['e' + key] = { n: -9, t: 0 }); if (K.n - s.n > 2) s.t = SKIN.t; s.n = K.n; return SKIN.t - s.t; }, // seconds since this came on screen: it starts again whenever it was not drawn for a moment
  ghost(key, v) { const s = K.state[key] || (K.state[key] = { v, g: v, t: -99 }); if (v < s.v - 0.004) { if (SKIN.t - s.t > 0.5) s.from = s.v; s.t = SKIN.t; } if (SKIN.t !== s.at) { s.at = SKIN.t; if (SKIN.t - s.t > 0.3) s.g += (v - s.g) * (1 - Math.exp(-SKIN.dt * 7)); } s.v = v; if (s.g < v) s.g = v; return { g: s.g, t: SKIN.t - s.t }; }, // what a hit has taken stays to be seen for a moment. t: seconds since the last hit
  out: t => 1 - Math.pow(1 - clamp(t, 0, 1), 3),
  cue(name, o) { if (SKIN.fixed === null) sfx(name, null, null, o); },
  once(key, v, f) { const s = K.state; if (s['o' + key] !== v) { const first = !(('o' + key) in s); s['o' + key] = v; if (!first && f) f(); } },
  beat: f => 0.5 + 0.5 * Math.sin(SKIN.t * f),

  busy: () => (H < 500 || SMALL.on) && game.msgT > 0 && ship.hull > 0, // on a small screen the wave's name needs the place of the fitted cards
  covered: () => game.over || game.state === 'won' || (game.state === 'pick' && (H < 500 || SMALL.on)), // a last screen is up, or the cards on a small screen: the hud steps aside for it
  // The lines of a hint and where they stand: under the hud, and on a small touch screen a wide low strip between the hud and the ship, left of the buttons. side: room for the sign at its left end.
  hintBox(z, lh, side, pad, bold) { if (SMALL.on) return K.hintSmall(side, bold); const low = H < 500, thumb = low && touchUI, b = thumb && buttons().alt, room = thumb ? b.x - b.r - 24 - safeL : Math.min(W - (W < 700 ? 40 : 200), 860), S = SKIN.on;
    return t => { let l, q = thumb ? 13 : z, n = thumb ? 17 : lh; for (;;) { l = K.lines(t, q, bold, room - side); if (!thumb || l.length < 3 || q <= 11) break; q -= 0.5; n = q + 4; } const p = thumb ? 9 : pad, tw = Math.max(...l.map(v => ctx.measureText(v).width)), h = l.length * n + p; const y = thumb ? (12 + room / 2 - tw / 2 - side / 2 < 60 ? 111 : 103) + safeT : Math.max(H * 0.20 + safeT + 19 - h, (S.under ? low ? 122 : S.under(W / 2) : 90) + safeT + 8); K.state.hint = { t: SKIN.t, y, h }; return { l, tw, h, y, z: q, lh: n, pad: p, cx: thumb ? safeL + 12 + room / 2 : W / 2 }; }; },
  // On a phone's small screen everything in the middle stands between the hud at the upper left and the buttons, in the same middle as the ship.
  smallRoom: () => SMALL.tall ? W - 28 : 2 * (W / 2 - Math.max(safeL, safeR) - 170), // how wide it may be there
  smallTop: () => safeT + (SMALL.tall ? 198 : 67), // and where it begins
  fold(t, z, bold, room) { // as few lines as the whole room allows, all about as long. wrapLines leaves a quarter of the room free. The last few are kept: a hint asks in every frame
    const key = [t, z, bold, room].join('|'), kept = K.folds.get(key); K.font(z, bold); if (kept) return kept; const l = K.foldNew(t, z, room); if (K.folds.size > 40) K.folds.clear(); K.folds.set(key, l); return l; },
  folds: new Map(),
  foldNew(t, z, room) {
    const w = ctx.measureText(t).width; if (w <= room) return [t]; const words = t.split(' '); let l, n = Math.ceil(w / room); for (let k = 1.03, i = 0; i < 40; k += 0.05, i++) { const to = Math.min(room, w / n * k); l = ['']; for (const v of words) { const q = l[l.length - 1] ? l[l.length - 1] + ' ' + v : v; if (ctx.measureText(q).width > to && l[l.length - 1]) l.push(v); else l[l.length - 1] = q; } if (l.length <= n) break; if (to >= room) { n = l.length; k = 0.98; } } return l; },
  hintSmall: (side, bold) => t => { const room = K.smallRoom() - side; let l, q = 14; for (;;) { l = K.fold(t, q, bold, room); if (l.length < 3 || q <= 11.5) break; q -= 0.5; } const n = q + 3.5, tw = Math.max(...l.map(v => ctx.measureText(v).width)), h = l.length * n + 9, y = K.smallTop(); K.state.hint = { t: SKIN.t, y, h }; return { l, tw, h, y, z: q, lh: n, pad: 9, cx: W / 2 }; },
  midX: () => !SMALL.on && H < 500 && touchUI ? Math.min(W / 2, (safeL + buttons().alt.x - buttons().alt.r) / 2 + 14) : W / 2, // the middle of what the buttons leave free: where a banner stands on a phone
  nameX(w) { return !SMALL.on && H < 500 && touchUI ? clamp(K.midX(), safeL + 168 + w / 2, Math.max(safeL + 168 + w / 2, buttons().cycle.x - buttons().cycle.r - (ship.rack.length ? 104 : 8) - w / 2)) : W / 2; }, // and where its name stands: between the weapons and the rack
  nameRoom: () => SMALL.on ? K.smallRoom() - 20 : H < 500 && touchUI ? buttons().cycle.x - buttons().cycle.r - 272 - safeL : 1e9,
  hideMap() { const [w, h, mx, my] = mapBox(W - safeL - safeR, H - safeT - safeB), x = safeL + mx, y = safeT + my; ctx.fillStyle = 'rgba(7,8,10,0.16)'; for (let i = 0; i < 12; i++) ctx.fillRect(x - 3 * i, y - 3 * i, w + 6 * i, h + 6 * i); }, // the last screens: the dots of the map would show through
  // Advice at the ship stands where the hints stand, clear of the rocks the ship has to pass, and a small mark at the ship says that there is some. The skin draws it with its own hint.
  // Hints and tips have one place, so one after the other: a hint waits for the tip. On a phone the wave banner stands there too, and both wait for it. Whoever waits keeps its time.
  waits() { if (!K.busy() && !(SKIN.t - K.state.advAt < 0.12)) return false; if (!paused && hintQueue.length) hintQueue[0].t = Math.min(6, hintQueue[0].t + SKIN.dt); return true; },
  drop(room) { const b = K.state.hint, on = H >= 500 && b && SKIN.t - b.t < 0.12; return K.glide('bDrop', on ? Math.max(0, b.y + b.h + room - H * 0.28) : 0, 9); }, // on a larger screen the banner makes room below a hint that reaches down to it
  advice(c, d) { if ((H < 500 || SMALL.on) && K.busy()) { if (!paused) HUSHTIP.t = Math.min(HUSHTIP.life, HUSHTIP.t + SKIN.dt); return; } K.state.advAt = SKIN.t; const a = clamp(d.a, 0, 1), z = K.beat(5); c.save(); c.globalAlpha = a * (0.7 + 0.3 * z); c.translate(d.x + 58, d.y + 34); c.beginPath(); c.arc(0, 0, 11, 0, 6.2832); c.lineWidth = 4; c.strokeStyle = 'rgba(8,7,6,0.9)'; c.stroke(); c.fillStyle = '#ffb347'; c.fill(); c.fillStyle = '#17130c'; c.fillRect(-1.6, -7, 3.2, 8.5); c.fillRect(-1.6, 3.5, 3.2, 3.2); c.restore();
    K.on(c, () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); SKIN.on.hint('', 0.35 * a, d.text); }); },
  edge() { // an arrow at the edge of the screen keeps clear of what stands along the top: the skin says how far down that reaches at this x
    const S = SKIN.on; if (!S.under || game.title) return; const m = ctx.getTransform(), x = m.e / dpr, y = m.f / dpr, low = Math.max(S.under(x), S.under(x - safeL), S.under(x + safeR)) + safeT; if (y < low) { ctx.setTransform(m.a, m.b, m.c, m.d, m.e, low * dpr); } },

  // ----- what is to be shown. The skins draw this and decide nothing of it themselves -----
  hud() {
    const cap = capDrain() > 0, slot = i => { const S = slotOf(i), on = S.n > 0; return { on, type: S.type, n: S.n, key: SLOT_KEY[i], name: on ? armName(S.type).toUpperCase() : tr('hud.empty'), col: PICK[S.type].col, rgb: PICK[S.type].rgb, hot: on && K.flash(S.type) }; };
    return { lives: game.lives, shield: clamp(ship.shield / shieldMax(), 0, 1), hull: clamp(ship.hull / 100, 0, 1), low: ship.hull < 30, ammo: ship.ammo, charge: cap ? clamp(ship.charge / 100, 0, 1) : null,
      notes: [up('dividend') && [tr('hud.rams', { n: game.ramCount, all: cv('dividend') }), ''], (up('forge') || up('smith')) && (forgeOpen() ? up('smith') && [tr('hud.smith', { n: GEAR.smith, all: cv('smith') }), ''] : [tr('hud.forged'), '#ffb066']), up('parting') && isFinite(lastAll()) && [tr('hud.parting', { n: lastLeft(), all: lastAll() }), '']].filter(Boolean), // small words after the Blasts: [text, colour or ''], a new one is one more entry
      slots: [slot(0), slot(1)], rack: ship.rack.map(S => ({ type: S.type, n: S.n, col: PICK[S.type].col, rgb: PICK[S.type].rgb, hot: K.flash(S.type) })),
      fps: SHOW_FPS ? tr('hud.fps', { n: fps }) : '', fpsCol: fps < 57 ? '#e0584a' : fps >= fpsTop * 0.95 ? '#7fd18b' : '#e6c34a', rec: DEV && !paused && LOG.ok !== null ? tr(LOG.ok ? 'hud.rec' : 'hud.norec') : '', recOk: LOG.ok, wave: waveLabel(), name: waveNow().name || '', score: num(game.score), best: tr('hud.best', { n: num(game.best) }) };
  },
  flash: kind => game.barFlash === kind && game.barFlashT > 0 && Math.sin(game.barFlashT * 22) > 0, // a pickup has just landed there
  goal() { const G = K.goal0(); if (G.done) G.text = '\u2713  ' + G.text; return G; }, // a tick besides the colour, for those who do not see green
  goal0() { // what the wave wants: { boss, pips: [{ dead, open }] } or { frac, done }, with text, and need for what it wants besides ore
    const WT = waveNow();
    if (WT.boss) { const e = enemies.find(q => q.kind === (WT.boss === true ? 'kiln' : WT.boss)), F = FOES[WT.boss], vs = !e ? [] : F ? F.pips(e) : e.vents;
      return { boss: true, pips: vs.map((v, i) => ({ dead: !!v.dead, open: !v.dead && !!(F ? v.open : e.phase === 'open' && e.open === i) })), text: e ? tr(F ? F.pipName : 'pips.ports') + '  ' + vs.filter(v => !v.dead).length + ' / ' + vs.length + roundText() : roundWait() }; }
    if (WT.hounds) { const f = clamp(game.swarmKills / game.swarmGoal, 0, 1); return { hounds: true, frac: f, done: f >= 1, text: tr('hud.hounds', { n: Math.min(game.swarmKills, game.swarmGoal), all: game.swarmGoal }) }; }
    const Q = WT.need, only = WT.only, f = only ? 1 - needLeft() / Q.n : clamp(game.ore / game.quota, 0, 1), broke = Q ? tr(Q.name) + '  ' + (Q.n - needLeft()) + ' / ' + Q.n : '';
    return { frac: f, done: f >= 1, only: !!only, text: only ? broke : tr('hud.ore', { n: Math.min(game.ore, game.quota), all: game.quota }), need: only ? '' : broke };
  },
  banner() { // the message in the middle: t is how long it has been there. A wave comes in two pieces, its number and its name
    const s = K.state.ban || (K.state.ban = {}); if (s.msg !== game.msg || game.msgT > s.left + 0.3) { s.msg = game.msg; s.t0 = SKIN.t; s.fresh = true; } else s.fresh = false; s.left = game.msgT;
    const T = waveNow(), whole = T.name && game.msg === tr('msg.wave', { wave: waveLabel(), name: T.name }), act = game.act && game.act.msg === game.msg ? game.act : null;
    return { t: SKIN.t - s.t0, left: game.msgT, fresh: s.fresh, label: whole ? waveLabel() : '', name: whole ? T.name : game.msg, line: game.msg2 || '', act: act ? act.text : '', more: act ? act.more : '', boss: !!(whole && T.boss) };
  },
  cards(draw) { // the card screen: calls draw for each card with all there is to know about it
    const pk = game.pick, L = pickLayout(), ready = pk.t >= 0.7;
    pk.cards.forEach((u, i) => { const b = L[i], q = u.q || 0, R = RARITY[q], got = pk.chosen === i, g = ranksOf(u.id), hot = g.length < u.max ? g.length : g.indexOf(Math.min(...g)), pips = [];
      if (u.max > 1) for (let k = 0; k < u.max; k++) pips.push(k === hot && pk.chosen < 0 ? { hot: true, col: R.col } : k < g.length ? { col: RARITY[g[k]].col } : { free: true });
      const short = b.h < 260 && !SMALL.on, up2 = u.was >= 0; draw({ u, i, b, q, R, got, gone: pk.chosen >= 0 && !got, sel: pk.sel === i && ready && (pk.armed || !touchUI), t: pk.t, out: pk.chosen >= 0 ? 0.45 - pk.doneT : 0, short, pips, rarity: tr(u.of ? 'pick.step' : 'rarity.' + R.name).toUpperCase(),
        step: u.way ? short ? '' : tr('pick.fork') : up2 ? short ? tr('pick.upgrade.short', { to: tr('rarity.' + R.name + '.to').toUpperCase() }) : tr('pick.upgrade', { from: tr('rarity.' + RARITY[u.was].name + '.from'), to: tr('rarity.' + R.name + '.to') }) : '' }); });
    const b = L[3], n = pk.cards.length; return { b, top: (L[0] || { y: b.y - 70 }).y, n, ready, t: pk.t, sel: pk.sel === 3 && ready && (pk.armed || !touchUI), got: pk.chosen === 3, gone: pk.chosen >= 0 && pk.chosen !== 3, head: tr('pick.clear', { wave: waveLabel() }), sub: tr(n ? 'pick.one' : 'pick.none'), all: n ? '' : tr('pick.all'),
      patch: tr((ship.hull >= 95 ? 'pick.skip' : 'pick.patch') + (n ? '' : '.only')), foot: !ready || pk.chosen >= 0 ? '' : tr(touchUI ? pk.armed ? 'pick.touch.again' : n ? 'pick.touch' : 'pick.touch.none' : n ? 'pick.keys' : 'pick.keys.none'), wait: ready ? 0 : 1 - pk.t / 0.7 };
  },
  ending(won) { // the last screens: title, score, rows of [what, how much, good]
    const time = Math.floor(game.run.t / 60) + ':' + String(Math.floor(game.run.t % 60)).padStart(2, '0'), tail = [[tr('end.rocks'), num(game.run.rocks)], [tr('end.kills'), num(game.run.kills)], [tr('end.chain'), '\u00d7' + game.run.bestMult], [tr('end.time'), time]], best = { text: game.newBest ? tr('end.newbest') : tr('end.best', { n: num(game.best) }), best: !!game.newBest }, go = game.timer <= 0;
    if (!won) return { title: tr('over.title'), sub: '', score: game.score, best, rows: [[tr('end.wave'), game.wave], ...tail], go: go ? tr(touchUI ? 'over.go.touch' : 'over.go.keys') : '' };
    const ships = Math.max(0, game.lives - 1); return { title: tr('won.title'), sub: tr('won.sub'), score: Math.round(game.scoreBefore + game.shipBonus * clamp((game.wonT - 1.2) / 1.2, 0, 1)), best, t: game.wonT, go: go ? tr(touchUI ? 'won.go.touch' : 'won.go.keys') : '',
      rows: [[tr('won.flight'), num(game.scoreBefore)], [tr('won.ships'), ships + ' \u00d7 ' + num(SHIP_BONUS) + ' = +' + num(game.shipBonus), true], ...tail] };
  },
  title() { const keysUI = DEVICE === 'desktop' && !touchUI; return { line: tr('title.line'), start: tr(keysUI ? 'title.start.keys' : 'title.start.touch'), help: tr(keysUI ? 'title.help.keys' : 'title.help.touch'), note: LAB ? tr('title.lab') : PRACTICE ? tr('title.practice', { n: START }) : game.best > 0 ? tr(game.bestWave ? 'title.bestwave' : 'title.best', { n: num(game.best), wave: game.bestWave }) : '' }; },
  owned() { return UPGRADES.filter(u => up(u.id) > 0).map(u => { const g = ranksOf(u.id); return { id: u.id, q: Math.max(...g), col: RARITY[Math.max(...g)].col, ranks: deepened(u.id) ? [g[0], g[0]].map(q => RARITY[q].col) : [] }; }); }, // two marks under a card that has gone a step deeper
  ownedHud(UW) { if (SMALL.on) return; // the same row in the hud. On a phone it stands between the weapons and the rack, and gives way when either gets wider
    let cx = UW / 2, room = 1e9; if (H < 500 && touchUI) { const q = buttons().cycle, l = 176, r = ship.rack.length ? q.x - q.r - safeL - 64 - (ship.rack.length - 1) * 52 : UW / 2 + 260, w = Math.max(150, r - l); if (Math.min(K.owned().length, 20) * 26 > 2 * Math.min(cx - l, r - cx)) { cx = l + w / 2; room = w; } }
    const h = K.ownedRow(cx, 82, 18, K.owned().length > 20 ? 0.55 : 0.8, room); if (h) K.state.low = { t: SKIN.t, y: 73 + h }; }, // two rows are only looked up, never read in a fight: they stay back
  hinted: () => { const b = K.state.hint; return (H < 500 || SMALL.on) && b && SKIN.t - b.t < 0.12; }, // on a phone a hint takes the place of the fitted cards
  low: () => { const s = K.state.low; return s && SKIN.t - s.t < 0.12 ? s.y : 0; }, // how far down the fitted cards reach
  ownedRow(cx, y, z, a, room = 1e9) { // the fitted cards as small signs, one picture for all. Two rows when there are many, three where there is little room
    const own = K.owned(); if (!own.length) return 0; let gap = z + 8, rows = own.length > 20 ? 2 : 1; const per0 = q => Math.ceil(own.length / q); while (per0(rows) * 19 > room && rows < 3) rows++; const per = per0(rows); if (per * gap > room) { gap = Math.max(17, room / per); z = gap - 6; }
    const key = 'own' + z.toFixed(1) + rows + own.map(o => o.id + o.q + o.ranks.length).join();
    const s = K.spr(key, per * gap, rows * (z + 11), 4, g => { K.on(g, () => own.forEach((o, i) => { const row = Math.floor(i / per), n = row === rows - 1 ? own.length - per * row : per, x = per * gap / 2 - (n - 1) * gap / 2 + (i - row * per) * gap, yy = z / 2 + row * (z + 11);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 3 * K.res; upIcon(o.id, x, yy, z, o.col); ctx.restore(); o.ranks.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(x - o.ranks.length * 2.5 + k * 5 + 0.5, yy + z / 2 + 3, 3, 3); }); })); });
    K.put(s, cx - s.w / 2, y - z / 2, a); return s.h;
  },
  ownedLow(cx, y, room) { // the same on a phone's small screen: one low row, faint, so that nothing is drawn over the ship. Two when there are more than fit
    const own = K.owned(); if (!own.length) return; const rows = room / own.length < 11 ? 2 : 1, per = Math.ceil(own.length / rows), gap = Math.min(20, room / per), z = Math.min(12, gap - 2);
    K.put(K.spr('low' + z.toFixed(1) + '|' + gap.toFixed(1) + rows + own.map(o => o.id + o.q + o.ranks.length).join(), per * gap, rows * (z + 5), 3, g => K.on(g, () => own.forEach((o, i) => { const row = Math.floor(i / per), n = row === rows - 1 ? own.length - per * row : per; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 2 * K.res; upIcon(o.id, per * gap / 2 - (n - 1) * gap / 2 + (i - row * per) * gap, z / 2 + row * (z + 5), z, o.col); ctx.restore(); }))), cx - per * gap / 2, y - z / 2, own.length > 14 ? 0.42 : 0.55);
  },
  on(g, f) { const was = ctx; ctx = g; try { f(); } finally { ctx = was; } }, // lets what draws on ctx (upIcon, wrapText) draw into a picture
  domWord(el, text, h, st, col, tight) { const s = K.word(text, h, st, col), c = document.createElement('canvas'); c.width = s.c.width; c.height = s.c.height; c.getContext('2d').drawImage(s.c, 0, 0); c.style.cssText = 'position:static;display:block;margin:' + (tight ? -s.pad + 'px ' + -s.pad + 'px' : '0 auto') + ';width:' + s.W + 'px;max-width:' + (tight ? 'none' : '100%') + ';height:auto;pointer-events:none'; c.setAttribute('aria-label', text); el.textContent = ''; el.append(c); },
  domButton(id, h, st, col) { const el = document.getElementById(id), T = el.textContent.trim(); if (T) el.dataset.word = T; if (el.dataset.word) { K.domWord(el, el.dataset.word.toUpperCase(), h, st, col, true); el.firstChild.style.margin = -K.word(el.dataset.word.toUpperCase(), h, st, col).pad + 'px auto'; } }, // the game writes the text, the skin puts it into its own letters
};

function startSkin() { // once, when everything is loaded. ?skin=plain: the plain look, for tools and comparisons
  setSkin(/[?&]skin=plain\b/.test(location.search) ? '' : 'heat'); onLang(() => { K.clear(); dressPage(); }); skinSee();
}
function skinSee() { // for looking at the interface: &see=title, play or cards, only together with ?norec. play: weapons on the buttons and the rack. cards: the card screen at once
  const see = TEST_RUN && (/[?&]see=(\w+)/.exec(location.search) || [])[1]; if (!see) return;
  const wait = setInterval(() => { if (!rocksReady || game.state !== 'play') return; clearInterval(wait); if (see === 'title') { enterTitle(); return; }
    for (const k of ['lance', 'scatter', 'backdraft', 'sledge']) slotAdd(k, 3); ship.ammo = Math.max(ship.ammo, 7); game.score = 1187450; if (see === 'cards') openPick(); }, 120);
}
