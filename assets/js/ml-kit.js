/* ==========================================================================
   THE ONE GUIDE — ml-kit.js
   Shared toolkit for interactive ML demos (Phases 1+):
   plotting, UI controls, seeded randomness, datasets, small linear algebra.
   ========================================================================== */
(function () {
  "use strict";

  var MK = {};

  /* ---------------- styles shared by ML demos ---------------- */
  MK.css = function (rules) { var s = document.createElement("style"); s.textContent = rules.join ? rules.join("\n") : rules; document.head.appendChild(s); };
  MK.css([
    ".big-num{font:800 40px/1 var(--font-display);background:var(--grad-phase);-webkit-background-clip:text;background-clip:text;color:transparent}",
    ".mk-legend{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:var(--text-2);margin-top:10px}",
    ".mk-legend i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px}",
    ".mk-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}",
    ".mk-row .chips{flex:1}",
    ".cm{display:grid;grid-template-columns:auto 1fr 1fr;gap:6px;font-family:var(--font-mono);font-size:13px}",
    ".cm div{padding:12px 8px;border-radius:10px;text-align:center;background:var(--solid);border:1px solid var(--border)}",
    ".cm .h{background:transparent;border:0;color:var(--muted);font-size:11px;letter-spacing:.06em;text-transform:uppercase;padding:6px}",
    ".cm .tp{border-color:var(--green);background:color-mix(in srgb,var(--green) 14%,var(--solid))}",
    ".cm .tn{border-color:var(--cyan);background:color-mix(in srgb,var(--cyan) 12%,var(--solid))}",
    ".cm .fp{border-color:var(--amber);background:color-mix(in srgb,var(--amber) 14%,var(--solid))}",
    ".cm .fn{border-color:var(--red);background:color-mix(in srgb,var(--red) 14%,var(--solid))}",
    ".cm b{display:block;font-size:22px;color:var(--text)}",
    ".cm small{color:var(--muted);font-size:10.5px}",
    ".coef-bars{display:flex;align-items:center;gap:3px;height:120px;padding:8px;border-radius:12px;background:var(--solid);border:1px solid var(--border);position:relative}",
    ".coef-bars::after{content:'';position:absolute;left:8px;right:8px;top:50%;height:1px;background:var(--border-strong)}",
    ".coef-bars span{flex:1;position:relative;height:100%}",
    ".coef-bars span i{position:absolute;left:10%;right:10%;border-radius:3px;background:var(--phase);transition:all .25s}",
    ".tree-box{font:500 12.5px/1.5 var(--font-mono);padding:14px;border-radius:12px;background:var(--code-bg);color:var(--code-text);overflow:auto;max-height:340px;white-space:pre;border:1px solid var(--border)}",
    ".tree-box .k{color:var(--tok-kw)}.tree-box .n{color:var(--tok-num)}.tree-box .l{color:var(--tok-str)}",
    ".game-cards{display:grid;gap:10px}",
    ".game-card{padding:14px 16px;border-radius:12px;background:var(--solid);border:1px solid var(--border);display:grid;gap:10px}",
    ".game-card.ok{border-color:var(--green)}.game-card.no{border-color:var(--red)}",
    ".game-card p{margin:0;color:var(--text);font-size:15px}",
    ".game-card .why{font-size:13.5px;color:var(--text-2)}",
    ".net-svg{width:100%;height:auto;display:block}",
    ".px-grid{display:inline-grid;gap:1px;background:var(--border);padding:1px;border-radius:6px;user-select:none;touch-action:none}",
    ".px-grid span{width:var(--px,22px);height:var(--px,22px);display:grid;place-items:center;font:600 9px/1 var(--font-mono);transition:outline .1s}",
    ".px-grid span.hl{outline:2px solid var(--phase);outline-offset:-2px;z-index:1}",
    ".px-grid span.hl2{outline:2px solid var(--violet);outline-offset:-2px;z-index:1}"
  ]);

  /* ---------------- formatting ---------------- */
  MK.f = function (v, d) { return OG.fmt(v, d == null ? 2 : d); };
  MK.pct = function (v, d) { return (v * 100).toFixed(d == null ? 1 : d) + "%"; };

  /* ---------------- seeded randomness ---------------- */
  /* mulberry32: a 32-bit state mapped exactly onto [0, 1). (An earlier version
     used xorshift32 with `% 1e9`, which made values below 0.295 about 17% too likely.) */
  MK.rng = function (seed) {
    var t = seed >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0; var x = t;
      x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  };
  MK.randn = function (r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  MK.shuffle = function (arr, r) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };

  /* ---------------- datasets (2-D, roughly in [-1, 1]) ---------------- */
  MK.data = {
    blobs: function (n, k, spread, seed) {
      var r = MK.rng(seed || 7), out = [], C = [[-0.5, 0.45], [0.5, -0.4], [0.45, 0.55], [-0.5, -0.5], [0, 0]];
      for (var i = 0; i < n; i++) { var c = i % k; out.push({ x: C[c][0] + MK.randn(r) * spread, y: C[c][1] + MK.randn(r) * spread, c: c }); }
      return out;
    },
    moons: function (n, noise, seed) {
      var r = MK.rng(seed || 3), out = [];
      for (var i = 0; i < n; i++) {
        var c = i % 2, t = Math.PI * r();
        var x = c ? 1 - Math.cos(t) : Math.cos(t), y = c ? 0.5 - Math.sin(t) : Math.sin(t);
        out.push({ x: (x - 0.5) * 0.85 + MK.randn(r) * noise, y: (y - 0.25) * 0.85 + MK.randn(r) * noise, c: c });
      }
      return out;
    },
    circles: function (n, noise, seed) {
      var r = MK.rng(seed || 5), out = [];
      for (var i = 0; i < n; i++) { var c = i % 2, a = 2 * Math.PI * r(), rad = c ? 0.8 : 0.32; out.push({ x: Math.cos(a) * rad + MK.randn(r) * noise, y: Math.sin(a) * rad + MK.randn(r) * noise, c: c }); }
      return out;
    },
    xor: function (n, noise, seed) {
      var r = MK.rng(seed || 9), out = [];
      for (var i = 0; i < n; i++) { var x = r() * 1.8 - 0.9, y = r() * 1.8 - 0.9; if (Math.abs(x) < 0.08 || Math.abs(y) < 0.08) { i--; continue; } out.push({ x: x + MK.randn(r) * noise, y: y + MK.randn(r) * noise, c: (x * y > 0) ? 0 : 1 }); }
      return out;
    },
    spiral: function (n, noise, seed) {
      var r = MK.rng(seed || 11), out = [];
      for (var i = 0; i < n; i++) { var c = i % 2, t = (i / n) * 1.0 * 3.2 + 0.3, rad = t / 3.6; var a = t * 2.1 + c * Math.PI; out.push({ x: Math.cos(a) * rad + MK.randn(r) * noise, y: Math.sin(a) * rad + MK.randn(r) * noise, c: c }); }
      return out;
    },
    linear: function (n, noise, seed) {
      var r = MK.rng(seed || 13), out = [];
      for (var i = 0; i < n; i++) { var x = r() * 1.8 - 0.9, y = r() * 1.8 - 0.9, c = (y > 0.6 * x + 0.05) ? 1 : 0; out.push({ x: x + MK.randn(r) * noise, y: y + MK.randn(r) * noise, c: c }); }
      return out;
    }
  };

  /* ---------------- plotting ---------------- */
  MK.mapper = function (w, h, x0, x1, y0, y1, pad) {
    pad = pad || 0;
    var sx = (w - 2 * pad) / (x1 - x0), sy = (h - 2 * pad) / (y1 - y0);
    return {
      X: function (x) { return pad + (x - x0) * sx; }, Y: function (y) { return h - pad - (y - y0) * sy; },
      ix: function (px) { return x0 + (px - pad) / sx; }, iy: function (py) { return y0 + (h - pad - py) / sy; },
      x0: x0, x1: x1, y0: y0, y1: y1, sx: sx, sy: sy, w: w, h: h
    };
  };
  /* square-unit mapper centered on a y-range */
  MK.squareMapper = function (w, h, yr, cx) { var unit = h / (2 * yr), half = w / 2 / unit; cx = cx || 0; return MK.mapper(w, h, cx - half, cx + half, -yr, yr); };
  MK.grid = function (ctx, P, step, pal, labelStep) {
    var w = P.w, h = P.h, x, y;
    ctx.lineWidth = 1; ctx.strokeStyle = pal.grid;
    for (x = Math.ceil(P.x0 / step) * step; x <= P.x1; x += step) { ctx.beginPath(); ctx.moveTo(Math.round(P.X(x)) + .5, 0); ctx.lineTo(Math.round(P.X(x)) + .5, h); ctx.stroke(); }
    for (y = Math.ceil(P.y0 / step) * step; y <= P.y1; y += step) { ctx.beginPath(); ctx.moveTo(0, Math.round(P.Y(y)) + .5); ctx.lineTo(w, Math.round(P.Y(y)) + .5); ctx.stroke(); }
    ctx.strokeStyle = pal.gridStrong; ctx.lineWidth = 1.4;
    if (P.y0 <= 0 && P.y1 >= 0) { ctx.beginPath(); ctx.moveTo(0, P.Y(0)); ctx.lineTo(w, P.Y(0)); ctx.stroke(); }
    if (P.x0 <= 0 && P.x1 >= 0) { ctx.beginPath(); ctx.moveTo(P.X(0), 0); ctx.lineTo(P.X(0), h); ctx.stroke(); }
    if (labelStep) {
      ctx.fillStyle = pal.muted; ctx.font = "11px " + pal.mono; ctx.textAlign = "center"; ctx.textBaseline = "top";
      var ly = OG.clamp(P.Y(0) + 4, 2, h - 14);
      for (x = Math.ceil(P.x0 / labelStep) * labelStep; x <= P.x1 + 1e-9; x += labelStep) if (Math.abs(x) > 1e-9) ctx.fillText(+x.toFixed(2), P.X(x), ly);
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      var lx = OG.clamp(P.X(0) - 5, 26, w - 4);
      for (y = Math.ceil(P.y0 / labelStep) * labelStep; y <= P.y1 + 1e-9; y += labelStep) if (Math.abs(y) > 1e-9) ctx.fillText(+y.toFixed(2), lx, P.Y(y));
    }
  };
  MK.curve = function (ctx, P, f, color, width, dash, xa, xb) {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width || 2.5; ctx.setLineDash(dash || []); ctx.lineJoin = "round";
    var first = true, a = xa == null ? P.x0 : xa, b = xb == null ? P.x1 : xb, n = 400;
    for (var i = 0; i <= n; i++) {
      var x = a + (b - a) * i / n, y = f(x);
      if (!isFinite(y)) { first = true; continue; }
      var py = P.Y(y); if (py < -3000 || py > 5000) { first = true; continue; }
      if (first) { ctx.moveTo(P.X(x), py); first = false; } else ctx.lineTo(P.X(x), py);
    }
    ctx.stroke(); ctx.setLineDash([]);
  };
  MK.dot = function (ctx, x, y, r, fill, stroke, glow) {
    ctx.save(); if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 14; }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  };
  MK.text = function (ctx, txt, x, y, color, pal, align, weight, size, base) {
    size = size || 12.5; align = align || "left";
    ctx.font = (weight || 600) + " " + size + "px " + pal.mono;
    // Shrink a label that would run off the canvas (long hints on narrow labs, wider fonts on some systems).
    var W = ctx.canvas.width / (ctx.getTransform ? ctx.getTransform().a || 1 : 1), m = ctx.measureText(txt).width;
    var room = align === "center" ? 2 * Math.min(x, W - x) - 8 : align === "right" || align === "end" ? x - 4 : W - x - 4;
    if (m > room && room > 40) ctx.font = (weight || 600) + " " + Math.max(8, size * room / m).toFixed(2) + "px " + pal.mono;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base || "middle"; ctx.fillText(txt, x, y);
  };
  MK.line = function (ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width || 1.5; ctx.setLineDash(dash || []); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  };
  /* class colors (theme-independent RGB for heatmaps) */
  MK.CLS = [[61, 214, 208], [255, 111, 174], [251, 191, 36], [139, 124, 255], [52, 211, 153]];
  MK.cls = function (c, a) { var k = MK.CLS[c % MK.CLS.length]; return "rgba(" + k[0] + "," + k[1] + "," + k[2] + "," + (a == null ? 1 : a) + ")"; };
  /* draw a decision-region heatmap: fn(x, y) -> [classIndex, confidence 0..1] or probability-of-class-1 if numeric */
  MK.heat = function (ctx, P, fn, res, alpha) {
    res = res || 4; alpha = alpha == null ? 0.33 : alpha;
    var W = Math.ceil(P.w / res), H = Math.ceil(P.h / res);
    var off = document.createElement("canvas"); off.width = W; off.height = H;
    var octx = off.getContext("2d"), img = octx.createImageData(W, H), d = img.data;
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var x = P.ix(i * res + res / 2), y = P.iy(j * res + res / 2), v = fn(x, y), col, a;
      if (typeof v === "number") {
        var c0 = MK.CLS[0], c1 = MK.CLS[1], t = v;
        col = [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
        a = alpha * (0.35 + 1.3 * Math.abs(t - 0.5));
      } else { col = MK.CLS[v[0] % MK.CLS.length]; a = alpha * (v[1] == null ? 1 : (0.4 + 0.6 * v[1])); }
      var k = (j * W + i) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = Math.min(255, a * 255);
    }
    octx.putImageData(img, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, W * res, H * res); ctx.restore();
  };
  /* smooth loss-landscape: fn(x,y) -> loss; darker = lower; soft contour lines */
  MK.landscape = function (ctx, P, fn, lo, hi, bands) {
    var res = 2, W = Math.ceil(P.w / res), H = Math.ceil(P.h / res);
    var off = document.createElement("canvas"); off.width = W; off.height = H;
    var o = off.getContext("2d"), img = o.createImageData(W, H), d = img.data;
    var pr = (getComputedStyle(document.body).getPropertyValue("--phase-rgb") || "245,196,81").split(",").map(Number);
    bands = bands || 6;
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var L = Math.log(fn(P.ix(i * res + 1), P.iy(j * res + 1)) + 1e-3), t = OG.clamp((L - lo) / (hi - lo), 0, 1);
      var fr = (t * bands) % 1, line = Math.max(0, 1 - Math.abs(fr - 0.5) / 0.5); line = Math.pow(line, 14) * 0.35;
      var k = (j * W + i) * 4; d[k] = pr[0]; d[k + 1] = pr[1]; d[k + 2] = pr[2]; d[k + 3] = 255 * Math.min(1, 0.06 + t * 0.55 + line);
    }
    o.putImageData(img, 0, 0); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, W * res, H * res); ctx.restore();
  };
  MK.points = function (ctx, P, pts, r, pal) {
    pts.forEach(function (p) { MK.dot(ctx, P.X(p.x), P.Y(p.y), r || 5, MK.cls(p.c), pal ? pal.bg : "#0b0d16"); });
  };

  /* ---------------- UI helpers ---------------- */
  MK.slider = function (id, label, min, max, step, val, fmt) {
    return '<label class="ctrl"><div class="ctrl-row"><span>' + label + '</span><output id="' + id + '-o">' + (fmt ? fmt(+val) : val) + '</output></div><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></label>';
  };
  MK.bind = function (root, id, fmt, cb) {
    var inp = root.querySelector("#" + id), out = root.querySelector("#" + id + "-o");
    inp.addEventListener("input", function () { var v = parseFloat(inp.value); out.textContent = fmt ? fmt(v) : v; cb(v); });
    return { set: function (v) { inp.value = v; out.textContent = fmt ? fmt(+v) : v; }, get: function () { return parseFloat(inp.value); }, el: inp };
  };
  /* chips(holder, [{label, value}], current, onPick) */
  MK.chips = function (holder, items, current, onPick) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var b = OG.el("button", { class: "chip" + (it.value === current ? " is-on" : ""), type: "button" }, it.label);
      b.addEventListener("click", function () { OG.$$(".chip", holder).forEach(function (c) { c.classList.toggle("is-on", c === b); }); onPick(it.value); });
      holder.appendChild(b);
    });
  };
  MK.toggle = function (btn, initial, cb) {
    var on = !!initial; btn.classList.toggle("is-on", on);
    btn.addEventListener("click", function () { on = !on; btn.classList.toggle("is-on", on); cb(on); });
  };
  MK.codeBox = function (title, lang) {
    var w = document.createElement("div"); w.className = "code";
    w.innerHTML = '<div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span>' + title + '</span><span class="lang">' + lang + '</span></div><pre><code></code></pre>';
    return { el: w, set: function (src) { w.querySelector("code").innerHTML = OG.highlight(src, lang); } };
  };
  MK.mount = function (id, html) { var r = document.getElementById(id); if (!r) return null; r.innerHTML = html; return r; };
  MK.loop = function (fn) {
    var raf = null, running = false;
    function tick() { if (!running) return; fn(); raf = requestAnimationFrame(tick); }
    return {
      start: function () { if (running) return; running = true; raf = requestAnimationFrame(tick); },
      stop: function () { running = false; cancelAnimationFrame(raf); },
      get running() { return running; }
    };
  };

  /* ---------------- small linear algebra ---------------- */
  MK.solve = function (A, b) { // Gaussian elimination with partial pivoting
    var n = b.length, M = A.map(function (r, i) { return r.slice().concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      var t = M[c]; M[c] = M[p]; M[p] = t;
      if (Math.abs(M[c][c]) < 1e-12) M[c][c] = 1e-12;
      for (r = c + 1; r < n; r++) { var f = M[r][c] / M[c][c]; for (var k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    var x = new Array(n);
    for (var i = n - 1; i >= 0; i--) { var s = M[i][n]; for (var j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  };
  /* polynomial ridge regression: returns coefficient array w (w[0] + w[1] x + ...) */
  MK.polyfit = function (xs, ys, deg, lambda) {
    var n = deg + 1, A = [], b = [], i, j, k;
    for (i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
    for (k = 0; k < xs.length; k++) {
      var pw = [1]; for (i = 1; i < n; i++) pw.push(pw[i - 1] * xs[k]);
      for (i = 0; i < n; i++) { b[i] += pw[i] * ys[k]; for (j = 0; j < n; j++) A[i][j] += pw[i] * pw[j]; }
    }
    for (i = 1; i < n; i++) A[i][i] += (lambda || 0) + 1e-9;
    A[0][0] += 1e-12;
    return MK.solve(A, b);
  };
  MK.polyval = function (w, x) { var s = 0, p = 1; for (var i = 0; i < w.length; i++) { s += w[i] * p; p *= x; } return s; };
  MK.sigmoid = function (z) { return 1 / (1 + Math.exp(-z)); };
  MK.mean = function (a) { return a.reduce(function (s, v) { return s + v; }, 0) / (a.length || 1); };
  MK.std = function (a) { var m = MK.mean(a); return Math.sqrt(MK.mean(a.map(function (v) { return (v - m) * (v - m); }))); };

  window.MK = MK;
})();
