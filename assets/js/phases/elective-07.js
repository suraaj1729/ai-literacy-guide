/* ==========================================================================
   Elective 7 · Data Engineering for ML — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".de-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".de-msg.bad{color:var(--red)}",
    ".de-legend{display:flex;flex-wrap:wrap;gap:12px;font:600 12px/1.2 var(--font-mono);color:var(--text-2);margin:8px 0 0}",
    ".de-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}"
  ]);

  OG.onReady(function () { scan(); leak(); late(); lsh(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }
  function fmtMB(b) { return b >= 1e6 ? (b / 1e6).toFixed(b >= 1e7 ? 0 : 1) + " MB" : (b / 1e3).toFixed(0) + " KB"; }

  /* ======================================================================
     Bytes-scanned lab: partitions, row-group statistics, projection
     ====================================================================== */
  function scan() {
    var DAYS = 90, PER_DAY = 8000, RG = 2000, COLS = 20, CUST = 10000, TARGET = 4711, CSV_B = 200, PQ_B = 50, RG_PER_FILE = 40;
    var N = DAYS * PER_DAY, r = MK.rng(7), day = new Uint8Array(N), cust = new Uint16Array(N);
    for (var i = 0; i < N; i++) { day[i] = Math.floor(i / PER_DAY); cust[i] = 1 + Math.floor(r() * CUST); }
    var root = MK.mount("demo-scan",
      `<p class="demo-desc">An events table: ${N.toLocaleString("en-US")} rows (${PER_DAY.toLocaleString("en-US")} a day for ${DAYS} days), ${COLS} columns, customer ids from 1 to ${CUST.toLocaleString("en-US")}. The query asks for one customer's events in the last few days: <code>WHERE event_date &gt;= today − N AND customer_id = ${TARGET}</code>, reading a few columns. Choose how the table is stored and see how much of it the engine must read. Each cell below is a row group of ${RG.toLocaleString("en-US")} rows, in storage order; bright cells are read.</p>
       <div class="chips" id="sc-f"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="sc-cv"></canvas></div>
         <div class="readout"><div><span>row groups read</span><b id="sc-rg"></b></div><div><span>data read</span><b id="sc-b" class="hl"></b></div><div><span>share of the table</span><b id="sc-p"></b></div><div><span>files opened</span><b id="sc-fo"></b></div></div>
         <p class="de-msg" id="sc-msg"></p></div>
       <div class="demo-controls">
         <div class="chips"><button class="chip is-on" id="sc-part" type="button">partitioned by event_date</button></div>
         ${MK.slider("sc-d", "date range: last N days", 1, DAYS, 1, 7)}
         <div class="chips"><button class="chip is-on" id="sc-c" type="button">filter customer_id = ${TARGET}</button></div>
         ${MK.slider("sc-k", "columns read (of " + COLS + ")", 1, COLS, 1, 3)}
         <p class="small muted" style="margin:6px 0 0">Sizes assume ${CSV_B} bytes per row as CSV and ${PQ_B} as Parquet (a typical 4× compression; real ratios depend on the data). The rows, row-group boundaries and min/max statistics are generated and computed for real.</p>
       </div></div>`);
    if (!root) return;
    var st = { fmt: "arrival", part: true, days: 7, cf: true, k: 3 }, cache = {}, res = null;
    var FMTS = [["csv", "CSV"], ["arrival", "Parquet · arrival order"], ["cust", "Parquet · sorted by customer"], ["daycust", "Parquet · sorted by day, then customer"]];

    /* Build the physical layout: a list of files, each a list of row groups with min/max stats. */
    function layout(fmt, part) {
      var key = fmt + part; if (cache[key]) return cache[key];
      var idx = new Uint32Array(N); for (var i = 0; i < N; i++) idx[i] = i;
      var order = Array.prototype.slice.call(idx);
      if (fmt === "cust" && !part) order.sort(function (a, b) { return cust[a] - cust[b] || a - b; });
      else if (fmt === "cust" || fmt === "daycust") order.sort(function (a, b) { return day[a] - day[b] || cust[a] - cust[b] || a - b; });
      var groups = [];
      for (var g = 0; g < N / RG; g++) {
        var o = { dmin: 1e9, dmax: -1, cmin: 1e9, cmax: -1 };
        for (var j = g * RG; j < (g + 1) * RG; j++) {
          var k = order[j];
          if (day[k] < o.dmin) o.dmin = day[k]; if (day[k] > o.dmax) o.dmax = day[k];
          if (cust[k] < o.cmin) o.cmin = cust[k]; if (cust[k] > o.cmax) o.cmax = cust[k];
        }
        groups.push(o);
      }
      var per = part ? PER_DAY / RG : RG_PER_FILE, files = [];
      for (var f = 0; f < groups.length / per; f++) files.push(groups.slice(f * per, (f + 1) * per));
      cache[key] = files; return files;
    }
    function compute() {
      var files = layout(st.fmt === "csv" ? "arrival" : st.fmt, st.part), lo = DAYS - st.days, read = [], nRead = 0, bytes = 0, opened = 0;
      files.forEach(function (f) {
        var fileRead = false, dmin = Math.min.apply(null, f.map(function (g) { return g.dmin; })), dmax = Math.max.apply(null, f.map(function (g) { return g.dmax; }));
        var pruned = st.part && dmax < lo;   // partition pruning: the directory name says which day it holds
        f.forEach(function (g) {
          var hit;
          if (pruned) hit = false;
          else if (st.fmt === "csv") hit = true;   // no statistics: every row of every remaining file is parsed
          else hit = g.dmax >= lo && (!st.cf || (g.cmin <= TARGET && g.cmax >= TARGET));
          read.push(hit); if (hit) { nRead++; fileRead = true; bytes += st.fmt === "csv" ? RG * CSV_B : RG * PQ_B * st.k / COLS; }
        });
        if (fileRead) opened++;
        void dmin;
      });
      var full = N * (st.fmt === "csv" ? CSV_B : PQ_B);
      return { files: files, read: read, n: nRead, bytes: bytes, share: bytes / full, opened: opened, total: files.length, per: files[0].length };
    }
    var api = OG.canvas(root.querySelector("#sc-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), cols = 40, rows = res.read.length / cols, gap = 1.5, cw = (w - 8) / cols, ch = Math.min(18, (h - 30) / rows);
      res.read.forEach(function (hit, i) {
        var cx = 4 + (i % cols) * cw, cy = 6 + Math.floor(i / cols) * (ch + 3), fileStart = i % res.per === 0;
        ctx.fillStyle = hit ? (st.fmt === "csv" ? pal.amber : pal.phase) : pal.grid;
        ctx.globalAlpha = hit ? 0.95 : 0.55;
        ctx.fillRect(cx + (fileStart ? 2.5 : gap / 2), cy, cw - gap - (fileStart ? 2 : 0), ch);
        ctx.globalAlpha = 1;
      });
      MK.text(ctx, res.total + " files × " + res.per + " row groups" + (st.part ? " (one file per day)" : ""), 4, h - 10, pal.muted, pal, "left", 600, 10.5);
    }, { height: 230 });
    function upd() {
      res = compute();
      root.querySelector("#sc-rg").textContent = res.n + " / " + res.read.length;
      root.querySelector("#sc-b").textContent = fmtMB(res.bytes);
      root.querySelector("#sc-p").textContent = (res.share * 100).toFixed(res.share < 0.01 ? 2 : 1) + "%";
      root.querySelector("#sc-fo").textContent = res.opened + " / " + res.total;
      var m = root.querySelector("#sc-msg"), t;
      if (st.fmt === "csv") t = st.part ? "CSV has no statistics and no columns to skip: partitioning on the date is the only thing that helps, so the engine parses every byte of the " + st.days + " daily files it cannot rule out by directory name." :
        "CSV without partitioning: every query parses the whole table, every column of every row.";
      else if (st.fmt === "arrival") t = "Rows were written in arrival order, so each row group covers a narrow slice of time and the date filter skips old row groups" + (st.part ? " (and whole daily directories)" : " even without partitioning") + ". But every row group holds customer ids from about 1 to " + CUST.toLocaleString("en-US") + ", so " + (st.cf ? "the customer filter skips nothing" : "a customer filter would skip nothing") + ". Projection reads " + st.k + " of " + COLS + " columns.";
      else if (st.fmt === "cust" && !st.part) t = "Sorted by customer across the whole table, every row group spans all " + DAYS + " days: " + (st.cf ? "the customer filter narrows the read to the row groups holding customer " + TARGET + ", but the date filter can no longer skip anything. Turn the customer filter off and the query reads everything." : "without the customer filter, the date filter can no longer skip anything, so the query reads every row group.");
      else if (st.fmt === "cust") t = "Inside daily partitions, sorting by customer is the same as sorting by day and then customer: the date filter skips other days and, " + (st.cf ? "within each remaining day, min/max statistics leave about one row group that can contain customer " + TARGET + "." : "with the customer filter off, every row group of the selected days is read.") + " Turn partitioning off to see what a global sort by customer does.";
      else t = "Sorted by day and then by customer" + (st.part ? " inside each daily partition" : "") + ": the date filter skips other days and, " + (st.cf ? "within each remaining day, min/max statistics leave about one row group that can contain customer " + TARGET + "." : "with the customer filter off, every row group of the selected days is read.") + " This layout serves both kinds of query.";
      m.textContent = t;
      api.redraw();
    }
    MK.chips(root.querySelector("#sc-f"), FMTS.map(function (f) { return { label: f[1], value: f[0] }; }), st.fmt, function (v) { st.fmt = v; upd(); });
    MK.toggle(root.querySelector("#sc-part"), true, function (on) { st.part = on; upd(); });
    MK.toggle(root.querySelector("#sc-c"), true, function (on) { st.cf = on; upd(); });
    MK.bind(root, "sc-d", function (v) { return v + (v === 1 ? " day" : " days"); }, function (v) { st.days = v; upd(); });
    MK.bind(root, "sc-k", null, function (v) { st.k = v; upd(); });
    upd();
    root.dataset.probe = "1";
  }

  /* ======================================================================
     Leakage lab: point-in-time join versus "latest values"
     ====================================================================== */
  function leak() {
    var N = 4000, E = 400, SNAPS = [120, 150, 180, 210, 240, 270], PROD = 330;
    var root = MK.mount("demo-leak",
      `<p class="demo-desc">A simulated subscription business: ${N.toLocaleString("en-US")} customers over ${E} days. Customers who are about to churn file more support tickets in the six weeks before they leave and log in less often in their last month; after churning they do neither. The training set has one row per active customer at each monthly snapshot (days ${SNAPS[0]}–${SNAPS[SNAPS.length - 1]}), labelled 1 if the customer churns in the next 30 days. Features: <b>tickets in the last 30 days</b> and <b>days since last login</b>. A logistic regression is trained on 75% of the rows and validated on the other 25% (offline). Then it is used in production on day ${PROD}, where features are computed live, as of that day.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="lk-cv"></canvas></div>
         <div class="readout"><div><span>offline AUC</span><b id="lk-off"></b></div><div><span>production AUC</span><b id="lk-prod" class="hl"></b></div><div><span>churners expected / actual</span><b id="lk-cal"></b></div></div>
         <p class="de-msg" id="lk-msg"></p></div>
       <div class="demo-controls">
         <span class="lbl">how training features are joined</span><div class="chips" id="lk-j"></div>
         <span class="lbl">features used</span><div class="chips" id="lk-f"></div>
         <p class="small muted" style="margin:6px 0 0">"Latest values" joins every historical label row to the feature table as it is today (day ${E}): the same table the online store serves. For a customer who has left, today's row is frozen at their departure.</p>
       </div></div>`);
    if (!root) return;
    var r = MK.rng(1), C = [];
    for (var i = 0; i < N; i++) {
      var z = MK.randn(r), hz = 1 / (1 + Math.exp(3.6 - 0.9 * z)) / 30, churn = -1;
      for (var d = 30; d < E; d++) { if (r() < hz) { churn = d; break; } }
      var lam = 0.02 * Math.exp(0.4 * z), end = churn < 0 ? E : churn, tk = [], last = new Int16Array(E + 1), lst = -1;
      for (var d2 = 0; d2 <= E; d2++) {
        if (d2 < end) {
          if (r() < lam * (churn >= 0 && churn - d2 <= 45 ? 3 : 1)) tk.push(d2);
          if (r() < (churn >= 0 && churn - d2 <= 30 ? 0.15 : 0.5)) lst = d2;
        }
        last[d2] = lst;
      }
      C.push({ churn: churn, tk: tk, last: last });
    }
    function cnt(a, lo, hi) { var n = 0; for (var k = 0; k < a.length; k++) if (a[k] > lo && a[k] <= hi) n++; return n; }
    function rows(snaps, mode) {
      var out = [];
      C.forEach(function (c) {
        snaps.forEach(function (s) {
          if (c.churn >= 0 && c.churn <= s) return;
          var at = mode === "pit" ? s : E;
          out.push({ f: [Math.log1p(cnt(c.tk, at - 30, at)), Math.log1p(at - c.last[at])], y: c.churn > s && c.churn <= s + 30 ? 1 : 0 });
        });
      });
      return out;
    }
    function X(o, use) { var x = [1]; use.forEach(function (j) { x.push(o.f[j]); }); return x; }
    function fit(data, use) {   // logistic regression by Newton's method
      var k = use.length + 1, w = new Array(k).fill(0);
      for (var it = 0; it < 25; it++) {
        var g = new Array(k).fill(0), H = [];
        for (var a = 0; a < k; a++) H.push(new Array(k).fill(0));
        data.forEach(function (o) {
          var x = X(o, use), zz = 0; for (var j = 0; j < k; j++) zz += w[j] * x[j];
          var p = 1 / (1 + Math.exp(-zz)), q = p * (1 - p);
          for (var a2 = 0; a2 < k; a2++) { g[a2] += (o.y - p) * x[a2]; for (var b = 0; b < k; b++) H[a2][b] += q * x[a2] * x[b]; }
        });
        for (var a3 = 0; a3 < k; a3++) H[a3][a3] += 1e-6;
        var step = MK.solve(H, g); for (var j2 = 0; j2 < k; j2++) w[j2] += step[j2];
      }
      return w;
    }
    function score(o, w, use) { var x = X(o, use), zz = 0; for (var j = 0; j < w.length; j++) zz += w[j] * x[j]; return zz; }
    function auc(data, w, use) {
      var s = data.map(function (o) { return [score(o, w, use), o.y]; }).sort(function (a, b) { return a[0] - b[0]; });
      var sp = 0, np = 0, nn = 0, i2 = 0;
      while (i2 < s.length) { var j = i2; while (j < s.length && s[j][0] === s[i2][0]) j++; var avg = (i2 + j + 1) / 2; for (var q = i2; q < j; q++) { if (s[q][1]) { sp += avg; np++; } else nn++; } i2 = j; }
      return (sp - np * (np + 1) / 2) / (np * nn);
    }
    var DATA = { pit: rows(SNAPS, "pit"), latest: rows(SNAPS, "latest") }, PRODROWS = rows([PROD], "pit"), split = MK.rng(100);
    var isVal = DATA.pit.map(function () { return split() < 0.25; });
    var st = { mode: "pit", feat: "both" }, res = null;
    var USE = { both: [0, 1], tickets: [0], login: [1] };
    function compute() {
      var use = USE[st.feat], all = DATA[st.mode], tr = [], va = [];
      all.forEach(function (o, k) { (isVal[k] ? va : tr).push(o); });
      var w = fit(tr, use), exp = 0;
      PRODROWS.forEach(function (o) { exp += 1 / (1 + Math.exp(-score(o, w, use))); });
      var trainLike = tr.filter(function (o) { return o.y; }).length;
      return { w: w, use: use, off: auc(va, w, use), prod: auc(PRODROWS, w, use), exp: exp, act: PRODROWS.filter(function (o) { return o.y; }).length, tr: tr, pos: trainLike };
    }
    var api = OG.canvas(root.querySelector("#lk-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, 0, 1, 0, 1, { l: 92, r: 16, t: 16, b: 26 }), bars = [["offline", res.off, pal.muted], ["production", res.prod, pal.phase]];
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { MK.line(ctx, P.x(v), P.y(0), P.x(v), P.y(1), pal.grid, 1); MK.text(ctx, v.toFixed(2), P.x(v), h - 10, pal.muted, pal, "center", 600, 10); });
      MK.line(ctx, P.x(0.5), P.y(0), P.x(0.5), P.y(1), pal.gridStrong, 1.5, [4, 4]);
      MK.text(ctx, "random", P.x(0.5) + 4, P.y(1) + 2, pal.muted, pal, "left", 600, 10);
      bars.forEach(function (b, k) {
        var y = P.y(0.75 - k * 0.42), bh = 30;
        ctx.fillStyle = b[2]; ctx.globalAlpha = 0.9; ctx.fillRect(P.x(0), y - bh / 2, P.x(b[1]) - P.x(0), bh); ctx.globalAlpha = 1;
        MK.text(ctx, b[0], P.x(0) - 8, y, pal.text, pal, "right", 700, 11);
        MK.text(ctx, b[1].toFixed(3), P.x(b[1]) + 6, y, pal.text, pal, "left", 700, 11);
      });
      MK.text(ctx, "AUC", P.x(1), P.y(1) + 2, pal.muted, pal, "right", 600, 10);
    }, { height: 170 });
    function upd() {
      res = compute();
      root.querySelector("#lk-off").textContent = res.off.toFixed(3);
      root.querySelector("#lk-prod").textContent = res.prod.toFixed(3);
      root.querySelector("#lk-cal").textContent = res.exp.toFixed(res.exp < 1 ? 2 : 0) + " / " + res.act;
      var m = root.querySelector("#lk-msg"), t, wT = res.use.indexOf(0) >= 0 ? res.w[1 + res.use.indexOf(0)] : null;
      m.classList.toggle("bad", st.mode === "latest");
      if (st.mode === "pit") t = "Point-in-time features: offline and production AUC agree, and the model expects about as many churners as actually leave. The offline number is an honest forecast of production.";
      else if (res.prod < 0.5) t = "Offline the model looks " + (res.off > 0.95 ? "superb" : res.off > 0.75 ? "good" : "modest") + ", and in production it ranks customers worse than random. In today's feature table, customers who have left show no recent tickets, so the model learned \"no tickets means churn\" (ticket coefficient " + wT.toFixed(1) + "). At prediction time the opposite is true: customers about to leave file more tickets.";
      else t = "The ranking happens to survive (one feature, same direction), but the probabilities are useless: in today's table, churned customers have not logged in for months, so the model only fires on gaps that live customers never show. It expects " + res.exp.toFixed(res.exp < 1 ? 2 : 1) + " churners where " + res.act + " actually leave, and an alert threshold would never trigger.";
      m.textContent = t;
      api.redraw();
      root.dataset.result = [res.off.toFixed(3), res.prod.toFixed(3), res.exp.toFixed(2), res.act].join(",");
    }
    MK.chips(root.querySelector("#lk-j"), [{ label: "point-in-time join", value: "pit" }, { label: "latest values", value: "latest" }], st.mode, function (v) { st.mode = v; upd(); });
    MK.chips(root.querySelector("#lk-f"), [{ label: "both", value: "both" }, { label: "tickets only", value: "tickets" }, { label: "days since login only", value: "login" }], st.feat, function (v) { st.feat = v; upd(); });
    upd();
  }

  /* ======================================================================
     Late events: event-time windows with a grace period
     ====================================================================== */
  function late() {
    var DUR = 900, RATE = 2, W = 60, N = DUR * RATE;
    var root = MK.mount("demo-late",
      `<p class="demo-desc">Fifteen minutes of click events (two a second) counted in one-minute windows. Most events reach Kafka within a couple of seconds, but some come from phones that were offline and arrive up to five minutes late. Each dot is an event, placed by its event time (across) and by how late it arrived (up). With <b>event-time windows</b>, a window stays open until stream time (the largest event time seen so far) passes its end plus the <b>grace period</b>; events for a closed window are dropped. With <b>processing-time windows</b>, events are counted in whatever minute they arrive.</p>
       <div class="chips" id="lt-m"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="lt-cv"></canvas></div>
         <div class="de-legend"><span><i style="background:var(--phase)"></i>counted in its own window</span><span><i style="background:var(--red)"></i>dropped (window already closed)</span><span><i style="background:var(--amber)"></i>counted in the wrong minute</span></div>
         <div class="readout"><div><span>events dropped</span><b id="lt-d"></b></div><div><span>in the wrong window</span><b id="lt-w"></b></div><div><span>result delay after window end</span><b id="lt-l" class="hl"></b></div></div>
         <p class="de-msg" id="lt-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("lt-g", "grace period", 0, 300, 5, 30, function (v) { return v + " s"; })}
         ${MK.slider("lt-p", "share of events from offline phones", 0, 0.2, 0.01, 0.05, function (v) { return Math.round(v * 100) + "%"; })}
         <p class="small muted" style="margin:6px 0 0">Network delay for online phones: exponential with a 1.5 s mean. Offline phones: uniform between 0 and 300 s. The result delay is the median time between a window's end and the moment its final count can be emitted.</p>
       </div></div>`);
    if (!root) return;
    var st = { mode: "event", g: 30, p: 0.05 }, res = null;
    var base = MK.rng(21), T = [], U1 = [], U2 = [], D1 = [];
    for (var i = 0; i < N; i++) { T.push(base() * DUR); U1.push(base()); U2.push(base()); D1.push(-1.5 * Math.log(1 - base())); }
    T.sort(function (a, b) { return a - b; });
    function compute() {
      var ev = T.map(function (t, k) { var delay = U1[k] < st.p ? U2[k] * 300 : D1[k]; return { t: t, a: t + delay, d: delay, s: "ok" }; });
      var byArr = ev.slice().sort(function (a, b) { return a.a - b.a; }), stream = -1, emit = {}, nW = DUR / W;
      if (st.mode === "event") {
        byArr.forEach(function (e) {
          stream = Math.max(stream, e.t);
          var end = (Math.floor(e.t / W) + 1) * W;
          if (end <= stream - st.g) e.s = "drop";
          for (var k = 0; k < nW; k++) if (emit[k] == null && stream - st.g >= (k + 1) * W) emit[k] = e.a - (k + 1) * W;
        });
      } else {
        ev.forEach(function (e) { if (Math.floor(e.a / W) !== Math.floor(e.t / W)) e.s = "wrong"; });
        for (var k2 = 0; k2 < nW; k2++) emit[k2] = 0;
      }
      var lat = Object.keys(emit).map(function (k) { return emit[k]; }).sort(function (a, b) { return a - b; });
      var drop = ev.filter(function (e) { return e.s === "drop"; }).length, wrong = ev.filter(function (e) { return e.s === "wrong"; }).length;
      return { ev: ev, drop: drop, wrong: wrong, med: lat.length ? lat[Math.floor(lat.length / 2)] : NaN };
    }
    var api = OG.canvas(root.querySelector("#lt-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, 0, DUR, 0, Math.sqrt(300), { l: 44, r: 14, t: 24, b: 24 });
      for (var k = 0; k < DUR / W; k++) if (k % 2) { ctx.fillStyle = pal.grid; ctx.globalAlpha = 0.35; ctx.fillRect(P.x(k * W), P.y(Math.sqrt(300)), P.x(W) - P.x(0), P.y(0) - P.y(Math.sqrt(300))); ctx.globalAlpha = 1; }
      [0, 2, 10, 30, 60, 120, 300].forEach(function (v) { MK.line(ctx, P.x(0), P.y(Math.sqrt(v)), P.x(DUR), P.y(Math.sqrt(v)), pal.grid, 1); MK.text(ctx, v + "s", P.x(0) - 6, P.y(Math.sqrt(v)), pal.muted, pal, "right", 600, 9.5); });
      for (var m = 0; m <= 15; m += 3) MK.text(ctx, m + ":00", P.x(m * 60), h - 9, pal.muted, pal, m === 15 ? "right" : m === 0 ? "left" : "center", 600, 9.5);
      if (st.mode === "event") { MK.line(ctx, P.x(0), P.y(Math.sqrt(st.g)), P.x(DUR), P.y(Math.sqrt(st.g)), pal.gridStrong, 1.2, [4, 4]); }
      ["ok", "wrong", "drop"].forEach(function (s) {
        var col = s === "ok" ? pal.phase : s === "drop" ? pal.red : pal.amber;
        res.ev.forEach(function (e) { if (e.s === s) MK.dot(ctx, P.x(e.t), P.y(Math.sqrt(e.d)), s === "ok" ? 1.6 : 2.6, col); });
      });
      MK.text(ctx, "↑ arrival delay (square-root scale)", P.x(0), 10, pal.muted, pal, "left", 600, 10); MK.text(ctx, "event time →", P.x(DUR), 10, pal.muted, pal, "right", 600, 10);
    }, { height: 260 });
    function upd() {
      res = compute();
      root.querySelector("#lt-d").textContent = (res.drop / N * 100).toFixed(1) + "% (" + res.drop + ")";
      root.querySelector("#lt-w").textContent = (res.wrong / N * 100).toFixed(1) + "% (" + res.wrong + ")";
      root.querySelector("#lt-l").textContent = res.med.toFixed(0) + " s";
      var t;
      if (st.mode === "processing") t = "Processing-time windows never drop anything and emit as soon as each minute ends, but every late event is counted in the minute it arrived rather than the minute it happened. The totals are right; the per-minute counts, and any feature built from them, are not reproducible when the data is replayed.";
      else if (res.drop === 0) t = "With a " + st.g + " s grace period nothing is dropped, but each window's final count waits about " + res.med.toFixed(0) + " s after the window ends. Every second of grace is a second of feature staleness.";
      else t = "A " + st.g + " s grace period drops " + res.drop + " late events (" + (res.drop / N * 100).toFixed(1) + "%), almost all from offline phones, and final counts are ready about " + res.med.toFixed(0) + " s after each window ends. Raise the grace period to drop fewer events at the cost of later results.";
      root.querySelector("#lt-msg").textContent = t;
      api.redraw();
    }
    MK.chips(root.querySelector("#lt-m"), [{ label: "event-time windows + grace", value: "event" }, { label: "processing-time windows", value: "processing" }], st.mode, function (v) { st.mode = v; upd(); });
    MK.bind(root, "lt-g", function (v) { return v + " s"; }, function (v) { st.g = v; upd(); });
    MK.bind(root, "lt-p", function (v) { return Math.round(v * 100) + "%"; }, function (v) { st.p = v; upd(); });
    upd();
  }

  /* ======================================================================
     MinHash LSH: the banding S-curve, theory and measurement
     ====================================================================== */
  function lsh() {
    var JS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], PAIRS = 40, U = 160;
    var root = MK.mount("demo-lsh",
      `<p class="demo-desc">MinHash LSH splits each document's signature of <b>b × r</b> hash values into <b>b bands</b> of <b>r rows</b>; two documents become a candidate pair if all r values agree in at least one band. The curve is the theoretical probability \\(1 - (1 - s^r)^b\\) for two documents with Jaccard similarity s. The dots are measured: ${PAIRS} pairs of synthetic shingle sets at each similarity, hashed with real MinHash functions.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="ls-cv"></canvas></div>
         <div class="readout"><div><span>hashes per document</span><b id="ls-h"></b></div><div><span>threshold ≈ (1/b)^(1/r)</span><b id="ls-t" class="hl"></b></div><div><span>missed at J = 0.8</span><b id="ls-fn"></b></div><div><span>candidates at J = 0.3</span><b id="ls-fp"></b></div></div>
         <p class="de-msg" id="ls-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("ls-b", "bands b", 1, 40, 1, 20)}
         ${MK.slider("ls-r", "rows per band r", 1, 10, 1, 5)}
         <p class="small muted" style="margin:6px 0 0">Readouts show theory, with the measured rate in brackets. More hashes cost signature storage and compute; the curve's position is set by the ratio of r to b, its steepness by their product.</p>
       </div></div>`);
    if (!root) return;
    OG.renderMath && OG.renderMath(root);
    var st = { b: 20, r: 5 }, res = null;
    // Pairs of sets with an exact Jaccard similarity: |A ∪ B| = U, |A ∩ B| = round(J·U).
    var sets = [], pr = MK.rng(5);
    JS.forEach(function (J) {
      for (var p = 0; p < PAIRS; p++) {
        var inter = Math.round(J * U), rest = U - inter, A = [], B = [], baseId = Math.floor(pr() * 1e8);
        for (var e = 0; e < U; e++) { var id = (baseId + e * 2654435761) >>> 0; if (e < inter) { A.push(id); B.push(id); } else if (e < inter + rest / 2) A.push(id); else B.push(id); }
        sets.push({ J: J, A: A, B: B });
      }
    });
    function h32(x, seed) {   // seeded 32-bit mixing hash (murmur3 finalizer)
      x = (x ^ seed) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0;
    }
    function sig(set, n) { var s = new Uint32Array(n); for (var k = 0; k < n; k++) { var seed = Math.imul(k + 1, 0x9e3779b1) >>> 0, m = 4294967295; for (var i = 0; i < set.length; i++) { var v = h32(set[i], seed); if (v < m) m = v; } s[k] = m; } return s; }
    function theory(s) { return 1 - Math.pow(1 - Math.pow(s, st.r), st.b); }
    function compute() {
      var n = st.b * st.r, hit = {};
      JS.forEach(function (J) { hit[J] = 0; });
      sets.forEach(function (p) {
        var a = sig(p.A, n), b = sig(p.B, n), cand = false;
        for (var band = 0; band < st.b && !cand; band++) { var same = true; for (var k = 0; k < st.r; k++) if (a[band * st.r + k] !== b[band * st.r + k]) { same = false; break; } if (same) cand = true; }
        if (cand) hit[p.J]++;
      });
      JS.forEach(function (J) { hit[J] /= PAIRS; });
      return hit;
    }
    var api = OG.canvas(root.querySelector("#ls-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, 0, 1, 0, 1, { l: 40, r: 12, t: 12, b: 26 });
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { MK.line(ctx, P.x(0), P.y(v), P.x(1), P.y(v), pal.grid, 1); MK.text(ctx, v.toFixed(2), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 9.5); });
      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (v) { MK.text(ctx, v.toFixed(1), P.x(v), h - 10, pal.muted, pal, "center", 600, 9.5); });
      var thr = Math.pow(1 / st.b, 1 / st.r);
      MK.line(ctx, P.x(thr), P.y(0), P.x(thr), P.y(1), pal.gridStrong, 1.2, [4, 4]);
      ctx.beginPath(); for (var i = 0; i <= 200; i++) { var s = i / 200; i ? ctx.lineTo(P.x(s), P.y(theory(s))) : ctx.moveTo(P.x(s), P.y(theory(s))); }
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      JS.forEach(function (J) { MK.dot(ctx, P.x(J), P.y(res[J]), 4.5, pal.text, pal.bg); });
      MK.text(ctx, "Jaccard similarity →", P.x(1), P.y(0) - 10, pal.muted, pal, "right", 600, 10);
      MK.text(ctx, "P(candidate pair)", P.x(0) + 6, P.y(1) + 8, pal.muted, pal, "left", 600, 10);
    }, { height: 250 });
    function pct(v) { return (v * 100).toFixed(v < 0.001 && v > 0 ? 2 : 1) + "%"; }
    function upd() {
      res = compute();
      var thr = Math.pow(1 / st.b, 1 / st.r), fn = 1 - theory(0.8), fp = theory(0.3);
      root.querySelector("#ls-h").textContent = st.b * st.r;
      root.querySelector("#ls-t").textContent = thr.toFixed(2);
      root.querySelector("#ls-fn").textContent = pct(fn) + " (" + pct(1 - res[0.8]) + ")";
      root.querySelector("#ls-fp").textContent = pct(fp) + " (" + pct(res[0.3]) + ")";
      var t = thr > 0.75 ? "A high threshold: only very close pairs become candidates, so genuine near-duplicates around 0.6–0.8 slip through." :
        thr < 0.35 ? "A low threshold: many loosely related pairs become candidates, and each one costs an exact comparison afterwards." :
          "The curve rises steeply around " + thr.toFixed(2) + ": pairs well above it are almost always found, pairs well below are almost never compared.";
      root.querySelector("#ls-msg").textContent = t;
      api.redraw();
    }
    MK.bind(root, "ls-b", null, function (v) { st.b = v; upd(); });
    MK.bind(root, "ls-r", null, function (v) { st.r = v; upd(); });
    upd();
  }
})();
