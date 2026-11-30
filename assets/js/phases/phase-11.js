/* ==========================================================================
   Phase 11 · Fine-Tuning — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); };
  MK.css([
    ".qrow{display:grid;grid-template-columns:minmax(0,260px) 1fr;gap:12px;align-items:center;padding:8px 0;border-bottom:1px dashed var(--border)}",
    ".qrow:last-child{border-bottom:0}.qrow > span{font-size:14px;color:var(--text)}",
    "@media(max-width:720px){.qrow{grid-template-columns:1fr}}",
    ".rec{padding:16px 18px;border-radius:14px;border:1px solid var(--phase);background:rgba(var(--phase-rgb),.08);margin-top:14px}",
    ".rec h5{margin:0 0 6px;font:700 18px/1.3 var(--font-display);color:var(--text)}",
    ".rec p{margin:0;font-size:14.5px}",
    ".stackbar{display:flex;height:34px;border-radius:9px;overflow:hidden;border:1px solid var(--border);background:var(--solid)}",
    ".stackbar i{display:block;height:100%;transition:width .35s}",
    ".mrow{display:grid;grid-template-columns:90px 1fr 80px;gap:10px;align-items:center;margin:8px 0;font:600 13px/1 var(--font-mono)}",
    ".mrow .v{text-align:right;color:var(--text)}",
    ".fits{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}",
    ".fits span{padding:6px 10px;border-radius:8px;font:600 12px/1 var(--font-mono);border:1px solid var(--border)}",
    ".fits span.y{border-color:var(--green);color:var(--green)}.fits span.n{color:var(--faint);text-decoration:line-through}",
    ".lr-wrap{display:flex;align-items:flex-end;justify-content:center;gap:18px;flex-wrap:wrap;padding:16px}",
    ".lr-wrap figure{margin:0;text-align:center}.lr-wrap figcaption{font:600 11.5px/1.4 var(--font-mono);color:var(--muted);margin-top:6px}",
    ".lr-box{border-radius:6px;border:2px solid var(--border-strong);transition:all .3s}",
    ".heat-row{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;padding:12px}",
    ".heat-row canvas{border-radius:8px;border:1px solid var(--border-strong);image-rendering:pixelated;display:block}",
    ".heat-row figure{margin:0;text-align:center}",
    ".heat-row figcaption{font:600 11.5px/1.4 var(--font-mono);color:var(--muted);margin-top:6px}",
    ".doc-row{display:grid;grid-template-columns:1fr 190px 28px;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;background:var(--solid);border:1px solid var(--border);margin:6px 0}",
    ".doc-row code{font-size:12px;white-space:pre-wrap;word-break:break-word;color:var(--text-2)}",
    ".doc-row.ok{border-color:var(--green)}.doc-row.no{border-color:var(--red)}",
    "@media(max-width:720px){.doc-row{grid-template-columns:1fr}}"
  ]);
  OG.onReady(function () { decide(); mem(); lora(); doctor(); curves(); });

  /* ======================================================================
     Decision helper
     ====================================================================== */
  function decide() {
    var Q = [
      ["gap", "What's the main gap?", [["knowledge", "missing / private knowledge"], ["format", "inconsistent format or style"], ["skill", "weak at a specialized task"], ["cost", "too slow or too expensive"]]],
      ["change", "How often does it change?", [["often", "weekly or more"], ["rarely", "rarely"]]],
      ["data", "Labeled examples available?", [["none", "none yet"], ["few", "~100"], ["many", "1,000+"]]],
      ["prompt", "Tried a strong prompt with examples?", [["no", "not yet"], ["yes", "yes, still not good enough"]]]
    ];
    var root = MK.mount("demo-decide", `<p class="demo-desc">Answer four questions about your problem and get a recommendation with reasoning, following the escalation ladder above.</p><div id="dc-q"></div><div id="dc-r"></div>`);
    if (!root) return;
    var A = { gap: "format", change: "rarely", data: "many", prompt: "yes" };
    var q = root.querySelector("#dc-q");
    Q.forEach(function (x) { var row = OG.el("div", { class: "qrow" }, "<span>" + x[1] + '</span><div class="chips"></div>'); MK.chips(row.querySelector(".chips"), x[2].map(function (o) { return { label: o[1], value: o[0] }; }), A[x[0]], function (v) { A[x[0]] = v; rec(); }); q.appendChild(row); });
    function rec() {
      var t, d;
      if (A.gap === "knowledge") { t = "📚 Use RAG, not fine-tuning"; d = "Knowledge belongs in retrieval: it's updatable, citeable and permission-aware (Phase 8). Fine-tuning learns facts unreliably" + (A.change === "often" ? ", and your data changes often, so you'd be retraining constantly." : "."); }
      else if (A.prompt === "no") { t = "✍️ Start with prompt engineering"; d = "Write clear instructions with a few diverse examples and measure on an eval set (Phases 7 and 12). Many format and style issues disappear here, at zero training cost."; }
      else if (A.change === "often") { t = "🧩 Keep it in the prompt (or a template)"; d = "Behavior that changes weekly is cheaper to manage as prompt or config than as model weights you must retrain each time."; }
      else if (A.gap === "cost") { t = A.data === "none" ? "🧪 Distill with synthetic data" : "⚗️ Distill into a smaller model"; d = (A.data === "none" ? "Have your current large model label a few thousand real inputs (check its terms of use), review samples, then " : "Use your labeled data (plus large-model labels if needed) to ") + "LoRA-fine-tune a small model. Ship only if it matches quality on the held-out test set at a much lower cost and latency."; }
      else if (A.data === "none") { t = "🗂️ Collect data first"; d = "Fine-tuning needs examples. Log real inputs, write labeling guidelines, and gather a few hundred high-quality examples. Meanwhile, keep improving the prompt."; }
      else if (A.data === "few") { t = "🎯 Try few-shot first, fine-tune cautiously"; d = "~100 examples can work for narrow format tasks (LoRA, 1–3 epochs), but evaluate carefully for overfitting. More diverse data usually pays off more than more epochs."; }
      else { t = "🎛️ Fine-tune with LoRA/QLoRA"; d = "A stable task, a measured gap after good prompting, and 1,000+ examples: the sweet spot for supervised fine-tuning. Start with QLoRA on a small model, compare against your prompt baseline, and check for regressions."; }
      root.querySelector("#dc-r").innerHTML = '<div class="rec"><h5>' + t + "</h5><p>" + d + "</p></div>";
    }
    rec();
  }

  /* ======================================================================
     Training memory calculator
     ====================================================================== */
  function mem() {
    var root = MK.mount("demo-mem",
      `<p class="demo-desc">Approximate GPU memory to fine-tune a model of a given size. Full fine-tuning stores gradients and optimizer states for every weight; LoRA freezes the base (no gradients or optimizer states for it) and trains ~0.5% extra parameters; QLoRA also stores the frozen base in 4-bit. <i class="muted">(Rules of thumb; activations depend heavily on batch size and sequence length.)</i></p>
      <div class="demo-split"><div class="demo-controls" style="margin-top:0">${MK.slider("mm-p", "model size", -0.3, 1.85, 0.01, 0.85, function (v) { var n = Math.pow(10, v); return n.toFixed(n < 10 ? 1 : 0) + "B"; })}<div class="chips" id="mm-m"></div><div class="mk-legend" id="mm-leg"></div></div>
      <div><div class="mrow"><span>total</span><div class="stackbar" id="mm-bar"></div><span class="v" id="mm-tot"></span></div><div id="mm-rows"></div><div class="fits" id="mm-fit"></div></div></div>`);
    if (!root) return;
    var S = { n: Math.pow(10, 0.85), m: "full" }, COL = { weights: "var(--blue)", gradients: "var(--pink)", optimizer: "var(--amber)", adapters: "var(--green)", activations: "var(--violet)" };
    root.querySelector("#mm-leg").innerHTML = Object.keys(COL).map(function (k) { return '<span><i style="background:' + COL[k] + '"></i>' + k + "</span>"; }).join("");
    function parts() {
      var N = S.n, act = 1.5 + 0.12 * N, ad = N * 0.005;
      if (S.m === "full") return { weights: 2 * N, gradients: 2 * N, optimizer: 12 * N, adapters: 0, activations: act * 2 };
      if (S.m === "lora") return { weights: 2 * N, gradients: 0, optimizer: 0, adapters: ad * 16, activations: act };
      return { weights: 0.55 * N, gradients: 0, optimizer: 0, adapters: ad * 16, activations: act };
    }
    function upd() {
      var P = parts(), tot = Object.keys(P).reduce(function (a, k) { return a + P[k]; }, 0);
      root.querySelector("#mm-bar").innerHTML = Object.keys(P).map(function (k) { return '<i style="width:' + (P[k] / tot * 100) + "%;background:" + COL[k] + '" title="' + k + '"></i>'; }).join("");
      root.querySelector("#mm-tot").textContent = tot.toFixed(0) + " GB";
      root.querySelector("#mm-rows").innerHTML = Object.keys(P).filter(function (k) { return P[k] > 0; }).map(function (k) { return '<div class="mrow"><span style="color:' + COL[k] + '">' + k + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (P[k] / tot * 100) + "%;background:" + COL[k] + '"></div></div><span class="v">' + (P[k] < 1 ? P[k].toFixed(2) : P[k].toFixed(1)) + " GB</span></div>"; }).join("");
      root.querySelector("#mm-fit").innerHTML = [["24 GB consumer GPU", 24], ["48 GB workstation GPU", 48], ["80 GB datacenter GPU", 80], ["8 × 80 GB node", 640]].map(function (g) { return '<span class="' + (tot <= g[1] * 0.95 ? "y" : "n") + '">' + (tot <= g[1] * 0.95 ? "✓ " : "") + g[0] + "</span>"; }).join("");
    }
    MK.chips(root.querySelector("#mm-m"), [{ label: "full fine-tuning", value: "full" }, { label: "LoRA (16-bit base)", value: "lora" }, { label: "QLoRA (4-bit base)", value: "qlora" }], "full", function (v) { S.m = v; upd(); });
    MK.bind(root, "mm-p", function (v) { var n = Math.pow(10, v); return n.toFixed(n < 10 ? 1 : 0) + "B"; }, function (v) { S.n = Math.pow(10, v); upd(); });
    upd();
  }

  /* ======================================================================
     LoRA visualizer + real low-rank approximation
     ====================================================================== */
  function jacobiEig(S) {
    var n = S.length, A = S.map(function (r) { return r.slice(); }), V = [];
    for (var i = 0; i < n; i++) { V.push(new Array(n).fill(0)); V[i][i] = 1; }
    for (var sw = 0; sw < 50; sw++) {
      var off = 0; for (var p = 0; p < n; p++) for (var q = p + 1; q < n; q++) off += A[p][q] * A[p][q]; if (off < 1e-14) break;
      for (p = 0; p < n; p++) for (q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue;
        var th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (var k = 0; k < n; k++) { var a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (k = 0; k < n; k++) { a = A[p][k]; b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (k = 0; k < n; k++) { a = V[k][p]; b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
    var idx = A.map(function (_, i) { return i; }).sort(function (x, y) { return A[y][y] - A[x][x]; });
    return { vals: idx.map(function (i) { return A[i][i]; }), vecs: idx.map(function (i) { return V.map(function (r) { return r[i]; }); }) };
  }
  function lora() {
    var DS = [512, 1024, 2048, 4096, 8192];
    var root = MK.mount("demo-lora",
      `<p class="demo-desc"><b>Top:</b> the sizes of the frozen matrix W₀ versus the LoRA factors B and A, drawn to scale. <b>Bottom:</b> a real computation. A 32×32 "weight update" ΔW is built from a few hidden patterns plus noise, and we approximate it with rank-r factors (B·A, via SVD). Watch how a tiny rank already captures most of the structure. That's LoRA's bet.</p>
      <div class="grid-2" style="margin:0"><div><span class="lbl">matrix size d = k</span><div class="chips" id="lo-d"></div></div>${MK.slider("lo-r", "LoRA rank r", 1, 64, 1, 8)}</div>
      <div class="demo-stage" style="margin-top:12px"><div class="lr-wrap" id="lo-viz"></div></div>
      <div class="readout"><div><span>full ΔW params</span><b id="lo-full"></b></div><div><span>LoRA params r·(d+k)</span><b id="lo-lp" class="hl"></b></div><div><span>fraction</span><b id="lo-fr"></b></div></div>
      <div class="demo-stage" style="margin-top:14px"><div class="heat-row"><figure><canvas id="lo-t"></canvas><figcaption>target ΔW (32×32)</figcaption></figure><figure><canvas id="lo-a"></canvas><figcaption id="lo-cap">B·A, rank r</figcaption></figure><figure><canvas id="lo-e"></canvas><figcaption>error</figcaption></figure></div></div>
      <div class="demo-controls">${MK.slider("lo-r2", "rank for the 32×32 example", 1, 12, 1, 2)}<div class="readout" style="margin-top:0"><div><span>params used</span><b id="lo-p2"></b></div><div><span>variance captured</span><b id="lo-v2" class="hl"></b></div></div></div>`);
    if (!root) return;
    var S = { d: 4096, r: 8, r2: 2 };
    var n = 32, rr = MK.rng(5), T = [];
    var u = [0, 1, 2].map(function (k) { var v = []; for (var i = 0; i < n; i++) v.push(Math.sin((i + 1) * (k + 1) * 0.35) + (k === 1 ? (i > 16 ? 0.8 : -0.4) : 0)); return v; });
    var w = [0, 1, 2].map(function (k) { var v = []; for (var i = 0; i < n; i++) v.push(Math.cos((i + 2) * (k + 0.6) * 0.3)); return v; });
    var sc = [1.6, 0.9, 0.45];
    for (var i = 0; i < n; i++) { T.push([]); for (var j = 0; j < n; j++) { var s = 0; for (var k = 0; k < 3; k++) s += sc[k] * u[k][i] * w[k][j]; T[i].push(s + MK.randn(rr) * 0.12); } }
    var TtT = []; for (i = 0; i < n; i++) { TtT.push([]); for (j = 0; j < n; j++) { var z = 0; for (var q = 0; q < n; q++) z += T[q][i] * T[q][j]; TtT[i].push(z); } }
    var E = jacobiEig(TtT), totv = E.vals.reduce(function (a, b) { return a + Math.max(b, 0); }, 0), mx = 0; T.forEach(function (r) { r.forEach(function (v) { mx = Math.max(mx, Math.abs(v)); }); });
    function paint(cv, M) {
      var sc2 = window.innerWidth < 600 ? 3 : 5; cv.width = n; cv.height = n; cv.style.width = n * sc2 + "px"; cv.style.height = n * sc2 + "px";
      var ctx = cv.getContext("2d"), img = ctx.createImageData(n, n), pr = getComputedStyle(document.body).getPropertyValue("--phase-rgb").split(",").map(Number);
      M.forEach(function (row, a) { row.forEach(function (v, b) { var t = OG.clamp(v / mx, -1, 1), kk = (a * n + b) * 4; if (t >= 0) { img.data[kk] = pr[0]; img.data[kk + 1] = pr[1]; img.data[kk + 2] = pr[2]; } else { img.data[kk] = 255; img.data[kk + 1] = 111; img.data[kk + 2] = 174; } img.data[kk + 3] = 30 + 225 * Math.abs(t); }); });
      ctx.putImageData(img, 0, 0);
    }
    function approx(r) { var V = E.vecs.slice(0, r); return T.map(function (row) { var zz = V.map(function (v) { return row.reduce(function (s, x, c) { return s + x * v[c]; }, 0); }); var out = new Array(n).fill(0); V.forEach(function (v, q2) { for (var c = 0; c < n; c++) out[c] += zz[q2] * v[c]; }); return out; }); }
    function upd() {
      var full = S.d * S.d, lp = S.r * (S.d + S.d), scale = 200 / S.d;
      var W = Math.max(30, S.d * scale * 0.9), rw = Math.max(3, S.r * scale * 0.9 * 2);
      root.querySelector("#lo-viz").innerHTML = '<figure><div class="lr-box" style="width:' + W + "px;height:" + W + 'px;background:var(--surface-3)"></div><figcaption>W₀ frozen<br>' + S.d + "×" + S.d + '</figcaption></figure><span class="mat-op">+</span><figure><div class="lr-box" style="width:' + Math.min(rw, W) + "px;height:" + W + 'px;background:rgba(var(--phase-rgb),.5);border-color:var(--phase)"></div><figcaption>B<br>' + S.d + "×" + S.r + '</figcaption></figure><span class="mat-op">·</span><figure><div class="lr-box" style="width:' + W + "px;height:" + Math.min(rw, W) + 'px;background:rgba(var(--phase-rgb),.5);border-color:var(--phase)"></div><figcaption>A<br>' + S.r + "×" + S.d + "</figcaption></figure>";
      root.querySelector("#lo-full").textContent = full.toLocaleString(); root.querySelector("#lo-lp").textContent = lp.toLocaleString(); root.querySelector("#lo-fr").textContent = (lp / full * 100).toFixed(2) + "%";
      var Ap = approx(S.r2), Er = T.map(function (row, a) { return row.map(function (v, b) { return v - Ap[a][b]; }); });
      paint(root.querySelector("#lo-t"), T); paint(root.querySelector("#lo-a"), Ap); paint(root.querySelector("#lo-e"), Er);
      root.querySelector("#lo-cap").textContent = "B·A, rank " + S.r2;
      root.querySelector("#lo-p2").textContent = (S.r2 * 64) + " / 1024"; root.querySelector("#lo-v2").textContent = (E.vals.slice(0, S.r2).reduce(function (a, b) { return a + Math.max(b, 0); }, 0) / totv * 100).toFixed(1) + "%";
    }
    MK.chips(root.querySelector("#lo-d"), DS.map(function (d) { return { label: String(d), value: d }; }), 4096, function (v) { S.d = v; upd(); });
    MK.bind(root, "lo-r", null, function (v) { S.r = v; upd(); });
    MK.bind(root, "lo-r2", null, function (v) { S.r2 = v; upd(); });
    upd();
  }

  /* ======================================================================
     Dataset doctor
     ====================================================================== */
  function doctor() {
    var ISSUES = ["looks good", "duplicate", "inconsistent format", "wrong label", "contains PII", "empty / truncated", "test-set leakage"];
    var ROWS = [
      ['user: "I was charged twice for order 4812"  →  {"category": "billing", "priority": 3}', 0, "Clean, consistent and correctly labeled."],
      ['user: "App crashes when uploading a PDF"  →  {"cat": "Bug", "prio": "high"}', 2, "Different keys (cat/prio) and value styles (\"Bug\", \"high\") from the rest. The model will learn several formats."],
      ['user: "Refund still not received after 3 weeks"  →  {"category": "bug", "priority": 2}', 3, "This is clearly a billing issue labeled as a bug. Label noise teaches wrong behavior."],
      ['user: "I was charged twice for order 4812"  →  {"category": "billing", "priority": 3}', 1, "Exact duplicate of example 1. Duplicates overweight some cases and can leak into eval splits."],
      ['user: "Call me at +49 151 2345678, my email is anna.m@example.com"  →  {"category": "account", "priority": 2}', 4, "Contains a phone number and email. Remove or mask PII before training: models can memorize it."],
      ['user: "Dark mode please!"  →  ', 5, "The assistant output is missing. Truncated rows teach the model to stop early or produce nothing."],
      ['user: "Cannot reset password, link expired"  →  {"category": "account", "priority": 2}', 6, "This exact example is in your held-out test set. Training on it inflates your evaluation scores."],
      ['user: "Feature request: export to CSV"  →  {"category": "feature_request", "priority": 1}', 0, "Clean and consistent."]
    ];
    var root = MK.mount("demo-doctor",
      `<p class="demo-desc">Eight rows from a ticket-classification training set. For each one, choose what's wrong (if anything), then press <b>Check</b>.</p>
      <div id="dd-rows"></div><div class="btn-row" style="margin-top:12px"><button class="btn primary" id="dd-chk" type="button">✓ Check my diagnosis</button><button class="btn" id="dd-show" type="button">Reveal answers</button></div>
      <div class="note-line" id="dd-res" hidden></div>`);
    if (!root) return;
    var holder = root.querySelector("#dd-rows");
    holder.innerHTML = ROWS.map(function (r, i) { return '<div class="doc-row" id="dd-' + i + '"><code>' + (i + 1) + ". " + OG.esc(r[0]) + '</code><select data-i="' + i + '">' + ISSUES.map(function (x, k) { return '<option value="' + k + '">' + x + "</option>"; }).join("") + '</select><span></span></div><div class="small muted" id="dd-w' + i + '" hidden style="margin:-2px 0 8px 12px"></div>'; }).join("");
    function check(reveal) {
      var ok = 0;
      ROWS.forEach(function (r, i) {
        var sel = holder.querySelector('select[data-i="' + i + '"]'); if (reveal) sel.value = r[1];
        var good = +sel.value === r[1]; if (good) ok++;
        var el = root.querySelector("#dd-" + i); el.className = "doc-row " + (good ? "ok" : "no"); el.lastChild.textContent = good ? "✓" : "✗";
        var why = root.querySelector("#dd-w" + i); why.hidden = false; why.textContent = (good ? "" : "Answer: " + ISSUES[r[1]] + ". ") + r[2];
      });
      var res = root.querySelector("#dd-res"); res.hidden = false;
      res.innerHTML = reveal ? "Only <b>2 of 8</b> rows were usable as-is. Real datasets are often similar, so budget time for cleaning: it's usually the highest-ROI part of fine-tuning." : "You diagnosed <b>" + ok + " / 8</b> correctly." + (ok === 8 ? " 🏆 Dataset doctor!" : " Read the explanations below each row.");
    }
    root.querySelector("#dd-chk").addEventListener("click", function () { check(false); });
    root.querySelector("#dd-show").addEventListener("click", function () { check(true); });
  }

  /* ======================================================================
     Training curves lab
     ====================================================================== */
  function curves() {
    var root = MK.mount("demo-curves",
      `<p class="demo-desc">Simulated LoRA training runs. Change the learning rate, epochs, dataset size and rank, and watch <b style="color:var(--cyan)">training loss</b>, <b style="color:var(--pink)">validation loss</b> (with the best checkpoint ★) and the estimated <b>retention of general abilities</b>. <i class="muted">(Curves are a qualitative simulation of typical behavior, not a real training run.)</i></p>
      <div class="demo-split"><div class="demo-stage"><canvas id="cu-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0">${MK.slider("cu-lr", "learning rate", -5, -3, 0.05, -3.7, function (v) { return Math.pow(10, v).toExponential(1); })}${MK.slider("cu-ep", "epochs", 1, 10, 1, 3)}${MK.slider("cu-n", "training examples", 100, 10000, 100, 1500, function (v) { return v.toLocaleString(); })}${MK.slider("cu-r", "LoRA rank", 4, 64, 4, 16)}
        <div class="readout" style="margin-top:0"><div><span>best epoch</span><b id="cu-b" class="hl"></b></div><div><span>best val loss</span><b id="cu-v"></b></div><div><span>general-ability retention</span><b id="cu-g"></b></div></div>
        <div class="note-line" id="cu-note" style="margin-top:0"></div></div></div>`);
    if (!root) return;
    var S = { lr: Math.pow(10, -3.7), ep: 3, n: 1500, r: 16 };
    function sim() {
      var lrf = S.lr / 2e-4, a = 2.2 * Math.pow(lrf, 0.7), over = 0.09 * Math.pow(2000 / S.n, 0.65) * Math.pow(S.r / 16, 0.3) * Math.pow(Math.max(lrf, 0.05), 0.5), t0 = 0.6 + S.n / 6000, fv = 0.52 + 0.18 * Math.pow(500 / S.n, 0.3), ft = 0.5 - 0.25 * Math.min(1, Math.pow(S.r / 64, 0.4) * Math.min(1, S.ep / 4)), unst = lrf > 3 ? (lrf - 3) * 0.08 : 0;
      var tr = [], va = [], r = MK.rng(7), steps = 120;
      for (var i = 0; i <= steps; i++) { var t = S.ep * i / steps; tr.push(ft + 1.6 * Math.exp(-a * t) + unst * Math.abs(MK.randn(r))); va.push(fv + 1.6 * Math.exp(-a * t) + over * Math.pow(Math.max(0, t - t0), 1.5) + unst * Math.abs(MK.randn(r)) * 1.5); }
      var ret = Math.max(0.4, 1 - 0.32 * (1 - Math.exp(-0.12 * lrf * S.ep * S.r / 16)));
      return { tr: tr, va: va, ret: ret, unst: unst };
    }
    var api = OG.canvas(root.querySelector("#cu-cv"), function (ctx, w, h) {
      var pal = OG.palette(), R = sim(), all = R.tr.concat(R.va), mx = Math.min(2.4, Math.max.apply(null, all)), mn = Math.min.apply(null, all) - 0.05;
      var X = function (i) { return 30 + (w - 44) * i / 120; }, Y = function (v) { return h - 26 - (h - 44) * (Math.min(v, mx) - mn) / (mx - mn); };
      for (var e = 1; e <= S.ep; e++) { MK.line(ctx, X(120 * e / S.ep), 10, X(120 * e / S.ep), h - 26, pal.grid); MK.text(ctx, "ep " + e, X(120 * e / S.ep) - 4, h - 12, pal.muted, pal, "right", 500, 10); }
      [["tr", MK.cls(0)], ["va", MK.cls(1)]].forEach(function (s) { ctx.beginPath(); R[s[0]].forEach(function (v, i) { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); }); ctx.strokeStyle = s[1]; ctx.lineWidth = 2.4; ctx.stroke(); });
      var bi = 0; R.va.forEach(function (v, i) { if (v < R.va[bi]) bi = i; }); MK.text(ctx, "★", X(bi), Y(R.va[bi]) - 12, pal.gold, pal, "center", 700, 16);
      MK.text(ctx, "loss", 6, 14, pal.muted, pal, "left", 500, 10.5);
    }, { height: 300 });
    function upd() {
      var R = sim(), bi = 0; R.va.forEach(function (v, i) { if (v < R.va[bi]) bi = i; });
      var bestEp = bi / 120 * S.ep, last = R.va[R.va.length - 1], over = last - R.va[bi] > 0.05;
      root.querySelector("#cu-b").textContent = bestEp.toFixed(1); root.querySelector("#cu-v").textContent = f2(R.va[bi]);
      root.querySelector("#cu-g").innerHTML = '<span class="' + (R.ret > 0.9 ? "ok" : R.ret > 0.75 ? "warn-t" : "bad") + '">' + Math.round(R.ret * 100) + "%</span>";
      root.querySelector("#cu-note").innerHTML = R.unst > 0.05 ? '<span class="bad"><b>Unstable:</b></span> the learning rate is too high and the loss is spiky. Lower it.' : over ? '<span class="warn-t"><b>Overfitting:</b></span> validation loss rises after epoch ' + bestEp.toFixed(1) + ". Keep the ★ checkpoint (early stopping), add data, or lower the rank or epochs." : S.lr < 3e-5 ? "Learning slowly: the loss is still falling at the end. Raise the learning rate or train longer." : '<span class="ok"><b>Healthy run.</b></span> Validation loss bottoms out near the end without rising much.';
      api.redraw();
    }
    MK.bind(root, "cu-lr", function (v) { return Math.pow(10, v).toExponential(1); }, function (v) { S.lr = Math.pow(10, v); upd(); });
    MK.bind(root, "cu-ep", null, function (v) { S.ep = v; upd(); });
    MK.bind(root, "cu-n", function (v) { return v.toLocaleString(); }, function (v) { S.n = v; upd(); });
    MK.bind(root, "cu-r", null, function (v) { S.r = v; upd(); });
    upd();
  }
})();
