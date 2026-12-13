/* ==========================================================================
   Phase 2 · Classical ML — demos part A (supervised)
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".nb-words{display:flex;flex-wrap:wrap;gap:6px}",
    ".nb-row{display:grid;grid-template-columns:100px 1fr 60px;gap:10px;align-items:center;font:500 12.5px/1 var(--font-mono);margin:5px 0}",
    ".nb-track{height:16px;position:relative;background:var(--solid);border-radius:5px;border:1px solid var(--border)}",
    ".nb-track::after{content:'';position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:var(--border-strong)}",
    ".nb-track i{position:absolute;top:2px;bottom:2px;border-radius:3px}",
    ".email{font:500 15px/1.6 var(--font-serif);font-style:italic;padding:14px 18px;border-radius:12px;background:var(--solid);border:1px solid var(--border);color:var(--text);min-height:54px;margin-bottom:14px}"
  ]);

  /* ---------------- shared CART builder (also used by part B) ---------------- */
  function counts(pts, K) { var c = new Array(K).fill(0); pts.forEach(function (p) { c[p.c]++; }); return c; }
  function impurity(c, n, crit) {
    if (!n) return 0; var s = 0;
    if (crit === "entropy") { c.forEach(function (k) { if (k) { var p = k / n; s -= p * Math.log2(p); } }); return s; }
    c.forEach(function (k) { var p = k / n; s += p * p; }); return 1 - s;
  }
  function buildTree(pts, o, depth) {
    depth = depth || 0;
    var K = o.K || 2, c = counts(pts, K), n = pts.length, imp = impurity(c, n, o.crit);
    var node = { counts: c, n: n, imp: imp, cls: c.indexOf(Math.max.apply(null, c)), depth: depth };
    if (depth >= o.maxDepth || n < 2 * (o.minLeaf || 1) || imp < 1e-9) { node.leaf = true; return node; }
    var feats = ["x", "y"];
    if (o.rng && o.featSub) feats = [o.rng() < 0.5 ? "x" : "y"];
    var best = null;
    feats.forEach(function (f) {
      var s = pts.slice().sort(function (a, b) { return a[f] - b[f]; });
      var left = new Array(K).fill(0), right = c.slice();
      var stepEvery = Math.max(1, Math.floor(n / 60));
      for (var i = 0; i < n - 1; i++) {
        left[s[i].c]++; right[s[i].c]--;
        if (s[i][f] === s[i + 1][f]) continue;
        if ((i + 1) < (o.minLeaf || 1) || (n - i - 1) < (o.minLeaf || 1)) continue;
        if (i % stepEvery) continue;
        var g = imp - ((i + 1) / n) * impurity(left, i + 1, o.crit) - ((n - i - 1) / n) * impurity(right, n - i - 1, o.crit);
        if (!best || g > best.g) best = { g: g, f: f, t: (s[i][f] + s[i + 1][f]) / 2 };
      }
    });
    if (!best || best.g < 1e-7) { node.leaf = true; return node; }
    node.f = best.f; node.t = best.t; node.gain = best.g;
    node.left = buildTree(pts.filter(function (p) { return p[best.f] <= best.t; }), o, depth + 1);
    node.right = buildTree(pts.filter(function (p) { return p[best.f] > best.t; }), o, depth + 1);
    return node;
  }
  function predictTree(node, p) { while (!node.leaf) node = p[node.f] <= node.t ? node.left : node.right; return node; }
  function countLeaves(node) { return node.leaf ? 1 : countLeaves(node.left) + countLeaves(node.right); }
  function accuracy(fn, pts) { return pts.filter(function (p) { return fn(p) === p.c; }).length / pts.length; }
  function dataset(name, n, seed) {
    if (name === "xor") return MK.data.xor(n, 0.06, seed);
    if (name === "circles") return MK.data.circles(n, 0.1, seed);
    if (name === "blobs") return MK.data.blobs(n, 2, 0.28, seed);
    if (name === "spiral") return MK.data.spiral(n, 0.05, seed);
    if (name === "linear") return MK.data.linear(n, 0.05, seed);
    return MK.data.moons(n, 0.16, seed);
  }
  window.P2 = { buildTree: buildTree, predictTree: predictTree, countLeaves: countLeaves, accuracy: accuracy, dataset: dataset };

  OG.onReady(function () { linreg(); logistic(); knn(); naiveBayes(); svm(); kernel(); tree(); });

  /* ======================================================================
     Least-squares playground
     ====================================================================== */
  function linreg() {
    var root = MK.mount("demo-linreg",
      `<p class="demo-desc"><b>Click</b> to add a point and <b>Shift+click</b> (or right-click) near a point to remove it. The <b style="color:var(--phase)">OLS line</b> refits instantly using the normal equation. Add an outlier far from the trend and compare with the <b style="color:var(--violet)">robust Huber line</b>, which barely moves.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="lr-cv"></canvas></div>
      <div class="demo-controls">
        <div class="math-live" id="lr-eq" style="margin-top:0"></div>
        <div class="readout" style="margin-top:0"><div><span>points</span><b id="lr-n"></b></div><div><span>R²</span><b id="lr-r2" class="hl"></b></div><div><span>RMSE</span><b id="lr-rmse"></b></div><div><span>slope (Huber)</span><b id="lr-hs" style="color:var(--violet)"></b></div></div>
        <div class="chips"><button class="chip is-on" id="lr-hub" type="button">show Huber line</button><button class="chip is-on" id="lr-res" type="button">residuals</button></div>
        <div class="btn-row"><button class="btn" id="lr-out" type="button">➕ Add outlier</button><button class="btn" id="lr-reset" type="button">↺ Reset</button><button class="btn" id="lr-clear" type="button">Clear</button></div>
      </div></div>`);
    if (!root) return;
    var base = [[1, 2.2], [2, 2.9], [3, 3.1], [4, 4.4], [5, 4.6], [6, 5.9], [7, 6.1], [8, 7.3], [9, 7.6]];
    var pts = base.map(function (p) { return p.slice(); }), S = { hub: true, res: true }, P;
    function ols() {
      var n = pts.length; if (n < 2) return null;
      var mx = MK.mean(pts.map(function (p) { return p[0]; })), my = MK.mean(pts.map(function (p) { return p[1]; }));
      var sxy = 0, sxx = 0; pts.forEach(function (p) { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) * (p[0] - mx); });
      var w = sxx ? sxy / sxx : 0; return [w, my - w * mx];
    }
    function huber() { // IRLS
      var f = ols(); if (!f) return null; var w = f[0], b = f[1], d = 0.8;
      for (var it = 0; it < 40; it++) {
        var sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
        pts.forEach(function (p) { var r = Math.abs(p[1] - (w * p[0] + b)), q = r <= d ? 1 : d / r; sw += q; sx += q * p[0]; sy += q * p[1]; sxx += q * p[0] * p[0]; sxy += q * p[0] * p[1]; });
        var den = sw * sxx - sx * sx; if (Math.abs(den) < 1e-9) break;
        w = (sw * sxy - sx * sy) / den; b = (sy - w * sx) / sw;
      }
      return [w, b];
    }
    var api = OG.canvas(root.querySelector("#lr-cv"), function (ctx, w, h) {
      var pal = OG.palette(); P = MK.mapper(w, h, -0.3, 10.3, -0.5, 10.5);
      MK.grid(ctx, P, 1, pal, 2);
      var f = ols(), hb = huber();
      if (f && S.res) pts.forEach(function (p) { var yh = f[0] * p[0] + f[1]; MK.line(ctx, P.X(p[0]), P.Y(p[1]), P.X(p[0]), P.Y(yh), p[1] > yh ? pal.green : pal.red, 1.4, [3, 3]); });
      if (hb && S.hub) MK.curve(ctx, P, function (x) { return hb[0] * x + hb[1]; }, pal.violet, 2.2, [7, 5]);
      if (f) MK.curve(ctx, P, function (x) { return f[0] * x + f[1]; }, pal.phase, 3);
      pts.forEach(function (p) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), 6, MK.cls(0), pal.bg); });
    }, { height: 360 });
    function upd() {
      var f = ols(), hb = huber(), n = pts.length;
      root.querySelector("#lr-n").textContent = n;
      if (f) {
        var my = MK.mean(pts.map(function (p) { return p[1]; })), sse = 0, sst = 0;
        pts.forEach(function (p) { var e = p[1] - (f[0] * p[0] + f[1]); sse += e * e; sst += (p[1] - my) * (p[1] - my); });
        root.querySelector("#lr-r2").textContent = sst ? f3(1 - sse / sst) : "–"; root.querySelector("#lr-rmse").textContent = f3(Math.sqrt(sse / n));
        root.querySelector("#lr-hs").textContent = hb ? f3(hb[0]) : "–";
        OG.tex(root.querySelector("#lr-eq"), "\\hat{y} = " + f2(f[0]) + "\\,x " + (f[1] >= 0 ? "+ " : "- ") + f2(Math.abs(f[1])), true);
      } else { root.querySelector("#lr-eq").textContent = "Add at least 2 points"; }
      api.redraw();
    }
    var cv = root.querySelector("#lr-cv");
    cv.style.cursor = "crosshair";
    cv.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    cv.addEventListener("pointerdown", function (e) {
      var p = OG.pointer(cv, e), x = P.ix(p.x), y = P.iy(p.y);
      if (e.shiftKey || e.button === 2) {
        var bi = -1, bd = 1e9; pts.forEach(function (q, i) { var d = Math.hypot(P.X(q[0]) - p.x, P.Y(q[1]) - p.y); if (d < bd) { bd = d; bi = i; } });
        if (bi >= 0 && bd < 24) pts.splice(bi, 1);
      } else pts.push([x, y]);
      upd();
    });
    MK.toggle(root.querySelector("#lr-hub"), true, function (on) { S.hub = on; api.redraw(); });
    MK.toggle(root.querySelector("#lr-res"), true, function (on) { S.res = on; api.redraw(); });
    root.querySelector("#lr-out").addEventListener("click", function () { pts.push([8.5 + Math.random(), 0.3 + Math.random() * 0.6]); upd(); });
    root.querySelector("#lr-reset").addEventListener("click", function () { pts = base.map(function (p) { return p.slice(); }); upd(); });
    root.querySelector("#lr-clear").addEventListener("click", function () { pts = []; upd(); });
    upd();
  }

  /* ======================================================================
     Logistic regression trainer
     ====================================================================== */
  function logistic() {
    var root = MK.mount("demo-logistic",
      `<p class="demo-desc">Press <b>Train</b> to run gradient descent on cross-entropy. The background shows the predicted probability: <b style="color:var(--cyan)">class 0</b> ↔ <b style="color:var(--pink)">class 1</b>, with the boundary where p̂ = 0.5. On <b>circles</b> or <b>XOR</b> a plain linear boundary fails. Turn on <b>polynomial features</b> (x², y², xy) and watch the same algorithm draw a curve. That's feature engineering at work. Click the canvas to add points.</p>
      <div class="mk-row"><div class="chips" id="lg-ds"></div><div class="chips" id="lg-add"></div></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="lg-cv"></canvas></div>
      <div class="demo-controls">
        ${MK.slider("lg-lr", "learning rate η", 0.05, 3, 0.05, 0.8, f2)}
        <div class="chips"><button class="chip" id="lg-poly" type="button">polynomial features</button></div>
        <div class="btn-row"><button class="btn primary" id="lg-run" type="button">▶ Train</button><button class="btn" id="lg-reset" type="button">↺ Reset weights</button></div>
        <div class="readout" style="margin-top:0"><div><span>epoch</span><b id="lg-ep">0</b></div><div><span>loss (CE)</span><b id="lg-loss" class="hl"></b></div><div><span>accuracy</span><b id="lg-acc"></b></div></div>
        <div class="math-live" id="lg-eq" style="font-size:13px"></div>
      </div></div>`);
    if (!root) return;
    var S = { ds: "linear", poly: false, lr: 0.8, addC: 0, ep: 0 }, pts, w, b;
    function phi(p) { return S.poly ? [p.x, p.y, p.x * p.x, p.y * p.y, p.x * p.y] : [p.x, p.y]; }
    function reset() { w = new Array(S.poly ? 5 : 2).fill(0); b = 0; S.ep = 0; }
    function load() { pts = P2.dataset(S.ds, 120, 4); reset(); }
    function prob(p) { var f = phi(p), z = b; for (var i = 0; i < f.length; i++) z += w[i] * f[i]; return MK.sigmoid(z); }
    function epoch() {
      var gw = new Array(w.length).fill(0), gb = 0, n = pts.length;
      pts.forEach(function (p) { var f = phi(p), e = prob(p) - p.c; for (var i = 0; i < f.length; i++) gw[i] += e * f[i] / n; gb += e / n; });
      for (var i = 0; i < w.length; i++) w[i] -= S.lr * gw[i]; b -= S.lr * gb; S.ep++;
    }
    load();
    var P;
    var api = OG.canvas(root.querySelector("#lg-cv"), function (ctx, ww, h) {
      var pal = OG.palette(); P = MK.squareMapper(ww, h, 1.2);
      MK.heat(ctx, P, function (x, y) { return prob({ x: x, y: y }); }, 5, 0.42);
      MK.grid(ctx, P, 0.5, pal);
      MK.points(ctx, P, pts, 5, pal);
    }, { height: 380 });
    function upd() {
      var L = 0; pts.forEach(function (p) { var q = OG.clamp(prob(p), 1e-7, 1 - 1e-7); L -= p.c ? Math.log(q) : Math.log(1 - q); });
      root.querySelector("#lg-ep").textContent = S.ep; root.querySelector("#lg-loss").textContent = f3(L / pts.length);
      root.querySelector("#lg-acc").textContent = MK.pct(pts.filter(function (p) { return (prob(p) >= 0.5 ? 1 : 0) === p.c; }).length / pts.length);
      var names = S.poly ? ["x", "y", "x^2", "y^2", "xy"] : ["x", "y"];
      OG.tex(root.querySelector("#lg-eq"), "z = " + names.map(function (nm, i) { return f2(w[i]) + nm; }).join(" + ").replace(/\+ -/g, "- ") + (b >= 0 ? " + " : " - ") + f2(Math.abs(b)), true);
      api.redraw();
    }
    var loop = MK.loop(function () { for (var k = 0; k < 4; k++) epoch(); upd(); if (S.ep > 4000) stop(); });
    function stop() { loop.stop(); root.querySelector("#lg-run").textContent = "▶ Train"; }
    root.querySelector("#lg-run").addEventListener("click", function () { if (loop.running) stop(); else { loop.start(); this.textContent = "⏸ Pause"; } });
    root.querySelector("#lg-reset").addEventListener("click", function () { stop(); reset(); upd(); });
    MK.chips(root.querySelector("#lg-ds"), ["linear", "blobs", "circles", "xor"].map(function (d) { return { label: d, value: d }; }), "linear", function (v) { stop(); S.ds = v; load(); upd(); });
    MK.chips(root.querySelector("#lg-add"), [{ label: "+ add class 0", value: 0 }, { label: "+ add class 1", value: 1 }], 0, function (v) { S.addC = v; });
    MK.toggle(root.querySelector("#lg-poly"), false, function (on) { S.poly = on; stop(); reset(); upd(); });
    MK.bind(root, "lg-lr", f2, function (v) { S.lr = v; });
    var cv = root.querySelector("#lg-cv"); cv.style.cursor = "crosshair";
    cv.addEventListener("click", function (e) { var p = OG.pointer(cv, e); pts.push({ x: P.ix(p.x), y: P.iy(p.y), c: S.addC }); upd(); });
    load(); upd();
  }

  /* ======================================================================
     KNN
     ====================================================================== */
  function knn() {
    var root = MK.mount("demo-knn",
      `<p class="demo-desc"><b>Drag the gold query point</b>, or click anywhere to move it. Lines connect it to its k nearest neighbors, and the circle reaches the k-th one. Turn on decision regions to see the classifier everywhere at once, then compare k = 1 (jagged, overfit) with k = 25 (smooth).</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="kn-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("kn-k", "k (neighbors)", 1, 25, 2, 5)}
        <div class="chips"><button class="chip" id="kn-reg" type="button">decision regions</button><button class="chip" id="kn-new" type="button">🎲 new data</button></div>
        <span class="lbl">Vote</span><div class="bars" id="kn-vote"></div>
        <div class="note-line" id="kn-note"></div></div></div>`);
    if (!root) return;
    var seed = 2, pts, Q = { x: 0.05, y: 0.1 }, k = 5, regions = false, P, cache = null;
    function load() {
      var r = MK.rng(seed); pts = [];
      var C = [[-0.55, 0.45], [0.5, 0.4], [0, -0.55]];
      for (var i = 0; i < 75; i++) { var c = i % 3; pts.push({ x: C[c][0] + MK.randn(r) * 0.3, y: C[c][1] + MK.randn(r) * 0.3, c: c }); }
      cache = null;
    }
    function neighbors(q, kk) { return pts.map(function (p) { return { p: p, d: Math.hypot(p.x - q.x, p.y - q.y) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, kk); }
    function vote(q, kk) { var v = [0, 0, 0]; neighbors(q, kk).forEach(function (n) { v[n.p.c]++; }); return v; }
    load();
    var api = OG.canvas(root.querySelector("#kn-cv"), function (ctx, w, h) {
      var pal = OG.palette(); P = MK.squareMapper(w, h, 1.25);
      if (regions) MK.heat(ctx, P, function (x, y) { var v = vote({ x: x, y: y }, k), m = Math.max.apply(null, v); return [v.indexOf(m), m / k]; }, 6, 0.4);
      MK.grid(ctx, P, 0.5, pal);
      var nb = neighbors(Q, k), rr = nb[nb.length - 1].d;
      ctx.beginPath(); ctx.arc(P.X(Q.x), P.Y(Q.y), rr * P.sx, 0, Math.PI * 2); ctx.fillStyle = pal.phaseA(.07); ctx.fill(); ctx.strokeStyle = pal.phaseA(.6); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
      nb.forEach(function (n) { MK.line(ctx, P.X(Q.x), P.Y(Q.y), P.X(n.p.x), P.Y(n.p.y), MK.cls(n.p.c, .8), 1.6); });
      MK.points(ctx, P, pts, 5, pal);
      nb.forEach(function (n) { MK.dot(ctx, P.X(n.p.x), P.Y(n.p.y), 8, null, MK.cls(n.p.c)); });
      MK.dot(ctx, P.X(Q.x), P.Y(Q.y), 9, pal.gold, pal.text, pal.gold);
    }, { height: 380 });
    function upd() {
      var v = vote(Q, k), m = Math.max.apply(null, v), win = v.indexOf(m), names = ["cyan", "pink", "amber"];
      root.querySelector("#kn-vote").innerHTML = v.map(function (c, i) { return '<div class="bar-row"><span class="name" style="color:' + MK.cls(i) + '">' + names[i] + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (c / k * 100) + "%;background:" + MK.cls(i) + '"></div></div><span class="val">' + c + "</span></div>"; }).join("");
      var tie = v.filter(function (c) { return c === m; }).length > 1;
      root.querySelector("#kn-note").innerHTML = "Prediction: <b style='color:" + MK.cls(win) + "'>" + names[win] + "</b> (" + m + " of " + k + " votes" + (tie ? ", a tie broken by order; odd k reduces ties" : "") + "). " + (k === 1 ? "With k = 1, a single noisy point decides everything." : k >= 15 ? "Large k smooths the boundary but can drown out small regions." : "");
      api.redraw();
    }
    var cv = root.querySelector("#kn-cv"), drag = false;
    function mv(e) { var p = OG.pointer(cv, e); Q = { x: P.ix(p.x), y: P.iy(p.y) }; upd(); }
    cv.addEventListener("pointerdown", function (e) { drag = true; cv.setPointerCapture(e.pointerId); mv(e); });
    cv.addEventListener("pointermove", function (e) { if (drag) mv(e); });
    cv.addEventListener("pointerup", function () { drag = false; });
    MK.bind(root, "kn-k", null, function (v) { k = v; upd(); });
    MK.toggle(root.querySelector("#kn-reg"), false, function (on) { regions = on; upd(); });
    root.querySelector("#kn-new").addEventListener("click", function () { seed++; load(); upd(); });
    load(); upd();
  }

  /* ======================================================================
     Naive Bayes spam filter
     ====================================================================== */
  function naiveBayes() {
    var root = MK.mount("demo-nb",
      `<p class="demo-desc">Our filter was trained on <b>40 spam</b> and <b>60 legitimate</b> emails. Each word records how many emails of each class contained it. Click words to build an email. Each bar shows how strongly that word pushes toward <b style="color:var(--pink)">spam</b> or <b style="color:var(--cyan)">ham</b> (its log-likelihood ratio), and they all simply add up.</p>
      <div class="email" id="nb-mail">(click words below to write an email)</div>
      <div class="nb-words" id="nb-words"></div>
      <div class="demo-split" style="margin-top:16px"><div><span class="lbl">Evidence (log-likelihood ratio, ← ham · spam →)</span><div id="nb-bars"></div></div>
      <div class="demo-controls"><span class="lbl">P(spam | email)</span><div class="big-num" id="nb-p"></div><div class="math-live" id="nb-eq" style="font-size:13px"></div></div></div>`);
    if (!root) return;
    var NS = 40, NH = 60;
    var W = { free: [28, 6], winner: [17, 1], prize: [15, 1], click: [24, 9], urgent: [19, 7], password: [11, 4], unsubscribe: [21, 14], meeting: [2, 29], project: [1, 24], invoice: [6, 18], lunch: [1, 13], deadline: [3, 20] };
    var sel = { free: 1, click: 1 };
    var holder = root.querySelector("#nb-words");
    Object.keys(W).forEach(function (wd) {
      var b = OG.el("button", { class: "chip" + (sel[wd] ? " is-on" : ""), type: "button" }, wd + ' <span class="muted">' + W[wd][0] + "/" + W[wd][1] + "</span>");
      b.addEventListener("click", function () { sel[wd] = !sel[wd]; b.classList.toggle("is-on", !!sel[wd]); upd(); });
      holder.appendChild(b);
    });
    function upd() {
      var words = Object.keys(W).filter(function (w) { return sel[w]; });
      root.querySelector("#nb-mail").textContent = words.length ? '"…' + words.join(" … ") + '…"' : "(empty email: only the prior decides)";
      var ls = Math.log(NS / (NS + NH)), lh = Math.log(NH / (NS + NH)), rows = [];
      rows.push(["prior", ls - lh]);
      words.forEach(function (w) { var ps = (W[w][0] + 1) / (NS + 2), ph = (W[w][1] + 1) / (NH + 2); ls += Math.log(ps); lh += Math.log(ph); rows.push([w, Math.log(ps / ph)]); });
      var p = 1 / (1 + Math.exp(lh - ls));
      root.querySelector("#nb-bars").innerHTML = rows.map(function (r) {
        var v = r[1], wd = Math.min(50, Math.abs(v) / 3.5 * 50);
        return '<div class="nb-row"><span>' + r[0] + '</span><div class="nb-track"><i style="' + (v >= 0 ? "left:50%" : "right:50%") + ";width:" + wd + "%;background:" + (v >= 0 ? "var(--pink)" : "var(--cyan)") + '"></i></div><span style="text-align:right;color:' + (v >= 0 ? "var(--pink)" : "var(--cyan)") + '">' + (v >= 0 ? "+" : "") + v.toFixed(2) + "</span></div>";
      }).join("");
      var pe = root.querySelector("#nb-p"); pe.textContent = MK.pct(p); pe.style.filter = "";
      OG.tex(root.querySelector("#nb-eq"), "\\log\\frac{P(\\text{spam}|\\cdot)}{P(\\text{ham}|\\cdot)} = \\underbrace{" + Math.log(NS / NH).toFixed(2) + "}_{\\text{prior}} + \\sum_{\\text{words}} \\log\\frac{P(w|\\text{spam})}{P(w|\\text{ham})} = " + (ls - lh).toFixed(2), true);
    }
    upd();
  }

  /* ======================================================================
     SVM (linear, dual coordinate descent)
     ====================================================================== */
  function svm() {
    var root = MK.mount("demo-svm",
      `<p class="demo-desc">The solid line is the decision boundary and the dashed lines are the margin edges. Circled points are <b>support vectors</b>. Lower <b>C</b> to widen the street (more points allowed inside it); raise it for a strict, narrow margin. Click to add points of the selected class and see which points actually move the boundary.</p>
      <div class="mk-row"><div class="chips" id="sv-add"></div><button class="btn sm" id="sv-reset" type="button">↺ Reset data</button></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="sv-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("sv-c", "C (log scale)", -2, 2, 0.1, 0, function (v) { return "10^" + v.toFixed(1); })}
        <div class="readout" style="margin-top:0"><div><span>margin width 2/‖w‖</span><b class="hl" id="sv-m"></b></div><div><span>support vectors</span><b id="sv-n"></b></div><div><span>margin violations</span><b id="sv-v"></b></div></div>
        <div class="note-line" id="sv-note"></div></div></div>`);
    if (!root) return;
    var C = 1, addC = 0, pts, P, sol;
    function load() { var r = MK.rng(8); pts = []; for (var i = 0; i < 40; i++) { var c = i % 2; pts.push({ x: (c ? 0.42 : -0.42) + MK.randn(r) * 0.27, y: (c ? -0.25 : 0.25) + MK.randn(r) * 0.27, c: c }); } }
    function train() {
      var n = pts.length, X = pts.map(function (p) { return [p.x, p.y, 1]; }), Y = pts.map(function (p) { return p.c ? 1 : -1; });
      var a = new Array(n).fill(0), w = [0, 0, 0], Qd = X.map(function (x) { return x[0] * x[0] + x[1] * x[1] + 1; });
      for (var it = 0; it < 400; it++) {
        var maxPG = 0;
        for (var i = 0; i < n; i++) {
          var G = Y[i] * (w[0] * X[i][0] + w[1] * X[i][1] + w[2]) - 1, PG = G;
          if (a[i] === 0) PG = Math.min(G, 0); else if (a[i] === C) PG = Math.max(G, 0);
          maxPG = Math.max(maxPG, Math.abs(PG));
          if (Math.abs(PG) > 1e-12) { var na = Math.min(Math.max(a[i] - G / Qd[i], 0), C), d = (na - a[i]) * Y[i]; a[i] = na; w[0] += d * X[i][0]; w[1] += d * X[i][1]; w[2] += d; }
        }
        if (maxPG < 1e-5) break;
      }
      sol = { w: w, a: a, Y: Y };
    }
    function score(p) { return sol.w[0] * p.x + sol.w[1] * p.y + sol.w[2]; }
    load(); train();
    var api = OG.canvas(root.querySelector("#sv-cv"), function (ctx, ww, h) {
      var pal = OG.palette(); P = MK.squareMapper(ww, h, 1.25);
      MK.heat(ctx, P, function (x, y) { var s = score({ x: x, y: y }); return [s > 0 ? 1 : 0, Math.min(1, Math.abs(s) * 0.5)]; }, 6, 0.25);
      MK.grid(ctx, P, 0.5, pal);
      var w = sol.w;
      function lineAt(v, col, dash, wd) { if (Math.abs(w[1]) > 1e-9) MK.curve(ctx, P, function (x) { return (v - w[2] - w[0] * x) / w[1]; }, col, wd, dash); }
      // street
      if (Math.abs(w[1]) > 1e-9) {
        ctx.beginPath(); var x0 = P.x0, x1 = P.x1;
        ctx.moveTo(P.X(x0), P.Y((1 - w[2] - w[0] * x0) / w[1])); ctx.lineTo(P.X(x1), P.Y((1 - w[2] - w[0] * x1) / w[1]));
        ctx.lineTo(P.X(x1), P.Y((-1 - w[2] - w[0] * x1) / w[1])); ctx.lineTo(P.X(x0), P.Y((-1 - w[2] - w[0] * x0) / w[1])); ctx.closePath();
        ctx.fillStyle = pal.phaseA(.1); ctx.fill();
      }
      lineAt(1, pal.text2, [6, 5], 1.5); lineAt(-1, pal.text2, [6, 5], 1.5); lineAt(0, pal.phase, null, 3);
      MK.points(ctx, P, pts, 5, pal);
      pts.forEach(function (p, i) { if (sol.a[i] > 1e-6) MK.dot(ctx, P.X(p.x), P.Y(p.y), 10, null, pal.text); });
    }, { height: 380 });
    function upd() {
      train();
      var nw = Math.hypot(sol.w[0], sol.w[1]), sv = sol.a.filter(function (a) { return a > 1e-6; }).length;
      var viol = pts.filter(function (p, i) { return sol.Y[i] * score(p) < 1 - 1e-6; }).length;
      root.querySelector("#sv-m").textContent = f3(2 / (nw || 1e-9)); root.querySelector("#sv-n").textContent = sv; root.querySelector("#sv-v").textContent = viol;
      root.querySelector("#sv-note").innerHTML = C < 0.3 ? "Small C: violations are cheap, so the margin is wide and many points become support vectors. Smoother, more tolerant." : C > 10 ? "Large C: violations are expensive, so the margin is narrow and hugs the closest points. Risk of overfitting to noise." : "Balanced C. Add a point deep inside the street and watch the boundary react. Points far from the street don't matter at all.";
      api.redraw();
    }
    MK.chips(root.querySelector("#sv-add"), [{ label: "+ add class 0", value: 0 }, { label: "+ add class 1", value: 1 }], 0, function (v) { addC = v; });
    MK.bind(root, "sv-c", function (v) { return "10^" + v.toFixed(1); }, function (v) { C = Math.pow(10, v); upd(); });
    root.querySelector("#sv-reset").addEventListener("click", function () { load(); upd(); });
    var cv = root.querySelector("#sv-cv"); cv.style.cursor = "crosshair";
    cv.addEventListener("click", function (e) { var p = OG.pointer(cv, e); pts.push({ x: P.ix(p.x), y: P.iy(p.y), c: addC }); upd(); });
    load(); upd();
  }

  /* ======================================================================
     Kernel trick (1-D → 2-D lift)
     ====================================================================== */
  function kernel() {
    var root = MK.mount("demo-kernel",
      `<p class="demo-desc">Points on a single line: <b style="color:var(--cyan)">class 0</b> sits in the middle, <b style="color:var(--pink)">class 1</b> on both sides. No single threshold can separate them. Slide the lift to add a second dimension, <b>φ(x) = (x, x²)</b>, and a straight line suddenly separates them. Projected back down, that line becomes two thresholds: a non-linear boundary.</p>
      <div class="demo-stage"><canvas id="kr-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("kr-t", "lift into 2-D (x → x²)", 0, 1, 0.01, 0, function (v) { return Math.round(v * 100) + "%"; })}
      <div class="btn-row"><button class="btn primary" id="kr-anim" type="button">▶ Animate the lift</button></div></div>`);
    if (!root) return;
    var r = MK.rng(3), pts = [], t = 0;
    for (var i = 0; i < 26; i++) { var x = -2.2 + 4.4 * r(); if (Math.abs(Math.abs(x) - 1) < 0.18) { i--; continue; } pts.push({ x: x, c: Math.abs(x) > 1 ? 1 : 0 }); }
    var api = OG.canvas(root.querySelector("#kr-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -2.5, 2.5, -0.8, 5.2);
      MK.grid(ctx, P, 1, pal, 1);
      if (t > 0.02) MK.curve(ctx, P, function (x) { return t * x * x; }, pal.phaseA(.35), 1.5, [4, 4]);
      if (t > 0.6) {
        var a = (t - 0.6) / 0.4, yy = t * 1;
        ctx.globalAlpha = a; MK.line(ctx, 0, P.Y(yy), w, P.Y(yy), pal.phase, 3);
        MK.text(ctx, "a straight line now separates them", 12, P.Y(yy) - 12, pal.phase, pal, "left", 700);
        MK.line(ctx, P.X(-1), P.Y(yy), P.X(-1), P.Y(0), pal.phase, 1.5, [5, 4]); MK.line(ctx, P.X(1), P.Y(yy), P.X(1), P.Y(0), pal.phase, 1.5, [5, 4]);
        MK.text(ctx, "x = −1", P.X(-1), P.Y(0) + 16, pal.phase, pal, "center"); MK.text(ctx, "x = +1", P.X(1), P.Y(0) + 16, pal.phase, pal, "center");
        ctx.globalAlpha = 1;
      }
      pts.forEach(function (p) { MK.dot(ctx, P.X(p.x), P.Y(t * p.x * p.x), 6.5, MK.cls(p.c), pal.bg); });
      MK.text(ctx, t < 0.05 ? "1-D: no single threshold works" : "2-D feature space: (x, x²)", w - 12, 18, pal.text2, pal, "right", 600);
    }, { height: 320 });
    var sl = MK.bind(root, "kr-t", function (v) { return Math.round(v * 100) + "%"; }, function (v) { t = v; api.redraw(); });
    root.querySelector("#kr-anim").addEventListener("click", function () {
      var from = t > 0.5 ? 1 : 0, to = 1 - from, t0 = performance.now();
      (function tick(now) { var k = Math.min(1, (now - t0) / 1600), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; t = from + (to - from) * e; sl.set(t.toFixed(2)); api.redraw(); if (k < 1) requestAnimationFrame(tick); })(t0);
    });
  }

  /* ======================================================================
     Decision tree
     ====================================================================== */
  function tree() {
    var root = MK.mount("demo-tree",
      `<p class="demo-desc">A CART tree learns axis-aligned splits. Each colored rectangle is a leaf. Increase <b>max depth</b> and watch training accuracy climb to 100%. Test accuracy (on fresh data from the same distribution) rises while the splits capture the real shape of the classes, then stops improving: on the moons it levels off around 97% from depth 5, while the extra leaves only carve out regions around individual training points. That gap between perfect training accuracy and test accuracy is overfitting in a tree. The learned rules are printed on the right.</p>
      <div class="mk-row"><div class="chips" id="tr-ds"></div><div class="chips" id="tr-crit"></div></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="tr-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("tr-d", "max_depth", 1, 10, 1, 3)}${MK.slider("tr-l", "min_samples_leaf", 1, 15, 1, 1)}
        <div class="readout" style="margin-top:0"><div><span>leaves</span><b id="tr-lv"></b></div><div><span>train acc</span><b id="tr-tr" style="color:var(--cyan)"></b></div><div><span>test acc</span><b id="tr-te" style="color:var(--pink)"></b></div></div>
        <div class="tree-box" id="tr-txt"></div></div></div>`);
    if (!root) return;
    var S = { ds: "moons", d: 3, leaf: 1, crit: "gini" }, train, test, T;
    function load() { train = P2.dataset(S.ds, 220, 5); test = P2.dataset(S.ds, 300, 99); }
    function fit() { T = P2.buildTree(train, { maxDepth: S.d, minLeaf: S.leaf, crit: S.crit, K: 2 }); }
    load(); fit();
    var api = OG.canvas(root.querySelector("#tr-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 1.25);
      (function draw(node, x0, x1, y0, y1) {
        if (node.leaf) {
          var pur = node.n ? node.counts[node.cls] / node.n : 0.5;
          ctx.fillStyle = MK.cls(node.cls, 0.12 + 0.3 * (pur - 0.5) * 2); ctx.fillRect(P.X(x0), P.Y(y1), P.X(x1) - P.X(x0), P.Y(y0) - P.Y(y1));
          ctx.strokeStyle = pal.gridStrong; ctx.lineWidth = 1; ctx.strokeRect(P.X(x0), P.Y(y1), P.X(x1) - P.X(x0), P.Y(y0) - P.Y(y1));
          return;
        }
        if (node.f === "x") { draw(node.left, x0, node.t, y0, y1); draw(node.right, node.t, x1, y0, y1); }
        else { draw(node.left, x0, x1, y0, node.t); draw(node.right, x0, x1, node.t, y1); }
      })(T, P.x0, P.x1, P.y0, P.y1);
      MK.points(ctx, P, train, 4.5, pal);
    }, { height: 380 });
    function txt(node, pre, isLast, isRoot) {
      var out = "", con = isRoot ? "" : (isLast ? "└─ " : "├─ "), ind = isRoot ? "" : pre + (isLast ? "   " : "│  ");
      if (node.leaf) return pre + con + '<span class="l">● class ' + node.cls + "</span> (n=" + node.n + ", " + Math.round(node.counts[node.cls] / Math.max(node.n, 1) * 100) + "%)\n";
      out += pre + con + '<span class="k">' + node.f + " ≤ " + '</span><span class="n">' + node.t.toFixed(2) + "</span> ?  <span style='color:var(--muted)'>" + S.crit + " " + node.imp.toFixed(2) + ", n=" + node.n + "</span>\n";
      return out + txt(node.left, ind, false, false) + txt(node.right, ind, true, false);
    }
    function upd() {
      fit();
      var pf = function (p) { return P2.predictTree(T, p).cls; };
      root.querySelector("#tr-lv").textContent = P2.countLeaves(T);
      root.querySelector("#tr-tr").textContent = MK.pct(P2.accuracy(pf, train)); root.querySelector("#tr-te").textContent = MK.pct(P2.accuracy(pf, test));
      root.querySelector("#tr-txt").innerHTML = txt(T, "", true, true);
      api.redraw();
    }
    MK.chips(root.querySelector("#tr-ds"), ["moons", "circles", "xor", "spiral"].map(function (d) { return { label: d, value: d }; }), "moons", function (v) { S.ds = v; load(); upd(); });
    MK.chips(root.querySelector("#tr-crit"), [{ label: "gini", value: "gini" }, { label: "entropy", value: "entropy" }], "gini", function (v) { S.crit = v; upd(); });
    MK.bind(root, "tr-d", null, function (v) { S.d = v; upd(); });
    MK.bind(root, "tr-l", null, function (v) { S.leaf = v; upd(); });
    load(); upd();
  }
})();
