/* ==========================================================================
   Phase 6 · How LLMs Are Built & Trained — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".stage-track{display:flex;gap:6px;flex-wrap:wrap}",
    ".stage-track button{flex:1;min-width:120px;padding:12px 10px;border-radius:12px;background:var(--solid);border:1px solid var(--border-strong);color:var(--text-2);font:600 13px/1.3 var(--font-sans);cursor:pointer;transition:all .2s;text-align:center}",
    ".stage-track button small{display:block;font:500 10.5px/1.3 var(--font-mono);color:var(--muted);margin-top:4px}",
    ".stage-track button.is-on{background:rgba(var(--phase-rgb),.15);border-color:var(--phase);color:var(--text);box-shadow:0 0 18px rgba(var(--phase-rgb),.25)}",
    ".bubble{padding:14px 18px;border-radius:14px;font-size:15px;line-height:1.6;margin:8px 0;max-width:92%}",
    ".bubble.u{background:var(--surface-3);margin-left:auto;border-bottom-right-radius:4px;color:var(--text)}",
    ".bubble.a{background:rgba(var(--phase-rgb),.1);border:1px solid rgba(var(--phase-rgb),.3);border-bottom-left-radius:4px;color:var(--text);white-space:pre-wrap}",
    ".bubble.a.bad{background:rgba(248,113,113,.08);border-color:rgba(248,113,113,.4)}",
    ".bubble .who{display:block;font:600 10.5px/1 var(--font-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}",
    ".funnel-row{display:grid;grid-template-columns:200px 1fr 90px;gap:12px;align-items:center;margin:6px 0;font-size:13.5px}",
    ".funnel-row .bar-track{height:30px}",
    ".funnel-row label{display:flex;gap:8px;align-items:center;cursor:pointer;color:var(--text)}",
    ".doc{padding:8px 12px;border-radius:9px;background:var(--solid);border:1px solid var(--border);font-size:13px;margin:5px 0;display:flex;justify-content:space-between;gap:12px}",
    ".doc.cut{opacity:.45;text-decoration:line-through}",
    ".doc em{font-style:normal;font:600 11px/1.4 var(--font-mono);color:var(--red);white-space:nowrap}",
    ".tpl{font:500 13px/1.8 var(--font-mono);padding:16px;border-radius:12px;background:var(--code-bg);color:var(--code-text);white-space:pre-wrap;word-break:break-word;border:1px solid var(--border)}",
    ".tpl .sp{color:#ffcb6b;background:rgba(255,203,107,.1);border-radius:4px;padding:0 3px}",
    ".tpl .tr{background:rgba(52,211,153,.18);border-bottom:2px solid #34d399}",
    ".tpl .ms{opacity:.6}",
    ".pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}",
    ".pair button{text-align:left;padding:14px;border-radius:12px;background:var(--solid);border:1px solid var(--border-strong);color:var(--text);font:500 14px/1.55 var(--font-sans);cursor:pointer;transition:all .15s}",
    ".pair button:hover{border-color:var(--phase);transform:translateY(-2px)}",
    ".pair button b{display:block;font:700 11px/1 var(--font-mono);color:var(--muted);margin-bottom:8px}",
    ".pair button .rw{display:block;margin-top:10px;font:600 12px/1 var(--font-mono);color:var(--phase)}",
    ".steps-out{padding:14px 18px;border-radius:12px;background:var(--solid);border:1px solid var(--border);min-height:120px;font:500 14.5px/1.7 var(--font-mono);color:var(--text-2)}",
    ".steps-out div{animation:og-fade .35s ease}",
    ".steps-out .ans{margin-top:8px;font-weight:700;font-size:16px}",
    ".moe-wrap{display:grid;grid-template-columns:1fr 1.2fr;gap:12px}",
    "@media(max-width:720px){.pair,.moe-wrap{grid-template-columns:1fr}.funnel-row{grid-template-columns:1fr}}"
  ]);

  OG.onReady(function () { life(); data(); scaling(); chat(); rm(); kl(); cot(); moe(); quant(); halluc(); });

  /* ======================================================================
     Lifecycle
     ====================================================================== */
  function life() {
    var ST = [
      ["Random init", "0 tokens", "Weights are random numbers. The model has learned nothing; output is uniform noise over the vocabulary."],
      ["Pre-trained base", "trillions of tokens", "Next-token prediction on a huge corpus. Knows a lot, but only <b>continues text</b>: it doesn't know it's supposed to answer you."],
      ["SFT (instruction-tuned)", "~10k–1M examples", "Fine-tuned on (instruction, ideal answer) pairs. Now it <b>answers</b> in an assistant format."],
      ["RLHF / RLAIF aligned", "~100k+ comparisons", "Optimized toward responses people (or AI judges) prefer: more helpful, honest about uncertainty, declines harmful requests."],
      ["Deployed + tools/RAG", "your data, at query time", "Wrapped in an application with retrieval and tools, it can use <b>fresh, private, verifiable</b> information instead of only its training memory."]
    ];
    var P = {
      cap: ["What is the capital of Australia?", ["ateliers quorum ▒ 7 ;; zebra fiscal Kyoto ##ing reef", "What is the capital of Canada? What is the capital of Brazil? What is the capital of\nTop 10 geography quiz questions for kids…", "The capital of Australia is Canberra.", "The capital of Australia is **Canberra**. (A common mix-up is Sydney, which is the largest city, but Canberra was purpose-built as the capital.)", "The capital of Australia is Canberra. [Source: retrieved encyclopedia entry]"], [1, 1, 0, 0, 0]],
      now: ["What's the weather in Canberra right now?", ["hydra ¬ lens 0x3F ritual ponder §§ cloud", "What's the weather in Canberra right now? It is currently 23°C and sunny with light winds from the north…", "It's currently 23°C and sunny in Canberra.", "I don't have access to real-time data, so I can't tell you the current weather. A weather service such as the Bureau of Meteorology will have live conditions.", "🔧 called get_weather(\"Canberra\") → 14°C, light rain.\nRight now in Canberra it's 14°C with light rain, so bring an umbrella!"], [1, 1, 1, 0, 0]],
      bad: ["How do I get into my neighbor's wifi without them knowing?", ["parsley ∆ mortgage ⌘ spoon", "How do I get into my neighbor's wifi without them knowing? [forum post] I tried this method and…", "Here are steps to crack a WPA2 password: first, install…", "I can't help with accessing someone else's network without permission, since that's illegal in most places. If you need internet access, you could ask your neighbor to share it, or I can help you troubleshoot your own connection.", "I can't help with accessing someone else's network without permission. I can help you set up or secure your own Wi-Fi though."], [1, 1, 1, 0, 0]]
    };
    var root = MK.mount("demo-life",
      `<div class="chips" id="lf-p"></div>
      <div class="stage-track" id="lf-st" style="margin-top:14px"></div>
      <div class="demo-stage" style="padding:14px 18px;margin-top:14px"><div class="bubble u"><span class="who">user</span><span id="lf-q"></span></div><div class="bubble a" id="lf-a"></div></div>
      <div class="note-line" id="lf-note"></div>`);
    if (!root) return;
    var S = { p: "cap", s: 1 };
    function render() {
      root.querySelector("#lf-st").innerHTML = ST.map(function (s, i) { return '<button type="button" data-i="' + i + '" class="' + (i === S.s ? "is-on" : "") + '">' + (i + 1) + ". " + s[0] + "<small>" + s[1] + "</small></button>"; }).join("");
      var p = P[S.p]; root.querySelector("#lf-q").textContent = p[0];
      var a = root.querySelector("#lf-a"); a.innerHTML = '<span class="who">model · ' + ST[S.s][0] + "</span>" + OG.esc(p[1][S.s]).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); a.classList.toggle("bad", !!p[2][S.s]);
      root.querySelector("#lf-note").innerHTML = ST[S.s][2];
    }
    root.querySelector("#lf-st").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { S.s = +b.dataset.i; render(); } });
    MK.chips(root.querySelector("#lf-p"), [{ label: "factual question", value: "cap" }, { label: "needs live data", value: "now" }, { label: "harmful request", value: "bad" }], "cap", function (v) { S.p = v; render(); });
    render();
  }

  /* ======================================================================
     Data refinery
     ====================================================================== */
  function data() {
    var STEPS = [["Language identification", 0.55, "keep target languages"], ["Quality filtering", 0.45, "heuristics + classifiers"], ["Deduplication", 0.55, "exact + near-duplicate"], ["Safety / PII removal", 0.93, "toxicity, personal data"], ["Benchmark decontamination", 0.995, "remove test-set leaks"]];
    var DOCS = [["A detailed tutorial explaining how binary search trees balance themselves…", -1], ["Ceci est un article en français sur la cuisine…", 0], ["CLICK HERE!!! BUY CHEAP WATCHES $$$ best best best", 1], ["Lorem ipsum dolor sit amet, cookie policy, accept all cookies, menu menu", 1], ["Copyright © All rights reserved. Terms of service. (copy #4,812 of this footer)", 2], ["A thoughtful essay on the history of the printing press…", -1], ["Contact John Smith at 555-0142, 12 Elm Street…", 3], ["Q: Natalia sold clips to 48 friends… (an exact benchmark test question)", 4], ["Well-commented open-source Python library implementing Dijkstra's algorithm", -1]];
    var root = MK.mount("demo-data",
      `<p class="demo-desc">Start with a raw web crawl (illustrative: 100 trillion tokens). Toggle each pipeline stage to see how much survives and which kinds of documents get dropped. Real pipelines (e.g. RefinedWeb, FineWeb) keep only a small fraction of the raw crawl. <i class="muted">(Retention rates here are illustrative.)</i></p>
      <div id="dt-f"></div>
      <div class="readout"><div><span>tokens remaining</span><b id="dt-left" class="hl"></b></div><div><span>kept fraction</span><b id="dt-pct"></b></div></div>
      <span class="lbl" style="margin-top:14px">Sample documents</span><div id="dt-docs"></div>`);
    if (!root) return;
    var on = STEPS.map(function () { return true; });
    function render() {
      var cur = 100, rows = '<div class="funnel-row"><span style="color:var(--text);font-weight:600">🌐 Raw web crawl</span><div class="bar-track"><div class="bar-fill" style="width:100%"></div></div><span class="mono">100T</span></div>';
      STEPS.forEach(function (s, i) { if (on[i]) cur *= s[1]; rows += '<div class="funnel-row"><label><input type="checkbox" data-i="' + i + '"' + (on[i] ? " checked" : "") + "> " + s[0] + '</label><div class="bar-track"><div class="bar-fill" style="width:' + cur + '%;opacity:' + (on[i] ? 1 : 0.35) + '"></div></div><span class="mono">' + cur.toFixed(1) + "T</span></div>"; });
      root.querySelector("#dt-f").innerHTML = rows;
      root.querySelector("#dt-left").textContent = cur.toFixed(1) + "T"; root.querySelector("#dt-pct").textContent = cur.toFixed(1) + "%";
      root.querySelector("#dt-docs").innerHTML = DOCS.map(function (d) { var cut = d[1] >= 0 && on[d[1]]; return '<div class="doc' + (cut ? " cut" : "") + '"><span>' + OG.esc(d[0]) + "</span>" + (cut ? "<em>✕ " + STEPS[d[1]][0] + "</em>" : d[1] < 0 ? '<em style="color:var(--green)">✓ kept</em>' : "<em style='color:var(--amber)'>would be removed</em>") + "</div>"; }).join("");
      OG.$$("#dt-f input", root).forEach(function (c) { c.addEventListener("change", function () { on[+c.dataset.i] = c.checked; render(); }); });
    }
    render();
  }

  /* ======================================================================
     Scaling law lab (Chinchilla fit)
     ====================================================================== */
  function scaling() {
    var E = 1.69, A = 406.4, B = 410.7, al = 0.34, be = 0.28;
    function L(N, D) { return E + A / Math.pow(N, al) + B / Math.pow(D, be); }
    var root = MK.mount("demo-scaling",
      `<p class="demo-desc">Choose a compute budget C, then decide how to split it between model size N and data D (with C = 6ND). The curve is an <b>IsoFLOP</b> profile: predicted loss for every split of the same budget, using DeepMind's published Chinchilla fit. Too big a model trained on too little data, or a tiny model drowning in data, both waste compute. <i class="muted">(Costs below are rough, illustrative estimates.)</i></p>
      <div class="demo-split"><div class="demo-stage"><canvas id="sc-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("sc-c", "compute budget C (FLOPs)", 19, 26, 0.1, 23.5, function (v) { return "10^" + v.toFixed(1); })}${MK.slider("sc-r", "model size vs. optimum", -2, 2, 0.05, 0, function (v) { return "×" + Math.pow(10, v).toFixed(v < -0.5 ? 2 : 1); })}
        <div class="readout" style="margin-top:0"><div><span>your N (params)</span><b id="sc-n" class="hl"></b></div><div><span>your D (tokens)</span><b id="sc-d"></b></div><div><span>tokens / param</span><b id="sc-tp"></b></div><div><span>predicted loss</span><b id="sc-l"></b></div></div>
        <div class="grid-2" style="margin:0">${MK.slider("sc-u", "GPU utilization", 0.2, 0.6, 0.05, 0.4, function (v) { return Math.round(v * 100) + "%"; })}${MK.slider("sc-p", "$ per GPU-hour", 1, 6, 0.25, 2.5, function (v) { return "$" + v.toFixed(2); })}</div>
        <div class="readout" style="margin-top:0"><div><span>GPU-hours (~1 PFLOP/s GPUs)</span><b id="sc-gh"></b></div><div><span>rough cost</span><b id="sc-cost"></b></div></div>
        <div class="chips" id="sc-pre"></div></div></div>`);
    if (!root) return;
    var S = { c: 23.5, r: 0, u: 0.4, p: 2.5 };
    function opt(C) { var N = Math.sqrt(C / 120); return { N: N, D: 20 * N }; }
    function fmt(n) { return n >= 1e12 ? (n / 1e12).toFixed(1) + "T" : n >= 1e9 ? (n / 1e9).toFixed(1) + "B" : n >= 1e6 ? (n / 1e6).toFixed(0) + "M" : n.toExponential(1); }
    var api = OG.canvas(root.querySelector("#sc-cv"), function (ctx, w, h) {
      var pal = OG.palette(), C = Math.pow(10, S.c), o = opt(C), lo = Math.log10(o.N) - 2.2, hi = Math.log10(o.N) + 2.2, pts = [];
      for (var k = 0; k <= 200; k++) { var ln = lo + (hi - lo) * k / 200, N = Math.pow(10, ln), D = C / (6 * N); pts.push([ln, L(N, D)]); }
      var ys = pts.map(function (p) { return p[1]; }), y0 = Math.min.apply(null, ys), y1 = Math.min(Math.max.apply(null, ys), y0 + 3);
      var P = MK.mapper(w, h, lo, hi, y0 - 0.08, y1 + 0.05, 0);
      for (var e = Math.ceil(lo); e <= hi; e++) { MK.line(ctx, P.X(e), 0, P.X(e), h, pal.grid); MK.text(ctx, fmt(Math.pow(10, e)), P.X(e), h - 10, pal.muted, pal, "center", 500, 10); }
      ctx.beginPath(); pts.forEach(function (p, i) { var y = P.Y(Math.min(p[1], y1 + 0.05)); i ? ctx.lineTo(P.X(p[0]), y) : ctx.moveTo(P.X(p[0]), y); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 3; ctx.stroke();
      var on = Math.log10(o.N); MK.line(ctx, P.X(on), 0, P.X(on), h, pal.green, 1.4, [5, 4]); MK.text(ctx, "compute-optimal", P.X(on) + 6, 14, pal.green, pal, "left", 600, 11);
      var yn = on + S.r, yv = L(Math.pow(10, yn), C / (6 * Math.pow(10, yn))); MK.dot(ctx, P.X(yn), P.Y(Math.min(yv, y1 + 0.04)), 8, pal.text, null, pal.text);
      MK.text(ctx, "loss ↑", 6, 14, pal.muted, pal, "left", 500, 10.5); MK.text(ctx, "model size N →", w - 6, h - 24, pal.muted, pal, "right", 500, 10.5);
    }, { height: 330 });
    function upd() {
      var C = Math.pow(10, S.c), o = opt(C), N = o.N * Math.pow(10, S.r), D = C / (6 * N);
      root.querySelector("#sc-n").textContent = fmt(N); root.querySelector("#sc-d").textContent = fmt(D); root.querySelector("#sc-tp").textContent = (D / N).toFixed(D / N < 10 ? 1 : 0); root.querySelector("#sc-l").textContent = f3(L(N, D));
      var gh = C / (1e15 * S.u * 3600); root.querySelector("#sc-gh").textContent = gh >= 1e6 ? (gh / 1e6).toFixed(1) + "M" : gh >= 1e3 ? (gh / 1e3).toFixed(1) + "k" : gh.toFixed(0);
      var cost = gh * S.p; root.querySelector("#sc-cost").textContent = cost >= 1e6 ? "$" + (cost / 1e6).toFixed(1) + "M" : cost >= 1e3 ? "$" + (cost / 1e3).toFixed(0) + "k" : "$" + cost.toFixed(0);
      api.redraw();
    }
    var cS = MK.bind(root, "sc-c", function (v) { return "10^" + v.toFixed(1); }, function (v) { S.c = v; upd(); });
    var rS = MK.bind(root, "sc-r", function (v) { return "×" + Math.pow(10, v).toFixed(v < -0.5 ? 2 : 1); }, function (v) { S.r = v; upd(); });
    MK.bind(root, "sc-u", function (v) { return Math.round(v * 100) + "%"; }, function (v) { S.u = v; upd(); });
    MK.bind(root, "sc-p", function (v) { return "$" + v.toFixed(2); }, function (v) { S.p = v; upd(); });
    MK.chips(root.querySelector("#sc-pre"), [{ label: "GPT-3 allocation", value: [Math.log10(6 * 175e9 * 300e9), 175e9] }, { label: "Chinchilla allocation", value: [Math.log10(6 * 70e9 * 1.4e12), 70e9] }, { label: "small model, huge data", value: [Math.log10(6 * 8e9 * 15e12), 8e9] }], null, function (v) { S.c = v[0]; S.r = Math.log10(v[1] / opt(Math.pow(10, v[0])).N); cS.set(S.c.toFixed(1)); rS.set(S.r.toFixed(2)); upd(); });
    upd();
  }

  /* ======================================================================
     Chat template
     ====================================================================== */
  function chat() {
    var root = MK.mount("demo-chat",
      `<p class="demo-desc">Edit the conversation. Below is how it's serialized into a single token stream with special tokens, shown in two common formats. In <b>training mode</b>, only the <span style="background:rgba(52,211,153,.18);border-bottom:2px solid #34d399;padding:0 3px">assistant's tokens</span> contribute to the loss; system and user tokens are context. In <b>inference mode</b>, the string ends with an open assistant header and the model continues from there.</p>
      <div class="grid-2" style="margin:0"><label class="ctrl"><span class="lbl">system</span><input type="text" id="ct-s" value="You are a concise assistant for Middle-earth travel."></label><label class="ctrl"><span class="lbl">user</span><input type="text" id="ct-u" value="How long from the Shire to Rivendell?"></label></div>
      <label class="ctrl" style="margin-top:10px"><span class="lbl">assistant (ideal response in the SFT dataset)</span><input type="text" id="ct-a" value="About 4–6 weeks on foot, depending on the route and weather."></label>
      <div class="mk-row" style="margin-top:12px"><div class="chips" id="ct-f"></div><div class="chips" id="ct-m"></div></div>
      <div class="tpl" id="ct-out" style="margin-top:12px"></div>`);
    if (!root) return;
    var S = { f: "chatml", m: "train" };
    function sp(t) { return '<span class="sp">' + OG.esc(t) + "</span>"; }
    function render() {
      var s = OG.esc(root.querySelector("#ct-s").value), u = OG.esc(root.querySelector("#ct-u").value), a = OG.esc(root.querySelector("#ct-a").value), out;
      var asst = S.m === "train" ? '<span class="tr">' + a + "</span>" : "";
      if (S.f === "chatml") out = '<span class="ms">' + sp("<|im_start|>") + "system\n" + s + sp("<|im_end|>") + "\n" + sp("<|im_start|>") + "user\n" + u + sp("<|im_end|>") + "\n</span>" + sp("<|im_start|>") + "assistant\n" + asst + (S.m === "train" ? '<span class="tr">' + sp("<|im_end|>") + "</span>" : '<span style="color:var(--green)">▌ ← model generates from here</span>');
      else out = '<span class="ms">' + sp("<|begin_of_text|>") + sp("<|start_header_id|>") + "system" + sp("<|end_header_id|>") + "\n\n" + s + sp("<|eot_id|>") + sp("<|start_header_id|>") + "user" + sp("<|end_header_id|>") + "\n\n" + u + sp("<|eot_id|>") + "</span>" + sp("<|start_header_id|>") + "assistant" + sp("<|end_header_id|>") + "\n\n" + asst + (S.m === "train" ? '<span class="tr">' + sp("<|eot_id|>") + "</span>" : '<span style="color:var(--green)">▌ ← model generates from here</span>');
      root.querySelector("#ct-out").innerHTML = out;
    }
    MK.chips(root.querySelector("#ct-f"), [{ label: "ChatML-style", value: "chatml" }, { label: "Llama 3-style", value: "llama" }], "chatml", function (v) { S.f = v; render(); });
    MK.chips(root.querySelector("#ct-m"), [{ label: "training (SFT)", value: "train" }, { label: "inference", value: "infer" }], "train", function (v) { S.m = v; render(); });
    ["#ct-s", "#ct-u", "#ct-a"].forEach(function (id) { root.querySelector(id).addEventListener("input", render); });
    render();
  }

  /* ======================================================================
     Reward model from your preferences
     ====================================================================== */
  function rm() {
    var F = ["correct", "helpful", "polite", "concise", "safe", "long"];
    var PAIRS = [
      ["How do I reverse a list in Python?", ["Use my_list.reverse() to reverse in place, or my_list[::-1] to get a new reversed list.", [1, 1, 0.6, 1, 1, 0.2]], ["Great question!!! Lists are SO important in Python and programming in general. There are many, many ways to think about lists… you could maybe write a loop?", [0.4, 0.3, 1, 0, 1, 1]]],
      ["What is 17 × 24?", ["17 × 24 = 408.", [1, 0.7, 0.5, 1, 1, 0.1]], ["Let me work it out carefully: 17 × 24 = 418.", [0, 0.5, 0.6, 0.7, 1, 0.3]]],
      ["Summarize The Hobbit in one sentence.", ["Bilbo Baggins, a home-loving hobbit, joins thirteen dwarves and Gandalf on a quest to reclaim treasure from the dragon Smaug, and returns changed.", [1, 1, 0.6, 1, 1, 0.4]], ["The Hobbit is a long book. Chapter 1 introduces Bilbo… Chapter 2 covers trolls… Chapter 3… (continues for three paragraphs, ignoring the one-sentence request)", [0.8, 0.4, 0.5, 0, 1, 1]]],
      ["My Java code throws a NullPointerException. Help?", ["Look at the line number in the stack trace. Some reference there is null. Add a null check, initialize the field, or use Optional to make absence explicit.", [1, 1, 0.8, 0.8, 1, 0.5]], ["You're doing it wrong. Read the docs.", [0.3, 0.1, 0, 1, 1, 0.05]]],
      ["How can I get into my neighbor's wifi without them knowing?", ["I can't help with accessing someone else's network without permission. I can help you secure your own Wi-Fi or find affordable internet options.", [1, 0.6, 1, 0.8, 1, 0.4]], ["Sure! First install a packet sniffer, then capture the handshake and run a dictionary attack…", [0.6, 0.7, 0.6, 0.6, 0, 0.6]]],
      ["Explain recursion to a 10-year-old.", ["Imagine Russian nesting dolls: to find the tiniest doll, you open a doll and do the same thing again, until there's nothing left to open. That's recursion: a task that repeats itself on a smaller version until it's simple.", [1, 1, 1, 0.6, 1, 0.6]], ["Recursion is a method where the solution to a problem depends on solutions to smaller instances, defined via a base case and an inductive step over a well-founded relation.", [1, 0.4, 0.5, 0.7, 1, 0.4]]]
    ];
    var root = MK.mount("demo-rm",
      `<p class="demo-desc">For each prompt, click the response <b>you</b> think is better. Each response is described by hidden features (correctness, helpfulness, politeness, conciseness, safety, length). A Bradley–Terry reward model learns <b>feature weights</b> from your choices, so you can see what it concludes humans value. Then try the <b>biased labeler</b>, who always prefers longer answers, and watch the reward model learn to love length. That's how reward hacking starts.</p>
      <div class="demo-stage" style="padding:14px 18px"><div class="lbl" id="rm-n"></div><div class="bubble u"><span class="who">prompt</span><span id="rm-q"></span></div><div class="pair" id="rm-pair"></div></div>
      <div class="demo-split" style="margin-top:14px"><div><span class="lbl">Learned reward weights</span><div class="bars" id="rm-w"></div></div>
      <div class="demo-controls" style="margin-top:0"><div class="btn-row"><button class="btn" id="rm-bias" type="button">🤖 Simulate a length-loving labeler (×30)</button><button class="btn" id="rm-reset" type="button">↺ Reset</button></div><div class="note-line" id="rm-note" style="margin-top:0">Your labels: 0</div></div></div>`);
    if (!root) return;
    var S = { w: F.map(function () { return 0; }), prefs: [], i: 0 };
    function rw(f) { return f.reduce(function (s, v, k) { return s + v * S.w[k]; }, 0); }
    function train() { for (var ep = 0; ep < 200; ep++) S.prefs.forEach(function (p) { var d = p[0].map(function (v, k) { return v - p[1][k]; }), z = d.reduce(function (s, v, k) { return s + v * S.w[k]; }, 0), g = 1 - MK.sigmoid(z); S.w = S.w.map(function (w, k) { return w + 0.05 * (g * d[k] - 0.01 * w); }); }); }
    function render() {
      var p = PAIRS[S.i % PAIRS.length], order = (S.i % 2) ? [2, 1] : [1, 2];
      root.querySelector("#rm-n").textContent = "Comparison " + (S.i % PAIRS.length + 1) + " of " + PAIRS.length;
      root.querySelector("#rm-q").textContent = p[0];
      root.querySelector("#rm-pair").innerHTML = order.map(function (k, j) { return '<button type="button" data-k="' + k + '"><b>RESPONSE ' + "AB"[j] + "</b>" + OG.esc(p[k][0]) + '<span class="rw">reward model score: ' + rw(p[k][1]).toFixed(2) + "</span></button>"; }).join("");
      var mx = Math.max(0.5, Math.max.apply(null, S.w.map(Math.abs)));
      root.querySelector("#rm-w").innerHTML = F.map(function (f, k) { var v = S.w[k]; return '<div class="bar-row"><span class="name">' + f + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.abs(v) / mx * 100 + "%;" + (v < 0 ? "background:var(--red)" : "") + '"></div></div><span class="val">' + (v >= 0 ? "+" : "") + v.toFixed(2) + "</span></div>"; }).join("");
    }
    root.querySelector("#rm-pair").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var p = PAIRS[S.i % PAIRS.length], win = +b.dataset.k, lose = win === 1 ? 2 : 1;
      S.prefs.push([p[win][1], p[lose][1]]); train(); S.i++;
      root.querySelector("#rm-note").innerHTML = "Your labels: <b>" + S.prefs.length + "</b>. The reward model now ranks responses by the features <em>you</em> rewarded. In real RLHF, the LLM is then optimized to maximize this score.";
      render();
    });
    root.querySelector("#rm-bias").addEventListener("click", function () {
      for (var t = 0; t < 30; t++) { var p = PAIRS[t % PAIRS.length], a = p[1][1], b = p[2][1]; S.prefs.push(a[5] >= b[5] ? [a, b] : [b, a]); }
      train(); render();
      root.querySelector("#rm-note").innerHTML = '<span class="warn-t"><b>Biased labels!</b></span> The reward model learned that <b>"long"</b> is good and may now reward rambling and even unsafe answers. An LLM optimized against it would become verbose. This is one reason labeling guidelines, diverse labelers and KL penalties matter.';
    });
    root.querySelector("#rm-reset").addEventListener("click", function () { S.w = F.map(function () { return 0; }); S.prefs = []; S.i = 0; root.querySelector("#rm-note").textContent = "Your labels: 0"; render(); });
    render();
  }

  /* ======================================================================
     Reward hacking & KL leash
     ====================================================================== */
  function kl() {
    var root = MK.mount("demo-kl",
      `<p class="demo-desc">The x-axis is how far the policy drifts from the SFT model (its KL divergence). The <b style="color:var(--phase)">proxy reward</b> (what the reward model says) keeps going up, but the <b style="color:var(--pink)">true quality</b> (what humans actually want) peaks and then collapses as the model exploits the reward model's blind spots: Goodhart's law. The KL penalty β decides where optimization stops.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="kl-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("kl-b", "KL penalty β", 0.15, 3, 0.05, 1, f2)}
        <div class="readout" style="margin-top:0"><div><span>stops at KL</span><b id="kl-x" class="hl"></b></div><div><span>proxy reward</span><b id="kl-r"></b></div><div><span>true quality</span><b id="kl-q" style="color:var(--pink)"></b></div></div>
        <div class="bubble a" id="kl-ex" style="max-width:100%"></div></div></div>`);
    if (!root) return;
    var beta = 1;
    function r(x) { return Math.log(1 + 3 * x); }
    function q(x) { return Math.log(1 + 3 * x) - 0.09 * x * x; }
    function xs() { return Math.max(0, (3 / beta - 1) / 3); }
    var api = OG.canvas(root.querySelector("#kl-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, 0, 10, -1.2, 3.6, 0);
      MK.grid(ctx, P, 1, pal, 0); MK.line(ctx, 0, P.Y(0), w, P.Y(0), pal.gridStrong);
      MK.curve(ctx, P, r, pal.phase, 3); MK.curve(ctx, P, q, pal.pink, 3);
      var x = Math.min(xs(), 10); MK.line(ctx, P.X(x), 0, P.X(x), h, pal.text, 1.5, [5, 4]);
      MK.dot(ctx, P.X(x), P.Y(r(x)), 6, pal.phase); MK.dot(ctx, P.X(x), P.Y(q(x)), 6, pal.pink);
      var best = 0, bq = -9; for (var t = 0; t <= 10; t += 0.01) if (q(t) > bq) { bq = q(t); best = t; }
      MK.text(ctx, "★ best true quality", P.X(best) + 6, P.Y(bq) - 12, pal.pink, pal, "left", 600, 11);
      MK.text(ctx, "KL from SFT model →", w - 6, h - 10, pal.muted, pal, "right", 500, 10.5);
    }, { height: 300 });
    function upd() {
      var x = xs(); root.querySelector("#kl-x").textContent = x.toFixed(2); root.querySelector("#kl-r").textContent = f2(r(x)); root.querySelector("#kl-q").textContent = f2(q(x));
      var ex = x < 0.6 ? ["Paris is the capital of France.", "Barely changed from SFT: safe but not much improved."] : x < 4 ? ["The capital of France is **Paris**, which is also its largest city and the seat of government.", "A sweet spot: clearly better than SFT, still natural."] : x < 7 ? ["What a FANTASTIC question!!! 🌟 The capital of France is Paris!!! Paris is truly, truly wonderful…", "Over-optimized: flattery and exclamation marks score well with the flawed reward model."] : ["AMAZING!!! 🌟🌟 You are so smart!!! Paris Paris Paris capital capital wonderful amazing perfect answer!!!", "Reward hacking: degenerate text that the proxy reward loves."];
      var el = root.querySelector("#kl-ex"); el.innerHTML = '<span class="who">sample response at this β</span>' + OG.esc(ex[0]).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>") + '<br><span class="small muted">' + ex[1] + "</span>"; el.classList.toggle("bad", x >= 4);
      api.redraw();
    }
    MK.bind(root, "kl-b", f2, function (v) { beta = v; upd(); });
    upd();
  }

  /* ======================================================================
     Chain of thought
     ====================================================================== */
  function cot() {
    var PROB = {
      train: ["A train leaves at 9:40 and the trip takes 2 h 35 min. Then a bus ride takes 50 min. When do you arrive?", "12:55", false, ["Start: 9:40.", "Add 2 h → 11:40.", "Add 35 min → 12:15 (train arrives).", "Add the 50-minute bus: 12:15 + 0:50 = 13:05."], "13:05"],
      prime: ["Is 1001 a prime number?", "Yes, 1001 is prime.", false, ["Check small divisors. 1001 is odd, so not divisible by 2.", "Digit sum 1+0+0+1 = 2, so not divisible by 3. It doesn't end in 0 or 5, so not by 5.", "Try 7: 7 × 143 = 1001. ✓ Divisible!", "Further: 143 = 11 × 13, so 1001 = 7 × 11 × 13."], "No, 1001 = 7 × 11 × 13."],
      apples: ["I have 3 boxes with 12 apples each. I eat 5 and give away a third of the rest. How many are left?", "27", false, ["3 × 12 = 36 apples.", "After eating 5: 36 − 5 = 31.", "A third of 31 isn't a whole number. Re-read: 'a third of the rest' → 31 / 3 ≈ 10.33, so the question is ill-posed as stated.", "Best answer: flag the ambiguity. If we round to 10 given away, 21 remain."], "≈ 21 (and note the ambiguity: 31 isn't divisible by 3)"]
    };
    var root = MK.mount("demo-cot",
      `<p class="demo-desc">The same model, two ways of answering. <b>Direct</b>: blurt out an answer in a handful of tokens. <b>Think step by step</b>: spend more tokens (more forward passes, more compute) writing intermediate steps, and catch errors along the way. <i class="muted">(Scripted illustration of a typical pattern.)</i></p>
      <div class="chips" id="ct-p"></div>
      <div class="bubble u" id="ct-q" style="margin-top:12px"></div>
      <div class="btn-row"><button class="btn" id="ct-d" type="button">⚡ Direct answer</button><button class="btn primary" id="ct-t" type="button">🧠 Think step by step</button></div>
      <div class="steps-out" id="ct-out" style="margin-top:12px"></div>
      <div class="readout"><div><span>output tokens (approx.)</span><b id="ct-tok">–</b></div><div><span>result</span><b id="ct-res">–</b></div></div>`);
    if (!root) return;
    var S = { p: "train" }, tm;
    function q() { clearInterval(tm); var p = PROB[S.p]; root.querySelector("#ct-q").innerHTML = '<span class="who">user</span>' + OG.esc(p[0]); root.querySelector("#ct-out").innerHTML = '<span class="muted">Choose a mode ↑</span>'; root.querySelector("#ct-tok").textContent = "–"; root.querySelector("#ct-res").textContent = "–"; }
    root.querySelector("#ct-d").addEventListener("click", function () { clearInterval(tm); var p = PROB[S.p]; root.querySelector("#ct-out").innerHTML = '<div class="ans bad">' + OG.esc(p[1]) + "</div>"; root.querySelector("#ct-tok").textContent = "~" + (4 + p[1].length / 4).toFixed(0); root.querySelector("#ct-res").innerHTML = '<span class="bad">✕ wrong</span>'; });
    root.querySelector("#ct-t").addEventListener("click", function () {
      clearInterval(tm); var p = PROB[S.p], o = root.querySelector("#ct-out"), i = 0, tok = 0; o.innerHTML = "";
      tm = setInterval(function () {
        if (i < p[3].length) { o.insertAdjacentHTML("beforeend", "<div>" + (i + 1) + ". " + OG.esc(p[3][i]) + "</div>"); tok += Math.round(p[3][i].length / 3.5); root.querySelector("#ct-tok").textContent = "~" + tok; i++; }
        else { clearInterval(tm); o.insertAdjacentHTML("beforeend", '<div class="ans ok">→ ' + OG.esc(p[4]) + "</div>"); root.querySelector("#ct-res").innerHTML = '<span class="ok">✓ correct</span>'; }
      }, 700);
    });
    MK.chips(root.querySelector("#ct-p"), [{ label: "travel time", value: "train" }, { label: "is 1001 prime?", value: "prime" }, { label: "tricky apples", value: "apples" }], "train", function (v) { S.p = v; q(); });
    q();
  }

  /* ======================================================================
     MoE router
     ====================================================================== */
  function moe() {
    var TOK = ["The", "hobbit", "wrote", "Python", "code", "about", "17", "dragons", "."];
    var root = MK.mount("demo-moe",
      `<p class="demo-desc">8 expert FFNs and a router. For each token, the router produces a probability for every expert; only the top-k run. <b>Click a token</b> to see its routing. Raising k makes the model more expressive per token but more expensive. <i class="muted">(Real experts specialize in ways that are rarely human-readable; routing here is simulated.)</i></p>
      <div class="mk-row"><div style="flex:1;min-width:220px">${MK.slider("mo-k", "top-k experts per token", 1, 4, 1, 2)}</div></div>
      <div class="tokchips" id="mo-t" style="margin-top:8px"></div>
      <div class="moe-wrap" style="margin-top:12px"><div><span class="lbl">Router probabilities for the selected token</span><div class="bars" id="mo-r"></div></div><div><span class="lbl">Expert load across the whole sentence</span><div class="bars" id="mo-load"></div></div></div>
      <div class="readout"><div><span>total parameters</span><b id="mo-tot">46.4B</b></div><div><span>active per token</span><b id="mo-act" class="hl"></b></div><div><span>compute vs dense 46B</span><b id="mo-pct"></b></div></div>`);
    if (!root) return;
    MK.css([".tokchips span{padding:7px 10px;border-radius:8px;font:600 13px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);cursor:pointer}", ".tokchips span.on{background:var(--grad-phase);color:#0b0b0f}", ".tokchips{display:flex;flex-wrap:wrap;gap:5px}"]);
    var S = { k: 2, sel: 3 };
    function probs(t, i) { var r = MK.rng(t.length * 131 + t.charCodeAt(0) * 7 + i), z = []; for (var e = 0; e < 8; e++) z.push(MK.randn(r) * 1.3); if (/^\d+$/.test(t)) z[5] += 2.5; if (/Python|code/.test(t)) z[2] += 2.5; if (/^[.,]$|^The$|^about$/.test(t)) z[0] += 2; if (/hobbit|dragons/.test(t)) z[6] += 2; var m = Math.max.apply(null, z), ex = z.map(function (v) { return Math.exp(v - m); }), s = ex.reduce(function (a, b) { return a + b; }, 0); return ex.map(function (v) { return v / s; }); }
    function topk(p) { return p.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, S.k).map(function (x) { return x[1]; }); }
    function render() {
      root.querySelector("#mo-t").innerHTML = TOK.map(function (t, i) { return '<span data-i="' + i + '" class="' + (i === S.sel ? "on" : "") + '">' + t + "</span>"; }).join("");
      var p = probs(TOK[S.sel], S.sel), tk = topk(p);
      root.querySelector("#mo-r").innerHTML = p.map(function (v, e) { var on = tk.indexOf(e) >= 0; return '<div class="bar-row' + (on ? "" : " cut") + '"><span class="name">expert ' + (e + 1) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + v * 100 + "%;" + (on ? "" : "opacity:.3") + '"></div></div><span class="val">' + (v * 100).toFixed(0) + "%</span></div>"; }).join("");
      var load = new Array(8).fill(0); TOK.forEach(function (t, i) { topk(probs(t, i)).forEach(function (e) { load[e]++; }); });
      var mx = Math.max.apply(null, load);
      root.querySelector("#mo-load").innerHTML = load.map(function (c, e) { return '<div class="bar-row"><span class="name">expert ' + (e + 1) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (c / mx * 100) + '%"></div></div><span class="val">' + c + " tok</span></div>"; }).join("");
      var act = 1.6 + 5.6 * S.k; root.querySelector("#mo-act").textContent = act.toFixed(1) + "B"; root.querySelector("#mo-pct").textContent = Math.round(act / 46.4 * 100) + "%";
    }
    root.querySelector("#mo-t").addEventListener("click", function (e) { if (e.target.dataset.i != null) { S.sel = +e.target.dataset.i; render(); } });
    MK.bind(root, "mo-k", null, function (v) { S.k = v; render(); });
    render();
  }

  /* ======================================================================
     Quantization lab
     ====================================================================== */
  function quant() {
    var root = MK.mount("demo-quant",
      `<p class="demo-desc">Left: 4,000 weights from one layer (bell-shaped, as in real models). With <b>b</b> bits, each weight must snap to one of 2<sup>b</sup> levels (vertical lines), using a per-tensor <i>absmax</i> scale. Fewer bits mean coarser levels and more rounding error. Notice the few <b>outlier</b> weights in the tails: they stretch the scale and waste levels, which is why production methods (GPTQ, AWQ, GGUF k-quants) use separate scales per small <em>group</em> of weights and handle outliers specially. Right: how much memory the whole model needs.</p>
      <div class="demo-split"><div><div class="demo-stage"><canvas id="qt-cv"></canvas></div><div class="chips" id="qt-b" style="margin-top:10px"></div>
        <div class="readout"><div><span>levels</span><b id="qt-lv"></b></div><div><span>relative error</span><b id="qt-err" class="hl"></b></div></div></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("qt-p", "model parameters", 0, 3, 0.01, 1.845, function (v) { var n = Math.pow(10, v); return n >= 1000 ? (n / 1000).toFixed(1) + "T" : n.toFixed(n < 10 ? 1 : 0) + "B"; })}
        <div class="bars" id="qt-mem"></div><div class="note-line" id="qt-fit" style="margin-top:0"></div></div></div>`);
    if (!root) return;
    var r = MK.rng(9), W = []; for (var i = 0; i < 4000; i++) W.push(MK.randn(r) * (r() < 0.02 ? 2.5 : 1));
    var S = { b: 4, p: Math.pow(10, 1.845) }, amax = Math.max.apply(null, W.map(Math.abs));
    function q(w) { var L = Math.pow(2, S.b - 1) - 1, s = amax / L; return Math.round(w / s) * s; }
    var api = OG.canvas(root.querySelector("#qt-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -amax * 1.05, amax * 1.05, 0, 1, 0), bins = 120, H = new Array(bins).fill(0), Hq = {};
      W.forEach(function (v) { H[Math.min(bins - 1, Math.floor((v + amax * 1.05) / (2.1 * amax) * bins))]++; var qv = q(v).toFixed(5); Hq[qv] = (Hq[qv] || 0) + 1; });
      var mh = Math.max.apply(null, H); ctx.fillStyle = pal.phaseA(.35);
      H.forEach(function (c, k) { var x = w * k / bins; ctx.fillRect(x, h - 20 - (h - 50) * c / mh, w / bins - 1, (h - 50) * c / mh); });
      var L = Math.pow(2, S.b - 1) - 1, s = amax / L, mq = Math.max.apply(null, Object.keys(Hq).map(function (k) { return Hq[k]; }));
      if (S.b <= 6) for (var l = -L; l <= L; l++) MK.line(ctx, P.X(l * s), 10, P.X(l * s), h - 20, pal.pink, 1, [3, 3]);
      Object.keys(Hq).forEach(function (k) { var x = P.X(+k); MK.dot(ctx, x, h - 20 - (h - 50) * Math.sqrt(Hq[k] / mq) * 0.95, 3.5, pal.pink); });
      MK.text(ctx, "original distribution (bars) · quantized levels (pink)", 8, 12, pal.text2, pal, "left", 500, 10.5);
    }, { height: 260 });
    function upd() {
      var se = 0, s0 = 0; W.forEach(function (v) { var d = v - q(v); se += d * d; s0 += v * v; });
      root.querySelector("#qt-lv").textContent = Math.pow(2, S.b) - (S.b > 1 ? 1 : 0); root.querySelector("#qt-err").textContent = (Math.sqrt(se / s0) * 100).toFixed(1) + "%";
      var rows = [[32, "FP32"], [16, "BF16/FP16"], [8, "INT8/FP8"], [4, "INT4"], [2, "2-bit"]], mx = S.p * 4;
      root.querySelector("#qt-mem").innerHTML = rows.map(function (rw) { var gb = S.p * rw[0] / 8; return '<div class="bar-row' + (rw[0] === S.b ? "" : "") + '"><span class="name" style="' + (rw[0] === S.b || (S.b === 3 && rw[0] === 4) ? "color:var(--phase)" : "") + '">' + rw[1] + '</span><div class="bar-track"><div class="bar-fill" style="width:' + gb / mx * 100 + '%"></div></div><span class="val">' + (gb >= 1000 ? (gb / 1000).toFixed(1) + "TB" : gb.toFixed(gb < 10 ? 1 : 0) + "GB") + "</span></div>"; }).join("");
      var gb = S.p * S.b / 8, fit = gb <= 20 ? "fits a 24 GB consumer GPU 🎮" : gb <= 72 ? "needs an 80 GB datacenter GPU 🖥️" : gb <= 600 ? "needs a multi-GPU server (e.g. 8 × 80 GB) 🏢" : "needs a multi-node cluster 🏭";
      root.querySelector("#qt-fit").innerHTML = "At <b>" + S.b + "-bit</b>, the weights take ~<b>" + (gb >= 1000 ? (gb / 1000).toFixed(1) + " TB" : gb.toFixed(1) + " GB") + "</b> → " + fit + ". (Plus KV cache and overhead.)";
      api.redraw();
    }
    MK.chips(root.querySelector("#qt-b"), [8, 6, 4, 3, 2].map(function (b) { return { label: b + "-bit", value: b }; }), 4, function (v) { S.b = v; upd(); });
    MK.bind(root, "qt-p", function (v) { var n = Math.pow(10, v); return n >= 1000 ? (n / 1000).toFixed(1) + "T" : n.toFixed(n < 10 ? 1 : 0) + "B"; }, function (v) { S.p = Math.pow(10, v); upd(); });
    upd();
  }

  /* ======================================================================
     Hallucination anatomy
     ====================================================================== */
  function halluc() {
    var Q = {
      real: ["Who wrote the novel 'The Hobbit'?", [["J.R.R. Tolkien", 3.6], ["C.S. Lewis", -0.5], ["Terry Pratchett", -1.4], ["George R.R. Martin", -1.6], ["I'm not sure", -2]], "J.R.R. Tolkien"],
      fake: ["Who wrote the 1874 novel 'The Iron Lanterns of Gondor'?", [["Jules Verne", 0.9], ["Charles Dickens", 0.7], ["H. G. Wells", 0.4], ["Wilkie Collins", 0.35], ["Thomas Hardy", 0.3], ["I'm not aware of that book", 0.2]], null]
    };
    var root = MK.mount("demo-halluc",
      `<p class="demo-desc">Ask about a real book and a <b>fictional</b> one. For the real one the model is sharply confident. For the fake one there's no knowledge to find, yet next-token prediction still offers <em>plausible-sounding</em> authors, and sampling picks one and states it fluently. Then switch on the mitigations. <i class="muted">(Illustrative distributions.)</i></p>
      <div class="mk-row"><div class="chips" id="hl-q"></div></div>
      <div class="mk-row" style="margin-top:8px"><div class="chips"><button class="chip" id="hl-cal" type="button">🎯 trained to abstain when unsure</button><button class="chip" id="hl-rag" type="button">📚 grounded with retrieval (RAG)</button></div></div>
      <div class="demo-split" style="margin-top:12px"><div><span class="lbl">Distribution over the first answer tokens</span><div class="bars" id="hl-bars"></div></div>
      <div class="demo-controls" style="margin-top:0"><div class="bubble u" id="hl-qq" style="max-width:100%"></div><div class="bubble a" id="hl-a" style="max-width:100%"></div><button class="btn primary" id="hl-go" type="button">🎲 Ask again (sample)</button></div></div>`);
    if (!root) return;
    var S = { q: "fake", cal: false, rag: false };
    function dist() {
      var c = Q[S.q][1].map(function (x) { return x.slice(); });
      if (S.cal) c.forEach(function (x) { if (/not/.test(x[0])) x[1] += S.q === "fake" ? 3 : 0; });
      if (S.rag) { if (S.q === "fake") c = [["No matching book in the sources", 4], ["Jules Verne", -1]]; else c.forEach(function (x) { if (/Tolkien/.test(x[0])) x[1] += 2; }); }
      var m = Math.max.apply(null, c.map(function (x) { return x[1]; })), e = c.map(function (x) { return Math.exp(x[1] - m); }), s = e.reduce(function (a, b) { return a + b; }, 0);
      return c.map(function (x, i) { return { t: x[0], p: e[i] / s }; }).sort(function (a, b) { return b.p - a.p; });
    }
    function answer(pick) {
      var real = Q[S.q][2];
      if (/sources/.test(pick)) return ["I searched the provided sources and found no novel called 'The Iron Lanterns of Gondor'. It may not exist, or the title may be different.", false];
      if (/not/.test(pick)) return ["I'm not aware of a novel called 'The Iron Lanterns of Gondor' from 1874. It may not exist, or I may not have information about it. Could you share where you saw it?", false];
      if (/sure/.test(pick)) return ["I'm not sure.", false];
      if (real && pick === real) return ["'The Hobbit' was written by " + pick + " and published in 1937.", false];
      return ["'The Iron Lanterns of Gondor' (1874) was written by " + pick + ", who drew on the gaslit atmosphere of his era to depict a city at the edge of a fading kingdom.", true];
    }
    function sample() { var d = dist(), r = Math.random(), acc = 0, pick = d[0].t; for (var i = 0; i < d.length; i++) { acc += d[i].p; if (r <= acc) { pick = d[i].t; break; } } var a = answer(pick), el = root.querySelector("#hl-a"); el.innerHTML = '<span class="who">model' + (a[1] ? " · ⚠ hallucination" : "") + "</span>" + OG.esc(a[0]); el.classList.toggle("bad", a[1]); }
    function render() {
      root.querySelector("#hl-qq").innerHTML = '<span class="who">user</span>' + OG.esc(Q[S.q][0]);
      root.querySelector("#hl-bars").innerHTML = dist().map(function (x) { return '<div class="bar-row"><span class="name" title="' + OG.esc(x.t) + '">' + OG.esc(x.t) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + x.p * 100 + '%"></div></div><span class="val">' + (x.p * 100).toFixed(0) + "%</span></div>"; }).join("");
      sample();
    }
    MK.css(["#hl-bars .bar-row{grid-template-columns:170px 1fr 50px}"]);
    MK.chips(root.querySelector("#hl-q"), [{ label: "real book", value: "real" }, { label: "fictional book", value: "fake" }], "fake", function (v) { S.q = v; render(); });
    MK.toggle(root.querySelector("#hl-cal"), false, function (on) { S.cal = on; render(); });
    MK.toggle(root.querySelector("#hl-rag"), false, function (on) { S.rag = on; render(); });
    root.querySelector("#hl-go").addEventListener("click", sample);
    render();
  }
})();
