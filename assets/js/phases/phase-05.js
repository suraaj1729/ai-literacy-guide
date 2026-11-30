/* ==========================================================================
   Phase 5 · The Transformer — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".kv-row{display:grid;grid-template-columns:62px 46px 1fr 38px 24px;gap:8px;align-items:center;padding:7px 10px;border-radius:9px;background:var(--solid);border:1px solid var(--border);margin:5px 0;font:600 12.5px/1 var(--font-mono)}",
    ".kv-row .sw{width:22px;height:22px;border-radius:7px;border:1px solid var(--border-strong)}",
    ".blend{display:flex;align-items:center;gap:14px;padding:14px;border-radius:12px;background:var(--solid);border:1px solid var(--border-strong)}",
    ".blend i{width:64px;height:64px;border-radius:14px;border:2px solid var(--border-strong);box-shadow:0 6px 24px rgba(0,0,0,.3)}",
    ".tokchips{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;padding:6px}",
    ".tokchips span{padding:7px 10px;border-radius:8px;font:600 13px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);cursor:pointer;transition:all .15s}",
    ".tokchips span.on{background:var(--grad-phase);color:#0b0b0f;border-color:transparent}",
    ".mat.heat > span{min-width:46px;font-size:12px}",
    ".mat.sm > span{min-width:34px;height:30px;font-size:11px}",
    ".arch-info{padding:16px 18px;border-radius:14px;background:var(--surface-2);border-left:3px solid var(--phase);min-height:180px}",
    ".arch-info h5{margin:0 0 8px;font:700 17px/1.3 var(--font-display);color:var(--text)}",
    ".arch-info p{font-size:14.5px;margin:0 0 8px}",
    ".arch-info code{white-space:normal}",
    "#ar-svg g[data-k]{cursor:pointer}",
    "#ar-svg g[data-k]:hover rect{filter:brightness(1.25)}",
    ".gen-line{font:500 18px/1.7 var(--font-serif);padding:14px 18px;border-radius:12px;background:var(--solid);border:1px solid var(--border);min-height:58px;color:var(--text)}",
    ".gen-line b{color:var(--phase);font-family:var(--font-mono);font-size:15px;padding:2px 6px;border-radius:6px;background:rgba(var(--phase-rgb),.14);animation:og-pop .35s ease}",
    ".tally{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
    ".tally span{padding:5px 9px;border-radius:7px;font:600 12px/1 var(--font-mono);background:rgba(var(--phase-rgb),.12);border:1px solid rgba(var(--phase-rgb),.35)}",
    ".bar-row.cut .name{text-decoration:line-through;opacity:.45}.bar-row.cut .val{opacity:.4}",
    ".bar-ghost{position:absolute;inset:0 auto 0 0;background:var(--surface-3);border-radius:6px}"
  ]);
  function heat(v, mx) { var t = OG.clamp(v / (mx || 1), -1, 1); return t >= 0 ? "rgba(var(--phase-rgb)," + (0.06 + 0.8 * t).toFixed(2) + ")" : "rgba(255,111,174," + (0.06 + 0.8 * -t).toFixed(2) + ")"; }
  function softmaxRow(r) { var m = Math.max.apply(null, r.filter(isFinite)), e = r.map(function (x) { return isFinite(x) ? Math.exp(x - m) : 0; }), s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (x) { return x / s; }); }
  function matmul(A, B) { return A.map(function (r) { return B[0].map(function (_, j) { return r.reduce(function (s, v, k) { return s + v * B[k][j]; }, 0); }); }); }
  function T(A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); }

  OG.onReady(function () { qkv(); selfattn(); heads(); arch(); posenc(); mask(); patterns(); autoreg(); sampling(); beam(); kvcache(); });

  /* ======================================================================
     Attention as soft lookup (colors as values)
     ====================================================================== */
  function qkv() {
    var MEM = [["ring", 20, [245, 196, 81]], ["dragon", 75, [248, 113, 113]], ["elf", 135, [52, 211, 153]], ["wizard", 190, [139, 124, 255]], ["sword", 250, [90, 169, 255]], ["hobbit", 310, [255, 138, 61]]];
    var root = MK.mount("demo-qkv",
      `<p class="demo-desc">A "memory" of six rows, each with a <b>key</b> (an arrow direction) and a <b>value</b> (here a color, so you can <em>see</em> the blend). <b>Drag the query arrow</b> (white). Scores are dot products q·k; softmax turns them into weights; the output is the weighted blend of values. Increase <b>sharpness</b> (like a larger ‖q‖) to approach a hard SQL-style lookup.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="qk-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("qk-s", "sharpness (query length)", 0.2, 8, 0.1, 2.5, f2)}
        <div class="chips"><button class="chip" id="qk-hard" type="button">hard lookup (SQL WHERE)</button></div>
        <div id="qk-rows"></div>
        <div class="blend"><i id="qk-out"></i><div><span class="lbl" style="margin:0 0 6px">attention output</span><span class="small" id="qk-desc"></span></div></div></div></div>`);
    if (!root) return;
    var S = { a: 40, s: 2.5, hard: false }, P;
    function keys() { return MEM.map(function (m) { var a = m[1] * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; }); }
    function compute() {
      var q = [Math.cos(S.a * Math.PI / 180) * S.s, Math.sin(S.a * Math.PI / 180) * S.s], K = keys();
      var sc = K.map(function (k) { return (q[0] * k[0] + q[1] * k[1]) / Math.SQRT2; }), w;
      if (S.hard) { var mi = sc.indexOf(Math.max.apply(null, sc)); w = sc.map(function (_, i) { return i === mi ? 1 : 0; }); } else w = softmaxRow(sc);
      var out = [0, 0, 0]; MEM.forEach(function (m, i) { for (var c = 0; c < 3; c++) out[c] += w[i] * m[2][c]; });
      return { q: q, sc: sc, w: w, out: out };
    }
    var api = OG.canvas(root.querySelector("#qk-cv"), function (ctx, w, h) {
      var pal = OG.palette(), R = compute(); P = MK.squareMapper(w, h, 1.35);
      ctx.beginPath(); ctx.arc(P.X(0), P.Y(0), P.sx, 0, Math.PI * 2); ctx.strokeStyle = pal.gridStrong; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
      keys().forEach(function (k, i) { var c = "rgb(" + MEM[i][2].join(",") + ")"; ctx.globalAlpha = 0.35 + 0.65 * R.w[i]; OG.arrow(ctx, P.X(0), P.Y(0), P.X(k[0]), P.Y(k[1]), c, 2 + 5 * R.w[i], 11); ctx.globalAlpha = 1; MK.text(ctx, "k:" + MEM[i][0], P.X(k[0] * 1.17), P.Y(k[1] * 1.17), c, pal, "center", 700, 11.5); });
      var ql = Math.min(1.25, 0.35 + S.s / 8), qa = S.a * Math.PI / 180;
      OG.arrow(ctx, P.X(0), P.Y(0), P.X(Math.cos(qa) * ql), P.Y(Math.sin(qa) * ql), pal.text, 3.5, 14);
      MK.dot(ctx, P.X(Math.cos(qa) * ql), P.Y(Math.sin(qa) * ql), 7, pal.text, null, pal.text); MK.text(ctx, "query", P.X(Math.cos(qa) * ql) + 10, P.Y(Math.sin(qa) * ql) - 12, pal.text, pal, "left", 700);
    }, { height: 340 });
    function upd() {
      var R = compute();
      root.querySelector("#qk-rows").innerHTML = '<div class="kv-row" style="background:transparent;border:0;color:var(--muted);font-size:10.5px"><span>KEY</span><span>SCORE</span><span>WEIGHT</span><span></span><span>VAL</span></div>' + MEM.map(function (m, i) { return '<div class="kv-row"><span>' + m[0] + "</span><span>" + f2(R.sc[i]) + '</span><div class="bar-track" style="height:14px"><div class="bar-fill" style="width:' + R.w[i] * 100 + '%"></div></div><span style="text-align:right;color:var(--phase)">' + (R.w[i] * 100).toFixed(0) + '%</span><i class="sw" style="background:rgb(' + m[2].join(",") + ')"></i></div>'; }).join("");
      root.querySelector("#qk-out").style.background = "rgb(" + R.out.map(Math.round).join(",") + ")";
      var top = R.w.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return b[0] - a[0]; });
      root.querySelector("#qk-desc").innerHTML = S.hard ? "Hard lookup returns <b>exactly one</b> row (" + MEM[top[0][1]][0] + "). Not differentiable, so it can't be learned with gradients." : "Mostly <b>" + MEM[top[0][1]][0] + "</b> (" + (top[0][0] * 100).toFixed(0) + "%) with some <b>" + MEM[top[1][1]][0] + "</b> (" + (top[1][0] * 100).toFixed(0) + "%) blended in.";
      api.redraw();
    }
    var cv = root.querySelector("#qk-cv"), drag = false;
    function mv(e) { var p = OG.pointer(cv, e); S.a = Math.atan2(P.iy(p.y), P.ix(p.x)) * 180 / Math.PI; upd(); }
    cv.addEventListener("pointerdown", function (e) { drag = true; cv.setPointerCapture(e.pointerId); mv(e); });
    cv.addEventListener("pointermove", function (e) { if (drag) mv(e); });
    cv.addEventListener("pointerup", function () { drag = false; });
    MK.bind(root, "qk-s", f2, function (v) { S.s = v; upd(); });
    MK.toggle(root.querySelector("#qk-hard"), false, function (on) { S.hard = on; upd(); });
    upd();
  }

  /* ======================================================================
     Self-attention step-by-step
     ====================================================================== */
  function selfattn() {
    var TOK = ["hobbit", "carried", "the", "ring"];
    var r = MK.rng(31), rnd = function () { return Math.round((r() * 2 - 1) * 1.9 * 10) / 10; };
    var X = [[0.9, 0.1, 0.8, -0.2], [0.1, 0.9, -0.3, 0.4], [-0.6, -0.2, 0.1, 0.1], [0.7, -0.1, 0.9, 0.6]];
    function mk(rows, cols) { var M = []; for (var i = 0; i < rows; i++) { var rr = []; for (var j = 0; j < cols; j++) rr.push(rnd()); M.push(rr); } return M; }
    var WQ = mk(4, 3), WK = mk(4, 3), WV = mk(4, 3);
    var STAGES = ["① Inputs X (4 tokens × d=4)", "② Project: Q = XW_Q, K = XW_K, V = XW_V", "③ Scores = QKᵀ", "④ Scale ÷ √3", "⑤ Softmax per row = attention weights", "⑥ Output = weights × V"];
    var root = MK.mount("demo-selfattn",
      `<p class="demo-desc">A real self-attention computation on 4 tokens with 4-dimensional embeddings and random weight matrices (d<sub>k</sub> = 3). Step through the stages. <b>Click a token</b> to follow its row: its query, its scores against every key, its weights and its output.</p>
      <div class="tokchips" id="sa-tok"></div>
      <div class="mk-row" style="margin-top:8px"><div class="btn-row"><button class="btn" id="sa-prev" type="button">← Back</button><button class="btn primary" id="sa-next" type="button">Next stage →</button></div><div class="chips"><button class="chip" id="sa-mask" type="button">causal mask</button></div></div>
      <div class="lbl" id="sa-stage" style="margin-top:14px;font-size:12px;color:var(--phase)"></div>
      <div class="demo-stage" style="overflow-x:auto"><div class="mat-row" id="sa-mats"></div></div>
      <div class="math-live" id="sa-math"></div>`);
    if (!root) return;
    var S = { st: 0, row: 3, mask: false };
    function compute() {
      var Q = matmul(X, WQ), K = matmul(X, WK), Vv = matmul(X, WV), Sc = matmul(Q, T(K));
      var Ss = Sc.map(function (rw, i) { return rw.map(function (v, j) { return S.mask && j > i ? -Infinity : v / Math.sqrt(3); }); });
      var A = Ss.map(softmaxRow), Z = matmul(A, Vv);
      return { Q: Q, K: K, V: Vv, Sc: Sc, Ss: Ss, A: A, Z: Z };
    }
    function grid(M, cap, opts) {
      opts = opts || {}; var mx = 0; M.forEach(function (rw) { rw.forEach(function (v) { if (isFinite(v)) mx = Math.max(mx, Math.abs(v)); }); });
      var s = '<div style="text-align:center"><div class="mat-br"><div class="mat heat' + (opts.sm ? " sm" : "") + '" style="--cols:' + M[0].length + '">';
      M.forEach(function (rw, i) { rw.forEach(function (v, j) { var hl = (opts.row && i === S.row) || (opts.col && opts.colIdx === j); s += '<span class="' + (hl ? "on" : "") + '" style="background:' + (isFinite(v) ? heat(v, mx) : "var(--bg)") + '">' + (isFinite(v) ? (opts.pct ? Math.round(v * 100) + "%" : v.toFixed(2)) : "−∞") + "</span>"; }); });
      return s + '</div></div><span class="mat-cap">' + cap + "</span></div>";
    }
    function op(t) { return '<span class="mat-op">' + t + "</span>"; }
    function render() {
      var C = compute(), st = S.st, h = "";
      root.querySelector("#sa-tok").innerHTML = TOK.map(function (t, i) { return '<span data-i="' + i + '" class="' + (i === S.row ? "on" : "") + '">' + t + "</span>"; }).join("");
      root.querySelector("#sa-stage").textContent = STAGES[st];
      if (st === 0) h = grid(X, "X (rows: " + TOK.join(", ") + ")", { row: 1 }) + op("·") + grid(WQ, "W_Q", { sm: 1 }) + grid(WK, "W_K", { sm: 1 }) + grid(WV, "W_V", { sm: 1 });
      if (st === 1) h = grid(C.Q, "Q (queries)", { row: 1 }) + grid(C.K, "K (keys)") + grid(C.V, "V (values)");
      if (st === 2) h = grid(C.Q, "Q", { row: 1 }) + op("×") + grid(T(C.K), "Kᵀ") + op("=") + grid(C.Sc, "scores QKᵀ (4×4)", { row: 1 });
      if (st === 3) h = grid(C.Ss, "scores ÷ √3" + (S.mask ? " + mask" : ""), { row: 1 });
      if (st === 4) h = grid(C.Ss, "scaled scores", { row: 1 }) + op("softmax →") + grid(C.A, "attention weights A (rows sum to 1)", { row: 1, pct: 1 });
      if (st === 5) h = grid(C.A, "A", { row: 1, pct: 1 }) + op("×") + grid(C.V, "V") + op("=") + grid(C.Z, "output Z: contextual vectors", { row: 1 });
      root.querySelector("#sa-mats").innerHTML = h;
      var i = S.row, tok = TOK[i], m = root.querySelector("#sa-math");
      if (st <= 1) OG.tex(m, "\\mathbf{q}_{\\text{" + tok + "}} = \\mathbf{x}_{\\text{" + tok + "}} W_Q = [" + C.Q[i].map(f2).join(",\\ ") + "]", true);
      if (st === 2) OG.tex(m, "\\text{score}(\\text{" + tok + "}, \\text{" + TOK[0] + "}) = \\mathbf{q}_{\\text{" + tok + "}} \\cdot \\mathbf{k}_{\\text{" + TOK[0] + "}} = " + C.Q[i].map(function (v, k) { return "(" + f2(v) + ")(" + f2(C.K[0][k]) + ")"; }).join(" + ") + " = " + f2(C.Sc[i][0]), true);
      if (st === 3) OG.tex(m, "\\frac{" + f2(C.Sc[i][0]) + "}{\\sqrt{3}} = " + (isFinite(C.Ss[i][0]) ? f2(C.Ss[i][0]) : "-\\infty"), true);
      if (st === 4) OG.tex(m, "\\text{" + tok + "} \\text{ attends: } " + TOK.map(function (t, j) { return "\\text{" + t + "}\\ " + Math.round(C.A[i][j] * 100) + "\\%"; }).join(",\\ "), true);
      if (st === 5) OG.tex(m, "\\mathbf{z}_{\\text{" + tok + "}} = \\sum_j a_{" + i + "j}\\,\\mathbf{v}_j = [" + C.Z[i].map(f2).join(",\\ ") + "]", true);
    }
    root.querySelector("#sa-tok").addEventListener("click", function (e) { if (e.target.dataset.i != null) { S.row = +e.target.dataset.i; render(); } });
    root.querySelector("#sa-next").addEventListener("click", function () { S.st = Math.min(5, S.st + 1); render(); });
    root.querySelector("#sa-prev").addEventListener("click", function () { S.st = Math.max(0, S.st - 1); render(); });
    MK.toggle(root.querySelector("#sa-mask"), false, function (on) { S.mask = on; render(); });
    render();
  }

  /* ======================================================================
     Attention heads (illustrative patterns)
     ====================================================================== */
  function heads() {
    var root = MK.mount("demo-heads",
      `<p class="demo-desc">Four heads with patterns like those found when researchers inspect trained transformers. <b>Hover (or tap) a word</b> to see where it attends: arc thickness = weight. Switch the last word between <i>tired</i> and <i>wide</i> and watch the coreference head move "it" from <b>animal</b> to <b>street</b>. <i class="muted">(Hand-built patterns for illustration.)</i></p>
      <div class="mk-row"><div class="chips" id="hd-h"></div><div class="chips" id="hd-v"></div></div>
      <div class="demo-stage" style="margin-top:12px"><canvas id="hd-arc"></canvas></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="hd-map"></canvas></div><div class="note-line" id="hd-note" style="margin-top:0"></div></div>`);
    if (!root) return;
    var S = { h: "coref", v: "tired", q: 7 };
    function toks() { return ["The", "animal", "didn't", "cross", "the", "street", "because", "it", "was", "too", S.v, "."]; }
    function matrix() {
      var n = 12, A = [];
      for (var i = 0; i < n; i++) { var r = new Array(n).fill(0.02); for (var j = i + 1; j < n; j++) r[j] = 0; A.push(r); }
      function add(i, j, w) { if (j <= i) A[i][j] += w; }
      for (i = 0; i < n; i++) {
        if (S.h === "prev") { add(i, Math.max(0, i - 1), 1); add(i, i, 0.25); }
        if (S.h === "coref") { add(i, i, 0.6); if (i === 7) add(7, S.v === "tired" ? 1 : 5, 2.5); if (i === 8 || i === 10) add(i, 7, 0.8), add(i, S.v === "tired" ? 1 : 5, 0.9); }
        if (S.h === "syntax") { add(i, i, 0.3); if (i === 3) { add(3, 1, 1.5); add(3, 2, 0.6); } if (i === 5) add(5, 3, 1.4); if (i === 8) add(8, 7, 1.5); if (i === 10) { add(10, 8, 1); add(10, 9, 0.6); } if (i === 1) add(1, 0, 0.8); if (i === 6) add(6, 3, 0.8); }
        if (S.h === "sink") { add(i, 0, 1.4); add(i, i, 0.3); }
      }
      return A.map(function (r) { var s = r.reduce(function (a, b) { return a + b; }, 0); return r.map(function (v) { return v / s; }); });
    }
    var NOTES = { prev: "<b>Previous-token head</b>: every word attends to the word right before it. These are found in early layers and help build local phrases (\"too tired\").", coref: "<b>Coreference head</b>: \"it\" attends strongly to the noun it refers to. Change the last word and the referent flips, because meaning is computed from context, not fixed rules.", syntax: "<b>Syntax head</b>: verbs attend to their subjects (\"cross\" → \"animal\", \"was\" → \"it\"). Some trained heads track grammatical relations like this.", sink: "<b>\"Attention sink\" head</b>: many heads park most of their attention on the first token when they have nothing useful to do, a well-documented quirk of trained LLMs." };
    var xs = [];
    var arc = OG.canvas(root.querySelector("#hd-arc"), function (ctx, w, h) {
      var pal = OG.palette(), t = toks(), A = matrix(), n = t.length; xs = [];
      ctx.font = "600 13px " + pal.mono; var tot = t.reduce(function (s, x) { return s + ctx.measureText(x).width + 18; }, 0), x = Math.max(8, (w - tot) / 2);
      t.forEach(function (tk) { var tw = ctx.measureText(tk).width + 18; xs.push([x, x + tw]); x += tw; });
      var base = h - 30;
      A[S.q].forEach(function (wt, j) { if (wt < 0.03) return; var x1 = (xs[S.q][0] + xs[S.q][1]) / 2, x2 = (xs[j][0] + xs[j][1]) / 2, mid = (x1 + x2) / 2, hh = Math.min(base - 10, Math.abs(x1 - x2) * 0.45 + 20); ctx.beginPath(); ctx.moveTo(x1, base - 14); ctx.quadraticCurveTo(mid, base - 14 - hh, x2, base - 14); ctx.strokeStyle = pal.phaseA(0.25 + 0.75 * wt); ctx.lineWidth = 1 + 10 * wt; ctx.stroke(); });
      t.forEach(function (tk, i) { var on = i === S.q; ctx.fillStyle = on ? pal.phase : pal.text2; ctx.font = (on ? "700 " : "600 ") + "13px " + pal.mono; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(tk, xs[i][0] + 9, base); });
    }, { height: 170 });
    var map = OG.canvas(root.querySelector("#hd-map"), function (ctx, w, h) {
      var pal = OG.palette(), t = toks(), A = matrix(), n = t.length, pad = 64, cs = Math.min((w - pad) / n, (h - pad) / n);
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { ctx.fillStyle = pal.phaseA(Math.min(1, A[i][j] * 1.6)); ctx.fillRect(pad + j * cs + 1, pad + i * cs + 1, cs - 2, cs - 2); }
      ctx.strokeStyle = pal.text; ctx.lineWidth = 2; ctx.strokeRect(pad, pad + S.q * cs, cs * n, cs);
      ctx.font = "500 10px " + pal.mono; ctx.fillStyle = pal.text2;
      t.forEach(function (tk, i) { ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(tk, pad - 4, pad + i * cs + cs / 2); ctx.save(); ctx.translate(pad + i * cs + cs / 2, pad - 4); ctx.rotate(-Math.PI / 3); ctx.textAlign = "left"; ctx.fillText(tk, 0, 0); ctx.restore(); });
    }, { height: 330 });
    function upd() { root.querySelector("#hd-note").innerHTML = NOTES[S.h] + "<br><br>The grid shows the full matrix (rows = query word, columns = attended word). It's lower-triangular because this is a causal (GPT-style) model."; arc.redraw(); map.redraw(); }
    var acv = root.querySelector("#hd-arc");
    function pick(e) { var p = OG.pointer(acv, e); xs.forEach(function (x, i) { if (p.x >= x[0] && p.x <= x[1]) S.q = i; }); upd(); }
    acv.addEventListener("mousemove", pick); acv.addEventListener("click", pick);
    MK.chips(root.querySelector("#hd-h"), [{ label: "head: previous token", value: "prev" }, { label: "head: coreference", value: "coref" }, { label: "head: syntax", value: "syntax" }, { label: "head: attention sink", value: "sink" }], "coref", function (v) { S.h = v; upd(); });
    MK.chips(root.querySelector("#hd-v"), [{ label: "…too tired", value: "tired" }, { label: "…too wide", value: "wide" }], "tired", function (v) { S.v = v; upd(); });
    upd();
  }

  /* ======================================================================
     Architecture explorer + parameter calculator
     ====================================================================== */
  function arch() {
    var INFO = {
      tok: ["Input tokens", "The prompt as token IDs (Phase 4), e.g. <code>[791, 22249, 374]</code>. Shape: <code>n</code> integers."],
      emb: ["Token embedding", "A learned lookup table of shape <code>vocab × d</code>. Each ID becomes a d-dimensional vector (d = 768 for GPT-2 small, 12,288 for GPT-3). Often the same matrix is reused (\"tied\") for the output layer."],
      pos: ["Positional information", "Adds order: learned position vectors (GPT-2) or rotations applied inside attention (RoPE, Llama). Without it, attention sees a bag of tokens."],
      ln1: ["LayerNorm (pre-attention)", "Normalizes each token's vector to mean 0 and variance 1, then applies a learned scale and shift. Keeps signals stable through very deep stacks. (Many recent models use the simpler RMSNorm.)"],
      attn: ["Masked multi-head self-attention", "Each token gathers information from itself and all <em>earlier</em> tokens via <code>softmax(QKᵀ/√d + mask)V</code>, in h heads. This is the only place tokens talk to each other."],
      add1: ["Residual add", "x + Attention(LN(x)). The sub-layer's output is <em>added</em> to the residual stream instead of replacing it, which gives gradients a highway and lets layers make incremental edits."],
      ln2: ["LayerNorm (pre-FFN)", "Normalizes again before the feed-forward sub-layer."],
      ffn: ["Feed-forward network", "Per-token MLP: <code>d → 4d → d</code> with GELU/SwiGLU. Roughly ⅔ of all parameters live here. It processes what attention gathered and appears to store much of the model's factual knowledge."],
      add2: ["Residual add", "h + FFN(LN(h)). The block's output becomes the next block's input. Blocks are identical in structure but each has its own weights."],
      stack: ["× N layers", "The block repeats: 12 (GPT-2 small), 96 (GPT-3), 80 (70B-class Llama models). Early layers capture syntax and local patterns; later layers capture more abstract semantics."],
      lnf: ["Final LayerNorm", "One last normalization of the final residual stream."],
      head: ["Unembedding (LM head)", "A linear layer <code>d → vocab</code> producing one logit per vocabulary token, for every position. During generation only the last position is used."],
      soft: ["Softmax → next-token probabilities", "Turns ~100k logits into a probability distribution. Training minimizes cross-entropy against the actual next token; generation samples from it (Section 5.4)."]
    };
    var root = MK.mount("demo-arch",
      `<div class="demo-split"><div class="demo-stage" style="padding:8px"><svg id="ar-svg" class="net-svg" viewBox="0 0 360 660"></svg></div>
      <div class="demo-controls" style="margin-top:0"><div class="arch-info" id="ar-info"></div>
        <span class="lbl" style="margin-top:6px">Parameter calculator ≈ 12·L·d² + V·d</span><div class="chips" id="ar-pre"></div>
        ${MK.slider("ar-L", "layers L", 1, 128, 1, 12)}${MK.slider("ar-d", "model width d", 128, 16384, 128, 768)}
        <div class="readout" style="margin-top:0"><div><span>parameters</span><b class="hl" id="ar-p"></b></div><div><span>weights in fp16</span><b id="ar-m"></b></div></div></div></div>`);
    if (!root) return;
    var S = { sel: "attn", L: 12, d: 768, V: 50257 };
    function box(k, x, y, w, h, label, col) { var on = S.sel === k; return '<g data-k="' + k + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="' + (on ? "rgba(var(--phase-rgb),.25)" : "var(--solid-2)") + '" stroke="' + (on ? "rgb(var(--phase-rgb))" : col) + '" stroke-width="' + (on ? 2.5 : 1.5) + '"/><text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4.5) + '" fill="var(--text)" font-family="var(--font-sans)" font-size="13" font-weight="600" text-anchor="middle">' + label + "</text></g>"; }
    function arrowUp(x, y1, y2) { return '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + (y2 + 6) + '" stroke="var(--text-2)" stroke-width="1.6"/><polygon points="' + (x - 5) + "," + (y2 + 8) + " " + x + "," + y2 + " " + (x + 5) + "," + (y2 + 8) + '" fill="var(--text-2)"/>'; }
    function draw() {
      var s = "", cx = 180;
      s += box("soft", 90, 10, 180, 36, "Softmax → P(next)", "var(--green)") + arrowUp(cx, 82, 48);
      s += box("head", 90, 84, 180, 36, "Linear (LM head)", "var(--violet)") + arrowUp(cx, 156, 122);
      s += box("lnf", 90, 158, 180, 32, "Final LayerNorm", "var(--border-strong)") + arrowUp(cx, 212, 192);
      s += '<g data-k="stack"><rect x="36" y="214" width="288" height="332" rx="16" fill="rgba(var(--phase-rgb),.05)" stroke="rgba(var(--phase-rgb),.5)" stroke-dasharray="6 5" stroke-width="1.5"/><text x="312" y="236" fill="rgb(var(--phase-rgb))" font-family="var(--font-mono)" font-size="14" font-weight="700" text-anchor="end">× N</text></g>';
      s += box("add2", 150, 226, 60, 30, "⊕", "var(--border-strong)") + arrowUp(cx, 278, 258);
      s += box("ffn", 90, 280, 180, 38, "Feed-Forward (MLP)", "var(--cyan)") + arrowUp(cx, 342, 320);
      s += box("ln2", 90, 344, 180, 30, "LayerNorm", "var(--border-strong)") + arrowUp(cx, 396, 376);
      s += box("add1", 150, 398, 60, 30, "⊕", "var(--border-strong)") + arrowUp(cx, 450, 430);
      s += box("attn", 70, 450, 220, 40, "Masked Multi-Head Attention", "var(--pink)");
      s += arrowUp(cx, 506, 492) + box("ln1", 90, 506, 180, 28, "LayerNorm", "var(--border-strong)");
      s += '<path d="M60 560 L60 243 L148 243" fill="none" stroke="var(--faint)" stroke-width="1.6" stroke-dasharray="4 4"/><path d="M48 560 L48 413 L148 413" fill="none" stroke="var(--faint)" stroke-width="1.6" stroke-dasharray="4 4"/><text x="40" y="330" fill="var(--muted)" font-family="var(--font-mono)" font-size="10" transform="rotate(-90 40 330)">residual stream</text>';
      s += arrowUp(cx, 572, 536);
      s += box("emb", 50, 574, 150, 34, "Token Embedding", "var(--amber)") + box("pos", 210, 574, 110, 34, "+ Position", "var(--amber)") + arrowUp(cx, 626, 610);
      s += box("tok", 110, 626, 140, 26, "token IDs", "var(--border-strong)");
      root.querySelector("#ar-svg").innerHTML = s;
      var inf = INFO[S.sel]; root.querySelector("#ar-info").innerHTML = "<h5>" + inf[0] + "</h5><p>" + inf[1] + "</p>";
    }
    function calc() { var p = 12 * S.L * S.d * S.d + S.V * S.d; root.querySelector("#ar-p").textContent = p >= 1e9 ? (p / 1e9).toFixed(1) + "B" : (p / 1e6).toFixed(0) + "M"; var gb = p * 2 / 1e9; root.querySelector("#ar-m").textContent = gb >= 1 ? gb.toFixed(1) + " GB" : (gb * 1000).toFixed(0) + " MB"; }
    root.querySelector("#ar-svg").addEventListener("click", function (e) { var g = e.target.closest("g[data-k]"); if (g) { S.sel = g.dataset.k; draw(); } });
    var Ls = MK.bind(root, "ar-L", null, function (v) { S.L = v; calc(); }), Ds = MK.bind(root, "ar-d", null, function (v) { S.d = v; calc(); });
    MK.chips(root.querySelector("#ar-pre"), [{ label: "GPT-2 small", value: [12, 768, 50257] }, { label: "GPT-2 XL", value: [48, 1600, 50257] }, { label: "GPT-3", value: [96, 12288, 50257] }, { label: "7B-class", value: [32, 4096, 32000] }], null, function (v) { S.L = v[0]; S.d = v[1]; S.V = v[2]; Ls.set(v[0]); Ds.set(v[1]); calc(); });
    draw(); calc();
  }

  /* ======================================================================
     Positional encoding explorer
     ====================================================================== */
  function posenc() {
    var root = MK.mount("demo-posenc",
      `<p class="demo-desc">Left: the sinusoidal encoding matrix. Each row is a position, each column a dimension; low dimensions oscillate fast, high dimensions slowly, like the second, minute and hour hands of a clock. Right: the dot product between the selected position's encoding and every other position's. Similar for neighbors, decaying with distance, so the model can infer <em>relative</em> position.</p>
      <div class="grid-2" style="margin:0"><div class="demo-stage"><canvas id="pe-map"></canvas></div><div class="demo-stage"><canvas id="pe-sim"></canvas></div></div>
      <div class="demo-controls">${MK.slider("pe-p", "selected position", 0, 63, 1, 20)}</div>`);
    if (!root) return;
    var N = 64, D = 64, sel = 20;
    function pe(p, i) { var k = Math.floor(i / 2), a = p / Math.pow(10000, 2 * k / D); return i % 2 ? Math.cos(a) : Math.sin(a); }
    var PE = []; for (var p = 0; p < N; p++) { var r = []; for (var i = 0; i < D; i++) r.push(pe(p, i)); PE.push(r); }
    var m = OG.canvas(root.querySelector("#pe-map"), function (ctx, w, h) {
      var pal = OG.palette(), cw = (w - 30) / D, ch = (h - 20) / N;
      for (var p = 0; p < N; p++) for (var i = 0; i < D; i++) { var v = PE[p][i]; ctx.fillStyle = v >= 0 ? "rgba(" + getComputedStyle(document.body).getPropertyValue("--phase-rgb") + "," + (0.1 + 0.85 * v) + ")" : "rgba(255,111,174," + (0.1 + 0.85 * -v) + ")"; ctx.fillRect(30 + i * cw, p * ch, cw + 0.5, ch + 0.5); }
      ctx.strokeStyle = pal.text; ctx.lineWidth = 2; ctx.strokeRect(30, sel * ch, w - 30, ch);
      MK.text(ctx, "pos ↓", 2, 10, pal.muted, pal, "left", 500, 10); MK.text(ctx, "dimension →", w - 4, h - 7, pal.muted, pal, "right", 500, 10);
    }, { height: 300 });
    var s = OG.canvas(root.querySelector("#pe-sim"), function (ctx, w, h) {
      var pal = OG.palette(), sims = PE.map(function (r) { return r.reduce(function (a, v, i) { return a + v * PE[sel][i]; }, 0); }), mx = D / 2;
      var P = MK.mapper(w, h, -1, N, -mx * 0.35, mx * 1.08, 0); MK.line(ctx, 0, P.Y(0), w, P.Y(0), pal.gridStrong);
      ctx.beginPath(); sims.forEach(function (v, i) { i ? ctx.lineTo(P.X(i), P.Y(v)) : ctx.moveTo(P.X(i), P.Y(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.4; ctx.stroke();
      MK.dot(ctx, P.X(sel), P.Y(sims[sel]), 6, pal.text); MK.text(ctx, "PE(" + sel + ") · PE(p)", 8, 14, pal.text2, pal, "left", 600, 11); MK.text(ctx, "position p →", w - 6, h - 8, pal.muted, pal, "right", 500, 10);
    }, { height: 300 });
    MK.bind(root, "pe-p", null, function (v) { sel = v; m.redraw(); s.redraw(); });
  }

  /* ======================================================================
     Causal mask
     ====================================================================== */
  function mask() {
    var TOK = ["The", "hobbit", "carried", "the", "ring", "."];
    var root = MK.mount("demo-mask",
      `<p class="demo-desc">Raw attention scores for 6 tokens (left) and the resulting softmax weights (right). Turn the <b>causal mask</b> on: future positions become −∞ and get exactly 0% weight. Hover a row to see what that token is allowed to see, and what it's being trained to predict.</p>
      <div class="chips"><button class="chip is-on" id="mk-on" type="button">causal mask ON</button></div>
      <div class="demo-stage" style="margin-top:12px;overflow-x:auto"><div class="mat-row" id="mk-m"></div></div>
      <div class="note-line" id="mk-note"></div>`);
    if (!root) return;
    var r = MK.rng(8), SC = TOK.map(function () { return TOK.map(function () { return Math.round((MK.randn(r) * 1.2) * 10) / 10; }); }), S = { on: true, row: 2 };
    function render() {
      var M = SC.map(function (rw, i) { return rw.map(function (v, j) { return S.on && j > i ? -Infinity : v; }); }), A = M.map(softmaxRow);
      function g(X, pct, cap) { var s = '<div style="text-align:center"><div class="mat-br"><div class="mat heat" style="--cols:6">'; X.forEach(function (rw, i) { rw.forEach(function (v, j) { s += '<span data-i="' + i + '" class="' + (i === S.row ? "on" : "") + '" style="background:' + (isFinite(v) ? (pct ? "rgba(var(--phase-rgb)," + (0.06 + 0.9 * v) + ")" : heat(v, 3)) : "var(--bg)") + '">' + (isFinite(v) ? (pct ? Math.round(v * 100) + "%" : v.toFixed(1)) : "−∞") + "</span>"; }); }); return s + '</div></div><span class="mat-cap">' + cap + "</span></div>"; }
      root.querySelector("#mk-m").innerHTML = '<div style="display:grid;gap:5px;font:600 11px/1 var(--font-mono);color:var(--muted);text-align:right;padding-top:6px">' + TOK.map(function (t) { return '<span style="height:38px;display:grid;align-items:center">' + t + "</span>"; }).join("") + "</div>" + g(M, false, "scores + mask") + '<span class="mat-op">softmax →</span>' + g(A, true, "attention weights");
      var i = S.row;
      root.querySelector("#mk-note").innerHTML = "Row <b>\"" + TOK[i] + "\"</b> " + (S.on ? "can see: <b>" + TOK.slice(0, i + 1).join(" ") + "</b>, and during training it learns to predict the next token: <b>\"" + (TOK[i + 1] || "&lt;eos&gt;") + "\"</b>. All 6 positions are trained in parallel in one pass." : "sees <b>every</b> token, including the future. Fine for BERT-style understanding, but for next-token training it would be cheating: the answer \"" + (TOK[i + 1] || "&lt;eos&gt;") + "\" is visible.");
      OG.$$("#mk-m span[data-i]", root).forEach(function (s) { s.addEventListener("mouseenter", function () { S.row = +s.dataset.i; render(); }); });
    }
    MK.toggle(root.querySelector("#mk-on"), true, function (on) { S.on = on; root.querySelector("#mk-on").textContent = "causal mask " + (on ? "ON" : "OFF"); render(); });
    render();
  }

  /* ======================================================================
     Family attention patterns
     ====================================================================== */
  function patterns() {
    var TOK = ["The", "hobbit", "carried", "the", "ring"];
    var FAM = {
      bert: ["Encoder-only · BERT", function () { return true; }, "<b>Masked LM.</b> Input: <code>The hobbit [MASK] the ring</code>. Using context from <em>both</em> sides (\"hobbit … the ring\") it predicts <b>carried</b>. Only the ~15% masked positions give a training signal."],
      gpt: ["Decoder-only · GPT / Claude / Llama", function (i, j) { return j <= i; }, "<b>Causal LM.</b> Every position predicts its next token: The→hobbit, hobbit→carried, carried→the, the→ring. <b>100% of positions</b> give a training signal, and the same structure generates text."],
      t5: ["Encoder-decoder · T5 / BART", function (i, j, src) { return src ? true : j <= i; }, "<b>Span corruption.</b> The encoder reads <code>The hobbit &lt;X&gt; the ring</code> bidirectionally; the decoder generates <code>&lt;X&gt; carried</code> causally, using <b>cross-attention</b> to look at the encoder."]
    };
    var root = MK.mount("demo-patterns",
      `<div class="chips" id="pt-f"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="pt-cv"></canvas></div><div class="demo-controls" style="margin-top:0"><div class="arch-info" id="pt-info"></div></div></div>`);
    if (!root) return;
    var S = { f: "gpt" };
    var api = OG.canvas(root.querySelector("#pt-cv"), function (ctx, w, h) {
      var pal = OG.palette(), n = TOK.length, pad = 70, two = S.f === "t5", cs = Math.min((two ? (w - pad * 2) / 2 : w - pad - 10) / n, (h - pad - 10) / n);
      function grid(ox, fn, title, src) {
        MK.text(ctx, title, ox + cs * n / 2, 16, pal.text2, pal, "center", 600, 11.5);
        for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { var ok = fn(i, j, src); ctx.fillStyle = ok ? pal.phaseA(.75) : pal.grid; ctx.fillRect(ox + j * cs + 2, pad + i * cs + 2, cs - 4, cs - 4); }
        ctx.font = "500 10.5px " + pal.mono; ctx.fillStyle = pal.text2;
        TOK.forEach(function (t, i) { ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(t, ox - 5, pad + i * cs + cs / 2); ctx.save(); ctx.translate(ox + i * cs + cs / 2, pad - 5); ctx.rotate(-Math.PI / 4); ctx.textAlign = "left"; ctx.fillText(t, 0, 0); ctx.restore(); });
      }
      if (two) { grid(pad, FAM.t5[1], "encoder self-attn", true); grid(pad * 1.6 + cs * n, function (i, j) { return j <= i; }, "decoder self-attn", false); }
      else grid(pad, FAM[S.f][1], S.f === "bert" ? "bidirectional (all see all)" : "causal (lower triangle)", false);
    }, { height: 330 });
    function upd() { root.querySelector("#pt-info").innerHTML = "<h5>" + FAM[S.f][0] + "</h5><p>" + FAM[S.f][2] + "</p><p class='small muted'>Filled cell (row i, column j) = token i may attend to token j.</p>"; api.redraw(); }
    MK.chips(root.querySelector("#pt-f"), [{ label: "BERT (encoder)", value: "bert" }, { label: "GPT (decoder)", value: "gpt" }, { label: "T5 (enc-dec)", value: "t5" }], "gpt", function (v) { S.f = v; upd(); });
    upd();
  }

  /* ======================================================================
     Autoregressive loop
     ====================================================================== */
  var LM = {
    "<bos>": { The: 3 }, The: { wizard: 2.5, hobbit: 2.3, ring: 1.6, dragon: 0.6 }, wizard: { raised: 2.4, spoke: 2.0, smiled: 1.2, vanished: 0.8 }, hobbit: { carried: 2.2, walked: 2.0, ate: 1.6, slept: 0.8 },
    ring: { glowed: 2.3, was: 1.9, fell: 1.2 }, dragon: { roared: 2.2, slept: 1.8 }, raised: { his: 3, the: 1 }, his: { staff: 2.6, hand: 1.7, voice: 1.2 }, staff: { ".": 2.2, high: 1.6, and: 0.9 }, hand: { ".": 2, slowly: 1.3 }, voice: { ".": 2.4 },
    spoke: { softly: 1.8, to: 2.2 }, to: { the: 2.8 }, the: { hobbit: 2, ring: 1.8, elves: 1.2, mountain: 1.3 }, smiled: { ".": 2, warmly: 1.5 }, vanished: { ".": 2.6 }, carried: { the: 3 }, walked: { to: 2.2, home: 1.6, slowly: 1 },
    ate: { breakfast: 2.4, again: 1.2 }, breakfast: { ".": 2.5, again: 1.2 }, slept: { ".": 2.4, soundly: 1.6 }, glowed: { ".": 1.8, brightly: 1.8 }, was: { heavy: 2.2, golden: 1.7, dangerous: 1.5 }, fell: { ".": 2 }, roared: { ".": 2.3 },
    mountain: { ".": 2.4 }, elves: { ".": 2.2, sang: 1.6 }, sang: { ".": 2.5 }, high: { ".": 2.5 }, slowly: { ".": 2.5 }, home: { ".": 2.5 }, again: { ".": 2.5 }, softly: { ".": 2.5 }, warmly: { ".": 2.5 }, soundly: { ".": 2.5 }, brightly: { ".": 2.5 },
    heavy: { ".": 2.5 }, golden: { ".": 2.5 }, dangerous: { ".": 2.5 }, and: { vanished: 2, smiled: 1.5 }, ".": { "<eos>": 3 }
  };
  function autoreg() {
    var root = MK.mount("demo-autoreg",
      `<p class="demo-desc">A toy "model" (a lookup table standing in for the transformer) generates one token per step. Each step: run a <b>forward pass</b> over the whole sequence → get <b>logits</b> for candidate next tokens → softmax → <b>pick</b> one → append → repeat until <code>&lt;eos&gt;</code>. This is exactly why chat responses <em>stream</em> token by token.</p>
      <div class="gen-line" id="ar-line"></div>
      <div class="mk-row" style="margin-top:12px"><div class="btn-row"><button class="btn primary" id="ar-step" type="button">Generate next token →</button><button class="btn" id="ar-run" type="button">▶ Run to &lt;eos&gt;</button><button class="btn" id="ar-reset" type="button">↺ Reset</button></div><div class="chips" id="ar-mode"></div></div>
      <div class="demo-split" style="margin-top:14px"><div><span class="lbl" id="ar-ctx"></span><div class="bars" id="ar-bars"></div></div>
      <div class="readout" style="margin-top:0"><div><span>forward passes</span><b id="ar-fp" class="hl">0</b></div><div><span>tokens in context</span><b id="ar-n"></b></div><div><span>last pick</span><b id="ar-last">–</b></div></div></div>`);
    if (!root) return;
    var S = { seq: ["<bos>", "The"], fp: 0, mode: "sample", done: false };
    function dist() { var last = S.seq[S.seq.length - 1], tab = LM[last] || { ".": 2 }, ks = Object.keys(tab), p = softmaxRow(ks.map(function (k) { return tab[k]; })); return ks.map(function (k, i) { return { t: k, z: tab[k], p: p[i] }; }).sort(function (a, b) { return b.p - a.p; }); }
    function render(pick) {
      root.querySelector("#ar-line").innerHTML = S.seq.slice(1).map(function (t, i, arr) { return i === arr.length - 1 && pick ? "<b>" + OG.esc(t) + "</b>" : OG.esc(t); }).join(" ").replace(/ \./g, ".").replace(/ (<b>)?\.(<\/b>)?/g, "$1.$2") || "…";
      var d = S.done ? [] : dist();
      root.querySelector("#ar-ctx").innerHTML = S.done ? "Generation finished: &lt;eos&gt; reached." : "logits → softmax for the token after <code>" + OG.esc(S.seq[S.seq.length - 1]) + "</code>";
      root.querySelector("#ar-bars").innerHTML = d.map(function (x) { return '<div class="bar-row"><span class="name">' + OG.esc(x.t) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + x.p * 100 + '%"></div></div><span class="val">z=' + x.z.toFixed(1) + " · " + (x.p * 100).toFixed(0) + "%</span></div>"; }).join("");
      root.querySelector("#ar-fp").textContent = S.fp; root.querySelector("#ar-n").textContent = S.seq.length;
    }
    function step() {
      if (S.done) return false;
      var d = dist(), pick = d[0].t;
      if (S.mode === "sample") { var r = Math.random(), acc = 0; for (var i = 0; i < d.length; i++) { acc += d[i].p; if (r <= acc) { pick = d[i].t; break; } } }
      S.fp++; root.querySelector("#ar-last").textContent = pick;
      if (pick === "<eos>") { S.done = true; render(); return false; }
      S.seq.push(pick); render(true); return true;
    }
    MK.chips(root.querySelector("#ar-mode"), [{ label: "sampling", value: "sample" }, { label: "greedy", value: "greedy" }], "sample", function (v) { S.mode = v; });
    root.querySelector("#ar-step").addEventListener("click", step);
    var tm; root.querySelector("#ar-run").addEventListener("click", function () { clearInterval(tm); tm = setInterval(function () { if (!step()) clearInterval(tm); }, 450); });
    root.querySelector("#ar-reset").addEventListener("click", function () { clearInterval(tm); S.seq = ["<bos>", "The"]; S.fp = 0; S.done = false; root.querySelector("#ar-last").textContent = "–"; render(); });
    render();
  }

  /* ======================================================================
     Sampling lab
     ====================================================================== */
  function sampling() {
    var C = [["staff", 3.2], ["hand", 2.6], ["voice", 2.2], ["sword", 1.7], ["eyebrows", 1.5], ["glass", 1.1], ["head", 1.0], ["arm", 0.9], ["wand", 0.6], ["banana", -1.0], ["keyboard", -1.8], ["spaceship", -2.5]];
    var root = MK.mount("demo-sampling",
      `<div class="gen-line">"The wizard raised his <b id="sl-w">___</b>"</div>
      <p class="demo-desc" style="margin-top:12px">Twelve candidate tokens with their logits. Temperature reshapes the distribution; <b>top-k</b> and <b>top-p</b> cut off the tail (struck-out tokens can never be sampled). The faint bar is the original T = 1 probability; the bright bar is what actually gets sampled.</p>
      <div class="demo-split"><div class="bars" id="sl-bars"></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("sl-t", "temperature T", 0.05, 2.5, 0.05, 1, f2)}${MK.slider("sl-k", "top-k", 1, 12, 1, 12)}${MK.slider("sl-p", "top-p", 0.05, 1, 0.01, 1, f2)}
        <div class="btn-row"><button class="btn primary" id="sl-1" type="button">Sample</button><button class="btn" id="sl-20" type="button">×20</button><button class="btn" id="sl-c" type="button">Clear</button></div>
        <div class="readout" style="margin-top:0"><div><span>tokens kept</span><b id="sl-kept" class="hl"></b></div><div><span>entropy</span><b id="sl-ent"></b></div></div>
        <div class="chips" id="sl-pre"></div></div></div>
      <div class="tally" id="sl-tally"></div>`);
    if (!root) return;
    var S = { T: 1, k: 12, p: 1, tally: {} }, sl = {};
    function final() {
      var base = softmaxRow(C.map(function (c) { return c[1]; })), q = softmaxRow(C.map(function (c) { return c[1] / S.T; }));
      var idx = q.map(function (v, i) { return i; }).sort(function (a, b) { return q[b] - q[a]; }), keep = {}, cum = 0;
      for (var r = 0; r < idx.length; r++) { if (r >= S.k) break; if (cum >= S.p && r > 0) break; keep[idx[r]] = 1; cum += q[idx[r]]; }
      var z = 0; Object.keys(keep).forEach(function (i) { z += q[i]; });
      return C.map(function (c, i) { return { t: c[0], base: base[i], f: keep[i] ? q[i] / z : 0, keep: !!keep[i] }; });
    }
    function render() {
      var F = final(), H = -F.reduce(function (a, x) { return a + (x.f > 0 ? x.f * Math.log2(x.f) : 0); }, 0);
      root.querySelector("#sl-bars").innerHTML = F.map(function (x) { return '<div class="bar-row' + (x.keep ? "" : " cut") + '"><span class="name">' + x.t + '</span><div class="bar-track"><div class="bar-ghost" style="width:' + x.base * 100 + '%"></div><div class="bar-fill" style="width:' + x.f * 100 + '%;position:relative"></div></div><span class="val">' + (x.f * 100).toFixed(1) + "%</span></div>"; }).join("");
      root.querySelector("#sl-kept").textContent = F.filter(function (x) { return x.keep; }).length + " / 12"; root.querySelector("#sl-ent").textContent = H.toFixed(2) + " bits";
      root.querySelector("#sl-tally").innerHTML = Object.keys(S.tally).sort(function (a, b) { return S.tally[b] - S.tally[a]; }).map(function (k) { return "<span>" + k + " × " + S.tally[k] + "</span>"; }).join("");
    }
    function sample(n) { var F = final(), last; for (var k = 0; k < n; k++) { var r = Math.random(), acc = 0, pick = F[0].t; for (var i = 0; i < F.length; i++) { acc += F[i].f; if (r <= acc && F[i].f > 0) { pick = F[i].t; break; } } S.tally[pick] = (S.tally[pick] || 0) + 1; last = pick; } root.querySelector("#sl-w").textContent = last; render(); }
    sl.T = MK.bind(root, "sl-t", f2, function (v) { S.T = v; render(); }); sl.k = MK.bind(root, "sl-k", null, function (v) { S.k = v; render(); }); sl.p = MK.bind(root, "sl-p", f2, function (v) { S.p = v; render(); });
    MK.chips(root.querySelector("#sl-pre"), [{ label: "greedy", value: [0.05, 1, 1] }, { label: "focused", value: [0.5, 12, 0.9] }, { label: "default-ish", value: [1, 40, 0.95] }, { label: "creative", value: [1.4, 12, 1] }, { label: "chaos", value: [2.5, 12, 1] }], null, function (v) { S.T = v[0]; S.k = Math.min(12, v[1]); S.p = v[2]; sl.T.set(S.T); sl.k.set(S.k); sl.p.set(S.p); render(); });
    root.querySelector("#sl-1").addEventListener("click", function () { sample(1); }); root.querySelector("#sl-20").addEventListener("click", function () { sample(20); });
    root.querySelector("#sl-c").addEventListener("click", function () { S.tally = {}; root.querySelector("#sl-w").textContent = "___"; render(); });
    render();
  }

  /* ======================================================================
     Greedy vs beam search
     ====================================================================== */
  function beam() {
    var TREE = { t: "The", c: [{ t: "nice", p: 0.5, c: [{ t: "woman", p: 0.4 }, { t: "house", p: 0.3 }, { t: "guy", p: 0.3 }] }, { t: "dog", p: 0.4, c: [{ t: "has", p: 0.9 }, { t: "runs", p: 0.05 }, { t: "barks", p: 0.05 }] }, { t: "car", p: 0.1, c: [{ t: "is", p: 0.6 }, { t: "drives", p: 0.3 }, { t: "turns", p: 0.1 }] }] };
    var root = MK.mount("demo-beam",
      `<p class="demo-desc"><b>Greedy</b> commits to the best token at each step: "nice" (0.5) looks best now, but leads to at most 0.5 × 0.4 = <b>0.20</b>. <b>Beam search</b> keeps the top-B partial sequences alive and finds "The dog has" = 0.4 × 0.9 = <b>0.36</b>. Change the beam width.</p>
      <div class="demo-split"><div class="demo-stage" style="padding:8px"><svg id="bm-svg" class="net-svg" viewBox="0 0 520 330"></svg></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("bm-b", "beam width B", 1, 3, 1, 1)}<div class="note-line" id="bm-note" style="margin-top:0"></div></div></div>`);
    if (!root) return;
    var B = 1;
    function draw() {
      var l1 = TREE.c.map(function (c, i) { return { n: c, i: i, s: c.p }; }).sort(function (a, b) { return b.s - a.s; }).slice(0, B), keep1 = {}; l1.forEach(function (x) { keep1[x.i] = 1; });
      var cand = []; l1.forEach(function (x) { x.n.c.forEach(function (c, j) { cand.push({ i: x.i, j: j, s: x.s * c.p, seq: "The " + x.n.t + " " + c.t }); }); });
      cand.sort(function (a, b) { return b.s - a.s; }); var best = cand[0], keep2 = {}; cand.slice(0, B).forEach(function (c) { keep2[c.i + "," + c.j] = 1; });
      var s = '<circle cx="40" cy="165" r="26" fill="var(--solid-2)" stroke="var(--text-2)" stroke-width="2"/><text x="40" y="170" fill="var(--text)" font-size="13" font-family="var(--font-mono)" text-anchor="middle">The</text>';
      TREE.c.forEach(function (c, i) {
        var y1 = 60 + i * 105, on1 = keep1[i];
        s += '<line x1="66" y1="165" x2="184" y2="' + y1 + '" stroke="' + (on1 ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '" stroke-width="' + (on1 ? 3 : 1.4) + '"/><text x="120" y="' + ((165 + y1) / 2 - 6) + '" fill="var(--text-2)" font-size="11" font-family="var(--font-mono)">' + c.p + "</text>";
        s += '<rect x="186" y="' + (y1 - 16) + '" width="74" height="32" rx="9" fill="' + (on1 ? "rgba(var(--phase-rgb),.18)" : "var(--solid)") + '" stroke="' + (on1 ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '"/><text x="223" y="' + (y1 + 5) + '" fill="var(--text)" font-size="13" font-family="var(--font-mono)" text-anchor="middle">' + c.t + "</text>";
        c.c.forEach(function (d, j) {
          var y2 = y1 - 32 + j * 32, on2 = keep2[i + "," + j], isBest = best.i === i && best.j === j;
          s += '<line x1="260" y1="' + y1 + '" x2="352" y2="' + y2 + '" stroke="' + (isBest ? "var(--green)" : on2 ? "rgb(var(--phase-rgb))" : on1 ? "var(--text-2)" : "var(--border)") + '" stroke-width="' + (isBest ? 3 : 1.3) + '" stroke-opacity="' + (on1 ? 1 : 0.4) + '"/>';
          s += '<text x="356" y="' + (y2 + 4) + '" fill="' + (isBest ? "var(--green)" : on1 ? "var(--text)" : "var(--faint)") + '" font-size="12.5" font-family="var(--font-mono)" font-weight="' + (isBest ? 700 : 500) + '">' + d.t + " · " + d.p + (on1 ? "  → " + (c.p * d.p).toFixed(3) : "") + "</text>";
        });
      });
      root.querySelector("#bm-svg").innerHTML = s;
      root.querySelector("#bm-note").innerHTML = (B === 1 ? "<b>Greedy (B = 1)</b> keeps only \"nice\". " : "<b>Beam B = " + B + "</b> keeps " + l1.map(function (x) { return '"' + x.n.t + '"'; }).join(" and ") + ". ") + "Best sequence found: <b style='color:var(--green)'>\"" + best.seq + "\"</b> with probability <b>" + best.s.toFixed(3) + "</b>." + (B === 1 ? " It missed \"The dog has\" (0.360), whose first step looked worse." : "");
    }
    MK.bind(root, "bm-b", null, function (v) { B = v; draw(); });
    draw();
  }

  /* ======================================================================
     KV cache calculator
     ====================================================================== */
  function kvcache() {
    var root = MK.mount("demo-kv",
      `<p class="demo-desc">Estimate the GPU memory the KV cache needs for one sequence: <code>2 (K and V) × layers × tokens × d × (kv-heads ratio) × bytes</code>. <b>Grouped-Query Attention (GQA)</b> shares K/V across groups of query heads to shrink it. The chart shows how memory grows linearly with context, and how attention scores grow quadratically.</p>
      <div class="chips" id="kv-pre"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="kv-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("kv-L", "layers", 4, 128, 4, 32)}${MK.slider("kv-d", "model width d", 512, 16384, 512, 4096)}${MK.slider("kv-n", "context tokens (log₂)", 10, 20, 1, 15, function (v) { return Math.pow(2, v).toLocaleString(); })}
        <div class="grid-2" style="margin:0"><div><span class="lbl">K/V heads</span><div class="chips" id="kv-g"></div></div><div><span class="lbl">precision</span><div class="chips" id="kv-b"></div></div></div>
        <div class="readout" style="margin-top:0"><div><span>KV per token</span><b id="kv-pt"></b></div><div><span>KV for full context</span><b id="kv-tot" class="hl"></b></div><div><span>attention scores per layer·head</span><b id="kv-att"></b></div></div></div></div>`);
    if (!root) return;
    var S = { L: 32, d: 4096, n: 15, g: 1, b: 2 }, sl = {};
    function bytes(n) { return 2 * S.L * n * S.d * S.g * S.b; }
    function fmtB(b) { return b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : (b / 1e3).toFixed(0) + " KB"; }
    var api = OG.canvas(root.querySelector("#kv-cv"), function (ctx, w, h) {
      var pal = OG.palette(), X = function (e) { return 40 + (w - 56) * (e - 10) / 10; }, mxB = Math.log10(bytes(Math.pow(2, 20))), mnB = Math.log10(bytes(1024));
      var Y = function (lv) { return h - 26 - (h - 44) * (lv - mnB + 1) / (mxB - mnB + 3); };
      for (var e = 10; e <= 20; e += 2) { MK.line(ctx, X(e), 10, X(e), h - 26, pal.grid); MK.text(ctx, e === 10 ? "1k" : e === 20 ? "1M" : Math.pow(2, e - 10) + "k", X(e), h - 12, pal.muted, pal, "center", 500, 10); }
      ctx.beginPath(); for (e = 10; e <= 20; e += 0.1) { var y = Y(Math.log10(bytes(Math.pow(2, e)))); e === 10 ? ctx.moveTo(X(e), y) : ctx.lineTo(X(e), y); } ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath(); for (e = 10; e <= 20; e += 0.1) { var v = Math.pow(2, e), y2 = Y(Math.log10(v * v * 2) + (mnB - Math.log10(1024 * 1024 * 2)) + 1); e === 10 ? ctx.moveTo(X(e), y2) : ctx.lineTo(X(e), y2); } ctx.strokeStyle = pal.pink; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      MK.dot(ctx, X(S.n), Y(Math.log10(bytes(Math.pow(2, S.n)))), 6, pal.text, null, pal.text);
      MK.text(ctx, "KV cache memory (linear)", 46, 18, pal.phase, pal, "left", 600, 11); MK.text(ctx, "attention score count (quadratic, relative)", 46, 34, pal.pink, pal, "left", 600, 11);
      MK.text(ctx, "context length (log scale) →", w - 8, h - 30, pal.muted, pal, "right", 500, 10);
    }, { height: 280 });
    function upd() { var n = Math.pow(2, S.n); root.querySelector("#kv-pt").textContent = fmtB(bytes(1)); root.querySelector("#kv-tot").textContent = fmtB(bytes(n)); root.querySelector("#kv-att").textContent = (n * n / 1e9 >= 1 ? (n * n / 1e9).toFixed(1) + "B" : (n * n / 1e6).toFixed(0) + "M"); api.redraw(); }
    sl.L = MK.bind(root, "kv-L", null, function (v) { S.L = v; upd(); }); sl.d = MK.bind(root, "kv-d", null, function (v) { S.d = v; upd(); });
    MK.bind(root, "kv-n", function (v) { return Math.pow(2, v).toLocaleString(); }, function (v) { S.n = v; upd(); });
    var gC = root.querySelector("#kv-g"), bC = root.querySelector("#kv-b");
    function chipsG() { MK.chips(gC, [{ label: "all (MHA)", value: 1 }, { label: "¼ (GQA)", value: 0.25 }, { label: "⅛ (GQA)", value: 0.125 }], S.g, function (v) { S.g = v; upd(); }); }
    function chipsB() { MK.chips(bC, [{ label: "fp16", value: 2 }, { label: "fp8", value: 1 }], S.b, function (v) { S.b = v; upd(); }); }
    MK.chips(root.querySelector("#kv-pre"), [{ label: "7B-class, full MHA", value: [32, 4096, 1] }, { label: "70B-class with GQA ⅛", value: [80, 8192, 0.125] }, { label: "GPT-2 small", value: [12, 768, 1] }], null, function (v) { S.L = v[0]; S.d = v[1]; S.g = v[2]; sl.L.set(v[0]); sl.d.set(v[1]); chipsG(); upd(); });
    chipsG(); chipsB(); upd();
  }
})();
