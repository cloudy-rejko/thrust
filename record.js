// Thrust: the recording away from home. On the owner's own network the flight recorder (index.html) posts its pieces to serve.py. Everywhere else, on the public page, it keeps the same
// pieces here, in the memory of this page, so that whoever tests the game can hand them over as a file. The page itself never sends them anywhere and never writes them to the device:
// no storage, no database, no cookie. A reload or a closed tab is the end of them.
// The unpacked file is line for line what serve.py would have written, so tools/flightlog.py reads it like any other.
//
// Each piece (5 seconds) is packed as it comes, as a gzip of its own; several of those one after the other are a gzip file as well. So little is held (a run of 40 waves is 3.5 MB
// instead of 13), and nothing is left to do at the button: Safari opens the share sheet only right after a touch.
'use strict';

const REC = {
  MOST: 16e6, PLAIN: 32e6, // bytes held at most: packed, and in a browser that cannot pack. 16 MB are four to five full runs, and a file of that size still goes into a mail
  on: false, plain: typeof CompressionStream !== 'function', list: [], top: null, run: 0, bytes: 0, steps: 0, head: null, lost: null, // on: set in index.html. list: the pieces. top: stands before them once the first piece is gone: the header, and what is missing
  busy: false, said: null, armed: false, late: 0, // said: a word after the button was used, and until when. armed: a press on the button of a last screen that waits for its click

  // ----- the pieces -----
  add(out) { // what would have been posted
    if (out.header) this.head = { session: out.session, seq: out.seq, header: out.header };
    const p = this.pack(out); Object.assign(p, { run: this.run, wave: out.wave, steps: out.n }); this.list.push(p); this.steps += p.steps; this.bytes += p.size; this.trim();
  },
  line(o) { // as Python's json.dumps writes it: nothing but plain ASCII. An address in the text of an error could say where somebody keeps the game: only the name of the file stays
    return JSON.stringify(o).replace(/\bfile:[^"\\]*\//g, '').replace(/\b(?:https?|file|blob|[\w-]+-extension):[^\s"\\]*/g, m => { const i = m.lastIndexOf('/'); return i > m.indexOf('//') + 1 ? m.slice(i + 1) : '(address)'; })
      .replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n';
  },
  pack(o) { // { data, size, done, wait }. data is text until it is packed
    const text = this.line(o), p = { data: text, size: text.length, done: this.plain, wait: null }; if (!this.plain) this.press(p); return p;
  },
  press(p) {
    p.wait = this.gzip(p.data).then(z => { p.data = z; p.done = true; if (!p.gone) this.bytes += z.length - p.size; p.size = z.length; this.trim(); this.show(); }, () => { p.wait = null; }); // not packed: it stays text and is tried again at the button
  },
  async gzip(text) {
    const s = new CompressionStream('gzip'), w = s.writable.getWriter(), r = s.readable.getReader(), parts = []; let n = 0; w.write(new TextEncoder().encode(text)).catch(() => {}); w.close().catch(() => {});
    for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; }
    const all = new Uint8Array(n); n = 0; for (const v of parts) { all.set(v, n); n += v.length; } return all;
  },
  trim() { // over the limit: the oldest wave goes, whole. If the wave being flown is all there is, its oldest pieces
    const most = this.plain ? this.PLAIN : this.MOST; let cut = false; const wave = p => p.run + ':' + p.wave;
    while (this.bytes > most && this.list.length > 1 && this.list[0].done) {
      const first = wave(this.list[0]), n = this.list.findIndex(p => wave(p) !== first), old = this.list.splice(0, n > 0 ? n : 1), L = this.lost = this.lost || { pieces: 0, steps: 0, waves: [] }, l = L.waves[L.waves.length - 1]; cut = true;
      for (const p of old) { p.gone = true; this.bytes -= p.size; this.steps -= p.steps; L.pieces++; L.steps += p.steps; } if (!l || l[0] !== old[0].run || l[1] !== old[0].wave) L.waves.push([old[0].run, old[0].wave]);
    }
    if (cut) { this.top = this.pack(Object.assign({}, this.head, { lost: this.lost })); this.top.gone = true; } // small, and not counted
  },

  // ----- the file -----
  all() { return (this.top ? [this.top] : []).concat(this.list); },
  name() { const t = new Date().toISOString(); return 'thrust-' + t.slice(0, 10).replace(/-/g, '') + '-' + t.slice(11, 16).replace(':', '') + '-' + LOG.session.split('-')[1] + '.jsonl' + (this.plain ? '' : '.gz'); }, // world time, as in the recording: the hour of the place would say more or less where that is
  save() { // the button. It never clears the recording and never ends the run
    if (this.busy) return; flushLog(); if (!this.list.length) return; const go = () => { const n = this.name(); this.hand(new File(this.all().map(p => p.data), n, { type: this.plain ? 'application/x-ndjson' : 'application/gzip' })); };
    try { if (this.all().every(p => p.done)) { go(); return; } } catch (e) { this.say('failed'); return; } // nothing may come between the touch and the share sheet
    this.busy = true; this.say('busy'); for (const p of this.all()) if (!p.done && !p.wait) this.press(p);
    Promise.all(this.all().map(p => p.wait)).then(() => { if (!this.all().every(p => p.done)) throw new Error('not packed'); this.busy = false; go(); }).catch(() => { this.busy = false; this.say('failed'); });
  },
  hand(file) { // on a tablet or a phone the share sheet, where the browser gives one for such a file. Otherwise, and always on a PC, a download
    const N = navigator; let can = false; try { can = DEVICE !== 'desktop' && !!N.share && !!N.canShare && N.canShare({ files: [file] }); } catch (e) {}
    if (!can) { this.load(file); return; }
    this.say(''); let p; try { p = N.share({ files: [file] }); } catch (e) { this.load(file); return; }
    p.then(() => this.say('handed'), e => { if (e && e.name === 'AbortError') this.say(''); else this.load(file); }); // put away by the player: as if nothing had been. Refused by the browser: a download after all
  },
  load(file) {
    const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 300000); this.say('saved'); // Safari asks first and reads the file only then
  },
  say(what) { this.said = what ? { what, until: performance.now() + 8000 } : null; this.show(); if (what && !this.busy) setTimeout(() => this.show(), 8100); },

  // ----- what the player reads -----
  any() { return this.on && this.list.length > 0; },
  much() { const b = this.bytes, k = Math.max(1, Math.round(b / 1e3)), m = Math.max(1, Math.round(this.steps / STEPS_PER_SECOND / 60)); return tr('rec.much', { min: m, size: k < 100 ? tr('rec.kb', { n: k }) : tr('rec.mb', { n: (b / 1e6).toFixed(1).replace('.', LANG.point) }) }); },
  word() { const s = this.said; if (!s || (!this.busy && performance.now() > s.until)) return this.much(); return tr({ busy: 'rec.busy', saved: 'rec.saved', handed: 'rec.handed', failed: 'rec.failed' }[s.what]); },
  show() { // the row in the pause menu
    const row = document.getElementById('mRec'), note = document.getElementById('mRecNote'), any = this.any(); row.style.display = any ? '' : 'none'; note.style.display = any ? '' : 'none'; if (!any) return;
    document.getElementById('mRecV').textContent = this.word(); note.textContent = tr('rec.what') + (this.lost ? ' ' + tr('rec.lost') : '');
  },

  // ----- the button on the last screens, a won run and a lost one. It is drawn on the canvas: while the cursor is locked in the game nothing of the page can be clicked -----
  up() { return this.any() && PEEK.up() && game.timer <= 0; },
  place() { // where the button stands, and the line about it. Under "fly again"; where the screen is too low for that, in the two lower corners
    const pc = !touchUI, side = W / 2 - (pc ? 222 : 150) - safeL - 14, low = H < 720 && !SMALL.tall && side >= 150, h = SMALL.on ? 40 : 44, m = SMALL.on ? 10 : 18;
    if (low) { const w = Math.min(220, side); return { low, x: safeL + 14, y: H - safeB - m - h, w, h, nx: W - safeR - 14, ny: H - safeB - m, nw: Math.min(300, side), z: SMALL.on ? 10.5 : 12 }; }
    return { low, x: W / 2 - 140, y: 0, w: 280, h, nx: W / 2, ny: H - safeB - m, nw: Math.min(640, W - 40), z: SMALL.on ? 11.5 : 13 };
  },
  fold(text, room) { const l = ['']; for (const w of text.split(' ')) { const t = l[l.length - 1] ? l[l.length - 1] + ' ' + w : w; if (l[l.length - 1] && ctx.measureText(t).width > room) l.push(w); else l[l.length - 1] = t; } return l; }, // wrapLines leaves a quarter of the room free, and here every line counts
  lay(font) { // font(size): the look that draws it sets its letters, so that the line about the file can be broken
    const b = this.place(); font(b.z); const l = this.fold(tr(SMALL.on && (b.low || H < 720) ? 'rec.what.short' : 'rec.what'), b.nw), lh = Math.round(b.z * 1.3); if (!b.low) b.y = b.ny - l.length * lh - 8 - b.h; this.box = b; return { b, l, lh, head: tr('rec.export'), word: this.word(), lit: this.hot() || this.armed };
  },
  box: null, off() { this.box = null; this.armed = false; },
  at(x, y, more) { const b = this.box; return !!b && this.up() && x > b.x - more && x < b.x + b.w + more && y > b.y - more && y < b.y + b.h + more; },
  hot() { const M = PEEK.mouse(); return !touchUI && M.over && this.at(M.x, M.y, 0); },
  touch(e, now) { // a press on the game. true: it was meant for the button, and nothing else may come of it. now: a second button of the mouse, of which the browser reports no more than this
    const [x, y] = CTL.at(e); if (!this.at(x, y, e.pointerType === 'mouse' ? 2 : 12)) return false; if (now) this.save(); else this.armed = true; return true;
  },
  fire(e) { clearTimeout(this.late); if (!this.armed) return; this.armed = false; const [x, y] = CTL.at(e); if (this.at(x, y, 20)) this.save(); },
  listen() { // it acts on the click, which every browser counts as a touch of the player, and Safari surely. Should none follow the finger that lifts, a moment later without it
    canvas.addEventListener('click', e => this.fire(e)); canvas.addEventListener('pointercancel', () => { this.armed = false; });
    canvas.addEventListener('pointerup', e => { if (this.armed) { clearTimeout(this.late); const at = { pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY }; this.late = setTimeout(() => this.fire(at), 350); } });
    document.getElementById('mRec').addEventListener('click', e => { document.getElementById('mRec').blur(); this.save(); });
  },
  draw() { // after a last screen
    if (!this.up()) { this.off(); return; } if (skin('file')) return;
    const { b, l, lh, head, word, lit } = this.lay(z => { ctx.font = z + 'px ' + FONT; });
    ctx.fillStyle = 'rgba(20,26,36,0.96)'; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.lineWidth = lit ? 3 : 1.5; ctx.strokeStyle = lit ? '#ffb454' : '#364355'; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8eef6'; ctx.font = '600 14px ' + FONT; fitType(head, b.w - 16); ctx.fillText(head, b.x + b.w / 2, b.y + b.h / 2 - 8); ctx.fillStyle = '#ffd9a0'; ctx.font = '12px ' + FONT; fitType(word, b.w - 16); ctx.fillText(word, b.x + b.w / 2, b.y + b.h / 2 + 10);
    ctx.fillStyle = COL.dim; ctx.font = b.z + 'px ' + FONT; ctx.textAlign = b.low ? 'right' : 'center'; l.forEach((q, i) => ctx.fillText(q, b.nx, b.ny - (l.length - i - 0.5) * lh)); ctx.textAlign = 'left';
  },
};
