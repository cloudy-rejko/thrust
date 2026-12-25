// Thrust: the controls on a PC. Which key, mouse button or turn of the wheel does what, the ship that turns to the mouse, the page in the
// pause menu where all of that is changed, and the names of the keys for every text that speaks of them.
// Only on a desktop: CTL.on is false on tablets and phones, a mouse plugged into one or not, and there the listeners in index.html work as they always did.
//
// How it hangs together: a CODE is what was pressed, 'KeyW' or 'Mouse0' or 'WheelDown'. CTL.now.binds has up to three codes for each ACTION, and one code never has two.
// The listeners in index.html hand every key and every button of a real mouse to CTL, which writes to the same keys, queues and pauses as before. The game knows nothing of codes.
// A new action: a line in ACTIONS, its places in CTLSETS, its words ctl.act.ID in the language files, and what it does in CTL.go. The rest follows.
'use strict';

const MOUSE_TURN = 1; // how fast the ship turns to the mouse, as a multiple of the turn rate of the touch stick (480 degrees a second). 1: on a PC it is the same ship
const KIND_FIRES = true; // the key of one weapon, while that weapon waits on the rack: true, it comes to the second button and fires at once. false: the first press only brings it
const ACTIONS = { // group: which list on the page. key: held as long as it is pressed, and the name in keys[]
  thrust: { group: 'fly', key: 'up' }, left: { group: 'fly', key: 'left' }, right: { group: 'fly', key: 'right' }, fire: { group: 'fly', key: 'fire' }, blast: { group: 'fly' }, pause: { group: 'fly' }, mute: { group: 'fly' },
  arm1: { group: 'arms' }, arm2: { group: 'arms' }, cycle: { group: 'arms' }, lance: { group: 'arms', kind: true }, scatter: { group: 'arms', kind: true }, backdraft: { group: 'arms', kind: true }, sledge: { group: 'arms', kind: true },
};
const PLACES = 3; // bindings for one action
const CTLSETS = { // the ready sets. The first is the default. aim: the ship turns to the mouse. The first place of the pause is Escape, for good, and stays empty here
  mouse: { aim: true, binds: { thrust: ['KeyW', 'ArrowUp', 'Space'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], fire: ['Mouse0'], blast: ['Mouse2', 'KeyX'], pause: ['', 'KeyP'], mute: ['KeyM'],
    arm1: ['KeyQ', 'KeyC'], arm2: ['KeyE', 'KeyV'], cycle: ['WheelDown', 'WheelUp', 'KeyF'], lance: ['Mouse1', 'Digit1'], scatter: ['Digit2'], backdraft: ['Digit3'], sledge: ['Digit4'] } },
  hand: { aim: true, binds: { thrust: ['Mouse2', 'KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], fire: ['Mouse0'], blast: ['Space', 'KeyX'], pause: ['', 'KeyP'], mute: ['KeyM'],
    arm1: ['KeyQ', 'KeyC'], arm2: ['KeyE', 'KeyV'], cycle: ['WheelDown', 'WheelUp', 'KeyF'], lance: ['Mouse1', 'Digit1'], scatter: ['Digit2'], backdraft: ['Digit3'], sledge: ['Digit4'] } },
  keys: { aim: false, binds: { thrust: ['ArrowUp', 'KeyW'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], fire: ['Space'], blast: ['KeyX'], pause: ['', 'KeyP'], mute: ['KeyM'],
    arm1: ['KeyC'], arm2: ['KeyV'], cycle: ['KeyF'], lance: [], scatter: [], backdraft: [], sledge: [] } }, // what tablets have too, and what the PC had before there was a mouse
};
const CTL_KEY = 'thrust.controls';
// Keys of the menus: they choose a card, start, try again and fly on whatever they do in flight, so no binding can lead into a dead end. Escape always pauses and is never bound.
const MENUKEYS = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, KeyA: 1, KeyD: 1, KeyW: 1, KeyS: 1, Space: 1, Enter: 1 };
const NOKEY = /^(Escape|Delete|Backspace|Control\w+|Alt\w+|Meta\w+|OS\w+|F\d+|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Unidentified|)$/; // the browser or this page needs them
const BUTTON = [1, 4, 2, 8, 16]; // where button 0 to 4 is in the buttons of an event
const ISCODE = /^(Mouse[0-4]|Wheel(Up|Down)|[A-Z][A-Za-z]*\d{0,2})$/;

const CTL = {
  on: false, now: null, map: {}, down: new Set(), spent: new Set(), // map: code -> action. down: codes held for an action. spent: keys that have just served a menu, and do nothing more until they are let go
  mouse: { x: 0, y: 0, seen: false, holds: false, keyed: false, far: 0, at: 0, frozen: null, mask: 0, over: true, moved: false, wheel: 0, wheelAt: 0, wheelUp: -999, stick: 0 }, // holds: the mouse has the heading. keyed: a turn key took it, and only a movement brings it back. frozen: the heading it had when it left the window
  open: false, catching: null, eaten: false, grab: false, since: 0, past: [], layout: null, told: -1, rev: 0, news: null, hadLock: false, back: false, freed: -9999, // freed: when the browser last took the lock away

  start() { // called once by index.html
    this.on = DEVICE === 'desktop' && !SHOW; this.now = this.set('mouse'); if (!this.on) this.now = this.set('keys'); else this.load(); this.index();
    trKeys = () => this.words(); if (!this.on) return;
    document.body.classList.add('pc'); this.listen(); this.build();
    const kb = navigator.keyboard; if (kb && kb.getLayoutMap) kb.getLayoutMap().then(m => { this.layout = m; this.fill(); }, () => {}); // what is printed on the keys: on a Czech keyboard Y and Z have changed places
  },

  // ---------- the bindings ----------
  set(id) { const S = CTLSETS[id], b = {}; for (const a in ACTIONS) b[a] = Array.from({ length: PLACES }, (_, i) => S.binds[a][i] || ''); return { v: 1, set: id, aim: S.aim, lock: true, binds: b }; }, // lock: the cursor stays in the game, see "the lock" below
  same() { const S = this.set(this.now.set); return S.aim === this.now.aim && Object.keys(ACTIONS).every(a => S.binds[a].join() === this.now.binds[a].join()); }, // untouched since the set was chosen
  index() { this.map = {}; for (const a in ACTIONS) for (const c of this.now.binds[a]) if (c) this.map[c] = a; this.rev++; },
  fits(a, c) { return !NOKEY.test(c) && ISCODE.test(c) && !(ACTIONS[a].key && c.startsWith('Wheel')); }, // a wheel cannot be held
  read(text) { // a saved value, or null if there is anything wrong with it
    let o; try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || o.v !== 1 || !Object.prototype.hasOwnProperty.call(CTLSETS, o.set) || typeof o.aim !== 'boolean' || !o.binds || typeof o.binds !== 'object') return null;
    const was = new Set(), n = this.set(o.set), miss = []; n.aim = o.aim; n.lock = o.lock !== false;
    for (const a in ACTIONS) { const l = o.binds[a]; if (l === undefined) { miss.push(a); continue; } if (!Array.isArray(l) || l.length !== PLACES || (a === 'pause' && l[0])) return null;
      for (const c of l) { if (typeof c !== 'string' || (c && (!this.fits(a, c) || was.has(c)))) return null; if (c) was.add(c); } n.binds[a] = l.slice(); }
    for (const a of miss) n.binds[a] = n.binds[a].map(c => was.has(c) ? '' : c); // an action that is newer than what was saved gets its usual places, as far as they are free
    return n;
  },
  load() { let t = null; try { t = localStorage.getItem(CTL_KEY); } catch (e) {} if (t) this.now = this.read(t) || this.set('mouse'); },
  change(f) { // every change goes through here: it can be taken back, it is saved, the page and the recording hear of it
    const was = JSON.stringify(this.now); f(); if (JSON.stringify(this.now) === was) { this.fill(); return; }
    this.past.push(was); if (this.past.length > 50) this.past.shift(); this.keep();
  },
  keep() { this.release(); this.index(); try { localStorage.setItem(CTL_KEY, JSON.stringify(this.now)); } catch (e) {} this.fill(); syncMenu(); },
  bind(a, i, c) { // returns the action that lost this code, or ''
    let from = ''; this.change(() => { for (const b in ACTIONS) { const k = this.now.binds[b].indexOf(c); if (k >= 0) { if (b === a && k === i) return; this.now.binds[b][k] = ''; if (b !== a) from = b; } } this.now.binds[a][i] = c; }); return from;
  },
  first(a) { return this.now.binds[a].find(Boolean) || ''; },

  // ---------- the names of keys and buttons ----------
  name(c) { // short, as it is printed on the key
    if (!c) return '\u2013'; if (trHas('key.' + c)) return tr('key.' + c);
    const arrow = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193' }[c]; if (arrow) return arrow;
    let m = /^Digit(\d)$/.exec(c); if (m) return m[1]; const own = this.layout && this.layout.get(c); if (own && own.trim()) return own.toUpperCase();
    m = /^Key([A-Z])$/.exec(c); if (m) return m[1];
    const pad = { NumpadAdd: '+', NumpadSubtract: '\u2212', NumpadMultiply: '\u00d7', NumpadDivide: '/', NumpadDecimal: '.' }[c]; if (pad) return 'Num ' + pad; if ((m = /^Numpad(\w+)$/.exec(c))) return 'Num ' + m[1];
    return { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\' }[c] || c.replace(/([a-z])([A-Z])/g, '$1 $2');
  },
  sign(i) { return this.first(i ? 'arm2' : 'arm1') || (slotOf(i).n > 0 ? this.first(slotOf(i).type) : ''); }, // the code shown beside a weapon in the hud
  words() { const n = a => this.name(this.first(a)); return { keyArm1: n('arm1'), keyArm2: n('arm2'), keyCycle: n('cycle'), keyLance: this.name(this.first('lance') || this.first('arm1')) }; }, // for {keyArm1} and the like in any text, see tr()
  help(gap) { // the line that says which key does what: only what has one
    const l = [], put = (a, id) => { const k = this.first(a); if (k) l.push(tr('ctl.help.' + (id || a), { key: this.name(k) })); }, L = this.first('left'), R = this.first('right');
    if (this.now.aim) l.push(tr('ctl.help.mouse')); else if (L || R) l.push(tr('ctl.help.turn', { key: [L, R].filter(Boolean).map(c => this.name(c)).join(' / ') }));
    put('thrust'); put('fire'); put('blast'); put(this.first('lance') ? 'lance' : 'arm1', 'lance'); put('arm2'); put('cycle'); l.push(tr('ctl.help.pause', { key: [this.first('pause'), 'Escape'].filter(Boolean).map(c => this.name(c)).join(' / ') })); put('mute');
    return l.map(t => t.replace(/ /g, '\u00a0')).join(gap); // a key and what it does are never on two lines
  },
  way() { return touchUI ? '.touch' : this.on && this.now.aim ? '.mouse' : '.keys'; }, // which of the three wordings of "go on" fits: over.go.touch, over.go.mouse, over.go.keys

  // ---------- in flight ----------
  menu() { return game.title || game.state === 'pick' || game.state === 'won' || game.state === 'dead'; },
  flying() { return this.on && this.now.aim && !touchUI && !paused && !this.menu() && !BOT.on && !SHOW; }, // the mouse aims now, and our own mark stands for the cursor
  press(c, again) { // a code does what it is bound to. again: a key that repeats
    const a = this.map[c], k = a && ACTIONS[a].key; if (!a) return;
    if (k) { this.down.add(c); keys[k] = true; if (a === 'left' || a === 'right') { this.mouse.holds = false; this.mouse.keyed = true; this.mouse.far = 0; } } // whoever spoke last holds the heading
    else if (!again) this.go(a);
  },
  shoot(c) { const M = this.mouse; if (this.now.aim && !M.keyed) { M.holds = true; M.frozen = null; } this.press(c); }, // a button of the mouse. After a pause or a card it takes the heading too: whoever clicks at a rock wants the nose there
  lift(c) { if (!this.down.delete(c)) return; const a = this.map[c], k = a && ACTIONS[a].key; if (k) keys[k] = [...this.down].some(q => this.map[q] === a); }, // two keys for one thing: it goes on until both are up
  go(a) { // everything that happens once a press
    if (a === 'pause') setPaused(!paused); else if (a === 'mute') SOUND.setMuted(!SOUND.muted);
    else if (paused || this.menu()) return;
    else if (a === 'blast') specialQueued = true; else if (a === 'arm1') altQueued = true; else if (a === 'arm2') alt2Queued = true;
    else if (a === 'cycle') { if (game.state === 'play') cycleQueued = true; } else if (ACTIONS[a].kind) kindQueued = a;
  },
  release() { this.down.clear(); keys.left = keys.right = keys.up = keys.fire = false; this.mouse.holds = false; this.mouse.far = 0; this.mouse.frozen = null; }, // on a pause, when the window loses the focus and when a binding changes. The nose stays where it is until the mouse moves
  blur() { this.release(); this.spent.clear(); this.eaten = false; this.mouse.mask = 0; if (this.catching) this.stop(); if (this.now.aim && !paused && !this.menu() && !BOT.on && !BENCH_N && rocksReady) setPaused(true, true); }, // a click beside the window, or another program: the ship waits

  key(e) { // every keydown
    const c = e.code, a = this.map[c]; if (e.repeat && this.eaten === c) { e.preventDefault(); return; } if (this.catching) { this.caught(e); return; } // the key that has just been bound is still down
    if (c === 'Escape') { if (e.repeat || performance.now() - this.freed < 400) return; if (paused && this.open) this.show(false); else setPaused(!paused); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return; // those belong to the browser
    const tool = () => { if (c === 'KeyT') { if (DEV) togglePanel(); } else if (c === 'KeyB' && !e.repeat) { if (DEV) cycleBot(); } };
    if (paused && !autoPaused) { // the menu is up. Space, Enter and the arrows belong to its buttons and sliders
      const el = document.activeElement; if (MENUKEYS[c] && el && el !== document.body) { this.spent.add(c); return; } if (e.repeat || this.open) return;
      if (a === 'pause' || a === 'mute') { e.preventDefault(); this.go(a); if (!paused) this.spent.add(c); } else if (c === 'KeyL') nextLang(); else tool(); return;
    }
    if (this.menu() && MENUKEYS[c]) {
      e.preventDefault(); if (autoPaused) setPaused(false); if (e.repeat) return; const ok = c === 'Space' || c === 'Enter', up = c === 'KeyW' || c === 'ArrowUp'; let used = true;
      if (game.title) { setBot('off'); startRun(); } else if (game.state === 'pick') { used = !up; if (c === 'ArrowDown' || c === 'KeyS') game.pick.sel = 3; else if (used) pickKey(ok ? 'Space' : c); }
      else { if (BOT.on) setBot('off'); used = ok && game.timer <= 0; if (used) { if (game.state === 'won') continueRun(); else retryWave(); } }
      if (used) this.spent.add(c); else if (a && ACTIONS[a].key) this.press(c); return; // a key that meant nothing to the menu is already held for the flight that follows
    }
    if (!a) { tool(); return; } e.preventDefault(); if (this.spent.has(c)) return;
    if (a === 'pause' || a === 'mute') { if (!e.repeat) this.go(a); return; }
    if (this.menu()) { if (!game.title && ACTIONS[a].key) this.press(c, e.repeat); return; } if (BOT.on && ACTIONS[a].key) setBot('off'); if (autoPaused) setPaused(false); this.press(c, e.repeat);
  },
  keyUp(e) { const c = e.code; this.spent.delete(c); this.lift(c); if (this.catching || this.eaten === c) { if (this.eaten === c) this.eaten = false; e.preventDefault(); return; } if (this.map[c] && !paused) e.preventDefault(); },

  // ---------- the mouse ----------
  pointerDown(e) { // on the game itself. true: done with. false: index.html goes on as it always did, for a finger, for the menus, and for a click that means nothing while the mouse does not aim
    if (!this.on) return false; const M = this.mouse; if (e.pointerType !== 'mouse') { M.holds = false; M.far = 0; return false; } const c = 'Mouse' + e.button, a = this.map[c]; this.place(e); this.mouse.mask = e.buttons;
    if (this.always(a, e.button === 0)) return true; if (!this.now.aim && (this.menu() || !a)) { M.stick = this.menu() ? 0 : BUTTON[e.button]; return false; } if (this.now.aim) touchUI = false; if (paused && !autoPaused) return true;
    if (this.menu() || BOT.on) { if (e.button !== 0) return true; const pk = game.pick; if (game.state === 'pick' && pk && pk.hover) this.hover(); return false; } // over a card that is lit one click takes it
    LOG.ptr = 'mouse'; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} // so that we hear of it when the button comes up outside the window
    this.wake(c, a); return true;
  },
  wake(c, a) { if (autoPaused) { setPaused(false); if (!a || !ACTIONS[a].key) return; } this.shoot(c); }, // the click that wakes the game spends no Blast and no Lance
  always(a, main) { if ((a !== 'pause' && a !== 'mute') || (main && this.menu())) return false; this.go(a); return true; }, // pause and sound work everywhere, but the left button first of all serves the menus
  chord(e) { // a second button while one is down: the browser reports it as a movement, and so does the release of either
    const c = 'Mouse' + e.button, a = this.map[c]; if (this.always(a, e.button === 0) || (paused && !autoPaused) || (e.button === 0 && !autoPaused && (PEEK.press(e) || REC.touch(e, true)))) return; // PEEK: the sign of a card on a last screen. REC: the button there that exports the recording
    if (!this.menu() && !BOT.on) { if (a) this.wake(c, a); else if (!this.now.aim && !stick) { stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; this.mouse.stick = BUTTON[e.button]; } return; }
    if (e.button !== 0) return; if (autoPaused) setPaused(false); if (BOT.on) setBot('off'); if (game.title) startRun(); else if (game.state === 'dead') { if (game.timer <= 0) retryWave(); } else if (game.state === 'won') continueRun(); else if (game.pick) { this.hover(); const i = pickAt(this.mouse.x, this.mouse.y); if (i >= 0) choosePick(i); }
  },
  pointerMove(e) {
    if (e.pointerType !== 'mouse') return; const M = this.mouse, far = this.locked() ? Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) : Math.abs(e.clientX - M.x) + Math.abs(e.clientY - M.y), first = !M.seen; this.place(e); M.over = e.target === canvas;
    if (far && !first) { M.moved = true; if (e.timeStamp - M.at > 300) M.far = 0; M.far = keys.left || keys.right ? 0 : M.far + far; M.at = e.timeStamp; }
    if (this.now.aim && M.far >= 4) { if (touchUI && !paused) touchUI = false; if (this.flying()) { M.holds = true; M.keyed = false; } } // a nudge of the table does not take the heading from the turn keys
    if (M.holds) M.frozen = null; if (this.now.aim && game.state === 'pick' && game.pick && far && !paused && M.over) { game.pick.hover = true; this.hover(); }
    if (e.button >= 0 && (e.buttons & BUTTON[e.button]) && !this.catching && e.target === canvas) this.chord(e);
    this.lost(e.buttons, e.timeStamp);
  },
  lost(mask, t) { if (this.mouse.mask & 4 && !(mask & 4)) this.mouse.wheelUp = t; this.mouse.mask = mask; if (this.mouse.stick && !(mask & this.mouse.stick)) { this.mouse.stick = 0; if (!touchUI) stick = null; } for (const c of [...this.down]) if (c.startsWith('Mouse') && !(mask & BUTTON[+c[5]])) this.lift(c); }, // whatever is no longer pressed is let go, even if nobody told us at the time
  place(e) { const M = this.mouse; if (this.locked()) { M.x = clamp(M.x + (e.movementX || 0), 0, W); M.y = clamp(M.y + (e.movementY || 0), 0, H); } else { M.x = e.clientX; M.y = e.clientY; } M.seen = true; }, // locked: the browser only says how far the mouse went, and the cursor is ours to move
  at(e) { return e.pointerType === 'mouse' && this.locked() ? [this.mouse.x, this.mouse.y] : [e.clientX, e.clientY]; }, // where a click is, for index.html
  // ---------- the lock: while the mouse aims and the game is not paused, the cursor cannot leave the game ----------
  // Not on the card screen: there the cursor is the system's own and free, as the owner asked. The lock comes back by itself when the next wave begins.
  // The browser gives the lock only on a click or a key, and takes it away on Escape, which it keeps to itself: losing the lock is therefore the pause.
  locked() { return document.pointerLockElement === canvas; },
  wantLock() { return this.on && this.now.aim && this.now.lock !== false && !touchUI && !paused && !game.title && game.state !== 'pick' && !BOT.on && !SHOW && this.mouse.seen && document.hasFocus(); },
  relock() { if (!this.wantLock() || this.locked() || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }, // refused without a click or a key: the next one asks again
  lockChange() { const has = this.locked(); if (!has && this.hadLock && this.wantLock()) { this.freed = performance.now(); setPaused(true); } this.hadLock = has; },
  hover() { const pk = game.pick, i = pk ? pickAt(this.mouse.x, this.mouse.y) : -1; if (i >= 0 && pk.chosen < 0 && pk.t >= 0.7) { pk.sel = i; pk.armed = true; } },
  wheel(e) { // one notch is one press, on a wheel that clicks and on one that glides
    const dy = e.deltaY || (e.shiftKey ? e.deltaX : 0), c = dy > 0 ? 'WheelDown' : 'WheelUp', M = this.mouse; if (e.ctrlKey || !dy || (!this.catching && (!this.map[c] || e.target !== canvas))) return; e.preventDefault(); // with Shift down the browser turns it sideways
    if (M.mask & 4 || e.timeStamp - M.wheelUp < 200) return; // pressing a wheel often turns it by a notch as well
    const d = dy * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), t = e.timeStamp, raw = Math.abs(e.wheelDeltaY || e.wheelDeltaX || 0); if (raw >= 120 && raw % 120 === 0) { M.wheel = 0; this.notch(c); return; } // 120: a whole notch, however far the page would scroll for it
    if (t - M.wheelAt < 120) return; if (t - M.wheelSeen > 250 || M.wheel * d < 0) M.wheel = 0; M.wheelSeen = t; M.wheel += d; if (Math.abs(M.wheel) < 50) return;
    M.wheel = 0; M.wheelAt = t; this.notch(c);
  },
  notch(c) { if (this.catching) this.take(c); else if (!this.always(this.map[c]) && !paused && !this.menu() && !BOT.on) this.press(c); },
  offset() { const s = viewBase() * cam.zoom; return [this.mouse.x - (W / 2 - cam.ox * s), this.mouse.y - (H / 2 - cam.oy * s), s]; }, // from the ship to the cursor, in points of the screen. The camera leads the ship, so the ship is not in the middle
  heading() { // where the mouse wants the nose, or null: too close to the ship to say
    if (this.mouse.frozen !== null) return this.mouse.frozen; const [x, y, s] = this.offset(); return Math.hypot(x, y) < Math.max(12, SHIP_R * s) ? null : Math.atan2(y, x);
  },
  steer(dt) { // once a step, for index.html: turns the ship as the stick does, and stops dead on the heading. Returns what the recording keeps, or null when the mouse has no say
    const M = this.mouse; if (M.moved) { M.moved = false; if (this.flying()) idleSteps = 0; } if (!M.holds || !this.flying()) return null;
    const to = this.heading(), max = rad(P.touchTurn * MOUSE_TURN) * dt; if (to !== null) ship.a += clamp(wrapAngle(to - ship.a), -max, max); const [x, y] = this.offset(); return [Math.round(x), Math.round(y)];
  },
  frame() { // after every drawing: the cursor of the system, or our mark in its place
    if (!this.on) return; const M = this.mouse, fly = this.flying(), look = fly ? 'none' : this.now.aim && !touchUI && !paused && game.state === 'pick' && pickAt(M.x, M.y) >= 0 ? 'pointer' : REC.hot() ? 'pointer' : ''; if (this.look !== look) canvas.style.cursor = this.look = look;
    if (this.locked() && !this.wantLock()) { this.back = game.state === 'pick'; try { document.exitPointerLock(); } catch (e) {} }
    else if (this.back && game.state !== 'pick') { this.back = false; this.relock(); } // after the cards: a lock that we gave up ourselves may be asked for again without a click
    if (this.menu()) M.holds = false; if (!fly && this.locked() && !paused && M.seen) { const o = { holds: true, there: true, hot: false, a: -Math.PI / 2 }; if (!skin('sight', M.x, M.y, o)) this.mark(M.x, M.y, o); return; } // on the card screen and the end screens the mark is the cursor
    if (!fly || !M.seen || !M.over || M.x < 0 || M.y < 0 || M.x > W || M.y > H) return;
    const to = this.heading(), o = { holds: M.holds, there: to === null || Math.abs(wrapAngle(to - ship.a)) < 0.05, hot: beam.on, a: to === null ? ship.a : to }; if (!skin('sight', M.x, M.y, o)) this.mark(M.x, M.y, o);
  },
  mark(x, y, o) { // the plain aiming mark: four strokes and a dot
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.globalAlpha = o.holds ? 1 : 0.5; const r = o.there ? 7 : 10;
    for (const [w, c] of [[5, 'rgba(0,0,0,0.75)'], [2, o.hot ? '#fff1c9' : COL.hull]]) { ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < 4; i++) { const p = Math.cos(i * Math.PI / 2), q = Math.sin(i * Math.PI / 2); ctx.moveTo(p * r, q * r); ctx.lineTo(p * (r + 6), q * (r + 6)); } ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, w / 2 + 0.4, 0, 6.2832); ctx.fill(); }
    ctx.restore();
  },

  listen() {
    addEventListener('pointermove', e => this.pointerMove(e)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType === 'mouse') this.lost(n === 'pointerup' ? e.buttons : 0, e.timeStamp); });
    addEventListener('wheel', e => this.wheel(e), { passive: false });
    document.addEventListener('pointerlockchange', () => this.lockChange()); for (const n of ['pointerdown', 'click', 'keydown']) addEventListener(n, () => setTimeout(() => this.relock(), 0), true); // after whatever the click or the key did
    document.documentElement.addEventListener('mouseleave', () => { const M = this.mouse; if (M.holds && this.flying()) M.frozen = this.heading(); }); // out of the window: the ship still finishes its turn, and then keeps it
    // what the browser does by itself with a mouse: its menu on the right button, scrolling on the middle one, back and forward on the side ones, dragging
    const mine = e => this.now.aim || this.catching || this.grab || this.map['Mouse' + e.button];
    for (const n of ['mousedown', 'mouseup', 'auxclick']) addEventListener(n, e => { if (e.button >= 3 || (n === 'mousedown' && (e.target === canvas || e.button === 1) && mine(e))) e.preventDefault(); }, true);
    addEventListener('contextmenu', e => { if (e.target.id !== 'mSndText') e.preventDefault(); }); addEventListener('dragstart', e => e.preventDefault());
    addEventListener('pointerdown', e => { this.eaten = this.grab = false; if (!this.catching || e.pointerType !== 'mouse') return; const el = e.target.closest && e.target.closest('button'); // while a place waits for its key
      this.mouse.mask = e.buttons; if (e.button === 0 && !(el && el === this.catching.el)) { this.stop(); return; } e.stopPropagation(); this.grab = true; this.eaten = e.button === 0 ? 'click' : false; if (e.button === 0 && performance.now() - this.since < 400) return; /* the second half of a double click */ this.take('Mouse' + e.button); }, true);
    addEventListener('click', e => { if (this.eaten === 'click') { this.eaten = false; e.preventDefault(); e.stopPropagation(); } }, true); // the click that belongs to the press just taken
  },

  // ---------- the page in the pause menu ----------
  build() {
    const el = (tag, cls, words, to) => { const n = document.createElement(tag); if (cls) n.className = cls; if (words) n.setAttribute('data-tr', words); if (to) to.append(n); return n; }, box = document.getElementById('mCtl'), after = f => e => { f(); if (e.detail) e.currentTarget.blur(); }; // detail: a real click, and no longer a key on the button
    const sets = el('div', 'csets', '', box); this.setEl = {}; for (const id in CTLSETS) { const b = this.setEl[id] = el('button', '', 'ctl.set.' + id, sets); b.addEventListener('click', after(() => { this.change(() => { this.now = this.set(id); }); this.say(() => tr('ctl.set.' + id + '.note')); })); } this.ownEl = el('span', 'on', 'ctl.set.own', sets);
    const lab = el('label', 'chk', '', box); this.aimEl = el('input', '', '', lab); this.aimEl.type = 'checkbox'; el('span', '', 'ctl.aim', lab); this.aimEl.addEventListener('change', () => { this.change(() => { this.now.aim = this.aimEl.checked; }); this.say(null); });
    const lab2 = el('label', 'chk', '', box); this.lockEl = el('input', '', '', lab2); this.lockEl.type = 'checkbox'; el('span', '', 'ctl.lock', lab2); this.lockEl.addEventListener('change', () => { this.change(() => { this.now.lock = this.lockEl.checked; }); this.say(null); });
    const cols = el('div', 'ccols', '', box); this.rows = {}; this.cells = [];
    for (const g of ['fly', 'arms']) { const col = el('div', 'ccol', '', cols); el('h2', '', 'ctl.group.' + g, col);
      for (const a in ACTIONS) if (ACTIONS[a].group === g) { const r = this.rows[a] = el('div', 'crow', '', col), name = el('span', 'cname', '', r); if (ACTIONS[a].kind) { const c = el('canvas', '', '', name); c.width = c.height = 36; this.icon(c, a); name.style.color = PICK[a].col; } el('span', '', 'ctl.act.' + a, name);
        for (let i = 0; i < PLACES; i++) { const w = el('div', 'cplace', '', r), b = el('button', 'ckey', '', w), x = el('button', 'cx', '', w), t = { a, i, el: b, x }; x.textContent = '\u00d7'; x.tabIndex = -1; if (a === 'pause' && !i) { b.textContent = this.name('Escape'); b.classList.add('fixed'); b.disabled = true; b.setAttribute('data-tr', 'key.Escape'); x.remove(); continue; } this.cells.push(t);
          b.addEventListener('click', () => { this.wait(t); }); x.addEventListener('click', () => this.clear(t)); } } }
    this.sayEl = el('div', 'csay', '', box); this.sayEl.setAttribute('role', 'status');
    const foot = el('div', 'cfoot', '', box); this.undoEl = el('button', '', 'ctl.undo', foot); this.undoEl.addEventListener('click', after(() => this.undo())); this.resetEl = el('button', '', 'ctl.reset', foot); this.resetEl.addEventListener('click', after(() => { this.change(() => { this.now = this.set('mouse'); }); this.say(() => tr('ctl.set.mouse.note')); }));
    const back = el('button', 'go', '', foot); back.id = 'mCtlBack'; back.setAttribute('data-tr', 'ctl.back'); back.addEventListener('click', () => this.show(false));
    document.getElementById('mCtlGo').addEventListener('click', e => { this.show(true); }); trPage(); this.fill();
  },
  icon(c, kind) { const g = c.getContext('2d'); g.scale(2, 2); const was = ctx; ctx = g; try { upIcon(kind, 9, 9, 15, PICK[kind].col); } finally { ctx = was; } },
  show(v) { this.stop(); this.open = v; menuEl.classList.toggle('ctl', v); menuEl.scrollTop = 0; if (v) { this.glow(''); this.say(null); this.fill(); } if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); syncMenu(); },
  wait(t) { this.stop(); this.catching = t; this.since = performance.now(); this.eaten = false; this.glow(''); t.el.classList.add('wait'); this.fill(); this.say(() => tr(ACTIONS[t.a].key ? 'ctl.press.held' : 'ctl.press', { what: tr('ctl.act.' + t.a) }), 'ask'); },
  stop() { const t = this.catching; this.catching = null; if (!t) return; t.el.classList.remove('wait'); this.fill(); this.say(null); },
  caught(e) { // a key while a place waits for one
    e.preventDefault(); e.stopPropagation(); if (e.repeat) return; const c = e.code; if (c === 'Escape') { this.stop(); return; }
    this.eaten = c; if (c === 'Delete' || c === 'Backspace') { this.clear(this.catching); return; } this.take(c);
  },
  take(c) { // the place gets what was pressed
    const t = this.catching; if (!this.fits(t.a, c)) { this.say(() => tr(c.startsWith('Wheel') ? 'ctl.nowheel' : 'ctl.nokey', { key: this.name(c) }), 'bad'); return; }
    this.stop(); const from = this.bind(t.a, t.i, c), bare = from && from !== 'pause' && !this.first(from); this.glow(from);
    this.say(() => tr('ctl.done', { key: this.name(c), what: tr('ctl.act.' + t.a) }) + (from ? ' ' + tr(bare ? 'ctl.taken.bare' : 'ctl.taken', { what: tr('ctl.act.' + from) }) : ''), from ? 'bad' : '');
  },
  clear(t) { const c = this.now.binds[t.a][t.i]; this.stop(); this.glow(''); if (!c) return; this.change(() => { this.now.binds[t.a][t.i] = ''; }); this.say(() => tr('ctl.cleared', { key: this.name(c), what: tr('ctl.act.' + t.a) }), this.first(t.a) ? '' : 'bad'); },
  undo() { const was = this.past.pop(); if (!was) return; this.glow(''); this.now = JSON.parse(was); this.keep(); this.say(() => tr('ctl.undone')); },
  glow(a) { for (const b in this.rows) this.rows[b].classList.toggle('lost', b === a); }, // the row that has just lost a key stays marked until the next click on a place
  say(f, cls) { this.news = f; this.sayEl.className = 'csay' + (cls ? ' ' + cls : ''); this.sayEl.textContent = f ? f() : tr('ctl.how'); },
  setName() { return tr(this.same() ? 'ctl.set.' + this.now.set : 'ctl.set.own'); },
  fill() { // puts what is bound now into the page
    if (!this.cells) return; const same = this.same(); for (const id in this.setEl) this.setEl[id].classList.toggle('on', same && id === this.now.set); this.ownEl.style.display = same ? 'none' : ''; this.aimEl.checked = this.now.aim; this.lockEl.checked = this.now.lock !== false; this.lockEl.disabled = !this.now.aim; this.undoEl.disabled = !this.past.length;
    for (const t of this.cells) { const c = this.now.binds[t.a][t.i], wait = t === this.catching; t.el.textContent = wait ? tr('ctl.wait') : c ? this.name(c) : '+'; t.el.classList.toggle('free', !c && !wait); t.el.classList.toggle('arrow', !wait && c.startsWith('Arrow')); t.x.style.visibility = c && !wait ? '' : 'hidden'; const what = tr('ctl.act.' + t.a); t.el.setAttribute('aria-label', what + ' ' + (t.i + 1) + ': ' + (c ? this.name(c) : tr('ctl.none'))); t.x.setAttribute('aria-label', tr('ctl.clear', { key: this.name(c), what })); }
    for (const a in this.rows) this.rows[a].classList.toggle('bare', !this.first(a) && a !== 'pause' && (!ACTIONS[a].kind)); this.say(this.news, this.sayEl.className.replace('csay', '').trim());
  },
  sync() { if (!this.on) return; if (!paused && this.open) { this.stop(); this.open = false; menuEl.classList.remove('ctl'); } document.getElementById('mCtlV').textContent = this.setName(); this.fill(); }, // from syncMenu

  // ---------- the recording ----------
  report() { if (!this.on) return undefined; const b = {}; for (const a in ACTIONS) b[a] = this.now.binds[a].filter(Boolean).join(' '); return { set: this.now.set, own: !this.same() || undefined, aim: this.now.aim, lock: this.now.aim ? this.now.lock !== false : undefined, binds: b }; },
  note() { if (this.on && this.told !== this.rev && !game.title) { this.told = this.rev; logEvent(Object.assign({ k: 'controls' }, this.report())); } }, // at the start and after every change
};

// A key as it stands in the hud: a letter in a box, or a small mouse with the button lit. Returns how wide it is. x, y: its left end and its middle.
function keyCap(g, c, x, y, z, col, word) { // word(text, x, y): writes a text in the letters of the skin, and returns its width when x is undefined
  const m = /^(?:Mouse(\d)|Wheel(\w+))$/.exec(c); g.save(); g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = col; g.lineWidth = 1.2;
  if (!m) { const t = CTL.name(c), w = Math.max(z, Math.ceil(word(t) + z * 0.5)); g.save(); g.fillStyle = 'rgba(10,8,7,0.7)'; g.fillRect(x, y - z / 2, w, z); g.restore(); g.strokeRect(x, y - z / 2, w, z); word(t, x + w / 2, y); g.restore(); return w; }
  const w = z * 0.74, h = z * 1.06, t = y - h / 2, r = w * 0.46, mid = x + w / 2, half = t + h * 0.42, n = m[1], body = () => { g.beginPath(); g.moveTo(x, t + r); g.arc(x + r, t + r, r, Math.PI, 1.5 * Math.PI); g.arc(x + w - r, t + r, r, 1.5 * Math.PI, 0); g.arc(x + w - r, t + h - r, r, 0, 0.5 * Math.PI); g.arc(x + r, t + h - r, r, 0.5 * Math.PI, Math.PI); g.closePath(); };
  g.save(); body(); g.fillStyle = 'rgba(10,8,7,0.7)'; g.fill(); g.clip(); g.fillStyle = col; if (n === '0') g.fillRect(x, t, w / 2 - 0.8, h * 0.42); if (n === '2') g.fillRect(mid + 0.8, t, w / 2, h * 0.42); if (n > 2) g.fillRect(x, t + h * (n === '4' ? 0.48 : 0.68), w * 0.3, h * 0.18); g.restore();
  body(); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(x, half); g.lineTo(x + w, half); g.moveTo(mid, t); g.lineTo(mid, half); g.stroke();
  if (n === '1') g.fillRect(mid - 1.8, t + h * 0.08, 3.6, h * 0.32); if (m[2]) { const a = x + w + 3, both = CTL.map.WheelUp === CTL.map.WheelDown, tri = s => { g.beginPath(); g.moveTo(a, y + 1.5 * s); g.lineTo(a + 6, y + 1.5 * s); g.lineTo(a + 3, y + 6 * s); g.fill(); }; g.fillRect(mid - 1.8, t + h * 0.08, 3.6, h * 0.32); if (both || m[2] === 'Up') tri(-1); if (both || m[2] === 'Down') tri(1); } // which way it turns
  g.restore(); return m[2] ? w + 10 : w;
}
