// Weapon looks, entry X.
'use strict';

(function () {
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function pos(v) { return v > 0.01 ? v : 0.01; }
  function ri(v) { return Math.round(v) | 0; }
  function mix(a, b, t) { return a + (b - a) * t; }

  function reset(ctx, mode) {
    ctx.globalCompositeOperation = mode || 'source-over';
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }

  function rgba(rgb, a) { return 'rgba(' + rgb + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  function rgb3(r, g, b) { return ri(r) + ',' + ri(g) + ',' + ri(b); }

  function line(ctx, x0, y0, x1, y1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  function fin(v) { return typeof v === 'number' && isFinite(v); }

  // One reused env wrapper that keeps glow alpha in 0..1.
  var W = { t: 0, dt: 0, hash: null, glow: null, _g: null };
  W.glow = function (rgb, x, y, size, a) {
    if (!(size > 0.5) || !(a > 0.003)) return;
    W._g(rgb, x, y, size, a > 1 ? 1 : a);
  };

  // Never let a look throw inside the game loop; skip malformed input.
  // need: 'line' (x0,y0,x1,y1) or 'point' (x,y)
  function safe(fn, need) {
    return function (ctx, d, env) {
      try {
        if (!d || !env) return;
        if (need === 'line' && !(fin(d.x0) && fin(d.y0) && fin(d.x1) && fin(d.y1))) return;
        if (need === 'point' && !(fin(d.x) && fin(d.y))) return;
        W.t = env.t; W.dt = env.dt; W.hash = env.hash; W._g = env.glow;
        fn(ctx, d, W);
      } catch (e) { /* swallow: a missing frame beats a crash */ }
    };
  }

  // =====================================================================
  // 1. MINING LASER: "Cutting Torch"
  // A white-hot filament in an amber sheath with a slow brightness ripple
  // flowing down it. The cut is the centrepiece: a broad molten weld pool,
  // a glowing scar left on the rock behind the moving cut point, and
  // heavy sparks thrown back toward the ship.
  // =====================================================================
  var LS = { sparks: [], scars: [], lastT: -1, acc: 0, scarAcc: 0 };
  var LS_MAX = 70, SCAR_MAX = 60, SCAR_LIFE = 1.3;

  function laserStep(d, hx, hy, rate, dt) {
    var list = LS.sparks, i;
    var drag = Math.exp(-2.6 * dt);
    for (i = list.length - 1; i >= 0; i--) {
      var s = list[i];
      s.age += dt;
      if (s.age >= s.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= drag; s.vy *= drag;
    }
    var sc = LS.scars;
    for (i = sc.length - 1; i >= 0; i--) {
      sc[i].age += dt;
      if (sc[i].age >= SCAR_LIFE) sc.splice(i, 1);
    }
    if (!d.hit) { LS.acc = 0; return; }

    // scar: drop a mark every 25 ms, or sooner if the cut point moved
    LS.scarAcc += dt;
    var last = sc.length ? sc[sc.length - 1] : null;
    var moved = last ? (hx - last.x) * (hx - last.x) + (hy - last.y) * (hy - last.y) : 1e9;
    if (LS.scarAcc > 0.025 || moved > 16) {
      LS.scarAcc = 0;
      if (sc.length >= SCAR_MAX) sc.shift();
      sc.push({ x: hx, y: hy, age: 0, r: 0.8 + Math.random() * 0.4 });
    }

    LS.acc += rate * dt;
    var back = d.a + Math.PI;
    while (LS.acc >= 1) {
      LS.acc -= 1;
      if (list.length >= LS_MAX) continue;
      var ang = back + (Math.random() - 0.5) * 2.3;
      var sp = 220 + Math.random() * Math.random() * 520;
      list.push({
        x: hx + (Math.random() - 0.5) * 5, y: hy + (Math.random() - 0.5) * 5,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        age: 0, life: 0.18 + Math.random() * 0.34
      });
    }
  }

  function drawScars(ctx, wf) {
    var sc = LS.scars;
    if (!sc.length) return;
    var i, s, k;
    // two bands: fresh (yellow-orange) and cooling (deep red)
    for (var band = 0; band < 2; band++) {
      ctx.beginPath();
      for (i = 0; i < sc.length; i++) {
        s = sc[i];
        k = s.age / SCAR_LIFE;
        if ((band === 0) !== (k < 0.3)) continue;
        var r = pos((band === 0 ? 5.5 : 4.5) * (1 - 0.6 * k) * s.r * Math.sqrt(wf));
        ctx.moveTo(s.x + r, s.y);
        ctx.arc(s.x, s.y, r, 0, TAU);
      }
      ctx.fillStyle = band === 0 ? 'rgba(255,170,60,0.55)' : 'rgba(220,70,20,0.38)';
      ctx.fill();
    }
  }

  function drawSparks(ctx) {
    var list = LS.sparks;
    if (!list.length) return;
    ctx.lineCap = 'round';
    var i, s, k = 0.05;
    for (var band = 0; band < 2; band++) {
      ctx.beginPath();
      for (i = 0; i < list.length; i++) {
        s = list[i];
        if ((band === 0) !== (s.age / s.life <= 0.45)) continue;
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * k, s.y - s.vy * k);
      }
      ctx.strokeStyle = band === 0 ? 'rgba(255,240,195,0.95)' : 'rgba(255,135,40,0.85)';
      ctx.lineWidth = band === 0 ? 2.6 : 2.1;
      ctx.stroke();
    }
  }

  // fadeIn: units over which the segment grows in from nothing (pierce)
  function beamStrokes(ctx, x0, y0, x1, y1, w, I, t, fadeEnd, od, weak, seedT, fadeIn) {
    var dx = x1 - x0, dy = y1 - y0;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.5) return;
    var fi = fadeIn ? clamp(fadeIn / len, 0, 0.95) : 0;
    ctx.lineCap = 'butt';

    function grad(rgbA, aStart, rgbB, aEnd) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      if (fi > 0) { g.addColorStop(0, rgba(rgbA, 0)); g.addColorStop(fi, rgba(rgbA, aStart)); }
      else g.addColorStop(0, rgba(rgbA, aStart));
      g.addColorStop(fadeEnd ? 0.72 : 0.8, rgba(rgbB, aEnd));
      g.addColorStop(1, rgba(rgbB, fadeEnd ? 0 : aEnd));
      return g;
    }

    // colour shifts from amber toward white-gold with overdrive
    var sheathA = rgb3(255, mix(190, 228, od), mix(110, 175, od));
    var sheathB = rgb3(255, mix(160, 210, od), mix(60, 130, od));

    // outer heat halo: three stacked round-capped strokes, widest faintest,
    // so it falls off softly across the beam and tapers in at both ends
    var hA = (0.035 + 0.045 * od) * I;
    var hs = fi > 0 ? fi : 0.1;
    var hg = ctx.createLinearGradient(x0, y0, x1, y1);
    hg.addColorStop(0, 'rgba(255,130,40,0)');
    hg.addColorStop(hs, rgba('255,130,40', hA));
    hg.addColorStop(0.85, rgba('255,120,30', hA));
    hg.addColorStop(1, rgba('255,120,30', fadeEnd ? 0 : hA * 0.5));
    ctx.lineCap = 'round';
    ctx.strokeStyle = hg;
    for (var hl = 0; hl < 3; hl++) {
      ctx.lineWidth = w * (2.4 + 2.3 * hl) * (1 + 0.45 * od);
      line(ctx, x0, y0, x1, y1);
    }
    ctx.lineCap = 'butt';

    // amber sheath
    ctx.lineWidth = w * 2.7 * (1 + 0.55 * od);
    ctx.strokeStyle = grad(sheathA, (0.5 + 0.2 * od) * I, sheathB, (0.4 + 0.2 * od) * I);
    line(ctx, x0, y0, x1, y1);

    // soft brightness ripple flowing toward the target (no dashes)
    var P = 150 - 40 * od;
    var off = (t * (380 + 420 * od)) % P;
    var rg = ctx.createLinearGradient(x0, y0, x1, y1);
    var peakA = (0.2 + 0.18 * od) * I;
    var u, aa, env1;
    rg.addColorStop(0, 'rgba(255,230,180,0)');
    for (u = off - P; u < len + P; u += P / 2) {
      if (u <= 0 || u >= len) continue;
      var isPeak = Math.round((u - off) / (P / 2)) % 2 === 0;
      env1 = (fadeEnd ? 1 - Math.pow(u / len, 3) : 1) * (fi > 0 ? clamp((u / len) / fi, 0, 1) : 1);
      aa = isPeak ? peakA * env1 : 0;
      rg.addColorStop(u / len, rgba('255,232,185', aa));
    }
    rg.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.lineWidth = w * 2.0 * (1 + 0.4 * od);
    ctx.strokeStyle = rg;
    line(ctx, x0, y0, x1, y1);

    // white-hot filament
    ctx.lineCap = 'round';
    ctx.strokeStyle = grad('255,252,240', 0.98 * I, '255,236,200', 0.9 * I);
    ctx.lineWidth = w;
    if (weak) {
      var h1 = seedT[0], h2 = seedT[1];
      ctx.setLineDash([10 + h1 * 40, 4 + h2 * 16, 3 + h2 * 8, 6 + h1 * 10]);
      ctx.lineDashOffset = -t * 520;
    }
    line(ctx, x0, y0, x1, y1);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // overdrive: two plasma threads twisting round the core
    if (od > 0.04) {
      var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      var amp = 3 + 8 * od;
      var step = 9, n = Math.min(90, Math.ceil(len / step));
      for (var s = 0; s < 2; s++) {
        ctx.beginPath();
        for (var i = 0; i <= n; i++) {
          u = Math.min(len, i * step);
          env1 = Math.min(1, u / 40) * (fadeEnd ? clamp((len - u) / 120, 0, 1) : 1);
          if (fi > 0) env1 *= clamp((u / len) / fi, 0, 1);
          var o = Math.sin(u * 0.07 - t * 34 + s * Math.PI) * amp * env1;
          var px = x0 + ux * u + nx * o, py = y0 + uy * u + ny * o;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.lineWidth = 1.2 + 1.8 * od;
        ctx.strokeStyle = rgba(s ? '255,250,230' : '255,200,110', (0.3 + 0.55 * od) * I);
        ctx.stroke();
      }
    }
  }

  function laserDraw(ctx, d, env) {
    var t = env.t || 0;
    var dt = clamp(env.dt || 0, 0, 0.05);
    if (LS.lastT < 0 || t - LS.lastT > 0.2 || t < LS.lastT) {
      LS.sparks.length = 0; LS.scars.length = 0; LS.acc = 0; LS.scarAcc = 0;
    }
    LS.lastT = t;

    var od = clamp(d.overdrive || 0, 0, 1);
    var strong = !!d.strong;
    var weak = !!d.weak && !strong;
    var hx = d.hit ? (d.hx != null ? d.hx : d.x1) : d.x1;
    var hy = d.hit ? (d.hy != null ? d.hy : d.y1) : d.y1;

    var wf = weak ? 0.45 : (strong ? 1.5 : 1);
    wf *= 1 + 0.8 * od;
    var breathe = 1 + 0.05 * Math.sin(t * 47) + 0.035 * Math.sin(t * 83 + 1.3);
    var w = 2.4 * wf * breathe;
    var I = weak ? 0.7 : 1;
    var seedT = [0.5, 0.5];
    if (weak) {
      var b = Math.floor(t * 34);
      seedT = [env.hash(b, 3, 17), env.hash(b, 11, 5)];
      I *= seedT[0] < 0.22 ? 0.25 : 0.65 + 0.35 * seedT[1];
    }
    if (strong) I = Math.min(1.25, I * 1.15);
    var sw = Math.sqrt(wf);

    reset(ctx, 'lighter');

    // pierce: the beam grows back out of the far side of the first target;
    // the first stretch is faded so it does not paint across the rock
    if (d.pierce && d.hit) {
      var ex = d.x1 - hx, ey = d.y1 - hy;
      if (ex * ex + ey * ey > 4) {
        beamStrokes(ctx, hx, hy, d.x1, d.y1, w * 0.6, I * 0.6, t + 0.37, true, od * 0.6, weak, seedT, 90);
      }
    }

    beamStrokes(ctx, d.x0, d.y0, hx, hy, w, I, t, !d.hit, od, weak, seedT, 0);

    // emitter
    env.glow('255,170,80', d.x0, d.y0, 36 * wf, 0.55 * I);
    env.glow('255,248,230', d.x0, d.y0, 13 * wf, 0.9 * I);

    var rate = (weak ? 12 : 34) * (strong ? 1.6 : 1) * (1 + 1.5 * od);
    laserStep(d, hx, hy, rate, dt);
    drawScars(ctx, wf);

    if (d.hit) {
      var fl = 0.85 + 0.15 * env.hash(Math.floor(t * 30), 9, 2);
      var heat = I * fl;
      env.glow('255,110,25', hx, hy, (130 + 80 * od) * sw, 0.5 * heat);
      env.glow('255,180,80', hx, hy, (64 + 40 * od) * sw, 0.75 * heat);

      // molten weld pool lying across the surface
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(d.a);
      var pr = (19 + 8 * od) * sw * fl;
      var pg = ctx.createRadialGradient(0, 0, 0, 0, 0, pos(pr));
      pg.addColorStop(0, rgba('255,250,225', 0.95 * heat));
      pg.addColorStop(0.3, rgba('255,205,95', 0.8 * heat));
      pg.addColorStop(0.7, rgba('255,120,35', 0.4 * heat));
      pg.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(2, 0, pos(pr * 0.48), pos(pr * 1.3), 0, 0, TAU);
      ctx.fill();

      // flare tongues spitting back off the surface, flicker at 30 Hz
      var bkt = Math.floor(t * 30);
      ctx.beginPath();
      for (var j = 0; j < 6; j++) {
        var h = env.hash(bkt, j, 41);
        var ang = Math.PI + (h - 0.5) * 2.0;
        var L = (12 + 26 * env.hash(bkt, j, 43)) * sw * (1 + 0.5 * od);
        ctx.moveTo(-1, 0);
        ctx.lineTo(Math.cos(ang) * L, Math.sin(ang) * L);
      }
      ctx.strokeStyle = rgba('255,215,140', 0.6 * heat);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      env.glow('255,252,240', hx, hy, (26 + 14 * od) * sw, 0.95 * heat);
      if (od > 0.5) {
        var pulse = 0.5 + 0.5 * Math.sin(t * 26);
        env.glow('255,235,190', hx, hy, 170 * od, 0.22 * od * (0.6 + 0.4 * pulse));
      }
    } else {
      env.glow('255,170,80', d.x1, d.y1, 26 * wf, 0.2 * I);
    }

    drawSparks(ctx);
  }

  // =====================================================================
  // 2. LANCE: "Rail Spike"
  // A solid white rod in a magenta sheath that holds for a beat, then
  // breaks apart into a ragged ionised smear that widens and dies.
  // Heavy shard bursts at every point it punched through.
  // =====================================================================
  function lanceDraw(ctx, d, env) {
    var life = d.life || 0.38;
    var age = clamp(d.age || 0, 0, life);
    var p = age / life;
    var x0 = d.x0, y0 = d.y0, x1 = d.x1, y1 = d.y1;
    var dx = x1 - x0, dy = y1 - y0;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) return;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    var seed = ri(x0 * 1.7 + y1 * 0.3) ^ ri(y0 * 2.3);

    var HOLD = 0.05;
    var f = age < HOLD ? 1 : Math.exp(-(age - HOLD) * 22);  // the rod
    var fade = Math.pow(1 - p, 1.3);
    var br = smooth((age - HOLD) / 0.12);                     // break-up amount
    reset(ctx, 'lighter');

    // pressure band, gone soon after the hold
    ctx.lineCap = 'butt';
    ctx.lineWidth = 14 + 60 * f;
    ctx.strokeStyle = rgba('255,40,190', 0.08 * fade + 0.2 * f);
    line(ctx, x0, y0, x1, y1);

    // ionised smear: a straight band that widens, cools and tears apart
    ctx.lineWidth = 8 + 22 * smooth(p);
    ctx.strokeStyle = rgba('230,60,190', 0.28 * fade);
    line(ctx, x0, y0, x1, y1);
    if (br > 0) {
      var segs = [];
      for (var k = 0; k < 10; k++) {
        segs.push(pos(20 + 120 * env.hash(seed, k, 3) * (1 - 0.6 * br)));
        segs.push(pos(2 + 60 * br * env.hash(seed, k, 5)));
      }
      ctx.setLineDash(segs);
      ctx.lineDashOffset = -age * 90;
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 5 + 9 * smooth(p) + 10 * f;
    ctx.strokeStyle = rgba('255,110,220', Math.min(1, 0.6 * fade + 0.3 * f));
    line(ctx, x0, y0, x1, y1);

    // white rod: solid through the hold, then breaks into shrinking pieces
    if (br > 0) {
      var cs = [];
      for (var c = 0; c < 8; c++) {
        cs.push(pos(70 * (1 - br) + 10 + 30 * env.hash(seed, c, 7)));
        cs.push(pos(2 + 70 * br * br * env.hash(seed, c, 9)));
      }
      ctx.setLineDash(cs);
      ctx.lineDashOffset = -age * 40;
    } else {
      ctx.setLineDash([]);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5 + 11 * f;
    ctx.strokeStyle = rgba('255,250,255', Math.min(1, 0.9 * fade + f));
    line(ctx, x0, y0, x1, y1);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // ion flecks blown off the channel (few, visible)
    ctx.beginPath();
    for (var m = 0; m < 22; m++) {
      var um = env.hash(seed, m, 13) * len;
      var side = env.hash(seed, m, 29) < 0.5 ? -1 : 1;
      var hv = env.hash(seed, m, 31);
      var off = side * (8 + (30 + 90 * hv) * (1 - Math.exp(-age * 6)));
      var mx = x0 + ux * um + nx * off, my = y0 + uy * um + ny * off;
      var mr = pos((2 + 2.2 * hv) * (1 - p));
      ctx.moveTo(mx + mr, my);
      ctx.arc(mx, my, mr, 0, TAU);
    }
    ctx.fillStyle = rgba('255,180,240', 0.8 * fade * smooth(age / 0.04));
    ctx.fill();

    // muzzle flash and side shock blades (no ring)
    env.glow('255,60,200', x0, y0, 60 + 200 * f, 0.45 * fade + 0.5 * f);
    env.glow('255,250,255', x0, y0, 20 + 110 * f, Math.min(1, 0.35 * fade + f));
    ctx.beginPath();
    var bl = 14 + 60 * f;
    ctx.moveTo(x0 + nx * bl, y0 + ny * bl);
    ctx.lineTo(x0 + ux * 6, y0 + uy * 6);
    ctx.lineTo(x0 - nx * bl, y0 - ny * bl);
    ctx.lineTo(x0 - ux * 6, y0 - uy * 6);
    ctx.closePath();
    ctx.fillStyle = rgba('255,215,250', 0.85 * f);
    ctx.fill();

    // impacts
    var hits = d.hits || [];
    var nh = Math.min(10, hits.length);
    var aDir = Math.atan2(uy, ux);
    for (var q = 0; q < nh; q++) {
      var H = hits[q];
      if (!H) continue;
      var hxk = H.x, hyk = H.y;
      var hseed = ri(hxk) * 3 + ri(hyk);
      env.glow('255,70,205', hxk, hyk, 60 + 140 * f, 0.5 * fade + 0.2 * f);
      env.glow('255,250,255', hxk, hyk, 16 + 60 * f, Math.min(1, 0.45 * fade + f));
      // heavy shards out of the exit side: wedges, white-hot then magenta
      var sa = Math.pow(1 - p, 1.8);
      ctx.beginPath();
      for (var j = 0; j < 7; j++) {
        var ang = aDir + (env.hash(hseed, j, 5) - 0.5) * 2.0;
        var spd = 260 + 420 * env.hash(hseed, j, 9);
        var r1 = spd * (1 - Math.exp(-age * 8)) / 8 + 8;
        var r0 = r1 * 0.45;
        var ca = Math.cos(ang), sn = Math.sin(ang);
        var wv = 2.2 * (1 - 0.5 * p);
        ctx.moveTo(hxk + ca * r0 - sn * wv, hyk + sn * r0 + ca * wv);
        ctx.lineTo(hxk + ca * r1, hyk + sn * r1);
        ctx.lineTo(hxk + ca * r0 + sn * wv, hyk + sn * r0 - ca * wv);
        ctx.closePath();
      }
      ctx.fillStyle = p < 0.35 ? rgba('255,235,250', sa) : rgba('255,120,220', 0.9 * sa);
      ctx.fill();
      // small, short punch ring
      var pa = Math.exp(-age * 14);
      if (pa > 0.03) {
        ctx.beginPath();
        ctx.arc(hxk, hyk, 6 + 36 * (1 - Math.exp(-age * 16)), 0, TAU);
        ctx.lineWidth = 3;
        ctx.strokeStyle = rgba('255,170,235', 0.6 * pa);
        ctx.stroke();
      }
    }

    env.glow('255,90,215', x1, y1, 30 + 50 * f, 0.35 * fade);
  }

  // =====================================================================
  // 3. SCATTER: "Breaching Buckshot"
  // A blunt fireball and muzzle-brake side jets; white-hot slugs with
  // cooling tracer tails; hits splash sparks and dust off the surface.
  // =====================================================================
  function pelletDraw(ctx, d, env) {
    var vx = d.vx || 0, vy = d.vy || 0;
    var sp = Math.sqrt(vx * vx + vy * vy) || 1;
    var ux = vx / sp, uy = vy / sp, nx = -uy, ny = ux;
    var q = clamp((d.age || 0) / (d.life || 0.3), 0, 1);
    var x = d.x, y = d.y;
    var tail = clamp(sp * 0.05, 24, 64) * (1 - 0.3 * q);
    var w = 4.2 * (1 - 0.35 * q);

    reset(ctx, 'lighter');
    env.glow('255,200,70', x, y, 38 * (1 - 0.4 * q), 0.6 * (1 - 0.5 * q));

    var g = ctx.createLinearGradient(x, y, x - ux * tail, y - uy * tail);
    g.addColorStop(0, rgba('255,248,215', 0.95 - 0.3 * q));
    g.addColorStop(0.3, rgba('255,205,70', 0.75 - 0.3 * q));
    g.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + ux * w, y + uy * w);
    ctx.lineTo(x + nx * w, y + ny * w);
    ctx.lineTo(x - ux * tail, y - uy * tail);
    ctx.lineTo(x - nx * w, y - ny * w);
    ctx.closePath();
    ctx.fill();

    env.glow('255,255,240', x, y, 16 * (1 - 0.3 * q), 0.95);
    ctx.beginPath();
    ctx.arc(x, y, pos(w * 0.8), 0, TAU);
    ctx.fillStyle = q < 0.6 ? 'rgba(255,255,245,1)' : 'rgba(255,230,160,0.95)';
    ctx.fill();
  }

  function scatterMuzzle(ctx, d, env) {
    var q = clamp((d.age || 0) / (d.life || 0.3), 0, 1);
    var x = d.x, y = d.y, a = d.a || 0;
    var ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    var seed = ri(x * 1.3) ^ ri(y * 2.1);
    var fq = Math.pow(1 - q, 2.2);
    var fast = Math.pow(Math.max(0, 1 - q * 2.2), 2);   // fire is gone by ~0.14 s

    reset(ctx, 'lighter');

    // blunt fireball: a wide fan plus a fat round ball just ahead
    var hw = 0.6;
    var R = 80 * (0.6 + 0.5 * Math.sqrt(q));
    var g = ctx.createRadialGradient(x, y, 0, x, y, pos(R));
    g.addColorStop(0, rgba('255,252,225', 0.95 * fast));
    g.addColorStop(0.35, rgba('255,210,80', 0.7 * fast));
    g.addColorStop(0.75, rgba('255,130,30', 0.3 * fast));
    g.addColorStop(1, 'rgba(255,90,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, pos(R), a - hw, a + hw);
    ctx.closePath();
    ctx.fill();

    var bx = x + ux * (16 + 18 * q), by = y + uy * (16 + 18 * q);
    var br = 30 + 22 * Math.sqrt(q);
    var bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, rgba('255,250,220', 0.9 * fast));
    bg.addColorStop(0.5, rgba('255,190,60', 0.55 * fast));
    bg.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fill();

    // short, broad flame lobes spread across the full cone
    ctx.beginPath();
    for (var i = 0; i < 7; i++) {
      var ta = a + ((i + 0.5) / 7 - 0.5) * 1.15 + (env.hash(seed, i, 11) - 0.5) * 0.12;
      var L = (34 + 26 * env.hash(seed, i, 13)) * (0.7 + 0.4 * Math.sqrt(q));
      var bw = 11 + 6 * env.hash(seed, i, 17);
      var cx = Math.cos(ta), cy = Math.sin(ta);
      ctx.moveTo(x - cy * bw, y + cx * bw);
      ctx.quadraticCurveTo(x + cx * L * 1.1 - cy * bw * 0.9, y + cy * L * 1.1 + cx * bw * 0.9, x + cx * L, y + cy * L);
      ctx.quadraticCurveTo(x + cx * L * 1.1 + cy * bw * 0.9, y + cy * L * 1.1 - cx * bw * 0.9, x + cy * bw, y - cx * bw);
      ctx.closePath();
    }
    ctx.fillStyle = rgba('255,215,110', 0.5 * fast);
    ctx.fill();

    // muzzle-brake side jets
    var jl = 36 * (1 - q) + 6;
    ctx.lineCap = 'round';
    ctx.lineWidth = pos(6 * (1 - q));
    ctx.strokeStyle = rgba('255,210,110', 0.75 * fq);
    ctx.beginPath();
    ctx.moveTo(x + nx * 4, y + ny * 4);
    ctx.lineTo(x + nx * jl - ux * 6, y + ny * jl - uy * 6);
    ctx.moveTo(x - nx * 4, y - ny * 4);
    ctx.lineTo(x - nx * jl - ux * 6, y - ny * jl - uy * 6);
    ctx.stroke();

    env.glow('255,200,90', x, y, 160 * (1 - q * 0.6), 0.5 * fq);
    env.glow('255,252,235', x + ux * 8, y + uy * 8, 60 * fq + 8, Math.min(1, 1.2 * fq));
  }

  function scatterImpact(ctx, d, env) {
    var q = clamp((d.age || 0) / (d.life || 0.5), 0, 1);
    var age = d.age || 0;
    var x = d.x, y = d.y, a = d.a || 0;
    var seed = ri(x * 1.9) ^ ri(y * 1.1);
    var back = a + Math.PI;

    // dust puff: two lobes for some volume
    reset(ctx, 'source-over');
    for (var p2 = 0; p2 < 2; p2++) {
      var pa = back + (p2 ? 0.5 : -0.4);
      var pd = (6 + 14 * q) * (p2 ? 0.8 : 1.1);
      ctx.beginPath();
      ctx.arc(x + Math.cos(pa) * pd, y + Math.sin(pa) * pd, pos(6 + 20 * Math.sqrt(q) * (p2 ? 0.8 : 1)), 0, TAU);
      ctx.fillStyle = rgba(p2 ? '150,140,128' : '120,112,104', 0.22 * (1 - q));
      ctx.fill();
    }

    reset(ctx, 'lighter');
    env.glow('255,190,60', x, y, 80 * Math.pow(1 - q, 1.5), 0.6 * (1 - q));
    env.glow('255,250,225', x, y, 34 * Math.pow(1 - q, 3) + 2, Math.pow(1 - q, 2));

    var k = 7;
    ctx.beginPath();
    for (var i = 0; i < 11; i++) {
      var ang = back + (env.hash(seed, i, 3) - 0.5) * 2.6;
      var v = 140 + 420 * env.hash(seed, i, 7);
      var r1 = v * (1 - Math.exp(-k * age)) / k;
      var r0 = v * (1 - Math.exp(-k * Math.max(0, age - 0.035))) / k;
      var c = Math.cos(ang), s = Math.sin(ang);
      ctx.moveTo(x + c * r0, y + s * r0);
      ctx.lineTo(x + c * (r1 + 1), y + s * (r1 + 1));
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = q < 0.4 ? rgba('255,240,180', 1 - q) : rgba('255,150,40', 1.2 * (1 - q));
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, pos(3.6 * (1 - 0.4 * q)), 0, TAU);
    ctx.fillStyle = q < 0.3 ? rgba('255,235,170', 1 - q) : rgba('255,110,30', 0.9 * (1 - q));
    ctx.fill();
  }

  function scatterEnd(ctx, d, env) {
    var q = clamp((d.age || 0) / (d.life || 0.5), 0, 1);
    var x = d.x, y = d.y, a = d.a || 0;
    var ux = Math.cos(a), uy = Math.sin(a);
    var seed = ri(x * 1.3) ^ ri(y * 2.7);

    reset(ctx, 'source-over');
    ctx.beginPath();
    ctx.arc(x + ux * 10 * q, y + uy * 10 * q, pos(3 + 11 * Math.sqrt(q)), 0, TAU);
    ctx.fillStyle = rgba('140,130,120', 0.13 * (1 - q));
    ctx.fill();

    reset(ctx, 'lighter');
    env.glow('255,170,60', x, y, 20 * (1 - q), 0.45 * (1 - q));
    ctx.beginPath();
    for (var i = 0; i < 4; i++) {
      var ang = a + (env.hash(seed, i, 3) - 0.5) * 1.4;
      var dist = (8 + 26 * env.hash(seed, i, 5)) * Math.sqrt(q);
      var px = x + Math.cos(ang) * dist, py = y + Math.sin(ang) * dist;
      var r = pos(1.6 * (1 - q));
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, TAU);
    }
    ctx.fillStyle = rgba('255,150,50', 0.9 * (1 - q));
    ctx.fill();
  }

  function scatterDraw(ctx, d, env) {
    switch (d.kind) {
      case 'pellet': pelletDraw(ctx, d, env); break;
      case 'muzzle': scatterMuzzle(ctx, d, env); break;
      case 'impact': scatterImpact(ctx, d, env); break;
      case 'end': scatterEnd(ctx, d, env); break;
    }
  }

  // =====================================================================
  // 4. BLAST: "Singularity Charge"
  // =====================================================================
  function blastShell(ctx, d, env) {
    var x = d.x, y = d.y, age = d.age || 0;
    var vx = d.vx || 0, vy = d.vy || 0;
    var sp = Math.sqrt(vx * vx + vy * vy) || 1;
    var ux = vx / sp, uy = vy / sp, nx = -uy, ny = ux;
    var pulse = 0.5 + 0.5 * Math.sin(age * (14 + age * 40));
    var R = 11;

    reset(ctx, 'lighter');
    // wake
    var tl = 80;
    var g = ctx.createLinearGradient(x, y, x - ux * tl, y - uy * tl);
    g.addColorStop(0, 'rgba(190,120,255,0.65)');
    g.addColorStop(1, 'rgba(120,50,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + nx * 11, y + ny * 11);
    ctx.lineTo(x - ux * tl, y - uy * tl);
    ctx.lineTo(x - nx * 11, y - ny * 11);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    var b = Math.floor(age * 40);
    for (var i = 0; i < 8; i++) {
      var back = 14 + i * 9;
      var side = (env.hash(b - i, 1, 77) - 0.5) * (6 + i * 3);
      var px = x - ux * back + nx * side, py = y - uy * back + ny * side;
      var r = pos(2.2 * (1 - i / 8));
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, TAU);
    }
    ctx.fillStyle = 'rgba(220,190,255,0.85)';
    ctx.fill();

    env.glow('150,70,255', x, y, 100 + 36 * pulse, 0.6 + 0.25 * pulse);

    // dark armoured slug, lit from the upper left
    reset(ctx, 'source-over');
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    var bg = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, R + 1);
    bg.addColorStop(0, '#8a7aa2');
    bg.addColorStop(0.45, '#3a3050');
    bg.addColorStop(1, '#0e0a18');
    ctx.fillStyle = bg;
    ctx.fill();

    // glowing seams cracking through the casing, brightening as it arms
    reset(ctx, 'lighter');
    var spinS = age * 2.5;
    ctx.beginPath();
    for (var k = 0; k < 3; k++) {
      var th = spinS + k * TAU / 3;
      ctx.moveTo(x + Math.cos(th) * 2, y + Math.sin(th) * 2);
      ctx.lineTo(x + Math.cos(th + 0.3) * (R - 1.5), y + Math.sin(th + 0.3) * (R - 1.5));
    }
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = rgba('225,190,255', 0.55 + 0.4 * pulse);
    ctx.stroke();

    // spinning containment rings
    var spin = age * 9;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = rgba('200,150,255', 0.7 + 0.3 * pulse);
    ctx.beginPath();
    ctx.ellipse(x, y, 21, 8, spin, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = rgba('240,220,255', 0.5 + 0.3 * pulse);
    ctx.beginPath();
    ctx.ellipse(x, y, 20, 7, -spin * 1.3 + 1.2, 0, TAU);
    ctx.stroke();

    env.glow('245,235,255', x, y, 16 + 10 * pulse, 0.9);
  }

  function ringPath(ctx, x, y, r, amp, ph, age) {
    var n = 64;
    ctx.beginPath();
    for (var i = 0; i <= n; i++) {
      var th = i / n * TAU;
      var nz = Math.sin(3 * th + ph[0] + age * 5) * 0.5 +
               Math.sin(7 * th + ph[1] - age * 9) * 0.3 +
               Math.sin(13 * th + ph[2] + age * 3) * 0.2;
      var rr = Math.max(0.5, r + nz * amp);
      var px = x + Math.cos(th) * rr, py = y + Math.sin(th) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function blastWave(ctx, d, env) {
    var age = Math.max(0, d.age || 0);
    var T = d.T || 0.6, R = d.R || 300;
    var x = d.x, y = d.y;
    var tOut = 0.18, tHang = Math.min(0.3, T * 0.9);
    var seed = ri(x) * 7 + ri(y) * 3;
    var ph = [env.hash(seed, 1, 1) * TAU, env.hash(seed, 2, 1) * TAU, env.hash(seed, 3, 1) * TAU];
    var i, h, th, c, s;

    if (age < T) {
      var r, pin = 0, pout = 1, beat;
      if (age < tOut) {
        beat = 1; pout = age / tOut;
        r = R * (1 - Math.pow(1 - pout, 3));
      } else if (age < tHang) {
        beat = 2;
        r = R * (1 + 0.012 * Math.sin((age - tOut) * 70));
      } else {
        beat = 3;
        pin = clamp((age - tHang) / (T - tHang), 0, 1);
        r = R * (1 - Math.pow(pin, 2.8));
      }
      r = Math.max(1, r);

      // a small dark eye at the very centre only, rocks stay readable
      var voidAmt = smooth((age - 0.12) / 0.15) * (beat === 3 ? 1 - pin * pin : 1);
      if (voidAmt > 0) {
        reset(ctx, 'source-over');
        var vr = Math.max(2, Math.min(r * 0.4, 110));
        var vg = ctx.createRadialGradient(x, y, 0, x, y, vr);
        vg.addColorStop(0, rgba('4,2,12', 0.5 * voidAmt));
        vg.addColorStop(1, 'rgba(6,3,16,0)');
        ctx.fillStyle = vg;
        ctx.beginPath();
        ctx.arc(x, y, vr, 0, TAU);
        ctx.fill();
      }

      reset(ctx, 'lighter');

      if (beat === 3) {
        ctx.beginPath();
        ctx.arc(x, y, R, 0, TAU);
        ctx.lineWidth = 3 + 8 * pin;
        ctx.strokeStyle = rgba('140,70,255', 0.16 * (1 - pin));
        ctx.stroke();
      }

      // fill: a hot fireball while blowing out; afterwards only a thin
      // band of glow just inside the rim, the interior stays clear
      var pg = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (beat === 1) {
        var core = 0.9 * (1 - pout);
        pg.addColorStop(0, rgba('255,240,255', core));
        pg.addColorStop(0.5, rgba('170,90,255', 0.3 * core + 0.04));
        pg.addColorStop(0.85, rgba('150,70,255', 0.16));
        pg.addColorStop(1, rgba('230,200,255', 0.5));
      } else {
        var rimA = beat === 2 ? 0.35 : 0.35 + 0.35 * pin;
        pg.addColorStop(0, 'rgba(150,70,255,0)');
        pg.addColorStop(0.84, 'rgba(150,70,255,0)');
        pg.addColorStop(0.95, rgba('160,80,255', rimA * 0.5));
        pg.addColorStop(1, rgba('220,180,255', rimA));
      }
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();

      // blow-out: fat fire wedges with a hot radial fill
      if (beat === 1) {
        var wg = ctx.createRadialGradient(x, y, 0, x, y, r * 1.05);
        var wa = 1 - pout * 0.55;
        wg.addColorStop(0, rgba('255,250,255', 0.85 * wa));
        wg.addColorStop(0.5, rgba('220,170,255', 0.5 * wa));
        wg.addColorStop(1, 'rgba(150,70,255,0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        for (i = 0; i < 14; i++) {
          th = (i + env.hash(seed, i, 21)) / 14 * TAU;
          var jl = (0.8 + 0.3 * env.hash(seed, i, 23)) * r;
          var jw = 0.13 + 0.09 * env.hash(seed, i, 25);
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(th - jw) * jl * 0.7, y + Math.sin(th - jw) * jl * 0.7);
          ctx.lineTo(x + Math.cos(th) * jl, y + Math.sin(th) * jl);
          ctx.lineTo(x + Math.cos(th + jw) * jl * 0.7, y + Math.sin(th + jw) * jl * 0.7);
          ctx.closePath();
        }
        ctx.fill();
      }

      // inward drag: thick streaks spiralling toward the centre
      if (age > 0.12) {
        var flowA = smooth((age - 0.12) / 0.1) * (beat === 3 ? 1 - 0.5 * pin : 1);
        var speed = beat === 3 ? 1.6 + 3 * pin : 1.6;
        ctx.beginPath();
        for (i = 0; i < 26; i++) {
          h = env.hash(seed, i, 41);
          var frac = (h + (age - 0.12) * speed * (0.7 + 0.6 * env.hash(seed, i, 43))) % 1;
          var rad = (1 - frac) * r * 0.95;
          var tail = 24 + 70 * frac + (beat === 3 ? 60 * pin : 0);
          var th0 = env.hash(seed, i, 47) * TAU + frac * 1.1;
          var rad1 = Math.min(r * 0.98, rad + tail);
          var th1 = th0 - 0.35 * (tail / Math.max(40, r));
          ctx.moveTo(x + Math.cos(th1) * rad1, y + Math.sin(th1) * rad1);
          ctx.lineTo(x + Math.cos(th0) * rad, y + Math.sin(th0) * rad);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = rgba('170,110,255', 0.45 * flowA);
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = rgba('240,225,255', 0.8 * flowA);
        ctx.stroke();
      }

      // the front itself
      var ringW = beat === 1 ? 9 + 8 * (1 - pout) : (beat === 2 ? 7 : 7 + 18 * Math.pow(pin, 1.5));
      var amp = beat === 1 ? 3 + 6 * pout : (beat === 2 ? 9 : 9 * (1 - pin) + 2);
      var bright = beat === 3 ? 0.75 + 0.25 * pin : (beat === 1 ? 1 : 0.85);
      ringPath(ctx, x, y, r, amp, ph, age);
      ctx.lineWidth = ringW * 3.2;
      ctx.strokeStyle = rgba('120,50,255', 0.24 * bright);
      ctx.stroke();
      ctx.lineWidth = ringW * 1.4;
      ctx.strokeStyle = rgba('170,100,255', 0.6 * bright);
      ctx.stroke();
      // beat 1: a fat white-hot leading edge
      ctx.lineWidth = beat === 1 ? ringW * 0.9 : Math.max(1.2, ringW * 0.4);
      ctx.strokeStyle = rgba('250,240,255', 0.95 * bright);
      ctx.stroke();

      if (age < 0.1) {
        var f = 1 - age / 0.1;
        env.glow('255,245,255', x, y, 80 + 200 * f, f);
        env.glow('170,90,255', x, y, 200 + 300 * f, 0.7 * f);
      }
      var seedA = beat === 3 ? 0.35 + 0.65 * pin * pin : 0.3;
      env.glow('170,90,255', x, y, 60 + 160 * pin, 0.5 * seedA);
      env.glow('250,240,255', x, y, 10 + 40 * pin * pin, 0.9 * seedA);
      return;
    }

    // ---- beat 4: the second, bigger blow ----
    var hT = age - T;
    var life = (d.life || T + 0.45) - T;
    var q = clamp(hT / life, 0, 1);
    var e = Math.exp(-hT * 9);
    var fade = Math.pow(1 - q, 1.6);
    reset(ctx, 'lighter');

    env.glow('130,60,255', x, y, R * (1.6 + 0.5 * q), 0.9 * fade);
    env.glow('215,180,255', x, y, R * (0.9 + 0.3 * e), Math.min(1, 0.4 * fade + e));
    env.glow('255,255,255', x, y, R * (0.25 + 0.4 * e), Math.min(1, 0.3 * fade + 1.2 * e));

    ctx.beginPath();
    for (i = 0; i < 14; i++) {
      th = env.hash(seed, i, 61) * TAU;
      var sl = R * (0.5 + 0.7 * env.hash(seed, i, 63)) * (0.55 + 0.6 * (1 - Math.exp(-hT * 12)));
      var sw = 0.035 + 0.03 * env.hash(seed, i, 65);
      ctx.moveTo(x + Math.cos(th - sw) * 14, y + Math.sin(th - sw) * 14);
      ctx.lineTo(x + Math.cos(th) * sl, y + Math.sin(th) * sl);
      ctx.lineTo(x + Math.cos(th + sw) * 14, y + Math.sin(th + sw) * 14);
      ctx.closePath();
    }
    ctx.fillStyle = rgba('235,215,255', 0.85 * Math.pow(1 - q, 2.2));
    ctx.fill();

    var sr = R * 0.85 * (1 - Math.exp(-hT * 8));
    ringPath(ctx, x, y, Math.max(2, sr), 5 * (1 - q), ph, age);
    ctx.lineWidth = pos(26 * (1 - q));
    ctx.strokeStyle = rgba('150,80,255', 0.35 * fade);
    ctx.stroke();
    ctx.lineWidth = pos(5 * (1 - q) + 0.5);
    ctx.strokeStyle = rgba('250,240,255', 0.9 * fade);
    ctx.stroke();

    ctx.beginPath();
    for (i = 0; i < 36; i++) {
      th = env.hash(seed, i, 81) * TAU;
      var v = 300 + 700 * env.hash(seed, i, 83);
      var dist = v * (1 - Math.exp(-hT * 5)) / 5;
      var ex = x + Math.cos(th) * dist, ey = y + Math.sin(th) * dist;
      var er = pos((1.6 + 2 * env.hash(seed, i, 85)) * (1 - q));
      ctx.moveTo(ex + er, ey);
      ctx.arc(ex, ey, er, 0, TAU);
    }
    ctx.fillStyle = rgba('230,200,255', 0.95 * fade);
    ctx.fill();

    env.glow('255,250,255', x, y, 30 + 50 * (1 - q), fade);
  }

  function blastDraw(ctx, d, env) {
    if (d.kind === 'shell') blastShell(ctx, d, env);
    else if (d.kind === 'wave') blastWave(ctx, d, env);
  }

  THRUST_LOOKS.add('laser', {
    id: 'x', name: 'Cutting Torch',
    text: 'A white-hot filament in an amber sheath with a soft ripple of light running down it, ending in a broad molten weld pool that leaves a glowing scar on the rock and throws heavy sparks; Overdrive swells it gold-white and winds plasma threads around it.',
    draw: safe(laserDraw, 'line')
  });
  THRUST_LOOKS.add('lance', {
    id: 'x', name: 'Rail Spike',
    text: 'A solid white rod in a magenta sheath holds for a beat, then tears apart into a ragged ionised smear, with white-hot shards blasting out of everything it punched through.',
    draw: safe(lanceDraw, 'line')
  });
  THRUST_LOOKS.add('scatter', {
    id: 'x', name: 'Breaching Buckshot',
    text: 'A muzzle brake belches a blunt yellow fireball and side jets, and white-hot slugs with cooling tracer tails splash sparks and dust off whatever they hit.',
    draw: safe(scatterDraw, 'point')
  });
  THRUST_LOOKS.add('blast', {
    id: 'x', name: 'Singularity Charge',
    text: 'An armoured slug with glowing seams in spinning violet rings bursts into a white-edged fireball, hangs while thick streaks swirl inward, is sucked back to the centre growing thicker and brighter, then detonates in a white star with a second ring and flying embers.',
    draw: safe(blastDraw, 'point')
  });
})();
