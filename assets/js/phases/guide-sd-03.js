/* ==========================================================================
   System Design · Chapter 3 · Storing Data at Scale — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".sd-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".sd-msg.bad{color:var(--red)}",
    ".sd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}"
  ]);

  OG.onReady(function () { quorum(); shards(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }
  function choose(n, k) { if (k < 0 || k > n) return 0; var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }

  /* ======================================================================
     Replication lag and quorums
     ====================================================================== */
  function quorum() {
    var root = MK.mount("demo-quorum",
      `<p class="demo-desc">A value is stored on N replicas. A write is acknowledged once W replicas have applied it; the other replicas apply it after a replication lag (exponentially distributed, with the mean you choose). A read asks R replicas, chosen at random, and returns the newest value among their answers. The chart shows the probability that a read issued some time after the write's acknowledgement returns the old value. Response times of individual replicas are about 1 ms, with a long tail, so waiting for more replicas costs latency.</p>
       <div class="sd-row" id="qr-preset"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="qr-cv"></canvas></div>
         <div class="readout"><div><span>stale reads right after the write</span><b id="qr-s0" class="hl"></b></div><div><span>stale reads one mean lag later</span><b id="qr-s1"></b></div><div><span>p99: write / read</span><b id="qr-lat"></b></div><div><span>replicas that may be down: writes / reads</span><b id="qr-ft"></b></div></div>
         <p class="sd-msg" id="qr-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("qr-n", "replicas N", 1, 7, 1, 3)}
         ${MK.slider("qr-w", "write quorum W", 1, 7, 1, 1)}
         ${MK.slider("qr-r", "read quorum R", 1, 7, 1, 1)}
         ${MK.slider("qr-lag", "mean replication lag", 1, 1000, 1, 100, function (v) { return v + " ms"; })}
       </div></div>`);
    if (!root) return;
    var st = { n: 3, w: 1, r: 1, lag: 100 }, res = null;
    // Replica response times: 1 ms median, log-normal, fixed samples so the numbers do not flicker.
    var S = 4000, rr = MK.rng(5), samp = [];
    for (var i = 0; i < S; i++) { var row = []; for (var j = 0; j < 7; j++) row.push(Math.exp(0.6 * MK.randn(rr))); samp.push(row); }
    function kthP99(n, k) { var v = samp.map(function (row) { return row.slice(0, n).sort(function (a, b) { return a - b; })[k - 1]; }).sort(function (a, b) { return a - b; }); return v[Math.floor(0.99 * S)]; }
    function stale(t) {     // P(no replica among the R read has the write), t ms after the ack
      var n = st.n, w = st.w, r = st.r, f = 1 - Math.exp(-t / st.lag), p = 0;
      for (var extra = 0; extra <= n - w; extra++) {
        var k = w + extra, pk = choose(n - w, extra) * Math.pow(f, extra) * Math.pow(1 - f, n - w - extra);
        p += pk * choose(n - k, r) / choose(n, r);
      }
      return p;
    }
    function compute() { return { s0: stale(0), s1: stale(st.lag), wl: kthP99(st.n, st.w), rl: kthP99(st.n, st.r) }; }
    var api = OG.canvas(root.querySelector("#qr-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), T = 4 * st.lag, P = mp(w, h, 0, T, 0, 1, { l: 44, r: 14, t: 14, b: 26 });
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { MK.line(ctx, P.x(0), P.y(q), P.x(T), P.y(q), pal.grid, 1); MK.text(ctx, Math.round(q * 100) + "%", P.x(0) - 6, P.y(q), pal.muted, pal, "right", 600, 9.5); });
      for (var k = 0; k <= 4; k++) MK.text(ctx, Math.round(k * st.lag) + " ms", P.x(k * st.lag), h - 10, pal.muted, pal, k === 0 ? "left" : k === 4 ? "right" : "center", 600, 9.5);
      ctx.beginPath(); for (var i = 0; i <= 200; i++) { var t = T * i / 200, y = P.y(stale(t)); i ? ctx.lineTo(P.x(t), y) : ctx.moveTo(P.x(t), y); }
      ctx.strokeStyle = st.r + st.w > st.n ? pal.green : pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      MK.text(ctx, "P(read returns the old value)", P.x(T) - 4, P.y(1) + 10, pal.muted, pal, "right", 600, 10);
      MK.text(ctx, "time since the write was acknowledged →", P.x(T / 2), P.y(0) - 10, pal.muted, pal, "center", 600, 10);
    }, { height: 230 });
    var wB, rB;
    function upd() {
      if (st.w > st.n) { st.w = st.n; wB.set(st.n); }
      if (st.r > st.n) { st.r = st.n; rB.set(st.n); }
      res = compute();
      var pct = function (p) { return p < 0.0005 && p > 0 ? "<0.1%" : (p * 100).toFixed(1) + "%"; };
      root.querySelector("#qr-s0").textContent = pct(res.s0);
      root.querySelector("#qr-s1").textContent = pct(res.s1);
      root.querySelector("#qr-lat").textContent = res.wl.toFixed(1) + " / " + res.rl.toFixed(1) + " ms";
      root.querySelector("#qr-ft").textContent = (st.n - st.w) + " / " + (st.n - st.r);
      var m = root.querySelector("#qr-msg"), over = st.r + st.w > st.n;
      m.classList.toggle("bad", !over && res.s0 > 0.2);
      m.textContent = over ? "R + W = " + (st.r + st.w) + " > N = " + st.n + ": every read set overlaps every write set, so a read always reaches at least one replica with the acknowledged write. The price: writes wait for " + st.w + " and reads for " + st.r + " of " + st.n + " replicas."
        : "R + W = " + (st.r + st.w) + " ≤ N = " + st.n + ": a read can miss every replica that has the write. Right after the acknowledgement, " + pct(res.s0) + " of reads return the old value; the risk fades as replication catches up, but there is no bound on it.";
      api.redraw();
    }
    wB = MK.bind(root, "qr-w", null, function (v) { st.w = v; upd(); });
    rB = MK.bind(root, "qr-r", null, function (v) { st.r = v; upd(); });
    var nB = MK.bind(root, "qr-n", null, function (v) { st.n = v; upd(); });
    var lB = MK.bind(root, "qr-lag", function (v) { return v + " ms"; }, function (v) { st.lag = v; upd(); });
    MK.chips(root.querySelector("#qr-preset"), [
      { label: "async replication, read any replica (N=3, W=1, R=1)", value: "a" },
      { label: "Dynamo-style quorum (N=3, W=2, R=2)", value: "b" },
      { label: "fast writes (N=3, W=1, R=3)", value: "c" }], "a", function (v) {
      var c = { a: [3, 1, 1], b: [3, 2, 2], c: [3, 1, 3] }[v];
      st.n = c[0]; st.w = c[1]; st.r = c[2]; nB.set(c[0]); wB.set(c[1]); rB.set(c[2]); upd();
    });
    void lB;
    upd();
  }

  /* ======================================================================
     Shards and hot keys
     ====================================================================== */
  function shards() {
    var K = 100000;
    function hash32(x) { x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0; }
    var perm = new Int32Array(K), pr = MK.rng(9);
    for (var i = 0; i < K; i++) perm[i] = i;
    for (i = K - 1; i > 0; i--) { var j = Math.floor(pr() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    var root = MK.mount("demo-shards",
      `<p class="demo-desc">${K.toLocaleString("en-US")} keys are spread over shards either by <b>hash</b> of the key or by <b>range</b> (each shard owns a contiguous slice of the key space). Choose a workload: uniform traffic, Zipf-skewed traffic in which a few keys (a celebrity's account, a viral post) get much of the load, or writes with time-ordered keys, where new keys are always the largest. The bars show each shard's share of the requests, computed exactly from the workload's probabilities.</p>
       <div class="sd-row" id="sh-wl"></div><div class="sd-row" id="sh-pt"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="sh-cv"></canvas></div>
         <div class="readout"><div><span>busiest shard</span><b id="sh-max" class="hl"></b></div><div><span>hottest single key's share</span><b id="sh-key"></b></div><div><span>shards a 1% range scan touches</span><b id="sh-scan"></b></div></div>
         <p class="sd-msg" id="sh-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("sh-n", "shards", 2, 32, 1, 8)}
         ${MK.slider("sh-salt", "copies per key (salting)", 1, 16, 1, 1)}
         <p class="small muted" style="margin:6px 0 0"><b>Salting</b> spreads each key's requests over several copies, stored under <code>key#1</code> … <code>key#c</code>, which land on different shards. Reads can use any copy; writes must update all of them (or reads must gather all of them, for counters).</p>
       </div></div>`);
    if (!root) return;
    var st = { wl: "zipf", pt: "hash", n: 8, salt: 1 }, res = null;
    var zipfP = new Float64Array(K), z = 0;
    for (i = 0; i < K; i++) { zipfP[i] = 1 / (i + 1); z += zipfP[i]; }
    for (i = 0; i < K; i++) zipfP[i] /= z;
    function compute() {
      var load = new Float64Array(st.n), hot = 0, n = st.n, slice = K / n;
      for (var r = 0; r < K; r++) {
        var key, p;
        if (st.wl === "uniform") { key = r; p = 1 / K; }
        else if (st.wl === "zipf") { key = perm[r]; p = zipfP[r]; }
        else { if (r >= 1000) break; key = K - 1 - r; p = 1 / 1000; }          // writes go to the newest 1% of keys
        if (p > hot) hot = p;
        var c = st.salt;
        for (var s = 0; s < c; s++) {
          var shard = st.pt === "hash" ? hash32(key * 16 + s + 1) % n : Math.min(n - 1, Math.floor(((key + s * (K / c)) % K) / slice));
          load[shard] += p / c;
        }
      }
      var cs = Math.ceil(0.01 * K / slice), scan = st.pt === "hash" ? String(n) : cs >= n ? String(n) : cs + "–" + (cs + 1);
      return { load: load, hot: hot, scan: scan };
    }
    var api = OG.canvas(root.querySelector("#sh-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), n = st.n, mx = Math.max(Math.max.apply(null, res.load), 2 / n) * 1.12;
      var P = mp(w, h, 0, n, 0, mx, { l: 44, r: 10, t: 14, b: 24 }), mean = 1 / n, bw = (P.x(1) - P.x(0));
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { var v = mx * q; MK.line(ctx, P.x(0), P.y(v), P.x(n), P.y(v), pal.grid, 1); MK.text(ctx, (v * 100).toFixed(v * 100 < 10 ? 1 : 0) + "%", P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 9.5); });
      for (var b = 0; b < n; b++) {
        var v = res.load[b], hot = v > 1.5 * mean;
        ctx.fillStyle = hot ? pal.red : pal.phaseA(0.8); ctx.fillRect(P.x(b) + bw * 0.12, P.y(v), bw * 0.76, P.y(0) - P.y(v));
        if (n <= 16 || b % 2 === 0) MK.text(ctx, String(b + 1), P.x(b + 0.5), h - 10, pal.muted, pal, "center", 600, 9.5);
      }
      MK.line(ctx, P.x(0), P.y(mean), P.x(n), P.y(mean), pal.text, 1.2, [5, 4]);
      MK.text(ctx, "even share", P.x(n) - 4, P.y(mean) - 8, pal.text, pal, "right", 600, 10);
    }, { height: 230 });
    function upd() {
      res = compute();
      var mx = Math.max.apply(null, res.load), ratio = mx * st.n;
      root.querySelector("#sh-max").textContent = (mx * 100).toFixed(1) + "% (" + ratio.toFixed(1) + "× even)";
      root.querySelector("#sh-key").textContent = (res.hot * 100).toFixed(st.wl === "uniform" ? 3 : 1) + "%";
      root.querySelector("#sh-scan").textContent = res.scan + " of " + st.n;
      var m = root.querySelector("#sh-msg"), msg;
      if (st.wl === "time") msg = st.pt === "range" ? "Every new key is larger than the last, so range partitioning sends all writes to the last shard, which must also split again and again. This is the classic hot-tail problem of auto-increment ids and timestamps as keys." : "Hashing spreads time-ordered writes evenly, at the cost of range scans: reading \"the last hour\" now has to ask every shard.";
      else if (st.wl === "zipf") msg = st.salt > 1 ? "With " + st.salt + " copies per key, the hottest key's " + (res.hot * 100).toFixed(1) + "% is split over up to " + st.salt + " shards, and the busiest shard falls to " + ratio.toFixed(1) + "× an even share." : "The hottest key alone receives " + (res.hot * 100).toFixed(1) + "% of all requests and cannot be split by any partitioning scheme: its shard carries " + ratio.toFixed(1) + "× an even share. More shards make this worse, not better, because the even share shrinks while the hot key does not.";
      else msg = "Uniform traffic is the easy case: both schemes are even, and the only difference is that range partitioning keeps neighbouring keys together for scans.";
      m.textContent = msg; m.classList.toggle("bad", ratio > 2);
      api.redraw();
    }
    MK.chips(root.querySelector("#sh-wl"), [{ label: "uniform keys", value: "uniform" }, { label: "Zipf-skewed keys", value: "zipf" }, { label: "time-ordered writes", value: "time" }], st.wl, function (v) { st.wl = v; upd(); });
    MK.chips(root.querySelector("#sh-pt"), [{ label: "hash partitioning", value: "hash" }, { label: "range partitioning", value: "range" }], st.pt, function (v) { st.pt = v; upd(); });
    MK.bind(root, "sh-n", null, function (v) { st.n = v; upd(); });
    MK.bind(root, "sh-salt", null, function (v) { st.salt = v; upd(); });
    upd();
  }
})();
