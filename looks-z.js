// Weapon looks, entry Z.
'use strict';

(() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const rgba = (rgb, a) => 'rgba(' + rgb + ',' + clamp(a, 0, 1).toFixed(3) + ')';

  // Every fill and stroke goes through these, so no state is ever assumed.
  function add(ctx) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; }
  function over(ctx) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  function glow(ctx, env, rgb, x, y, size, alpha) {
    if (alpha <= 0.004 || size <= 0.5) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    env.glow(rgb, x, y, size, Math.min(1, alpha));
    ctx.globalAlpha = 1;
  }
  function line(ctx, x0, y0, x1, y1, w, style, cap) {
    ctx.lineWidth = w; ctx.strokeStyle = style; ctx.lineCap = cap || 'butt';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // A soft glow stretched along an angle: gas jets, plumes, sheets of vapour.
  function plume(ctx, env, rgb, x, y, len, wid, ang, alpha) {
    if (alpha <= 0.004 || len < 1 || wid < 1) return;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang); ctx.scale(len / wid, 1);
    glow(ctx, env, rgb, 0, 0, wid, alpha);
    ctx.restore();
  }
  // A leaf-shaped sliver added to the current path: thickest near (x0,y0), pointed at both ends.
  function sliver(ctx, x0, y0, x1, y1, w) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * w, ny = dx / l * w, mx = x0 + dx * 0.2, my = y0 + dy * 0.2;
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx + nx, my + ny, x1, y1);
    ctx.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  }
  // Fills the current path with a glow profile across the local x axis.
  function across(ctx, w, stops) {
    const g = ctx.createLinearGradient(0, -w, 0, w);
    for (const [o, c, a] of stops) {
      g.addColorStop(0.5 - o * 0.5, rgba(c, a));
      if (o) g.addColorStop(0.5 + o * 0.5, rgba(c, a));
    }
    ctx.fillStyle = g; ctx.fill();
  }
  // Soft dark or coloured puff, normal blending: smoke has to cover, not shine.
  function puff(ctx, x, y, r, rgb, alpha) {
    if (alpha <= 0.004 || r <= 0.5) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(rgb, alpha));
    g.addColorStop(0.55, rgba(rgb, alpha * 0.55));
    g.addColorStop(1, rgba(rgb, 0));
    over(ctx);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  // ------------------------------------------------------------------ laser

  const SP_MAX = 110;
  const laserStates = new WeakMap();

  function laserState(ctx, env) {
    let s = laserStates.get(ctx);
    if (!s) { s = { p: [], n: 0, acc: 0, slag: 0, last: -1 }; laserStates.set(ctx, s); }
    if (Math.abs(env.t - s.last) > 0.15) { s.p.length = 0; s.acc = 0; s.slag = 0; }
    s.last = env.t;
    return s;
  }

  function laserSparks(ctx, d, env, power) {
    const s = laserState(ctx, env), dt = clamp(env.dt || 0, 0, 0.05), P = s.p;
    if (d.hit) {
      s.acc += dt * (d.weak ? 35 : 120 + 90 * (power - 1));
      s.slag += dt * (d.weak ? 3 : 13 + 9 * (power - 1));
      while (s.acc >= 1) {
        s.acc -= 1;
        const n = ++s.n, h = env.hash(n, 11, 1), h2 = env.hash(n, 11, 2), h3 = env.hash(n, 11, 3);
        if (P.length >= SP_MAX) continue;
        // two lobes, thrown back and to the sides, as from a cutting torch
        const side = h < 0.5 ? -1 : 1;
        const an = d.a + Math.PI + side * (0.25 + 1.15 * Math.pow(h2, 0.8));
        const v = (180 + 520 * h3 * h3) * (0.8 + 0.25 * power);
        P.push({ x: d.hx, y: d.hy, vx: Math.cos(an) * v, vy: Math.sin(an) * v,
          age: h * dt, life: 0.14 + 0.34 * env.hash(n, 11, 4), w: 1, slag: false });
      }
      while (s.slag >= 1) {
        s.slag -= 1;
        const n = ++s.n, h = env.hash(n, 12, 1);
        if (P.length >= SP_MAX) continue;
        const an = d.a + Math.PI + (h - 0.5) * 2.7, v = 35 + 95 * env.hash(n, 12, 2);
        P.push({ x: d.hx, y: d.hy, vx: Math.cos(an) * v, vy: Math.sin(an) * v,
          age: 0, life: 0.55 + 0.6 * env.hash(n, 12, 3), w: 1.9 + 2.6 * env.hash(n, 12, 4), slag: true });
      }
    } else { s.acc = 0; s.slag = 0; }
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      q.age += dt;
      if (q.age >= q.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const k = Math.exp(-dt * (q.slag ? 1.5 : 4.2));
      q.vx *= k; q.vy *= k; q.x += q.vx * dt; q.y += q.vy * dt;
    }
    if (!P.length) return;
    // metal cools: three heats, each drawn as one path
    const heat = ['255,240,208', '255,172,72', '214,74,24'];
    add(ctx);
    ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      ctx.strokeStyle = rgba(heat[b], [0.95, 0.85, 0.6][b]);
      ctx.lineWidth = [2.3, 1.8, 1.3][b];
      ctx.beginPath();
      for (const q of P) {
        const u = q.age / q.life;
        if (q.slag || (u < 0.3 ? 0 : u < 0.68 ? 1 : 2) !== b) continue;
        ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.045, q.y - q.vy * 0.045);
      }
      ctx.stroke();
      ctx.fillStyle = rgba(heat[b], [1, 0.95, 0.75][b]);
      ctx.beginPath();
      for (const q of P) {
        const u = q.age / q.life;
        if (!q.slag || (u < 0.22 ? 0 : u < 0.6 ? 1 : 2) !== b) continue;
        const r = q.w * (1 - 0.45 * u);
        ctx.moveTo(q.x + r, q.y); ctx.arc(q.x, q.y, r, 0, TAU);
      }
      ctx.fill();
    }
  }

  function laserBeam(ctx, x0, x1, w, bright, fade, warm, hold) {
    // stacked strokes along +x; fade = the far end dissolves (nothing was hit)
    const layers = [
      [w * 8.4, '255,120,34', 0.022], [w * 6.9, '255,122,36', 0.024], [w * 5.6, '255,126,38', 0.03],
      [w * 4.5, '255,132,42', 0.042], [w * 3.6, '255,140,48', 0.065], [w * 2.8, '255,150,56', 0.10],
      [w * 2.15, '255,166,72', 0.17], [w * 1.6, '255,190,104', 0.30], [w * 1.15, '255,214,146', 0.5], [w * 0.74, warm, 1],
    ];
    for (const [lw, c, a] of layers) {
      let st = rgba(c, a * bright);
      const soft = lw > w * 1.5, len = Math.max(1, x1 - x0), rise = Math.min(0.3, lw * 2.2 / len);
      if (fade || soft) {
        const g = ctx.createLinearGradient(x0, 0, x0 + len, 0);
        // the soft layers swell out of the muzzle instead of starting square
        g.addColorStop(0, rgba(c, soft ? 0 : a * bright)); g.addColorStop(rise, st);
        if (fade) { g.addColorStop(hold || 0.55, rgba(c, a * bright * 0.8)); g.addColorStop(1, rgba(c, 0)); }
        st = g;
      }
      line(ctx, x0, 0, Math.max(x0, x1 - (fade ? 0 : lw * 0.2)), 0, lw, st);
    }
  }

  THRUST_LOOKS.add('laser', {
    id: 'z',
    name: 'Cutting torch',
    text: 'A steady warm-white beam in a soft amber sheath that melts a glowing pit where it cuts and throws sparks and cooling drops of slag back at you.',
    draw(ctx, d, env) {
      const t = env.t, od = clamp(d.overdrive || 0, 0, 1);
      const L = Math.hypot(d.x1 - d.x0, d.y1 - d.y0);
      const H = d.hit ? Math.min(L, Math.hypot(d.hx - d.x0, d.hy - d.y0)) : L;
      const power = (d.weak ? 0.45 : 1) * (d.strong ? 1.4 : 1) * (1 + 1.1 * od);
      const breathe = 1 + 0.045 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 23.7);
      let w = 4.7 * power * breathe, bright = Math.min(1.25, 0.86 + 0.24 * od + (d.strong ? 0.12 : 0));
      if (d.weak) {
        const f = env.hash(Math.floor(t * 24), 5, 1);
        bright = 0.32 + 0.38 * f;
        w *= 0.75 + 0.4 * f;
      }

      ctx.save();
      ctx.translate(d.x0, d.y0);
      ctx.rotate(d.a);
      add(ctx);
      if (d.weak) {
        // starved: a thin continuous thread with broken bright runs sliding along it
        line(ctx, 0, 0, H, 0, w * 3, rgba('255,130,44', 0.16 * bright));
        line(ctx, 0, 0, H, 0, w * 0.7, rgba('255,176,92', 0.5 * bright));
        ctx.setLineDash([46, 13, 17, 26, 70, 9]);
        ctx.lineDashOffset = -((t * 620) % 181);
        line(ctx, 0, 0, H, 0, w * 1.1, rgba('255,228,182', 0.95 * bright));
        ctx.setLineDash([]);
      } else {
        laserBeam(ctx, 0, H, w, bright, !d.hit, od > 0.5 ? '255,250,240' : '255,240,214');
        // density knots: long slim swellings of light travelling to the target
        const gap = 118, off = (t * 780) % gap;
        ctx.fillStyle = rgba('255,214,146', 0.3);
        ctx.beginPath();
        for (let x = off, i = 0; x < H - 24 && i < 8; x += gap, i++) {
          if (!d.hit && x > H * 0.7) break;
          const l = 44, hw = w * (0.85 - 0.25 * od);
          if (x < l) continue;
          ctx.moveTo(x - l, 0);
          ctx.quadraticCurveTo(x, -hw * 2, x + l * 0.6, 0);
          ctx.quadraticCurveTo(x, hw * 2, x - l, 0);
        }
        ctx.fill();
        if (od > 0.03) {
          // overdrive: two currents wind round the beam and tighten on the target
          for (let s = 0; s < 2; s++) {
            ctx.strokeStyle = rgba('255,166,74', 0.45 * od);
            ctx.lineWidth = 1.1 + 0.9 * od; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath();
            const n = Math.min(125, Math.ceil(H / 6)), amp = w * (1.15 + 0.35 * od);
            for (let i = 0; i <= n; i++) {
              const x = H * i / n;
              const env0 = Math.min(1, x / 40) * (d.hit ? 1 - 0.55 * x / (H || 1) : 1 - x / (H || 1));
              const y = amp * env0 * Math.sin(x * 0.062 - t * 34 + s * Math.PI);
              if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            }
            ctx.stroke();
          }
        }
        if (d.hit && d.pierce && L - H > 4) {
          ctx.save();
          ctx.translate(H, 0);
          add(ctx);
          laserBeam(ctx, 0, L - H, w * 0.68, bright * 0.78, true, '255,226,180', 0.88);
          ctx.restore();
        }
      }
      // the aperture: a small hot throat, not a ball
      add(ctx);
      ctx.fillStyle = rgba('255,206,136', 0.7 * bright);
      ctx.beginPath(); sliver(ctx, -5, 0, 62 + 40 * od, 0, w * 1.5); ctx.fill();
      plume(ctx, env, '255,196,120', 8, 0, 70 * (0.7 + 0.35 * power), 22 * (0.7 + 0.35 * power), 0, 0.6 * bright);
      glow(ctx, env, '255,164,72', 2, 0, 34 * (0.7 + 0.35 * power), 0.55 * bright);
      ctx.restore();

      if (d.hit) {
        ctx.save();
        ctx.translate(d.hx, d.hy);
        ctx.rotate(d.a);
        const f = 0.88 + 0.12 * Math.sin(t * 41) + 0.1 * (env.hash(Math.floor(t * 40), 6, 1) - 0.5);
        const k = d.weak ? 0.6 : 1.05 + 0.27 * power;
        // charred lip, so the heat sits in the stone instead of on top of it
        puff(ctx, 12, 0, 30 * k, '18,8,5', 0.6);
        // light thrown on the rock around the cut
        glow(ctx, env, '255,120,36', 6, 0, 150 * k, 0.36 * f * bright);
        glow(ctx, env, '255,150,58', 3, 0, 72 * k, 0.55 * f * bright);
        // the molten pit: uneven lip, orange body, white floor
        add(ctx);
        const lip = [[21, '150,34,8', 0.55], [15, '214,84,18', 0.6], [8, '255,196,110', 0.8]];
        for (let j = 0; j < 3; j++) {
          ctx.fillStyle = rgba(lip[j][1], lip[j][2] * f * bright);
          ctx.beginPath();
          for (let i = 0; i <= 30; i++) {
            const th = i / 30 * TAU, r = lip[j][0] * k *
              (1 + 0.17 * Math.sin(th * 3 + t * 2.3 + j) + 0.12 * Math.sin(th * 5 - t * 3.7));
            const x = 7 + Math.cos(th) * r * 0.72, y = Math.sin(th) * r * 1.12;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.fill();
        }
        // kerf: the beam's bite continuing into the stone
        ctx.fillStyle = rgba('255,236,196', 0.9 * bright);
        ctx.beginPath(); sliver(ctx, 0, 0, (20 + 14 * power) * f, 0, w * 1.9); ctx.fill();
        // short white jets of vaporised rock, always present
        ctx.fillStyle = rgba('255,196,112', 0.62 * bright);
        ctx.beginPath();
        const jets = d.weak ? 4 : 9;
        for (let i = 0; i < jets; i++) {
          const per = 0.09 + 0.07 * env.hash(i, 21, 0), ph = t / per + env.hash(i, 21, 1);
          const n = Math.floor(ph), u = ph - n, h = env.hash(i, n, 22);
          const an = Math.PI + (i & 1 ? 1 : -1) * (0.3 + 1.1 * h);
          const r0 = 5 + 26 * u * k, len = (20 + 34 * env.hash(i, n, 23)) * k * (1 - u);
          sliver(ctx, Math.cos(an) * r0, Math.sin(an) * r0,
            Math.cos(an) * (r0 + len), Math.sin(an) * (r0 + len), 2.6 * (1 - u) * k);
        }
        ctx.fill();
        glow(ctx, env, '255,242,216', 0, 0, 34 * k, 0.95 * f * bright);
        ctx.restore();
      }
      laserSparks(ctx, d, env, power);
    },
  });

  // ------------------------------------------------------------------ lance

  THRUST_LOOKS.add('lance', {
    id: 'z',
    name: 'Rail breach',
    text: 'One white-hot bar the full length of the screen, which tears open into two walls of burning magenta gas around a dark bore, with splinters driven out behind everything it went through.',
    draw(ctx, d, env) {
      const age = Math.max(0, d.age), u = clamp(age / (d.life || 0.38), 0, 1);
      const dx = d.x1 - d.x0, dy = d.y1 - d.y0, L = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
      const flash = Math.exp(-age / 0.046), slow = Math.pow(1 - u, 0.95), open = 1 - Math.exp(-age / 0.13);
      ctx.save();
      ctx.translate(d.x0, d.y0);
      ctx.rotate(a);

      // 1. two shock walls peel away from the line; a dark bore is left between them
      const gapAt = x => (3 + 40 * open) * (0.35 + 0.65 * Math.pow(1 - x / L, 0.7));
      const N = 90;
      if (age > 0.02) {
        over(ctx);
        ctx.fillStyle = rgba('9,3,13', 0.72 * slow * Math.min(1, age / 0.06));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(60, -gapAt(60) * 0.42); ctx.lineTo(L, -2);
        ctx.lineTo(L, 2); ctx.lineTo(60, gapAt(60) * 0.42);
        ctx.closePath(); ctx.fill();
      }
      add(ctx);
      for (let s = -1; s <= 1; s += 2) {
        const wall = x => (gapAt(x) + age * 22 * (Math.sin(x * 0.021 + s * 2) + 0.7 * Math.sin(x * 0.057 + s) + 0.3 * Math.sin(x * 0.093 + s * 3))) * Math.min(1, x / 45);
        // the wall is a row of overlapping lumps of burning gas, uneven in size and heat
        for (let i = 0; i < 12; i++) {
          const h = env.hash(i, s + 2, 34), h2 = env.hash(i, s + 2, 35), x = L * (i + 0.2 + 0.7 * h) / 12;
          plume(ctx, env, h2 > 0.55 ? '255,96,204' : '206,28,146', x + age * 60 * h2, s * wall(x) * (0.8 + 0.25 * h),
            L * (0.09 + 0.09 * h2), 24 + 40 * h * (0.4 + open), s * 0.05 * (h - 0.5), (0.45 + 0.5 * h2) * slow);
        }
        // its hottest edge shows only in places
        add(ctx);
        ctx.fillStyle = rgba('255,186,236', 0.6 * slow);
        ctx.beginPath();
        for (let dir = 0; dir < 2; dir++) for (let j = 0; j <= N; j++) {
          const x = L * (dir ? N - j : j) / N;
          const thick = dir ? 4.6 * clamp((x - 50) / 130, 0, 1) * Math.max(0, Math.sin(x * 0.017 + s * 1.7) * 0.7 + 0.5 * Math.sin(x * 0.047 + s)) : 0;
          const y = s * Math.max(0, wall(x) - thick);
          if (dir || j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.fill();
      }

      // 2. heat hanging in the bore, a long soft bruise of light
      plume(ctx, env, '214,30,146', L * 0.36, 0, L * 1.25, 150 + 120 * open, 0, 0.5 * slow);

      // 3. the shot itself: blinding on the first frames, then a thread that breaks up
      const core = 34 * flash + 2.4 * slow;
      const tube = (hw) => {
        ctx.beginPath();
        ctx.moveTo(-4, 0); ctx.quadraticCurveTo(4, -hw, 50, -hw); ctx.lineTo(L * 0.72, -hw);
        ctx.lineTo(L, 0); ctx.lineTo(L * 0.72, hw); ctx.lineTo(50, hw); ctx.quadraticCurveTo(4, hw, -4, 0);
        ctx.closePath();
      };
      add(ctx);
      if (flash > 0.03) {
        const f = Math.min(1, flash * 1.5);
        tube(core * 3.6);
        across(ctx, core * 3.6, [[0, '255,150,226', f], [0.16, '246,70,186', 0.8 * f], [0.42, '190,20,128', 0.36 * f], [0.7, '120,8,80', 0.12 * f], [1, '90,4,60', 0]]);
        tube(core * 0.85);
        across(ctx, core * 0.85, [[0, '255,255,255', 1], [0.55, '255,250,254', Math.min(1, flash * 3)], [0.8, '255,190,238', 0.6 * f], [1, '255,120,214', 0]]);
      }
      if (u > 0.08) {
        ctx.strokeStyle = rgba('255,214,244', 0.9 * slow);
        ctx.lineWidth = 0.8 + 2 * slow;
        ctx.setLineDash([mix(240, 34, u), mix(4, 60, u), mix(90, 14, u), mix(3, 38, u)]);
        ctx.lineDashOffset = -age * 700;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const x = L * i / 90, y = age * 30 * Math.sin(x * 0.043 + 1) * Math.sin(x * 0.011 + 2);
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 4. the gun: gas vents sideways and back, as from a muzzle brake
      const vent = Math.exp(-age / 0.075), reach = 60 + 90 * (1 - Math.exp(-age / 0.05));
      if (vent > 0.03) {
        for (let s = -1; s <= 1; s += 2) {
          plume(ctx, env, '226,44,160', Math.cos(2.0) * reach * 0.5, s * Math.sin(2.0) * reach * 0.5, reach * 1.7, 84, s * 2.0, 0.9 * vent);
          plume(ctx, env, '255,214,244', Math.cos(2.0) * reach * 0.3, s * Math.sin(2.0) * reach * 0.3, reach, 24, s * 2.0, vent);
        }
        add(ctx);
        ctx.fillStyle = rgba('255,200,238', 0.55 * vent);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const s = i & 1 ? 1 : -1, h = env.hash(i, 5, 32), an = s * (1.55 + 0.85 * h), r0 = 6 + 40 * (1 - vent);
          const len = r0 + reach * (0.3 + 0.75 * env.hash(i, 5, 33));
          sliver(ctx, Math.cos(an) * r0, Math.sin(an) * r0, Math.cos(an) * len, Math.sin(an) * len, 7 * vent + 2);
        }
        ctx.fill();
        glow(ctx, env, '240,70,180', 0, 0, 330, 0.75 * vent);
        glow(ctx, env, '255,240,252', 4, 0, 130, vent);
      }

      // 5. what it went through: small splash on the way in, long splinters on the way out
      const hits = d.hits || [], nh = Math.min(hits.length, 8), run = 1 - Math.exp(-age / 0.1);
      if (nh) {
        const local = [];
        for (let i = 0; i < nh; i++) local.push((hits[i].x - d.x0) * Math.cos(a) + (hits[i].y - d.y0) * Math.sin(a));
        for (let i = 0; i < nh; i++) {
          glow(ctx, env, '236,60,176', local[i] + 14, 0, 110 + 130 * run, 0.85 * slow);
          glow(ctx, env, '255,206,240', local[i], 0, 46, 0.9 * slow);
          if (flash > 0.02) glow(ctx, env, '255,246,255', local[i], 0, 170, flash * 1.4);
        }
        for (let pass = 0; pass < 2; pass++) {
          add(ctx);
          ctx.fillStyle = pass ? rgba('255,236,250', slow) : rgba('242,80,186', 0.75 * slow);
          ctx.beginPath();
          for (let i = 0; i < nh; i++) {
            for (let j = pass; j < 20; j += 2) {
              const h = env.hash(i, j, 41), h2 = env.hash(i, j, 42), back = j > 13;
              const an = back ? Math.PI + (h - 0.5) * 2.2 : (h - 0.5) * 0.85;
              const far = (back ? 34 + 50 * h2 : 70 + 150 * h2) * run + 10;
              const len = (back ? 22 : 34 + 46 * h2) * (0.25 + 0.75 * slow);
              const r0 = Math.max(4, far - len * 0.3);
              // thick end leads: these are pieces of the target, with a tail
              sliver(ctx, local[i] + Math.cos(an) * far, Math.sin(an) * far,
                local[i] + Math.cos(an) * Math.max(2, r0 - len), Math.sin(an) * Math.max(2, r0 - len),
                (back ? 2.4 : 2.4 + 3.6 * h2) * (0.35 + 0.65 * slow));
            }
          }
          ctx.fill();
        }
        // vapour sheeting off sideways, and the dark lumps the shot knocked loose
        for (let i = 0; i < nh; i++)
          plume(ctx, env, '255,170,232', local[i] - 4, 0, 70 + 170 * run, 26 + 18 * run, Math.PI / 2, 0.8 * slow * slow);
        const chip = Math.min(1, slow * 2) * clamp((age - 0.03) / 0.04, 0, 1);
        for (let pass = 0; pass < 2 && chip > 0; pass++) {
          over(ctx);
          ctx.fillStyle = pass ? rgba('214,170,204', 0.9 * chip) : rgba('30,22,30', chip);
          ctx.beginPath();
          for (let i = 0; i < nh; i++) for (let j = 0; j < 7; j++) {
            const h = env.hash(i, j, 43), h2 = env.hash(i, j, 44), an = (h - 0.5) * 1.3, q = 16 + (50 + 120 * h2) * run;
            const x = local[i] + Math.cos(an) * q, y = Math.sin(an) * q, r = 3 + 5 * h, ro = h * 9 + age * 14 * (h2 - 0.5);
            const ax = Math.cos(ro) * r, ay = Math.sin(ro) * r;
            ctx.moveTo(x + ax, y + ay); ctx.lineTo(x - ay * 0.8, y + ax * 0.8);
            if (pass) ctx.lineTo(x - ay * 0.4, y + ax * 0.4);
            else { ctx.lineTo(x - ax, y - ay * 0.9); ctx.lineTo(x + ay * 0.7, y - ax); }
            ctx.closePath();
          }
          ctx.fill();
        }
      }
      ctx.restore();
    },
  });

  // ---------------------------------------------------------------- scatter

  function scatterPellet(ctx, d, env) {
    const v = Math.hypot(d.vx, d.vy) || 1, u = clamp(d.age / (d.life || 0.3), 0, 1);
    const len = Math.min(v * d.age + 6, 84 * (1 - 0.3 * u));
    const heat = 1 - 0.5 * u * u;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(Math.atan2(d.vy, d.vx));
    glow(ctx, env, '255,178,40', -3, 0, 44, 0.5 * heat);
    add(ctx);
    const g = ctx.createLinearGradient(0, 0, -len, 0);
    g.addColorStop(0, rgba('255,214,92', 0.85 * heat));
    g.addColorStop(0.35, rgba('255,164,34', 0.42 * heat));
    g.addColorStop(1, rgba('200,80,10', 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(2, -3.4); ctx.lineTo(-len, 0); ctx.lineTo(2, 3.4); ctx.closePath(); ctx.fill();
    line(ctx, 0, 0, -len * 0.45, 0, 1.6, rgba('255,250,220', 0.8 * heat));
    // the slug: a solid lump of hot metal with its own shaded side
    ctx.fillStyle = u < 0.6 ? '#ffb42a' : '#e08018';
    ctx.beginPath(); ctx.ellipse(0, 0, 6.4, 3.5, 0, 0, TAU); ctx.fill();
    over(ctx);
    ctx.fillStyle = u < 0.35 ? '#fffef6' : u < 0.65 ? '#fff6d2' : '#ffe9a6';
    ctx.beginPath(); ctx.ellipse(0.5, 0, 5.2, 2.6, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function scatterMuzzle(ctx, d, env) {
    const age = Math.max(0, d.age), u = clamp(age / (d.life || 0.3), 0, 1);
    const seed = Math.round(d.a * 97), out = 1 - Math.exp(-age / 0.045), fire = Math.exp(-age / 0.055);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    // gunsmoke rolls forward under the flame and outlives it
    for (let i = 0; i < 7; i++) {
      const h = env.hash(seed, i, 51), an = (i / 6 - 0.5) * 1.05, r = (18 + 78 * (1 - Math.pow(1 - u, 3))) * (0.55 + 0.6 * h);
      puff(ctx, Math.cos(an) * r, Math.sin(an) * r, 15 + 30 * Math.sqrt(u) * (0.7 + 0.5 * h),
        i & 1 ? '104,92,74' : '156,136,102', 0.6 * Math.min(1, age / 0.03) * Math.pow(1 - u, 0.9));
    }
    if (fire > 0.02) {
      glow(ctx, env, '255,176,50', 46, 0, 330, 0.7 * fire);
      const reach = 130 + 90 * out, root = 46 * (1 - fire);
      // the body of the flame is soft gas; the torn tongues only give it a grain
      for (let i = 0; i < 9; i++) {
        const h = env.hash(seed, i, 56), an = (i / 8 - 0.5) * 0.9, l = reach * (0.75 + 0.4 * h), m = root * 0.5 + l * 0.5;
        plume(ctx, env, i & 1 ? '255,196,50' : '255,150,26', Math.cos(an) * m, Math.sin(an) * m, l * 1.15, 44 + 30 * h, an, 0.85 * fire);
      }
      add(ctx);
      for (let pass = 0; pass < 3; pass++) {
        const m = [0.95, 0.74, 0.5][pass], heat = [0.4, 0.55, 0.95][pass];
        const g = ctx.createRadialGradient(0, 0, root * 0.5, 0, 0, reach * m);
        const c = ['255,176,40', '255,216,90', '255,252,232'][pass];
        g.addColorStop(0, rgba(c, heat * fire)); g.addColorStop(0.45, rgba(c, 0.7 * heat * fire)); g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g;
        // torn tongues of flame filling the cone the pellets take
        ctx.beginPath();
        for (let i = 0; i < 9; i++) {
          const h = env.hash(seed, i, 52), an = (i / 8 - 0.5) * 0.98 + (h - 0.5) * 0.07;
          const l = reach * m * (0.62 + 0.38 * env.hash(seed, i, 53)), w = (0.085 + 0.06 * h) * l;
          const c0 = Math.cos(an), s0 = Math.sin(an);
          ctx.moveTo(c0 * root, s0 * root);
          ctx.quadraticCurveTo(c0 * l * 0.6 - s0 * w, s0 * l * 0.6 + c0 * w, c0 * l, s0 * l);
          ctx.quadraticCurveTo(c0 * l * 0.6 + s0 * w, s0 * l * 0.6 - c0 * w, c0 * root, s0 * root);
        }
        ctx.fill();
      }
      // side vents and the white ball at the bore
      for (let s = -1; s <= 1; s += 2) plume(ctx, env, '255,190,80', -6, s * (22 + 14 * out), 90 + 40 * out, 34, s * 1.75, 0.9 * fire);
      glow(ctx, env, '255,250,228', 10, 0, 130, fire);
      plume(ctx, env, '255,236,170', 60, 0, 230, 110, 0, 0.8 * fire);
    }
    // the concussion: one soft thick arc of squeezed gas shoved out ahead of the smoke
    const ring = Math.pow(1 - u, 2.2), rr = 40 + 175 * (1 - Math.exp(-age / 0.09));
    add(ctx);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = rgba('255,214,130', 0.055 * ring);
      ctx.lineWidth = (16 + 34 * ring) * [1, 0.76, 0.52, 0.28][i]; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, rr, -0.48 + 0.06 * (3 - i), 0.48 - 0.06 * (3 - i)); ctx.stroke();
    }
    ctx.restore();
  }

  function scatterImpact(ctx, d, env) {
    const age = Math.max(0, d.age), u = clamp(age / (d.life || 0.5), 0, 1), seed = Math.round(d.a * 997);
    const run = 1 - Math.exp(-age / 0.11), fl = Math.exp(-age / 0.055), cool = Math.pow(1 - u, 1.5);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    puff(ctx, -8 - 16 * run, 0, 10 + 24 * run, '112,98,78', 0.42 * cool);
    // the dent stays hot after the flash has gone
    glow(ctx, env, '255,120,20', 2, 0, 46, 0.75 * cool);
    add(ctx);
    ctx.fillStyle = rgba(u < 0.25 ? '255,236,170' : '255,150,40', 0.9 * cool);
    ctx.beginPath(); ctx.ellipse(1, 0, 2.6 + 1.5 * fl, 6 * (0.6 + 0.4 * cool), 0, 0, TAU); ctx.fill();
    if (fl > 0.03) {
      glow(ctx, env, '255,206,90', 0, 0, 165, 0.9 * fl);
      glow(ctx, env, '255,250,226', -2, 0, 58, fl);
      add(ctx);
      ctx.fillStyle = rgba('255,240,196', fl * fl);
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const an = Math.PI + (i / 8 - 0.5) * 2.7 + 0.25 * (env.hash(seed, i, 64) - 0.5), l = 14 + 42 * env.hash(seed, i, 61);
        sliver(ctx, 0, 0, Math.cos(an) * l, Math.sin(an) * l, 3.4);
      }
      ctx.fill();
    }
    // chips thrown back off the surface, tails shortening as they slow
    for (let b = 0; b < 2; b++) {
      ctx.fillStyle = b ? rgba('255,240,190', cool) : rgba('255,168,44', 0.9 * cool);
      ctx.beginPath();
      for (let i = b; i < 12; i += 2) {
        const h = env.hash(seed, i, 62), h2 = env.hash(seed, i, 63);
        const an = Math.PI + (h - 0.5) * 2.5, r = 5 + (22 + 66 * h2) * run, l = 4 + 22 * h2 * (1 - run);
        sliver(ctx, Math.cos(an) * r, Math.sin(an) * r, Math.cos(an) * Math.max(0, r - l), Math.sin(an) * Math.max(0, r - l),
          (2 + 2.2 * h) * (0.4 + 0.6 * cool));
      }
      ctx.fill();
    }
    ctx.restore();
  }

  function scatterEnd(ctx, d, env) {
    const age = Math.max(0, d.age), u = clamp(age / (d.life || 0.5), 0, 1), seed = Math.round(d.a * 997);
    const run = 1 - Math.exp(-age / 0.14), cool = Math.pow(1 - u, 1.6);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    puff(ctx, 10 * run, 0, 6 + 13 * run, '96,86,72', 0.34 * cool);
    glow(ctx, env, '255,150,36', 14 * run, 0, 34, 0.6 * cool * cool);
    add(ctx);
    ctx.fillStyle = rgba(u < 0.2 ? '255,232,160' : u < 0.5 ? '255,160,48' : '220,84,22', cool);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const h = env.hash(seed, i, 71), h2 = env.hash(seed, i, 72), an = (h - 0.5) * 1.3, r = (14 + 44 * h2) * run;
      sliver(ctx, Math.cos(an) * r, Math.sin(an) * r, Math.cos(an) * (r - 4 - 14 * (1 - run)), Math.sin(an) * (r - 4 - 14 * (1 - run)),
        (1.8 + 2 * h) * (0.4 + 0.6 * cool));
    }
    ctx.fill();
    ctx.restore();
  }

  THRUST_LOOKS.add('scatter', {
    id: 'z',
    name: 'Breaching charge',
    text: 'A torn fan of yellow muzzle flame and rolling gunsmoke, with eleven solid white-hot slugs that chip and scorch whatever they hit.',
    draw(ctx, d, env) {
      if (d.kind === 'pellet') scatterPellet(ctx, d, env);
      else if (d.kind === 'muzzle') scatterMuzzle(ctx, d, env);
      else if (d.kind === 'impact') scatterImpact(ctx, d, env);
      else if (d.kind === 'end') scatterEnd(ctx, d, env);
    },
  });

  // ------------------------------------------------------------------ blast

  function blastShell(ctx, d, env) {
    const an = Math.atan2(d.vy, d.vx), age = Math.max(0, d.age), v = Math.hypot(d.vx, d.vy);
    const beat = 0.65 + 0.35 * Math.sin(age * 26), tail = Math.min(96, v * age);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(an);
    ctx.scale(1.3, 1.3);
    glow(ctx, env, '132,64,255', -4, 0, 92, 0.42 + 0.2 * beat);
    add(ctx);
    if (tail > 4) {
      const g = ctx.createLinearGradient(-12, 0, -12 - tail, 0);
      g.addColorStop(0, 'rgba(190,140,255,0.8)'); g.addColorStop(0.3, 'rgba(120,56,236,0.4)'); g.addColorStop(1, 'rgba(70,24,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-12, -7);
      ctx.quadraticCurveTo(-12 - tail * 0.4, -6 - 2 * Math.sin(age * 40), -12 - tail, 0);
      ctx.quadraticCurveTo(-12 - tail * 0.4, 6 + 2 * Math.sin(age * 33), -12, 7);
      ctx.closePath(); ctx.fill();
      plume(ctx, env, '226,204,255', -12 - tail * 0.18, 0, tail * 0.8, 13, 0, 0.95);
    }
    // dark steel shell, shaded across its width by the one light at upper left
    const ly = -0.7071 * (Math.cos(an) - Math.sin(an)); // light direction on the shell's own y axis
    over(ctx);
    const m = ctx.createLinearGradient(0, -9, 0, 9), hi = clamp(0.5 + ly * 0.34, 0.12, 0.88);
    m.addColorStop(0, '#1d1b26'); m.addColorStop(hi, '#a9a6b8'); m.addColorStop(clamp(hi + (ly < 0 ? 0.3 : -0.3), 0.02, 0.98), '#4a4757'); m.addColorStop(1, '#15131c');
    ctx.fillStyle = m;
    ctx.beginPath();
    ctx.moveTo(-14, -7.5); ctx.lineTo(5, -8.5);
    ctx.quadraticCurveTo(16, -7, 19, 0); ctx.quadraticCurveTo(16, 7, 5, 8.5);
    ctx.lineTo(-14, 7.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,6,14,0.9)'; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#0c0a12';
    ctx.fillRect(-9.5, -8.2, 4.6, 16.4); ctx.fillRect(-1.5, -8.6, 4.6, 17.2);
    add(ctx);
    ctx.fillStyle = rgba('176,116,255', 0.6 + 0.4 * beat);
    ctx.fillRect(-8.4, -7.6, 2.4, 15.2); ctx.fillRect(-0.4, -8, 2.4, 16);
    glow(ctx, env, '206,168,255', 1, 0, 30, 0.55 * beat);
    ctx.restore();
  }

  // Uneven front: whole-number frequencies, so the outline always closes.
  // The outline is computed once per frame into two tables and reused by every layer.
  const NF = 150, prof = new Float32Array(NF + 1), band = new Float32Array(NF + 1);
  const COS = new Float32Array(NF + 1), SIN = new Float32Array(NF + 1);
  for (let i = 0; i <= NF; i++) { COS[i] = Math.cos(i / NF * TAU); SIN[i] = Math.sin(i / NF * TAU); }
  function shapeFront(seed, t) {
    const s = seed;
    for (let i = 0; i <= NF; i++) {
      const th = i / NF * TAU;
      const patch = 0.5 + 0.5 * Math.sin(2 * th + s * 1.7) * Math.sin(3 * th - s);   // ripples come in patches
      prof[i] = 0.4 * Math.sin(3 * th + s) + 0.22 * Math.sin(7 * th - s * 2.1 + t * 5) +
        patch * (0.3 * Math.sin(13 * th + s * 3.7 - t * 9) + 0.2 * Math.sin(31 * th - s + t * 13));
      band[i] = Math.max(0.1, 0.6 + 0.4 * Math.sin(4 * th + s * 1.3 + t * 3) + 0.3 * Math.sin(11 * th - s * 1.9) * Math.sin(19 * th + s));
    }
  }
  function frontPath(ctx, r, rough) {
    for (let i = 0; i <= NF; i++) {
      const q = r * (1 + rough * prof[i]);
      if (i) ctx.lineTo(COS[i] * q, SIN[i] * q); else ctx.moveTo(q, 0);
    }
    ctx.closePath();
  }
  // The solid part of the front: a band whose thickness varies round the circle.
  function crust(ctx, r, rough, thick, inward) {
    ctx.beginPath();
    frontPath(ctx, r, rough);
    for (let i = NF; i >= 0; i--) {
      const w = thick * band[i], q = Math.max(0, r * (1 + rough * prof[i]) + (inward ? -w : w));
      if (i < NF) ctx.lineTo(COS[i] * q, SIN[i] * q); else ctx.moveTo(COS[i] * q, SIN[i] * q);
    }
    ctx.closePath();
    ctx.fill('evenodd');
  }
  // The front: uneven lumps of plasma riding just behind a white edge that swells and all but breaks.
  function frontEdge(ctx, env, seed, r, rough, thick, inward, body, white) {
    const dir = inward ? -1 : 1, n = 20;
    for (let i = 0; i < n; i++) {
      const h = env.hash(seed, i, 95), h2 = env.hash(seed, i, 96), th = (i + 0.9 * h) / n * TAU;
      const p = prof[Math.round(th / TAU * NF) % NF], wid = thick * (2.2 + 3.4 * h2), q = r * (1 + rough * p) + dir * wid * 0.24;
      plume(ctx, env, h2 > 0.6 ? '186,104,255' : '122,40,240', Math.cos(th) * q, Math.sin(th) * q,
        r * TAU / n * (1.3 + 1.1 * h) + wid * 0.5, wid, th + Math.PI / 2 + dir * 0.16 * (h - 0.5), (0.4 + 0.55 * h) * body);
    }
    add(ctx);
    ctx.fillStyle = rgba('150,78,255', 0.5 * white);
    crust(ctx, r, rough, thick * 1.25, inward);
    ctx.fillStyle = rgba('248,238,255', white);
    crust(ctx, r, rough, thick * 0.62, inward);
  }

  // Broken stone carried by the event: pushed out, hung, dragged in, thrown again.
  function blastShards(ctx, env, seed, r01, spin, alpha, scale) {
    for (let pass = 0; pass < 2; pass++) {
      over(ctx);
      ctx.fillStyle = pass ? rgba('188,170,222', 0.85 * alpha) : rgba('26,20,36', alpha);
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const h = env.hash(seed, i, 81), h2 = env.hash(seed, i, 82), th = (i + h) / 18 * TAU;
        const r = r01 * (0.45 + 0.5 * h2), x = Math.cos(th) * r, y = Math.sin(th) * r;
        const s = (5 + 11 * h * h) * scale, ro = h2 * 9 + spin * (h - 0.5) * 9;
        if (pass) {
          // lit edge toward the upper left
          ctx.moveTo(x - s * 0.75, y + s * 0.15); ctx.lineTo(x - s * 0.2, y - s * 0.8);
          ctx.lineTo(x + s * 0.2, y - s * 0.45); ctx.lineTo(x - s * 0.35, y + s * 0.1);
        } else {
          for (let j = 0; j < 5; j++) {
            const q = ro + j / 5 * TAU, l = s * (0.8 + 0.4 * env.hash(i, j, 83));
            if (j) ctx.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); else ctx.moveTo(x + Math.cos(q) * l, y + Math.sin(q) * l);
          }
        }
        ctx.closePath();
      }
      ctx.fill();
    }
  }

  function blastBefore(ctx, d, env, seed) {
    const age = Math.max(0, d.age), R = d.R, T = d.T, tOut = 0.18, tHang = 0.3;
    const uo = clamp(age / tOut, 0, 1), v = clamp((age - tHang) / (T - tHang), 0, 1);
    const out = age < tOut, hang = !out && age < tHang;
    const r = Math.max(6, out ? R * (1 - Math.pow(1 - uo, 2.1)) : R * (1 - v * v * v));
    const pull = clamp((age - tOut) / (T - tOut), 0, 1);        // 0 at full size, 1 at the collapse
    const squeeze = 1 - r / R;                                  // how far the front has fallen in
    const rough = out ? 0.036 : hang ? 0.026 : 0.026 + 0.06 * squeeze;
    shapeFront(seed, age);

    // the light goes out of everything the front has enclosed
    if (!out) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r), k = Math.min(1, (age - tOut) / 0.1);
      g.addColorStop(0, rgba('6,2,14', (0.62 + 0.3 * v) * k)); g.addColorStop(0.7, rgba('12,5,26', 0.4 * k)); g.addColorStop(1, rgba('20,8,44', 0.12 * k));
      over(ctx); ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    }

    // body of the wave. Going out, the heat trails inside the front; falling in, outside it.
    add(ctx);
    if (out || hang) {
      const fade = out ? 1 : 1 - 0.4 * (age - tOut) / (tHang - tOut), hole = out ? 0.5 * uo : 0.62 + 0.2 * (1 - fade);
      const g = ctx.createRadialGradient(0, 0, r * hole, 0, 0, r * 1.05);
      g.addColorStop(0, rgba('66,18,170', out ? 0.35 * (1 - uo) : 0));
      g.addColorStop(0.55, rgba('104,30,214', 0.4 * fade)); g.addColorStop(0.86, rgba('134,56,246', 0.62 * fade)); g.addColorStop(1, rgba('166,98,255', 0.75 * fade));
      ctx.fillStyle = g;
      ctx.beginPath(); frontPath(ctx, r, rough); ctx.fill();
    } else {
      const w = 34 + 0.42 * R * Math.sqrt(squeeze), r0 = r * 0.86, g = ctx.createRadialGradient(0, 0, r0, 0, 0, r + w);
      const e = clamp((r * 1.02 - r0) / (r + w - r0), 0.05, 0.9);
      g.addColorStop(0, rgba('92,26,206', 0)); g.addColorStop(e, rgba('142,66,250', 0.7 + 0.3 * v));
      g.addColorStop(mix(e, 1, 0.35), rgba('108,34,222', 0.3 + 0.2 * v)); g.addColorStop(1, rgba('62,12,150', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r + w, 0, TAU); ctx.arc(0, 0, r0, 0, TAU, true); ctx.fill();
    }

    if (out) {
      // rolling lumps of fire just behind the front
      for (let i = 0; i < 12; i++) {
        const h = env.hash(seed, i, 91), th = (i + 0.8 * h) / 12 * TAU, q = r * (0.72 + 0.2 * h);
        glow(ctx, env, i % 3 ? '118,40,238' : '170,124,255', Math.cos(th) * q, Math.sin(th) * q, r * (0.42 + 0.3 * h), 0.5 * (1 - 0.6 * uo));
      }
      const f = Math.exp(-age / 0.05);
      glow(ctx, env, '150,84,255', 0, 0, R * 2.1, 0.8 * f);
      glow(ctx, env, '252,246,255', 0, 0, R * 1.05, f);
    }

    // streaks: fins behind the front going out, long torn trails outside it coming in,
    // and lines of dust inside being drawn to the centre
    add(ctx);
    for (let pass = 0; pass < 2; pass++) {
      const sc = pass ? '232,212,255' : '150,74,255', sa = out ? 0.6 : (pass ? 0.3 + 0.5 * v : 0.45 + 0.35 * v);
      if (out) ctx.fillStyle = rgba(sc, sa);
      else {
        const g = ctx.createRadialGradient(0, 0, r, 0, 0, r + R * 0.5 * Math.max(0.1, Math.min(1, v * v * 1.7)));
        g.addColorStop(0, rgba(sc, sa)); g.addColorStop(0.35, rgba(sc, sa * 0.45)); g.addColorStop(1, rgba(sc, 0));
        ctx.fillStyle = g;
      }
      ctx.beginPath();
      for (let i = pass; i < 64; i += 2) {
        const h = env.hash(seed, i, 92), h2 = env.hash(seed, i, 93), th = (i + h) / 64 * TAU, c = Math.cos(th), s = Math.sin(th);
        if (out) {
          const b = r * (0.93 - 0.05 * h2), e = r * (0.86 - 0.5 * h2);
          sliver(ctx, c * b, s * b, c * e, s * e, 1.4 + 3.6 * h);
        } else if (v > 0.12) {
          const l = R * (0.06 + 0.5 * h2) * Math.min(1, v * v * 1.7), b = r * 1.01;
          sliver(ctx, c * b, s * b, c * (b + l), s * (b + l), (1.2 + 3.4 * h) * (0.5 + 0.7 * v));
        }
        if (!out && i % 4 < 2) {
          const q = r * (0.9 - 0.55 * h2) * (1 - 0.45 * pull), l = (4 + 46 * pull) * (0.4 + h);
          if (q > 4) sliver(ctx, c * q, s * q, c * Math.min(r * 0.97, q + l), s * Math.min(r * 0.97, q + l), 1.4 + 1.6 * h);
        }
      }
      ctx.fill();
    }

    blastShards(ctx, env, seed, r, age, 0.95, clamp(r / (0.4 * R), 0.25, 1));

    // the distinct wavefront itself: a hard crust, thick when it is driven, thin when it hangs
    // a faint halo in front of it, so it lights what it is about to reach
    if (out || hang) {
      const g = ctx.createRadialGradient(0, 0, r * 0.95, 0, 0, r * 1.05 + 40);
      g.addColorStop(0, 'rgba(122,48,244,0.5)'); g.addColorStop(1, 'rgba(60,20,180,0)');
      add(ctx); ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.05 + 40, 0, TAU); ctx.arc(0, 0, r * 0.95, 0, TAU, true); ctx.fill();
    }
    frontEdge(ctx, env, seed, r, rough, out ? mix(20, 17, uo) : hang ? 14 : (13 + 9 * v) * clamp(r / 60, 0.3, 1), out || hang, 1, 0.95);
    if (v > 0.55) {
      // it is about to land: light gathers at the point
      const k = (v - 0.55) / 0.45;
      glow(ctx, env, '176,120,255', 0, 0, r * 2 + 90 * k, 0.7 * k * k);
    }
  }

  function blastAfter(ctx, d, env, seed) {
    const k = Math.max(0, d.age - d.T), R = d.R, q = clamp(k / 0.45, 0, 1);
    const fl = Math.exp(-k / 0.055), run = 1 - Math.exp(-k / 0.1), die = Math.pow(1 - q, 1.15);

    // black-violet smoke heaved out of the centre, under the fire
    for (let i = 0; i < 7; i++) {
      const h = env.hash(seed, i, 101), th = (i + h) / 7 * TAU, p = R * (0.1 + 0.36 * run) * (0.6 + 0.5 * h);
      puff(ctx, Math.cos(th) * p, Math.sin(th) * p, R * (0.16 + 0.24 * run), '24,14,40', 0.72 * Math.min(1, k / 0.05) * Math.pow(1 - q, 0.8));
    }
    // light on the whole neighbourhood
    glow(ctx, env, '124,56,255', 0, 0, R * 3.6, 0.95 * fl);
    // fire, cooling from lilac-white to deep violet
    for (let i = 0; i < 15; i++) {
      const h = env.hash(seed, i, 102), th = (i + h) / 15 * TAU, p = R * (0.12 + 0.52 * run * (0.45 + 0.7 * h));
      glow(ctx, env, q < 0.12 ? '204,176,255' : i % 3 ? '108,32,216' : '154,74,250',
        Math.cos(th) * p, Math.sin(th) * p, R * (0.62 + 0.45 * h) * (1 - 0.25 * q), 0.72 * die);
    }

    // second front: wider, faster and thicker than the first
    shapeFront(seed + 3, k);
    const r2 = R * (0.3 + 0.98 * run), ring = Math.pow(1 - q, 1.8);
    add(ctx);
    const g = ctx.createRadialGradient(0, 0, r2 * 0.45, 0, 0, r2 * 1.06);
    g.addColorStop(0, rgba('80,24,200', 0)); g.addColorStop(0.75, rgba('112,40,234', 0.5 * ring)); g.addColorStop(0.93, rgba('150,84,250', 0.6 * ring)); g.addColorStop(1, rgba('150,84,250', 0.1 * ring));
    ctx.fillStyle = g;
    ctx.beginPath(); frontPath(ctx, r2, 0.04); ctx.fill();
    // it opens white-edged, then softens into a broad pressure wall
    frontEdge(ctx, env, seed + 3, r2, 0.04, 6 + 24 * ring, true, 0.9 * ring, Math.exp(-k / 0.05));

    // spears of light, at full length on the very first frame, then torn off the centre
    const sp = Math.exp(-k / 0.065);
    if (sp > 0.05) {
      for (let pass = 0; pass < 2; pass++) {
        const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * (pass ? 1.15 : 1.5)), sc = pass ? '255,252,255' : '160,84,255';
        g.addColorStop(0, rgba(sc, sp)); g.addColorStop(0.45, rgba(sc, 0.6 * sp)); g.addColorStop(1, rgba(sc, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let i = 0; i < 30; i++) {
          const h = env.hash(seed, i, 103), h2 = env.hash(seed, i, 104), th = (i + 0.9 * h) / 30 * TAU, m = pass ? 0.72 : 1;
          const b = R * 0.75 * run, e = b + R * (0.5 + 0.85 * h2 * h2) * m, w = (8 + 20 * h2) * m * (0.35 + 0.65 * sp);
          sliver(ctx, Math.cos(th) * b, Math.sin(th) * b, Math.cos(th) * e, Math.sin(th) * e, w * 0.8);
        }
        ctx.fill();
      }
    }

    // wreckage thrown clear, with burning tails
    add(ctx);
    ctx.fillStyle = rgba('196,140,255', 0.9 * die);
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const h = env.hash(seed, i, 105), h2 = env.hash(seed, i, 106), th = (i + h) / 26 * TAU;
      const p = R * (0.1 + (0.4 + 0.95 * h2) * run), l = 6 + 60 * h2 * (1 - run);
      sliver(ctx, Math.cos(th) * p, Math.sin(th) * p, Math.cos(th) * (p - l), Math.sin(th) * (p - l), (2.5 + 3.5 * h) * (0.4 + 0.6 * die));
    }
    ctx.fill();
    blastShards(ctx, env, seed + 1, R * (0.15 + 0.95 * run), k * 2, Math.min(1, 1.6 * (1 - q)) * (1 - fl), 1.15);

    // the blow itself: a solid white heart, last to die
    const cr = R * (0.16 + 0.5 * fl);
    const c = ctx.createRadialGradient(0, 0, 0, 0, 0, cr), al = Math.min(1, fl * 1.4);
    c.addColorStop(0, rgba('255,255,255', al)); c.addColorStop(0.45, rgba('255,250,255', 0.95 * al));
    c.addColorStop(0.7, rgba('196,146,255', 0.6 * al)); c.addColorStop(1, rgba('110,40,240', 0));
    add(ctx);
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(0, 0, cr, 0, TAU); ctx.fill();
    glow(ctx, env, '150,96,255', 0, 0, R * 0.95, 0.8 * die);
    glow(ctx, env, '255,246,255', 0, 0, R * (0.5 - 0.3 * q), Math.min(1, 1.3 * die));
  }

  THRUST_LOOKS.add('blast', {
    id: 'z',
    name: 'Hammer and anvil',
    text: 'A violet shock front with a hard white crust bursts out, stands trembling, then drags the light and rubble back to a point and detonates again, harder.',
    draw(ctx, d, env) {
      if (d.kind === 'shell') { blastShell(ctx, d, env); return; }
      if (d.kind !== 'wave') return;
      const seed = (Math.abs(Math.round(d.x) * 7 + Math.round(d.y) * 13) % 997) + 1;
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.age < d.T) blastBefore(ctx, d, env, seed); else blastAfter(ctx, d, env, seed);
      ctx.restore();
    },
  });
})();
