/* ==========================================================================
   System Design · Chapter 4 · Asynchronous and Resilient Systems — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".sd-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".sd-msg.bad{color:var(--red)}",
    ".sd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".sd-legend{display:flex;flex-wrap:wrap;gap:12px;font:600 12px/1.2 var(--font-mono);color:var(--text-2);margin:8px 0 0}",
    ".sd-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}"
  ]);

  OG.onReady(function () { limiter(); storm(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }
  function poisson(r, mean) {            // Knuth for small means, normal approximation for large ones
    if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * MK.randn(r)));
    var L = Math.exp(-mean), k = 0, p = 1;
    do { k++; p *= r(); } while (p > L);
    return k - 1;
  }

  /* ======================================================================
     Rate limiters under bursty traffic
     ====================================================================== */
  function limiter() {
    var DT = 0.01, T = 20, STEPS = T / DT;
    var root = MK.mount("demo-limiter",
      `<p class="demo-desc">Twenty seconds of traffic from one client: a steady background of about 60 requests/s, a two-second burst at 250/s starting at t = 4 s, and a one-second spike at 300/s from t = 11.5 s to 12.5 s, straddling a window boundary. Three limiters, each set to the same average rate, decide which requests to accept. Grey bars are arrivals and coloured bars accepted requests, per 100 ms; the amber line is the token bucket's fill level.</p>
       <div class="sd-row" id="rl-alg"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="rl-cv"></canvas></div>
         <div class="sd-legend"><span><i style="background:var(--muted)"></i>arrivals</span><span><i style="background:var(--phase)"></i>accepted</span><span><i style="background:var(--amber)"></i>tokens in bucket</span></div>
         <div class="readout"><div><span>accepted</span><b id="rl-acc" class="hl"></b></div><div><span>most accepted in any 1 s</span><b id="rl-peak"></b></div><div><span>accepted during the burst (4–6 s)</span><b id="rl-burst"></b></div></div>
         <p class="sd-msg" id="rl-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("rl-r", "limit: requests per second", 20, 200, 5, 100)}
         ${MK.slider("rl-b", "token bucket capacity (burst)", 1, 400, 1, 100)}
         <p class="small muted" style="margin:6px 0 0"><b>Fixed window</b> allows the limit per calendar second. <b>Sliding window</b> allows the limit in any 1-second span, using a log of recent acceptances. The <b>token bucket</b> refills at the limit rate up to its capacity and spends one token per request.</p>
       </div></div>`);
    if (!root) return;
    var st = { alg: "bucket", r: 100, b: 100 }, res = null;
    var arr = new Int32Array(STEPS), rr = MK.rng(21);
    for (var i = 0; i < STEPS; i++) {
      var t = i * DT, lam = 60 + (t >= 4 && t < 6 ? 250 : 0) + (t >= 11.5 && t < 12.5 ? 300 : 0);
      arr[i] = poisson(rr, lam * DT);
    }
    function compute() {
      var acc = new Int32Array(STEPS), tok = new Float64Array(STEPS), tokens = st.b, win = -1, inWin = 0, log = [], head = 0;
      for (var i = 0; i < STEPS; i++) {
        var t = i * DT, a = 0;
        if (st.alg === "bucket") {
          tokens = Math.min(st.b, tokens + st.r * DT);
          while (a < arr[i] && tokens >= 1) { tokens -= 1; a++; }
          tok[i] = tokens;
        } else if (st.alg === "fixed") {
          var w = Math.floor(t + 1e-9); if (w !== win) { win = w; inWin = 0; }
          a = Math.min(arr[i], st.r - inWin); inWin += a;
        } else {
          while (head < log.length && log[head] <= t - 1 + 1e-9) head++;
          var used = log.length - head; a = Math.min(arr[i], st.r - used);
          for (var k = 0; k < a; k++) log.push(t);
        }
        acc[i] = a;
      }
      var tot = 0, totA = 0, peak = 0, run = 0, burstA = 0, burstN = 0;
      for (i = 0; i < STEPS; i++) {
        tot += arr[i]; totA += acc[i]; run += acc[i]; if (i >= 100) run -= acc[i - 100]; if (run > peak) peak = run;
        if (i >= 400 && i < 600) { burstA += acc[i]; burstN += arr[i]; }
      }
      return { acc: acc, tok: tok, share: totA / tot, peak: peak, burstA: burstA, burstN: burstN };
    }
    var api = OG.canvas(root.querySelector("#rl-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), B = 10, NB = STEPS / B, ba = [], bacc = [], mx = 0;
      for (var j = 0; j < NB; j++) { var s1 = 0, s2 = 0; for (var k = 0; k < B; k++) { s1 += arr[j * B + k]; s2 += res.acc[j * B + k]; } ba.push(s1); bacc.push(s2); if (s1 > mx) mx = s1; }
      mx = Math.max(mx, st.r * 0.1 * 1.5) * 1.1;
      var P = mp(w, h, 0, T, 0, mx, { l: 40, r: 40, t: 12, b: 24 }), bw = P.x(0.1) - P.x(0);
      [0, 0.5, 1].forEach(function (q) { var v = mx * q; MK.line(ctx, P.x(0), P.y(v), P.x(T), P.y(v), pal.grid, 1); MK.text(ctx, Math.round(v), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 9.5); });
      for (var s = 0; s <= T; s += 2) MK.text(ctx, s + " s", P.x(s), h - 10, pal.muted, pal, s === 0 ? "left" : s === T ? "right" : "center", 600, 9.5);
      for (j = 0; j < NB; j++) {
        ctx.globalAlpha = 0.45; ctx.fillStyle = pal.muted; ctx.fillRect(P.x(j * 0.1), P.y(ba[j]), Math.max(1, bw - 1), P.y(0) - P.y(ba[j])); ctx.globalAlpha = 1;
        ctx.fillStyle = pal.phase; ctx.fillRect(P.x(j * 0.1), P.y(bacc[j]), Math.max(1, bw - 1), P.y(0) - P.y(bacc[j]));
      }
      MK.line(ctx, P.x(0), P.y(st.r * 0.1), P.x(T), P.y(st.r * 0.1), pal.text, 1, [4, 4]);
      MK.text(ctx, "limit per 100 ms", P.x(T) - 4, P.y(st.r * 0.1) - 8, pal.text, pal, "right", 600, 9.5);
      if (st.alg === "bucket") {
        var ty = function (v) { return P.y(0) - (P.y(0) - P.y(mx)) * v / st.b; };
        ctx.beginPath(); for (var i = 0; i < STEPS; i += 2) { var x = P.x(i * DT), y = ty(res.tok[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.globalAlpha = 0.75; ctx.strokeStyle = pal.amber; ctx.lineWidth = 1.4; ctx.stroke(); ctx.globalAlpha = 1;
        MK.text(ctx, String(st.b), P.x(T) + 6, P.y(mx), pal.amber, pal, "left", 600, 9.5);
        MK.text(ctx, "0", P.x(T) + 6, P.y(0), pal.amber, pal, "left", 600, 9.5);
      }
    }, { height: 240 });
    function upd() {
      res = compute();
      root.querySelector("#rl-acc").textContent = (res.share * 100).toFixed(1) + "%";
      root.querySelector("#rl-peak").textContent = res.peak + " (limit " + st.r + ")";
      root.querySelector("#rl-burst").textContent = res.burstA + " of " + res.burstN;
      var m = root.querySelector("#rl-msg");
      m.classList.toggle("bad", st.alg === "fixed" && res.peak > st.r * 1.5);
      m.textContent = st.alg === "fixed" ? "The fixed window resets every whole second, so the spike that straddles t = 12 s gets the full limit twice: " + res.peak + " requests are accepted within one second, " + (res.peak / st.r).toFixed(1) + "× the limit."
        : st.alg === "sliding" ? "The sliding window never lets more than " + st.r + " requests through in any 1-second span, but it has no memory of quiet periods: a client that was idle gets no extra allowance for a burst."
          : "The bucket starts full, so the start of each burst is absorbed from the " + st.b + " saved tokens; after that, requests are accepted at the refill rate of " + st.r + "/s. In the busiest second " + res.peak + " are accepted: the limit plus whatever the bucket had saved.";
      root.querySelector("#rl-b").closest("label").style.opacity = st.alg === "bucket" ? 1 : 0.45;
      api.redraw();
    }
    MK.chips(root.querySelector("#rl-alg"), [{ label: "token bucket", value: "bucket" }, { label: "fixed window", value: "fixed" }, { label: "sliding window", value: "sliding" }], st.alg, function (v) { st.alg = v; upd(); });
    MK.bind(root, "rl-r", null, function (v) { st.r = v; upd(); });
    MK.bind(root, "rl-b", null, function (v) { st.b = v; upd(); });
    upd();
  }

  /* ======================================================================
     Retry storms and metastable failure
     ====================================================================== */
  function storm() {
    var DT = 0.01, T = 60, STEPS = T / DT, CAP = 1000, OUT0 = 10, OUT1 = 15, OUTCAP = 200, TIMEOUT = 1.0, QMAX = 0.5 * CAP;
    var root = MK.mount("demo-storm",
      `<p class="demo-desc">Clients send requests to a service that can complete ${CAP.toLocaleString("en-US")} per second. Each client gives up after ${TIMEOUT} s and, depending on the policy, retries. The service works through a first-in, first-out queue and does not know when a client has given up, so it can spend its capacity on requests nobody is waiting for. From t = ${OUT0} s to ${OUT1} s the service degrades to ${OUTCAP} requests/s (a slow dependency, a bad deploy). Watch whether goodput, the rate of requests answered in time, comes back when capacity does.</p>
       <div class="sd-row" id="st-pol"></div>
       <div class="sd-row"><button class="btn" type="button" id="st-q">🚧 Bounded queue (shed load): off</button></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="st-cv"></canvas></div>
         <div class="sd-legend"><span><i style="background:var(--phase)"></i>load arriving at the service</span><span><i style="background:var(--green)"></i>goodput</span><span><i style="background:var(--muted)"></i>capacity</span></div>
         <div class="readout"><div><span>recovery after capacity returns</span><b id="st-rec" class="hl"></b></div><div><span>peak load ÷ capacity</span><b id="st-peak"></b></div><div><span>work wasted on abandoned requests</span><b id="st-waste"></b></div></div>
         <p class="sd-msg" id="st-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("st-d", "demand (share of normal capacity)", 30, 95, 5, 70, function (v) { return v + "%"; })}
         <p class="small muted" style="margin:6px 0 0">The bounded queue rejects new requests at once when more than half a second of work is waiting, so nothing in the queue is ever older than the clients' timeout. A rejected request is a fast failure the client may retry. The <b>retry budget</b> lets clients retry only while retries stay below 10% of their requests.</p>
       </div></div>`);
    if (!root) return;
    var st = { pol: "jitter", bounded: false, d: 70 }, res = null;
    var POL = { none: { n: 0 }, immediate: { n: 3, base: 0, jit: false }, backoff: { n: 3, base: 0.1, jit: false }, jitter: { n: 3, base: 0.1, jit: true }, budget: { n: 3, base: 0.1, jit: true, budget: true } };
    function compute() {
      var r = MK.rng(77), pol = POL[st.pol], lam = st.d / 100 * CAP;
      var q = [], qh = 0, pend = [], ph = 0, retryAt = [], tokens = 10, credit = 0;
      for (var i = 0; i < STEPS; i++) retryAt.push(null);
      var load = new Float64Array(T * 10), good = new Float64Array(T * 10), wasted = 0, served = 0, peak = 0;
      function send(i, att) {
        var now = i * DT;
        load[Math.floor(i / 10)] += 1;
        var o = { dl: now + TIMEOUT, att: att, done: false };
        if (st.bounded && q.length - qh >= QMAX) { fail(i, o); return; }
        q.push(o); pend.push(o);
      }
      function fail(i, o) {
        if (o.att >= pol.n) return;
        if (pol.budget) { if (tokens < 1) return; tokens -= 1; }
        var b = pol.base * Math.pow(2, o.att), d = pol.jit ? r() * b : b;
        var j = i + Math.max(1, Math.round(d / DT));
        if (j < STEPS) (retryAt[j] = retryAt[j] || []).push(o.att + 1);
      }
      for (i = 0; i < STEPS; i++) {
        var now = i * DT, cap = (now >= OUT0 && now < OUT1 ? OUTCAP : CAP);
        var n = poisson(r, lam * DT);
        for (var k = 0; k < n; k++) { send(i, 0); tokens = Math.min(10, tokens + 0.1); }
        if (retryAt[i]) retryAt[i].forEach(function (att) { send(i, att); });
        credit += cap * DT;
        while (credit >= 1 && qh < q.length) {
          credit -= 1; var o = q[qh++]; served++;
          if (now <= o.dl) { o.done = true; good[Math.floor(i / 10)] += 1; } else wasted++;
        }
        if (qh >= q.length) credit = Math.min(credit, 1);
        if (qh > 5000) { q = q.slice(qh); qh = 0; }
        while (ph < pend.length && pend[ph].dl <= now) { var p = pend[ph++]; if (!p.done) fail(i, p); }
        if (ph > 5000) { pend = pend.slice(ph); ph = 0; }
      }
      for (var s = 0; s < load.length; s++) { load[s] *= 10; good[s] *= 10; if (load[s] / CAP > peak) peak = load[s] / CAP; }
      // recovery: first time after OUT1 that goodput, averaged over 1 s, stays >= 90% of demand for 2 s
      var avg = new Float64Array(load.length), rec = null;
      for (s = 0; s < load.length; s++) { var sum = 0, c = 0; for (var u = Math.max(0, s - 9); u <= s; u++) { sum += good[u]; c++; } avg[s] = sum / c; }
      for (s = OUT1 * 10 + 10; s < load.length - 20; s++) {
        var ok = true; for (u = 0; u < 20; u++) { if (avg[s + u] < 0.9 * lam) { ok = false; break; } }
        if (ok) { rec = Math.max(0, (s - 9) / 10 - OUT1); break; }
      }
      return { load: load, good: good, wasted: served ? wasted / served : 0, rec: rec, peak: peak, lam: lam };
    }
    var api = OG.canvas(root.querySelector("#st-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), mx = 0;
      for (var s = 0; s < res.load.length; s++) mx = Math.max(mx, res.load[s]);
      mx = Math.max(mx, CAP) * 1.1;
      var P = mp(w, h, 0, T, 0, mx, { l: 46, r: 12, t: 12, b: 24 });
      var stp = mx > 2500 ? 1000 : 500;
      for (var v = 0; v <= mx; v += stp) { MK.line(ctx, P.x(0), P.y(v), P.x(T), P.y(v), pal.grid, 1); MK.text(ctx, v >= 1000 ? (v / 1000) + "k" : String(v), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 9.5); }
      for (var t = 0; t <= T; t += 10) MK.text(ctx, t + " s", P.x(t), h - 10, pal.muted, pal, t === 0 ? "left" : t === T ? "right" : "center", 600, 9.5);
      ctx.fillStyle = pal.phaseA(0.08); ctx.fillRect(P.x(OUT0), P.y(mx), P.x(OUT1) - P.x(OUT0), P.y(0) - P.y(mx));
      ctx.beginPath(); ctx.moveTo(P.x(0), P.y(CAP)); ctx.lineTo(P.x(OUT0), P.y(CAP)); ctx.lineTo(P.x(OUT0), P.y(OUTCAP)); ctx.lineTo(P.x(OUT1), P.y(OUTCAP)); ctx.lineTo(P.x(OUT1), P.y(CAP)); ctx.lineTo(P.x(T), P.y(CAP));
      ctx.strokeStyle = pal.muted; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      [[res.load, pal.phase, 2.2], [res.good, pal.green, 2.2]].forEach(function (c) {
        ctx.beginPath(); for (var s = 0; s < c[0].length; s++) { var x = P.x((s + 0.5) / 10), y = P.y(c[0][s]); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.strokeStyle = c[1]; ctx.lineWidth = c[2]; ctx.stroke();
      });
      MK.text(ctx, "degraded", P.x((OUT0 + OUT1) / 2), P.y(mx) + 10, pal.muted, pal, "center", 600, 10);
    }, { height: 250 });
    var qBtn = root.querySelector("#st-q");
    function upd() {
      res = compute();
      root.querySelector("#st-rec").textContent = res.rec === null ? "none within " + (T - OUT1) + " s" : res.rec.toFixed(1) + " s";
      root.querySelector("#st-peak").textContent = res.peak.toFixed(1) + "×";
      root.querySelector("#st-waste").textContent = (res.wasted * 100).toFixed(0) + "%";
      qBtn.textContent = "🚧 Bounded queue (shed load): " + (st.bounded ? "on" : "off"); qBtn.classList.toggle("is-on", st.bounded);
      var m = root.querySelector("#st-msg");
      m.classList.toggle("bad", res.rec === null);
      m.textContent = res.rec === null ? "Metastable failure: capacity is back, but the queue is full of requests whose clients have already given up, every answer arrives too late, and the retries keep the load above capacity. The system stays down until something removes load."
        : "Recovered " + res.rec.toFixed(1) + " s after capacity returned" + (res.wasted > 0.05 ? ", after burning " + (res.wasted * 100).toFixed(0) + "% of all the work it did on requests nobody was waiting for." : ".");
      api.redraw();
    }
    MK.chips(root.querySelector("#st-pol"), [{ label: "no retries", value: "none" }, { label: "3 immediate retries", value: "immediate" }, { label: "3 retries, exponential backoff", value: "backoff" }, { label: "backoff + full jitter", value: "jitter" }, { label: "+ retry budget (10%)", value: "budget" }], st.pol, function (v) { st.pol = v; upd(); });
    qBtn.addEventListener("click", function () { st.bounded = !st.bounded; upd(); });
    MK.bind(root, "st-d", function (v) { return v + "%"; }, function (v) { st.d = v; upd(); });
    upd();
  }
})();
