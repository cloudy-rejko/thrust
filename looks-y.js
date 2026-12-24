// Weapon looks, entry Y.
'use strict';
(function () {
  if (typeof THRUST_LOOKS === 'undefined' || !THRUST_LOOKS || !THRUST_LOOKS.add) return;

  var TAU = Math.PI * 2;
  var ID = 'y';

  function c01(v) { return v < 0 ? 0 : v > 1 ? 1 : (v === v ? v : 0); }
  function num(v, f) { return (typeof v === 'number' && isFinite(v)) ? v : f; }
  function rgba(rgb, a) { return 'rgba(' + rgb + ',' + c01(a).toFixed(3) + ')'; }
  function mix(a, b, k) { return Math.round(a + (b - a) * k); }
  // Colour turn for the laser: 'r,g,b' rotated around the grey axis by HUE degrees. Whites stay white.
  var HUE = 0, hc = 1, hs_ = 0;
  function setHue(deg) { HUE = deg; var r = deg * Math.PI / 180; hc = Math.cos(r); hs_ = Math.sin(r); }
  function tn(rgb) {
    if (!HUE) return rgb;
    var p = rgb.split(','), r = +p[0], g = +p[1], b = +p[2], k = (1 - hc) / 3, q = 0.57735 * hs_;
    var cl = function (v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); };
    return cl(r * (hc + k) + g * (k - q) + b * (k + q)) + ',' + cl(r * (k + q) + g * (hc + k) + b * (k - q)) + ',' + cl(r * (k - q) + g * (k + q) + b * (hc + k));
  }

  // Every look runs inside its own save and restore and never throws.
  function safe(fn) {
    return function (ctx, d, env) {
      if (!ctx || !d || !env) return;
      ctx.save();
      try { fn(ctx, d, env); } catch (e) { /* a look must never stop the game */ }
      ctx.restore();
    };
  }

  // A round glow sprite stretched into a long soft bar (one primitive).
  function barGlow(ctx, env, rgb, cx, cy, ang, len, thick, alpha) {
    if (alpha <= 0.004 || len <= 1 || thick <= 1) return;
    ctx.save();
    try {
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.scale(len / thick, 1);
      env.glow(rgb, 0, 0, thick, c01(alpha));
    } finally { ctx.restore(); }
  }

  // The same, but given its root and pointing along ang: a tongue of fire.
  function tongue(ctx, env, rgb, x, y, ang, len, thick, alpha) {
    barGlow(ctx, env, rgb, x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5, ang, len, thick, alpha);
  }

  function glow(env, rgb, x, y, size, alpha) {
    if (alpha <= 0.004 || size <= 0.5) return;
    env.glow(rgb, x, y, size, c01(alpha));
  }

  function line(ctx, x0, y0, x1, y1) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  // A spray of streaks that fly out and slow down. Leaves a path to stroke.
  function sprayPath(ctx, env, x, y, baseA, spread, count, sd, salt, sMin, sMax, dragK, age, streakK) {
    var e = (1 - Math.exp(-dragK * age)) / dragK, ve = Math.exp(-dragK * age);
    for (var i = 0; i < count; i++) {
      var an = baseA + (env.hash(sd, i, salt) - 0.5) * spread;
      var sp = sMin + (sMax - sMin) * env.hash(sd, i, salt + 1);
      var dd = sp * e, sl = sp * ve * streakK + 2;
      var cs = Math.cos(an), sn = Math.sin(an);
      ctx.moveTo(x + cs * dd, y + sn * dd);
      ctx.lineTo(x + cs * (dd - sl), y + sn * (dd - sl));
    }
  }

  // ------------------------------------------------------------------
  // 1. LASER: a cutting torch. Steady bar of light, violent work point.
  // ------------------------------------------------------------------
  var sparks = [];          // {x,y,vx,vy,age,life,slag}
  var scar = [];            // {x,y,t} recent cut points, cooling
  var lzLast = -10, lzAcc = 0, lzSeed = 0;
  var SPARK_CAP = 120, SCAR_CAP = 16, SCAR_LIFE = 0.34;

  function lzRnd(env) {
    lzSeed = (lzSeed + 1) % 1000003;
    return env.hash(lzSeed % 1009, (lzSeed / 1009) | 0, 31);
  }

  function beamGrad(ctx, x0, y0, x1, y1, rgb, a0, a1) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, rgba(rgb, a0));
    g.addColorStop(0.7, rgba(rgb, a0));
    g.addColorStop(1, rgba(rgb, a1));
    return g;
  }

  function drawLaser(ctx, d, env) {
    var t = num(env.t, 0), dt = Math.min(0.05, Math.max(0, num(env.dt, 0.008)));
    if (t - lzLast > 0.12 || t < lzLast) { sparks.length = 0; scar.length = 0; lzAcc = 0; }
    lzLast = t;

    setHue(num(d.hue, 0)); // the game turns the beam's colour with its upgrades and with Overdrive
    var x0 = num(d.x0, 0), y0 = num(d.y0, 0), x1 = num(d.x1, x0), y1 = num(d.y1, y0);
    var a = num(d.a, Math.atan2(y1 - y0, x1 - x0));
    var ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    var hit = !!d.hit;
    var hx = hit ? num(d.hx, x1) : x1, hy = hit ? num(d.hy, y1) : y1;
    var od = c01(num(d.overdrive, 0));
    var weak = !!d.weak, strong = !!d.strong && !weak;
    var pw = weak ? 0.5 : 1 + 2 * od + (strong ? 0.9 : 0);
    var spw = Math.sqrt(pw), wpw = Math.pow(pw, 0.8);
    var hs = Math.min(1.55, spw);                       // work point scale
    var mainLen = Math.hypot(hx - x0, hy - y0);
    var tailLen = Math.hypot(x1 - hx, y1 - hy);
    var tail = hit && !!d.pierce && tailLen > 4;

    // Sputter when the capacitor is dry: the beam gutters and drops out.
    var gate = 1;
    if (weak) {
      var g1 = env.hash(Math.floor(t * 42), 3, 9), g2 = env.hash(Math.floor(t * 13), 5, 2);
      gate = g1 < 0.16 ? 0.1 : 0.45 + 0.55 * g1 * (0.6 + 0.4 * g2);
    }
    var breath = 1 + 0.035 * Math.sin(t * 21) + 0.025 * Math.sin(t * 57);
    var endA = hit ? 1 : 0;   // a free beam tapers out, a working beam ends hard

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    ctx.setLineDash([]);

    var fk = 1 + 0.3 * num(d.focus, 0);                 // Focus: a thicker core
    var bodyRGB = tn(weak ? '255,120,45' : '255,' + mix(176, 214, od) + ',' + mix(84, 150, od));
    var coreRGB = d.hot && !weak ? '255,255,255' : tn(weak ? '255,205,150' : '255,' + mix(244, 253, od) + ',' + mix(222, 244, od));

    // Soft bloom so the beam has body, not just an edge. Swells with overdrive.
    if (!weak && !d.sheath) {
      barGlow(ctx, env, tn('255,150,60'), (x0 + hx) / 2, (y0 + hy) / 2, a, mainLen * 1.04,
        (24 + 30 * od + (strong ? 10 : 0)) * breath, 0.2 + 0.4 * od + (strong ? 0.12 : 0));
    }
    // Sheath, body, core.
    ctx.lineWidth = 11 * wpw * breath;
    ctx.strokeStyle = beamGrad(ctx, x0, y0, hx, hy, tn('255,140,45'), (0.2 + 0.16 * od) * gate, 0.2 * gate * endA);
    line(ctx, x0, y0, hx, hy);
    ctx.lineWidth = 4.2 * wpw * fk;
    ctx.strokeStyle = beamGrad(ctx, x0, y0, hx, hy, bodyRGB, (0.5 + 0.2 * od) * gate, 0.5 * gate * endA);
    line(ctx, x0, y0, hx, hy);
    if (weak) { ctx.setLineDash([18 + 40 * env.hash(Math.floor(t * 30), 1, 4), 6 + 18 * env.hash(Math.floor(t * 30), 2, 4)]); ctx.lineDashOffset = -t * 300; }
    var coreW = (1.9 * spw + 0.3 + 1.4 * od) * fk * (d.hot && !weak ? 1.15 : 1);
    ctx.lineWidth = coreW;
    ctx.strokeStyle = beamGrad(ctx, x0, y0, hx, hy, coreRGB, gate, gate * endA);
    line(ctx, x0, y0, hx, hy);
    ctx.setLineDash([]);

    // Slow soft beads of energy travelling outward: gives the beam a direction.
    if (!weak) {
      var period = 150 - 60 * od;
      ctx.setLineDash([26, period - 26]);
      ctx.lineDashOffset = -((t * (520 + 420 * od)) % period);
      ctx.lineWidth = coreW + 2.2 + 2 * od;
      ctx.strokeStyle = beamGrad(ctx, x0, y0, hx, hy, tn('255,238,205'), 0.3 + 0.25 * od, (0.3 + 0.25 * od) * endA);
      line(ctx, x0, y0, hx, hy);
      ctx.setLineDash([]);
    }

    // Capacitor: two fine rails bracket the beam, a tight collimated bar.
    if (strong) {
      var off = 2.1 * wpw + 1.6;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = beamGrad(ctx, x0, y0, hx, hy, tn('255,226,170'), 0.7, 0.7 * endA);
      ctx.beginPath();
      ctx.moveTo(x0 + px * off, y0 + py * off); ctx.lineTo(hx + px * off, hy + py * off);
      ctx.moveTo(x0 - px * off, y0 - py * off); ctx.lineTo(hx - px * off, hy - py * off);
      ctx.stroke();
    }

    var fl = 0.78 + 0.44 * env.hash(Math.floor(t * 48), 1, 1);

    // Pierce: the beam burns through and carries on at about half strength.
    if (tail) {
      barGlow(ctx, env, tn('255,150,60'), (hx + x1) / 2, (hy + y1) / 2, a, tailLen * 1.04, 18 + 16 * od, 0.14 + 0.2 * od);
      ctx.lineWidth = 7 * wpw;
      ctx.strokeStyle = beamGrad(ctx, hx, hy, x1, y1, tn('255,140,45'), 0.14 * gate, 0);
      line(ctx, hx, hy, x1, y1);
      ctx.lineWidth = 2.9 * wpw;
      ctx.strokeStyle = beamGrad(ctx, hx, hy, x1, y1, bodyRGB, 0.34 * gate, 0);
      line(ctx, hx, hy, x1, y1);
      ctx.lineWidth = coreW * 0.7;
      ctx.strokeStyle = beamGrad(ctx, hx, hy, x1, y1, coreRGB, 0.62 * gate, 0);
      line(ctx, hx, hy, x1, y1);
      // burn-through: the first cut glows on into the target, along the beam
      tongue(ctx, env, tn('255,170,80'), hx, hy, a, 110 * hs, 30 * hs, 0.55 * gate * fl);
      tongue(ctx, env, tn('255,240,215'), hx, hy, a, 50 * hs, 14 * hs, 0.6 * gate);
    }

    // Muzzle: a hard emitter glow that grows with overdrive, plus a lens bar.
    glow(env, tn('255,180,95'), x0, y0, 38 * spw + 46 * od, (0.65 + 0.3 * od) * gate);
    glow(env, tn('255,246,228'), x0, y0, 14 * spw + 12 * od, gate);
    if (od > 0.02 || strong) {
      var bar = 7 + 20 * od + (strong ? 7 : 0);
      ctx.lineWidth = 1.6 + 1.4 * od;
      ctx.strokeStyle = rgba(tn('255,225,170'), 0.35 + 0.55 * od);
      line(ctx, x0 + px * bar, y0 + py * bar, x0 - px * bar, y0 - py * bar);
    }

    // ---- The work point ----
    var i, s;
    if (hit) {
      // Cooling scar: the cut keeps glowing where the beam has just been.
      var lastS = scar.length ? scar[scar.length - 1] : null;
      if (!lastS || Math.hypot(hx - lastS.x, hy - lastS.y) > 3.5) {
        if (scar.length >= SCAR_CAP) scar.shift();
        scar.push({ x: hx, y: hy, t: t });
      } else { lastS.t = t; }
    }
    while (scar.length && t - scar[0].t > SCAR_LIFE) scar.shift();
    for (i = 1; i < scar.length; i++) {
      var p0 = scar[i - 1], p1 = scar[i];
      if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 70) continue;   // wrapped or jumped
      var heat = 1 - (t - p1.t) / SCAR_LIFE;
      if (heat <= 0) continue;
      ctx.lineWidth = 2.5 + 5 * heat;
      ctx.strokeStyle = 'rgba(255,' + mix(60, 215, heat * heat) + ',' + mix(20, 130, heat * heat * heat) + ',' + (0.8 * heat).toFixed(3) + ')';
      line(ctx, p0.x, p0.y, p1.x, p1.y);
    }

    if (hit) {
      // Molten glare, and a plume of incandescent vapour blown back up the beam.
      glow(env, tn('255,140,50'), hx, hy, 150 * hs * fl, 0.5 * gate);
      tongue(ctx, env, tn('255,170,70'), hx, hy, a + Math.PI + (env.hash(Math.floor(t * 20), 2, 3) - 0.5) * 0.5,
        (70 + 40 * fl) * hs, 34 * hs, 0.5 * gate);
      glow(env, tn('255,214,150'), hx, hy, 70 * hs * fl, 0.85 * gate);
      glow(env, tn('255,255,246'), hx, hy, 26 * hs, gate);

      // Arc rays: irregular spikes that crackle like a welding arc.
      var slice = Math.floor(t * 34);
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(tn('255,236,196'), 0.75 * gate);
      ctx.beginPath();
      for (i = 0; i < 7; i++) {
        var ra = env.hash(slice, i, 5) * TAU, rl = (14 + 40 * env.hash(slice, i, 6)) * hs;
        ctx.moveTo(hx + Math.cos(ra) * 5, hy + Math.sin(ra) * 5);
        ctx.lineTo(hx + Math.cos(ra) * rl, hy + Math.sin(ra) * rl);
      }
      ctx.stroke();

      // Overdrive: heat rings pump off the cut, fat and soft.
      if (od > 0.15) {
        var ph = (t * 3.2) % 1;
        ctx.lineWidth = 2 + 6 * (1 - ph);
        ctx.strokeStyle = rgba(tn('255,190,110'), 0.5 * od * (1 - ph));
        ctx.beginPath(); ctx.arc(hx, hy, 14 + 70 * od * ph, 0, TAU); ctx.stroke();
      }

      // Throw sparks and slag off the surface, back toward the ship.
      lzAcc += dt * (weak ? 30 : 110 * Math.pow(pw, 0.7));
      var guard = 0;
      while (lzAcc >= 1 && guard++ < 14) {
        lzAcc -= 1;
        if (sparks.length >= SPARK_CAP) continue;
        var r1 = lzRnd(env), r2 = lzRnd(env), r3 = lzRnd(env);
        var slag = r3 < 0.14;
        var fwd = tail && !slag && r3 > 0.72;            // blown out through the cut
        var sAng = a + (fwd ? 0 : Math.PI) + (r1 - 0.5) * (slag ? 2.8 : fwd ? 0.7 : 2.1);
        var sSp = slag ? 40 + 150 * r2 : 140 + 640 * r2 * r2 * (0.8 + 0.2 * pw);
        sparks.push({
          x: hx - ca * 2, y: hy - sa * 2,
          vx: Math.cos(sAng) * sSp, vy: Math.sin(sAng) * sSp,
          age: 0, life: slag ? 0.6 + 0.5 * r1 : 0.2 + 0.4 * r3 + 0.35 * r1,
          slag: slag
        });
      }
      if (lzAcc > 1) lzAcc = 1;
    }

    // Step and draw the sparks: three heat bands, one stroke each.
    var drag = Math.exp(-3.2 * dt), n = 0;
    for (i = 0; i < sparks.length; i++) {
      s = sparks[i];
      s.age += dt;
      if (s.age >= s.life) continue;
      s.vx *= drag; s.vy *= drag;
      s.x += s.vx * dt; s.y += s.vy * dt;
      sparks[n++] = s;
    }
    sparks.length = n;
    var bands = [
      { lo: 0, hi: 0.3, rgb: '255,248,220', w: 3, al: 1 },
      { lo: 0.3, hi: 0.66, rgb: '255,182,84', w: 2.5, al: 0.9 },
      { lo: 0.66, hi: 1.01, rgb: '255,92,34', w: 2, al: 0.65 }
    ];
    for (var b = 0; b < 3; b++) {
      var bd = bands[b], any = false;
      ctx.beginPath();
      for (i = 0; i < n; i++) {
        s = sparks[i];
        var f = s.age / s.life;
        if (f < bd.lo || f >= bd.hi) continue;
        any = true;
        if (s.slag) {
          var rr = 2.6 - 1.2 * f;
          ctx.moveTo(s.x + rr, s.y); ctx.arc(s.x, s.y, rr, 0, TAU);
        } else {
          ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06);
        }
      }
      if (!any) continue;
      ctx.lineWidth = bd.w;
      ctx.strokeStyle = rgba(bd.rgb, bd.al);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------------
  // 2. LANCE: a rail shot. A bar of white that holds, then tears apart.
  // ------------------------------------------------------------------
  function drawLance(ctx, d, env) {
    var life = num(d.life, 0.38) || 0.38, age = Math.max(0, num(d.age, 0));
    if (age > life) return;
    var k = c01(age / life);
    var x0 = num(d.x0, 0), y0 = num(d.y0, 0), x1 = num(d.x1, x0 + 1), y1 = num(d.y1, y0);
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    var ux = dx / L, uy = dy / L, px = -uy, py = ux, a = Math.atan2(dy, dx);
    var sd = Math.floor((a + 10) * 9973) % 9973;
    var flash = age < 0.03 ? 1 : Math.exp(-(age - 0.03) * 14);   // the instant, held
    var fade = (1 - k) * (1 - k);
    var grow = 1 - (1 - k) * (1 - k) * (1 - k);
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    var i, j, h;

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);

    // Bloom along the whole line.
    barGlow(ctx, env, '255,50,190', mx, my, a, L * 1.06, 90 + 120 * flash, 0.4 * (1 - k) + 0.6 * flash);
    barGlow(ctx, env, '255,235,250', mx, my, a, L * 1.04, 30 + 70 * flash, flash * 1.2);

    // Sheath and core: a fat white bar that stays a bar until half life.
    ctx.strokeStyle = rgba('255,70,205', 0.55 * flash + 0.4 * (1 - k));
    ctx.lineWidth = 9 * (1 - k) + 28 * flash;
    line(ctx, x0, y0, x1, y1);
    var coreW = (k < 0.5 ? 4.5 : 9 * (1 - k)) + 15 * flash;
    ctx.strokeStyle = rgba('255,244,252', Math.min(1, flash * 1.6 + 0.9 * (1 - k)));
    ctx.lineWidth = coreW;
    line(ctx, x0, y0, x1, y1);

    // The wake: two thick ionised strands that fray sideways as it settles.
    if (age > 0.03) {
      var N = 30, amp = 5 + 34 * Math.pow(k, 0.75);
      for (j = 0; j < 2; j++) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        for (i = 1; i <= N; i++) {
          var f = i / N;
          var o = (env.hash(sd, i, 11 + j) - 0.5) * 2 * amp * (0.35 + 0.65 * Math.sin(f * Math.PI * (3 + j) + k * 5 + j * 2));
          ctx.lineTo(x0 + dx * f + px * o, y0 + dy * f + py * o);
        }
        ctx.strokeStyle = rgba(j ? '255,190,240' : '240,40,185', (j ? 0.85 : 0.7) * Math.pow(1 - k, 0.7));
        ctx.lineWidth = j ? 2.6 * (1 - 0.4 * k) : 7 * (1 - 0.4 * k);
        ctx.stroke();
      }
    }

    // Shock discs: six pressure fronts thrown off the line, seen edge on.
    var nc = L > 500 ? 6 : 3;
    ctx.fillStyle = rgba('255,205,242', 0.65 * Math.pow(1 - k, 1.5));
    ctx.beginPath();
    for (i = 0; i < nc; i++) {
      var dist = L * (i + 0.7) / (nc + 0.5) + 40 * k;
      var cx = x0 + ux * dist, cy = y0 + uy * dist;
      var ry = (24 + 74 * grow) * (0.7 + 0.6 * env.hash(sd, i, 3));
      barGlow(ctx, env, '255,80,212', cx, cy, a + Math.PI / 2, ry * 2.3, 22 + 14 * flash, 0.8 * Math.pow(1 - k, 1.2));
      var rx = 2.5 + 4 * k;
      ctx.moveTo(cx + ux * rx, cy + uy * rx);
      ctx.ellipse(cx, cy, rx, ry * 0.8, a, 0, TAU);
    }
    ctx.fill();

    // Muzzle: flash and two brake jets venting sideways and back.
    glow(env, '255,60,200', x0, y0, 260, 0.75 * fade + 0.3 * flash);
    glow(env, '255,246,252', x0, y0, 70 + 150 * flash, flash * 1.3);
    var jl = 130 * Math.sqrt(flash) + 20 * (1 - k);
    for (j = -1; j <= 1; j += 2) {
      tongue(ctx, env, '255,110,220', x0, y0, a + j * 2.0, jl * 1.2, 34, 0.5 * (1 - k) + 0.5 * flash);
      tongue(ctx, env, '255,240,250', x0, y0, a + j * 2.0, jl * 0.8, 14, flash);
    }

    // Every place it went through something: fireball, blowout, heavy spall.
    var hits = (d.hits && d.hits.length) ? d.hits : null;
    if (!hits) return;
    var nh = Math.min(8, hits.length);
    for (i = 0; i < nh; i++) {
      h = hits[i]; if (!h) continue;
      glow(env, '255,60,200', h.x, h.y, 230, 0.8 * fade + 0.3 * flash);
      glow(env, '255,248,252', h.x, h.y, 60 + 130 * flash, flash * 1.4 + 0.3 * fade);
      // the far side blows out along the shot
      tongue(ctx, env, '255,80,210', h.x, h.y, a, 80 + 230 * grow, 64 * (1 - 0.4 * k), 0.75 * (1 - k));
      tongue(ctx, env, '255,240,250', h.x, h.y, a, 60 + 120 * grow, 26, flash);
    }
    // one thick pressure ring per hit, gone in 0.15 s
    var kr = c01(age / 0.15);
    if (kr < 1) {
      ctx.beginPath();
      for (i = 0; i < nh; i++) {
        h = hits[i]; if (!h) continue;
        var rr = 16 + 70 * (1 - (1 - kr) * (1 - kr));
        ctx.moveTo(h.x + rr, h.y); ctx.arc(h.x, h.y, rr, 0, TAU);
      }
      ctx.strokeStyle = rgba('255,190,240', 0.85 * (1 - kr));
      ctx.lineWidth = 2 + 16 * (1 - kr);
      ctx.stroke();
    }
    // cross flash, perpendicular to the shot
    if (flash > 0.05) {
      var cl = 24 + 80 * flash;
      for (i = 0; i < nh; i++) {
        h = hits[i]; if (!h) continue;
        barGlow(ctx, env, '255,235,250', h.x, h.y, a + Math.PI / 2, cl * 2, 18, flash);
      }
    }
    // spall: most of it punched forward, some splashed back
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (i = 0; i < nh; i++) {
      h = hits[i]; if (!h) continue;
      sprayPath(ctx, env, h.x, h.y, a, 0.95, 11, sd + i * 31, 21, 520, 1900, 5.5, age, 0.05);
      sprayPath(ctx, env, h.x, h.y, a + Math.PI, 2.0, 5, sd + i * 31, 25, 260, 820, 5.5, age, 0.05);
    }
    ctx.strokeStyle = rgba('255,70,205', 0.75 * (1 - k));
    ctx.lineWidth = 5.5 * (1 - 0.3 * k);
    ctx.stroke();
    ctx.strokeStyle = rgba('255,236,250', 1 - k * k);
    ctx.lineWidth = 2.5 * (1 - 0.3 * k);
    ctx.stroke();
  }

  // ------------------------------------------------------------------
  // 3. SCATTER: a heavy shotgun. Ragged flame, burning slugs, hot strikes.
  // ------------------------------------------------------------------
  function drawScatter(ctx, d, env) {
    var kind = d.kind;
    var x = num(d.x, 0), y = num(d.y, 0), age = Math.max(0, num(d.age, 0));
    var life, k, a, sd, flash, g, i;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    ctx.setLineDash([]);

    if (kind === 'pellet') {
      life = num(d.life, 0.3) || 0.3; k = c01(age / life);
      var vx = num(d.vx, 0), vy = num(d.vy, 0), sp = Math.hypot(vx, vy) || 1;
      var ux = vx / sp, uy = vy / sp;
      var len = Math.min(sp * 0.055, sp * age) * (1 - 0.35 * k);
      var cool = k * k;
      var rgb = '255,' + mix(208, 120, cool) + ',' + mix(70, 28, cool);
      // burning tail
      g = ctx.createLinearGradient(x, y, x - ux * len, y - uy * len);
      g.addColorStop(0, rgba(rgb, 0.85 * (1 - 0.5 * k)));
      g.addColorStop(1, rgba(rgb, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 4.6 * (1 - 0.4 * k);
      line(ctx, x, y, x - ux * len, y - uy * len);
      // white hot slug
      ctx.strokeStyle = rgba('255,252,232', 1 - 0.8 * cool);
      ctx.lineWidth = 2.9 * (1 - 0.35 * k);
      line(ctx, x, y, x - ux * Math.min(len, 13), y - uy * Math.min(len, 13));
      glow(env, rgb, x, y, 32 * (1 - 0.4 * k), 0.8 * (1 - 0.7 * k));
      return;
    }

    a = num(d.a, 0);
    sd = Math.floor((a + 10) * 9973) % 9973;
    var ca = Math.cos(a), sa = Math.sin(a);

    if (kind === 'muzzle') {
      life = num(d.life, 0.3) || 0.3; k = c01(age / life);
      flash = age < 0.02 ? 1 : Math.exp(-(age - 0.02) * 24);
      var gr = 0.45 + 0.55 * Math.min(1, age / 0.04);
      if (flash > 0.02) {
        // five ragged tongues of flame fill the cone, each its own length
        for (i = 0; i < 5; i++) {
          var ta = a + (i - 2) * 0.2 + (env.hash(sd, i, 44) - 0.5) * 0.14;
          var tl = (150 + 170 * env.hash(sd, i, 45)) * (1 - 0.13 * Math.abs(i - 2)) * gr;
          var tw = 46 + 30 * env.hash(sd, i, 46);
          tongue(ctx, env, '255,190,55', x, y, ta, tl, tw, 0.95 * flash);
          tongue(ctx, env, '255,250,225', x, y, ta, tl * 0.62, tw * 0.45, flash);
        }
        // brake jets out of the sides
        tongue(ctx, env, '255,215,110', x, y, a + 1.45, 100 * gr, 30, flash);
        tongue(ctx, env, '255,215,110', x, y, a - 1.45, 100 * gr, 30, flash);
        glow(env, '255,252,235', x + ca * 14, y + sa * 14, 150, flash * 1.2);
        glow(env, '255,200,70', x + ca * 40, y + sa * 40, 320, 0.7 * flash);
      }
      // pressure front: a soft, lumpy band rolling out across the cone
      var kk = c01(k * 1.25), ar = 60 + 290 * (1 - (1 - kk) * (1 - kk));
      var pa = 0.34 * (1 - kk) * (1 - kk);
      for (i = 0; i < 5; i++) {
        var ba = a + (i - 2) * 0.21 + (env.hash(sd, i, 47) - 0.5) * 0.1;
        var brr = ar * (0.93 + 0.14 * env.hash(sd, i, 48));
        barGlow(ctx, env, '255,225,150', x + Math.cos(ba) * brr, y + Math.sin(ba) * brr, ba + Math.PI / 2,
          ar * 0.36 + 30, 34 + 30 * kk, pa);
      }
      // burning wadding thrown out and slowing
      ctx.beginPath();
      sprayPath(ctx, env, x, y, a, 1.15, 16, sd, 41, 180, 700, 6, age, 0.035);
      ctx.strokeStyle = rgba('255,' + mix(225, 110, k) + ',' + mix(130, 30, k), Math.pow(1 - k, 0.7));
      ctx.lineWidth = 2.8 * (1 - 0.3 * k);
      ctx.stroke();
      glow(env, '255,120,40', x + ca * 55, y + sa * 55, 170, 0.4 * (1 - k) * (1 - k));
      return;
    }

    if (kind === 'impact') {
      life = num(d.life, 0.5) || 0.5; k = c01(age / life);
      flash = Math.exp(-age * 20);
      glow(env, '255,205,70', x, y, 130, 0.9 * flash);
      glow(env, '255,252,235', x, y, 44 + 50 * flash, flash * 1.3);
      // splash of fire back off the surface
      tongue(ctx, env, '255,215,110', x, y, a + Math.PI + (env.hash(sd, 1, 49) - 0.5) * 0.8, 40 + 60 * flash, 26, flash);
      // the struck spot stays hot and cools through orange to red
      glow(env, '255,' + mix(190, 70, k) + ',' + mix(70, 20, k), x, y, 52 * (1 - 0.35 * k), 0.95 * Math.pow(1 - k, 0.7));
      // ricochet sparks thrown back the way the pellet came
      ctx.beginPath();
      sprayPath(ctx, env, x, y, a + Math.PI, 2.5, 10, sd, 41, 150, 680, 5, age, 0.05);
      ctx.strokeStyle = rgba('255,' + mix(225, 130, k) + ',' + mix(110, 30, k), Math.pow(1 - k, 0.7));
      ctx.lineWidth = 3 * (1 - 0.35 * k);
      ctx.stroke();
      if (flash > 0.05) {
        ctx.strokeStyle = rgba('255,255,240', flash);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      return;
    }

    if (kind === 'end') {
      life = num(d.life, 0.5) || 0.5; k = c01(age / life);
      glow(env, '255,' + mix(190, 90, k) + ',' + mix(70, 20, k), x, y, 40 * (1 - 0.4 * k), 0.75 * Math.pow(1 - k, 0.7));
      // the slug breaks into embers that coast on and go out
      ctx.beginPath();
      sprayPath(ctx, env, x, y, a, 0.6, 4, sd, 41, 90, 300, 4, age, 0.04);
      ctx.strokeStyle = rgba('255,' + mix(200, 80, k) + ',' + mix(80, 20, k), Math.pow(1 - k, 0.6));
      ctx.lineWidth = 3 * (1 - 0.4 * k);
      ctx.stroke();
      return;
    }
  }

  // ------------------------------------------------------------------
  // 4. BLAST: detonation, standing wall, collapse, and the hammer.
  // ------------------------------------------------------------------
  var T_OUT = 0.18, T_HANG = 0.3;
  var RIM_W = [0.45, 1, 1.9], RIM_A = [0.6, 0.85, 1];

  // A broken, boiling front: 24 arc plates of uneven weight and radius,
  // with clots of fire behind it on the side given by `behind` (-1 in, +1 out).
  function raggedFront(ctx, env, x, y, r, R, sd, age, w, alpha, fire, behind) {
    var i, c, a0, rr;
    var slice = Math.floor(age * 16) % 6;
    var rot = age * 0.8;
    if (fire > 0.01) {
      for (i = 0; i < 10; i++) {
        a0 = (i + env.hash(sd, i, 95)) / 10 * TAU - rot * 1.5;
        var fs = R * (0.2 + 0.24 * env.hash(sd, i, 96 + slice % 2));
        rr = Math.max(0, r + behind * fs * 0.3);
        glow(env, '150,80,255', x + Math.cos(a0) * rr, y + Math.sin(a0) * rr, fs, fire * (0.5 + 0.5 * env.hash(sd, i, 97)));
      }
    }
    ctx.lineCap = 'butt';
    // a thin continuous line keeps the front distinct
    ctx.strokeStyle = rgba('235,220,255', 0.6 * alpha);
    ctx.lineWidth = Math.max(1, w * 0.3);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    for (c = 0; c < 3; c++) {
      var any = false;
      ctx.beginPath();
      for (i = 0; i < 24; i++) {
        if (Math.min(2, Math.floor(env.hash(sd, i, 80 + slice) * 3)) !== c) continue;
        a0 = (i + 0.4 * env.hash(sd, i, 91)) / 24 * TAU + rot;
        var span = TAU / 24 * (0.6 + 0.7 * env.hash(sd, i, 92));
        rr = Math.max(0.5, r * (1 + (env.hash(sd, i, 93) - 0.5) * 0.07));
        ctx.moveTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr);
        ctx.arc(x, y, rr, a0, a0 + span);
        any = true;
      }
      if (!any) continue;
      ctx.strokeStyle = rgba(c === 0 ? '205,170,255' : '255,252,255', alpha * RIM_A[c]);
      ctx.lineWidth = w * RIM_W[c];
      ctx.stroke();
    }
  }

  function drawShell(ctx, d, env) {
    var x = num(d.x, 0), y = num(d.y, 0), age = Math.max(0, num(d.age, 0));
    var vx = num(d.vx, 0), vy = num(d.vy, 0), sp = Math.hypot(vx, vy) || 1;
    var ux = vx / sp, uy = vy / sp, a = Math.atan2(uy, ux);
    var len = Math.min(210, sp * 0.24, sp * age + 1);
    var pulse = 0.5 + 0.5 * Math.sin(age * 16 + age * age * 34);   // arming, faster and faster

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    ctx.setLineDash([]);
    tongue(ctx, env, '140,70,255', x, y, a + Math.PI, len * 1.15, 44, 0.7);
    var g = ctx.createLinearGradient(x, y, x - ux * len, y - uy * len);
    g.addColorStop(0, 'rgba(180,110,255,0.85)');
    g.addColorStop(1, 'rgba(120,50,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 13;
    line(ctx, x, y, x - ux * len, y - uy * len);
    ctx.strokeStyle = 'rgba(240,228,255,0.85)'; ctx.lineWidth = 4;
    line(ctx, x, y, x - ux * len * 0.4, y - uy * len * 0.4);
    glow(env, '150,80,255', x, y, 150 + 50 * pulse, 0.55 + 0.35 * pulse);
    glow(env, '240,228,255', x, y, 54, 0.6 + 0.4 * pulse);

    // the casing: a solid slug, lit from the upper left, with a dark rim
    ctx.globalCompositeOperation = 'source-over';
    g = ctx.createRadialGradient(x - 3.5, y - 3.5, 1, x, y, 11);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#d9c8ff');
    g.addColorStop(1, '#6a3fc0');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 10.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(30,10,70,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.stroke();

    // two containment rings tumbling around it
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = rgba('210,170,255', 0.6 + 0.4 * pulse);
    ctx.beginPath();
    var r1 = age * 9, sq = 0.25 + 0.6 * Math.abs(Math.sin(age * 6.5));
    ctx.moveTo(x + Math.cos(r1) * 28, y + Math.sin(r1) * 28);
    ctx.ellipse(x, y, 28, 28 * sq, r1, 0, TAU);
    var r2 = -age * 7 + 1.3, sq2 = 0.25 + 0.6 * Math.abs(Math.cos(age * 5.1));
    ctx.moveTo(x + Math.cos(r2) * 20, y + Math.sin(r2) * 20);
    ctx.ellipse(x, y, 20, 20 * sq2, r2, 0, TAU);
    ctx.stroke();
  }

  function drawWave(ctx, d, env) {
    var x = num(d.x, 0), y = num(d.y, 0), age = Math.max(0, num(d.age, 0));
    var T = num(d.T, 0.6) || 0.6, R = num(d.R, 300) || 300;
    var life = num(d.life, T + 0.45);
    if (age > life) return;
    var tailT = Math.max(0.05, life - T);
    var sd = (Math.floor(Math.abs(x) * 3) % 997) + (Math.floor(Math.abs(y) * 3) % 991) * 7;
    var i, an, g, cs, sn;
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';

    if (age < T) {
      var tOut = Math.min(T_OUT, T * 0.4), tHang = Math.min(T_HANG, T * 0.6);
      var p = c01(age / tOut);                       // out
      var u = c01((age - tHang) / (T - tHang));      // in
      var q = c01((age - tOut) / (T - tOut));        // the pull, hang and in together
      var r;
      if (age < tOut) r = R * (1 - (1 - p) * (1 - p) * (1 - p));
      else if (age < tHang) r = R * (1 + 0.01 * Math.sin(age * 95));
      else r = Math.max(1.5, R * (1 - u * u * u));

      // The space inside the wall goes dark: pressure first, then vacuum.
      ctx.globalCompositeOperation = 'source-over';
      var dk = 0.46 * (age < tOut ? p : 1);
      g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(5,2,14,' + dk.toFixed(3) + ')');
      g.addColorStop(0.8, 'rgba(22,7,50,' + (dk * 0.7).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(40,12,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();

      ctx.globalCompositeOperation = 'lighter';
      var squeeze = u * u;

      if (age < tHang) {
        // Wall with its hard edge leading outward and a body of fire behind it.
        var inner = Math.max(0, r - (0.3 * r + 14));
        g = ctx.createRadialGradient(x, y, inner, x, y, r);
        g.addColorStop(0, 'rgba(110,50,255,0)');
        g.addColorStop(0.55, 'rgba(140,75,255,0.2)');
        g.addColorStop(0.9, 'rgba(196,150,255,0.5)');
        g.addColorStop(1, 'rgba(230,210,255,0.7)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        raggedFront(ctx, env, x, y, r, R, sd, age, 7 + 9 * (1 - p), 1, 0.38, -1);
      } else {
        // Falling in: the hard edge leads inward, a thin skin of fire trails outside.
        var trail = Math.min(R * 0.3, 20 + 0.35 * (R - r));
        g = ctx.createRadialGradient(x, y, r, x, y, r + trail);
        g.addColorStop(0, 'rgba(255,250,255,0)');
        g.addColorStop(0.04, 'rgba(235,215,255,0.6)');
        g.addColorStop(0.25, 'rgba(180,125,255,' + (0.24 + 0.14 * u).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(110,50,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r + trail, 0, TAU); ctx.fill();
        // the place where the wall stood
        ctx.strokeStyle = rgba('160,100,255', 0.3 * (1 - u));
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
        raggedFront(ctx, env, x, y, r, R * (0.45 + 0.55 * r / R), sd, age, 7 + 12 * squeeze, 1, 0.2, 1);
      }

      if (age < tOut) {
        // Detonation core and heavy fragments riding the front.
        glow(env, '255,250,255', x, y, R * 1.15 * (1 - 0.6 * p), 1.2 * (1 - p));
        glow(env, '150,80,255', x, y, R * 1.9, 0.6 * (1 - p));
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (i = 0; i < 26; i++) {
          an = env.hash(sd, i, 51) * TAU;
          var fr = 0.74 + 0.24 * env.hash(sd, i, 52);
          var fl = 0.12 + 0.14 * env.hash(sd, i, 53) * (1 - 0.5 * p);
          cs = Math.cos(an); sn = Math.sin(an);
          ctx.moveTo(x + cs * r * fr, y + sn * r * fr);
          ctx.lineTo(x + cs * r * (fr - fl), y + sn * r * (fr - fl));
        }
        ctx.strokeStyle = rgba('170,110,255', 0.7 * (1 - 0.5 * p));
        ctx.lineWidth = 6.5;
        ctx.stroke();
        ctx.strokeStyle = rgba('245,235,255', 0.9 * (1 - 0.5 * p));
        ctx.lineWidth = 2.8;
        ctx.stroke();
      } else {
        // The pull: thick streaks spiral inward, stretching as they speed up.
        var q2 = Math.pow(q, 2.4), lim = r * 0.95;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (i = 0; i < 28; i++) {
          var f = 0.22 + 0.76 * env.hash(sd, i, 61);
          var pos = Math.min(lim, f * R * (1 - q2));
          var sl = Math.min(lim - pos, 14 + 130 * q * f);
          if (sl < 2) sl = 2;
          an = env.hash(sd, i, 62) * TAU + 0.9 * q * q / (0.35 + f);
          var an2 = an - 0.10 * q * (sl / 60);     // slight curl along the streak
          ctx.moveTo(x + Math.cos(an) * pos, y + Math.sin(an) * pos);
          ctx.lineTo(x + Math.cos(an2) * (pos + sl), y + Math.sin(an2) * (pos + sl));
        }
        ctx.strokeStyle = rgba('160,100,255', 0.45 + 0.4 * q);
        ctx.lineWidth = 5 + 3 * q;
        ctx.stroke();
        ctx.strokeStyle = rgba('240,228,255', 0.55 + 0.45 * q);
        ctx.lineWidth = 2 + 1.5 * q;
        ctx.stroke();
        // Something is gathering at the centre.
        glow(env, '140,70,255', x, y, 60 + 160 * q, 0.3 + 0.6 * q);
        glow(env, '250,240,255', x, y, 12 + 50 * u * u * u, 0.2 + 0.8 * u * u);
      }
      return;
    }

    // ---- Beat 4: the hammer ----
    var dd = age - T, k = c01(dd / tailT);
    var flash = dd < 0.025 ? 1 : Math.exp(-(dd - 0.025) * 13);
    var out = 1 - Math.pow(1 - k, 4);
    var r2 = R * 1.3 * out;

    // afterimage: a bruise where it happened
    ctx.globalCompositeOperation = 'source-over';
    var br = R * 0.5 * (1 - 0.5 * k);
    g = ctx.createRadialGradient(x, y, 0, x, y, br);
    g.addColorStop(0, 'rgba(6,2,16,' + (0.5 * (1 - k)).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(30,10,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, br, 0, TAU); ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    glow(env, '150,80,255', x, y, R * 2.5, 0.85 * (1 - k) * (1 - k) + 0.15 * flash);
    glow(env, '255,250,255', x, y, R * 2.7 * (0.5 + 0.5 * flash), flash * 1.3);
    glow(env, '255,255,255', x, y, R * 1.3, flash * 1.3);
    barGlow(ctx, env, '225,200,255', x, y, 0, R * 4.2 * Math.pow(flash, 0.35), 40, flash);

    // solid white heart
    var hr = R * (0.2 + 0.14 * out) * (0.4 + 0.6 * flash);
    g = ctx.createRadialGradient(x, y, 0, x, y, hr);
    g.addColorStop(0, rgba('255,255,255', flash * 1.2));
    g.addColorStop(0.55, rgba('255,250,255', flash));
    g.addColorStop(1, rgba('170,100,255', 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, hr, 0, TAU); ctx.fill();

    // rays: tapered spikes thrown from the heart
    if (flash > 0.03) {
      var reach = Math.min(1, dd / 0.035 + 0.35);
      ctx.fillStyle = rgba('245,235,255', Math.pow(flash, 0.7) * 0.9);
      ctx.beginPath();
      for (i = 0; i < 14; i++) {
        an = (i + env.hash(sd, i, 71)) / 14 * TAU;
        var rl = R * (0.45 + 0.85 * env.hash(sd, i, 72)) * reach;
        var hw = 0.05 + 0.05 * env.hash(sd, i, 73), b0 = R * 0.07;
        ctx.moveTo(x + Math.cos(an - hw) * b0, y + Math.sin(an - hw) * b0);
        ctx.lineTo(x + Math.cos(an) * rl, y + Math.sin(an) * rl);
        ctx.lineTo(x + Math.cos(an + hw) * b0, y + Math.sin(an + hw) * b0);
        ctx.closePath();
      }
      ctx.fill();
    }

    // the second front: broken, faster, further
    if (r2 > 2 && k < 0.98) {
      var fa = (1 - k) * (1 - k);
      g = ctx.createRadialGradient(x, y, r2 * 0.7, x, y, r2);
      g.addColorStop(0, 'rgba(120,60,255,0)');
      g.addColorStop(0.85, rgba('190,140,255', 0.4 * fa));
      g.addColorStop(1, rgba('235,215,255', 0.6 * fa));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r2, 0, TAU); ctx.fill();
      raggedFront(ctx, env, x, y, r2, R * (0.5 + 0.5 * (1 - k)), sd + 13, age, 2 + 12 * (1 - k), fa, 0.4 * fa, -1);
    }

    // embers thrown out, slowing and going violet
    ctx.lineCap = 'round';
    ctx.beginPath();
    var e = (1 - Math.exp(-4.5 * dd)) / 4.5, ve = Math.exp(-4.5 * dd);
    for (i = 0; i < 32; i++) {
      an = env.hash(sd, i, 81) * TAU;
      var sp = 320 + 1100 * env.hash(sd, i, 82);
      var ds = R * 0.05 + sp * e * (R / 300), sl2 = sp * ve * 0.05 + 3;
      cs = Math.cos(an); sn = Math.sin(an);
      ctx.moveTo(x + cs * ds, y + sn * ds);
      ctx.lineTo(x + cs * (ds - sl2), y + sn * (ds - sl2));
    }
    ctx.strokeStyle = rgba('150,80,255', 0.7 * (1 - k));
    ctx.lineWidth = 6.5 * (1 - 0.3 * k);
    ctx.stroke();
    ctx.strokeStyle = rgba('245,235,255', 1 - k * k);
    ctx.lineWidth = 2.8 * (1 - 0.3 * k);
    ctx.stroke();
  }

  function drawBlast(ctx, d, env) {
    if (d.kind === 'shell') drawShell(ctx, d, env);
    else if (d.kind === 'wave') drawWave(ctx, d, env);
  }

  // ------------------------------------------------------------------
  THRUST_LOOKS.add('laser', {
    id: ID, name: 'Cutting Torch',
    text: 'A steady amber bar with a white core, and at the cut a flaring welding arc that blows a plume and a shower of cooling sparks back at you and leaves a glowing scar.',
    draw: safe(drawLaser)
  });
  THRUST_LOOKS.add('lance', {
    id: ID, name: 'Rail Spike',
    text: 'A fat white and magenta bar that holds, then tears into a fraying wake, throwing off shock discs and blowing fire and spall out the far side of everything it went through.',
    draw: safe(drawLance)
  });
  THRUST_LOOKS.add('scatter', {
    id: ID, name: 'Brake Flash',
    text: 'Ragged tongues of white and yellow muzzle flame with side jets, burning tracer slugs that cool to orange, and hot splashes of sparks where they strike.',
    draw: safe(drawScatter)
  });
  THRUST_LOOKS.add('blast', {
    id: ID, name: 'Vacuum Hammer',
    text: 'A broken, boiling white and violet wall slams out and stands over a darkened interior, then spirals in on itself and strikes the centre with a white heart, rays and a second faster front.',
    draw: safe(drawBlast)
  });
})();
