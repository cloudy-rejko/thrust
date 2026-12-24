// Draws rocks as live, lit 3D shapes with WebGL, so they can turn smoothly at any speed about any axis.
// The shapes come from rock3d.js (THRUST_ROCK3D.build). The lighting matches the pre-rendered sprites:
// one hard light from the upper left, a faint cool fill, a rim, and shiny ore seams.
'use strict';
(function () {
  const VS = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aGloss;
    uniform mat3 uRot; uniform vec2 uCenter; uniform vec2 uScale; uniform float uDepth;
    varying vec3 vN; varying vec3 vC; varying float vG; varying vec3 vP;
    void main() {
      vec3 p = uRot * aPos;
      vN = uRot * aNor; vC = aCol; vG = aGloss; vP = aPos;
      gl_Position = vec4(uCenter + p.xy * uScale, uDepth - p.z * 0.004, 1.0);
    }`;
  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vN; varying vec3 vC; varying float vG; varying vec3 vP;
    uniform float uDetail; uniform float uPx; uniform float uTint;
    uniform float uModel; uniform sampler2D uTex; uniform vec4 uTexXf; uniform vec2 uTexZ; uniform mat3 uRotF; // models: a top-down map of each model, r = how open to the sky, g = worn edge
    // fine surface grain, worked out per pixel from the point on the rock, so it turns with the rock
    float h3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }
    uniform float uHeat; uniform float uTemp; uniform vec3 uHot; uniform float uGlow; uniform vec2 uEmis; uniform float uFlash; uniform float uSeam; // uSeam: above 0 white seams (a soft piece), below 0 dark cracks (about to break)
    const vec3 KEY = vec3(-0.680, -0.640, 0.360) / 1.0006;
    const vec3 FILL = vec3(0.757, 0.595, 0.270);
    const vec3 HALF = vec3(-0.412, -0.388, 0.825);
    void main() {
      vec3 n = normalize(vN), alb = vC;
      if (uDetail > 0.0) {
        float fine = clamp((uPx - 30.0) / 50.0, 0.0, 1.0), rock = 1.0 - clamp(vG, 0.0, 1.0); // small rocks on screen get less grain, so they do not shimmer
        float h = vn(vP * 6.0) * 0.62 + vn(vP * 15.0) * 0.38 * fine;
        #ifdef DERIV
        vec2 g2 = vec2(dFdx(h), dFdy(h)) * uPx;
        n = normalize(n + vec3(-g2.x, g2.y, 0.0) * 0.16 * uDetail * rock * clamp(uPx / 50.0, 0.0, 1.0));
        #endif
        alb *= mix(1.0, 0.62 + 0.76 * h, rock) * uTint;
      }
      float ao = 1.0, wear = 0.0, sh = 0.0, panel = 0.5;
      if (uModel > 0.5) {
        vec3 tx = texture2D(uTex, (vP.xy - uTexXf.xy) * uTexXf.zw).rgb;
        ao = tx.r; wear = tx.g;
        // parts throw shadows on each other: walk from this point toward the light over the model's height map
        vec3 Lm = vec3(dot(uRotF[0], KEY), dot(uRotF[1], KEY), dot(uRotF[2], KEY));
        for (int i = 1; i <= 9; i++) {
          vec3 q = vP + Lm * (float(i) * 0.16 * uTexZ.y + 0.01);
          float hq = texture2D(uTex, (q.xy - uTexXf.xy) * uTexXf.zw).b * uTexZ.y + uTexZ.x;
          sh = max(sh, smoothstep(0.012, 0.05, hq - q.z) * (1.0 - float(i) * 0.07));
        }
        panel = h3(vec3(floor(vP.xy * 6.5), 3.0)); // plates differ a little in tone and polish
        if (vG <= 1.0) { // used metal: uneven tone, streaks, and bare bright edges where the paint has gone
          float fine = clamp((uPx - 20.0) / 60.0, 0.0, 1.0);
          float gr = vn(vP * 6.0) * 0.6 + vn(vP * vec3(31.0, 9.0, 9.0)) * 0.4 * fine;
          alb *= (0.74 + 0.52 * gr) * (0.88 + 0.24 * panel);
          alb = mix(alb, alb * 1.7 + 0.05, wear * (0.45 + 0.5 * gr));
        }
      }
      float key = max(0.0, dot(n, KEY)), fill = max(0.0, dot(n, FILL));
      // gloss above 1 marks a face that gives off light (models only): 1..2 channel A, 2..3 channel B
      float lit = vG > 2.0 ? (vG - 2.0) * uEmis.y : vG > 1.0 ? (vG - 1.0) * uEmis.x : 0.0;
      float g = vG > 1.0 ? 0.2 : vG;
      float spec = pow(max(0.0, dot(n, HALF)), 22.0) * 0.12 * (1.0 + 7.0 * g);
      if (uDetail > 0.0) spec *= mix(clamp(dot(alb, vec3(1.4)), 0.0, 1.0), 1.0, clamp(g, 0.0, 1.0)); // dull rock shines only as much as it is pale
      float edge = 1.0 - max(0.0, n.z);
      float rim = edge * edge * edge * 0.2 * (0.35 + 0.65 * key);
      if (uDetail > 0.0) rim *= 0.35 + clamp(dot(alb, vec3(1.0)), 0.0, 0.65);
      vec3 c = alb * (0.045 + g * uGlow + vec3(1.5, 1.42, 1.3) * key + vec3(0.05, 0.075, 0.13) * fill) + spec + rim * vec3(0.8, 0.9, 1.0);
      if (uModel > 0.5) { // hard surfaces: the paint scatters, the metal under it mirrors the key light and the cold sky
        float metal = clamp(g * (0.75 + 0.5 * panel), 0.0, 1.0), lit1 = 1.0 - 0.92 * sh;
        key *= lit1;
        float sp = (pow(max(0.0, dot(n, HALF)), mix(9.0, 64.0, metal)) * mix(0.06, 1.2, metal) + wear * 0.3 * key) * lit1;
        vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
        float sun = max(0.0, dot(r, KEY));
        vec3 env = vec3(1.0, 0.94, 0.84) * sun * sun * sun * 0.6 * lit1 + vec3(0.10, 0.17, 0.30) * max(0.0, dot(r, FILL)) * 0.8 + vec3(0.02, 0.03, 0.05);
        vec3 dif = alb * (0.035 + vec3(2.0, 1.88, 1.7) * key + vec3(0.09, 0.14, 0.26) * fill * (0.4 + 0.6 * fill));
        float shade = 0.25 + 0.75 * ao;
        c = (dif * (1.0 - 0.4 * metal) + (sp + env * metal * 0.8) * mix(vec3(1.0), alb * 3.0, 0.55)) * shade * shade + rim * vec3(0.5, 0.62, 0.8) * ao;
      }
      // Laser heat: a hot spot where the beam lands that spreads round the rock as it heats up,
      // going from dull red through orange to yellow-white. uTemp runs 0..1.
      float spread = mix(0.22, 1.7, uTemp);
      float spot = smoothstep(1.0 - spread, 1.0, dot(n, uHot)) * uTemp;
      vec3 hot = mix(vec3(0.85, 0.10, 0.02), vec3(1.0, 0.46, 0.06), smoothstep(0.15, 0.55, spot));
      hot = mix(hot, vec3(1.0, 0.92, 0.62), smoothstep(0.62, 1.0, spot));
      c += hot * spot * 0.7 + vec3(1.0, 0.5, 0.15) * g * uTemp * 0.4;
      // a rock close to breaking keeps a faint glow in its seams and edges
      c += vec3(1.0, 0.40, 0.10) * uHeat * (0.03 + 0.24 * edge * edge + 0.3 * g);
      if (uDetail > 0.0 && uSeam != 0.0) {
        vec3 w3 = vP + 0.22 * vec3(vn(vP * 4.0), vn(vP * 4.0 + 9.0), vn(vP * 4.0 + 21.0));
        float q = min(abs(vn(w3 * 2.3 + 5.0) - 0.5), abs(vn(w3 * 3.7 + 31.0) - 0.5) * 1.5);
        if (uSeam > 0.0) c += vec3(1.0, 0.98, 0.93) * uSeam * (1.25 * smoothstep(0.05, 0.012, q) + 0.32 * smoothstep(0.17, 0.0, q));
        else { float k = -uSeam, wd = 0.015 + 0.075 * k, crack = smoothstep(wd, wd * 0.45, q); c = mix(c * (1.0 - 0.25 * k), vec3(0.004), crack) + alb * 0.5 * key * (smoothstep(wd * 2.0, wd * 1.2, q) - smoothstep(wd * 1.2, wd * 0.8, q)); } // a pale lip along each crack gives it depth
      }
      c = mix(c, vC * 0.25, step(1.0, vG) * 0.75) + vC * vC * lit * 1.9; // a lamp is dark when off, bright when on (squared, so its colour stays deep instead of washing out)
      c = mix(c, vec3(1.0, 0.96, 0.9), uFlash);
      gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }`;
  // Skins that were painted beforehand (sleeper-body.js): the map holds the slope of the surface (r, g), its height (b) and its tone (a). Cheaper than the models' look: the grain is in the map, and five
  // looks toward the light do. A program of its own, because one more branch in the shared one makes every rock dearer.
  const SKIN = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vC; varying float vG; varying vec3 vP;
    uniform sampler2D uTex; uniform vec4 uTexXf; uniform vec2 uTexZ; uniform mat3 uRotF; uniform vec2 uEmis; uniform float uFlash;
    const vec3 KEY = vec3(-0.680, -0.640, 0.360) / 1.0006;
    const vec3 FILL = vec3(0.757, 0.595, 0.270);
    const vec3 HALF = vec3(-0.412, -0.388, 0.825);
    void show(vec3 c) { gl_FragColor = vec4(pow(clamp(mix(c, vec3(1.0, 0.96, 0.9), uFlash), 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); }
    void main() {
      vec4 t = texture2D(uTex, (vP.xy - uTexXf.xy) * uTexXf.zw);
      if (vG > 1.0) { show(vC * 0.07 + vC * vC * (vG > 2.0 ? (vG - 2.0) * uEmis.y : (vG - 1.0) * uEmis.x) * 1.9); return; }
      vec3 m = vec3(t.xy * 2.0 - 1.0, 0.0); m.z = sqrt(max(0.04, 1.0 - dot(m.xy, m.xy)));
      vec3 n = normalize(uRotF * m), L = vec3(dot(uRotF[0], KEY), dot(uRotF[1], KEY), dot(uRotF[2], KEY)), alb = vC * t.a * 1.7;
      float z = t.z * uTexZ.y, sh = 0.0;
      for (int i = 1; i <= 5; i++) { float f = float(i), s = 0.05 + 0.05 * f * f; sh = max(sh, smoothstep(0.03, 0.12, texture2D(uTex, (vP.xy + L.xy * s - uTexXf.xy) * uTexXf.zw).z * uTexZ.y - z - L.z * s) * (1.0 - 0.08 * f)); }
      float on = 1.0 - 0.9 * sh, metal = clamp(vG + (t.a - 0.6) * 1.1, 0.05, 1.0), key = max(0.0, dot(n, KEY)) * on, fill = max(0.0, dot(n, FILL)), edge = 1.0 - max(0.0, n.z);
      vec3 r = reflect(vec3(0.0, 0.0, -1.0), n); float sun = max(0.0, dot(r, KEY));
      vec3 env = vec3(1.0, 0.94, 0.84) * sun * sun * sun * 0.6 * on + vec3(0.10, 0.17, 0.30) * max(0.0, dot(r, FILL)) * 0.8 + vec3(0.02, 0.03, 0.05);
      vec3 dif = alb * (0.04 + vec3(2.0, 1.88, 1.7) * key + vec3(0.09, 0.14, 0.26) * fill * (0.4 + 0.6 * fill));
      float sp = pow(max(0.0, dot(n, HALF)), mix(9.0, 48.0, metal)) * mix(0.05, 0.9, metal) * on;
      show(dif * (1.0 - 0.4 * metal) + (sp + env * metal * 0.8) * mix(vec3(1.0), alb * 3.0, 0.7) * smoothstep(0.05, 0.5, t.a) + edge * edge * edge * 0.16 * (0.35 + 0.65 * key) * vec3(0.5, 0.62, 0.8));
    }`;

  function create(canvas) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true }); } catch (e) {}
    if (!gl) return null;
    const deriv = !!gl.getExtension('OES_standard_derivatives');
    function shader(type, src) {
      if (type === gl.FRAGMENT_SHADER && deriv) src = '#extension GL_OES_standard_derivatives : enable\n#define DERIV\n' + src;
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const NAMES = { model: 'uModel', tex: 'uTex', texXf: 'uTexXf', texZ: 'uTexZ', rotF: 'uRotF', rot: 'uRot', center: 'uCenter', scale: 'uScale', depth: 'uDepth', heat: 'uHeat', temp: 'uTemp', hot: 'uHot', glow: 'uGlow', emis: 'uEmis', flash: 'uFlash', seam: 'uSeam', detail: 'uDetail', px: 'uPx', tint: 'uTint' };
    function program(fs) {
      const prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs)); ['aPos', 'aNor', 'aCol', 'aGloss'].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); // the same places in both programs
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const loc = { pos: 0, nor: 1, col: 2, gloss: 3 };
      for (const k in NAMES) loc[k] = gl.getUniformLocation(prog, NAMES[k]); // what a program does not use has no place, and setting it does nothing
      return { prog, loc };
    }
    let shared, skin, loc;
    try { shared = program(FS); skin = program(SKIN); loc = shared.loc; } catch (e) { console.warn('rock renderer unavailable', e); return null; }
    const meshes = [];
    let view = null, slice = 0, mslice = 0, partSlice = 0, bound = -1, mode = 0, white = null;
    const m9 = new Float32Array(9);
    const use = p => { gl.useProgram(p.prog); loc = p.loc; bound = mode = -1; };

    return {
      // rock: what THRUST_ROCK3D.build returns. Returns a mesh id.
      addMesh(rock) {
        const n = rock.S.nv, data = new Float32Array(n * 10);
        for (let i = 0; i < n; i++) {
          const o = i * 10, j = i * 3;
          data[o] = rock.pos[j]; data[o + 1] = rock.pos[j + 1]; data[o + 2] = rock.pos[j + 2];
          data[o + 3] = rock.nor[j]; data[o + 4] = rock.nor[j + 1]; data[o + 5] = rock.nor[j + 2];
          data[o + 6] = rock.col[j]; data[o + 7] = rock.col[j + 1]; data[o + 8] = rock.col[j + 2];
          data[o + 9] = rock.gloss[i];
        }
        const idx = new Uint16Array(rock.S.faces); // at most 10242 points, so 16 bits are enough
        const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
        let tex = null, xf = [0, 0, 1, 1], tz = [-1000, 0];
        if (rock.tex) { // a model's top-down shading map
          tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rock.tex.w || rock.tex.size, rock.tex.h || rock.tex.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, rock.tex.data);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          xf = rock.tex.xf; tz = rock.tex.z;
        }
        meshes.push({ vbo, ibo, count: idx.length, meanR: rock.meanR, glow: rock.glow, front: rock.flip > 0 ? gl.CCW : gl.CW, tex, xf, tz, baked: rock.baked ? 1 : 0 });
        return meshes.length - 1;
      },
      // for a skin that is damaged while it is in use (sleeper-body.js). points: all its points as addMesh lays them out, ten numbers each. x, y, w, h, data: a piece of its map
      repaint(id, points, x, y, w, h, data) {
        const m = meshes[id]; gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, points); bound = -1;
        gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D);
      },
      again() { loc = null; slice = 160; }, // somebody else has drawn with this context (rockkit.js): the next call sets everything anew, and slabs still lie over the rocks
      meanRadius(id) { return meshes[id].meanR; },
      // w, h: canvas size in device pixels. cx, cy: world point at the screen centre. s: device pixels per world unit.
      begin(w, h, cx, cy, s) {
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        use(shared); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
        view = { kx: 2 * s / w, ky: 2 * s / h, cx, cy, s }; slice = 0; mslice = 0; bound = -1; mode = 0;
        gl.uniform2f(loc.emis, 0, 0); gl.uniform1f(loc.flash, 0); gl.uniform1f(loc.detail, 1); gl.uniform1f(loc.tint, 1);
        gl.uniform1f(loc.model, 0); gl.uniform1i(loc.tex, 0); gl.activeTexture(gl.TEXTURE0);
        if (!white) { white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255])); }
        gl.bindTexture(gl.TEXTURE_2D, white);
      },
      // x, y: world position. radius: the rock's average radius in world units. axis: unit vector. angle: radians.
      // temp: laser heat 0..1. hotx, hoty: screen direction from the rock's centre to where the beam lands.
      draw(id, x, y, radius, axis, angle, heat, temp, hotx, hoty, tint, seam) {
        const m = meshes[id];
        if (loc !== shared.loc) use(shared); if (mode !== 0) { mode = 0; gl.enable(gl.CULL_FACE); gl.uniform2f(loc.emis, 0, 0); gl.uniform1f(loc.flash, 0); gl.uniform1f(loc.detail, 1); gl.uniform1f(loc.model, 0); }
        if (bound !== id) {
          gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
          gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 40, 0);
          gl.enableVertexAttribArray(loc.nor); gl.vertexAttribPointer(loc.nor, 3, gl.FLOAT, false, 40, 12);
          gl.enableVertexAttribArray(loc.col); gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, 40, 24);
          gl.enableVertexAttribArray(loc.gloss); gl.vertexAttribPointer(loc.gloss, 1, gl.FLOAT, false, 40, 36);
          gl.uniform1f(loc.glow, m.glow); gl.frontFace(m.front);
          bound = id;
        }
        const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c, ax = axis[0], ay = axis[1], az = axis[2];
        // column-major for WebGL
        m9[0] = t * ax * ax + c;      m9[1] = t * ax * ay + s * az; m9[2] = t * ax * az - s * ay;
        m9[3] = t * ax * ay - s * az; m9[4] = t * ay * ay + c;      m9[5] = t * ay * az + s * ax;
        m9[6] = t * ax * az + s * ay; m9[7] = t * ay * az - s * ax; m9[8] = t * az * az + c;
        gl.uniformMatrix3fv(loc.rot, false, m9);
        const k = radius / m.meanR;
        gl.uniform2f(loc.center, (x - view.cx) * view.kx, -(y - view.cy) * view.ky);
        gl.uniform2f(loc.scale, k * view.kx, -k * view.ky); // screen y points down, clip y points up
        gl.uniform1f(loc.depth, 0.9 - 1.4 * ((slice++ % 200) / 200)); // each rock gets its own depth slice; models sit in front
        gl.uniform1f(loc.heat, heat); gl.uniform1f(loc.temp, temp); gl.uniform1f(loc.px, k * view.s); gl.uniform1f(loc.tint, tint || 1); gl.uniform1f(loc.seam, seam || 0);
        const hl = Math.hypot(hotx, hoty, 0.45) || 1; gl.uniform3f(loc.hot, hotx / hl, hoty / hl, 0.45 / hl);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      },
      // A hard-surface model (models.js). scale: world units per model unit. yaw: heading, as on the 2D canvas.
      // roll: bank about the model's long axis. emA, emB: brightness of its two light channels. flash: 0..1 white-out.
      drawModel(id, x, y, scale, yaw, roll, emA, emB, flash) {
        const c = Math.cos(yaw), s = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
        m9[0] = c;       m9[1] = s;       m9[2] = 0;
        m9[3] = -s * cr; m9[4] = c * cr;  m9[5] = sr;
        m9[6] = s * sr;  m9[7] = -c * sr; m9[8] = cr;
        this._model(id, x, y, scale, emA, emB, flash);
      },
      // the same, turning about any axis (for tumbling pickups)
      drawSpin(id, x, y, scale, axis, angle, emA, emB, flash) {
        const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c, ax = axis[0], ay = axis[1], az = axis[2];
        m9[0] = t * ax * ax + c;      m9[1] = t * ax * ay + s * az; m9[2] = t * ax * az - s * ay;
        m9[3] = t * ax * ay - s * az; m9[4] = t * ay * ay + c;      m9[5] = t * ay * az + s * ax;
        m9[6] = t * ax * az + s * ay; m9[7] = t * ay * az - s * ax; m9[8] = t * az * az + c;
        this._model(id, x, y, scale, emA, emB, flash);
      },
      // A machine made of several moving parts. nextModel() once, then drawPart for each: they share one depth slice, so
      // a part that lies higher (z, in model units) covers a lower one whatever the order. pitch lifts the nose, roll as above.
      nextModel() { partSlice = mslice++; },
      drawPart(id, x, y, z, scale, yaw, pitch, roll, emA, emB, flash) {
        const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
        m9[0] = c * cp; m9[1] = s * cp; m9[2] = sp;
        m9[3] = -s * cr - sr * c * sp; m9[4] = c * cr - sr * s * sp; m9[5] = sr * cp;
        m9[6] = s * sr - cr * c * sp;  m9[7] = -c * sr - cr * s * sp; m9[8] = cr * cp;
        this._model(id, x, y, scale, emA, emB, flash, partSlice, z);
      },
      // A piece of rock that belongs to a machine: the look of a rock, but in the depth slice of the last nextModel(), so that it lies over the parts it covers. It only ever turns
      // about the upright axis (yaw). Its heights count like those of a model (30 to a unit), so the mesh brings normals with z times 30 / scale. seam: below 0 dark cracks, as in draw. For the reef that grows on the Sleeper.
      drawShell(id, x, y, z, scale, yaw, tint, seam) {
        const m = meshes[id], c = Math.cos(yaw), s = Math.sin(yaw), k = scale / m.meanR;
        if (loc !== shared.loc) use(shared); if (mode !== 2) { mode = 2; gl.disable(gl.CULL_FACE); gl.uniform2f(loc.emis, 0, 0); gl.uniform1f(loc.flash, 0); gl.uniform1f(loc.detail, 0.6); gl.uniform1f(loc.model, 0); gl.uniform1f(loc.heat, 0); gl.uniform1f(loc.temp, 0); gl.uniform3f(loc.hot, 0, 0, 1); }
        if (bound !== id) {
          gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
          gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(loc.nor, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(loc.gloss, 1, gl.FLOAT, false, 40, 36);
          for (const q of [loc.pos, loc.nor, loc.col, loc.gloss]) gl.enableVertexAttribArray(q); gl.uniform1f(loc.glow, m.glow); bound = id;
        }
        m9[0] = c; m9[1] = s; m9[2] = 0; m9[3] = -s; m9[4] = c; m9[5] = 0; m9[6] = 0; m9[7] = 0; m9[8] = k / 30; gl.uniformMatrix3fv(loc.rot, false, m9);
        gl.uniform2f(loc.center, (x - view.cx) * view.kx, -(y - view.cy) * view.ky); gl.uniform2f(loc.scale, k * view.kx, -k * view.ky);
        gl.uniform1f(loc.depth, -0.55 - 0.4 * ((partSlice % 60) / 60) - (z || 0) / 30 * 0.004); gl.uniform1f(loc.px, k * view.s); gl.uniform1f(loc.tint, tint || 1); gl.uniform1f(loc.seam, seam || 0);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      },
      _model(id, x, y, scale, emA, emB, flash, at, z) {
        const m = meshes[id];
        const p = m.baked ? skin : shared; if (loc !== p.loc) use(p); if (mode !== 1) { mode = 1; gl.disable(gl.CULL_FACE); gl.uniform1f(loc.detail, 0); gl.uniform1f(loc.model, 1); gl.uniform1f(loc.heat, 0); gl.uniform1f(loc.temp, 0); gl.uniform3f(loc.hot, 0, 0, 1); }
        if (bound !== id) {
          gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
          gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 40, 0);
          gl.enableVertexAttribArray(loc.nor); gl.vertexAttribPointer(loc.nor, 3, gl.FLOAT, false, 40, 12);
          gl.enableVertexAttribArray(loc.col); gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, 40, 24);
          gl.enableVertexAttribArray(loc.gloss); gl.vertexAttribPointer(loc.gloss, 1, gl.FLOAT, false, 40, 36);
          gl.uniform1f(loc.glow, 0);
          gl.bindTexture(gl.TEXTURE_2D, m.tex || white); gl.uniform4f(loc.texXf, m.xf[0], m.xf[1], m.xf[2], m.xf[3]); gl.uniform2f(loc.texZ, m.tz[0], m.tz[1]);
          bound = id;
        }
        gl.uniformMatrix3fv(loc.rot, false, m9); gl.uniformMatrix3fv(loc.rotF, false, m9);
        const k = scale / m.meanR;
        gl.uniform2f(loc.center, (x - view.cx) * view.kx, -(y - view.cy) * view.ky);
        gl.uniform2f(loc.scale, k * view.kx, -k * view.ky);
        gl.uniform1f(loc.depth, -0.55 - 0.4 * (((at === undefined ? mslice++ : at) % 60) / 60) - (z || 0) / 30 * 0.004);
        gl.uniform2f(loc.emis, emA, emB); gl.uniform1f(loc.flash, flash || 0); gl.uniform1f(loc.px, k * view.s);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      },
    };
  }
  window.THRUST_ROCKGL = { create };
})();
