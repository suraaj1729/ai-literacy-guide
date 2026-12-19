/* ==========================================================================
   Kubernetes · Chapter 2 · Scheduling and Resources — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".k2-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".k2-msg.bad{color:var(--red)}",
    ".k2-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".k2-row .lbl{font-size:12.5px;color:var(--muted);min-width:8em}",
    ".k2-log{font-family:var(--font-mono);font-size:12px;line-height:1.55;padding:10px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word;margin-top:10px}",
    ".k2-log .pend{color:var(--red)}"
  ]);

  OG.onReady(function () { throttleLab(); schedulerLab(); });

  function pct(v) { return Math.round(v * 100) + "%"; }
  function quantile(a, q) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }

  /* ======================================================================
     CPU limits and CFS throttling
     ====================================================================== */
  function throttleLab() {
    var DUR = 30000, PERIOD = 100, CORES = 8, GC_EVERY = 1000, GC_AT = 950, GC_WORK = 150, WIN0 = 2900, WIN1 = 3700;
    var root = MK.mount("demo-throttle",
      `<p class="demo-desc">A Spring Boot service on an 8-core node serves requests that each need some milliseconds of CPU, arriving at random. Every second a young-generation garbage collection stops the application and needs ${GC_WORK} ms of CPU, shared among the GC threads (8 threads: about 19 ms of pause on an idle 8-core machine). A CPU <b>limit</b> becomes a CFS quota: the container may use <i>limit × ${PERIOD} ms</i> of CPU time in each ${PERIOD} ms period, spread over any number of cores, and is frozen until the next period once it has used it. The chart shows 0.8 s of CPU use, one bar per millisecond; red marks milliseconds in which work was waiting but the quota was spent. Thirty seconds are simulated, with and without the limit, on the same arrivals.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="th-cv"></canvas></div>
         <div class="readout"><div><span>average CPU used</span><b id="th-avg"></b></div><div><span>periods throttled</span><b id="th-thr" class="hl"></b></div><div><span>p50 / p99 latency</span><b id="th-lat"></b></div><div><span>p99 without the limit</span><b id="th-free"></b></div><div><span>longest GC pause (no limit)</span><b id="th-gc"></b></div></div>
         <p class="k2-msg" id="th-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("th-limit", "CPU limit (cores)", 0.5, 4, 0.25, 1)}
         ${MK.slider("th-rate", "requests per second", 10, 100, 5, 30)}
         ${MK.slider("th-work", "CPU per request (ms)", 5, 50, 5, 20)}
         ${MK.slider("th-gct", "GC threads", 1, 8, 1, 8)}
       </div></div>`);
    if (!root) return;
    var st = { limit: 1, rate: 30, work: 20, gct: 8 }, res = null;

    function arrivals() {
      var r = MK.rng(7), a = [];
      for (var t = 0; t < DUR; t++) if (r() < st.rate / 1000) a.push(t);
      return a;
    }

    function sim(limit, arr) {
      var quota = 0, next = 0, active = [], lat = [], used = new Float32Array(DUR), thr = new Uint8Array(DUR);
      var gc = null, gcPauses = [], throttledPeriods = 0, periodThrottled = false, total = 0;
      for (var t = 0; t < DUR; t++) {
        if (t % PERIOD === 0) { if (periodThrottled) throttledPeriods++; periodThrottled = false; quota = limit * PERIOD; }
        while (next < arr.length && arr[next] === t) { active.push({ at: t, left: st.work }); next++; }
        if (t % GC_EVERY === GC_AT) { gc = { start: t, left: [] }; for (var g = 0; g < st.gct; g++) gc.left.push(GC_WORK / st.gct); }
        var runners = gc ? gc.left.filter(function (x) { return x > 1e-9; }).length : active.length;
        if (!runners) continue;
        var cap = Math.min(runners, CORES);
        if (cap > quota) { cap = quota; thr[t] = 1; periodThrottled = true; }
        quota -= cap; used[t] = cap; total += cap;
        var share = cap / runners;
        if (gc) {
          var done = true;
          for (var k = 0; k < gc.left.length; k++) if (gc.left[k] > 1e-9) { gc.left[k] -= share; if (gc.left[k] > 1e-9) done = false; }
          if (done) { gcPauses.push(t + 1 - gc.start); gc = null; }
        } else {
          for (var i = active.length - 1; i >= 0; i--) {
            active[i].left -= share;
            if (active[i].left <= 1e-9) { lat.push(t + 1 - active[i].at); active.splice(i, 1); }
          }
        }
      }
      return { used: used, thr: thr, avg: total / DUR, thrPct: throttledPeriods / (DUR / PERIOD), p50: quantile(lat, 0.5), p99: quantile(lat, 0.99), gcMax: Math.max.apply(null, gcPauses), gcMed: quantile(gcPauses, 0.5) };
    }

    var api = OG.canvas(root.querySelector("#th-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 34, R = 10, T = 24, B = 22, ymax = 8, span = WIN1 - WIN0;
      var x = function (t) { return L + (t - WIN0) / span * (w - L - R); }, y = function (v) { return h - B - v / ymax * (h - B - T); };
      for (var v = 0; v <= ymax; v += 2) { MK.line(ctx, L, y(v), w - R, y(v), pal.grid, 1); MK.text(ctx, String(v), L - 6, y(v), pal.muted, pal, "right", 600, 9.5); }
      for (var p = WIN0 + (PERIOD - WIN0 % PERIOD) % PERIOD; p <= WIN1; p += PERIOD) { MK.line(ctx, x(p), T, x(p), h - B, pal.grid, 1, [2, 3]); MK.text(ctx, (p / 1000).toFixed(1) + " s", x(p), h - 8, pal.muted, pal, "center", 600, 9); }
      var bw = Math.max(1, (w - L - R) / span);
      for (var t = WIN0; t < WIN1; t++) {
        if (res.lim.thr[t]) { ctx.fillStyle = "rgba(248,113,113,.28)"; ctx.fillRect(x(t), T, bw, h - B - T); }
        if (res.lim.used[t] > 0) { ctx.fillStyle = pal.phase; ctx.fillRect(x(t), y(res.lim.used[t]), bw, y(0) - y(res.lim.used[t])); }
      }
      MK.line(ctx, L, y(st.limit), w - R, y(st.limit), pal.amber, 1.2, [5, 4]);
      MK.text(ctx, "cores in use (ms by ms)", L + 4, 10, pal.phase, pal, "left", 700, 9.5);
      MK.text(ctx, "limit " + st.limit + " = quota " + Math.round(st.limit * PERIOD) + " ms per period", L + 150, 10, pal.amber, pal, "left", 700, 9.5);
      MK.text(ctx, "throttled", w - R - 4, 10, pal.red, pal, "right", 700, 9.5);
      MK.text(ctx, "GC", x(2950) + 3, T + 8, pal.text, pal, "left", 700, 9);
    }, { height: 230 });

    function upd() {
      var arr = arrivals();
      res = { lim: sim(st.limit, arr), free: sim(Infinity, arr) };
      var L = res.lim, F = res.free;
      root.querySelector("#th-avg").textContent = L.avg.toFixed(2) + " cores";
      root.querySelector("#th-thr").textContent = pct(L.thrPct);
      root.querySelector("#th-lat").textContent = L.p50 + " / " + L.p99 + " ms";
      root.querySelector("#th-free").textContent = F.p99 + " ms";
      root.querySelector("#th-gc").textContent = L.gcMax + " ms (" + F.gcMax + " ms)";
      var m = root.querySelector("#th-msg"), ratio = L.p99 / Math.max(1, F.p99);
      if (L.avg > st.limit * 0.95) m.textContent = "The service needs more CPU on average than the limit allows: requests queue without bound. Raise the limit or add replicas.";
      else if (ratio >= 1.5) m.textContent = "Average use is only " + L.avg.toFixed(2) + " of " + st.limit + " cores, yet " + pct(L.thrPct) + " of periods are throttled and p99 latency is " + L.p99 + " ms instead of " + F.p99 + " ms. Bursts (several requests at once, and every GC) spend the period's quota in a few milliseconds, then everything waits for the next period." + (L.gcMax > F.gcMax * 1.3 ? " The worst GC pause stretches from " + F.gcMax + " ms to " + L.gcMax + " ms: the GC threads burn the remaining quota together and then wait." : "");
      else if (L.thrPct < 0.08) m.textContent = "With this much headroom, throttling is rare (" + pct(L.thrPct) + " of periods) and p99 is " + L.p99 + " ms against " + F.p99 + " ms without a limit.";
      else m.textContent = pct(L.thrPct) + " of periods are throttled; p99 is " + L.p99 + " ms against " + F.p99 + " ms without the limit." + (F.gcMax >= 100 ? " The limit is not the only problem here: with " + st.gct + " GC thread" + (st.gct > 1 ? "s" : "") + " every collection takes " + F.gcMax + " ms even on an idle node. Fewer GC threads make smaller bursts but longer pauses." : "");
      m.classList.toggle("bad", ratio >= 1.5 || L.avg > st.limit * 0.95 || F.gcMax >= 100);
      api.redraw();
    }
    root._res = function () { return res; };
    MK.bind(root, "th-limit", null, function (v) { st.limit = v; upd(); });
    MK.bind(root, "th-rate", null, function (v) { st.rate = v; upd(); });
    MK.bind(root, "th-work", null, function (v) { st.work = v; upd(); });
    MK.bind(root, "th-gct", null, function (v) { st.gct = v; upd(); });
    upd();
  }

  /* ======================================================================
     The scheduler: filter, score, bind; and the cluster autoscaler
     ====================================================================== */
  function schedulerLab() {
    function baseNodes() {
      return [
        { name: "node-a", cpu: 4000, mem: 16384, labels: {}, taints: [], used: { cpu: 2500, mem: 6144 }, pods: [{ name: "(existing)", cpu: 2500, mem: 6144 }], apps: [] },
        { name: "node-b", cpu: 4000, mem: 16384, labels: {}, taints: [], used: { cpu: 1000, mem: 10240 }, pods: [{ name: "(existing)", cpu: 1000, mem: 10240 }], apps: [] },
        { name: "node-gpu", cpu: 8000, mem: 32768, labels: { accelerator: "nvidia" }, taints: ["gpu=true:NoSchedule"], used: { cpu: 0, mem: 0 }, pods: [], apps: [] }
      ];
    }
    var PODS = [  // name, cpu (m), mem (MiB), app, anti-affinity, tolerations, selector
      ["checkout-1", 1000, 2048, "checkout", true, [], {}], ["checkout-2", 1000, 2048, "checkout", true, [], {}], ["checkout-3", 1000, 2048, "checkout", true, [], {}],
      ["trainer", 4000, 24576, "trainer", false, ["gpu=true:NoSchedule"], { accelerator: "nvidia" }],
      ["report", 2000, 4096, "report", false, [], {}], ["batch", 1500, 2048, "batch", false, [], {}],
      ["cart-1", 500, 1024, "cart", false, [], {}], ["cart-2", 500, 1024, "cart", false, [], {}], ["search", 2000, 8192, "search", false, [], {}]
    ];
    var root = MK.mount("demo-scheduler",
      `<p class="demo-desc">Nine Pods arrive one after another at a cluster with two general nodes, already partly used, and one tainted GPU node. For each Pod the scheduler <b>filters</b> out nodes that cannot take it (node selector, untolerated taints, anti-affinity, not enough unrequested CPU or memory), <b>scores</b> the rest, and binds the Pod to the best. Choose the scoring strategy and whether a cluster autoscaler may add 4-CPU, 16 GiB nodes for Pods that cannot be placed. The first six Pods are those of the <code>Scheduler</code> program below, whose output matches this lab's with LeastAllocated and no autoscaler.</p>
       <div class="k2-row"><span class="lbl">scoring</span><span id="sc-strat"></span></div>
       <div class="k2-row"><span class="lbl">cluster autoscaler</span><span id="sc-ca"></span></div>
       <div class="demo-stage"><canvas id="sc-cv"></canvas></div>
       <div class="readout"><div><span>Pods placed</span><b id="sc-placed" class="hl"></b></div><div><span>Pending</span><b id="sc-pend"></b></div><div><span>nodes</span><b id="sc-nodes"></b></div><div><span>CPU requested, general nodes</span><b id="sc-util"></b></div></div>
       <div class="demo-controls">${MK.slider("sc-n", "Pods arrived", 0, PODS.length, 1, PODS.length)}</div>
       <div class="k2-log" id="sc-log"></div>`);
    if (!root) return;
    var st = { strat: "least", ca: "off", n: PODS.length }, res = null;

    function whyNot(node, p) {
      for (var k in p[6]) if (node.labels[k] !== p[6][k]) return "node(s) didn't match Pod's node affinity/selector";
      for (var i = 0; i < node.taints.length; i++) if (p[5].indexOf(node.taints[i]) < 0) { var kv = node.taints[i].split(":")[0].split("="); return "node(s) had untolerated taint {" + kv[0] + ": " + kv[1] + "}"; }
      if (p[4] && node.apps.indexOf(p[3]) >= 0) return "node(s) didn't match pod anti-affinity rules";
      if (node.used.cpu + p[1] > node.cpu) return "Insufficient cpu";
      if (node.used.mem + p[2] > node.mem) return "Insufficient memory";
      return null;
    }
    function score(node, p) {
      var fc = (node.cpu - node.used.cpu - p[1]) / node.cpu, fm = (node.mem - node.used.mem - p[2]) / node.mem;
      var least = Math.round((fc + fm) / 2 * 100);
      return st.strat === "least" ? least : 100 - least;
    }
    function place(node, p) { node.used.cpu += p[1]; node.used.mem += p[2]; node.apps.push(p[3]); node.pods.push({ name: p[0], cpu: p[1], mem: p[2] }); }

    function sim() {
      var nodes = baseNodes(), log = [], placed = 0, pending = 0, added = 0;
      for (var i = 0; i < st.n; i++) {
        var p = PODS[i], reasons = {}, scores = [];
        nodes.forEach(function (nd) { var r = whyNot(nd, p); if (r) reasons[r] = (reasons[r] || 0) + 1; else scores.push([nd, score(nd, p)]); });
        if (!scores.length && st.ca === "on") {
          var tmpl = { name: "node-c" + (added + 1), cpu: 4000, mem: 16384, labels: {}, taints: [], used: { cpu: 0, mem: 0 }, pods: [], apps: [] };
          if (!whyNot(tmpl, p)) {
            added++; nodes.push(tmpl);
            log.push({ t: pad(p[0], 11) + " Pending, then the autoscaler adds " + tmpl.name + " (it would fit there); a minute or two later:" });
            scores.push([tmpl, score(tmpl, p)]);
          }
        }
        if (!scores.length) {
          pending++;
          var detail = Object.keys(reasons).map(function (r) { return reasons[r] + " " + r; }).sort().join(", ");
          log.push({ t: pad(p[0], 11) + " Pending: 0/" + nodes.length + " nodes are available: " + detail + ".", bad: true });
          continue;
        }
        var best = scores[0];
        scores.forEach(function (s) { if (s[1] > best[1]) best = s; });
        place(best[0], p); placed++;
        log.push({ t: pad(p[0], 11) + " -> " + pad(best[0].name, 9) + " scores: " + scores.map(function (s) { return s[0].name + " " + s[1]; }).join(", ") });
      }
      var gen = nodes.filter(function (n) { return !n.taints.length; });
      var req = gen.reduce(function (a, n) { return a + n.used.cpu; }, 0), cap = gen.reduce(function (a, n) { return a + n.cpu; }, 0);
      return { nodes: nodes, log: log, placed: placed, pending: pending, util: req / cap, added: added };
    }
    function pad(s, n) { while (s.length < n) s += " "; return s; }

    var api = OG.canvas(root.querySelector("#sc-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), n = res.nodes.length, gap = 14, colW = (w - 20 - gap * (n - 1)) / n, top = 34, bot = h - 20;
      var colors = [pal.phase, pal.cyan, pal.green, pal.amber, pal.gold, pal.red, pal.violet];
      res.nodes.forEach(function (nd, i) {
        var x0 = 10 + i * (colW + gap), bw = (colW - 8) / 2;
        MK.text(ctx, nd.name + (nd.taints.length ? " (taint gpu)" : ""), x0 + colW / 2, 10, pal.text, pal, "center", 700, 10);
        MK.text(ctx, (nd.cpu / 1000) + " CPU · " + (nd.mem / 1024) + " GiB", x0 + colW / 2, 23, pal.muted, pal, "center", 600, 9);
        [["cpu", 0], ["mem", 1]].forEach(function (k) {
          var bx = x0 + k[1] * (bw + 8), y = bot;
          ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.strokeRect(bx, top, bw, bot - top);
          nd.pods.forEach(function (p, j) {
            var hh = (p[k[0]] / nd[k[0]]) * (bot - top);
            ctx.fillStyle = p.name === "(existing)" ? "rgba(148,163,184,.35)" : colors[j % colors.length];
            ctx.globalAlpha = p.name === "(existing)" ? 1 : 0.8; ctx.fillRect(bx + 1, y - hh, bw - 2, hh); ctx.globalAlpha = 1;
            if (k[1] === 0 && hh > 13) MK.text(ctx, p.name, bx + bw / 2, y - hh / 2, pal.text, pal, "center", 600, 9);
            y -= hh;
          });
          MK.text(ctx, k[0] === "cpu" ? "CPU" : "memory", bx + bw / 2, h - 8, pal.muted, pal, "center", 600, 9);
        });
      });
    }, { height: 250 });

    function upd() {
      res = sim();
      root.querySelector("#sc-placed").textContent = res.placed + " of " + st.n;
      root.querySelector("#sc-pend").textContent = String(res.pending);
      root.querySelector("#sc-nodes").textContent = res.nodes.length + (res.added ? " (" + res.added + " added)" : "");
      root.querySelector("#sc-util").textContent = pct(res.util);
      root.querySelector("#sc-log").innerHTML = res.log.map(function (l) { return '<div class="' + (l.bad ? "pend" : "") + '">' + l.t.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</div>"; }).join("") || "(no Pods yet)";
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#sc-strat"), [{ label: "LeastAllocated (spread)", value: "least" }, { label: "MostAllocated (bin-pack)", value: "most" }], st.strat, function (v) { st.strat = v; upd(); });
    MK.chips(root.querySelector("#sc-ca"), [{ label: "off", value: "off" }, { label: "on", value: "on" }], st.ca, function (v) { st.ca = v; upd(); });
    MK.bind(root, "sc-n", null, function (v) { st.n = v; upd(); });
    upd();
  }
})();
