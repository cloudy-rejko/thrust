// Thrust: how the new wave types look. The game (index.html) decides what happens; this file only draws it.
// Everything here may be redesigned freely as long as each function keeps its inputs. A function must never throw
// and must leave the canvas state as it found it (the game wraps each call in save and restore as well).
//
// env: { t (seconds, runs all the time), dt, glow(rgb, x, y, size, alpha) a soft additive round glow, hash(a,b,c) 0..1 }
// All positions are in world units. About 1450 units are visible across the screen; a medium rock is about 48 in radius.
//
// How it is kept cheap: everything with fine detail (the dust, the fire, the ring of the fuse) is painted once into a
// small canvas when the file loads. A frame only places those pictures, so no gradient or noise is worked out in play.
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function rng(s) { return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const wrapHalf = (d, size) => ((d + size / 2) % size + size) % size - size / 2; // the short way round the world

  // ---------- the pictures ----------
  // A comet: a bright head on the right, a tail that thins out to the left. The dust is made of these, so even a still shows which way it goes.
  function comet(rgb) {
    const c = canvas(128, 16), g = c.getContext('2d');
    for (let x = 0; x < 128; x++) { const u = x / 127, a = u < 0.93 ? Math.pow(u / 0.93, 1.9) : 1 - (u - 0.93) / 0.07, w = 1 + 6 * Math.pow(u, 1.4); // width and strength along it
      g.fillStyle = 'rgba(' + rgb + ',' + (a * 0.35).toFixed(3) + ')'; g.fillRect(x, 8 - w, 1, 2 * w);
      g.fillStyle = 'rgba(' + rgb + ',' + (a * 0.75).toFixed(3) + ')'; g.fillRect(x, 8 - w * 0.4, 1, w * 0.8); }
    return c;
  }
  function blob(rgb) {
    const c = canvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(0.4, 'rgba(' + rgb + ',0.45)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }

  // The river, one stretch of it that joins up with itself: x runs downstream, y across it.
  const TILE = 1152, REACH = 250, CUT = 96, RES = 1.4; // units: length of the stretch, half height of the picture, width of one slice; pixels per unit
  function riverPicture() {
    const c = canvas(Math.round(TILE * RES), Math.round(2 * REACH * RES)), g = c.getContext('2d'), R = rng(71);
    g.scale(RES, RES); g.translate(0, REACH); g.globalCompositeOperation = 'lighter';
    const ash = comet('196,186,172'), pale = comet('232,222,204'), cold = comet('150,166,184'), fogW = blob('150,128,104'), fogC = blob('96,108,124');
    const put = (img, x, y, len, wid, ang, a) => { g.globalAlpha = a; for (const wx of [-TILE, 0, TILE]) { if (x + wx < -len || x + wx > TILE + len) continue; g.save(); g.translate(x + wx, y); if (ang) g.rotate(ang); g.drawImage(img, -len, -wid / 2, len, wid); g.restore(); } };
    // slow fog, thicker near the banks than in the middle
    for (let i = 0; i < 70; i++) { const side = R() < 0.5 ? -1 : 1, v = i % 3 ? side * mix(0.55, 0.88, R()) : R() * 1.2 - 0.6, l = mix(200, 460, R()); put(R() < 0.6 ? fogW : fogC, R() * TILE, v * 210, l, mix(50, 110, R()), 0, 0.075); }
    // threads: long, thin, faint
    for (let i = 0; i < 620; i++) { const v = (R() * 2 - 1) * 0.97, lane = 0.5 + 0.5 * Math.sin(v * 9 + 1.3); if (R() > 0.35 + 0.65 * lane) continue; put(R() < 0.7 ? ash : cold, R() * TILE, v * 210, mix(90, 300, R() * R()), mix(1.2, 3.2, R()), 0, mix(0.08, 0.22, R())); }
    // the banks: dust piled up along a hard outer edge, with wisps torn back from it
    for (const s of [-1, 1]) {
      for (let i = 0; i < 260; i++) { const d = R() * R() * 34; put(R() < 0.75 ? ash : pale, R() * TILE, s * (209 - d), mix(40, 190, R()), mix(1.4, 3.4, R()), 0, mix(0.10, 0.30, R()) * (1 - d / 50)); }
      for (let i = 0; i < 46; i++) put(ash, R() * TILE, s * mix(196, 207, R()), mix(50, 120, R()), mix(2, 5, R()), -s * mix(0.10, 0.24, R()), mix(0.10, 0.22, R()));
    }
    // the large streaks that show the way it flows from across the room
    for (let i = 0; i < 30; i++) { const v = ((i * 0.618) % 1) * 1.7 - 0.85; put(pale, (i + 0.6 * R()) / 30 * TILE, v * 210, mix(110, 240, R()), mix(4, 7, R()), 0, mix(0.22, 0.42, R())); }
    // grit: small hard grains, most with a short tail
    for (let i = 0; i < 420; i++) { const v = (R() * 2 - 1) * 0.98; put(R() < 0.5 ? pale : ash, R() * TILE, v * 210, mix(5, 26, R() * R()), mix(1.8, 3.6, R()), 0, mix(0.25, 0.7, R())); }
    return c;
  }

  // Fire and soot: a lumpy round cloud, coloured by how hot each part is.
  function noiseField(seed, n) { const R = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R();
    return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const at = (i, j) => a[((i % n) + n) % n + (((j % n) + n) % n) * n];
      return mix(mix(at(xi, yi), at(xi + 1, yi), fx), mix(at(xi, yi + 1), at(xi + 1, yi + 1), fx), fy); }; }
  function cloud(seed, ramp, soft) {
    const S = 128, c = canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), N = noiseField(seed, 32);
    const f = (x, y) => 0.5 * N(x * 5, y * 5) + 0.3 * N(x * 11 + 7, y * 11) + 0.2 * N(x * 23, y * 23 + 3);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + 0.5) / S, y = (j + 0.5) / S, d = Math.hypot(x - 0.5, y - 0.5) * 2, n = f(x, y), e = 1 / S;
      const lump = clamp01(0.5 + (f(x + e * 2, y + e * 2) - f(x - e * 2, y - e * 2)) * 2.6); // lit from the upper left like everything else
      const a = clamp01((0.86 - d - (0.5 - n) * 0.9) / soft) * clamp01((1 - d) * 5), h = clamp01(n * 1.15 - 0.1 + (1 - d) * 0.35 + (lump - 0.5) * 0.5);
      const p = h * (ramp.length - 1), k = Math.min(ramp.length - 2, Math.floor(p)), t = p - k, o = (j * S + i) * 4;
      for (let q = 0; q < 3; q++) im.data[o + q] = mix(ramp[k][q], ramp[k + 1][q], t);
      im.data[o + 3] = 255 * a;
    }
    g.putImageData(im, 0, 0); return c;
  }

  // A whole burst of such clouds in one picture, so that a burst in play is three pictures and not thirty. Reach 1 = 0.8 of the half width.
  function heap(clouds, seed) {
    const S = 288, c = canvas(S, S), g = c.getContext('2d'), R = rng(seed), u = S / 2 * 0.8; g.translate(S / 2, S / 2);
    for (let i = 0; i <= 8; i++) { const h = R(), a = (i + h * 0.8) / 8 * TAU, far = i === 8 ? 0 : u * mix(0.5, 0.68, R()), z = u * mix(0.8, 1.12, h) * (i === 8 ? 1.3 : 1); g.save(); g.translate(Math.cos(a) * far, Math.sin(a) * far); g.rotate(h * TAU); g.drawImage(clouds[i & 1], -z / 2, -z / 2, z, z); g.restore(); }
    return c;
  }
  const heaps = (seed, a, b) => { const q = [cloud(5 + seed, a, seed ? 0.5 : 0.35), cloud(17 + seed, b, seed ? 0.5 : 0.35)]; return [heap(q, 3), heap(q, 8)]; };

  // The reach of the coming burst: a hard line at the exact radius, with heat bleeding inward from it.
  const RIM = 150; // half the picture, in units, for a radius of 140
  function rimPicture() {
    const c = canvas(RIM * 4, RIM * 4), g = c.getContext('2d'), R = rng(9), spike = comet('255,96,40'), hot = comet('255,190,120');
    g.scale(2, 2); g.translate(RIM, RIM); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(255,120,60,0.9)'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 138.8, 0, TAU); g.stroke();
    for (let i = 0; i < 210; i++) { const a = R() * TAU, l = mix(8, 34, R() * R()); g.save(); g.rotate(a); g.globalAlpha = mix(0.25, 0.8, R()); g.drawImage(R() < 0.25 ? hot : spike, 140 - l, -2, l, 4); g.restore(); }
    return c;
  }

  // Jets of heat out of the broken rock: bright at the root, thinning outward. Painted at full reach; the fuse grows them.
  function jetsPicture() {
    const c = canvas(RIM * 4, RIM * 4), g = c.getContext('2d'), R = rng(23), red = comet('255,58,14'), hot = comet('255,150,70');
    g.scale(2, 2); g.translate(RIM, RIM); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 64; i++) { const main = i < 13, a = main ? (i + 0.8 * R()) / 13 * TAU : R() * TAU, l = main ? mix(104, 138, R()) : mix(40, 92, R()), w = main ? mix(11, 22, R()) : mix(5, 13, R());
      g.save(); g.rotate(a + Math.PI); g.globalAlpha = main ? 0.85 : 0.5; g.drawImage(red, -l, -w / 2, l, w); g.globalAlpha = main ? 0.8 : 0.35; g.drawImage(hot, -l * 0.72, -w * 0.25, l * 0.72, w * 0.5); g.restore(); }
    return c;
  }
  // The pieces of its crust, seen for the 0.4 seconds before they go: black, lit on the edge that faces the heat. Eight, each in a 64 square, heat to the left.
  function shardsPicture() {
    const c = canvas(512, 64), g = c.getContext('2d'), R = rng(37);
    for (let i = 0; i < 8; i++) { const n = 7, pts = []; for (let j = 0; j < n; j++) { const a = (j + 0.6 * R()) / n * TAU, q = mix(17, 29, R()); pts.push([i * 64 + 32 + Math.cos(a) * q * 0.85, 32 + Math.sin(a) * q]); }
      const path = () => { g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
      path(); const gr = g.createLinearGradient(i * 64 + 4, 0, i * 64 + 60, 0); gr.addColorStop(0, '#ff9a48'); gr.addColorStop(0.16, '#a83210'); gr.addColorStop(0.36, '#2c1511'); gr.addColorStop(1, '#120d0d'); g.fillStyle = gr; g.fill();
      g.save(); path(); g.clip(); for (let q = 0; q < 26; q++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(150,110,96,0.10)'; g.beginPath(); g.arc(i * 64 + R() * 64, R() * 64, mix(2, 7, R()), 0, TAU); g.fill(); } g.restore(); }
    return c;
  }
  // The shock: a shell of hot gas, sharp outside and fading inward, uneven round its edge.
  function shockPicture() {
    const S = 256, c = canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), N = noiseField(61, 32);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + 0.5) / S * 2 - 1, y = (j + 0.5) / S * 2 - 1, d = Math.hypot(x, y), o = (j * S + i) * 4;
      const n = 0.6 * N(x * 6 + 9, y * 6 + 9) + 0.4 * N(x * 15 + 20, y * 15 + 20), a = d >= 1 ? 0 : clamp01((1 - d) * 40) * Math.pow(clamp01((d - 0.35) / 0.65), 5) * (0.35 + 1.1 * n);
      im.data[o] = 255; im.data[o + 1] = 74 + 96 * a * a; im.data[o + 2] = 22 + 70 * a * a * a; im.data[o + 3] = 255 * clamp01(a); }
    g.putImageData(im, 0, 0); return c;
  }

  // The Burn Line's sheet of fire, 300 wide and 720 tall, its front to the right, joining up with itself top to bottom.
  function flamePicture(seed, thick) {
    const w = 150, h = 360, c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), N = noiseField(seed, 16);
    const ramp = [[70, 10, 3], [168, 34, 8], [236, 92, 20], [255, 168, 62], [255, 232, 176]];
    for (let j = 0; j < h; j++) { const v = j / h * 16, lead = 26 * N(9.5, v) + 14 * N(3.5, v * 2);
      for (let i = 0; i < w; i++) {
        const u = (w - 1 - i) * 2 - lead, n = 0.5 * N(u / 95 + 2, v) + 0.32 * N(u / 42 + 7, v * 2) + 0.18 * N(u / 18, v * 4), o = (j * w + i) * 4;
        const q = u < 0 ? 0 : 1.12 - u / thick + (n - 0.5) * 2.3, p = clamp01(q * 0.72) * 4, k = Math.min(3, Math.floor(p)), t = p - k;
        for (let z = 0; z < 3; z++) im.data[o + z] = mix(ramp[k][z], ramp[k + 1][z], t);
        im.data[o + 3] = 255 * clamp01(q * 1.7) * clamp01(u / 9) * clamp01(i / 24);
      } }
    g.putImageData(im, 0, 0); return c;
  }
  function smokePicture() { // 700 wide, thickest behind the front
    const w = 233, h = 240, c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), N = noiseField(91, 16);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = j / h * 16, u = (w - 1 - i) * 3, n = 0.55 * N(u / 110, v) + 0.45 * N(u / 48 + 5, v * 2), o = (j * w + i) * 4, a = clamp01((n - 0.34) * 2.2) * Math.pow(clamp01(1 - u / 690), 1.3) * clamp01(u / 90), red = clamp01(1 - u / 260);
      im.data[o] = 62 + 90 * red; im.data[o + 1] = 50 + 6 * red; im.data[o + 2] = 46 - 22 * red; im.data[o + 3] = 255 * 0.62 * a; }
    g.putImageData(im, 0, 0); return c;
  }
  function fireParts(d) { // the stretches of the wall that are on screen: [y0, y1] each, without the gaps
    const top = d.cy - d.hh - 60, end = d.cy + d.hh + 60, cuts = [], out = [];
    for (const g of d.gaps) for (let k = Math.floor((top - g.y) / WORLD_H) - 1; k <= Math.ceil((end - g.y) / WORLD_H) + 1; k++) { const y = g.y + k * WORLD_H; if (y + d.half > top && y - d.half < end) cuts.push([y - d.half, y + d.half]); }
    cuts.sort((a, b) => a[0] - b[0]); let y = top - 200; for (const q of cuts) { if (q[0] > y) out.push([y, q[0]]); y = Math.max(y, q[1]); } if (y < end) out.push([y, end + 200]); return out;
  }
  // A Bollard's dome from above: thick glass at the rim, almost clear in the middle, plates between thin ribs.
  function domePicture(floor) {
    const S = 560, c = canvas(S, S), g = c.getContext('2d'), R = S / 2.08; g.translate(S / 2, S / 2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    if (floor) { gr.addColorStop(0, 'rgba(60,96,140,0.30)'); gr.addColorStop(0.7, 'rgba(40,70,112,0.26)'); gr.addColorStop(1, 'rgba(60,100,150,0.40)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); return c; }
    gr.addColorStop(0, 'rgba(150,200,255,0)'); gr.addColorStop(0.72, 'rgba(150,200,255,0.03)'); gr.addColorStop(0.93, 'rgba(160,208,255,0.17)'); gr.addColorStop(1, 'rgba(200,230,255,0.42)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter'; g.lineWidth = 1.3;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = g.createLinearGradient(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, Math.cos(a) * R, Math.sin(a) * R); l.addColorStop(0, 'rgba(170,212,255,0)'); l.addColorStop(1, 'rgba(190,224,255,0.42)'); g.strokeStyle = l; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.stroke(); }
    for (const [q, a] of [[0.62, 0.08], [0.85, 0.20]]) { g.strokeStyle = 'rgba(180,218,255,' + a + ')'; g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(Math.cos(i / 12 * TAU) * R * q, Math.sin(i / 12 * TAU) * R * q); g.stroke(); }
    g.strokeStyle = 'rgba(190,224,255,0.62)'; g.lineWidth = 3.5; g.beginPath(); g.arc(0, 0, R - 2, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(235,246,255,0.5)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, R - 15, TAU * 0.56, TAU * 0.68); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, R - 15, TAU * 0.70, TAU * 0.725); g.stroke(); // the light from the upper left
    return c;
  }
  // The Sink's grit: arcs that wind in toward the middle, one picture a ring.
  function gritPicture(i) {
    const [r0, r1] = [[84, 225], [200, 395], [370, 600]][i], half = [230, 400, 610][i], S = [460, 640, 700][i], c = canvas(S, S), g = c.getContext('2d'), R = rng(120 + i), q = S / 2 / half;
    g.translate(S / 2, S / 2); g.scale(q, q); g.globalCompositeOperation = 'lighter';
    for (let n = 0; n < [210, 230, 190][i]; n++) { const u = Math.pow(R(), 0.8), r = mix(r0, r1, u), a = R() * TAU, l = mix(0.12, [1.1, 0.7, 0.4][i], R()), edge = Math.min(1, (r - r0) / 24) * Math.min(1, (r1 - r) / 24), pale = R() < 0.3; if (edge <= 0) continue;
      const tone = pale ? '236,222,198' : R() < 0.7 ? '190,164,132' : '140,150,170', fat = R() < 0.16, w = fat ? [13, 16, 18][i] : mix(1.4, [4.6, 4, 3.4][i], R()), m = 9, out = [15, 20, 22][i];
      const wide = (k, from) => w / 2 * Math.min((k - from) / (m - from), (m - k) * 0.9); const pt = (k, d) => { const b = a + l * k / m, q1 = r + out * (1 - k / m) * (1 - k / m) + d; return [Math.cos(b) * q1, Math.sin(b) * q1]; };
      g.fillStyle = 'rgba(' + tone + ',' + (edge * (fat ? 0.05 : [0.10, 0.075, 0.05][i])).toFixed(3) + ')';
      for (let q1 = 0; q1 < 4; q1++) { const from = m * q1 * 0.22; g.beginPath(); for (let k = from; k <= m; k += 0.5) g.lineTo(...pt(k, wide(k, from))); for (let k = m; k >= from; k -= 0.5) g.lineTo(...pt(k, -wide(k, from))); g.fill(); } } // one long grain: thin and faint behind, thick and bright in front, sinking inward
    return c;
  }

  let P = null;
  function pictures() {
    if (!P) P = {
      river: riverPicture(), rim: rimPicture(), lane: lanePicture(), streak: comet('255,110,40'), streakHot: comet('255,236,200'), streakGold: comet('255,206,70'), dustTail: comet('196,170,136'), flameA: flamePicture(33, 150), flameB: flamePicture(57, 95), smoke: smokePicture(), dome: domePicture(false), domeFloor: domePicture(true), grit: [0, 1, 2].map(gritPicture), jets: jetsPicture(), shards: shardsPicture(), shock: shockPicture(),
      fire: heaps(0, [[70, 12, 4], [190, 48, 12], [246, 128, 40], [255, 214, 140]], [[60, 10, 4], [170, 40, 10], [240, 110, 34], [255, 200, 120]]),
      ember: heaps(0, [[26, 7, 5], [84, 18, 7], [158, 40, 12], [206, 74, 24]], [[24, 7, 5], [76, 16, 7], [146, 36, 11], [196, 66, 20]]),
      soot: heaps(25, [[9, 7, 8], [20, 15, 15], [38, 27, 24], [56, 36, 29], [98, 40, 22]], [[8, 7, 7], [18, 14, 14], [34, 25, 23], [50, 33, 27], [86, 36, 20]]),
    };
    return P;
  }
  setTimeout(pictures, 0); // while the rocks are being built, so that no wave starts with a stutter

  // The volatile rock's materials: a crust darker than any other rock, and two heats, dull in the splits and hot in the boils.
  const CRUST = { base: [0.030, 0.025, 0.025], dark: [0.010, 0.008, 0.008], light: [0.075, 0.064, 0.060], glow: 2.8 }, SPLIT = [1.0, 0.075, 0.0], BOIL = [1.0, 0.24, 0.01];

  // One stretch of a Convoy's lane, 240 long: scoured ground between two rails of low lamps. Direction: to the right.
  function lanePicture() {
    const c = canvas(480, 300), g = c.getContext('2d'), R = rng(83), ice = comet('150,190,214'), pale = comet('206,232,246');
    g.scale(2, 2); g.translate(0, 75); g.globalCompositeOperation = 'lighter';
    const put = (img, x, y, len, wid, a) => { g.globalAlpha = a; for (const wx of [-240, 0, 240]) g.drawImage(img, x + wx - len, y - wid / 2, len, wid); };
    for (let i = 0; i < 90; i++) put(ice, R() * 240, (R() * 2 - 1) * 46, mix(40, 170, R()), mix(1, 3, R()), mix(0.05, 0.16, R()));
    for (const s of [-1, 1]) {
      g.globalAlpha = 0.5; g.fillStyle = 'rgba(120,160,186,0.5)'; g.fillRect(0, s * 54 - 1, 240, 2);
      for (let i = 0; i < 5; i++) put(pale, R() * 240, s * 54, mix(50, 150, R()), 2.4, 0.3);
      for (const x of [60, 180]) { g.globalAlpha = 1; g.fillStyle = 'rgba(60,78,92,1)'; g.fillRect(x - 6, s * 54 - 3.5, 12, 7); }
    }
    return c;
  }

  window.THRUST_WAVEFX = {
    // The ring inside which a Harker hears the engine. d: { x, y, r, ear (0 empty .. 1 full), heard (how loud the engine is to it now), open, inside, sx, sy (the ship) }
    // Cool and still while nothing is heard, hot and shaking while the engine is. The marks round the edge light up as the dish fills.
    hearing(ctx, d, env) {
      const on = d.open, h = clamp01(d.heard), hot = Math.max(clamp01(d.ear), h * 0.75), N = 96, lit = Math.round(N * clamp01(d.ear)), still = d.inside ? 1 : 0.6;
      const rgb = 'rgba(' + Math.round(mix(110, 255, hot)) + ',' + Math.round(mix(205, 120, hot)) + ',' + Math.round(mix(215, 55, hot)) + ',';
      ctx.translate(d.x, d.y);
      if (on < 0.5) { // shut and deaf: a dead grey outline
        ctx.strokeStyle = 'rgba(150,162,178,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([10, 22]); ctx.beginPath(); ctx.arc(0, 0, d.r, 0, TAU); ctx.stroke(); return;
      }
      ctx.fillStyle = rgb + ((0.022 * still + 0.075 * hot) * on).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgb + ((0.45 * still + 0.65 * hot) * on).toFixed(3) + ')'; ctx.lineWidth = 2.5 + 4 * h; ctx.beginPath();
      if (h < 0.03) ctx.arc(0, 0, d.r, 0, TAU);
      else { for (let i = 0; i < 180; i++) { const a = i / 180 * TAU, q = d.r + h * 9 * Math.sin(a * 30 + env.t * 34) * (0.6 + 0.4 * Math.sin(a * 7 - env.t * 11)); if (i) ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); else ctx.moveTo(q, 0); } ctx.closePath(); }
      ctx.stroke();
      ctx.lineCap = 'butt';
      for (const pass of [0, 1]) { // the marks: the quiet ones, then those already filled
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          if ((i < lit) !== (pass === 1)) continue;
          const a = -TAU / 4 + i / N * TAU, q = d.r - 12, l = pass ? 34 : i % 8 === 0 ? 16 : 7, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(c * q, s * q); ctx.lineTo(c * (q - l), s * (q - l));
        }
        ctx.strokeStyle = pass ? 'rgba(255,' + Math.round(mix(190, 90, d.ear)) + ',60,0.95)' : rgb + (0.30 * still * on).toFixed(3) + ')'; ctx.lineWidth = pass ? 6 : 2; ctx.stroke();
      }
      if (h > 0.03) { // the sound of the engine, travelling from the ship in to the dish
        const dx = wrapHalf(d.sx - d.x, WORLD_W), dy = wrapHalf(d.sy - d.y, WORLD_H), D = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const u = (env.t * 1.9 + i / 7) % 1, q = mix(Math.max(60, D - 40), 52, u), w = mix(0.5, 1.5, u);
          ctx.strokeStyle = 'rgba(255,150,70,' + (h * 0.8 * Math.pow(Math.sin(u * Math.PI), 0.6)).toFixed(3) + ')'; ctx.lineWidth = 4 + 5 * h; ctx.beginPath(); ctx.arc(0, 0, q, a - w * 0.5, a + w * 0.5); ctx.stroke();
        }
      }
    },
    // What the dish itself says. d: { x, y, open 0..1, ear, shut (1 just shut .. 0 opening), hit 0..1, go (a ram at this speed and heading breaks it) }
    // Open: a bare glowing core, with four arrows that point in (green, like everything that is safe to ram, when it will work). Shut: steel all round and a ring that runs down.
    dish(ctx, d, env) {
      ctx.translate(d.x, d.y);
      if (d.open > 0.5) {
        const o = (d.open - 0.5) * 2, p = 0.5 + 0.5 * Math.sin(env.t * 4); ctx.globalCompositeOperation = 'lighter';
        env.glow('255,' + Math.round(mix(170, 90, d.ear)) + ',60', 0, 0, 100 + 90 * d.ear, (0.55 + 0.35 * d.ear) * o); env.glow('255,240,205', 0, 0, 34 + 8 * p + 14 * d.ear, 0.95 * o);
        ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = ctx.lineJoin = 'round';
        const q = (d.go ? 58 : 64) + 7 * p; ctx.strokeStyle = d.go ? 'rgba(125,255,176,' + (0.95 * o).toFixed(3) + ')' : 'rgba(255,214,160,' + (0.4 * o).toFixed(3) + ')'; ctx.lineWidth = d.go ? 5.5 : 3;
        ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = TAU / 8 + i * TAU / 4, c = Math.cos(a), s = Math.sin(a), w = 11, l = 11; ctx.moveTo(c * (q + l) - s * w, s * (q + l) + c * w); ctx.lineTo(c * q, s * q); ctx.lineTo(c * (q + l) + s * w, s * (q + l) - c * w); } ctx.stroke();
      } else {
        for (let i = 0; i < 8; i++) { // the plates, lit from the upper left
          const a = TAU / 16 + i * TAU / 8, b = a + TAU / 8, g = Math.round(66 + 34 * Math.cos(a + TAU / 16 + 2.36) + 90 * d.hit); ctx.fillStyle = 'rgba(' + g + ',' + (g + 9) + ',' + (g + 22) + ',0.93)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 47, Math.sin(a) * 47); ctx.lineTo(Math.cos(b) * 47, Math.sin(b) * 47); ctx.fill(); }
        const plate = (r, a0) => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = a0 + i * TAU / 8; if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); };
        ctx.lineJoin = 'miter'; plate(47, TAU / 16); ctx.strokeStyle = d.hit > 0 ? '#ffffff' : 'rgba(176,194,214,0.95)'; ctx.lineWidth = 6 + 3 * d.hit; ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,16,22,0.9)'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = TAU / 16 + i * TAU / 8; ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); } ctx.stroke();
        ctx.strokeStyle = 'rgba(176,194,214,0.18)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 61, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,214,230,0.8)'; ctx.beginPath(); ctx.arc(0, 0, 61, -TAU / 4, -TAU / 4 + TAU * clamp01(d.shut)); ctx.stroke(); // until it opens again
      }
    },
    // The howl itself: a flash and heavy rings going out. d: { x, y, k 0..1 }
    howl(ctx, d, env) {
      ctx.globalCompositeOperation = 'lighter'; const f = clamp01(1 - d.k * 2.2);
      if (f > 0) { env.glow('255,130,60', d.x, d.y, 620 * (0.5 + 0.5 * d.k), 0.95 * f); env.glow('255,240,215', d.x, d.y, 230, f); }
      for (let i = 0; i < 4; i++) {
        const u = d.k * 1.6 - i * 0.18; if (u <= 0 || u >= 1) continue;
        ctx.strokeStyle = 'rgba(255,100,45,' + (0.95 * (1 - u) * (1 - u * 0.6)).toFixed(3) + ')'; ctx.lineWidth = 20 * (1 - u) + 3; ctx.beginPath(); ctx.arc(d.x, d.y, 44 + 620 * u, 0, TAU); ctx.stroke();
      }
    },
    // The call and its answer. d: { x, y (the dish), tx, ty (where the pack appeared), t (since the howl), life, hounds [x, y, ...] }
    // First arrowheads run out along the line to the pack; then every Hound that has the dish behind it drags a streak that points back at it.
    called(ctx, d) {
      const dx = d.tx - d.x, dy = d.ty - d.y, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, fade = clamp01((d.life - d.t) / 1.2), out = clamp01(d.t / 0.6);
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
      const line = clamp01((1.9 - d.t) / 0.6);
      if (line > 0) {
        const head = mix(60, D, out); ctx.strokeStyle = 'rgba(255,110,50,' + (0.22 * line).toFixed(3) + ')'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(d.x + ux * 60, d.y + uy * 60); ctx.lineTo(d.x + ux * head, d.y + uy * head); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,150,80,' + (0.9 * line).toFixed(3) + ')'; ctx.lineWidth = 6; ctx.beginPath();
        for (let q = 80 + (d.t * 620) % 90; q < head; q += 90) { const x = d.x + ux * q, y = d.y + uy * q; ctx.moveTo(x - ux * 14 - uy * 14, y - uy * 14 + ux * 14); ctx.lineTo(x, y); ctx.lineTo(x - ux * 14 + uy * 14, y - uy * 14 - ux * 14); }
        ctx.stroke();
      }
      for (let i = 0; i < d.hounds.length; i += 2) {
        const hx = d.hounds[i], hy = d.hounds[i + 1], ex = d.x - hx, ey = d.y - hy, E = Math.hypot(ex, ey) || 1, l = Math.min(210, E * 0.7), g = ctx.createLinearGradient(hx, hy, hx + ex / E * l, hy + ey / E * l);
        g.addColorStop(0, 'rgba(255,140,70,' + (0.85 * fade).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,140,70,0)'); ctx.strokeStyle = g; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hx + ex / E * 28, hy + ey / E * 28); ctx.lineTo(hx + ex / E * l, hy + ey / E * l); ctx.stroke();
      }
    },
    // The noise meter, over the ship. d: { x, y, ear 0..1, burning, howl (it was just heard) }
    noise(ctx, d, env) {
      const n = 12, a0 = -TAU * 0.42, a1 = -TAU * 0.08, step = (a1 - a0) / n, r = 66, k = clamp01(d.ear), sh = d.howl ? 3 * Math.sin(env.t * 90) : 0;
      const col = d.howl ? '#ff4a2e' : k > 0.66 ? '#ff6a36' : k > 0.02 || d.burning ? '#ffb054' : '#7fe0dc';
      ctx.translate(d.x + sh, d.y); ctx.lineCap = 'butt';
      ctx.strokeStyle = 'rgba(8,11,16,0.75)'; ctx.lineWidth = 17; ctx.beginPath(); ctx.arc(0, 0, r, a0 - 0.05, a1 + 0.05); ctx.stroke();
      for (let i = 0; i < n; i++) {
        const f = clamp01(k * n - i), a = a0 + i * step + 0.022, b = a0 + (i + 1) * step - 0.022;
        ctx.strokeStyle = k > 0.02 || d.burning ? 'rgba(255,190,120,0.20)' : 'rgba(127,224,220,0.24)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, r, a, b); ctx.stroke();
        if (f > 0) { ctx.strokeStyle = d.howl ? '#ff4a2e' : i < n * 0.4 ? '#ffc466' : i < n * 0.75 ? '#ff9440' : '#ff4a2e'; ctx.beginPath(); ctx.arc(0, 0, r, a, a + (b - a) * f); ctx.stroke(); }
      }
      ctx.fillStyle = col; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tr(d.howl ? 'cue.heard' : d.burning ? 'cue.noise' : 'cue.silent'), 0, -88);
    },
    // One short line of advice at the ship. d: { x, y, text, a, room: the widest it may be, mid, half: the middle and half the width of what is on the screen }
    tip(ctx, d) { if (skin('tip', ctx, d)) return;
      ctx.globalAlpha = clamp01(d.a); ctx.font = '600 24px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const l = d.room ? wrapLines(d.text, d.room) : [d.text], more = 30 * (l.length - 1), w = Math.max(...l.map(t => ctx.measureText(t).width)) + 36, x = d.half > w / 2 ? Math.min(Math.max(d.x, d.mid - d.half + w / 2), d.mid + d.half - w / 2) : d.x; // wider than the screen: more lines, upwards. Beside the edge it stays on the screen
      ctx.fillStyle = 'rgba(10,13,18,0.86)'; ctx.fillRect(x - w / 2, d.y - 21 - more, w, 42 + more); ctx.fillStyle = '#ffb454'; ctx.fillRect(x - w / 2, d.y - 21 - more, 4, 42 + more); ctx.fillStyle = '#f2e6d2'; l.forEach((t, i) => ctx.fillText(t, x + 2, d.y + 1 - more + 30 * i));
    },
    // A Convoy's lane. d: { dir, y(x), a (its angle), on 0..1, warn, cx, cy, hw, hh }
    lane(ctx, d, env) {
      const p = pictures(), dx = 240 * Math.cos(d.a), run = env.t * (d.warn ? 2.6 : 5);
      for (let i = Math.floor((d.cx - d.hw - 120) / dx); i <= Math.ceil((d.cx + d.hw + 120) / dx); i++) for (let wy = -1; wy <= 1; wy++) {
        const x = i * dx, y = mod(d.y(x), WORLD_H) + (Math.round((d.cy - WORLD_H / 2) / WORLD_H) + wy) * WORLD_H; if (Math.abs(y - d.cy) > d.hh + 200) continue;
        ctx.save(); ctx.translate(x, y); ctx.rotate(d.a); if (d.dir < 0) ctx.scale(-1, 1);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85 * d.on; ctx.drawImage(p.lane, -120, -75, 240, 150);
        if (d.warn) { // arrowheads on the ground, sliding the way it will come
          const sx = (env.t * 150) % 120; ctx.globalAlpha = d.on; ctx.strokeStyle = 'rgba(255,190,110,0.5)'; ctx.lineWidth = 6; ctx.lineJoin = 'miter'; ctx.beginPath();
          for (const o of [-120, 0]) { ctx.moveTo(o + sx, -26); ctx.lineTo(o + sx + 26, 0); ctx.lineTo(o + sx, 26); } ctx.stroke();
        }
        for (let q = 0; q < 2; q++) { // the lamps run the way the column will
          const b = Math.pow(0.5 + 0.5 * Math.cos((i * 2 * d.dir + (q * 2 - 1) * 0.5) * 0.9 - run * 2), 5), lx = q * 120 - 60;
          for (const s of [-1, 1]) {
            ctx.globalAlpha = 1; env.glow(d.warn ? '255,190,110' : '130,215,255', lx, s * 54, 34 + 64 * b, d.on * (0.3 + 0.7 * b));
            ctx.globalAlpha = d.on; ctx.fillStyle = (d.warn ? 'rgba(255,236,200,' : 'rgba(225,246,255,') + (0.25 + 0.75 * b).toFixed(2) + ')'; ctx.fillRect(lx - 4, s * 54 - 1.6, 8, 3.2);
          }
        }
        ctx.restore();
      }
    },
    // The line a Pike will fly. d: { x, y (its start), ux, uy, len, cross (how far along it meets the ship's path), k 0..1 }
    pikeLine(ctx, d) {
      const k = clamp01(d.k), hot = k > 0.8, w = mix(30, 7, k); // two rails that close on each other as the second runs out
      ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.uy, d.ux)); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,90,30,' + (0.05 + 0.10 * k).toFixed(3) + ')'; ctx.fillRect(40, -w, d.len - 40, 2 * w);
      ctx.strokeStyle = 'rgba(255,128,60,' + (0.35 + 0.5 * k).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(40, s * w); ctx.lineTo(d.len, s * w); } ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,170,' + (hot ? 1 : 0.35 + 0.3 * k).toFixed(3) + ')'; ctx.lineWidth = hot ? 4 : 2; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(40 + (d.len - 40) * Math.min(1, k * 4), 0); ctx.stroke();
      ctx.translate(d.cross, 0); ctx.strokeStyle = 'rgba(255,210,150,' + (0.5 + 0.5 * k).toFixed(3) + ')'; ctx.lineWidth = 3.5; ctx.beginPath(); // where it means to meet the ship
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, q = 46; ctx.moveTo(Math.cos(a - 0.35) * q, Math.sin(a - 0.35) * q); ctx.arc(0, 0, q, a - 0.35, a + 0.35); }
      ctx.stroke();
    },
    // The Pike in flight. d: { x, y, ux, uy, gone (how far it has come) }
    pikeDash(ctx, d) {
      const p = pictures(), l = Math.min(d.gone, 520); ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.uy, d.ux)); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.9; ctx.drawImage(p.streak, -l, -26, l + 30, 52); ctx.globalAlpha = 1; ctx.drawImage(p.streakHot, -l * 0.6, -9, l * 0.6 + 44, 18);
    },
    // The line a Threader is about to ride: what is left of the ship's wake. d: { p (x, y, distance ...), i (the first point ahead of it), nx, ny, x, y (its head), join }
    thread(ctx, d, env) {
      const p = d.p, n = p.length / 3; if (n < 2) return;
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.beginPath();
      let px = d.x, py = d.y; ctx.moveTo(px, py);
      for (let i = d.i; i < n; i += (n - i > 3 ? 2 : 1)) { const x = d.nx(p[i * 3]), y = d.ny(p[i * 3 + 1]); if (Math.abs(x - px) > 400 || Math.abs(y - py) > 400) ctx.moveTo(x, y); else ctx.lineTo(x, y); px = x; py = y; }
      ctx.strokeStyle = 'rgba(150,255,60,0.10)'; ctx.lineWidth = 22; ctx.stroke(); ctx.strokeStyle = 'rgba(170,255,90,0.34)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.setLineDash([26, 54]); ctx.lineDashOffset = -env.t * (d.join ? 60 : 380); ctx.strokeStyle = 'rgba(214,255,150,0.85)'; ctx.lineWidth = 4.5; ctx.stroke(); ctx.setLineDash([]);
    },
    // ---- Burn Line. d: { x, dir, gaps [{ y }], half (half a gap), cx, cy, hw, hh } ----
    fireSmoke(ctx, d, env) { // below the rocks: the smoke it trails, and the light it throws on the ground
      if (Math.abs(d.x - d.cx) > d.hw + 760) return;
      const p = pictures(), y0 = d.cy - d.hh - 20, y1 = d.cy + d.hh + 20; ctx.translate(d.x, 0); if (d.dir < 0) ctx.scale(-1, 1);
      const roll = env.t * 14; ctx.globalAlpha = 0.85;
      for (let y = Math.floor((y0 - roll) / 720) * 720 + roll; y < y1; y += 720) ctx.drawImage(p.smoke, -700, y, 700, 720);
      ctx.globalCompositeOperation = 'lighter';
      for (const [a, b] of fireParts(d)) for (let y = a + 60; y < b + 60; y += 170) env.glow('255,92,24', -40, Math.min(y, b - 20), 620, 0.30);
    },
    fire(ctx, d, env) { // above the rocks: the sheet itself
      if (Math.abs(d.x - d.cx) > d.hw + 360) return;
      const p = pictures(), H0 = 720; ctx.translate(d.x, 0); if (d.dir < 0) ctx.scale(-1, 1);
      const sheet = (img, a, b, roll, x, w) => { for (let y = Math.floor((a - roll) / H0) * H0 + roll; y < b; y += H0) { const u = Math.max(a, y), v = Math.min(b, y + H0); if (v - u > 0.5) ctx.drawImage(img, 0, (u - y) / H0 * img.height, img.width, (v - u) / H0 * img.height, x, u, w, v - u); } };
      const parts = fireParts(d), beat = 0.5 + 0.5 * Math.sin(env.t * 9);
      for (const [a, b] of parts) {
        for (const [img, roll, x, w, op, al] of [[p.flameA, env.t * 95, -252 - 10 * beat, 300 + 10 * beat, 'source-over', 1], [p.flameB, -env.t * 150, -190, 234, 'lighter', 0.75]]) {
          ctx.globalCompositeOperation = op; ctx.globalAlpha = al; sheet(img, a + 72, b - 72, roll, x, w);
          for (let i = 0; i < 9; i++) { const k = Math.pow((i + 0.5) / 9, 0.55), lip = x + w, u = w * k; sheet(img, a + i * 8, a + i * 8 + 8.3, roll, lip - u, u); sheet(img, b - i * 8 - 8.3, b - i * 8, roll, lip - u, u); } // it narrows to a point at a gap
        }
      }
      for (const [a, b] of parts) for (const [y, s] of [[a, -1], [b, 1]]) { // white-hot where it ends, so a gap can be seen from across the screen
        if (y < d.cy - d.hh - 60 || y > d.cy + d.hh + 60) continue;
        const f = 0.85 + 0.15 * Math.sin(env.t * 23 + y);
        ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 2; i++) { const z = (46 - 10 * i) * (0.92 + 0.12 * Math.sin(env.t * 11 + i * 2 + y)); ctx.save(); ctx.translate(6 - i * 40, y - s * 6); ctx.rotate(env.t * (1.3 + i) * s); ctx.globalAlpha = 0.95 - 0.25 * i; ctx.drawImage(p.fire[i & 1], -z, -z, 2 * z, 2 * z); ctx.restore(); }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; env.glow('255,150,60', 10, y, 270, 0.8 * f); env.glow('255,246,222', 14, y - s * 4, 128, f); env.glow('255,255,250', 14, y - s * 4, 54, f);
      }
      ctx.fillStyle = '#ffc070'; ctx.globalCompositeOperation = 'lighter'; // sparks thrown ahead and up
      for (let i = 0; i < 40; i++) { const u = (env.t * (0.5 + env.hash(i, 1, 3)) + env.hash(i, 2, 3)) % 1, y = d.cy - d.hh + ((env.hash(i, Math.floor(env.t * (0.5 + env.hash(i, 1, 3)) + env.hash(i, 2, 3)), 5)) * 2 * d.hh); if (!parts.some(q => y > q[0] && y < q[1])) continue; const z = 5 * (1 - u); ctx.globalAlpha = 1 - u; ctx.fillRect(30 + 90 * u, y + 40 * u * (i % 2 ? 1 : -1), z, z); }
    },
    // ---- Mother Lode ----
    lodeRock: [ // from the outside in: scorched crust, ore rock, nearly solid metal
      { base: 'STONE', extra: { shape: 'round', stretch: 0.35, cuts: 2, craters: 9, lumps: 0.85, ridge: 0.8, base: [0.17, 0.135, 0.105], dark: [0.045, 0.034, 0.028], light: [0.36, 0.29, 0.22], veins: { color: [1, 0.6, 0.08], width: 0.55, glow: 0.5 }, nuggets: { color: [1, 0.62, 0.1], count: 10, size: 0.07 } } },
      { base: 'ORE', extra: { shape: 'round', stretch: 0.3, craters: 5, lumps: 0.9, ridge: 0.7, veins: { color: [1, 0.64, 0.1], width: 0.95, glow: 0.6 }, nuggets: { color: [1, 0.66, 0.12], count: 34, size: 0.11 } } },
      { base: 'ORE', extra: { shape: 'blocky', stretch: 0.3, craters: 1, lumps: 0.7, base: [0.62, 0.38, 0.09], dark: [0.26, 0.14, 0.04], light: [0.95, 0.68, 0.24], glow: 0.7, veins: { color: [1, 0.8, 0.3], width: 0.9, glow: 0.9 }, nuggets: { color: [1, 0.72, 0.18], count: 60, size: 0.16 } } },
    ],
    // d: { x, y, r, vx, vy, shells }. Its glow, and the dust it drags through the field, so its course can be read from a still.
    lodeUnder(ctx, d, env) {
      const p = pictures(); ctx.globalCompositeOperation = 'lighter'; env.glow('255,170,60', d.x, d.y, d.r * 3.6, 0.42);
      ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.vy, d.vx));
      for (let i = 0; i < 16; i++) { const h = env.hash(i, 3, 8), g = env.hash(i, 7, 2), u = (env.t * (0.28 + 0.2 * g) + h) % 1, y = (h * 2 - 1) * d.r * 0.96, l = 240 + 260 * g; ctx.globalAlpha = 0.75 * Math.sin(Math.PI * u) * (0.5 + 0.5 * g); ctx.save(); ctx.translate(-Math.sqrt(Math.max(0, d.r * d.r - y * y)) * 0.55 - u * 330, y); ctx.scale(1, 1); ctx.drawImage(p.dustTail, -l, -7 - 5 * g, l, 14 + 10 * g); ctx.restore(); }
    },
    lodeOver(ctx, d, env) { // glints on the metal; and, close by, how much of this shell is left
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) { const n = Math.floor(env.t * 0.9 + env.hash(i, 1, 1)), u = (env.t * 0.9 + env.hash(i, 1, 1)) % 1, a = env.hash(i, n, 4) * TAU, q = d.r * 0.8 * Math.sqrt(env.hash(i, n, 6)), k = Math.pow(Math.sin(Math.PI * u), 6); if (k > 0.05) env.glow('255,226,150', d.x + Math.cos(a) * q, d.y + Math.sin(a) * q, 60, 0.9 * k); }
      if (d.near <= 0) return;
      const R = d.r + 30; ctx.lineCap = 'butt'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,206,110,' + (0.18 * d.near).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(d.x, d.y, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,130,' + (0.6 * d.near).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(d.x, d.y, R, -TAU / 4, -TAU / 4 + TAU * d.k); ctx.stroke();
      for (let i = 0; i < d.shells; i++) { ctx.fillStyle = 'rgba(255,224,150,' + d.near.toFixed(3) + ')'; ctx.fillRect(d.x - d.shells * 9 + i * 18 + 3, d.y - R - 18, 12, 7); }
    },
    // ---- Carom ----
    // Where a Drum or a Bollard will go if the ship keeps its course. d: { x, y, ux, uy, len, kind, end { x, y, r, does }, nx, ny }
    knock(ctx, d, env) {
      const rgb = d.good ? '125,255,176' : d.kind === 'drum' ? '255,220,60' : '170,214,255', x = d.nx(d.x), y = d.ny(d.y); // green: it lands on something that matters
      ctx.globalCompositeOperation = 'lighter'; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(d.uy, d.ux));
      ctx.strokeStyle = 'rgba(' + rgb + ',0.30)'; ctx.lineWidth = 2; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(52, s * 40); ctx.lineTo(Math.max(52, d.len), s * 40); } ctx.stroke(); // the width it will sweep
      ctx.lineJoin = 'miter'; ctx.lineWidth = 6; // heavy arrowheads, sliding the way it goes
      for (let q = 60 + (env.t * 260) % 64; q < d.len; q += 64) { const a = Math.min(1, (q - 50) / 60) * Math.min(1, (d.len - q) / 60) * (d.end ? 1 : 1 - 0.7 * q / d.len); ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.9 * Math.max(0, a)).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(q - 13, -17); ctx.lineTo(q, 0); ctx.lineTo(q - 13, 17); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(' + rgb + ',0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 50, 0, TAU); ctx.stroke();
      if (d.end) { // what it will do there: broken ring nothing, one ring a crack, two rings and light it opens
        const ex = d.nx(d.end.x), ey = d.ny(d.end.y), R = d.end.r + 16; if (d.end.does === 2) env.glow('255,226,120', ex, ey, d.end.r * 4, 0.45 + 0.2 * Math.sin(env.t * 14));
        ctx.lineWidth = d.end.does ? 5 : 3; if (!d.end.does) ctx.setLineDash([10, 14]); ctx.beginPath(); ctx.arc(ex, ey, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        if (d.end.does === 2) { ctx.beginPath(); ctx.arc(ex, ey, R + 13, 0, TAU); ctx.stroke(); }
      }
    },
    drumTrack(ctx, d, env) { // its shadow, and the dust it raises when it runs
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(d.x + 11, d.y + 10, d.r * 1.04, d.r * 1.0, 0, 0, TAU); ctx.fill();
      const sp = Math.hypot(d.vx, d.vy); if (sp < 120) return;
      const p = pictures(), k = Math.min(1, sp / 700), l = 330 * k; ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.vy, d.vx)); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65 * k; ctx.drawImage(p.dustTail, -l, -d.r * 1.05, l, d.r * 2.1); if (sp > 300) { ctx.globalAlpha = 0.8 * Math.min(1, (sp - 300) / 300); ctx.drawImage(p.streakGold, -l * 0.8, -d.r * 0.8, l * 0.8, d.r * 1.6); }
    },
    vaultScar(ctx, d) { // the slab an opened Vault stood on, fading. d: { x, y, a, k 0..1 }
      ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.globalAlpha = 0.8 * (1 - d.k); ctx.fillStyle = '#14110d'; ctx.strokeStyle = 'rgba(255,200,90,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58); } ctx.closePath(); ctx.fill(); ctx.stroke();
    },
    // ---- Bollard ----
    domeFloor(ctx, d) { const p = pictures(), R = d.r * (0.9 + 0.1 * d.k); ctx.globalAlpha = 0.9 * d.k; ctx.drawImage(p.domeFloor, d.x - R * 1.04, d.y - R * 1.04, R * 2.08, R * 2.08); },
    dome(ctx, d, env) { // d: { x, y, r, k (how far it is up), up, down (seconds left), rip 0..1, ripA, hurt }
      const p = pictures(); ctx.translate(d.x, d.y);
      if (d.k > 0.02) {
        const R = d.r * (0.9 + 0.1 * d.k); ctx.globalAlpha = d.k; ctx.drawImage(p.dome, -R * 1.04, -R * 1.04, R * 2.08, R * 2.08);
        ctx.globalCompositeOperation = 'lighter'; const w = (env.t * 0.35) % 1; ctx.strokeStyle = 'rgba(150,205,255,' + (0.22 * d.k * (1 - w)).toFixed(3) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 46 + (R - 46) * w, 0, TAU); ctx.stroke(); // it is fed from the post
        if (d.rip > 0) { env.glow('215,238,255', Math.cos(d.ripA) * R, Math.sin(d.ripA) * R, 150, 0.95 * d.rip); ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(225,242,255,' + (d.rip * (0.95 - 0.28 * i)).toFixed(3) + ')'; ctx.lineWidth = 7 - 2 * i; const s = 0.10 + 0.13 * i + 0.1 * (1 - d.rip); ctx.beginPath(); ctx.arc(0, 0, R - 7 * i, d.ripA - s, d.ripA + s); ctx.stroke(); } }
      } else if (d.down > 0) { // down: only the ground ring is left, and it fills as the dome comes back
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(150,195,235,0.20)'; ctx.lineWidth = 2; ctx.setLineDash([8, 22]); ctx.beginPath(); ctx.arc(0, 0, d.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(180,220,255,0.75)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 58, -TAU / 4, -TAU / 4 + TAU * clamp01(1 - d.down / 3)); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter'; env.glow('150,205,255', 0, 0, 90, 0.2 + 0.6 * d.k); if (d.hurt > 0.05) env.glow('255,120,60', 0, 0, 110, 0.7 * d.hurt);
    },
    // ---- The Sink ----
    sinkRock: [{ base: 'BASALT', extra: { shape: 'round', stretch: 0.06, craters: 0, lumps: 0.09, grain: 0.35, base: [0.006, 0.006, 0.008], dark: [0.002, 0.002, 0.003], light: [0.018, 0.017, 0.018], glow: 0 } }], // black, smooth and round: nothing else in the field is
    // d: { x, y, r, reach, turn, eat }. Three rings of grit, the inner ones faster, as the rocks go.
    sink(ctx, d, env) {
      const p = pictures(); ctx.translate(d.x, d.y); if (d.turn < 0) ctx.scale(1, -1);
      const gr = ctx.createRadialGradient(0, 0, d.r, 0, 0, d.reach); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, d.reach, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const R = [230, 400, 610][i]; ctx.save(); ctx.rotate(env.t * [1.9, 1.05, 0.5][i]); ctx.globalAlpha = [1, 0.9, 0.8][i]; ctx.drawImage(p.grit[i], -R, -R, 2 * R, 2 * R); ctx.restore(); }
      env.glow('255,150,70', 0, 0, d.r * 4.2, 0.5 + 0.5 * d.eat); env.glow('255,214,160', 0, 0, d.r * 2.9, 0.75 + 0.25 * d.eat);
      ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(200,184,160,0.20)'; ctx.lineWidth = 2; ctx.setLineDash([14, 18]); ctx.lineDashOffset = -env.t * 60; ctx.beginPath(); ctx.arc(0, 0, d.reach, 0, TAU); ctx.stroke(); ctx.setLineDash([]); // how far it reaches
    },
    sinkOver(ctx, d, env) { // the hot ring where the grit lands on it
      const sh = ctx.createRadialGradient(d.x + d.r * 0.34, d.y + d.r * 0.32, d.r * 0.2, d.x + d.r * 0.2, d.y + d.r * 0.19, d.r * 1.3); sh.addColorStop(0, 'rgba(3,3,5,0.97)'); sh.addColorStop(0.72, 'rgba(3,3,5,0.9)'); sh.addColorStop(1, 'rgba(3,3,5,0.25)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 1, 0, TAU); ctx.fill(); // black, with a sliver of light on the upper left
      ctx.globalCompositeOperation = 'lighter'; const k = 0.5 + 0.5 * Math.sin(env.t * 2.3);
      ctx.strokeStyle = 'rgba(255,226,180,' + (0.62 + 0.15 * k + 0.23 * d.eat).toFixed(3) + ')'; ctx.lineWidth = 4 + 5 * d.eat; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 2, 0, TAU); ctx.stroke();
      const hz = ctx.createRadialGradient(d.x, d.y, d.r, d.x, d.y, d.r * 1.55); hz.addColorStop(0, 'rgba(255,170,90,' + (0.42 + 0.4 * d.eat).toFixed(3) + ')'); hz.addColorStop(0.35, 'rgba(255,130,60,' + (0.13 + 0.25 * d.eat).toFixed(3) + ')'); hz.addColorStop(1, 'rgba(255,110,50,0)'); ctx.fillStyle = hz; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 1.55, 0, TAU); ctx.arc(d.x, d.y, d.r, 0, TAU, true); ctx.fill();
    },
    // Volatile rocks (Powder Field): the looks of the rock that bursts after it breaks. Each entry is a base stone
    // ('STONE', 'BASALT', 'SLATE' or 'ORE') and the same options the other rocks use (see ROCK_KINDS in index.html
    // and the builder in rock3d.js). Colours are linear RGB 0..1.
    // The idea: a black crust that no longer holds. Molten boils push out through it, joined by glowing splits.
    volatile: [
      { base: 'BASALT', extra: Object.assign({}, CRUST, { shape: 'round', craters: 1, lumps: 0.8, ridge: 0.6, veins: { color: SPLIT, width: 0.6, glow: 2.8 }, nuggets: { color: BOIL, count: 9, size: 0.19 } }) },
      { base: 'BASALT', extra: Object.assign({}, CRUST, { shape: 'blocky', craters: 0, lumps: 0.6, veins: { color: SPLIT, width: 0.9, glow: 2.8 }, nuggets: { color: BOIL, count: 5, size: 0.24 } }) },
      { base: 'BASALT', extra: Object.assign({}, CRUST, { shape: 'twin', craters: 1, lumps: 0.8, ridge: 0.7, veins: { color: SPLIT, width: 0.75, glow: 2.8 }, nuggets: { color: BOIL, count: 12, size: 0.15 } }) },
    ],
    gravel: ['#2a201e', '#171211', '#ff4a1a', '#ffb066'], // the colours of the bits a volatile rock breaks into
    ore: '#ff5a3c',                                       // the colour of its ore

    // The fuse: a volatile rock has broken and will burst. d: { x, y, r (burst radius, 140), k (0 just broken .. 1 about to burst) }
    // The full reach is there from the first frame; splits of light run out to it and arrive as it goes off.
    fuse(ctx, d, env) {
      const k = clamp01(d.k), p = pictures(), turn = d.x * 0.006 + d.y * 0.004, S = d.r / 140 * RIM;
      ctx.fillStyle = 'rgba(46,8,2,0.42)'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); // the ground the burst will take
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65 + 0.35 * k;
      ctx.translate(d.x, d.y); ctx.rotate(turn); ctx.drawImage(p.rim, -S, -S, 2 * S, 2 * S);
      const q = S * (0.36 + 0.64 * k);
      ctx.globalAlpha = 0.75 + 0.25 * k; ctx.drawImage(p.jets, -q, -q, 2 * q, 2 * q);
      env.glow('255,80,24', 0, 0, d.r * (0.9 + 0.8 * k), 0.55 + 0.35 * k);
      env.glow('255,232,190', 0, 0, d.r * (0.42 + 0.40 * k), 0.8 + 0.2 * k);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; // the crust, pushed apart
      for (let i = 0; i < 8; i++) { const h = env.hash(i, 4, 6), g = env.hash(i, 5, 2), a = (i + 0.95 * h) / 8 * TAU, far = d.r * (0.13 + 0.09 * g + (0.06 + 0.30 * h) * k), z = d.r * (0.15 + 0.27 * g * g);
        ctx.save(); ctx.rotate(a); ctx.translate(far, 0); ctx.rotate((h - 0.5) * 1.4 * k); ctx.drawImage(p.shards, i * 64, 0, 64, 64, -z / 2, -z / 2, z, z); ctx.restore(); }
    },

    // The burst itself. d: { x, y, r (140), k (0 at the instant .. 1 gone, over 0.5 seconds) }
    // Fire that covers what is behind it and turns to soot. Little of it adds light, so a chain stays readable.
    burst(ctx, d, env) {
      const k = clamp01(d.k), p = pictures(), out = 1 - Math.pow(1 - Math.min(1, 0.16 + k), 5), s0 = Math.round(d.x * 0.1) + 7 * Math.round(d.y * 0.1);
      const heat = clamp01(1.15 - k * 4), red = clamp01(k * 6) * clamp01(1.9 - k * 3.4), dark = clamp01(k * 5) * clamp01((1 - k) * 1.9);
      ctx.translate(d.x, d.y);
      const v = s0 & 1, z = d.r / 0.8 * mix(0.42, 1, out);
      for (let pass = 0; pass < 3; pass++) { // soot, then dull red over it, then fire on top: it cools through red
        const a = pass === 2 ? heat : pass ? red : dark * 0.75; if (a <= 0) continue;
        const q = z * (pass ? 1 : 1.06); ctx.globalAlpha = Math.min(1, a);
        ctx.save(); ctx.rotate(s0 % 6.28 + (pass ? 0.12 : -0.1) * k); ctx.drawImage((pass === 2 ? p.fire : pass ? p.ember : p.soot)[v], -q, -q, 2 * q, 2 * q); ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      const f = clamp01(1 - k * 2);
      if (f > 0) { // the shock is at the full reach almost at once: that is where it hurts
        const R = d.r * Math.min(1, 0.86 + k * 2);
        ctx.globalAlpha = f * f; ctx.save(); ctx.rotate(s0 % 6); ctx.drawImage(p.shock, -R, -R, 2 * R, 2 * R); ctx.restore(); ctx.globalAlpha = 1;
        env.glow('255,206,140', 0, 0, d.r * 1.5, 0.6 * f * f);
      }
      if (k < 0.5) { // hot splinters
        const a = 1 - k / 0.5; ctx.strokeStyle = 'rgba(255,196,120,' + (0.9 * a).toFixed(3) + ')'; ctx.lineWidth = 1.3 * a + 0.5; ctx.lineCap = 'round'; ctx.beginPath();
        for (let i = 0; i < 14; i++) { const b = (i + env.hash(i, s0, 9)) / 14 * TAU, q = d.r * out * mix(0.6, 1.02, env.hash(i, s0, 11)), l = 34 * a * (0.4 + env.hash(i, s0, 12)), c = Math.cos(b), s = Math.sin(b); ctx.moveTo(c * (q - l), s * (q - l)); ctx.lineTo(c * q, s * q); }
        ctx.stroke();
      }
    },

    // The Slipstream: a band of moving dust. Called once per frame, under the rocks, for the part that is on screen.
    // d: { x0, x1 (the span of x to draw, already padded), yc(x) (the band's centre line at x), slope(x) (dy/dx there),
    //      half (half the band's width, 210), speed (380 u/s), dir (+1 flows toward +x, -1 toward -x), t }
    // One painted stretch of river, cut into upright slices that are slid along and sheared to follow the bend.
    stream(ctx, d, env) {
      const p = pictures(), n = TILE / CUT, sw = p.river.width / n, sh = p.river.height;
      const tall = REACH * d.half / 210 * 1.05; // the band is measured across the flow; on the slopes that is a little more, upright
      const shift = ((d.t * d.speed * 0.95 * d.dir) % TILE + TILE) % TILE;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7;
      for (let i = Math.floor((d.x0 - shift) / CUT); i <= Math.ceil((d.x1 - shift) / CUT); i++) {
        const x = i * CUT + shift, y0 = d.yc(x), y1 = d.yc(x + CUT), m = ((i % n) + n) % n;
        ctx.save();
        if (d.dir > 0) { ctx.transform(1, (y1 - y0) / CUT, 0, 1, x, y0); ctx.drawImage(p.river, m * sw, 0, sw, sh, 0, -tall, CUT, 2 * tall); }
        else { ctx.transform(-1, (y0 - y1) / CUT, 0, 1, x + CUT, y1); ctx.drawImage(p.river, (n - 1 - m) * sw, 0, sw, sh, 0, -tall, CUT, 2 * tall); }
        ctx.restore();
      }
    },
    // ---------- Cairn ----------
    // While it gathers: dust and grit streaming in from all round. d: { x, y, r (how far it reaches), rad (its heap), k (1 .. 0 as it ends) }
    cairnPull(ctx, d, env) {
      const p = pictures(); ctx.globalCompositeOperation = 'lighter'; const N = 54;
      for (let i = 0; i < N; i++) {
        const h = env.hash(i, 3, 7), sp = 0.16 + 0.10 * env.hash(i, 5, 2), u = (env.t * sp + h) % 1, lap = Math.floor(env.t * sp + h), a = env.hash(i, lap, 11) * TAU + 0.55 * u, r = mix(d.r, d.rad * 0.8, u * u * 0.45 + u * 0.55), len = mix(60, 190, u);
        const x = d.x + Math.cos(a) * r, y = d.y + Math.sin(a) * r, m = a + Math.PI + 0.35;
        ctx.save(); ctx.translate(x, y); ctx.rotate(m); ctx.globalAlpha = 0.62 * d.k * Math.min(1, u * 5) * Math.min(1, (1 - u) * 6); ctx.drawImage(p.dustTail, -len, -4, len, 8 + 6 * env.hash(i, 9, 1)); ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(214,180,140,' + (0.13 * d.k).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.setLineDash([4, 26]); ctx.lineDashOffset = env.t * 40; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    },
    // The clench: where the rocks are about to fly, and the two openings. d: { x, y, rad, gaps (two angles), open (their width), k 0..1 }
    cairnFan(ctx, d, env) {
      const k = clamp01(d.k), hw = d.open / 2, g = d.gaps.map(a => ((a % TAU) + TAU) % TAU).sort((a, b) => a - b), R = d.rad + 60 + 560 * (1 - Math.pow(1 - k, 2)), hot = k > 0.7 ? 0.5 + 0.5 * Math.sin(env.t * 40) : 0;
      ctx.translate(d.x, d.y);
      for (let i = 0; i < 2; i++) { // the two arcs that will be full of rock
        const a0 = g[i] + hw, a1 = (i ? g[0] + TAU : g[1]) - hw; if (a1 <= a0) continue;
        const gr = ctx.createRadialGradient(0, 0, d.rad * 0.6, 0, 0, R); gr.addColorStop(0, 'rgba(255,92,30,' + (0.27 + 0.16 * hot).toFixed(3) + ')'); gr.addColorStop(0.7, 'rgba(255,80,26,0.09)'); gr.addColorStop(1, 'rgba(255,80,26,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a1); ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,140,70,' + (0.28 + 0.3 * k).toFixed(3) + ')'; ctx.lineWidth = 3; ctx.beginPath(); // teeth, all pointing out
        const n = Math.max(2, Math.round((a1 - a0) / 0.21)); for (let q = 0; q <= n; q++) { const a = mix(a0 + 0.05, a1 - 0.05, q / n); for (let w = 0; w < 3; w++) { const r = d.rad + 34 + ((w + env.t * 2.4) % 3) * 90 * (0.35 + 0.65 * k); ctx.moveTo(Math.cos(a - 0.035) * r, Math.sin(a - 0.035) * r); ctx.lineTo(Math.cos(a) * (r + 20), Math.sin(a) * (r + 20)); ctx.lineTo(Math.cos(a + 0.035) * r, Math.sin(a + 0.035) * r); } }
        ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const a of d.gaps) { // the openings: clear lanes with cool edges
        const cool = ctx.createRadialGradient(0, 0, d.rad, 0, 0, d.rad + 420); cool.addColorStop(0, 'rgba(90,200,235,0.20)'); cool.addColorStop(1, 'rgba(90,200,235,0)'); ctx.fillStyle = cool; ctx.beginPath(); ctx.arc(0, 0, d.rad + 420, a - hw, a + hw); ctx.arc(0, 0, d.rad + 24, a + hw, a - hw, true); ctx.closePath(); ctx.fill();
        for (const s of [-1, 1]) { const q = a + s * hw, gr = ctx.createLinearGradient(Math.cos(q) * d.rad, Math.sin(q) * d.rad, Math.cos(q) * (d.rad + 460), Math.sin(q) * (d.rad + 460)); gr.addColorStop(0, 'rgba(150,240,255,0.95)'); gr.addColorStop(1, 'rgba(150,240,255,0)'); ctx.strokeStyle = gr; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(Math.cos(q) * (d.rad + 10), Math.sin(q) * (d.rad + 10)); ctx.lineTo(Math.cos(q) * (d.rad + 460), Math.sin(q) * (d.rad + 460)); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(170,244,255,0.75)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, d.rad + 24, a - hw, a + hw); ctx.stroke();
      }
    },
    // The bare core on the run. d: { x, y, r, vx, vy, k (time left 1..0), hot (it can be hurt) }
    cairnRun(ctx, d, env) {
      const p = pictures(), sp = Math.hypot(d.vx, d.vy), a = Math.atan2(d.vy, d.vx), l = Math.min(330, sp * 0.5); ctx.globalCompositeOperation = 'lighter';
      if (sp > 60) { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(a); ctx.globalAlpha = d.hot ? 0.9 : 0.35; ctx.drawImage(p.streak, -l, -34, l, 68); ctx.globalAlpha = 1; ctx.restore(); }
      if (!d.hot) return;
      ctx.strokeStyle = 'rgba(255,214,150,0.95)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 26, -TAU / 4, -TAU / 4 + TAU * d.k); ctx.stroke(); // how long it stays bare
      env.glow('255,170,80', d.x, d.y, 230, 0.4 + 0.12 * Math.sin(env.t * 14));
    },
    // ---------- Scrambler ----------
    // The thin line that comes before the beam. d: { x, y, ux, uy, len, k 0..1, held (it has stopped turning), h 0..1 through that last moment }
    scramLine(ctx, d, env) {
      const k = clamp01(d.k), blink = d.held ? 0.5 + 0.5 * Math.cos(d.h * TAU * 3) : 0; ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.uy, d.ux)); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,60,96,' + (d.held ? 0.20 + 0.22 * blink : 0.05 + 0.07 * k).toFixed(3) + ')'; ctx.fillRect(0, -21, d.len, 42); // as wide as what will burn
      ctx.strokeStyle = 'rgba(255,120,140,' + (d.held ? 0.95 : 0.22 + 0.3 * k).toFixed(3) + ')'; ctx.lineWidth = d.held ? 3 : 1.5; for (const s of [-21, 21]) { ctx.beginPath(); ctx.moveTo(18, s); ctx.lineTo(d.len, s); ctx.stroke(); } // its two edges
      if (d.held) { ctx.strokeStyle = 'rgba(255,60,90,0.6)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d.len, 0); ctx.stroke(); } else { ctx.setLineDash([22, 12]); ctx.lineDashOffset = -env.t * 260; }
      ctx.strokeStyle = d.held ? '#fff0f0' : 'rgba(255,120,144,' + (0.65 + 0.35 * k).toFixed(3) + ')'; ctx.lineWidth = d.held ? 4.5 : 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d.len, 0); ctx.stroke(); ctx.setLineDash([]);
      if (d.held) { ctx.strokeStyle = 'rgba(255,226,226,0.95)'; ctx.lineWidth = 4; for (const s of [-1, 1]) for (let x = 90; x < d.len - 20; x += 130) { const y = s * (30 + 26 * d.h); ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x, y + s * 11); ctx.lineTo(x + 12, y); ctx.stroke(); } } // arrows that say: off this line, to either side
      env.glow('255,80,110', 4, 0, 26 + 100 * k, 0.4 + 0.6 * k); env.glow('255,226,226', 4, 0, 12 + 40 * k * k, k);
      ctx.strokeStyle = 'rgba(255,190,200,' + (0.4 + 0.6 * k).toFixed(3) + ')'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(4, 0, mix(74, 13, k), 0, TAU); ctx.stroke(); // a ring that closes on the mouth
    },
    // What a sweeping beam is going to cross, and which way. d: as above, turn: the angle still to go, with its sign
    scramSweep(ctx, d, env) {
      const s = Math.sign(d.turn) || 1, w = Math.abs(d.turn); if (w < 0.02) return; ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.uy, d.ux)); ctx.scale(1, s); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 40, 0, 0, d.len); g.addColorStop(0, 'rgba(255,70,100,' + (0.10 + 0.12 * d.k).toFixed(3) + ')'); g.addColorStop(0.8, 'rgba(255,70,100,' + (0.06 + 0.08 * d.k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,70,100,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, d.len, 0, w); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,150,165,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.moveTo(Math.cos(w) * 40, Math.sin(w) * 40); ctx.lineTo(Math.cos(w) * d.len * 0.94, Math.sin(w) * d.len * 0.94); ctx.stroke(); ctx.setLineDash([]); // where it ends
      ctx.lineWidth = 5; for (const r of [230, 400, 570]) for (let i = 0; i < 4; i++) { const q = (i / 4 + env.t * 0.9) % 1, a = q * w, al = Math.sin(q * Math.PI) * 0.8, z = 13 / r; ctx.strokeStyle = 'rgba(255,176,186,' + al.toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(Math.cos(a - z) * (r - 11), Math.sin(a - z) * (r - 11)); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a - z) * (r + 11), Math.sin(a - z) * (r + 11)); ctx.stroke(); } // arrows that run the way it will go
    },
    // The shield round it. d: { x, y, r, left (seconds, more than all while it is still closing behind a Blast), all, age, hit 0..1 (something meets it), open 0..1 (it has just come down) }
    // Violet glass with a clock round it: one bar for each second, they burn down one after the other, and the last one blinks.
    scramWard(ctx, d, env) {
      const V = '168,120,255', up = clamp01(d.age / 0.16), R = d.r * (d.open ? 1 + 0.5 * d.open : 1.25 - 0.25 * up), shut = d.left > d.all, a = d.open ? 1 - d.open : up; ctx.translate(d.x, d.y);
      const g = ctx.createRadialGradient(0, 0, R * 0.35, 0, 0, R); g.addColorStop(0, 'rgba(' + V + ',0)'); g.addColorStop(0.72, 'rgba(' + V + ',' + ((0.14 + 0.2 * d.hit) * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + V + ',' + ((0.5 + 0.35 * d.hit) * a).toFixed(3) + ')'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.lineCap = 'butt'; ctx.globalAlpha = a; for (const [w, c] of [[7, 'rgba(12,6,26,0.75)'], [3.5, d.hit > 0.05 ? '#ffffff' : '#b896ff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); }
      if (d.open) return; ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(214,196,255,0.4)'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + env.t * 0.35; ctx.moveTo(Math.cos(q) * R * 0.74, Math.sin(q) * R * 0.74); ctx.lineTo(Math.cos(q) * R, Math.sin(q) * R); const p = q + TAU / 6; ctx.moveTo(Math.cos(q) * R * 0.74, Math.sin(q) * R * 0.74); ctx.lineTo(Math.cos(p) * R * 0.74, Math.sin(p) * R * 0.74); } ctx.stroke(); // plates of glass, turning slowly
      if (d.hit > 0.05) env.glow('226,208,255', 0, 0, R * 2.2, 0.3 * d.hit); ctx.globalCompositeOperation = 'source-over';
      const n = Math.round(d.all), q = R + 13, last = d.left < 1, on = shut ? 0.45 + 0.4 * Math.sin(env.t * 30) : last ? 0.55 + 0.45 * Math.cos(d.left * TAU * 4) : 1, gap = 0.07;
      for (let i = 0; i < n; i++) { const from = -TAU / 4 + i / n * TAU + gap, room = TAU / n - 2 * gap, k = clamp01(Math.min(d.left, d.all) * n / d.all - (n - 1 - i)); // the first bar at the top goes first, clockwise
        ctx.strokeStyle = 'rgba(12,6,26,0.8)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(0, 0, q, from - 0.03, from + room + 0.03); ctx.stroke(); ctx.strokeStyle = 'rgba(184,150,255,0.28)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, q, from, from + room); ctx.stroke();
        if (k > 0) { ctx.globalAlpha = a * on; ctx.strokeStyle = last ? '#ffffff' : '#d9c6ff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, q, from + room * (1 - k), from + room); ctx.stroke(); ctx.globalAlpha = a; } }
    },
    // The beam. d: { x, y, ux, uy, len, k 0..1 through the burn, stopped (something is in the way) }
    scramBeam(ctx, d, env) {
      const k = clamp01(d.k), on = Math.min(1, k * 14) * Math.min(1, (1 - k) * 9), fl = 0.86 + 0.14 * Math.sin(env.t * 71) * Math.sin(env.t * 43), L = d.len; ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.uy, d.ux)); ctx.globalCompositeOperation = 'lighter';
      const sheet = (w, rgb, al, fade) => { const g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(' + rgb + ',' + al.toFixed(3) + ')'); g.addColorStop(d.stopped ? 1 : 0.72, 'rgba(' + rgb + ',' + al.toFixed(3) + ')'); if (!d.stopped) g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -w * 0.45); ctx.lineTo(L * 0.05, -w); ctx.lineTo(L, -w * fade); ctx.lineTo(L, w * fade); ctx.lineTo(L * 0.05, w); ctx.lineTo(0, w * 0.45); ctx.closePath(); ctx.fill(); };
      sheet(34 * on, '255,40,80', 0.10 * fl, 1.1); sheet(19 * on, '255,56,92', 0.34 * fl, 1); sheet(9.5 * on, '255,120,130', 0.75 * fl, 0.95); sheet(4.4 * on, '255,240,236', 1, 0.9);
      ctx.strokeStyle = 'rgba(255,150,160,' + (0.55 * on).toFixed(3) + ')'; ctx.lineWidth = 2; for (const s of [-1, 1]) { ctx.beginPath(); for (let x = 0; x <= L; x += 16) { const y = s * 15 * on * Math.sin(x * 0.035 - env.t * 26 + s); if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } // two threads wound round it, running outward
      env.glow('255,70,100', 0, 0, 130 * on, 0.9); env.glow('255,236,232', 0, 0, 52 * on, 1);
      if (d.stopped) { env.glow('255,120,90', L, 0, 150 * on * fl, 0.95); env.glow('255,240,225', L, 0, 60 * on, 1); ctx.strokeStyle = 'rgba(255,200,160,' + (0.8 * on).toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = Math.PI + (env.hash(i, Math.floor(env.t * 24), 3) - 0.5) * 2.4, q = 16 + 46 * env.hash(i, Math.floor(env.t * 24), 8); ctx.moveTo(L + Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(L + Math.cos(a) * q, Math.sin(a) * q); } ctx.stroke(); }
    },
  };
})();
