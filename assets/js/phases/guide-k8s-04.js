/* ==========================================================================
   Kubernetes · Chapter 4 · Stateful Workloads and Safe Rollouts — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".k4-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".k4-msg.bad{color:var(--red)}",
    ".k4-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".k4-row .lbl{font-size:12.5px;color:var(--text-3);min-width:8em}"
  ]);

  OG.onReady(function () { rolloutLab(); shutdownLab(); });

  /* ======================================================================
     Rolling updates: maxSurge, maxUnavailable, readiness and bad versions
     ====================================================================== */
  function rolloutLab() {
    var N = 10, DUR = 400;
    var root = MK.mount("demo-rollout",
      `<p class="demo-desc">A Deployment with ${N} replicas rolls out a new version, following the Deployment controller's rules: never more than <i>${N} + maxSurge</i> Pods in total, never fewer than <i>${N} − maxUnavailable</i> ready Pods. A new Pod counts as available once its readiness probe passes, after its start-up time. Try a version that crashes on start, and one that starts fine but answers with errors.</p>
       <div class="k4-row"><span class="lbl">strategy</span><span id="ro-strat"></span></div>
       <div class="k4-row"><span class="lbl">new version</span><span id="ro-ver"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="ro-cv"></canvas></div>
         <div class="readout"><div><span>rollout finished</span><b id="ro-done" class="hl"></b></div><div><span>fewest ready Pods</span><b id="ro-min"></b></div><div><span>most Pods at once</span><b id="ro-max"></b></div><div><span>requests on the new version, during the rollout</span><b id="ro-err"></b></div></div>
         <p class="k4-msg" id="ro-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("ro-surge", "maxSurge (Pods)", 0, 10, 1, 3)}
         ${MK.slider("ro-unav", "maxUnavailable (Pods)", 0, 10, 1, 2)}
         ${MK.slider("ro-start", "start-up until ready (s)", 5, 90, 5, 30)}
       </div></div>`);
    if (!root) return;
    var st = { strat: "rolling", ver: "good", surge: 3, unav: 2, start: 30 }, res = null;

    function sim() {
      if (st.strat === "rolling" && st.surge === 0 && st.unav === 0) return { invalid: true };
      var old = N, news = [], series = [], minReady = N, maxPods = N, done = -1, newServed = 0, total = 0;
      for (var t = 0; t < DUR; t++) {
        var newReady = news.filter(function (p) { return st.ver !== "crash" && p.ready <= t; }).length;
        if (st.strat === "recreate") {
          if (t === 0) old = 0;
          if (t === 0) for (var i = 0; i < N; i++) news.push({ ready: t + st.start });
        } else {
          // scale the new ReplicaSet up within the surge budget
          var room = N + st.surge - (old + news.length);
          var want = N - news.length;
          for (var j = 0; j < Math.min(room, want); j++) news.push({ ready: t + st.start });
          // scale the old ReplicaSet down while enough Pods stay available
          var newUnavailable = news.length - newReady;
          var canDown = old + news.length - (N - st.unav) - newUnavailable;
          old -= Math.max(0, Math.min(old, canDown));
        }
        newReady = news.filter(function (p) { return st.ver !== "crash" && p.ready <= t; }).length;
        var ready = old + newReady;
        minReady = Math.min(minReady, ready);
        maxPods = Math.max(maxPods, old + news.length);
        if (ready > 0 && done < 0) { newServed += newReady / ready; total++; }
        series.push({ old: old, ready: newReady, pending: news.length - newReady });
        if (done < 0 && old === 0 && newReady === N) done = t;
      }
      return { series: series, minReady: minReady, maxPods: maxPods, done: done, newShare: total ? newServed / total : 0 };
    }

    var api = OG.canvas(root.querySelector("#ro-cv"), function (ctx, w, h) {
      if (!res || res.invalid) return;
      var pal = OG.palette(), L = 30, R = 10, T = 22, B = 22, ymax = 20, span = 240;
      var x = function (t) { return L + t / span * (w - L - R); }, y = function (v) { return h - B - v / ymax * (h - B - T); };
      for (var v = 0; v <= ymax; v += 5) { MK.line(ctx, L, y(v), w - R, y(v), pal.grid, 1); MK.text(ctx, String(v), L - 6, y(v), pal.muted, pal, "right", 600, 9.5); }
      for (var s = 0; s <= span; s += 40) MK.text(ctx, s + " s", x(s), h - 8, pal.muted, pal, "center", 600, 9.5);
      var bw = (w - L - R) / span + 0.5, newCol = st.ver === "errors" ? pal.red : pal.green;
      for (var t = 0; t < span; t++) {
        var p = res.series[t], y0 = y(0);
        ctx.fillStyle = "rgba(148,163,184,.55)"; ctx.fillRect(x(t), y(p.old), bw, y0 - y(p.old));
        ctx.fillStyle = newCol; ctx.globalAlpha = 0.75; ctx.fillRect(x(t), y(p.old + p.ready), bw, y(p.old) - y(p.old + p.ready));
        ctx.fillStyle = pal.amber; ctx.globalAlpha = 0.45; ctx.fillRect(x(t), y(p.old + p.ready + p.pending), bw, y(p.old + p.ready) - y(p.old + p.ready + p.pending)); ctx.globalAlpha = 1;
      }
      if (st.strat === "rolling") {
        MK.line(ctx, L, y(N - st.unav), w - R, y(N - st.unav), pal.text, 1, [4, 4]);
        MK.text(ctx, "min ready " + (N - st.unav), w - R - 2, y(N - st.unav) + 9, pal.text, pal, "right", 600, 9);
        MK.line(ctx, L, y(N + st.surge), w - R, y(N + st.surge), pal.amber, 1, [4, 4]);
        MK.text(ctx, "max Pods " + (N + st.surge), w - R - 2, y(N + st.surge) - 8, pal.amber, pal, "right", 600, 9);
      }
      MK.text(ctx, "old (ready)", L + 4, 10, pal.muted, pal, "left", 700, 9.5);
      MK.text(ctx, st.ver === "errors" ? "new, ready, failing" : "new (ready)", L + 76, 10, newCol, pal, "left", 700, 9.5);
      MK.text(ctx, "new (starting / not ready)", L + 196, 10, pal.amber, pal, "left", 700, 9.5);
    }, { height: 230 });

    function upd() {
      res = sim();
      var m = root.querySelector("#ro-msg");
      if (res.invalid) {
        ["ro-done", "ro-min", "ro-max", "ro-err"].forEach(function (id) { root.querySelector("#" + id).textContent = "–"; });
        m.textContent = "maxSurge and maxUnavailable cannot both be 0: the controller could neither add a Pod nor remove one. The API server rejects this.";
        m.classList.add("bad"); api.redraw(); return;
      }
      root.querySelector("#ro-done").textContent = res.done >= 0 ? res.done + " s" : "never";
      root.querySelector("#ro-min").textContent = res.minReady + " of " + N;
      root.querySelector("#ro-max").textContent = String(res.maxPods);
      root.querySelector("#ro-err").textContent = Math.round(res.newShare * 100) + "%";
      var t, bad = false;
      if (st.strat === "recreate") { t = st.ver === "crash" ? "Recreate killed every old Pod first, and the new ones never become ready: the service is down until someone rolls back." : "Recreate stops all old Pods, then starts the new ones: " + st.start + " s with zero ready Pods. Use it only when two versions must never run at once (an exclusive lock, an incompatible schema)."; bad = true; }
      else if (st.ver === "crash") { t = "The new Pods never become ready, so the controller cannot remove more old Pods: it stops with " + res.series[DUR - 1].old + " old Pods serving and " + (res.series[DUR - 1].pending) + " new ones crash-looping. Capacity never fell below " + res.minReady + ". After progressDeadlineSeconds (600 s by default) the Deployment reports ProgressDeadlineExceeded; it does not roll back by itself."; bad = true; }
      else if (st.ver === "errors") { t = "Readiness passed, so the controller believed the new version healthy and finished the rollout in " + res.done + " s. Over the rollout the broken version answered " + Math.round(res.newShare * 100) + "% of requests, and then all of them. Readiness probes check that a Pod can serve, not that it serves correctly: catch this with a canary that watches error rates."; bad = true; }
      else t = "Done in " + res.done + " s, never below " + res.minReady + " ready Pods, with at most " + res.maxPods + " Pods (the surge you pay for). More surge or more unavailability makes it faster; every wave waits for the new Pods' start-up.";
      m.classList.toggle("bad", bad);
      m.textContent = t;
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#ro-strat"), [{ label: "RollingUpdate", value: "rolling" }, { label: "Recreate", value: "recreate" }], st.strat, function (v) { st.strat = v; upd(); });
    MK.chips(root.querySelector("#ro-ver"), [{ label: "works", value: "good" }, { label: "crashes on start", value: "crash" }, { label: "ready, but returns errors", value: "errors" }], st.ver, function (v) { st.ver = v; upd(); });
    MK.bind(root, "ro-surge", null, function (v) { st.surge = v; upd(); });
    MK.bind(root, "ro-unav", null, function (v) { st.unav = v; upd(); });
    MK.bind(root, "ro-start", null, function (v) { st.start = v; upd(); });
    upd();
  }

  /* ======================================================================
     The shutdown race: endpoint removal versus SIGTERM
     ====================================================================== */
  function shutdownLab() {
    var NODES = 20, RATE = 20, SPAN = 40;   // RATE: new requests per second from each node's clients to this Pod
    var root = MK.mount("demo-shutdown",
      `<p class="demo-desc">At t = 0 a Pod is deleted (a rollout, a scale-down, a drain). Two things start <b>in parallel</b>: the kubelet runs the preStop hook and then sends SIGTERM, and the control plane removes the Pod from the Service's endpoints, after which kube-proxy on each of the ${NODES} nodes updates its rules, each at its own moment. Until a node has updated, its clients keep opening connections to this Pod (${RATE} requests a second per node). Requests take up to the time shown to complete. After the grace period the kubelet sends SIGKILL.</p>
       <div class="k4-row"><span class="lbl">application</span><span id="sd-app"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="sd-cv"></canvas></div>
         <div class="readout"><div><span>requests refused</span><b id="sd-ref" class="hl"></b></div><div><span>in-flight requests cut off</span><b id="sd-cut"></b></div><div><span>last node updated</span><b id="sd-last"></b></div><div><span>Pod gone at</span><b id="sd-gone"></b></div></div>
         <p class="k4-msg" id="sd-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("sd-pre", "preStop sleep (s)", 0, 20, 1, 0)}
         ${MK.slider("sd-prop", "endpoint propagation, slowest node (s)", 1, 15, 1, 5)}
         ${MK.slider("sd-req", "longest request (s)", 1, 40, 1, 3)}
         ${MK.slider("sd-grace", "terminationGracePeriodSeconds", 5, 60, 5, 30)}
       </div></div>`);
    if (!root) return;
    var st = { app: "graceful", pre: 0, prop: 5, req: 3, grace: 30 }, res = null;

    function sim() {
      var r = MK.rng(3), nodes = [], i;
      for (i = 0; i < NODES; i++) nodes.push(0.3 + (st.prop - 0.3) * Math.pow(r(), 2));   // most nodes fast, a few slow
      nodes[NODES - 1] = st.prop;
      var sigterm = Math.min(st.pre, st.grace), kill = st.grace;
      var acceptUntil = sigterm, refused = 0, cut = 0, served = 0, arrivals = [];
      var lastReq = 0;
      for (i = 0; i < NODES; i++) {
        for (var k = -Math.ceil(st.req * RATE); k < nodes[i] * RATE; k++) {   // from requests already in flight at t = 0
          var t = k / RATE + (i * 0.37 % 1) / RATE, dur = 0.05 + r() * (st.req - 0.05);
          if (t + dur <= 0) continue;
          if (t > nodes[i]) break;
          if (t >= acceptUntil) { refused++; arrivals.push({ t: t, ok: false }); continue; }
          var end = t + dur;
          if (st.app === "abrupt" ? end > sigterm : end > kill) { cut++; arrivals.push({ t: t, ok: false }); }
          else { served++; arrivals.push({ t: t, ok: true }); lastReq = Math.max(lastReq, end); }
        }
      }
      var gone = st.app === "abrupt" ? sigterm : Math.min(kill, Math.max(sigterm, lastReq));
      return { nodes: nodes, refused: refused, cut: cut, served: served, sigterm: sigterm, kill: kill, gone: gone, arrivals: arrivals };
    }

    var api = OG.canvas(root.querySelector("#sd-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 64, R = 10, T = 36, B = 24, span = Math.max(SPAN, res.kill + 2);
      var x = function (t) { return L + t / span * (w - L - R); };
      var rowH = (h - T - B) / NODES;
      for (var s = 0; s <= span; s += 5) { MK.line(ctx, x(s), T, x(s), h - B, pal.grid, 1); MK.text(ctx, s + " s", x(s), h - 9, pal.muted, pal, "center", 600, 9.5); }
      ctx.fillStyle = "rgba(52,211,153,.12)"; ctx.fillRect(x(0), T, x(res.sigterm) - x(0), h - T - B);
      MK.line(ctx, x(res.sigterm), T, x(res.sigterm), h - B, pal.amber, 1.5);
      MK.text(ctx, "SIGTERM", x(res.sigterm) + 3, T - 8, pal.amber, pal, "left", 700, 9.5);
      MK.line(ctx, x(res.kill), T, x(res.kill), h - B, pal.red, 1.5, [4, 3]);
      MK.text(ctx, "SIGKILL", x(res.kill) - 3, T - 8, pal.red, pal, "right", 700, 9.5);
      res.nodes.forEach(function (d, i) {
        var yy = T + (i + 0.5) * rowH;
        ctx.strokeStyle = d <= res.sigterm ? pal.green : pal.red; ctx.lineWidth = Math.max(2, rowH * 0.45); ctx.beginPath(); ctx.moveTo(x(0), yy); ctx.lineTo(x(d), yy); ctx.stroke();
      });
      MK.text(ctx, "node 1", L - 6, T + rowH * 0.5, pal.muted, pal, "right", 600, 9);
      MK.text(ctx, "node " + NODES, L - 6, T + rowH * (NODES - 0.5), pal.muted, pal, "right", 600, 9);
      MK.text(ctx, "bars: how long each node keeps sending here (red: after SIGTERM)", L, 9, pal.muted, pal, "left", 600, 9.5);
    }, { height: 250 });

    function upd() {
      res = sim();
      root.querySelector("#sd-ref").textContent = res.refused.toLocaleString("en-US");
      root.querySelector("#sd-cut").textContent = res.cut.toLocaleString("en-US");
      root.querySelector("#sd-last").textContent = st.prop + " s";
      root.querySelector("#sd-gone").textContent = res.gone.toFixed(1) + " s";
      var m = root.querySelector("#sd-msg"), t;
      if (st.app === "abrupt" && res.refused === 0 && res.cut === 0) t = "Here even an application that exits at once loses nothing: the preStop sleep outlasted both the propagation and the requests in flight, so no traffic was left at SIGTERM. Graceful shutdown is still the robust choice, for long requests and slow nodes.";
      else if (st.app === "abrupt") t = "The application exits as soon as it gets SIGTERM: every request in flight is cut off (" + res.cut + ") and every node that has not yet updated its rules sends requests into a closed port (" + res.refused + " refused). Handle SIGTERM: Spring Boot's server.shutdown=graceful.";
      else if (res.refused > 0) t = "Graceful shutdown finishes requests in flight, but it stops accepting new connections at SIGTERM, which arrived " + (st.pre ? "after only " + st.pre + " s" : "immediately") + ", while nodes kept sending new requests for up to " + st.prop + " s: " + res.refused + " were refused. Add a preStop sleep longer than the slowest propagation.";
      else if (res.cut > 0) t = "No requests were refused, but " + res.cut + " long requests were still running when the grace period ended and SIGKILL arrived. The grace period must cover the preStop sleep plus the longest request.";
      else t = "Clean: the preStop sleep kept the Pod accepting until every node had updated (" + st.prop + " s), then graceful shutdown let the requests in flight finish before SIGKILL. The Pod was gone at " + res.gone.toFixed(1) + " s.";
      m.classList.toggle("bad", res.refused > 0 || res.cut > 0);
      m.textContent = t;
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#sd-app"), [{ label: "Spring Boot, graceful shutdown", value: "graceful" }, { label: "exits on SIGTERM", value: "abrupt" }], st.app, function (v) { st.app = v; upd(); });
    MK.bind(root, "sd-pre", null, function (v) { st.pre = v; upd(); });
    MK.bind(root, "sd-prop", null, function (v) { st.prop = v; upd(); });
    MK.bind(root, "sd-req", null, function (v) { st.req = v; upd(); });
    MK.bind(root, "sd-grace", null, function (v) { st.grace = v; upd(); });
    upd();
  }
})();
