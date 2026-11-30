/* ==========================================================================
   Phase 7 · Working With LLMs — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); };
  MK.css([
    ".rq-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:16px}",
    "@media(max-width:860px){.rq-grid{grid-template-columns:1fr}}",
    ".demo textarea{width:100%;font:500 14px/1.5 var(--font-sans);padding:10px 12px;border-radius:10px;background:var(--solid);color:var(--text);border:1px solid var(--border-strong);resize:vertical}",
    ".stream-box{min-height:150px;padding:14px 16px;border-radius:12px;background:var(--solid);border:1px solid var(--border);font-size:14.5px;line-height:1.65;color:var(--text);position:relative}",
    ".stream-box .cur{display:inline-block;width:8px;height:16px;background:var(--phase);vertical-align:-2px;animation:og-pulse 1s infinite}",
    ".spinner{display:inline-flex;gap:6px;align-items:center;color:var(--muted);font:600 13px/1 var(--font-mono)}",
    ".spinner i{width:14px;height:14px;border-radius:50%;border:2px solid var(--border-strong);border-top-color:var(--phase);animation:og-spin .8s linear infinite}",
    ".prompt-out{font:500 13.5px/1.7 var(--font-mono);white-space:pre-wrap;padding:14px 16px;border-radius:12px;background:var(--code-bg);color:var(--code-text);border:1px solid var(--border);max-height:340px;overflow:auto}",
    ".prompt-out .add{background:rgba(var(--phase-rgb),.14);border-radius:3px}",
    ".meter{height:12px;border-radius:6px;background:var(--surface-3);overflow:hidden}",
    ".meter i{display:block;height:100%;background:linear-gradient(90deg,var(--red),var(--amber),var(--green));transition:width .4s}",
    ".fs-table td,.fs-table th{padding:9px 12px;font-size:13.5px}",
    ".hw-fit{padding:12px 16px;border-radius:12px;font-weight:600}",
    ".hw-fit.ok{background:color-mix(in srgb,var(--green) 14%,var(--solid));border:1px solid var(--green)}",
    ".hw-fit.no{background:color-mix(in srgb,var(--red) 12%,var(--solid));border:1px solid var(--red)}",
    "#pw-r{white-space:pre-wrap}",
    "#co-bars .bar-row{grid-template-columns:130px 1fr 48px}",
    ".io-box{padding:12px 14px;border-radius:10px;background:var(--solid);border:1px solid var(--border);font:500 13px/1.6 var(--font-mono);white-space:pre-wrap;color:var(--text-2)}"
  ]);

  OG.onReady(function () { request(); stateless(); cost(); stream(); prompt(); fewshot(); hw(); hf(); });

  /* ======================================================================
     Request builder
     ====================================================================== */
  function request() {
    var root = MK.mount("demo-request",
      `<p class="demo-desc">Fill in the request on the left. On the right, see the same call as raw HTTP JSON, Python SDK, Java SDK and cURL, plus an example of the response you'd get back.</p>
      <div class="rq-grid"><div class="demo-controls" style="margin-top:0">
        <label class="ctrl"><span class="lbl">model</span><select id="rq-m"><option>claude-opus-5-5</option><option>claude-sonnet-5-5</option><option>claude-haiku-5-5</option></select></label>
        <label class="ctrl"><span class="lbl">system prompt</span><textarea id="rq-s" rows="2">You are a concise assistant for Java developers.</textarea></label>
        <label class="ctrl"><span class="lbl">user message</span><textarea id="rq-u" rows="2">What is the difference between a HashMap and a ConcurrentHashMap?</textarea></label>
        ${MK.slider("rq-t", "max_tokens", 1000, 64000, 1000, 16000)}
        <div class="chips"><button class="chip" id="rq-st" type="button">stream</button></div>
      </div>
      <div><div class="chips" id="rq-v"></div><div id="rq-code" style="margin-top:10px"></div></div></div>`);
    if (!root) return;
    var S = { view: "python", stream: false }, box = null;
    function esc(s) { return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"'); }
    function render() {
      var m = root.querySelector("#rq-m").value, s = root.querySelector("#rq-s").value, u = root.querySelector("#rq-u").value, t = +root.querySelector("#rq-t").value, src, lang;
      var body = { model: m, max_tokens: t, system: s, messages: [{ role: "user", content: u }] }; if (S.stream) body.stream = true;
      if (S.view === "json") { lang = "json"; src = "POST https://api.anthropic.com/v1/messages\nx-api-key: $ANTHROPIC_API_KEY\nanthropic-version: 2023-06-01\ncontent-type: application/json\n\n" + JSON.stringify(body, null, 2); }
      else if (S.view === "python") { lang = "python"; src = S.stream ?
        'import anthropic\n\nclient = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY\n\nwith client.messages.stream(\n    model="' + m + '",\n    max_tokens=' + t + ',\n    system="' + esc(s) + '",\n    messages=[{"role": "user", "content": "' + esc(u) + '"}],\n) as stream:\n    for text in stream.text_stream:\n        print(text, end="", flush=True)' :
        'import anthropic\n\nclient = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY\n\nresponse = client.messages.create(\n    model="' + m + '",\n    max_tokens=' + t + ',\n    system="' + esc(s) + '",\n    messages=[{"role": "user", "content": "' + esc(u) + '"}],\n)\nfor block in response.content:\n    if block.type == "text":\n        print(block.text)\nprint(response.stop_reason, response.usage)'; }
      else if (S.view === "java") { lang = "java"; src = 'import com.anthropic.client.AnthropicClient;\nimport com.anthropic.client.okhttp.AnthropicOkHttpClient;\nimport com.anthropic.models.messages.Message;\nimport com.anthropic.models.messages.MessageCreateParams;\n\nAnthropicClient client = AnthropicOkHttpClient.fromEnv(); // reads ANTHROPIC_API_KEY\n\nMessageCreateParams params = MessageCreateParams.builder()\n    .model("' + m + '")\n    .maxTokens(' + t + 'L)\n    .system("' + esc(s) + '")\n    .addUserMessage("' + esc(u) + '")\n    .build();\n\nMessage response = client.messages().create(params);\nresponse.content().stream()\n    .flatMap(block -> block.text().stream())\n    .forEach(text -> System.out.println(text.text()));' + (S.stream ? "\n// (streaming in Java: see the SDK docs; Spring AI's ChatClient.stream() in Phase 9)" : ""); }
      else if (S.view === "curl") { lang = "bash"; src = "curl https://api.anthropic.com/v1/messages \\\n  -H \"x-api-key: $ANTHROPIC_API_KEY\" \\\n  -H \"anthropic-version: 2023-06-01\" \\\n  -H \"content-type: application/json\" \\\n  -d '" + JSON.stringify(body).replace(/'/g, "'\\''") + "'"; }
      else { lang = "json"; var it = Math.ceil((s.length + u.length) / 4) + 8, ot = 120; src = S.stream ? "event: message_start\ndata: {\"type\":\"message_start\",\"message\":{\"id\":\"msg_01...\",\"model\":\"" + m + "\",...}}\n\nevent: content_block_delta\ndata: {\"type\":\"content_block_delta\",\"index\":0,\"delta\":{\"type\":\"text_delta\",\"text\":\"Both implement\"}}\n\nevent: content_block_delta\ndata: {\"type\":\"content_block_delta\",\"index\":0,\"delta\":{\"type\":\"text_delta\",\"text\":\" Map, but...\"}}\n\n...\n\nevent: message_delta\ndata: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"end_turn\"},\"usage\":{\"output_tokens\":" + ot + "}}\n\nevent: message_stop" :
        JSON.stringify({ id: "msg_01XyZ...", type: "message", role: "assistant", model: m, content: [{ type: "text", text: "Both implement Map, but HashMap is not thread-safe, while ConcurrentHashMap allows safe concurrent reads and writes using fine-grained locking/CAS..." }], stop_reason: "end_turn", usage: { input_tokens: it, output_tokens: ot } }, null, 2) + "\n\n// (illustrative; current models may also return 'thinking' blocks in content)"; }
      if (!box || box.lang !== lang) { box = MK.codeBox(S.view, lang); box.lang = lang; var c = root.querySelector("#rq-code"); c.innerHTML = ""; c.appendChild(box.el); }
      box.el.querySelector(".code-head span:nth-child(2)").textContent = { json: "HTTP request", python: "call.py", java: "Call.java", curl: "terminal", resp: "response" }[S.view];
      box.set(src);
    }
    MK.chips(root.querySelector("#rq-v"), [{ label: "Python", value: "python" }, { label: "Java", value: "java" }, { label: "raw JSON", value: "json" }, { label: "cURL", value: "curl" }, { label: "← response", value: "resp" }], "python", function (v) { S.view = v; render(); });
    MK.toggle(root.querySelector("#rq-st"), false, function (on) { S.stream = on; render(); });
    MK.bind(root, "rq-t", null, render);
    ["#rq-m", "#rq-s", "#rq-u"].forEach(function (id) { root.querySelector(id).addEventListener("input", render); });
    render();
  }

  /* ======================================================================
     Stateless conversation growth
     ====================================================================== */
  function stateless() {
    var root = MK.mount("demo-stateless",
      `<p class="demo-desc">Each bar is one API call in a chat. Because you resend the whole history, <b>input tokens per call grow with every turn</b> and the total grows roughly <em>quadratically</em>. Try the two common fixes: a <b>sliding window</b> (keep only the last N turns) or a <b>running summary</b> (replace old turns with a compact summary).</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="sl-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("sl-n", "turns", 2, 60, 1, 30)}${MK.slider("sl-sys", "system prompt tokens", 100, 5000, 100, 1500)}${MK.slider("sl-msg", "tokens per user+assistant turn", 100, 2000, 50, 600)}
        <div class="chips" id="sl-mode"></div>
        <div class="readout" style="margin-top:0"><div><span>last call input</span><b id="sl-last" class="hl"></b></div><div><span>total input tokens</span><b id="sl-tot"></b></div></div></div></div>`);
    if (!root) return;
    var S = { n: 30, sys: 1500, msg: 600, mode: "full" };
    function calls() { var out = []; for (var t = 1; t <= S.n; t++) { var hist = t - 1; if (S.mode === "window") hist = Math.min(hist, 6); var x = S.sys + hist * S.msg + S.msg / 2; if (S.mode === "summary") x = S.sys + Math.min(hist, 4) * S.msg + (hist > 4 ? 400 : 0) + S.msg / 2; out.push(x); } return out; }
    var api = OG.canvas(root.querySelector("#sl-cv"), function (ctx, w, h) {
      var pal = OG.palette(), C = calls(), full = []; for (var t = 1; t <= S.n; t++) full.push(S.sys + (t - 1) * S.msg + S.msg / 2);
      var mx = Math.max.apply(null, full), bw = (w - 20) / S.n;
      full.forEach(function (v, i) { ctx.fillStyle = pal.grid; ctx.fillRect(10 + i * bw + 1, h - 20 - (h - 40) * v / mx, bw - 2, (h - 40) * v / mx); });
      C.forEach(function (v, i) { ctx.fillStyle = pal.phaseA(.85); ctx.fillRect(10 + i * bw + 1, h - 20 - (h - 40) * v / mx, bw - 2, (h - 40) * v / mx); });
      MK.text(ctx, "input tokens per call (grey = full history)", 12, 12, pal.text2, pal, "left", 600, 11); MK.text(ctx, "turn →", w - 8, h - 8, pal.muted, pal, "right", 500, 10.5);
    }, { height: 280 });
    function upd() { var C = calls(); root.querySelector("#sl-last").textContent = C[C.length - 1].toLocaleString(); root.querySelector("#sl-tot").textContent = C.reduce(function (a, b) { return a + b; }, 0).toLocaleString(); api.redraw(); }
    MK.bind(root, "sl-n", null, function (v) { S.n = v; upd(); }); MK.bind(root, "sl-sys", null, function (v) { S.sys = v; upd(); }); MK.bind(root, "sl-msg", null, function (v) { S.msg = v; upd(); });
    MK.chips(root.querySelector("#sl-mode"), [{ label: "full history", value: "full" }, { label: "sliding window (6)", value: "window" }, { label: "running summary", value: "summary" }], "full", function (v) { S.mode = v; upd(); });
    upd();
  }

  /* ======================================================================
     Cost calculator
     ====================================================================== */
  function cost() {
    var PRE = { "Opus 5.5": [4, 20, 0.05], "Sonnet 5.5": [2, 10, 0.05], "Haiku 5.5": [0.1, 0.5, 0.1], "custom": null };
    var root = MK.mount("demo-cost",
      `<p class="demo-desc">Estimate a monthly bill. The model presets use Anthropic's list prices as of late 2026 (USD per million tokens) for illustration. Always check the provider's pricing page; you can also edit the prices directly. Cache-write surcharges and other details are ignored here.</p>
      <div class="chips" id="co-pre"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-controls" style="margin-top:0">
        <div class="grid-2" style="margin:0"><label class="ctrl"><span class="lbl">$ / 1M input</span><input type="number" id="co-pi" step="0.05" value="4"></label><label class="ctrl"><span class="lbl">$ / 1M output</span><input type="number" id="co-po" step="0.05" value="20"></label></div>
        ${MK.slider("co-r", "requests per day", 100, 1000000, 100, 20000, function (v) { return v.toLocaleString(); })}
        ${MK.slider("co-i", "input tokens per request", 100, 50000, 100, 3000, function (v) { return v.toLocaleString(); })}
        ${MK.slider("co-o", "output tokens per request", 20, 8000, 20, 400, function (v) { return v.toLocaleString(); })}
        ${MK.slider("co-c", "share of input served from cache", 0, 0.95, 0.05, 0, function (v) { return Math.round(v * 100) + "%"; })}
        <div class="chips"><button class="chip" id="co-b" type="button">use batch API (~50% off)</button></div></div>
      <div><div class="readout" style="margin-top:0"><div><span>per request</span><b id="co-req"></b></div><div><span>per day</span><b id="co-day"></b></div><div><span>per month (30 d)</span><b id="co-mo" class="hl"></b></div></div>
        <span class="lbl" style="margin-top:14px">Where the money goes</span><div class="bars" id="co-bars"></div><div class="note-line" id="co-note"></div></div></div>`);
    if (!root) return;
    var S = { cr: 0.05, batch: false };
    function money(v) { return v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1000 ? "$" + Math.round(v).toLocaleString() : v >= 1 ? "$" + v.toFixed(2) : "$" + v.toFixed(4); }
    function upd() {
      var pi = +root.querySelector("#co-pi").value || 0, po = +root.querySelector("#co-po").value || 0, r = +root.querySelector("#co-r").value, i = +root.querySelector("#co-i").value, o = +root.querySelector("#co-o").value, c = +root.querySelector("#co-c").value, b = S.batch ? 0.5 : 1;
      var cin = i * (1 - c) * pi / 1e6 * b, ccache = i * c * pi * S.cr / 1e6 * b, cout = o * po / 1e6 * b, req = cin + ccache + cout;
      root.querySelector("#co-req").textContent = money(req); root.querySelector("#co-day").textContent = money(req * r); root.querySelector("#co-mo").textContent = money(req * r * 30);
      var parts = [["input (uncached)", cin], ["input (cached)", ccache], ["output", cout]], mx = Math.max(cin, ccache, cout) || 1;
      root.querySelector("#co-bars").innerHTML = parts.map(function (p) { return '<div class="bar-row"><span class="name">' + p[0] + '</span><div class="bar-track"><div class="bar-fill" style="width:' + p[1] / mx * 100 + '%"></div></div><span class="val">' + Math.round(p[1] / req * 100) + "%</span></div>"; }).join("");
      root.querySelector("#co-note").innerHTML = cout > cin + ccache ? "Output dominates: ask for shorter answers or structured fields instead of prose." : c < 0.3 && i > 2000 ? "Input dominates: if requests share a long prefix (system prompt, documents), prompt caching could cut this significantly." : "A balanced profile. Compare a smaller model on your eval set to see whether quality holds.";
    }
    MK.chips(root.querySelector("#co-pre"), Object.keys(PRE).map(function (k) { return { label: k, value: k }; }), "Opus 5.5", function (v) { if (PRE[v]) { root.querySelector("#co-pi").value = PRE[v][0]; root.querySelector("#co-po").value = PRE[v][1]; S.cr = PRE[v][2]; } upd(); });
    ["co-r", "co-i", "co-o"].forEach(function (id) { MK.bind(root, id, function (v) { return v.toLocaleString(); }, upd); });
    MK.bind(root, "co-c", function (v) { return Math.round(v * 100) + "%"; }, upd);
    MK.toggle(root.querySelector("#co-b"), false, function (on) { S.batch = on; upd(); });
    ["#co-pi", "#co-po"].forEach(function (id) { root.querySelector(id).addEventListener("input", upd); });
    upd();
  }

  /* ======================================================================
     Streaming vs blocking
     ====================================================================== */
  function stream() {
    var TXT = "A HashMap is not thread-safe: concurrent writes can corrupt its internal structure. ConcurrentHashMap allows many threads to read and update safely by using fine-grained locking and compare-and-swap operations, so reads never block. Use HashMap for single-threaded code, and ConcurrentHashMap when several threads share the map, for example a cache inside a Spring singleton bean.";
    var root = MK.mount("demo-stream",
      `<p class="demo-desc">The same 80-word answer delivered two ways. Press <b>Send</b> and compare when the user first sees something.</p>
      <div class="mk-row"><button class="btn primary" id="sm-go" type="button">▶ Send request</button><div style="flex:1;min-width:220px">${MK.slider("sm-v", "generation speed (tokens/s)", 10, 120, 5, 40)}</div></div>
      <div class="grid-2" style="margin:12px 0 0"><div><span class="lbl">Blocking (wait for the whole answer)</span><div class="stream-box" id="sm-a"></div></div><div><span class="lbl">Streaming (SSE)</span><div class="stream-box" id="sm-b"></div></div></div>
      <div class="readout"><div><span>blocking: first text at</span><b id="sm-ta"></b></div><div><span>streaming: first text at</span><b id="sm-tb" class="hl"></b></div><div><span>total time (both)</span><b id="sm-tt"></b></div></div>`);
    if (!root) return;
    var words = TXT.split(" "), raf;
    function go() {
      cancelAnimationFrame(raf);
      var tps = +root.querySelector("#sm-v").value, ttft = 0.45, ntok = Math.round(words.length * 1.3), total = ttft + ntok / tps, t0 = performance.now();
      var A = root.querySelector("#sm-a"), B = root.querySelector("#sm-b");
      root.querySelector("#sm-ta").textContent = total.toFixed(1) + " s"; root.querySelector("#sm-tb").textContent = ttft.toFixed(2) + " s"; root.querySelector("#sm-tt").textContent = total.toFixed(1) + " s";
      (function tick(now) {
        var t = (now - t0) / 1000;
        A.innerHTML = t < total ? '<span class="spinner"><i></i>waiting… ' + t.toFixed(1) + "s</span>" : TXT;
        if (t < ttft) B.innerHTML = '<span class="spinner"><i></i>connecting…</span>';
        else { var k = Math.min(words.length, Math.floor((t - ttft) * tps / 1.3)); B.innerHTML = words.slice(0, k).join(" ") + (k < words.length ? ' <span class="cur"></span>' : ""); }
        if (t < total + 0.1) raf = requestAnimationFrame(tick);
      })(t0);
    }
    root.querySelector("#sm-go").addEventListener("click", go);
    MK.bind(root, "sm-v", null, function () {});
    root.querySelector("#sm-a").innerHTML = '<span class="muted">Press Send</span>'; root.querySelector("#sm-b").innerHTML = '<span class="muted">Press Send</span>';
  }

  /* ======================================================================
     Prompt workbench
     ====================================================================== */
  function prompt() {
    var DOC = "INCIDENT #4812 (2026-11-03). 14:02–14:47 UTC: checkout-service returned HTTP 503 for ~38% of requests in EU-West. Cause: a Kafka consumer group rebalance storm after a config push set session.timeout.ms too low; payment events backed up. Mitigation: rolled back config at 14:41. ~2,300 orders delayed, none lost. Follow-ups: add config validation in Jenkins pipeline; Datadog alert on consumer lag.";
    var PARTS = [
      ["role", "role / system prompt", "You are an SRE communications lead writing for company executives."],
      ["context", "audience + why", "The summary goes to the executive team, who need to understand customer impact and next steps, not technical internals."],
      ["delim", "delimit the data", null],
      ["format", "output format", "Format: exactly 3 bullet points: (1) customer impact, (2) cause in one plain-English sentence, (3) follow-up actions."],
      ["length", "length + reason", "Keep it under 70 words, because it will be read on phones between meetings."],
      ["ground", "grounding / I don't know", "Use only facts stated in the incident report. Do not estimate costs or add numbers that aren't in it; if something is unknown, say so."]
    ];
    var root = MK.mount("demo-prompt",
      `<p class="demo-desc">Task: summarize an incident report for executives. Start from the naive prompt <code>"Summarize this."</code> and switch on each technique. The assembled prompt and a typical model response update. <i class="muted">(Responses are scripted to show typical effects.)</i></p>
      <div class="chips" id="pw-t"></div>
      <div class="grid-2" style="margin:12px 0 0"><div><span class="lbl">Assembled prompt</span><div class="prompt-out" id="pw-p"></div></div>
      <div><span class="lbl">Typical response</span><div class="stream-box" id="pw-r" style="min-height:200px"></div>
        <span class="lbl" style="margin-top:12px">Fitness for purpose</span><div class="meter"><i id="pw-m"></i></div><div class="note-line" id="pw-n"></div></div></div>`);
    if (!root) return;
    var on = {};
    var chips = root.querySelector("#pw-t");
    PARTS.forEach(function (p) { var b = OG.el("button", { class: "chip", type: "button" }, "+ " + p[1]); MK.toggle(b, false, function (v) { on[p[0]] = v; render(); }); chips.appendChild(b); });
    function render() {
      var pr = "";
      if (on.role) pr += '<span class="add">[system] ' + PARTS[0][2] + "</span>\n\n";
      if (on.context) pr += '<span class="add">' + PARTS[1][2] + "</span>\n\n";
      pr += "Summarize this" + (on.delim ? ' <span class="add">incident report:\n&lt;incident_report&gt;\n' + OG.esc(DOC) + "\n&lt;/incident_report&gt;</span>" : ".\n\n" + OG.esc(DOC));
      ["format", "length", "ground"].forEach(function (k, i) { if (on[k]) pr += '\n\n<span class="add">' + PARTS[3 + i][2] + "</span>"; });
      root.querySelector("#pw-p").innerHTML = pr;
      var resp, issues = [];
      if (on.format) resp = "• Customer impact: " + (on.context ? "For 45 minutes, about 38% of EU-West checkouts failed; ~2,300 orders were delayed, but none were lost." : "HTTP 503 errors on 38% of checkout-service requests; Kafka consumer lag spiked.") + "\n• Cause: " + (on.context ? "a faulty configuration change made our order-processing system repeatedly reshuffle its work." : "consumer group rebalance storm from session.timeout.ms set too low.") + "\n• Next steps: " + (on.context ? "automatic config checks before deployment and an earlier-warning alert." : "config validation in Jenkins; Datadog consumer-lag alert.") + (on.ground ? "" : (on.context ? "\n  Estimated revenue impact: roughly $180,000." : ""));
      else resp = "On November 3rd, 2026, the checkout-service experienced an incident lasting approximately 45 minutes, during which roughly 38% of requests in the EU-West region returned HTTP 503 errors. The root cause was identified as a Kafka consumer group rebalance storm triggered by a configuration push that set session.timeout.ms too low, which caused payment events to back up. " + (on.ground ? "" : "The incident likely cost the company around $180,000 in lost revenue and affected customer trust significantly. ") + "The team mitigated the issue by rolling back the configuration at 14:41 UTC. Approximately 2,300 orders were delayed but none were lost. Going forward, the team plans to add configuration validation to the Jenkins pipeline and create a Datadog alert for consumer lag.";
      if (!on.format) issues.push("unstructured wall of text"); if (!on.context) issues.push("too technical for executives"); if (!on.ground && (!on.format || on.context)) issues.push("<b class='bad'>invented a revenue figure</b> (hallucination)"); if (!on.length && !on.format) issues.push("too long for mobile");
      if (!on.delim) issues.push("instructions and data mixed (weaker against injection)");
      root.querySelector("#pw-r").textContent = resp;
      var score = Object.keys(on).filter(function (k) { return on[k]; }).length / PARTS.length;
      root.querySelector("#pw-m").style.width = (12 + score * 88) + "%";
      root.querySelector("#pw-n").innerHTML = issues.length ? "Issues: " + issues.join(" · ") : '<span class="ok"><b>✓ Fit for purpose:</b></span> structured, audience-appropriate, grounded, concise.';
    }
    render();
  }

  /* ======================================================================
     Zero-shot vs few-shot
     ====================================================================== */
  function fewshot() {
    var CASES = [["Great, my order is late AGAIN. Just perfect.", "negative", "positive", "negative"], ["The app works fine, I guess.", "neutral", "positive", "neutral"], ["Support fixed my issue in 5 minutes, impressive!", "positive", "positive", "positive"], ["Not bad at all, actually better than expected.", "positive", "negative", "positive"], ["I want to cancel my subscription.", "negative", "neutral", "negative"], ["Delivery was on time.", "neutral", "positive", "neutral"]];
    var EX = 'Message: "Oh wonderful, another password reset email that never arrives."\nLabel: negative\n\nMessage: "It does what it says. Nothing special."\nLabel: neutral\n\nMessage: "Not too shabby, the new dashboard is really handy."\nLabel: positive\n\nMessage: "Please close my account."\nLabel: negative';
    var root = MK.mount("demo-fewshot",
      `<p class="demo-desc">Classify customer messages as <b>positive / neutral / negative</b>. Sarcasm, double negatives and implicit intent trip up a bare instruction. A few well-chosen examples encode <em>your</em> definitions and edge cases. <i class="muted">(Predictions are illustrative of typical behavior, not a live model.)</i></p>
      <div class="chips" id="fs-m"></div>
      <div class="grid-2" style="margin:12px 0 0"><div><span class="lbl">Prompt</span><div class="prompt-out" id="fs-p"></div></div>
      <div><span class="lbl">Results</span><div class="table-wrap" style="margin:0"><table class="fs-table" id="fs-t"></table></div><div class="readout"><div><span>accuracy</span><b id="fs-a" class="hl"></b></div></div></div></div>`);
    if (!root) return;
    var mode = "zero";
    function render() {
      root.querySelector("#fs-p").innerHTML = "Classify the customer message as positive, neutral or negative. Reply with one word." + (mode === "few" ? '\n\n<span class="add">' + OG.esc(EX) + "</span>" : "") + '\n\nMessage: "{message}"\nLabel:';
      var ok = 0;
      root.querySelector("#fs-t").innerHTML = "<thead><tr><th>message</th><th>truth</th><th>prediction</th></tr></thead><tbody>" + CASES.map(function (c) { var p = mode === "zero" ? c[2] : c[3], good = p === c[1]; if (good) ok++; return "<tr><td>" + OG.esc(c[0]) + "</td><td>" + c[1] + '</td><td class="' + (good ? "ok" : "bad") + '">' + p + (good ? " ✓" : " ✗") + "</td></tr>"; }).join("") + "</tbody>";
      root.querySelector("#fs-a").textContent = ok + " / " + CASES.length;
    }
    MK.chips(root.querySelector("#fs-m"), [{ label: "zero-shot", value: "zero" }, { label: "few-shot (4 examples)", value: "few" }], "zero", function (v) { mode = v; render(); });
    render();
  }

  /* ======================================================================
     Hardware fit
     ====================================================================== */
  function hw() {
    var HW = [["Laptop, 16 GB RAM (CPU)", 12, 80], ["Apple silicon, 36 GB unified", 28, 300], ["Gaming GPU, 24 GB VRAM", 22, 900], ["Datacenter GPU, 80 GB", 76, 3000], ["8 × datacenter GPUs, 640 GB", 600, 20000]];
    var root = MK.mount("demo-hw",
      `<p class="demo-desc">Pick a model size, a quantization level and your hardware. Memory ≈ parameters × bytes per weight + ~20% overhead (KV cache, runtime). Speed uses the rule of thumb <b>tokens/s ≲ memory bandwidth ÷ model size</b> (generation reads every weight once per token). <i class="muted">(Rough, illustrative estimates; real numbers vary with software and settings.)</i></p>
      <div class="chips" id="hw-h"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-controls" style="margin-top:0">${MK.slider("hw-p", "model parameters", 0, 2.6, 0.01, 0.9, function (v) { var n = Math.pow(10, v); return n.toFixed(n < 10 ? 1 : 0) + "B"; })}<div class="chips" id="hw-q"></div></div>
      <div><div class="hw-fit" id="hw-fit"></div><div class="readout"><div><span>memory needed</span><b id="hw-mem" class="hl"></b></div><div><span>available</span><b id="hw-av"></b></div><div><span>est. tokens/s</span><b id="hw-tps"></b></div></div></div></div>`);
    if (!root) return;
    var S = { h: 1, p: Math.pow(10, 0.9), b: 4 };
    function upd() {
      var H = HW[S.h], mem = S.p * S.b / 8 * 1.2, fits = mem <= H[1], tps = H[2] / (S.p * S.b / 8) * 0.6;
      root.querySelector("#hw-mem").textContent = mem.toFixed(1) + " GB"; root.querySelector("#hw-av").textContent = H[1] + " GB";
      root.querySelector("#hw-tps").textContent = fits ? (tps > 300 ? "300+" : tps.toFixed(0)) : "–";
      var el = root.querySelector("#hw-fit"); el.className = "hw-fit " + (fits ? "ok" : "no");
      el.innerHTML = fits ? "✓ Fits. " + (tps >= 20 ? "Comfortably interactive (faster than reading speed)." : tps >= 6 ? "Usable, a bit slow for chat." : "Runs, but slowly. Better for batch jobs.") : "✗ Doesn't fit. Try a smaller model, more aggressive quantization, or bigger hardware.";
    }
    MK.chips(root.querySelector("#hw-h"), HW.map(function (h, i) { return { label: h[0], value: i }; }), 1, function (v) { S.h = v; upd(); });
    MK.chips(root.querySelector("#hw-q"), [{ label: "16-bit", value: 16 }, { label: "8-bit", value: 8 }, { label: "4-bit", value: 4 }], 4, function (v) { S.b = v; upd(); });
    MK.bind(root, "hw-p", function (v) { var n = Math.pow(10, v); return n.toFixed(n < 10 ? 1 : 0) + "B"; }, function (v) { S.p = Math.pow(10, v); upd(); });
    upd();
  }

  /* ======================================================================
     Hugging Face pipeline explorer
     ====================================================================== */
  function hf() {
    var T = {
      "sentiment": ['from transformers import pipeline\n\nclf = pipeline("sentiment-analysis")\nprint(clf("The new release fixed every bug I reported!"))', "[{'label': 'POSITIVE', 'score': 0.9998}]"],
      "NER": ['from transformers import pipeline\n\nner = pipeline("ner", aggregation_strategy="simple")\nprint(ner("Frodo left the Shire with Gandalf in Hobbiton."))', "[{'entity_group': 'PER', 'word': 'Frodo', ...},\n {'entity_group': 'LOC', 'word': 'Shire', ...},\n {'entity_group': 'PER', 'word': 'Gandalf', ...},\n {'entity_group': 'LOC', 'word': 'Hobbiton', ...}]"],
      "zero-shot": ['from transformers import pipeline\n\nzs = pipeline("zero-shot-classification")\nprint(zs("My invoice shows a double charge",\n         candidate_labels=["billing", "bug", "feature request"]))', "{'labels': ['billing', 'bug', 'feature request'],\n 'scores': [0.94, 0.04, 0.02], ...}"],
      "summarization": ['from transformers import pipeline\n\nsum_ = pipeline("summarization")\nprint(sum_(long_article, max_length=60, min_length=20))', "[{'summary_text': 'A short abstractive summary of the article...'}]"],
      "translation": ['from transformers import pipeline\n\ntr = pipeline("translation_en_to_fr")\nprint(tr("The ring must be destroyed."))', "[{'translation_text': \"L'anneau doit être détruit.\"}]"],
      "embeddings": ['from sentence_transformers import SentenceTransformer\n\nmodel = SentenceTransformer("all-MiniLM-L6-v2")\nvecs = model.encode(["How do I reset my password?",\n                     "I forgot my login credentials"])\nprint(vecs.shape)                       # (2, 384)\nprint(model.similarity(vecs[0], vecs[1]))  # high cosine similarity', "(2, 384)\ntensor([[0.7...]])   # semantically similar despite different words"],
      "text generation": ['from transformers import pipeline\n\ngen = pipeline("text-generation", model="Qwen/Qwen2.5-0.5B-Instruct")\nmsgs = [{"role": "user", "content": "Name three uses of Kafka."}]\nprint(gen(msgs, max_new_tokens=60)[0]["generated_text"][-1])', "{'role': 'assistant', 'content': '1. Event streaming between microservices ...'}"]
    };
    var root = MK.mount("demo-hf",
      `<p class="demo-desc">Pick a task to see the minimal code and a typical output. Without a <code>model=</code> argument, <code>pipeline()</code> downloads a sensible default model for the task (pin a specific model in production). <i class="muted">(Outputs are representative.)</i></p>
      <div class="chips" id="hf-t"></div><div id="hf-c" style="margin-top:12px"></div><span class="lbl" style="margin-top:10px">output</span><div class="io-box" id="hf-o"></div>`);
    if (!root) return;
    var box = MK.codeBox("pipeline.py", "python"); root.querySelector("#hf-c").appendChild(box.el);
    function show(k) { box.set(T[k][0]); root.querySelector("#hf-o").textContent = T[k][1]; }
    MK.chips(root.querySelector("#hf-t"), Object.keys(T).map(function (k) { return { label: k, value: k }; }), "sentiment", show);
    show("sentiment");
  }
})();
