// Thrust: the languages. Every text a player can see is in a table, one file for each language (lang-en.js, lang-cs.js), and the game asks for it
// here by its key:   tr('hud.empty')   tr('msg.magpie', { n: 4 })
// A table is a plain list of key and text. In a text, {n} stands for a value the game puts in, wherever the language wants it in the sentence, and
// {n|engine|engines} for the word that goes with the number n: English has two forms (1, more), Czech three (1, 2 to 4, 5 and more) and, if
// needed, a fourth for fractions. A key that a language lacks, or has as '', comes out in English. How to translate: design/lang-handover.md.
// Ids (of cards, waves, enemies, weapons) are never shown and never translated: the recordings, the addresses and the tools go by them.
'use strict';

const LANGS = {};  // code -> { code, name, words, point }
const LANG_KEY = 'thrust.lang', langHooks = [];
let LANG = null;   // the one in use
// Which of the forms in {n|...} goes with a number.
const PLURALS = { en: n => n === 1 ? 0 : 1, cs: n => n % 1 ? 3 : n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2 };
// name: what the language calls itself, shown in the pause menu. point: the decimal mark. A language with an empty table is not offered.
function addLang(code, name, point, words) { LANGS[code] = { code, name, point, words }; }
const langsOffered = () => Object.keys(LANGS).filter(k => k !== 'test' && Object.values(LANGS[k].words).some(Boolean));

let trKeys = null; // gives the names of the keys as they are bound now, for {keyArm1} and the like: controls.js
function tr(key, vars) { // the text for a key, with the values put in
  const t = LANG && LANG.words[key] || LANGS.en.words[key]; if (!t) return key; if (trKeys && t.includes('{key') && !(vars && vars.key)) vars = Object.assign(trKeys(), vars);
  return vars && t.includes('{') ? t.replace(/\{(\w+)((?:\|[^{}|]*)*)\}/g, (all, k, forms) => {
    if (!(k in vars)) return all;
    if (!forms) return typeof vars[k] === 'number' ? dec(vars[k]) : vars[k];
    const f = forms.slice(1).split('|'), rule = PLURALS[LANG && LANG.words[key] ? LANG.code : 'en'] || PLURALS.en; return f[Math.min(rule(+vars[k]), f.length - 1)];
  }) : t;
}
const trHas = key => !!LANGS.en.words[key];
const trList = (key, vars) => { const l = []; for (let i = 1; trHas(key + '.' + i); i++) l.push(tr(key + '.' + i, vars)); return l; }; // key.1, key.2 and so on
const dec = v => LANG && LANG.point !== '.' ? String(v).replace('.', LANG.point) : String(v); // a number with the decimal mark of the language
const trGaps = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/ {2,}/g, ' &nbsp; ').replace(/\n/g, '<br>'); // for the page: two spaces or more are a gap, a line break stays one
// Gives an object texts that are looked up each time they are read, so that a change of language shows at once: words(card, 'card.brake', ['name', 'text'])
function trWords(o, key, fields) { for (const f of fields) Object.defineProperty(o, f, { enumerable: true, configurable: true, get: f === 'more' ? () => trList(key + '.more', o.need) : () => trHas(key + '.' + f) ? tr(key + '.' + f) : '' }); return o; }

function trPage() { // the fixed texts of the page: <span data-tr="menu.sound"></span>
  for (const e of document.querySelectorAll('[data-tr]')) e.textContent = tr(e.getAttribute('data-tr'));
  document.documentElement.lang = LANG.code === 'test' ? 'en' : LANG.code;
}
const onLang = f => langHooks.push(f); // called after every change of language, for texts that were put together before it
function setLang(code, keep) {
  LANG = LANGS[code] || LANGS.en; if (keep) try { localStorage.setItem(LANG_KEY, LANG.code); } catch (e) {}
  trPage(); for (const f of langHooks) f();
}
function nextLang() { const l = langsOffered(); setLang(l[(l.indexOf(LANG.code) + 1) % l.length], l.length > 1); } // the row in the pause menu, and the key L. With one language there is no choice to remember, or the next one could not be the default

// ?lang=test: English in brackets, a third longer and with every Czech letter, to see what is still written in the code and what does not fit. Never in the menu.
function testLang() {
  const tail = 'příliš žluťoučký kůň úpěl ďábelské ódy, ŘÁDNĚ ČÍŇŠTĚ ŮŽÝ', words = {};
  for (const k in LANGS.en.words) { const t = LANGS.en.words[k], n = Math.max(1, Math.round(0.3 * t.replace(/\{\w+[^}]*\}/g, '00').length) - 2), at = t.length * 7 % 24; words[k] = '[' + t + (n > 3 ? ' ' : '') + (tail + ' ' + tail).slice(at, at + n).trim() + ']'; }
  addLang('test', 'Test', ',', words);
}
function startLang() { // once, when all tables are there: what the address asks for, what was chosen on this device, what the browser speaks, English
  const ask = (/[?&]lang=(\w+)/.exec(location.search) || [])[1], own = langsOffered(), can = k => own.includes(k); let was = '';
  if (ask === 'test') { testLang(); setLang('test'); return; }
  try { was = localStorage.getItem(LANG_KEY) || ''; } catch (e) {}
  const here = String(navigator.language || 'en').slice(0, 2).toLowerCase();
  setLang(can(ask) ? ask : can(was) ? was : can(here) ? here : 'en');
}
