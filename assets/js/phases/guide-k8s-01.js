/* ==========================================================================
   Kubernetes · Chapter 1 · Architecture and Core Objects — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ds-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ds-msg.bad{color:var(--red)}",
    ".ds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ds-row .lbl{font-size:12.5px;color:var(--muted);min-width:9.5em}",
    ".ap-flow{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px}",
    ".ap-step{flex:1 1 120px;border:1px solid var(--border);border-radius:10px;padding:8px 10px;font-size:12.5px;line-height:1.35;background:var(--bg-2)}",
    ".ap-step b{display:block;font-size:12px;letter-spacing:.02em;margin-bottom:3px}",
    ".ap-step.ok{border-color:rgba(52,211,153,.6)}.ap-step.ok b{color:var(--green)}",
    ".ap-step.fail{border-color:var(--red);background:rgba(248,113,113,.10)}.ap-step.fail b{color:var(--red)}",
    ".ap-step.skip{opacity:.38}",
    ".ap-result{font-family:var(--font-mono);font-size:12.5px;padding:10px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word}"
  ]);

  OG.onReady(function () { reconcileLab(); apiPathLab(); });

  function n0(v) { return Math.round(v).toLocaleString("en-US"); }

  /* ======================================================================
     Level-triggered versus edge-triggered controllers
     ====================================================================== */
  function reconcileLab() {
    var DUR = 180, START = 3;
    var root = MK.mount("demo-reconcile",
      `<p class="demo-desc">A ReplicaSet-like controller keeps the number of running pods equal to the desired count, which changes from 3 to 6 at 60 s and to 2 at 120 s. Pods crash at random and are removed. Some changes never reach the controller (a watch connection drops, the controller restarts). An <b>edge-triggered</b> controller acts on the changes it hears about ("a pod was deleted: create one"); a <b>level-triggered</b> one, on any change or on a periodic resync, compares the whole desired state with the whole actual state and fixes the difference. A new pod takes ${START} s to start.</p>
       <div class="ds-row"><span class="lbl">controller</span><span id="rc-mode"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="rc-cv"></canvas></div>
         <div class="readout"><div><span>time at the desired count</span><b id="rc-ok" class="hl"></b></div><div><span>longest time at the wrong count</span><b id="rc-long"></b></div><div><span>changes missed</span><b id="rc-miss"></b></div><div><span>pods created</span><b id="rc-made"></b></div></div>
         <p class="ds-msg" id="rc-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("rc-crash", "pod crashes per minute", 0, 6, 0.5, 2)}
         ${MK.slider("rc-loss", "changes the controller misses (%)", 0, 50, 5, 15)}
         ${MK.slider("rc-resync", "resync period, level-triggered (s; 0 = off)", 0, 60, 5, 30)}
       </div></div>`);
    if (!root) return;
    var st = { mode: "edge", crash: 2, loss: 15, resync: 30 }, res = null;

    function desired(t) { return t < 60 ? 3 : t < 120 ? 6 : 2; }

    function sim() {
      // the outside world is drawn first, so both controllers face exactly the same crashes and lost changes
      var r = MK.rng(11), world = [];
      for (var t0 = 0; t0 < DUR; t0++) world.push({ crash: r() < st.crash / 60, pick: r(), lostScale: r() < st.loss / 100, lostCrash: r() < st.loss / 100 });
      var pods = [], seq = 0, made = 0, missed = 0, ok = 0, wrong = 0, longest = 0, series = [];
      function create(t) { pods.push({ id: ++seq, ready: t + START }); made++; }
      for (var i = 0; i < 3; i++) pods.push({ id: ++seq, ready: 0 });
      var lastDesired = 3, lastResync = 0;
      for (var t = 0; t < DUR; t++) {
        var w = world[t], events = [], d = desired(t);
        if (d !== lastDesired) { if (w.lostScale) missed++; else events.push({ type: "scale", delta: d - lastDesired }); lastDesired = d; }
        if (w.crash && pods.length) {                                   // a random pod crashes
          pods.splice(Math.floor(w.pick * pods.length), 1);
          if (w.lostCrash) missed++; else events.push({ type: "deleted" });
        }
        if (st.mode === "edge") {                                       // react to each change heard about
          events.forEach(function (e) {
            if (e.type === "deleted") create(t);
            else if (e.delta > 0) for (var j = 0; j < e.delta; j++) create(t);
            else pods.splice(0, Math.min(pods.length, -e.delta));
          });
        } else {                                                        // compare the whole desired and actual state
          var tick = st.resync > 0 && t - lastResync >= st.resync;
          if (tick) lastResync = t;
          if (events.length || tick) {
            var diff = d - pods.length;
            if (diff > 0) for (var j2 = 0; j2 < diff; j2++) create(t);
            else if (diff < 0) pods.splice(pods.length + diff, -diff);  // remove the newest
          }
        }
        var running = pods.filter(function (p) { return p.ready <= t; }).length;
        if (pods.length === d && running === d) ok++;
        wrong = pods.length === d ? 0 : wrong + 1;
        longest = Math.max(longest, wrong);
        series.push({ t: t, d: d, n: pods.length, run: running });
      }
      return { series: series, ok: ok / DUR, end: pods.length, missed: missed, made: made, longest: longest, wrongAtEnd: wrong };
    }

    var api = OG.canvas(root.querySelector("#rc-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 34, R = 10, T = 22, B = 24, ymax = 8;
      var x = function (t) { return L + t / DUR * (w - L - R); }, y = function (v) { return h - B - v / ymax * (h - B - T); };
      for (var v = 0; v <= ymax; v += 2) { MK.line(ctx, L, y(v), w - R, y(v), pal.grid, 1); MK.text(ctx, String(v), L - 6, y(v), pal.muted, pal, "right", 600, 9.5); }
      for (var s = 0; s <= DUR; s += 30) MK.text(ctx, s + " s", x(s), h - 9, pal.muted, pal, "center", 600, 9.5);
      function step(key, color, width, dash) {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath();
        res.series.forEach(function (p, i) { var yy = y(p[key]); if (i) { ctx.lineTo(x(p.t), y(res.series[i - 1][key])); ctx.lineTo(x(p.t), yy); } else ctx.moveTo(x(p.t), yy); });
        ctx.lineTo(x(DUR), y(res.series[res.series.length - 1][key])); ctx.stroke(); ctx.setLineDash([]);
      }
      step("d", pal.text, 1.5, [5, 4]);
      step("n", pal.phase, 2.2);
      step("run", pal.cyan, 1.2);
      MK.text(ctx, "desired", L + 4, 10, pal.text, pal, "left", 700, 9.5);
      MK.text(ctx, "pods", L + 58, 10, pal.phase, pal, "left", 700, 9.5);
      MK.text(ctx, "running (started)", L + 96, 10, pal.cyan, pal, "left", 700, 9.5);
    }, { height: 230 });

    function upd() {
      res = sim();
      root.querySelector("#rc-ok").textContent = Math.round(res.ok * 100) + "%";
      root.querySelector("#rc-long").textContent = res.wrongAtEnd > 0 && res.wrongAtEnd === res.longest ? res.longest + " s, still wrong" : res.longest + " s";
      root.querySelector("#rc-miss").textContent = n0(res.missed);
      root.querySelector("#rc-made").textContent = n0(res.made);
      var m = root.querySelector("#rc-msg"), t, pods = res.end + (res.end === 1 ? " pod" : " pods"), ch = n0(res.missed) + (res.missed === 1 ? " change" : " changes");
      if (res.missed === 0) t = "Every change was delivered, so both designs keep up; the differences appear only when changes are missed. Raise the miss rate.";
      else if (st.mode === "edge") t = "The edge-triggered controller missed " + ch + " and never finds out. Each one leaves a permanent error, and applying later changes as deltas to a wrong count makes it worse: it ends with " + pods + " instead of 2, and was at the desired count " + Math.round(res.ok * 100) + "% of the time.";
      else if (st.resync === 0 && res.wrongAtEnd > 0) t = "Level-triggered, but with no resync it only looks when it hears about a change: after a missed change nothing wakes it until the next event. It ends with " + pods + ", wrong for the last " + res.wrongAtEnd + " s. Real informers resync, and relist after a broken watch, which is what makes missed changes harmless.";
      else t = "The level-triggered controller missed " + ch + " too, but the next event or resync compares desired with actual and repairs everything at once: the longest it stayed wrong was " + res.longest + " s, and it was at the desired count " + Math.round(res.ok * 100) + "% of the time (the rest is mostly pods starting).";
      m.classList.toggle("bad", st.mode === "edge" ? res.missed > 0 : res.wrongAtEnd > 0 && st.resync === 0);
      m.textContent = t;
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#rc-mode"), [{ label: "edge-triggered", value: "edge" }, { label: "level-triggered", value: "level" }], st.mode, function (v) { st.mode = v; upd(); });
    MK.bind(root, "rc-crash", null, function (v) { st.crash = v; upd(); });
    MK.bind(root, "rc-loss", null, function (v) { st.loss = v; upd(); });
    MK.bind(root, "rc-resync", null, function (v) { st.resync = v; upd(); });
    upd();
  }

  /* ======================================================================
     The path of an API request
     ====================================================================== */
  function apiPathLab() {
    var STEPS = ["Authentication", "Authorization", "Defaulting and mutating admission", "Validation", "Validating admission", "etcd write", "Watchers"];
    var CASES = {
      ok: { label: "CI creates a Deployment", stop: -1, code: "201 Created",
        notes: ["Bearer token of ServiceAccount ci/deployer: user system:serviceaccount:ci:deployer", "RBAC: a RoleBinding grants create on deployments.apps in shop", "Defaults filled in when the body is decoded (replicas 1 if absent, strategy RollingUpdate 25%/25%, revisionHistoryLimit 10, progressDeadlineSeconds 600); webhooks may add labels or sidecars", "Schema and field rules pass", "Policies (e.g. no :latest tags) pass", "Stored with a new resourceVersion", "The Deployment controller's watch fires: it creates a ReplicaSet, whose controller creates Pods, which the scheduler binds"] },
      authn: { label: "expired token", stop: 0, code: "401 Unauthorized",
        msg: "error: You must be logged in to the server (Unauthorized)" },
      authz: { label: "jane creates a Deployment", stop: 1, code: "403 Forbidden",
        msg: "Error from server (Forbidden): deployments.apps is forbidden: User \"jane\" cannot create resource \"deployments\" in API group \"apps\" in the namespace \"shop\"" },
      invalid: { label: "a container without an image", stop: 3, code: "422 Unprocessable Entity",
        msg: "The Deployment \"checkout\" is invalid: spec.template.spec.containers[0].image: Required value" },
      policy: { label: "image tag :latest, policy installed", stop: 4, code: "422 Unprocessable Entity (the policy's default reason, Invalid)",
        msg: "The deployments \"checkout\" is invalid: : ValidatingAdmissionPolicy 'no-latest-tag' with binding 'no-latest-tag-binding' denied request: images must be pinned to a version" },
      conflict: { label: "update from a stale copy", stop: 5, code: "409 Conflict",
        msg: "Operation cannot be fulfilled on deployments.apps \"checkout\": the object has been modified; please apply your changes to the latest version and try again" }
    };
    var root = MK.mount("demo-apipath",
      `<p class="demo-desc">Every change to a cluster, from <code>kubectl</code>, a CI pipeline, a controller or the kubelet, is an HTTP request to the API server and passes through the same stages in the same order. Choose a request and see where it stops and what the client receives. The error texts follow the API server's formats.</p>
       <div class="ds-row"><span class="lbl">request</span><span id="ap-case"></span></div>
       <div class="ap-flow" id="ap-flow"></div>
       <div class="ap-result" id="ap-res"></div>`);
    if (!root) return;
    var cur = "ok";
    function upd() {
      var c = CASES[cur], flow = root.querySelector("#ap-flow");
      flow.innerHTML = STEPS.map(function (s, i) {
        var cls = c.stop === -1 || i < c.stop ? "ok" : i === c.stop ? "fail" : "skip";
        var note = c.stop === -1 ? c.notes[i] : i < c.stop ? "passed" : i === c.stop ? "rejected here" : "never reached";
        return `<div class="ap-step ${cls}"><b>${i + 1}. ${s}</b>${note}</div>`;
      }).join("");
      root.querySelector("#ap-res").textContent = "HTTP " + c.code + (c.msg ? "\n" + c.msg : "\nThe object exists; controllers take it from here.");
    }
    MK.chips(root.querySelector("#ap-case"), Object.keys(CASES).map(function (k) { return { label: CASES[k].label, value: k }; }), cur, function (v) { cur = v; upd(); });
    upd();
  }
})();
