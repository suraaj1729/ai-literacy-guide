/* ==========================================================================
   Phase 1 · Core ML Concepts — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };

  MK.css([
    ".split-pool{display:flex;flex-wrap:wrap;gap:4px}",
    ".split-pool i{width:12px;height:12px;border-radius:50%;display:inline-block;background:rgba(61,214,208,.85);transition:all .3s}",
    ".split-pool i.pos{background:rgba(255,111,174,1);box-shadow:0 0 6px rgba(255,111,174,.6)}",
    ".split-row{display:grid;grid-template-columns:110px 1fr 120px;gap:12px;align-items:center;padding:10px 0;border-bottom:1px dashed var(--border)}",
    ".split-row:last-child{border-bottom:0}",
    ".split-row b{font:700 13px/1.2 var(--font-mono);color:var(--text)}",
    ".split-row small{display:block;font:500 11.5px/1.3 var(--font-mono);color:var(--muted)}",
    ".kf-row{display:grid;grid-template-columns:70px 1fr 70px;gap:10px;align-items:center;margin:5px 0;animation:og-fade .35s ease}",
    ".kf-cells{display:flex;gap:2px}",
    ".kf-cells i{flex:1;height:18px;border-radius:3px;background:rgba(61,214,208,.35)}",
    ".kf-cells i.v{background:rgba(255,111,174,.95);box-shadow:0 0 8px rgba(255,111,174,.5)}",
    ".kf-row span{font:600 12px/1 var(--font-mono);color:var(--muted)}",
    ".kf-row b{font:700 13px/1 var(--font-mono);color:var(--phase);text-align:right}",
    ".enc-table td,.enc-table th{font-family:var(--font-mono);text-align:center;padding:9px 12px}",
    ".enc-table td.one{color:var(--phase);font-weight:700}",
    ".enc-table td.zero{color:var(--faint)}",
    ".nn-list{display:grid;gap:6px;font:500 12.5px/1.4 var(--font-mono)}",
    ".nn-list div{padding:8px 10px;border-radius:8px;background:var(--solid);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px}",
    ".contrib{display:flex;height:8px;border-radius:4px;overflow:hidden;margin-top:4px;width:100%}",
    ".contrib i{display:block;height:100%}"
  ]);

  OG.onReady(function () {
    typesGame(); splitDemo(); fitDemo(); ceDemo(); pathsDemo(); polyDemo(); darts(); regDemo(); scaleDemo(); encodeDemo(); kfoldDemo(); rocDemo();
  });

  /* ======================================================================
     Learning-type sorting game
     ====================================================================== */
  function typesGame() {
    var root = document.getElementById("demo-types"); if (!root) return;
    var T = ["Supervised · regression", "Supervised · classification", "Unsupervised", "Self-supervised", "Reinforcement"];
    var Q = [
      ["Predict tomorrow's electricity demand (in MWh) from weather and calendar data, using 5 years of history.", 0, "The target is a continuous number and history provides the true values, so this is supervised regression."],
      ["Group 2 million customers into segments for marketing, with no predefined segments.", 2, "There are no labels; the algorithm discovers groups by itself. This is clustering (unsupervised)."],
      ["Flag incoming support tickets as 'billing', 'bug', or 'feature request' using 40k past tickets tagged by agents.", 1, "Past tickets carry human-assigned categories (labels), so this is supervised multi-class classification."],
      ["Train a model on all of Wikipedia by hiding random words and predicting them.", 3, "The labels (the hidden words) come from the text itself, with no human labeling. This is self-supervised, like BERT and GPT pre-training."],
      ["A robot learns to walk by trying movements and getting +1 for forward progress and −10 for falling.", 4, "It learns from rewards through trial and error in an environment. This is reinforcement learning."],
      ["Detect unusual spikes in Kafka consumer lag without examples of past incidents.", 2, "No labeled incidents, just finding what's abnormal. This is unsupervised anomaly detection."],
      ["Fine-tune an LLM so humans prefer its answers, using a reward model trained on human rankings.", 4, "Optimizing against a reward signal is reinforcement learning. This is RLHF, covered in Phase 6."],
      ["Estimate the probability a transaction is fraudulent from 3 years of transactions marked fraud / legit.", 1, "Labeled historical outcomes with a yes/no target, so this is supervised binary classification (which outputs a probability)."]
    ];
    var score = 0, answered = 0;
    root.innerHTML = '<p class="demo-desc">Read each scenario and pick the type of learning. You get instant feedback and an explanation.</p><div class="game-cards" id="tg-cards"></div><div class="note-line" id="tg-score">Score: 0 / ' + Q.length + "</div>";
    var cards = root.querySelector("#tg-cards");
    Q.forEach(function (q, qi) {
      var c = OG.el("div", { class: "game-card" }, "<p>" + (qi + 1) + ". " + OG.esc(q[0]) + '</p><div class="chips"></div><div class="why" hidden></div>');
      var chips = c.querySelector(".chips");
      T.forEach(function (t, ti) {
        var b = OG.el("button", { class: "chip", type: "button" }, t);
        b.addEventListener("click", function () {
          if (c.dataset.done) return; c.dataset.done = 1; answered++;
          var ok = ti === q[1]; if (ok) score++;
          c.classList.add(ok ? "ok" : "no");
          OG.$$(".chip", chips).forEach(function (x, xi) { if (xi === q[1]) x.classList.add("is-on"); else if (x === b) x.style.borderColor = "var(--red)"; x.disabled = true; });
          var why = c.querySelector(".why"); why.hidden = false; why.innerHTML = (ok ? '<b class="ok">✓ Correct.</b> ' : '<b class="bad">✕ Not quite.</b> ') + q[2];
          root.querySelector("#tg-score").innerHTML = "Score: <b>" + score + " / " + Q.length + "</b>" + (answered === Q.length ? (score === Q.length ? " 🏆 Perfect, the Sorting Hat is impressed." : " Review the explanations above.") : "");
        });
        chips.appendChild(b);
      });
      cards.appendChild(c);
    });
  }

  /* ======================================================================
     Train / val / test splitter
     ====================================================================== */
  function splitDemo() {
    var root = MK.mount("demo-split",
      `<p class="demo-desc">100 samples, of which <b style="color:var(--pink)">20 are the rare positive class</b> (think fraud). Choose split sizes, then reshuffle a few times with and without stratification. Without it, the class balance in each split can drift badly, especially in small splits.</p>
      <div class="demo-split">
        <div class="demo-stage" style="padding:12px 16px" id="sp-rows"></div>
        <div class="demo-controls">
          ${MK.slider("sp-tr", "train %", 50, 90, 5, 70)}
          ${MK.slider("sp-va", "validation %", 5, 25, 5, 15)}
          <div class="note-line" id="sp-te" style="margin-top:0"></div>
          <div class="chips"><button class="chip" id="sp-strat" type="button">stratify</button></div>
          <button class="btn primary" id="sp-shuf" type="button">🔀 Reshuffle</button>
        </div>
      </div>`);
    if (!root) return;
    var S = { tr: 70, va: 15, strat: false, seed: 1 };
    var labels = []; for (var i = 0; i < 100; i++) labels.push(i < 20 ? 1 : 0);
    function render() {
      var r = MK.rng(S.seed * 7919 + 3), te = 100 - S.tr - S.va;
      if (te < 5) { S.va = Math.max(5, 95 - S.tr); te = 100 - S.tr - S.va; vaS.set(S.va); }
      root.querySelector("#sp-te").innerHTML = "test % = <b>" + te + "</b> (the remainder)";
      var parts;
      if (S.strat) {
        var pos = MK.shuffle(labels.filter(function (l) { return l; }).map(function () { return 1; }), r), neg = MK.shuffle(labels.filter(function (l) { return !l; }).map(function () { return 0; }), r);
        var cut = function (arr) { var a = Math.round(arr.length * S.tr / 100), b = a + Math.round(arr.length * S.va / 100); return [arr.slice(0, a), arr.slice(a, b), arr.slice(b)]; };
        var P = cut(pos), N = cut(neg);
        parts = [0, 1, 2].map(function (k) { return MK.shuffle(P[k].concat(N[k]), r); });
      } else {
        var sh = MK.shuffle(labels.slice(), r), a = S.tr, b = S.tr + S.va;
        parts = [sh.slice(0, a), sh.slice(a, b), sh.slice(b)];
      }
      var names = ["📘 Train", "📙 Validation", "📕 Test"], html = "";
      parts.forEach(function (p, k) {
        var np = p.filter(function (x) { return x; }).length, pct = p.length ? np / p.length : 0, dev = Math.abs(pct - 0.2);
        html += '<div class="split-row"><div><b>' + names[k] + "</b><small>" + p.length + ' samples</small></div><div class="split-pool">' +
          p.map(function (x) { return x ? '<i class="pos"></i>' : "<i></i>"; }).join("") + '</div><div style="text-align:right"><b class="' + (dev > 0.07 ? "bad" : dev > 0.035 ? "warn-t" : "ok") + '">' + MK.pct(pct, 0) + " pos</b><small>target 20%</small></div></div>";
      });
      root.querySelector("#sp-rows").innerHTML = html;
    }
    MK.bind(root, "sp-tr", null, function (v) { S.tr = v; if (S.tr + S.va > 95) { S.va = 95 - S.tr; vaS.set(S.va); } render(); });
    var vaS = MK.bind(root, "sp-va", null, function (v) { S.va = v; if (S.tr + S.va > 95) { S.va = 95 - S.tr; vaS.set(S.va); } render(); });
    MK.toggle(root.querySelector("#sp-strat"), false, function (on) { S.strat = on; render(); });
    root.querySelector("#sp-shuf").addEventListener("click", function () { S.seed++; render(); });
    render();
  }

  /* ======================================================================
     Fit-the-line + loss landscape
     ====================================================================== */
  function fitDemo() {
    var root = MK.mount("demo-fit",
      `<p class="demo-desc">Move the <b>w</b> (slope) and <b>b</b> (intercept) sliders to fit the line by eye, watching the residuals and the loss. Then press <b>Gradient descent</b> and watch the optimizer walk downhill on the loss landscape (right). You can also click anywhere on the landscape to jump to that (w, b).</p>
      <div class="demo-split">
        <div class="demo-stage"><canvas id="ft-cv"></canvas></div>
        <div class="demo-controls">
          <div class="demo-stage"><canvas id="ft-land"></canvas></div>
          <span class="mk-legend" style="margin:0"><span>landscape: MSE over (w, b) · darker = lower</span></span>
        </div>
      </div>
      <div class="grid-2" style="margin:14px 0 0">${MK.slider("ft-w", "slope w", -1, 2, 0.01, 0.1, f2)}${MK.slider("ft-b", "intercept b", -3, 7, 0.05, 5.5, f2)}</div>
      <div class="mk-row" style="margin-top:12px">
        <div class="chips"><button class="chip is-on" id="ft-res" type="button">residual lines</button><button class="chip" id="ft-sq" type="button">squared-error boxes</button></div>
        <div class="btn-row"><button class="btn primary" id="ft-gd" type="button">▶ Gradient descent</button><button class="btn" id="ft-best" type="button">Jump to best fit</button></div>
      </div>
      <div class="readout"><div><span>MSE</span><b class="hl" id="ft-mse"></b></div><div><span>MAE</span><b id="ft-mae"></b></div><div><span>RMSE</span><b id="ft-rmse"></b></div><div><span>R²</span><b id="ft-r2"></b></div><div><span>GD step</span><b id="ft-step">0</b></div></div>`);
    if (!root) return;
    var r = MK.rng(21), X = [], Y = [];
    for (var i = 0; i < 22; i++) { var x = 0.3 + i * 0.45 + r() * 0.2; X.push(x); Y.push(0.62 * x + 1.4 + MK.randn(r) * 0.9); }
    var S = { w: 0.1, b: 5.5, res: true, sq: false, path: [], steps: 0 };
    var n = X.length, my = MK.mean(Y), mx = MK.mean(X);
    var bw = X.reduce(function (s, x, i) { return s + (x - mx) * (Y[i] - my); }, 0) / X.reduce(function (s, x) { return s + (x - mx) * (x - mx); }, 0), bb = my - bw * mx;
    function mse(w, b) { var s = 0; for (var i = 0; i < n; i++) { var e = Y[i] - (w * X[i] + b); s += e * e; } return s / n; }
    var api = OG.canvas(root.querySelector("#ft-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -0.4, 10.6, -1, 10.5);
      MK.grid(ctx, P, 1, pal, 2);
      for (var i = 0; i < n; i++) {
        var yh = S.w * X[i] + S.b, e = Y[i] - yh;
        if (S.sq) { var side = Math.abs(P.Y(Y[i]) - P.Y(yh)); ctx.fillStyle = "rgba(255,111,174,.12)"; ctx.strokeStyle = "rgba(255,111,174,.5)"; ctx.lineWidth = 1; var top = Math.min(P.Y(Y[i]), P.Y(yh)); ctx.fillRect(P.X(X[i]), top, side, side); ctx.strokeRect(P.X(X[i]), top, side, side); }
        if (S.res) MK.line(ctx, P.X(X[i]), P.Y(Y[i]), P.X(X[i]), P.Y(yh), e > 0 ? pal.green : pal.red, 1.6, [3, 3]);
      }
      MK.curve(ctx, P, function (x) { return S.w * x + S.b; }, pal.phase, 3);
      for (i = 0; i < n; i++) MK.dot(ctx, P.X(X[i]), P.Y(Y[i]), 5.5, MK.cls(0), pal.bg);
      MK.text(ctx, "ŷ = " + f2(S.w) + "·x + " + f2(S.b), 56, 18, pal.phase, pal, "left", 700, 13);
    }, { height: 340 });
    // landscape
    var LW = [-1, 2], LB = [-3, 7], landImg = null, LP;
    var lapi = OG.canvas(root.querySelector("#ft-land"), function (ctx, w, h) {
      var pal = OG.palette(); LP = MK.mapper(w, h, LW[0], LW[1], LB[0], LB[1]);
      MK.landscape(ctx, LP, mse, Math.log(mse(bw, bb)), Math.log(mse(LW[1], LB[1]) + 50), 7);
      MK.text(ctx, "w →", w - 8, h - 10, pal.text2, pal, "right"); MK.text(ctx, "b ↑", 8, 12, pal.text2, pal);
      MK.dot(ctx, LP.X(bw), LP.Y(bb), 4, null, pal.green);
      if (S.path.length > 1) { ctx.beginPath(); S.path.forEach(function (p, k) { k ? ctx.lineTo(LP.X(p[0]), LP.Y(p[1])) : ctx.moveTo(LP.X(p[0]), LP.Y(p[1])); }); ctx.strokeStyle = pal.text; ctx.lineWidth = 1.8; ctx.stroke(); }
      MK.dot(ctx, LP.X(S.w), LP.Y(S.b), 7, pal.text, null, pal.text);
    }, { height: 250 });
    var wS = MK.bind(root, "ft-w", f2, function (v) { S.w = v; S.path = []; upd(); });
    var bS = MK.bind(root, "ft-b", f2, function (v) { S.b = v; S.path = []; upd(); });
    function upd() {
      var e = X.map(function (x, i) { return Y[i] - (S.w * x + S.b); });
      var m = MK.mean(e.map(function (v) { return v * v; })), a = MK.mean(e.map(Math.abs)), tot = MK.mean(Y.map(function (y) { return (y - my) * (y - my); }));
      root.querySelector("#ft-mse").textContent = f3(m); root.querySelector("#ft-mae").textContent = f3(a);
      root.querySelector("#ft-rmse").textContent = f3(Math.sqrt(m)); root.querySelector("#ft-r2").textContent = f3(1 - m / tot);
      root.querySelector("#ft-step").textContent = S.steps;
      api.redraw(); lapi.redraw();
    }
    MK.toggle(root.querySelector("#ft-res"), true, function (on) { S.res = on; api.redraw(); });
    MK.toggle(root.querySelector("#ft-sq"), false, function (on) { S.sq = on; api.redraw(); });
    var loop = MK.loop(function () {
      for (var k = 0; k < 6; k++) {
        var gw = 0, gb = 0;
        for (var i = 0; i < n; i++) { var e = Y[i] - (S.w * X[i] + S.b); gw += -2 * X[i] * e / n; gb += -2 * e / n; }
        S.w -= 0.012 * gw; S.b -= 0.012 * gb; S.steps++;
        if (S.steps % 2 === 0) S.path.push([S.w, S.b]);
      }
      wS.set(S.w.toFixed(2)); bS.set(S.b.toFixed(2)); upd();
      if (Math.abs(S.w - bw) < 0.003 && Math.abs(S.b - bb) < 0.02 || S.steps > 6000) { loop.stop(); root.querySelector("#ft-gd").textContent = "▶ Gradient descent"; }
    });
    root.querySelector("#ft-gd").addEventListener("click", function () {
      if (loop.running) { loop.stop(); this.textContent = "▶ Gradient descent"; return; }
      S.path = [[S.w, S.b]]; S.steps = 0; loop.start(); this.textContent = "⏸ Pause";
    });
    root.querySelector("#ft-best").addEventListener("click", function () { loop.stop(); S.w = bw; S.b = bb; wS.set(bw.toFixed(2)); bS.set(bb.toFixed(2)); upd(); OG.toast("Closed-form least squares: w = " + f2(bw) + ", b = " + f2(bb)); });
    var land = root.querySelector("#ft-land");
    land.style.cursor = "crosshair";
    land.addEventListener("click", function (e) { var p = OG.pointer(land, e); loop.stop(); S.w = OG.clamp(LP.ix(p.x), -1, 2); S.b = OG.clamp(LP.iy(p.y), -3, 7); S.path = []; S.steps = 0; wS.set(S.w.toFixed(2)); bS.set(S.b.toFixed(2)); upd(); });
    upd();
  }

  /* ======================================================================
     Cross-entropy explorer
     ====================================================================== */
  function ceDemo() {
    var root = MK.mount("demo-ce",
      `<p class="demo-desc">The email <b>is spam</b> (y = 1). Slide the probability the model assigned to "spam". Compare cross-entropy (solid) with squared error (dashed): as the model becomes confidently <em>wrong</em>, cross-entropy shoots toward infinity, while squared error stays at most 1.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="ce-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("ce-p", "predicted P(spam)", 0.005, 0.995, 0.005, 0.7, f3)}
        <div class="readout" style="margin-top:0"><div><span>cross-entropy −ln p̂</span><b class="hl" id="ce-l"></b></div><div><span>squared error (1−p̂)²</span><b id="ce-m"></b></div><div><span>CE gradient size 1/p̂</span><b id="ce-g"></b></div></div>
        <div class="note-line" id="ce-note"></div></div></div>`);
    if (!root) return;
    var p = 0.7;
    var api = OG.canvas(root.querySelector("#ce-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -0.02, 1.02, -0.3, 5.3, 0);
      MK.grid(ctx, P, 0.1, pal, 0);
      ctx.fillStyle = pal.muted; ctx.font = "11px " + pal.mono; ctx.textAlign = "center";
      for (var x = 0; x <= 1.001; x += 0.2) ctx.fillText(x.toFixed(1), P.X(x), h - 8);
      ctx.textAlign = "left"; for (var y = 1; y <= 5; y++) ctx.fillText(y, P.X(0) + 6, P.Y(y));
      MK.curve(ctx, P, function (q) { return (1 - q) * (1 - q); }, pal.violet, 2, [6, 5], 0.001, 1);
      MK.curve(ctx, P, function (q) { return -Math.log(q); }, pal.phase, 3, null, 0.004, 1);
      MK.line(ctx, P.X(p), P.Y(0), P.X(p), P.Y(-Math.log(p)), pal.muted, 1, [3, 3]);
      MK.dot(ctx, P.X(p), P.Y(-Math.log(p)), 7, pal.phase, null, pal.phase);
      MK.dot(ctx, P.X(p), P.Y((1 - p) * (1 - p)), 5, pal.violet);
      MK.text(ctx, "predicted probability of the TRUE class →", w / 2, 14, pal.text2, pal, "center");
    }, { height: 300 });
    function upd() {
      var L = -Math.log(p);
      root.querySelector("#ce-l").textContent = f3(L); root.querySelector("#ce-m").textContent = f3((1 - p) * (1 - p)); root.querySelector("#ce-g").textContent = f2(1 / p);
      root.querySelector("#ce-note").innerHTML = p > 0.9 ? "Confident <b>and correct</b>: tiny loss, tiny gradient, so there's little to learn here." :
        p > 0.5 ? "Correct but unsure: a moderate loss nudges the model toward more confidence." :
        p > 0.1 ? "Wrong: the loss rises steeply and gives a strong learning signal." : '<span class="bad"><b>Confidently wrong!</b></span> The loss explodes. These samples dominate the gradient, so the model is pushed hard to fix them.';
      api.redraw();
    }
    MK.bind(root, "ce-p", f3, function (v) { p = v; upd(); });
    upd();
  }

  /* ======================================================================
     Optimizer paths: batch vs minibatch vs SGD
     ====================================================================== */
  function pathsDemo() {
    var root = MK.mount("demo-paths",
      `<p class="demo-desc">A 2-parameter model trained three ways from the same starting point, drawn on the loss landscape. <b style="color:var(--text)">Batch</b> uses all 200 samples per step (smooth), <b style="color:var(--cyan)">mini-batch</b> uses 16 (slightly noisy) and <b style="color:var(--pink)">SGD</b> uses 1 (very noisy). Same number of steps for each, but very different cost per step.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="pt-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("pt-lr", "learning rate η", 0.01, 0.3, 0.01, 0.08, f2)}${MK.slider("pt-st", "steps", 10, 150, 5, 60)}
        <button class="btn primary" id="pt-run" type="button">🔀 New random batches</button>
        <div class="readout" style="margin-top:0"><div><span>batch loss</span><b id="pt-l0"></b></div><div><span>mini-batch loss</span><b id="pt-l1" style="color:var(--cyan)"></b></div><div><span>SGD loss</span><b id="pt-l2" style="color:var(--pink)"></b></div><div><span>samples touched (SGD vs batch)</span><b id="pt-c"></b></div></div>
      </div></div>`);
    if (!root) return;
    var r = MK.rng(5), D = [];
    for (var i = 0; i < 200; i++) { var a = MK.randn(r), b = 0.6 * a + 0.8 * MK.randn(r); D.push([a, b * 1.6, 1.5 * a - 0.8 * b * 1.6 + MK.randn(r) * 0.6]); }
    var S = { lr: 0.08, steps: 60, seed: 1, paths: [] };
    function loss(w1, w2, set) { set = set || D; var s = 0; set.forEach(function (d) { var e = d[2] - w1 * d[0] - w2 * d[1]; s += e * e; }); return s / set.length; }
    function run() {
      var rr = MK.rng(S.seed * 97 + 1);
      S.paths = [200, 16, 1].map(function (B) {
        var w = [-1.5, 2.2], p = [w.slice()];
        for (var t = 0; t < S.steps; t++) {
          var batch = B === 200 ? D : []; if (B < 200) for (var k = 0; k < B; k++) batch.push(D[Math.floor(rr() * 200)]);
          var g1 = 0, g2 = 0; batch.forEach(function (d) { var e = d[2] - w[0] * d[0] - w[1] * d[1]; g1 += -2 * d[0] * e; g2 += -2 * d[1] * e; });
          w = [w[0] - S.lr * g1 / batch.length, w[1] - S.lr * g2 / batch.length]; p.push(w.slice());
          if (Math.abs(w[0]) > 50) break;
        }
        return p;
      });
      api.redraw();
      ["pt-l0", "pt-l1", "pt-l2"].forEach(function (id, k) { var e = S.paths[k][S.paths[k].length - 1]; var L = loss(e[0], e[1]); root.querySelector("#" + id).textContent = isFinite(L) && L < 1e6 ? f3(L) : "diverged"; });
      root.querySelector("#pt-c").textContent = S.steps + " vs " + (S.steps * 200).toLocaleString();
    }
    var api = OG.canvas(root.querySelector("#pt-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -2.2, 2.6, -1.6, 2.8);
      MK.landscape(ctx, P, function (a, b) { return loss(a, b); }, Math.log(loss(1.5, -0.5) + 0.01), Math.log(loss(-2.2, 2.8)), 8);
      var cols = [pal.text, pal.cyan, pal.pink];
      S.paths.forEach(function (p, k) {
        ctx.beginPath(); p.forEach(function (q, i) { var x = P.X(q[0]), y = P.Y(q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = cols[k]; ctx.lineWidth = k === 0 ? 2.6 : 1.6; ctx.globalAlpha = 0.9; ctx.stroke(); ctx.globalAlpha = 1;
        var e = p[p.length - 1]; MK.dot(ctx, P.X(e[0]), P.Y(e[1]), 5, cols[k]);
      });
      MK.dot(ctx, P.X(-1.5), P.Y(2.2), 6, pal.gold, null, pal.gold); MK.text(ctx, "start", P.X(-1.5) + 10, P.Y(2.2), pal.gold, pal);
      MK.text(ctx, "w₁ →", w - 8, h - 10, pal.text2, pal, "right"); MK.text(ctx, "w₂ ↑", 8, 12, pal.text2, pal);
    }, { height: 360 });
    MK.bind(root, "pt-lr", f2, function (v) { S.lr = v; run(); });
    MK.bind(root, "pt-st", null, function (v) { S.steps = v; run(); });
    root.querySelector("#pt-run").addEventListener("click", function () { S.seed++; run(); });
    run();
  }

  /* ======================================================================
     Polynomial degree — overfitting
     ====================================================================== */
  function makePolyData(seed) {
    var r = MK.rng(seed), tr = [], te = [], f = function (x) { return Math.sin(2.6 * x) + 0.3 * x; };
    for (var i = 0; i < 16; i++) { var x = -1 + 2 * (i + 0.2 + r() * 0.6) / 16; tr.push([x, f(x) + MK.randn(r) * 0.22]); }
    for (i = 0; i < 50; i++) { x = -0.98 + 1.96 * r(); te.push([x, f(x) + MK.randn(r) * 0.22]); }
    return { tr: tr, te: te, f: f };
  }
  function mseOf(w, pts) { return MK.mean(pts.map(function (p) { var e = p[1] - MK.polyval(w, p[0]); return e * e; })); }

  function polyDemo() {
    var root = MK.mount("demo-poly",
      `<p class="demo-desc">Fit polynomials of degree 1–15 to 16 noisy <b style="color:var(--cyan)">training points</b>. The <b style="color:var(--pink)">test points</b> are hidden from training. The dashed line is the true function. Drag the degree slider and watch the right chart: training error keeps falling, but test error forms a U.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="po-cv"></canvas></div>
      <div class="demo-controls"><div class="demo-stage"><canvas id="po-err"></canvas></div>
        <div class="mk-legend" style="margin:0"><span><i style="background:var(--cyan)"></i>train error</span><span><i style="background:var(--pink)"></i>test error</span></div>
        ${MK.slider("po-d", "polynomial degree", 1, 15, 1, 3)}
        <button class="btn" id="po-new" type="button">🎲 New noisy sample</button>
      </div></div>
      <div class="readout"><div><span>train MSE</span><b id="po-tr" style="color:var(--cyan)"></b></div><div><span>test MSE</span><b id="po-te" style="color:var(--pink)"></b></div><div><span>diagnosis</span><b id="po-dx" style="font-size:14px"></b></div></div>`);
    if (!root) return;
    var S = { d: 3, seed: 4 }, data, errs;
    function prep() {
      data = makePolyData(S.seed);
      errs = []; for (var d = 1; d <= 15; d++) { var w = MK.polyfit(data.tr.map(function (p) { return p[0]; }), data.tr.map(function (p) { return p[1]; }), d, 1e-10); errs.push([mseOf(w, data.tr), mseOf(w, data.te)]); }
    }
    prep();
    var api = OG.canvas(root.querySelector("#po-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -1.08, 1.08, -2, 2);
      MK.grid(ctx, P, 0.5, pal, 0);
      var W = MK.polyfit(data.tr.map(function (p) { return p[0]; }), data.tr.map(function (p) { return p[1]; }), S.d, 1e-10);
      MK.curve(ctx, P, data.f, pal.muted, 1.6, [6, 5]);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); MK.curve(ctx, P, function (x) { return MK.polyval(W, x); }, pal.phase, 3, null, -1.02, 1.02); ctx.restore();
      data.te.forEach(function (p) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), 4, null, MK.cls(1)); });
      data.tr.forEach(function (p) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), 5.5, MK.cls(0), pal.bg); });
      MK.text(ctx, "degree " + S.d, 14, 18, pal.phase, pal, "left", 700, 14);
    }, { height: 340 });
    var eapi = OG.canvas(root.querySelector("#po-err"), function (ctx, w, h) {
      var pal = OG.palette(), lg = function (v) { return Math.log10(Math.max(v, 1e-4)); };
      var P = MK.mapper(w, h, 0.5, 15.5, -3.3, 1, 0);
      [-3, -2, -1, 0].forEach(function (k) { MK.line(ctx, 0, P.Y(k), w, P.Y(k), pal.grid, 1); MK.text(ctx, "1e" + k, 4, P.Y(k) - 7, pal.muted, pal, "left", 500, 10); });
      ctx.fillStyle = pal.phaseA(.12); ctx.fillRect(P.X(S.d - 0.5), 0, P.X(S.d + 0.5) - P.X(S.d - 0.5), h);
      [0, 1].forEach(function (k) {
        ctx.beginPath(); errs.forEach(function (e, i) { var x = P.X(i + 1), y = P.Y(lg(e[k])); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = MK.cls(k); ctx.lineWidth = 2.4; ctx.stroke();
        errs.forEach(function (e, i) { MK.dot(ctx, P.X(i + 1), P.Y(lg(e[k])), i + 1 === S.d ? 5 : 2.5, MK.cls(k)); });
      });
      MK.text(ctx, "error (log) vs degree", w - 6, 12, pal.text2, pal, "right", 500, 11);
    }, { height: 170 });
    function upd() {
      var e = errs[S.d - 1], best = 0; errs.forEach(function (x, i) { if (x[1] < errs[best][1]) best = i; });
      root.querySelector("#po-tr").textContent = f3(e[0]); root.querySelector("#po-te").textContent = f3(e[1]);
      root.querySelector("#po-dx").innerHTML = S.d <= 2 ? '<span class="warn-t">underfitting (high bias)</span>' : e[1] > errs[best][1] * 2.2 ? '<span class="bad">overfitting (high variance)</span>' : '<span class="ok">good fit ✓</span>';
      api.redraw(); eapi.redraw();
    }
    MK.bind(root, "po-d", null, function (v) { S.d = v; upd(); });
    root.querySelector("#po-new").addEventListener("click", function () { S.seed++; prep(); upd(); });
    prep(); upd();
  }

  /* ======================================================================
     Bias–variance dartboards (static SVG)
     ====================================================================== */
  function darts() {
    var root = document.getElementById("darts"); if (!root) return;
    var cfg = [["Low bias · low variance", "The goal: accurate and consistent", 0, 0, 0.12], ["Low bias · high variance", "Right on average, all over the place (overfit)", 0, 0, 0.42], ["High bias · low variance", "Consistently off target (underfit)", 0.45, -0.3, 0.1], ["High bias · high variance", "The worst of both", 0.4, 0.3, 0.4]];
    cfg.forEach(function (c, k) {
      var r = MK.rng(k + 31), pts = "";
      for (var i = 0; i < 14; i++) { var x = 60 + (c[2] + MK.randn(r) * c[4]) * 48, y = 60 + (c[3] + MK.randn(r) * c[4]) * 48; pts += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2" fill="rgb(var(--phase-rgb))" stroke="var(--bg)" stroke-width="1"/>'; }
      root.insertAdjacentHTML("beforeend", '<figure><svg viewBox="0 0 120 120" width="100%" style="max-width:150px">' +
        [52, 38, 24, 10].map(function (rr, i) { return '<circle cx="60" cy="60" r="' + rr + '" fill="' + (i % 2 ? "var(--surface-3)" : "var(--solid)") + '" stroke="var(--border-strong)"/>'; }).join("") +
        '<circle cx="60" cy="60" r="3" fill="var(--red)"/>' + pts + "</svg><figcaption><b>" + c[0] + "</b>" + c[1] + "</figcaption></figure>");
    });
  }

  /* ======================================================================
     Regularization lab (L1 / L2 on a degree-12 polynomial)
     ====================================================================== */
  function regDemo() {
    var root = MK.mount("demo-reg",
      `<p class="demo-desc">A degree-12 polynomial is wildly flexible and overfits these 16 points. Increase <b>λ</b> to penalize large coefficients. With <b>L2</b>, all 12 coefficients shrink smoothly. With <b>L1</b>, they snap to exactly zero one by one, which is automatic feature selection. Too much λ and the model underfits.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="rg-cv"></canvas></div>
      <div class="demo-controls">
        <div class="chips" id="rg-type"></div>
        ${MK.slider("rg-l", "λ (log scale)", -7, 1, 0.1, -7, function (v) { return "1e" + v.toFixed(1); })}
        <div><span class="lbl">Coefficients w₁ … w₁₂ (signed, log-scaled)</span><div class="coef-bars" id="rg-bars"></div></div>
        <div class="readout" style="margin-top:0"><div><span>train MSE</span><b id="rg-tr" style="color:var(--cyan)"></b></div><div><span>test MSE</span><b id="rg-te" style="color:var(--pink)"></b></div><div><span>zero coefficients</span><b id="rg-z" class="hl"></b></div><div><span>largest |w|</span><b id="rg-mx"></b></div></div>
      </div></div>`);
    if (!root) return;
    var data = makePolyData(4), S = { type: "L2", lam: 1e-7 }, D = 12;
    var xs = data.tr.map(function (p) { return p[0]; }), ys = data.tr.map(function (p) { return p[1]; });
    var bars = root.querySelector("#rg-bars"); for (var j = 0; j < D; j++) bars.appendChild(OG.el("span", null, "<i></i>"));
    function lasso(lam) {
      var n = xs.length, Phi = xs.map(function (x) { var r = []; for (var j = 1; j <= D; j++) r.push(Math.pow(x, j)); return r; });
      var mPhi = []; for (var j = 0; j < D; j++) mPhi.push(MK.mean(Phi.map(function (r) { return r[j]; })));
      var my = MK.mean(ys), C = Phi.map(function (r) { return r.map(function (v, j) { return v - mPhi[j]; }); }), yc = ys.map(function (y) { return y - my; });
      var w = new Array(D).fill(0), z = []; for (j = 0; j < D; j++) z.push(C.reduce(function (s, r) { return s + r[j] * r[j]; }, 0));
      var res = yc.slice();
      for (var it = 0; it < 3000; it++) {
        var maxd = 0;
        for (j = 0; j < D; j++) {
          var rho = 0; for (var i = 0; i < n; i++) rho += C[i][j] * (res[i] + C[i][j] * w[j]);
          var t = n * lam / 2, nw = rho > t ? (rho - t) / z[j] : rho < -t ? (rho + t) / z[j] : 0;
          var d = nw - w[j]; if (d) { for (i = 0; i < n; i++) res[i] -= C[i][j] * d; w[j] = nw; } maxd = Math.max(maxd, Math.abs(d));
        }
        if (maxd < 1e-7) break;
      }
      var b = my - w.reduce(function (s, v, j) { return s + v * mPhi[j]; }, 0);
      return [b].concat(w);
    }
    var cache = {};
    function fit() { var k = S.type + S.lam.toPrecision(3); if (!cache[k]) cache[k] = S.type === "L2" ? MK.polyfit(xs, ys, D, S.lam * xs.length) : lasso(S.lam); return cache[k]; }
    var api = OG.canvas(root.querySelector("#rg-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -1.08, 1.08, -2, 2), W = fit();
      MK.grid(ctx, P, 0.5, pal, 0);
      MK.curve(ctx, P, data.f, pal.muted, 1.6, [6, 5]);
      MK.curve(ctx, P, function (x) { return MK.polyval(W, x); }, pal.phase, 3, null, -1.02, 1.02);
      data.te.forEach(function (p) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), 4, null, MK.cls(1)); });
      data.tr.forEach(function (p) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), 5.5, MK.cls(0), pal.bg); });
    }, { height: 330 });
    function upd() {
      var W = fit(), coefs = W.slice(1), mx = 0, zeros = 0;
      coefs.forEach(function (c) { mx = Math.max(mx, Math.abs(c)); if (Math.abs(c) < 1e-6) zeros++; });
      var top = Math.log10(1 + 3000);
      OG.$$("i", bars).forEach(function (el, j) {
        var c = coefs[j], hgt = Math.min(1, Math.log10(1 + Math.abs(c)) / top) * 50;
        el.style.height = hgt + "%"; el.style.top = c >= 0 ? (50 - hgt) + "%" : "50%";
        el.style.background = Math.abs(c) < 1e-6 ? "var(--faint)" : c >= 0 ? "var(--phase)" : "var(--violet)";
        if (Math.abs(c) < 1e-6) { el.style.height = "3px"; el.style.top = "calc(50% - 1.5px)"; }
      });
      root.querySelector("#rg-tr").textContent = f3(mseOf(W, data.tr)); root.querySelector("#rg-te").textContent = f3(mseOf(W, data.te));
      root.querySelector("#rg-z").textContent = zeros + " / 12"; root.querySelector("#rg-mx").textContent = mx > 999 ? mx.toExponential(1) : f2(mx);
      api.redraw();
    }
    MK.chips(root.querySelector("#rg-type"), [{ label: "L2 · Ridge", value: "L2" }, { label: "L1 · Lasso", value: "L1" }], "L2", function (v) { S.type = v; upd(); });
    MK.bind(root, "rg-l", function (v) { return "1e" + v.toFixed(1); }, function (v) { S.lam = Math.pow(10, v); upd(); });
    upd();
  }

  /* ======================================================================
     Scaling & nearest neighbours
     ====================================================================== */
  function scaleDemo() {
    var root = MK.mount("demo-scale",
      `<p class="demo-desc">Customers described by <b>age</b> (18–70) and <b>income</b> (€20k–€150k). We look for the 3 nearest neighbors of the gold query customer, the core step of KNN. In <b>raw</b> units, income differences are thousands of times larger than age differences, so age is effectively ignored. Switch to a scaled view and watch the neighbors change.</p>
      <div class="chips" id="sc-mode"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="sc-cv"></canvas></div>
      <div class="demo-controls"><span class="lbl">3 nearest neighbors &amp; what drives the distance</span><div class="nn-list" id="sc-nn"></div>
      <div class="mk-legend"><span><i style="background:var(--cyan);border-radius:2px"></i>age's share of distance²</span><span><i style="background:var(--pink);border-radius:2px"></i>income's share</span></div>
      <div class="note-line" id="sc-note"></div></div></div>`);
    if (!root) return;
    var r = MK.rng(17), P = [];
    for (var i = 0; i < 34; i++) P.push({ age: Math.round(18 + r() * 52), inc: Math.round(20000 + r() * 130000) });
    var Q = { age: 27, inc: 61000 }, mode = "raw";
    var ages = P.map(function (p) { return p.age; }), incs = P.map(function (p) { return p.inc; });
    var st = { am: MK.mean(ages), as: MK.std(ages), im: MK.mean(incs), is: MK.std(incs), amin: Math.min.apply(null, ages), amax: Math.max.apply(null, ages), imin: Math.min.apply(null, incs), imax: Math.max.apply(null, incs) };
    function tf(p) {
      if (mode === "raw") return [p.age, p.inc];
      if (mode === "minmax") return [(p.age - st.amin) / (st.amax - st.amin), (p.inc - st.imin) / (st.imax - st.imin)];
      return [(p.age - st.am) / st.as, (p.inc - st.im) / st.is];
    }
    function nn() {
      var q = tf(Q);
      return P.map(function (p, i) { var t = tf(p), da = (t[0] - q[0]) * (t[0] - q[0]), di = (t[1] - q[1]) * (t[1] - q[1]); return { i: i, d: Math.sqrt(da + di), sa: da / ((da + di) || 1) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
    }
    var api = OG.canvas(root.querySelector("#sc-cv"), function (ctx, w, h) {
      var pal = OG.palette(), T = P.map(tf), q = tf(Q), all = T.concat([q]);
      var xs = all.map(function (t) { return t[0]; }), ys = all.map(function (t) { return t[1]; });
      var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
      var span = Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), (Math.max.apply(null, ys) - Math.min.apply(null, ys)) * w / h) * 1.15;
      var hs = span * h / w;
      var M = MK.mapper(w, h, cx - span / 2, cx + span / 2, cy - hs / 2, cy + hs / 2);
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; for (var g = 1; g < 10; g++) { MK.line(ctx, w * g / 10, 0, w * g / 10, h, pal.grid); MK.line(ctx, 0, h * g / 10, w, h * g / 10, pal.grid); }
      var near = nn();
      near.forEach(function (n) { var t = T[n.i]; MK.line(ctx, M.X(q[0]), M.Y(q[1]), M.X(t[0]), M.Y(t[1]), pal.gold, 2, [4, 3]); });
      T.forEach(function (t, i) { var isN = near.some(function (n) { return n.i === i; }); MK.dot(ctx, M.X(t[0]), M.Y(t[1]), isN ? 7 : 5, isN ? pal.gold : MK.cls(0, .8), pal.bg); });
      MK.dot(ctx, M.X(q[0]), M.Y(q[1]), 9, pal.gold, pal.text, pal.gold);
      MK.text(ctx, "Q (27 y, €61k)", M.X(q[0]) + 12, M.Y(q[1]) - 12, pal.gold, pal, "left", 700);
      MK.text(ctx, "x = age" + (mode === "raw" ? " (years)" : " (scaled)") + " · y = income" + (mode === "raw" ? " (€)" : " (scaled)") + " · equal units on both axes", 10, h - 12, pal.muted, pal, "left", 500, 11);
    }, { height: 340 });
    function upd() {
      var near = nn();
      root.querySelector("#sc-nn").innerHTML = near.map(function (n, k) {
        var p = P[n.i]; return '<div style="flex-direction:column"><span style="display:flex;justify-content:space-between"><b>#' + (k + 1) + " · " + p.age + " y, €" + (p.inc / 1000).toFixed(0) + "k</b><span>d = " + (mode === "raw" ? n.d.toFixed(0) : f2(n.d)) + '</span></span><span class="contrib"><i style="width:' + (n.sa * 100) + '%;background:var(--cyan)"></i><i style="flex:1;background:var(--pink)"></i></span></div>';
      }).join("");
      var avgAge = MK.mean(near.map(function (n) { return P[n.i].age; }));
      root.querySelector("#sc-note").innerHTML = mode === "raw" ? "Age contributes <b>~0%</b> of the distance, so the 'nearest' customers just have similar incomes and their average age is <b>" + avgAge.toFixed(0) + "</b> (Q is 27). The axes use equal units, which is why the cloud looks squashed into a vertical line." :
        "Both features now contribute. The neighbors are similar in age <em>and</em> income (average age <b>" + avgAge.toFixed(0) + "</b>). " + (mode === "std" ? "Standardization: mean 0, std 1." : "Min-max: both features in [0, 1].");
      api.redraw();
    }
    MK.chips(root.querySelector("#sc-mode"), [{ label: "raw units", value: "raw" }, { label: "min-max [0,1]", value: "minmax" }, { label: "standardized (z-score)", value: "std" }], "raw", function (v) { mode = v; upd(); });
    upd();
  }

  /* ======================================================================
     Encoding explorer
     ====================================================================== */
  function encodeDemo() {
    var root = MK.mount("demo-encode",
      `<p class="demo-desc">Five houses with a nominal feature (<code>district</code>) and an ordinal one (<code>size</code>). Choose an encoding and see exactly what the model receives.</p>
      <div class="chips" id="en-mode"></div>
      <div class="table-wrap" style="margin-top:14px"><table class="enc-table" id="en-t"></table></div>
      <div class="note-line" id="en-note"></div>`);
    if (!root) return;
    var rows = [["Shire", "S"], ["Rivendell", "L"], ["Bree", "M"], ["Shire", "M"], ["Gondor", "L"]], D = ["Bree", "Gondor", "Rivendell", "Shire"], SZ = { S: 0, M: 1, L: 2 };
    var EMB = { Shire: [0.21, -0.63, 0.40], Bree: [0.18, -0.55, 0.12], Rivendell: [-0.71, 0.44, 0.83], Gondor: [-0.52, 0.61, -0.22] };
    function render(mode) {
      var t = root.querySelector("#en-t"), note = root.querySelector("#en-note"), h, b = "";
      if (mode === "raw") { h = "<tr><th>#</th><th>district</th><th>size</th></tr>"; rows.forEach(function (r, i) { b += "<tr><td>" + i + "</td><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }); note.innerHTML = "Strings: no model can do math on these. They must become numbers."; }
      else if (mode === "label") { h = "<tr><th>#</th><th>district_id</th><th>size_ord</th></tr>"; rows.forEach(function (r, i) { b += "<tr><td>" + i + '</td><td class="one">' + D.indexOf(r[0]) + '</td><td class="one">' + SZ[r[1]] + "</td></tr>"; }); note.innerHTML = '<span class="ok">size_ord ✓</span> S=0 &lt; M=1 &lt; L=2 keeps a real order. <span class="bad">district_id ✗</span> implies Shire(3) &gt; Rivendell(2) &gt; Bree(0) and that Gondor sits "between" them. That\'s a false relationship a linear model will happily exploit. (Tree models tolerate this better.)'; }
      else if (mode === "onehot") { h = "<tr><th>#</th>" + D.map(function (d) { return "<th>district_" + d + "</th>"; }).join("") + "<th>size_ord</th></tr>"; rows.forEach(function (r, i) { b += "<tr><td>" + i + "</td>" + D.map(function (d) { return d === r[0] ? '<td class="one">1</td>' : '<td class="zero">0</td>'; }).join("") + '<td class="one">' + SZ[r[1]] + "</td></tr>"; }); note.innerHTML = '<span class="ok">✓ The standard choice.</span> One binary column per category, so no fake ordering. The downside is width: a feature with 10,000 categories becomes 10,000 mostly-zero columns.'; }
      else { h = "<tr><th>#</th><th>emb₁</th><th>emb₂</th><th>emb₃</th><th>size_ord</th></tr>"; rows.forEach(function (r, i) { var e = EMB[r[0]]; b += "<tr><td>" + i + "</td>" + e.map(function (v) { return '<td class="one">' + v.toFixed(2) + "</td>"; }).join("") + '<td class="one">' + SZ[r[1]] + "</td></tr>"; }); note.innerHTML = "<b>Learned embeddings</b> (deep learning): each category gets a small dense vector that is <em>learned during training</em>. Similar districts end up with similar vectors (look at Shire vs Bree). It scales to millions of categories, and it's exactly how words become vectors in Phase 4."; }
      t.innerHTML = "<thead>" + h + "</thead><tbody>" + b + "</tbody>";
    }
    MK.chips(root.querySelector("#en-mode"), [{ label: "raw strings", value: "raw" }, { label: "label / ordinal", value: "label" }, { label: "one-hot", value: "onehot" }, { label: "embedding", value: "emb" }], "onehot", render);
    render("onehot");
  }

  /* ======================================================================
     K-fold CV animation
     ====================================================================== */
  function kfoldDemo() {
    var root = MK.mount("demo-kfold",
      `<p class="demo-desc">40 training samples split into <b>k</b> folds. In each round, the <b style="color:var(--pink)">pink fold</b> is held out for validation and the model trains on the <b style="color:var(--cyan)">rest</b>. Press <b>Run</b> to animate. Notice how larger k means smaller validation folds and noisier individual scores, but more training data per round.</p>
      <div class="mk-row">${MK.slider("kf-k", "k (folds)", 2, 10, 1, 5)}<button class="btn primary" id="kf-run" type="button">▶ Run cross-validation</button></div>
      <div class="demo-stage" style="padding:14px 16px;margin-top:12px" id="kf-rows"></div>
      <div class="readout"><div><span>CV score (mean)</span><b class="hl" id="kf-m">–</b></div><div><span>± std</span><b id="kf-s">–</b></div><div><span>models trained</span><b id="kf-n">–</b></div></div>`);
    if (!root) return;
    var k = 5, timer, N = 40;
    function run() {
      clearInterval(timer);
      var rows = root.querySelector("#kf-rows"); rows.innerHTML = ""; var scores = [], r = MK.rng(k * 13 + Date.now() % 1000), i = 0;
      ["kf-m", "kf-s", "kf-n"].forEach(function (id) { root.querySelector("#" + id).textContent = "–"; });
      timer = setInterval(function () {
        if (i >= k) { clearInterval(timer); return; }
        var lo = Math.floor(i * N / k), hi = Math.floor((i + 1) * N / k), cells = "";
        for (var c = 0; c < N; c++) cells += c >= lo && c < hi ? '<i class="v"></i>' : "<i></i>";
        var sc = OG.clamp(0.86 + MK.randn(r) * 0.12 / Math.sqrt(hi - lo), 0.5, 0.99); scores.push(sc);
        rows.appendChild(OG.el("div", { class: "kf-row" }, "<span>fold " + (i + 1) + '</span><div class="kf-cells">' + cells + "</div><b>" + sc.toFixed(3) + "</b>"));
        root.querySelector("#kf-m").textContent = MK.mean(scores).toFixed(3); root.querySelector("#kf-s").textContent = "± " + MK.std(scores).toFixed(3); root.querySelector("#kf-n").textContent = scores.length;
        i++;
      }, 420);
    }
    MK.bind(root, "kf-k", null, function (v) { k = v; run(); });
    root.querySelector("#kf-run").addEventListener("click", run);
    run();
  }

  /* ======================================================================
     Threshold lab: confusion matrix + ROC
     ====================================================================== */
  function erf(x) { var s = x < 0 ? -1 : 1; x = Math.abs(x); var t = 1 / (1 + 0.3275911 * x); var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
  function Phi(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  function rocDemo() {
    var root = MK.mount("demo-roc",
      `<p class="demo-desc">The model gives every sample a score between 0 and 1. <b style="color:var(--cyan)">Negatives</b> and <b style="color:var(--pink)">positives</b> form two overlapping distributions. <b>Drag the threshold</b> (or use the slider). Everything to its right is predicted positive. Then change how well the model separates the classes, and how rare positives are.</p>
      <div class="demo-split"><div><div class="demo-stage"><canvas id="rc-cv"></canvas></div>
        <div class="grid-2" style="margin:14px 0 0">${MK.slider("rc-t", "threshold t", 0.02, 0.98, 0.01, 0.5, f2)}${MK.slider("rc-s", "model quality (separation)", 0, 0.5, 0.01, 0.25, f2)}</div>
        ${MK.slider("rc-p", "prevalence (% positives)", 1, 50, 1, 20, function (v) { return v + "%"; })}
      </div>
      <div class="demo-controls"><div class="demo-stage"><canvas id="rc-roc"></canvas></div>
        <div class="cm" id="rc-cm"></div></div></div>
      <div class="readout"><div><span>accuracy</span><b id="rc-acc"></b></div><div><span>precision</span><b id="rc-pr" class="hl"></b></div><div><span>recall (TPR)</span><b id="rc-re" class="hl"></b></div><div><span>F1</span><b id="rc-f1"></b></div><div><span>FPR</span><b id="rc-fpr"></b></div><div><span>ROC-AUC</span><b id="rc-auc"></b></div></div>`);
    if (!root) return;
    var S = { t: 0.5, sep: 0.25, prev: 0.2 }, sd = 0.11, N = 1000;
    function mu() { return [0.5 - S.sep / 2 - 0.02, 0.5 + S.sep / 2 + 0.02]; }
    function rates(t) { var m = mu(); return { tpr: 1 - Phi((t - m[1]) / sd), fpr: 1 - Phi((t - m[0]) / sd) }; }
    var P0;
    var api = OG.canvas(root.querySelector("#rc-cv"), function (ctx, w, h) {
      var pal = OG.palette(), m = mu(), P = MK.mapper(w, h, 0, 1, 0, 1, 0); P0 = P;
      var nN = (1 - S.prev), nP = S.prev, pk = 1 / (sd * Math.sqrt(2 * Math.PI)), sc = 0.86 / (pk * Math.max(nN, nP));
      var g = function (x, mm, wt) { return wt * Math.exp(-(x - mm) * (x - mm) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI)) * sc; };
      for (var gx = 0.1; gx < 1; gx += 0.1) MK.line(ctx, P.X(gx), 0, P.X(gx), h, pal.grid);
      function area(mm, wt, a, b, col) { ctx.beginPath(); ctx.moveTo(P.X(a), P.Y(0)); for (var i = 0; i <= 120; i++) { var x = a + (b - a) * i / 120; ctx.lineTo(P.X(x), P.Y(g(x, mm, wt))); } ctx.lineTo(P.X(b), P.Y(0)); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
      area(m[0], nN, 0, S.t, MK.cls(0, .18)); area(m[0], nN, S.t, 1, "rgba(251,191,36,.45)");
      area(m[1], nP, 0, S.t, "rgba(248,113,113,.5)"); area(m[1], nP, S.t, 1, MK.cls(1, .3));
      MK.curve(ctx, P, function (x) { return g(x, m[0], nN); }, MK.cls(0), 2.4);
      MK.curve(ctx, P, function (x) { return g(x, m[1], nP); }, MK.cls(1), 2.4);
      MK.line(ctx, P.X(S.t), 0, P.X(S.t), h, pal.text, 2.5);
      MK.dot(ctx, P.X(S.t), 16, 7, pal.text, null, pal.text);
      MK.text(ctx, "← predict negative", P.X(S.t) - 10, 16, pal.text2, pal, "right", 600, 11);
      MK.text(ctx, "predict positive →", P.X(S.t) + 10, 16, pal.text2, pal, "left", 600, 11);
      MK.text(ctx, "FP", Math.min(P.X(S.t) + 24, w - 20), h - 14, pal.amber, pal, "left", 700);
      MK.text(ctx, "FN", Math.max(P.X(S.t) - 24, 20), h - 14, pal.red, pal, "right", 700);
      MK.text(ctx, "score →", w - 6, h - 30, pal.muted, pal, "right", 500, 11);
    }, { height: 260 });
    var rapi = OG.canvas(root.querySelector("#rc-roc"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -0.04, 1.04, -0.06, 1.04);
      MK.line(ctx, P.X(0), P.Y(0), P.X(1), P.Y(1), pal.faint, 1.2, [5, 5]);
      ctx.strokeStyle = pal.border; MK.line(ctx, P.X(0), P.Y(0), P.X(1), P.Y(0), pal.gridStrong, 1); MK.line(ctx, P.X(0), P.Y(0), P.X(0), P.Y(1), pal.gridStrong, 1);
      ctx.beginPath(); for (var i = 0; i <= 200; i++) { var r = rates(1.4 - 1.8 * i / 200); var x = P.X(r.fpr), y = P.Y(r.tpr); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.lineTo(P.X(1), P.Y(0)); ctx.lineTo(P.X(0), P.Y(0)); ctx.closePath(); ctx.fillStyle = pal.phaseA(.14); ctx.fill();
      ctx.beginPath(); for (i = 0; i <= 200; i++) { r = rates(1.4 - 1.8 * i / 200); x = P.X(r.fpr); y = P.Y(r.tpr); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      var c = rates(S.t); MK.dot(ctx, P.X(c.fpr), P.Y(c.tpr), 7, pal.text, null, pal.text);
      MK.text(ctx, "ROC: TPR vs FPR", 10, 12, pal.text2, pal, "left", 600, 11);
      MK.text(ctx, "FPR →", w - 6, h - 8, pal.muted, pal, "right", 500, 10.5);
    }, { height: 200 });
    function upd() {
      var r = rates(S.t), nP = N * S.prev, nN = N - nP;
      var TP = r.tpr * nP, FN = nP - TP, FP = r.fpr * nN, TN = nN - FP;
      var pr = TP / ((TP + FP) || 1), re = r.tpr, f1 = 2 * pr * re / ((pr + re) || 1), m = mu();
      root.querySelector("#rc-cm").innerHTML = '<div class="h"></div><div class="h">pred +</div><div class="h">pred −</div><div class="h">actual +</div><div class="tp"><b>' + Math.round(TP) + "</b><small>TP</small></div><div class=\"fn\"><b>" + Math.round(FN) + '</b><small>FN</small></div><div class="h">actual −</div><div class="fp"><b>' + Math.round(FP) + '</b><small>FP</small></div><div class="tn"><b>' + Math.round(TN) + "</b><small>TN</small></div>";
      root.querySelector("#rc-acc").textContent = MK.pct((TP + TN) / N); root.querySelector("#rc-pr").textContent = MK.pct(pr); root.querySelector("#rc-re").textContent = MK.pct(re);
      root.querySelector("#rc-f1").textContent = f3(f1); root.querySelector("#rc-fpr").textContent = MK.pct(r.fpr);
      root.querySelector("#rc-auc").textContent = f3(Phi((m[1] - m[0]) / (sd * Math.SQRT2)));
      api.redraw(); rapi.redraw();
    }
    var tS = MK.bind(root, "rc-t", f2, function (v) { S.t = v; upd(); });
    MK.bind(root, "rc-s", f2, function (v) { S.sep = v; upd(); });
    MK.bind(root, "rc-p", function (v) { return v + "%"; }, function (v) { S.prev = v / 100; upd(); });
    var cv = root.querySelector("#rc-cv"), drag = false; cv.style.cursor = "ew-resize";
    function mv(e) { var p = OG.pointer(cv, e); S.t = OG.clamp(+P0.ix(p.x).toFixed(2), 0.02, 0.98); tS.set(S.t); upd(); }
    cv.addEventListener("pointerdown", function (e) { drag = true; cv.setPointerCapture(e.pointerId); mv(e); });
    cv.addEventListener("pointermove", function (e) { if (drag) mv(e); });
    cv.addEventListener("pointerup", function () { drag = false; });
    upd();
  }
})();
