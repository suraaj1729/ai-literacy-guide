/* ==========================================================================
   Elective 2 · Recommenders & Forecasting — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".mf-grid{display:grid;grid-template-columns:70px repeat(6,minmax(0,1fr));gap:4px;font:600 12.5px/1.2 var(--font-mono)}",
    ".mf-grid > div{padding:8px 4px;border-radius:7px;text-align:center;background:var(--solid);border:1px solid var(--border)}",
    ".mf-grid .h{background:none;border:0;color:var(--muted);font-size:10px;padding:4px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".mf-grid .o{color:var(--text)}",
    ".mf-grid .t{border:1.5px dashed var(--phase)}",
    ".mf-grid small{display:block;font-size:10px;color:var(--muted);margin-top:2px}"
  ]);
  OG.onReady(function () { mf(); bandit(); forecast(); anomaly(); });

  /* ======================================================================
     Matrix factorization trainer (biased MF, SGD)
     ====================================================================== */
  function mf() {
    var ITEMS = ["Heist", "Chase", "Blast", "Letters", "Harbor", "Vows"];
    var USERS = ["Ana", "Ben", "Cai", "Dev", "Eva", "Fin", "Gia", "Hal"];
    var R = [[5, 5, 5, 1, 2, 1], [4, 5, 5, 1, 1, 2], [5, 4, 5, 1, 1, 2], [1, 1, 1, 5, 4, 5], [2, 1, 2, 4, 5, 5], [1, 1, 2, 5, 5, 4], [4, 4, 5, 4, 5, 4], [2, 1, 2, 2, 1, 2]];
    var TEST = { "0,2": 1, "1,3": 1, "3,1": 1, "4,5": 1, "6,0": 1, "5,4": 1 };
    var root = MK.mount("demo-mf",
      `<p class="demo-desc">Eight users rated six films (three action 💥, three drama 💌). Dashed cells are <b>hidden test ratings</b> the model never sees. Train biased matrix factorization with SGD on the visible ratings (predictions are clipped to the 1–5 scale) and compare: k = 0 (biases only), k = 1, and k = 2 or 3 with λ = 0 versus λ = 0.2.</p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        <span class="lbl">latent factors k</span><div class="chips" id="mf-k"></div>
        ${MK.slider("mf-l", "regularization λ", 0, 0.5, 0.01, 0.05, function (v) { return v.toFixed(2); })}
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn primary" id="mf-go" type="button">▶ train 300 epochs</button><button class="btn" id="mf-rs" type="button">↺ reset</button></div>
        <div class="readout"><div><span>epoch</span><b id="mf-e"></b></div><div><span>train RMSE</span><b id="mf-tr"></b></div><div><span>test RMSE (hidden)</span><b id="mf-te" class="hl"></b></div></div>
        <div class="demo-stage" style="margin-top:10px"><canvas id="mf-cv"></canvas></div>
      </div><div><div class="mf-grid" id="mf-g"></div></div></div>
      <div class="note-line" id="mf-n"></div>`);
    if (!root) return;
    var S = { k: 1, lam: 0.05 }, st, hist = [], running = null;
    MK.chips(root.querySelector("#mf-k"), [0, 1, 2, 3].map(function (k) { return { label: "k = " + k, value: k }; }), 1, function (k) { S.k = k; reset(); });
    MK.bind(root, "mf-l", function (v) { return v.toFixed(2); }, function (v) { S.lam = v; });
    var obs = []; R.forEach(function (row, u) { row.forEach(function (r, i) { if (!TEST[u + "," + i]) obs.push([u, i, r]); }); });
    var mu = MK.mean(obs.map(function (o) { return o[2]; }));
    function reset() {
      if (running) { running.stop(); running = null; }
      var rnd = MK.rng(11); st = { e: 0, rnd: rnd, bu: [0, 0, 0, 0, 0, 0, 0, 0], bi: [0, 0, 0, 0, 0, 0], P: [], Q: [] };
      for (var a = 0; a < 8; a++) { st.P.push([]); for (var f = 0; f < S.k; f++) st.P[a].push(0.1 * MK.randn(rnd)); }
      for (var c = 0; c < 6; c++) { st.Q.push([]); for (var f2 = 0; f2 < S.k; f2++) st.Q[c].push(0.1 * MK.randn(rnd)); }
      hist = []; draw();
    }
    function raw(u, i) { var d = 0; for (var f = 0; f < S.k; f++) d += st.P[u][f] * st.Q[i][f]; return mu + st.bu[u] + st.bi[i] + d; }
    function pred(u, i) { return Math.max(1, Math.min(5, raw(u, i))); }   // clipped to the rating scale
    function rmse(test) { var s = 0, n = 0; R.forEach(function (row, u) { row.forEach(function (r, i) { if (!!TEST[u + "," + i] === test) { var e = r - pred(u, i); s += e * e; n++; } }); }); return Math.sqrt(s / n); }
    function epoch() {
      var eta = 0.03, lam = S.lam, order = obs.slice(); MK.shuffle(order, st.rnd);
      order.forEach(function (o) {
        var u = o[0], i = o[1], e = o[2] - raw(u, i);
        st.bu[u] += eta * (e - lam * st.bu[u]); st.bi[i] += eta * (e - lam * st.bi[i]);
        for (var f = 0; f < S.k; f++) { var pu = st.P[u][f], qi = st.Q[i][f]; st.P[u][f] += eta * (e * qi - lam * pu); st.Q[i][f] += eta * (e * pu - lam * qi); }
      });
      st.e++; hist.push([rmse(false), rmse(true)]);
    }
    var api = OG.canvas(root.querySelector("#mf-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 30, Rr = w - 8, T = 8, B = h - 18, maxY = 2.5;
      [0, 1, 2].forEach(function (v) { var y = B - (B - T) * v / maxY; MK.line(ctx, L, y, Rr, y, pal.grid, 1); MK.text(ctx, v.toFixed(0), L - 5, y + 4, pal.muted, pal, "right", 500, 9.5); });
      MK.text(ctx, "epochs →", Rr, h - 4, pal.muted, pal, "right", 500, 9.5);
      [[0, pal.muted, "train"], [1, pal.phase, "test"]].forEach(function (c) {
        if (!hist.length) return; ctx.beginPath();
        hist.forEach(function (hh, j) { var x = L + (Rr - L) * j / Math.max(300, hist.length), y = B - (B - T) * Math.min(hh[c[0]], maxY) / maxY; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = c[1]; ctx.lineWidth = 2; ctx.stroke();
      });
      MK.text(ctx, "train", Rr, T + 10, pal.muted, pal, "right", 700, 10); MK.text(ctx, "test", Rr, T + 23, pal.phase, pal, "right", 700, 10);
    }, { height: 130 });
    function draw() {
      var g = '<div class="h"></div>' + ITEMS.map(function (t, i) { return '<div class="h" title="' + t + '">' + (i < 3 ? "💥" : "💌") + "<br>" + t + "</div>"; }).join("");
      R.forEach(function (row, u) {
        g += '<div class="h" style="text-align:left">' + USERS[u] + "</div>";
        row.forEach(function (r, i) {
          var t = !!TEST[u + "," + i], p = Math.max(1, Math.min(5, pred(u, i))), a = (p - 1) / 4;
          var bg = "background:rgba(var(--phase-rgb)," + (0.08 + 0.5 * a).toFixed(2) + ")";
          g += t ? '<div class="t" style="' + bg + '">' + p.toFixed(1) + "<small>actual " + r + "</small></div>" : '<div class="o" style="' + bg + '">' + r + "<small>pred " + p.toFixed(1) + "</small></div>";
        });
      });
      root.querySelector("#mf-g").innerHTML = g;
      root.querySelector("#mf-e").textContent = st.e;
      root.querySelector("#mf-tr").textContent = rmse(false).toFixed(3);
      root.querySelector("#mf-te").textContent = rmse(true).toFixed(3);
      var te = rmse(true), tr = rmse(false);
      root.querySelector("#mf-n").innerHTML = st.e === 0 ? "Untrained: every prediction is roughly the global mean. Press train." :
        S.k === 0 ? "Biases only (train " + tr.toFixed(2) + ", test " + te.toFixed(2) + "): the model knows who rates generously and which films are liked overall, but nothing about <em>taste</em>, so it can't tell that Dev will dislike an action film." :
        S.k === 1 ? "One factor (train " + tr.toFixed(2) + ", test " + te.toFixed(2) + "): the single latent dimension learns the action-versus-drama axis, which is exactly the structure in this data, so the hidden ratings are predicted well. That's collaborative filtering: no genre labels were given." :
        (te > tr + 0.5 ? "With " + S.k + " factors and λ = " + S.lam.toFixed(2) + ", train error (" + tr.toFixed(2) + ") is far below test error (" + te.toFixed(2) + "): the extra factors memorize individual quirks of a tiny dataset. Raise λ and retrain: regularization trades a little train error for much better generalization." :
          "With " + S.k + " factors and λ = " + S.lam.toFixed(2) + " (train " + tr.toFixed(2) + ", test " + te.toFixed(2) + "): regularization keeps the extra capacity in check. Compare with k = 1: more factors only help when the data has more structure to explain.");
      api.redraw();
    }
    root.querySelector("#mf-go").addEventListener("click", function () {
      if (running) return;
      var target = st.e + 300;
      running = MK.loop(function () { for (var j = 0; j < 5 && st.e < target; j++) epoch(); draw(); if (st.e >= target) { running.stop(); running = null; } });
      running.start();
    });
    root.querySelector("#mf-rs").addEventListener("click", reset);
    reset();
  }

  /* ======================================================================
     Bandit simulator
     ====================================================================== */
  function gamma(k, r) { // Marsaglia–Tsang, k >= 1
    var d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) { var x = MK.randn(r), v = 1 + c * x; if (v <= 0) continue; v = v * v * v; var u = r(); if (u < 1 - 0.0331 * x * x * x * x) return d * v; if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
  }
  function beta(a, b, r) { var x = gamma(a, r), y = gamma(b, r); return x / (x + y); }
  function bandit() {
    var root = MK.mount("demo-bandit",
      `<p class="demo-desc">Three headlines with true click-through rates unknown to the algorithm. Each strategy chooses one per impression and learns from the clicks. Curves show <b>cumulative regret</b>: clicks lost compared with always showing the best headline. Both strategies see the same random user behavior.</p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        <span class="lbl">true CTRs</span><div class="chips" id="bd-s"></div>
        ${MK.slider("bd-e", "ε for ε-greedy", 0.01, 0.3, 0.01, 0.1, function (v) { return v.toFixed(2); })}
        ${MK.slider("bd-n", "impressions", 2000, 100000, 1000, 50000, function (v) { return OG.fmt(v, 0); })}
        <button class="btn" id="bd-go" type="button" style="margin-top:6px">↻ new random run</button>
        <div class="readout"><div><span>ε-greedy regret</span><b id="bd-re"></b></div><div><span>Thompson regret</span><b id="bd-rt" class="hl"></b></div><div><span>best-arm share (ε / Thompson)</span><b id="bd-b"></b></div></div>
      </div><div><div class="demo-stage"><canvas id="bd-cv"></canvas></div></div></div>
      <div class="note-line" id="bd-note"></div>`);
    if (!root) return;
    var SC = { "5% · 4% · 3%": [0.05, 0.04, 0.03], "5% · 4.8% · 3%": [0.05, 0.048, 0.03], "10% · 5% · 2%": [0.1, 0.05, 0.02] };
    var S = { p: SC["5% · 4% · 3%"], eps: 0.1, n: 50000, seed: 3 }, res;
    MK.chips(root.querySelector("#bd-s"), Object.keys(SC).map(function (k) { return { label: k, value: k }; }), "5% · 4% · 3%", function (k) { S.p = SC[k]; run(); });
    MK.bind(root, "bd-e", function (v) { return v.toFixed(2); }, function (v) { S.eps = v; run(); });
    MK.bind(root, "bd-n", function (v) { return OG.fmt(v, 0); }, function (v) { S.n = v; run(); });
    root.querySelector("#bd-go").addEventListener("click", function () { S.seed++; run(); });
    function run() {
      var best = Math.max.apply(null, S.p), K = S.p.length;
      function sim(kind) {
        var r = MK.rng(S.seed * 97 + (kind === "eps" ? 1 : 2)), env = MK.rng(S.seed * 31), n = [0, 0, 0], s = [0, 0, 0], reg = 0, curve = [], bestPulls = 0, bi = S.p.indexOf(best);
        for (var t = 0; t < S.n; t++) {
          var a;
          if (kind === "eps") {
            if (r() < S.eps || t < K) a = t < K ? t : Math.floor(r() * K);
            else { a = 0; for (var j = 1; j < K; j++) if (s[j] / n[j] > s[a] / n[a]) a = j; }
          } else {
            var bv = -1; a = 0; for (var j2 = 0; j2 < K; j2++) { var v = beta(1 + s[j2], 1 + n[j2] - s[j2], r); if (v > bv) { bv = v; a = j2; } }
          }
          var u = env(), click = u < S.p[a] ? 1 : 0;   // same user draws for both strategies
          n[a]++; s[a] += click; reg += best - S.p[a]; if (a === bi) bestPulls++;
          if (t % Math.max(1, Math.floor(S.n / 200)) === 0) curve.push(reg);
        }
        return { reg: reg, curve: curve, share: bestPulls / S.n };
      }
      res = { e: sim("eps"), t: sim("ts") };
      root.querySelector("#bd-re").textContent = res.e.reg.toFixed(0) + " clicks";
      root.querySelector("#bd-rt").textContent = res.t.reg.toFixed(0) + " clicks";
      root.querySelector("#bd-b").textContent = MK.pct(res.e.share, 0) + " / " + MK.pct(res.t.share, 0);
      root.querySelector("#bd-note").innerHTML = "ε-greedy's regret grows in a straight line, because it keeps spending a fixed " + MK.pct(S.eps, 0) + " of traffic on random headlines forever. Thompson sampling's curve flattens once the evidence separates the arms. Over a short run (try 10,000 impressions) the two look similar, because Thompson is still exploring; the difference compounds with time. When two arms are close (5% vs 4.8%), both need many impressions to tell them apart.";
      api.redraw();
    }
    var api = OG.canvas(root.querySelector("#bd-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 44, Rr = w - 10, T = 12, B = h - 24, mx = Math.max(res.e.reg, res.t.reg, 1);
      [0, 0.5, 1].forEach(function (f) { var y = B - (B - T) * f; MK.line(ctx, L, y, Rr, y, pal.grid, 1); MK.text(ctx, (mx * f).toFixed(0), L - 5, y + 4, pal.muted, pal, "right", 500, 9.5); });
      MK.text(ctx, "impressions →", Rr, h - 6, pal.muted, pal, "right", 500, 10);
      [[res.e.curve, pal.amber, "ε-greedy"], [res.t.curve, pal.phase, "Thompson"]].forEach(function (c, ci) {
        ctx.beginPath(); c[0].forEach(function (v, j) { var x = L + (Rr - L) * j / (c[0].length - 1), y = B - (B - T) * v / mx; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = c[1]; ctx.lineWidth = 2.4; ctx.stroke(); MK.text(ctx, c[2], L + 8, T + 12 + ci * 14, c[1], pal, "left", 700, 10.5);
      });
    }, { height: 260 });
    run();
  }

  /* ======================================================================
     Forecasting lab
     ====================================================================== */
  function forecast() {
    var SEAS = [10, 12, 8, 5, 15, -25, -25], N = 140, TR = 112, H = N - TR;
    var rnd = MK.rng(10), Y = [];
    for (var t = 0; t < N; t++) { var v = 100 + 0.3 * t + SEAS[t % 7] + 6 * MK.randn(rnd); if (t === 124) v -= 45; Y.push(Math.round(v * 10) / 10); }
    var root = MK.mount("demo-forecast",
      `<p class="demo-desc">Sixteen weeks of daily orders with an upward trend, a weekly pattern (quiet weekends) and noise. Models are fitted on the first 16 weeks minus the last 4; the last 4 weeks are the test horizon. The day-124 dip is a holiday no model knows about. <i class="muted">(Synthetic data; all computations are real.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        <span class="lbl">method</span><div class="chips" id="fc-m"></div>
        ${MK.slider("fc-a", "smoothing α", 0.05, 1, 0.05, 0.1, function (v) { return v.toFixed(2); })}
        <div class="readout"><div><span>MAE</span><b id="fc-mae" class="hl"></b></div><div><span>RMSE</span><b id="fc-rmse"></b></div><div><span>MAPE</span><b id="fc-mape"></b></div><div><span>MASE</span><b id="fc-mase"></b></div></div>
      </div><div><div class="demo-stage"><canvas id="fc-cv"></canvas></div></div></div>
      <div class="note-line" id="fc-note"></div>`);
    if (!root) return;
    var S = { m: "hw", a: 0.1 };
    var M = [["naive", "naive"], ["snaive", "seasonal naive"], ["ma", "7-day average"], ["ses", "SES"], ["hw", "Holt–Winters"]];
    MK.chips(root.querySelector("#fc-m"), M.map(function (m) { return { label: m[1], value: m[0] }; }), "hw", function (m) { S.m = m; upd(); });
    MK.bind(root, "fc-a", function (v) { return v.toFixed(2); }, function (v) { S.a = v; upd(); });
    var train = Y.slice(0, TR), test = Y.slice(TR);
    function fc(m) {
      var out = [], h;
      if (m === "naive") for (h = 0; h < H; h++) out.push(train[TR - 1]);
      else if (m === "snaive") for (h = 0; h < H; h++) out.push(train[TR - 7 + (h % 7)]);
      else if (m === "ma") { var avg = MK.mean(train.slice(TR - 7)); for (h = 0; h < H; h++) out.push(avg); }
      else if (m === "ses") { var l = train[0]; for (var t = 1; t < TR; t++) l = S.a * train[t] + (1 - S.a) * l; for (h = 0; h < H; h++) out.push(l); }
      else {
        var al = S.a, be = 0.05, ga = 0.2, m7 = 7, lv = MK.mean(train.slice(0, 7)), b = (MK.mean(train.slice(7, 14)) - lv) / 7, s = [];
        for (var i = 0; i < 7; i++) s.push(train[i] - lv);
        for (var t2 = 7; t2 < TR; t2++) {
          var y = train[t2], sOld = s[t2 - m7], lPrev = lv, bPrev = b;
          lv = al * (y - sOld) + (1 - al) * (lPrev + bPrev);
          b = be * (lv - lPrev) + (1 - be) * bPrev;
          s.push(ga * (y - lPrev - bPrev) + (1 - ga) * sOld);
        }
        for (h = 1; h <= H; h++) out.push(lv + h * b + s[TR - m7 + ((h - 1) % m7)]);
      }
      return out;
    }
    var scale = 0; for (var t3 = 7; t3 < TR; t3++) scale += Math.abs(train[t3] - train[t3 - 7]); scale /= (TR - 7);
    var F = [];
    var api = OG.canvas(root.querySelector("#fc-cv"), function (ctx, w, h) {
      var pal = OG.palette(), lo = 40, hi = 170, L = 34, Rr = w - 8, T = 10, B = h - 20, start = 70;
      var X = function (t) { return L + (Rr - L) * (t - start) / (N - 1 - start); }, Yp = function (v) { return B - (B - T) * (v - lo) / (hi - lo); };
      [50, 100, 150].forEach(function (v) { MK.line(ctx, L, Yp(v), Rr, Yp(v), pal.grid, 1); MK.text(ctx, v, L - 5, Yp(v) + 4, pal.muted, pal, "right", 500, 9.5); });
      ctx.fillStyle = pal.phaseA(0.06); ctx.fillRect(X(TR - 0.5), T, Rr - X(TR - 0.5), B - T);
      MK.text(ctx, "test horizon", X(TR) + 6, T + 12, pal.muted, pal, "left", 600, 10);
      ctx.beginPath(); for (var t = start; t < N; t++) { t === start ? ctx.moveTo(X(t), Yp(Y[t])) : ctx.lineTo(X(t), Yp(Y[t])); } ctx.strokeStyle = pal.text2; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); F.forEach(function (v, j) { var t = TR + j; j ? ctx.lineTo(X(t), Yp(v)) : ctx.moveTo(X(t), Yp(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      MK.dot(ctx, X(124), Yp(Y[124]), 4, pal.red);
    }, { height: 280 });
    function upd() {
      F = fc(S.m);
      var ae = 0, se = 0, pe = 0;
      test.forEach(function (y, j) { var e = y - F[j]; ae += Math.abs(e); se += e * e; pe += Math.abs(e) / Math.abs(y); });
      var mae = ae / H;
      root.querySelector("#fc-mae").textContent = mae.toFixed(1);
      root.querySelector("#fc-rmse").textContent = Math.sqrt(se / H).toFixed(1);
      root.querySelector("#fc-mape").textContent = MK.pct(pe / H, 1);
      root.querySelector("#fc-mase").innerHTML = '<span class="' + (mae / scale < 1 ? "ok" : "bad") + '">' + (mae / scale).toFixed(2) + "</span>";
      var notes = {
        naive: "The naive forecast repeats the last day for four weeks, ignoring the weekly cycle entirely.",
        snaive: "Seasonal naive repeats last week: it captures the weekly shape for free but misses the trend. It is the baseline that MASE is measured against.",
        ma: "A flat 7-day average gets the level right on average but flattens the weekday/weekend pattern.",
        ses: "SES produces a flat forecast: whatever α, it has no notion of trend or weekly seasonality. Try α near 1, where it becomes the naive forecast.",
        hw: "Holt–Winters tracks level, trend and the weekly pattern. With heavy smoothing (α around 0.1) it reaches a MASE of about 0.75, clearly ahead of seasonal naive (about 1.26), which repeats last week and so falls further behind the trend with every week of the horizon. Raise α and it starts chasing the noise of the last few days: the error climbs steadily and passes 1 at α ≈ 0.8. Seasonal naive is still the bar every forecast must be compared with; here the trend lets a model clear it. No model anticipates the day-124 holiday: known events must be supplied as features or adjustments."
      };
      root.querySelector("#fc-note").textContent = notes[S.m];
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Anomaly detector lab
     ====================================================================== */
  function anomaly() {
    var N = 24 * 14, rnd = MK.rng(9), Y = [], A = [];
    for (var t = 0; t < N; t++) {
      var hr = t % 24, base = 400 + 320 * Math.max(0, Math.sin(Math.PI * (hr - 6) / 16)), v = base * (1 + 0.06 * MK.randn(rnd)), an = 0;
      if (t >= 24 * 9 + 1 && t <= 24 * 9 + 4) { v = 40 + 10 * rnd(); an = 1; }           // night-time outage
      if (t >= 24 * 11 + 12 && t <= 24 * 11 + 13) { v = base * 1.9; an = 1; }              // daytime spike
      if (t >= 24 * 12 + 15 && t <= 24 * 12 + 18) { v = base * 0.55; an = 1; }             // afternoon drop
      Y.push(v); A.push(an);
    }
    var root = MK.mount("demo-anomaly",
      `<p class="demo-desc">Two weeks of hourly request counts with a strong daily cycle and three real incidents (shaded): a night-time outage, a daytime spike and an afternoon drop. Compare a detector on raw values with one on residuals from a seasonal baseline (the median of the same hour over the previous 7 days), scored robustly with the MAD. Detection starts on day 8, once a week of history exists. <i class="muted">(Synthetic data.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        <span class="lbl">detector</span><div class="chips" id="an-m"></div>
        ${MK.slider("an-t", "threshold (robust z)", 2, 8, 0.5, 4, function (v) { return v.toFixed(1); })}
        <div class="readout"><div><span>incidents caught</span><b id="an-c" class="hl"></b></div><div><span>precision of flags</span><b id="an-p"></b></div><div><span>false alarms / day</span><b id="an-f"></b></div></div>
      </div><div><div class="demo-stage"><canvas id="an-cv"></canvas></div></div></div>
      <div class="note-line" id="an-note"></div>`);
    if (!root) return;
    var S = { m: "seasonal", t: 4 };
    MK.chips(root.querySelector("#an-m"), [{ label: "raw values", value: "raw" }, { label: "seasonal residuals", value: "seasonal" }], "seasonal", function (m) { S.m = m; upd(); });
    MK.bind(root, "an-t", function (v) { return v.toFixed(1); }, function (v) { S.t = v; upd(); });
    function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
    var START = 24 * 7, flags = [];
    function scores() {
      var z = [];
      if (S.m === "raw") {
        var hist = Y.slice(0, START), med = median(hist), mad = median(hist.map(function (v) { return Math.abs(v - med); })) * 1.4826;
        for (var t = 0; t < N; t++) z.push(t < START ? 0 : (Y[t] - med) / mad);
      } else {
        var res = [];
        for (var t2 = 0; t2 < N; t2++) { if (t2 < START) { res.push(0); continue; } var same = []; for (var d = 1; d <= 7; d++) same.push(Y[t2 - 24 * d]); var b = median(same); res.push((Y[t2] - b) / b); }
        for (var t3 = 0; t3 < N; t3++) {
          if (t3 < START) { z.push(0); continue; }
          var win = res.slice(Math.max(START, t3 - 72), t3);              // trailing 3 days; MAD is robust to the odd incident inside it
          if (win.length < 12) win = res.slice(START, START + 48);
          var m = median(win), mad2 = median(win.map(function (v) { return Math.abs(v - m); })) * 1.4826 || 0.05;
          z.push((res[t3] - m) / mad2);
        }
      }
      return z;
    }
    var api = OG.canvas(root.querySelector("#an-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 38, Rr = w - 8, T = 10, B = h - 20, mx = 1500, start = 24 * 6;
      var X = function (t) { return L + (Rr - L) * (t - start) / (N - 1 - start); }, Yp = function (v) { return B - (B - T) * Math.min(v, mx) / mx; };
      [0, 500, 1000, 1500].forEach(function (v) { MK.line(ctx, L, Yp(v), Rr, Yp(v), pal.grid, 1); MK.text(ctx, v, L - 5, Yp(v) + 4, pal.muted, pal, "right", 500, 9.5); });
      for (var t = start; t < N; t++) if (A[t]) { ctx.fillStyle = "rgba(248,113,113,.16)"; ctx.fillRect(X(t - 0.5), T, X(t + 0.5) - X(t - 0.5), B - T); }
      for (var d = 7; d <= 13; d++) MK.text(ctx, "d" + d, X(d * 24), h - 6, pal.muted, pal, "center", 500, 9.5);
      ctx.beginPath(); for (var t2 = start; t2 < N; t2++) { t2 === start ? ctx.moveTo(X(t2), Yp(Y[t2])) : ctx.lineTo(X(t2), Yp(Y[t2])); } ctx.strokeStyle = pal.text2; ctx.lineWidth = 1.3; ctx.stroke();
      flags.forEach(function (t3) { MK.dot(ctx, X(t3), Yp(Y[t3]), 3.6, A[t3] ? pal.green : pal.red); });
    }, { height: 260 });
    function upd() {
      var z = scores(); flags = [];
      for (var t = START; t < N; t++) if (Math.abs(z[t]) >= S.t) flags.push(t);
      var inc = [[24 * 9 + 1, 24 * 9 + 4], [24 * 11 + 12, 24 * 11 + 13], [24 * 12 + 15, 24 * 12 + 18]], caught = 0;
      inc.forEach(function (r) { if (flags.some(function (f) { return f >= r[0] && f <= r[1]; })) caught++; });
      var tp = flags.filter(function (f) { return A[f]; }).length, fp = flags.length - tp, days = (N - START) / 24;
      root.querySelector("#an-c").textContent = caught + " of 3";
      root.querySelector("#an-p").textContent = flags.length ? MK.pct(tp / flags.length, 0) : "—";
      root.querySelector("#an-f").innerHTML = '<span class="' + (fp / days > 1 ? "bad" : "ok") + '">' + (fp / days).toFixed(1) + "</span>";
      root.querySelector("#an-note").innerHTML = S.m === "raw" ?
        "On raw values, the spread of the data is dominated by the normal day–night swing, so the robust z-scores of real incidents are small. The afternoon drop is the telling case: traffic fell by 45%, to a level that is perfectly ordinary at night, so no threshold on raw values can catch it without also treating every quiet night as an incident." :
        "Comparing each hour with the same hour on previous days removes the daily cycle, so the outage, spike and drop stand out against small residuals. Green dots are true detections, red dots false alarms.";
      api.redraw();
    }
    upd();
  }
})();
