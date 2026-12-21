// Other looks for the weapons, to choose between in the workshop.
// THRUST_LOOKS.add(weapon, { id, name, text, draw(ctx, d, env) })   weapon: 'laser', 'lance', 'scatter' or 'blast'
'use strict';
(function () {
  const all = {};
  window.THRUST_LOOKS = { add(weapon, look) { (all[weapon] = all[weapon] || []).push(look); }, get(weapon, id) { return (all[weapon] || []).find(l => l.id === id) || null; },
    list(weapon) { return (all[weapon] || []).map(l => ({ id: l.id, name: l.name, text: l.text })); } };
})();
