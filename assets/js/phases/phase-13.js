/* ==========================================================================
   Phase 13 · LLMOps: Production & Deployment — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".demo-split.split-r{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)}@media(max-width:900px){.demo-split.split-r{grid-template-columns:1fr}}",
    ".stages{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:12px 0}",
    ".stage{padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--solid);font:600 12.5px/1.2 var(--font-mono);color:var(--muted);transition:all .3s}",
    ".stage.run{border-color:var(--amber);color:var(--amber);box-shadow:0 0 14px rgba(251,191,36,.25)}",
    ".stage.ok{border-color:var(--green);color:var(--green)}.stage.fail{border-color:var(--red);color:var(--red);background:rgba(248,113,113,.08)}",
    ".stage.skip{opacity:.4;text-decoration:line-through}",
    ".stages .sep{color:var(--faint)}",
    ".ev-tab{width:100%;border-collapse:collapse;font:13px/1.4 var(--font-mono);margin-top:8px}",
    ".ev-tab th,.ev-tab td{padding:7px 10px;border-bottom:1px solid var(--border);text-align:right}",
    ".ev-tab th:first-child,.ev-tab td:first-child{text-align:left}",
    ".ev-tab th{color:var(--muted);font-weight:600;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase}",
    ".span-attr{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font:12.5px/1.5 var(--font-mono);margin-top:10px;padding:12px 14px;border-radius:12px;background:var(--code-bg);color:var(--code-text);border:1px solid var(--border)}",
    ".span-attr span:nth-child(odd){color:#8c93b0}",
    ".cq{display:grid;grid-template-columns:1fr 1fr 64px 92px;gap:10px;align-items:center;padding:8px 12px;border-radius:10px;background:var(--solid);border:1px solid var(--border);margin:5px 0;font-size:13px}",
    ".cq .sim{font:700 12.5px/1 var(--font-mono);text-align:right}",
    ".cq .res{font:700 11.5px/1.2 var(--font-mono);text-align:right}",
    ".cq.hit-ok{border-color:var(--green)}.cq.hit-bad{border-color:var(--red);background:rgba(248,113,113,.07)}",
    ".cq small{display:block;color:var(--muted);font-size:11px;margin-top:2px}",
    "@media(max-width:720px){.cq{grid-template-columns:1fr 1fr}}",
    ".costbar{display:flex;height:30px;border-radius:9px;overflow:hidden;border:1px solid var(--border);background:var(--solid)}",
    ".costbar i{display:block;height:100%;transition:width .35s}"
  ]);
  OG.onReady(function () { batch(); breakeven(); gate(); trace(); cache(); resil(); cost(); kafka(); drift(); });
  var fp = function (v) { return v < 1 ? v.toFixed(2) : String(v); };
  var money = function (v) { return v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1e4 ? "$" + Math.round(v / 1000) + "k" : v >= 100 ? "$" + Math.round(v).toLocaleString() : "$" + v.toFixed(2); };

  /* ======================================================================
     Batching simulator
     ====================================================================== */
  function batch() {
    var root = MK.mount("demo-batch",
      `<p class="demo-desc">Each row is a batch slot on one GPU; each colored bar is a request generating tokens, one decode step per column. Gray hatching is a slot doing nothing. Requests arrive over time with varying output lengths. Compare how the two schedulers use the same GPU. <i class="muted">(Discrete-step simulation; real servers also batch prefill and are limited by KV-cache memory.)</i></p>
      <div class="chips" id="bt-m"></div>
      <div class="demo-stage" style="margin-top:12px"><canvas id="bt-cv"></canvas></div>
      <div class="grid-3" style="margin:12px 0 0">${MK.slider("bt-b", "batch slots", 2, 8, 1, 4)}${MK.slider("bt-v", "output length variability", 0, 1, 0.05, 0.7, function (v) { return v < 0.3 ? "low" : v < 0.7 ? "medium" : "high"; })}${MK.slider("bt-r", "arrival rate", 0.1, 0.6, 0.02, 0.3, function (v) { return v.toFixed(2) + " req/step"; })}</div>
      <div class="readout"><div><span>slot utilization</span><b id="bt-u" class="hl"></b></div><div><span>tokens / step</span><b id="bt-t"></b></div><div><span>requests completed</span><b id="bt-c"></b></div><div><span>mean latency</span><b id="bt-l"></b></div></div>
      <div class="note-line" id="bt-n"></div>`);
    if (!root) return;
    var T = 120, S = { mode: "cont", B: 4, v: 0.7, r: 0.3 };
    function reqs() {
      var g = MK.rng(21), out = [], t = 0, id = 0;
      while (t < T) { t += -Math.log(1 - g()) / S.r; if (t >= T) break; var base = 16, len = Math.max(2, Math.round(base * Math.exp(S.v * 0.9 * MK.randn(g)))); out.push({ id: id++, arr: Math.floor(t), len: Math.min(len, 70) }); }
      return out;
    }
    function sim(mode) {
      var R = reqs(), q = [], slots = new Array(S.B).fill(null), grid = [], ri = 0, busy = 0, done = [], batchLeft = 0;
      for (var t = 0; t < T; t++) {
        while (ri < R.length && R[ri].arr <= t) q.push({ r: R[ri++], left: 0 });
        if (mode === "cont") { for (var s = 0; s < S.B; s++) if (!slots[s] && q.length) { var x = q.shift(); x.left = x.r.len; x.start = t; slots[s] = x; } }
        else if (slots.every(function (z) { return !z; }) && q.length) { for (s = 0; s < S.B && q.length; s++) { x = q.shift(); x.left = x.r.len; x.start = t; slots[s] = x; } batchLeft = Math.max.apply(null, slots.map(function (z) { return z ? z.left : 0; })); }
        var col = [];
        for (s = 0; s < S.B; s++) {
          var z = slots[s];
          if (z && z.left > 0) { col.push(z.r.id); busy++; z.left--; if (z.left === 0) { done.push(t + 1 - z.r.arr); if (mode === "cont") slots[s] = null; else slots[s] = { r: z.r, left: -1, finished: true }; } }
          else col.push(z && z.finished ? -2 : -1);
        }
        if (mode === "static") { batchLeft--; if (batchLeft <= 0) for (s = 0; s < S.B; s++) slots[s] = null; }
        grid.push(col);
      }
      return { grid: grid, util: busy / (T * S.B), tps: busy / T, done: done.length, lat: done.length ? MK.mean(done) : 0, total: R.length };
    }
    var api = OG.canvas(root.querySelector("#bt-cv"), function (ctx, w, h) {
      var pal = OG.palette(), R = sim(S.mode), L = 54, cw = (w - L - 10) / T, rh = Math.min(30, (h - 28) / S.B);
      for (var s = 0; s < S.B; s++) {
        var y = 8 + s * rh;
        MK.text(ctx, "slot " + (s + 1), 6, y + rh / 2 + 4, pal.muted, pal, "left", 600, 10.5);
        for (var t = 0; t < T; t++) {
          var v = R.grid[t][s], x = L + t * cw;
          if (v >= 0) { ctx.fillStyle = MK.cls(v, 0.85); ctx.fillRect(x, y + 2, cw + 0.4, rh - 4); }
          else { ctx.fillStyle = v === -2 ? "rgba(248,113,113,.18)" : "rgba(128,128,128,.10)"; ctx.fillRect(x, y + 2, cw + 0.4, rh - 4); if ((t + s) % 3 === 0) { ctx.strokeStyle = "rgba(128,128,128,.25)"; ctx.beginPath(); ctx.moveTo(x, y + rh - 2); ctx.lineTo(x + cw * 2, y + 2); ctx.stroke(); } }
        }
      }
      MK.text(ctx, "decode step →", w - 10, 8 + S.B * rh + 16, pal.muted, pal, "right", 500, 10.5);
      if (S.mode === "static") MK.text(ctx, "pink = finished, waiting for the batch's longest request", L, 8 + S.B * rh + 16, pal.red, pal, "left", 600, 10.5);
    }, { height: 200 });
    function upd() {
      var A = sim(S.mode), C = sim("cont"), St = sim("static");
      root.querySelector("#bt-u").textContent = MK.pct(A.util, 0); root.querySelector("#bt-t").textContent = A.tps.toFixed(2);
      root.querySelector("#bt-c").textContent = A.done + " / " + A.total; root.querySelector("#bt-l").textContent = A.lat.toFixed(0) + " steps";
      root.querySelector("#bt-n").innerHTML = "Same arrivals, same GPU: continuous batching completes <b>" + C.done + "</b> requests at " + MK.pct(C.util, 0) + " utilization; static batching completes <b>" + St.done + "</b> at " + MK.pct(St.util, 0) + "." + (S.v > 0.5 ? " Higher length variability makes static batching worse, since one long request holds the whole batch hostage." : " With similar lengths the gap narrows.");
      api.redraw();
    }
    MK.chips(root.querySelector("#bt-m"), [{ label: "continuous batching", value: "cont" }, { label: "static batching", value: "static" }], "cont", function (v) { S.mode = v; upd(); });
    MK.bind(root, "bt-b", null, function (v) { S.B = v; api.resize ? api.resize() : 0; upd(); });
    MK.bind(root, "bt-v", function (v) { return v < 0.3 ? "low" : v < 0.7 ? "medium" : "high"; }, function (v) { S.v = v; upd(); });
    MK.bind(root, "bt-r", function (v) { return v.toFixed(2) + " req/step"; }, function (v) { S.r = v; upd(); });
    upd();
  }

  /* ======================================================================
     Break-even calculator
     ====================================================================== */
  function breakeven() {
    var API = { haiku: { n: "Claude Haiku 5.5", i: 0.10, o: 0.50 }, sonnet: { n: "Claude Sonnet 5.5", i: 2, o: 10 }, opus: { n: "Claude Opus 5.5", i: 4, o: 20 } };
    var root = MK.mount("demo-breakeven",
      `<p class="demo-desc">Compare an API bill with running an open model on your own GPUs. API prices are late-2026 list prices with 4 input tokens per output token; the GPU figures are <b>your assumptions</b> (real throughput depends heavily on model size, hardware, prompt lengths and concurrency). Ops cost covers the engineering time to run it. <i class="muted">(Illustrative model; it ignores quality differences, which you must measure with evals.)</i></p>
      <span class="lbl">compare against</span><div class="chips" id="be-m"></div>
      <div class="demo-split split-r" style="margin-top:12px"><div class="demo-controls" style="margin-top:0">
        ${MK.slider("be-v", "monthly volume", 1, 4, 0.01, 2.6, function (v) { return fmtTok(Math.pow(10, v) * 1e6); })}
        ${MK.slider("be-g", "GPU price ($/hour)", 0.5, 6, 0.1, 2, function (v) { return "$" + v.toFixed(2); })}
        ${MK.slider("be-t", "throughput per GPU (tokens/s)", 300, 6000, 100, 2000)}
        ${MK.slider("be-u", "average utilization", 0.1, 0.9, 0.05, 0.5, MK.pct)}
        ${MK.slider("be-o", "ops cost ($/month)", 0, 20000, 500, 4000, function (v) { return "$" + v.toLocaleString(); })}
      </div><div><div class="demo-stage"><canvas id="be-cv"></canvas></div></div></div>
      <div class="readout"><div><span>API cost / month</span><b id="be-a"></b></div><div><span>self-host / month</span><b id="be-s"></b></div><div><span>GPUs needed</span><b id="be-n"></b></div><div><span>break-even volume</span><b id="be-x" class="hl"></b></div></div>
      <div class="note-line" id="be-note"></div>`);
    if (!root) return;
    function fmtTok(t) { return t >= 1e9 ? (t / 1e9).toFixed(t >= 1e10 ? 0 : 1) + "B tokens" : Math.round(t / 1e6) + "M tokens"; }
    var S = { m: "sonnet", v: Math.pow(10, 2.6), g: 2, t: 2000, u: 0.5, o: 4000 };
    function blended() { var p = API[S.m]; return (4 * p.i + p.o) / 5; }
    function apiCost(mtok) { return mtok * blended(); }
    function cap() { return S.t * S.u * 3600 * 730 / 1e6; }
    function gpus(mtok) { return Math.max(1, Math.ceil(mtok / cap())); }
    function selfCost(mtok) { return gpus(mtok) * S.g * 730 + S.o; }
    function breakEven() { for (var e = 0; e <= 5; e += 0.005) { var m = Math.pow(10, e); if (selfCost(m) <= apiCost(m)) return m; } return null; }
    var api = OG.canvas(root.querySelector("#be-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 58, R = w - 12, Tp = 14, Bm = h - 28, x0 = 0, x1 = 4;
      var X = function (e) { return L + (R - L) * (e - x0) / (x1 - x0); }, ymax = Math.max(apiCost(1e4), selfCost(1e4)), lmax = Math.log10(ymax), lmin = 0;
      var Y = function (c) { return Bm - (Bm - Tp) * (Math.log10(Math.max(c, 1)) - lmin) / (lmax - lmin); };
      for (var e = 0; e <= 4; e++) { MK.line(ctx, X(e), Tp, X(e), Bm, pal.grid, 1); MK.text(ctx, fmtTok(Math.pow(10, e) * 1e6).replace(" tokens", ""), X(e), h - 10, pal.muted, pal, "center", 500, 10); }
      for (var c = 1; c <= Math.ceil(lmax); c += (lmax > 5 ? 2 : 1)) { MK.line(ctx, L, Y(Math.pow(10, c)), R, Y(Math.pow(10, c)), pal.grid, 1); MK.text(ctx, money(Math.pow(10, c)), L - 6, Y(Math.pow(10, c)) + 4, pal.muted, pal, "right", 500, 10); }
      function plot(fn, col, wd) { ctx.beginPath(); for (var i = 0; i <= 300; i++) { var ee = x0 + (x1 - x0) * i / 300, yy = Y(fn(Math.pow(10, ee))); i ? ctx.lineTo(X(ee), yy) : ctx.moveTo(X(ee), yy); } ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.stroke(); }
      plot(apiCost, pal.blue, 2.6); plot(selfCost, pal.phase, 2.6);
      var be = breakEven(); if (be) { MK.line(ctx, X(Math.log10(be)), Tp, X(Math.log10(be)), Bm, pal.gold, 1.5, [5, 4]); MK.text(ctx, "break-even", X(Math.log10(be)) + 5, Tp + 10, pal.gold, pal, "left", 700, 10.5); }
      MK.dot(ctx, X(Math.log10(S.v)), Y(apiCost(S.v)), 5.5, pal.blue, pal.bg); MK.dot(ctx, X(Math.log10(S.v)), Y(selfCost(S.v)), 5.5, pal.phase, pal.bg);
      MK.text(ctx, "API · " + API[S.m].n, L + 6, Tp + 12, pal.blue, pal, "left", 700, 11); MK.text(ctx, "self-hosted open model", L + 6, Tp + 28, pal.phase, pal, "left", 700, 11);
    }, { height: 300 });
    function upd() {
      var a = apiCost(S.v), s = selfCost(S.v), be = breakEven();
      root.querySelector("#be-a").textContent = money(a); root.querySelector("#be-s").textContent = money(s);
      root.querySelector("#be-n").textContent = gpus(S.v); root.querySelector("#be-x").textContent = be ? fmtTok(be * 1e6) : "none < 10B";
      root.querySelector("#be-note").innerHTML = "Blended API price: <b>$" + blended().toFixed(2) + "</b> per million tokens. One GPU at these settings serves about <b>" + fmtTok(cap() * 1e6) + "/month</b>, a raw cost of $" + (S.g * 730 / cap()).toFixed(2) + " per million tokens before ops. " + (a < s ? '<span class="ok">At this volume the API is cheaper.</span>' : '<span class="warn-t">At this volume self-hosting is cheaper on paper</span>, if the open model is good enough for the task and you can keep the GPUs busy.') + (S.m === "haiku" ? " Small API models are priced so low that self-hosting rarely wins on cost alone." : "");
      api.redraw();
    }
    MK.chips(root.querySelector("#be-m"), Object.keys(API).map(function (k) { return { label: API[k].n + " ($" + fp(API[k].i) + " / $" + fp(API[k].o) + ")", value: k }; }), "sonnet", function (v) { S.m = v; upd(); });
    MK.bind(root, "be-v", function (v) { return fmtTok(Math.pow(10, v) * 1e6); }, function (v) { S.v = Math.pow(10, v); upd(); });
    MK.bind(root, "be-g", function (v) { return "$" + v.toFixed(2); }, function (v) { S.g = v; upd(); });
    MK.bind(root, "be-t", null, function (v) { S.t = v; upd(); });
    MK.bind(root, "be-u", MK.pct, function (v) { S.u = v; upd(); });
    MK.bind(root, "be-o", function (v) { return "$" + v.toLocaleString(); }, function (v) { S.o = v; upd(); });
    upd();
  }

  /* ======================================================================
     Eval-gated release pipeline
     ====================================================================== */
  function gate() {
    var CATS = ["billing", "technical", "account", "refusals", "multilingual"], BASE = [0.88, 0.84, 0.91, 0.95, 0.79];
    var CH = {
      cite: { n: "prompt v4: require citations", d: [0.02, 0.03, 0.01, 0.0, 0.01], cost: 1.06, lat: 1.08, canary: 0.92 },
      cheap: { n: "switch to a cheaper model", d: [-0.01, -0.06, -0.01, -0.02, -0.09], cost: 0.35, lat: 0.7, canary: 1.3 },
      chunk: { n: "new chunking (1,200 tokens)", d: [0.01, 0.04, -0.05, 0.0, 0.0], cost: 1.25, lat: 1.1, canary: 1.05 },
      typo: { n: "fix a typo in the system prompt", d: [0.0, 0.01, -0.01, 0.0, 0.0], cost: 1.0, lat: 1.0, canary: 1.0 }
    };
    var root = MK.mount("demo-gate",
      `<p class="demo-desc">Pick a change and press <b>Run pipeline</b>. The eval stage scores the golden set by category against the current production baseline; the gate applies the thresholds you set. If the gate passes, a 5% canary compares the live thumbs-down rate before promotion. <i class="muted">(Scripted scores for illustration.)</i></p>
      <span class="lbl">change under test</span><div class="chips" id="gt-c"></div>
      <div class="grid-3" style="margin:10px 0 0">${MK.slider("gt-min", "min overall score", 0.8, 0.9, 0.005, 0.85, function (v) { return v.toFixed(3); })}${MK.slider("gt-drop", "max drop per category", 0.01, 0.1, 0.005, 0.03, function (v) { return (v * 100).toFixed(1) + " pts"; })}${MK.slider("gt-cost", "cost budget vs. prod", 1, 1.5, 0.05, 1.2, function (v) { return "×" + v.toFixed(2); })}</div>
      <div class="stages" id="gt-s"></div>
      <div class="btn-row"><button class="btn primary" id="gt-run" type="button">▶ Run pipeline</button></div>
      <div class="grid-2" style="margin-top:12px"><div><table class="ev-tab" id="gt-t"></table></div><div id="gt-r"></div></div>`);
    if (!root) return;
    var S = { c: "cite", min: 0.85, drop: 0.03, cost: 1.2 }, ST = ["checkout", "unit tests", "build image", "eval suite", "gate", "canary 5%", "promote"], tm = null;
    function evalRes() {
      var C = CH[S.c], sc = BASE.map(function (b, i) { return Math.min(0.99, b + C.d[i]); }), ov = MK.mean(sc), reasons = [];
      if (ov < S.min) reasons.push("overall " + ov.toFixed(3) + " < " + S.min.toFixed(3));
      sc.forEach(function (s, i) { if (BASE[i] - s > S.drop + 1e-9) reasons.push(CATS[i] + " dropped " + ((BASE[i] - s) * 100).toFixed(0) + " pts"); });
      if (C.cost > S.cost + 1e-9) reasons.push("cost ×" + C.cost.toFixed(2) + " over budget ×" + S.cost.toFixed(2));
      return { sc: sc, ov: ov, reasons: reasons };
    }
    function table(show) {
      var E = evalRes();
      root.querySelector("#gt-t").innerHTML = "<tr><th>category</th><th>prod</th><th>candidate</th><th>Δ</th></tr>" + CATS.map(function (c, i) { var d = E.sc[i] - BASE[i], bad = -d > S.drop + 1e-9; return "<tr><td>" + c + "</td><td>" + BASE[i].toFixed(2) + "</td><td>" + (show ? E.sc[i].toFixed(2) : "…") + '</td><td class="' + (show ? (bad ? "bad" : d > 0.005 ? "ok" : "") : "") + '">' + (show ? (d >= 0 ? "+" : "") + (d * 100).toFixed(0) : "") + "</td></tr>"; }).join("") + "<tr><td><b>overall</b></td><td>" + MK.mean(BASE).toFixed(3) + "</td><td><b>" + (show ? E.ov.toFixed(3) : "…") + "</b></td><td></td></tr><tr><td>cost / request</td><td>×1.00</td><td>" + (show ? "×" + CH[S.c].cost.toFixed(2) : "…") + "</td><td></td></tr><tr><td>p95 latency</td><td>×1.00</td><td>" + (show ? "×" + CH[S.c].lat.toFixed(2) : "…") + "</td><td></td></tr>";
    }
    function stages(k, fail) { root.querySelector("#gt-s").innerHTML = ST.map(function (s, i) { var c = i < k ? "ok" : i === k ? (fail ? "fail" : "run") : (fail && i > k ? "skip" : ""); return '<span class="stage ' + c + '">' + (i < k ? "✓ " : i === k && fail ? "✗ " : "") + s + "</span>"; }).join('<span class="sep">→</span>'); }
    function reset() { clearInterval(tm); stages(-1); table(false); root.querySelector("#gt-r").innerHTML = '<div class="note-line" style="margin-top:0">Press Run pipeline to evaluate <b>' + CH[S.c].n + "</b>.</div>"; }
    function run() {
      clearInterval(tm); var k = 0, E = evalRes(), C = CH[S.c];
      stages(0); table(false);
      tm = setInterval(function () {
        if (k === 3) table(true);
        if (k === 4 && E.reasons.length) { clearInterval(tm); stages(4, true); root.querySelector("#gt-r").innerHTML = '<div class="callout danger" style="margin:0"><span class="callout-title">Gate failed: build blocked</span><ul style="margin:6px 0 0;padding-left:18px">' + E.reasons.map(function (r) { return "<li>" + r + "</li>"; }).join("") + "</ul><p style=\"margin-top:8px\">Nothing reached users. Fix the regression or consciously adjust the thresholds in review.</p></div>"; return; }
        if (k === 5) { var tdr = 0.062 * C.canary; if (C.canary > 1.15) { clearInterval(tm); stages(5, true); root.querySelector("#gt-r").innerHTML = '<div class="callout danger" style="margin:0"><span class="callout-title">Canary rolled back</span><p>Thumbs-down rate on 5% of traffic rose from 6.2% to ' + (tdr * 100).toFixed(1) + "%. Offline evals passed, but real users disagreed: add the failing conversations to the golden set.</p></div>"; return; } }
        k++; stages(k);
        if (k >= ST.length) { clearInterval(tm); stages(ST.length); root.querySelector("#gt-r").innerHTML = '<div class="callout key" style="margin:0"><span class="callout-title">Promoted to 100% ✓</span><p>Overall ' + E.ov.toFixed(3) + ", no category regressed beyond " + (S.drop * 100).toFixed(1) + " pts, cost ×" + C.cost.toFixed(2) + ", canary thumbs-down " + (6.2 * C.canary).toFixed(1) + "% (prod 6.2%). Prompt version and model ID are logged with every request.</p></div>"; }
      }, 520);
    }
    MK.chips(root.querySelector("#gt-c"), Object.keys(CH).map(function (k) { return { label: CH[k].n, value: k }; }), "cite", function (v) { S.c = v; reset(); });
    MK.bind(root, "gt-min", function (v) { return v.toFixed(3); }, function (v) { S.min = v; reset(); });
    MK.bind(root, "gt-drop", function (v) { return (v * 100).toFixed(1) + " pts"; }, function (v) { S.drop = v; reset(); });
    MK.bind(root, "gt-cost", function (v) { return "×" + v.toFixed(2); }, function (v) { S.cost = v; reset(); });
    root.querySelector("#gt-run").addEventListener("click", run);
    reset();
  }

  /* ======================================================================
     Trace explorer + latency distribution
     ====================================================================== */
  function trace() {
    var SP = [
      { n: "POST /chat", k: "http", a: 0, b: 3420, d: 0, attr: { "http.route": "/chat", "http.status_code": 200, "user.tier": "pro", "prompt.version": "support-v4" } },
      { n: "guardrail.input", k: "task", a: 10, b: 95, d: 1, attr: { "pii.redacted": 2, "injection.score": 0.03 } },
      { n: "embed query", k: "embedding", a: 95, b: 150, d: 1, attr: { "gen_ai.request.model": "embedding-model", "gen_ai.usage.input_tokens": 18 } },
      { n: "vector.search", k: "retrieval", a: 150, b: 214, d: 1, attr: { "db.system": "postgresql (pgvector)", "k": 20, "top_score": 0.83 } },
      { n: "rerank", k: "retrieval", a: 214, b: 390, d: 1, attr: { "candidates": 20, "kept": 5 } },
      { n: "llm.chat #1", k: "llm", a: 390, b: 1480, d: 1, ttft: 820, attr: { "gen_ai.request.model": "claude-opus-5-5", "gen_ai.usage.input_tokens": 6120, "gen_ai.usage.cache_read_input_tokens": 4800, "gen_ai.usage.output_tokens": 86, "finish_reason": "tool_use", "cost_usd": 0.0080 } },
      { n: "tool get_order_status", k: "tool", a: 1480, b: 1745, d: 1, attr: { "tool.args": "{\"order_id\": 4812}", "http.status_code": 200 } },
      { n: "llm.chat #2", k: "llm", a: 1745, b: 3290, d: 1, ttft: 2190, attr: { "gen_ai.request.model": "claude-opus-5-5", "gen_ai.usage.input_tokens": 6290, "gen_ai.usage.cache_read_input_tokens": 6100, "gen_ai.usage.output_tokens": 212, "finish_reason": "end_turn", "cost_usd": 0.0062 } },
      { n: "guardrail.output", k: "task", a: 3290, b: 3405, d: 1, attr: { "urls.stripped": 0, "schema.valid": true } }
    ];
    var COL = { http: "--muted", task: "--violet", embedding: "--cyan", retrieval: "--blue", llm: "--phase", tool: "--amber" };
    var root = MK.mount("demo-trace",
      `<p class="demo-desc"><b>Top:</b> the waterfall of one agent request. Click a span to see its attributes (GenAI attribute names follow OpenTelemetry conventions where they exist). <b>Bottom:</b> latency of 2,000 such requests: shape the tail and see what p50 hides. <i class="muted">(Simulated trace and distribution; costs computed from Opus 5.5 list prices.)</i></p>
      <div class="demo-stage"><canvas id="tc-cv"></canvas></div>
      <div class="span-attr" id="tc-a"></div>
      <div class="demo-split split-r" style="margin-top:16px"><div class="demo-controls" style="margin-top:0">
        ${MK.slider("tc-tool", "requests needing a tool call", 0, 1, 0.05, 0.4, MK.pct)}
        ${MK.slider("tc-loop", "agent runs that loop (3+ LLM calls)", 0, 0.2, 0.01, 0.05, MK.pct)}
        ${MK.slider("tc-out", "mean output tokens", 100, 1200, 50, 300)}
      </div><div><div class="demo-stage"><canvas id="tc-h"></canvas></div></div></div>
      <div class="readout"><div><span>p50</span><b id="tc-50"></b></div><div><span>p95</span><b id="tc-95" class="hl"></b></div><div><span>p99</span><b id="tc-99"></b></div><div><span>mean cost / request</span><b id="tc-c"></b></div></div>`);
    if (!root) return;
    var S = { sel: 5, tool: 0.4, loop: 0.05, out: 300 }, hits = [];
    var api = OG.canvas(root.querySelector("#tc-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = Math.min(170, w * 0.32), R = w - 14, rh = (h - 30) / SP.length, X = function (t) { return L + (R - L) * t / 3420; };
      hits = [];
      for (var g = 0; g <= 3000; g += 500) { MK.line(ctx, X(g), 4, X(g), h - 22, pal.grid, 1); MK.text(ctx, g + " ms", X(g), h - 7, pal.muted, pal, "center", 500, 10); }
      SP.forEach(function (s, i) {
        var y = 6 + i * rh, col = OG.cssVar(COL[s.k]) || pal.phase; if (s.k === "llm") col = pal.phase;
        if (i === S.sel) { ctx.fillStyle = pal.phaseA(.1); ctx.fillRect(0, y, w, rh); }
        MK.text(ctx, (s.d ? "  └ " : "") + s.n, 6, y + rh / 2 + 4, i === S.sel ? pal.text : pal.text2, pal, "left", i === S.sel ? 700 : 500, 11);
        ctx.fillStyle = col; ctx.globalAlpha = i === S.sel ? 1 : 0.8; ctx.beginPath(); var bx = X(s.a), bw = Math.max(3, X(s.b) - X(s.a));
        if (ctx.roundRect) ctx.roundRect(bx, y + rh * 0.22, bw, rh * 0.56, 4); else ctx.rect(bx, y + rh * 0.22, bw, rh * 0.56); ctx.fill(); ctx.globalAlpha = 1;
        if (s.ttft) { MK.line(ctx, X(s.ttft), y + 2, X(s.ttft), y + rh - 2, pal.text, 2); MK.text(ctx, "TTFT", X(s.ttft) + 3, y + rh * 0.22 - 1, pal.text, pal, "left", 700, 9); }
        var room = X(s.b) + 52 <= R, inside = !room && bw > 60; MK.text(ctx, (s.b - s.a) + " ms", room ? X(s.b) + 4 : inside ? X(s.b) - 6 : X(s.a) - 5, y + rh / 2 + 4, inside ? pal.bg : pal.muted, pal, room ? "left" : "right", inside ? 700 : 500, 10);
        hits.push([y, y + rh]);
      });
    }, { height: 300 });
    root.querySelector("#tc-cv").addEventListener("click", function (e) { var r = e.target.getBoundingClientRect(), y = e.clientY - r.top; hits.forEach(function (hh, i) { if (y >= hh[0] && y < hh[1]) S.sel = i; }); attrs(); api.redraw(); });
    root.querySelector("#tc-cv").style.cursor = "pointer";
    function attrs() { var s = SP[S.sel], A = Object.assign({ "span.kind": s.k, "duration_ms": s.b - s.a }, s.attr); root.querySelector("#tc-a").innerHTML = Object.keys(A).map(function (k) { return "<span>" + k + "</span><span>" + OG.esc(String(A[k])) + "</span>"; }).join(""); }
    function sample() {
      var g = MK.rng(77), lat = [], cost = 0, N = 2000;
      for (var i = 0; i < N; i++) {
        var calls = 1 + (g() < S.tool ? 1 : 0); if (g() < S.loop) calls += 2 + Math.floor(g() * 4);
        var t = 0.35 + 0.1 * g();
        for (var c = 0; c < calls; c++) { var out = S.out * Math.exp(0.6 * MK.randn(g)) / (c < calls - 1 ? 3 : 1); t += 0.45 + 0.15 * g() + out * 0.008; if (c < calls - 1) t += 0.15 + 0.4 * g(); cost += (1200 * 4 + 4800 * 0.2 + out * 20) / 1e6; }
        if (g() < 0.01) t += 2 + 6 * g();
        lat.push(t);
      }
      lat.sort(function (a, b) { return a - b; });
      return { lat: lat, q: function (p) { return lat[Math.min(N - 1, Math.floor(p * N))]; }, cost: cost / N };
    }
    var D = sample();
    var hapi = OG.canvas(root.querySelector("#tc-h"), function (ctx, w, h) {
      var pal = OG.palette(), L = 12, R = w - 12, B = h - 24, mx = Math.min(40, Math.max(12, D.q(0.995) * 1.1)), nb = 60, bins = new Array(nb).fill(0);
      D.lat.forEach(function (v) { var k = Math.min(nb - 1, Math.floor(v / mx * nb)); bins[k]++; });
      var top = Math.max.apply(null, bins), bw = (R - L) / nb;
      bins.forEach(function (b, k) { ctx.fillStyle = pal.phaseA(.55); var bh = (B - 16) * b / top; ctx.fillRect(L + k * bw + 0.5, B - bh, bw - 1, bh); });
      [["p50", 0.5, pal.text], ["p95", 0.95, pal.amber], ["p99", 0.99, pal.red]].forEach(function (p, i) { var x = L + (R - L) * D.q(p[1]) / mx; MK.line(ctx, x, 14, x, B, p[2], 1.8, [4, 3]); MK.text(ctx, p[0], x + 3, 12 + i * 12, p[2], pal, "left", 700, 10.5); });
      for (var s = 0; s <= mx; s += mx > 24 ? 10 : 5) MK.text(ctx, s + "s", L + (R - L) * s / mx, h - 7, pal.muted, pal, "center", 500, 10);
    }, { height: 200 });
    function upd() { D = sample(); root.querySelector("#tc-50").textContent = D.q(0.5).toFixed(1) + " s"; root.querySelector("#tc-95").textContent = D.q(0.95).toFixed(1) + " s"; root.querySelector("#tc-99").textContent = D.q(0.99).toFixed(1) + " s"; root.querySelector("#tc-c").textContent = "$" + D.cost.toFixed(4); hapi.redraw(); }
    MK.bind(root, "tc-tool", MK.pct, function (v) { S.tool = v; upd(); });
    MK.bind(root, "tc-loop", MK.pct, function (v) { S.loop = v; upd(); });
    MK.bind(root, "tc-out", null, function (v) { S.out = v; upd(); });
    attrs(); upd();
  }

  /* ======================================================================
     Semantic cache tuner
     ====================================================================== */
  function cache() {
    var Q = [
      ["How do I reset my password?", "How can I reset my password?", 0.97, 1, ""],
      ["Where is my order 4813?", "Where is my order 4812?", 0.98, 0, "user-specific"],
      ["Is the API down?", "Is the API down right now?", 0.96, 0, "stale: time-sensitive"],
      ["What payment methods do you accept?", "Which payment methods are accepted?", 0.95, 1, ""],
      ["Refund policy for EU customers?", "Refund policy for US customers?", 0.95, 0, "different region"],
      ["Cancel my subscription", "How do I cancel my subscription?", 0.94, 1, ""],
      ["reset password", "How do I reset my password?", 0.93, 1, ""],
      ["How much is the Pro plan?", "How much is the Team plan?", 0.92, 0, "different product"],
      ["Can I export my data to CSV?", "How do I export data as CSV?", 0.91, 1, ""],
      ["How do I reset my 2FA device?", "How do I reset my password?", 0.89, 0, "different task"],
      ["What are your opening hours?", "When are you open?", 0.88, 1, ""],
      ["Delete my account", "Delete my last invoice", 0.84, 0, "different action"]
    ];
    var root = MK.mount("demo-cache",
      `<p class="demo-desc">Twelve incoming queries, each with its most similar previously cached query and their cosine similarity. A query is served from cache if similarity ≥ the threshold. ✓ means the cached answer is actually right for the new query. <i class="muted">(Illustrative similarity values.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">${MK.slider("ca-t", "similarity threshold", 0.8, 0.995, 0.005, 0.9, function (v) { return v.toFixed(3); })}
        <div class="chips" id="ca-x" style="margin-top:6px"><button class="chip" id="ca-ex" type="button">exclude user-specific &amp; time-sensitive</button></div>
        <div class="readout"><div><span>hit rate</span><b id="ca-h" class="hl"></b></div><div><span>wrong answers served</span><b id="ca-w"></b></div></div></div>
      <div><div class="demo-stage"><canvas id="ca-cv"></canvas></div></div></div>
      <div id="ca-l" style="margin-top:10px"></div>
      <div class="note-line" id="ca-n"></div>`);
    if (!root) return;
    var S = { t: 0.9, ex: false };
    function excluded(q) { return S.ex && (q[4] === "user-specific" || q[4].indexOf("time") >= 0); }
    function stats(t) { var hit = 0, bad = 0; Q.forEach(function (q) { if (!excluded(q) && q[2] >= t) { hit++; if (!q[3]) bad++; } }); return { hit: hit, bad: bad }; }
    var api = OG.canvas(root.querySelector("#ca-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 36, R = w - 12, T = 12, B = h - 26, X = function (t) { return L + (R - L) * (t - 0.8) / 0.2; }, Y = function (v) { return B - (B - T) * v; };
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { MK.line(ctx, L, Y(v), R, Y(v), pal.grid, 1); MK.text(ctx, Math.round(v * 100) + "%", L - 4, Y(v) + 4, pal.muted, pal, "right", 500, 9.5); });
      [0.8, 0.85, 0.9, 0.95, 1].forEach(function (t) { MK.text(ctx, t.toFixed(2), X(t), h - 8, pal.muted, pal, "center", 500, 10); });
      [["hit", pal.phase], ["bad", pal.red]].forEach(function (k) { ctx.beginPath(); for (var i = 0; i <= 200; i++) { var t = 0.8 + 0.2 * i / 200, s = stats(t), v = s[k[0]] / Q.length; i ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v)); } ctx.strokeStyle = k[1]; ctx.lineWidth = 2.4; ctx.stroke(); });
      MK.line(ctx, X(S.t), T, X(S.t), B, pal.text, 1.5, [4, 3]);
      MK.text(ctx, "hit rate", R, T + 10, pal.phase, pal, "right", 700, 10.5); MK.text(ctx, "wrong answers", R, T + 24, pal.red, pal, "right", 700, 10.5);
    }, { height: 210 });
    function upd() {
      var s = stats(S.t);
      root.querySelector("#ca-h").textContent = MK.pct(s.hit / Q.length, 0); root.querySelector("#ca-w").innerHTML = '<span class="' + (s.bad ? "bad" : "ok") + '">' + s.bad + " of " + s.hit + "</span>";
      root.querySelector("#ca-l").innerHTML = Q.map(function (q) { var ex = excluded(q), hit = !ex && q[2] >= S.t; return '<div class="cq ' + (hit ? (q[3] ? "hit-ok" : "hit-bad") : "") + '"><span>' + q[0] + "<small>new query</small></span><span>" + q[1] + "<small>nearest cached</small></span><span class=\"sim\">" + q[2].toFixed(2) + '</span><span class="res">' + (ex ? '<span class="muted">bypass</span>' : hit ? (q[3] ? '<span class="ok">HIT ✓</span>' : '<span class="bad">HIT ✗</span><small>' + q[4] + "</small>") : '<span class="muted">miss → LLM</span>') + "</span></div>"; }).join("");
      root.querySelector("#ca-n").innerHTML = "Notice that the <b>most similar</b> pairs (order 4812 vs 4813, “is the API down”) are among the most dangerous. No threshold separates good hits from bad ones; scoping does. " + (S.ex ? "With personalized and time-sensitive queries bypassing the cache, a threshold around 0.93–0.96 gets useful hits; the remaining errors (EU vs US, Pro vs Team) show why entity-aware keys or a verification step help." : "Try excluding user-specific and time-sensitive queries.") + " An exact-match cache would hit <b>0</b> of these.";
      api.redraw();
    }
    MK.bind(root, "ca-t", function (v) { return v.toFixed(3); }, function (v) { S.t = v; upd(); });
    MK.toggle(root.querySelector("#ca-ex"), false, function (on) { S.ex = on; upd(); });
    upd();
  }

  /* ======================================================================
     Resilience lab
     ====================================================================== */
  function resil() {
    var root = MK.mount("demo-resil",
      `<p class="demo-desc">Ten requests per second for two minutes. The primary model endpoint has a <b>hard outage from 30 s to 60 s</b> (90% of calls fail) and a <b>rate-limit spike from 80 s to 95 s</b>. Turn on resilience patterns and watch user-visible success, latency and the load you send to the failing provider. <i class="muted">(Simulated; failure rates and latencies are illustrative.)</i></p>
      <div class="chips"><button class="chip" id="rs-r" type="button">🔁 retries (3, backoff + jitter)</button><button class="chip" id="rs-f" type="button">🪂 fallback model</button><button class="chip" id="rs-b" type="button">⚡ circuit breaker</button></div>
      <div class="demo-stage" style="margin-top:12px"><canvas id="rs-cv"></canvas></div>
      <div class="mk-legend"><span><i style="background:var(--green)"></i>served by primary</span><span><i style="background:var(--blue)"></i>served by fallback</span><span><i style="background:var(--red)"></i>failed (user sees an error)</span><span><i style="background:var(--amber)"></i>calls to primary (load)</span></div>
      <div class="readout"><div><span>user-visible success</span><b id="rs-s" class="hl"></b></div><div><span>p95 latency</span><b id="rs-l"></b></div><div><span>primary calls during outage</span><b id="rs-p"></b></div><div><span>served by fallback</span><b id="rs-fb"></b></div></div>
      <div class="note-line" id="rs-n"></div>`);
    if (!root) return;
    var S = { r: false, f: false, b: false };
    function failP(t) { return t >= 30 && t < 60 ? 0.9 : t >= 80 && t < 95 ? 0.5 : 0.01; }
    function sim() {
      var g = MK.rng(3), sec = [], lats = [], ok = 0, N = 0, outageCalls = 0, fb = 0, open = -1, recent = [];
      for (var t = 0; t < 120; t++) {
        var row = { p: 0, f: 0, x: 0, load: 0 };
        for (var k = 0; k < 10; k++) {
          N++; var lat = 0, done = false, attempts = S.r ? 4 : 1;
          var tt = t + k / 10;
          var breakerOpen = S.b && open > tt;
          if (!breakerOpen) {
            for (var a = 0; a < attempts && !done; a++) {
              row.load++; if (t >= 30 && t < 60) outageCalls++;
              var fail = g() < failP(t);
              lat += fail ? (t >= 30 && t < 60 ? 2.5 : 0.3) : 1.8 + g() * 1.6;
              if (!fail) { done = true; row.p++; }
              else { if (a < attempts - 1) lat += Math.pow(2, a) * 0.5 * (0.5 + g()); recent.push(tt); }
            }
            recent = recent.filter(function (x) { return x > tt - 5; });
            if (S.b && recent.length >= 8) { open = tt + 10; recent = []; }
          }
          if (!done && S.f) { lat += 2.2 + g() * 1.5; done = true; row.f++; fb++; }
          if (!done) row.x++; else ok++;
          lats.push(lat);
        }
        sec.push(row);
      }
      lats.sort(function (a, b) { return a - b; });
      return { sec: sec, succ: ok / N, p95: lats[Math.floor(0.95 * lats.length)], outage: outageCalls, fb: fb / N };
    }
    var R = sim();
    var api = OG.canvas(root.querySelector("#rs-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 34, Rr = w - 20, B = h - 24, T = 10, bw = (Rr - L) / 120, Y = function (v) { return B - (B - T) * v / 40; };
      [[30, 60, "outage"], [80, 95, "rate limits"]].forEach(function (z) { ctx.fillStyle = "rgba(248,113,113,.08)"; ctx.fillRect(L + z[0] * bw, T, (z[1] - z[0]) * bw, B - T); MK.text(ctx, z[2], L + (z[0] + z[1]) / 2 * bw, T + 10, pal.red, pal, "center", 700, 10.5); });
      [0, 10, 20, 30, 40].forEach(function (v) { MK.line(ctx, L, Y(v), Rr, Y(v), pal.grid, 1); MK.text(ctx, v, L - 5, Y(v) + 4, pal.muted, pal, "right", 500, 9.5); });
      R.sec.forEach(function (s, t) {
        var x = L + t * bw, y = B;
        [[s.p, pal.green], [s.f, pal.blue], [s.x, pal.red]].forEach(function (p) { var hh = (B - T) * p[0] / 40; ctx.fillStyle = p[1]; ctx.globalAlpha = 0.8; ctx.fillRect(x + 0.5, y - hh, bw - 1, hh); y -= hh; });
        ctx.globalAlpha = 1;
      });
      ctx.beginPath(); R.sec.forEach(function (s, t) { var x = L + (t + 0.5) * bw; t ? ctx.lineTo(x, Y(s.load)) : ctx.moveTo(x, Y(s.load)); }); ctx.strokeStyle = pal.amber; ctx.lineWidth = 2; ctx.stroke();
      [0, 30, 60, 90, 120].forEach(function (t) { MK.text(ctx, t + "s", L + t * bw, h - 7, pal.muted, pal, "center", 500, 10); });
      MK.text(ctx, "requests / s", L + 4, T + 2, pal.muted, pal, "left", 500, 9.5);
    }, { height: 250 });
    function upd() {
      R = sim();
      var s = root.querySelector("#rs-s"); s.textContent = MK.pct(R.succ, 1);
      root.querySelector("#rs-l").textContent = R.p95.toFixed(1) + " s"; root.querySelector("#rs-p").textContent = R.outage.toLocaleString(); root.querySelector("#rs-fb").textContent = MK.pct(R.fb, 1);
      var n;
      if (!S.r && !S.f && !S.b) n = "No protection: users see every failure: about 270 of the 300 requests during the outage, and about half of those during the rate-limit spike.";
      else if (S.r && !S.f && !S.b) n = "Retries rescue almost all of the rate-limit spike (transient errors) but only some of the hard outage, where most retries fail too, and they <b>multiply the load</b> on the failing provider (see the amber line) while adding latency: a retry storm.";
      else if (S.b && !S.f) n = "The breaker stops hammering the failing provider and fails fast, so users get quick errors instead of slow ones. Without a fallback, fast failure is still failure.";
      else if (S.f && !S.b) n = "The fallback rescues almost every request" + (S.r ? ", but each one first burns retries against the dead primary: high latency and load." : ". Without retries, a single transient error goes straight to the fallback.");
      else n = "Retries handle transient errors, the breaker stops sending traffic to the dead primary and routes straight to the fallback, and latency stays reasonable. This is the standard production combination.";
      root.querySelector("#rs-n").innerHTML = n; api.redraw();
    }
    [["#rs-r", "r"], ["#rs-f", "f"], ["#rs-b", "b"]].forEach(function (p) { MK.toggle(root.querySelector(p[0]), false, function (on) { S[p[1]] = on; upd(); }); });
    upd();
  }

  /* ======================================================================
     Cost calculator
     ====================================================================== */
  function cost() {
    var P = { opus: { n: "Opus 5.5", i: 4, o: 20, c: 0.20 }, sonnet: { n: "Sonnet 5.5", i: 2, o: 10, c: 0.10 }, haiku: { n: "Haiku 5.5", i: 0.10, o: 0.50, c: 0.01 } };
    var root = MK.mount("demo-cost",
      `<p class="demo-desc">A support assistant's monthly bill. Choose the main model, then pull the levers: route a share of easy traffic to Haiku 5.5, cache the stable part of the prompt, and send offline work through Batch processing. <i class="muted">(Late-2026 list prices per million tokens. Haiku's cache-read price is assumed at 0.1× input and cache-write premiums are ignored; check the pricing page before budgeting.)</i></p>
      <span class="lbl">main model</span><div class="chips" id="co-m"></div>
      <div class="grid-3" style="margin:10px 0 0">${MK.slider("co-q", "requests / day", 1000, 200000, 1000, 50000, function (v) { return v.toLocaleString(); })}${MK.slider("co-i", "input tokens / request", 500, 20000, 500, 6000, function (v) { return v.toLocaleString(); })}${MK.slider("co-o", "output tokens / request", 50, 2000, 50, 400, function (v) { return v.toLocaleString(); })}${MK.slider("co-r", "routed to Haiku 5.5", 0, 0.9, 0.05, 0, MK.pct)}${MK.slider("co-c", "input served from cache", 0, 0.9, 0.05, 0, MK.pct)}${MK.slider("co-b", "traffic sent as batch", 0, 0.6, 0.05, 0, MK.pct)}</div>
      <div style="margin-top:14px"><div class="mrow" style="display:grid;grid-template-columns:110px 1fr 100px;gap:10px;align-items:center;font:600 13px/1 var(--font-mono)"><span>baseline</span><div class="costbar" id="co-b0"></div><span id="co-v0" style="text-align:right"></span></div>
      <div class="mrow" style="display:grid;grid-template-columns:110px 1fr 100px;gap:10px;align-items:center;font:600 13px/1 var(--font-mono);margin-top:8px"><span>optimized</span><div class="costbar" id="co-b1"></div><span id="co-v1" style="text-align:right;color:var(--phase)"></span></div>
      <div class="mk-legend"><span><i style="background:var(--blue)"></i>input</span><span><i style="background:var(--cyan)"></i>cached input</span><span><i style="background:var(--amber)"></i>output</span></div></div>
      <div class="readout"><div><span>monthly (optimized)</span><b id="co-m1" class="hl"></b></div><div><span>savings</span><b id="co-s"></b></div><div><span>cost / request</span><b id="co-pr"></b></div><div><span>yearly savings</span><b id="co-y"></b></div></div>`);
    if (!root) return;
    var S = { m: "opus", q: 50000, i: 6000, o: 400, r: 0, c: 0, b: 0 };
    function calc(opt) {
      var month = S.q * 30, parts = { inp: 0, cache: 0, out: 0 };
      var mix = opt ? [[P[S.m], 1 - S.r], [P.haiku, S.r]] : [[P[S.m], 1]];
      mix.forEach(function (mm) {
        var p = mm[0], share = mm[1], n = month * share, disc = opt ? (1 - S.b * 0.5) : 1, cf = opt ? S.c : 0;
        parts.inp += n * S.i * (1 - cf) * p.i / 1e6 * disc; parts.cache += n * S.i * cf * p.c / 1e6 * disc; parts.out += n * S.o * p.o / 1e6 * disc;
      });
      parts.tot = parts.inp + parts.cache + parts.out; return parts;
    }
    function bar(id, C, max) { root.querySelector(id).innerHTML = [["inp", "var(--blue)"], ["cache", "var(--cyan)"], ["out", "var(--amber)"]].map(function (k) { return '<i style="width:' + (C[k[0]] / max * 100) + "%;background:" + k[1] + '" title="' + k[0] + " " + money(C[k[0]]) + '"></i>'; }).join(""); }
    function upd() {
      var A = calc(false), B = calc(true);
      bar("#co-b0", A, A.tot); bar("#co-b1", B, A.tot);
      root.querySelector("#co-v0").textContent = money(A.tot); root.querySelector("#co-v1").textContent = money(B.tot);
      root.querySelector("#co-m1").textContent = money(B.tot); root.querySelector("#co-s").innerHTML = '<span class="ok">' + MK.pct(1 - B.tot / A.tot, 0) + "</span>";
      root.querySelector("#co-pr").textContent = "$" + (B.tot / (S.q * 30)).toFixed(4); root.querySelector("#co-y").textContent = money((A.tot - B.tot) * 12);
    }
    MK.chips(root.querySelector("#co-m"), Object.keys(P).filter(function (k) { return k !== "haiku"; }).map(function (k) { return { label: "Claude " + P[k].n + " ($" + P[k].i + " / $" + P[k].o + ")", value: k }; }), "opus", function (v) { S.m = v; upd(); });
    [["co-q", "q", function (v) { return v.toLocaleString(); }], ["co-i", "i", function (v) { return v.toLocaleString(); }], ["co-o", "o", function (v) { return v.toLocaleString(); }], ["co-r", "r", MK.pct], ["co-c", "c", MK.pct], ["co-b", "b", MK.pct]].forEach(function (p) { MK.bind(root, p[0], p[2], function (v) { S[p[1]] = v; upd(); }); });
    upd();
  }

  /* ======================================================================
     Kafka ingestion simulator
     ====================================================================== */
  function kafka() {
    var root = MK.mount("demo-kafka",
      `<p class="demo-desc">Documents arrive on <code>docs.parsed</code> at a steady rate, with a bulk upload of 3,000 documents at minute 10. Each consumer embeds about 40 documents per minute, but the embedding API allows only a fixed number of documents per minute across the whole group. Watch the consumer lag. <i class="muted">(Fluid simulation, illustrative rates.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        ${MK.slider("kf-p", "topic partitions", 1, 24, 1, 6)}
        ${MK.slider("kf-c", "consumers in the group", 1, 24, 1, 4)}
        ${MK.slider("kf-a", "steady arrivals (docs/min)", 20, 300, 10, 100)}
        ${MK.slider("kf-l", "embedding API limit (docs/min)", 100, 1200, 50, 400)}
      </div><div><div class="demo-stage"><canvas id="kf-cv"></canvas></div></div></div>
      <div class="readout"><div><span>active / idle consumers</span><b id="kf-ac"></b></div><div><span>effective throughput</span><b id="kf-t" class="hl"></b></div><div><span>peak lag</span><b id="kf-pk"></b></div><div><span>backlog cleared at</span><b id="kf-d"></b></div></div>
      <div class="note-line" id="kf-n"></div>`);
    if (!root) return;
    var S = { p: 6, c: 4, a: 100, l: 400 }, PER = 40, TM = 90;
    function sim() {
      var act = Math.min(S.p, S.c), cap = Math.min(act * PER, S.l), lag = 0, ser = [], pk = 0, clear = null;
      for (var t = 0; t <= TM; t++) { var inc = S.a + (t === 10 ? 3000 : 0); lag = Math.max(0, lag + inc - cap); ser.push(lag); pk = Math.max(pk, lag); if (t > 10 && clear == null && lag === 0) clear = t; }
      return { act: act, cap: cap, ser: ser, pk: pk, clear: clear, bound: act * PER <= S.l ? (S.c > S.p ? "partitions" : "consumers") : "api" };
    }
    var api = OG.canvas(root.querySelector("#kf-cv"), function (ctx, w, h) {
      var pal = OG.palette(), Rr = sim(), L = 52, R = w - 12, T = 12, B = h - 24, mx = Math.max(500, Rr.pk * 1.1), X = function (t) { return L + (R - L) * t / TM; }, Y = function (v) { return B - (B - T) * v / mx; };
      [0, 0.5, 1].forEach(function (f) { MK.line(ctx, L, Y(mx * f), R, Y(mx * f), pal.grid, 1); MK.text(ctx, Math.round(mx * f).toLocaleString(), L - 5, Y(mx * f) + 4, pal.muted, pal, "right", 500, 9.5); });
      ctx.beginPath(); Rr.ser.forEach(function (v, t) { t ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.lineTo(X(TM), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath(); ctx.fillStyle = pal.phaseA(.12); ctx.fill();
      MK.line(ctx, X(10), T, X(10), B, pal.amber, 1.4, [4, 3]); MK.text(ctx, "bulk upload", X(10) + 4, T + 10, pal.amber, pal, "left", 700, 10.5);
      [0, 30, 60, 90].forEach(function (t) { MK.text(ctx, t + " min", X(t), h - 7, pal.muted, pal, "center", 500, 10); });
      MK.text(ctx, "consumer lag (docs)", L + 4, T + 2, pal.muted, pal, "left", 500, 9.5);
    }, { height: 240 });
    function upd() {
      var Rr = sim();
      root.querySelector("#kf-ac").innerHTML = Rr.act + ' / <span class="' + (S.c > S.p ? "warn-t" : "") + '">' + Math.max(0, S.c - S.p) + "</span>";
      root.querySelector("#kf-t").textContent = Rr.cap + " docs/min"; root.querySelector("#kf-pk").textContent = Math.round(Rr.pk).toLocaleString();
      root.querySelector("#kf-d").innerHTML = Rr.cap <= S.a ? '<span class="bad">never: lag grows forever</span>' : Rr.clear != null ? "minute " + Rr.clear : '<span class="warn-t">after 90 min</span>';
      var n = Rr.cap <= S.a ? "Throughput is below the arrival rate, so lag grows without bound. " : "";
      n += Rr.bound === "partitions" ? "Bottleneck: <b>partitions</b>. Only " + S.p + " consumers can be active; the rest sit idle. Add partitions (plan this up front, since it changes key-to-partition mapping)." : Rr.bound === "consumers" ? "Bottleneck: <b>consumers</b>. Add consumers (up to the partition count) to go faster." : "Bottleneck: the <b>embedding API limit</b>. More consumers or partitions won't help; batch requests, raise the limit, or run a self-hosted embedding model.";
      root.querySelector("#kf-n").innerHTML = n; api.redraw();
    }
    MK.bind(root, "kf-p", null, function (v) { S.p = v; upd(); }); MK.bind(root, "kf-c", null, function (v) { S.c = v; upd(); });
    MK.bind(root, "kf-a", null, function (v) { S.a = v; upd(); }); MK.bind(root, "kf-l", null, function (v) { S.l = v; upd(); });
    upd();
  }

  /* ======================================================================
     Drift monitor (PSI)
     ====================================================================== */
  function drift() {
    var TOP = ["billing", "login", "shipping", "returns", "API", "other"], BASE = [0.26, 0.2, 0.22, 0.16, 0.08, 0.08];
    var root = MK.mount("demo-drift",
      `<p class="demo-desc">The share of support queries per topic last month (baseline) vs. this week. Simulate a product launch that drives API questions, or a shipping-carrier problem, and watch the per-topic PSI contributions. <i class="muted">(Real PSI computation on synthetic topic shares.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        ${MK.slider("dr-a", "API launch effect", 0, 1, 0.05, 0, MK.pct)}
        ${MK.slider("dr-s", "shipping incident", 0, 1, 0.05, 0, MK.pct)}
        ${MK.slider("dr-n", "random weekly noise", 0, 1, 0.05, 0.3, MK.pct)}
      </div><div><div class="demo-stage"><canvas id="dr-cv"></canvas></div></div></div>
      <div class="readout"><div><span>PSI</span><b id="dr-p" class="hl"></b></div><div><span>status</span><b id="dr-st"></b></div><div><span>largest contributor</span><b id="dr-top"></b></div></div>`);
    if (!root) return;
    var S = { a: 0, s: 0, n: 0.3 };
    function cur() {
      var g = MK.rng(8), v = BASE.map(function (b) { return b * (1 + S.n * 0.25 * MK.randn(g)); });
      v[4] += 0.3 * S.a; v[2] += 0.25 * S.s; v[3] += 0.06 * S.s;
      v = v.map(function (x) { return Math.max(0.005, x); }); var t = v.reduce(function (a, b) { return a + b; }, 0); return v.map(function (x) { return x / t; });
    }
    function psi(A) { var parts = A.map(function (a, i) { return (a - BASE[i]) * Math.log(a / BASE[i]); }); return { parts: parts, tot: parts.reduce(function (x, y) { return x + y; }, 0) }; }
    var api = OG.canvas(root.querySelector("#dr-cv"), function (ctx, w, h) {
      var pal = OG.palette(), A = cur(), P = psi(A), L = 10, R = w - 10, B = h - 42, T = 14, gw = (R - L) / TOP.length, mx = Math.max(0.45, Math.max.apply(null, A) * 1.1), Y = function (v) { return B - (B - T) * v / mx; };
      TOP.forEach(function (tp, i) {
        var x = L + i * gw + gw * 0.15, bw = gw * 0.33;
        ctx.fillStyle = "rgba(128,128,128,.45)"; ctx.fillRect(x, Y(BASE[i]), bw, B - Y(BASE[i]));
        ctx.fillStyle = pal.phase; ctx.fillRect(x + bw + 2, Y(A[i]), bw, B - Y(A[i]));
        MK.text(ctx, tp, x + bw, B + 14, pal.text2, pal, "center", 600, 10.5);
        MK.text(ctx, "+" + P.parts[i].toFixed(3), x + bw, B + 29, P.parts[i] > 0.05 ? pal.amber : pal.muted, pal, "center", 600, 9.5);
      });
      MK.text(ctx, "▮ baseline", R, T, pal.muted, pal, "right", 600, 10.5); MK.text(ctx, "▮ this week", R, T + 14, pal.phase, pal, "right", 600, 10.5);
    }, { height: 250 });
    function upd() {
      var A = cur(), P = psi(A), i = P.parts.indexOf(Math.max.apply(null, P.parts));
      root.querySelector("#dr-p").textContent = P.tot.toFixed(3);
      root.querySelector("#dr-st").innerHTML = P.tot < 0.1 ? '<span class="ok">stable</span>' : P.tot < 0.25 ? '<span class="warn-t">moderate shift</span>' : '<span class="bad">significant drift</span>';
      root.querySelector("#dr-top").textContent = TOP[i] + " (" + P.parts[i].toFixed(3) + ")";
      api.redraw();
    }
    MK.bind(root, "dr-a", MK.pct, function (v) { S.a = v; upd(); }); MK.bind(root, "dr-s", MK.pct, function (v) { S.s = v; upd(); }); MK.bind(root, "dr-n", MK.pct, function (v) { S.n = v; upd(); });
    upd();
  }
})();
