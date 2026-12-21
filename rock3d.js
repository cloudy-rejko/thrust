// Tumbling rocks, rendered the way mid-90s games did it, but generated instead of drawn by hand:
// each rock is a real 3D shape (a sphere pushed into lumps and craters), lit from the upper left,
// and rendered into a strip of frames as it turns once around a tilted axis. In play a rock just
// steps through its frames, so drawing one costs a single drawImage.
'use strict';
(function () {
  const TAU = Math.PI * 2;

  // ---------- noise ----------
  function hash3(x, y, z, s) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise3(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let fx = x - xi, fy = y - yi, fz = z - zi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hash3(xi, yi, zi, s), hash3(xi + 1, yi, zi, s), fx), l(hash3(xi, yi + 1, zi, s), hash3(xi + 1, yi + 1, zi, s), fx), fy),
             l(l(hash3(xi, yi, zi + 1, s), hash3(xi + 1, yi, zi + 1, s), fx), l(hash3(xi, yi + 1, zi + 1, s), hash3(xi + 1, yi + 1, zi + 1, s), fx), fy), fz);
  }
  function fbm(x, y, z, s, oct) {
    let a = 0.5, f = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) { sum += a * noise3(x * f, y * f, z * f, s + i * 17); norm += a; a *= 0.5; f *= 2.03; }
    return sum / norm; // 0..1
  }
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------- a finely divided sphere, shared by every rock ----------
  const SPHERES = {};
  function sphere(level) {
    if (SPHERES[level]) return SPHERES[level];
    const t = (1 + Math.sqrt(5)) / 2;
    let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .map(p => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; });
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let n = 0; n < level; n++) {
      const cache = new Map(), nf = [];
      const mid = (a, b) => {
        const key = a < b ? a * 100000 + b : b * 100000 + a;
        let i = cache.get(key);
        if (i === undefined) {
          const p = [v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]], l = Math.hypot(p[0], p[1], p[2]);
          i = v.length; v.push([p[0] / l, p[1] / l, p[2] / l]); cache.set(key, i);
        }
        return i;
      };
      for (const tri of f) { const a = mid(tri[0], tri[1]), b = mid(tri[1], tri[2]), c = mid(tri[2], tri[0]); nf.push([tri[0], a, c], [tri[1], b, a], [tri[2], c, b], [a, b, c]); }
      f = nf;
    }
    const dirs = new Float32Array(v.length * 3), faces = new Uint32Array(f.length * 3);
    v.forEach((p, i) => { dirs[i * 3] = p[0]; dirs[i * 3 + 1] = p[1]; dirs[i * 3 + 2] = p[2]; });
    f.forEach((t3, i) => { faces[i * 3] = t3[0]; faces[i * 3 + 1] = t3[1]; faces[i * 3 + 2] = t3[2]; });
    return (SPHERES[level] = { level, dirs, faces, nv: v.length, nf: f.length });
  }

  // ---------- build one rock's shape and surface colour ----------
  // look: { base:[r,g,b], dark:[r,g,b], light:[r,g,b] (0..1, the rock's own colours), lumps 0..1, craters (count), grain 0..1,
//         shape: 'round' | 'ovoid' | 'flat' | 'blocky' | 'twin' (default 'round'),
//         veins: { color:[r,g,b], width 0..1, glow 0..1 }  (optional: winding seams of ore or crystal) }
  // level: how finely the sphere is divided (5 = 20480 triangles, 4 = 5120)
  function buildRock(seed, look, level) {
    const S = sphere(level || 5), rnd = rng(seed), n = S.nv;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let sx = 0.82 + 0.36 * rnd(), sy = 0.82 + 0.36 * rnd(), sz = 0.82 + 0.36 * rnd(); // overall squash: potato, not ball
    const shape = look.shape || 'round';
    if (shape === 'ovoid') { sx = 1.55 + 0.4 * rnd(); sy = 0.82 + 0.2 * rnd(); sz = 0.8 + 0.2 * rnd(); }       // long egg
    else if (shape === 'flat') { sx = 1.15 + 0.3 * rnd(); sy = 1.0 + 0.25 * rnd(); sz = 0.5 + 0.12 * rnd(); }   // slab
    else if (shape === 'twin') { sx = 1.6 + 0.25 * rnd(); sy = 0.9 + 0.15 * rnd(); sz = 0.85 + 0.15 * rnd(); }  // two lobes joined at a waist
    const st = look.stretch === undefined ? 1 : look.stretch; // 1 = full shape, lower = closer to round
    sx = 1 + (sx - 1) * st; sy = 1 + (sy - 1) * st; sz = 1 + (sz - 1) * st;
    // blocky rocks: flat faces cut by random planes, like something that was broken off a bigger body
    const cuts = [];
    const nCuts = shape === 'blocky' ? 11 : (look.cuts || 0); // other shapes may have a few shallow breaks
    for (let i = 0; i < nCuts; i++) {
      const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u);
      cuts.push([q * Math.cos(a), q * Math.sin(a), u, shape === 'blocky' ? 0.7 + 0.24 * rnd() : 0.8 + 0.2 * rnd()]);
    }
    const unit = () => { const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u); return [q * Math.cos(a), q * Math.sin(a), u]; };
    // strata: bands of a second tone across the rock. nuggets: raised lumps of metal. spikes: clusters of crystal points.
    const ST = look.strata, sAx = unit();
    const nug = [], NG = look.nuggets;
    if (NG) for (let i = 0; i < NG.count; i++) { const d = unit(), w = NG.size * (0.5 + 0.9 * rnd()); nug.push([d[0], d[1], d[2], w, Math.cos(w)]); }
    const spk = [], SP = look.spikes;
    if (SP) for (let c = 0; c < SP.clusters; c++) {
      const d = unit(), per = 3 + Math.floor(rnd() * 4);
      for (let j = 0; j < per; j++) {
        let x = d[0] + (rnd() - 0.5) * 0.42, y = d[1] + (rnd() - 0.5) * 0.42, z = d[2] + (rnd() - 0.5) * 0.42; const l = Math.hypot(x, y, z) || 1;
        const w = 0.13 + 0.09 * rnd();
        spk.push([x / l, y / l, z / l, w, Math.cos(w), SP.height * (0.45 + 0.75 * rnd())]);
      }
    }
    const lobe = (0.38 + 0.2 * rnd()) * (0.5 + 0.5 * st), waist = (rnd() - 0.5) * 0.3;
    const V = look.veins, gloss = new Float32Array(n);
    const craters = [];
    for (let i = 0; i < look.craters; i++) {
      const u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - u * u);
      craters.push([s * Math.cos(a), s * Math.sin(a), u, 0.16 + 0.3 * rnd() * rnd(), 0.5 + 0.5 * rnd()]);
    }
    let maxR = 0, sumR = 0;
    const cavity = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = S.dirs[i * 3], y = S.dirs[i * 3 + 1], z = S.dirs[i * 3 + 2];
      let r = 1 + look.lumps * 0.62 * (fbm(x * 1.25, y * 1.25, z * 1.25, seed, 3) - 0.5)   // big lumps
                + look.lumps * 0.22 * (fbm(x * 3.6, y * 3.6, z * 3.6, seed + 5, 3) - 0.5)    // knobbly surface
                + look.grain * 0.06 * (fbm(x * 10, y * 10, z * 10, seed + 9, 2) - 0.5);      // fine roughness
      if (look.ridge) { const f = fbm(x * 2.1 + 4, y * 2.1, z * 2.1 + 8, seed + 41, 3), g = 1 - Math.abs(2 * f - 1); r += look.ridge * 0.22 * (g * g - 0.4); } // sharp crests
      let cav = 0;
      for (const c of craters) {
        const d = x * c[0] + y * c[1] + z * c[2];
        if (d < 0.2) continue;
        const t = Math.acos(Math.min(1, d)) / c[3];
        if (t < 1) { const b = (1 - t * t); r -= 0.72 * c[3] * c[4] * b; cav += b * c[4]; }      // bowl
        const e = (t - 1) / 0.14; r += 0.13 * c[3] * c[4] * Math.exp(-e * e);                     // raised rim
      }
      cavity[i] = cav;
      for (const c of cuts) { const d = x * c[0] + y * c[1] + z * c[2]; if (d > 0.05) r = Math.min(r, c[3] / d); }
      if (shape === 'twin') { const d = x - waist; r *= 1 - lobe * Math.exp(-d * d / 0.045); }
      let vein = 0;
      if (V) { // winding seams: the thin bands where a smooth noise field crosses its middle value
        const f = fbm(x * 1.9 + 3, y * 1.9 + 11, z * 1.9 + 5, seed + 77, 3), band = 1 - Math.abs(f - 0.5) * (62 - 34 * V.width);
        vein = band <= 0 ? 0 : band >= 0.55 ? 1 : band / 0.55;
        vein *= 0.45 + 0.55 * Math.min(1, fbm(x * 3 + 9, y * 3, z * 3, seed + 91, 2) * 1.7); // seams thin out and break up
        r -= 0.02 * vein;
      }
      let lump = 0, point = 0;
      for (const g of nug) {
        const d = x * g[0] + y * g[1] + z * g[2];
        if (d <= g[4]) continue;
        const t = Math.acos(Math.min(1, d)) / g[3], b = 1 - t * t;
        r += 0.55 * g[3] * b; if (b > lump) lump = b;
      }
      for (const g of spk) {
        const d = x * g[0] + y * g[1] + z * g[2];
        if (d <= g[4]) continue;
        const t = Math.acos(Math.min(1, d)) / g[3];
        r += g[5] * (1 - t) * (1 - t * 0.35); if (1 - t > point) point = 1 - t;
      }
      lump = Math.min(1, lump * 2.2); const face = Math.min(1, point * 3);
      gloss[i] = Math.max(vein, lump, face);
      const px = x * r * sx, py = y * r * sy, pz = z * r * sz;
      pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
      const rr = Math.hypot(px, py, pz); if (rr > maxR) maxR = rr; sumR += rr;
      // surface colour: mottled between the three tones, darker crater floors, fine speckle
      const m = fbm(x * 2.2 + 7, y * 2.2, z * 2.2, seed + 21, 4), sp = fbm(x * 14, y * 14, z * 14, seed + 33, 2);
      const tone = Math.max(0, Math.min(1, (m - 0.3) * 2.2));
      for (let k = 0; k < 3; k++) {
        let c = look.dark[k] + (look.base[k] - look.dark[k]) * Math.min(1, tone * 2) + (look.light[k] - look.base[k]) * Math.max(0, tone * 2 - 1);
        c *= (0.86 + 0.28 * sp) * (1 - 0.38 * Math.min(1, cav));
        if (ST) { const b = 0.5 + 0.5 * Math.sin((x * sAx[0] + y * sAx[1] + z * sAx[2]) * ST.freq + 1.6 * (m - 0.5)), bb = b * b * b; c *= 1 + (ST.tone[k] - 1) * bb; }
        if (vein > 0) c += (V.color[k] - c) * vein;
        if (lump > 0) c += (NG.color[k] * (0.75 + 0.25 * sp) - c) * lump;
        if (face > 0) c += (SP.color[k] * (0.55 + 0.6 * point) - c) * face;
        col[i * 3 + k] = c;
      }
    }
    // smooth normals from the faces
    const F = S.faces;
    for (let i = 0; i < S.nf; i++) {
      const a = F[i * 3] * 3, b = F[i * 3 + 1] * 3, c = F[i * 3 + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      nor[a] += nx; nor[a + 1] += ny; nor[a + 2] += nz; nor[b] += nx; nor[b + 1] += ny; nor[b + 2] += nz; nor[c] += nx; nor[c + 1] += ny; nor[c + 2] += nz;
    }
    // the sphere's faces wind so that their normals point outward; make sure of it once
    let outward = 0;
    for (let i = 0; i < n; i += 97) outward += nor[i * 3] * pos[i * 3] + nor[i * 3 + 1] * pos[i * 3 + 1] + nor[i * 3 + 2] * pos[i * 3 + 2];
    const flip = outward < 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const l = flip / (Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1);
      nor[i * 3] *= l; nor[i * 3 + 1] *= l; nor[i * 3 + 2] *= l;
    }
    return { S, pos, nor, col, gloss, glow: look.glow !== undefined ? look.glow : V ? V.glow : 0, maxR, meanR: sumR / n, flip };
  }

  // ---------- render one frame ----------
  const GAMMA = new Uint8ClampedArray(2048);
  for (let i = 0; i < 2048; i++) GAMMA[i] = Math.round(255 * Math.pow(i / 2047, 1 / 2.2));
  // light: key from the upper left and toward the viewer, a weak cool fill from the lower right
  const KEY = (() => { const v = [-0.68, -0.64, 0.36], l = Math.hypot(v[0], v[1], v[2]); return v.map(c => c / l); })();
  const FILL = (() => { const v = [0.7, 0.55, 0.25], l = Math.hypot(v[0], v[1], v[2]); return v.map(c => c / l); })();
  const HALF = (() => { const v = [KEY[0], KEY[1], KEY[2] + 1], l = Math.hypot(v[0], v[1], v[2]); return v.map(c => c / l); })();

  function renderFrame(rock, angle, axis, W, img, zbuf, light) {
    const S = rock.S, n = S.nv, F = S.faces;
    const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c, ax = axis[0], ay = axis[1], az = axis[2];
    const m00 = t * ax * ax + c, m01 = t * ax * ay - s * az, m02 = t * ax * az + s * ay;
    const m10 = t * ax * ay + s * az, m11 = t * ay * ay + c, m12 = t * ay * az - s * ax;
    const m20 = t * ax * az - s * ay, m21 = t * ay * az + s * ax, m22 = t * az * az + c;
    const sc = 0.47 * W / rock.maxR, cx = W / 2, cy = W / 2;
    if (!renderFrame.P || renderFrame.P.length !== n * 3) { renderFrame.P = new Float32Array(n * 3); renderFrame.N = new Float32Array(n * 3); }
    const P = renderFrame.P, N = renderFrame.N;
    const p = rock.pos, q = rock.nor, C = rock.col, G = rock.gloss, glow = rock.glow;
    for (let i = 0; i < n; i++) {
      const j = i * 3, x = p[j], y = p[j + 1], z = p[j + 2], nx = q[j], ny = q[j + 1], nz = q[j + 2];
      P[j] = cx + (m00 * x + m01 * y + m02 * z) * sc; P[j + 1] = cy + (m10 * x + m11 * y + m12 * z) * sc; P[j + 2] = m20 * x + m21 * y + m22 * z;
      N[j] = m00 * nx + m01 * ny + m02 * nz; N[j + 1] = m10 * nx + m11 * ny + m12 * nz; N[j + 2] = m20 * nx + m21 * ny + m22 * nz;
    }
    const data = img.data; data.fill(0); zbuf.fill(-1e9);
    const flip = rock.flip;
    for (let f = 0; f < S.nf; f++) {
      const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, d = F[f * 3 + 2] * 3;
      const x0 = P[a], y0 = P[a + 1], x1 = P[b], y1 = P[b + 1], x2 = P[d], y2 = P[d + 1];
      const area = ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)) * flip;
      if (area <= 0) continue; // facing away
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(W - 1, Math.ceil(Math.max(y0, y1, y2)));
      const inv = flip / area;
      for (let py = minY; py <= maxY; py++) for (let px = minX; px <= maxX; px++) {
        const fx = px + 0.5, fy = py + 0.5;
        const w0 = ((x1 - fx) * (y2 - fy) - (x2 - fx) * (y1 - fy)) * inv, w1 = ((x2 - fx) * (y0 - fy) - (x0 - fx) * (y2 - fy)) * inv, w2 = 1 - w0 - w1;
        if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
        const z = w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[d + 2], k = py * W + px;
        if (z <= zbuf[k]) continue;
        zbuf[k] = z;
        let nx = w0 * N[a] + w1 * N[b] + w2 * N[d], ny = w0 * N[a + 1] + w1 * N[b + 1] + w2 * N[d + 1], nz = w0 * N[a + 2] + w1 * N[b + 2] + w2 * N[d + 2];
        const nl = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= nl; ny *= nl; nz *= nl;
        const key = Math.max(0, nx * KEY[0] + ny * KEY[1] + nz * KEY[2]);
        const fill = Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]);
        const g = w0 * G[F[f * 3]] + w1 * G[F[f * 3 + 1]] + w2 * G[F[f * 3 + 2]]; // ore seams are shiny and glow a little
        const spec = Math.pow(Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]), 22) * light.spec * (1 + 7 * g);
        const rim = Math.pow(1 - Math.max(0, nz), 3) * light.rim * (0.35 + 0.65 * key);
        const o = k * 4;
        for (let ch = 0; ch < 3; ch++) {
          const alb = w0 * C[a + ch] + w1 * C[b + ch] + w2 * C[d + ch];
          let v = alb * (light.ambient + g * glow + light.key[ch] * key + light.fill[ch] * fill) + spec + rim * light.rimCol[ch];
          data[o + ch] = GAMMA[v <= 0 ? 0 : v >= 1 ? 2047 : (v * 2047) | 0];
        }
        data[o + 3] = 255;
      }
    }
  }

  // ---------- public: make a rock sprite set ----------
  // opts: { seed, size (px per frame), frames, look, light }.  Returns immediately; frames fill in over the next moments
  // unless opts.sync is true. draw() shows nothing until the first frame exists.
  const DEFAULT_LIGHT = { ambient: 0.045, key: [1.5, 1.42, 1.3], fill: [0.05, 0.075, 0.13], spec: 0.12, rim: 0.2, rimCol: [0.8, 0.9, 1.0] };
  function make(opts) {
    const size = opts.size || 128, frames = opts.frames || 32, ss = 2, W = size * ss;
    const light = Object.assign({}, DEFAULT_LIGHT, opts.light || {});
    const rnd = rng(opts.seed * 7 + 3);
    // tumble axis: mostly in the screen plane so the surface rolls across the silhouette, with a little twist
    const aa = rnd() * TAU, tilt = 0.25 + 0.3 * rnd();
    const axis = [Math.cos(aa) * Math.cos(tilt), Math.sin(aa) * Math.cos(tilt), Math.sin(tilt)];
    const cols = Math.ceil(Math.sqrt(frames)), sheet = document.createElement('canvas');
    sheet.width = cols * size; sheet.height = Math.ceil(frames / cols) * size;
    const sctx = sheet.getContext('2d'); sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
    const big = document.createElement('canvas'); big.width = big.height = W;
    const bctx = big.getContext('2d'), img = bctx.createImageData(W, W), zbuf = new Float32Array(W * W);
    const set = { sheet, size, frames, cols, done: 0, meanFrac: 0.4, spinSign: rnd() < 0.5 ? -1 : 1 };
    let rock = null;
    function one() {
      if (!rock) { rock = buildRock(opts.seed, opts.look, 5); set.meanFrac = 0.47 * rock.meanR / rock.maxR; }
      const k = set.done;
      renderFrame(rock, k / frames * TAU, axis, W, img, zbuf, light);
      bctx.putImageData(img, 0, 0);
      sctx.drawImage(big, 0, 0, W, W, (k % cols) * size, Math.floor(k / cols) * size, size, size); // downsample = smooth edges
      set.done++;
    }
    if (opts.sync) { while (set.done < frames) one(); }
    else (function tick() { const t0 = performance.now(); while (set.done < frames && performance.now() - t0 < 10) one(); if (set.done < frames) setTimeout(tick, 0); })();
    return set;
  }
  // Draw frame `phase` (any number; it wraps) centred at the current origin so that the rock's
  // average outline radius is `radius` world units.
  function draw(ctx, set, phase, radius) {
    if (!set.done) return;
    let k = Math.floor(((phase % 1) + 1) % 1 * set.frames);
    if (k >= set.done) k = set.done - 1;
    const d = radius / set.meanFrac; // on-screen size of the whole frame
    ctx.drawImage(set.sheet, (k % set.cols) * set.size, Math.floor(k / set.cols) * set.size, set.size, set.size, -d / 2, -d / 2, d, d);
  }

  window.THRUST_ROCK3D = { make, draw, build: buildRock };
})();
