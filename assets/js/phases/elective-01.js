/* ==========================================================================
   Elective 1 · Multimodal & Generative Media — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".wer-in{display:grid;gap:10px}",
    ".wer-in label{font:600 12px/1 var(--font-mono);color:var(--muted);letter-spacing:.06em;text-transform:uppercase}",
    ".wer-in input{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--border-strong);background:var(--solid);color:var(--text);font:15px/1.4 var(--font-mono)}",
    ".wer-al{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 4px}",
    ".wer-al span{display:inline-flex;flex-direction:column;align-items:center;padding:6px 9px;border-radius:8px;font:600 13px/1.3 var(--font-mono);border:1px solid var(--border);background:var(--solid);min-width:38px}",
    ".wer-al small{font-size:10.5px;color:var(--muted);font-weight:500}",
    ".wer-al .m{border-color:var(--border)}.wer-al .s{border-color:var(--amber);color:var(--amber)}",
    ".wer-al .d{border-color:var(--red);color:var(--red);text-decoration:line-through}.wer-al .i{border-color:var(--violet);color:var(--violet)}",
    ".vbar{display:flex;height:42px;border-radius:10px;overflow:hidden;border:1px solid var(--border);background:var(--solid);position:relative}",
    ".vbar i{display:flex;align-items:center;justify-content:center;height:100%;font:700 11px/1 var(--font-mono);color:#0b0d16;white-space:nowrap;overflow:hidden;transition:width .3s}",
    ".vscale{position:relative;height:22px;margin-top:4px;font:600 11px/1 var(--font-mono);color:var(--muted)}",
    ".vscale b{position:absolute;top:0;transform:translateX(-50%);font-weight:600}",
    ".vmark{position:absolute;top:-4px;bottom:-4px;width:0;border-left:2px dashed var(--text-2);opacity:.6}"
  ]);
  OG.onReady(function () { patches(); wer(); voice(); cfg(); });

  /* ======================================================================
     Patchify an image
     ====================================================================== */
  function patches() {
    var root = MK.mount("demo-patches",
      `<p class="demo-desc">Choose an image size and a ViT patch size. The canvas shows the patch grid (each square becomes one token); the readouts show the ViT token count, the number of token pairs full attention compares, and the API cost estimate using Claude's documented rule of thumb of about (width × height) / 750 tokens, after downscaling large images. <i class="muted">(Cost at $4 per million input tokens.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        <div class="chips" id="pt-pre" style="margin-bottom:8px"></div>
        ${MK.slider("pt-w", "width (px)", 224, 4032, 8, 1280, function (v) { return v + " px"; })}
        ${MK.slider("pt-h", "height (px)", 224, 3024, 8, 800, function (v) { return v + " px"; })}
        <span class="lbl" style="margin-top:6px">ViT patch size</span><div class="chips" id="pt-p"></div>
        <div class="readout"><div><span>ViT patch tokens</span><b id="pt-n" class="hl"></b></div><div><span>attention pairs</span><b id="pt-a"></b></div><div><span>API size after downscale</span><b id="pt-s"></b></div><div><span>API tokens / image</span><b id="pt-t" class="hl"></b></div><div><span>cost per 10,000 images</span><b id="pt-c"></b></div></div>
      </div><div><div class="demo-stage"><canvas id="pt-cv"></canvas></div></div></div>
      <div class="note-line" id="pt-note"></div>`);
    if (!root) return;
    var S = { w: 1280, h: 800, p: 16 };
    var PRE = [["screenshot", 1280, 800], ["square 224", 224, 224], ["A4 scan @150dpi", 1240, 1754], ["phone photo", 4032, 3024], ["thumbnail", 800, 600]];
    var sw = MK.bind(root, "pt-w", function (v) { return v + " px"; }, function (v) { S.w = v; upd(); });
    var sh = MK.bind(root, "pt-h", function (v) { return v + " px"; }, function (v) { S.h = v; upd(); });
    MK.chips(root.querySelector("#pt-pre"), PRE.map(function (p) { return { label: p[0], value: p }; }), null, function (p) { S.w = p[1]; S.h = p[2]; sw.set(p[1]); sh.set(p[2]); upd(); });
    MK.chips(root.querySelector("#pt-p"), [14, 16, 32].map(function (p) { return { label: p + "×" + p, value: p }; }), 16, function (p) { S.p = p; upd(); });
    function apiSize(w, h) {
      var s = Math.min(1, 1568 / Math.max(w, h), Math.sqrt(1.15e6 / (w * h)));
      return [Math.round(w * s), Math.round(h * s)];
    }
    var api = OG.canvas(root.querySelector("#pt-cv"), function (ctx, W, H) {
      var pal = OG.palette(), ar = S.w / S.h, bw = W - 20, bh = bw / ar;
      if (bh > H - 20) { bh = H - 20; bw = bh * ar; }
      var x0 = (W - bw) / 2, y0 = (H - bh) / 2;
      // a procedural "photo": sky, sun, hills, a document card
      var g = ctx.createLinearGradient(0, y0, 0, y0 + bh); g.addColorStop(0, "#3b6fd8"); g.addColorStop(1, "#f6b26b");
      ctx.fillStyle = g; ctx.fillRect(x0, y0, bw, bh);
      ctx.fillStyle = "#ffe08a"; ctx.beginPath(); ctx.arc(x0 + bw * 0.78, y0 + bh * 0.28, Math.min(bw, bh) * 0.11, 0, 7); ctx.fill();
      ctx.fillStyle = "#2f6b4f"; ctx.beginPath(); ctx.moveTo(x0, y0 + bh); ctx.lineTo(x0, y0 + bh * 0.7); ctx.quadraticCurveTo(x0 + bw * 0.3, y0 + bh * 0.45, x0 + bw * 0.6, y0 + bh * 0.72); ctx.quadraticCurveTo(x0 + bw * 0.8, y0 + bh * 0.62, x0 + bw, y0 + bh * 0.75); ctx.lineTo(x0 + bw, y0 + bh); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillRect(x0 + bw * 0.08, y0 + bh * 0.12, bw * 0.3, bh * 0.36);
      ctx.fillStyle = "#333"; for (var r = 0; r < 5; r++) ctx.fillRect(x0 + bw * 0.1, y0 + bh * (0.16 + r * 0.06), bw * (r === 0 ? 0.16 : 0.24), Math.max(1, bh * 0.018));
      // patch grid
      var nx = Math.floor(S.w / S.p), ny = Math.floor(S.h / S.p), sx = bw / (S.w / S.p), sy = bh / (S.h / S.p);
      var dense = nx > 80 || ny > 80;
      ctx.strokeStyle = dense ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.55)"; ctx.lineWidth = 1;
      var stepX = dense ? Math.ceil(nx / 80) : 1, stepY = dense ? Math.ceil(ny / 80) : 1;
      ctx.beginPath();
      for (var i = 0; i <= nx; i += stepX) { ctx.moveTo(x0 + i * sx, y0); ctx.lineTo(x0 + i * sx, y0 + ny * sy); }
      for (var j = 0; j <= ny; j += stepY) { ctx.moveTo(x0, y0 + j * sy); ctx.lineTo(x0 + nx * sx, y0 + j * sy); }
      ctx.stroke();
      // highlight one patch
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.5; ctx.strokeRect(x0 + 2 * sx, y0 + 2 * sy, sx, sy);
      if (dense) MK.text(ctx, "grid thinned for display", x0 + bw - 6, y0 + bh - 8, "#fff", pal, "right", 600, 10.5);
    }, { height: 300 });
    function upd() {
      var nx = Math.floor(S.w / S.p), ny = Math.floor(S.h / S.p), n = nx * ny, a = apiSize(S.w, S.h), t = Math.round(a[0] * a[1] / 750);
      var nf = function (v) { return Math.round(v).toLocaleString("en-US"); };
      root.querySelector("#pt-n").textContent = nf(n) + "  (" + nx + "×" + ny + ")";
      root.querySelector("#pt-a").textContent = n * n >= 1e9 ? (n * n / 1e9).toFixed(1) + " billion" : n * n >= 1e6 ? (n * n / 1e6).toFixed(1) + " million" : nf(n * n);
      root.querySelector("#pt-s").textContent = a[0] + " × " + a[1] + (a[0] < S.w ? "  (downscaled)" : "");
      root.querySelector("#pt-t").textContent = nf(t);
      root.querySelector("#pt-c").textContent = "$" + (t * 10000 * 4 / 1e6).toFixed(2);
      root.querySelector("#pt-note").innerHTML = (a[0] < S.w ? "This image exceeds the size limit, so the API downscales it: extra resolution costs upload time but buys no extra detail. Crop instead if you need small print. " : "") +
        "A ViT at native resolution would need <b>" + nf(n) + "</b> tokens: halving the patch size quadruples the tokens and multiplies attention pairs by 16, which is why models resize images to a fixed working resolution.";
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     WER calculator (word-level Levenshtein with backtrace)
     ====================================================================== */
  function wer() {
    var PRE = [
      ["banking", "please transfer two hundred euros to anna", "please transfer to hundred euro to anna"],
      ["order", "cancel order four eight one two", "cancel the order for eight one two"],
      ["delivery", "ship it to building seven", "ship to the building eleven"],
      ["perfect", "reset my password please", "reset my password please"]
    ];
    var root = MK.mount("demo-wer",
      `<p class="demo-desc">Type a reference transcript and a system output. The calculator finds the minimum-edit word alignment (dynamic programming, as in Phase 0's spell-checker example) and computes WER. Normalization lowercases and strips punctuation first.</p>
      <div class="chips" id="we-pre" style="margin-bottom:10px"></div>
      <div class="wer-in"><label for="we-r">reference (what was said)</label><input id="we-r"><label for="we-h">hypothesis (what the system heard)</label><input id="we-h"></div>
      <div class="chips" style="margin-top:10px"><button class="chip is-on" id="we-norm" type="button">normalize text</button></div>
      <div class="wer-al" id="we-al"></div>
      <div class="readout" style="margin-top:12px"><div><span>substitutions</span><b id="we-s"></b></div><div><span>deletions</span><b id="we-d"></b></div><div><span>insertions</span><b id="we-i"></b></div><div><span>reference words</span><b id="we-n"></b></div><div><span>WER</span><b id="we-w" class="hl"></b></div></div>`);
    if (!root) return;
    var R = root.querySelector("#we-r"), H = root.querySelector("#we-h"), norm = true;
    MK.chips(root.querySelector("#we-pre"), PRE.map(function (p) { return { label: p[0], value: p }; }), PRE[0], function (p) { R.value = p[1]; H.value = p[2]; upd(); });
    MK.toggle(root.querySelector("#we-norm"), true, function (on) { norm = on; upd(); });
    R.value = PRE[0][1]; H.value = PRE[0][2];
    function toks(s) { if (norm) s = s.toLowerCase().replace(/[.,!?;:"'()]/g, " "); return s.split(/\s+/).filter(Boolean); }
    function upd() {
      var a = toks(R.value), b = toks(H.value), n = a.length, m = b.length, D = [], i, j;
      for (i = 0; i <= n; i++) { D.push([]); for (j = 0; j <= m; j++) D[i].push(i === 0 ? j : j === 0 ? i : 0); }
      for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      var ops = [], s = 0, d = 0, ins = 0; i = n; j = m;
      while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { var same = a[i - 1] === b[j - 1]; ops.push(same ? ["m", a[i - 1]] : ["s", a[i - 1], b[j - 1]]); if (!same) s++; i--; j--; }
        else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { ops.push(["d", a[i - 1]]); d++; i--; }
        else { ops.push(["i", b[j - 1]]); ins++; j--; }
      }
      ops.reverse();
      root.querySelector("#we-al").innerHTML = ops.map(function (o) {
        var e = OG.esc;
        if (o[0] === "m") return '<span class="m">' + e(o[1]) + "<small>match</small></span>";
        if (o[0] === "s") return '<span class="s">' + e(o[2]) + "<small>was: " + e(o[1]) + "</small></span>";
        if (o[0] === "d") return '<span class="d">' + e(o[1]) + "<small>deleted</small></span>";
        return '<span class="i">' + e(o[1]) + "<small>inserted</small></span>";
      }).join("");
      root.querySelector("#we-s").textContent = s; root.querySelector("#we-d").textContent = d; root.querySelector("#we-i").textContent = ins; root.querySelector("#we-n").textContent = n;
      root.querySelector("#we-w").textContent = n ? MK.pct((s + d + ins) / n, 1) : "—";
    }
    R.addEventListener("input", upd); H.addEventListener("input", upd);
    upd();
  }

  /* ======================================================================
     Voice agent latency budget
     ====================================================================== */
  function voice() {
    var ST = [["vo-e", "end-of-turn wait", 100, 1000, 500, "var(--violet)"], ["vo-a", "speech-to-text", 0, 600, 300, "var(--blue)"], ["vo-l", "LLM time to first token", 150, 2000, 700, "var(--amber)"], ["vo-t", "TTS first audio", 50, 600, 200, "var(--green)"], ["vo-n", "network", 20, 400, 150, "var(--pink)"]];
    var root = MK.mount("demo-voice",
      `<p class="demo-desc">Set each stage's latency and see when the caller hears the first word. Dashed lines mark 300 ms (a typical gap between turns in human conversation) and 1 s (where pauses start to feel awkward). <i class="muted">(Illustrative stage timings; measure your own.)</i></p>
      <div class="chips" id="vo-pre" style="margin-bottom:10px"></div>
      <div class="demo-split"><div class="demo-controls" style="margin-top:0">${ST.map(function (s) { return MK.slider(s[0], s[1], s[2], s[3], 10, s[4], function (v) { return v + " ms"; }); }).join("")}</div>
      <div><div class="vbar" id="vo-bar"></div><div class="vscale" id="vo-sc"></div><div class="readout" style="margin-top:14px"><div><span>time to first audio</span><b id="vo-tot" class="hl"></b></div><div><span>largest stage</span><b id="vo-big"></b></div></div><div class="mk-legend" id="vo-leg" style="margin-top:8px"></div></div></div>
      <div class="note-line" id="vo-note"></div>`);
    if (!root) return;
    var V = {}, B = {};
    ST.forEach(function (s) { V[s[0]] = s[4]; B[s[0]] = MK.bind(root, s[0], function (v) { return v + " ms"; }, function (v) { V[s[0]] = v; upd(); }); });
    var PRE = { "naive": [500, 300, 700, 200, 150], "optimized": [300, 100, 400, 150, 100], "speech-to-speech model": [250, 0, 500, 0, 100] };
    MK.chips(root.querySelector("#vo-pre"), Object.keys(PRE).map(function (k) { return { label: k, value: k }; }), "naive", function (k) { ST.forEach(function (s, i) { V[s[0]] = PRE[k][i]; B[s[0]].set(PRE[k][i]); }); upd(); });
    root.querySelector("#vo-leg").innerHTML = ST.map(function (s) { return '<span><i style="background:' + s[5] + '"></i>' + s[1] + "</span>"; }).join("");
    function upd() {
      var tot = 0, big = ST[0]; ST.forEach(function (s) { tot += V[s[0]]; if (V[s[0]] > V[big[0]]) big = s; });
      var scaleMax = Math.max(2000, Math.ceil(tot / 500) * 500);
      root.querySelector("#vo-bar").innerHTML = ST.map(function (s) { var w = 100 * V[s[0]] / scaleMax; return '<i style="width:' + w + "%;background:" + s[5] + '">' + (w > 9 ? V[s[0]] : "") + "</i>"; }).join("") +
        [300, 1000].map(function (t) { return '<span class="vmark" style="left:' + (100 * t / scaleMax) + '%"></span>'; }).join("");
      var ticks = []; for (var t = 0; t <= scaleMax; t += 500) ticks.push('<b style="left:' + (100 * t / scaleMax) + '%">' + (t / 1000).toFixed(1) + "s</b>");
      root.querySelector("#vo-sc").innerHTML = ticks.join("");
      root.querySelector("#vo-tot").innerHTML = '<span class="' + (tot <= 1000 ? "ok" : "bad") + '">' + OG.fmt(tot, 0) + " ms</span>";
      root.querySelector("#vo-big").textContent = big[1];
      root.querySelector("#vo-note").innerHTML = tot <= 1000 ? "Under a second: this will feel responsive. Check the end-of-turn setting against interruptions: shorter waits respond faster but cut people off." :
        "Over a second: callers will notice the pause. Attack the largest stage first (<b>" + big[1] + "</b>), and make sure every stage streams so the next one can start early.";
    }
    upd();
  }

  /* ======================================================================
     Classifier-free guidance on a 2-D Gaussian mixture (annealed Langevin)
     ====================================================================== */
  function cfg() {
    var M = [[-1.0, 0.55], [1.0, 0.55], [0, -1.0]], SIG = 0.62, COL = [0, 1, 2];   // overlapping clusters, like real data
    var root = MK.mount("demo-cfg",
      `<p class="demo-desc">The "data" are three clusters (think of them as three kinds of image). Samples start as random noise and are denoised by annealed Langevin dynamics, following the guided score <b>s<sub>∅</sub> + w·(s<sub>c</sub> − s<sub>∅</sub>)</b> for the chosen cluster c. At w = 0 you get the unconditional mixture; at w = 1, the cluster itself; at large w, samples crowd into a tight, exaggerated version of the class. This uses exact scores of the toy distribution, so the behavior is real, not animated.</p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        <span class="lbl">condition c</span><div class="chips" id="cf-c"></div>
        ${MK.slider("cf-w", "guidance scale w", 0, 10, 0.5, 3, function (v) { return v.toFixed(1); })}
        <button class="btn" id="cf-go" type="button" style="margin-top:8px">↻ resample</button>
        <div class="readout"><div><span>samples in class c</span><b id="cf-in" class="hl"></b></div><div><span>spread (std. dev.)</span><b id="cf-sd"></b></div></div>
      </div><div><div class="demo-stage"><canvas id="cf-cv"></canvas></div></div></div>
      <div class="note-line" id="cf-note"></div>`);
    if (!root) return;
    var S = { c: 0, w: 3, seed: 7 }, pts = [];
    MK.chips(root.querySelector("#cf-c"), [{ label: "cluster A", value: 0 }, { label: "cluster B", value: 1 }, { label: "cluster C", value: 2 }], 0, function (c) { S.c = c; run(); });
    MK.bind(root, "cf-w", function (v) { return v.toFixed(1); }, function (v) { S.w = v; run(); });
    root.querySelector("#cf-go").addEventListener("click", function () { S.seed++; run(); });
    function score(x, y, v, cond) {
      // returns [unconditional score, conditional score] for the mixture blurred to variance v
      var r = [], tot = 0, k;
      for (k = 0; k < 3; k++) { var dx = x - M[k][0], dy = y - M[k][1], q = Math.exp(-(dx * dx + dy * dy) / (2 * v)); r.push(q); tot += q; }
      var ux = 0, uy = 0;
      for (k = 0; k < 3; k++) { var wk = tot > 0 ? r[k] / tot : 1 / 3; ux += wk * (M[k][0] - x) / v; uy += wk * (M[k][1] - y) / v; }
      return [ux, uy, (M[cond][0] - x) / v, (M[cond][1] - y) / v];
    }
    function run() {
      var rnd = MK.rng(S.seed), N = 260, L = 28, T = 6, s0 = 2.2, s1 = 0.04;
      pts = [];
      for (var n = 0; n < N; n++) {
        var x = MK.randn(rnd) * s0, y = MK.randn(rnd) * s0;
        for (var l = 0; l < L; l++) {
          var sl = s0 * Math.pow(s1 / s0, l / (L - 1)), v = SIG * SIG + sl * sl, a = 0.06 * v;
          for (var t = 0; t < T; t++) {
            var sc = score(x, y, v, S.c), gx = sc[0] + S.w * (sc[2] - sc[0]), gy = sc[1] + S.w * (sc[3] - sc[1]);
            x += a * gx + Math.sqrt(2 * a) * MK.randn(rnd); y += a * gy + Math.sqrt(2 * a) * MK.randn(rnd);
            x = Math.max(-4, Math.min(4, x)); y = Math.max(-4, Math.min(4, y));
          }
        }
        pts.push([x, y]);
      }
      var mx = 0, my = 0, mine = pts.filter(function (p) { var best = 0, bd = 1e9; M.forEach(function (m, k) { var d = (p[0] - m[0]) * (p[0] - m[0]) + (p[1] - m[1]) * (p[1] - m[1]); if (d < bd) { bd = d; best = k; } }); return best === S.c; });
      mine.forEach(function (p) { mx += p[0]; my += p[1]; }); mx /= mine.length || 1; my /= mine.length || 1;
      var sd = Math.sqrt(MK.mean(mine.map(function (p) { return ((p[0] - mx) * (p[0] - mx) + (p[1] - my) * (p[1] - my)) / 2; })));
      var shift = Math.hypot(mx - M[S.c][0], my - M[S.c][1]);
      root.querySelector("#cf-in").textContent = MK.pct(mine.length / pts.length, 0);
      root.querySelector("#cf-sd").textContent = (mine.length ? sd.toFixed(2) : "—") + ", center shifted " + shift.toFixed(2);
      root.querySelector("#cf-note").innerHTML = S.w === 0 ? "No guidance: samples follow the unconditional data, spread across all three overlapping clusters." :
        S.w <= 1.5 ? "Around w = 1 the samples follow the chosen cluster itself (true spread " + SIG.toFixed(2) + "), including its edges where it overlaps the others: faithful and as diverse as the real data." :
        "Strong guidance: nearly every sample lands clearly in the chosen cluster, but the samples are pushed away from the regions it shares with the others, so the cloud narrows and its center drifts outward. That's the image-generation trade-off: closer prompt adherence, less variety, and eventually exaggerated results.";
      api.redraw();
    }
    var api = OG.canvas(root.querySelector("#cf-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 3.2, 0);
      MK.grid(ctx, P, 1, pal);
      M.forEach(function (m, k) {
        ctx.beginPath(); ctx.arc(P.X(m[0]), P.Y(m[1]), Math.abs(P.X(SIG * 2) - P.X(0)), 0, 7);
        ctx.strokeStyle = MK.cls(COL[k], k === S.c ? 0.9 : 0.35); ctx.lineWidth = k === S.c ? 2.2 : 1.2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
        MK.text(ctx, "ABC"[k], P.X(m[0]), P.Y(m[1] + SIG * 2 + 0.25), MK.cls(COL[k]), pal, "center", 700, 12);
      });
      pts.forEach(function (p) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), 2.6, pal.phaseA(0.85)); });
    }, { height: 320 });
    run();
  }
})();
