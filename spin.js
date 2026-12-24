// How rocks turn. A rock nothing has touched yet turns at most half as fast as rocks can (SPIN.calm). Once it is shot, rammed or thrown about by a Blast it may turn at the full rate,
// and so may the pieces of a broken one. A hit turns a rock the way it would: struck off its middle it spins about the point it was struck at, struck in the middle it rolls away from the blow.
// The spin comes in over a fifth of a second, never as a jump. Only the drawing reads any of this: nothing in the rules looks at how a rock lies, and no chance is drawn here, so a flight goes the same with it or without.
// r.tumble: turns a second. r.w: once struck, the turn as a vector in turns a second (its axis is the direction). r.kick: what is still to come of the hits.
'use strict';
const SPIN = { most: [0, 1.125, 0.9, 0.75], calm: 0.5, ease: 0.2, hit: 1.1, roll: 0.45, x: 0, y: 0, at: false }; // most: by size, the fastest a rock can turn
const spinLump = r => 0.35 * Math.sin(r.id * 12.9898); // no rock is round: even a blow through the middle finds a little to turn it by, the same for each rock every time
function spinWake(r) { if (!r.w) { r.w = r.axis.map(v => v * r.tumble); r.kick = [0, 0, 0]; r.axis = r.axis.slice(); } }
function spinHold(w, most) { const v = Math.hypot(w[0], w[1], w[2]); if (v > most) { const k = most / v; w[0] *= k; w[1] *= k; w[2] *= k; return most; } return v; }
// share: how hard, 1 is as much as it takes to break it. dx, dy: which way the blow goes. cx, cy: from the rock's middle to where it lands (none: through the middle)
function spinKick(r, share, dx, dy, cx, cy) {
  const l = Math.hypot(dx, dy); if (r.lode || !(l > 0) || !(share > 0)) return; spinWake(r); dx /= l; dy /= l;
  const c = Math.hypot(cx || 0, cy || 0), off = c > 0 ? (cx * dy - cy * dx) / Math.max(c, r.hitR) + 0.3 * spinLump(r) : spinLump(r), k = Math.min(1, share) * SPIN.hit * SPIN.most[r.size];
  r.kick[0] -= k * SPIN.roll * dy; r.kick[1] += k * SPIN.roll * dx; r.kick[2] += k * off;
}
function spinAt(x, y) { SPIN.x = x; SPIN.y = y; SPIN.at = true; } // where the next damageRock lands, for shots that know it
function spinHit(r, dmg, by, dirx, diry) {
  let cx = 0, cy = 0; if (SPIN.at) { cx = wrapDelta(SPIN.x - r.x, WORLD_W); cy = wrapDelta(SPIN.y - r.y, WORLD_H); SPIN.at = false; } else if (by === 'gun' || by === 'scram') { cx = r.hotx * r.hitR; cy = r.hoty * r.hitR; }
  if (r.hp > 0) spinKick(r, dmg / r.maxHp, dirx, diry, cx, cy);
}
// one of the pieces of a broken rock: the full rate, turning away from the blow that parted them. cx, cy: from its middle to where that blow went by
function spinPiece(r, dx, dy, cx, cy) {
  const v = Math.abs(r.tumble) / SPIN.calm, a = r.axis, l = Math.hypot(dx, dy) || 1, c = Math.hypot(cx || 0, cy || 0), off = c > 0 ? (cx * dy - cy * dx) / c / l : 2 * spinLump(r);
  const x = 0.35 * a[0] - 0.35 * dy / l, y = 0.35 * a[1] + 0.35 * dx / l, z = 0.35 * a[2] + 0.8 * off, n = Math.hypot(x, y, z) || 1; r.w = [x / n * v, y / n * v, z / n * v]; r.kick = [0, 0, 0]; r.axis = a.slice(); r.tumble = Math.min(v, SPIN.most[r.size]);
}
function spinKnock(r, dv) { // two rocks have bumped: a nudge, which does not make an untouched one a struck one
  const top = SPIN.most[r.size] * (r.w ? 1 : SPIN.calm); if (!r.w) { r.tumble = clamp(r.tumble + dv, -top, top); return; }
  const v = Math.hypot(...r.w); if (v > 1e-4) { const k = Math.max(0, v + dv) / v; for (let i = 0; i < 3; i++) r.w[i] *= k; spinHold(r.w, top); }
}
function spinStep(r, dt) {
  const w = r.w; if (!w) { r.angle += r.tumble * 6.283 * dt; return; }
  const k = r.kick, f = 1 - Math.exp(-dt / SPIN.ease); if (k[0] || k[1] || k[2]) { for (let i = 0; i < 3; i++) { const d = k[i] * f; w[i] += d; k[i] -= d; } if (Math.abs(k[0]) + Math.abs(k[1]) + Math.abs(k[2]) < 1e-4) k[0] = k[1] = k[2] = 0; }
  const v = r.tumble = spinHold(w, SPIN.most[r.size]); if (v < 1e-5) return;
  // the turn of this step on top of how it lies now, both as quaternions, and back to axis and angle, which is what the drawing takes
  const a = r.axis, h = r.angle / 2, s = Math.sin(h), x = a[0] * s, y = a[1] * s, z = a[2] * s, q = Math.cos(h), g = v * 3.14159265 * dt, m = Math.sin(g) / v, X = w[0] * m, Y = w[1] * m, Z = w[2] * m, Q = Math.cos(g);
  const nx = Q * x + q * X + Y * z - Z * y, ny = Q * y + q * Y + Z * x - X * z, nz = Q * z + q * Z + X * y - Y * x, nq = Q * q - X * x - Y * y - Z * z, l = Math.hypot(nx, ny, nz);
  if (l > 1e-6) { a[0] = nx / l; a[1] = ny / l; a[2] = nz / l; } r.angle = 2 * Math.atan2(l, nq);
}
