// The rocks of the game. ?rocks=plain brings back the ones before (rock3d.js, rockgl.js), which are also the way back on a device that can not do these: ROCKS.on is false then and everything here stands still.
// One look is one file that calls ROCKS.add('b', {...}); there is one, rocks-b.js. How a look is written stands above `S.pick` below, and in design/rock-handover.md. ?crystal=1|2|3|old: which crystals it has; with nothing said, the mix of the game.
//
// How it works. A rock is a sphere of directions with a height for each. The look says the height, the material and into which pieces the rock is cut, as shader code.
// That is worked out once, on the graphics chip, into two cube maps for each shape: N holds the surface normal and the height, M the tone, the ore, how near the next cut is, and how open the
// place is to the sky. In play a pixel of rock is two looks into those maps and up to three more toward the light for the shadows. All rocks of one shape go in one call.
// A rock that breaks is drawn as the pieces it was cut into: the same surface, flying apart along the cracks that were there to see before. The pieces, the chips and the dust are moved by the
// chip, from the numbers written once when the rock broke.
// Nothing here changes the game: it reads the rocks, has a chance of its own (never Math.random), and keeps what it knows of a rock in r.look.
'use strict';
const ROCKS = window.ROCKS = (() => {
  const looks = {}, MAT = ['stone', 'gold', 'rust', 'crystal', 'volatile', 'iron', 'lode', 'sink'];
  const S = { id: '', on: false, progress: 1, looks, add(id, look) { look.id = id; looks[id] = look; }, MAT };
  let gl = null, X = null, V = null, L = null; // the context, instancing, vertex array objects, the look in use
  let now = 0, act = 0;

  // ---------- small helpers ----------
  const rng = s => { s = (s * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  let rs = 1; const ran = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, btw = (a, b) => a + (b - a) * ran(); // the chance of the pictures
  const wrap = (d, w) => d - w * Math.round(d / w);

  // ---------- shader code every look can use ----------
  const HEAD = `
    precision highp float;
    float h1(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
    float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    vec3 h13(float p) { return h33(vec3(p, p * 1.7 + 3.1, p * 0.6 + 11.0)); }
    float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float fbm(vec3 p) { return vn(p) * 0.5 + vn(p * 2.03 + 7.1) * 0.25 + vn(p * 4.1 + 3.7) * 0.125 + vn(p * 8.3 + 1.3) * 0.0625 + 0.03; }
    float ridge(vec3 p) { float a = 1.0 - abs(2.0 * vn(p) - 1.0), b = 1.0 - abs(2.0 * vn(p * 2.1 + 5.0) - 1.0), c = 1.0 - abs(2.0 * vn(p * 4.3 + 9.0) - 1.0); return a * a * 0.6 + b * b * 0.28 + c * c * 0.12; }
    vec3 near3(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9.0, b = 9.0, id = 0.0; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int w = -1; w <= 1; w++) { vec3 g = vec3(float(w), float(y), float(z)), o = h33(i + g) - f + g; float d = dot(o, o); if (d < a) { b = a; a = d; id = h3(i + g); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); } // the nearest and the second nearest of scattered points, and a number of the nearest
    vec3 unit(float p) { vec3 h = h13(p); float z = h.x * 2.0 - 1.0, a = h.y * 6.2832, q = sqrt(max(0.0, 1.0 - z * z)); return vec3(q * cos(a), q * sin(a), z); }
  `;
  // ---------- painting a shape ----------
  const FACES = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]]; // for each side of the cube: outward, along s, along t
  const BAKE_VS = 'attribute vec2 aP; varying vec2 vP; void main() { vP = aP; gl_Position = vec4(aP, 0.0, 1.0); }';
  // Three passes, each a program of its own and each with one call of the dear parts: compilers copy a function into every place that calls it.
  const BAKE = `
    varying vec2 vP; uniform vec3 uA, uS, uTt; uniform float uSeed, uForm, uTex; uniform vec4 uK, uK2; uniform vec4 uG[12]; uniform samplerCube uH;
    //LOOK
    float hAt(vec3 d) { vec4 t = textureCube(uH, d); return 0.4 + 1.2 * (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) / 65535.0; }
    vec3 dirAt(vec2 p) { return normalize(uA + uS * p.x + uTt * p.y); }
    vec3 normalAt(vec3 d) { vec3 a = dirAt(vP + vec2(uTex, 0.0)), b = dirAt(vP - vec2(uTex, 0.0)), c = dirAt(vP + vec2(0.0, uTex)), e = dirAt(vP - vec2(0.0, uTex)), n = normalize(cross(a * hAt(a) - b * hAt(b), c * hAt(c) - e * hAt(e))); return dot(n, d) < 0.0 ? -n : n; }
    void main() { vec3 d = dirAt(vP);
    //PASS
    }`;
  const PASS = [ // the height, sixteen bits of it, and the number of the piece; the normal and the height; the material
    'float r = height(d), h = clamp((r - 0.4) / 1.2, 0.0, 1.0) * 65535.0, hi = floor(h / 256.0); gl_FragColor = vec4(hi / 255.0, floor(h - hi * 256.0) / 255.0, cell(d, r).x / 255.0, 1.0);',
    'gl_FragColor = vec4(normalAt(d) * 0.5 + 0.5, clamp((hAt(d) - 0.4) / 1.2, 0.0, 1.0));',
    `float h = hAt(d); vec3 n = normalAt(d), up = abs(d.y) < 0.8 ? vec3(0, 1, 0) : vec3(1, 0, 0), t = normalize(cross(up, d)), b = cross(d, t), p0 = d * h; float occ = 0.0; // how much of the sky the ground round here takes away
      for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996, r = 0.03 + 0.42 * float(i) / 24.0; vec3 q = normalize(d + (t * cos(a) + b * sin(a)) * r), v = q * hAt(q) - p0; float l = length(v); occ += max(0.0, dot(v / max(l, 1e-3), n) - 0.12) * (1.0 - r); }
      vec4 m = skin(d, h, n); m.b = clamp(cell(d, h).y / 0.25, 0.0, 1.0); m.a = clamp(1.0 - occ / 5.2, 0.0, 1.0); gl_FragColor = clamp(m, 0.0, 1.0);`];
  const ball = {}; function sphere(level) { // an icosahedron divided `level` times
    if (ball[level]) return ball[level]; const t = (1 + Math.sqrt(5)) / 2, v = [], u = p => { const l = Math.hypot(...p); v.push([p[0] / l, p[1] / l, p[2] / l]); return v.length - 1; };
    [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].forEach(u);
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let n = 0; n < level; n++) { const c = new Map(), mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let i = c.get(k); if (i === undefined) { i = u([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]]); c.set(k, i); } return i; };
      f = f.flatMap(([a, b, d]) => { const x = mid(a, b), y = mid(b, d), z = mid(d, a); return [[a, x, z], [b, y, x], [d, z, y], [x, y, z]]; }); }
    return (ball[level] = { v, f }); }
  // GLSL leaves pow of a negative number and smoothstep with its edges the wrong way round undefined. Here on Windows both happen to work; on the iPad's Metal the first gives no number at all. So neither reaches the compiler.
  const SAFE = `
    float sstep(float a, float b, float x) { float q = b - a, t = clamp((x - a) / (abs(q) < 1e-6 ? 1e-6 : q), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
    float spow(float a, float b) { return a > 0.0 ? pow(a, b) : 0.0; } vec3 spow(vec3 a, vec3 b) { return pow(max(a, vec3(1e-7)), b); }
`;
  function shader(type, src) { const s = gl.createShader(type); src = src.replace(/\bsmoothstep\(/g, 'sstep(').replace(/\bpow\(/g, 'spow(').replace(/precision highp float;(\n#endif)?/, m => m + SAFE); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  // Asking a program anything waits until it is made, so nothing is asked here: all are started first and the browser makes them side by side. The first look at `u` asks, and throws if it went wrong.
  let PARA = null; const pending = list => !!PARA && list.some(q => q && !gl.getProgramParameter(q.p, PARA.COMPLETION_STATUS_KHR));
  function program(vs, fs, attribs) { const p = gl.createProgram(), a = shader(gl.VERTEX_SHADER, vs), b = shader(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); attribs.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); let u = null;
    return { p, get u() { if (u) return u; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(p)].join('\n')); u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return u; } }; }
  function cube(size, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, mip ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  const roots = new Float32Array(48), SMALL = 64; let B = null; // what painting needs; thrown away after the last shape
  function bakeStart() { const p = PASS.map(t => program(BAKE_VS, HEAD + '\n#define CRYSTAL ' + (S.crystal === 'mix' ? 2 : parseInt(S.crystal, 10) || 0) + '\n' + BAKE.replace('//LOOK', L.form).replace('//PASS', t), ['aP'])), quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); B = { p, quad, fb: gl.createFramebuffer(), low: cube(SMALL), high: {}, px: new Uint8Array(6 * SMALL * SMALL * 4), va: V.createVertexArrayOES() }; V.bindVertexArrayOES(B.va); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); V.bindVertexArrayOES(null); }
  function bakeEnd() { gl.deleteTexture(B.low); for (const k in B.high) gl.deleteTexture(B.high[k]); gl.deleteFramebuffer(B.fb); gl.deleteBuffer(B.quad); B.p.forEach(p => gl.deleteProgram(p.p)); V.deleteVertexArrayOES(B.va); B = null; }
  function sides(tex, size, pass, read) { const { p, u } = B.p[pass], q = B.q, k = q.k || []; gl.useProgram(p); gl.uniform1i(u.uH || null, 0); gl.uniform1f(u.uSeed || null, q.seed); gl.uniform1f(u.uForm || null, q.form || 0); gl.uniform4f(u.uK || null, k[0] || 0, k[1] || 0, k[2] || 0, k[3] || 0); gl.uniform4f(u.uK2 || null, k[4] || 0, k[5] || 0, k[6] || 0, k[7] || 0); gl.uniform1f(u.uTex || null, 2 / size); if (u.uG) { roots.fill(0); (q.roots || []).slice(0, 12).forEach((g, i) => roots.set(g, i * 4)); gl.uniform4fv(u.uG, roots); } gl.viewport(0, 0, size, size);
    FACES.forEach((f, i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, tex, 0); gl.uniform3fv(u.uA, f[0]); gl.uniform3fv(u.uS, f[1]); gl.uniform3fv(u.uTt, f[2]); gl.drawArrays(gl.TRIANGLES, 0, 3); if (read) gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, B.px.subarray(i * size * size * 4)); }); }
  function look3(d) { // the height and the piece in a direction, from the small cube
    const a = Math.abs(d[0]), b = Math.abs(d[1]), c = Math.abs(d[2]), i = a >= b && a >= c ? (d[0] > 0 ? 0 : 1) : b >= c ? (d[1] > 0 ? 2 : 3) : d[2] > 0 ? 4 : 5, F = FACES[i], m = Math.max(a, b, c), dot = q => (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / m, x = (dot(F[1]) * 0.5 + 0.5) * SMALL - 0.5, y = (dot(F[2]) * 0.5 + 0.5) * SMALL - 0.5;
    const at = (u, v) => (i * SMALL * SMALL + Math.min(SMALL - 1, Math.max(0, v)) * SMALL + Math.min(SMALL - 1, Math.max(0, u))) * 4, h = o => 0.4 + 1.2 * (B.px[o] * 256 + B.px[o + 1]) / 65535, u0 = Math.floor(x), v0 = Math.floor(y), fx = x - u0, fy = y - v0;
    return [(h(at(u0, v0)) * (1 - fx) + h(at(u0 + 1, v0)) * fx) * (1 - fy) + (h(at(u0, v0 + 1)) * (1 - fx) + h(at(u0 + 1, v0 + 1)) * fx) * fy, B.px[at(Math.round(x), Math.round(y)) + 2]]; }
  function mesh(data, idx) { const v = gl.createBuffer(), e = gl.createBuffer(), va = V.createVertexArrayOES(); V.bindVertexArrayOES(va); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); } for (let i = 3; i < 8; i++) { gl.enableVertexAttribArray(i); X.vertexAttribDivisorANGLE(i, 1); } V.bindVertexArrayOES(null); S.memory += data.length * 4 + idx.length * 2; return { va, v, e, n: idx.length }; }
  function whole1(f, own) { // no splinters: a piece of a few triangles, and a triangle that hangs on by one side, go to the neighbour
    const by = new Map(), near = f.map(() => []); f.forEach((t, i) => { for (let j = 0; j < 3; j++) by.set(t[j] * 65536 + t[(j + 1) % 3], i); }); f.forEach((t, i) => { for (let j = 0; j < 3; j++) near[i].push(by.get(t[(j + 1) % 3] * 65536 + t[j])); });
    for (let n = 0; n < 14; n++) { const count = new Map(); for (const c of own) count.set(c, (count.get(c) || 0) + 1); const min = f.length / 90; let moved = 0; own = own.map((c, i) => { const a = near[i].map(k => own[k]), few = count.get(c) < min, o = a.filter(x => x !== c); if (!o.length || (!few && o.length < 2)) return c; let best = c, bn = -1; for (const x of o) if (count.get(x) > bn) { bn = count.get(x); best = x; } if (!few && !(o.length === 3 || o[0] === o[1])) return c; moved++; return best; }); if (!moved) break; } return own; }
  // Crystals: bodies of flat faces that stand on a rock. body: [faces], a face is a flat polygon of points. Each face goes in as a fan round its middle: aP.w holds two things for the pixels: 2.5 and 8 for each of 32 numbers a face can have, and up to 6 for how far this place is from its edges.
  function facets(body, data, idx, c, own) { const mid = [0, 0, 0]; let n = 0; for (const f of body) for (const p of f) { for (let i = 0; i < 3; i++) mid[i] += p[i]; n++; } for (let i = 0; i < 3; i++) mid[i] /= n;
    for (let f of body) { const m = [0, 1, 2].map(i => f.reduce((s, p) => s + p[i], 0) / f.length), u = f[1].map((x, i) => x - f[0][i]), v = m.map((x, i) => x - f[0][i]); let k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...k) || 1; k = k.map(x => x / l); if (k.reduce((s, x, i) => s + x * (m[i] - mid[i]), 0) < 0) { k = k.map(x => -x); f = f.slice().reverse(); }
      let near = 9; f.forEach((a, i) => { const b = f[(i + 1) % f.length], e = b.map((x, j) => x - a[j]), w = m.map((x, j) => x - a[j]), el = Math.hypot(...e) || 1, h = (e[0] * w[0] + e[1] * w[1] + e[2] * w[2]) / el; near = Math.min(near, Math.sqrt(Math.max(0, w[0] * w[0] + w[1] * w[1] + w[2] * w[2] - h * h))); });
      const at = data.length / 12, put = (p, w) => data.push(...p, w, ...k, 0, ...(c || [0, 0, 0]), own || 0), face = 2.5 + 8 * Math.floor(32 * (0.5 + 0.49999 * Math.sin(k[0] * 91.7 + k[1] * 47.3 + k[2] * 23.9 + m[0] * 13.1))); put(m, face + Math.min(6, near * 7)); for (const p of f) put(p, face); for (let i = 0; i < f.length; i++) idx.push(at, at + 1 + i, at + 1 + (i + 1) % f.length); } }
  function shape(q) { // q: one entry of look.shapes. Paints its maps and builds its meshes
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); B.q = q; V.bindVertexArrayOES(B.va); gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    const rnd0 = rng(q.seed + 77), plan = q.grows && L.grow ? L.grow(q, rnd0) : null; q.roots = plan ? plan.roots : null; const res = q.res || [0, 64, 128, 256][q.size], half = Math.max(64, res >> 1); sides(B.low, SMALL, 0, true); const high = B.high[res] = B.high[res] || cube(res); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); sides(high, res, 0);
    const N = cube(res, true), M = cube(half, true); gl.bindTexture(gl.TEXTURE_CUBE_MAP, high); sides(N, res, 1); sides(M, half, 2); for (const t of [N, M]) { gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); } S.memory += (res * res + half * half) * 32;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); V.bindVertexArrayOES(null);
    // how large it looks: the outline from three sides, set against the circle the game reckons with
    const low = sphere(3), P = low.v.map(d => { const h = look3(d)[0]; return [d[0] * h, d[1] * h, d[2] * h]; }), crystals = plan ? plan.bodies(d => look3(d)[0]) : []; for (const b of crystals) for (const f of b) P.push(...f); let sum = 0; for (let a = 0; a < 3; a++) for (let i = 0; i < 24; i++) { const c = Math.cos(i / 24 * 6.2832), s = Math.sin(i / 24 * 6.2832); let m = 0; for (const p of P) { const e = p[a] * c + p[(a + 1) % 3] * s, w = Math.abs(p[a] * s - p[(a + 1) % 3] * c); if (w < 0.13 && e > m) m = e; } sum += m; }
    const fit = (L.fit || 1.04) / (sum / 72), lift = (d, lv) => { let h = look3(d)[0]; if (!L.snag) return h; const w = 0.62 / (1 << lv), up = Math.abs(d[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], t = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]], l = Math.hypot(...t), b = [(d[1] * t[2] - d[2] * t[1]) / l, (d[2] * t[0] - d[0] * t[2]) / l, (d[0] * t[1] - d[1] * t[0]) / l]; let m = h; for (let i = 0; i < 6; i++) { const c = Math.cos(i * 1.047) * w / l, s = Math.sin(i * 1.047) * w; m = Math.max(m, look3([0, 1, 2].map(j => d[j] + t[j] * c + b[j] * s))[0]); } return h + (m - h) * L.snag; }, // thin sheets fall between the points of a mesh and would come out as teeth: each point takes the farthest height round it
      whole = lv => { const G = sphere(lv), data = []; for (const d of G.v) { const h = lift(d, lv); data.push(d[0] * h, d[1] * h, d[2] * h, 0, d[0], d[1], d[2], 0, 0, 0, 0, 0); } const idx = G.f.flat(); for (const b of crystals) facets(b, data, idx); return mesh(data, idx); };
    const Q = { q, N, M, fit, mats: MAT.indexOf(q.mat), lod: q.size === 3 ? [whole(4), whole(3), whole(2)] : q.size === 2 ? [whole(3), whole(3), whole(2)] : [whole(3), whole(2), whole(2)], cut: null, size: q.size };
    { // the pieces: the skin of each, and faces from its edge inward
      const G0 = sphere(q.size === 3 ? L.cutLevel || 3 : q.size === 2 ? 3 : 2), own = whole1(G0.f, G0.f.map(f => look3([0, 1, 2].map(j => G0.v[f[0]][j] + G0.v[f[1]][j] + G0.v[f[2]][j]))[1])), G = { f: G0.f, v: G0.v.map(p => p.slice()) }, line = new Map(), of = new Map();
      G.f.forEach((f, i) => { for (let j = 0; j < 3; j++) of.set(f[j] * 65536 + f[(j + 1) % 3], own[i]); }); for (const [k, c] of of) { const a = Math.floor(k / 65536), b = k % 65536; if (of.get(b * 65536 + a) !== c) { if (!line.has(a)) line.set(a, []); line.get(a).push(b); } }
      for (let t = 0; t < 3; t++) { const to = []; for (const [a, n] of line) { const m = G.v[a].map((x, j) => x * 0.4 + 0.6 * n.reduce((s, b) => s + G.v[b][j], 0) / n.length), l = Math.hypot(...m); to.push([a, m.map(x => x / l)]); } for (const [a, m] of to) G.v[a] = m; } // the line between two pieces runs smoothly, not in the teeth of the mesh
      const ps = G.v.map(d => { const h = lift(d, q.size === 3 ? L.cutLevel || 3 : q.size === 2 ? 3 : 2); return [d[0] * h, d[1] * h, d[2] * h]; }), edge = new Map(), cells = new Map(), data = [], idx = [], rnd = rng(q.seed + 5);
      G.f.forEach((f, i) => { const c = own[i]; let o = cells.get(c); if (!o) cells.set(c, o = { t: [], m: [0, 0, 0], n: 0, r: rnd() }); o.t.push(f); for (const v of f) { for (let j = 0; j < 3; j++) o.m[j] += ps[v][j]; o.n++; } for (let j = 0; j < 3; j++) edge.set(f[j] * 65536 + f[(j + 1) % 3], c); });
      // The skin of a piece keeps the outline of the rock. Behind its edge it closes like the back of a stone: a second ring drawn in and down, then the deepest point. L.back(p, m, q, ring) may say otherwise.
      const deep = L.depth || 0.6;
      for (const [c, o] of cells) { const g = o.m.map(x => x / o.n), gl1 = Math.hypot(...g) || 1, ax = g.map(x => x / gl1), low = Math.max(0.05, gl1 - deep); o.m = ax.map(x => x * (gl1 + low) * 0.5); const back = L.back || ((p, m, q1, ring) => { if (ring === 2) return ax.map(x => x * low); const h = p[0] * ax[0] + p[1] * ax[1] + p[2] * ax[2]; return p.map((x, i) => (x - ax[i] * h) * 0.78 + ax[i] * (h - (h - low) * 0.62)); });
        const at = new Map(), put = v => { let i = at.get(v); if (i === undefined) { i = data.length / 12; at.set(v, i); data.push(...ps[v], 0, ...G.v[v], 0, ...o.m, o.r); } return i; }, wall = (p, n) => { const l = Math.hypot(...n) || 1; idx.push(data.length / 12); data.push(...p, 1, n[0] / l, n[1] / l, n[2] / l, 0, ...o.m, o.r); }, face = L.face || ((p, m) => p.map((x, i) => x - m[i]));
        for (const f of o.t) { idx.push(put(f[0]), put(f[1]), put(f[2])); for (let j = 0; j < 3; j++) { const a = f[j], b = f[(j + 1) % 3]; if (edge.get(b * 65536 + a) === c) continue; const A = ps[a], D = ps[b], ia = back(A, o.m, q, 1), ib = back(D, o.m, q, 1), core = back(A, o.m, q, 2);
          for (const T of [[A, ia, D], [D, ia, ib], [ia, core, ib]]) for (const p of T) wall(p, face(p, o.m)); } } }
      for (const b of crystals) { const m = [0, 0, 0]; let n = 0; for (const f of b) for (const p of f) { for (let j = 0; j < 3; j++) m[j] += p[j]; n++; } facets(b, data, idx, m.map(x => x / n), rnd()); } // each crystal comes away as a piece of its own
      Q.cut = mesh(data, idx); Q.cells = cells.size; }
    return Q; }

  // ---------- what a pixel of rock looks like ----------
  // Light as everywhere in the game: one hard key from the upper left, a weak cool fill from the lower right.
  const LIGHT = `
    varying vec3 vD, vK, vF, vV; varying vec4 vI, vH, vE, vG, vN; // vN: normal of a broken face, with w = 1 on one (only where the pieces have parted). The direction in the rock; key, fill and view turned into the rock's own space; vI: 1 / stretch, or the normal of a broken face with w = 1 in a flying piece; vH: where the beam lands and how hot (or: age of the break, cooling, life left); vE: wear, seam, burnt, fresh; vG: tint, size on screen, a number of its own, flash
    uniform samplerCube uN, uM; uniform vec3 uDark, uMid, uLight, uOre, uKeyC, uFillC; uniform vec4 uOreK; uniform float uT, uAct; // uOreK: gloss of the ore, its glow at rest, gloss of the stone, how strong the grain is
    struct Skin { vec3 alb; vec3 n; float ao; float metal; vec3 glow; float cut; };
    vec3 heat(float x) { return (mix(vec3(0.30, 0.012, 0.002), vec3(1.0, 0.24, 0.02), smoothstep(0.12, 0.70, x)) * x * 1.05 + vec3(0.6, 0.62, 0.40) * smoothstep(0.66, 1.0, x)) * smoothstep(0.02, 0.30, x); } // the colour of hot stone, 0 to 1
    float line(float q, float w) { return smoothstep(w, w * 0.35, q); } // a crack of this width along the cuts
    void usual(inout Skin s, float spot) { // what every look owes the game: burnt by the Burn Line, white seams for a soft piece (Hot Rubble), dark cracks for one about to break (Smoulder)
      float q = s.cut; if (vE.z > 0.0) { s.alb *= 1.0 - 0.6 * vE.z; s.glow += heat(0.5) * vE.z * (0.9 * line(q, 0.22) + 0.08); }
      if (vE.y > 0.0) s.glow += vec3(1.0, 0.98, 0.93) * vE.y * (1.3 * line(q, 0.13) + 0.2 * line(q, 0.5)); else if (vE.y < 0.0) { float k = -vE.y, c = line(q, 0.08 + 0.32 * k); s.alb *= 1.0 - 0.96 * c; s.metal *= 1.0 - c; s.glow *= 1.0 - c; s.alb += 0.25 * k * (line(q, 0.2 + 0.4 * k) - c); } }
    // what each act has done to its stones, beside their colour. 1: ochre dust lies in every hollow; 2: frost has grown on one side; 3: one side is burnt to black glass
    void ages(inout Skin s, vec3 d, float tone, float ore) { if (uAct < 0.5) return; float bare = 1.0 - ore, side = smoothstep(0.05, 0.50, 0.75 * d.z + 0.45 * d.x + 0.9 * (tone - 0.45)); if (uAct < 1.5) { float k = smoothstep(0.88, 0.45, s.ao) * bare; s.alb = mix(s.alb, vec3(0.215, 0.165, 0.115), 0.75 * k); s.metal *= 1.0 - k; }
      else if (uAct < 2.5) { float k = side * smoothstep(0.45, 0.80, s.ao) * bare * (1.0 - smoothstep(0.30, 0.45, uOreK.z)); s.alb = mix(s.alb, vec3(0.17, 0.25, 0.34) * (0.6 + 0.6 * tone), 0.85 * k); /* not on ore, not on iron: metal stays metal */ s.metal = mix(s.metal, 0.12, k); }
      else { float k = side * bare; s.alb *= 1.0 - 0.78 * k; s.metal = mix(s.metal, 0.55, 0.8 * k); } }
    //LOOK
    void main() {
      vec3 d = normalize(vD); vec4 N = textureCube(uN, d), M = textureCube(uM, d); Skin s; s.n = N.xyz * 2.0 - 1.0; s.ao = M.a; s.glow = vec3(0.0); s.cut = M.b;
      float tone = M.r, ore = smoothstep(0.35, 0.65, M.g);
      s.alb = mix(mix(uDark, uMid, min(1.0, tone * 2.0)), uLight, max(0.0, tone * 2.0 - 1.0)); s.alb = mix(s.alb, uOre * (0.55 + 0.75 * tone), ore); s.metal = mix(uOreK.z, uOreK.x, ore); ages(s, d, tone, ore); s.glow += uOre * ore * uOreK.y * (uOreK.y > 0.5 ? (0.10 + 1.15 * tone * tone) * (0.85 + 0.35 * sin(uT * 4.2 + vG.z * 6.28)) : 0.25 + 1.0 * tone); // powder breathes: nothing else in the field does
      bool gem1 = false;
      #ifdef GROW
      #ifdef CUT
      vec4 face1 = vI;
      #else
      vec4 face1 = vN;
      #endif
      gem1 = face1.w > 1.5; float face2 = floor((face1.w - 2.0) / 8.0), edge1 = clamp(face1.w - 2.5 - 8.0 * face2, 0.0, 1.0); face2 /= 32.0;
      if (gem1) { s.n = face1.xyz; s.ao = 1.0; s.cut = edge1; s.glow = vec3(0.0); s.alb = uOre; s.metal = uOreK.x; }
      #endif
      #ifdef CUT
      float fresh = vI.w; 
      #ifdef GROW
      if (gem1) { gem(s, vD, length(vD) - 0.4 - 1.2 * N.a, edge1, face2, clamp(vH.y, 0.0, 1.0), 0.0, 1.0); s.alb *= 1.0 - 0.6 * smoothstep(0.06, 0.18, vH.x); s.glow *= 1.0 - smoothstep(0.06, 0.18, vH.x); /* dark before they are gone, or the splinters would pass for ore */ fresh = 0.0; } else
      #endif
      if (fresh > 0.5) { s.n = vI.xyz; s.ao = 0.75; float rim = clamp(length(vD) / (0.4 + 1.2 * N.a), 0.0, 1.0); inside(s, vD, rim, ore * smoothstep(0.80, 0.86, rim + 0.10 * tone), vH.y * (1.15 - 0.85 * rim * rim)); // noise at the true place in the stone, not by direction: that would smear toward the middle
        s.n = normalize(normalize(s.n) + 1.5 * (vec3(vn(vD * 6.0), vn(vD * 6.0 + 17.0), vn(vD * 6.0 + 31.0)) - 0.5) + 0.8 * (vec3(vn(vD * 17.0), vn(vD * 17.0 + 17.0), vn(vD * 17.0 + 31.0)) - 0.5)); s.alb *= 1.0 - 0.75 * clamp(vH.y, 0.0, 1.0); } else fly(s, d, tone, ore, vH.y);
      vec3 n = normalize(s.n);
      #else
      float spot = 0.0; if (vH.w > 0.01) spot = smoothstep(1.0 - mix(0.12, 1.15, vH.w), 1.0, dot(d, vH.xyz)) * vH.w;
      vec3 n;
      #ifdef GROW
      if (gem1) { gem(s, vD, length(vD) - 0.4 - 1.2 * N.a, edge1, face2, vE.x, spot, smoothstep(-0.7, 0.8, dot(d, vH.xyz))); usual(s, spot); n = normalize(s.n * vI.xyz); } else
      #endif
      #ifdef LOOSE
      if (vN.w > 0.5) { s.n = vN.xyz; s.ao = 0.5; inside(s, vD, 0.85, 0.0, DEEP * vE.x + 0.22 * spot * spot); s.alb *= 0.45; n = normalize(s.n + (N.xyz - 0.5) * 0.7); usual(s, spot); } else
      #endif
      { wear(s, d, tone, ore, spot); n = normalize(s.n * vI.xyz); }
      #endif
      float sh = 0.0;
      #ifdef SHADE
      { vec3 P = gem1 ? vD : d * (0.4 + 1.2 * N.a); for (int i = 0; i < SHADE; i++) { float f = float(i) * 0.75 + 0.55; vec3 q = P + vK * (0.13 * f * f); float r = length(q); sh = max(sh, smoothstep(0.0, 0.07, 0.4 + 1.2 * textureCube(uN, q).a - r)); } }
      #ifdef CUT
      if (vI.w > 0.5) sh = 0.0; /* crystals too */
      #endif
      #endif
      float on = 1.0 - 0.88 * sh, key = max(0.0, dot(n, vK)) * on, fill = max(0.0, dot(n, vF)), nv = max(0.0, dot(n, vV)), edge = 1.0 - nv, hv = max(0.0, dot(n, vK + vV)) * 0.6063, m = clamp(s.metal, 0.0, 1.0), a = s.ao;
      vec3 r = 2.0 * nv * n - vV; float sun = max(0.0, dot(r, vK));
      vec3 c = s.alb * (1.0 - 0.68 * m) * (uKeyC * key + uFillC * (fill * (0.35 + 0.65 * a)) + vec3(0.040, 0.044, 0.052) * a);
      float sp = pow(hv, mix(12.0, 70.0, m)) * mix(0.03, 1.1, m) * on, gl = (sun * sun * sun * 0.75 + 0.14 * sun) * on;
      c += (vec3(sp) + (vec3(1.0, 0.94, 0.84) * gl + vec3(0.11, 0.14, 0.20) * max(0.0, dot(r, vF)) + vec3(0.015, 0.02, 0.03)) * m) * mix(vec3(0.6), s.alb * 3.0, 0.4 + 0.4 * m) * a;
      c += edge * edge * edge * (0.05 + 0.13 * key + 0.05 * fill) * uFillC * 3.2 * a; // the cool light round the edge
      { float ir = smoothstep(0.30, 0.45, uOreK.z); c /= 1.0 + ir * (0.10 + 1.15 * c.g); } // iron shines, but never outshines the ship
      c = c * vG.x + s.glow; c = mix(c, vec3(1.0, 0.96, 0.9), vG.w);
      #ifndef CUT
      { float f2 = vE.w * vE.w; c *= 1.0 + 0.45 * f2 * f2 * f2; } // what has just come out of a break and can be hit stands in full light
      #endif
      #ifdef CUT
      c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * 0.8, 0.5 * smoothstep(0.10, 0.30, vH.x)); c = mix(c, vec3(0.005, 0.007, 0.011), 0.88 * smoothstep(0.08, 0.30, vH.x)); // the pieces fall out of the light: what stays bright is what can still be hit
      #endif
      gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }`;
  const TURN = 'vec3 qr(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); } vec3 qi(vec4 q, vec3 v) { return qr(vec4(-q.xyz, q.w), v); } const vec3 KEY = vec3(-0.6796, -0.6396, 0.3598), FILL = vec3(0.757, 0.595, 0.270);';
  // a: place and size and depth; q: how it is turned; b: stretch and tint; c: heat; d: wear, seam, burnt, fresh
  const FIELD_VS = `precision highp float; attribute vec4 aP, aN, aC, iA, iQ, iB, iC, iD; uniform vec4 uV; uniform vec2 uZ; varying vec3 vD, vK, vF, vV; varying vec4 vI, vH, vE, vG, vN; uniform float uT; ${TURN} float hh(float a, float b) { return fract(sin(a * 91.7 + b * 47.3) * 4373.13); }
    //LOOK
    void main() { vec3 o = aP.xyz; vN = vec4(0.0);
      #ifdef GROW
      vN = vec4(aN.xyz, aP.w);
      #endif
      #ifdef LOOSE
      o += loosen(aC.xyz, aC.w, smoothstep(0.28, 1.0, iD.x)); vN = vec4(aN.xyz, aP.w);
      #endif
      vec3 p = qr(iQ, o * iB.xyz); vD = aP.xyz; vK = qi(iQ, KEY); vF = qi(iQ, FILL); vV = qi(iQ, vec3(0.0, 0.0, 1.0)); vI = vec4(1.0 / iB.xyz, 0.0); vH = vec4(qi(iQ, normalize(vec3(iC.yz, 0.45))), iC.x); vE = iD; vG = vec4(iB.w, iA.z * uV.z, fract(iQ.x * 7.3 + iB.x * 31.0), iC.w);
      gl_Position = vec4((iA.xy + p.xy * iA.z) * uV.xy, iA.w - p.z * uZ.x, 1.0); }`;
  // A rock that broke. a: where, size, when; q: turned; b: stretch and a number of its own; c: how it drifts, and the blow; d: what kind of break, how strong, size class, number in the row
  const BOOM = `uniform vec4 uBoom[4]; uniform vec2 uWorld; vec2 nearest(vec2 v) { return v - uWorld * floor(v / uWorld + 0.5); }
    vec4 sucked(vec2 at, float born, float age, float w) { vec4 o = vec4(at, 1.0, 0.0); for (int i = 0; i < 4; i++) { vec4 b = uBoom[i]; if (b.w > 0.0 && abs(born - b.z) < 0.02) { float k = clamp(age / b.w, 0.0, 1.0); vec2 c = nearest(b.xy - uCam), v = at - c; if (dot(v, v) < 360000.0) { float g = k * k * k * (0.75 + 0.25 * w), t = g * 1.3; v = mat2(cos(t), sin(t), -sin(t), cos(t)) * v; o = vec4(c + v * (1.0 - 0.93 * g), 1.0 - 0.5 * g * g, k); } } } return o; } // a Blast: what its first beat broke hangs, and is drawn back in for the second`;
  const CUT_VS = `precision highp float; attribute vec4 aP, aN, aC, iA, iQ, iB, iC, iD; uniform vec4 uV; uniform vec2 uZ, uCam; uniform float uT; varying vec3 vD, vK, vF, vV; varying vec4 vI, vH, vE, vG; ${TURN} ${BOOM}
    // which way a piece is thrown, by what broke the rock: 0 laser, 1 ram, 2 Lance, 3 Scatter, 4 Backdraft, 5 Sledge, 6 Blast, 7 a powder burst. Units a second
    vec3 push(float kind, vec2 b2, vec3 dir, float w, float power) { vec3 b = vec3(b2, 0.0), n = vec3(-b2.y, b2.x, 0.0); float s = dot(dir, n);
      if (kind < 0.5) return dir * 75.0 + b * 35.0; if (kind < 1.5) return (b * (150.0 + 190.0 * w) + n * s * 230.0 + dir * 60.0) * power; if (kind < 2.5) return n * (s > 0.0 ? 1.0 : -1.0) * (170.0 + 160.0 * w) + b * 70.0 * w + dir * 40.0;
      if (kind < 3.5) return dir * (120.0 + 110.0 * w) + b * 170.0 * w; if (kind < 4.5) return b * (190.0 + 210.0 * w) + dir * 80.0; if (kind < 5.5) return b * (280.0 + 330.0 * w) + n * s * 200.0 + dir * 80.0; if (kind < 6.5) return dir * 150.0 + b * (150.0 + 170.0 * w); return dir * (190.0 + 160.0 * w); }
    struct Fly { vec3 off; vec3 axis; float turn; float life; float heat; }; float hh(float a, float b) { return fract(sin(a * 91.7 + b * 47.3) * 4373.13); }
    //LOOK
    void main() { float age = uT - iA.w; vec3 st = iB.xyz, c = qr(iQ, aC.xyz * st), dir = normalize(c + vec3(0.0, 0.0, 0.001)); Fly f; f.axis = normalize(vec3(hh(aC.w, 1.0), hh(aC.w, 2.0), hh(aC.w, 3.0)) - 0.5); f.heat = 0.0; f.life = 1.0; f.turn = 0.0; f.off = vec3(0.0); burst(f, aC.w, iB.w, c, dir, age, iC.zw, iD.x, iD.y, iD.z, iA.z);
      float h = f.turn * 0.5; vec4 r = vec4(f.axis * sin(h), cos(h)); vec3 p = qr(iQ, (aP.xyz - aC.xyz) * st); p = qr(r, p); vec4 z = sucked(nearest(iA.xy - uCam) + iC.xy * age + f.off.xy + c.xy * iA.z, iA.w, age, aC.w); if (z.w > 0.0) f.life = min(f.life, 1.0 - step(0.985, z.w));
      float few = step(0.70, fract(aC.w * 7.31 + iB.w)), gone = z.w > 0.0 ? smoothstep(0.25, 0.45, age) * step(fract(aC.w * 3.7 + iB.w), 0.5) : smoothstep(0.14, 0.40, age * (iD.x > 5.5 && iD.x < 6.5 ? (few > 0.5 ? (fract(aC.w * 7.31 + iB.w) > 0.93 ? 0.45 : 0.85) : 1.3) : few > 0.5 ? 0.50 : 1.0)); // a few heavy pieces carry the break; the rest is out of the way in a third of a second
      p *= iA.z * z.z * smoothstep(0.0, 0.6, f.life) * (1.0 - gone) * (1.0 - 0.5 * smoothstep(0.08, 0.45, age));
      vK = qi(iQ, qr(vec4(-r.xyz, r.w), KEY)); vF = qi(iQ, qr(vec4(-r.xyz, r.w), FILL)); vV = qi(iQ, qr(vec4(-r.xyz, r.w), vec3(0.0, 0.0, 1.0))); vD = aP.xyz; vI = vec4(aN.xyz, aP.w); vH = vec4(age, f.heat, f.life, z.w); vE = iD; vG = vec4(1.0, iA.z * uV.z, iB.w, 0.0);
      f.life = min(f.life, 1.0); float back = step(0.09 + 0.11 * aC.w, age); // out of the way: a moment after the break the pieces fly behind the rocks that are still there to be hit, never over them
      gl_Position = vec4((z.xy + p.xy) * uV.xy, mix(-0.503, 0.95, back) - iD.w * 0.0001 - (p.z + c.z * iA.z) * 3e-7, 1.0); }`;
  // chips: a: where, how fast; b: when, how long, size, a number whose whole part is the colour
  const CHIP_VS = `precision highp float; attribute vec4 aP, aN, iA, iB; uniform vec4 uV; uniform vec2 uCam; uniform float uT; uniform vec3 uChip[24]; varying vec3 vC; varying vec4 vX; ${TURN} ${BOOM}
    void main() { float age = uT - iB.x, k = age / iB.y, s = fract(iB.w), g = floor(iB.w); if (k >= 1.0 || k < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec2 at = nearest(iA.xy - uCam) + iA.zw * (1.0 - exp(-1.9 * age)) / 1.9; vec4 z = sucked(at, iB.x, age, s); vec3 ax = normalize(vec3(fract(s * 17.0), fract(s * 53.0), fract(s * 97.0)) - 0.5); float a = (6.0 + 16.0 * fract(s * 31.0)) * age * exp(-0.6 * age) + s * 6.3; vec4 q = vec4(ax * sin(a * 0.5), cos(a * 0.5));
      vec3 st = vec3(0.7 + 0.6 * fract(s * 7.0), 0.7 + 0.6 * fract(s * 11.0), 1.0), p = qr(q, aP.xyz * st) * iB.z * z.z * (1.0 - smoothstep(0.55, 1.0, k)), n = qr(q, normalize(aN.xyz / st)); vC = uChip[int(g)]; vX = vec4(max(0.0, dot(n, KEY)), max(0.0, dot(n, FILL)), max(0.0, dot(n, normalize(KEY + vec3(0.0, 0.0, 1.0)))), k); gl_Position = vec4((z.xy + p.xy) * uV.xy, -0.531 - p.z * 1e-6, 1.0); }`;
  const CHIP_FS = `precision highp float; varying vec3 vC; varying vec4 vX; uniform vec3 uKeyC, uFillC; void main() { vec3 c; if (vC.r > 1.5) { float t = 1.0 - vX.w; c = (vC - 2.0) * (0.25 + 2.6 * t * t) + vec3(0.5, 0.35, 0.2) * t * t * t; } else c = vC * (uKeyC * vX.x + uFillC * vX.y + 0.05) + pow(vX.z, 18.0) * (0.06 + 0.7 * vC); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); }`; // a colour above 1.5 (2 is taken off) burns and cools
  // dust: a: where, how fast; b: when, how long, size at first and at last; c: colour, how thick (below nought: light, not dust), a number
  const DUST_VS = `precision highp float; attribute vec2 aP; attribute vec4 iA, iB, iC; uniform vec4 uV; uniform vec2 uCam; uniform float uT; uniform vec3 uDust[8]; varying vec2 vQ, vT; varying vec4 vC; varying vec2 vL; ${BOOM}
    void main() { float age = uT - iB.x, k = age / iB.y; if (k >= 1.0 || k < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } float e = 1.0 - pow(1.0 - k, 3.0), s = fract(iC.z), a = s * 6.2832 + (s - 0.5) * 1.4 * e, ca = cos(a), sa = sin(a); vec2 at = nearest(iA.xy - uCam) + iA.zw * (1.0 - exp(-3.2 * age)) / 3.2; vec4 z = sucked(at, iB.x, age, s); vec2 p = mat2(ca, sa, -sa, ca) * aP; vT = (aP * 0.5 + 0.5 + vec2(step(0.5, fract(s * 8.0)), step(0.5, fract(s * 4.0)))) * 0.5; vL = vec2(dot(vec2(ca, sa), vec2(-0.728, -0.685)), dot(vec2(-sa, ca), vec2(-0.728, -0.685)));
      vC = vec4(uDust[int(iC.x)], iC.y); float f = iC.y < 0.0 ? (1.0 - k) * (1.0 - k) : smoothstep(0.0, 0.06, k) * (1.0 - k) * (1.0 - k * 0.5); vC.a = iC.y * f; vQ = vec2(k, 0.0); gl_Position = vec4((z.xy + p * mix(iB.z, iB.w, e) * z.z) * uV.xy, -0.5015, 1.0); }`;
  const DUST_FS = `precision highp float; varying vec2 vQ, vT, vL; varying vec4 vC; uniform sampler2D uPuff; uniform vec3 uKeyC, uFillC; void main() { vec4 t = texture2D(uPuff, vT); if (vC.a < 0.0) { float f = t.a * t.a * -vC.a; gl_FragColor = vec4(vC.rgb * f, 0.0); return; }
      float a = clamp(t.r * 1.5 - vQ.x * 0.55, 0.0, 1.0) * vC.a; if (a < 0.004) discard; vec2 n = t.gb * 2.0 - 1.0; float l = 0.5 + 0.5 * clamp(dot(n, vL) * 1.5, -1.0, 1.0); vec3 c = vC.rgb * (uKeyC * l * l * 0.8 + uFillC * (1.0 - l) * 0.5 + 0.03); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) * a, a); }`;
  // ore: a: where, size, turn; b: colour, how bright
  const ORE_VS = `precision highp float; attribute vec4 aP, aN, iA, iB; uniform vec4 uV; varying vec4 vC; varying vec4 vX; ${TURN} void main() { float a = iA.w; vec4 q = vec4(normalize(vec3(0.35, 0.9, 0.2)) * sin(a * 0.5), cos(a * 0.5)); vec3 p = qr(q, aP.xyz) * iA.z, n = qr(q, aN.xyz); vC = iB; vX = vec4(max(0.0, dot(n, KEY)), max(0.0, dot(n, FILL)), max(0.0, dot(n, normalize(KEY + vec3(0.0, 0.0, 1.0)))), n.z); gl_Position = vec4((iA.xy + p.xy) * uV.xy, -0.534 - p.z * 1e-5, 1.0); }`;
  const ORE_FS = `precision highp float; varying vec4 vC, vX; void main() { vec3 c = vC.rgb * vC.rgb; c = c * (0.42 + 1.25 * vX.x + 0.3 * vX.y) + pow(vX.z, 14.0) * 0.9 + (1.0 - vX.w) * (1.0 - vX.w) * 0.25 * c; gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) * vC.a, vC.a); }`;

  // ---------- the looks as programs, buffers that are filled every frame, the rings ----------
  const F = 20, ROOM = 512, BURSTS = 192, CHIPS = 4096, DUSTS = 512, ORES = 512; // floats for each copy; rocks on screen, breaking rocks, chips, puffs, ore
  const buf = new Float32Array(ROOM * F), bufB = new Float32Array(BURSTS * F), store = new Float32Array(BURSTS * F), storeQ = new Int16Array(BURSTS).fill(-1), bufO = new Float32Array(ORES * 8), chipB = new Float32Array(CHIPS * 8), dustB = new Float32Array(DUSTS * 12), seen = [], group = new Int16Array(ROOM), many = new Int16Array(512), from = new Int16Array(512), at = new Int16Array(512), boom = new Float32Array(16), chipC = new Float32Array(72), dustC = new Float32Array(24);
  let P = null, G = null, burstAt = 0, chipAt = 0, dustAt = 0, chipEnd = -1, dustEnd = -1, chipN = 0, dustN = 0, chipNew = 0, dustNew = 0, boomAt = 0, slot = 0; // ...New: written since the last picture, sent in one go
  function solid(faces) { const d = []; for (const f of faces) { const [a, b, c] = f, u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; if (n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) < 0) n = n.map(x => -x); for (const p of f) d.push(...p, 0, ...n.map(x => x / l), 0); } return d; } // flat faces, eight numbers a point
  const prism = (n, r, h, top) => { const f = [], q = i => [Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r]; for (let i = 0; i < n; i++) { const a = q(i), b = q(i + 1), A = [...a, -h], B1 = [...b, -h], C = [...a, h], D = [...b, h]; f.push([A, B1, C], [B1, D, C], [C, D, [0, 0, h + top]], [A, [0, 0, -h - top], B1]); } return f; };
  function once() { // the parts every look shares
    const small = (data, n, ring, floats, attr) => { const va = V.createVertexArrayOES(), v = gl.createBuffer(); V.bindVertexArrayOES(va); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); if (n === 2) { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); } else for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
      const i0 = n === 2 ? 1 : 2; for (let i = 0; i < attr; i++) { gl.enableVertexAttribArray(i0 + i); X.vertexAttribDivisorANGLE(i0 + i, 1); } V.bindVertexArrayOES(null); return { va, i0, attr, points: data.length / (n === 2 ? 2 : 8) }; };
    const dyn = bytes => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW); return b; };
    const j = [[1, 0.1, 0], [-0.8, 0.5, 0.1], [-0.5, -0.9, 0], [0.4, -0.6, 0.5], [0, 0.2, 0.75], [0.1, 0, -0.7]]; // a chip
    const chip = solid([[j[0], j[1], j[4]], [j[1], j[2], j[4]], [j[2], j[3], j[4]], [j[3], j[0], j[4]], [j[1], j[0], j[5]], [j[2], j[1], j[5]], [j[3], j[2], j[5]], [j[0], j[3], j[5]]]);
    // ore by what it is worth, so that it can be told without colour: 1 a small double pyramid, 2 a cube, 3 a tall crystal, 4 a bar
    const ore = [solid(prism(4, 0.72, 0, 1)), solid(prism(4, 0.95, 0.62, 0)), solid(prism(6, 0.62, 0.62, 0.7)), solid(prism(4, 0.8, 1.05, 0).map(f => f.map(p => [p[0] * 0.75, p[2], p[1]])))];
    G = { chip: small(chip, 8, 0, 8, 2), dust: small([-1, -1, 1, -1, -1, 1, 1, 1], 2, 0, 12, 3), ore: ore.map(o => small(o, 8, 0, 8, 2)), rocks: dyn(buf.byteLength), bursts: dyn(bufB.byteLength), chips: dyn(CHIPS * 32), dusts: dyn(DUSTS * 48), ores: dyn(bufO.byteLength), puff: null };
    { // four puffs of dust in one picture: thickness, which way the billows face, and a soft round light in the last channel
      const n = 256, d = new Uint8Array(n * n * 4), hs = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, nz = (x, y, s) => { const i = Math.floor(x), k = Math.floor(y); let u = x - i, v = y - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hs(i, k, s) * (1 - u) + hs(i + 1, k, s) * u) * (1 - v) + (hs(i, k + 1, s) * (1 - u) + hs(i + 1, k + 1, s) * u) * v; }, bil = (x, y, s) => { let a = 0, w = 0.5, f = 1; for (let o = 0; o < 5; o++) { a += w * Math.abs(2 * nz(x * f, y * f, s + o) - 1); w *= 0.55; f *= 2.1; } return a; }, H = new Float32Array(n * n), hf = n / 2;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = (x >= hf ? 1 : 0) + (y >= hf ? 2 : 0), u = (x % hf) / hf * 2 - 1 + 1 / hf, v = (y % hf) / hf * 2 - 1 + 1 / hf, r = Math.hypot(u, v), b = bil(u * 2.2 + 9, v * 2.2 + 5, q * 31 + 7); H[y * n + x] = Math.max(0, 1 - r * (0.92 + 0.75 * b)) * (0.62 + 0.6 * b); }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, h = H[i], gx = (H[y * n + Math.max(0, x - 2)] - H[y * n + Math.min(n - 1, x + 2)]) * 5, gy = (H[Math.max(0, y - 2) * n + x] - H[Math.min(n - 1, y + 2) * n + x]) * 5, u = (x % hf) / hf * 2 - 1, v = (y % hf) / hf * 2 - 1, r = Math.hypot(u, v), k = i * 4; d[k] = 255 * Math.min(1, h * 1.5); d[k + 1] = 255 * Math.min(1, Math.max(0, 0.5 + gx + u * 0.3)); d[k + 2] = 255 * Math.min(1, Math.max(0, 0.5 + gy + v * 0.3)); d[k + 3] = 255 * Math.max(0, 1 - r) ** 1.0; }
      G.puff = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.puff); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    G.chipP = program(CHIP_VS, CHIP_FS, ['aP', 'aN', 'iA', 'iB']); G.dustP = program(DUST_VS, DUST_FS, ['aP', 'iA', 'iB', 'iC']); G.oreP = program(ORE_VS, ORE_FS, ['aP', 'aN', 'iA', 'iB']); }

  // ---------- choosing ----------
  // S.add(id, look). A look has:
  //   name; form: shader code with float height(vec3 d) (0.4 to 1.6), vec2 cell(vec3 d, float h) (number of the piece 0 to 60, distance to its edge) and vec4 skin(vec3 d, float h, vec3 n) (tone, ore above 0.5, 0, 0);
  //     uSeed, uForm, uK, uK2 come from the shape
  //   shapes: [{ mat, size, seed, form, k: up to 8 numbers, res, n }]; every material needs one for each size it comes in, more give variety
  //   surface: shader code with void wear(inout Skin s, vec3 d, float tone, float ore, float spot), void inside(inout Skin s, vec3 p, float rim, float ore, float hot) for a fresh broken face (p: the place in the stone, rim: 0 in the middle to 1 at the skin) and void fly(the same) for the skin of a flying piece
  //   loose: shader code with vec3 loosen(vec3 c, float w, float k): how far a piece has come away in a rock that is nearly through (k 0 to 1)
  //   work(r, x, y, a, worn, kit, mat): what the beam knocks off where it lands, a: the way out of the rock
  //   burst: shader code with void burst(inout Fly f, float w, float own, vec3 c, vec3 dir, float age, vec2 blow, float kind, float power, float size, float scale): where a piece is `age` seconds after the break
  //   broke(r, how, kit): what else flies: kit.chip(...), kit.puff(...), kit.light(...)
  //   pal(mat, act): { dark, mid, light, ore, k: [gloss of ore, glow, gloss of stone, grain] }; sky(act): { key, fill, dust: [8 colours], chips: [24 colours] }
  //   depth: how thick a piece is; or back(p, m, q, ring) and face(p, m): the points and the normals behind its edge; stretch: how far a rock is drawn out of shape; pieces: how many seconds a break is drawn
  let table = {}, all = [];
  function programs() { const grows = L.list.some(q => q.grows), A = ['aP', 'aN', 'aC', 'iA', 'iQ', 'iB', 'iC', 'iD'], fs = (d, n, grow = grows) => HEAD.replace('precision highp float;', '#ifdef GL_ES\nprecision highp float;\n#endif\n' + d + (grow ? '#define GROW\n' : '') + (n ? '#define SHADE ' + n + '\n' : '')) + LIGHT.replace('//LOOK', L.surface), cut = CUT_VS.replace('//LOOK', L.burst), loose = (d, grow = grows) => FIELD_VS.replace('precision highp float;', 'precision highp float;\n' + (grow ? '#define GROW\n' : '') + d).replace('//LOOK', L.loose);
    const fine = g => program(loose('', g), fs('', 3, g), A), light = g => program(loose('', g), fs('#define SMALL\n', 0, g), A); // whole rocks with crystals on them have programs of their own, or every plain stone would pay for the crystals
    return { fine: fine(false), light: light(false), fineG: grows && fine(true), lightG: grows && light(true), loose: program(loose('#define LOOSE\n'), fs('#define LOOSE\n', 2), A), cut: program(cut, fs('#define CUT\n', 0), A) }; }
  S.start = () => { if (S.off) return false; const m = /[?&]rocks=(\w+)/.exec(location.search), id = m && looks[m[1]] ? m[1] : 'b'; if (m && m[1] === 'plain') return false; S.id = id; S.progress = 0; let gone = false; const go = () => { if (gone) return; gone = true; S.id = ''; try { if (S.pick(id, true) === false) fail('no WebGL for it'); } catch (e) { fail(e); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 1500); return true; }; // after the first frame, so that the loading bar is there while the shaders are made
  function fail(e) { console.warn('ROCKS: today\'s rocks instead of this look:', e); S.id = ''; S.on = false; S.off = true; if (gl) { try { if (B) bakeEnd(); } catch (x) {} B = null; try { for (const o of all) { gl.deleteTexture(o.N); gl.deleteTexture(o.M); for (const m of [...o.lod, o.cut]) { gl.deleteBuffer(m.v); gl.deleteBuffer(m.e); V.deleteVertexArrayOES(m.va); } } all = []; table = {}; gl.bindFramebuffer(gl.FRAMEBUFFER, null); V.bindVertexArrayOES(null); } catch (x) {} } if (rockGL) rockGL.again(); if (!rockMeshes.length) startRockSprites(); }
  const built = {}; S.memory = 0; S.key = ''; { const m = /[?&]crystal=(1|2|3|old|mix)\b/.exec(location.search); S.crystal = m ? m[1] : 'mix'; } // which crystals: mix is the game's: a vein that carries spars on most rocks and stout blocks on some. For comparing: 1 spars, 2 the vein with spars alone, 3 roofed blocks without a vein, old the open hollows
  S.pick = (id, start) => { // any time, for tools too. Without `start` it waits until the look is there
    if (!id) { S.id = ''; S.off = true; if (!rockMeshes.length && S.on) { startRockSprites(); return (async () => { while (rockBuilt < ROCK_KINDS.length) await new Promise(r => setTimeout(r, 20)); S.on = false; })(); } S.on = false; return Promise.resolve(); } const was = looks[id]; if (!was) return false;
    if (!gl) { gl = glCanvas.getContext('webgl'); X = gl && gl.getExtension('ANGLE_instanced_arrays'); V = gl && gl.getExtension('OES_vertex_array_object'); PARA = gl && gl.getExtension('KHR_parallel_shader_compile'); if (gl) glCanvas.addEventListener('webglcontextlost', () => { S.lost = true; if (!S.on) return; S.mute = false; S.on = false; S.id = ''; S.off = true; if (rockGL) while (rockMeshes.length < ROCK_KINDS.length) rockMeshes.push({ fine: 0, light: 0 }); rockBuilt = ROCK_KINDS.length; }); /* nothing shows on that canvas any more; the old loop must only find something to call */ // the rocks are gone then, today as with a look; ore, gravel and dust go back to the 2D layer
      if (!X || !V || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 8 || gl.getParameter(gl.MAX_VARYING_VECTORS) < 9) { gl = null; return false; } }
    const key = id + S.crystal; L = was; L.list = L.shapes.filter(q => !q.only || q.only === S.crystal || S.crystal === 'mix' && L.mix.includes(q.only)); if (built[key]) { S.key = key; ({ P, table, all } = built[key]); S.id = id; S.on = true; S.progress = 1; S.clear(); paint(true); return Promise.resolve(); }
    S.key = key; S.progress = 0; S.memory = 0; table = {}; all = []; bakeStart(); P = programs(); if (!G) once(); const mine = () => [...Object.values(P), G.chipP, G.dustP, G.oreP]; let i = 0; S.id = id; S.on = !!start;
    let tick = performance.now(); return new Promise(done => { const next = () => { if (S.lost) return; try { more(); } catch (e) { if (start) fail(e); else throw e; } }, more = () => { if (start && pending(i ? i === L.list.length - 1 ? mine() : [] : B.p)) { setTimeout(() => { tick = performance.now(); next(); }, 30); return; } shape1(L.list[i]); i++; S.progress = i / L.list.length; if (i < L.list.length) { if (start && performance.now() - tick > 40) setTimeout(() => { tick = performance.now(); next(); }, 0); else next(); return; } bakeEnd(); for (const q of mine()) if (q) q.u; /* a fault in one of them must show now, not in play */ built[key] = { P, table, all, memory: S.memory }; if (rockGL) rockGL.again(); S.on = true; S.clear(); paint(true); done(); };
      const shape1 = q => { const o = shape(q); o.no = all.length; all.push(o); const k = q.mat + (S.crystal === 'mix' && q.only || '') + q.size; (table[k] = table[k] || []).push(o); }; next(); }); };
  // what a rock is drawn as: decided once, from its number, so that it stays the same as long as the rock is there
  const pool = (mat, size) => { for (const s of [size, size - 1, size + 1, 3, 2, 1]) if (table[mat + s]) return table[mat + s]; return table['stone' + size]; };
  // Two habits of one mineral (L.mix): which one a rock has comes from its number, and the pieces of a rock have that of the rock they came from (r.kin, set in destroyRock). No chance of the game is used
  const habit = r => S.crystal === 'mix' && r.material === 'crystal' ? L.mix[rng((r.kin || r.id) * 31 + 5)() < L.share ? 1 : 0] : ''; S.habit = habit;
  function dress(r) { const rnd = rng(r.id + 17), Q = pool(r.lode ? 'lode' : r.material + habit(r), r.size), z = L.stretch === undefined ? 0.1 : L.stretch, o = r.look || (r.look = { id: '', Q: null, lode: 0, sx: 1, sy: 1, sz: 1, born: -9 }); o.id = S.key; o.lode = r.lode; o.Q = Q[Math.floor(rnd() * Q.length)]; o.sx = 1 + z * (rnd() * 2 - 1); o.sy = 1 + z * (rnd() * 2 - 1); o.sz = 1 + z * (rnd() * 2 - 1); const k = 3 / (o.sx + o.sy + o.sz); o.sx *= k; o.sy *= k; o.sz *= k; for (let i = 0; i < 32; i++) if (young[i * 2] === r.id) o.born = young[i * 2 + 1]; return o; }
  const young = new Float64Array(64); let youngAt = 0; // the numbers of the pieces of rocks that have just broken, and when

  // ---------- colours of the act ----------
  let painted = -1, pals = [];
  function paint(force) { const a = game.title || LAB ? (/[?&]act=(\d)/.exec(location.search) || [0, 1])[1] - 1 : Math.min(3, Math.max(0, Math.floor((game.wave - 1) / ACT_LEN))); act = S.act === undefined ? a : S.act; if (act === painted && !force) return; painted = act; pals = MAT.map(m => L.pal(m, act)); L.skyNow = L.sky(act); L.skyNow.dust.forEach((c, i) => dustC.set(c, i * 3)); L.skyNow.chips.forEach((c, i) => chipC.set(c, i * 3)); }

  // ---------- drawing ----------
  const point = (b, i0, n, floats, first) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < n; i++) gl.vertexAttribPointer(i0 + i, 4, gl.FLOAT, false, floats * 4, first * floats * 4 + i * 16); };
  function use(p) { gl.useProgram(p.p); const u = p.u; gl.uniform4f(u.uV, view.kx, view.ky, view.px, 0); if (u.uT) gl.uniform1f(u.uT, now); if (u.uCam) gl.uniform2f(u.uCam, view.cx, view.cy); if (u.uKeyC) { gl.uniform3fv(u.uKeyC, L.skyNow.key); gl.uniform3fv(u.uFillC, L.skyNow.fill); } if (u.uAct) gl.uniform1f(u.uAct, act); if (u.uN) { gl.uniform1i(u.uN, 0); gl.uniform1i(u.uM, 1); } if (u.uBoom) { gl.uniform4fv(u.uBoom, boom); gl.uniform2f(u.uWorld, WORLD_W, WORLD_H); } }
  function wearShape(u, Q) { const c = pals[Q.mats]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, Q.N); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_CUBE_MAP, Q.M); gl.uniform3fv(u.uDark, c.dark); gl.uniform3fv(u.uMid, c.mid); gl.uniform3fv(u.uLight, c.light); gl.uniform3fv(u.uOre, c.ore); gl.uniform4fv(u.uOreK, c.k); }
  const view = { cx: 0, cy: 0, kx: 0, ky: 0, px: 0 };
  function fill(b, o, r, x, y, px) { // one rock into the list
    const q = r.look, Q = q.Q, ax = r.axis, h = r.angle * 0.5, sn = Math.sin(h), wear = r.lode ? 1 - Math.max(0, (r.hp - r.shell * (r.lode - 1)) / r.shell) : 1 - r.hp / r.maxHp, seam = rockSeam(r), age = now - q.born, shake = r.hit > 0.07 ? r.hit * 14 * Math.sin(now * 190 + r.id) : 0;
    b[o] = x - view.cx + shake; b[o + 1] = y - view.cy + shake * 0.6; b[o + 2] = r.hitR * Q.fit; b[o + 3] = 0.9 - slot++ * view.dz; b[o + 4] = ax[0] * sn; b[o + 5] = ax[1] * sn; b[o + 6] = ax[2] * sn; b[o + 7] = Math.cos(h); b[o + 8] = q.sx; b[o + 9] = q.sy; b[o + 10] = q.sz; b[o + 11] = r.tint;
    b[o + 12] = r.temp; b[o + 13] = r.hotx; b[o + 14] = r.hoty; b[o + 15] = 0; b[o + 16] = wear; b[o + 17] = seam; b[o + 18] = r.burn > 0 ? Math.min(1, r.burn / 2.5) : 0; b[o + 19] = age < 3 && age >= 0 ? 1 - age / 3 : 0; }
  // cx, cy: the middle of the view in the world; s: pixels to a unit
  let runWave = 0, wasDead = false; S.draw = (cx, cy, s) => { if (S.mute) { if (rockBuilt >= ROCK_KINDS.length) { S.mute = S.on = false; S.id = ''; } return; } try { drawn(cx, cy, s); } catch (e) { S.mute = S.off = true; console.warn('ROCKS: back to today\'s rocks:', e); try { V.bindVertexArrayOES(null); gl.depthMask(true); gl.disable(gl.BLEND); rockGL.again(); } catch (x) {} if (!rockMeshes.length) startRockSprites(); } }; // a fault here: no rocks for as long as it takes to make today's, everything else goes on
  const drawn = (cx, cy, s) => { now = simTime; if (game.wave < runWave || (wasDead && game.state === 'play')) S.clear(); runWave = game.wave; wasDead = game.state === 'dead'; /* a new run */ paint(); view.cx = cx; view.cy = cy; view.px = s * dpr; view.kx = 2 * view.px / canvas.width; view.ky = -2 * view.px / canvas.height; work(); field(); };
  function field() { const hw = 1 / view.kx, hh = -1 / view.ky, cx = view.cx, cy = view.cy; let n = 0; many.fill(0); slot = 0;
    const list = rocks, big = hw > WORLD_W / 2 - 400 ? 1 : 0, tall = hh > WORLD_H / 2 - 400 ? 1 : 0;
    for (let i = 0; i < list.length; i++) { const r = list[i], bx = wrap(r.x - cx, WORLD_W), by = wrap(r.y - cy, WORLD_H), R = r.radius * (L.reach || 1.6); for (let ix = -big; ix <= big; ix++) for (let iy = -tall; iy <= tall; iy++) { if (Math.abs(bx + ix * WORLD_W) > hw + R || Math.abs(by + iy * WORLD_H) > hh + R || n >= ROOM) continue; let o = r.look; if (!o || o.id !== S.key || o.lode !== r.lode) o = dress(r); const px = r.hitR * view.px, g = o.Q.no * 4 + (px > 26 && !r.lode && r.hp < 0.7 * r.maxHp ? 3 : px > 62 ? 0 : px > 26 ? 1 : 2); seen[n] = r; group[n] = g; many[g]++; n++; } }
    view.dz = 1.4 / Math.max(200, n); let sum = 0; const G4 = all.length * 4; for (let g = 0; g < G4; g++) { from[g] = at[g] = sum; sum += many[g]; }
    for (let i = 0; i < n; i++) { const r = seen[i], big1 = i > 0 && seen[i - 1] === r && (big || tall); let x = r.x, y = r.y; x = cx + wrap(x - cx, WORLD_W); y = cy + wrap(y - cy, WORLD_H); if (big1 || (i + 1 < n && seen[i + 1] === r)) { /* seen twice at once: the copies follow each other in the order of the loop above */ let c = 0; for (let k = i - 1; k >= 0 && seen[k] === r; k--) c++; let m = 0; out: for (let ix = -big; ix <= big; ix++) for (let iy = -tall; iy <= tall; iy++) { const X0 = x + ix * WORLD_W, Y0 = y + iy * WORLD_H, R = r.radius * (L.reach || 1.6); if (Math.abs(X0 - cx) > hw + R || Math.abs(Y0 - cy) > hh + R) continue; if (m++ === c) { x = X0; y = Y0; break out; } } } fill(buf, at[group[i]]++ * F, r, x, y); }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CW); gl.disable(gl.BLEND); gl.depthMask(true);
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, G.rocks); gl.bufferSubData(gl.ARRAY_BUFFER, 0, n === ROOM ? buf : buf.subarray(0, n * F));
      for (let pass = 0; pass < 5; pass++) { const p = [P.fine, P.light, P.loose, P.fineG, P.lightG][pass]; let on = false; for (let g = 0; g < G4; g++) { if (!many[g] || (g % 4 === 3 ? 2 : (g % 4 === 2 ? 1 : 0) + (all[g >> 2].q.grows ? 3 : 0)) !== pass) continue; if (!on) { use(p); gl.uniform2f(p.u.uZ, view.dz * 0.55, 0); on = true; } const Q = all[g >> 2], m = g % 4 === 3 ? Q.cut : Q.lod[g % 4]; wearShape(p.u, Q); V.bindVertexArrayOES(m.va); point(G.rocks, 3, 5, F, from[g]); X.drawElementsInstancedANGLE(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, many[g]); } } }
    pieces(); grit(); oreOut(hw, hh); haze(); V.bindVertexArrayOES(null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); gl.disable(gl.BLEND); gl.depthMask(true); if (rockGL) rockGL.again(); }
  function pieces() { const T = L.pieces || 1.5; many.fill(0); let n = 0; for (let i = 0; i < BURSTS; i++) if (storeQ[i] >= 0) { const age = now - store[i * F + 3]; if (age > T || age < -0.001) { storeQ[i] = -1; continue; } many[storeQ[i]]++; n++; } if (!n) return; let sum = 0; for (let g = 0; g < all.length; g++) { from[g] = at[g] = sum; sum += many[g]; }
    for (let i = 0; i < BURSTS; i++) if (storeQ[i] >= 0) { const o = at[storeQ[i]]++ * F, a = i * F; for (let k = 0; k < F; k++) bufB[o + k] = store[a + k]; bufB[o + 19] = i; }
    gl.bindBuffer(gl.ARRAY_BUFFER, G.bursts); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bufB.subarray(0, n * F)); use(P.cut); for (let g = 0; g < all.length; g++) if (many[g]) { const Q = all[g]; wearShape(P.cut.u, Q); V.bindVertexArrayOES(Q.cut.va); point(G.bursts, 3, 5, F, from[g]); X.drawElementsInstancedANGLE(gl.TRIANGLES, Q.cut.n, gl.UNSIGNED_SHORT, 0, many[g]); } }
  // the rings: only the stretch that is still alive is drawn, in two calls where it runs over the end
  function ring(g, b, floats, room, head, n, mode) { V.bindVertexArrayOES(g.va); const first = (head - n + room) % room, a = Math.min(n, room - first); point(b, g.i0, g.attr, floats, first); X.drawArraysInstancedANGLE(mode, 0, g.points, a); if (n > a) { point(b, g.i0, g.attr, floats, 0); X.drawArraysInstancedANGLE(mode, 0, g.points, n - a); } }
  function send(b, data, floats, room, head, n) { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); n = Math.min(n, room); const first = (head - n + room) % room, a = Math.min(n, room - first); gl.bufferSubData(gl.ARRAY_BUFFER, first * floats * 4, data.subarray(first * floats, (first + a) * floats)); if (n > a) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, (n - a) * floats)); }
  function grit() { if (now > chipEnd) chipN = chipNew = 0; while (chipN > chipNew) { const o = (chipAt - chipN + CHIPS) % CHIPS * 8; if (chipB[o + 4] + chipB[o + 5] > now) break; chipN--; } if (!chipN) return; send(G.chips, chipB, 8, CHIPS, chipAt, chipNew); chipNew = 0; use(G.chipP); gl.uniform3fv(G.chipP.u.uChip, chipC); gl.disable(gl.CULL_FACE); ring(G.chip, G.chips, 8, CHIPS, chipAt, chipN, gl.TRIANGLES); }
  function haze() { if (now > dustEnd) dustN = dustNew = 0; while (dustN > dustNew) { const o = (dustAt - dustN + DUSTS) % DUSTS * 12; if (dustB[o + 4] + dustB[o + 5] > now) break; dustN--; } if (!dustN) return; send(G.dusts, dustB, 12, DUSTS, dustAt, dustNew); dustNew = 0; use(G.dustP); gl.uniform3fv(G.dustP.u.uDust, dustC); gl.uniform1i(G.dustP.u.uPuff, 2); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.puff); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); ring(G.dust, G.dusts, 12, DUSTS, dustAt, dustN, gl.TRIANGLE_STRIP); }
  const tints = {}, tint = h => tints[h] || (tints[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  function oreOut(hw, hh) { let n = 0; const list = ores; many.fill(0, 0, 4); for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.ingot) continue; many[Math.min(4, Math.max(1, o.value)) - 1]++; n++; } if (!n) return; from[0] = 0; for (let g = 1; g < 4; g++) from[g] = from[g - 1] + many[g - 1]; for (let g = 0; g < 4; g++) at[g] = from[g];
    for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.ingot) continue; const g = Math.min(4, Math.max(1, o.value)) - 1, k = at[g]++; if (k >= ORES) continue; const c = tint(o.color), left = o.life - o.age, a = k * 8, z = (o.value > 1 ? 8.5 : 6.5) * (o.big ? 1.45 : 1) * (1 + 0.1 * Math.sin(now * 6 + o.ph)); bufO[a] = wrap(o.x - view.cx, WORLD_W); bufO[a + 1] = wrap(o.y - view.cy, WORLD_H); bufO[a + 2] = z * (o.pulled || left > 2.5 ? 1 : 0.6 + 0.4 * Math.abs(Math.sin(o.age * 8))); bufO[a + 3] = now * 2.2 + o.ph; bufO[a + 4] = c[0]; bufO[a + 5] = c[1]; bufO[a + 6] = c[2]; bufO[a + 7] = 1; }
    n = Math.min(n, ORES); gl.bindBuffer(gl.ARRAY_BUFFER, G.ores); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bufO.subarray(0, n * 8)); use(G.oreP); gl.disable(gl.CULL_FACE); for (let g = 0; g < 4; g++) { const m = Math.min(many[g], ORES - from[g]); if (m <= 0) continue; V.bindVertexArrayOES(G.ore[g].va); point(G.ores, 2, 2, 8, from[g]); X.drawArraysInstancedANGLE(gl.TRIANGLES, 0, G.ore[g].points, m); } }

  // ---------- breaking ----------
  const HOW = { gun: 0, soft: 0, ram: 1, clean: 1, plough: 1, lance: 2, scatter: 3, backdraft: 4, sledge: 5, blast: 6, burst: 7 }; // everything else (Drums, posts, Pikes, the big machines) breaks like a ram
  const kit = { ran, btw, how: 0, act: 0, // what look.broke can call
    chip(x, y, vx, vy, life, size, colour) { const o = chipAt * 8, b = chipB; b[o] = x; b[o + 1] = y; b[o + 2] = vx; b[o + 3] = vy; b[o + 4] = now; b[o + 5] = life; b[o + 6] = size; b[o + 7] = colour + ran() * 0.999; chipAt = (chipAt + 1) % CHIPS; chipNew++; chipN = Math.min(CHIPS, chipN + 1); if (now + life > chipEnd) chipEnd = now + life; },
    puff(x, y, vx, vy, life, r0, r1, colour, thick) { const o = dustAt * 12, b = dustB; b[o] = x; b[o + 1] = y; b[o + 2] = vx; b[o + 3] = vy; b[o + 4] = now; b[o + 5] = life; b[o + 6] = r0; b[o + 7] = r1; b[o + 8] = colour; b[o + 9] = kit.how === 6 && thick > 0 ? thick * 0.55 : thick; b[o + 10] = ran(); dustAt = (dustAt + 1) % DUSTS; dustNew++; dustN = Math.min(DUSTS, dustN + 1); if (now + life > dustEnd) dustEnd = now + life; },
    light(x, y, life, r0, r1, colour, strong) { kit.puff(x, y, 0, 0, life, r0, r1, colour, -strong); } };
  // what the beam knocks off while it works: once in 40 ms of the game, from what is drawn, so the game knows nothing of it
  let workAt = 0; function work() { if (now < workAt && now > workAt - 1) return; workAt = now + 0.04; if (!L.work) return; rs = ((now * 1000) | 0) >>> 0; if (beam.on && beam.hit) { let r = null, bd = 1e9; for (const q of rocks) { if (!(q.temp > 0.02) || !(q.hit > 0)) continue; const d = Math.hypot(wrap(q.x - beam.hx, WORLD_W), wrap(q.y - beam.hy, WORLD_H)) - q.hitR; if (d < bd) { bd = d; r = q; } } if (r && bd < 40) { const a = Math.atan2(r.hoty, r.hotx); L.work(r, beam.hx, beam.hy, a, 1 - r.hp / r.maxHp, kit, MAT.indexOf(r.material)); } } }
  // called by gravel() in index.html, in place of its flying squares
  S.broke = (r, by, dx, dy) => { try { broke(r, by, dx, dy); } catch (e) { if (!S.err) console.warn('ROCKS: a break not shown:', e); S.err = e; } }; // a fault in the picture must never stop a step of the game
  const broke = (r, by, dx, dy) => { now = simTime; if (!gl || !L || !P) return; const d = Math.hypot(wrap(r.x - ship.x, WORLD_W), wrap(r.y - ship.y, WORLD_H)); if (r.id !== undefined && r.size > 1) for (let i = 1; i < 3; i++) { young[youngAt * 2] = rockId + i; young[youngAt * 2 + 1] = now; youngAt = (youngAt + 1) % 32; } if (d > 1900 && d > 400 + Math.hypot(1 / (view.kx || 1), 1 / (view.ky || 1))) return; // far out of sight
    rs = ((r.id || 7) * 7919 + ((now * 120) | 0)) >>> 0; const l = Math.hypot(dx, dy) || 1, how = HOW[by] === undefined ? 1 : HOW[by], ux = dx / l, uy = dy / l; kit.how = how; kit.act = act;
    if (how === 6 && BLOW.tag === 'out') { let have = false; for (let i = 0; i < 4; i++) if (Math.abs(boom[i * 4 + 2] - now) < 0.004 && boom[i * 4] === Math.fround(BLOW.x)) have = true; if (!have) { const o = boomAt * 4; boom[o] = BLOW.x; boom[o + 1] = BLOW.y; boom[o + 2] = now; boom[o + 3] = BLAST_T; boomAt = (boomAt + 1) % 4; } }
    let q = r.look; if (!q || q.id !== S.key) { const f = { id: r.id || 1, material: r.material, size: r.size, lode: r.lode, look: null }; q = dress(f); }
    const o = burstAt * F, ax = r.axis || [0, 0, 1], h = (r.angle || 0) * 0.5, sn = Math.sin(h); storeQ[burstAt] = q.Q.no; burstAt = (burstAt + 1) % BURSTS;
    store[o] = r.x; store[o + 1] = r.y; store[o + 2] = r.hitR * q.Q.fit; store[o + 3] = now; store[o + 4] = ax[0] * sn; store[o + 5] = ax[1] * sn; store[o + 6] = ax[2] * sn; store[o + 7] = Math.cos(h); store[o + 8] = q.sx; store[o + 9] = q.sy; store[o + 10] = q.sz; store[o + 11] = ran(); store[o + 12] = r.vx; store[o + 13] = r.vy; store[o + 14] = ux; store[o + 15] = uy; store[o + 16] = how; store[o + 17] = by === 'ram' || by === 'clean' || by === 'plough' ? Math.max(0.35, Math.min(1.6, Math.hypot(ship.vx, ship.vy) / 800)) : 1; store[o + 18] = r.size; store[o + 19] = 0;
    L.broke(r, how, ux, uy, kit, MAT.indexOf(r.material)); };
  S.clear = () => { storeQ.fill(-1); chipN = dustN = chipNew = dustNew = 0; chipEnd = dustEnd = -1; boom.fill(0); };
  // a body that is not one of the rocks: the Sink. False if this look has none
  S.solid = (mat, x, y, r, axis, angle) => { if (!S.on || !table[mat + 3]) return false; const Q = table[mat + 3][0], h = angle * 0.5, sn = Math.sin(h); bufB.fill(0, 0, F); bufB[0] = wrap(x - view.cx, WORLD_W); bufB[1] = wrap(y - view.cy, WORLD_H); bufB[2] = r * Q.fit; bufB[3] = -0.5; bufB[4] = axis[0] * sn; bufB[5] = axis[1] * sn; bufB[6] = axis[2] * sn; bufB[7] = Math.cos(h); bufB[8] = bufB[9] = bufB[10] = bufB[11] = 1; bufB[13] = 1;
    gl.bindBuffer(gl.ARRAY_BUFFER, G.bursts); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bufB.subarray(0, F)); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); use(P.fine); gl.uniform2f(P.fine.u.uZ, 0.0008, 0); wearShape(P.fine.u, Q); V.bindVertexArrayOES(Q.lod[0].va); point(G.bursts, 3, 5, F, 0); X.drawElementsInstancedANGLE(gl.TRIANGLES, Q.lod[0].n, gl.UNSIGNED_SHORT, 0, 1); V.bindVertexArrayOES(null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); if (rockGL) rockGL.again(); return true; };
  // the puffs of dust that other parts of the game leave (bumps, the big machines), on the 2D layer: soft instead of a flat disc
  let puff2 = null; S.dust = (c, x, y, size, f) => { if (!puff2) { puff2 = document.createElement('canvas'); puff2.width = puff2.height = 128; const q = puff2.getContext('2d'); q.globalCompositeOperation = 'lighter'; const rnd = rng(9); for (let i = 0; i < 26; i++) { const a = rnd() * 6.2832, d = 34 * Math.sqrt(rnd()), x0 = 64 + Math.cos(a) * d, y0 = 64 + Math.sin(a) * d, r0 = 12 + 18 * rnd(), g = q.createRadialGradient(x0, y0, 0, x0, y0, r0); g.addColorStop(0, 'rgba(120,114,104,0.20)'); g.addColorStop(1, 'rgba(120,114,104,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); } } const z = size * (0.7 + 1.2 * f) * 2.3; c.globalAlpha = 0.75 * (1 - f); c.drawImage(puff2, x - z / 2, y - z / 2, z, z); };
  S.info = () => ({ id: S.id, shapes: all.length, memoryMB: +((built[S.key] ? built[S.key].memory : S.memory) / 1048576).toFixed(1), act, chips: chipN, dust: dustN });
  return S;
})();
