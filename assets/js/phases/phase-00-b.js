/* ==========================================================================
   Phase 0 · Interactive demos (part B): just-enough math
   ========================================================================== */
(function () {
  "use strict";

  var css = [
    ".sim-meter{position:relative;height:12px;border-radius:6px;margin:22px 0 6px;background:linear-gradient(90deg,var(--red),var(--faint) 50%,var(--green))}",
    ".sim-meter i{position:absolute;top:-6px;width:4px;height:24px;border-radius:2px;background:var(--text);box-shadow:0 0 10px var(--text);transform:translateX(-2px);transition:left .15s}",
    ".sim-scale{display:flex;justify-content:space-between;font:600 11px/1 var(--font-mono);color:var(--muted)}",
    ".mm-expl{font:600 14px/1.7 var(--font-mono);text-align:center;padding:12px;border-radius:10px;background:var(--solid);border:1px solid var(--border);min-height:50px;color:var(--text-2)}",
    ".mm-expl b{color:var(--phase)}",
    ".mm-shape{display:flex;justify-content:center;gap:10px;font:700 15px/1 var(--font-mono);color:var(--text-2);margin-bottom:6px;flex-wrap:wrap}",
    ".mm-shape .in{color:var(--phase)}",
    ".big-num{font:800 44px/1 var(--font-display);background:var(--grad-phase);-webkit-background-clip:text;background-clip:text;color:transparent}",
    ".tok-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}",
    ".sample-strip{display:flex;flex-wrap:wrap;gap:6px;min-height:34px;margin-top:8px}",
    ".sample-strip span{padding:5px 10px;border-radius:8px;font:600 12.5px/1.2 var(--font-mono);background:rgba(var(--phase-rgb),.12);border:1px solid rgba(var(--phase-rgb),.35);color:var(--text);animation:og-pop .35s ease}",
    ".sentence{font:500 19px/1.5 var(--font-serif);font-style:italic;color:var(--text);padding:14px 18px;border-radius:12px;background:var(--solid);border:1px solid var(--border);margin-bottom:16px}",
    ".sentence b{font-style:normal;font-family:var(--font-mono);color:var(--phase);border-bottom:2px dashed var(--phase);padding:0 4px}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* ---------- tiny plotting kit ---------- */
  function mapper(w, h, x0, x1, y0, y1, pad) {
    pad = pad == null ? 0 : pad;
    var sx = (w - 2 * pad) / (x1 - x0), sy = (h - 2 * pad) / (y1 - y0);
    return {
      X: function (x) { return pad + (x - x0) * sx; }, Y: function (y) { return h - pad - (y - y0) * sy; },
      ix: function (px) { return x0 + (px - pad) / sx; }, iy: function (py) { return y0 + (h - pad - py) / sy; },
      x0: x0, x1: x1, y0: y0, y1: y1, sx: sx, sy: sy
    };
  }
  function grid(ctx, P, w, h, step, pal, labels) {
    var x, y;
    ctx.lineWidth = 1; ctx.strokeStyle = pal.grid;
    for (x = Math.ceil(P.x0 / step) * step; x <= P.x1; x += step) { ctx.beginPath(); ctx.moveTo(P.X(x) + .5, 0); ctx.lineTo(P.X(x) + .5, h); ctx.stroke(); }
    for (y = Math.ceil(P.y0 / step) * step; y <= P.y1; y += step) { ctx.beginPath(); ctx.moveTo(0, P.Y(y) + .5); ctx.lineTo(w, P.Y(y) + .5); ctx.stroke(); }
    ctx.strokeStyle = pal.gridStrong; ctx.lineWidth = 1.5;
    if (P.y0 <= 0 && P.y1 >= 0) { ctx.beginPath(); ctx.moveTo(0, P.Y(0)); ctx.lineTo(w, P.Y(0)); ctx.stroke(); }
    if (P.x0 <= 0 && P.x1 >= 0) { ctx.beginPath(); ctx.moveTo(P.X(0), 0); ctx.lineTo(P.X(0), h); ctx.stroke(); }
    if (labels) {
      ctx.fillStyle = pal.muted; ctx.font = "11px " + pal.mono; ctx.textAlign = "center"; ctx.textBaseline = "top";
      var ly = OG.clamp(P.Y(0) + 4, 2, h - 14);
      for (x = Math.ceil(P.x0 / labels) * labels; x <= P.x1; x += labels) if (Math.abs(x) > 1e-9) ctx.fillText(+x.toFixed(2), P.X(x), ly);
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      var lx = OG.clamp(P.X(0) - 5, 26, w - 4);
      for (y = Math.ceil(P.y0 / labels) * labels; y <= P.y1; y += labels) if (Math.abs(y) > 1e-9) ctx.fillText(+y.toFixed(2), lx, P.Y(y));
    }
  }
  function curve(ctx, P, f, color, width, dash, xa, xb) {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width || 2.5; ctx.setLineDash(dash || []);
    var first = true, a = xa == null ? P.x0 : xa, b = xb == null ? P.x1 : xb, n = 400;
    for (var i = 0; i <= n; i++) {
      var x = a + (b - a) * i / n, y = f(x);
      if (!isFinite(y)) { first = true; continue; }
      var py = P.Y(y);
      if (py < -2000 || py > 4000) { first = true; continue; }
      if (first) { ctx.moveTo(P.X(x), py); first = false; } else ctx.lineTo(P.X(x), py);
    }
    ctx.stroke(); ctx.setLineDash([]);
  }
  function dot(ctx, x, y, r, fill, glow) {
    ctx.save(); if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  }
  function label(ctx, txt, x, y, color, pal, align, bold) {
    ctx.font = (bold ? "700 " : "600 ") + "13px " + pal.mono; ctx.fillStyle = color; ctx.textAlign = align || "left"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y);
  }
  function slider(id, label, min, max, step, val, fmt) {
    return '<label class="ctrl"><div class="ctrl-row"><span>' + label + '</span><output id="' + id + '-o">' + (fmt ? fmt(val) : val) + '</output></div><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></label>';
  }
  function bindSlider(root, id, fmt, cb) {
    var inp = root.querySelector("#" + id), out = root.querySelector("#" + id + "-o");
    inp.addEventListener("input", function () { var v = parseFloat(inp.value); out.textContent = fmt ? fmt(v) : v; cb(v); });
    return { set: function (v) { inp.value = v; out.textContent = fmt ? fmt(v) : v; }, get: function () { return parseFloat(inp.value); } };
  }
  function f2(v) { return OG.fmt(v, 2); }

  OG.onReady(function () {
    vectors(); matmul(); transform(); derivative(); gradientDescent(); normal(); bayes(); softmax();
  });

  /* ======================================================================
     D7 · Vector playground
     ====================================================================== */
  function vectors() {
    var root = document.getElementById("demo-vectors"); if (!root) return;
    var S = { a: [3, 1], b: [1, 3], drag: null, sum: false, proj: false, snap: true };
    root.innerHTML =
      '<p class="demo-desc">Drag the tips of <b style="color:var(--gold)">a</b> and <b style="color:var(--violet)">b</b>. Watch the dot product, the angle and the cosine similarity update. Try making them perpendicular (dot product = 0) or opposite (cosine = −1).</p>' +
      '<div class="demo-split"><div class="demo-stage"><canvas id="vc-cv"></canvas></div>' +
      '<div class="demo-controls">' +
      '<div><span class="lbl">Cosine similarity</span><div class="big-num" id="vc-cos">0.60</div><div class="sim-meter"><i id="vc-mk"></i></div><div class="sim-scale"><span>−1 opposite</span><span>0 unrelated</span><span>+1 same</span></div></div>' +
      '<div class="readout" style="margin-top:4px"><div><span>a · b</span><b id="vc-dot" class="hl">6</b></div><div><span>angle θ</span><b id="vc-ang">53°</b></div><div><span>‖a‖</span><b id="vc-na">3.16</b></div><div><span>‖b‖</span><b id="vc-nb">3.16</b></div></div>' +
      '<div><span class="lbl">Show</span><div class="chips"><button class="chip" id="vc-sum" type="button">a + b</button><button class="chip" id="vc-proj" type="button">projection</button><button class="chip is-on" id="vc-snap" type="button">snap to grid</button></div></div>' +
      '<div><span class="lbl">Presets</span><div class="chips"><button class="chip" data-p="same" type="button">similar</button><button class="chip" data-p="perp" type="button">orthogonal</button><button class="chip" data-p="opp" type="button">opposite</button><button class="chip" data-p="long" type="button">same dir, diff length</button></div></div>' +
      "</div></div>" +
      '<div class="math-live" id="vc-math"></div>';
    var cv = root.querySelector("#vc-cv"), P;
    var api = OG.canvas(cv, draw, { height: 380 });
    function draw(ctx, w, h) {
      var pal = OG.palette(), unit = h / 10.5;
      var half = w / 2 / unit;
      P = mapper(w, h, -half, half, -5.25, 5.25);
      grid(ctx, P, w, h, 1, pal, 1);
      var a = S.a, b = S.b, O = [P.X(0), P.Y(0)];
      // angle arc
      var aa = Math.atan2(a[1], a[0]), ab = Math.atan2(b[1], b[0]);
      var d = ab - aa; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.arc(O[0], O[1], 34, -aa, -aa - d, d > 0); ctx.closePath();
      ctx.fillStyle = pal.phaseA(.14); ctx.fill();
      var mid = aa + d / 2; label(ctx, "θ", O[0] + Math.cos(mid) * 48, O[1] - Math.sin(mid) * 48, pal.text, pal, "center", true);
      if (S.sum) {
        var s = [a[0] + b[0], a[1] + b[1]];
        ctx.setLineDash([5, 5]); ctx.strokeStyle = pal.muted; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(P.X(a[0]), P.Y(a[1])); ctx.lineTo(P.X(s[0]), P.Y(s[1])); ctx.lineTo(P.X(b[0]), P.Y(b[1])); ctx.stroke(); ctx.setLineDash([]);
        OG.arrow(ctx, O[0], O[1], P.X(s[0]), P.Y(s[1]), pal.cyan, 2.5);
        label(ctx, "a+b", P.X(s[0]) + 8, P.Y(s[1]) - 10, pal.cyan, pal);
      }
      if (S.proj) {
        var bb = b[0] * b[0] + b[1] * b[1];
        if (bb > 1e-6) {
          var k = (a[0] * b[0] + a[1] * b[1]) / bb, p = [b[0] * k, b[1] * k];
          ctx.setLineDash([4, 4]); ctx.strokeStyle = pal.gold; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(P.X(a[0]), P.Y(a[1])); ctx.lineTo(P.X(p[0]), P.Y(p[1])); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = pal.green; ctx.lineWidth = 6; ctx.globalAlpha = .55;
          ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(P.X(p[0]), P.Y(p[1])); ctx.stroke(); ctx.globalAlpha = 1;
          label(ctx, "proj", P.X(p[0]) + 8, P.Y(p[1]) + 12, pal.green, pal);
        }
      }
      OG.arrow(ctx, O[0], O[1], P.X(b[0]), P.Y(b[1]), pal.violet, 3.5, 14);
      OG.arrow(ctx, O[0], O[1], P.X(a[0]), P.Y(a[1]), pal.gold, 3.5, 14);
      dot(ctx, P.X(a[0]), P.Y(a[1]), 7, pal.gold, pal.gold);
      dot(ctx, P.X(b[0]), P.Y(b[1]), 7, pal.violet, pal.violet);
      label(ctx, "a [" + f1(a[0]) + ", " + f1(a[1]) + "]", P.X(a[0]) + 12, P.Y(a[1]) - 14, pal.gold, pal, "left", true);
      label(ctx, "b [" + f1(b[0]) + ", " + f1(b[1]) + "]", P.X(b[0]) + 12, P.Y(b[1]) - 14, pal.violet, pal, "left", true);
    }
    function f1(v) { return (Math.round(v * 10) / 10).toString(); }
    function readout() {
      var a = S.a, b = S.b, dp = a[0] * b[0] + a[1] * b[1], na = Math.hypot(a[0], a[1]), nb = Math.hypot(b[0], b[1]);
      var cos = na && nb ? dp / (na * nb) : 0, ang = Math.acos(OG.clamp(cos, -1, 1)) * 180 / Math.PI;
      root.querySelector("#vc-dot").textContent = f2(dp);
      root.querySelector("#vc-na").textContent = f2(na);
      root.querySelector("#vc-nb").textContent = f2(nb);
      root.querySelector("#vc-ang").textContent = Math.round(ang) + "°";
      var c = root.querySelector("#vc-cos"); c.textContent = f2(cos);
      root.querySelector("#vc-mk").style.left = ((cos + 1) / 2 * 100) + "%";
      OG.tex(root.querySelector("#vc-math"),
        "\\mathbf{a}\\cdot\\mathbf{b} = (" + f1(a[0]) + ")(" + f1(b[0]) + ") + (" + f1(a[1]) + ")(" + f1(b[1]) + ") = " + f2(dp) +
        "\\qquad \\cos\\theta = \\frac{" + f2(dp) + "}{" + f2(na) + "\\times" + f2(nb) + "} = " + f2(cos), true);
    }
    function hit(pt) {
      var da = Math.hypot(pt.x - P.X(S.a[0]), pt.y - P.Y(S.a[1])), db = Math.hypot(pt.x - P.X(S.b[0]), pt.y - P.Y(S.b[1]));
      if (Math.min(da, db) > 26) return null; return da <= db ? "a" : "b";
    }
    cv.addEventListener("pointerdown", function (e) { var h = hit(OG.pointer(cv, e)); if (h) { S.drag = h; cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
    cv.addEventListener("pointermove", function (e) {
      var pt = OG.pointer(cv, e);
      if (!S.drag) { cv.style.cursor = hit(pt) ? "grab" : "default"; return; }
      var x = P.ix(pt.x), y = P.iy(pt.y);
      if (S.snap) { x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2; }
      x = OG.clamp(x, P.x0 + .3, P.x1 - .3); y = OG.clamp(y, P.y0 + .3, P.y1 - .3);
      S[S.drag] = [x, y]; api.redraw(); readout(); cv.style.cursor = "grabbing";
    });
    cv.addEventListener("pointerup", function () { S.drag = null; });
    function tog(id, key) { var b = root.querySelector(id); b.addEventListener("click", function () { S[key] = !S[key]; b.classList.toggle("is-on", S[key]); api.redraw(); }); }
    tog("#vc-sum", "sum"); tog("#vc-proj", "proj"); tog("#vc-snap", "snap");
    var P_ = { same: [[3, 1], [3, 2]], perp: [[3, 1], [-1, 3]], opp: [[3, 1], [-3, -1]], long: [[1, 1], [3.5, 3.5]] };
    OG.$$("[data-p]", root).forEach(function (b) { b.addEventListener("click", function () { var p = P_[b.dataset.p]; S.a = p[0].slice(); S.b = p[1].slice(); api.redraw(); readout(); }); });
    readout();
  }

  /* ======================================================================
     D8 · Matrix multiplication stepper
     ====================================================================== */
  function matmul() {
    var root = document.getElementById("demo-matmul"); if (!root) return;
    var A = [[1, 2, 3], [4, 5, 6]], B = [[7, 8], [9, 10], [11, 12]], C, step = -1, timer;
    root.innerHTML =
      '<p class="demo-desc">Press <b>Next step</b> to compute one entry of <code>C = A @ B</code> at a time. The highlighted <b style="color:var(--gold)">row of A</b> is dotted with the highlighted <b style="color:var(--violet)">column of B</b>.</p>' +
      '<div class="mm-shape"><span>A (2 × <span class="in">3</span>)</span><span>·</span><span>B (<span class="in">3</span> × 2)</span><span>=</span><span>C (2 × 2)</span></div>' +
      '<div class="demo-stage"><div class="mat-row" id="mm-stage"></div></div>' +
      '<div class="mm-expl" id="mm-expl" style="margin-top:14px">Press "Next step" to begin.</div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn primary" id="mm-next" type="button">Next step →</button><button class="btn" id="mm-play" type="button">▶ Play all</button><button class="btn" id="mm-rand" type="button">🎲 Random numbers</button><button class="btn" id="mm-reset" type="button">↺ Reset</button></div>';
    function compute() { C = [0, 1].map(function (i) { return [0, 1].map(function (j) { return A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; }); }); }
    function render() {
      var ci = step >= 0 ? Math.floor(step / 2) : -1, cj = step >= 0 ? step % 2 : -1;
      function m(M, cols, cls) {
        var s = '<div class="mat-br"><div class="mat" style="--cols:' + cols + '">';
        M.forEach(function (r, i) { r.forEach(function (v, j) { s += '<span class="' + cls(i, j) + '">' + v + "</span>"; }); });
        return s + "</div></div>";
      }
      var stage = root.querySelector("#mm-stage");
      stage.innerHTML =
        '<div style="text-align:center">' + m(A, 3, function (i) { return i === ci ? "on" : ci >= 0 ? "dim" : ""; }) + '<span class="mat-cap">A</span></div>' +
        '<span class="mat-op">·</span>' +
        '<div style="text-align:center">' + m(B, 2, function (i, j) { return j === cj ? "on2" : cj >= 0 ? "dim" : ""; }) + '<span class="mat-cap">B</span></div>' +
        '<span class="mat-op">=</span>' +
        '<div style="text-align:center">' + m(C.map(function (r, i) { return r.map(function (v, j) { return (i * 2 + j) <= step ? v : "?"; }); }), 2,
          function (i, j) { var k = i * 2 + j; return k === step ? "on new" : k < step ? "" : "ghost"; }) + '<span class="mat-cap">C</span></div>';
      var ex = root.querySelector("#mm-expl");
      if (step < 0) ex.innerHTML = 'Press "Next step" to begin.';
      else {
        var terms = [0, 1, 2].map(function (k) { return '<span style="color:var(--gold)">' + A[ci][k] + '</span>×<span style="color:var(--violet)">' + B[k][cj] + "</span>"; });
        ex.innerHTML = "C[" + ci + "][" + cj + "] = row " + ci + " of A · column " + cj + " of B = " + terms.join(" + ") + " = <b>" + C[ci][cj] + "</b>" +
          (step === 3 ? '<br><span class="ok">Done. Four dot products give a 2 × 2 result. A GPU computes millions of these in parallel.</span>' : "");
      }
    }
    function next() { step = step >= 3 ? -1 : step + 1; render(); }
    root.querySelector("#mm-next").addEventListener("click", function () { clearInterval(timer); next(); });
    root.querySelector("#mm-play").addEventListener("click", function () { clearInterval(timer); step = -1; render(); timer = setInterval(function () { next(); if (step >= 3) clearInterval(timer); }, 1100); });
    root.querySelector("#mm-reset").addEventListener("click", function () { clearInterval(timer); step = -1; render(); });
    root.querySelector("#mm-rand").addEventListener("click", function () {
      clearInterval(timer);
      var r = function () { return Math.floor(Math.random() * 9) - 2; };
      A = A.map(function (row) { return row.map(r); }); B = B.map(function (row) { return row.map(r); });
      compute(); step = -1; render();
    });
    compute(); render();
  }

  /* ======================================================================
     D9 · Linear transformation visualizer
     ====================================================================== */
  function transform() {
    var root = document.getElementById("demo-transform"); if (!root) return;
    var M = { a: 1, b: 1, c: 0, d: 1 }; // shear by default
    root.innerHTML =
      '<p class="demo-desc">The matrix <code>[[a, b], [c, d]]</code> sends <b style="color:var(--green)">î</b> to <code>(a, c)</code> and <b style="color:var(--pink)">ĵ</b> to <code>(b, d)</code>. The faint grid is the original space; the bright grid is the transformed space. The "F" shape shows orientation, so watch it flip under a reflection.</p>' +
      '<div class="demo-split"><div class="demo-stage"><canvas id="tf-cv"></canvas></div>' +
      '<div class="demo-controls">' +
      '<div class="math-live" id="tf-mat" style="margin-top:0;text-align:center"></div>' +
      slider("tf-a", "a (î.x)", -3, 3, 0.1, M.a, f1) + slider("tf-c", "c (î.y)", -3, 3, 0.1, M.c, f1) +
      slider("tf-b", "b (ĵ.x)", -3, 3, 0.1, M.b, f1) + slider("tf-d", "d (ĵ.y)", -3, 3, 0.1, M.d, f1) +
      '<div class="readout" style="margin-top:0"><div><span>determinant</span><b id="tf-det" class="hl">1</b></div><div><span>effect</span><b id="tf-eff" style="font-size:13px">shear</b></div></div>' +
      "</div></div>" +
      '<div style="margin-top:14px"><span class="lbl">Presets (animated)</span><div class="chips" id="tf-pre"></div></div>';
    function f1(v) { return (+v).toFixed(1); }
    var cv = root.querySelector("#tf-cv");
    var api = OG.canvas(cv, draw, { height: 400 });
    function T(x, y) { return [M.a * x + M.b * y, M.c * x + M.d * y]; }
    function draw(ctx, w, h) {
      var pal = OG.palette(), unit = h / 9, half = w / 2 / unit;
      var P = mapper(w, h, -half, half, -4.5, 4.5);
      grid(ctx, P, w, h, 1, pal, 0);
      var R = 12, i, p, q;
      ctx.lineWidth = 1.2; ctx.strokeStyle = pal.phaseA(.35);
      for (i = -R; i <= R; i++) {
        p = T(i, -R); q = T(i, R); ctx.beginPath(); ctx.moveTo(P.X(p[0]), P.Y(p[1])); ctx.lineTo(P.X(q[0]), P.Y(q[1])); ctx.stroke();
        p = T(-R, i); q = T(R, i); ctx.beginPath(); ctx.moveTo(P.X(p[0]), P.Y(p[1])); ctx.lineTo(P.X(q[0]), P.Y(q[1])); ctx.stroke();
      }
      // unit square
      var sq = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (v) { return T(v[0], v[1]); });
      ctx.beginPath(); sq.forEach(function (v, k) { k ? ctx.lineTo(P.X(v[0]), P.Y(v[1])) : ctx.moveTo(P.X(v[0]), P.Y(v[1])); }); ctx.closePath();
      ctx.fillStyle = pal.phaseA(.22); ctx.fill(); ctx.strokeStyle = pal.phase; ctx.lineWidth = 1.5; ctx.stroke();
      // F shape
      var F = [[0.3, 0.3], [0.3, 2.2], [1.5, 2.2], [1.5, 1.85], [0.65, 1.85], [0.65, 1.4], [1.25, 1.4], [1.25, 1.05], [0.65, 1.05], [0.65, 0.3]].map(function (v) { return T(v[0] + 1.4, v[1] - 0.2); });
      ctx.beginPath(); F.forEach(function (v, k) { k ? ctx.lineTo(P.X(v[0]), P.Y(v[1])) : ctx.moveTo(P.X(v[0]), P.Y(v[1])); }); ctx.closePath();
      ctx.fillStyle = "rgba(139,124,255,.35)"; ctx.fill(); ctx.strokeStyle = pal.violet; ctx.lineWidth = 1.5; ctx.stroke();
      var ih = T(1, 0), jh = T(0, 1);
      OG.arrow(ctx, P.X(0), P.Y(0), P.X(ih[0]), P.Y(ih[1]), pal.green, 3.5, 13);
      OG.arrow(ctx, P.X(0), P.Y(0), P.X(jh[0]), P.Y(jh[1]), pal.pink, 3.5, 13);
      label(ctx, "î", P.X(ih[0]) + 8, P.Y(ih[1]) + 12, pal.green, pal, "left", true);
      label(ctx, "ĵ", P.X(jh[0]) + 8, P.Y(jh[1]) - 12, pal.pink, pal, "left", true);
    }
    var sl = {};
    ["a", "b", "c", "d"].forEach(function (k) { sl[k] = bindSlider(root, "tf-" + k, f1, function (v) { M[k] = v; update(); }); });
    function update() {
      api.redraw();
      var det = M.a * M.d - M.b * M.c;
      root.querySelector("#tf-det").textContent = f2(det);
      var eff = Math.abs(det) < 0.05 ? '<span class="bad">squashed flat (det≈0)</span>' : det < 0 ? '<span class="warn-t">flipped (mirror)</span>' : "area × " + f2(det);
      root.querySelector("#tf-eff").innerHTML = eff;
      OG.tex(root.querySelector("#tf-mat"), "\\begin{bmatrix} " + f1(M.a) + " & " + f1(M.b) + " \\\\ " + f1(M.c) + " & " + f1(M.d) + " \\end{bmatrix}", true);
    }
    var presets = [
      ["identity", [1, 0, 0, 1]], ["scale ×2", [2, 0, 0, 2]], ["stretch x", [2, 0, 0, 0.6]], ["rotate 45°", [0.71, -0.71, 0.71, 0.71]],
      ["rotate 90°", [0, -1, 1, 0]], ["shear", [1, 1, 0, 1]], ["reflect", [-1, 0, 0, 1]], ["squash (det 0)", [1, 2, 0.5, 1]]
    ];
    var raf, pc = root.querySelector("#tf-pre");
    presets.forEach(function (p) {
      var b = OG.el("button", { class: "chip", type: "button" }, p[0]);
      b.addEventListener("click", function () {
        cancelAnimationFrame(raf);
        var from = [M.a, M.b, M.c, M.d], to = p[1], t0 = performance.now();
        (function tick(now) {
          var t = Math.min(1, (now - t0) / 700), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          ["a", "b", "c", "d"].forEach(function (k, i) { M[k] = from[i] + (to[i] - from[i]) * e; sl[k].set(+M[k].toFixed(2)); });
          update();
          if (t < 1) raf = requestAnimationFrame(tick);
        })(t0);
      });
      pc.appendChild(b);
    });
    update();
  }

  /* ======================================================================
     D10 · Derivative explorer
     ====================================================================== */
  function derivative() {
    var root = document.getElementById("demo-derivative"); if (!root) return;
    var sig = function (x) { return 1 / (1 + Math.exp(-x)); };
    var FN = {
      sq: { name: "x²", f: function (x) { return x * x; }, d: function (x) { return 2 * x; }, xr: [-3, 3], yr: [-1.5, 9], x0: 1.5,
        note: "The slope of x² is 2x: zero at the bottom of the bowl, and steeper the further you go. That flat bottom is exactly what gradient descent hunts for." },
      cubic: { name: "x³ − 3x", f: function (x) { return x * x * x - 3 * x; }, d: function (x) { return 3 * x * x - 3; }, xr: [-2.6, 2.6], yr: [-5, 5], x0: 0.4,
        note: "This curve has a local maximum at x = −1 and a local minimum at x = +1, both where the slope is 0. Real loss landscapes have many such points." },
      sin: { name: "sin x", f: Math.sin, d: Math.cos, xr: [-6.5, 6.5], yr: [-1.8, 1.8], x0: 0.8,
        note: "The derivative of sin is cos. Turn on the f′(x) curve to see it: wherever sin peaks, its slope (cos) crosses zero." },
      sigmoid: { name: "σ(x) sigmoid", f: sig, d: function (x) { var s = sig(x); return s * (1 - s); }, xr: [-7, 7], yr: [-0.3, 1.3], x0: 0,
        note: "The sigmoid squashes any input into (0, 1). Drag far left or right and its slope almost vanishes. This is the <b>vanishing gradient problem</b> that made deep networks hard to train (Phase 3)." },
      relu: { name: "ReLU max(0,x)", f: function (x) { return Math.max(0, x); }, d: function (x) { return x > 0 ? 1 : 0; }, xr: [-3, 3], yr: [-1, 3], x0: 1,
        note: "ReLU, the most popular activation function in deep learning. Its slope is exactly 1 for positive inputs and 0 for negative ones. That makes it cheap to compute and it doesn't vanish on the positive side." }
    };
    var S = { fn: "sq", x0: 1.5, h: 1, secant: true, dcurve: false, drag: false };
    root.innerHTML =
      '<p class="demo-desc">Drag horizontally on the chart to move the point. The <b style="color:var(--gold)">tangent line</b> shows the exact slope f′(x). The <b style="color:var(--cyan)">secant line</b> joins two points a distance h apart. Shrink h and watch the secant become the tangent: that is the limit in the definition.</p>' +
      '<div><span class="lbl">Function</span><div class="chips" id="dv-fn"></div></div>' +
      '<div class="demo-stage" style="margin-top:12px"><canvas id="dv-cv"></canvas></div>' +
      '<div class="demo-controls">' +
      slider("dv-h", "nudge h (secant width)", 0.01, 2, 0.01, 1, f2) +
      '<div class="chips"><button class="chip is-on" id="dv-sec" type="button">secant</button><button class="chip" id="dv-dc" type="button">show f′(x) curve</button></div>' +
      '<div class="readout" style="margin-top:0"><div><span>x</span><b id="dv-x">0</b></div><div><span>f(x)</span><b id="dv-fx">0</b></div><div><span>exact slope f′(x)</span><b id="dv-d" class="hl">0</b></div><div><span>secant slope</span><b id="dv-s">0</b></div></div>' +
      '<div class="note-line" id="dv-note"></div>' +
      "</div>";
    var fc = root.querySelector("#dv-fn");
    Object.keys(FN).forEach(function (k) {
      var b = OG.el("button", { class: "chip" + (k === S.fn ? " is-on" : ""), type: "button" }, FN[k].name);
      b.addEventListener("click", function () { S.fn = k; S.x0 = FN[k].x0; OG.$$(".chip", fc).forEach(function (c) { c.classList.toggle("is-on", c === b); }); api.redraw(); readout(); });
      fc.appendChild(b);
    });
    var cv = root.querySelector("#dv-cv"), P;
    var api = OG.canvas(cv, draw, { height: 340 });
    function draw(ctx, w, h) {
      var pal = OG.palette(), F = FN[S.fn];
      P = mapper(w, h, F.xr[0], F.xr[1], F.yr[0], F.yr[1], 0);
      var span = F.xr[1] - F.xr[0];
      grid(ctx, P, w, h, span > 8 ? 1 : 0.5, pal, span > 8 ? 2 : 1);
      if (S.dcurve) curve(ctx, P, F.d, pal.violet, 2, [6, 5]);
      curve(ctx, P, F.f, pal.phase, 3);
      var x = S.x0, y = F.f(x), m = F.d(x), L = span / 4;
      ctx.strokeStyle = pal.gold; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(P.X(x - L), P.Y(y - m * L)); ctx.lineTo(P.X(x + L), P.Y(y + m * L)); ctx.stroke();
      if (S.secant) {
        var x2 = x + S.h, y2 = F.f(x2), ms = (y2 - y) / S.h, L2 = Math.max(S.h * 1.6, L);
        ctx.strokeStyle = pal.cyan; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(P.X(x - L2 * .4), P.Y(y - ms * L2 * .4)); ctx.lineTo(P.X(x + L2), P.Y(y + ms * L2)); ctx.stroke(); ctx.setLineDash([]);
        dot(ctx, P.X(x2), P.Y(y2), 5, pal.cyan);
        // rise / run
        ctx.strokeStyle = pal.muted; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(P.X(x), P.Y(y)); ctx.lineTo(P.X(x2), P.Y(y)); ctx.lineTo(P.X(x2), P.Y(y2)); ctx.stroke(); ctx.setLineDash([]);
        label(ctx, "h", (P.X(x) + P.X(x2)) / 2, P.Y(y) + 12, pal.muted, pal, "center");
      }
      dot(ctx, P.X(x), P.Y(y), 8, pal.gold, pal.gold);
      label(ctx, "slope = " + f2(m), P.X(x) + 12, P.Y(y) - 18, pal.gold, pal, "left", true);
    }
    function readout() {
      var F = FN[S.fn], x = S.x0, y = F.f(x), m = F.d(x), ms = (F.f(x + S.h) - y) / S.h;
      root.querySelector("#dv-x").textContent = f2(x);
      root.querySelector("#dv-fx").textContent = f2(y);
      root.querySelector("#dv-d").textContent = (S.fn === "relu" && Math.abs(x) < 0.02) ? "undef." : f2(m);
      root.querySelector("#dv-s").textContent = f2(ms);
      var dir = Math.abs(m) < 0.02 ? "The slope is ~0: a flat spot (a minimum, maximum or plateau)." : m > 0 ? "Positive slope: increasing x increases f(x)." : "Negative slope: increasing x decreases f(x).";
      root.querySelector("#dv-note").innerHTML = dir + " " + F.note;
    }
    function move(e) { var pt = OG.pointer(cv, e), F = FN[S.fn]; S.x0 = OG.clamp(P.ix(pt.x), F.xr[0] + 0.05, F.xr[1] - 0.05); api.redraw(); readout(); }
    cv.style.cursor = "ew-resize";
    cv.addEventListener("pointerdown", function (e) { S.drag = true; cv.setPointerCapture(e.pointerId); move(e); });
    cv.addEventListener("pointermove", function (e) { if (S.drag) move(e); });
    cv.addEventListener("pointerup", function () { S.drag = false; });
    bindSlider(root, "dv-h", f2, function (v) { S.h = v; api.redraw(); readout(); });
    root.querySelector("#dv-sec").addEventListener("click", function (e) { S.secant = !S.secant; e.target.classList.toggle("is-on", S.secant); api.redraw(); });
    root.querySelector("#dv-dc").addEventListener("click", function (e) { S.dcurve = !S.dcurve; e.target.classList.toggle("is-on", S.dcurve); api.redraw(); });
    readout();
  }

  /* ======================================================================
     D11 · Gradient descent simulator
     ====================================================================== */
  function gradientDescent() {
    var root = document.getElementById("demo-gd"); if (!root) return;
    var FN = {
      bowl: { name: "Bowl: L(w) = w²", f: function (w) { return w * w; }, d: function (w) { return 2 * w; }, xr: [-3.3, 3.3], yr: [-0.6, 10.5], w0: 2.8 },
      bumpy: { name: "Bumpy: local minima", f: function (w) { return 0.25 * w * w + 0.8 * Math.sin(3 * w) + 0.8; }, d: function (w) { return 0.5 * w + 2.4 * Math.cos(3 * w); }, xr: [-4.2, 4.2], yr: [-0.6, 6.8], w0: 3.6 }
    };
    var S = { fn: "bowl", lr: 0.1, hist: [], running: false, timer: null, status: "" };
    root.innerHTML =
      '<p class="demo-desc">The ball is the model\'s parameter <code>w</code> and the curve is the loss. Each step moves <code>w ← w − η · L′(w)</code>. <b>Click anywhere on the chart</b> to choose a starting point. Try η = 0.05 (slow), 0.45 (fast), 0.9 (oscillating) and 1.05 (diverges!). On the bumpy curve, see whether you get stuck in a local minimum.</p>' +
      '<div><span class="lbl">Loss landscape</span><div class="chips" id="gd-fn"></div></div>' +
      '<div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="gd-cv"></canvas></div>' +
      '<div class="demo-controls">' +
      slider("gd-lr", "learning rate η", 0.01, 1.1, 0.01, 0.1, f2) +
      '<div class="btn-row"><button class="btn primary" id="gd-step" type="button">Step</button><button class="btn" id="gd-run" type="button">▶ Run</button><button class="btn" id="gd-reset" type="button">↺ Reset</button></div>' +
      '<div class="readout" style="margin-top:0"><div><span>step</span><b id="gd-n">0</b></div><div><span>w</span><b id="gd-w">0</b></div><div><span>loss L(w)</span><b id="gd-l" class="hl">0</b></div><div><span>gradient L′(w)</span><b id="gd-g">0</b></div></div>' +
      '<div><span class="lbl">Loss over steps</span><div class="demo-stage"><canvas id="gd-mini"></canvas></div></div>' +
      '<div class="note-line" id="gd-status">Press Step or Run.</div>' +
      "</div></div>";
    var fc = root.querySelector("#gd-fn");
    Object.keys(FN).forEach(function (k) {
      var b = OG.el("button", { class: "chip" + (k === S.fn ? " is-on" : ""), type: "button" }, FN[k].name);
      b.addEventListener("click", function () { S.fn = k; OG.$$(".chip", fc).forEach(function (c) { c.classList.toggle("is-on", c === b); }); reset(FN[k].w0); });
      fc.appendChild(b);
    });
    var cv = root.querySelector("#gd-cv"), mini = root.querySelector("#gd-mini"), P;
    var api = OG.canvas(cv, draw, { height: 360 });
    var mapi = OG.canvas(mini, drawMini, { height: 110 });
    function draw(ctx, w, h) {
      var pal = OG.palette(), F = FN[S.fn];
      P = mapper(w, h, F.xr[0], F.xr[1], F.yr[0], F.yr[1], 0);
      grid(ctx, P, w, h, 1, pal, 1);
      curve(ctx, P, F.f, pal.phase, 3);
      var H = S.hist, n = H.length;
      for (var i = 0; i < n - 1; i++) {
        var a = H[i], b = H[i + 1];
        if (Math.abs(b) > 40) break;
        ctx.globalAlpha = 0.25 + 0.75 * (i + 1) / n;
        OG.arrow(ctx, P.X(a), P.Y(F.f(a)), P.X(b), P.Y(F.f(b)), pal.cyan, 1.6, 8);
        dot(ctx, P.X(a), P.Y(F.f(a)), 3.5, pal.cyan);
      }
      ctx.globalAlpha = 1;
      var cur = H[n - 1];
      if (Math.abs(cur) < 40 && cur >= F.xr[0] && cur <= F.xr[1]) {
        var y = F.f(cur), g = F.d(cur);
        // gradient direction hint (downhill arrow)
        var dir = g > 0 ? -1 : 1, len = Math.min(60, 12 + Math.abs(g) * 10);
        OG.arrow(ctx, P.X(cur), P.Y(y) - 22, P.X(cur) + dir * len, P.Y(y) - 22, pal.green, 2, 9);
        dot(ctx, P.X(cur), P.Y(y), 10, pal.gold, pal.gold);
      } else {
        label(ctx, (cur > 0 ? "→ w = " : "← w = ") + (Math.abs(cur) > 999 ? cur.toExponential(1) : f2(cur)) + " (off the chart)", cur > 0 ? w - 12 : 12, 24, pal.red, pal, cur > 0 ? "right" : "left", true);
      }
    }
    function drawMini(ctx, w, h) {
      var pal = OG.palette(), F = FN[S.fn], L = S.hist.map(F.f).map(function (v) { return Math.min(v, 1e6); });
      ctx.fillStyle = pal.muted; ctx.font = "11px " + pal.mono;
      if (L.length < 2) { ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("no steps yet", w / 2, h / 2); return; }
      var mx = Math.max.apply(null, L), mn = Math.min(0, Math.min.apply(null, L));
      var X = function (i) { return 8 + (w - 16) * i / Math.max(L.length - 1, 1); }, Y = function (v) { return h - 10 - (h - 20) * (v - mn) / ((mx - mn) || 1); };
      ctx.beginPath(); L.forEach(function (v, i) { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); });
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.stroke();
      ctx.lineTo(X(L.length - 1), h - 10); ctx.lineTo(X(0), h - 10); ctx.closePath(); ctx.fillStyle = pal.phaseA(.12); ctx.fill();
    }
    function readout() {
      var F = FN[S.fn], w = S.hist[S.hist.length - 1];
      root.querySelector("#gd-n").textContent = S.hist.length - 1;
      root.querySelector("#gd-w").textContent = Math.abs(w) > 999 ? w.toExponential(1) : f2(w);
      root.querySelector("#gd-l").textContent = Math.abs(F.f(w)) > 9999 ? F.f(w).toExponential(1) : f2(F.f(w));
      root.querySelector("#gd-g").textContent = Math.abs(F.d(w)) > 9999 ? F.d(w).toExponential(1) : f2(F.d(w));
      root.querySelector("#gd-status").innerHTML = S.status || "Press Step or Run.";
      api.redraw(); mapi.redraw();
    }
    function classify() {
      var H = S.hist, n = H.length, F = FN[S.fn], w = H[n - 1];
      if (!isFinite(w) || Math.abs(w) > 40) return { done: true, msg: '<span class="bad"><b>💥 Diverged!</b></span> The learning rate is so large that every step overshoots further than the last, and the loss explodes. Lower η.' };
      if (Math.abs(F.d(w)) < 1e-3 || (n > 2 && Math.abs(H[n - 1] - H[n - 2]) < 1e-5)) {
        var global = S.fn === "bowl" || Math.abs(w + 0.5) < 0.6;
        return { done: true, msg: '<span class="ok"><b>✓ Converged</b></span> in ' + (n - 1) + " steps at w = " + f2(w) + "." + (S.fn === "bumpy" ? (global ? " This is the global minimum." : ' <span class="warn-t">But it\'s only a <b>local</b> minimum</span>: the ball got stuck in a dip. Try another start point or a different η.') : "") };
      }
      if (n > 200) return { done: true, msg: "Stopped after 200 steps." };
      if (n > 3 && (H[n - 1] - H[n - 2]) * (H[n - 2] - H[n - 3]) < 0) return { done: false, msg: '<span class="warn-t"><b>↔ Oscillating</b></span>: each step overshoots the minimum and bounces across the valley. It may still settle, or it may diverge.' };
      return { done: false, msg: "<b>↘ Descending…</b> " + (S.lr < 0.05 ? "Small steps are safe but slow." : "Good progress.") };
    }
    function step() {
      var F = FN[S.fn], w = S.hist[S.hist.length - 1];
      var c0 = classify(); if (c0.done && S.hist.length > 1) { stop(); return false; }
      S.hist.push(w - S.lr * F.d(w));
      var c = classify(); S.status = c.msg; readout();
      if (c.done) { stop(); return false; }
      return true;
    }
    function stop() { clearInterval(S.timer); S.running = false; root.querySelector("#gd-run").textContent = "▶ Run"; }
    function reset(w0) { stop(); S.hist = [w0 == null ? S.hist[0] : w0]; S.status = ""; readout(); }
    root.querySelector("#gd-step").addEventListener("click", function () { stop(); step(); });
    root.querySelector("#gd-run").addEventListener("click", function () {
      if (S.running) { stop(); return; }
      if (classify().done && S.hist.length > 1) reset();
      S.running = true; this.textContent = "⏸ Pause";
      S.timer = setInterval(function () { if (!step()) stop(); }, 320);
    });
    root.querySelector("#gd-reset").addEventListener("click", function () { reset(); });
    bindSlider(root, "gd-lr", f2, function (v) { S.lr = v; });
    cv.style.cursor = "crosshair";
    cv.addEventListener("click", function (e) { var pt = OG.pointer(cv, e); reset(OG.clamp(P.ix(pt.x), FN[S.fn].xr[0] + .1, FN[S.fn].xr[1] - .1)); });
    reset(FN.bowl.w0);
  }

  /* ======================================================================
     D12 · Normal distribution explorer
     ====================================================================== */
  function normal() {
    var root = document.getElementById("demo-normal"); if (!root) return;
    var S = { mu: 0, sigma: 1, k: 1, z: [] };
    root.innerHTML =
      '<p class="demo-desc">Move μ to shift the bell and σ to widen or narrow it. The shaded region shows the famous <b>68–95–99.7 rule</b>. Draw random samples to see a histogram of real data take on the bell shape.</p>' +
      '<div class="demo-stage"><canvas id="nd-cv"></canvas></div>' +
      '<div class="demo-controls">' +
      '<div class="grid-2" style="margin:0">' + slider("nd-mu", "mean μ", -3, 3, 0.1, 0, f1) + slider("nd-sg", "std dev σ", 0.4, 2.5, 0.05, 1, f2) + "</div>" +
      '<div class="pd-ctrls" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center"><div><span class="lbl">Shade</span><div class="chips" id="nd-k"><button class="chip is-on" data-k="1" type="button">±1σ</button><button class="chip" data-k="2" type="button">±2σ</button><button class="chip" data-k="3" type="button">±3σ</button></div></div>' +
      '<div class="btn-row" style="margin-left:auto"><button class="btn primary" id="nd-draw" type="button">🎲 Draw 1,000 samples</button><button class="btn" id="nd-clear" type="button">Clear</button></div></div>' +
      '<div class="readout" style="margin-top:0"><div><span>within ±kσ</span><b id="nd-pct" class="hl">68.3%</b></div><div><span>range</span><b id="nd-rng">[−1, 1]</b></div><div><span>sample mean</span><b id="nd-sm">–</b></div><div><span>sample std</span><b id="nd-ss">–</b></div></div>' +
      "</div>";
    function f1(v) { return (+v).toFixed(1); }
    var PCT = { 1: 68.27, 2: 95.45, 3: 99.73 };
    var api = OG.canvas(root.querySelector("#nd-cv"), draw, { height: 300 });
    function pdf(x) { return Math.exp(-((x - S.mu) * (x - S.mu)) / (2 * S.sigma * S.sigma)) / (S.sigma * Math.sqrt(2 * Math.PI)); }
    function draw(ctx, w, h) {
      var pal = OG.palette(), P = mapper(w, h, -6.5, 6.5, -0.06, 1.08, 0);
      grid(ctx, P, w, h, 1, pal, 0);
      ctx.fillStyle = pal.muted; ctx.font = "11px " + pal.mono; ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (var x = -6; x <= 6; x++) ctx.fillText(x, P.X(x), P.Y(0) + 4);
      // histogram
      if (S.z.length) {
        var bw = 0.25, bins = {}, n = S.z.length;
        S.z.forEach(function (z) { var v = S.mu + S.sigma * z, b = Math.floor(v / bw); bins[b] = (bins[b] || 0) + 1; });
        ctx.fillStyle = "rgba(139,124,255,.35)"; ctx.strokeStyle = "rgba(139,124,255,.7)"; ctx.lineWidth = 1;
        Object.keys(bins).forEach(function (b) {
          var x0 = b * bw, dens = bins[b] / (n * bw);
          var px = P.X(x0), pw = P.X(x0 + bw) - px, py = P.Y(dens);
          ctx.fillRect(px + 1, py, pw - 2, P.Y(0) - py); ctx.strokeRect(px + 1, py, pw - 2, P.Y(0) - py);
        });
      }
      // shaded region
      var a = S.mu - S.k * S.sigma, b2 = S.mu + S.k * S.sigma;
      ctx.beginPath(); ctx.moveTo(P.X(a), P.Y(0));
      for (var i = 0; i <= 200; i++) { var xx = a + (b2 - a) * i / 200; ctx.lineTo(P.X(xx), P.Y(pdf(xx))); }
      ctx.lineTo(P.X(b2), P.Y(0)); ctx.closePath(); ctx.fillStyle = pal.phaseA(.28); ctx.fill();
      curve(ctx, P, pdf, pal.phase, 3);
      // mu line
      ctx.setLineDash([5, 5]); ctx.strokeStyle = pal.text2; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(P.X(S.mu), P.Y(0)); ctx.lineTo(P.X(S.mu), P.Y(pdf(S.mu)) - 8); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, "μ = " + S.mu.toFixed(1), P.X(S.mu), P.Y(pdf(S.mu)) - 20, pal.text, pal, "center", true);
      label(ctx, PCT[S.k] + "%", P.X(S.mu), P.Y(pdf(S.mu) * 0.4), pal.text, pal, "center", true);
      // sigma ticks
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 1.5;
      [a, b2].forEach(function (v) { ctx.beginPath(); ctx.moveTo(P.X(v), P.Y(0)); ctx.lineTo(P.X(v), P.Y(pdf(v))); ctx.stroke(); });
    }
    function readout() {
      root.querySelector("#nd-pct").textContent = PCT[S.k] + "%";
      root.querySelector("#nd-rng").textContent = "[" + (S.mu - S.k * S.sigma).toFixed(1) + ", " + (S.mu + S.k * S.sigma).toFixed(1) + "]";
      if (S.z.length) {
        var xs = S.z.map(function (z) { return S.mu + S.sigma * z; }), m = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length;
        var v = xs.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / xs.length;
        root.querySelector("#nd-sm").textContent = m.toFixed(2); root.querySelector("#nd-ss").textContent = Math.sqrt(v).toFixed(2);
      } else { root.querySelector("#nd-sm").textContent = "–"; root.querySelector("#nd-ss").textContent = "–"; }
      api.redraw();
    }
    bindSlider(root, "nd-mu", f1, function (v) { S.mu = v; readout(); });
    bindSlider(root, "nd-sg", f2, function (v) { S.sigma = v; readout(); });
    OG.$$("#nd-k .chip", root).forEach(function (c) { c.addEventListener("click", function () { S.k = +c.dataset.k; OG.$$("#nd-k .chip", root).forEach(function (x) { x.classList.toggle("is-on", x === c); }); readout(); }); });
    root.querySelector("#nd-draw").addEventListener("click", function () {
      for (var i = 0; i < 1000; i++) { var u = 1 - Math.random(), v = Math.random(); S.z.push(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); }
      if (S.z.length > 20000) S.z = S.z.slice(-20000);
      readout(); OG.toast(S.z.length.toLocaleString() + " samples drawn");
    });
    root.querySelector("#nd-clear").addEventListener("click", function () { S.z = []; readout(); });
    readout();
  }

  /* ======================================================================
     D13 · Bayes medical test
     ====================================================================== */
  function bayes() {
    var root = document.getElementById("demo-bayes"); if (!root) return;
    var S = { prev: 1, sens: 90, fpr: 9, posOnly: false };
    // fixed pseudo-random permutation of 1000 seats
    var perm = [], i, seed = 42;
    for (i = 0; i < 1000; i++) perm.push(i);
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 999; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    root.innerHTML =
      '<p class="demo-desc">Each dot is one person in a group of 1,000. Adjust how common the disease is and how good the test is. Then ask: <em>of everyone who tests positive, how many are actually sick?</em></p>' +
      '<div class="demo-split"><div><div class="demo-stage"><canvas id="by-cv"></canvas></div>' +
      '<div class="legend"><span><i style="background:var(--red)"></i>sick, test + (true positive)</span><span><i style="border:2px solid var(--red)"></i>sick, test − (missed)</span><span><i style="background:var(--amber)"></i>healthy, test + (false alarm)</span><span><i style="background:var(--faint);opacity:.5"></i>healthy, test −</span></div></div>' +
      '<div class="demo-controls">' +
      slider("by-p", "prevalence (how common)", 0.1, 30, 0.1, 1, function (v) { return v.toFixed(1) + "%"; }) +
      slider("by-s", "sensitivity (catches sick)", 50, 100, 1, 90, function (v) { return v + "%"; }) +
      slider("by-f", "false-positive rate", 0, 30, 0.5, 9, function (v) { return v + "%"; }) +
      '<div><span class="lbl">P(sick | positive test)</span><div class="big-num" id="by-post">9.2%</div></div>' +
      '<button class="chip" id="by-pos" type="button">highlight positive tests only</button>' +
      "</div></div>" +
      '<div class="math-live" id="by-math"></div>' +
      '<div class="note-line" id="by-note"></div>';
    var api = OG.canvas(root.querySelector("#by-cv"), draw, { aspect: 40 / 25 * 1.0, maxHeight: 380, minHeight: 200 });
    function counts() {
      var sick = Math.round(S.prev / 100 * 1000), tp = Math.round(sick * S.sens / 100), fn = sick - tp, healthy = 1000 - sick, fp = Math.round(healthy * S.fpr / 100);
      return { sick: sick, tp: tp, fn: fn, healthy: healthy, fp: fp, tn: healthy - fp };
    }
    function draw(ctx, w, h) {
      var pal = OG.palette(), c = counts(), cols = 40, rows = 25, cw = w / cols, ch = h / rows, r = Math.min(cw, ch) * 0.34;
      var cat = new Array(1000);
      for (var k = 0; k < 1000; k++) cat[perm[k]] = k < c.tp ? 0 : k < c.sick ? 1 : k < c.sick + c.fp ? 2 : 3;
      for (var s = 0; s < 1000; s++) {
        var x = (s % cols + 0.5) * cw, y = (Math.floor(s / cols) + 0.5) * ch, t = cat[s];
        var dim = S.posOnly && (t === 1 || t === 3);
        ctx.globalAlpha = dim ? 0.12 : 1;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        if (t === 0) { ctx.fillStyle = pal.red; ctx.fill(); }
        else if (t === 1) { ctx.strokeStyle = pal.red; ctx.lineWidth = 1.6; ctx.stroke(); }
        else if (t === 2) { ctx.fillStyle = pal.amber; ctx.fill(); }
        else { ctx.fillStyle = pal.faint; ctx.globalAlpha = dim ? 0.08 : 0.45; ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    function update() {
      var p = S.prev / 100, se = S.sens / 100, fp = S.fpr / 100, c = counts();
      var post = (se * p) / (se * p + fp * (1 - p) || 1);
      root.querySelector("#by-post").textContent = (post * 100).toFixed(1) + "%";
      OG.tex(root.querySelector("#by-math"),
        "P(\\text{sick}\\mid +) = \\frac{P(+\\mid\\text{sick})\\,P(\\text{sick})}{P(+)} = \\frac{" + se.toFixed(2) + "\\times" + p.toFixed(3) + "}{" + se.toFixed(2) + "\\times" + p.toFixed(3) + " + " + fp.toFixed(3) + "\\times" + (1 - p).toFixed(3) + "} = " + (post * 100).toFixed(1) + "\\%", true);
      root.querySelector("#by-note").innerHTML = "Out of 1,000 people, <b>" + c.sick + "</b> are sick, and the test catches <b style='color:var(--red)'>" + c.tp + "</b> of them. Of the " + c.healthy + " healthy people, <b style='color:var(--amber)'>" + c.fp + "</b> get a false alarm. So of the " + (c.tp + c.fp) + " positive tests, only " + c.tp + " are truly sick: <b>" + (c.tp + c.fp ? (c.tp / (c.tp + c.fp) * 100).toFixed(1) : "0") + "%</b>. " +
        (post < 0.5 ? "When a condition is rare, false alarms from the large healthy group <b>outnumber</b> the true positives." : "Now the condition is common enough (or the test precise enough) that a positive result is quite reliable.");
      api.redraw();
    }
    bindSlider(root, "by-p", function (v) { return v.toFixed(1) + "%"; }, function (v) { S.prev = v; update(); });
    bindSlider(root, "by-s", function (v) { return v + "%"; }, function (v) { S.sens = v; update(); });
    bindSlider(root, "by-f", function (v) { return v + "%"; }, function (v) { S.fpr = v; update(); });
    root.querySelector("#by-pos").addEventListener("click", function (e) { S.posOnly = !S.posOnly; e.target.classList.toggle("is-on", S.posOnly); api.redraw(); });
    update();
  }

  /* ======================================================================
     D14 · Softmax & temperature
     ====================================================================== */
  function softmax() {
    var root = document.getElementById("demo-softmax"); if (!root) return;
    var TOK = ["Shire", "forest", "tavern", "mountain", "spaceship"], Z = [3.2, 2.1, 1.8, 0.6, -2.0], T = 1, tally = {};
    root.innerHTML =
      '<div class="sentence">"The hobbit walked back into the <b id="sm-blank">___</b>"</div>' +
      '<p class="demo-desc">A language model produces a raw score (logit) for each candidate next word. Softmax turns those scores into probabilities. Adjust the logits and the <b>temperature</b>, then sample to see how often each word gets picked.</p>' +
      '<div class="demo-split"><div><span class="lbl">Probabilities after softmax</span><div class="bars" id="sm-bars"></div>' +
      '<div class="readout"><div><span>top-word probability</span><b id="sm-top" class="hl">–</b></div><div><span>entropy (uncertainty)</span><b id="sm-ent">–</b></div></div></div>' +
      '<div class="demo-controls">' + slider("sm-t", "🌡️ temperature T", 0.05, 3, 0.05, 1, f2) +
      '<div class="tok-grid" id="sm-logits"></div></div></div>' +
      '<div class="btn-row" style="margin-top:16px"><button class="btn primary" id="sm-s1" type="button">Sample 1 word</button><button class="btn" id="sm-s20" type="button">Sample ×20</button><button class="btn" id="sm-clr" type="button">Clear</button>' +
      '<span class="chips" style="margin-left:auto"><button class="chip" data-t="0.1" type="button">T=0.1 (greedy)</button><button class="chip" data-t="1" type="button">T=1 (natural)</button><button class="chip" data-t="2.5" type="button">T=2.5 (chaotic)</button></span></div>' +
      '<div class="sample-strip" id="sm-strip"></div>' +
      '<div class="math-live" id="sm-math"></div>';
    var lg = root.querySelector("#sm-logits");
    TOK.forEach(function (t, i) {
      var d = OG.el("label", { class: "ctrl" }, '<div class="ctrl-row"><span class="mono">' + t + '</span><output>' + Z[i].toFixed(1) + '</output></div><input type="range" min="-4" max="6" step="0.1" value="' + Z[i] + '">');
      d.querySelector("input").addEventListener("input", function (e) { Z[i] = parseFloat(e.target.value); d.querySelector("output").textContent = Z[i].toFixed(1); update(); });
      lg.appendChild(d);
    });
    var bars = root.querySelector("#sm-bars");
    TOK.forEach(function (t) { bars.appendChild(OG.el("div", { class: "bar-row" }, '<span class="name">' + t + '</span><div class="bar-track"><div class="bar-fill"></div></div><span class="val">0%</span>')); });
    function probs() {
      var mx = Math.max.apply(null, Z), ex = Z.map(function (z) { return Math.exp((z - mx) / T); }), s = ex.reduce(function (a, b) { return a + b; }, 0);
      return ex.map(function (e) { return e / s; });
    }
    function update() {
      var p = probs(), rows = OG.$$(".bar-row", bars), top = 0;
      p.forEach(function (v, i) { rows[i].querySelector(".bar-fill").style.width = (v * 100) + "%"; rows[i].querySelector(".val").textContent = (v * 100).toFixed(1) + "%"; if (v > p[top]) top = i; });
      root.querySelector("#sm-top").textContent = TOK[top] + " · " + (p[top] * 100).toFixed(1) + "%";
      var H = -p.reduce(function (a, v) { return a + (v > 0 ? v * Math.log2(v) : 0); }, 0);
      root.querySelector("#sm-ent").textContent = H.toFixed(2) + " bits";
      var mxZ = Math.max.apply(null, Z), denom = Z.map(function (z) { return Math.exp(z / T); }).reduce(function (a, b) { return a + b; }, 0);
      OG.tex(root.querySelector("#sm-math"), "P(\\text{" + TOK[top] + "}) = \\frac{e^{" + Z[top].toFixed(1) + "/" + T.toFixed(2) + "}}{\\sum_j e^{z_j/" + T.toFixed(2) + "}} = \\frac{" + fmtBig(Math.exp(Z[top] / T)) + "}{" + fmtBig(denom) + "} = " + (p[top] * 100).toFixed(1) + "\\%", true);
      void mxZ;
    }
    function fmtBig(v) { return v >= 1e5 ? v.toExponential(2).replace("e+", "\\times10^{") + "}" : v >= 100 ? v.toFixed(0) : v.toFixed(2); }
    function sample(n) {
      var p = probs(), strip = root.querySelector("#sm-strip"), last;
      for (var k = 0; k < n; k++) {
        var r = Math.random(), acc = 0, pick = p.length - 1;
        for (var i = 0; i < p.length; i++) { acc += p[i]; if (r <= acc) { pick = i; break; } }
        tally[TOK[pick]] = (tally[TOK[pick]] || 0) + 1; last = TOK[pick];
      }
      strip.innerHTML = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }).map(function (t) { return "<span>" + t + " × " + tally[t] + "</span>"; }).join("");
      root.querySelector("#sm-blank").textContent = last;
    }
    var tS = bindSlider(root, "sm-t", f2, function (v) { T = v; update(); });
    OG.$$("[data-t]", root).forEach(function (b) { b.addEventListener("click", function () { T = parseFloat(b.dataset.t); tS.set(T); update(); }); });
    root.querySelector("#sm-s1").addEventListener("click", function () { sample(1); });
    root.querySelector("#sm-s20").addEventListener("click", function () { sample(20); });
    root.querySelector("#sm-clr").addEventListener("click", function () { tally = {}; root.querySelector("#sm-strip").innerHTML = ""; root.querySelector("#sm-blank").textContent = "___"; });
    update();
  }
})();
