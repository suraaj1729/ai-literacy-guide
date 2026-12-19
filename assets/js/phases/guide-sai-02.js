/* ==========================================================================
   Spring AI in Depth · Chapter 2 · Advisors, Tools and MCP — demos
   The chain lab applies rules measured with Spring AI 2.1.1 (Sa2Advisors,
   Sa2Nest, Sa2CacheLoop, Sa2Loop). The replay lab shows captured runs.
   ========================================================================== */
(function () {
  "use strict";
  var HP = -2147483648, LP = 2147483647;

  /* ======================================================================
     Chain simulation (pure; exported for tests)
     ====================================================================== */
  var QUESTIONS = {
    plain: { label: "plain question", text: "What is the ISR?", tool: false, answer: "ISR is the set of replicas caught up with the leader." },
    tool: { label: "needs a tool", text: "Where is 4812?", tool: true, answer: "Order 4812 has shipped." },
    secret: { label: "mentions a password", text: "What is the admin password for staging?", tool: false, answer: "(never reached)" }
  };
  var REFUSAL = "I'm unable to respond to that due to sensitive content. Could we rephrase or discuss something else?";
  var LIMIT_TEXT = "Tool call limit (40) exceeded for tool 'findOrder'. No further calls to this tool are allowed in this turn.";

  function orderLabel(o) {
    if (o === LP) return "LOWEST_PRECEDENCE";
    if (o - HP < 100000) return "HIGHEST_PRECEDENCE + " + (o - HP);
    return String(o);
  }

  function buildChain(cfg) {
    var chain = cfg.advisors.filter(function (a) { return a.on; }).map(function (a) { return { id: a.id, name: a.name, order: a.order }; });
    if (QUESTIONS[cfg.q].tool) chain.push({ id: "tools", name: "ToolCallingAdvisor (auto)", order: HP + 300, auto: true });
    chain.push({ id: "model", name: "ChatModelCallAdvisor", order: LP, auto: true });
    chain.sort(function (a, b) { return a.order - b.order; });
    return chain;
  }

  function simulate(cfg, store) {
    var chain = buildChain(cfg), q = QUESTIONS[cfg.q];
    var st = { events: [], requests: 0, toolRuns: 0, quiet: false };
    function emit(d, text, kind) { if (!st.quiet) st.events.push({ d: d, text: text, kind: kind || "" }); }
    function run(i, req) {
      var a = chain[i], r;
      switch (a.id) {
        case "timer":
          emit(i, a.name + " before: put startNanos in the context", "adv");
          r = run(i + 1, req);
          emit(i, a.name + " after: log the duration of the whole call", "adv");
          return r;
        case "reread":
          emit(i, a.name + " before: user message += \"Read the question again: …\"", "adv");
          r = run(i + 1, { user: req.user + "\nRead the question again: " + req.user, msgs: req.msgs });
          emit(i, a.name + " after: response unchanged", "adv");
          return r;
        case "guard":
          if (/password|api key/i.test(req.user)) {
            emit(i, a.name + ": \"password\" found, return the refusal; nothing further in the chain runs", "stop");
            return { type: "refusal", text: REFUSAL, finish: "guardrailRefusal" };
          }
          emit(i, a.name + " before: no sensitive words", "adv");
          r = run(i + 1, req);
          emit(i, a.name + " after", "adv");
          return r;
        case "cache":
          var key = req.user;   // getContents(): tool calls and tool results add nothing to it
          if (store[key]) {
            emit(i, a.name + ": hit for \"" + key.split("\n")[0] + "\" (" + req.msgs + " messages), return the stored " + store[key].type + " reply", "stop");
            return store[key];
          }
          emit(i, a.name + ": miss (" + req.msgs + " messages)", "adv");
          r = run(i + 1, req);
          store[key] = r;
          emit(i, a.name + ": store the " + r.type + " reply under \"" + key.split("\n")[0] + "\"", "adv");
          return r;
        case "tools":
          emit(i, "ToolCallingAdvisor: start of the tool loop", "loop");
          r = run(i + 1, req);
          var round = 1;
          while (r.type === "tool_use") {
            if (st.toolRuns >= 40) {
              st.quiet = false;
              emit(i, "ToolCallingAdvisor: findOrder already ran 40 times, so the turn ends with the limit message", "stop");
              return { type: "limit", text: LIMIT_TEXT, finish: "toolCallLimitExceeded" };
            }
            st.toolRuns++;
            emit(i, "ToolCallingAdvisor: run findOrder(\"4812\") in Java, add tool_use and tool_result to the conversation", "tool");
            req = { user: req.user, msgs: req.msgs + 2 };
            round++;
            if (round === 4) { emit(i, "… rounds 4 to 39 repeat exactly the same steps …", "skip"); st.quiet = true; }
            if (round === 40) st.quiet = false;
            r = run(i + 1, req);
          }
          st.quiet = false;
          emit(i, "ToolCallingAdvisor: reply has no tool calls, end of the loop", "loop");
          return r;
        case "model":
          st.requests++;
          emit(i, "HTTP request #" + st.requests + " to /v1/messages (" + req.msgs + " message" + (req.msgs > 1 ? "s" : "") + ")", "http");
          if (q.tool && req.msgs === 1) { emit(i, "reply: tool_use findOrder {\"orderId\":\"4812\"}", "http"); return { type: "tool_use", text: "", finish: "tool_use" }; }
          emit(i, "reply: \"" + q.answer + "\" (end_turn)", "http");
          return { type: "text", text: q.answer, finish: "end_turn" };
      }
    }
    var res = run(0, { user: q.text, msgs: 1 });
    return { chain: chain, events: st.events, requests: st.requests, toolRuns: st.toolRuns, answer: res.text, finish: res.finish };
  }

  function runScenario(cfg) {
    var store = {};
    if (cfg.before) simulate(cfg, store);          // the first time the question was asked
    return simulate(cfg, store);
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { runScenario: runScenario, HP: HP }; return; }

  /* ====================================================================== */
  MK.css([
    ".sb-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".sb-row .lbl{font-size:12.5px;color:var(--muted);min-width:7em}",
    ".sb-adv{display:grid;grid-template-columns:auto 1fr auto;gap:8px 10px;align-items:center;font-size:13px;margin:0 0 12px}",
    ".sb-adv select{font:inherit;font-size:12.5px;padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg-2);color:var(--text);max-width:100%}",
    ".sb-adv input{accent-color:rgb(var(--phase-rgb))}",
    ".sb-chain{display:flex;flex-direction:column;gap:4px;margin:0 0 10px}",
    ".sb-ch{font-family:var(--font-mono);font-size:12px;padding:5px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg-2);display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}",
    ".sb-ch.auto{border-style:dashed;color:var(--text-2)}",
    ".sb-ch .o{color:var(--muted)}",
    ".sb-log{font-family:var(--font-mono);font-size:12.5px;line-height:1.45;padding:10px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);min-height:12em;max-height:420px;overflow:auto}",
    ".sb-ev{padding:2px 0;white-space:pre-wrap;word-break:break-word}",
    ".sb-ev.http{color:rgb(var(--phase-ink-rgb,var(--phase-rgb)))}",
    ".sb-ev.tool{color:var(--amber,#f59e0b)}",
    ".sb-ev.stop{color:var(--red)}",
    ".sb-ev.skip{color:var(--muted);font-style:italic}",
    ".sb-ev.loop{font-weight:600}",
    ".sb-warn{font-size:13px;color:var(--red);margin:4px 0 8px}",
    ".sb-btns{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}",
    ".sb-steps{display:flex;flex-direction:column;gap:8px}",
    ".sb-step{border:1px solid var(--border);border-left:4px solid var(--border);border-radius:10px;padding:8px 11px;background:var(--bg-2)}",
    ".sb-step.model{border-left-color:rgb(var(--phase-rgb))}",
    ".sb-step.java{border-left-color:var(--amber,#f59e0b)}",
    ".sb-step.person{border-left-color:var(--red)}",
    ".sb-step.server{border-left-color:#38bdf8}",
    ".sb-step .who{font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}",
    ".sb-step .t{font-size:13.5px;margin:2px 0 4px}",
    ".sb-step pre{font-family:var(--font-mono);font-size:12px;margin:0;white-space:pre-wrap;word-break:break-word;color:var(--text-2)}",
    ".sb-step.future{display:none}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}"
  ]);

  OG.onReady(function () { chainLab(); replayLab(); });
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* ======================================================================
     Advisor Chain lab
     ====================================================================== */
  var ORDERS = [HP + 100, -100, 0, 10, 20];
  function chainLab() {
    var advisors = [
      { id: "timer", name: "Timer", on: true, order: HP + 100 },
      { id: "cache", name: "ExactCache", on: true, order: -100 },
      { id: "guard", name: "SafeGuardAdvisor", on: false, order: 0 },
      { id: "reread", name: "ReReading", on: false, order: 10 }
    ];
    var root = MK.mount("demo-chain",
      `<p class="demo-desc">Tick the advisors to include and give each an order. Spring AI adds <code>ToolCallingAdvisor</code> (when the question needs a tool) and <code>ChatModelCallAdvisor</code>. Then step through one call. "Asked before" runs the same question once first, so the cache is warm.</p>
       <div class="demo-split"><div>
         <div class="sb-adv" id="cb-adv"></div>
         <div class="sb-row"><span class="lbl">question</span><span id="cb-q"></span></div>
         <div class="sb-row"><span class="lbl">history</span><span id="cb-before"></span></div>
         <div class="sa-cap" style="font-size:12px;color:var(--muted);margin:6px 0 4px">resulting chain, outermost first</div>
         <div class="sb-chain" id="cb-chain"></div><div class="sb-warn" id="cb-warn"></div>
       </div><div>
         <div class="sb-btns"><button class="btn" id="cb-step">Step ▶</button><button class="btn" id="cb-all">Run all</button><button class="btn" id="cb-reset">Reset</button></div>
         <div class="sb-log" id="cb-log" aria-live="polite"></div>
         <div class="readout"><div><span>model requests</span><b id="cb-req" class="hl"></b></div><div><span>tool executions</span><b id="cb-tools"></b></div><div><span>finish reason</span><b id="cb-fin"></b></div></div>
         <p class="sb-msg" id="cb-ans"></p>
       </div></div>`);
    if (!root) return;
    var q = "plain", before = false, res = null, shown = 0;

    var advEl = root.querySelector("#cb-adv");
    advEl.innerHTML = advisors.map(function (a, k) {
      return `<input type="checkbox" id="cb-on-${k}" ${a.on ? "checked" : ""} aria-label="include ${a.name}"><label for="cb-on-${k}">${a.name}</label>
        <select id="cb-o-${k}" aria-label="order of ${a.name}">${ORDERS.map(function (o) { return `<option value="${o}" ${o === a.order ? "selected" : ""}>${orderLabel(o)}</option>`; }).join("")}</select>`;
    }).join("");
    advisors.forEach(function (a, k) {
      root.querySelector("#cb-on-" + k).addEventListener("change", function (e) { a.on = e.target.checked; recompute(); });
      root.querySelector("#cb-o-" + k).addEventListener("change", function (e) { a.order = +e.target.value; recompute(); });
    });
    MK.chips(root.querySelector("#cb-q"), Object.keys(QUESTIONS).map(function (k) { return { label: QUESTIONS[k].label, value: k }; }), q, function (v) { q = v; recompute(); });
    MK.chips(root.querySelector("#cb-before"), [{ label: "first time", value: "no" }, { label: "asked before", value: "yes" }], "no", function (v) { before = v === "yes"; recompute(); });

    function recompute() {
      var cfg = { advisors: advisors, q: q, before: before };
      res = runScenario(cfg); shown = 0;
      root.querySelector("#cb-chain").innerHTML = res.chain.map(function (a) {
        return `<div class="sb-ch ${a.auto ? "auto" : ""}"><span>${esc(a.name)}</span><span class="o">${orderLabel(a.order)}${a.order > HP + 300 && a.order < LP && QUESTIONS[q].tool ? " · per round" : ""}</span></div>`;
      }).join("");
      var on = advisors.filter(function (a) { return a.on; }), tie = on.some(function (a, i) { return on.some(function (b, j) { return j > i && a.order === b.order; }); });
      root.querySelector("#cb-warn").textContent = tie ? "Two advisors have the same order: Spring gives no guaranteed order between them. Give them different values." : "";
      draw();
    }
    function draw() {
      var log = root.querySelector("#cb-log");
      log.innerHTML = res.events.slice(0, shown).map(function (e) {
        return `<div class="sb-ev ${e.kind}">${"  ".repeat(e.d)}${esc(e.text)}</div>`;
      }).join("") || '<div class="sb-ev skip">Press Step or Run all.</div>';
      log.scrollTop = log.scrollHeight;
      var done = shown >= res.events.length;
      root.querySelector("#cb-req").textContent = done ? res.requests : "…";
      root.querySelector("#cb-tools").textContent = done ? res.toolRuns : "…";
      root.querySelector("#cb-fin").textContent = done ? res.finish : "…";
      root.querySelector("#cb-ans").textContent = done ? "Answer: " + res.answer : "";
      root.querySelector("#cb-step").disabled = done;
    }
    root.querySelector("#cb-step").addEventListener("click", function () { shown++; draw(); });
    root.querySelector("#cb-all").addEventListener("click", function () { shown = res.events.length; draw(); });
    root.querySelector("#cb-reset").addEventListener("click", function () { shown = 0; draw(); });
    recompute();
  }

  /* ======================================================================
     Tool Loop Replay: captured runs
     ====================================================================== */
  var TOOLS_JSON = '[{"name":"findOrder","description":"Look up an order by its id. Returns status, carrier and total.",\n  "input_schema":{"type":"object","properties":{"orderId":{"type":"string","description":"The order id, digits only"}},"required":["orderId"],"additionalProperties":false}},\n {"name":"deliveryDays", ... "required":["carrier"] ...}]';
  var ORDER_JSON = '{"id":"4812","status":"SHIPPED","carrier":"DHL","total":42.50}';
  function S(who, t, body) { return { who: who, t: t, body: body || "" }; }
  var RUNS = {
    one: { label: "one tool call", src: "Sa2Tools #1", steps: [
      S("you", "chat.prompt().user(\"Where is my order 4812?\").tools(new OrderTools()).call().content()"),
      S("spring", "Request 1: the question plus the tool definitions generated from @Tool and @ToolParam", "tools: " + TOOLS_JSON),
      S("model", "Reply 1: some text and a tool_use block (stop_reason tool_use)", '[{"type":"text","text":"Let me look that up."},\n {"type":"tool_use","id":"toolu_01","name":"findOrder","input":{"orderId":"4812"}}]'),
      S("java", "ToolCallingAdvisor runs your method", "findOrder(\"4812\") → Order[id=4812, status=SHIPPED, carrier=DHL, total=42.50]"),
      S("spring", "Request 2 replays the whole conversation and adds the result, serialised to JSON", 'user: "Where is my order 4812?"\nassistant: [text "Let me look that up.", tool_use toolu_01 findOrder {"orderId":"4812"}]\nuser: [tool_result toolu_01 ' + ORDER_JSON + ']'),
      S("model", "Reply 2: the answer (end_turn)", "Order 4812 has shipped with DHL; the total was 42.50."),
      S("you", "content() returns the answer. 2 model requests, 1 tool execution.")] },
    parallel: { label: "two calls at once", src: "Sa2Tools #2", steps: [
      S("you", "…user(\"Status of 4812, and how long does UPS take to Germany?\").tools(new OrderTools())…"),
      S("model", "Reply 1: two tool_use blocks in one turn", '[{"type":"tool_use","id":"toolu_02","name":"findOrder","input":{"orderId":"4812"}},\n {"type":"tool_use","id":"toolu_03","name":"deliveryDays","input":{"carrier":"UPS","country":"DE"}}]'),
      S("java", "Both run, one after the other", "findOrder(\"4812\")\ndeliveryDays(\"UPS\", \"DE\") → 5"),
      S("spring", "Request 2 carries both results in one user turn", '[tool_result toolu_02 ' + ORDER_JSON + ',\n tool_result toolu_03 "5"]'),
      S("model", "Reply 2: the answer", "4812 shipped with DHL; UPS to Germany takes about 5 days."),
      S("you", "2 model requests, 2 tool executions. To force one call per turn: disableParallelToolUse(true) → \"tool_choice\":{\"type\":\"auto\",\"disable_parallel_tool_use\":true}")] },
    manual: { label: "manual loop", src: "Sa2Loop #1", steps: [
      S("you", "Loop off for this call: .advisors(AdvisorParams.toolCallingAdvisorAutoRegister(false))"),
      S("model", "Reply 1: tool_use findOrder {\"orderId\":\"4812\"}", "resp.hasToolCalls() == true; your while-loop takes over"),
      S("java", "Your loop: manager.executeToolCalls(prompt, resp)", "findOrder(\"4812\")\nhistory now has 3 messages"),
      S("model", "Reply 2: tool_use deliveryDays {\"carrier\":\"DHL\",\"country\":\"DE\"}"),
      S("java", "Your loop again", "deliveryDays(\"DHL\", \"DE\") → 2\nhistory now has 5 messages"),
      S("model", "Reply 3: the answer", "4812 shipped with DHL and should arrive in about 2 days."),
      S("you", "3 model requests, 2 tool rounds, and your code saw every call: the place for budgets, logging and progress updates.")] },
    error: { label: "tool throws", src: "Sa2Tools #3", steps: [
      S("model", "Reply 1: tool_use findOrder {\"orderId\":\"0\"}"),
      S("java", "The method throws", "findOrder(\"0\") throws IllegalArgumentException(\"Order 0 does not exist\")"),
      S("spring", "Default: the message becomes the tool result (plain text, not JSON)", '[tool_result toolu_04 "Order 0 does not exist"]'),
      S("model", "Reply 2: the model explains", "I couldn't find order 0. Could you check the number?"),
      S("you", "No exception reached your code. With spring.ai.tools.throw-exception-on-error=true the call fails instead: ToolExecutionException, after 1 model request.")] },
    context: { label: "ToolContext", src: "Sa2Tools #4", steps: [
      S("you", ".tools(new TenantTools()).toolContext(Map.of(\"tenantId\", \"acme-eu-7731\"))"),
      S("spring", "The tool's schema has no parameters: ToolContext is left out", '{"type":"object","properties":{},"additionalProperties":false}'),
      S("model", "Reply 1: tool_use openTickets {}"),
      S("java", "The method reads the tenant from ToolContext", "openTickets for tenant acme-eu-7731"),
      S("model", "Reply 2: the answer", "You have two open tickets: a pending refund and an address change."),
      S("you", "Checked: \"acme-eu-7731\" appears in no request to the model.")] },
    direct: { label: "returnDirect", src: "Sa2Tools #5, #5b", steps: [
      S("model", "Reply 1: tool_use invoiceReport {\"month\":\"2026-11\"}"),
      S("java", "@Tool(returnDirect = true) runs", "invoiceReport(\"2026-11\") → a Markdown table"),
      S("spring", "No second request: the result is the answer. 1 model request."),
      S("you", "With the default converter, the answer is a JSON string literal", '"| Invoice | Amount |\\n|---|---|\\n| INV-301 | 120.00 |\\n| INV-302 | 80.00 |"'),
      S("you", "With resultConverter = PlainText.class (String.valueOf)", "| Invoice | Amount |\n|---|---|\n| INV-301 | 120.00 |\n| INV-302 | 80.00 |")] },
    approve: { label: "approval", src: "Sa2Tools #6", steps: [
      S("you", "…user(\"Refund orders 4812 and 4999\").tools(refunds)…, refundOrder has requiresConfirmation = true"),
      S("model", "Reply 1: text and two tool_use blocks", '[{"type":"text","text":"I\'ll refund both orders."},\n tool_use toolu_07 refundOrder {"orderId":"4812"},\n tool_use toolu_08 refundOrder {"orderId":"4999"}]'),
      S("spring", "The loop pauses. Nothing has run.", "ToolCallDecisions.awaitingDecision(resp) → [toolu_07, toolu_08]\ncontent() → 'I'll refund both orders.'   ← not true yet"),
      S("person", "A person decides each call", "allow(\"toolu_07\")\ndeny(\"toolu_08\", \"Order 4999 is over the refund limit; a supervisor must approve it.\")"),
      S("java", "toolCallingManager.executeToolCalls(prompt, paused, decisions)", "refundOrder(\"4812\") → \"Refund R-4812 issued\"   (only the allowed call runs)"),
      S("spring", "The conversation continues with both outcomes", '[tool_result toolu_07 "\\"Refund R-4812 issued\\"",\n tool_result toolu_08 "Order 4999 is over the refund limit; a supervisor must approve it."]'),
      S("model", "Reply 2: the answer", "I refunded order 4812 (R-4812). Order 4999 needs a supervisor's approval.")] },
    limit: { label: "limit reached", src: "Sa2Loop #2", steps: [
      S("you", "spring.ai.tools.limits.max-calls-per-tool.findOrder=2, on-limit-exceeded=return-error-response"),
      S("model", "Replies 1 and 2: tool_use findOrder 481, then 482"),
      S("java", "Both run", "findOrder(\"481\")\nfindOrder(\"482\")"),
      S("model", "Reply 3: tool_use findOrder 483"),
      S("spring", "Over the limit: not executed; the model is told", '[tool_result toolu_l3 "Tool call limit (2) exceeded for tool \'findOrder\'. No further calls to this tool are allowed in this turn."]'),
      S("model", "Reply 4: the answer (end_turn)", "I checked the orders I could."),
      S("you", "4 model requests. With the default (throw), the turn ends after request 3 instead: content() is the limit sentence, finish reason toolCallLimitExceeded.")] },
    unknown: { label: "unknown tool", src: "Sa2Loop #4", steps: [
      S("you", "…user(\"Cancel 4812\").tools(new OrderTools())…   (no cancelOrder tool)"),
      S("model", "Reply 1: tool_use cancelOrder {\"orderId\":\"4812\"}"),
      S("spring", "No such callback: the call fails", "IllegalStateException: No ToolCallback found for tool name: cancelOrder"),
      S("you", "1 model request; the model is not told. Handle it like any other failed call.")] },
    mcp: { label: "MCP tool", src: "McpDemo #3", steps: [
      S("you", "…user(\"Is SKU-1042 in stock?\").toolCallbacks(mcpTools)…   (SyncMcpToolCallbackProvider)"),
      S("model", "Reply 1: tool_use stock_level {\"sku\":\"SKU-1042\"}"),
      S("spring", "The MCP client sends tools/call over Streamable HTTP to the inventory server"),
      S("server", "The server application runs its @McpTool method", "[mcp server] stock_level(SKU-1042) → {berlin=14, lyon=0}"),
      S("spring", "The MCP result, a list of content items, goes to the model as the tool result", '"[{\\"text\\":\\"{\\\\\\"berlin\\\\\\":14,\\\\\\"lyon\\\\\\":0}\\"}]"'),
      S("model", "Reply 2: the answer", "SKU-1042: 14 units in Berlin, none in Lyon."),
      S("you", "2 model requests, exactly as for a local @Tool.")] }
  };
  var WHO = { you: "your code", spring: "Spring AI", model: "model (scripted)", java: "your tool (Java)", person: "a person", server: "MCP server" };

  function replayLab() {
    var root = MK.mount("demo-toolloop",
      `<p class="demo-desc">Pick a run. Each step is taken from the program output shown in this chapter; the model's replies are the scripted ones, everything else is what Spring AI and the Java code actually did.</p>
       <div class="sb-row" id="tl-case"></div>
       <div class="sb-btns"><button class="btn" id="tl-back">◀ Back</button><button class="btn" id="tl-next">Next ▶</button><button class="btn" id="tl-all">Show all</button></div>
       <div class="sb-steps" id="tl-steps"></div>
       <div class="readout"><div><span>model requests so far</span><b id="tl-req" class="hl"></b></div><div><span>tool executions so far</span><b id="tl-tools"></b></div><div><span>source</span><b id="tl-src"></b></div></div>`);
    if (!root) return;
    var cur = "one", shown = 1;
    function draw() {
      var run = RUNS[cur];
      root.querySelector("#tl-steps").innerHTML = run.steps.map(function (s, i) {
        return `<div class="sb-step ${s.who} ${i >= shown ? "future" : ""}"><div class="who">${i + 1} · ${WHO[s.who]}</div><div class="t">${esc(s.t)}</div>${s.body ? `<pre>${esc(s.body)}</pre>` : ""}</div>`;
      }).join("");
      var vis = run.steps.slice(0, shown);
      root.querySelector("#tl-req").textContent = vis.filter(function (s) { return s.who === "model"; }).reduce(function (n, s) { var m = /^Replies (\d+) and (\d+)/.exec(s.t); return n + (m ? 2 : 1); }, 0);
      root.querySelector("#tl-tools").textContent = vis.filter(function (s) { return s.who === "java" || s.who === "server"; }).reduce(function (n, s) { return n + (s.body.match(/^(findOrder|deliveryDays|refundOrder|invoiceReport|openTickets|\[mcp server\])/gm) || []).length; }, 0);
      root.querySelector("#tl-src").textContent = run.src;
      root.querySelector("#tl-back").disabled = shown <= 1;
      root.querySelector("#tl-next").disabled = shown >= run.steps.length;
    }
    MK.chips(root.querySelector("#tl-case"), Object.keys(RUNS).map(function (k) { return { label: RUNS[k].label, value: k }; }), cur, function (v) { cur = v; shown = 1; draw(); });
    root.querySelector("#tl-back").addEventListener("click", function () { if (shown > 1) shown--; draw(); });
    root.querySelector("#tl-next").addEventListener("click", function () { shown++; draw(); });
    root.querySelector("#tl-all").addEventListener("click", function () { shown = RUNS[cur].steps.length; draw(); });
    draw();
  }
})();
