// The black box of the sound: what happened to it, in order, kept in memory and, when something goes wrong, in this browser's own storage. Nothing is sent anywhere.
// The pause menu can copy it as plain text ("Copy sound report"). At home the flight recording carries it too (see THRUST_SOUND.report), and tools/flightlog.py prints it.
// It holds nothing personal: times are seconds since the page was opened, the browser is named by family and version, and no address is written down.
//
// THRUST_SOUNDBOX.note(what, trouble)   one line. trouble: it is marked, and the box is saved a moment later
// THRUST_SOUNDBOX.pulse(what)           how it stands, every few seconds. In a ring of its own, so that it never pushes an event out
// THRUST_SOUNDBOX.text(head)            all of it, for reading. head: lines about how it stands now
'use strict';
(function () {
  const KEY = 'thrust.sound.box', MOST = 400, PULSES = 150, now = () => Math.round(performance.now() / 100) / 10;
  let seq = 0, sent = 0, events = [], pulses = [], before = null, saveT = 0, troubled = false; const apart = Date.now() - performance.now(); let slept = 0;
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.now) before = o.trouble || !o.before ? o.now : o.before; } catch (e) {} // the last visit, or the one before it if only that had trouble
  const clean = s => String(s).replace(/\b(?:https?|file|blob):\S+/g, '(address)').slice(0, 400);
  function where() { try { return typeof game === 'undefined' ? [0, 0] : [typeof simTime === 'number' ? Math.round(simTime) : 0, game.title ? 0 : game.wave || 0]; } catch (e) { return [0, 0]; } } // the game itself may not be there yet
  function put(list, most, what, trouble) { const [g, w] = where(); list.push({ s: ++seq, t: now(), g, w, what: clean(what), n: 1, bad: trouble ? 1 : 0 }); if (list.length > most) list.shift(); }
  function sleepy() { const d = Date.now() - performance.now() - apart - slept; if (Math.abs(d) > 2000) { slept += d; put(events, MOST, 'the time of day moved ' + Math.round(d / 1000) + ' s on without the page: the device slept', false); } }
  function note(what, trouble) {
    sleepy(); const l = events[events.length - 1], text = clean(what); if (l && l.what === text && l.s > sent) { l.n++; l.to = now(); } else put(events, MOST, text, trouble);
    if (trouble) { troubled = true; if (!saveT) saveT = setTimeout(() => { saveT = 0; save(); }, 1500); }
  }
  const all = () => events.concat(pulses).sort((a, b) => a.s - b.s), pack = () => all().map(e => [e.t, e.what, e.g, e.w, e.n, e.bad, e.to || 0]);
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ now: pack(), before, trouble: troubled })); } catch (e) { try { localStorage.setItem(KEY, JSON.stringify({ now: pack().slice(-150), trouble: troubled })); } catch (e2) {} } }
  const line = ([t, what, g, w, n, bad, to]) => (bad ? '! ' : '  ') + t.toFixed(1).padStart(7) + '  g' + g + ' w' + w + '  ' + what + (n > 1 ? '  (' + n + ' times, the last at ' + to + ')' : '');
  function browser() { // family and version, no more
    const u = navigator.userAgent, m = /(Edg|OPR|CriOS|FxiOS|Chrome|Firefox)[a-zA-Z]*\/(\d+)/.exec(u), s = /Version\/([\d.]+).*Safari/.exec(u);
    return m ? { Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome on iOS', FxiOS: 'Firefox on iOS' }[m[1]] || m[1] : s ? 'Safari' : 'unknown'; }
  const version = () => { const u = navigator.userAgent, m = /(?:Edg\w*|OPR|CriOS|FxiOS|Version)\/(\d+(?:\.\d+)?)/.exec(u) || /(?:Chrome|Firefox)\/(\d+)/.exec(u); return m ? m[1] : ''; };
  function text(head) {
    const out = ['Thrust, sound report', 'browser: ' + browser() + ' ' + version()].concat(head || [], '', 'Seconds since the page was opened, g: seconds of the game, w: wave, !: trouble', '');
    for (const e of pack()) out.push(line(e)); if (before && before.length) { out.push('', '---- an earlier visit ----', ''); for (const e of before) out.push(line(e)); }
    return out.join('\n');
  }
  window.THRUST_SOUNDBOX = { note, pulse(what) { sleepy(); put(pulses, PULSES, what, false); }, save, text, get events() { return events.slice(); },
    since() { const o = all().filter(e => e.s > sent); sent = seq; return o.map(e => [e.t, e.what, e.g, e.w, e.n, e.bad]); } }; // what the last piece of the recording did not have yet
  document.addEventListener('visibilitychange', () => { note(document.hidden ? 'the page is hidden' : 'the page is shown'); if (document.hidden) save(); });
  addEventListener('pagehide', () => { note('the page is left'); save(); }); addEventListener('pageshow', e => { if (e.persisted) note('the page comes back as it was'); });
  try { navigator.mediaDevices.addEventListener('devicechange', () => note('the audio devices changed')); } catch (e) {}
})();
