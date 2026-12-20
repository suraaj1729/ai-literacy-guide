/* ==========================================================================
   Spring AI in Depth · Chapter 5 · Spring AI in Production — demos
   Retry Timeline: the retry rules of the Anthropic Java SDK 3.18.0 (inside
   Spring AI 2.1.1's Anthropic module): retry on 408/409/429/5xx and I/O
   errors, honour retry-after, else wait min(0.5·2^(n−1), 8) s × (1 − 0.25u).
   Measured totals (Prod1.java) are shown when the settings match the run.
   Cost and Cache Calculator: list prices as of December 2026; cache writes
   1.25× (5 min) or 2× (1 h) input, reads 0.05×; minimum prefix 512 tokens.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Retries (pure) ---------- */
  var SCENARIOS = [
    { key: "429", label: "429, retry-after 1 s, then OK", fails: 1, status: 429, retryAfter: 1000, slow: false, retryable: true, exc: "RateLimitException",
      measured: { 2: { attempts: 2, ms: 1037 }, 0: { attempts: 1, ms: 17 } } },
    { key: "529", label: "529 overloaded, every attempt", fails: 99, status: 529, retryAfter: 0, slow: false, retryable: true, exc: "OverloadedException",
      measured: { 2: { attempts: 3, ms: 1374 }, 0: { attempts: 1, ms: 14 } } },
    { key: "500", label: "500 once, then OK", fails: 1, status: 500, retryAfter: 0, slow: false, retryable: true, exc: "InternalServerException",
      measured: { 2: { attempts: 2, ms: 455 }, 0: { attempts: 1, ms: 10 } } },
    { key: "400", label: "400 bad request", fails: 99, status: 400, retryAfter: 0, slow: false, retryable: false, exc: "BadRequestException",
      measured: { 2: { attempts: 1, ms: 16 }, 0: { attempts: 1, ms: 13 } } },
    { key: "401", label: "401 wrong API key", fails: 99, status: 401, retryAfter: 0, slow: false, retryable: false, exc: "UnauthorizedException",
      measured: { 2: { attempts: 1, ms: 11 }, 0: { attempts: 1, ms: 9 } } },
    { key: "slow", label: "reply takes 3 s", fails: 99, status: 0, retryAfter: 0, slow: true, replyMs: 3000, retryable: true, exc: "AnthropicIoException",
      measured: { 2: { attempts: 3, ms: 7273 }, 0: { attempts: 1, ms: 2012 } } }
  ];
  function backoffBase(n) { return Math.min(0.5 * Math.pow(2, n - 1), 8) * 1000; }
  /* Fast replies are drawn as taking 0 ms; a slow reply takes min(replyMs, timeout). */
  function simulate(sc, maxRetries, timeoutMs) {
    var steps = [], t = 0, tMax = 0, n = 0, outcome = null;
    while (true) {
      var dur = sc.slow ? Math.min(sc.replyMs, timeoutMs) : 0;
      var failed = sc.slow ? sc.replyMs > timeoutMs : n < sc.fails;
      steps.push({ kind: "attempt", n: n + 1, ok: !failed, dur: dur, label: failed ? (sc.slow ? "timeout" : String(sc.status)) : (sc.slow ? "200 after " + (sc.replyMs / 1000) + " s" : "200") });
      t += dur; tMax += dur;
      if (!failed) { outcome = "ok"; break; }
      if (!sc.retryable || n >= maxRetries) { outcome = sc.exc; break; }
      n++;
      var w = sc.retryAfter > 0 ? { min: sc.retryAfter, max: sc.retryAfter, from: "retry-after" } : { min: 0.75 * backoffBase(n), max: backoffBase(n), from: "backoff" };
      steps.push({ kind: "wait", n: n, min: w.min, max: w.max, from: w.from });
      t += w.min; tMax += w.max;
    }
    return { steps: steps, attempts: steps.filter(function (s) { return s.kind === "attempt"; }).length, outcome: outcome, totalMin: t, totalMax: tMax };
  }

  /* ---------- Cost (pure) ---------- */
  var MODELS = { opus: { label: "Claude Opus 5.5", in: 4, out: 20 }, sonnet: { label: "Claude Sonnet 5.5", in: 2, out: 10 } };
  var MIN_PREFIX = 512;
  /* prefix: cached prefix tokens; fresh: new input per request; out: output per request;
     n: requests; gapMin: minutes between requests; ttlMin: 5 or 60. Returns dollars. */
  function cost(model, prefix, fresh, out, n, gapMin, ttlMin) {
    var m = MODELS[model], M = 1e6;
    var plain = { input: n * (prefix + fresh) * m.in / M, write: 0, read: 0, output: n * out * m.out / M };
    var cacheable = prefix >= MIN_PREFIX && n > 0;
    var writes = !cacheable ? 0 : (gapMin > ttlMin ? n : 1);
    var reads = !cacheable ? 0 : n - writes;
    var wMul = ttlMin >= 60 ? 2 : 1.25;
    var cached = {
      input: (cacheable ? n * fresh : n * (prefix + fresh)) * m.in / M,
      write: writes * prefix * m.in * wMul / M,
      read: reads * prefix * m.in * 0.05 / M,
      output: n * out * m.out / M
    };
    function sum(o) { return o.input + o.write + o.read + o.output; }
    return { plain: plain, cached: cached, plainTotal: sum(plain), cachedTotal: sum(cached), writes: writes, reads: reads, cacheable: cacheable };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SCENARIOS: SCENARIOS, simulate: simulate, backoffBase: backoffBase, cost: cost, MODELS: MODELS };
    return;
  }

  /* ====================================================================== */
  MK.css([
    ".rt-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".rt-row .lbl{font-size:12.5px;color:var(--muted);min-width:6.5em}",
    ".rt-line{position:relative;height:34px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2);overflow:hidden;margin:6px 0 4px}",
    ".rt-seg{position:absolute;top:5px;bottom:5px;border-radius:6px;font-size:11px;line-height:22px;padding:0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text)}",
    ".rt-seg.ok{background:rgba(var(--phase-rgb),.35);border:1px solid rgb(var(--phase-rgb))}",
    ".rt-seg.fail{background:rgba(239,68,68,.18);border:1px solid var(--red)}",
    ".rt-seg.wait{background:repeating-linear-gradient(45deg,rgba(var(--phase-rgb),.10) 0 6px,transparent 6px 12px);border:1px dashed var(--border);color:var(--muted)}",
    ".rt-seg.jit{background:rgba(245,158,11,.18);border:1px dashed var(--amber,#f59e0b)}",
    ".rt-axis{display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:11px;color:var(--muted)}",
    ".rt-steps{font-family:var(--font-mono);font-size:12px;line-height:1.6;padding:8px 12px;border-radius:10px;background:var(--bg-2);border:1px solid var(--border);margin-top:10px;white-space:pre-wrap}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0}",
    ".cc-bars{display:flex;flex-direction:column;gap:8px;margin:16px 0 8px}",
    "#demo-retry .readout b,#demo-cache .readout b{overflow-wrap:anywhere}",
    ".cc-bar{display:grid;grid-template-columns:7.5em 1fr 6.5em;gap:10px;align-items:center;font-size:13px}",
    ".cc-track{display:flex;height:22px;border-radius:6px;overflow:hidden;background:var(--bg-2);border:1px solid var(--border)}",
    ".cc-track i{display:block;height:100%}",
    ".cc-in{background:rgba(var(--phase-rgb),.55)}",
    ".cc-w{background:rgba(245,158,11,.65)}",
    ".cc-r{background:rgba(56,189,248,.65)}",
    ".cc-o{background:rgba(192,132,252,.6)}",
    ".cc-sum{font-family:var(--font-mono);text-align:right}",
    ".cc-legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted)}",
    ".cc-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}",
    "@media (max-width:640px){.cc-bar{grid-template-columns:1fr;gap:3px}.cc-sum{text-align:left}}"
  ]);
  function fmtMs(ms) { return ms >= 1000 ? (ms / 1000).toFixed(ms >= 100000 ? 0 : ms >= 10000 ? 1 : 2) + " s" : Math.round(ms) + " ms"; }
  function range(a, b) { return Math.abs(a - b) < 1 ? fmtMs(a) : fmtMs(a) + " – " + fmtMs(b); }
  function usd(x) { return x >= 100 ? "$" + x.toFixed(0) : x >= 1 ? "$" + x.toFixed(2) : x >= 0.01 ? "$" + x.toFixed(3) : "$" + x.toFixed(5); }

  /* ======================================================================
     Retry Timeline
     ====================================================================== */
  function retryLab() {
    var root = MK.mount("demo-retry",
      `<p class="demo-desc">Pick a failure and the client settings, and see what the Anthropic Java SDK inside Spring AI does: each attempt, each wait, and how long the caller waits in total. Waits without a <code>retry-after</code> header have random jitter, so they are drawn as a range: the striped part is always waited, the amber part sometimes. When the settings match a real run (timeout 2 s, max-retries 2 or 0), the measured time is shown next to the prediction.</p>
       <div class="rt-row"><span class="lbl">failure</span><span id="rt-s"></span></div>
       <div class="demo-split"><div>${MK.slider("rt-r", "spring.ai.anthropic.max-retries", 0, 5, 1, 2)}</div><div>${MK.slider("rt-t", "timeout", 1, 10, 0.5, 2, function (v) { return v + " s"; })}</div></div>
       <div class="rt-line" id="rt-line"></div>
       <div class="rt-axis" id="rt-axis"></div>
       <div class="readout"><div><span>attempts</span><b id="rt-a" class="hl"></b></div><div><span>caller waits</span><b id="rt-tot"></b></div><div><span>result</span><b id="rt-o"></b></div><div><span>measured</span><b id="rt-m"></b></div></div>
       <div class="rt-steps" id="rt-steps"></div>
       <p class="sb-msg" id="rt-msg" aria-live="polite"></p>`);
    if (!root) return;
    var si = 1, maxR = 2, tSec = 2;
    MK.chips(root.querySelector("#rt-s"), SCENARIOS.map(function (s, i) { return { label: s.label, value: i }; }), si, function (v) { si = v; draw(); });
    MK.bind(root, "rt-r", null, function (v) { maxR = v; draw(); });
    MK.bind(root, "rt-t", function (v) { return v + " s"; }, function (v) { tSec = v; draw(); });
    function draw() {
      var sc = SCENARIOS[si], r = simulate(sc, maxR, tSec * 1000);
      var total = Math.max(r.totalMax, 1), html = "", x = 0, MINW = 1.2;
      r.steps.forEach(function (s) {
        if (s.kind === "attempt") {
          var w = Math.max(MINW, s.dur / total * 100);
          html += '<div class="rt-seg ' + (s.ok ? "ok" : "fail") + '" style="left:' + x + "%;width:" + w + '%" title="attempt ' + s.n + ": " + s.label + '">' + (s.dur > 0 ? "#" + s.n + " " + s.label : "") + "</div>";
          x += s.dur / total * 100;
        } else {
          var wMin = s.min / total * 100, wJ = (s.max - s.min) / total * 100;
          html += '<div class="rt-seg wait" style="left:' + x + "%;width:" + wMin + '%" title="wait before retry ' + s.n + '">wait ' + s.n + "</div>";
          if (wJ > 0) html += '<div class="rt-seg jit" style="left:' + (x + wMin) + "%;width:" + wJ + '%" title="jitter"></div>';
          x += (s.max) / total * 100;
        }
      });
      root.querySelector("#rt-line").innerHTML = html;
      root.querySelector("#rt-axis").innerHTML = "<span>0</span><span>" + fmtMs(total / 2) + "</span><span>" + fmtMs(total) + "</span>";
      root.querySelector("#rt-a").textContent = r.attempts;
      root.querySelector("#rt-tot").textContent = range(r.totalMin, r.totalMax);
      root.querySelector("#rt-o").textContent = r.outcome === "ok" ? "answer returned" : r.outcome;
      var m = tSec === 2 && sc.measured[maxR];
      root.querySelector("#rt-m").textContent = m ? m.attempts + " attempts, " + fmtMs(m.ms) : "not run with these settings";
      var lines = [];
      r.steps.forEach(function (s) {
        if (s.kind === "attempt") lines.push("attempt " + s.n + ": " + (s.ok ? "OK, " : "") + s.label + (s.dur ? " (" + fmtMs(s.dur) + ")" : ""));
        else lines.push("  wait " + range(s.min, s.max) + (s.from === "retry-after" ? "  (retry-after header)" : "  (min(0.5·2^" + (s.n - 1) + ", 8) s × 0.75–1)"));
      });
      root.querySelector("#rt-steps").textContent = lines.join("\n");
      var msg;
      if (!sc.retryable) msg = sc.status + " is not retried: the same request would fail the same way. Fix the request or the key; alert on it.";
      else if (r.outcome === "ok") msg = "Recovered after " + (r.attempts - 1) + " retr" + (r.attempts === 2 ? "y" : "ies") + ". The caller only saw a slower answer.";
      else if (sc.slow) msg = "Every attempt hit the " + tSec + " s timeout, so retries only made the caller wait longer: (max-retries + 1) × timeout + waits. Raise the timeout above the longest answer, or lower the retries.";
      else msg = "Retries exhausted: " + sc.exc + " reaches your code after " + range(r.totalMin, r.totalMax) + ". Time for a fallback model or a clear error message.";
      if (sc.slow && r.outcome === "ok") msg = "With a timeout above 3 s the first attempt succeeds. The timeout must cover your longest expected answer.";
      root.querySelector("#rt-msg").textContent = msg;
    }
    draw();
  }

  /* ======================================================================
     Cost and Cache Calculator
     ====================================================================== */
  function cacheLab() {
    var root = MK.mount("demo-cache",
      `<p class="demo-desc">A run of requests that share the same prefix (system prompt, tools, documents): set its size, how many requests there are and how far apart, and compare the bill with and without prompt caching. A cache read refreshes the cache's lifetime, so requests closer together than the lifetime keep it alive; requests further apart write it again every time.</p>
       <div class="rt-row"><span class="lbl">model</span><span id="cc-m"></span></div>
       <div class="rt-row"><span class="lbl">cache lifetime</span><span id="cc-ttl"></span></div>
       <div class="demo-split"><div>${MK.slider("cc-p", "shared prefix (tokens)", 0, 20000, 250, 6000, function (v) { return v.toLocaleString("en-US"); })}</div><div>${MK.slider("cc-f", "new input per request", 0, 5000, 50, 200, function (v) { return v.toLocaleString("en-US"); })}</div></div>
       <div class="demo-split"><div>${MK.slider("cc-o", "output per request", 0, 2000, 50, 300, function (v) { return v.toLocaleString("en-US"); })}</div><div>${MK.slider("cc-n", "requests", 1, 200, 1, 50)}</div></div>
       <div>${MK.slider("cc-g", "minutes between requests", 0.1, 90, 0.1, 0.1, function (v) { return v < 1 ? Math.round(v * 60) + " s" : v.toFixed(1) + " min"; })}</div>
       <div class="cc-bars" id="cc-bars"></div>
       <div class="cc-legend"><span><i class="cc-in"></i>input</span><span><i class="cc-w"></i>cache writes</span><span><i class="cc-r"></i>cache reads</span><span><i class="cc-o"></i>output</span></div>
       <div class="readout"><div><span>without caching</span><b id="cc-pl"></b></div><div><span>with caching</span><b id="cc-ca" class="hl"></b></div><div><span>saving</span><b id="cc-sv"></b></div><div><span>writes / reads</span><b id="cc-wr"></b></div></div>
       <p class="sb-msg" id="cc-msg" aria-live="polite"></p>`);
    if (!root) return;
    var model = "opus", ttl = 5, prefix = 6000, fresh = 200, out = 300, n = 50, gap = 0.1;
    MK.chips(root.querySelector("#cc-m"), [{ label: "Claude Opus 5.5", value: "opus" }, { label: "Claude Sonnet 5.5", value: "sonnet" }], model, function (v) { model = v; draw(); });
    MK.chips(root.querySelector("#cc-ttl"), [{ label: "5 minutes (write 1.25×)", value: 5 }, { label: "1 hour (write 2×)", value: 60 }], ttl, function (v) { ttl = v; draw(); });
    MK.bind(root, "cc-p", function (v) { return v.toLocaleString("en-US"); }, function (v) { prefix = v; draw(); });
    MK.bind(root, "cc-f", function (v) { return v.toLocaleString("en-US"); }, function (v) { fresh = v; draw(); });
    MK.bind(root, "cc-o", function (v) { return v.toLocaleString("en-US"); }, function (v) { out = v; draw(); });
    MK.bind(root, "cc-n", null, function (v) { n = v; draw(); });
    MK.bind(root, "cc-g", function (v) { return v < 1 ? Math.round(v * 60) + " s" : v.toFixed(1) + " min"; }, function (v) { gap = Math.round(v * 10) / 10; draw(); });
    function bar(label, parts, total, max) {
      function seg(cls, v) { return v > 0 ? '<i class="' + cls + '" style="width:' + (v / max * 100) + '%" title="' + usd(v) + '"></i>' : ""; }
      return '<div class="cc-bar"><span>' + label + '</span><div class="cc-track">' + seg("cc-in", parts.input) + seg("cc-w", parts.write) + seg("cc-r", parts.read) + seg("cc-o", parts.output) + '</div><span class="cc-sum">' + usd(total) + "</span></div>";
    }
    function draw() {
      var c = cost(model, prefix, fresh, out, n, gap, ttl), max = Math.max(c.plainTotal, c.cachedTotal, 1e-9);
      root.querySelector("#cc-bars").innerHTML = bar("no cache", c.plain, c.plainTotal, max) + bar("with cache", c.cached, c.cachedTotal, max);
      root.querySelector("#cc-pl").textContent = usd(c.plainTotal);
      root.querySelector("#cc-ca").textContent = usd(c.cachedTotal);
      var sv = c.plainTotal > 0 ? (1 - c.cachedTotal / c.plainTotal) * 100 : 0;
      root.querySelector("#cc-sv").textContent = (sv >= 0 ? "" : "+") + Math.abs(sv).toFixed(0) + "%" + (sv < 0 ? " more" : "");
      root.querySelector("#cc-wr").textContent = c.writes + " / " + c.reads;
      var msg;
      if (!c.cacheable && prefix > 0) msg = "A prefix of " + prefix + " tokens is below the 512-token minimum: the API silently does not cache it, even though Spring AI still sends the breakpoint. You pay the normal price.";
      else if (prefix === 0) msg = "No shared prefix, nothing to cache.";
      else if (gap > ttl) msg = "Requests are " + (gap < 1 ? Math.round(gap * 60) + " s" : gap.toFixed(1) + " min") + " apart, longer than the " + (ttl === 5 ? "5-minute" : "1-hour") + " lifetime: the cache expires between requests and every request writes it again at " + (ttl === 5 ? "1.25×" : "2×") + " the input price. " + (ttl === 5 && gap <= 60 ? "Switch to the 1-hour cache." : "Caching only costs more here.");
      else if (n === 1) msg = "A single request only writes the cache: it costs more than no caching. Caching pays from the " + (ttl === 5 ? "second" : "third") + " request within the lifetime.";
      else if (ttl === 60 && n === 2) msg = "With the 1-hour cache, two requests cost 2 + 0.05 = 2.05 prefix units against 2 without caching: it pays from the third request.";
      else msg = "One write and " + c.reads + " reads at 5% of the input price. " + (c.cached.output / c.cachedTotal > 0.5 ? "Output is now most of the bill: shorter answers are the next lever." : "The remaining cost is mostly new input and output.");
      root.querySelector("#cc-msg").textContent = msg;
    }
    draw();
  }

  OG.onReady(function () { retryLab(); cacheLab(); });
})();
