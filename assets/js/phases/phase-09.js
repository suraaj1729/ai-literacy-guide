/* ==========================================================================
   Phase 9 · LLM Frameworks & App Building — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".pipe{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:16px;border-radius:12px;background:var(--solid);border:1px solid var(--border)}",
    ".pipe .pb{padding:10px 14px;border-radius:10px;font:600 12.5px/1.3 var(--font-mono);background:var(--solid-2);border:1px solid var(--border-strong);color:var(--text);transition:all .3s}",
    ".pipe .pb.on{border-color:var(--phase);background:rgba(var(--phase-rgb),.18);box-shadow:0 0 16px rgba(var(--phase-rgb),.3)}",
    ".pipe .pa{color:var(--phase);font:700 16px/1 var(--font-mono)}",
    ".dataview{font:500 12.5px/1.6 var(--font-mono);white-space:pre-wrap;padding:12px 14px;border-radius:10px;background:var(--code-bg);color:var(--code-text);min-height:96px;border:1px solid var(--border);margin-top:10px}",
    ".msglog{display:grid;gap:10px}",
    ".msg{border-radius:12px;border:1px solid var(--border);overflow:hidden;animation:og-fade .35s ease}",
    ".msg .mh{display:flex;justify-content:space-between;padding:8px 12px;font:700 11px/1 var(--font-mono);letter-spacing:.08em;text-transform:uppercase;background:var(--surface-2)}",
    ".msg pre{margin:0;padding:10px 12px;font-size:12.5px;background:var(--code-bg);white-space:pre-wrap}",
    ".msg.user .mh{color:var(--cyan)}.msg.asst .mh{color:var(--phase)}.msg.app .mh{color:var(--amber)}",
    ".msg.app{border-style:dashed}",
    ".stack-info{padding:14px 16px;border-radius:12px;background:var(--surface-2);border-left:3px solid var(--phase);min-height:110px;font-size:14.5px;color:var(--text-2)}",
    ".stack-info b{color:var(--text)}",
    "#sk-svg g.on rect{stroke:rgb(var(--phase-rgb));stroke-width:2.5;fill:rgba(var(--phase-rgb),.16)}",
    ".td-row{display:grid;grid-template-columns:1fr 170px 28px;gap:10px;align-items:center;padding:9px 12px;border-radius:9px;background:var(--solid);border:1px solid var(--border);margin:5px 0;font-size:13.5px}",
    ".td-row code{white-space:nowrap}"
  ]);
  OG.onReady(function () { lcel(); graph(); spring(); stack(); tools(); tooldesc(); });

  /* ======================================================================
     LCEL chain builder
     ====================================================================== */
  function lcel() {
    var root = MK.mount("demo-lcel",
      `<p class="demo-desc">Toggle components to build a chain, then press <b>Run</b> to watch the data change shape as it flows through each Runnable. <i class="muted">(Illustrative data.)</i></p>
      <div class="chips"><button class="chip" id="lc-ret" type="button">+ retriever (RAG)</button><button class="chip" id="lc-json" type="button">structured parser</button><button class="chip" id="lc-fb" type="button">.with_fallbacks()</button></div>
      <div class="pipe" id="lc-pipe" style="margin-top:12px"></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn primary" id="lc-run" type="button">▶ Run chain</button></div>
      <div class="dataview" id="lc-data">Press Run.</div>
      <div id="lc-code" style="margin-top:12px"></div>`);
    if (!root) return;
    var S = { ret: false, json: false, fb: false }, box = MK.codeBox("chain.py", "python"); root.querySelector("#lc-code").appendChild(box.el);
    function stages() {
      var s = [];
      if (S.ret) s.push(["{context: retriever, question: passthrough}", '{"question": "What is a consumer group?"}\n→ retriever finds 3 chunks\n→ {"context": "[doc1] A consumer group is a set of consumers that share...", "question": "What is a consumer group?"}']);
      s.push(["ChatPromptTemplate", 'ChatPromptValue(messages=[\n  SystemMessage("You explain Kafka to Java developers' + (S.ret ? '. Use only this context: [doc1]..."' : '..."') + '),\n  HumanMessage("What is a consumer group?")])']);
      s.push(["ChatAnthropic" + (S.fb ? ".with_fallbacks([backup])" : ""), 'AIMessage(content="' + (S.json ? '{\\"term\\": \\"consumer group\\", \\"definition\\": \\"Consumers sharing a group.id that split a topic\'s partitions\\", \\"analogy\\": \\"a team splitting a to-do list\\"}' : "A consumer group is a set of consumers sharing a group.id; Kafka assigns each partition to exactly one member, so they split the work...") + '", usage_metadata={...})' + (S.fb ? "\n(if the primary model errors, the backup model is tried automatically)" : "")]);
      s.push([S.json ? "PydanticOutputParser(Explanation)" : "StrOutputParser", S.json ? 'Explanation(term="consumer group",\n            definition="Consumers sharing a group.id that split a topic\'s partitions",\n            analogy="a team splitting a to-do list")' : '"A consumer group is a set of consumers sharing a group.id; Kafka assigns each partition to exactly one member..."']);
      return s;
    }
    function render(active) {
      var st = stages();
      root.querySelector("#lc-pipe").innerHTML = '<span class="pb' + (active === -1 ? " on" : "") + '">input dict</span>' + st.map(function (x, i) { return '<span class="pa">|</span><span class="pb' + (active === i ? " on" : "") + '">' + x[0] + "</span>"; }).join("");
      var code = "from langchain_anthropic import ChatAnthropic\nfrom langchain_core.prompts import ChatPromptTemplate\n" + (S.json ? "from langchain_core.output_parsers import PydanticOutputParser\nfrom pydantic import BaseModel\n" : "from langchain_core.output_parsers import StrOutputParser\n") + (S.ret ? "from langchain_core.runnables import RunnablePassthrough\n" : "") + "\n";
      if (S.json) code += "class Explanation(BaseModel):\n    term: str\n    definition: str\n    analogy: str\n\nparser = PydanticOutputParser(pydantic_object=Explanation)\n";
      code += 'prompt = ChatPromptTemplate.from_messages([\n    ("system", "You explain Kafka to Java developers.' + (S.ret ? ' Use only this context:\\n{context}' : "") + (S.json ? ' {format}' : "") + '"),\n    ("user", "{question}"),\n])' + (S.json ? ".partial(format=parser.get_format_instructions())" : "") + "\n";
      code += 'model = ChatAnthropic(model="claude-opus-5-5")' + (S.fb ? '.with_fallbacks([backup_model])' : "") + "\n\nchain = " + (S.ret ? '{"context": retriever, "question": RunnablePassthrough()} | ' : "") + "prompt | model | " + (S.json ? "parser" : "StrOutputParser()") + "\nresult = chain.invoke(" + (S.ret ? '"What is a consumer group?"' : '{"question": "What is a consumer group?"}') + ")";
      box.set(code);
    }
    var tm;
    function run() { clearInterval(tm); var st = stages(), i = -1, dv = root.querySelector("#lc-data"); dv.textContent = '{"question": "What is a consumer group?"}'; render(-1); tm = setInterval(function () { i++; if (i >= st.length) { clearInterval(tm); render(-2); return; } render(i); dv.textContent = "after " + st[i][0] + ":\n" + st[i][1]; }, 1300); }
    [["#lc-ret", "ret"], ["#lc-json", "json"], ["#lc-fb", "fb"]].forEach(function (p) { MK.toggle(root.querySelector(p[0]), false, function (on) { S[p[1]] = on; clearInterval(tm); render(-2); }); });
    root.querySelector("#lc-run").addEventListener("click", run);
    render(-2);
  }

  /* ======================================================================
     LangGraph corrective RAG
     ====================================================================== */
  function graph() {
    var N = { START: [60, 150], retrieve: [200, 150], route: [350, 150], rewrite: [350, 50], generate: [500, 150], END: [630, 150] };
    var SC = {
      good: { q: "How do I reset my VPN token after ERR-4812?", path: ["START", "retrieve", "route", "generate", "END"], rel: [true] },
      vague: { q: "vpn broken??", path: ["START", "retrieve", "route", "rewrite", "retrieve", "route", "generate", "END"], rel: [false, true] },
      hopeless: { q: "what's the lunch menu on mars", path: ["START", "retrieve", "route", "rewrite", "retrieve", "route", "rewrite", "retrieve", "route", "generate", "END"], rel: [false, false, false] }
    };
    var root = MK.mount("demo-graph",
      `<p class="demo-desc">The graph from the code above. Pick a scenario and step through it. The highlighted node is executing; the panel shows the <b>shared state</b> after each step. Notice the <b>cycle</b> (rewrite → retrieve) and the <b>attempt cap</b> that prevents infinite loops. <i class="muted">(Illustrative data.)</i></p>
      <div class="chips" id="gr-s"></div>
      <div class="demo-stage" style="margin-top:12px;padding:8px"><svg id="gr-svg" class="net-svg" viewBox="0 0 690 220"></svg></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn primary" id="gr-n" type="button">Step →</button><button class="btn" id="gr-a" type="button">▶ Run</button><button class="btn" id="gr-r" type="button">↺ Reset</button></div>
      <div class="dataview" id="gr-state"></div>`);
    if (!root) return;
    var S = { sc: "vague", i: 0 }, tm;
    function state() {
      var sc = SC[S.sc], st = { question: sc.q, docs: [], answer: "", attempts: 0 }, retr = 0, log = [];
      for (var k = 0; k <= S.i; k++) {
        var n = sc.path[k];
        if (n === "retrieve") { var rel = sc.rel[Math.min(retr, sc.rel.length - 1)]; st.docs = rel ? ["[VPN error ERR-4812] token expired, re-enroll…", "[Security app] manage tokens…"] : ["[Remote work] use the VPN…", "[Network status page]…"]; retr++; log.push("retrieve → " + (rel ? "relevant docs" : "off-topic docs")); }
        if (n === "route") { var relv = sc.rel[Math.min(retr - 1, sc.rel.length - 1)], go = relv || st.attempts >= 2 ? "generate" : "rewrite"; log.push("route → " + go + (relv ? " (docs relevant)" : st.attempts >= 2 ? " (attempt cap reached)" : " (docs not relevant)")); }
        if (n === "rewrite") { st.attempts++; st.question = st.attempts === 1 ? "VPN connection fails with error code, how to fix" : "VPN error ERR-4812 token expired fix"; log.push("rewrite → new query"); }
        if (n === "generate") { st.answer = sc.rel[sc.rel.length - 1] ? "Your VPN token expired (ERR-4812). Re-enroll it in the security app, then reconnect. [1]" : "I couldn't find information about that in the knowledge base."; log.push("generate → answer"); }
      }
      return { st: st, log: log };
    }
    function edge(a, b, curved, label) { var A = N[a], B = N[b], d = curved ? "M" + A[0] + "," + (A[1] - 26) + " Q" + ((A[0] + B[0]) / 2) + "," + (A[1] - 120) + " " + B[0] + "," + (B[1] + 26) : "M" + (A[0] + 46) + "," + A[1] + " L" + (B[0] - 50) + "," + B[1]; return '<path d="' + d + '" fill="none" stroke="var(--text-2)" stroke-width="1.6" marker-end="url(#ar)"/>' + (label ? '<text x="' + ((A[0] + B[0]) / 2 + (curved ? -40 : 0)) + '" y="' + (curved ? A[1] - 78 : A[1] - 8) + '" fill="var(--muted)" font-size="10.5" font-family="var(--font-mono)" text-anchor="middle">' + label + "</text>" : ""); }
    function render() {
      var cur = SC[S.sc].path[S.i], s = '<defs><marker id="ar" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="var(--text-2)"/></marker></defs>';
      s += edge("START", "retrieve") + edge("retrieve", "route") + edge("route", "generate", false, "relevant") + edge("generate", "END");
      s += '<path d="M' + N.route[0] + "," + (N.route[1] - 24) + " L" + N.rewrite[0] + "," + (N.rewrite[1] + 22) + '" fill="none" stroke="var(--text-2)" stroke-width="1.6" marker-end="url(#ar)"/><text x="' + (N.route[0] + 8) + '" y="105" fill="var(--muted)" font-size="10.5" font-family="var(--font-mono)">not relevant</text>';
      s += '<path d="M' + (N.rewrite[0] - 46) + "," + N.rewrite[1] + " Q" + N.retrieve[0] + "," + N.rewrite[1] + " " + N.retrieve[0] + "," + (N.retrieve[1] - 24) + '" fill="none" stroke="var(--pink)" stroke-width="1.8" stroke-dasharray="5 4" marker-end="url(#ar)"/><text x="230" y="70" fill="var(--pink)" font-size="10.5" font-family="var(--font-mono)">cycle</text>';
      Object.keys(N).forEach(function (k) { var p = N[k], on = k === cur, w = k === "route" ? 80 : 92, term = k === "START" || k === "END"; s += '<g><rect x="' + (p[0] - w / 2) + '" y="' + (p[1] - 22) + '" width="' + w + '" height="44" rx="' + (term ? 22 : k === "route" ? 4 : 10) + '" fill="' + (on ? "rgba(var(--phase-rgb),.22)" : "var(--solid-2)") + '" stroke="' + (on ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '" stroke-width="' + (on ? 3 : 1.5) + '"' + (k === "route" ? ' transform="rotate(0)"' : "") + '/><text x="' + p[0] + '" y="' + (p[1] + 5) + '" fill="var(--text)" font-size="12.5" font-family="var(--font-mono)" font-weight="700" text-anchor="middle">' + (k === "route" ? "route?" : k) + "</text></g>"; });
      root.querySelector("#gr-svg").innerHTML = s;
      var r = state(); root.querySelector("#gr-state").textContent = "step " + S.i + " · node: " + cur + "\n\nstate = " + JSON.stringify(r.st, null, 2) + "\n\ntrace: " + (r.log.join("  ⟶  ") || "(start)");
    }
    function step() { if (S.i < SC[S.sc].path.length - 1) { S.i++; render(); return true; } return false; }
    MK.chips(root.querySelector("#gr-s"), [{ label: "good query", value: "good" }, { label: "vague query (1 rewrite)", value: "vague" }, { label: "unanswerable (hits cap)", value: "hopeless" }], "vague", function (v) { clearInterval(tm); S.sc = v; S.i = 0; render(); });
    root.querySelector("#gr-n").addEventListener("click", function () { clearInterval(tm); step(); });
    root.querySelector("#gr-a").addEventListener("click", function () { clearInterval(tm); S.i = 0; render(); tm = setInterval(function () { if (!step()) clearInterval(tm); }, 900); });
    root.querySelector("#gr-r").addEventListener("click", function () { clearInterval(tm); S.i = 0; render(); });
    render();
  }

  /* ======================================================================
     Spring AI ChatClient composer
     ====================================================================== */
  function spring() {
    var root = MK.mount("demo-spring",
      `<p class="demo-desc">Toggle features and pick an output mode. The generated code uses Spring AI's fluent API, and the chain below shows the order in which advisors wrap the model call.</p>
      <div class="chips"><button class="chip is-on" id="sp-sys" type="button">default system prompt</button><button class="chip" id="sp-mem" type="button">+ chat memory advisor</button><button class="chip" id="sp-rag" type="button">+ RAG advisor (VectorStore)</button><button class="chip" id="sp-log" type="button">+ logging advisor</button><button class="chip" id="sp-tool" type="button">+ @Tool methods</button></div>
      <div class="chips" id="sp-out" style="margin-top:8px"></div>
      <div class="pipe" id="sp-chain" style="margin-top:12px"></div>
      <div id="sp-code" style="margin-top:12px"></div>`);
    if (!root) return;
    var S = { sys: true, mem: false, rag: false, log: false, tool: false, out: "content" }, box = MK.codeBox("ChatService.java", "java"); root.querySelector("#sp-code").appendChild(box.el);
    function render() {
      var adv = [], ctor = [];
      if (S.mem) { adv.push("MessageChatMemoryAdvisor"); ctor.push("ChatMemory chatMemory"); }
      if (S.rag) { adv.push("QuestionAnswerAdvisor"); ctor.push("VectorStore vectorStore"); }
      if (S.log) adv.push("SimpleLoggerAdvisor");
      root.querySelector("#sp-chain").innerHTML = '<span class="pb">your call</span>' + adv.map(function (a) { return '<span class="pa">→</span><span class="pb on">' + a + "</span>"; }).join("") + (S.tool ? '<span class="pa">→</span><span class="pb">model ⇄ @Tool loop</span>' : '<span class="pa">→</span><span class="pb">ChatModel (Claude)</span>') + '<span class="pa">→</span><span class="pb">' + (S.out === "entity" ? "Ticket record" : S.out === "stream" ? "Flux&lt;String&gt;" : "String") + "</span>";
      var c = "@Service\nclass ChatService {\n\n    private final ChatClient chat;\n\n    ChatService(ChatClient.Builder builder" + (ctor.length ? ", " + ctor.join(", ") : "") + ") {\n        this.chat = builder\n";
      if (S.sys) c += '            .defaultSystem("You are the support assistant of Fellowship Inc.")\n';
      if (adv.length) c += "            .defaultAdvisors(\n" + adv.map(function (a) { return "                " + (a === "MessageChatMemoryAdvisor" ? "MessageChatMemoryAdvisor.builder(chatMemory).build()" : a === "QuestionAnswerAdvisor" ? "QuestionAnswerAdvisor.builder(vectorStore).build()" : "new SimpleLoggerAdvisor()"); }).join(",\n") + ")\n";
      c += "            .build();\n    }\n\n";
      if (S.out === "entity") c += "    record Ticket(String category, int priority, String summary) {}\n\n";
      var ret = S.out === "entity" ? "Ticket" : S.out === "stream" ? "Flux<String>" : "String";
      c += "    " + ret + " ask(String conversationId, String question) {\n        return chat.prompt()\n            .user(question)\n";
      if (S.mem) c += "            .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, conversationId))\n";
      if (S.tool) c += "            .tools(new OrderTools())          // @Tool-annotated methods\n";
      c += S.out === "entity" ? "            .call()\n            .entity(Ticket.class);\n" : S.out === "stream" ? "            .stream()\n            .content();                       // SSE to the frontend\n" : "            .call()\n            .content();\n";
      c += "    }\n}";
      box.set(c);
    }
    [["#sp-sys", "sys", true], ["#sp-mem", "mem"], ["#sp-rag", "rag"], ["#sp-log", "log"], ["#sp-tool", "tool"]].forEach(function (p) { MK.toggle(root.querySelector(p[0]), !!p[2], function (on) { S[p[1]] = on; render(); }); });
    MK.chips(root.querySelector("#sp-out"), [{ label: ".call().content()", value: "content" }, { label: ".call().entity(Ticket.class)", value: "entity" }, { label: ".stream().content()", value: "stream" }], "content", function (v) { S.out = v; render(); });
    render();
  }

  /* ======================================================================
     Full-stack request anatomy
     ====================================================================== */
  function stack() {
    var C = { ng: [85, 70, "Angular UI"], sb: [270, 70, "Spring Boot API"], rd: [270, 190, "Redis (history)"], pg: [455, 190, "Postgres + pgvector"], llm: [455, 70, "LLM API"], dd: [640, 190, "Datadog (traces)"], kf: [640, 70, "Kafka (events)"] };
    var STEPS = [
      ["ng", "User types a question; Angular POSTs it with the conversation ID and opens an <b>EventSource</b> for the streamed reply.", "~0 ms"],
      ["sb", "The controller authenticates the user (Spring Security) and starts a trace span. Input guardrails run: size limits, PII checks.", "5 ms"],
      ["rd", "Load the recent conversation history (or a running summary) for this conversation ID.", "3 ms"],
      ["pg", "Embed the question and run a similarity search in pgvector, <b>filtered by the user's permissions</b>. Top-k chunks come back.", "40 ms"],
      ["llm", "Build the prompt (system + history + sources + question) and call the LLM with streaming. The first tokens arrive quickly; the full answer takes a few seconds.", "TTFT ~0.5 s"],
      ["ng", "Spring relays tokens as Server-Sent Events (<code>Flux&lt;String&gt;</code>); Angular appends them live and renders citations.", "streaming"],
      ["kf", "On completion, publish an event (tokens used, latency, model, feedback hooks) to Kafka for analytics, billing and offline evaluation.", "async"],
      ["dd", "The whole request is visible as one trace: DB, vector search and LLM spans with token counts and cost (Phase 13).", "async"]
    ];
    var root = MK.mount("demo-stack",
      `<p class="demo-desc">Step through one chat request in a typical enterprise architecture built from your current stack. <i class="muted">(Timings are illustrative.)</i></p>
      <div class="demo-stage" style="padding:8px"><svg id="sk-svg" class="net-svg" viewBox="0 0 720 260"></svg></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn primary" id="sk-n" type="button">Next →</button><button class="btn" id="sk-a" type="button">▶ Play</button></div>
      <div class="stack-info" id="sk-i" style="margin-top:10px"></div>`);
    if (!root) return;
    var i = 0, tm;
    function render() {
      var s = '<defs><marker id="sa" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="var(--faint)"/></marker></defs>';
      [["ng", "sb"], ["sb", "rd"], ["sb", "pg"], ["sb", "llm"], ["sb", "kf"], ["sb", "dd"]].forEach(function (e) { var a = C[e[0]], b = C[e[1]]; s += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="4 4"/>'; });
      var cur = STEPS[i][0];
      Object.keys(C).forEach(function (k) { var c = C[k], on = k === cur; s += '<g class="' + (on ? "on" : "") + '"><rect x="' + (c[0] - 75) + '" y="' + (c[1] - 24) + '" width="150" height="48" rx="12" fill="var(--solid-2)" stroke="var(--border-strong)" stroke-width="1.5"/><text x="' + c[0] + '" y="' + (c[1] + 5) + '" fill="var(--text)" font-size="13" font-weight="600" font-family="var(--font-sans)" text-anchor="middle">' + c[2] + "</text></g>"; });
      root.querySelector("#sk-svg").innerHTML = s;
      root.querySelector("#sk-i").innerHTML = "<b>Step " + (i + 1) + " / " + STEPS.length + " · " + C[cur][2] + '</b> <span class="badge" style="margin-left:8px">' + STEPS[i][2] + "</span><p style='margin:8px 0 0'>" + STEPS[i][1] + "</p>";
    }
    root.querySelector("#sk-n").addEventListener("click", function () { clearInterval(tm); i = (i + 1) % STEPS.length; render(); });
    root.querySelector("#sk-a").addEventListener("click", function () { clearInterval(tm); i = 0; render(); tm = setInterval(function () { if (i >= STEPS.length - 1) { clearInterval(tm); return; } i++; render(); }, 1700); });
    render();
  }

  /* ======================================================================
     Tool calling message log
     ====================================================================== */
  function tools() {
    var root = MK.mount("demo-tools",
      `<p class="demo-desc">Step through the exact messages exchanged. <span style="color:var(--cyan)">user</span> and <span style="color:var(--phase)">assistant</span> turns go over the API; the dashed <span style="color:var(--amber)">app</span> step runs in <em>your</em> code. Switch to the error scenario to see how a failed tool is reported back so the model can recover. <i class="muted">(Message shapes follow the Messages API; values are illustrative.)</i></p>
      <div class="chips" id="tl-s"></div>
      <div class="msglog" id="tl-log" style="margin-top:12px"></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" id="tl-n" type="button">Next message →</button><button class="btn" id="tl-r" type="button">↺ Reset</button></div>`);
    if (!root) return;
    function J(o) { return JSON.stringify(o, null, 2); }
    var SC = {
      ok: [
        ["user", "user → API", J({ role: "user", content: "Has my order 4812 shipped? Will it arrive before Friday?" })],
        ["asst", "assistant · stop_reason: tool_use", J({ role: "assistant", content: [{ type: "text", text: "Let me check that order." }, { type: "tool_use", id: "toolu_01A", name: "get_order_status", input: { order_id: 4812 } }] })],
        ["app", "your app executes the tool", "// validate input → orderRepository.findById(4812) (read-only DB user)\n→ {\"status\": \"shipped\", \"carrier\": \"DHL\", \"eta\": \"2026-12-03\"}"],
        ["user", "user → API (tool result)", J({ role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_01A", content: "{\"status\": \"shipped\", \"carrier\": \"DHL\", \"eta\": \"2026-12-03\"}" }] })],
        ["asst", "assistant · stop_reason: end_turn", J({ role: "assistant", content: [{ type: "text", text: "Yes! Order 4812 shipped with DHL and is expected on Thursday, December 3rd, before Friday. 📦" }] })]
      ],
      err: [
        ["user", "user → API", J({ role: "user", content: "Where is order 48120?" })],
        ["asst", "assistant · stop_reason: tool_use", J({ role: "assistant", content: [{ type: "tool_use", id: "toolu_01B", name: "get_order_status", input: { order_id: 48120 } }] })],
        ["app", "your app executes the tool", "// orderRepository.findById(48120) → empty\n→ return an error result instead of throwing"],
        ["user", "user → API (error result)", J({ role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_01B", content: "Error: no order 48120 exists for this customer.", is_error: true }] })],
        ["asst", "assistant · stop_reason: end_turn", J({ role: "assistant", content: [{ type: "text", text: "I couldn't find an order with ID 48120 on your account. Could you double-check the number? It might be 4812." }] })]
      ]
    };
    var S = { sc: "ok", i: 0 };
    function render() {
      root.querySelector("#tl-log").innerHTML = SC[S.sc].slice(0, S.i + 1).map(function (m) { return '<div class="msg ' + m[0] + '"><div class="mh"><span>' + m[1] + "</span></div><pre>" + OG.highlight(m[2], "js") + "</pre></div>"; }).join("");
      root.querySelector("#tl-n").disabled = S.i >= SC[S.sc].length - 1;
    }
    MK.chips(root.querySelector("#tl-s"), [{ label: "successful lookup", value: "ok" }, { label: "tool error → recovery", value: "err" }], "ok", function (v) { S.sc = v; S.i = 0; render(); });
    root.querySelector("#tl-n").addEventListener("click", function () { S.i = Math.min(S.i + 1, SC[S.sc].length - 1); render(); });
    root.querySelector("#tl-r").addEventListener("click", function () { S.i = 0; render(); });
    render();
  }

  /* ======================================================================
     Tool description quality (toy router by word overlap)
     ====================================================================== */
  function tooldesc() {
    var TOOLS = {
      get_order_status: ["Gets data.", "Look up shipping status, carrier and delivery date of a customer order by order ID. Use when the user asks where an order is, whether it shipped, or when it arrives."],
      issue_refund: ["Handles orders.", "Refund money for a returned or damaged order. Use only when the user asks for a refund or money back. Requires confirmation."],
      update_address: ["Customer stuff.", "Change the delivery or shipping address saved on the customer account or an unshipped order. Use when the user moved or wants delivery to a new address."],
      search_faq: ["Search.", "Search the help-center FAQ for general questions about policies, returns window, opening hours and payment methods."]
    };
    var Q = [["Where is my order? Has it shipped yet?", "get_order_status"], ["I want my money back, the mug arrived broken", "issue_refund"], ["I moved, please send it to my new address", "update_address"], ["What payment methods do you accept?", "search_faq"], ["When will order 77 arrive?", "get_order_status"]];
    var root = MK.mount("demo-tooldesc",
      `<p class="demo-desc">Four tools, five user requests. A toy "model" picks the tool whose name and description best overlap with the request, a crude but honest stand-in for how real models lean on descriptions. Switch between <b>vague</b> and <b>clear</b> descriptions.</p>
      <div class="chips" id="td-m"></div>
      <div class="table-wrap" style="margin-top:12px"><table id="td-t"></table></div>
      <div id="td-q" style="margin-top:12px"></div><div class="readout"><div><span>correct tool choices</span><b id="td-acc" class="hl"></b></div></div>`);
    if (!root) return;
    var mode = "vague";
    function stem(w) { return w.replace(/(ing|ed|es|s)$/, ""); }
    function words(s) { return (s.toLowerCase().match(/[a-z]+/g) || []).filter(function (w) { return w.length > 2 && ["the", "and", "use", "when", "user", "asks", "for", "with", "has", "yet", "you", "your", "please", "what", "where", "will", "want"].indexOf(w) < 0; }).map(stem); }
    function pick(q) { var qw = words(q), best = null, bs = -1; Object.keys(TOOLS).forEach(function (t) { var d = words(t.replace(/_/g, " ") + " " + TOOLS[t][mode === "vague" ? 0 : 1]), s = qw.filter(function (w) { return d.indexOf(w) >= 0; }).length; if (s > bs) { bs = s; best = t; } }); return bs > 0 ? best : "(none, guesses)"; }
    function render() {
      root.querySelector("#td-t").innerHTML = "<thead><tr><th>tool</th><th>description</th></tr></thead><tbody>" + Object.keys(TOOLS).map(function (t) { return "<tr><td><code>" + t + "</code></td><td>" + OG.esc(TOOLS[t][mode === "vague" ? 0 : 1]) + "</td></tr>"; }).join("") + "</tbody>";
      var ok = 0;
      root.querySelector("#td-q").innerHTML = Q.map(function (q) { var p = pick(q[0]), good = p === q[1]; if (good) ok++; return '<div class="td-row"><span>"' + OG.esc(q[0]) + '"</span><code class="' + (good ? "ok" : "bad") + '">' + p + "</code><span>" + (good ? "✓" : "✗") + "</span></div>"; }).join("");
      root.querySelector("#td-acc").textContent = ok + " / " + Q.length;
    }
    MK.chips(root.querySelector("#td-m"), [{ label: "vague descriptions", value: "vague" }, { label: "clear descriptions", value: "clear" }], "vague", function (v) { mode = v; render(); });
    render();
  }
})();
