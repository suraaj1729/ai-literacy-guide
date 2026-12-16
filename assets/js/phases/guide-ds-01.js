/* ==========================================================================
   Distributed Systems & Kafka · Chapter 1 · Failure, Time and Consistency — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ds-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ds-msg.bad{color:var(--red)}",
    ".ds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}"
  ]);

  OG.onReady(function () { detector(); clocks(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }

  /* ======================================================================
     Failure detection: heartbeats, timeouts and pauses
     ====================================================================== */
  function detector() {
    var I = 100, HOUR = 3600e3, MED = 5;           // heartbeat interval and median network delay, ms
    var root = MK.mount("demo-detector",
      `<p class="demo-desc">A node sends a heartbeat every ${I} ms; the monitor suspects it has crashed if no heartbeat arrives within the <b>timeout</b>. Heartbeats are delayed by the network (median ${MED} ms, with a lognormal spread) and held back entirely while the sender is stopped by a <b>pause</b>, such as a garbage-collection pause. The simulation runs one hour of a perfectly healthy node, counts the false suspicions, and computes how long a real crash would take to detect. The curve shows the trade-off for every timeout; the dot is yours.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="fd-cv"></canvas></div>
         <div class="readout"><div><span>false suspicions per hour</span><b id="fd-fp" class="hl"></b></div><div><span>mean time to detect a crash</span><b id="fd-det"></b></div><div><span>longest gap in the hour</span><b id="fd-max"></b></div><div><span>99.9th percentile gap</span><b id="fd-p999"></b></div></div>
         <p class="ds-msg" id="fd-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("fd-t", "timeout (ms)", 150, 5000, 10, 500)}
         ${MK.slider("fd-s", "network jitter σ", 0.1, 1.5, 0.05, 0.5, function (v) { return v.toFixed(2); })}
         ${MK.slider("fd-r", "pauses per minute", 0, 6, 0.5, 1, function (v) { return v.toFixed(1); })}
         ${MK.slider("fd-m", "mean pause (ms)", 50, 2000, 50, 400)}
         <p class="small muted" style="margin:6px 0 0">Pause lengths are exponential with the chosen mean, so most are short and a few are long. Delay is ${MED} ms × e<sup>σZ</sup> with Z standard normal.</p>
       </div></div>`);
    if (!root) return;
    var st = { T: 500, s: 0.5, r: 1, m: 400 }, res = null;
    // Fixed random streams, so moving one slider does not reshuffle the others.
    var N = HOUR / I, zs = new Float64Array(N), r1 = MK.rng(11);
    for (var i = 0; i < N; i++) zs[i] = MK.randn(r1);
    var pu = [], r2 = MK.rng(23); for (i = 0; i < 400; i++) pu.push([r2(), r2()]);
    function simulate() {
      // Pauses: Poisson arrivals at rate r per minute, exponential lengths.
      var pauses = [], t = 0, k = 0, rate = st.r / 60000;
      if (rate > 0) while (k < pu.length) { t += -Math.log(1 - pu[k][0]) / rate; if (t > HOUR) break; var d = -Math.log(1 - pu[k][1]) * st.m; pauses.push([t, t + d]); t += d; k++; }
      var arr = new Float64Array(N), pi = 0, sumD = 0;
      for (i = 0; i < N; i++) {
        var s = i * I;
        while (pi < pauses.length && pauses[pi][1] < s) pi++;
        if (pi < pauses.length && s >= pauses[pi][0]) s = pauses[pi][1];     // held until the pause ends
        var dl = MED * Math.exp(st.s * zs[i]); sumD += dl;
        arr[i] = s + dl;
      }
      Array.prototype.sort.call(arr, function (a, b) { return a - b; });
      var gaps = new Float64Array(N - 1);
      for (i = 1; i < N; i++) gaps[i - 1] = arr[i] - arr[i - 1];
      Array.prototype.sort.call(gaps, function (a, b) { return a - b; });
      return { gaps: gaps, meanD: sumD / N, pauses: pauses.length };
    }
    function over(T) {             // gaps longer than T, by binary search on the sorted gaps
      var g = res.gaps, lo = 0, hi = g.length;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (g[mid] > T) hi = mid; else lo = mid + 1; }
      return g.length - lo;
    }
    function detect(T) { return T + res.meanD - I / 2; }
    function fmtMs(v) { return v >= 1000 ? (v / 1000).toFixed(2) + " s" : Math.round(v) + " ms"; }
    var api = OG.canvas(root.querySelector("#fd-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, Math.log10(100), Math.log10(6000), -1, 4, { l: 46, r: 14, t: 14, b: 30 });
      [100, 300, 1000, 3000].forEach(function (v) { var x = P.x(Math.log10(v)); MK.line(ctx, x, P.y(-1), x, P.y(4), pal.grid, 1); MK.text(ctx, fmtMs(v), x, h - 12, pal.muted, pal, "center", 600, 10); });
      for (var e = -1; e <= 4; e++) { MK.line(ctx, P.x(2), P.y(e), P.x(Math.log10(6000)), P.y(e), pal.grid, 1); MK.text(ctx, e === -1 ? "0" : e === 0 ? "1" : "10" + "¹²³⁴"[e - 1], P.x(2) - 6, P.y(e), pal.muted, pal, "right", 600, 10); }
      MK.text(ctx, "false suspicions per hour", P.x(2) + 6, P.y(4) + 8, pal.muted, pal, "left", 600, 10);
      MK.text(ctx, "mean time to detect a crash →", P.x(Math.log10(6000)) - 4, P.y(-1) - 10, pal.muted, pal, "right", 600, 10);
      ctx.beginPath();
      for (var i = 0; i <= 240; i++) {
        var T = 110 * Math.pow(5000 / 110, i / 240), fp = over(T), x = P.x(Math.log10(detect(T))), y = P.y(fp > 0 ? Math.log10(fp) : -1);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.4; ctx.stroke();
      var fp0 = over(st.T);
      MK.dot(ctx, P.x(Math.log10(detect(st.T))), P.y(fp0 > 0 ? Math.log10(fp0) : -1), 6, pal.red);
    }, { height: 240 });
    function upd() {
      res = simulate();
      var fp = over(st.T), g = res.gaps;
      root.querySelector("#fd-fp").textContent = fp.toLocaleString("en-US");
      root.querySelector("#fd-det").textContent = fmtMs(detect(st.T));
      root.querySelector("#fd-max").textContent = fmtMs(g[g.length - 1]);
      root.querySelector("#fd-p999").textContent = fmtMs(g[Math.floor(0.999 * (g.length - 1))]);
      var m = root.querySelector("#fd-msg");
      m.classList.toggle("bad", fp >= 10);
      m.textContent = fp === 0
        ? "No false suspicions in this hour: the timeout is longer than every gap, including the " + res.pauses + " pauses. The price is detection time: a real crash goes unnoticed for " + fmtMs(detect(st.T)) + " on average."
        : "A healthy node is declared dead " + fp.toLocaleString("en-US") + " times an hour. Each false suspicion can trigger a failover, a rebalance or a reconnection storm; a longer timeout trades these for slower detection of real crashes.";
      api.redraw();
    }
    MK.bind(root, "fd-t", null, function (v) { st.T = v; upd(); });
    MK.bind(root, "fd-s", function (v) { return v.toFixed(2); }, function (v) { st.s = v; upd(); });
    MK.bind(root, "fd-r", function (v) { return v.toFixed(1); }, function (v) { st.r = v; upd(); });
    MK.bind(root, "fd-m", null, function (v) { st.m = v; upd(); });
    upd();
  }

  /* ======================================================================
     Happens-before: Lamport clocks, vector clocks and physical clocks
     ====================================================================== */
  function clocks() {
    var root = MK.mount("demo-clocks",
      `<p class="demo-desc">Three processes exchange messages. Every event gets a <b>Lamport timestamp</b>, a <b>vector clock</b> and a <b>physical timestamp</b> from its process's own clock. Pick an event: its causal past (events that happened before it) and its causal future are coloured, and everything else is <b>concurrent</b> with it. Then skew P3's clock and watch physical timestamps put some receipts before their sends.</p>
       <div class="ds-row" id="hb-sc"></div>
       <div class="ds-row" id="hb-show"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="hb-cv"></canvas></div>
         <div class="readout"><div><span>selected event</span><b id="hb-ev" class="hl"></b></div><div><span>Lamport · vector</span><b id="hb-st"></b></div><div><span>before · after · concurrent</span><b id="hb-rel"></b></div><div><span>receipts "before" their send</span><b id="hb-an"></b></div></div>
         <p class="ds-msg" id="hb-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("hb-e", "selected event", 1, 20, 1, 6)}
         ${MK.slider("hb-k", "P3 clock offset (ms)", -40, 40, 1, 0, function (v) { return (v > 0 ? "+" : "") + v + " ms"; })}
         <p class="small muted" style="margin:6px 0 0">You can also click an event on the chart. Message delays are 8–25 ms, so an offset larger than a message's delay makes it appear to arrive before it was sent.</p>
       </div></div>`);
    if (!root) return;
    var st = { seed: 1, show: "vector", sel: 6, k: 0 }, ev = [], msgs = [], hit = [];
    function build() {
      var r = MK.rng(st.seed * 977 + 5), t = 0, pend = [], id = 0;
      ev = []; msgs = [];
      function add(e) { e.n = ev.length; ev.push(e); return e; }
      for (var step = 0; step < 9; step++) {
        t += 4 + Math.floor(r() * 6);
        pend.sort(function (a, b) { return a.at - b.at; });
        while (pend.length && pend[0].at <= t) { var m = pend.shift(); m.recv = add({ p: m.to, t: m.at, type: "recv", m: m }); }
        var p = Math.floor(r() * 3);
        if (r() < 0.3) add({ p: p, t: t, type: "local" });
        else {
          var q = (p + 1 + Math.floor(r() * 2)) % 3, mm = { from: p, to: q, at: t + 8 + Math.floor(r() * 18), id: id++ };
          mm.send = add({ p: p, t: t, type: "send", m: mm }); msgs.push(mm); pend.push(mm);
        }
      }
      pend.sort(function (a, b) { return a.at - b.at; });
      pend.forEach(function (m) { m.recv = add({ p: m.to, t: m.at, type: "recv", m: m }); });
      // Same-process events at the same instant: nudge later ones by 1 ms.
      ev.sort(function (a, b) { return a.t - b.t || a.n - b.n; });
      var last = [-1, -1, -1];
      ev.forEach(function (e) { if (e.t <= last[e.p]) e.t = last[e.p] + 1; last[e.p] = e.t; });
      ev.sort(function (a, b) { return a.t - b.t || a.n - b.n; });
      // Clocks, processed in true time order (a receipt always follows its send).
      var L = [0, 0, 0], V = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      ev.forEach(function (e, i) {
        e.n = i; e.name = String.fromCharCode(97 + i);
        var v = V[e.p];
        if (e.type === "recv") { L[e.p] = Math.max(L[e.p], e.m.L); for (var j = 0; j < 3; j++) v[j] = Math.max(v[j], e.m.V[j]); }
        L[e.p]++; v[e.p]++;
        e.L = L[e.p]; e.V = v.slice();
        if (e.type === "send") { e.m.L = e.L; e.m.V = e.V.slice(); }
      });
      var sl = root.querySelector("#hb-e"); sl.max = ev.length;
      if (st.sel > ev.length) st.sel = ev.length;
    }
    function leq(a, b) { return a[0] <= b[0] && a[1] <= b[1] && a[2] <= b[2]; }
    function rel(a, b) { if (a === b) return "self"; if (leq(a.V, b.V)) return "before"; if (leq(b.V, a.V)) return "after"; return "conc"; }
    function phys(e) { return e.t + (e.p === 2 ? st.k : 0); }
    var api = OG.canvas(root.querySelector("#hb-cv"), function (ctx, w, h) {
      if (!ev.length) return;
      var pal = OG.palette(), tmax = ev.length - 0.5;
      var P = mp(w, h, -0.5, tmax, 0, 2, { l: 40, r: 16, t: 30, b: 50 });
      var X = function (e) { return P.x(e.n); }, kth = [0, 0, 0], above = [];
      ev.forEach(function (e) { above[e.n] = kth[e.p]++ % 2 === 0; });
      var lane = function (p) { return P.y(2 - p); };
      for (var p = 0; p < 3; p++) { MK.line(ctx, P.x(-0.5), lane(p), P.x(tmax), lane(p), pal.grid, 2); MK.text(ctx, "P" + (p + 1), 8, lane(p), pal.text, pal, "left", 700, 12); }
      MK.text(ctx, "events in real-time order →", P.x(tmax), h - 10, pal.muted, pal, "right", 600, 10);
      var sel = ev[st.sel - 1];
      msgs.forEach(function (m) {
        var bad = phys(m.recv) < phys(m.send);
        var x1 = X(m.send), y1 = lane(m.from), x2 = X(m.recv), y2 = lane(m.to);
        MK.line(ctx, x1, y1, x2, y2, bad ? pal.red : pal.muted, bad ? 2.2 : 1.3);
        var a = Math.atan2(y2 - y1, x2 - x1), hx = x2 - 9 * Math.cos(a), hy = y2 - 9 * Math.sin(a);
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - 7 * Math.cos(a - 0.45), hy - 7 * Math.sin(a - 0.45)); ctx.lineTo(hx - 7 * Math.cos(a + 0.45), hy - 7 * Math.sin(a + 0.45)); ctx.closePath();
        ctx.fillStyle = bad ? pal.red : pal.muted; ctx.fill();
      });
      hit = [];
      ev.forEach(function (e) {
        var x = X(e), y = lane(e.p), r = rel(e, sel);
        var c = r === "self" ? pal.gold : r === "before" ? pal.cyan : r === "after" ? pal.violet : pal.muted;
        MK.dot(ctx, x, y, r === "self" ? 8 : 6, c, r === "self" ? pal.text : null);
        hit.push([x, y, e.n]);
        var lab = st.show === "lamport" ? String(e.L) : st.show === "vector" ? "[" + e.V.join(",") + "]" : String(phys(e));
        var up = above[e.n];
        MK.text(ctx, e.name, x, y + (up ? 15 : -15), c, pal, "center", 700, 11);
        MK.text(ctx, lab, x, y + (up ? -16 : 17), r === "conc" ? pal.muted : pal.text, pal, "center", 600, 9.5);
      });
      MK.text(ctx, "● before", 10, h - 10, pal.cyan, pal, "left", 700, 11);
      MK.text(ctx, "● after", 86, h - 10, pal.violet, pal, "left", 700, 11);
      MK.text(ctx, "● concurrent", 152, h - 10, pal.muted, pal, "left", 700, 11);
    }, { height: 290 });
    root.querySelector("#hb-cv").addEventListener("click", function (evt) {
      var rc = evt.target.getBoundingClientRect(), x = evt.clientX - rc.left, y = evt.clientY - rc.top, best = null, bd = 400;
      hit.forEach(function (hh) { var d = (hh[0] - x) * (hh[0] - x) + (hh[1] - y) * (hh[1] - y); if (d < bd) { bd = d; best = hh[2]; } });
      if (best !== null) { selApi.set(best + 1); st.sel = best + 1; upd(); }
    });
    function upd() {
      var sel = ev[st.sel - 1], b = 0, a = 0, c = 0;
      ev.forEach(function (e) { var r = rel(e, sel); if (r === "before") b++; else if (r === "after") a++; else if (r === "conc") c++; });
      var anom = msgs.filter(function (m) { return phys(m.recv) < phys(m.send); }).length;
      var concPairs = 0, total = 0;
      for (var i = 0; i < ev.length; i++) for (var j = i + 1; j < ev.length; j++) { total++; if (rel(ev[i], ev[j]) === "conc") concPairs++; }
      root.querySelector("#hb-ev").textContent = sel.name + " on P" + (sel.p + 1) + " (" + (sel.type === "recv" ? "receive" : sel.type) + ")";
      root.querySelector("#hb-st").textContent = sel.L + " · [" + sel.V.join(",") + "]";
      root.querySelector("#hb-rel").textContent = b + " · " + a + " · " + c;
      root.querySelector("#hb-an").textContent = anom + " of " + msgs.length;
      var m = root.querySelector("#hb-msg");
      m.classList.toggle("bad", anom > 0);
      m.textContent = anom > 0
        ? "With P3's clock off by " + st.k + " ms, " + anom + " message" + (anom > 1 ? "s appear" : " appears") + " to arrive before being sent (red). Ordering these events by physical timestamp, as last-write-wins does, would put an effect before its cause."
        : "Lamport timestamps give every pair an order, but " + concPairs + " of the " + total + " pairs of events here are actually concurrent: only vector clocks can tell. For example, " + sel.name + " has " + c + " concurrent events whose Lamport timestamps still look ordered.";
      api.redraw();
    }
    MK.chips(root.querySelector("#hb-sc"), [{ label: "history 1", value: 1 }, { label: "history 2", value: 2 }, { label: "history 3", value: 3 }], st.seed, function (v) { st.seed = v; build(); upd(); });
    MK.chips(root.querySelector("#hb-show"), [{ label: "show vector clocks", value: "vector" }, { label: "show Lamport timestamps", value: "lamport" }, { label: "show physical time", value: "phys" }], st.show, function (v) { st.show = v; upd(); });
    var selApi = MK.bind(root, "hb-e", null, function (v) { st.sel = v; upd(); });
    MK.bind(root, "hb-k", function (v) { return (v > 0 ? "+" : "") + v + " ms"; }, function (v) { st.k = v; upd(); });
    build(); upd();
  }
})();
