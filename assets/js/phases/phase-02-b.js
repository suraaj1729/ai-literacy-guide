/* ==========================================================================
   Phase 2 · Classical ML — demos part B (ensembles, unsupervised, RL)
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };

  OG.onReady(function () { forest(); boost(); kmeans(); hier(); dbscan(); pca(); iso(); rl(); });

  /* ======================================================================
     Single tree vs random forest
     ====================================================================== */
  function forest() {
    var root = MK.mount("demo-forest",
      `<p class="demo-desc">Same noisy data, two models. <b>Left:</b> one fully grown decision tree, with jagged, overconfident islands around noise. <b>Right:</b> a random forest, where each tree sees a bootstrap sample and a random feature at each split. The background shows the share of trees voting for each class. Add trees and watch the boundary become smooth and confident only where the data is.</p>
      <div class="grid-2" style="margin:0"><div><span class="lbl">Single deep tree</span><div class="demo-stage"><canvas id="fo-a"></canvas></div></div>
      <div><span class="lbl" id="fo-lbl">Random forest</span><div class="demo-stage"><canvas id="fo-b"></canvas></div></div></div>
      <div class="demo-controls">${MK.slider("fo-n", "number of trees", 1, 80, 1, 30)}
      <div class="readout" style="margin-top:0"><div><span>tree · train</span><b id="fo-t1"></b></div><div><span>tree · test</span><b id="fo-t2" style="color:var(--pink)"></b></div><div><span>forest · train</span><b id="fo-f1"></b></div><div><span>forest · test</span><b id="fo-f2" class="hl"></b></div></div></div>`);
    if (!root) return;
    var train = MK.data.moons(240, 0.27, 21), test = MK.data.moons(400, 0.27, 77), N = 30, trees = [];
    var single = P2.buildTree(train, { maxDepth: 14, minLeaf: 1, K: 2 });
    function grow(n) {
      var r = MK.rng(1234);
      trees = [];
      for (var t = 0; t < n; t++) {
        var boot = []; for (var i = 0; i < train.length; i++) boot.push(train[Math.floor(r() * train.length)]);
        trees.push(P2.buildTree(boot, { maxDepth: 14, minLeaf: 1, K: 2, rng: r, featSub: true }));
      }
    }
    function vote(p) { var s = 0; trees.forEach(function (t) { s += P2.predictTree(t, p).cls; }); return s / trees.length; }
    grow(N);
    var opt = { height: 300 };
    var a = OG.canvas(root.querySelector("#fo-a"), function (ctx, w, h) { var pal = OG.palette(), P = MK.squareMapper(w, h, 1.3); MK.heat(ctx, P, function (x, y) { return P2.predictTree(single, { x: x, y: y }).cls; }, 4, 0.45); MK.points(ctx, P, train, 3.5, pal); }, opt);
    var b = OG.canvas(root.querySelector("#fo-b"), function (ctx, w, h) { var pal = OG.palette(), P = MK.squareMapper(w, h, 1.3); MK.heat(ctx, P, function (x, y) { return vote({ x: x, y: y }); }, 5, 0.5); MK.points(ctx, P, train, 3.5, pal); }, opt);
    function upd() {
      var st = function (p) { return P2.predictTree(single, p).cls; }, fv = function (p) { return vote(p) >= 0.5 ? 1 : 0; };
      root.querySelector("#fo-t1").textContent = MK.pct(P2.accuracy(st, train)); root.querySelector("#fo-t2").textContent = MK.pct(P2.accuracy(st, test));
      root.querySelector("#fo-f1").textContent = MK.pct(P2.accuracy(fv, train)); root.querySelector("#fo-f2").textContent = MK.pct(P2.accuracy(fv, test));
      root.querySelector("#fo-lbl").textContent = "Random forest · " + trees.length + " tree" + (trees.length > 1 ? "s" : "");
      b.redraw();
    }
    var tmr; MK.bind(root, "fo-n", null, function (v) { N = v; clearTimeout(tmr); tmr = setTimeout(function () { grow(N); upd(); }, 60); });
    upd(); void a;
  }

  /* ======================================================================
     Gradient boosting stage-by-stage (1-D regression)
     ====================================================================== */
  function fitStump(xs, rs, depth) {
    function build(idx, d) {
      var mean = MK.mean(idx.map(function (i) { return rs[i]; }));
      if (d >= depth || idx.length < 4) return { v: mean };
      var s = idx.slice().sort(function (a, b) { return xs[a] - xs[b]; }), best = null, tot = 0, tot2 = 0;
      s.forEach(function (i) { tot += rs[i]; });
      var left = 0;
      for (var k = 0; k < s.length - 1; k++) {
        left += rs[s[k]]; var nl = k + 1, nr = s.length - nl, right = tot - left;
        if (nl < 2 || nr < 2 || xs[s[k]] === xs[s[k + 1]]) continue;
        var gain = left * left / nl + right * right / nr;
        if (!best || gain > best.g) best = { g: gain, t: (xs[s[k]] + xs[s[k + 1]]) / 2 };
      }
      void tot2;
      if (!best) return { v: mean };
      return { t: best.t, l: build(idx.filter(function (i) { return xs[i] <= best.t; }), d + 1), r: build(idx.filter(function (i) { return xs[i] > best.t; }), d + 1) };
    }
    return build(xs.map(function (_, i) { return i; }), 0);
  }
  function evalStump(n, x) { while (n.t != null) n = x <= n.t ? n.l : n.r; return n.v; }
  function boost() {
    var root = MK.mount("demo-boost",
      `<p class="demo-desc">Stage 0 predicts the mean. At every stage, a small tree (bottom chart, <b style="color:var(--violet)">violet</b>) is fit to the current <b>residuals</b>, the errors still left. A fraction η of it is added to the ensemble (top chart, <b style="color:var(--phase)">pink</b>). Step through and watch the residuals shrink toward noise. Keep going and test error starts creeping up again.</p>
      <div class="demo-split"><div><span class="lbl">Ensemble prediction F<sub>m</sub>(x)</span><div class="demo-stage"><canvas id="bo-a"></canvas></div>
        <span class="lbl" style="margin-top:10px">Residuals y − F<sub>m−1</sub>(x) &amp; new tree h<sub>m</sub></span><div class="demo-stage"><canvas id="bo-b"></canvas></div></div>
      <div class="demo-controls">${MK.slider("bo-lr", "learning rate η", 0.05, 1, 0.05, 0.3, f2)}${MK.slider("bo-d", "tree depth", 1, 3, 1, 1)}
        <div class="btn-row"><button class="btn primary" id="bo-1" type="button">+1 tree</button><button class="btn" id="bo-10" type="button">+10</button><button class="btn" id="bo-r" type="button">↺ Reset</button></div>
        <div class="readout" style="margin-top:0"><div><span>trees</span><b id="bo-m" class="hl">0</b></div><div><span>train MSE</span><b id="bo-tr" style="color:var(--cyan)"></b></div><div><span>test MSE</span><b id="bo-te" style="color:var(--pink)"></b></div></div>
        <div class="demo-stage"><canvas id="bo-c"></canvas></div><div class="mk-legend" style="margin:0"><span><i style="background:var(--cyan)"></i>train</span><span><i style="background:var(--pink)"></i>test MSE by stage</span></div>
      </div></div>`);
    if (!root) return;
    var r = MK.rng(6), f = function (x) { return Math.sin(6 * x) * 0.8 + (x > 0.55 ? 0.7 : 0) + 0.4 * x; };
    var X = [], Y = [], XT = [], YT = [];
    for (var i = 0; i < 60; i++) { var x = r(); X.push(x); Y.push(f(x) + MK.randn(r) * 0.18); }
    for (i = 0; i < 150; i++) { x = r(); XT.push(x); YT.push(f(x) + MK.randn(r) * 0.18); }
    var S = { lr: 0.3, d: 1, trees: [], base: MK.mean(Y), hist: [] };
    function F(x, m) { var s = S.base, n = m == null ? S.trees.length : m; for (var k = 0; k < n; k++) s += S.lr * evalStump(S.trees[k], x); return s; }
    function mse(xs, ys) { return MK.mean(xs.map(function (x, i) { var e = ys[i] - F(x); return e * e; })); }
    function add(n) { for (var k = 0; k < n; k++) { var res = X.map(function (x, i) { return Y[i] - F(x); }); S.trees.push(fitStump(X, res, S.d)); S.hist.push([mse(X, Y), mse(XT, YT)]); } upd(); }
    function reset() { S.trees = []; S.hist = [[mse(X, Y), mse(XT, YT)]]; upd(); }
    var a = OG.canvas(root.querySelector("#bo-a"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -0.02, 1.02, -1.4, 2.2); MK.grid(ctx, P, 0.25, pal);
      MK.curve(ctx, P, f, pal.muted, 1.4, [5, 5]);
      X.forEach(function (x, i) { MK.dot(ctx, P.X(x), P.Y(Y[i]), 4, MK.cls(0), pal.bg); });
      if (S.trees.length) MK.curve(ctx, P, function (x) { return F(x, S.trees.length - 1); }, pal.phaseA(.35), 2);
      MK.curve(ctx, P, function (x) { return F(x); }, pal.phase, 3);
    }, { height: 210 });
    var bcv = OG.canvas(root.querySelector("#bo-b"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -0.02, 1.02, -1.3, 1.3); MK.grid(ctx, P, 0.25, pal);
      var m = S.trees.length, prev = function (x) { return F(x, Math.max(0, m - 1)); };
      X.forEach(function (x, i) { var res = Y[i] - prev(x); MK.line(ctx, P.X(x), P.Y(0), P.X(x), P.Y(res), pal.faint, 1); MK.dot(ctx, P.X(x), P.Y(res), 3.5, pal.text2); });
      if (m) MK.curve(ctx, P, function (x) { return evalStump(S.trees[m - 1], x); }, pal.violet, 2.6);
    }, { height: 150 });
    var c = OG.canvas(root.querySelector("#bo-c"), function (ctx, w, h) {
      var pal = OG.palette(), H = S.hist; if (H.length < 2) { MK.text(ctx, "add trees to see the curve", w / 2, h / 2, pal.muted, pal, "center"); return; }
      var mx = Math.max.apply(null, H.map(function (e) { return Math.max(e[0], e[1]); }));
      [0, 1].forEach(function (k) { ctx.beginPath(); H.forEach(function (e, i) { var x = 6 + (w - 12) * i / (H.length - 1), y = h - 6 - (h - 12) * e[k] / mx; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = MK.cls(k); ctx.lineWidth = 2; ctx.stroke(); });
    }, { height: 90 });
    function upd() {
      root.querySelector("#bo-m").textContent = S.trees.length; root.querySelector("#bo-tr").textContent = f3(mse(X, Y)); root.querySelector("#bo-te").textContent = f3(mse(XT, YT));
      a.redraw(); bcv.redraw(); c.redraw();
    }
    root.querySelector("#bo-1").addEventListener("click", function () { add(1); });
    root.querySelector("#bo-10").addEventListener("click", function () { add(10); });
    root.querySelector("#bo-r").addEventListener("click", reset);
    MK.bind(root, "bo-lr", f2, function (v) { S.lr = v; reset(); });
    MK.bind(root, "bo-d", null, function (v) { S.d = v; reset(); });
    reset();
  }

  /* ======================================================================
     K-Means
     ====================================================================== */
  function kmeans() {
    var root = MK.mount("demo-kmeans",
      `<p class="demo-desc">Press <b>Step</b> to alternate between the two phases: <b>assign</b> (color each point by its nearest centroid ✕) and <b>update</b> (move each centroid to the mean of its points, leaving a trail). Try a bad random initialization, then k-means++. On <b>moons</b>, K-Means fails no matter what, because it can only draw straight boundaries between centroids. The mini chart is the <b>elbow plot</b>: inertia for k = 1…8.</p>
      <div class="mk-row"><div class="chips" id="km-ds"></div><div class="chips" id="km-init"></div></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="km-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("km-k", "k (clusters)", 2, 6, 1, 3)}
        <div class="btn-row"><button class="btn primary" id="km-step" type="button">Step →</button><button class="btn" id="km-run" type="button">▶ Run</button><button class="btn" id="km-new" type="button">🎲 Re-initialize</button></div>
        <div class="readout" style="margin-top:0"><div><span>iteration</span><b id="km-it">0</b></div><div><span>next phase</span><b id="km-ph" style="font-size:14px"></b></div><div><span>inertia J</span><b id="km-j" class="hl"></b></div></div>
        <span class="lbl">Elbow plot</span><div class="demo-stage"><canvas id="km-el"></canvas></div></div></div>`);
    if (!root) return;
    var S = { ds: "blobs", k: 3, init: "random", seed: 1, it: 0, phase: "assign", C: [], trails: [], asg: [] }, pts;
    function load() {
      if (S.ds === "moons") pts = MK.data.moons(240, 0.08, 2);
      else if (S.ds === "uneven") { var r = MK.rng(4); pts = []; for (var i = 0; i < 240; i++) { var big = i < 180; pts.push({ x: big ? -0.3 + MK.randn(r) * 0.42 : 0.75 + MK.randn(r) * 0.1, y: big ? MK.randn(r) * 0.42 : 0.6 + MK.randn(r) * 0.1, c: 0 }); } }
      else { var r2 = MK.rng(9), Cs = [[-0.6, 0.5], [0.55, 0.45], [0, -0.55], [0.7, -0.6]]; pts = []; for (var j = 0; j < 240; j++) { var c = j % 4; pts.push({ x: Cs[c][0] + MK.randn(r2) * 0.18, y: Cs[c][1] + MK.randn(r2) * 0.18, c: 0 }); } }
      init();
    }
    function d2(a, b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); }
    function seedC(k, mode, r) {
      var C = [];
      if (mode === "random") { for (var i = 0; i < k; i++) { var p = pts[Math.floor(r() * pts.length)]; C.push({ x: p.x, y: p.y }); } return C; }
      C.push(Object.assign({}, pts[Math.floor(r() * pts.length)]));
      while (C.length < k) {
        var D = pts.map(function (p) { return Math.min.apply(null, C.map(function (c) { return d2(p, c); })); }), tot = D.reduce(function (a, b) { return a + b; }, 0), t = r() * tot, acc = 0;
        for (var j = 0; j < pts.length; j++) { acc += D[j]; if (acc >= t) { C.push({ x: pts[j].x, y: pts[j].y }); break; } }
      }
      return C;
    }
    function init() { var r = MK.rng(S.seed * 31 + 7); S.C = seedC(S.k, S.init, r); S.trails = S.C.map(function (c) { return [[c.x, c.y]]; }); S.asg = pts.map(function () { return -1; }); S.it = 0; S.phase = "assign"; }
    function assign(C, a) { return pts.map(function (p) { var bi = 0, bd = 1e9; C.forEach(function (c, i) { var d = d2(p, c); if (d < bd) { bd = d; bi = i; } }); return bi; }); }
    function inertia(C, asg) { var s = 0; pts.forEach(function (p, i) { if (asg[i] >= 0) s += d2(p, C[asg[i]]); }); return s; }
    function step() {
      if (S.phase === "assign") { var na = assign(S.C); var changed = na.some(function (v, i) { return v !== S.asg[i]; }); S.asg = na; S.phase = "update"; return changed; }
      var moved = false;
      S.C = S.C.map(function (c, j) { var mem = pts.filter(function (_, i) { return S.asg[i] === j; }); if (!mem.length) return c; var n = { x: MK.mean(mem.map(function (p) { return p.x; })), y: MK.mean(mem.map(function (p) { return p.y; })) }; if (d2(n, c) > 1e-10) moved = true; S.trails[j].push([n.x, n.y]); return n; });
      S.phase = "assign"; S.it++; return moved;
    }
    function elbow() {
      var out = [];
      for (var k = 1; k <= 8; k++) {
        var best = 1e9;
        for (var t = 0; t < 3; t++) { var C = seedC(k, "kpp", MK.rng(k * 100 + t)); for (var it = 0; it < 25; it++) { var a = assign(C); C = C.map(function (c, j) { var m = pts.filter(function (_, i) { return a[i] === j; }); return m.length ? { x: MK.mean(m.map(function (p) { return p.x; })), y: MK.mean(m.map(function (p) { return p.y; })) } : c; }); } best = Math.min(best, inertia(C, assign(C))); }
        out.push(best);
      }
      return out;
    }
    load();
    var EL = elbow();
    var api = OG.canvas(root.querySelector("#km-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 1.3); MK.grid(ctx, P, 0.5, pal);
      pts.forEach(function (p, i) { MK.dot(ctx, P.X(p.x), P.Y(p.y), 4, S.asg[i] >= 0 ? MK.cls(S.asg[i] + (S.asg[i] >= 2 ? 1 : 0), .9) : pal.faint, pal.bg); });
      S.trails.forEach(function (tr, j) { ctx.beginPath(); tr.forEach(function (q, i) { i ? ctx.lineTo(P.X(q[0]), P.Y(q[1])) : ctx.moveTo(P.X(q[0]), P.Y(q[1])); }); ctx.strokeStyle = pal.text; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); });
      S.C.forEach(function (c, j) { var x = P.X(c.x), y = P.Y(c.y), col = MK.cls(j + (j >= 2 ? 1 : 0)); MK.dot(ctx, x, y, 11, pal.bg, col, col); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke(); });
    }, { height: 380 });
    var el = OG.canvas(root.querySelector("#km-el"), function (ctx, w, h) {
      var pal = OG.palette(), mx = EL[0], X = function (k) { return 16 + (w - 32) * (k - 1) / 7; }, Y = function (v) { return h - 16 - (h - 30) * v / mx; };
      ctx.beginPath(); EL.forEach(function (v, i) { i ? ctx.lineTo(X(i + 1), Y(v)) : ctx.moveTo(X(i + 1), Y(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.stroke();
      EL.forEach(function (v, i) { MK.dot(ctx, X(i + 1), Y(v), i + 1 === S.k ? 6 : 3, i + 1 === S.k ? pal.text : pal.phase); MK.text(ctx, i + 1, X(i + 1), h - 6, pal.muted, pal, "center", 500, 10); });
    }, { height: 110 });
    function upd() { root.querySelector("#km-it").textContent = S.it; root.querySelector("#km-ph").textContent = S.phase === "assign" ? "① assign" : "② update"; root.querySelector("#km-j").textContent = S.asg[0] >= 0 ? f2(inertia(S.C, S.asg)) : "–"; api.redraw(); el.redraw(); }
    var tm; function stop() { clearInterval(tm); tm = null; root.querySelector("#km-run").textContent = "▶ Run"; }
    root.querySelector("#km-step").addEventListener("click", function () { stop(); step(); upd(); });
    root.querySelector("#km-run").addEventListener("click", function () { if (tm) { stop(); return; } this.textContent = "⏸ Pause"; var still = 0; tm = setInterval(function () { var ch = step(); upd(); if (!ch) still++; else still = 0; if (still >= 2 || S.it > 40) { stop(); OG.toast("Converged after " + S.it + " iterations"); } }, 450); });
    root.querySelector("#km-new").addEventListener("click", function () { stop(); S.seed++; init(); upd(); });
    MK.chips(root.querySelector("#km-ds"), [{ label: "blobs", value: "blobs" }, { label: "uneven sizes", value: "uneven" }, { label: "moons", value: "moons" }], "blobs", function (v) { stop(); S.ds = v; load(); EL = elbow(); upd(); });
    MK.chips(root.querySelector("#km-init"), [{ label: "random init", value: "random" }, { label: "k-means++", value: "kpp" }], "random", function (v) { stop(); S.init = v; init(); upd(); });
    MK.bind(root, "km-k", null, function (v) { stop(); S.k = v; init(); upd(); });
    upd();
  }

  /* ======================================================================
     Hierarchical clustering + dendrogram
     ====================================================================== */
  function hier() {
    var root = MK.mount("demo-hier",
      `<p class="demo-desc">14 points are merged bottom-up. The dendrogram (right) records every merge at the height of the distance between the merged clusters. <b>Drag the cut line</b> (or use the slider): every branch it crosses becomes one cluster. Compare <b>single</b> linkage (which chains) with <b>complete</b> and <b>average</b>.</p>
      <div class="chips" id="hc-link"></div>
      <div class="grid-2" style="margin:12px 0 0"><div class="demo-stage"><canvas id="hc-pts"></canvas></div><div class="demo-stage"><canvas id="hc-den"></canvas></div></div>
      <div class="demo-controls">${MK.slider("hc-cut", "cut height", 0.02, 1, 0.01, 0.45, f2)}<div class="note-line" id="hc-note" style="margin-top:0"></div></div>`);
    if (!root) return;
    var r = MK.rng(12), pts = [], C = [[-0.6, 0.5], [0.5, 0.55], [0.05, -0.55]];
    for (var i = 0; i < 14; i++) { var c = C[i % 3]; pts.push({ x: c[0] + MK.randn(r) * 0.2, y: c[1] + MK.randn(r) * 0.2 }); }
    var S = { link: "average", cut: 0.45 }, merges, order, maxH, Pd;
    function build() {
      var cl = pts.map(function (_, i) { return { id: i, m: [i] }; }), next = pts.length; merges = [];
      function dist(a, b) {
        var ds = []; a.m.forEach(function (i) { b.m.forEach(function (j) { ds.push(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)); }); });
        return S.link === "single" ? Math.min.apply(null, ds) : S.link === "complete" ? Math.max.apply(null, ds) : MK.mean(ds);
      }
      while (cl.length > 1) {
        var best = null;
        for (var a = 0; a < cl.length; a++) for (var b = a + 1; b < cl.length; b++) { var d = dist(cl[a], cl[b]); if (!best || d < best.d) best = { a: a, b: b, d: d }; }
        var A = cl[best.a], B = cl[best.b], M = { id: next++, m: A.m.concat(B.m), l: A, r: B, h: best.d };
        merges.push(M); cl.splice(best.b, 1); cl.splice(best.a, 1, M);
      }
      var rootN = cl[0]; maxH = rootN.h; order = [];
      (function walk(n) { if (n.l) { walk(n.l); walk(n.r); } else order.push(n.id); })(rootN);
      S.rootN = rootN;
    }
    function clusters() {
      var out = [], th = S.cut * maxH;
      (function walk(n) { if (!n.l || n.h <= th) out.push(n.m); else { walk(n.l); walk(n.r); } })(S.rootN);
      return out;
    }
    build();
    var pa = OG.canvas(root.querySelector("#hc-pts"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 1.05), cs = clusters(), lab = {};
      cs.forEach(function (m, k) { m.forEach(function (i) { lab[i] = k; }); });
      cs.forEach(function (m, k) { if (m.length < 2) return; var cx = MK.mean(m.map(function (i) { return pts[i].x; })), cy = MK.mean(m.map(function (i) { return pts[i].y; })), rr = Math.max.apply(null, m.map(function (i) { return Math.hypot(pts[i].x - cx, pts[i].y - cy); })) + 0.08; ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), rr * P.sx, 0, Math.PI * 2); ctx.fillStyle = MK.cls(k, .1); ctx.fill(); ctx.strokeStyle = MK.cls(k, .6); ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]); });
      pts.forEach(function (p, i) { MK.dot(ctx, P.X(p.x), P.Y(p.y), 7, MK.cls(lab[i]), pal.bg); MK.text(ctx, i, P.X(p.x), P.Y(p.y) - 14, pal.text2, pal, "center", 600, 10.5); });
    }, { height: 300 });
    var da = OG.canvas(root.querySelector("#hc-den"), function (ctx, w, h) {
      var pal = OG.palette(), pos = {}, X = function (i) { return 20 + (w - 40) * order.indexOf(i) / (pts.length - 1); }, Y = function (hh) { return h - 24 - (h - 44) * hh / maxH; };
      Pd = { Y: Y, iy: function (py) { return (h - 24 - py) / (h - 44) * maxH; } };
      pts.forEach(function (_, i) { pos[i] = { x: X(i), y: Y(0) }; MK.text(ctx, i, X(i), h - 10, pal.text2, pal, "center", 600, 10.5); });
      merges.forEach(function (m) {
        var a = pos[m.l.id], b = pos[m.r.id], y = Y(m.h), below = m.h <= S.cut * maxH;
        ctx.strokeStyle = below ? pal.phase : pal.text2; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, y); ctx.lineTo(b.x, y); ctx.lineTo(b.x, b.y); ctx.stroke();
        pos[m.id] = { x: (a.x + b.x) / 2, y: y };
      });
      var cy = Y(S.cut * maxH); MK.line(ctx, 0, cy, w, cy, pal.red, 2, [7, 5]); MK.text(ctx, "cut", w - 8, cy - 9, pal.red, pal, "right", 700);
    }, { height: 300 });
    function upd() { var n = clusters().length; root.querySelector("#hc-note").innerHTML = "The cut line produces <b>" + n + " cluster" + (n > 1 ? "s" : "") + "</b>. Merges below the cut (highlighted) happen inside a cluster; branches crossing the cut are separate clusters."; pa.redraw(); da.redraw(); }
    var cutS = MK.bind(root, "hc-cut", f2, function (v) { S.cut = v; upd(); });
    MK.chips(root.querySelector("#hc-link"), ["single", "complete", "average"].map(function (l) { return { label: l + " linkage", value: l }; }), "average", function (v) { S.link = v; build(); upd(); });
    var den = root.querySelector("#hc-den"), drag = false; den.style.cursor = "ns-resize";
    function mv(e) { var p = OG.pointer(den, e); S.cut = OG.clamp(Pd.iy(p.y) / maxH, 0.02, 1); cutS.set(S.cut.toFixed(2)); upd(); }
    den.addEventListener("pointerdown", function (e) { drag = true; den.setPointerCapture(e.pointerId); mv(e); });
    den.addEventListener("pointermove", function (e) { if (drag) mv(e); });
    den.addEventListener("pointerup", function () { drag = false; });
    upd();
  }

  /* ======================================================================
     DBSCAN
     ====================================================================== */
  function dbscan() {
    var root = MK.mount("demo-dbscan",
      `<p class="demo-desc">Filled dots are <b>core points</b> (at least minPts neighbors within ε), rings are <b>border points</b> and grey ✕ marks are <b>noise</b>. The faint circles show ε around each core point. Tune ε: too small and everything becomes noise; too large and the crescents merge into one cluster.</p>
      <div class="chips" id="db-ds"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="db-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("db-e", "ε (radius)", 0.03, 0.4, 0.005, 0.12, f3)}${MK.slider("db-m", "minPts", 2, 15, 1, 5)}
        <div class="chips"><button class="chip is-on" id="db-c" type="button">show ε circles</button></div>
        <div class="readout" style="margin-top:0"><div><span>clusters</span><b id="db-k" class="hl"></b></div><div><span>noise points</span><b id="db-n"></b></div><div><span>core points</span><b id="db-cp"></b></div></div></div></div>`);
    if (!root) return;
    var S = { ds: "moons", eps: 0.12, mp: 5, circ: true }, pts, lab, core;
    function load() {
      var r = MK.rng(14);
      pts = S.ds === "moons" ? MK.data.moons(220, 0.06, 7) : S.ds === "rings" ? MK.data.circles(240, 0.04, 3) : MK.data.blobs(220, 3, 0.15, 5);
      for (var i = 0; i < 25; i++) pts.push({ x: r() * 2.4 - 1.2, y: r() * 2.4 - 1.2 });
    }
    function run() {
      var n = pts.length, N = pts.map(function (p) { var nb = []; pts.forEach(function (q, j) { if (Math.hypot(p.x - q.x, p.y - q.y) <= S.eps) nb.push(j); }); return nb; });
      core = N.map(function (nb) { return nb.length >= S.mp; }); lab = new Array(n).fill(-1); var k = 0;
      for (var i = 0; i < n; i++) {
        if (lab[i] !== -1 || !core[i]) continue;
        var q = [i]; lab[i] = k;
        while (q.length) { var c = q.pop(); if (!core[c]) continue; N[c].forEach(function (j) { if (lab[j] === -1) { lab[j] = k; q.push(j); } }); }
        k++;
      }
      return k;
    }
    load(); run();
    var api = OG.canvas(root.querySelector("#db-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 1.25); MK.grid(ctx, P, 0.5, pal);
      if (S.circ) pts.forEach(function (p, i) { if (core[i]) { ctx.beginPath(); ctx.arc(P.X(p.x), P.Y(p.y), S.eps * P.sx, 0, Math.PI * 2); ctx.fillStyle = MK.cls(lab[i], .04); ctx.fill(); } });
      pts.forEach(function (p, i) {
        var x = P.X(p.x), y = P.Y(p.y);
        if (lab[i] === -1) { ctx.strokeStyle = pal.faint; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
        else if (core[i]) MK.dot(ctx, x, y, 4.5, MK.cls(lab[i]), pal.bg);
        else MK.dot(ctx, x, y, 4.5, null, MK.cls(lab[i]));
      });
    }, { height: 380 });
    function upd() { var k = run(); root.querySelector("#db-k").textContent = k; root.querySelector("#db-n").textContent = lab.filter(function (l) { return l === -1; }).length; root.querySelector("#db-cp").textContent = core.filter(Boolean).length; api.redraw(); }
    MK.bind(root, "db-e", f3, function (v) { S.eps = v; upd(); });
    MK.bind(root, "db-m", null, function (v) { S.mp = v; upd(); });
    MK.toggle(root.querySelector("#db-c"), true, function (on) { S.circ = on; api.redraw(); });
    MK.chips(root.querySelector("#db-ds"), [{ label: "moons + noise", value: "moons" }, { label: "rings + noise", value: "rings" }, { label: "blobs + noise", value: "blobs" }], "moons", function (v) { S.ds = v; load(); upd(); });
    upd();
  }

  /* ======================================================================
     PCA
     ====================================================================== */
  function pca() {
    var root = MK.mount("demo-pca",
      `<p class="demo-desc">A 2-D cloud of correlated data. <b style="color:var(--phase)">PC1</b> (pink) and <b>PC2</b> (violet) are computed from the covariance matrix. Rotate <b>your own axis</b> (white) to hunt for the direction with the most variance: it peaks exactly at PC1. Then <b>project onto PC1</b> to compress 2-D into 1-D and see how little is lost.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="pc-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("pc-a", "data rotation", 0, 180, 1, 30, function (v) { return v + "°"; })}${MK.slider("pc-s", "spread ratio", 1, 6, 0.1, 3, f2)}${MK.slider("pc-u", "your axis angle", 0, 180, 1, 100, function (v) { return v + "°"; })}
        <div class="readout" style="margin-top:0"><div><span>PC1 explained var.</span><b id="pc-e1" class="hl"></b></div><div><span>PC2</span><b id="pc-e2" style="color:var(--violet)"></b></div><div><span>variance on your axis</span><b id="pc-u2"></b></div></div>
        <div class="demo-stage"><canvas id="pc-v"></canvas></div>
        <button class="btn primary" id="pc-proj" type="button">⤓ Project onto PC1</button></div></div>`);
    if (!root) return;
    var S = { a: 30, s: 3, u: 100, t: 0 }, Z = [], r = MK.rng(5);
    for (var i = 0; i < 140; i++) Z.push([MK.randn(r), MK.randn(r)]);
    function data() { var th = S.a * Math.PI / 180, sx = 0.22 * Math.sqrt(S.s), sy = 0.22 / Math.sqrt(S.s); return Z.map(function (z) { var x = z[0] * sx, y = z[1] * sy; return [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)]; }); }
    function eig(D) {
      var mx = MK.mean(D.map(function (d) { return d[0]; })), my = MK.mean(D.map(function (d) { return d[1]; })), a = 0, b = 0, c = 0;
      D.forEach(function (d) { var x = d[0] - mx, y = d[1] - my; a += x * x; b += x * y; c += y * y; }); a /= D.length; b /= D.length; c /= D.length;
      var tr = a + c, det = a * c - b * b, l1 = tr / 2 + Math.sqrt(tr * tr / 4 - det), l2 = tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det));
      var v1 = Math.abs(b) > 1e-12 ? [l1 - c, b] : (a >= c ? [1, 0] : [0, 1]), n = Math.hypot(v1[0], v1[1]); v1 = [v1[0] / n, v1[1] / n];
      return { l1: l1, l2: l2, v1: v1, v2: [-v1[1], v1[0]], m: [mx, my], cov: [a, b, c] };
    }
    function varAlong(D, ang) { var u = [Math.cos(ang), Math.sin(ang)], e = eig(D); return MK.mean(D.map(function (d) { var p = (d[0] - e.m[0]) * u[0] + (d[1] - e.m[1]) * u[1]; return p * p; })); }
    var api = OG.canvas(root.querySelector("#pc-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 1.1), D = data(), E = eig(D); MK.grid(ctx, P, 0.25, pal);
      var u = [Math.cos(S.u * Math.PI / 180), Math.sin(S.u * Math.PI / 180)];
      MK.line(ctx, P.X(-u[0] * 2), P.Y(-u[1] * 2), P.X(u[0] * 2), P.Y(u[1] * 2), pal.text2, 1.4, [6, 5]);
      MK.line(ctx, P.X(-E.v1[0] * 2), P.Y(-E.v1[1] * 2), P.X(E.v1[0] * 2), P.Y(E.v1[1] * 2), pal.phaseA(.35), 1);
      D.forEach(function (d) {
        var pr = (d[0] - E.m[0]) * E.v1[0] + (d[1] - E.m[1]) * E.v1[1], px = E.m[0] + pr * E.v1[0], py = E.m[1] + pr * E.v1[1];
        var x = d[0] + (px - d[0]) * S.t, y = d[1] + (py - d[1]) * S.t;
        if (S.t > 0 && S.t < 1) MK.line(ctx, P.X(d[0]), P.Y(d[1]), P.X(x), P.Y(y), pal.faint, 0.8);
        MK.dot(ctx, P.X(x), P.Y(y), 4, MK.cls(0, .85), pal.bg);
      });
      var s1 = Math.sqrt(E.l1) * 2.2, s2 = Math.sqrt(E.l2) * 2.2;
      OG.arrow(ctx, P.X(E.m[0]), P.Y(E.m[1]), P.X(E.m[0] + E.v1[0] * s1), P.Y(E.m[1] + E.v1[1] * s1), pal.phase, 3.5, 13);
      OG.arrow(ctx, P.X(E.m[0]), P.Y(E.m[1]), P.X(E.m[0] + E.v2[0] * s2), P.Y(E.m[1] + E.v2[1] * s2), pal.violet, 3.5, 13);
      MK.text(ctx, "PC1", P.X(E.m[0] + E.v1[0] * s1) + 8, P.Y(E.m[1] + E.v1[1] * s1) - 10, pal.phase, pal, "left", 700);
      MK.text(ctx, "PC2", P.X(E.m[0] + E.v2[0] * s2) + 8, P.Y(E.m[1] + E.v2[1] * s2) - 10, pal.violet, pal, "left", 700);
    }, { height: 380 });
    var vapi = OG.canvas(root.querySelector("#pc-v"), function (ctx, w, h) {
      var pal = OG.palette(), D = data(), vals = []; for (var k = 0; k <= 180; k += 2) vals.push(varAlong(D, k * Math.PI / 180));
      var mx = Math.max.apply(null, vals), X = function (k) { return 6 + (w - 12) * k / 180; }, Y = function (v) { return h - 8 - (h - 16) * v / mx; };
      ctx.beginPath(); vals.forEach(function (v, i) { i ? ctx.lineTo(X(i * 2), Y(v)) : ctx.moveTo(X(0), Y(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.stroke();
      MK.line(ctx, X(S.u), 0, X(S.u), h, pal.text, 1.5); MK.text(ctx, "variance vs. axis angle", w - 6, 10, pal.muted, pal, "right", 500, 10);
    }, { height: 80 });
    function upd() { var D = data(), E = eig(D); root.querySelector("#pc-e1").textContent = MK.pct(E.l1 / (E.l1 + E.l2)); root.querySelector("#pc-e2").textContent = MK.pct(E.l2 / (E.l1 + E.l2)); root.querySelector("#pc-u2").textContent = MK.pct(varAlong(D, S.u * Math.PI / 180) / (E.l1 + E.l2)); api.redraw(); vapi.redraw(); }
    MK.bind(root, "pc-a", function (v) { return v + "°"; }, function (v) { S.a = v; upd(); });
    MK.bind(root, "pc-s", f2, function (v) { S.s = v; upd(); });
    MK.bind(root, "pc-u", function (v) { return v + "°"; }, function (v) { S.u = v; upd(); });
    root.querySelector("#pc-proj").addEventListener("click", function () {
      var from = S.t, to = S.t > 0.5 ? 0 : 1, t0 = performance.now(), btn = this;
      (function tick(now) { var k = Math.min(1, (now - t0) / 1100), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; S.t = from + (to - from) * e; api.redraw(); if (k < 1) requestAnimationFrame(tick); else btn.textContent = to ? "⤒ Back to 2-D" : "⤓ Project onto PC1"; })(t0);
    });
    upd();
  }

  /* ======================================================================
     Isolation Forest
     ====================================================================== */
  function iso() {
    var root = MK.mount("demo-iso",
      `<p class="demo-desc"><b>Click any point</b> to select it, then press <b>Isolate</b>. Random cuts (random feature, random threshold) are made until the point sits alone in its box. Outliers usually fall in 2–4 cuts; points in the dense core need many more. Averaging over many random trees gives the anomaly score, and "Score all points" colors the whole dataset.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="is-cv"></canvas></div>
      <div class="demo-controls"><div class="btn-row"><button class="btn primary" id="is-go" type="button">✂️ Isolate selected</button><button class="btn" id="is-all" type="button">🌡️ Score all points</button></div>
        <div class="readout" style="margin-top:0"><div><span>cuts this tree</span><b id="is-c" class="hl">–</b></div><div><span>avg cuts (200 trees)</span><b id="is-avg">–</b></div><div><span>anomaly score</span><b id="is-s">–</b></div></div>
        <div class="note-line" id="is-note">Select a point: try one far away from the cluster, then one in the middle.</div></div></div>`);
    if (!root) return;
    var r = MK.rng(19), pts = [];
    for (var i = 0; i < 110; i++) pts.push({ x: MK.randn(r) * 0.28 - 0.1, y: MK.randn(r) * 0.22 + 0.05 });
    [[0.95, 0.85], [-1.0, -0.8], [0.9, -0.75], [-0.85, 0.9], [0.4, 0.95]].forEach(function (p) { pts.push({ x: p[0], y: p[1] }); });
    var S = { sel: 110, cuts: [], box: null, scores: null };
    function isolate(idx, rng, record) {
      var set = pts.map(function (_, i) { return i; }), box = [-1.3, 1.3, -1.3, 1.3], depth = 0, cuts = [];
      while (set.length > 1 && depth < 40) {
        var f = rng() < 0.5 ? "x" : "y", vals = set.map(function (i) { return pts[i][f]; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
        if (hi - lo < 1e-9) break;
        var t = lo + rng() * (hi - lo), side = pts[idx][f] <= t;
        set = set.filter(function (i) { return (pts[i][f] <= t) === side; });
        if (record) { cuts.push({ f: f, t: t, box: box.slice() }); if (f === "x") { if (side) box[1] = t; else box[0] = t; } else { if (side) box[3] = t; else box[2] = t; } }
        depth++;
      }
      return { depth: depth, cuts: cuts, box: box };
    }
    function cn(n) { return 2 * (Math.log(n - 1) + 0.5772) - 2 * (n - 1) / n; }
    function score(idx) { var rr = MK.rng(idx * 7 + 1), s = 0; for (var t = 0; t < 200; t++) s += isolate(idx, rr).depth; var avg = s / 200; return { avg: avg, s: Math.pow(2, -avg / cn(pts.length)) }; }
    var P;
    var api = OG.canvas(root.querySelector("#is-cv"), function (ctx, w, h) {
      var pal = OG.palette(); P = MK.squareMapper(w, h, 1.3); MK.grid(ctx, P, 0.5, pal);
      if (S.box) { ctx.fillStyle = pal.phaseA(.12); ctx.fillRect(P.X(S.box[0]), P.Y(S.box[3]), P.X(S.box[1]) - P.X(S.box[0]), P.Y(S.box[2]) - P.Y(S.box[3])); }
      S.cuts.forEach(function (c, k) { var b = c.box; if (c.f === "x") MK.line(ctx, P.X(c.t), P.Y(b[2]), P.X(c.t), P.Y(b[3]), pal.phase, 1.6); else MK.line(ctx, P.X(b[0]), P.Y(c.t), P.X(b[1]), P.Y(c.t), pal.phase, 1.6); });
      pts.forEach(function (p, i) {
        var col = MK.cls(0, .85);
        if (S.scores) { var s = OG.clamp((S.scores[i] - 0.4) / 0.3, 0, 1); col = "rgba(" + Math.round(61 + 187 * s) + "," + Math.round(214 - 101 * s) + "," + Math.round(208 - 95 * s) + ",.95)"; }
        MK.dot(ctx, P.X(p.x), P.Y(p.y), i === S.sel ? 8 : 4.5, i === S.sel ? pal.gold : col, pal.bg, i === S.sel ? pal.gold : null);
      });
    }, { height: 380 });
    var cv = root.querySelector("#is-cv"); cv.style.cursor = "pointer";
    cv.addEventListener("click", function (e) { var p = OG.pointer(cv, e), bi = 0, bd = 1e9; pts.forEach(function (q, i) { var d = Math.hypot(P.X(q.x) - p.x, P.Y(q.y) - p.y); if (d < bd) { bd = d; bi = i; } }); S.sel = bi; S.cuts = []; S.box = null; ["is-c", "is-avg", "is-s"].forEach(function (id) { root.querySelector("#" + id).textContent = "–"; }); api.redraw(); });
    var anim;
    root.querySelector("#is-go").addEventListener("click", function () {
      clearInterval(anim);
      var res = isolate(S.sel, MK.rng(Date.now() % 100000), true), k = 0; S.cuts = []; S.box = null;
      anim = setInterval(function () {
        if (k >= res.cuts.length) { clearInterval(anim); S.box = res.box; api.redraw(); var sc = score(S.sel); root.querySelector("#is-avg").textContent = sc.avg.toFixed(1); root.querySelector("#is-s").textContent = sc.s.toFixed(2);
          root.querySelector("#is-note").innerHTML = sc.s > 0.6 ? '<b class="bad">Likely anomaly.</b> Isolated quickly on average (score near 1).' : sc.s > 0.5 ? "Borderline: somewhat easy to isolate." : '<b class="ok">Normal point.</b> It hides in the crowd and needs many cuts (score well below 0.5).'; return; }
        S.cuts.push(res.cuts[k]); k++; root.querySelector("#is-c").textContent = k; api.redraw();
      }, 380);
    });
    root.querySelector("#is-all").addEventListener("click", function () { S.scores = pts.map(function (_, i) { return score(i).s; }); api.redraw(); OG.toast("Scored " + pts.length + " points: red = anomalous"); });
  }

  /* ======================================================================
     Q-learning gridworld
     ====================================================================== */
  function rl() {
    var root = MK.mount("demo-rl",
      `<p class="demo-desc">The hobbit 🧑‍🦱 starts bottom-left and must reach <b>Mount Doom 🌋 (+10)</b> while avoiding the <b>Nazgûl 💀 (−10)</b>. Rocks block movement and every step costs −0.1. At first it wanders randomly. Train episodes and watch the <b>values</b> (cell brightness) spread backward from the goal and the <b>policy arrows</b> align. Lower ε for less exploration.</p>
      <div class="demo-split"><div class="demo-stage" style="display:grid;place-items:center;padding:10px"><canvas id="rl-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("rl-a", "learning rate α", 0.05, 1, 0.05, 0.5, f2)}${MK.slider("rl-g", "discount γ", 0.5, 0.99, 0.01, 0.9, f2)}${MK.slider("rl-e", "exploration ε", 0, 1, 0.05, 0.2, f2)}
        <div class="btn-row"><button class="btn primary" id="rl-1" type="button">▶ 1 episode</button><button class="btn" id="rl-100" type="button">⏩ Train 200</button><button class="btn" id="rl-pol" type="button">🧭 Follow policy</button><button class="btn" id="rl-r" type="button">↺</button></div>
        <div class="readout" style="margin-top:0"><div><span>episodes</span><b id="rl-ep" class="hl">0</b></div><div><span>last return</span><b id="rl-ret">–</b></div><div><span>last steps</span><b id="rl-st">–</b></div></div>
        <span class="lbl">Return per episode</span><div class="demo-stage"><canvas id="rl-ch"></canvas></div></div></div>`);
    if (!root) return;
    var G = 6, START = [0, 5], GOAL = [5, 0], PITS = { "3,1": 1, "1,3": 1, "4,3": 1 }, WALLS = { "2,2": 1, "3,2": 1, "2,4": 1, "4,4": 1 };
    var A = [[0, -1], [1, 0], [0, 1], [-1, 0]], ARW = ["↑", "→", "↓", "←"];
    var S = { a: 0.5, g: 0.9, e: 0.2, Q: {}, ep: 0, hist: [], agent: START.slice(), path: [] };
    function key(s) { return s[0] + "," + s[1]; }
    function q(s) { var k = key(s); if (!S.Q[k]) S.Q[k] = [0, 0, 0, 0]; return S.Q[k]; }
    function stepEnv(s, a) {
      var n = [s[0] + A[a][0], s[1] + A[a][1]];
      if (n[0] < 0 || n[1] < 0 || n[0] >= G || n[1] >= G || WALLS[key(n)]) n = s.slice();
      if (key(n) === key(GOAL)) return { s: n, r: 10, done: true };
      if (PITS[key(n)]) return { s: n, r: -10, done: true };
      return { s: n, r: -0.1, done: false };
    }
    function act(s, eps) { if (Math.random() < eps) return Math.floor(Math.random() * 4); var v = q(s), m = Math.max.apply(null, v), best = []; v.forEach(function (x, i) { if (x === m) best.push(i); }); return best[Math.floor(Math.random() * best.length)]; }
    function episode(learn, eps) {
      var s = START.slice(), ret = 0, path = [s.slice()];
      for (var t = 0; t < 100; t++) {
        var a = act(s, eps), o = stepEnv(s, a); ret += o.r;
        if (learn) { var target = o.r + (o.done ? 0 : S.g * Math.max.apply(null, q(o.s))); q(s)[a] += S.a * (target - q(s)[a]); }
        s = o.s; path.push(s.slice()); if (o.done) break;
      }
      return { ret: ret, path: path };
    }
    var cell = 0;
    var api = OG.canvas(root.querySelector("#rl-cv"), function (ctx, w, h) {
      var pal = OG.palette(); cell = Math.min(w, h) / G; var ox = (w - cell * G) / 2;
      var vmax = 0.01; Object.keys(S.Q).forEach(function (k) { vmax = Math.max(vmax, Math.max.apply(null, S.Q[k])); });
      for (var x = 0; x < G; x++) for (var y = 0; y < G; y++) {
        var k = x + "," + y, px = ox + x * cell, py = y * cell, v = S.Q[k] ? Math.max.apply(null, S.Q[k]) : 0;
        ctx.fillStyle = WALLS[k] ? pal.faint : PITS[k] ? "rgba(248,113,113,.25)" : k === key(GOAL) ? "rgba(255,138,61,.35)" : pal.phaseA(OG.clamp(v / vmax, 0, 1) * 0.55 + 0.03);
        ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
        ctx.font = Math.round(cell * 0.42) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        if (WALLS[k]) ctx.fillText("🪨", px + cell / 2, py + cell / 2);
        else if (PITS[k]) ctx.fillText("💀", px + cell / 2, py + cell / 2);
        else if (k === key(GOAL)) ctx.fillText("🌋", px + cell / 2, py + cell / 2);
        else if (S.Q[k] && Math.max.apply(null, S.Q[k]) !== Math.min.apply(null, S.Q[k])) { MK.text(ctx, ARW[S.Q[k].indexOf(Math.max.apply(null, S.Q[k]))], px + cell / 2, py + cell / 2 - 4, pal.text, pal, "center", 700, cell * 0.3); MK.text(ctx, v.toFixed(1), px + cell / 2, py + cell - 10, pal.muted, pal, "center", 500, 9.5); }
      }
      if (S.path.length > 1) { ctx.beginPath(); S.path.forEach(function (s, i) { var px = ox + s[0] * cell + cell / 2, py = s[1] * cell + cell / 2; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.strokeStyle = pal.gold; ctx.lineWidth = 2.5; ctx.globalAlpha = .7; ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.font = Math.round(cell * 0.5) + "px sans-serif"; ctx.fillText("🧑‍🦱", ox + S.agent[0] * cell + cell / 2, S.agent[1] * cell + cell / 2);
    }, { height: 380 });
    var ch = OG.canvas(root.querySelector("#rl-ch"), function (ctx, w, h) {
      var pal = OG.palette(), H = S.hist; if (H.length < 2) { MK.text(ctx, "no episodes yet", w / 2, h / 2, pal.muted, pal, "center"); return; }
      var lo = -12, hi = 10, X = function (i) { return 4 + (w - 8) * i / (H.length - 1); }, Y = function (v) { return h - 4 - (h - 8) * (v - lo) / (hi - lo); };
      MK.line(ctx, 0, Y(0), w, Y(0), pal.gridStrong, 1);
      ctx.beginPath(); H.forEach(function (v, i) { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 1.5; ctx.stroke();
    }, { height: 80 });
    function upd(res) { root.querySelector("#rl-ep").textContent = S.ep; if (res) { root.querySelector("#rl-ret").textContent = res.ret.toFixed(1); root.querySelector("#rl-st").textContent = res.path.length - 1; } api.redraw(); ch.redraw(); }
    var anim;
    function animate(path, done) { clearInterval(anim); var i = 0; S.path = []; anim = setInterval(function () { if (i >= path.length) { clearInterval(anim); done && done(); return; } S.agent = path[i]; S.path.push(path[i]); i++; api.redraw(); }, 110); }
    root.querySelector("#rl-1").addEventListener("click", function () { var res = episode(true, S.e); S.ep++; S.hist.push(res.ret); upd(res); animate(res.path); });
    root.querySelector("#rl-100").addEventListener("click", function () { var res; for (var i = 0; i < 200; i++) { res = episode(true, S.e); S.ep++; S.hist.push(res.ret); } if (S.hist.length > 600) S.hist = S.hist.slice(-600); S.path = []; S.agent = START.slice(); upd(res); OG.toast("Trained 200 episodes"); });
    root.querySelector("#rl-pol").addEventListener("click", function () { var res = episode(false, 0); upd(res); animate(res.path, function () { OG.toast(res.ret > 0 ? "Reached Mount Doom 🌋 in " + (res.path.length - 1) + " steps" : "Policy not good yet. Train more!"); }); });
    root.querySelector("#rl-r").addEventListener("click", function () { clearInterval(anim); S.Q = {}; S.ep = 0; S.hist = []; S.path = []; S.agent = START.slice(); upd(); ["rl-ret", "rl-st"].forEach(function (id) { root.querySelector("#" + id).textContent = "–"; }); });
    MK.bind(root, "rl-a", f2, function (v) { S.a = v; });
    MK.bind(root, "rl-g", f2, function (v) { S.g = v; });
    MK.bind(root, "rl-e", f2, function (v) { S.e = v; });
    upd();
  }
})();
