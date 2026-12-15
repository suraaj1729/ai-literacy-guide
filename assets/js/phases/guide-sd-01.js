/* ==========================================================================
   System Design · Chapter 1 · Requirements and Estimation — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".sd-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".sd-msg.bad{color:var(--red)}",
    ".sd-legend{display:flex;flex-wrap:wrap;gap:12px;font:600 12px/1.2 var(--font-mono);color:var(--text-2);margin:8px 0 0}",
    ".sd-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}"
  ]);

  OG.onReady(function () { capacity(); fanout(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }
  function si(n, unit) {   // 12345 -> "12.3 k"
    var u = [["P", 1e15], ["T", 1e12], ["G", 1e9], ["M", 1e6], ["k", 1e3]];
    for (var i = 0; i < u.length; i++) if (n >= u[i][1]) return (n / u[i][1]).toFixed(n / u[i][1] < 100 ? 1 : 0) + " " + u[i][0] + (unit || "");
    return (n < 10 ? n.toFixed(1) : Math.round(n)) + (unit ? " " + unit : "");
  }
  function bytes(b) {
    var u = [["PB", 1e15], ["TB", 1e12], ["GB", 1e9], ["MB", 1e6], ["KB", 1e3]];
    for (var i = 0; i < u.length; i++) if (b >= u[i][1]) return (b / u[i][1]).toFixed(b / u[i][1] < 10 ? 1 : 0) + " " + u[i][0];
    return Math.round(b) + " B";
  }

  /* ======================================================================
     Capacity estimator
     ====================================================================== */
  function capacity() {
    var root = MK.mount("demo-capacity",
      `<p class="demo-desc">A back-of-the-envelope model of a service. Set the usage assumptions on the right; the readouts give average and peak load, storage and bandwidth, and the number of application servers needed. The chart shows one day of traffic with the chosen peak-to-average ratio, and the capacity those servers provide.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="cp-cv"></canvas></div>
         <div class="readout"><div><span>writes / s (avg)</span><b id="cp-w"></b></div><div><span>reads / s (avg)</span><b id="cp-r"></b></div><div><span>peak requests / s</span><b id="cp-pk" class="hl"></b></div><div><span>new data / day</span><b id="cp-day"></b></div><div><span>stored (with replicas)</span><b id="cp-st"></b></div><div><span>peak egress</span><b id="cp-bw"></b></div><div><span>app servers</span><b id="cp-n" class="hl"></b></div></div>
         <p class="sd-msg" id="cp-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("cp-dau", "daily active users", 4, 9, 0.1, 7, function (v) { return si(Math.pow(10, v)); })}
         ${MK.slider("cp-wpu", "writes per user per day", 0.1, 50, 0.1, 2, function (v) { return v.toFixed(1); })}
         ${MK.slider("cp-rw", "reads per write", 1, 300, 1, 50)}
         ${MK.slider("cp-pf", "peak-to-average ratio", 1, 8, 0.1, 3, function (v) { return v.toFixed(1) + "×"; })}
         ${MK.slider("cp-obj", "bytes stored per write", 2, 7, 0.1, 3, function (v) { return bytes(Math.pow(10, v)); })}
         ${MK.slider("cp-resp", "bytes returned per read", 2, 7, 0.1, 4, function (v) { return bytes(Math.pow(10, v)); })}
         ${MK.slider("cp-yr", "retention (years)", 1, 10, 1, 5)}
         ${MK.slider("cp-rep", "replication factor", 1, 5, 1, 3)}
         ${MK.slider("cp-cap", "requests / s one server can handle", 200, 20000, 100, 2000, function (v) { return si(v); })}
       </div></div>`);
    if (!root) return;
    var st = { dau: 7, wpu: 2, rw: 50, pf: 3, obj: 3, resp: 4, yr: 5, rep: 3, cap: 2000 }, res = null, UTIL = 0.6;
    /* Daily traffic shape f(t) = exp(k cos(2π(t − 20)/24)) / I0(k): mean 1, maximum e^k / I0(k) = peak factor. */
    function I0(k) { var s = 0, t = 1; for (var m = 0; m < 40; m++) { if (m) t *= (k / 2) * (k / 2) / (m * m); s += t; } return s; }
    function kFor(pf) { if (pf <= 1.0001) return 0; var lo = 0, hi = 30; for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (Math.exp(mid) / I0(mid) < pf) lo = mid; else hi = mid; } return lo; }
    function compute() {
      var dau = Math.pow(10, st.dau), wps = dau * st.wpu / 86400, rps = wps * st.rw, avg = wps + rps, peak = avg * st.pf;
      var day = dau * st.wpu * Math.pow(10, st.obj), stored = day * 365 * st.yr * st.rep;
      var egress = rps * st.pf * Math.pow(10, st.resp) * 8;   // bits per second at peak
      var n = Math.ceil(peak / (st.cap * UTIL)) + 1;          // keep 40% headroom, plus one spare for failures and deploys
      return { wps: wps, rps: rps, avg: avg, peak: peak, day: day, stored: stored, egress: egress, n: n, k: kFor(st.pf) };
    }
    var api = OG.canvas(root.querySelector("#cp-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), i0 = I0(res.k), f = function (t) { return Math.exp(res.k * Math.cos(2 * Math.PI * (t - 20) / 24)) / i0; };
      var capLine = (res.n - 1) * st.cap, top = Math.max(res.peak, capLine, st.cap) * 1.15;
      var P = mp(w, h, 0, 24, 0, top, { l: 52, r: 12, t: 12, b: 24 });
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { var v = top * q; MK.line(ctx, P.x(0), P.y(v), P.x(24), P.y(v), pal.grid, 1); MK.text(ctx, si(v), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 9.5); });
      for (var hh = 0; hh <= 24; hh += 6) MK.text(ctx, String(hh).padStart(2, "0") + ":00", P.x(hh), h - 9, pal.muted, pal, hh === 24 ? "right" : hh === 0 ? "left" : "center", 600, 9.5);
      ctx.beginPath(); for (var i = 0; i <= 240; i++) { var t = i / 10, y = P.y(res.avg * f(t)); i ? ctx.lineTo(P.x(t), y) : ctx.moveTo(P.x(t), y); }
      ctx.lineTo(P.x(24), P.y(0)); ctx.lineTo(P.x(0), P.y(0)); ctx.closePath(); ctx.fillStyle = pal.phaseA(0.18); ctx.fill();
      ctx.beginPath(); for (var j = 0; j <= 240; j++) { var t2 = j / 10, y2 = P.y(res.avg * f(t2)); j ? ctx.lineTo(P.x(t2), y2) : ctx.moveTo(P.x(t2), y2); }
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.4; ctx.stroke();
      MK.line(ctx, P.x(0), P.y(res.avg), P.x(24), P.y(res.avg), pal.muted, 1.2, [4, 4]);
      MK.text(ctx, "average " + si(res.avg) + "/s", P.x(0) + 6, P.y(res.avg) - 8, pal.muted, pal, "left", 600, 10);
      MK.line(ctx, P.x(0), P.y(capLine), P.x(24), P.y(capLine), pal.green, 1.6, [6, 4]);
      MK.text(ctx, "capacity of " + (res.n - 1) + " servers (spare excluded)", P.x(24) - 4, P.y(capLine) - 8, pal.green, pal, "right", 600, 10);
    }, { height: 250 });
    function upd() {
      res = compute();
      root.querySelector("#cp-w").textContent = si(res.wps);
      root.querySelector("#cp-r").textContent = si(res.rps);
      root.querySelector("#cp-pk").textContent = si(res.peak);
      root.querySelector("#cp-day").textContent = bytes(res.day);
      root.querySelector("#cp-st").textContent = bytes(res.stored);
      root.querySelector("#cp-bw").textContent = si(res.egress, "bit/s");
      root.querySelector("#cp-n").textContent = res.n;
      var notes = [];
      notes.push("Peak load is " + si(res.peak) + " requests/s, " + st.pf.toFixed(1) + "× the daily average: size for the peak, not the average.");
      if (res.stored > 1e15) notes.push("At " + bytes(res.stored) + " the data no longer fits any single machine: storage, not compute, drives this design (Chapter 3).");
      else if (res.stored > 2e13) notes.push(bytes(res.stored) + " of data means sharding or an object store; a single database server will not hold it.");
      if (res.egress > 1e11) notes.push("Peak egress of " + si(res.egress, "bit/s") + " is beyond what an origin should serve: put a CDN in front (Chapter 2).");
      if (st.rw >= 20) notes.push("With " + st.rw + " reads per write, a cache in front of the database pays off quickly.");
      root.querySelector("#cp-msg").textContent = notes.join(" ");
      api.redraw();
    }
    [["cp-dau", "dau", function (v) { return si(Math.pow(10, v)); }], ["cp-wpu", "wpu", function (v) { return v.toFixed(1); }], ["cp-rw", "rw", null],
     ["cp-pf", "pf", function (v) { return v.toFixed(1) + "×"; }], ["cp-obj", "obj", function (v) { return bytes(Math.pow(10, v)); }], ["cp-resp", "resp", function (v) { return bytes(Math.pow(10, v)); }],
     ["cp-yr", "yr", null], ["cp-rep", "rep", null], ["cp-cap", "cap", function (v) { return si(v); }]].forEach(function (c) {
      MK.bind(root, c[0], c[2], function (v) { st[c[1]] = v; upd(); });
    });
    upd();
  }

  /* ======================================================================
     Tail latency at scale: fan-out and hedged requests
     ====================================================================== */
  function fanout() {
    var R = 6000, SLOW = 200;
    var root = MK.mount("demo-fanout",
      `<p class="demo-desc">A request is answered by calling N backends in parallel and waiting for all of them (a search over N index shards, a page built from N services). Each backend call takes about 10 ms, but a small share of calls hit a ${SLOW} ms pause: a garbage collection, a slow disk, a noisy neighbour. Each curve plots latency (across, log scale) against percentile (up), from ${R.toLocaleString("en-US")} simulated requests; the vertical scale stretches out the tail, so p90, p99 and p99.9 are evenly spaced.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="fo-cv"></canvas></div>
         <div class="sd-legend"><span><i style="background:var(--muted)"></i>one backend call</span><span><i style="background:var(--phase)"></i>request with fan-out N</span><span><i style="background:var(--green)"></i>with hedged calls</span></div>
         <div class="readout"><div><span>request p50 / p99</span><b id="fo-p" class="hl"></b></div><div><span>requests over 100 ms</span><b id="fo-s"></b></div><div><span>theory 1 − (1 − p)^N</span><b id="fo-t"></b></div><div><span>hedged p50 / p99</span><b id="fo-hp"></b></div><div><span>extra calls from hedging</span><b id="fo-x"></b></div></div>
         <p class="sd-msg" id="fo-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("fo-n", "fan-out N (backends per request)", 1, 200, 1, 50)}
         ${MK.slider("fo-p", "share of slow backend calls p", 0, 0.05, 0.001, 0.01, function (v) { return (v * 100).toFixed(1) + "%"; })}
         ${MK.slider("fo-h", "hedge: send a second call after", 5, 100, 1, 20, function (v) { return v + " ms"; })}
         <p class="small muted" style="margin:6px 0 0">A hedged call is a second copy of the same call, sent to another replica if the first has not answered after the hedge delay; the request uses whichever answers first. It costs extra load only for the calls that were already slow.</p>
       </div></div>`);
    if (!root) return;
    var st = { n: 50, p: 0.01, h: 20 }, res = null;
    // Fixed random streams so moving a slider changes the parameter, not the luck.
    var MAXN = 200, base1 = new Float32Array(R * MAXN), base2 = new Float32Array(R * MAXN), u1 = new Float32Array(R * MAXN), u2 = new Float32Array(R * MAXN), r = MK.rng(42);
    for (var i = 0; i < R * MAXN; i++) { base1[i] = 10 * Math.exp(0.3 * MK.randn(r)); base2[i] = 10 * Math.exp(0.3 * MK.randn(r)); u1[i] = r(); u2[i] = r(); }
    function pct(sorted, q) { return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]; }
    function compute() {
      var single = new Float64Array(R), req = new Float64Array(R), hed = new Float64Array(R), extra = 0;
      for (var a = 0; a < R; a++) {
        var worst = 0, worstH = 0;
        for (var k = 0; k < st.n; k++) {
          var j = a * MAXN + k, l1 = base1[j] + (u1[j] < st.p ? SLOW : 0);
          if (k === 0) single[a] = l1;
          if (l1 > worst) worst = l1;
          var lh = l1;
          if (l1 > st.h) { extra++; var l2 = st.h + base2[j] + (u2[j] < st.p ? SLOW : 0); if (l2 < lh) lh = l2; }
          if (lh > worstH) worstH = lh;
        }
        req[a] = worst; hed[a] = worstH;
      }
      [single, req, hed].forEach(function (x) { x.sort(); });
      var over = 0; for (var b = 0; b < R; b++) if (req[b] > 100) over++;
      return { single: single, req: req, hed: hed, over: over / R, extra: extra / (R * st.n) };
    }
    var api = OG.canvas(root.querySelector("#fo-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), lx = function (v) { return Math.log10(Math.max(v, 3)); }, TOP = 3.3;
      var ty = function (q) { return Math.min(TOP, -Math.log10(Math.max(1 - q, 1e-9))); };   // percentile axis: p90 → 1, p99 → 2, p99.9 → 3
      var P = mp(w, h, lx(3), lx(500), 0, TOP, { l: 46, r: 12, t: 12, b: 26 });
      [[0, "p0"], [0.5, "p50"], [0.9, "p90"], [0.99, "p99"], [0.999, "p99.9"]].forEach(function (t) { var y = P.y(ty(t[0])); MK.line(ctx, P.x(lx(3)), y, P.x(lx(500)), y, pal.grid, 1); MK.text(ctx, t[1], P.x(lx(3)) - 6, y, pal.muted, pal, "right", 600, 9.5); });
      [5, 10, 20, 50, 100, 200, 500].forEach(function (v) { MK.line(ctx, P.x(lx(v)), P.y(0), P.x(lx(v)), P.y(TOP), pal.grid, 1); MK.text(ctx, v + " ms", P.x(lx(v)), h - 10, pal.muted, pal, v === 500 ? "right" : "center", 600, 9.5); });
      ctx.save(); ctx.beginPath(); ctx.rect(P.x(lx(3)), P.y(TOP), P.x(lx(500)) - P.x(lx(3)), P.y(0) - P.y(TOP)); ctx.clip();
      [[res.single, pal.muted, 1.8], [res.req, pal.phase, 2.6], [res.hed, pal.green, 2.2]].forEach(function (c) {
        ctx.beginPath(); var arr = c[0], n = arr.length;
        for (var i = 0; i < n; i += (i < 0.9 * n ? 12 : 1)) { var x = P.x(lx(arr[i])), y = P.y(ty((i + 0.5) / n)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.strokeStyle = c[1]; ctx.lineWidth = c[2]; ctx.stroke();
      });
      ctx.restore();
    }, { height: 250 });
    function upd() {
      res = compute();
      var p50 = pct(res.req, 0.5), p99 = pct(res.req, 0.99), h50 = pct(res.hed, 0.5), h99 = pct(res.hed, 0.99), th = 1 - Math.pow(1 - st.p, st.n);
      root.querySelector("#fo-p").textContent = p50.toFixed(0) + " / " + p99.toFixed(0) + " ms";
      root.querySelector("#fo-s").textContent = (res.over * 100).toFixed(1) + "%";
      root.querySelector("#fo-t").textContent = (th * 100).toFixed(1) + "%";
      root.querySelector("#fo-hp").textContent = h50.toFixed(0) + " / " + h99.toFixed(0) + " ms";
      root.querySelector("#fo-x").textContent = (res.extra * 100).toFixed(1) + "%";
      var m = root.querySelector("#fo-msg");
      m.textContent = (res.over > 0.5 ? "With fan-out " + st.n + ", a " + (st.p * 100).toFixed(1) + "% problem on each backend has become the median request: " + (res.over * 100).toFixed(0) + "% of requests wait for at least one slow call. " :
        res.over > 0.05 ? "A " + (st.p * 100).toFixed(1) + "% tail on each backend becomes " + (res.over * 100).toFixed(1) + "% of requests at fan-out " + st.n + ". " :
          "At this fan-out the backend tail barely shows in the request latency. ") +
        "Hedging after " + st.h + " ms brings the request p99 from " + p99.toFixed(0) + " to " + h99.toFixed(0) + " ms for " + (res.extra * 100).toFixed(1) + "% more backend calls.";
      api.redraw();
    }
    MK.bind(root, "fo-n", null, function (v) { st.n = v; upd(); });
    MK.bind(root, "fo-p", function (v) { return (v * 100).toFixed(1) + "%"; }, function (v) { st.p = v; upd(); });
    MK.bind(root, "fo-h", function (v) { return v + " ms"; }, function (v) { st.h = v; upd(); });
    upd();
  }
})();
