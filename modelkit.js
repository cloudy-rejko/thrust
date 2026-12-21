// The model kit for Thrust: how hard-surface models are built in code from simple
// solids so they can be lit by the same renderer as the rocks (rockgl.js).
// Model space: nose along +x, +y to starboard (screen down at heading 0), +z toward the viewer.
// A face's "gloss" doubles as a light switch:
//   0..1  ordinary surface: 0 is flat paint, towards 1 is bare polished metal
//   1..2  glows with light channel A (engine, eyes, muzzle), strength = gloss - 1
//   2..3  glows with light channel B (lamps, vents, pickup cores), strength = gloss - 2
// Each model also carries a small top-down map, worked out here from its own shape: how open each spot is to
// the sky (so parts shade the plates they sit on and seams read as dark lines) and where its edges are worn bright.
'use strict';
(function () {
  const UNIT = 30; // model coordinates are divided by this, so depth stays inside one slice

  function Kit(seed) {
    const pos = [], nor = [], col = [], gloss = [], seams = [];
    let rs = seed || 1, X = null;
    const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
    const xf = p => X ? [X.x + p[0] * X.c - p[1] * X.s, X.y + p[0] * X.s + p[1] * X.c, p[2] + X.z] : p;
    function faceN(a, b, c, centre) {
      let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return null;
      nx /= l; ny /= l; nz /= l;
      const mx = (a[0] + b[0] + c[0]) / 3 - centre[0], my = (a[1] + b[1] + c[1]) / 3 - centre[1], mz = (a[2] + b[2] + c[2]) / 3 - centre[2];
      if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; } // normals point away from the part's centre
      return [nx, ny, nz];
    }
    // tris: [a, b, c, color, gloss, normal]. crease: faces that meet at less than this many degrees are shaded as one curved surface.
    function emit(tris, crease) {
      let at = null;
      if (crease) { at = new Map(); for (const t of tris) for (let k = 0; k < 3; k++) { const p = t[k], key = Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50) + ',' + Math.round(p[2] * 50); (at.get(key) || at.set(key, []).get(key)).push(t[5]); } }
      const lim = crease ? Math.cos(crease * Math.PI / 180) : 2;
      for (const t of tris) for (let k = 0; k < 3; k++) {
        const p = t[k], n = t[5]; let nx = n[0], ny = n[1], nz = n[2];
        if (at) { nx = ny = nz = 0; for (const m of at.get(Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50) + ',' + Math.round(p[2] * 50))) if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] >= lim) { nx += m[0]; ny += m[1]; nz += m[2]; }
          const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
        pos.push(p[0] / UNIT, p[1] / UNIT, p[2] / UNIT); nor.push(nx, ny, nz); col.push(t[3][0], t[3][1], t[3][2]); gloss.push(t[4]);
      }
    }
    const K = {
      // rings: lists of [x, y, z] with the same number of points. Joined by panels, capped at both ends.
      loft(rings, color, g, o) {
        o = o || {};
        rings = rings.map(r => r.map(xf));
        let cx = 0, cy = 0, cz = 0, n = 0;
        for (const r of rings) for (const p of r) { cx += p[0]; cy += p[1]; cz += p[2]; n++; }
        const centre = [cx / n, cy / n, cz / n], m = rings[0].length, vary = o.vary === undefined ? 0.06 : o.vary, tris = [];
        const shade = () => { const k = 1 + (rnd() - 0.5) * vary; return [color[0] * k, color[1] * k, color[2] * k]; };
        const add = (a, b, c, cc, gg) => { const nn = faceN(a, b, c, centre); if (nn) tris.push([a, b, c, cc, gg, nn]); };
        for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < m; i++) {
          const a = rings[r][i], b = rings[r][(i + 1) % m], c = rings[r + 1][(i + 1) % m], d = rings[r + 1][i], cc = g > 1 || o.crease ? color : shade();
          add(a, b, c, cc, g); add(a, c, d, cc, g);
        }
        for (const r of [rings[0], rings[rings.length - 1]]) {
          let mx = 0, my = 0, mz = 0; for (const p of r) { mx += p[0]; my += p[1]; mz += p[2]; }
          const mid = [mx / m, my / m, mz / m], cc = g > 1 ? color : (o.cap || color);
          for (let i = 0; i < m; i++) add(mid, r[i], r[(i + 1) % m], cc, o.capGloss === undefined ? g : o.capGloss);
        }
        emit(tris, o.crease || 0);
        return K;
      },
      // outline: [[x, y], ...]. Scaled by s about (cx, 0) and lifted to height z.
      ring(outline, z, s, cx) { cx = cx || 0; return outline.map(p => [cx + (p[0] - cx) * s, p[1] * s, z]); },
      // the outline moved inward by b on every side
      inset(outline, b) {
        const n = outline.length; let area = 0;
        for (let i = 0; i < n; i++) { const p = outline[i], q = outline[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
        const sg = area > 0 ? 1 : -1, out = [];
        for (let i = 0; i < n; i++) {
          const a = outline[(i + n - 1) % n], p = outline[i], c = outline[(i + 1) % n];
          let e1x = p[0] - a[0], e1y = p[1] - a[1], e2x = c[0] - p[0], e2y = c[1] - p[1];
          const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1;
          const n1x = -e1y / l1 * sg, n1y = e1x / l1 * sg, n2x = -e2y / l2 * sg, n2y = e2x / l2 * sg;
          let bx = n1x + n2x, by = n1y + n2y; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
          const k = b / Math.max(0.35, bx * n1x + by * n1y);
          out.push([p[0] + bx * k, p[1] + by * k]);
        }
        return out;
      },
      // a flat plate cut to an outline, from z0 up to z1, with its top edge bevelled by b
      slab(outline, z0, z1, color, g, b, o) {
        b = b === undefined ? Math.min(1, (z1 - z0) * 0.4) : b;
        const lift = (ol, z) => ol.map(p => [p[0], p[1], z]);
        return K.loft(b > 0 ? [lift(outline, z0), lift(outline, z1 - b), lift(K.inset(outline, b), z1)] : [lift(outline, z0), lift(outline, z1)], color, g, o);
      },
      // a box with a bevelled top (and bottom)
      box(x0, x1, y0, y1, z0, z1, color, g, bevel, o) {
        const b = bevel === undefined ? Math.min(x1 - x0, y1 - y0, z1 - z0) * 0.22 : bevel;
        const R = (z, i) => [[x0 + i, y0 + i, z], [x1 - i, y0 + i, z], [x1 - i, y1 - i, z], [x0 + i, y1 - i, z]];
        return K.loft(b > 0 ? [R(z0, b), R(z0 + b, 0), R(z1 - b, 0), R(z1, b)] : [R(z0, 0), R(z1, 0)], color, g, o);
      },
      ngon(n, R, rot) { const o = []; for (let i = 0; i < n; i++) { const a = (rot || 0) + i / n * 6.2832; o.push([Math.cos(a) * R, Math.sin(a) * R]); } return o; },
      // a body that runs along x. stations: [x, half width, half height, centre height]. p: 2 is round, higher is boxier.
      tube(stations, color, g, o) {
        o = o || {};
        const n = o.n || 12, p = o.p || 2, y0 = o.y || 0, e = 2 / p;
        const rings = stations.map(s => { const r = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832, c = Math.cos(a), sn = Math.sin(a);
          r.push([s[0], y0 + s[1] * Math.sign(c) * Math.pow(Math.abs(c), e), (s[3] || 0) + s[2] * Math.sign(sn) * Math.pow(Math.abs(sn), e)]); } return r; });
        return K.loft(rings, color, g, Object.assign({ crease: 55 }, o));
      },
      // an upright round part at (x, y). levels: [z, radius]
      turn(x, y, levels, n, color, g, o) {
        o = o || {};
        return K.loft(levels.map(l => K.ngon(n, l[1], o.rot || 0).map(p => [x + p[0], y + p[1], l[0]])), color, g, Object.assign({ crease: n > 10 ? 50 : 0 }, o));
      },
      ball(x, y, z, R, squash, color, g, n) {
        const lv = []; for (let i = 0; i <= 8; i++) { const a = -1.5708 + i / 8 * 3.1416; lv.push([z + Math.sin(a) * R * squash, Math.max(0.01, Math.cos(a) * R)]); }
        return K.turn(x, y, lv, n || 16, color, g, { crease: 70 });
      },
      // work in a turned and moved frame: everything built inside fn is placed at (x, y, z), turned by yaw
      at(x, y, yaw, fn, z) { const old = X; X = { x, y, z: z || 0, c: Math.cos(yaw), s: Math.sin(yaw) }; fn(); X = old; return K; },
      mirror(fn) { fn(1); fn(-1); return K; },
      // a seam cut into the surface along a line of [x, y] points: it shows as a dark panel line
      seam(pts, w, d) { seams.push({ pts: pts.map(p => { const q = xf([p[0], p[1], 0]); return [q[0], q[1]]; }), w: w || 0.5, d: d || 0.5 }); return K; },
      ringSeam(x, y, R, n, w, d) { const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; pts.push([x + Math.cos(a) * R, y + Math.sin(a) * R]); } return K.seam(pts, w, d); },
      done(o) {
        o = o || {};
        const nv = pos.length / 3, faces = new Array(nv);
        for (let i = 0; i < nv; i++) faces[i] = i;
        return { S: { nv, faces }, pos, nor, col, gloss, meanR: 1 / UNIT, glow: 0, flip: 1, tex: o.plain ? null : shadeMap(pos, gloss, seams, o) };
      },
    };
    return K;
  }

  // The top-down map of a model. First its height at every spot, then from that: how much sky each spot sees
  // (red), and how much it stands proud of what is around it (green), which is where paint wears through.
  function shadeMap(pos, gloss, seams, o) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < pos.length; i += 3) { const x = pos[i] * UNIT, y = pos[i + 1] * UNIT; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const span = Math.max(x1 - x0, y1 - y0) + 4, N = span > 150 ? 512 : span > 40 ? 256 : 128, cell = span / N;
    const ox = (x0 + x1) / 2 - span / 2, oy = (y0 + y1) / 2 - span / 2, H = new Float32Array(N * N).fill(-1e3);
    for (let t = 0; t < pos.length; t += 9) { // the highest surface over each cell
      const ax = (pos[t] * UNIT - ox) / cell, ay = (pos[t + 1] * UNIT - oy) / cell, az = pos[t + 2] * UNIT;
      const bx = (pos[t + 3] * UNIT - ox) / cell, by = (pos[t + 4] * UNIT - oy) / cell, bz = pos[t + 5] * UNIT;
      const cx = (pos[t + 6] * UNIT - ox) / cell, cy = (pos[t + 7] * UNIT - oy) / cell, cz = pos[t + 8] * UNIT;
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), i1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx) - 0.5));
      const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), j1 = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy) - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i + 0.5, py = j + 0.5, u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w = 1 - u - v;
        if (u < -0.02 || v < -0.02 || w < -0.02) continue;
        const z = u * az + v * bz + w * cz; if (z > H[j * N + i]) H[j * N + i] = z;
      }
    }
    for (const s of seams) for (let k = 0; k + 1 < s.pts.length; k++) { // cut the seams in
      const ax = (s.pts[k][0] - ox) / cell, ay = (s.pts[k][1] - oy) / cell, bx = (s.pts[k + 1][0] - ox) / cell, by = (s.pts[k + 1][1] - oy) / cell, hw = Math.max(0.75, s.w / cell / 2);
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      for (let j = Math.max(0, Math.floor(Math.min(ay, by) - hw - 1)); j <= Math.min(N - 1, Math.ceil(Math.max(ay, by) + hw)); j++)
        for (let i = Math.max(0, Math.floor(Math.min(ax, bx) - hw - 1)); i <= Math.min(N - 1, Math.ceil(Math.max(ax, bx) + hw)); i++) {
          const t = Math.max(0, Math.min(1, ((i + 0.5 - ax) * dx + (j + 0.5 - ay) * dy) / l2)), d = Math.hypot(i + 0.5 - ax - dx * t, j + 0.5 - ay - dy * t);
          if (d < hw && H[j * N + i] > -500) H[j * N + i] -= s.d * (1 - 0.5 * d / hw);
        }
    }
    let zlo = 1e9, zhi = -1e9; for (let i = 0; i < H.length; i++) if (H[i] > -500) { if (H[i] < zlo) zlo = H[i]; if (H[i] > zhi) zhi = H[i]; }
    zlo -= 2; const zr = Math.max(1, zhi - zlo);
    const data = new Uint8Array(N * N * 4), steps = [1, 2, 4, 7, 12, 20, 32], DX = [1, 0.707, 0, -0.707, -1, -0.707, 0, 0.707], DY = [0, 0.707, 1, 0.707, 0, -0.707, -1, -0.707];
    const far = (o.reach || 1) * 14 / cell; // contact shade reaches about 14 units
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const h = H[j * N + i], q = (j * N + i) * 4;
      if (h < -500) { data[q] = 255; data[q + 3] = 255; continue; }
      let occ = 0, lower = 0;
      for (let d = 0; d < 8; d++) {
        let top = 0;
        for (const s of steps) { if (s > far) break;
          const ii = Math.round(i + DX[d] * s), jj = Math.round(j + DY[d] * s); if (ii < 0 || jj < 0 || ii >= N || jj >= N) break;
          const g = H[jj * N + ii]; if (g < -500) continue;
          const tn = (g - h - 0.1) / (s * cell); if (tn > top) top = tn; }
        occ += top / Math.sqrt(1 + top * top);
        const ii = Math.round(i + DX[d] * 2), jj = Math.round(j + DY[d] * 2), g = ii < 0 || jj < 0 || ii >= N || jj >= N ? -1e3 : H[jj * N + ii];
        lower += Math.min(1.2, Math.max(0, h - Math.max(g, h - 1.2)));
      }
      data[q] = Math.round(255 * Math.max(0.06, 1 - 1.15 * occ / 8));
      data[q + 1] = Math.round(255 * Math.min(1, Math.max(0, lower / 8 - 0.12) * 1.6) * (occ < 0.5 ? 1 : 0.4));
      data[q + 2] = Math.round(255 * (h - zlo) / zr); // height, for the shadows parts throw on each other
      data[q + 3] = 255;
    }
    return { size: N, data, xf: [ox / UNIT, oy / UNIT, UNIT / span, UNIT / span], z: [zlo / UNIT, zr / UNIT] };
  }

  // Other designs of a model, to choose between in the workshop. v: { id, name, text, build(Kit, opt) } and build returns k.done().
  const variants = {};
  window.THRUST_KIT = { Kit, UNIT, variants, add(name, v) { (variants[name] = variants[name] || []).push(v); } };
})();
