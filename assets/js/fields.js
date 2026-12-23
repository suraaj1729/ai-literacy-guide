/* The One Guide — interactive hero backgrounds ("fields").
   Each hero gets a small, live diagram of an idea from the course, drawn on one canvas:
     attention  the cursor is a query; tokens light up by softmax weight (transformers, LLMs)
     flow       ink streamlines that swirl around the cursor (deep learning, data)
     lattice    a loss landscape; a ball runs gradient descent toward the cursor (ML foundations)
     graph      nodes gossip messages; the node nearest the cursor broadcasts (systems, agents)
   Only heroes are animated, never the reading column. The field pauses off screen and in hidden
   tabs, and draws a single still frame when the reader prefers reduced motion.
   Choose with <body data-field="...">, or ?field=... in the URL for previews. */
(function () {
  "use strict";
  if (!window.OG || !window.requestAnimationFrame) return;
  var REDUCE = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;

  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function css(name, el) { return getComputedStyle(el || document.body).getPropertyValue(name).trim(); }
  function colors() {
    var light = document.documentElement.getAttribute("data-theme") === "light";
    var rgb = (light && (css("--phase-vivid-rgb") || css("--phase-ink-rgb"))) || css("--phase-rgb") || "233,187,82";
    return { light: light, ink: light ? "27,25,21" : "239,235,226", acc: rgb, mono: css("--font-mono") || "monospace" };
  }

  /* ---------- motifs: each returns { step(t, dt), draw(ctx, t) } ---------- */
  var MOTIFS = {
    attention: function (S) {
      var R = rng(S.seed), toks = [], N = Math.round(Math.min(90, Math.max(36, S.w * S.h / 15000)));
      for (var i = 0; i < N; i++) toks.push({ x0: R() * S.w, y0: R() * S.h, a: 6 + R() * 18, f1: .12 + R() * .25, f2: .1 + R() * .22, p1: R() * TAU, p2: R() * TAU, w: 0, x: 0, y: 0 });
      return {
        draw: function (ctx, t) {
          var C = S.c, q = S.q, sig = Math.min(S.w, S.h) * .16, i, mx = -1e9, sum = 0;
          toks.forEach(function (k) { k.x = k.x0 + Math.sin(t * k.f1 + k.p1) * k.a; k.y = k.y0 + Math.cos(t * k.f2 + k.p2) * k.a; var dx = k.x - q.x, dy = k.y - q.y; k.s = -(dx * dx + dy * dy) / (2 * sig * sig); if (k.s > mx) mx = k.s; });
          toks.forEach(function (k) { k.w = Math.exp(k.s - mx); sum += k.w; });
          toks.forEach(function (k) { k.w /= sum; });
          // faint constellation between close neighbours
          ctx.lineWidth = 1;
          for (i = 0; i < N; i++) for (var j = i + 1; j < N; j++) {
            var a = toks[i], b = toks[j], d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 120) { ctx.strokeStyle = "rgba(" + C.ink + "," + (.07 * (1 - d / 120)).toFixed(3) + ")"; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
          }
          // attention lines from the query, weighted by softmax
          var ranked = toks.slice().sort(function (a, b) { return b.w - a.w; });
          ranked.forEach(function (k, r) {
            if (k.w < .006) return;
            ctx.strokeStyle = "rgba(" + C.acc + "," + Math.min(.85, k.w * 4).toFixed(3) + ")"; ctx.lineWidth = .6 + k.w * 6;
            ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(k.x, k.y); ctx.stroke();
          });
          toks.forEach(function (k) {
            var r = 1.6 + Math.sqrt(k.w) * 9;
            ctx.fillStyle = k.w > .01 ? "rgba(" + C.acc + "," + Math.min(1, .35 + k.w * 4).toFixed(3) + ")" : "rgba(" + C.ink + ",.28)";
            ctx.beginPath(); ctx.arc(k.x, k.y, r, 0, TAU); ctx.fill();
          });
          ctx.font = "500 10.5px " + C.mono; ctx.fillStyle = "rgba(" + C.ink + ",.55)";
          for (i = 0; i < 3; i++) { var k = ranked[i]; ctx.fillText(k.w.toFixed(2), k.x + 8 + Math.sqrt(k.w) * 9, k.y - 6); }
          // the query
          ctx.strokeStyle = "rgba(" + C.ink + ",.75)"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(q.x, q.y, 9, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(q.x - 15, q.y); ctx.lineTo(q.x - 5, q.y); ctx.moveTo(q.x + 5, q.y); ctx.lineTo(q.x + 15, q.y); ctx.moveTo(q.x, q.y - 15); ctx.lineTo(q.x, q.y - 5); ctx.moveTo(q.x, q.y + 5); ctx.lineTo(q.x, q.y + 15); ctx.stroke();
          ctx.fillStyle = "rgba(" + C.ink + ",.6)"; ctx.fillText("query", q.x + 14, q.y + 22);
        }
      };
    },

    flow: function (S) {
      var R = rng(S.seed), P = [], M = Math.round(Math.min(520, S.w * S.h / 2400));
      function seedP(p) { p.x = R() * S.w; p.y = R() * S.h; p.life = 60 + R() * 160; p.px = p.x; p.py = p.y; return p; }
      for (var i = 0; i < M; i++) P.push(seedP({}));
      function angle(x, y, t) {
        var a = Math.sin(x * .0042 + t * .12) * 1.4 + Math.cos(y * .0051 - t * .09) * 1.4 + Math.sin((x + y) * .0021 + t * .05);
        var dx = x - S.q.x, dy = y - S.q.y, d2 = dx * dx + dy * dy, r = Math.min(S.w, S.h) * .22;
        var swirl = Math.exp(-d2 / (2 * r * r)) * 2.2;                 // a vortex around the cursor
        return a * (1 - Math.min(1, swirl * .45)) + (Math.atan2(dy, dx) + Math.PI / 2) * Math.min(1, swirl * .45);
      }
      return {
        trails: true,
        draw: function (ctx, t) {
          var C = S.c; ctx.lineWidth = 1.1; ctx.lineCap = "round";
          P.forEach(function (p, i) {
            var a = angle(p.x, p.y, t), sp = 1.3;
            p.px = p.x; p.py = p.y; p.x += Math.cos(a) * sp; p.y += Math.sin(a) * sp; p.life--;
            var hot = Math.hypot(p.x - S.q.x, p.y - S.q.y) < Math.min(S.w, S.h) * .25;
            ctx.strokeStyle = hot ? "rgba(" + C.acc + ",.5)" : "rgba(" + C.ink + "," + (i % 3 ? .09 : .16) + ")";
            ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
            if (p.life < 0 || p.x < -5 || p.y < -5 || p.x > S.w + 5 || p.y > S.h + 5) seedP(p);
          });
        }
      };
    },

    lattice: function (S) {
      var R = rng(S.seed), G = 30, hills = [], ball = null, trail = [], wide = S.w > 900;
      // A real loss surface: a broad bowl (the convex part) with bumps (local minima) on top. The bowl sits in
      // the empty right side of the hero on wide screens, so the ball always settles where it can be seen.
      var bx = wide ? .62 : 0, cx = S.w * (wide ? .8 : .5), cy = S.h * (wide ? .36 : .3), bowl = S.w * (wide ? .22 : .5);
      for (var i = 0; i < 5; i++) hills.push({ x: S.w * (bx + R() * (1 - bx)), y: R() * S.h * .8, s: 60 + R() * 120, a: (R() < .5 ? -1 : 1) * (.4 + R() * .7) });
      function h(x, y, t) {
        var bxd = (x - cx) / bowl, byd = (y - cy) / bowl, v = .9 * (bxd * bxd + byd * byd) - 1.2;
        hills.forEach(function (k, i) { var dx = x - k.x - Math.sin(t * .1 + i) * 30, dy = y - k.y; v += k.a * Math.exp(-(dx * dx + dy * dy) / (2 * k.s * k.s)); });
        var qx = x - S.q.x, qy = y - S.q.y, r = Math.min(S.w, S.h) * .18;
        return v - 1.6 * Math.exp(-(qx * qx + qy * qy) / (2 * r * r));     // the cursor digs a minimum
      }
      function reset() { var a = R() * TAU; ball = { x: cx + Math.cos(a) * bowl * .9, y: cy + Math.sin(a) * bowl * .7 }; trail = []; }
      reset();
      return {
        draw: function (ctx, t) {
          var C = S.c, x, y;
          // on wide screens the grid fades out before the text column
          for (y = G / 2; y < S.h; y += G) for (x = G / 2; x < S.w; x += G) {
            var fx = wide ? Math.max(0, Math.min(1, (x / S.w - .6) / .22)) : 1; if (!fx) continue;
            var v = h(x, y, t), lift = v * 7, al = (.06 + Math.min(.26, Math.abs(v) * .16)) * fx;
            ctx.fillStyle = v < -1.5 ? "rgba(" + C.acc + "," + (al + .1 * fx).toFixed(3) + ")" : "rgba(" + C.ink + "," + al.toFixed(3) + ")";
            ctx.beginPath(); ctx.arc(x, y - lift, .9 + Math.max(0, -v) * 1.5, 0, TAU); ctx.fill();
          }
          // gradient descent: step against the numerical gradient
          for (var k = 0; k < 2; k++) {
            var e = 2, gx = (h(ball.x + e, ball.y, t) - h(ball.x - e, ball.y, t)) / (2 * e), gy = (h(ball.x, ball.y + e, t) - h(ball.x, ball.y - e, t)) / (2 * e);
            var lr = 900, sx = -gx * lr, sy = -gy * lr, n = Math.hypot(sx, sy); if (n > 3) { sx *= 3 / n; sy *= 3 / n; }
            ball.x = Math.max(wide ? S.w * .6 : 12, Math.min(S.w - 12, ball.x + sx)); ball.y = Math.max(12, Math.min(S.h * .85, ball.y + sy)); trail.push([ball.x, ball.y]); if (trail.length > 140) trail.shift();
            if (n < .02 && !REDUCE && R() < .004) reset();
          }
          ctx.strokeStyle = "rgba(" + C.acc + ",.75)"; ctx.lineWidth = 1.5; ctx.beginPath();
          trail.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke();
          ctx.fillStyle = "rgb(" + C.acc + ")"; ctx.beginPath(); ctx.arc(ball.x, ball.y, 5, 0, TAU); ctx.fill();
          ctx.font = "500 10.5px " + C.mono; ctx.fillStyle = "rgba(" + C.ink + ",.55)";
          ctx.fillText("loss " + Math.max(.01, h(ball.x, ball.y, t) + 3.2).toFixed(2), ball.x + 10, ball.y - 8);
        }
      };
    },

    graph: function (S) {
      var R = rng(S.seed), nodes = [], edges = [], packets = [], N = Math.round(Math.min(34, Math.max(16, S.w * S.h / 30000))), last = 0;
      for (var i = 0; i < N; i++) nodes.push({ x: 40 + R() * (S.w - 80), y: 30 + R() * (S.h - 60), p: R() * TAU, glow: 0 });
      nodes.forEach(function (a, i) {
        nodes.map(function (b, j) { return { j: j, d: Math.hypot(a.x - b.x, a.y - b.y) }; }).filter(function (o) { return o.j !== i; })
          .sort(function (u, v) { return u.d - v.d; }).slice(0, 3).forEach(function (o) {
            if (!edges.some(function (e) { return (e[0] === i && e[1] === o.j) || (e[0] === o.j && e[1] === i); })) edges.push([i, o.j]);
          });
      });
      function send(from) { edges.forEach(function (e) { if (e[0] === from || e[1] === from) packets.push({ a: from, b: e[0] === from ? e[1] : e[0], u: 0, sp: .012 + R() * .01 }); }); nodes[from].glow = 1; }
      return {
        draw: function (ctx, t) {
          var C = S.c, near = 0, nd = 1e9;
          nodes.forEach(function (n, i) { n.dx = n.x + Math.sin(t * .3 + n.p) * 4; n.dy = n.y + Math.cos(t * .25 + n.p) * 4; var d = Math.hypot(n.dx - S.q.x, n.dy - S.q.y); if (d < nd) { nd = d; near = i; } });
          if (t - last > (S.pointer ? .9 : 1.6)) { send(S.pointer ? near : Math.floor(R() * N)); last = t; }
          ctx.lineWidth = 1; ctx.strokeStyle = "rgba(" + C.ink + ",.14)";
          edges.forEach(function (e) { var a = nodes[e[0]], b = nodes[e[1]]; ctx.beginPath(); ctx.moveTo(a.dx, a.dy); ctx.lineTo(b.dx, b.dy); ctx.stroke(); });
          packets = packets.filter(function (p) {
            p.u += p.sp; var a = nodes[p.a], b = nodes[p.b];
            if (p.u >= 1) { b.glow = Math.max(b.glow, .7); if (R() < .35 && packets.length < 80) send(p.b); return false; }
            var x = a.dx + (b.dx - a.dx) * p.u, y = a.dy + (b.dy - a.dy) * p.u;
            ctx.fillStyle = "rgb(" + C.acc + ")"; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
            return true;
          });
          nodes.forEach(function (n, i) {
            n.glow *= .965;
            ctx.fillStyle = "rgba(" + C.acc + "," + (n.glow * .25).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(n.dx, n.dy, 6 + n.glow * 14, 0, TAU); ctx.fill();
            ctx.strokeStyle = n.glow > .2 ? "rgb(" + C.acc + ")" : "rgba(" + C.ink + ",.45)"; ctx.lineWidth = 1.3;
            ctx.fillStyle = C.light ? "#f5f2ea" : "#0c0c0e";
            ctx.beginPath(); ctx.rect(n.dx - 4.5, n.dy - 4.5, 9, 9); ctx.fill(); ctx.stroke();
          });
          if (S.pointer) { ctx.font = "500 10.5px " + C.mono; ctx.fillStyle = "rgba(" + C.ink + ",.55)"; ctx.fillText("node-" + near, nodes[near].dx + 10, nodes[near].dy - 10); }
        }
      };
    }
  };

  /* ---------- the host: canvas, sizing, pointer, loop ---------- */
  function mount(host, mode, seed) {
    var make = MOTIFS[mode]; if (!make) return;
    var cv = document.createElement("canvas"); cv.className = "og-field og-field-" + mode; cv.setAttribute("aria-hidden", "true");
    host.classList.add("has-field"); host.insertBefore(cv, host.firstChild);
    var ctx = cv.getContext("2d"), S = { w: 0, h: 0, seed: seed, c: colors(), q: { x: 0, y: 0 }, tq: { x: 0, y: 0 }, pointer: false }, M, t = 0, lastT = 0, on = true, raf = 0;
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!r.width || !r.height) return false;
      S.w = r.width; S.h = r.height; cv.width = Math.round(S.w * dpr); cv.height = Math.round(S.h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S.q.x = S.tq.x = S.w * .72; S.q.y = S.tq.y = S.h * .42; M = make(S); return true;
    }
    function frame(now) {
      raf = 0; if (!on) return;
      var dt = Math.min(.05, (now - (lastT || now)) / 1000); lastT = now; t += dt;
      if (!S.pointer) { S.tq.x = S.w * (.62 + .2 * Math.sin(t * .23)); S.tq.y = S.h * (.45 + .25 * Math.sin(t * .31 + 1)); }
      S.q.x += (S.tq.x - S.q.x) * .08; S.q.y += (S.tq.y - S.q.y) * .08;
      if (M.trails) { ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = "rgba(0,0,0,.07)"; ctx.fillRect(0, 0, S.w, S.h); ctx.globalCompositeOperation = "source-over"; }
      else ctx.clearRect(0, 0, S.w, S.h);
      M.draw(ctx, t);
      if (!REDUCE) raf = requestAnimationFrame(frame);
    }
    function still() { if (M.trails) for (var i = 0; i < 90; i++) { t += 1 / 60; M.draw(ctx, t); } else { ctx.clearRect(0, 0, S.w, S.h); M.draw(ctx, t); } }
    function start() { if (!raf && on && !REDUCE) { lastT = 0; raf = requestAnimationFrame(frame); } }
    if (!size()) return;
    if (REDUCE) still(); else start();

    host.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = cv.getBoundingClientRect(); S.tq.x = e.clientX - r.left; S.tq.y = e.clientY - r.top; S.pointer = true;
    });
    host.addEventListener("pointerleave", function () { S.pointer = false; });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting && !document.hidden; if (on) start(); }).observe(host);
    document.addEventListener("visibilitychange", function () { on = !document.hidden; if (on) start(); });
    window.addEventListener("og:theme", function () { setTimeout(function () { S.c = colors(); ctx.clearRect(0, 0, S.w, S.h); if (REDUCE) still(); }, 40); });
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (size() && REDUCE) still(); }, 150); });
  }

  // Which motif each chapter gets, by phase id (see PHASES in core.js).
  //   Book I (0-2) learns from data: a loss landscape.     Book II (3-4) builds networks: signal flow.
  //   Book III (5-6) is the transformer: attention.        Books IV-V (7-13, capstones 17): systems, so a graph.
  //   Electives (14-16, 18-21): flow.                      Library guides (22-36): distributed systems, so a graph;
  //   the Spring AI guide (37-41) is about LLM applications, so attention.
  function motifFor(id) {
    if (id <= 2) return "lattice";
    if (id <= 4) return "flow";
    if (id <= 6) return "attention";
    if (id >= 37 && id <= 41) return "attention";               // Spring AI guide: LLM applications
    if (id >= 42 && id <= 46) return "flow";                    // Observability guide: streams of telemetry
    if (id >= 47 && id <= 51) return "flow";                    // Equity Research guide: flows of money
    if (id >= 52 && id <= 56) return "lattice";                 // Fixed Income guide: a landscape of rates
    if (id >= 57 && id <= 61) return "graph";                   // Portfolio Management guide: a web of assets
    if (id >= 62 && id <= 66) return "flow";                    // Research Engineering guide: data moving through a pipeline
    if (id <= 13 || id === 17 || id >= 22) return "graph";
    return "flow";
  }

  OG.onReady(function () {
    var p = OG.PHASE && OG.PHASE();
    var q = /[?&]field=([a-z]+)/.exec(location.search), mode = (q && q[1]) || document.body.getAttribute("data-field") || (p ? motifFor(p.id) : null);
    if (!mode || mode === "none") return;
    var host = document.querySelector(".phase-hero, .hero"); if (!host) return;
    mount(host, mode, 7 + (p ? p.id * 131 : 0));
  });
})();
