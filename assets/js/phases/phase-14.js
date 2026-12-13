/* ==========================================================================
   Phase 14 · Capstone Projects — interactive tools
   - capstone picker, expected-value threshold demo, capacity & cost planner
   - milestone trackers and rubric scorers (saved in localStorage)
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ms-bar{display:flex;align-items:center;gap:12px;margin:14px 0 6px;font:600 12px/1 var(--font-mono);color:var(--muted);letter-spacing:.04em}",
    ".ms-bar .bar{flex:1;height:6px;border-radius:6px;background:var(--surface-3);overflow:hidden}",
    ".ms-bar .bar i{display:block;height:100%;width:0;background:var(--grad-phase);border-radius:6px;transition:width .3s ease}",
    "ol.milestones{list-style:none;padding:0;margin:8px 0 22px;counter-reset:none}",
    "ol.milestones li{position:relative;margin:10px 0;padding:14px 16px 14px 52px;border-radius:12px;background:var(--surface);border:1px solid var(--border);transition:border-color .2s,background .2s}",
    "ol.milestones li.is-done{border-color:rgba(52,211,153,.55);background:color-mix(in srgb,var(--green) 6%,var(--surface))}",
    "ol.milestones li b:first-of-type{color:var(--text)}",
    "ol.milestones .ms-dod{display:block;margin-top:6px;font-size:14px;color:var(--muted)}",
    "ol.milestones .ms-check{position:absolute;left:16px;top:15px;width:22px;height:22px;border-radius:7px;border:1.5px solid var(--border-strong);background:var(--surface-2);cursor:pointer;display:grid;place-items:center;color:transparent;font:800 13px/1 var(--font-sans);transition:all .15s}",
    "ol.milestones .ms-check:hover{border-color:var(--phase)}",
    "ol.milestones li.is-done .ms-check{background:var(--green);border-color:var(--green);color:#06140d}",
    "table.rubric td.lv{cursor:pointer;transition:background .15s,box-shadow .15s;min-width:150px}",
    "table.rubric td.lv:hover{background:rgba(var(--phase-rgb),.07)}",
    "table.rubric td.lv:focus-visible{outline:2px solid var(--phase);outline-offset:-2px}",
    "table.rubric td.lv.is-on{background:rgba(var(--phase-rgb),.16);box-shadow:inset 3px 0 0 var(--phase);color:var(--text)}",
    "table.rubric tbody th{white-space:normal;min-width:130px}",
    "table.rubric tfoot td{font:600 13px/1.5 var(--font-mono);color:var(--text-2);background:var(--surface-2)}",
    "table.rubric tfoot b{color:var(--phase);font-size:16px}",
    ".pk-row{display:grid;grid-template-columns:28px 1fr 120px 70px;gap:12px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:var(--solid);margin:6px 0}",
    ".pk-row .n{font:800 15px/1 var(--font-mono);color:var(--phase);text-align:center}",
    ".pk-row a{color:var(--text);font-weight:650}",
    ".pk-row small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}",
    ".pk-row .bar{height:8px;border-radius:8px;background:var(--surface-3);overflow:hidden}",
    ".pk-row .bar i{display:block;height:100%;background:var(--grad-phase);border-radius:8px;transition:width .3s}",
    ".pk-row .h{font:600 12px/1 var(--font-mono);color:var(--text-2);text-align:right}",
    ".pk-note{font-size:14px;color:var(--text-2);margin:10px 0 0}",
    ".cap-cost{display:flex;height:14px;border-radius:7px;overflow:hidden;background:var(--surface-3);margin:12px 0 4px}",
    ".cap-cost i{display:block;height:100%;transition:width .3s}",
    ".cap-leg{display:flex;flex-wrap:wrap;gap:14px;font-size:12.5px;color:var(--text-2)}",
    ".cap-leg span::before{content:'';display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:var(--c)}",
    ".cap-warn{margin-top:10px;font-size:13.5px;color:var(--amber)}",
    "@media(max-width:720px){.pk-row{grid-template-columns:24px 1fr 56px}.pk-row .bar{display:none}}"
  ]);

  var KEY = "og.capstones.v1";
  function load() { var s = OG.store.get(KEY, null) || {}; s.ms = s.ms || {}; s.rb = s.rb || {}; return s; }
  function save(s) { OG.store.set(KEY, s); }
  var usd = function (v, d) { return "$" + v.toLocaleString("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var num = function (v) { return Math.round(v).toLocaleString("en-US"); };

  OG.onReady(function () { milestones(); rubrics(); picker(); evDemo(); capacity(); });

  /* ======================================================================
     Milestone trackers
     ====================================================================== */
  function milestones() {
    OG.$$("ol.milestones").forEach(function (ol) {
      var cap = ol.getAttribute("data-cap"), items = OG.$$(":scope > li", ol);
      var bar = OG.el("div", { class: "ms-bar" }, '<span class="lbl">Your progress</span><div class="bar"><i></i></div><span class="cnt"></span>');
      ol.parentNode.insertBefore(bar, ol);
      function paint() {
        var st = load(), done = st.ms[cap] || [];
        var n = 0;
        items.forEach(function (li, i) { var on = !!done[i]; li.classList.toggle("is-done", on); li.querySelector(".ms-check").setAttribute("aria-pressed", String(on)); if (on) n++; });
        bar.querySelector("i").style.width = (100 * n / items.length) + "%";
        bar.querySelector(".cnt").textContent = n + " / " + items.length + " milestones";
      }
      items.forEach(function (li, i) {
        var b = OG.el("button", { class: "ms-check", type: "button", "aria-label": "Mark milestone " + (i + 1) + " done" }, "✓");
        b.addEventListener("click", function () {
          var st = load(), arr = st.ms[cap] || []; arr[i] = !arr[i]; st.ms[cap] = arr; save(st); paint();
          window.dispatchEvent(new Event("og:capstones"));
        });
        li.insertBefore(b, li.firstChild);
      });
      paint();
    });
  }

  /* ======================================================================
     Rubric scorers
     ====================================================================== */
  function rubrics() {
    OG.$$("table.rubric").forEach(function (tb) {
      var cap = tb.getAttribute("data-cap"), rows = OG.$$("tbody tr[data-w]", tb);
      var foot = OG.el("tfoot", null, '<tr><td colspan="5"></td></tr>');
      tb.appendChild(foot);
      rows.forEach(function (tr, r) {
        OG.$$("td", tr).slice(1).forEach(function (td, k) {
          td.classList.add("lv"); td.tabIndex = 0; td.setAttribute("role", "button");
          td.title = ["Baseline", "Solid", "Excellent"][k] + ": click if you have reached this level";
          function pick() { var st = load(), arr = st.rb[cap] || []; arr[r] = arr[r] === k + 1 ? 0 : k + 1; st.rb[cap] = arr; save(st); paint(); }
          td.addEventListener("click", pick);
          td.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
        });
      });
      function paint() {
        var lv = load().rb[cap] || [], score = 0, rated = 0;
        rows.forEach(function (tr, r) {
          var w = +tr.getAttribute("data-w"), l = lv[r] || 0;
          OG.$$("td.lv", tr).forEach(function (td, k) { var on = l === k + 1; td.classList.toggle("is-on", on); td.setAttribute("aria-pressed", String(on)); });
          if (l) { rated++; score += w * l / 3; }
        });
        var band = !rated ? "Click the level you have reached in each row." :
          score >= 90 ? "Excellent: a showcase project." : score >= 75 ? "Strong: a portfolio piece worth presenting." :
          score >= 50 ? "Solid: the next column over is your to-do list." : "Getting started: aim for Solid in every row first.";
        foot.querySelector("td").innerHTML = "Your score: <b>" + Math.round(score) + "</b> / 100 · " + rated + " of " + rows.length + " criteria rated · " + band;
      }
      paint();
    });
  }

  /* ======================================================================
     Capstone picker
     ====================================================================== */
  function picker() {
    var CAPS = [
      { id: "churn", n: 1, name: "Churn prediction service", hrs: "25–35 h", h: 30, w: { ml: 3, java: 1, ops: 1, portfolio: 1 } },
      { id: "rag", n: 2, name: "Docs assistant with Spring AI", hrs: "35–50 h", h: 42, w: { java: 3, rag: 3, ops: 1, portfolio: 3 } },
      { id: "agent", n: 3, name: "Support agent with an MCP server", hrs: "35–50 h", h: 42, w: { java: 2, agents: 3, portfolio: 2 } },
      { id: "ft", n: 4, name: "Fine-tuned ticket extractor", hrs: "30–45 h", h: 38, w: { ft: 3, ml: 1, portfolio: 1 } },
      { id: "prod", n: 5, name: "Event-driven document pipeline", hrs: "45–70 h", h: 58, w: { java: 3, ops: 3, rag: 1, portfolio: 2 } }
    ];
    var GOALS = [["ml", "Classic ML depth"], ["java", "Build in Java / Spring"], ["rag", "Search & RAG"], ["agents", "Agents & tools"],
                 ["ft", "Fine-tuning & open models"], ["ops", "Production & operations"], ["portfolio", "Interview portfolio"], ["short", "Limited time (< 40 h)"]];
    var root = MK.mount("demo-pick",
      `<p class="demo-desc">Pick what you want out of the capstones (any number). Each project has a transparent weight from 0 to 3 for each goal; the ranking is the sum. "Limited time" subtracts a penalty that grows with the effort estimate. Your milestone progress from the trackers below is shown too.</p>
       <div class="chips" id="pk-goals"></div><div id="pk-list" style="margin-top:14px"></div><p class="pk-note" id="pk-note"></p>`);
    if (!root) return;
    var sel = { java: true, rag: true };
    var holder = root.querySelector("#pk-goals");
    GOALS.forEach(function (g) {
      var b = OG.el("button", { class: "chip" + (sel[g[0]] ? " is-on" : ""), type: "button", "aria-pressed": String(!!sel[g[0]]) }, g[1]);
      b.addEventListener("click", function () { sel[g[0]] = !sel[g[0]]; b.classList.toggle("is-on", sel[g[0]]); b.setAttribute("aria-pressed", String(sel[g[0]])); upd(); });
      holder.appendChild(b);
    });
    function upd() {
      var st = load();
      var scored = CAPS.map(function (c) {
        var s = 0; Object.keys(sel).forEach(function (k) { if (sel[k] && c.w[k]) s += c.w[k]; });
        if (sel.short) s -= (c.h - 25) / 10;
        return { c: c, s: s };
      });
      var any = Object.keys(sel).some(function (k) { return sel[k]; });
      scored.sort(function (a, b) { return any ? (b.s - a.s) || (a.c.n - b.c.n) : a.c.n - b.c.n; });
      var max = Math.max.apply(null, scored.map(function (x) { return x.s; }).concat([1]));
      root.querySelector("#pk-list").innerHTML = scored.map(function (x, i) {
        var done = (st.ms[x.c.id] || []).filter(Boolean).length;
        return '<div class="pk-row"><span class="n">' + (i + 1) + '</span><div><a href="#cap-' + x.c.id + '">Capstone ' + x.c.n + " · " + OG.esc(x.c.name) + "</a><small>" + x.c.hrs + " · " + done + " of 5 milestones done</small></div>" +
          '<div class="bar"><i style="width:' + Math.max(4, 100 * Math.max(0, x.s) / max) + '%"></i></div><span class="h">' + (any ? x.s.toFixed(1) + " pts" : "in order") + "</span></div>";
      }).join("");
      var top = scored[0].c;
      root.querySelector("#pk-note").innerHTML = !any ? "No goals selected: the default is to build them in order, since each reuses parts of the one before." :
        "Start with <b>Capstone " + top.n + "</b>." + (top.id === "prod" && !(st.ms.rag || []).some(Boolean) ? " It reuses the search index from Capstone 2, so consider building a minimal version of that first." : "") +
        (sel.short ? " With limited time, finish one capstone to the Solid level rather than starting two." : "");
    }
    window.addEventListener("og:capstones", upd);
    upd();
  }

  /* ======================================================================
     Threshold by expected value (Capstone 1)
     ====================================================================== */
  function evDemo() {
    var root = MK.mount("demo-ev",
      `<p class="demo-desc">A synthetic population of 4,000 customers (about 27% churn; illustrative, not the Telco data). Each customer's true risk \\(p\\) is drawn at random, churn is simulated from it, and the model's score is either calibrated (score = \\(p\\)), overconfident or underconfident. The curve shows the profit of calling everyone whose score is above each threshold: every churner reached is worth \\(s \\cdot V\\), every call costs \\(c\\). The dashed line is the analytic cut-off \\(c/(sV)\\).</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="ev-cv"></canvas></div>
         <div class="readout"><div><span>analytic cut-off</span><b id="ev-a"></b></div><div><span>best threshold here</span><b id="ev-b" class="hl"></b></div><div><span>calls at best</span><b id="ev-n"></b></div><div><span>profit at best</span><b id="ev-p"></b></div><div><span>profit using cut-off</span><b id="ev-q"></b></div></div></div>
       <div class="demo-controls">${MK.slider("ev-c", "cost per call c ($)", 5, 100, 5, 30)}${MK.slider("ev-s", "save rate s", 0.1, 0.6, 0.05, 0.3)}${MK.slider("ev-v", "customer value V ($)", 100, 1500, 50, 500)}
         <span class="lbl">model scores</span><div class="chips" id="ev-cal"></div><p class="small muted" id="ev-msg" style="margin:4px 0 0"></p></div></div>`);
    if (!root) return;
    OG.renderMath(root.querySelector(".demo-desc"));
    var N = 4000, r = MK.rng(14), P = [], Y = [];
    for (var i = 0; i < N; i++) { var z = -1.25 + 1.2 * MK.randn(r), p = MK.sigmoid(z); P.push(z); Y.push(r() < p ? 1 : 0); }
    var c = 30, s = 0.3, V = 500, cal = 1;  // cal: logit multiplier (1 calibrated, 2 overconfident, 0.5 underconfident)
    var curve = [], best = null, atCut = 0;
    function compute() {
      var sc = P.map(function (z, i) { return { s: MK.sigmoid(cal * z), y: Y[i] }; }).sort(function (a, b) { return b.s - a.s; });
      var gain = s * V, cum = 0, pts = [];
      best = { t: 1, profit: 0, n: 0 };
      var cut = c / gain; atCut = 0;
      for (var k = 0; k < sc.length; k++) {
        cum += sc[k].y * gain - c;
        if (sc[k].s >= cut) atCut = cum;
        if (cum > best.profit) best = { t: sc[k].s, profit: cum, n: k + 1 };
        if (k % 25 === 0 || k === sc.length - 1) pts.push([sc[k].s, cum]);
      }
      curve = pts;
    }
    compute();
    var api = OG.canvas(root.querySelector("#ev-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 52, R = w - 10, T = 12, B = h - 28;
      var lo = Math.min(0, Math.min.apply(null, curve.map(function (q) { return q[1]; }))), hi = Math.max(1, best.profit) * 1.08;
      var X = function (t) { return L + (R - L) * t; }, Yp = function (v) { return B - (B - T) * (v - lo) / (hi - lo); };
      MK.line(ctx, L, Yp(0), R, Yp(0), pal.gridStrong, 1);
      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (t) { MK.text(ctx, t.toFixed(1), X(t), h - 12, pal.muted, pal, "center", 500, 10); });
      [lo, 0, hi / 2, hi / 1.08].forEach(function (v) { if (v >= lo) MK.text(ctx, (v < 0 ? "−$" : "$") + num(Math.abs(v) / 1000) + "k", L - 6, Yp(v), pal.muted, pal, "right", 500, 10); });
      MK.text(ctx, "threshold →", R, h - 2, pal.muted, pal, "right", 600, 10);
      ctx.beginPath(); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.4;
      curve.forEach(function (q, k) { var x = X(q[0]), y = Yp(q[1]); if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
      var cut = Math.min(1, c / (s * V));
      MK.line(ctx, X(cut), T, X(cut), B, pal.amber, 1.5, [5, 4]);
      MK.text(ctx, "c/(sV)", X(cut) + 4, T + 8, pal.amber, pal, "left", 700, 10);
      MK.dot(ctx, X(best.t), Yp(best.profit), 6, pal.green, pal.bg);
    }, { height: 260 });
    var holder = root.querySelector("#ev-cal");
    [["calibrated", 1], ["overconfident", 2], ["underconfident", 0.5]].forEach(function (o, k) {
      var b = OG.el("button", { class: "chip" + (k === 0 ? " is-on" : ""), type: "button" }, o[0]);
      b.addEventListener("click", function () { OG.$$(".chip", holder).forEach(function (x) { x.classList.toggle("is-on", x === b); }); cal = o[1]; upd(); });
      holder.appendChild(b);
    });
    MK.bind(root, "ev-c", null, function (v) { c = v; upd(); });
    MK.bind(root, "ev-s", function (v) { return v.toFixed(2); }, function (v) { s = v; upd(); });
    MK.bind(root, "ev-v", null, function (v) { V = v; upd(); });
    function upd() {
      compute();
      var cut = c / (s * V);
      root.querySelector("#ev-a").textContent = cut > 1 ? "> 1 (call nobody)" : cut.toFixed(3);
      root.querySelector("#ev-b").textContent = best.n ? best.t.toFixed(3) : "—";
      root.querySelector("#ev-n").textContent = num(best.n);
      root.querySelector("#ev-p").textContent = usd(best.profit);
      root.querySelector("#ev-q").textContent = usd(atCut);
      var lost = best.profit - atCut;
      root.querySelector("#ev-msg").textContent = cut > 1
        ? "Even a certain churner is worth less than the call (s·V < c): the right policy is to call nobody."
        : cal === 1
        ? "Calibrated scores: the analytic cut-off lands close to the best threshold; the small gap is sampling noise."
        : "Miscalibrated scores rank customers exactly as before (same best profit), but the analytic cut-off now lands in the wrong place and leaves " + usd(Math.max(0, lost)) + " on the table. Calibrate first.";
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Capacity and cost planner (Capstone 5)
     ====================================================================== */
  function capacity() {
    var PRICE = { sonnet: [2, 10, "Sonnet 5.5"], opus: [4, 20, "Opus 5.5"], haiku: [0.10, 0.50, "Haiku 5.5"] };
    var root = MK.mount("demo-cap",
      `<p class="demo-desc">Size a Kafka + LLM pipeline from first principles. Little's law gives the calls in flight at peak; listener threads per pod give the pods; each busy thread needs a partition (plus 20% headroom, rounded up to a multiple of 6); tokens per minute must fit your provider's rate limit. Prices are the standard per-million-token prices used throughout this guide; the Batch API halves the price for the share of documents that can wait.</p>
       <div class="demo-split"><div>
         <div class="readout"><div><span>peak rate</span><b id="cp-r"></b></div><div><span>calls in flight</span><b id="cp-l"></b></div><div><span>pods at peak</span><b id="cp-p" class="hl"></b></div><div><span>partitions</span><b id="cp-k" class="hl"></b></div><div><span>KEDA max replicas</span><b id="cp-m"></b></div><div><span>input tokens / min (peak)</span><b id="cp-ti"></b></div><div><span>output tokens / min (peak)</span><b id="cp-to"></b></div><div><span>cost per day</span><b id="cp-c" class="hl"></b></div><div><span>per 1,000 docs</span><b id="cp-k1"></b></div><div><span>per month (30 d)</span><b id="cp-mo"></b></div></div>
         <div class="cap-cost" id="cp-bar"></div><div class="cap-leg" id="cp-leg"></div><p class="cap-warn" id="cp-warn"></p>
       </div><div class="demo-controls">
         ${MK.slider("cp-d", "documents per day", 5000, 500000, 5000, 50000, function (v) { return num(v); })}
         ${MK.slider("cp-f", "peak factor (× average)", 1, 10, 0.5, 5)}
         ${MK.slider("cp-w", "seconds per model call", 1, 30, 0.5, 6)}
         ${MK.slider("cp-t", "listener threads per pod", 1, 16, 1, 4)}
         ${MK.slider("cp-i", "input tokens per document", 500, 20000, 100, 3600, function (v) { return num(v); })}
         ${MK.slider("cp-o", "output tokens per document", 50, 2000, 50, 400)}
         ${MK.slider("cp-h", "share routed to Haiku 5.5", 0, 100, 5, 0, function (v) { return v + "%"; })}
         ${MK.slider("cp-b", "share via Batch API", 0, 100, 5, 0, function (v) { return v + "%"; })}
         <span class="lbl">strong model</span><div class="chips" id="cp-sm"></div>
       </div></div>`);
    if (!root) return;
    var v = { d: 50000, f: 5, w: 6, t: 4, i: 3600, o: 400, h: 0, b: 0, sm: "sonnet" };
    [["cp-d", "d", function (x) { return num(x); }], ["cp-f", "f"], ["cp-w", "w"], ["cp-t", "t"], ["cp-i", "i", function (x) { return num(x); }], ["cp-o", "o"],
     ["cp-h", "h", function (x) { return x + "%"; }], ["cp-b", "b", function (x) { return x + "%"; }]].forEach(function (a) {
      MK.bind(root, a[0], a[2] || null, function (x) { v[a[1]] = x; upd(); });
    });
    var holder = root.querySelector("#cp-sm");
    ["sonnet", "opus"].forEach(function (m, k) {
      var b = OG.el("button", { class: "chip" + (k === 0 ? " is-on" : ""), type: "button" }, PRICE[m][2]);
      b.addEventListener("click", function () { OG.$$(".chip", holder).forEach(function (x) { x.classList.toggle("is-on", x === b); }); v.sm = m; upd(); });
      holder.appendChild(b);
    });
    function perDoc(m) { return v.i * PRICE[m][0] / 1e6 + v.o * PRICE[m][1] / 1e6; }
    function upd() {
      var rate = v.d * v.f / 86400, inflight = rate * v.w;
      var pods = Math.max(1, Math.ceil(inflight / v.t));
      var parts = Math.max(6, Math.ceil(pods * v.t * 1.2 / 6) * 6);
      var kedaMax = Math.floor(parts / v.t);
      var disc = 1 - 0.5 * v.b / 100;
      var nH = v.d * v.h / 100, nS = v.d - nH;
      var cH = nH * perDoc("haiku") * disc, cS = nS * perDoc(v.sm) * disc, total = cH + cS;
      var $ = function (id) { return root.querySelector(id); };
      $("#cp-r").textContent = rate.toFixed(2) + " /s";
      $("#cp-l").textContent = inflight.toFixed(1);
      $("#cp-p").textContent = num(pods);
      $("#cp-k").textContent = num(parts);
      $("#cp-m").textContent = num(kedaMax);
      $("#cp-ti").textContent = num(rate * v.i * 60);
      $("#cp-to").textContent = num(rate * v.o * 60);
      $("#cp-c").textContent = usd(total, total < 100 ? 2 : 0);
      $("#cp-k1").textContent = usd(1000 * total / v.d, 2);
      $("#cp-mo").textContent = usd(total * 30);
      var pal = OG.palette();
      $("#cp-bar").innerHTML = total > 0 ? '<i style="width:' + (100 * cS / total) + "%;background:" + pal.phase + '"></i><i style="width:' + (100 * cH / total) + "%;background:" + pal.cyan + '"></i>' : "";
      $("#cp-leg").innerHTML = '<span style="--c:' + pal.phase + '">' + PRICE[v.sm][2] + ": " + usd(cS, cS < 100 ? 2 : 0) + "/day</span>" + '<span style="--c:' + pal.cyan + '">Haiku 5.5: ' + usd(cH, cH < 100 ? 2 : 0) + "/day</span>";
      var warn = [];
      if (v.b > 0) warn.push("Batch results can take up to 24 hours: only route documents that are not on the urgent path.");
      if (v.h > 0) warn.push("Routing to Haiku is only valid for document types where it passes your golden set.");
      if (pods * v.t > parts) warn.push("More threads than partitions: some would sit idle.");
      $("#cp-warn").textContent = warn.join(" ");
    }
    upd();
  }
})();
