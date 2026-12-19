/* ==========================================================================
   Kubernetes · Chapter 5 · The Production Platform — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".k5-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".k5-msg.bad{color:var(--red)}",
    ".k5-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".k5-row .lbl{font-size:12.5px;color:var(--muted);min-width:9.5em}",
    ".k5-log{font-family:var(--font-mono);font-size:12.5px;line-height:1.6;padding:10px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word;margin-top:10px;max-height:300px;overflow:auto}",
    ".k5-log .ev{color:var(--muted)}.k5-log .argo{color:var(--phase)}.k5-log .hpa{color:var(--cyan)}.k5-log .warn{color:var(--red)}",
    ".k5-tbl{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}",
    ".k5-tbl th,.k5-tbl td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:left}",
    ".k5-tbl td.bad{color:var(--red);font-weight:700}.k5-tbl td.ok{color:var(--green);font-weight:700}"
  ]);

  OG.onReady(function () { gitopsLab(); llmLab(); });

  /* ======================================================================
     GitOps: sync, self-heal, prune and the HPA
     ====================================================================== */
  function gitopsLab() {
    var END = 60, POLL = 3;
    var root = MK.mount("demo-gitops",
      `<p class="demo-desc">An Argo CD Application tracks the <code>shop</code> manifests in git and compares them with the cluster every ${POLL} minutes. Over an hour: a commit deploys checkout 1.4; at minute 8 load rises and the HPA scales checkout to 6 replicas; at minute 15 an engineer hot-fixes a timeout with <code>kubectl edit</code>; at minute 30 a commit ships 1.5; at minute 45 a commit removes the unused <code>legacy</code> Service from git. Choose the Application's sync policy and whether the manifest sets <code>replicas</code>.</p>
       <div class="k5-row"><span class="lbl">automated sync</span><span id="go-auto"></span></div>
       <div class="k5-row"><span class="lbl">self-heal</span><span id="go-heal"></span></div>
       <div class="k5-row"><span class="lbl">prune</span><span id="go-prune"></span></div>
       <div class="k5-row"><span class="lbl">replicas in git</span><span id="go-rep"></span></div>
       <div class="readout"><div><span>replica changes (HPA vs Argo)</span><b id="go-flips" class="hl"></b></div><div><span>live differs from git at the end</span><b id="go-drift"></b></div><div><span>status at the end</span><b id="go-status"></b></div></div>
       <table class="k5-tbl" id="go-tbl"></table>
       <div class="k5-log" id="go-log"></div>
       <p class="k5-msg" id="go-msg"></p>`);
    if (!root) return;
    var st = { auto: "on", heal: "on", prune: "on", rep: "set" }, res = null;

    function sim() {
      var git = { image: "1.4", replicas: st.rep === "set" ? 3 : null, timeout: "2s", legacy: true };
      var live = { image: null, replicas: 0, timeout: null, legacy: false };
      var log = [], flips = 0, hpaWant = 3, lastGitChange = 0, reverted = null;
      function L(t, cls, s) { log.push({ t: t, cls: cls, s: s }); }
      function diffs() {
        var d = [];
        if (live.image !== git.image) d.push("image");
        if (git.replicas !== null && live.replicas !== git.replicas) d.push("replicas");
        if (live.timeout !== git.timeout) d.push("timeout");
        if (git.legacy !== live.legacy && (git.legacy || st.prune === "on")) d.push("legacy");
        return d;
      }
      function orphan() { return !git.legacy && live.legacy; }
      function apply(t, why) {
        var d = diffs();
        if (!d.length) return;
        var parts = [];
        if (d.indexOf("image") >= 0) { live.image = git.image; parts.push("image " + git.image); }
        if (d.indexOf("replicas") >= 0) { live.replicas = git.replicas; parts.push("replicas " + git.replicas); if (t > 8) flips++; }
        if (d.indexOf("timeout") >= 0) { live.timeout = git.timeout; parts.push("timeout " + git.timeout); if (t >= 15 && !reverted) reverted = { t: t, by: why }; }
        if (d.indexOf("legacy") >= 0) { live.legacy = git.legacy; parts.push(git.legacy ? "create Service legacy" : "prune Service legacy"); }
        L(t, "argo", "Argo CD " + why + ": " + parts.join(", "));
      }
      // first deployment, by a sync of whatever kind the policy allows
      L(0, "ev", "commit A: checkout 1.4, timeout 2s" + (git.replicas ? ", replicas 3" : ", no replicas field") + ", Service legacy");
      if (st.auto === "on") apply(0, "auto-sync");
      else { L(0, "warn", "OutOfSync: waiting for someone to press Sync"); apply(2, "manual sync by the on-call engineer"); }
      if (git.replicas === null) live.replicas = 1;                              // the API default when the field is absent
      for (var t = 1; t <= END; t++) {
        if (t === 8) { hpaWant = 6; }
        if (t === 15) { live.timeout = "10s"; L(t, "ev", "kubectl edit: timeout 10s (a hot-fix, not in git)"); }
        if (t === 30) { git.image = "1.5"; lastGitChange = t; L(t, "ev", "commit B: checkout 1.5"); }
        if (t === 45) { git.legacy = false; lastGitChange = t; L(t, "ev", "commit C: Service legacy removed from git"); }
        if (live.replicas !== hpaWant) { L(t, "hpa", "HPA scales checkout from " + live.replicas + " to " + hpaWant); live.replicas = hpaWant; if (t > 8) flips++; }
        if (t % POLL === 0) {
          var d = diffs();
          if (d.length) {
            var gitChanged = lastGitChange > t - POLL;
            if (st.auto === "on" && (st.heal === "on" || gitChanged)) apply(t, gitChanged ? "auto-sync of the new commit" : "self-heal");
          }
        }
      }
      var end = diffs(), status = end.length ? "OutOfSync" : "Synced";
      if (orphan() && st.prune !== "on") status += " (legacy needs pruning)";
      return { log: log, flips: flips, git: git, live: live, end: end, orphan: orphan(), status: status, reverted: reverted };
    }

    function upd() {
      res = sim();
      root.querySelector("#go-flips").textContent = String(res.flips);
      var driftList = res.end.slice(); if (res.orphan && driftList.indexOf("legacy") < 0) driftList.push("legacy");
      root.querySelector("#go-drift").textContent = driftList.length ? driftList.join(", ") : "nothing";
      root.querySelector("#go-status").textContent = res.status;
      var g = res.git, l = res.live;
      var rows = [["image", g.image, l.image], ["replicas", g.replicas === null ? "(not set: the HPA owns it)" : g.replicas, l.replicas], ["timeout", g.timeout, l.timeout], ["Service legacy", g.legacy ? "present" : "absent", l.legacy ? "present" : "absent"]];
      root.querySelector("#go-tbl").innerHTML = "<tr><th>field</th><th>git</th><th>live at minute 60</th></tr>" + rows.map(function (r) {
        var same = r[0] === "replicas" && g.replicas === null ? true : String(r[1]) === String(r[2]);
        return "<tr><td>" + r[0] + "</td><td>" + r[1] + '</td><td class="' + (same ? "ok" : "bad") + '">' + r[2] + "</td></tr>";
      }).join("");
      root.querySelector("#go-log").innerHTML = res.log.map(function (e) { return '<div class="' + e.cls + '">min ' + (e.t < 10 ? " " : "") + e.t + "  " + e.s + "</div>"; }).join("");
      var m = root.querySelector("#go-msg"), t, bad = true;
      if (res.flips > 2) t = "Argo CD and the HPA are fighting over replicas: every " + POLL + " minutes self-heal resets checkout to the 3 in git, and the HPA scales it back to 6 (" + res.flips + " changes in an hour, each one killing or starting Pods). Leave replicas out of the manifest, or tell Argo CD to ignore the field.";
      else if (st.auto === "off") t = "Without automated sync, git and the cluster drift apart until someone presses Sync: the cluster still runs 1.4, the hot-fix stays, and the legacy Service stays. Git is a proposal, not the truth.";
      else if (st.heal === "off" && res.reverted) t = "Without self-heal, the kubectl hot-fix stayed for " + (res.reverted.t - 15) + " minutes, until the " + res.reverted.by + " at minute " + res.reverted.t + " silently reverted it along with the new image: a routine deployment undid an emergency change. A sync applies everything in git, not just what the commit changed. Make hot-fixes in git, or turn on self-heal so drift is visible and short-lived.";
      else if (res.orphan) t = "Without prune, removing a resource from git does not remove it from the cluster: the legacy Service is orphaned, and Argo CD reports it as needing pruning.";
      else { t = "Git is the truth and the cluster follows it: the hot-fix was reverted by self-heal at the next comparison (minute " + (res.reverted ? res.reverted.t : "?") + "), 1.5 rolled out on commit, the legacy Service was pruned, and the HPA owns replicas without a fight."; bad = false; }
      m.classList.toggle("bad", bad);
      m.textContent = t;
    }
    root._res = function () { return res; };
    var onoff = [{ label: "on", value: "on" }, { label: "off", value: "off" }];
    MK.chips(root.querySelector("#go-auto"), onoff, st.auto, function (v) { st.auto = v; upd(); });
    MK.chips(root.querySelector("#go-heal"), onoff, st.heal, function (v) { st.heal = v; upd(); });
    MK.chips(root.querySelector("#go-prune"), onoff, st.prune, function (v) { st.prune = v; upd(); });
    MK.chips(root.querySelector("#go-rep"), [{ label: "replicas: 3", value: "set" }, { label: "omitted (the HPA owns it)", value: "omit" }], st.rep, function (v) { st.rep = v; upd(); });
    upd();
  }

  /* ======================================================================
     LLM serving capacity on GPUs
     ====================================================================== */
  function llmLab() {
    var GIB = 1073741824, GPU = 80 * GIB, UTIL = 0.9, RESERVED = 4 * GIB, MAX_SEQS = 256;
    var MODELS = { "8b": { name: "Llama-3.1-8B", params: 8.03e9, layers: 32 }, "70b": { name: "Llama-3.1-70B", params: 70.6e9, layers: 80 } };
    var root = MK.mount("demo-llm",
      `<p class="demo-desc">Size a vLLM deployment on 80 GB GPUs with the same memory model as the <code>GpuSizing</code> program: each GPU gives ${UTIL * 100}% of its memory to vLLM, ${RESERVED / GIB} GiB of that is assumed for activations and CUDA graphs, the weights are split across the GPUs of a replica (tensor parallelism), and the rest holds the KV cache (8 KV heads of dimension 128 per layer, 16-bit). The traffic side uses Little's law: concurrent requests = arrival rate × time per request. The decode speed and the GPU price are assumptions; set them to what you measure and pay.</p>
       <div class="k5-row"><span class="lbl">model</span><span id="llm-model"></span></div>
       <div class="k5-row"><span class="lbl">weights</span><span id="llm-prec"></span></div>
       <div class="k5-row"><span class="lbl">GPUs per replica</span><span id="llm-tp"></span></div>
       <div class="demo-split"><div>
         <div class="readout"><div><span>weights per GPU</span><b id="llm-w"></b></div><div><span>KV cache per replica</span><b id="llm-kv"></b></div><div><span>requests one replica can hold</span><b id="llm-cap" class="hl"></b></div><div><span>concurrent requests needed</span><b id="llm-need"></b></div><div><span>replicas / GPUs</span><b id="llm-rep"></b></div><div><span>GPU cost per hour</span><b id="llm-cost"></b></div></div>
         <p class="k5-msg" id="llm-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("llm-rate", "requests per second", 0.5, 40, 0.5, 5)}
         ${MK.slider("llm-in", "prompt tokens per request", 200, 16000, 200, 2000)}
         ${MK.slider("llm-out", "output tokens per request", 50, 2000, 50, 400)}
         ${MK.slider("llm-speed", "decode speed per request (tokens/s, assumed)", 10, 100, 5, 30)}
         ${MK.slider("llm-price", "price per GPU-hour ($, assumed)", 1, 10, 0.5, 4)}
       </div></div>`);
    if (!root) return;
    var st = { model: "70b", prec: "bf16", tp: 4, rate: 5, inTok: 2000, outTok: 400, speed: 30, price: 4 }, res = null;

    function calc() {
      var m = MODELS[st.model], kvPerTok = 2 * m.layers * 8 * 128 * 2;
      var wPerGpu = m.params * (st.prec === "bf16" ? 2 : 1) / st.tp;
      var free = GPU * UTIL - RESERVED - wPerGpu;
      if (free <= 0) return { fits: false, wPerGpu: wPerGpu };
      var tokens = Math.floor(free * st.tp / kvPerTok), seqTok = st.inTok + st.outTok;
      var cap = Math.min(MAX_SEQS, Math.floor(tokens / seqTok));
      var dur = st.outTok / st.speed, need = st.rate * dur;
      var replicas = cap > 0 ? Math.max(1, Math.ceil(need / cap)) : Infinity;
      return { fits: true, wPerGpu: wPerGpu, tokens: tokens, cap: cap, capped: Math.floor(tokens / seqTok) > MAX_SEQS, need: need, dur: dur, replicas: replicas, gpus: replicas * st.tp, cost: replicas * st.tp * st.price };
    }
    function upd() {
      res = calc();
      var q = function (id, v) { root.querySelector("#" + id).textContent = v; };
      q("llm-w", (res.wPerGpu / GIB).toFixed(1) + " GiB");
      var m = root.querySelector("#llm-msg");
      if (!res.fits) {
        ["llm-kv", "llm-cap", "llm-need", "llm-rep", "llm-cost"].forEach(function (id) { q(id, "–"); });
        m.textContent = "The weights alone (" + (res.wPerGpu / GIB).toFixed(1) + " GiB per GPU) do not fit in the " + (GPU * UTIL / GIB - RESERVED / GIB).toFixed(0) + " GiB vLLM may use per GPU. Use more GPUs per replica or smaller weights.";
        m.classList.add("bad"); return;
      }
      q("llm-kv", res.tokens.toLocaleString("en-US") + " tokens");
      q("llm-cap", res.cap + (res.capped ? " (max_num_seqs)" : ""));
      q("llm-need", res.need.toFixed(1));
      q("llm-rep", res.cap > 0 ? res.replicas + " / " + res.gpus : "–");
      q("llm-cost", res.cap > 0 ? "$" + res.cost.toFixed(0) : "–");
      var t, bad = false;
      if (res.cap === 0) { t = "Not even one request of " + (st.inTok + st.outTok).toLocaleString("en-US") + " tokens fits in the KV cache. Add GPUs to the replica, or shorten the context."; bad = true; }
      else if (res.cap < 8) { t = "Only " + res.cap + " requests fit per replica: the weights leave too little memory for the KV cache, so you pay for GPUs that mostly hold weights. More GPUs per replica (or FP8 weights) buy KV memory more cheaply than more replicas."; bad = true; }
      else t = "Each request lasts about " + res.dur.toFixed(1) + " s (" + st.outTok + " tokens at " + st.speed + " tokens/s), so " + st.rate + " requests a second keep " + res.need.toFixed(1) + " in flight. One replica holds " + res.cap + ", so " + res.replicas + " replica" + (res.replicas > 1 ? "s" : "") + " of " + st.tp + " GPU" + (st.tp > 1 ? "s" : "") + " (" + res.gpus + " GPU" + (res.gpus > 1 ? "s" : "") + ", $" + res.cost.toFixed(0) + " an hour at the assumed price) " + (res.replicas > 1 ? "are" : "is") + " enough, with " + Math.round((1 - res.need / (res.replicas * res.cap)) * 100) + "% headroom. Real throughput falls as batches grow: measure the decode speed at that concurrency.";
      m.classList.toggle("bad", bad);
      m.textContent = t;
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#llm-model"), [{ label: "Llama-3.1-8B", value: "8b" }, { label: "Llama-3.1-70B", value: "70b" }], st.model, function (v) { st.model = v; upd(); });
    MK.chips(root.querySelector("#llm-prec"), [{ label: "BF16", value: "bf16" }, { label: "FP8", value: "fp8" }], st.prec, function (v) { st.prec = v; upd(); });
    MK.chips(root.querySelector("#llm-tp"), [1, 2, 4, 8].map(function (n) { return { label: String(n), value: n }; }), st.tp, function (v) { st.tp = v; upd(); });
    MK.bind(root, "llm-rate", null, function (v) { st.rate = v; upd(); });
    MK.bind(root, "llm-in", null, function (v) { st.inTok = v; upd(); });
    MK.bind(root, "llm-out", null, function (v) { st.outTok = v; upd(); });
    MK.bind(root, "llm-speed", null, function (v) { st.speed = v; upd(); });
    MK.bind(root, "llm-price", null, function (v) { st.price = v; upd(); });
    upd();
  }
})();
