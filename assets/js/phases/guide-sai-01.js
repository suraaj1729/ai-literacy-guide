/* ==========================================================================
   Spring AI in Depth · Chapter 1 · ChatClient and the Model Layer — demos
   Every request body below was captured from Spring AI 2.1.1 talking to a
   scripted Messages API on localhost. The template rules were observed by
   running StTemplateRenderer on about 300 templates
   (277 of 289 agree exactly; the rest are labelled "not covered").
   ========================================================================== */
(function () {
  "use strict";

  /* ======================================================================
     StringTemplate rules, as observed with Spring AI's StTemplateRenderer
     (default settings: validation THROW). Returns
       { ok: text, logs: [] } | { err: "Exception: message", logs: [] } | { unknown: reason }
     ====================================================================== */
  var KW_INVALID = { "if": 1, "else": 1, "elseif": 1, "endif": 1, "super": 1 };
  var KW_FUNC = { first: 1, last: 1, rest: 1, trunc: 1, strip: 1, trim: 1, strlen: 1, reverse: 1, length: 1 };
  var KW_LIT = { "true": 1, "false": 1 };
  var INVALID_MSG = "IllegalArgumentException: The template string is not valid.";
  function missingMsg(names) { return "IllegalStateException: Not all variables were replaced in the template. Missing variable names are: [" + names.join(", ") + "]."; }

  function utf8Bytes(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.codePointAt(i); if (c > 0xffff) i++;
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out.map(function (b) { return b > 127 ? b - 256 : b; }).join("");   // Java bytes are signed
  }

  function stRender(tpl, params, S, E) {
    var parts = [], text = "", i = 0, n = tpl.length, invalid = false, unknown = null;
    while (i < n) {
      var c = tpl[i];
      if (c === "\\") {
        var nx = tpl[i + 1];
        if (nx === S || nx === "}" || nx === "\\") { text += nx; i += 2; continue; }
        text += c; i++; continue;
      }
      var sub = S === "{" ? /^\{[ \t\r\n]*"[^"]*"[ \t\r\n]*:[ \t\r\n]*\{/.exec(tpl.slice(i)) : null;
      if (sub) {
        // {"key": {BODY}}: StringTemplate reads a string applied to an anonymous sub-template and renders BODY
        var b0 = i + sub[0].length, k2 = b0;
        while (k2 < n && tpl[k2] !== "}") {
          if (tpl[k2] === "\\") k2 += 2;
          else if (tpl[k2] === "{") { var jj = tpl.indexOf("}", k2 + 1); if (jj < 0) { k2 = n; break; } k2 = jj + 1; }
          else k2++;
        }
        var k3 = k2 + 1; while (k3 < n && /[ \t\r\n]/.test(tpl[k3])) k3++;
        if (k2 >= n || tpl[k3] !== "}") { invalid = true; break; }
        parts.push(text); text = "";
        parts.push({ kind: "sub", res: stRender(tpl.slice(b0, k2), params, S, E) });
        i = k3 + 1; continue;
      }
      if (c === S) {
        var j = tpl.indexOf(E, i + 1);
        var expr = j < 0 ? tpl.slice(i + 1) : tpl.slice(i + 1, j);
        var t = expr.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, "");
        if (/^"[^"]*"\s*:\s*[^{\s]/.test(t) || (/^"[^"]*"\s*:/.test(t) && expr.indexOf(S) < 0)) { invalid = true; break; }   // JSON such as {"a": 1}
        if (j < 0) { invalid = true; break; }                              // unclosed
        if (expr.indexOf(S) >= 0) { unknown = unknown || "a delimiter inside an expression (" + S + S + ")"; }
        else if (expr.indexOf("\\") >= 0) { unknown = unknown || "a backslash inside an expression"; }
        parts.push(text); text = "";
        parts.push({ expr: t, raw: expr });
        i = j + 1; continue;
      }
      text += c; i++;
    }
    if (invalid) return { err: INVALID_MSG, logs: ["ERROR  StringTemplate could not parse the template"] };
    parts.push(text);

    var missing = {}, logs = [], kwInvalid = false;
    for (var k = 0; k < parts.length; k++) {
      var p = parts[k];
      if (typeof p === "string" || p.kind) continue;
      var e = p.expr, m;
      if (e === "") { invalid = true; }
      else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(e)) {
        if (KW_INVALID[e]) { if (e === "if" || e === "super") invalid = true; else kwInvalid = true; }
        else if (KW_LIT[e]) { p.kind = "lit"; p.val = e; }
        else if (KW_FUNC[e]) { p.kind = "lit"; p.val = ""; logs.push("ERROR  attribute " + e + " isn't defined"); }
        else { p.kind = "var"; p.name = e; }
      }
      else if (/^(if|elseif)[ \t]*\(/.test(e)) unknown = unknown || "a conditional (" + S + e + E + ")";
      else if (/^\/[A-Za-z_][A-Za-z0-9_]*$/.test(e)) invalid = true;        // a closing tag such as </ticket>
      else if ((m = /^([A-Za-z_][A-Za-z0-9_]*)\(\)$/.exec(e))) { p.kind = "lit"; p.val = ""; logs.push("ERROR  no such template: /" + m[1]); }
      else if ((m = /^([A-Za-z_][A-Za-z0-9_]*)((?:\.[A-Za-z_][A-Za-z0-9_]*)+)$/.exec(e))) {
        var props = m[2].slice(1).split(".");
        p.kind = "prop"; p.name = m[1]; p.prop = props[0];
        if (props.length > 1 && params.hasOwnProperty(m[1])) unknown = unknown || "a chain of properties (" + e + ")";
        if (p.prop === "CASE_INSENSITIVE_ORDER") unknown = unknown || "a static field of String";
      }
      else if (/^[A-Za-z0-9_-]+$/.test(e)) { p.kind = "raw"; p.name = e; }   // {1x}, {x-y}: Spring reports them as missing
      else if (/^[A-Za-z0-9_]+([ \t\r\n]+[A-Za-z0-9_]+)+$/.test(e)) invalid = true;   // {x y}
      else if (/^[A-Za-z_][A-Za-z0-9_]*:[A-Za-z_][A-Za-z0-9_]*$/.test(e)) invalid = true;   // {name:x}
      else if (/^\.|\.$/.test(e)) invalid = true;                          // {.name}, {name.}
      else unknown = unknown || "the expression " + S + e + E;
    }
    parts.forEach(function (p) {
      if (p.kind !== "sub") return;
      if (p.res.unknown) unknown = unknown || p.res.unknown;
      else if (p.res.err && /IllegalArgument/.test(p.res.err)) invalid = true;
      else if (p.res.err) p.res.err.replace(/\[(.*)\]/, function (_, l) { l.split(", ").forEach(function (x) { missing[x] = 1; }); });
    });
    if (invalid) return { err: INVALID_MSG, logs: ["ERROR  StringTemplate could not parse the template"] };
    if (unknown) return { unknown: unknown };
    if (kwInvalid) return { err: INVALID_MSG, logs: ["ERROR  StringTemplate could not parse the template"] };

    parts.forEach(function (p) {
      if (typeof p === "string" || p.kind === "sub") return;
      if ((p.kind === "var" || p.kind === "prop") && !params.hasOwnProperty(p.name)) missing[p.name] = 1;
      if (p.kind === "raw") missing[p.name] = 1;
    });
    var names = Object.keys(missing).sort();
    if (names.length) return { err: missingMsg(names), logs: [] };

    var out = parts.map(function (p) {
      if (typeof p === "string") return p;
      if (p.kind === "lit") return p.val;
      if (p.kind === "sub") { logs.push.apply(logs, p.res.logs); return p.res.ok; }
      var v = String(params[p.name]);
      if (p.kind === "var") return v;
      switch (p.prop) {
        case "empty": return String(v.length === 0);
        case "blank": return String(/^\s*$/.test(v));
        case "bytes": return /^[\x00-\x7f]*$/.test(v) ? utf8Bytes(v) : "(bytes in the JVM's default charset)";
        case "class": return "class java.lang.String";
        default: logs.push("WARN   no such property or can't access: java.lang.String." + p.prop); return "";
      }
    }).join("");
    return { ok: out, logs: logs };
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { stRender: stRender }; return; }

  /* ====================================================================== */
  MK.css([
    ".sa-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".sa-row .lbl{font-size:12.5px;color:var(--muted);min-width:7.5em}",
    ".sa-code{font-family:var(--font-mono);font-size:12.5px;line-height:1.5;padding:10px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word;margin:0;max-height:440px;overflow:auto}",
    ".sa-cap{font-size:12px;color:var(--muted);margin:10px 0 4px;letter-spacing:.02em}",
    ".sa-cap:first-child{margin-top:0}",
    ".sa-json .k{color:rgb(var(--phase-ink-rgb,var(--phase-rgb)))}",
    ".sa-json .new{background:rgba(var(--phase-rgb),.16);border-radius:3px}",
    ".sa-in{width:100%;box-sizing:border-box;font-family:var(--font-mono);font-size:13px;line-height:1.5;padding:9px 11px;border-radius:10px;border:1px solid var(--border);background:var(--bg-2);color:var(--text);resize:vertical}",
    ".sa-out{font-family:var(--font-mono);font-size:13px;padding:10px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word;min-height:2.6em}",
    ".sa-out.bad{border-color:var(--red);background:rgba(248,113,113,.10)}",
    ".sa-out.unk{border-style:dashed}",
    ".sa-log{font-family:var(--font-mono);font-size:12px;color:var(--muted);margin:6px 0 0;white-space:pre-wrap}",
    ".sa-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}"
  ]);

  OG.onReady(function () { inspectorLab(); templateLab(); });

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* ======================================================================
     Request Inspector
     ====================================================================== */
  var Q_PROMPT = "Classify this ticket: 'I was charged twice for March, please refund one invoice.'";
  var FORMAT = "\nYour response should be in JSON format.\nDo not include any explanations, only provide a RFC8259 compliant JSON response following this format without deviation.\nDo not include markdown code blocks in your response.\nRemove the ```json markdown from the output.\nHere is the JSON Schema instance your output must adhere to:\n```{\n  \"$schema\" : \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\" : \"object\",\n  \"properties\" : {\n    \"category\" : {\n      \"type\" : \"string\"\n    },\n    \"priority\" : {\n      \"type\" : \"integer\",\n      \"format\" : \"int32\"\n    },\n    \"tags\" : {\n      \"type\" : \"array\",\n      \"items\" : {\n        \"type\" : \"string\"\n      }\n    }\n  },\n  \"required\" : [ \"category\", \"priority\", \"tags\" ],\n  \"additionalProperties\" : false\n}```\n";
  var SCHEMA = { type: "object", properties: { category: { type: "string" }, priority: { type: "integer", format: "int32" }, tags: { type: "array", items: { type: "string" } } }, required: ["category", "priority", "tags"], additionalProperties: false };

  var CASES = {
    defaults: {
      label: "nothing configured",
      props: "spring.ai.anthropic.api-key=…   (nothing else)",
      java: 'ChatClient chat = builder.build();\nchat.prompt()\n    .user("Explain backpressure in one sentence.")\n    .call().content();',
      body: { max_tokens: 4096, messages: [{ content: "Explain backpressure in one sentence.", role: "user" }], model: "claude-haiku-4-5" },
      note: "The library defaults: claude-haiku-4-5 and 4,096 output tokens. Nothing else is sent: no temperature, no system prompt."
    },
    configured: {
      label: "model, system, template",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5\nspring.ai.anthropic.chat.options.max-tokens=1024",
      java: 'ChatClient chat = builder\n    .defaultSystem("You are a senior engineer explaining things to a Java team. Be concise.")\n    .build();\nchat.prompt()\n    .user(u -> u.text("Summarise how {system} handles backpressure in {n} bullet points.")\n                .param("system", "Kafka").param("n", 3))\n    .call().content();',
      body: { max_tokens: 1024, messages: [{ content: "Summarise how Kafka handles backpressure in 3 bullet points.", role: "user" }], model: "claude-opus-5-5", system: "You are a senior engineer explaining things to a Java team. Be concise." },
      note: "The system text becomes the top-level system field; the template was rendered before sending."
    },
    options: {
      label: "per-call options",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5\nspring.ai.anthropic.chat.options.max-tokens=1024",
      java: 'chat.prompt()\n    .user("How should I store the latest address per customer in Kafka?")\n    .options(AnthropicChatOptions.builder()\n        .maxTokens(300)\n        .effort(OutputConfig.Effort.LOW)\n        .stopSequences(List.of("###")))\n    .call().content();',
      body: { max_tokens: 300, messages: [{ content: "How should I store the latest address per customer in Kafka?", role: "user" }], model: "claude-opus-5-5", output_config: { effort: "low" }, stop_sequences: ["###"] },
      base: "configured",
      note: "The call's options were merged with the defaults: the model came from the properties, the rest from the call."
    },
    triage: {
      label: "triageClient bean",
      props: "(AiConfig: defaultOptions model claude-haiku-5-5, maxTokens 16)",
      java: '@Qualifier("triageClient") ChatClient triage;\n\ntriage.prompt().user("I was charged twice").call().content();',
      body: { max_tokens: 16, messages: [{ content: "I was charged twice", role: "user" }], model: "claude-haiku-5-5", system: "Classify support tickets. Answer with one word." },
      note: "A small model and a 16-token limit for a one-word answer."
    },
    analyst: {
      label: "analystClient bean",
      props: "(AiConfig: defaultOptions model claude-opus-5-5, maxTokens 4096, effort HIGH)",
      java: '@Qualifier("analystClient") ChatClient analyst;\n\nanalyst.prompt().user("Analyse this timeline: ...").call().content();',
      body: { max_tokens: 4096, messages: [{ content: "Analyse this timeline: ...", role: "user" }], model: "claude-opus-5-5", output_config: { effort: "high" }, system: "You are a senior SRE writing incident analyses." },
      note: "Same builder bean type, a different prototype instance, different defaults."
    },
    history: {
      label: "earlier turns",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5",
      java: 'chat.prompt()\n    .messages(List.of(new UserMessage("earlier q"),\n                      new AssistantMessage("earlier a")))\n    .user("now")\n    .call().content();',
      body: { max_tokens: 4096, messages: [{ content: "earlier q", role: "user" }, { content: "earlier a", role: "assistant" }, { content: "now", role: "user" }], model: "claude-opus-5-5" },
      note: "messages() puts earlier turns before the current user message. The model has no memory of its own: the history is re-sent, and paid for, on every call."
    },
    stream: {
      label: "stream()",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5",
      java: 'chat.prompt()\n    .user("Why do virtual threads matter for LLM calls? One sentence.")\n    .stream().content();          // Flux<String>',
      body: { max_tokens: 4096, messages: [{ content: "Why do virtual threads matter for LLM calls? One sentence.", role: "user" }], model: "claude-opus-5-5", stream: true },
      note: "One extra field; the response is a stream of server-sent events instead of one JSON document."
    },
    entity: {
      label: "entity(): prompt mode",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5",
      java: 'record Ticket(String category, int priority, List<String> tags) {}\n\nchat.prompt()\n    .user("' + Q_PROMPT.replace(/"/g, '\\"') + '")\n    .call().entity(Ticket.class);',
      body: { max_tokens: 4096, messages: [{ content: Q_PROMPT + FORMAT, role: "user" }], model: "claude-opus-5-5" },
      added: FORMAT,
      note: "BeanOutputConverter appended instructions and a JSON schema to your message (highlighted). Line endings are normalised; on Windows part of the text was sent with \\r\\n."
    },
    provider: {
      label: "entity(): provider mode",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5",
      java: 'chat.prompt()\n    .user("Classify this ticket: \'Checkout returns 503 for every customer since 09:10.\'")\n    .call().entity(Ticket.class, spec -> spec.useProviderStructuredOutput());',
      body: { max_tokens: 4096, messages: [{ content: "Classify this ticket: 'Checkout returns 503 for every customer since 09:10.'", role: "user" }], model: "claude-opus-5-5", output_config: { format: { schema: SCHEMA, type: "json_schema" } } },
      note: "The message is untouched; the schema travels in output_config.format and the API constrains the answer to it."
    },
    chatmodel: {
      label: "ChatModel directly",
      props: "spring.ai.anthropic.chat.options.model=claude-opus-5-5\nspring.ai.anthropic.chat.options.max-tokens=1024",
      java: 'AnthropicChatModel model = ctx.getBean(AnthropicChatModel.class);\nmodel.call(new Prompt("Say hi.")).getResult().getOutput().getText();',
      body: { max_tokens: 1024, messages: [{ content: "Say hi.", role: "user" }], model: "claude-opus-5-5" },
      note: "The same request a ChatClient would send, but no advisor chain ran: no memory, no tool loop, no logging advisors."
    }
  };
  var STD = { max_tokens: 1, messages: 1, model: 1 };

  function jsonHtml(obj, added) {
    var s = JSON.stringify(obj, null, 2), html = esc(s).replace(/^(\s*)"([a-z_]+)":/gm, '$1<span class="k">"$2"</span>:');
    if (added) {
      var enc = esc(JSON.stringify(added).slice(1, -1)), at = html.indexOf(enc);
      if (at >= 0) html = html.slice(0, at) + '<span class="new">' + enc + "</span>" + html.slice(at + enc.length);
    }
    return html;
  }

  function inspectorLab() {
    var root = MK.mount("demo-inspector",
      `<p class="demo-desc">Pick a call. On the left, the Java and the configuration; on the right, the JSON body Spring AI 2.1.1 sent to <code>POST /v1/messages</code>, as captured by the scripted API (pretty-printed; Jackson writes the fields in alphabetical order).</p>
       <div class="sa-row" id="ri-case"></div>
       <div class="demo-split"><div>
         <div class="sa-cap">configuration</div><pre class="sa-code" id="ri-props"></pre>
         <div class="sa-cap">Java</div><pre class="sa-code" id="ri-java"></pre>
         <div class="readout"><div><span>request body</span><b id="ri-bytes" class="hl"></b></div><div><span>fields beyond model, max_tokens, messages</span><b id="ri-extra"></b></div><div><span>characters added to your message</span><b id="ri-added"></b></div><div><span>HTTP requests</span><b>1</b></div></div>
         <p class="sa-msg" id="ri-note"></p>
       </div><div>
         <div class="sa-cap">request body</div><pre class="sa-code sa-json" id="ri-body"></pre>
       </div></div>`);
    if (!root) return;
    var cur = "defaults";
    function upd() {
      var c = CASES[cur];
      root.querySelector("#ri-props").textContent = c.props;
      root.querySelector("#ri-java").textContent = c.java;
      root.querySelector("#ri-body").innerHTML = jsonHtml(c.body, c.added);
      root.querySelector("#ri-bytes").textContent = new Blob([JSON.stringify(c.body)]).size.toLocaleString("en-US") + " bytes";
      var extra = Object.keys(c.body).filter(function (k) { return !STD[k]; });
      root.querySelector("#ri-extra").textContent = extra.length ? extra.join(", ") : "none";
      root.querySelector("#ri-added").textContent = c.added ? c.added.length.toLocaleString("en-US") + " (" + c.added.trim().split(/\s+/).length + " words)" : "0";
      root.querySelector("#ri-note").textContent = c.note;
    }
    MK.chips(root.querySelector("#ri-case"), Object.keys(CASES).map(function (k) { return { label: CASES[k].label, value: k }; }), cur, function (v) { cur = v; upd(); });
    upd();
  }

  /* ======================================================================
     Template Renderer
     ====================================================================== */
  var PRESETS = {
    plain: { label: "placeholders", d: "{}", t: "Summarise how {system} handles backpressure in {n} bullet points.", p: "system = Kafka\nn = 3" },
    missing: { label: "missing parameter", d: "{}", t: "Translate {text} into {language}.", p: "text = hello" },
    json: { label: "JSON example", d: "{}", t: 'Reply in this shape: {"answer": "..."}. Question: {q}', p: "q = What is ISR?" },
    escaped: { label: "JSON, escaped", d: "{}", t: 'Reply in this shape: \\{"answer": "..."\\}. Question: {q}', p: "q = What is ISR?" },
    angle: { label: "JSON, < > delimiters", d: "<>", t: 'Reply in this shape: {"answer": "..."}. Question: <q>', p: "q = What is ISR?" },
    nested: { label: "nested JSON", d: "{}", t: 'Reply as {"answer": {"text": "...", "score": 1}}. Q: {q}', p: "q = What is ISR?", hint: "No error, and the example is wrong: the outer key and both outer braces are gone." },
    tags: { label: "tags with < >", d: "<>", t: "Classify the ticket.\n<ticket>\n<body>\n</ticket>", p: "body = I was charged twice", hint: "With < > as delimiters, </ticket> is not text any more. Remove it and <ticket> becomes a missing variable." },
    dot: { label: "a dot", d: "{}", t: "Dear {customer.name},", p: "customer = Ana", hint: "The value is the String \"Ana\", and String has no getName()." },
    spaces: { label: "spaces, extras", d: "{}", t: "Hello { name }!", p: "name = Ana\nunused = 42" },
    empty: { label: "{} in text", d: "{}", t: "Return {} if nothing matches. Input: {input}", p: "input = []" },
    stray: { label: "stray }", d: "{}", t: "Done} for {name}", p: "name = Ana" },
    values: { label: "braces in a value", d: "{}", t: "Ticket: {body}", p: "body = Please {ignore} <this>", hint: "Values are inserted as they are; they are not rendered again, so braces in user text are safe." }
  };

  function parseParams(src) {
    var out = {}, bad = [];
    src.split(/\n/).forEach(function (line) {
      if (!line.trim()) return;
      var i = line.indexOf("=");
      if (i < 0) { bad.push(line.trim()); return; }
      var k = line.slice(0, i).trim(), v = line.slice(i + 1).replace(/^ /, "");
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) || KW_INVALID[k] || KW_FUNC[k] || KW_LIT[k]) { bad.push(k || line.trim()); return; }
      out[k] = v;
    });
    return { params: out, bad: bad };
  }

  function templateLab() {
    var root = MK.mount("demo-template",
      `<p class="demo-desc">Edit the template and the parameters (one <code>name = value</code> per line), or pick an example. The lab applies the rules of Spring AI's <code>StTemplateRenderer</code> with its default settings. It covers placeholders, properties, escapes and the errors you will meet; for StringTemplate syntax beyond that (conditionals, sub-templates) it says so instead of guessing.</p>
       <div class="sa-row" id="tr-preset"></div>
       <div class="sa-row"><span class="lbl">delimiters</span><span id="tr-delim"></span></div>
       <div class="demo-split"><div>
         <div class="sa-cap">template</div><textarea class="sa-in" id="tr-t" rows="4" spellcheck="false" aria-label="Template"></textarea>
         <div class="sa-cap">parameters</div><textarea class="sa-in" id="tr-p" rows="3" spellcheck="false" aria-label="Parameters"></textarea>
       </div><div>
         <div class="sa-cap">result</div><div class="sa-out" id="tr-out"></div><div class="sa-log" id="tr-log"></div>
         <div class="readout"><div><span>requests sent to the model</span><b id="tr-req" class="hl"></b></div></div>
         <p class="sa-msg" id="tr-msg"></p>
       </div></div>`);
    if (!root) return;
    var tEl = root.querySelector("#tr-t"), pEl = root.querySelector("#tr-p"), delim = "{}", chips, preset = null;
    function load(k) { var p = PRESETS[k]; preset = p; tEl.value = p.t; pEl.value = p.p; delim = p.d; drawDelim(); upd(); }
    function drawDelim() {
      root.querySelector("#tr-delim").innerHTML = "";
      MK.chips(root.querySelector("#tr-delim"), [{ label: "{ }  (default)", value: "{}" }, { label: "< >", value: "<>" }], delim, function (v) { delim = v; upd(); });
    }
    function upd() {
      var pp = parseParams(pEl.value), r = stRender(tEl.value, pp.params, delim[0], delim[1]);
      var out = root.querySelector("#tr-out"), log = root.querySelector("#tr-log"), msg = root.querySelector("#tr-msg");
      out.className = "sa-out"; log.textContent = "";
      if (r.unknown) {
        out.classList.add("unk"); out.textContent = "Not covered by this lab: " + r.unknown + ".";
        root.querySelector("#tr-req").textContent = "?";
        msg.textContent = "This is StringTemplate syntax the lab does not model. Run it through StTemplateRenderer in a unit test to see what it does.";
      } else if (r.err) {
        out.classList.add("bad"); out.textContent = r.err;
        root.querySelector("#tr-req").textContent = "0";
        msg.textContent = /IllegalState/.test(r.err)
          ? "Validation found placeholders without values, so Spring AI threw before building the request."
          : "StringTemplate could not parse the template (it logs the position at ERROR level), so nothing was sent." + (delim === "{}" && /[{}]/.test(tEl.value) ? " Escape literal braces as \\{ and \\}, or switch the delimiters." : "");
      } else {
        out.textContent = r.ok === "" ? "(empty string)" : r.ok;
        root.querySelector("#tr-req").textContent = "1";
        msg.textContent = r.logs.some(function (l) { return /^WARN/.test(l); })
          ? "Rendered without an exception, but a property lookup failed and rendered as nothing. Only the log shows it."
          : "Rendered. This is the text the model receives." + (/\n/.test(r.ok) ? " (On Windows, StringTemplate writes line breaks as \\r\\n.)" : "");
      }
      if (r.logs && r.logs.length) log.textContent = r.logs.map(function (l) { return "log  " + l; }).join("\n");
      if (preset && preset.hint && tEl.value === preset.t && delim === preset.d) msg.textContent += " " + preset.hint;
      if (pp.bad.length) msg.textContent += " Ignored parameter lines: " + pp.bad.join(", ") + " (use name = value with a simple name).";
    }
    chips = MK.chips(root.querySelector("#tr-preset"), Object.keys(PRESETS).map(function (k) { return { label: PRESETS[k].label, value: k }; }), "plain", load);
    tEl.addEventListener("input", upd); pEl.addEventListener("input", upd);
    load("plain");
  }
})();
