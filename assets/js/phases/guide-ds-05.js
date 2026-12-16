/* ==========================================================================
   Distributed Systems & Kafka · Chapter 5 · Event-Driven Architecture in Production — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ds-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ds-msg.bad{color:var(--red)}",
    ".ds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ds-row .lbl{font-size:12.5px;color:var(--text-3);min-width:9.5em}"
  ]);

  OG.onReady(function () { skewLab(); scaleLab(); });

  function n0(v) { return Math.round(v).toLocaleString("en-US"); }
  function kr(v) { return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "M" : v >= 1000 ? (v / 1000).toFixed(v >= 1e4 ? 0 : 1) + "k" : String(Math.round(v)); }
  function fmtT(s) { return s >= 3600 ? (s / 3600).toFixed(1) + " h" : s >= 120 ? (s / 60).toFixed(1) + " min" : Math.round(s) + " s"; }

  /* Kafka's murmur2, exactly as the Java client's default partitioner computes it (keys are ASCII here) */
  function murmur2(str) {
    var len = str.length, m = 0x5bd1e995, h = (0x9747b28c ^ len) | 0, n4 = len >> 2, i, k;
    for (i = 0; i < n4; i++) {
      var j = i * 4;
      k = (str.charCodeAt(j) & 0xff) | ((str.charCodeAt(j + 1) & 0xff) << 8) | ((str.charCodeAt(j + 2) & 0xff) << 16) | ((str.charCodeAt(j + 3) & 0xff) << 24);
      k = Math.imul(k, m); k ^= k >>> 24; k = Math.imul(k, m);
      h = Math.imul(h, m); h ^= k;
    }
    var t = n4 * 4;
    switch (len & 3) {
      case 3: h ^= (str.charCodeAt(t + 2) & 0xff) << 16; /* falls through */
      case 2: h ^= (str.charCodeAt(t + 1) & 0xff) << 8;  /* falls through */
      case 1: h ^= str.charCodeAt(t) & 0xff; h = Math.imul(h, m);
    }
    h ^= h >>> 13; h = Math.imul(h, m); h ^= h >>> 15;
    return h & 0x7fffffff;                                   // Utils.toPositive
  }
  window.DS5 = { murmur2: murmur2 };                         // exposed for checking against the lab cluster

  /* ======================================================================
     Partition sizing and key skew
     ====================================================================== */
  function skewLab() {
    var K = 10000, HOT = 10, SALTS = 8;
    var root = MK.mount("demo-skew",
      `<p class="demo-desc">A topic receives events for ${n0(K)} customer keys, assigned to partitions by Kafka's murmur2 hash of the key, exactly as the Java producer does it. Key popularity follows a Zipf law: the r-th most popular key gets a share proportional to 1/r<sup>s</sup>, so s = 0 is perfectly even and s ≈ 1 is typical of customers, products or devices. A consumer group reads the topic; partitions are split among consumers in contiguous ranges, and one consumer can process a fixed number of events per second. Top: load per partition; bottom: load per consumer. The dashed line is what one consumer can process.</p>
       <div class="ds-row"><span class="lbl">hot keys</span><span id="sk-salt"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="sk-cv"></canvas></div>
         <div class="readout"><div><span>hottest partition</span><b id="sk-hp"></b></div><div><span>busiest consumer</span><b id="sk-bc" class="hl"></b></div><div><span>idle consumers</span><b id="sk-id"></b></div><div><span>lag grows by</span><b id="sk-lg"></b></div></div>
         <p class="ds-msg" id="sk-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("sk-t", "events per second (thousands)", 5, 200, 5, 50)}
         ${MK.slider("sk-c", "events per second one consumer handles (thousands)", 1, 20, 0.5, 6)}
         ${MK.slider("sk-p", "partitions", 1, 64, 1, 12)}
         ${MK.slider("sk-n", "consumers in the group", 1, 64, 1, 12)}
         ${MK.slider("sk-s", "key skew s (Zipf exponent)", 0, 1.5, 0.05, 0.8)}
         <p class="small muted" style="margin:6px 0 0">"Salt" replaces each of the ${HOT} most popular keys by ${SALTS} sub-keys (key#0 … key#${SALTS - 1}), chosen per event, so a hot key's events spread over up to ${SALTS} partitions, at the price of its ordering.</p>
       </div></div>`);
    if (!root) return;
    var st = { t: 50, c: 6, p: 12, n: 12, s: 0.8, salt: "none" }, res = null;
    var hash = new Int32Array(K), saltHash = [];
    for (var i = 0; i < K; i++) hash[i] = murmur2("customer-" + i);
    for (i = 0; i < HOT; i++) { saltHash.push([]); for (var j = 0; j < SALTS; j++) saltHash[i].push(murmur2("customer-" + i + "#" + j)); }

    function sim() {
      var T = st.t * 1000, C = st.c * 1000, P = st.p, N = st.n, w = new Float64Array(K), sum = 0, r;
      for (r = 0; r < K; r++) { w[r] = Math.pow(r + 1, -st.s); sum += w[r]; }
      var part = new Float64Array(P);
      for (r = 0; r < K; r++) {
        var load = T * w[r] / sum;
        if (st.salt === "salt" && r < HOT) for (var s = 0; s < SALTS; s++) part[saltHash[r][s] % P] += load / SALTS;
        else part[hash[r] % P] += load;
      }
      // range assignment: contiguous blocks, the first P % N consumers get one extra partition
      var active = Math.min(N, P), owner = new Int32Array(P), cons = new Float64Array(N), base = Math.floor(P / active), extra = P % active, p = 0;
      for (var c = 0; c < active; c++) for (var q = 0; q < base + (c < extra ? 1 : 0); q++) { owner[p] = c; cons[c] += part[p]; p++; }
      var hot = 0, busy = 0, grow = 0;
      for (p = 0; p < P; p++) if (part[p] > part[hot]) hot = p;
      for (c = 0; c < N; c++) { if (cons[c] > cons[busy]) busy = c; grow += Math.max(0, cons[c] - C); }
      return { T: T, C: C, part: part, owner: owner, cons: cons, hot: hot, busy: busy, idle: N - active, grow: grow, top: T / sum };
    }

    var api = OG.canvas(root.querySelector("#sk-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 46, R = 10, mid = Math.round(h * 0.5), gap = 26;
      function panel(vals, y0, y1, title, colorOf) {
        var n = vals.length, max = res.C * 1.25;
        for (var i = 0; i < n; i++) max = Math.max(max, vals[i]);
        var bw = (w - L - R) / n, y = function (v) { return y1 - v / max * (y1 - y0); };
        MK.line(ctx, L, y1, w - R, y1, pal.grid, 1);
        MK.text(ctx, title, L, y0 - 9, pal.muted, pal, "left", 600, 9.5);
        MK.text(ctx, kr(max) + "/s", L - 6, y0 + 4, pal.muted, pal, "right", 600, 9.5);
        for (i = 0; i < n; i++) {
          ctx.fillStyle = colorOf(i); ctx.globalAlpha = 0.85;
          ctx.fillRect(L + i * bw + bw * 0.12, y(vals[i]), Math.max(1, bw * 0.76), y1 - y(vals[i]));
        }
        ctx.globalAlpha = 1;
        MK.line(ctx, L, y(res.C), w - R, y(res.C), pal.text, 1.2, [5, 4]);
        MK.text(ctx, "one consumer", w - R, y(res.C) - 8, pal.text, pal, "right", 600, 9);
      }
      panel(res.part, 22, mid - gap / 2, "per partition (" + res.part.length + ")", function (p) {
        return res.part[p] > res.C ? pal.red : res.cons[res.owner[p]] > res.C ? pal.amber : pal.cyan;
      });
      panel(res.cons, mid + gap / 2 + 8, h - 8, "per consumer (" + res.cons.length + ")", function (c) {
        return res.cons[c] > res.C ? pal.red : res.cons[c] === 0 ? pal.muted : pal.phase;
      });
    }, { height: 300 });

    function upd() {
      res = sim();
      var hp = res.part[res.hot], bc = res.cons[res.busy];
      root.querySelector("#sk-hp").textContent = kr(hp) + "/s";
      root.querySelector("#sk-bc").textContent = Math.round(bc / res.C * 100) + "%";
      root.querySelector("#sk-id").textContent = n0(res.idle);
      root.querySelector("#sk-lg").textContent = res.grow ? kr(res.grow) + "/s" : "0";
      var m = root.querySelector("#sk-msg"), t, minP = Math.ceil(res.T / res.C), mean = res.T / st.p;
      if (hp > res.C) t = "Partition " + res.hot + " alone receives " + kr(hp) + " events/s, more than one consumer can process (" + kr(res.C) + "/s). A partition is read by one consumer, so adding consumers cannot help; its lag grows without limit. " + (st.salt === "none" && res.top * 1 > res.C * 0.5 ? "The most popular key alone sends " + kr(res.top) + "/s: salt it, or make each event cheaper." : "Add partitions, or make each event cheaper.");
      else if (bc > res.C) t = "Consumer " + res.busy + " owns " + kr(bc) + " events/s, " + Math.round(bc / res.C * 100) + "% of its capacity, and falls behind by " + kr(res.grow) + "/s in total. " + (st.n < st.p ? "Adding consumers (up to " + st.p + ") spreads the partitions." : "Every consumer already has at most one partition: add partitions.");
      else if (res.idle > 0) t = n0(res.idle) + " of the " + st.n + " consumers have no partition and sit idle: a partition is read by one consumer of a group, so a group never uses more consumers than the topic has partitions.";
      else t = "Every consumer keeps up; the busiest is at " + Math.round(bc / res.C * 100) + "%. The hottest partition carries " + (hp / mean).toFixed(2) + "× the mean. Without skew, " + minP + " partition" + (minP > 1 ? "s" : "") + " and consumers would be the minimum for " + kr(res.T) + "/s.";
      m.classList.toggle("bad", res.grow > 0);
      m.textContent = t;
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#sk-salt"), [{ label: "keys as they are", value: "none" }, { label: "salt the 10 hottest keys", value: "salt" }], st.salt, function (v) { st.salt = v; upd(); });
    MK.bind(root, "sk-t", null, function (v) { st.t = v; upd(); });
    MK.bind(root, "sk-c", null, function (v) { st.c = v; upd(); });
    MK.bind(root, "sk-p", null, function (v) { st.p = v; upd(); });
    MK.bind(root, "sk-n", null, function (v) { st.n = v; upd(); });
    MK.bind(root, "sk-s", null, function (v) { st.s = v; upd(); });
    upd();
  }

  /* ======================================================================
     Autoscaling consumers: CPU versus lag
     ====================================================================== */
  function scaleLab() {
    var DUR = 3600, C = 5000, SYNC = 15, TARGET = 0.7, FIXED = 6;
    var root = MK.mount("demo-scale",
      `<p class="demo-desc">One hour of traffic into a topic with a consumer group running on Kubernetes. Each consumer processes ${n0(C)} events/s. An autoscaler checks every ${SYNC} s and changes the number of consumers the way the Horizontal Pod Autoscaler does: scale up at once (at most doubling, or +4, per check), scale down only to the highest recommendation of the stabilization window. A new consumer starts after the start-up delay; every change of membership pauses the group for a rebalance. Top: events arriving and what the group can process. Bottom: consumer lag.</p>
       <div class="ds-row"><span class="lbl">traffic</span><span id="sc-prof"></span></div>
       <div class="ds-row"><span class="lbl">scaling</span><span id="sc-pol"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="sc-cv"></canvas></div>
         <div class="readout"><div><span>worst delay of an event</span><b id="sc-d" class="hl"></b></div><div><span>time with delay over 1 min</span><b id="sc-o"></b></div><div><span>peak lag</span><b id="sc-l"></b></div><div><span>consumer-hours</span><b id="sc-h"></b></div><div><span>rebalances</span><b id="sc-r"></b></div></div>
         <p class="ds-msg" id="sc-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("sc-p", "partitions (the most consumers that help)", 2, 48, 1, 12)}
         ${MK.slider("sc-th", "lag target per consumer (thousands)", 5, 500, 5, 100)}
         ${MK.slider("sc-su", "start-up delay of a consumer (s)", 0, 180, 5, 45)}
         ${MK.slider("sc-w", "scale-down stabilization window (s)", 0, 900, 15, 300)}
         ${MK.slider("sc-rb", "pause per rebalance (s)", 0, 30, 1, 5)}
         <p class="small muted" style="margin:6px 0 0">"Fixed" runs ${FIXED} consumers. CPU scaling targets ${TARGET * 100}% CPU; a CPU-bound consumer is at 100% CPU when processing at full speed, an I/O-bound one (waiting on a database or an API) at 40%. Lag scaling (KEDA's Kafka scaler) asks for ⌈total lag ÷ lag target⌉ consumers, at least 1 and at most one per partition.</p>
       </div></div>`);
    if (!root) return;
    var st = { prof: "spike", pol: "lag", p: 12, th: 100, su: 45, w: 300, rb: 5 }, res = null;

    function rate(t) {
      if (st.prof === "spike") return t >= 900 && t < 1800 ? 50000 : 20000;
      if (st.prof === "ramp") { var s = Math.sin(Math.PI * t / DUR); return 10000 + 40000 * s * s; }
      return 25000;
    }

    function sim() {
      var P = st.p, th = st.th * 1000, n = st.pol === "fixed" ? FIXED : 4, pending = [], backlog = 0, pause = 0, rebal = 0, podSec = 0;
      var arr = new Float64Array(DUR), cap = new Float64Array(DUR), lag = new Float64Array(DUR), done = new Float64Array(DUR), recs = [], winProc = 0, winCap = 0, winArr = 0;
      for (var t = 0; t < DUR; t++) {
        pending = pending.filter(function (r) { if (r <= t) { n++; pause = t + st.rb; rebal++; return false; } return true; });
        var a = rate(t), c = t < pause ? 0 : Math.min(n, P) * C, d = Math.min(backlog + a, c);
        backlog += a - d; arr[t] = a; cap[t] = Math.min(n, P) * C; lag[t] = backlog; done[t] = d;
        winProc += d; winArr += a; winCap += Math.min(n, P) * C; podSec += n + pending.length;
        if (st.pol !== "fixed" && t % SYNC === SYNC - 1) {
          var cur = n + pending.length, want;
          if (st.pol === "lag") want = Math.ceil(backlog / th);
          else if (st.pol === "rate") want = Math.ceil(winArr / SYNC / (C * TARGET)) + Math.ceil(backlog / th);
          else {
            var util = winCap ? winProc / winCap : 0, cpu = util * (st.pol === "cpu" ? 1 : 0.4), ratio = cpu / TARGET;
            want = Math.abs(ratio - 1) <= 0.1 ? n : Math.ceil(n * ratio);
          }
          want = Math.max(1, Math.min(P, want));
          recs = recs.filter(function (r) { return r.t > t - st.w; });
          recs.push({ t: t, v: want });                         // the window always holds the current recommendation
          var rec = Math.max.apply(null, recs.map(function (r) { return r.v; }));
          if (want > cur) {
            var add = Math.min(want, cur + Math.max(4, cur)) - cur;
            for (var k = 0; k < add; k++) pending.push(t + st.su);
          } else if (rec < cur) {
            var drop = cur - rec;
            while (drop > 0 && pending.length) { pending.pop(); drop--; }
            if (drop > 0) { n -= drop; pause = t + st.rb; rebal++; }
          }
          winProc = 0; winCap = 0; winArr = 0;
        }
      }
      // delay of each event = when it was processed - when it arrived (first in, first out)
      var A = 0, D = 0, s = 0, A_s = arr[0], worst = 0, over = 0, peak = 0;
      for (t = 0; t < DUR; t++) {
        A += arr[t]; D += done[t];
        while (s < t && A_s < D - 1e-6) { s++; A_s += arr[s]; }
        var delay = lag[t] > 0 ? t - s : 0;
        if (lag[t] > 0) { worst = Math.max(worst, delay); if (delay > 60) over++; }
        peak = Math.max(peak, lag[t]);
      }
      return { arr: arr, cap: cap, lag: lag, worst: worst, over: over, peak: peak, hours: podSec / 3600, rebal: rebal, endLag: backlog };
    }

    var api = OG.canvas(root.querySelector("#sc-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 46, R = 10, mid = Math.round(h * 0.52), x = function (t) { return L + t / DUR * (w - L - R); };
      var top = 22, bot = mid - 14, ymax = 0;
      for (var t = 0; t < DUR; t++) ymax = Math.max(ymax, res.arr[t], res.cap[t]);
      ymax *= 1.1;
      var y = function (v) { return bot - v / ymax * (bot - top); };
      MK.line(ctx, L, bot, w - R, bot, pal.grid, 1);
      MK.text(ctx, kr(ymax) + "/s", L - 6, top + 4, pal.muted, pal, "right", 600, 9.5);
      function series(arr, yf, color, width) {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
        for (var t = 0; t < DUR; t += 5) { if (t) ctx.lineTo(x(t), yf(arr[t])); else ctx.moveTo(x(t), yf(arr[t])); }
        ctx.stroke();
      }
      series(res.cap, y, pal.phase, 2);
      series(res.arr, y, pal.cyan, 1.5);
      MK.text(ctx, "arriving", L + 4, top - 10, pal.cyan, pal, "left", 700, 9.5);
      MK.text(ctx, "group capacity", L + 64, top - 10, pal.phase, pal, "left", 700, 9.5);
      var t2 = mid + 18, b2 = h - 24, lmax = Math.max(1, res.peak) * 1.1, y2 = function (v) { return b2 - v / lmax * (b2 - t2); };
      ctx.fillStyle = pal.red; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.moveTo(x(0), b2);
      for (t = 0; t < DUR; t += 5) ctx.lineTo(x(t), y2(res.lag[t]));
      ctx.lineTo(x(DUR - 1), b2); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      series(res.lag, y2, pal.red, 1.5);
      MK.line(ctx, L, b2, w - R, b2, pal.grid, 1);
      MK.text(ctx, "lag (events)", L + 4, t2 - 10, pal.red, pal, "left", 700, 9.5);
      MK.text(ctx, kr(lmax), L - 6, t2 + 4, pal.muted, pal, "right", 600, 9.5);
      for (var m = 0; m <= 60; m += 10) MK.text(ctx, m + " min", x(Math.min(m * 60, DUR - 1)), h - 9, pal.muted, pal, m === 60 ? "right" : "center", 600, 9.5);
    }, { height: 300 });

    function upd() {
      res = sim();
      root.querySelector("#sc-d").textContent = fmtT(res.worst);
      root.querySelector("#sc-o").textContent = fmtT(res.over);
      root.querySelector("#sc-l").textContent = kr(res.peak);
      root.querySelector("#sc-h").textContent = res.hours.toFixed(1);
      root.querySelector("#sc-r").textContent = n0(res.rebal);
      var m = root.querySelector("#sc-msg"), t, need = Math.ceil(50000 / C);
      if (st.pol === "fixed") t = "A fixed group of " + FIXED + " consumers costs " + res.hours.toFixed(1) + " consumer-hours" + (res.over ? ", but whenever traffic exceeds " + kr(FIXED * C) + "/s the lag piles up: events waited up to " + fmtT(res.worst) + "." : " and keeps up with this traffic.");
      else if (st.pol === "io") t = "The I/O-bound consumer never shows more than 40% CPU, below the " + TARGET * 100 + "% target, so the autoscaler " + (res.rebal ? "scales it down" : "never scales up") + " while lag grows: events waited up to " + fmtT(res.worst) + ". CPU is the wrong signal for a consumer that waits on other systems.";
      else if (st.p < need && st.prof !== "steady") t = "With " + st.p + " partitions at most " + st.p + " consumers can work (" + kr(st.p * C) + "/s), less than the peak of 50k/s: no autoscaler can keep up. Partitions are the ceiling of consumer scaling; size them for the peak.";
      else t = ({ lag: "Lag scaling", rate: "Rate + lag scaling", cpu: "CPU scaling" })[st.pol] + ": events waited up to " + fmtT(res.worst) + (res.over ? ", over a minute for " + fmtT(res.over) : "") + ", for " + res.hours.toFixed(1) + " consumer-hours and " + n0(res.rebal) + (res.rebal === 1 ? " rebalance." : " rebalances.");
      if (st.pol === "lag" && res.rebal >= 30) t += " Lag alone flaps: once the group catches up, a lag near zero asks for a single consumer, the group shrinks until it falls behind, and the lag brings it back. Scale on the arrival rate, with lag only for the backlog, or set a minimum sized for normal traffic.";
      m.classList.toggle("bad", res.over > 0 || (st.pol === "lag" && res.rebal >= 30));
      m.textContent = t;
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#sc-prof"), [{ label: "spike: 20k → 50k/s for 15 min", value: "spike" }, { label: "daily ramp: 10k → 50k → 10k", value: "ramp" }, { label: "steady 25k/s", value: "steady" }], st.prof, function (v) { st.prof = v; upd(); });
    MK.chips(root.querySelector("#sc-pol"), [{ label: "fixed", value: "fixed" }, { label: "CPU, CPU-bound", value: "cpu" }, { label: "CPU, I/O-bound", value: "io" }, { label: "lag (KEDA)", value: "lag" }, { label: "arrival rate + lag", value: "rate" }], st.pol, function (v) { st.pol = v; upd(); });
    MK.bind(root, "sc-p", null, function (v) { st.p = v; upd(); });
    MK.bind(root, "sc-th", null, function (v) { st.th = v; upd(); });
    MK.bind(root, "sc-su", null, function (v) { st.su = v; upd(); });
    MK.bind(root, "sc-w", null, function (v) { st.w = v; upd(); });
    MK.bind(root, "sc-rb", null, function (v) { st.rb = v; upd(); });
    upd();
  }
})();
