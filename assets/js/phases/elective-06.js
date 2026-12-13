/* ==========================================================================
   Elective 6 · Causal Inference — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ci-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ci-msg.bad{color:var(--red)}",
    ".ci-legend{display:flex;flex-wrap:wrap;gap:12px;font:600 12px/1.2 var(--font-mono);color:var(--text-2);margin:8px 0 0}",
    ".ci-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}"
  ]);

  OG.onReady(function () { simpson(); dag(); peek(); ipw(); });

  /* Uniform [0,1) generator (mulberry32) and Box–Muller normals. Local because
     simulations of test statistics need exact uniformity. */
  function rng(seed) {
    var t = seed >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0; var x = t;
      x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }
  function ols(X, y) { // X: array of rows (with intercept column), returns coefficients
    var k = X[0].length, A = [], b = [], i, j, n;
    for (i = 0; i < k; i++) { A.push(new Array(k).fill(0)); b.push(0); }
    for (n = 0; n < X.length; n++) {
      var r = X[n];
      for (i = 0; i < k; i++) { b[i] += r[i] * y[n]; for (j = 0; j < k; j++) A[i][j] += r[i] * r[j]; }
    }
    return MK.solve(A, b);
  }
  function meanSd(a) { var m = MK.mean(a); return { m: m, sd: MK.std(a) }; }

  /* ======================================================================
     Simpson's paradox
     ====================================================================== */
  function simpson() {
    var root = MK.mount("demo-simpson",
      `<p class="demo-desc">Two treatments, A and B, and two kinds of patients: easy cases and hard cases. Within each kind, A beats B by the same number of percentage points. But doctors give A mostly to the hard cases. Move the case mix and A's advantage and watch the crude (all patients) comparison disagree with every stratum. Equal numbers of patients get each treatment.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="sp-cv"></canvas></div>
         <div class="ci-legend"><span><i style="background:var(--cyan)"></i>Treatment A</span><span><i style="background:var(--gold)"></i>Treatment B</span></div>
         <div class="readout"><div><span>A − B within each stratum</span><b id="sp-in"></b></div><div><span>A − B crude</span><b id="sp-cr" class="hl"></b></div><div><span>A − B standardized</span><b id="sp-st"></b></div></div>
         <p class="ci-msg" id="sp-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("sp-ha", "share of A's patients who are hard cases", 0, 1, 0.01, 0.75)}
         ${MK.slider("sp-hb", "share of B's patients who are hard cases", 0, 1, 0.01, 0.23)}
         ${MK.slider("sp-ad", "A's advantage within each stratum (points)", -5, 10, 0.5, 5)}
         <p class="small muted" style="margin:6px 0 0">B succeeds in 87% of easy cases and 69% of hard cases; A adds its advantage to both. "Standardized" compares both treatments on the same case mix (the two groups pooled).</p>
       </div></div>`);
    if (!root) return;
    var st = { ha: 0.75, hb: 0.23, ad: 5 }, B_E = 87, B_H = 69;
    function rates() {
      var aE = B_E + st.ad, aH = B_H + st.ad;
      var crA = (1 - st.ha) * aE + st.ha * aH, crB = (1 - st.hb) * B_E + st.hb * B_H, h = (st.ha + st.hb) / 2;
      var sA = (1 - h) * aE + h * aH, sB = (1 - h) * B_E + h * B_H;
      return { aE: aE, aH: aH, crA: crA, crB: crB, sA: sA, sB: sB };
    }
    var api = OG.canvas(root.querySelector("#sp-cv"), function (ctx, w, h) {
      var pal = OG.palette(), r = rates();
      var groups = [["easy cases", r.aE, B_E], ["hard cases", r.aH, B_H], ["all patients", r.crA, r.crB]];
      var P = mp(w, h, 0, 3, 40, 100, { l: 36, r: 8, t: 14, b: 30 }), bw = Math.min(46, (P.x(1) - P.x(0)) * 0.3);
      [40, 60, 80, 100].forEach(function (v) { MK.line(ctx, P.x(0), P.y(v), P.x(3), P.y(v), pal.grid, 1); MK.text(ctx, v + "%", P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 10); });
      groups.forEach(function (g, i) {
        var cx = P.x(i + 0.5);
        [[g[1], pal.cyan, -1], [g[2], pal.gold, 1]].forEach(function (b) {
          var x = cx + (b[2] < 0 ? -bw - 3 : 3), y = P.y(b[0]);
          ctx.fillStyle = b[1]; ctx.globalAlpha = i === 2 ? 1 : 0.75; ctx.fillRect(x, y, bw, P.y(40) - y); ctx.globalAlpha = 1;
          MK.text(ctx, b[0].toFixed(1), x + bw / 2, y - 8, pal.text, pal, "center", 700, 10.5);
        });
        MK.text(ctx, g[0], cx, h - 12, i === 2 ? pal.text : pal.muted, pal, "center", 700, 11);
      });
      MK.line(ctx, P.x(2), P.y(100), P.x(2), P.y(40), pal.gridStrong, 1, [4, 4]);
    }, { height: 260 });
    function sgn(v) { return (v > 0 ? "+" : "") + v.toFixed(1); }
    function upd() {
      var r = rates(), cr = r.crA - r.crB;
      root.querySelector("#sp-in").textContent = sgn(st.ad);
      root.querySelector("#sp-cr").textContent = sgn(cr);
      root.querySelector("#sp-st").textContent = sgn(r.sA - r.sB);
      var m = root.querySelector("#sp-msg"), rev = st.ad !== 0 && cr * st.ad < 0;
      m.classList.toggle("bad", rev);
      m.textContent = rev ? "Simpson's paradox: " + (st.ad > 0 ? "A is better" : "A is worse") + " for every kind of patient, yet the crude comparison says the opposite, because A's group contains " + Math.round(st.ha * 100) + "% hard cases against B's " + Math.round(st.hb * 100) + "%. Comparing on the same case mix recovers the true difference."
        : Math.abs(cr - st.ad) < 0.05 ? "With the same case mix in both groups, the crude comparison equals the within-stratum one: there is nothing to confound it."
          : "No reversal, but the crude difference (" + sgn(cr) + ") still differs from the true one (" + sgn(st.ad) + ") because the case mix differs between the groups.";
      api.redraw();
    }
    MK.bind(root, "sp-ha", function (v) { return Math.round(v * 100) + "%"; }, function (v) { st.ha = v; upd(); });
    MK.bind(root, "sp-hb", function (v) { return Math.round(v * 100) + "%"; }, function (v) { st.hb = v; upd(); });
    MK.bind(root, "sp-ad", function (v) { return v.toFixed(1); }, function (v) { st.ad = v; upd(); });
    upd();
  }

  /* ======================================================================
     What should I control for? A linear structural causal model
     ====================================================================== */
  function dag() {
    var NODES = {
      Z: { x: 0.08, y: 0.2, name: "coupon email", chip: "coupon email (random)" },
      C: { x: 0.5, y: 0.1, name: "loyalty" },
      P: { x: 0.92, y: 0.2, name: "income" },
      T: { x: 0.2, y: 0.55, name: "discount" },
      M: { x: 0.5, y: 0.55, name: "items browsed" },
      Y: { x: 0.8, y: 0.55, name: "spend" },
      K: { x: 0.5, y: 0.9, name: "flagged VIP" }
    };
    var EDGES = [["Z", "T"], ["C", "T"], ["C", "Y"], ["T", "M"], ["M", "Y"], ["T", "Y"], ["P", "Y"], ["T", "K"], ["Y", "K"]];
    var ROLE = { C: "confounder", M: "mediator", K: "collider", P: "outcome predictor", Z: "instrument" };
    var REPS = 200, N = 500, TOTAL = 1.5, DIRECT = 1.0;
    var root = MK.mount("demo-dag",
      `<p class="demo-desc">A simulated world with a known answer. A bigger discount (T) causes more spend (Y), directly and by getting customers to browse more items (M): the total effect of one unit of discount is <b>${TOTAL.toFixed(1)}</b>, of which <b>${DIRECT.toFixed(1)}</b> is direct. Choose which variables to include as controls in the regression of Y on T, and see what it estimates. Each estimate is averaged over ${REPS} samples of ${N} customers; the spread shows how much it varies between samples.</p>
       <div class="chips" id="dg-c"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="dg-cv"></canvas></div>
         <div class="readout"><div><span>estimated effect of T</span><b id="dg-e" class="hl"></b></div><div><span>bias vs total effect</span><b id="dg-b"></b></div><div><span>spread between samples (sd)</span><b id="dg-s"></b></div></div>
         <p class="ci-msg" id="dg-msg"></p></div>
       <div class="demo-controls">
         <p class="small muted" style="margin:0">Structural equations (all noise terms standard normal):<br>T = 1.0·Z + 0.8·C + e<br>M = 1.0·T + e<br>Y = 1.0·T + 0.5·M + 1.5·C + 2.0·P + e<br>K = 0.7·T + 0.7·Y + e</p>
         <div class="rl-btns" style="display:flex;flex-wrap:wrap;gap:6px"><button class="chip" type="button" id="dg-none">Control for nothing</button><button class="chip" type="button" id="dg-best">Best set</button></div>
       </div></div>`);
    if (!root) return;
    var on = { C: false, M: false, K: false, P: false, Z: false }, res = null, btns = {};
    var holder = root.querySelector("#dg-c");
    ["C", "M", "K", "P", "Z"].forEach(function (k) {
      var b = OG.el("button", { class: "chip", type: "button", "aria-pressed": "false" }, k + " · " + (NODES[k].chip || NODES[k].name));
      b.addEventListener("click", function () { on[k] = !on[k]; sync(); upd(); });
      holder.appendChild(b); btns[k] = b;
    });
    function sync() { Object.keys(btns).forEach(function (k) { btns[k].classList.toggle("is-on", on[k]); btns[k].setAttribute("aria-pressed", String(on[k])); }); }
    root.querySelector("#dg-none").addEventListener("click", function () { Object.keys(on).forEach(function (k) { on[k] = false; }); sync(); upd(); });
    root.querySelector("#dg-best").addEventListener("click", function () { Object.keys(on).forEach(function (k) { on[k] = k === "C" || k === "P"; }); sync(); upd(); });
    function compute() {
      var keys = ["C", "M", "K", "P", "Z"].filter(function (k) { return on[k]; }), est = [];
      for (var rep = 0; rep < REPS; rep++) {
        var r = rng(1000 + rep), X = [], y = [];
        for (var i = 0; i < N; i++) {
          var v = { Z: randn(r), C: randn(r), P: randn(r) };
          v.T = 1.0 * v.Z + 0.8 * v.C + randn(r);
          v.M = 1.0 * v.T + randn(r);
          v.Y = 1.0 * v.T + 0.5 * v.M + 1.5 * v.C + 2.0 * v.P + randn(r);
          v.K = 0.7 * v.T + 0.7 * v.Y + randn(r);
          X.push([1, v.T].concat(keys.map(function (k) { return v[k]; }))); y.push(v.Y);
        }
        est.push(ols(X, y)[1]);
      }
      res = meanSd(est);
    }
    var api = OG.canvas(root.querySelector("#dg-cv"), function (ctx, w, h) {
      var pal = OG.palette(), R = Math.max(16, Math.min(24, w / 26));
      function pos(k) { return [24 + NODES[k].x * (w - 48), 18 + NODES[k].y * (h - 36)]; }
      EDGES.forEach(function (e) {
        var a = pos(e[0]), b = pos(e[1]), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy);
        var x1 = a[0] + dx / L * R, y1 = a[1] + dy / L * R, x2 = b[0] - dx / L * (R + 2), y2 = b[1] - dy / L * (R + 2);
        var col = e[0] === "T" && (e[1] === "Y" || e[1] === "M") || e[0] === "M" ? pal.phase : pal.muted;
        OG.arrow(ctx, x1, y1, x2, y2, col, 1.8, 9);
      });
      Object.keys(NODES).forEach(function (k) {
        var p = pos(k), sel = on[k], main = k === "T" || k === "Y";
        ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, Math.PI * 2);
        ctx.fillStyle = sel ? pal.phase : main ? pal.phaseA(0.18) : pal.bg; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = sel || main ? pal.phase : pal.gridStrong; ctx.stroke();
        MK.text(ctx, k, p[0], p[1], sel ? "#0b0d12" : pal.text, pal, "center", 800, 14);
        var below = NODES[k].y < 0.5 ? -R - 9 : R + 11;
        MK.text(ctx, NODES[k].name, p[0], p[1] + below, pal.muted, pal, "center", 600, 10);
      });
    }, { height: 300 });
    function upd() {
      compute();
      var bias = res.m - TOTAL;
      root.querySelector("#dg-e").textContent = res.m.toFixed(2);
      root.querySelector("#dg-b").textContent = (bias >= 0 ? "+" : "") + bias.toFixed(2);
      root.querySelector("#dg-s").textContent = res.sd.toFixed(3);
      var notes = [];
      if (!on.C) notes.push("Loyalty (C) is an open back-door path T ← C → Y: loyal customers get bigger discounts and spend more anyway, so the estimate is biased upwards.");
      if (on.M) notes.push("Controlling for the mediator M blocks part of the effect itself: the estimate drifts towards the direct effect (" + DIRECT.toFixed(1) + ") rather than the total.");
      if (on.K) notes.push("K is a collider (T → K ← Y): conditioning on it opens a spurious path between T and Y.");
      if (on.Z) notes.push(on.C ? "The instrument Z explains part of T, leaving less variation in T to learn from: the estimate stays unbiased but varies more between samples." : "Controlling for the instrument Z removes the clean variation in T and leaves the confounded part, so the bias from C grows (bias amplification).");
      if (on.P && on.C && !on.M && !on.K) notes.push("Income (P) only affects Y: adding it changes nothing on average but removes noise, so the estimate varies less between samples.");
      if (on.C && !on.M && !on.K && !notes.length) notes.push("The back-door path through C is closed and nothing else is disturbed: unbiased.");
      var m = root.querySelector("#dg-msg"); m.textContent = notes.join(" ");
      m.classList.toggle("bad", Math.abs(bias) > 0.1);
      api.redraw();
    }
    sync(); upd();
  }

  /* ======================================================================
     The peeking problem
     ====================================================================== */
  function peek() {
    var SIMS = 4000, SHOW = 30, NPER = 10000, P0 = 0.10, cache = {};
    var root = MK.mount("demo-peek",
      `<p class="demo-desc">${SIMS.toLocaleString("en-US")} simulated A/B tests with ${NPER.toLocaleString("en-US")} users per arm and a 10% baseline conversion rate. The analyst checks the z-statistic at several evenly spaced looks and stops as soon as \\(|z| &gt; 1.96\\). With the true lift at 0, every "significant" result is a false positive. The chart shows ${SHOW} of the experiments' z-paths; red dots mark where peeking would have stopped one.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="pk-cv"></canvas></div>
         <div class="readout"><div><span>one look at the end</span><b id="pk-f"></b></div><div><span>peeking at |z| &gt; 1.96</span><b id="pk-p" class="hl"></b></div><div><span>Pocock boundary</span><b id="pk-b"></b></div></div>
         <p class="ci-msg" id="pk-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("pk-k", "number of looks", 1, 50, 1, 10)}
         ${MK.slider("pk-l", "true relative lift", 0, 0.2, 0.01, 0)}
         <button class="chip" type="button" id="pk-new">🎲 New experiments</button>
         <p class="small muted" style="margin:6px 0 0">The readouts are the share of experiments that end with a "significant" result. The Pocock boundary uses one stricter threshold at every look, calibrated by simulation so that the overall false-positive rate is 5%. Paths are simulated with the normal approximation.</p>
       </div></div>`);
    if (!root) return;
    OG.renderMath(root.querySelector(".demo-desc"));
    var st = { k: 10, lift: 0, seed: 3 }, res = null;
    function paths(K, drift, r, n) {
      var out = [];
      for (var s = 0; s < n; s++) {
        var W = 0, zs = [];
        for (var k = 1; k <= K; k++) { W += randn(r) * Math.sqrt(1 / K); var t = k / K; zs.push((W + drift * t) / Math.sqrt(t)); }
        out.push(zs);
      }
      return out;
    }
    function pocock(K) {
      if (cache[K]) return cache[K];
      var r = rng(777 + K), mx = paths(K, 0, r, 20000).map(function (z) { return Math.max.apply(null, z.map(Math.abs)); }).sort(function (a, b) { return a - b; });
      return (cache[K] = mx[Math.floor(0.95 * mx.length)]);
    }
    function compute() {
      var se = Math.sqrt(2 * P0 * (1 - P0) / NPER), drift = P0 * st.lift / se, c = pocock(st.k);
      var ps = paths(st.k, drift, rng(st.seed * 131), SIMS), f = 0, p = 0, b = 0;
      ps.forEach(function (z) {
        if (Math.abs(z[z.length - 1]) > 1.96) f++;
        if (z.some(function (v) { return Math.abs(v) > 1.96; })) p++;
        if (z.some(function (v) { return Math.abs(v) > c; })) b++;
      });
      res = { f: f / SIMS, p: p / SIMS, b: b / SIMS, c: c, show: ps.slice(0, SHOW), drift: drift };
    }
    var api = OG.canvas(root.querySelector("#pk-cv"), function (ctx, w, h) {
      var pal = OG.palette(); if (!res) return;
      var lim = Math.max(4, Math.ceil(Math.max.apply(null, res.show.map(function (z) { return Math.max.apply(null, z.map(Math.abs)); }))));
      var P = mp(w, h, 0, 1, -lim, lim, { l: 30, r: 10, t: 10, b: 24 });
      [-lim, -2, 0, 2, lim].forEach(function (v) { MK.text(ctx, String(v), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 10); });
      MK.line(ctx, P.x(0), P.y(0), P.x(1), P.y(0), pal.gridStrong, 1);
      [1.96, -1.96].forEach(function (v) { MK.line(ctx, P.x(0), P.y(v), P.x(1), P.y(v), pal.red, 1.2, [5, 4]); });
      if (st.k > 1) [res.c, -res.c].forEach(function (v) { MK.line(ctx, P.x(0), P.y(v), P.x(1), P.y(v), pal.phase, 1.2, [2, 3]); });
      MK.text(ctx, "±1.96", P.x(1), P.y(1.96) - 8, pal.red, pal, "right", 700, 10);
      if (st.k > 1) MK.text(ctx, "Pocock ±" + res.c.toFixed(2), P.x(1), P.y(-res.c) + 9, pal.phase, pal, "right", 700, 10);
      MK.text(ctx, "share of users collected →", P.x(1), h - 8, pal.muted, pal, "right", 600, 10);
      res.show.forEach(function (z) {
        ctx.strokeStyle = pal.text2; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(P.x(0), P.y(0));
        z.forEach(function (v, i) { ctx.lineTo(P.x((i + 1) / st.k), P.y(v)); }); ctx.stroke(); ctx.globalAlpha = 1;
        for (var i = 0; i < z.length; i++) if (Math.abs(z[i]) > 1.96) { MK.dot(ctx, P.x((i + 1) / st.k), P.y(z[i]), 3.5, pal.red); break; }
      });
    }, { height: 260 });
    function pct(v) { return (v * 100).toFixed(1) + "%"; }
    function upd() {
      compute();
      root.querySelector("#pk-f").textContent = pct(res.f);
      root.querySelector("#pk-p").textContent = pct(res.p);
      root.querySelector("#pk-b").textContent = st.k > 1 ? pct(res.b) + " (|z| > " + res.c.toFixed(2) + ")" : pct(res.b);
      var m = root.querySelector("#pk-msg");
      if (st.lift === 0) m.textContent = st.k === 1 ? "One look: the false-positive rate is the advertised 5%." : "No real effect, yet stopping at the first |z| > 1.96 declares a winner in " + pct(res.p) + " of experiments, not 5%. The Pocock boundary brings it back to about " + pct(res.b) + ".";
      else m.textContent = "With a real lift of " + Math.round(st.lift * 100) + "%, the readouts are power. A single final look detects it in " + pct(res.f) + " of experiments; the Pocock design in " + pct(res.b) + ": some power is the price of being allowed to stop early." + (st.k > 1 ? " Naive peeking \u201cdetects\u201d it more often (" + pct(res.p) + ") only because it would also declare winners when there is no effect at all." : "");
      api.redraw();
    }
    MK.bind(root, "pk-k", null, function (v) { st.k = v; upd(); });
    MK.bind(root, "pk-l", function (v) { return Math.round(v * 100) + "%"; }, function (v) { st.lift = v; upd(); });
    root.querySelector("#pk-new").addEventListener("click", function () { st.seed++; upd(); });
    upd();
  }

  /* ======================================================================
     Propensity scores, weighting and doubly robust estimation
     ====================================================================== */
  function ipw() {
    var N = 1000, REPS = 100, TAU = 2;
    var root = MK.mount("demo-ipw",
      `<p class="demo-desc">Observational data: customers with higher engagement \\(X\\) are more likely to join a loyalty program (T), and also spend more anyway. The true effect of the program on spend is <b>${TAU}</b>. Four estimators, each run on ${REPS} samples of ${N} customers: the naive difference in means, linear regression on T and X, inverse propensity weighting (IPW) with a fitted logistic propensity model, and the doubly robust AIPW estimator (both models combined). The top chart shows the estimated propensities in each group: where they do not overlap, there is no one to compare with.</p>
       <div class="chips" id="pw-o"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="pw-h"></canvas></div>
         <div class="ci-legend"><span><i style="background:var(--cyan)"></i>joined (T = 1)</span><span><i style="background:var(--gold)"></i>did not join (T = 0)</span></div>
         <div class="demo-stage" style="margin-top:10px"><canvas id="pw-e"></canvas></div>
         <div class="readout"><div><span>largest IPW weight</span><b id="pw-w"></b></div><div><span>effective sample size</span><b id="pw-n"></b></div></div>
         <p class="ci-msg" id="pw-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("pw-g", "confounding strength γ", 0, 4, 0.25, 1.5)}
         <button class="chip" type="button" id="pw-new">🎲 New samples</button>
         <p class="small muted" style="margin:6px 0 0">P(join | X) = σ(γ·X). Spend = 2·T + g(X) + noise, where g is either 1.5·X or 1.5·X + 1.5·max(X, 0)² (spend accelerates for highly engaged customers). Bars show the average estimate over the samples; whiskers show ± one standard deviation between samples. The dashed line is the truth.</p>
       </div></div>`);
    if (!root) return;
    OG.renderMath(root.querySelector(".demo-desc"));
    var st = { g: 1.5, curved: false, seed: 1 }, res = null;
    MK.chips(root.querySelector("#pw-o"), [{ label: "Outcome linear in X", value: false }, { label: "Outcome curved in X", value: true }], false, function (v) { st.curved = v; upd(); });
    function g(x) { return st.curved ? 1.5 * x + 1.5 * Math.max(x, 0) * Math.max(x, 0) : 1.5 * x; }
    function logit(xs, ts) { // Newton–Raphson for P(T=1|x) = sigma(a + b x)
      var a = 0, b = 0;
      for (var it = 0; it < 25; it++) {
        var g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
        for (var i = 0; i < xs.length; i++) {
          var p = MK.sigmoid(a + b * xs[i]), wv = p * (1 - p), d = ts[i] - p;
          g0 += d; g1 += d * xs[i]; h00 += wv; h01 += wv * xs[i]; h11 += wv * xs[i] * xs[i];
        }
        var det = h00 * h11 - h01 * h01; if (Math.abs(det) < 1e-12) break;
        var da = (h11 * g0 - h01 * g1) / det, db = (h00 * g1 - h01 * g0) / det;
        a += da; b += db; if (Math.abs(da) + Math.abs(db) < 1e-8) break;
      }
      return function (x) { return Math.min(1 - 1e-6, Math.max(1e-6, MK.sigmoid(a + b * x))); };
    }
    function one(r) {
      var xs = [], ts = [], ys = [], i;
      for (i = 0; i < N; i++) { var x = randn(r), t = r() < MK.sigmoid(st.g * x) ? 1 : 0; xs.push(x); ts.push(t); ys.push(TAU * t + g(x) + randn(r)); }
      var n1 = 0, s1 = 0, s0 = 0; for (i = 0; i < N; i++) { if (ts[i]) { n1++; s1 += ys[i]; } else s0 += ys[i]; }
      var naive = n1 && n1 < N ? s1 / n1 - s0 / (N - n1) : NaN;
      var reg = ols(xs.map(function (x, k) { return [1, ts[k], x]; }), ys)[1];
      var e = logit(xs, ts), ps = xs.map(e), w1 = 0, w0 = 0, a1 = 0, a0 = 0, wmax = 0, ws = 0, ws2 = 0;
      for (i = 0; i < N; i++) {
        var wgt = ts[i] ? 1 / ps[i] : 1 / (1 - ps[i]); wmax = Math.max(wmax, wgt); ws += wgt; ws2 += wgt * wgt;
        if (ts[i]) { w1 += wgt; a1 += wgt * ys[i]; } else { w0 += wgt; a0 += wgt * ys[i]; }
      }
      var ipwE = a1 / w1 - a0 / w0;
      var X1 = [], Y1 = [], X0 = [], Y0 = [];
      for (i = 0; i < N; i++) { if (ts[i]) { X1.push([1, xs[i]]); Y1.push(ys[i]); } else { X0.push([1, xs[i]]); Y0.push(ys[i]); } }
      var b1 = X1.length > 2 ? ols(X1, Y1) : [0, 0], b0 = X0.length > 2 ? ols(X0, Y0) : [0, 0], aipw = 0;
      for (i = 0; i < N; i++) {
        var m1 = b1[0] + b1[1] * xs[i], m0 = b0[0] + b0[1] * xs[i];
        aipw += m1 - m0 + ts[i] * (ys[i] - m1) / ps[i] - (1 - ts[i]) * (ys[i] - m0) / (1 - ps[i]);
      }
      return { est: [naive, reg, ipwE, aipw / N], ps: ps, ts: ts, wmax: wmax, ess: ws * ws / ws2 };
    }
    function compute() {
      var r = rng(st.seed * 977), all = [[], [], [], []], first = null, wm = [], es = [];
      for (var k = 0; k < REPS; k++) {
        var o = one(r); if (!first) first = o;
        o.est.forEach(function (v, j) { if (isFinite(v)) all[j].push(v); }); wm.push(o.wmax); es.push(o.ess);
      }
      res = { stats: all.map(meanSd), first: first, wmax: wm.sort(function (a, b) { return a - b; })[Math.floor(REPS / 2)], ess: MK.mean(es) };
    }
    var hapi = OG.canvas(root.querySelector("#pw-h"), function (ctx, w, h) {
      var pal = OG.palette(); if (!res) return;
      var B = 25, c1 = new Array(B).fill(0), c0 = new Array(B).fill(0), f = res.first;
      f.ps.forEach(function (p, i) { var b = Math.min(B - 1, Math.floor(p * B)); if (f.ts[i]) c1[b]++; else c0[b]++; });
      var mx = Math.max(Math.max.apply(null, c1), Math.max.apply(null, c0), 1), mid = h / 2, P = mp(w, h, 0, 1, 0, 1, { l: 10, r: 10, t: 8, b: 20 });
      var bw = (P.x(1) - P.x(0)) / B, half = (h - 28) / 2;
      for (var b = 0; b < B; b++) {
        var x = P.x(b / B) + 1, h1 = c1[b] / mx * half, h0 = c0[b] / mx * half;
        ctx.fillStyle = pal.cyan; ctx.fillRect(x, mid - 4 - h1, bw - 2, h1);
        ctx.fillStyle = pal.gold; ctx.fillRect(x, mid - 4, bw - 2, h0);
      }
      MK.line(ctx, P.x(0), mid - 4, P.x(1), mid - 4, pal.gridStrong, 1);
      [0, 0.5, 1].forEach(function (v) { MK.text(ctx, v.toFixed(1), P.x(v), h - 8, pal.muted, pal, v === 0 ? "left" : v === 1 ? "right" : "center", 600, 10); });
      MK.text(ctx, "estimated propensity P(join | X) →", P.x(0.5), 10, pal.muted, pal, "center", 600, 10);
    }, { height: 170 });
    var NAMES = ["naive", "regression", "IPW", "AIPW"];
    var eapi = OG.canvas(root.querySelector("#pw-e"), function (ctx, w, h) {
      var pal = OG.palette(); if (!res) return;
      var lo = Math.min(0, TAU - 1), hi = TAU + 1;
      res.stats.forEach(function (s) { if (isFinite(s.m)) { lo = Math.min(lo, s.m - s.sd); hi = Math.max(hi, s.m + s.sd); } });
      hi = Math.min(hi, TAU + 8); lo = Math.max(lo, TAU - 8);
      var rowH = (h - 26) / 4, X = function (v) { return 84 + (v - lo) / (hi - lo) * (w - 100); };
      MK.line(ctx, X(TAU), 4, X(TAU), h - 22, pal.text, 1.5, [5, 4]);
      MK.text(ctx, "truth " + TAU, X(TAU), h - 10, pal.text, pal, "center", 700, 10);
      [lo, hi].forEach(function (v) { MK.text(ctx, v.toFixed(1), X(v), h - 10, pal.muted, pal, "center", 600, 10); });
      res.stats.forEach(function (s, i) {
        var y = 6 + i * rowH + rowH / 2, bad = Math.abs(s.m - TAU) > 0.15, col = bad ? pal.red : pal.green;
        MK.text(ctx, NAMES[i], 6, y, pal.text2, pal, "left", 700, 11);
        if (!isFinite(s.m)) return;
        var a = X(Math.max(lo, s.m - s.sd)), b = X(Math.min(hi, s.m + s.sd));
        MK.line(ctx, a, y, b, y, col, 2); MK.line(ctx, a, y - 5, a, y + 5, col, 2); MK.line(ctx, b, y - 5, b, y + 5, col, 2);
        MK.dot(ctx, X(Math.min(hi, Math.max(lo, s.m))), y, 5, col, pal.bg);
        MK.text(ctx, s.m.toFixed(2) + " ± " + s.sd.toFixed(2), Math.min(w - 4, b + 8), y - 11, pal.muted, pal, b + 8 > w - 90 ? "right" : "left", 600, 10);
      });
    }, { height: 190 });
    function upd() {
      compute();
      root.dataset.estimates = res.stats.map(function (x) { return x.m.toFixed(3) + "±" + x.sd.toFixed(3); }).join(" ");
      root.querySelector("#pw-w").textContent = res.wmax.toFixed(1);
      root.querySelector("#pw-n").textContent = Math.round(res.ess) + " of " + N;
      var s = res.stats, bias = s.map(function (x) { return x.m - TAU; }), notes = [];
      if (st.g === 0) notes.push("γ = 0: joining is random, so even the naive difference is unbiased. This is what an experiment buys you.");
      else notes.push("The naive difference is off by " + (bias[0] >= 0 ? "+" : "") + bias[0].toFixed(2) + ": engaged customers join more and spend more anyway.");
      function f(x) { return x.m.toFixed(2) + " ± " + x.sd.toFixed(2); }
      if (st.g > 0 && !st.curved) notes.push("Spend really is linear in X here, so regression's outcome model is correct: unbiased and precise (" + f(s[1]) + "). IPW is unbiased on average but noisier (" + f(s[2]) + "), because a few customers carry large weights. AIPW keeps most of regression's precision (" + f(s[3]) + ").");
      if (st.g > 0 && st.curved) notes.push("Spend is curved in X, so linear regression is now biased (" + f(s[1]) + "). IPW never models spend (" + f(s[2]) + "), and AIPW's propensity model is still correct (" + f(s[3]) + "): both centre near 2, and pay for it with a much wider spread.");
      if (st.g >= 3) notes.push("With confounding this strong, few customers with high X stay out of the program: the largest weights are huge, the effective sample size collapses, and the weighting estimators become noisy and drift in samples of this size. In practice, trim extreme propensities or restrict the comparison to the region of overlap.");
      root.querySelector("#pw-msg").textContent = notes.join(" ");
      hapi.redraw(); eapi.redraw();
    }
    MK.bind(root, "pw-g", function (v) { return v.toFixed(2); }, function (v) { st.g = v; upd(); });
    root.querySelector("#pw-new").addEventListener("click", function () { st.seed++; upd(); });
    upd();
  }
})();
