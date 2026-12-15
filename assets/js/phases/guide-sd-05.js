/* ==========================================================================
   System Design · Chapter 5 · Case Studies and Method — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".sd-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".sd-msg.bad{color:var(--red)}",
    ".sd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}"
  ]);

  OG.onReady(function () { ids(); feed(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }
  function big(n) {
    if (n >= 1e18) { var e = Math.floor(Math.log10(n)); return (n / Math.pow(10, e)).toFixed(1) + " × 10^" + e; }
    var u = [["quadrillion", 1e15], ["trillion", 1e12], ["billion", 1e9], ["million", 1e6]];
    for (var i = 0; i < u.length; i++) if (n >= u[i][1]) return (n / u[i][1]).toFixed(n / u[i][1] < 10 ? 2 : n / u[i][1] < 100 ? 1 : 0) + " " + u[i][0];
    return Math.round(n).toLocaleString("en-US");
  }
  function short(n) {        // compact form for readouts: k, M, B, T, then powers of ten
    if (n >= 1e15) { var e = Math.floor(Math.log10(n)); return (n / Math.pow(10, e)).toFixed(1) + " × 10^" + e; }
    var u = [["T", 1e12], ["B", 1e9], ["M", 1e6], ["k", 1e3]];
    for (var i = 0; i < u.length; i++) if (n >= u[i][1]) { var v = n / u[i][1]; return v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + " " + u[i][0]; }
    return Math.round(n).toLocaleString("en-US");
  }
  function num(x) {          // a plain count that may be fractional or tiny
    if (x >= 10) return short(x);
    if (x >= 0.01) return x.toFixed(2);
    if (x <= 0) return "0";
    var e = Math.floor(Math.log10(x)); return (x / Math.pow(10, e)).toFixed(1) + " × 10^" + e;
  }
  function sci(p) {
    if (p >= 0.995) return "≈ 100%";
    if (p >= 0.001) return (p * 100).toPrecision(3) + "%";
    if (p <= 0) return "0";
    var e = Math.floor(Math.log10(p)), m = p / Math.pow(10, e);
    return m.toFixed(1) + " × 10^" + e;
  }

  /* ======================================================================
     Short ids: length, alphabet and collisions
     ====================================================================== */
  function ids() {
    var root = MK.mount("demo-ids",
      `<p class="demo-desc">How long must a short code be? If codes are drawn at random from \\(N = A^L\\) possibilities (alphabet size \\(A\\), length \\(L\\)), the <b>birthday problem</b> says collisions appear long before the space is full: with \\(n\\) codes, the expected number of colliding pairs is about \\(n^2 / 2N\\). The curve shows the probability of at least one collision as the number of codes grows; the dot marks your \\(n\\).</p>
       <div class="sd-row" id="id-a"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="id-cv"></canvas></div>
         <div class="readout"><div><span>possible codes N</span><b id="id-N"></b></div><div><span>P(at least one collision)</span><b id="id-p1" class="hl"></b></div><div><span>expected colliding pairs</span><b id="id-ex"></b></div><div><span>chance the next random code is taken</span><b id="id-next"></b></div><div><span>counter length needed</span><b id="id-ctr"></b></div></div>
         <p class="sd-msg" id="id-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("id-l", "code length L", 4, 14, 1, 7)}
         ${MK.slider("id-n", "codes issued n", 3, 12, 0.02, 9.78, function (v) { return big(Math.pow(10, v)); })}
       </div></div>`);
    if (!root) return;
    OG.renderMath(root);
    var st = { a: 62, l: 7, n: 9.78 }, res = null;
    function pAny(n, N) { var x = n * n / (2 * N); return x < 1e-6 ? x : 1 - Math.exp(-x); }   // 1 − e^(−n²/2N), accurate for small x
    function compute() {
      var N = Math.pow(st.a, st.l), n = Math.pow(10, st.n);
      return { N: N, n: n, p1: n >= N ? 1 : pAny(n, N), ex: n * n / (2 * N), next: Math.min(1, n / N), ctr: Math.max(1, Math.ceil(Math.log(n) / Math.log(st.a))) };
    }
    var api = OG.canvas(root.querySelector("#id-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, 3, 12, 0, 1, { l: 44, r: 14, t: 14, b: 26 });
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { MK.line(ctx, P.x(3), P.y(q), P.x(12), P.y(q), pal.grid, 1); MK.text(ctx, Math.round(q * 100) + "%", P.x(3) - 6, P.y(q), pal.muted, pal, "right", 600, 9.5); });
      for (var e = 3; e <= 12; e += 3) MK.text(ctx, "10" + ["³", "⁶", "⁹", "¹²"][(e - 3) / 3], P.x(e), h - 10, pal.muted, pal, e === 3 ? "left" : e === 12 ? "right" : "center", 600, 10);
      ctx.beginPath();
      for (var i = 0; i <= 300; i++) { var x = 3 + 9 * i / 300, n = Math.pow(10, x), y = P.y(n >= res.N ? 1 : pAny(n, res.N)); i ? ctx.lineTo(P.x(x), y) : ctx.moveTo(P.x(x), y); }
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      var half = Math.log10(Math.sqrt(2 * Math.log(2) * res.N));
      if (half >= 3 && half <= 12) { MK.line(ctx, P.x(half), P.y(0), P.x(half), P.y(0.5), pal.amber, 1.2, [4, 4]); MK.text(ctx, "50% at n ≈ √(1.39 N)", P.x(half) + (half > 9.5 ? -6 : 6), P.y(0.5) - 10, pal.amber, pal, half > 9.5 ? "right" : "left", 600, 10); }
      MK.dot(ctx, P.x(st.n), P.y(res.p1), 6, pal.red);
    }, { height: 220 });
    function upd() {
      res = compute();
      root.querySelector("#id-N").textContent = short(res.N);
      root.querySelector("#id-p1").textContent = sci(res.p1);
      root.querySelector("#id-ex").textContent = num(res.ex);
      root.querySelector("#id-next").textContent = sci(res.next);
      root.querySelector("#id-ctr").textContent = res.ctr + " chars";
      var m = root.querySelector("#id-msg");
      m.classList.toggle("bad", res.ex >= 1);
      m.textContent = res.ex >= 1
        ? "Random " + st.l + "-character codes will collide about " + big(res.ex) + " times for " + big(res.n) + " codes: every insert must check for an existing code (a unique constraint and a retry), or the codes must come from a counter or a unique-id generator instead."
        : "Collisions are unlikely at this size (" + sci(res.p1) + "), but they are not impossible: keep a unique constraint on the code anyway, and retry on conflict.";
      api.redraw();
    }
    MK.chips(root.querySelector("#id-a"), [{ label: "base62 (0-9, A-Z, a-z)", value: 62 }, { label: "base36 (0-9, a-z)", value: 36 }, { label: "hex", value: 16 }], st.a, function (v) { st.a = v; upd(); });
    MK.bind(root, "id-l", null, function (v) { st.l = v; upd(); });
    MK.bind(root, "id-n", function (v) { return big(Math.pow(10, v)); }, function (v) { st.n = v; upd(); });
    upd();
  }

  /* ======================================================================
     News feed: fan-out on write, on read, or both
     ====================================================================== */
  function feed() {
    var U = 1e7, POSTS = 2, LOADS = 20, MAXF = 0.5 * U;
    var root = MK.mount("demo-feed",
      `<p class="demo-desc">A social network with 10 million users. Each follows some number of accounts on average, and posts ${POSTS} times a day; each opens their feed ${LOADS} times a day. Follower counts are heavily skewed: the account of popularity rank \\(k\\) has a number of followers proportional to \\(1/k^{s}\\) (capped at half of all users). <b>Fan-out on write</b> copies each new post into every follower's stored timeline; <b>fan-out on read</b> gathers posts from every followed account when a feed is opened; the <b>hybrid</b> pushes for accounts below a follower threshold and pulls for the rest. The chart shows followers by rank, on log scales, coloured by how each account's posts are delivered.</p>
       <div class="sd-row" id="fd-s"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="fd-cv"></canvas></div>
         <div class="readout"><div><span>timeline writes per second</span><b id="fd-w" class="hl"></b></div><div><span>sources merged per feed load</span><b id="fd-r"></b></div><div><span>post reads per second</span><b id="fd-pr"></b></div><div><span>largest fan-out (writes)</span><b id="fd-max"></b></div></div>
         <p class="sd-msg" id="fd-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("fd-f", "accounts followed per user (average)", 20, 1000, 10, 200)}
         ${MK.slider("fd-k", "popularity skew s", 0.6, 1.1, 0.05, 0.9, function (v) { return v.toFixed(2); })}
         ${MK.slider("fd-t", "hybrid threshold: pull above", 3, 7, 0.1, 5, function (v) { return big(Math.pow(10, v)) + " followers"; })}
         <p class="small muted" style="margin:6px 0 0">Timeline writes go to a cache or store such as Redis (one entry per follower per post). The largest fan-out is the number of timeline writes one post causes.</p>
       </div></div>`);
    if (!root) return;
    OG.renderMath(root);
    var st = { strat: "hybrid", f: 200, s: 0.9, t: 5 }, res = null;
    // Rank buckets: exact for the top 10,000 accounts, then geometric buckets.
    var bk = [];
    for (var k = 1; k <= 10000; k++) bk.push([k, 1]);
    var a = 10001; while (a <= U) { var b = Math.min(U, Math.ceil(a * 1.02)); bk.push([(a + b) / 2, b - a + 1]); a = b + 1; }
    function compute() {
      var E = U * st.f, z = 0, i;
      for (i = 0; i < bk.length; i++) z += bk[i][1] * Math.pow(bk[i][0], -st.s);
      var fol = new Float64Array(bk.length), excess = 0, under = 0;
      for (i = 0; i < bk.length; i++) { fol[i] = E * Math.pow(bk[i][0], -st.s) / z; if (fol[i] > MAXF) { excess += (fol[i] - MAXF) * bk[i][1]; fol[i] = MAXF; } else under += fol[i] * bk[i][1]; }
      for (i = 0; i < bk.length; i++) if (fol[i] < MAXF) fol[i] *= (under + excess) / under;     // redistribute what the cap removed
      var T = Math.pow(10, st.t), pushEdges = 0, pullEdges = 0, maxPush = 0, pulledAccts = 0;
      for (i = 0; i < bk.length; i++) {
        var pull = st.strat === "pull" || (st.strat === "hybrid" && fol[i] > T);
        if (pull) { pullEdges += fol[i] * bk[i][1]; pulledAccts += bk[i][1]; } else { pushEdges += fol[i] * bk[i][1]; if (fol[i] > maxPush) maxPush = fol[i]; }
      }
      var writes = POSTS * pushEdges / 86400, sources = pullEdges / U + (st.strat === "pull" ? 0 : 1), loads = U * LOADS / 86400;
      return { fol: fol, writes: writes, sources: sources, postReads: loads * sources, maxPush: maxPush, T: T, pulledAccts: pulledAccts };
    }
    var api = OG.canvas(root.querySelector("#fd-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, 0, 7, 0, 7, { l: 44, r: 12, t: 12, b: 26 });
      for (var e = 0; e <= 7; e++) {
        MK.line(ctx, P.x(e), P.y(0), P.x(e), P.y(7), pal.grid, 1); MK.line(ctx, P.x(0), P.y(e), P.x(7), P.y(e), pal.grid, 1);
        if (e % 2 === 1 || e === 0) { MK.text(ctx, "10" + "⁰¹²³⁴⁵⁶⁷"[e], P.x(e), h - 10, pal.muted, pal, e === 0 ? "left" : e === 7 ? "right" : "center", 600, 10); MK.text(ctx, "10" + "⁰¹²³⁴⁵⁶⁷"[e], P.x(0) - 6, P.y(e), pal.muted, pal, "right", 600, 10); }
      }
      MK.text(ctx, "↑ followers", P.x(0) + 8, P.y(1.3), pal.muted, pal, "left", 600, 10);
      MK.text(ctx, "account rank →", P.x(7) - 4, P.y(0) - 10, pal.muted, pal, "right", 600, 10);
      var prev = null;
      for (var i = 0; i < bk.length; i += (i < 10000 ? 7 : 1)) {
        var x = P.x(Math.log10(bk[i][0])), y = P.y(Math.log10(Math.max(1, res.fol[i])));
        var pull = st.strat === "pull" || (st.strat === "hybrid" && res.fol[i] > res.T);
        if (prev) MK.line(ctx, prev[0], prev[1], x, y, prev[2] ? pal.amber : pal.phase, 3);
        prev = [x, y, pull];
      }
      if (st.strat === "hybrid") { var ty = P.y(st.t); MK.line(ctx, P.x(0), ty, P.x(7), ty, pal.text, 1, [5, 4]); MK.text(ctx, "threshold", P.x(7) - 4, ty - 8, pal.text, pal, "right", 600, 10); }
      MK.text(ctx, "■ push", P.x(4.6), P.y(6.6), pal.phase, pal, "left", 700, 11);
      MK.text(ctx, "■ pull", P.x(5.8), P.y(6.6), pal.amber, pal, "left", 700, 11);
    }, { height: 240 });
    function upd() {
      res = compute();
      var fmt = function (v) { return v >= 1e6 ? (v / 1e6).toFixed(1) + " M" : v >= 1e3 ? (v / 1e3).toFixed(v < 1e4 ? 1 : 0) + " k" : Math.round(v).toString(); };
      root.querySelector("#fd-w").textContent = fmt(res.writes);
      root.querySelector("#fd-r").textContent = res.sources.toFixed(res.sources < 10 ? 1 : 0);
      root.querySelector("#fd-pr").textContent = fmt(res.postReads);
      root.querySelector("#fd-max").textContent = res.maxPush ? fmt(res.maxPush) : "none";
      var m = root.querySelector("#fd-msg");
      if (st.strat === "push") m.textContent = "Pure push: feeds load from one precomputed timeline, but the biggest account's single post triggers " + fmt(res.maxPush) + " timeline writes, which at 1 million writes per second takes " + (res.maxPush / 1e6).toFixed(1) + " s, while everything else waits behind it.";
      else if (st.strat === "pull") m.textContent = "Pure pull: no write amplification, but every feed load gathers and merges posts from " + res.sources.toFixed(0) + " accounts on average: " + fmt(res.postReads) + " post lookups per second, at feed-loading latency.";
      else m.textContent = "Hybrid: only the " + res.pulledAccts.toLocaleString("en-US") + " accounts above the threshold are pulled, adding " + (res.sources - 1).toFixed(1) + " sources to each feed load on average, and no single post fans out to more than " + fmt(res.maxPush) + " timelines.";
      root.querySelector("#fd-t").closest("label").style.opacity = st.strat === "hybrid" ? 1 : 0.45;
      api.redraw();
    }
    MK.chips(root.querySelector("#fd-s"), [{ label: "fan-out on write (push)", value: "push" }, { label: "fan-out on read (pull)", value: "pull" }, { label: "hybrid", value: "hybrid" }], st.strat, function (v) { st.strat = v; upd(); });
    MK.bind(root, "fd-f", null, function (v) { st.f = v; upd(); });
    MK.bind(root, "fd-k", function (v) { return v.toFixed(2); }, function (v) { st.s = v; upd(); });
    MK.bind(root, "fd-t", function (v) { return big(Math.pow(10, v)) + " followers"; }, function (v) { st.t = v; upd(); });
    upd();
  }
})();
