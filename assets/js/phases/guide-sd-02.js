/* ==========================================================================
   System Design · Chapter 2 · Scaling and Caching — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".sd-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".sd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}"
  ]);

  OG.onReady(function () { ring(); cache(); });

  // Node colours, chosen to read on both the dark and the light theme.
  var NODE_COL = ["#60a5fa", "#f59e0b", "#10b981", "#a78bfa", "#ef4444", "#06b6d4", "#eab308", "#ec4899", "#84cc16", "#f97316", "#94a3b8"];

  function hash32(str) {                 // FNV-1a, then the MurmurHash3 finalizer to spread the bits
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }

  /* ======================================================================
     Consistent-hashing ring
     ====================================================================== */
  function ring() {
    var K = 20000, keyPos = new Float64Array(K);
    for (var i = 0; i < K; i++) keyPos[i] = hash32("user:" + i);
    var root = MK.mount("demo-ring",
      `<p class="demo-desc">${K.toLocaleString("en-US")} keys are placed on a ring by their hash; each key belongs to the first node point clockwise from it. Each node owns one or more points (virtual nodes). Coloured arcs show which node owns which part of the ring; the bars count each node's keys. Press <b>Add a node</b> to see which arcs the new node takes over, and how many keys move compared with assigning keys by <code>hash mod N</code>.</p>
       <div class="sd-row"><button class="btn" type="button" id="rg-add">➕ Add a node</button></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="rg-cv"></canvas></div>
         <div class="readout"><div><span>busiest node</span><b id="rg-max" class="hl"></b></div><div><span>quietest node</span><b id="rg-min"></b></div><div><span>keys moved: ring</span><b id="rg-mv"></b></div><div><span>keys moved: hash mod N</span><b id="rg-mod"></b></div></div>
         <p class="sd-msg" id="rg-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("rg-n", "nodes", 2, 10, 1, 5)}
         ${MK.slider("rg-v", "virtual nodes per node", 1, 200, 1, 1)}
         <p class="small muted" style="margin:6px 0 0">The ideal share of keys moved when going from N to N + 1 nodes is 1/(N + 1): only the keys the new node should own. With <code>hash mod N</code>, a key stays put only if its hash gives the same remainder for both N and N + 1.</p>
       </div></div>`);
    if (!root) return;
    var st = { n: 5, v: 1, added: false }, res = null;
    function build(n, v) {
      var pts = [];
      for (var a = 0; a < n; a++) for (var j = 0; j < v; j++) pts.push({ pos: hash32("node-" + a + "#" + j), node: a });
      pts.sort(function (x, y) { return x.pos - y.pos; });
      var pos = new Float64Array(pts.length); pts.forEach(function (p, i) { pos[i] = p.pos; });
      return { pts: pts, pos: pos };
    }
    function owner(r, kp) {              // first point with position > kp, wrapping around
      var lo = 0, hi = r.pos.length;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (r.pos[mid] > kp) hi = mid; else lo = mid + 1; }
      return r.pts[lo === r.pos.length ? 0 : lo].node;
    }
    function compute() {
      var before = build(st.n, st.v), after = build(st.n + 1, st.v);
      var loadB = new Array(st.n + 1).fill(0), loadA = new Array(st.n + 1).fill(0), moved = 0, modMoved = 0;
      for (var i = 0; i < K; i++) {
        var ob = owner(before, keyPos[i]), oa = owner(after, keyPos[i]);
        loadB[ob]++; loadA[oa]++; if (ob !== oa) moved++;
        if (keyPos[i] % st.n !== keyPos[i] % (st.n + 1)) modMoved++;
      }
      return { before: before, after: after, loadB: loadB, loadA: loadA, moved: moved / K, modMoved: modMoved / K };
    }
    var api = OG.canvas(root.querySelector("#rg-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), r = st.added ? res.after : res.before, load = st.added ? res.loadA : res.loadB, nn = st.added ? st.n + 1 : st.n;
      var cx = Math.min(w * 0.27, 150), cy = h / 2, R = Math.min(cx - 24, h / 2 - 26), TAU = 2 * Math.PI, U = 4294967296;
      var ang = function (p) { return p / U * TAU - Math.PI / 2; };
      ctx.lineCap = "butt";
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.strokeStyle = pal.grid; ctx.lineWidth = 14; ctx.stroke();
      for (var i = 0; i < r.pts.length; i++) {
        var prev = r.pts[(i - 1 + r.pts.length) % r.pts.length].pos, cur = r.pts[i].pos;
        var a0 = ang(prev), a1 = ang(cur); if (r.pts.length === 1) { a0 = ang(cur); a1 = a0 + TAU; } else if (cur < prev) a1 += TAU;
        ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.strokeStyle = NODE_COL[r.pts[i].node]; ctx.lineWidth = 14; ctx.stroke();
        if (st.added && r.pts[i].node === st.n) { ctx.beginPath(); ctx.arc(cx, cy, R + 13, a0, a1); ctx.strokeStyle = NODE_COL[st.n]; ctx.lineWidth = 5; ctx.stroke(); }
      }
      if (r.pts.length <= 400) r.pts.forEach(function (p) { var a = ang(p.pos); MK.line(ctx, cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), pal.text, 1); });
      MK.text(ctx, st.added ? "after adding node " + (st.n + 1) : nn + " nodes", cx, cy - 8, pal.text, pal, "center", 700, 12);
      MK.text(ctx, r.pts.length + " points on the ring", cx, cy + 10, pal.muted, pal, "center", 600, 10.5);
      // bars
      var x0 = cx + R + 78, x1 = w - 12, top = 26, bot = h - 26, mx = Math.max.apply(null, load) * 1.1, mean = K / nn;
      var bw = (x1 - x0) / nn;
      MK.text(ctx, "keys per node", x0, 12, pal.muted, pal, "left", 600, 10.5);
      for (var b = 0; b < nn; b++) {
        var bh = (bot - top) * load[b] / mx;
        ctx.fillStyle = NODE_COL[b]; ctx.globalAlpha = 0.85; ctx.fillRect(x0 + b * bw + bw * 0.15, bot - bh, bw * 0.7, bh); ctx.globalAlpha = 1;
        MK.text(ctx, String(b + 1), x0 + b * bw + bw / 2, bot + 12, pal.muted, pal, "center", 600, 10);
      }
      var my = bot - (bot - top) * mean / mx;
      MK.line(ctx, x0, my, x1, my, pal.text, 1.2, [5, 4]);
      MK.text(ctx, "mean " + Math.round(mean).toLocaleString("en-US"), x0 - 4, my, pal.text, pal, "right", 600, 10);
    }, { height: 290 });
    function upd() {
      res = compute();
      var load = st.added ? res.loadA : res.loadB, nn = st.added ? st.n + 1 : st.n, mean = K / nn;
      var mx = Math.max.apply(null, load.slice(0, nn)), mn = Math.min.apply(null, load.slice(0, nn));
      root.querySelector("#rg-max").textContent = (mx / mean).toFixed(2) + "× mean";
      root.querySelector("#rg-min").textContent = (mn / mean).toFixed(2) + "× mean";
      root.querySelector("#rg-mv").textContent = (res.moved * 100).toFixed(1) + "%";
      root.querySelector("#rg-mod").textContent = (res.modMoved * 100).toFixed(1) + "%";
      var ideal = 100 / (st.n + 1);
      root.querySelector("#rg-msg").textContent = "Going from " + st.n + " to " + (st.n + 1) + " nodes, the ideal is to move " + ideal.toFixed(1) + "% of keys. The ring moves " + (res.moved * 100).toFixed(1) + "%: exactly the keys on the arcs the new node takes over" +
        (Math.abs(res.moved * 100 - ideal) > ideal * 0.25 ? ", which with this few points per node can be far from its fair share. " : ". ") +
        "Hash mod N moves " + (res.modMoved * 100).toFixed(1) + "%, which would empty a cache or force a full data reshuffle.";
      root.querySelector("#rg-add").textContent = st.added ? "↩ Remove it again" : "➕ Add a node";
      api.redraw();
    }
    MK.bind(root, "rg-n", null, function (v) { st.n = v; upd(); });
    MK.bind(root, "rg-v", null, function (v) { st.v = v; upd(); });
    root.querySelector("#rg-add").addEventListener("click", function () { st.added = !st.added; upd(); });
    upd();
  }

  /* ======================================================================
     Cache policy simulator
     ====================================================================== */
  function cache() {
    var M = 10000, T = 60000, WARM = 10000;
    var root = MK.mount("demo-cache",
      `<p class="demo-desc">A cache in front of a catalogue of ${M.toLocaleString("en-US")} items receives ${T.toLocaleString("en-US")} requests whose popularity follows a Zipf distribution: the item of rank \\(k\\) is requested with probability proportional to \\(1/k^s\\). Five eviction policies see the same requests; the bars show their hit ratios (after the first ${WARM.toLocaleString("en-US")} requests, which warm the cache up). The dashed line is the hit ratio of a cache that always holds the currently most popular items.</p>
       <div class="sd-row" id="ch-w"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="ch-cv"></canvas></div>
         <div class="readout"><div><span>best hit ratio (green bar)</span><b id="ch-best" class="hl"></b></div><div><span>LRU hit ratio</span><b id="ch-lru"></b></div><div><span>ideal (most popular items)</span><b id="ch-opt"></b></div><div><span>DB reads per 1,000: LRU / best</span><b id="ch-db"></b></div></div>
         <p class="sd-msg" id="ch-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("ch-s", "popularity skew s", 0.5, 1.2, 0.05, 0.8, function (v) { return v.toFixed(2); })}
         ${MK.slider("ch-c", "cache size (share of catalogue)", 0.5, 20, 0.5, 5, function (v) { return v + "%"; })}
         <p class="small muted" style="margin:6px 0 0"><b>One-off scans:</b> 30% of requests are for items that are never requested again, such as a crawler or a batch export. <b>Popularity shift:</b> halfway through, a different set of items becomes popular, as when the news moves on.</p>
       </div></div>`);
    if (!root) return;
    OG.renderMath(root);
    var st = { s: 0.8, c: 5, w: "steady" }, res = null;
    var r0 = MK.rng(3), U1 = new Float64Array(T), U2 = new Float64Array(T);
    for (var i = 0; i < T; i++) { U1[i] = r0(); U2[i] = r0(); }
    function trace() {
      var cdf = new Float64Array(M), z = 0;
      for (var k = 0; k < M; k++) { z += 1 / Math.pow(k + 1, st.s); cdf[k] = z; }
      for (k = 0; k < M; k++) cdf[k] /= z;
      var tr = new Int32Array(T), uniq = M;
      for (var t = 0; t < T; t++) {
        if (st.w === "scan" && U2[t] < 0.3) { tr[t] = uniq++; continue; }
        var lo = 0, hi = M - 1, u = U1[t]; while (lo < hi) { var mid = (lo + hi) >> 1; if (cdf[mid] < u) lo = mid + 1; else hi = mid; }
        tr[t] = st.w === "shift" && t >= T / 2 ? (lo + M / 2) % M : lo;   // after the shift, popular ranks map to different items
      }
      var C = Math.max(1, Math.round(M * st.c / 100)), ideal = cdf[C - 1] * (st.w === "scan" ? 0.7 : 1);
      return { tr: tr, C: C, ideal: ideal };
    }
    function simLRU(tr, C) { var m = new Map(), hit = 0; for (var t = 0; t < T; t++) { var k = tr[t]; if (m.has(k)) { m.delete(k); m.set(k, 1); if (t >= WARM) hit++; } else { if (m.size >= C) m.delete(m.keys().next().value); m.set(k, 1); } } return hit / (T - WARM); }
    function simFIFO(tr, C) { var m = new Set(), hit = 0; for (var t = 0; t < T; t++) { var k = tr[t]; if (m.has(k)) { if (t >= WARM) hit++; } else { if (m.size >= C) m.delete(m.values().next().value); m.add(k); } } return hit / (T - WARM); }
    function simRandom(tr, C) {
      var arr = [], idx = new Map(), hit = 0, r = MK.rng(11);
      for (var t = 0; t < T; t++) { var k = tr[t]; if (idx.has(k)) { if (t >= WARM) hit++; continue; }
        if (arr.length >= C) { var j = Math.floor(r() * arr.length), victim = arr[j]; idx.delete(victim); arr[j] = k; idx.set(k, j); } else { idx.set(k, arr.length); arr.push(k); } }
      return hit / (T - WARM);
    }
    function simLFU(tr, C) {           // O(1) LFU: buckets of keys by count; ties evict the oldest in the bucket
      var cnt = new Map(), buckets = new Map(), minF = 0, hit = 0;
      function bucket(f) { var b = buckets.get(f); if (!b) { b = new Set(); buckets.set(f, b); } return b; }
      for (var t = 0; t < T; t++) {
        var k = tr[t], f = cnt.get(k);
        if (f !== undefined) { if (t >= WARM) hit++; var b = buckets.get(f); b.delete(k); if (!b.size && minF === f) minF = f + 1; cnt.set(k, f + 1); bucket(f + 1).add(k); continue; }
        if (cnt.size >= C) { var mb = buckets.get(minF); var v = mb.values().next().value; mb.delete(v); cnt.delete(v); }
        cnt.set(k, 1); bucket(1).add(k); minF = 1;
      }
      return hit / (T - WARM);
    }
    function simAdmit(tr, C) {         // LRU with frequency-based admission, the idea behind TinyLFU
      var m = new Map(), freq = new Map(), hit = 0, seen = 0, RESET = 10 * C;
      for (var t = 0; t < T; t++) {
        var k = tr[t]; freq.set(k, (freq.get(k) || 0) + 1);
        if (++seen >= RESET) { seen = 0; freq.forEach(function (v, key) { if (v > 1) freq.set(key, v >> 1); else freq.delete(key); }); }
        if (m.has(k)) { m.delete(k); m.set(k, 1); if (t >= WARM) hit++; continue; }
        if (m.size < C) { m.set(k, 1); continue; }
        var victim = m.keys().next().value;
        if ((freq.get(k) || 0) > (freq.get(victim) || 0)) { m.delete(victim); m.set(k, 1); }
      }
      return hit / (T - WARM);
    }
    var NAMES = ["FIFO", "Random", "LRU", "LFU", "LRU + admission"];
    function compute() {
      var tr0 = trace();
      return { names: NAMES, hits: [simFIFO(tr0.tr, tr0.C), simRandom(tr0.tr, tr0.C), simLRU(tr0.tr, tr0.C), simLFU(tr0.tr, tr0.C), simAdmit(tr0.tr, tr0.C)], ideal: tr0.ideal, C: tr0.C };
    }
    var api = OG.canvas(root.querySelector("#ch-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 118, R = 54, top = 14, rowH = (h - top - 26) / NAMES.length;
      var X = function (v) { return L + v * (w - L - R); };
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { MK.line(ctx, X(v), top - 4, X(v), h - 22, pal.grid, 1); MK.text(ctx, Math.round(v * 100) + "%", X(v), h - 10, pal.muted, pal, "center", 600, 9.5); });
      var best = Math.max.apply(null, res.hits);
      res.hits.forEach(function (v, i) {
        var y = top + i * rowH + rowH * 0.18, bh = rowH * 0.64;
        ctx.fillStyle = v === best ? pal.green : pal.phaseA(0.75); ctx.fillRect(X(0), y, X(v) - X(0), bh);
        MK.text(ctx, res.names[i], L - 8, y + bh / 2, pal.text, pal, "right", 600, 11);
        MK.text(ctx, (v * 100).toFixed(1) + "%", X(v) + 6, y + bh / 2, pal.text, pal, "left", 700, 10.5);
      });
      MK.line(ctx, X(res.ideal), top - 6, X(res.ideal), h - 22, pal.amber, 1.6, [5, 4]);
      MK.text(ctx, "ideal " + (res.ideal * 100).toFixed(0) + "%", Math.min(X(res.ideal) + 4, w - 4), top - 2, pal.amber, pal, X(res.ideal) + 60 > w ? "right" : "left", 700, 10);
    }, { height: 250 });
    function upd() {
      res = compute(); root.dataset.hits = res.hits.map(function (v) { return (v * 100).toFixed(1); }).join(",");
      var bi = 0; res.hits.forEach(function (v, i) { if (v > res.hits[bi]) bi = i; });
      var lru = res.hits[2];
      root.querySelector("#ch-best").textContent = (res.hits[bi] * 100).toFixed(1) + "%";
      root.querySelector("#ch-lru").textContent = (lru * 100).toFixed(1) + "%";
      root.querySelector("#ch-opt").textContent = (res.ideal * 100).toFixed(1) + "%";
      root.querySelector("#ch-db").textContent = Math.round((1 - lru) * 1000) + " / " + Math.round((1 - res.hits[bi]) * 1000);
      var m = st.w === "scan" ? "One-off requests can never hit, so the ceiling drops to 70% of the steady case. LRU lets each one push a useful item out; the admission filter and LFU refuse them, because an item seen once loses to one seen often."
        : st.w === "shift" ? "After the shift, LFU keeps the old favourites, whose large counts never decay, and its hit ratio suffers. LRU forgets quickly and recovers; the admission policy halves its counts periodically, so it adapts too."
        : "With a steady Zipf workload, frequency-aware policies come closest to the ideal, and FIFO and Random trail LRU. A " + st.c + "% cache serves " + (res.ideal * 100).toFixed(0) + "% of requests at best: the skew is what makes small caches work.";
      root.querySelector("#ch-msg").textContent = m;
      api.redraw();
    }
    MK.chips(root.querySelector("#ch-w"), [{ label: "steady popularity", value: "steady" }, { label: "plus one-off scans", value: "scan" }, { label: "popularity shift", value: "shift" }], st.w, function (v) { st.w = v; upd(); });
    MK.bind(root, "ch-s", function (v) { return v.toFixed(2); }, function (v) { st.s = v; upd(); });
    MK.bind(root, "ch-c", function (v) { return v + "%"; }, function (v) { st.c = v; upd(); });
    upd();
  }
})();
