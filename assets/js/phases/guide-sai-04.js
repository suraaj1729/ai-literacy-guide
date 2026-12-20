/* ==========================================================================
   Spring AI in Depth · Chapter 4 · Memory, Workflows and Agents — demos
   Memory Window Lab: the eviction rule of MessageWindowChatMemory (Spring AI
   2.1.1), checked against 192 real cases (maxMessages 1–8, with and without a
   system message, up to 13 messages; Mem2.java).
   Workflow Patterns Explorer: request counts, request bytes and wall times
   measured in Wf.java with a stand-in model that waits 400 ms per reply.
   ========================================================================== */
(function () {
  "use strict";

  /* The window rule (pure). added: e.g. ["S","u1","a1","u2"].
     Keep system messages (they count toward max), keep the last messages that
     fit, then drop leading non-user messages. */
  function windowKeep(max, added) {
    var sys = added.filter(function (m) { return m === "S"; });
    var other = added.filter(function (m) { return m !== "S"; });
    var room = Math.max(0, max - sys.length);
    var last = room > 0 ? other.slice(-room) : [];
    while (last.length && last[0].charAt(0) !== "u") last.shift();
    return sys.concat(last);
  }
  /* Per-message fate: "kept", "evicted" (outside the last N), "dropped" (inside, but a leading assistant message). */
  function fates(max, added) {
    var sys = added.filter(function (m) { return m === "S"; }).length;
    var other = added.filter(function (m) { return m !== "S"; });
    var room = Math.max(0, max - sys);
    var kept = windowKeep(max, added), out = {};
    var tail = room > 0 ? other.slice(-room) : [];
    added.forEach(function (m) {
      if (kept.indexOf(m) >= 0) out[m] = "kept";
      else if (tail.indexOf(m) >= 0) out[m] = "dropped";
      else out[m] = "evicted";
    });
    return out;
  }

  /* Workflow patterns: stages of calls; calls in one stage run in parallel. */
  var PATTERNS = [
    { key: "chain", label: "Prompt chaining", measured: { requests: 3, bytes: 774, ms: 1276 },
      stages: [["extract facts"], ["classify"], ["draft reply"]],
      who: "Your code: a fixed sequence of three calls.",
      use: "Use it when a task splits into fixed steps that are each easier than the whole, and you want to check the output between steps." },
    { key: "routing", label: "Routing", measured: { requests: 2, bytes: 965, ms: 1168 },
      stages: [["classify → REFUND"], ["refund specialist"]],
      who: "The model picks one of the branches your code defines.",
      use: "Use it when inputs fall into classes that need different prompts, tools or models. Always keep an OTHER branch and measure the classifier." },
    { key: "seq", label: "4 checks, sequential", measured: { requests: 4, bytes: 758, ms: 1667 },
      stages: [["tone"], ["forbidden promises"], ["personal data"], ["amount"]],
      who: "Your code, one call after another.",
      use: "Shown for comparison: these checks do not depend on each other, so running them in sequence only adds latency." },
    { key: "par", label: "4 checks, parallel", measured: { requests: 4, bytes: 758, ms: 427 },
      stages: [["tone", "forbidden promises", "personal data", "amount"]],
      who: "Your code, all calls at once on its own executor.",
      use: "Use it for independent subtasks (sectioning) or several opinions on one question (voting). Same cost as sequential; the calls hit your rate limits together." },
    { key: "orch", label: "Orchestrator-workers", measured: { requests: 5, bytes: 2215, ms: 1457 },
      stages: [["plan subtasks"], ["refund", "return label", "apology"], ["combine"]],
      who: "The model plans the subtasks at run time; your code runs them.",
      use: "Use it when the subtasks depend on the input and cannot be listed in advance. Validate the plan (cap the number of subtasks) before starting workers." },
    { key: "eval", label: "Evaluator-optimizer", measured: { requests: 6, bytes: 3383, ms: 2583, rounds: 3 },
      stages: null,
      who: "Your loop; the judge's verdict ends it, or the round cap does.",
      use: "Use it when quality criteria can be stated and checked and a second draft is usually better. Cap the rounds and decide what happens at the cap." }
  ];
  function stagesFor(p, rounds) {
    if (p.stages) return p.stages;
    var s = [];
    for (var r = 1; r <= rounds; r++) { s.push(["write draft " + r]); s.push(["judge " + r + (r === rounds ? ": pass" : ": fail")]); }
    return s;
  }
  function estimate(stages, latencyMs) {
    var req = 0; stages.forEach(function (st) { req += st.length; });
    return { requests: req, steps: stages.length, ms: stages.length * latencyMs };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { windowKeep: windowKeep, fates: fates, PATTERNS: PATTERNS, stagesFor: stagesFor, estimate: estimate };
    return;
  }

  /* ====================================================================== */
  MK.css([
    ".mw-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".mw-row .lbl{font-size:12.5px;color:var(--muted);min-width:7em}",
    ".mw-code{font-family:var(--font-mono);font-size:12px;line-height:1.5;padding:9px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word;margin:6px 0 12px}",
    ".mw-h{font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin:14px 0 6px}",
    ".mw-pills{display:flex;flex-wrap:wrap;gap:6px}",
    ".mw-pill{font-family:var(--font-mono);font-size:12px;padding:4px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg-2);color:var(--text-2)}",
    ".mw-pill.kept{border-color:rgb(var(--phase-rgb));background:rgba(var(--phase-rgb),.16);color:var(--text)}",
    ".mw-pill.evicted{opacity:.45;text-decoration:line-through}",
    ".mw-pill.dropped{border-color:var(--amber,#f59e0b);color:var(--amber,#f59e0b);text-decoration:line-through}",
    ".mw-pill.sys{font-weight:600}",
    ".mw-pill.new{border-style:dashed;border-color:rgb(var(--phase-rgb));color:var(--text)}",
    ".mw-req{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2);font-size:13px;line-height:1.55}",
    ".mw-req div{display:flex;gap:8px}",
    ".mw-req .r{font-family:var(--font-mono);font-size:11.5px;color:var(--muted);min-width:6.5em}",
    ".mw-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--muted);margin-top:8px}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0}",
    ".wf-gantt{position:relative;border:1px solid var(--border);border-radius:10px;background:var(--bg-2);padding:10px 10px 6px;overflow:hidden}",
    ".wf-lane{position:relative;height:26px;margin-bottom:5px}",
    ".wf-bar{position:absolute;top:0;bottom:0;border-radius:6px;background:rgba(var(--phase-rgb),.30);border:1px solid rgb(var(--phase-rgb));font-size:11.5px;line-height:24px;padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text)}",
    ".wf-bar.judge{background:rgba(var(--phase-rgb),.12)}",
    ".wf-bar.fail{border-color:var(--red)}",
    ".wf-axis{display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-top:4px}",
    ".wf-text{font-size:13.5px;color:var(--text-2);margin:10px 0 0;line-height:1.55}",
    ".wf-text b{color:var(--text)}"
  ]);
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function fmtMs(ms) { return ms >= 1000 ? (ms / 1000).toFixed(ms >= 10000 ? 0 : 2) + " s" : Math.round(ms) + " ms"; }
  function nice(m) { return m === "S" ? "SYSTEM" : (m.charAt(0) === "u" ? "user " : "assistant ") + m.slice(1); }

  /* ======================================================================
     Memory Window Lab
     ====================================================================== */
  function windowLab() {
    var root = MK.mount("demo-window",
      `<p class="demo-desc">Add messages to one conversation and watch <code>MessageWindowChatMemory</code> decide what to keep. Each pill is a message in the order it was added: kept messages are highlighted, evicted ones are struck through, and amber ones were inside the window but dropped because history may not start with an assistant message. Below is what the next request would send. The rule was checked against 192 runs of Spring AI 2.1.1.</p>
       <div class="mw-row"><span class="lbl">system message</span><span id="mw-s"></span></div>
       <div>${MK.slider("mw-max", "maxMessages", 1, 8, 1, 4)}</div>
       <div class="mw-row"><button class="btn" id="mw-next">Add next message</button><button class="btn" id="mw-turn">Add a full turn</button><button class="btn" id="mw-reset">Reset</button></div>
       <div class="mw-code" id="mw-code"></div>
       <div class="mw-h">Everything added, in order</div>
       <div class="mw-pills" id="mw-all"></div>
       <div class="mw-legend"><span>key:</span><span><span class="mw-pill kept">kept</span></span><span><span class="mw-pill evicted">evicted</span></span><span><span class="mw-pill dropped">dropped (leading assistant)</span></span></div>
       <div class="mw-h">Next request</div>
       <div class="mw-req" id="mw-req"></div>
       <div class="readout"><div><span>messages added</span><b id="mw-n"></b></div><div><span>kept in memory</span><b id="mw-k" class="hl"></b></div><div><span>history sent with the next question</span><b id="mw-h"></b></div></div>
       <p class="sb-msg" id="mw-msg" aria-live="polite"></p>`);
    if (!root) return;
    var max = 4, sys = false, seq = [], LIMIT = 13;
    MK.chips(root.querySelector("#mw-s"), [{ label: "none", value: 0 }, { label: "\"Answer in German.\"", value: 1 }], 0, function (v) { sys = !!v; draw("System message " + (sys ? "stored first: it is always kept and takes one of the " + max + " places." : "removed.")); });
    MK.bind(root, "mw-max", null, function (v) { max = v; draw(""); });
    function nextMsg() { var n = seq.length; return (n % 2 === 0 ? "u" : "a") + (Math.floor(n / 2) + 1); }
    function add() { if (seq.length >= LIMIT) return false; seq.push(nextMsg()); return true; }
    root.querySelector("#mw-next").addEventListener("click", function () { if (add()) draw("Added " + nice(seq[seq.length - 1]) + "."); else draw("The lab stops at " + LIMIT + " messages (the range that was measured). Reset to start again."); });
    root.querySelector("#mw-turn").addEventListener("click", function () {
      var a = add(); if (a && seq.length % 2 === 1) add();
      draw(a ? "Added a turn; the last message is " + nice(seq[seq.length - 1]) + "." : "The lab stops at " + LIMIT + " messages (the range that was measured). Reset to start again.");
    });
    root.querySelector("#mw-reset").addEventListener("click", function () { seq = []; draw("Empty conversation."); });

    function draw(note) {
      var added = (sys ? ["S"] : []).concat(seq);
      var kept = windowKeep(max, added), f = fates(max, added);
      root.querySelector("#mw-code").textContent = "ChatMemory memory = MessageWindowChatMemory.builder()\n    .chatMemoryRepository(repository)\n    .maxMessages(" + max + ")\n    .build();";
      root.querySelector("#mw-all").innerHTML = added.length ? added.map(function (m) {
        return '<span class="mw-pill ' + f[m] + (m === "S" ? " sys" : "") + '" title="' + f[m] + '">' + nice(m) + "</span>";
      }).join("") : '<span class="mw-pill">no messages yet</span>';
      var history = kept.filter(function (m) { return m !== "S"; });
      var waiting = seq.length % 2 === 1;
      var nextQ = waiting ? null : "u" + (Math.floor(seq.length / 2) + 1);
      var rows = ['<div><span class="r">system</span><span>' + (kept.indexOf("S") >= 0 ? "Answer in German. ⏎ You are the support assistant…" : "You are the support assistant…") + "</span></div>"];
      history.forEach(function (m) { rows.push('<div><span class="r">' + (m.charAt(0) === "u" ? "user" : "assistant") + "</span><span>" + nice(m) + " (from memory)</span></div>"); });
      if (nextQ) rows.push('<div><span class="r">user</span><span><span class="mw-pill new">' + nice(nextQ) + "</span> the new question</span></div>");
      else rows.push('<div><span class="r">…</span><span>waiting for the answer to ' + nice(seq[seq.length - 1]) + ": the next request is made after the next question</span></div>");
      root.querySelector("#mw-req").innerHTML = rows.join("");
      root.querySelector("#mw-n").textContent = added.length;
      root.querySelector("#mw-k").textContent = kept.length + " of max " + max;
      root.querySelector("#mw-h").textContent = history.length + " message" + (history.length === 1 ? "" : "s");
      var why = [];
      var dropped = added.filter(function (m) { return f[m] === "dropped"; });
      if (dropped.length) why.push(dropped.map(nice).join(", ") + " fitted in the window but " + (dropped.length > 1 ? "were" : "was") + " dropped: history must start with a user message, so memory holds " + kept.length + " message" + (kept.length === 1 ? "" : "s") + ", fewer than " + max + ".");
      if (sys && max === 1) why.push("With maxMessages(1) the system message takes the only place: no conversation history is kept at all.");
      if (!dropped.length && kept.length === max && added.length > max) why.push("The window is full: the next message will evict the oldest one.");
      root.querySelector("#mw-msg").textContent = [note].concat(why).filter(Boolean).join(" ");
    }
    draw("Start by adding a few turns.");
  }

  /* ======================================================================
     Workflow Patterns Explorer
     ====================================================================== */
  function workflowLab() {
    var root = MK.mount("demo-workflows",
      `<p class="demo-desc">Each pattern handled the same ticket. Bars are model requests, laid out in time: requests in one column run in parallel. The measured numbers come from a stand-in model that waited 400 ms per reply; move the latency to see how each pattern would scale with a slower model. Cost follows the number of requests and their size; latency follows the number of steps one after another.</p>
       <div class="mw-row"><span class="lbl">pattern</span><span id="wf-p"></span></div>
       <div class="demo-split"><div>${MK.slider("wf-lat", "latency per request", 0.2, 5, 0.1, 0.4, function (v) { return v.toFixed(1) + " s"; })}</div><div id="wf-rounds-wrap">${MK.slider("wf-r", "judge passes in round", 1, 4, 1, 3)}</div></div>
       <div class="wf-gantt" id="wf-g"></div>
       <div class="readout"><div><span>model requests</span><b id="wf-req" class="hl"></b></div><div><span>steps one after another</span><b id="wf-steps"></b></div><div><span>estimated latency</span><b id="wf-est"></b></div><div><span>measured (400 ms stand-in)</span><b id="wf-meas"></b></div></div>
       <p class="wf-text" id="wf-text"></p>`);
    if (!root) return;
    var pi = 0, lat = 0.4, rounds = 3;
    MK.chips(root.querySelector("#wf-p"), PATTERNS.map(function (p, i) { return { label: p.label, value: i }; }), pi, function (v) { pi = v; draw(); });
    MK.bind(root, "wf-lat", function (v) { return v.toFixed(1) + " s"; }, function (v) { lat = Math.round(v * 10) / 10; draw(); });
    MK.bind(root, "wf-r", null, function (v) { rounds = v; draw(); });
    function draw() {
      var p = PATTERNS[pi], st = stagesFor(p, rounds), e = estimate(st, lat * 1000);
      root.querySelector("#wf-rounds-wrap").style.visibility = p.key === "eval" ? "visible" : "hidden";
      var lanes = 0; st.forEach(function (s) { lanes = Math.max(lanes, s.length); });
      var html = "";
      for (var l = 0; l < lanes; l++) {
        html += '<div class="wf-lane">';
        st.forEach(function (s, i) {
          if (l >= s.length) return;
          var left = (i / st.length) * 100, width = (1 / st.length) * 100;
          var cls = /judge/.test(s[l]) ? " judge" + (/fail/.test(s[l]) ? " fail" : "") : "";
          html += '<div class="wf-bar' + cls + '" style="left:calc(' + left + '% + 2px);width:calc(' + width + '% - 4px)" title="' + esc(s[l]) + '">' + esc(s[l]) + "</div>";
        });
        html += "</div>";
      }
      html += '<div class="wf-axis"><span>0</span><span>' + fmtMs(e.ms / 2) + "</span><span>" + fmtMs(e.ms) + "</span></div>";
      root.querySelector("#wf-g").innerHTML = html;
      root.querySelector("#wf-req").textContent = e.requests;
      root.querySelector("#wf-steps").textContent = e.steps;
      root.querySelector("#wf-est").textContent = fmtMs(e.ms);
      var same = p.key !== "eval" || rounds === p.measured.rounds;
      root.querySelector("#wf-meas").textContent = same ? fmtMs(p.measured.ms) + " · " + p.measured.bytes.toLocaleString("en-US") + " bytes" : "measured with a pass in round 3";
      root.querySelector("#wf-text").innerHTML = "<b>Who decides the steps:</b> " + esc(p.who) + " " + esc(p.use) +
        (p.key === "routing" ? " The measured time is about 370 ms above two stand-in delays; the run did not break that down (the first <code>entity()</code> call in a JVM is the likely cause)." : "") +
        (p.key === "eval" ? " Each round is two requests, both sequential, so a pass in round " + rounds + " costs " + e.requests + " requests." : "");
    }
    draw();
  }

  OG.onReady(function () { windowLab(); workflowLab(); });
})();
