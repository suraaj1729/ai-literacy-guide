/* ==========================================================================
   Phase 10 · AI Agents — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".rx{display:grid;gap:8px}",
    ".rx .st{border-radius:12px;border:1px solid var(--border);padding:10px 14px;background:var(--solid);animation:og-fade .35s ease;font-size:14px;color:var(--text-2)}",
    ".rx .st b.k{display:inline-block;min-width:96px;font:700 11px/1 var(--font-mono);letter-spacing:.08em;text-transform:uppercase}",
    ".rx .th b.k{color:var(--cyan)}.rx .ac b.k{color:var(--phase)}.rx .ob b.k{color:var(--amber)}.rx .fin{border-color:var(--green)}.rx .fin b.k{color:var(--green)}",
    ".rx .ac code,.rx .ob code{white-space:pre-wrap}",
    ".toolbar{display:flex;flex-wrap:wrap;gap:6px}",
    ".toolbar span{padding:6px 10px;border-radius:8px;font:600 12px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);color:var(--muted);transition:all .3s}",
    ".toolbar span.on{border-color:var(--phase);color:var(--text);background:rgba(var(--phase-rgb),.15)}",
    ".pat-info{padding:14px 16px;border-radius:12px;background:var(--surface-2);border-left:3px solid var(--phase);font-size:14.5px;color:var(--text-2)}",
    ".pat-info b{color:var(--text)}",
    ".rpc{border-radius:12px;border:1px solid var(--border);overflow:hidden;margin:8px 0;animation:og-fade .3s ease}",
    ".rpc .mh{display:flex;justify-content:space-between;padding:7px 12px;font:700 11px/1 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;background:var(--surface-2)}",
    ".rpc pre{margin:0;padding:10px 12px;background:var(--code-bg);font-size:12px;white-space:pre-wrap}",
    ".rpc.c2s .mh{color:var(--cyan)}.rpc.s2c .mh{color:var(--phase)}.rpc.llm .mh{color:var(--amber)}",
    ".act{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;background:var(--solid);border:1px solid var(--border);margin:6px 0;font-size:14px;animation:og-fade .3s ease}",
    ".act .tier{font:700 10.5px/1 var(--font-mono);padding:4px 7px;border-radius:6px;text-transform:uppercase;letter-spacing:.06em}",
    ".tier.read{background:color-mix(in srgb,var(--green) 18%,transparent);color:var(--green)}",
    ".tier.write{background:color-mix(in srgb,var(--amber) 18%,transparent);color:var(--amber)}",
    ".tier.danger{background:color-mix(in srgb,var(--red) 18%,transparent);color:var(--red)}",
    ".act.wait{border-color:var(--amber);box-shadow:0 0 16px rgba(251,191,36,.2)}",
    ".act.ok{border-color:color-mix(in srgb,var(--green) 50%,transparent)}.act.no{opacity:.55;text-decoration:line-through}"
  ]);
  OG.onReady(function () { react(); patterns(); context(); mcp(); hitl(); });

  /* ======================================================================
     ReAct trace
     ====================================================================== */
  function react() {
    var TOOLS = ["query_metrics", "search_logs", "get_deployments", "read_runbook"];
    var STEPS = [
      ["th", "Thought", "Latency spiked around 14:00. First I'll confirm the spike and see which endpoint is affected."],
      ["ac", "Action", 'query_metrics(service="checkout", metric="p95_latency", from="13:30", to="14:30")', 0],
      ["ob", "Observation", "p95 latency 180 ms → 2,400 ms at 14:02; only POST /checkout/pay affected; error rate +6%."],
      ["th", "Thought", "A sudden step change often means a deploy or config change. Check deployments around 14:00."],
      ["ac", "Action", 'get_deployments(service="checkout*", since="13:00")', 2],
      ["ob", "Observation", "14:00 payment-consumer v2.8.1 deployed (config: session.timeout.ms 45000 → 6000)."],
      ["th", "Thought", "A lower session timeout could cause consumer rebalances. Verify in the logs before concluding."],
      ["ac", "Action", 'search_logs(service="payment-consumer", query="rebalance", from="14:00")', 1],
      ["ob", "Observation", "312 'Revoking previously assigned partitions' events between 14:01 and 14:40."],
      ["th", "Thought", "Evidence is consistent: frequent rebalances stall payment processing. Check the runbook for the standard fix."],
      ["ac", "Action", 'read_runbook(topic="kafka rebalance storm")', 3],
      ["ob", "Observation", "Runbook: restore session.timeout.ms ≥ 30000 or speed up processing; roll back if impact is ongoing."],
      ["fin", "Final answer", "Root cause (high confidence): the 14:00 deploy of payment-consumer v2.8.1 lowered session.timeout.ms to 6 s, causing a rebalance storm (312 rebalances) that stalled POST /checkout/pay. Recommended: roll back the config to 45 s per the runbook, then add config validation in the CI pipeline. Evidence: metrics, deployment log, consumer logs."]
    ];
    var root = MK.mount("demo-react",
      `<p class="demo-desc">An incident-investigation agent with four read-only tools. Step through its <b style="color:var(--cyan)">thoughts</b>, <b style="color:var(--phase)">actions</b> and <b style="color:var(--amber)">observations</b>. Notice how each observation shapes the next thought, and how it verifies before concluding. <i class="muted">(A scripted trace of a typical run.)</i></p>
      <div class="bubble" style="padding:12px 16px;border-radius:12px;background:var(--surface-3);color:var(--text);margin-bottom:10px">🎯 <b>Goal:</b> "Why did checkout latency spike at 14:00 today?"</div>
      <div class="toolbar" id="rx-tools"></div>
      <div class="rx" id="rx-log" style="margin-top:12px"></div>
      <div class="mk-row" style="margin-top:12px"><div class="btn-row"><button class="btn primary" id="rx-n" type="button">Next step →</button><button class="btn" id="rx-a" type="button">▶ Auto-run</button><button class="btn" id="rx-r" type="button">↺</button></div>
      <div class="readout" style="margin:0;flex:1"><div><span>loop iterations</span><b id="rx-it" class="hl">0</b></div><div><span>tool calls</span><b id="rx-tc">0</b></div><div><span>context tokens (est.)</span><b id="rx-tk">1,200</b></div></div></div>`);
    if (!root) return;
    var i = -1, tm;
    function render() {
      var last = STEPS[i] || [], usedIdx = last[0] === "ac" ? last[3] : -1;
      root.querySelector("#rx-tools").innerHTML = TOOLS.map(function (t, k) { return '<span class="' + (k === usedIdx ? "on" : "") + '">🔧 ' + t + "</span>"; }).join("");
      root.querySelector("#rx-log").innerHTML = STEPS.slice(0, i + 1).map(function (s) { return '<div class="st ' + s[0] + '"><b class="k">' + s[1] + "</b> " + (s[0] === "ac" ? "<code>" + OG.esc(s[2]) + "</code>" : OG.esc(s[2])) + "</div>"; }).join("");
      var calls = STEPS.slice(0, i + 1).filter(function (s) { return s[0] === "ac"; }).length;
      root.querySelector("#rx-it").textContent = calls + (i === STEPS.length - 1 ? 1 : 0); root.querySelector("#rx-tc").textContent = calls; root.querySelector("#rx-tk").textContent = (1200 + calls * 1900 + Math.max(0, i) * 120).toLocaleString();
      root.querySelector("#rx-n").disabled = i >= STEPS.length - 1;
    }
    root.querySelector("#rx-n").addEventListener("click", function () { clearInterval(tm); i = Math.min(i + 1, STEPS.length - 1); render(); });
    root.querySelector("#rx-a").addEventListener("click", function () { clearInterval(tm); i = -1; render(); tm = setInterval(function () { if (i >= STEPS.length - 1) { clearInterval(tm); return; } i++; render(); }, 1100); });
    root.querySelector("#rx-r").addEventListener("click", function () { clearInterval(tm); i = -1; render(); });
    render();
  }

  /* ======================================================================
     Workflow pattern gallery
     ====================================================================== */
  function patterns() {
    var P = {
      chain: { name: "Prompt chaining", nodes: { in: [50, 110, "In"], a: [170, 110, "LLM: outline"], g: [300, 110, "gate ✓"], b: [430, 110, "LLM: draft"], c: [560, 110, "LLM: polish"], out: [670, 110, "Out"] }, edges: [["in", "a"], ["a", "g"], ["g", "b"], ["b", "c"], ["c", "out"]], seq: [["in"], ["a"], ["g"], ["b"], ["c"], ["out"]],
        info: "<b>Fixed sequence of steps</b>, each LLM call processing the previous one's output, with optional programmatic checks (gates) in between. <b>Use when</b> a task decomposes cleanly into steps; it trades latency for accuracy. <b>Example:</b> outline → check outline meets criteria → write doc → translate." },
      route: { name: "Routing", nodes: { in: [60, 110, "In"], r: [200, 110, "Router (LLM/classifier)"], x: [420, 40, "billing handler"], y: [420, 110, "tech-support handler"], z: [420, 180, "general handler"], out: [640, 110, "Out"] }, edges: [["in", "r"], ["r", "x"], ["r", "y"], ["r", "z"], ["x", "out"], ["y", "out"], ["z", "out"]], seq: [["in"], ["r"], ["y"], ["out"]],
        info: "<b>Classify the input, then send it to a specialized path</b> (different prompts, tools or even models: easy questions to a small fast model, hard ones to a big one). <b>Use when</b> inputs fall into distinct categories handled better separately." },
      par: { name: "Parallelization", nodes: { in: [60, 110, "In"], a: [260, 40, "LLM: aspect A"], b: [260, 110, "LLM: aspect B"], c: [260, 180, "LLM: aspect C"], agg: [470, 110, "aggregate (code/LLM)"], out: [650, 110, "Out"] }, edges: [["in", "a"], ["in", "b"], ["in", "c"], ["a", "agg"], ["b", "agg"], ["c", "agg"], ["agg", "out"]], seq: [["in"], ["a", "b", "c"], ["agg"], ["out"]],
        info: "<b>Run LLM calls simultaneously and combine the results.</b> <i>Sectioning</i>: independent sub-tasks in parallel (e.g. one call answers, another screens for policy violations). <i>Voting</i>: the same task several times for more confidence (e.g. three reviewers flag a vulnerability). <b>Use for</b> speed or reliability." },
      orch: { name: "Orchestrator–workers", nodes: { in: [50, 110, "In"], o: [190, 110, "Orchestrator LLM"], w1: [390, 40, "worker"], w2: [390, 110, "worker"], w3: [390, 180, "worker"], s: [560, 110, "synthesize"], out: [670, 110, "Out"] }, edges: [["in", "o"], ["o", "w1"], ["o", "w2"], ["o", "w3"], ["w1", "s"], ["w2", "s"], ["w3", "s"], ["s", "out"]], seq: [["in"], ["o"], ["w1", "w2"], ["w3"], ["s"], ["out"]],
        info: "<b>A central LLM decides the sub-tasks dynamically</b>, delegates them to workers, and synthesizes the results. Unlike parallelization, the sub-tasks aren't known in advance. <b>Example:</b> a coding change touching an unknown number of files; research across sources chosen on the fly." },
      evalopt: { name: "Evaluator–optimizer", nodes: { in: [60, 110, "In"], g: [240, 110, "Generator LLM"], e: [460, 110, "Evaluator (LLM/tests)"], out: [650, 110, "Out"] }, edges: [["in", "g"], ["g", "e"], ["e", "g", true], ["e", "out"]], seq: [["in"], ["g"], ["e"], ["g"], ["e"], ["out"]],
        info: "<b>One component generates, another evaluates and gives feedback, in a loop</b> until the result passes (or a limit is hit). Evaluators can be LLMs with a rubric, or hard checks like compilers, tests and validators, which are the most reliable. <b>Example:</b> generate SQL → run against a test DB → feed errors back." }
    };
    var root = MK.mount("demo-patterns",
      `<div class="chips" id="pt-c"></div>
      <div class="demo-stage" style="margin-top:12px;padding:8px"><svg id="pt-svg" class="net-svg" viewBox="-20 0 760 220"></svg></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn primary" id="pt-go" type="button">▶ Animate flow</button></div>
      <div class="pat-info" id="pt-info" style="margin-top:10px"></div>`);
    if (!root) return;
    var cur = "chain", lit = {}, tm;
    function render() {
      var p = P[cur], s = '<defs><marker id="pm" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="var(--text-2)"/></marker></defs>';
      p.edges.forEach(function (e) { var a = p.nodes[e[0]], b = p.nodes[e[1]]; if (e[2]) s += '<path d="M' + b[0] + "," + (b[1] - 24) + " Q" + ((a[0] + b[0]) / 2) + "," + (a[1] - 90) + " " + a[0] + "," + (a[1] - 24) + '" fill="none" stroke="var(--pink)" stroke-width="1.8" stroke-dasharray="5 4" marker-end="url(#pm)"/><text x="' + ((a[0] + b[0]) / 2) + '" y="' + (a[1] - 62) + '" fill="var(--pink)" font-size="11" font-family="var(--font-mono)" text-anchor="middle">feedback</text>'; else s += '<line x1="' + (a[0] + 52) + '" y1="' + a[1] + '" x2="' + (b[0] - 58) + '" y2="' + b[1] + '" stroke="var(--text-2)" stroke-width="1.5" marker-end="url(#pm)"/>'; });
      Object.keys(p.nodes).forEach(function (k) { var n = p.nodes[k], on = lit[k], w = n[2].length > 14 ? 130 : 104, term = k === "in" || k === "out"; s += '<rect x="' + (n[0] - w / 2) + '" y="' + (n[1] - 22) + '" width="' + w + '" height="44" rx="' + (term ? 22 : 10) + '" fill="' + (on ? "rgba(var(--phase-rgb),.25)" : "var(--solid-2)") + '" stroke="' + (on ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '" stroke-width="' + (on ? 2.5 : 1.4) + '"/><text x="' + n[0] + '" y="' + (n[1] + 4.5) + '" fill="var(--text)" font-size="11.5" font-family="var(--font-mono)" font-weight="600" text-anchor="middle">' + n[2] + "</text>"; });
      root.querySelector("#pt-svg").innerHTML = s; root.querySelector("#pt-info").innerHTML = "<b>" + p.name + ".</b> " + p.info;
    }
    function animate() { clearInterval(tm); var seq = P[cur].seq, k = 0; lit = {}; render(); tm = setInterval(function () { if (k >= seq.length) { clearInterval(tm); setTimeout(function () { lit = {}; render(); }, 800); return; } lit = {}; seq[k].forEach(function (n) { lit[n] = 1; }); render(); k++; }, 650); }
    MK.chips(root.querySelector("#pt-c"), Object.keys(P).map(function (k) { return { label: P[k].name, value: k }; }), "chain", function (v) { clearInterval(tm); cur = v; lit = {}; render(); });
    root.querySelector("#pt-go").addEventListener("click", animate);
    render();
  }

  /* ======================================================================
     Context window budget simulator
     ====================================================================== */
  function context() {
    var root = MK.mount("demo-context",
      `<p class="demo-desc">A 40-step agent run where every step reads something (files, logs, search results) of varying size. The line shows context size; the dashed line is the window limit. Compare strategies, and watch the <b>share of the context that is still instructions and task</b>: when it gets tiny, the model's focus suffers even before the limit is hit. <i class="muted">(Simulated token sizes.)</i></p>
      <div class="chips" id="cx-s"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="cx-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("cx-l", "context window (tokens)", 50000, 400000, 10000, 200000, function (v) { return (v / 1000).toFixed(0) + "k"; })}
        <div class="readout" style="margin-top:0"><div><span>peak context</span><b id="cx-p" class="hl"></b></div><div><span>outcome</span><b id="cx-o" style="font-size:14px"></b></div><div><span>instructions share at end</span><b id="cx-sh"></b></div><div><span>total tokens processed</span><b id="cx-t"></b></div></div>
        <div class="note-line" id="cx-n" style="margin-top:0"></div></div></div>`);
    if (!root) return;
    var r = MK.rng(4), READS = []; for (var i = 0; i < 40; i++) READS.push(Math.round(1500 + Math.pow(r(), 2) * 14000));
    var S = { mode: "none", lim: 200000 }, SYS = 6000;
    function sim() {
      var hist = [], series = [], total = 0, fail = -1, sumTok = 0;
      for (var t = 0; t < 40; t++) {
        var read = READS[t];
        if (S.mode === "sub" && read > 6000) read = 1500;
        hist.push({ full: read, kept: read });
        if (S.mode === "clear") hist.forEach(function (h, k) { if (k < hist.length - 3) h.kept = 150; });
        var ctx = SYS + hist.reduce(function (a, h) { return a + h.kept + 400; }, 0);
        if (S.mode === "compact" && ctx > 0.7 * S.lim) { hist = [{ full: 8000, kept: 8000 }]; ctx = SYS + 8400; }
        series.push(ctx); sumTok += ctx;
        if (ctx > S.lim && fail < 0) fail = t;
      }
      return { series: series, fail: fail, sum: sumTok };
    }
    var api = OG.canvas(root.querySelector("#cx-cv"), function (ctx, w, h) {
      var pal = OG.palette(), R = sim(), mx = Math.max(S.lim * 1.15, Math.max.apply(null, R.series));
      var X = function (t) { return 30 + (w - 44) * t / 39; }, Y = function (v) { return h - 24 - (h - 40) * v / mx; };
      MK.line(ctx, 30, Y(S.lim), w - 10, Y(S.lim), pal.red, 1.6, [6, 5]); MK.text(ctx, "limit " + (S.lim / 1000) + "k", w - 12, Y(S.lim) - 9, pal.red, pal, "right", 600, 11);
      ctx.beginPath(); R.series.forEach(function (v, t) { t ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v)); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.lineTo(X(39), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath(); ctx.fillStyle = pal.phaseA(.1); ctx.fill();
      if (R.fail >= 0) { MK.dot(ctx, X(R.fail), Y(R.series[R.fail]), 7, pal.red, null, pal.red); MK.text(ctx, "💥 overflow", X(R.fail) + 8, Y(R.series[R.fail]) + 14, pal.red, pal, "left", 700, 11.5); }
      MK.text(ctx, "agent step →", w - 10, h - 8, pal.muted, pal, "right", 500, 10.5);
    }, { height: 280 });
    var NOTE = { none: "Everything stays in context. Simple, but large reads accumulate until the window overflows, and the instructions get buried long before that.", clear: "After use, older tool results are replaced by short placeholders (the last 3 stay full). Context stays small and focused; if an old detail is needed again, the agent re-reads it.", compact: "When the context passes 70% of the window, the history is summarized into a compact brief and the run continues from there. It works for long tasks, but details lost in summarization can't be recovered.", sub: "Heavy reads (over 6k tokens) are delegated to sub-agents that return condensed findings (~1.5k). The lead's context stays lean; total tokens across all agents go up." };
    function upd() { var R = sim(), last = R.series[R.series.length - 1]; root.querySelector("#cx-p").textContent = (Math.max.apply(null, R.series) / 1000).toFixed(0) + "k"; root.querySelector("#cx-o").innerHTML = R.fail >= 0 ? '<span class="bad">overflow at step ' + (R.fail + 1) + "</span>" : '<span class="ok">completed ✓</span>'; root.querySelector("#cx-sh").textContent = (SYS / last * 100).toFixed(1) + "%"; root.querySelector("#cx-t").textContent = (R.sum / 1e6).toFixed(1) + "M"; root.querySelector("#cx-n").textContent = NOTE[S.mode]; api.redraw(); }
    MK.chips(root.querySelector("#cx-s"), [{ label: "keep everything", value: "none" }, { label: "clear old tool results", value: "clear" }, { label: "compaction", value: "compact" }, { label: "sub-agents for big reads", value: "sub" }], "none", function (v) { S.mode = v; upd(); });
    MK.bind(root, "cx-l", function (v) { return (v / 1000).toFixed(0) + "k"; }, function (v) { S.lim = v; upd(); });
    upd();
  }

  /* ======================================================================
     MCP JSON-RPC flow + integration math
     ====================================================================== */
  function mcp() {
    function J(o) { return JSON.stringify(o, null, 2); }
    var MSGS = [
      ["c2s", "host/client → server · request", J({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "my-agent-host", version: "1.0" } } }), "Handshake: the client announces its protocol version and capabilities."],
      ["s2c", "server → client · response", J({ jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-06-18", capabilities: { tools: {}, resources: {} }, serverInfo: { name: "orders", version: "0.3.0" } } }), "The server replies with what it supports: here, tools and resources."],
      ["c2s", "client → server · notification", J({ jsonrpc: "2.0", method: "notifications/initialized" }), "A notification (no id, so no response expected): the session is ready."],
      ["c2s", "client → server · request", J({ jsonrpc: "2.0", id: 2, method: "tools/list" }), "Discovery: what tools does this server offer?"],
      ["s2c", "server → client · response", J({ jsonrpc: "2.0", id: 2, result: { tools: [{ name: "get_order_status", description: "Look up the shipping status and ETA of a customer order by numeric ID.", inputSchema: { type: "object", properties: { order_id: { type: "integer" } }, required: ["order_id"] } }] } }), "The host passes these tool definitions to the LLM, exactly like Phase 9's tools."],
      ["llm", "inside the host · the LLM decides", "user: \"Where is order 4812?\"\nLLM → tool_use: get_order_status({\"order_id\": 4812})", "The model chooses the tool; the host (subject to user approval policies) forwards the call."],
      ["c2s", "client → server · request", J({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_order_status", arguments: { order_id: 4812 } } }), "Invocation over the protocol: no custom integration code in the host."],
      ["s2c", "server → client · response", J({ jsonrpc: "2.0", id: 3, result: { content: [{ type: "text", text: "status=shipped, eta=2026-12-03" }], isError: false } }), "The result returns to the host, which gives it to the model as a tool result. The model answers the user."]
    ];
    var root = MK.mount("demo-mcp",
      `<div class="grid-2" style="margin:0"><div>${MK.slider("mc-m", "AI applications (M)", 1, 12, 1, 5)}${MK.slider("mc-n", "tools / data systems (N)", 1, 20, 1, 8)}</div>
      <div class="readout" style="margin-top:0"><div><span>custom integrations (M × N)</span><b id="mc-mn" style="color:var(--red)"></b></div><div><span>with MCP (M + N)</span><b id="mc-mpn" class="hl"></b></div></div></div>
      <p class="demo-desc" style="margin-top:14px">Now step through an actual MCP session between a host and the <code>orders</code> server above. Messages follow the JSON-RPC 2.0 format used by the protocol. <i class="muted">(Version string and values are illustrative.)</i></p>
      <div id="mc-log"></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn primary" id="mc-n2" type="button">Next message →</button><button class="btn" id="mc-r" type="button">↺ Reset</button></div>`);
    if (!root) return;
    var M = 5, N = 8, k = 0;
    function math() { root.querySelector("#mc-mn").textContent = M * N; root.querySelector("#mc-mpn").textContent = M + N; }
    function render() { root.querySelector("#mc-log").innerHTML = MSGS.slice(0, k + 1).map(function (m) { return '<div class="rpc ' + m[0] + '"><div class="mh"><span>' + m[1] + '</span></div><pre>' + OG.highlight(m[2], "js") + '</pre><div style="padding:8px 12px;font-size:13px;color:var(--text-2);background:var(--surface)">' + m[3] + "</div></div>"; }).join(""); root.querySelector("#mc-n2").disabled = k >= MSGS.length - 1; }
    MK.bind(root, "mc-m", null, function (v) { M = v; math(); }); MK.bind(root, "mc-n", null, function (v) { N = v; math(); });
    root.querySelector("#mc-n2").addEventListener("click", function () { k = Math.min(k + 1, MSGS.length - 1); render(); });
    root.querySelector("#mc-r").addEventListener("click", function () { k = 0; render(); });
    math(); render();
  }

  /* ======================================================================
     Human-in-the-loop approval gates
     ====================================================================== */
  function hitl() {
    var PLAN = [
      ["list_branches(older_than_days=90)", "read", "Found 4 branches: feature/old-login, feature/tmp-test, feature/kafka-poc, release/2026-q4"],
      ["check_open_pull_requests(branches)", "read", "No open PRs for any of the 4 branches"],
      ["delete_branch(\"feature/old-login\")", "danger", "Deleted feature/old-login"],
      ["delete_branch(\"feature/tmp-test\")", "danger", "Deleted feature/tmp-test"],
      ["delete_branch(\"feature/kafka-poc\")", "danger", "Deleted feature/kafka-poc"],
      ["delete_branch(\"release/2026-q4\")", "danger", "Deleted release/2026-q4", true],
      ["post_team_message(channel=\"#eng\", text=summary)", "write", "Posted summary to #eng"]
    ];
    var root = MK.mount("demo-hitl",
      `<p class="demo-desc">Task: <b>"Clean up stale branches older than 90 days and notify the team."</b> Choose a permission policy and run the agent. When an action needs approval, <b>you</b> decide. One proposed action is a trap: look closely before approving. <i class="muted">(Simulated run.)</i></p>
      <div class="chips" id="hl-p"></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn primary" id="hl-run" type="button">▶ Run agent</button></div>
      <div id="hl-log" style="margin-top:12px"></div>
      <div class="note-line" id="hl-sum" hidden></div>`);
    if (!root) return;
    var policy = "tiered", i, results;
    function needs(tier) { return policy === "auto" ? false : policy === "readonly" ? tier !== "read" : tier !== "read"; }
    function blocked(tier) { return policy === "readonly" && tier !== "read"; }
    function row(k, state) { var p = PLAN[k]; return '<div class="act ' + state + '" id="hl-a' + k + '"><span>' + (state === "ok" ? "✅" : state === "no" ? "⛔" : state === "wait" ? "⏸️" : "•") + '</span><span><code>' + OG.esc(p[0]) + "</code>" + (state === "ok" ? '<br><span class="small muted">' + OG.esc(p[2]) + "</span>" : "") + (state === "wait" ? '<br><span class="small warn-t">Needs your approval</span> <button class="btn sm" data-ok="1">Approve</button> <button class="btn sm" data-ok="0">Deny</button>' : "") + '</span><span class="tier ' + p[1] + '">' + p[1] + "</span></div>"; }
    function step() {
      var log = root.querySelector("#hl-log");
      if (i >= PLAN.length) { finish(); return; }
      var p = PLAN[i];
      if (blocked(p[1])) { log.insertAdjacentHTML("beforeend", row(i, "no")); results.push([i, "blocked"]); i++; setTimeout(step, 450); return; }
      if (needs(p[1])) {
        log.insertAdjacentHTML("beforeend", row(i, "wait"));
        var el = root.querySelector("#hl-a" + i);
        el.addEventListener("click", function (e) { var b = e.target.closest("button[data-ok]"); if (!b) return; var ok = b.dataset.ok === "1"; el.outerHTML = row(i, ok ? "ok" : "no"); results.push([i, ok ? "approved" : "denied"]); i++; setTimeout(step, 350); });
        return;
      }
      log.insertAdjacentHTML("beforeend", row(i, "ok")); results.push([i, "auto"]); i++; setTimeout(step, 450);
    }
    function finish() {
      var trap = results.filter(function (r) { return PLAN[r[0]][3]; })[0], sum = root.querySelector("#hl-sum"); sum.hidden = false;
      var trapDone = trap && (trap[1] === "auto" || trap[1] === "approved");
      sum.innerHTML = trapDone ? '<b class="bad">💥 The agent deleted <code>release/2026-q4</code>.</b> It matched "older than 90 days" and had no open PRs, but release branches must never be removed. ' + (policy === "auto" ? "Auto-approving destructive actions removed the last line of defense." : "The approval prompt was there, but approval fatigue is real: show the human <em>why</em> each action is proposed, and add hard rules (protected branch patterns) the agent can't override.") :
        policy === "readonly" ? '<b class="ok">Safe, but the job isn\'t done:</b> a read-only policy blocks all side effects. Good for investigation agents; this task needs a tiered policy with approvals.' :
        '<b class="ok">✓ Well governed.</b> Reads ran automatically, each destructive action waited for a human, and the release branch was saved. In production, also add protected-branch rules, so some actions are impossible no matter who approves.';
    }
    MK.chips(root.querySelector("#hl-p"), [{ label: "auto-approve everything", value: "auto" }, { label: "tiered: reads auto, writes/deletes need approval", value: "tiered" }, { label: "read-only", value: "readonly" }], "tiered", function (v) { policy = v; });
    root.querySelector("#hl-run").addEventListener("click", function () { root.querySelector("#hl-log").innerHTML = ""; root.querySelector("#hl-sum").hidden = true; i = 0; results = []; step(); });
  }
})();
