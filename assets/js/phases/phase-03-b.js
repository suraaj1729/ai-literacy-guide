/* ==========================================================================
   Phase 3 · Deep Learning — demos part B (CNN, RNN, generative)
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".conv-wrap{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-start;justify-content:center;padding:16px 8px}",
    ".conv-wrap .cap{display:block;text-align:center;font:600 11.5px/1.3 var(--font-mono);color:var(--muted);margin-top:8px}",
    ".kern{display:inline-grid;grid-template-columns:repeat(3,38px);gap:3px}",
    ".kern span{height:38px;display:grid;place-items:center;border-radius:7px;font:700 12.5px/1 var(--font-mono);background:var(--solid);border:1px solid var(--violet);color:var(--text)}",
    ".word-row{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 14px}",
    ".word-row span{padding:5px 8px;border-radius:6px;font:600 12.5px/1 var(--font-mono);color:var(--text);border:1px solid var(--border)}",
    ".lstm-svg text{font-family:var(--font-mono)}",
    ".img-row{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;padding:14px}",
    ".img-row figure{margin:0;text-align:center}",
    ".img-row canvas{border-radius:10px;border:1px solid var(--border-strong);image-rendering:pixelated;display:block}",
    ".img-row figcaption{font:600 11.5px/1.3 var(--font-mono);color:var(--muted);margin-top:8px}"
  ]);

  OG.onReady(function () { conv(); pool(); vanish(); lstm(); ae(); latent(); gan(); diffusion(); });

  function valColor(v, maxAbs) {
    var t = OG.clamp(v / (maxAbs || 1), -1, 1);
    return t >= 0 ? "rgba(var(--phase-rgb)," + (0.08 + 0.85 * t).toFixed(2) + ")" : "rgba(255,111,174," + (0.08 + 0.85 * -t).toFixed(2) + ")";
  }

  /* ======================================================================
     Convolution visualizer
     ====================================================================== */
  function conv() {
    var N = 12, K = {
      "vertical edge": [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], "horizontal edge": [[-1, -2, -1], [0, 0, 0], [1, 2, 1]],
      "outline": [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]], "sharpen": [[0, -1, 0], [-1, 5, -1], [0, -1, 0]],
      "blur": [[1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9]], "emboss": [[-2, -1, 0], [-1, 1, 1], [0, 1, 2]], "identity": [[0, 0, 0], [0, 1, 0], [0, 0, 0]]
    };
    var root = MK.mount("demo-conv",
      `<p class="demo-desc">A 12×12 image of a "7". <b>Hover (or tap) an output cell</b> to see the 3×3 input patch it came from and the exact multiply-and-sum. Pick different kernels to detect different patterns. <b>Click or drag on the input</b> to draw your own pixels. <span style="color:var(--phase)">Violet</span> = positive response, <span style="color:var(--pink)">pink</span> = negative.</p>
      <div class="mk-row"><div class="chips" id="cv-k"></div></div>
      <div class="mk-row" style="margin-top:8px"><div class="chips" id="cv-s"></div><div class="chips" id="cv-p"></div><button class="btn sm" id="cv-anim" type="button">▶ Animate scan</button><button class="btn sm" id="cv-clr" type="button">Clear image</button><button class="btn sm" id="cv-rst" type="button">Reset "7"</button></div>
      <div class="demo-stage" style="margin-top:12px"><div class="conv-wrap">
        <div><div class="px-grid" id="cv-in" style="--px:24px"></div><span class="cap">input 12×12</span></div>
        <div><div class="kern" id="cv-kern"></div><span class="cap">kernel 3×3</span></div>
        <div><div class="px-grid" id="cv-out" style="--px:24px"></div><span class="cap" id="cv-oc">feature map</span></div>
      </div></div>
      <div class="math-live" id="cv-math">Hover an output cell…</div>`);
    if (!root) return;
    var S = { k: "vertical edge", stride: 1, pad: 0, img: [], hover: null };
    function seven() { S.img = []; for (var r = 0; r < N; r++) { var row = []; for (var c = 0; c < N; c++) { var on = (r >= 2 && r <= 3 && c >= 2 && c <= 9) || (r >= 4 && r <= 10 && Math.abs(c - (9 - (r - 4) * 0.72)) < 1.1); row.push(on ? 1 : 0); } S.img.push(row); } }
    function outSize() { return Math.floor((N + 2 * S.pad - 3) / S.stride) + 1; }
    function px(r, c) { return r < 0 || c < 0 || r >= N || c >= N ? 0 : S.img[r][c]; }
    function convAt(i, j) { var k = K[S.k], s = 0, terms = []; for (var m = 0; m < 3; m++) for (var n = 0; n < 3; n++) { var r = i * S.stride - S.pad + m, c = j * S.stride - S.pad + n, v = px(r, c); s += v * k[m][n]; terms.push([v, k[m][n]]); } return { s: s, terms: terms }; }
    var drawing = false, drawVal = 1;
    function render() {
      var inEl = root.querySelector("#cv-in"), outEl = root.querySelector("#cv-out"), O = outSize(), k = K[S.k];
      inEl.style.gridTemplateColumns = "repeat(" + N + ", var(--px))";
      var hl = {}; if (S.hover) for (var m = 0; m < 3; m++) for (var n = 0; n < 3; n++) hl[(S.hover[0] * S.stride - S.pad + m) + "," + (S.hover[1] * S.stride - S.pad + n)] = 1;
      var h = ""; for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { var v = S.img[r][c]; h += '<span data-r="' + r + '" data-c="' + c + '" class="' + (hl[r + "," + c] ? "hl2" : "") + '" style="background:' + (v ? "var(--text)" : "var(--solid)") + '"></span>'; }
      inEl.innerHTML = h;
      root.querySelector("#cv-kern").innerHTML = k.map(function (row) { return row.map(function (v) { return "<span>" + (Math.abs(v - Math.round(v)) > 1e-9 ? "⅑" : v) + "</span>"; }).join(""); }).join("");
      var vals = [], mx = 0; for (var i = 0; i < O; i++) { vals.push([]); for (var j = 0; j < O; j++) { var s = convAt(i, j).s; vals[i].push(s); mx = Math.max(mx, Math.abs(s)); } }
      outEl.style.gridTemplateColumns = "repeat(" + O + ", var(--px))"; outEl.style.setProperty("--px", (O > 12 ? 20 : 24) + "px");
      var o = ""; for (i = 0; i < O; i++) for (j = 0; j < O; j++) o += '<span data-i="' + i + '" data-j="' + j + '" class="' + (S.hover && S.hover[0] === i && S.hover[1] === j ? "hl" : "") + '" style="background:' + valColor(vals[i][j], mx) + '"></span>';
      outEl.innerHTML = o;
      root.querySelector("#cv-oc").textContent = "feature map " + O + "×" + O + "  ·  (" + N + " + 2·" + S.pad + " − 3)/" + S.stride + " + 1 = " + O;
      if (S.hover) {
        var cr = convAt(S.hover[0], S.hover[1]);
        OG.tex(root.querySelector("#cv-math"), "S(" + S.hover[0] + "," + S.hover[1] + ") = " + cr.terms.filter(function (t) { return t[1] !== 0; }).map(function (t) { return t[0] + "\\cdot" + (Math.abs(t[1] - Math.round(t[1])) > 1e-9 ? "\\tfrac{1}{9}" : "(" + t[1] + ")"); }).join(" + ") + " = " + f2(cr.s), true);
      }
    }
    root.querySelector("#cv-out").addEventListener("mouseover", function (e) { var t = e.target; if (t.dataset.i == null) return; S.hover = [+t.dataset.i, +t.dataset.j]; render(); });
    root.querySelector("#cv-out").addEventListener("click", function (e) { var t = e.target; if (t.dataset.i == null) return; S.hover = [+t.dataset.i, +t.dataset.j]; render(); });
    var inEl = root.querySelector("#cv-in");
    inEl.addEventListener("pointerdown", function (e) { var t = e.target; if (t.dataset.r == null) return; drawing = true; drawVal = S.img[+t.dataset.r][+t.dataset.c] ? 0 : 1; S.img[+t.dataset.r][+t.dataset.c] = drawVal; render(); });
    inEl.addEventListener("pointerover", function (e) { if (!drawing) return; var t = e.target; if (t.dataset.r == null) return; S.img[+t.dataset.r][+t.dataset.c] = drawVal; render(); });
    window.addEventListener("pointerup", function () { drawing = false; });
    MK.chips(root.querySelector("#cv-k"), Object.keys(K).map(function (k) { return { label: k, value: k }; }), S.k, function (v) { S.k = v; render(); });
    MK.chips(root.querySelector("#cv-s"), [{ label: "stride 1", value: 1 }, { label: "stride 2", value: 2 }], 1, function (v) { S.stride = v; S.hover = null; render(); });
    MK.chips(root.querySelector("#cv-p"), [{ label: "no padding", value: 0 }, { label: "padding 1 (same)", value: 1 }], 0, function (v) { S.pad = v; S.hover = null; render(); });
    var tm; root.querySelector("#cv-anim").addEventListener("click", function () { clearInterval(tm); var O = outSize(), n = 0; tm = setInterval(function () { if (n >= O * O) { clearInterval(tm); return; } S.hover = [Math.floor(n / O), n % O]; render(); n++; }, 70); });
    root.querySelector("#cv-clr").addEventListener("click", function () { S.img = S.img.map(function (r) { return r.map(function () { return 0; }); }); render(); });
    root.querySelector("#cv-rst").addEventListener("click", function () { seven(); render(); });
    seven(); S.hover = [3, 4]; render();
  }

  /* ======================================================================
     Pooling
     ====================================================================== */
  function pool() {
    var root = MK.mount("demo-pool",
      `<p class="demo-desc">A 6×6 feature map pooled with a 2×2 window and stride 2 (or 3×3 with stride 3). Hover an output cell to see its window. <b>Max</b> keeps the strongest activation ("is the feature present anywhere here?"); <b>average</b> smooths.</p>
      <div class="mk-row"><div class="chips" id="pl-m"></div><div class="chips" id="pl-w"></div><button class="btn sm" id="pl-new" type="button">🎲 New values</button></div>
      <div class="demo-stage" style="margin-top:12px"><div class="mat-row" id="pl-stage"></div></div>`);
    if (!root) return;
    var S = { mode: "max", w: 2, M: [], hover: [0, 0] };
    function gen() { S.M = []; for (var i = 0; i < 6; i++) { var r = []; for (var j = 0; j < 6; j++) r.push(Math.floor(Math.random() * 10)); S.M.push(r); } }
    function render() {
      var O = 6 / S.w, out = [];
      for (var i = 0; i < O; i++) { out.push([]); for (var j = 0; j < O; j++) { var vs = []; for (var a = 0; a < S.w; a++) for (var b = 0; b < S.w; b++) vs.push(S.M[i * S.w + a][j * S.w + b]); out[i].push(S.mode === "max" ? Math.max.apply(null, vs) : MK.mean(vs)); } }
      var hi = S.hover, s = '<div style="text-align:center"><div class="mat-br"><div class="mat" style="--cols:6">';
      for (i = 0; i < 6; i++) for (j = 0; j < 6; j++) {
        var inW = Math.floor(i / S.w) === hi[0] && Math.floor(j / S.w) === hi[1], isMax = inW && S.mode === "max" && S.M[i][j] === out[hi[0]][hi[1]];
        s += '<span class="' + (isMax ? "on" : inW ? "on2" : "") + '">' + S.M[i][j] + "</span>";
      }
      s += '</div></div><span class="mat-cap">feature map 6×6</span></div><span class="mat-op">→</span><div style="text-align:center"><div class="mat-br"><div class="mat" id="pl-out" style="--cols:' + O + '">';
      for (i = 0; i < O; i++) for (j = 0; j < O; j++) s += '<span data-i="' + i + '" data-j="' + j + '" class="' + (i === hi[0] && j === hi[1] ? "on" : "") + '">' + (S.mode === "max" ? out[i][j] : out[i][j].toFixed(1)) + "</span>";
      s += '</div></div><span class="mat-cap">' + S.mode + " pool → " + O + "×" + O + "</span></div>";
      root.querySelector("#pl-stage").innerHTML = s;
      root.querySelector("#pl-out").addEventListener("mouseover", function (e) { var t = e.target; if (t.dataset.i == null) return; S.hover = [+t.dataset.i, +t.dataset.j]; render(); });
    }
    MK.chips(root.querySelector("#pl-m"), [{ label: "max pooling", value: "max" }, { label: "average pooling", value: "avg" }], "max", function (v) { S.mode = v; render(); });
    MK.chips(root.querySelector("#pl-w"), [{ label: "2×2", value: 2 }, { label: "3×3", value: 3 }], 2, function (v) { S.w = v; S.hover = [0, 0]; render(); });
    root.querySelector("#pl-new").addEventListener("click", function () { gen(); render(); });
    gen(); render();
  }

  /* ======================================================================
     Vanishing gradients through time
     ====================================================================== */
  function vanish() {
    var words = "Frodo , who had carried the heavy Ring across the long dark roads of Middle-earth for many weary months , finally".split(" ").concat(["___"]);
    var root = MK.mount("demo-vanish",
      `<p class="demo-desc">To predict the final word (e.g. "<i>was</i>" vs "<i>were</i>"), the model must remember that the subject was <b>Frodo</b>, 24 steps back. Each step backward multiplies the gradient by a factor. In a vanilla RNN that factor (|W<sub>h</sub>| × tanh′) is usually &lt; 1; in an LSTM the cell-state path multiplies by the forget gate, which can stay ≈ 1. Brightness shows how much learning signal reaches each word.</p>
      <div class="grid-2" style="margin:0">${MK.slider("va-r", "RNN per-step factor", 0.5, 1.2, 0.01, 0.8, f2)}${MK.slider("va-f", "LSTM forget gate f", 0.5, 1, 0.01, 0.97, f2)}</div>
      <span class="lbl" style="margin-top:12px">Vanilla RNN: gradient reaching each word</span><div class="word-row" id="va-rnn"></div>
      <span class="lbl">LSTM: gradient reaching each word</span><div class="word-row" id="va-lstm"></div>
      <div class="demo-stage"><canvas id="va-cv"></canvas></div>
      <div class="readout"><div><span>RNN signal at "Frodo"</span><b id="va-a" style="color:var(--pink)"></b></div><div><span>LSTM signal at "Frodo"</span><b id="va-b" class="hl"></b></div></div>`);
    if (!root) return;
    var S = { r: 0.8, f: 0.97 }, T = words.length - 1;
    function g(fac, k) { return Math.pow(fac, T - k); }
    var api = OG.canvas(root.querySelector("#va-cv"), function (ctx, w, h) {
      var pal = OG.palette(), bw = (w - 20) / (T + 1), lg = function (v) { return OG.clamp((Math.log10(Math.max(v, 1e-12)) + 8) / 9, 0, 1.2); };
      for (var e = -8; e <= 1; e += 2) { var y = h - 16 - (h - 26) * lg(Math.pow(10, e)); MK.line(ctx, 0, y, w, y, pal.grid); MK.text(ctx, "1e" + e, 2, y - 6, pal.muted, pal, "left", 500, 9.5); }
      for (var k = 0; k <= T; k++) {
        var x = 10 + k * bw, a = lg(g(S.r, k)), b = lg(g(S.f, k));
        ctx.fillStyle = MK.cls(1, .8); ctx.fillRect(x + 1, h - 16 - (h - 26) * a, bw / 2 - 2, (h - 26) * a);
        ctx.fillStyle = pal.phase; ctx.fillRect(x + bw / 2, h - 16 - (h - 26) * b, bw / 2 - 2, (h - 26) * b);
      }
      MK.text(ctx, "← earlier words · gradient magnitude (log scale) · prediction →", w / 2, h - 5, pal.muted, pal, "center", 500, 10);
    }, { height: 160 });
    function row(el, fac, col) { el.innerHTML = words.map(function (wd, k) { var v = k === T ? 1 : g(fac, k), a = OG.clamp((Math.log10(Math.max(v, 1e-9)) + 6) / 6, 0, 1); return '<span style="background:' + col + (0.05 + 0.75 * a).toFixed(2) + ')">' + wd + "</span>"; }).join(""); }
    function upd() {
      row(root.querySelector("#va-rnn"), S.r, "rgba(255,111,174,"); row(root.querySelector("#va-lstm"), S.f, "rgba(var(--phase-rgb),");
      root.querySelector("#va-a").textContent = g(S.r, 0).toExponential(1); root.querySelector("#va-b").textContent = g(S.f, 0).toExponential(1); api.redraw();
    }
    MK.bind(root, "va-r", f2, function (v) { S.r = v; upd(); });
    MK.bind(root, "va-f", f2, function (v) { S.f = v; upd(); });
    upd();
  }

  /* ======================================================================
     LSTM cell explorer
     ====================================================================== */
  function lstm() {
    var root = MK.mount("demo-lstm",
      `<p class="demo-desc">One LSTM step, simplified to a single memory unit. The <b>cell state</b> runs along the top conveyor belt. Set the gates (0 = closed, 1 = open) and the incoming values, or try a preset behavior.</p>
      <div class="chips" id="ls-pre"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage" style="padding:8px"><svg id="ls-svg" class="net-svg lstm-svg" viewBox="0 0 560 250"></svg></div>
      <div class="demo-controls">${MK.slider("ls-c", "previous cell c(t−1)", -1, 1, 0.05, 0.8, f2)}${MK.slider("ls-n", "candidate c̃(t) (new info)", -1, 1, 0.05, -0.6, f2)}
        ${MK.slider("ls-f", "forget gate f", 0, 1, 0.01, 0.9, f2)}${MK.slider("ls-i", "input gate i", 0, 1, 0.01, 0.2, f2)}${MK.slider("ls-o", "output gate o", 0, 1, 0.01, 0.8, f2)}</div></div>
      <div class="math-live" id="ls-math"></div>`);
    if (!root) return;
    var S = { c: 0.8, n: -0.6, f: 0.9, i: 0.2, o: 0.8 }, sl = {};
    function draw() {
      var ct = S.f * S.c + S.i * S.n, ht = S.o * Math.tanh(ct), s = "";
      function gate(x, y, lbl, v, col) { return '<rect x="' + (x - 26) + '" y="' + (y - 22) + '" width="52" height="44" rx="10" fill="var(--solid-2)" stroke="' + col + '" stroke-width="2"/><text x="' + x + '" y="' + (y - 4) + '" fill="' + col + '" font-size="12" font-weight="700" text-anchor="middle">' + lbl + '</text><text x="' + x + '" y="' + (y + 13) + '" fill="var(--text)" font-size="12" text-anchor="middle">' + v.toFixed(2) + "</text>"; }
      function op(x, y, sym) { return '<circle cx="' + x + '" cy="' + y + '" r="14" fill="var(--solid)" stroke="var(--text-2)" stroke-width="1.6"/><text x="' + x + '" y="' + (y + 5) + '" fill="var(--text)" font-size="15" text-anchor="middle">' + sym + "</text>"; }
      var beltW = function (v) { return (2 + Math.abs(v) * 7).toFixed(1); };
      s += '<line x1="20" y1="50" x2="150" y2="50" stroke="rgb(var(--phase-rgb))" stroke-width="' + beltW(S.c) + '" stroke-opacity=".8"/>';
      s += '<line x1="164" y1="50" x2="290" y2="50" stroke="rgb(var(--phase-rgb))" stroke-width="' + beltW(S.f * S.c) + '" stroke-opacity=".8"/>';
      s += '<line x1="304" y1="50" x2="540" y2="50" stroke="rgb(var(--phase-rgb))" stroke-width="' + beltW(ct) + '" stroke-opacity=".9"/>';
      s += '<text x="20" y="34" fill="var(--muted)" font-size="11">c(t−1) = ' + S.c.toFixed(2) + '</text><text x="540" y="34" fill="rgb(var(--phase-rgb))" font-size="12" font-weight="700" text-anchor="end">c(t) = ' + ct.toFixed(2) + "</text>";
      s += op(157, 50, "×") + op(297, 50, "+");
      s += '<line x1="157" y1="64" x2="157" y2="128" stroke="var(--cyan)" stroke-width="2"/>' + gate(157, 150, "forget f", S.f, "var(--cyan)");
      s += '<line x1="297" y1="64" x2="297" y2="96" stroke="var(--text-2)" stroke-width="2"/>' + op(297, 110, "×");
      s += '<line x1="260" y1="150" x2="285" y2="118" stroke="var(--green)" stroke-width="2"/><line x1="335" y1="150" x2="309" y2="118" stroke="var(--violet)" stroke-width="2"/>';
      s += gate(250, 172, "input i", S.i, "var(--green)") + gate(345, 172, "c̃ (new)", S.n, "var(--violet)");
      s += '<line x1="460" y1="50" x2="460" y2="96" stroke="var(--text-2)" stroke-width="1.6" stroke-dasharray="4 3"/><text x="472" y="80" fill="var(--muted)" font-size="11">tanh</text>' + op(460, 110, "×");
      s += '<line x1="460" y1="150" x2="460" y2="124" stroke="var(--amber)" stroke-width="2"/>' + gate(460, 172, "output o", S.o, "var(--amber)");
      s += '<line x1="474" y1="110" x2="530" y2="110" stroke="var(--pink)" stroke-width="' + beltW(ht) + '"/><text x="540" y="114" fill="var(--pink)" font-size="12" font-weight="700">h(t)</text><text x="540" y="132" fill="var(--text)" font-size="12">' + ht.toFixed(2) + "</text>";
      s += '<text x="20" y="235" fill="var(--muted)" font-size="11">inputs to every gate: [h(t−1), x(t)]  ·  line thickness ∝ magnitude</text>';
      root.querySelector("#ls-svg").innerHTML = s;
      OG.tex(root.querySelector("#ls-math"), "c_t = f\\,c_{t-1} + i\\,\\tilde{c}_t = " + S.f.toFixed(2) + "(" + S.c.toFixed(2) + ") + " + S.i.toFixed(2) + "(" + S.n.toFixed(2) + ") = " + ct.toFixed(2) + "\\qquad h_t = o\\tanh(c_t) = " + ht.toFixed(2), true);
    }
    var keys = { c: "ls-c", n: "ls-n", f: "ls-f", i: "ls-i", o: "ls-o" };
    Object.keys(keys).forEach(function (k) { sl[k] = MK.bind(root, keys[k], f2, function (v) { S[k] = v; draw(); }); });
    var PRE = { "remember (keep memory)": { f: 1, i: 0, o: 0.8 }, "overwrite": { f: 0, i: 1, o: 0.8 }, "accumulate": { f: 1, i: 1, o: 0.8 }, "stay silent (o = 0)": { f: 0.9, i: 0.3, o: 0 } };
    MK.chips(root.querySelector("#ls-pre"), Object.keys(PRE).map(function (k) { return { label: k, value: k }; }), null, function (v) { var p = PRE[v]; Object.keys(p).forEach(function (k) { S[k] = p[k]; sl[k].set(p[k]); }); draw(); });
    draw();
  }

  /* ======================================================================
     Autoencoder bottleneck (linear AE = SVD/PCA on an image)
     ====================================================================== */
  function makeFace(n) {
    var A = [];
    for (var r = 0; r < n; r++) {
      var row = [];
      for (var c = 0; c < n; c++) {
        var x = (c - n / 2 + 0.5) / (n / 2), y = -(r - n / 2 + 0.5) / (n / 2), d = Math.hypot(x, y), v = 0.85 - 0.25 * (y + 1) / 2;
        if (d < 0.8) v = 0.72; if (d >= 0.8 && d < 0.88) v = 0.22;
        if (Math.hypot(x + 0.3, y - 0.22) < 0.12 || Math.hypot(x - 0.3, y - 0.22) < 0.12) v = 0.08;
        if (Math.abs(Math.hypot(x, y - 0.05) - 0.45) < 0.06 && y < -0.08) v = 0.12;
        if (Math.abs(x) < 0.05 && y < 0.12 && y > -0.12) v = 0.5;
        row.push(v);
      }
      A.push(row);
    }
    return A;
  }
  function jacobiEig(S) { // symmetric eigen decomposition
    var n = S.length, A = S.map(function (r) { return r.slice(); }), V = [];
    for (var i = 0; i < n; i++) { V.push(new Array(n).fill(0)); V[i][i] = 1; }
    for (var sweep = 0; sweep < 60; sweep++) {
      var off = 0; for (var p = 0; p < n; p++) for (var q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
      if (off < 1e-14) break;
      for (p = 0; p < n; p++) for (q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue;
        var th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (var k = 0; k < n; k++) { var akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
        for (k = 0; k < n; k++) { var apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
        for (k = 0; k < n; k++) { var vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
      }
    }
    var idx = A.map(function (_, i) { return i; }).sort(function (a, b) { return A[b][b] - A[a][a]; });
    return { vals: idx.map(function (i) { return A[i][i]; }), vecs: idx.map(function (i) { return V.map(function (r) { return r[i]; }); }) };
  }
  function drawGray(cv, M, scale) {
    var n = M.length; cv.width = n; cv.height = n; cv.style.width = n * scale + "px"; cv.style.height = n * scale + "px";
    var ctx = cv.getContext("2d"), img = ctx.createImageData(n, n);
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) { var v = Math.round(OG.clamp(M[r][c], 0, 1) * 255), k = (r * n + c) * 4; img.data[k] = v; img.data[k + 1] = v; img.data[k + 2] = v; img.data[k + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }
  function ae() {
    var n = 32;
    var root = MK.mount("demo-ae",
      `<p class="demo-desc">A 32×32 image (1,024 numbers) is squeezed through a bottleneck of <b>k</b> numbers per row, then reconstructed. A <em>linear</em> autoencoder learns exactly this optimal compression (it's equivalent to PCA/SVD); deep non-linear autoencoders do even better. Shrink k and watch which details disappear first.</p>
      <div class="demo-stage"><div class="img-row"><figure><canvas id="ae-a"></canvas><figcaption>input x</figcaption></figure><figure><canvas id="ae-b"></canvas><figcaption id="ae-cap">reconstruction x̂</figcaption></figure><figure><canvas id="ae-c"></canvas><figcaption>error |x − x̂|</figcaption></figure></div></div>
      <div class="demo-controls">${MK.slider("ae-k", "bottleneck size k (latent dims)", 1, 32, 1, 4)}
      <div class="readout" style="margin-top:0"><div><span>compressed size</span><b id="ae-sz" class="hl"></b></div><div><span>reconstruction MSE</span><b id="ae-mse"></b></div><div><span>variance kept</span><b id="ae-var"></b></div></div></div>`);
    if (!root) return;
    var A = makeFace(n), AtA = [];
    for (var i = 0; i < n; i++) { AtA.push([]); for (var j = 0; j < n; j++) { var s = 0; for (var r = 0; r < n; r++) s += A[r][i] * A[r][j]; AtA[i].push(s); } }
    var E = jacobiEig(AtA), tot = E.vals.reduce(function (a, b) { return a + Math.max(b, 0); }, 0);
    var sc = window.innerWidth < 600 ? 3 : 5;
    drawGray(root.querySelector("#ae-a"), A, sc);
    function upd(k) {
      var V = E.vecs.slice(0, k), R = A.map(function (row) { var z = V.map(function (v) { var s = 0; for (var c = 0; c < n; c++) s += row[c] * v[c]; return s; }); var out = new Array(n).fill(0); V.forEach(function (v, q) { for (var c = 0; c < n; c++) out[c] += z[q] * v[c]; }); return out; });
      var Er = A.map(function (row, r) { return row.map(function (v, c) { return Math.abs(v - R[r][c]) * 3; }); }), mse = 0;
      A.forEach(function (row, r) { row.forEach(function (v, c) { mse += (v - R[r][c]) * (v - R[r][c]); }); });
      drawGray(root.querySelector("#ae-b"), R, sc); drawGray(root.querySelector("#ae-c"), Er, sc);
      var size = k * (n + n);
      root.querySelector("#ae-sz").textContent = size + " / 1024 (" + Math.round(size / 1024 * 100) + "%)";
      root.querySelector("#ae-mse").textContent = (mse / (n * n)).toExponential(1);
      root.querySelector("#ae-var").textContent = MK.pct(E.vals.slice(0, k).reduce(function (a, b) { return a + Math.max(b, 0); }, 0) / tot, 2);
      root.querySelector("#ae-cap").textContent = "reconstruction x̂ (k = " + k + ")";
    }
    MK.bind(root, "ae-k", null, upd); upd(4);
  }

  /* ======================================================================
     Latent space walk (toy decoder)
     ====================================================================== */
  function drawFace(ctx, cx, cy, R, z1, z2, pal, strong) {
    var smile = OG.clamp(z1 / 2.5, -1, 1), eye = 0.08 + 0.07 * (OG.clamp(z2, -2.5, 2.5) + 2.5) / 5, wid = 1 + 0.12 * OG.clamp(z2, -2.5, 2.5) / 2.5;
    var hue = Math.round(35 + 20 * smile);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, R * wid, R, 0, 0, Math.PI * 2);
    ctx.fillStyle = "hsl(" + hue + ",85%," + (strong ? 62 : 55) + "%)"; ctx.fill(); ctx.lineWidth = Math.max(1, R * 0.06); ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.stroke();
    ctx.fillStyle = "#1b1206";
    [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(cx + s * R * 0.36 * wid, cy - R * 0.2, R * eye * 1.1, R * eye * (0.6 + 0.6 * (z2 + 2.5) / 5), 0, 0, Math.PI * 2); ctx.fill(); });
    ctx.beginPath(); ctx.lineWidth = Math.max(1.2, R * 0.08); ctx.strokeStyle = "#1b1206"; ctx.lineCap = "round";
    var my = cy + R * 0.35, mw = R * 0.42;
    ctx.moveTo(cx - mw, my - smile * R * 0.05); ctx.quadraticCurveTo(cx, my + smile * R * 0.38, cx + mw, my - smile * R * 0.05); ctx.stroke();
    ctx.restore();
  }
  function latent() {
    var root = MK.mount("demo-latent",
      `<p class="demo-desc"><b>Drag the dot</b> around the 2-D latent space (left). The decoder (right) turns each point <b>z = (z₁, z₂)</b> into a face. Because a VAE's latent space is smooth, nearby points decode to similar faces, and the axes often learn meaningful factors (here: mood and eye size). Toggle the <b>manifold</b> view to decode a whole grid at once. <i class="muted">(This decoder is a hand-written toy that mimics what a trained VAE decoder does.)</i></p>
      <div class="grid-2" style="margin:0"><div><span class="lbl">latent space z</span><div class="demo-stage"><canvas id="lt-z"></canvas></div></div><div><span class="lbl">decoder output x̂ = dec(z)</span><div class="demo-stage"><canvas id="lt-x"></canvas></div></div></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" id="lt-walk" type="button">▶ Interpolate A → B</button><button class="chip" id="lt-grid" type="button">show manifold grid</button><button class="btn" id="lt-rand" type="button">🎲 Sample z ~ N(0, I)</button></div>`);
    if (!root) return;
    var S = { z: [1.2, 0.8], grid: false }, Pz;
    var za = OG.canvas(root.querySelector("#lt-z"), function (ctx, w, h) {
      var pal = OG.palette(); Pz = MK.squareMapper(w, h, 2.8);
      for (var r = 3; r >= 1; r--) { ctx.beginPath(); ctx.arc(Pz.X(0), Pz.Y(0), r * Pz.sx, 0, Math.PI * 2); ctx.fillStyle = pal.phaseA(0.05 * (4 - r)); ctx.fill(); }
      MK.grid(ctx, Pz, 1, pal, 1);
      MK.text(ctx, "z₁ → (mood)", w - 8, Pz.Y(0) - 10, pal.text2, pal, "right"); MK.text(ctx, "z₂ ↑ (eyes)", Pz.X(0) + 8, 14, pal.text2, pal, "left");
      MK.dot(ctx, Pz.X(S.z[0]), Pz.Y(S.z[1]), 9, pal.phase, pal.text, pal.phase);
    }, { height: 300 });
    var xa = OG.canvas(root.querySelector("#lt-x"), function (ctx, w, h) {
      var pal = OG.palette();
      if (S.grid) { var n = 6, cw = w / n, ch = h / n; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { var z1 = -2.5 + 5 * i / (n - 1), z2 = 2.5 - 5 * j / (n - 1); drawFace(ctx, cw * (i + .5), ch * (j + .5), Math.min(cw, ch) * 0.38, z1, z2, pal, Math.abs(z1 - S.z[0]) < 0.6 && Math.abs(z2 - S.z[1]) < 0.6); } }
      else { drawFace(ctx, w / 2, h / 2, Math.min(w, h) * 0.36, S.z[0], S.z[1], pal, true); MK.text(ctx, "z = (" + f2(S.z[0]) + ", " + f2(S.z[1]) + ")", w / 2, h - 14, pal.text2, pal, "center"); }
    }, { height: 300 });
    function upd() { za.redraw(); xa.redraw(); }
    var cv = root.querySelector("#lt-z"), drag = false;
    function mv(e) { var p = OG.pointer(cv, e); S.z = [OG.clamp(Pz.ix(p.x), -2.7, 2.7), OG.clamp(Pz.iy(p.y), -2.7, 2.7)]; upd(); }
    cv.addEventListener("pointerdown", function (e) { drag = true; cv.setPointerCapture(e.pointerId); mv(e); });
    cv.addEventListener("pointermove", function (e) { if (drag) mv(e); });
    cv.addEventListener("pointerup", function () { drag = false; });
    MK.toggle(root.querySelector("#lt-grid"), false, function (on) { S.grid = on; upd(); });
    root.querySelector("#lt-walk").addEventListener("click", function () { var A = [-2.2, -1.8], B = [2.2, 2], t0 = performance.now(); (function tick(now) { var t = Math.min(1, (now - t0) / 2400); S.z = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; upd(); if (t < 1) requestAnimationFrame(tick); })(t0); });
    root.querySelector("#lt-rand").addEventListener("click", function () { var r = MK.rng(Date.now() % 1e6); S.z = [OG.clamp(MK.randn(r), -2.7, 2.7), OG.clamp(MK.randn(r), -2.7, 2.7)]; upd(); });
  }

  /* ======================================================================
     1-D GAN (real alternating gradient training)
     ====================================================================== */
  function gan() {
    var root = MK.mount("demo-gan",
      `<p class="demo-desc">A genuine (tiny) GAN. <b style="color:var(--cyan)">Real data</b> ~ N(2, 0.5). The <b style="color:var(--pink)">generator</b> maps noise z ~ N(0, 1) to x = a·z + b and starts out far away. The <b style="color:var(--gold)">discriminator</b> D(x) (gold curve) outputs P(real) and is trained to separate them. The generator follows D's gradient toward "looks real". At equilibrium D ≈ 0.5 everywhere. Watch closely: it usually nails the <em>mean</em> fast, while the <em>spread</em> wobbles and can shrink toward zero. That's <b>mode collapse</b> and GAN instability happening live. If σ hits 0 the generator has collapsed to a single value. Keep training and watch it oscillate back out, or press Reset.</p>
      <div class="demo-stage"><canvas id="gn-cv"></canvas></div>
      <div class="demo-controls"><div class="grid-2" style="margin:0">${MK.slider("gn-lr", "learning rate", 0.005, 0.08, 0.005, 0.03, f3)}${MK.slider("gn-k", "D steps per G step", 1, 5, 1, 3)}</div>
        <div class="btn-row"><button class="btn primary" id="gn-run" type="button">▶ Train</button><button class="btn" id="gn-reset" type="button">↺ Reset</button></div>
        <div class="readout" style="margin-top:0"><div><span>step</span><b id="gn-t">0</b></div><div><span>generator μ (target 2)</span><b id="gn-mu" class="hl"></b></div><div><span>generator σ (target 0.5)</span><b id="gn-sd"></b></div><div><span>avg D(fake)</span><b id="gn-d" style="color:var(--gold)"></b></div></div></div>`);
    if (!root) return;
    var RM = 2, RS = 0.5, S, rr = MK.rng(77);
    function reset() { S = { a: 1.4, b: -2.5, w2: 0, w1: 0, c: 0, t: 0, lr: S ? S.lr : 0.03, k: S ? S.k : 3, ma: 0, mb: 0 }; }
    reset();
    function D(x) { return MK.sigmoid(S.w2 * x * x + S.w1 * x + S.c); }
    function trainStep() {
      var B = 128, i;
      for (var kk = 0; kk < S.k; kk++) {
        var g2 = 0, g1 = 0, gc = 0;
        for (i = 0; i < B; i++) {
          var xr = RM + RS * MK.randn(rr), dr = D(xr) - 1; g2 += dr * xr * xr; g1 += dr * xr; gc += dr;
          var xf = S.a * MK.randn(rr) + S.b, df = D(xf); g2 += df * xf * xf; g1 += df * xf; gc += df;
        }
        S.w2 -= S.lr * g2 / B; S.w1 -= S.lr * g1 / B; S.c -= S.lr * gc / B;
        S.w2 = OG.clamp(S.w2, -3, 3); S.w1 = OG.clamp(S.w1, -12, 12); S.c = OG.clamp(S.c, -20, 20);
      }
      var ga = 0, gb = 0;
      for (i = 0; i < B; i++) { var z = MK.randn(rr), x = S.a * z + S.b, d = D(x), dl = -(1 - d) * (2 * S.w2 * x + S.w1); ga += dl * z; gb += dl; }
      S.ma = 0.5 * S.ma + ga / B; S.mb = 0.5 * S.mb + gb / B;
      S.a -= S.lr * S.ma; S.b -= S.lr * S.mb; S.a = OG.clamp(S.a, -4, 4); S.t++;
    }
    function pdf(x, m, s) { return Math.exp(-(x - m) * (x - m) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI)); }
    var api = OG.canvas(root.querySelector("#gn-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -5, 5, -0.05, 1.05);
      MK.grid(ctx, P, 1, pal); for (var x = -4; x <= 4; x += 2) MK.text(ctx, x, P.X(x), h - 8, pal.muted, pal, "center", 500, 10.5);
      var top = pdf(RM, RM, RS);
      function area(m, s, col) { ctx.beginPath(); ctx.moveTo(P.X(-5), P.Y(0)); for (var i = 0; i <= 300; i++) { var xx = -5 + 10 * i / 300; ctx.lineTo(P.X(xx), P.Y(pdf(xx, m, s) / top * 0.95)); } ctx.lineTo(P.X(5), P.Y(0)); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
      area(RM, RS, MK.cls(0, .35)); area(S.b, Math.max(Math.abs(S.a), 0.05), MK.cls(1, .35));
      MK.curve(ctx, P, function (x) { return pdf(x, RM, RS) / top * 0.95; }, MK.cls(0), 2);
      MK.curve(ctx, P, function (x) { return pdf(x, S.b, Math.max(Math.abs(S.a), 0.05)) / top * 0.95; }, MK.cls(1), 2);
      MK.curve(ctx, P, D, pal.gold, 2.6);
      MK.line(ctx, 0, P.Y(0.5), w, P.Y(0.5), pal.faint, 1, [4, 4]); MK.text(ctx, "D = 0.5", w - 6, P.Y(0.5) - 8, pal.muted, pal, "right", 500, 10.5);
      MK.text(ctx, "real", P.X(RM), P.Y(0.98), MK.cls(0), pal, "center", 700); MK.text(ctx, "fake", P.X(OG.clamp(S.b, -4.6, 4.6)), P.Y(0.88), MK.cls(1), pal, "center", 700);
    }, { height: 300 });
    function upd() {
      var df = 0; for (var i = 0; i < 200; i++) df += D(S.a * MK.randn(rr) + S.b); df /= 200;
      root.querySelector("#gn-t").textContent = S.t; root.querySelector("#gn-mu").textContent = f2(S.b); root.querySelector("#gn-sd").textContent = f2(Math.abs(S.a)); root.querySelector("#gn-d").textContent = f2(df);
      api.redraw();
    }
    var loop = MK.loop(function () { for (var i = 0; i < 4; i++) trainStep(); upd(); if (S.t > 6000) stop(); });
    function stop() { loop.stop(); root.querySelector("#gn-run").textContent = "▶ Train"; }
    root.querySelector("#gn-run").addEventListener("click", function () { if (loop.running) stop(); else { loop.start(); this.textContent = "⏸ Pause"; } });
    root.querySelector("#gn-reset").addEventListener("click", function () { stop(); reset(); upd(); });
    MK.bind(root, "gn-lr", f3, function (v) { S.lr = v; });
    MK.bind(root, "gn-k", null, function (v) { S.k = v; });
    upd();
  }

  /* ======================================================================
     Diffusion forward / reverse
     ====================================================================== */
  function diffusion() {
    var n = 28, T = 1000;
    var root = MK.mount("demo-diffusion",
      `<p class="demo-desc">Slide <b>t</b> to run the <b>forward process</b>: the image is mixed with Gaussian noise in the ratio √ᾱₜ : √(1−ᾱₜ). Press <b>Generate</b> to watch the <b>reverse process</b> turn static into an image. <i class="muted">(Here the "denoiser" is an oracle that knows the true noise, standing in for the trained network ε<sub>θ</sub>; the trajectory has the same shape a real model follows.)</i></p>
      <div class="demo-stage"><div class="img-row" id="df-strip"></div></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage" style="display:grid;place-items:center;padding:12px"><canvas id="df-main"></canvas></div>
      <div class="demo-controls">${MK.slider("df-t", "timestep t", 0, T, 10, 0)}
        <div class="readout" style="margin-top:0"><div><span>signal √ᾱ(t)</span><b id="df-s" class="hl"></b></div><div><span>noise √(1−ᾱ(t))</span><b id="df-n" style="color:var(--violet)"></b></div></div>
        <div class="btn-row"><button class="btn" id="df-fwd" type="button">▶ Add noise (forward)</button><button class="btn primary" id="df-rev" type="button">✨ Generate (reverse)</button><button class="btn" id="df-new" type="button">🎲 New noise</button></div></div></div>`);
    if (!root) return;
    var X0 = [], EPS = [], r = MK.rng(5);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var x = (j - n / 2 + .5) / (n / 2), y = (i - n / 2 + .5) / (n / 2), d = Math.hypot(x, y), col = [0.06, 0.07, 0.12];
      if (d > 0.48 && d < 0.78) { var sh = 0.75 + 0.25 * Math.cos(Math.atan2(y, x) * 2 + 1); col = [0.98 * sh, 0.74 * sh, 0.25 * sh]; }
      if (d > 0.56 && d < 0.7 && Math.sin(Math.atan2(y, x) * 9) > 0.55) col = [1, 0.45, 0.15];
      X0.push(col.map(function (v) { return v * 2 - 1; }));
    }
    function newNoise() { EPS = X0.map(function () { return [MK.randn(r), MK.randn(r), MK.randn(r)]; }); }
    newNoise();
    function abar(t) { var s = 0.008, f = function (u) { return Math.pow(Math.cos((u / T + s) / (1 + s) * Math.PI / 2), 2); }; return OG.clamp(f(t) / f(0), 1e-5, 1); }
    function frame(t) { var a = abar(t), sa = Math.sqrt(a), sn = Math.sqrt(1 - a); return X0.map(function (p, k) { return [sa * p[0] + sn * EPS[k][0], sa * p[1] + sn * EPS[k][1], sa * p[2] + sn * EPS[k][2]]; }); }
    function paint(cv, F, scale) {
      cv.width = n; cv.height = n; cv.style.width = n * scale + "px"; cv.style.height = n * scale + "px";
      var ctx = cv.getContext("2d"), img = ctx.createImageData(n, n);
      F.forEach(function (p, k) { img.data[k * 4] = OG.clamp((p[0] + 1) / 2, 0, 1) * 255; img.data[k * 4 + 1] = OG.clamp((p[1] + 1) / 2, 0, 1) * 255; img.data[k * 4 + 2] = OG.clamp((p[2] + 1) / 2, 0, 1) * 255; img.data[k * 4 + 3] = 255; });
      ctx.putImageData(img, 0, 0);
    }
    var strip = root.querySelector("#df-strip"), stripT = [0, 150, 300, 500, 700, 1000];
    stripT.forEach(function (t) { var fg = OG.el("figure", null, "<canvas></canvas><figcaption>t = " + t + "</figcaption>"); strip.appendChild(fg); });
    function drawStrip() { OG.$$("canvas", strip).forEach(function (c, k) { paint(c, frame(stripT[k]), window.innerWidth < 600 ? 2 : 3); }); }
    var tS = MK.bind(root, "df-t", null, function (v) { show(v); });
    function show(t) { paint(root.querySelector("#df-main"), frame(t), window.innerWidth < 600 ? 6 : 9); var a = abar(t); root.querySelector("#df-s").textContent = f3(Math.sqrt(a)); root.querySelector("#df-n").textContent = f3(Math.sqrt(1 - a)); }
    function animate(from, to, ms) { var t0 = performance.now(); (function tick(now) { var k = Math.min(1, (now - t0) / ms), t = Math.round(from + (to - from) * k); tS.set(t); show(t); if (k < 1) requestAnimationFrame(tick); })(t0); }
    root.querySelector("#df-fwd").addEventListener("click", function () { animate(+tS.get(), T, 2200); });
    root.querySelector("#df-rev").addEventListener("click", function () { animate(T, 0, 3200); });
    root.querySelector("#df-new").addEventListener("click", function () { newNoise(); drawStrip(); show(+tS.get()); });
    drawStrip(); show(0);
  }
})();
