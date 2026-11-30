/* ==========================================================================
   Elective 3 · AI Product & Strategy — interactive tools
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".uc-row{display:grid;grid-template-columns:1fr 54px 54px 54px 64px;gap:8px;align-items:center;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--solid);margin:5px 0;cursor:pointer;font-size:14px}",
    ".uc-row.is-sel{border-color:var(--phase);box-shadow:0 0 0 1px rgba(var(--phase-rgb),.4)}",
    ".uc-row span{font:600 12.5px/1 var(--font-mono);text-align:center;color:var(--text-2)}",
    ".uc-row b{font:700 13px/1 var(--font-mono);text-align:right;color:var(--phase)}",
    ".uc-head{display:grid;grid-template-columns:1fr 54px 54px 54px 64px;gap:8px;padding:0 10px;font:600 10.5px/1 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".uc-head span{text-align:center}.uc-head span:last-child{text-align:right}",
    ".roi-in{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px}",
    "@media(max-width:720px){.roi-in{grid-template-columns:1fr}.uc-row,.uc-head{grid-template-columns:1fr 40px 40px 40px 52px;font-size:13px}}",
    ".tier-out{padding:16px 18px;border-radius:14px;border:1px solid var(--border);background:var(--solid);margin-top:14px}",
    ".tier-out h5{margin:0 0 6px;font:700 18px/1.3 var(--font-display);color:var(--text)}",
    ".tier-out p{margin:4px 0;font-size:14.5px}",
    ".tier-out .tag{display:inline-block;padding:3px 9px;border-radius:7px;font:700 11px/1.4 var(--font-mono);letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px}"
  ]);
  OG.onReady(function () { prior(); roi(); router(); tier(); });
  var usd = function (v) { var s = Math.round(Math.abs(v)).toLocaleString("en-US"); return (v < 0 ? "−$" : "$") + s; };

  /* ======================================================================
     Use-case prioritizer
     ====================================================================== */
  function prior() {
    var UC = [
      ["Claims-document extraction", 5, 4, 2], ["Internal policy Q&A assistant", 3, 5, 1], ["Automated claim approval", 5, 3, 5],
      ["AI-generated marketing videos", 2, 3, 3], ["Support ticket routing", 3, 5, 2], ["Contract clause risk review", 4, 3, 3]
    ];
    var root = MK.mount("demo-prior",
      `<p class="demo-desc">Six candidate use cases, each scored 1–5 for value, feasibility and risk. Click a row to edit its scores. Priority = value × feasibility × (6 − risk) / 5, a simple, transparent heuristic: the point is to make the reasoning explicit and discussable, not to let a formula decide.</p>
      <div class="demo-split"><div><div class="uc-head"><span style="text-align:left">use case</span><span>value</span><span>feas.</span><span>risk</span><span>priority</span></div><div id="pr-list"></div>
        <div class="demo-controls" style="margin-top:10px">${MK.slider("pr-v", "value", 1, 5, 1, 5)}${MK.slider("pr-f", "feasibility", 1, 5, 1, 4)}${MK.slider("pr-r", "risk", 1, 5, 1, 2)}</div></div>
      <div><div class="demo-stage"><canvas id="pr-cv"></canvas></div></div></div>`);
    if (!root) return;
    var sel = 0;
    var bv = MK.bind(root, "pr-v", null, function (v) { UC[sel][1] = v; upd(); }), bf = MK.bind(root, "pr-f", null, function (v) { UC[sel][2] = v; upd(); }), br = MK.bind(root, "pr-r", null, function (v) { UC[sel][3] = v; upd(); });
    function score(u) { return u[1] * u[2] * (6 - u[3]) / 5; }
    var api = OG.canvas(root.querySelector("#pr-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 34, R = w - 12, T = 14, B = h - 30, X = function (v) { return L + (R - L) * (v - 0.5) / 5; }, Y = function (v) { return B - (B - T) * (v - 0.5) / 5; };
      ctx.fillStyle = pal.phaseA(0.06); ctx.fillRect(X(3), T, R - X(3), Y(3) - T);
      MK.text(ctx, "high value · feasible", X(4.1), Y(3.6), pal.muted, pal, "center", 600, 10);
      [1, 2, 3, 4, 5].forEach(function (v) { MK.text(ctx, v, X(v), h - 14, pal.muted, pal, "center", 500, 10); MK.text(ctx, v, L - 8, Y(v) + 4, pal.muted, pal, "right", 500, 10); });
      MK.text(ctx, "feasibility →", R, h - 2, pal.muted, pal, "right", 600, 10.5); MK.text(ctx, "value ↑", L + 4, T + 2, pal.muted, pal, "left", 600, 10.5);
      UC.forEach(function (u, i) {
        var same = UC.filter(function (o, k) { return k < i && o[1] === u[1] && o[2] === u[2]; }).length, jx = same * 16, jy = same * 6, col = u[3] >= 4 ? pal.red : u[3] >= 3 ? pal.amber : pal.green;
        ctx.beginPath(); ctx.arc(X(u[2]) + jx, Y(u[1]) + jy, i === sel ? 11 : 8, 0, 7); ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
        if (i === sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = pal.text; ctx.stroke(); }
        MK.text(ctx, String(i + 1), X(u[2]) + jx, Y(u[1]) + jy + 4, "#0b0d16", pal, "center", 800, 10);
      });
    }, { height: 300 });
    function upd() {
      var order = UC.map(function (u, i) { return i; }).sort(function (a, b) { return score(UC[b]) - score(UC[a]); });
      root.querySelector("#pr-list").innerHTML = order.map(function (i) { var u = UC[i]; return '<div class="uc-row' + (i === sel ? " is-sel" : "") + '" data-i="' + i + '"><div>' + (i + 1) + ". " + OG.esc(u[0]) + "</div><span>" + u[1] + "</span><span>" + u[2] + "</span><span>" + u[3] + "</span><b>" + score(u).toFixed(1) + "</b></div>"; }).join("");
      OG.$$(".uc-row", root).forEach(function (r) { r.addEventListener("click", function () { sel = +r.getAttribute("data-i"); bv.set(UC[sel][1]); bf.set(UC[sel][2]); br.set(UC[sel][3]); upd(); }); });
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Business case calculator
     ====================================================================== */
  function roi() {
    var F = [
      ["ro-vol", "tasks per month", 1000, 200000, 1000, 50000, function (v) { return OG.fmt(v, 0); }],
      ["ro-cost", "human cost per task ($)", 0.5, 50, 0.5, 6, function (v) { return "$" + v.toFixed(2); }],
      ["ro-auto", "automation rate", 0, 0.8, 0.01, 0.25, function (v) { return MK.pct(v, 0); }],
      ["ro-err", "error rate of automated tasks", 0, 0.2, 0.005, 0.05, function (v) { return MK.pct(v, 1); }],
      ["ro-ec", "cost per error ($)", 0, 500, 5, 20, function (v) { return "$" + v.toFixed(0); }],
      ["ro-ai", "AI cost per task ($)", 0, 0.5, 0.005, 0.03, function (v) { return "$" + v.toFixed(3); }],
      ["ro-ops", "operating cost per month ($)", 0, 100000, 1000, 15000, function (v) { return usd(v); }],
      ["ro-build", "one-off build cost ($)", 0, 1000000, 10000, 120000, function (v) { return usd(v); }]
    ];
    var root = MK.mount("demo-roi",
      `<p class="demo-desc">Defaults reproduce the support-deflection case above. Move the assumptions and watch the monthly net benefit, payback and 24-month cash position. The automation rate and error cost usually dominate; token costs rarely do.</p>
      <div class="roi-in">${F.map(function (f) { return MK.slider(f[0], f[1], f[2], f[3], f[4], f[5], f[6]); }).join("")}</div>
      <div class="readout" style="margin-top:10px"><div><span>gross savings / month</span><b id="ro-g"></b></div><div><span>error costs / month</span><b id="ro-e"></b></div><div><span>AI + operating / month</span><b id="ro-c"></b></div><div><span>net benefit / month</span><b id="ro-n" class="hl"></b></div><div><span>payback</span><b id="ro-p"></b></div><div><span>break-even automation rate</span><b id="ro-b"></b></div></div>
      <div class="demo-stage" style="margin-top:12px"><canvas id="ro-cv"></canvas></div>`);
    if (!root) return;
    var V = {};
    F.forEach(function (f) { V[f[0]] = f[5]; MK.bind(root, f[0], f[6], function (v) { V[f[0]] = v; upd(); }); });
    var net = 0;
    var api = OG.canvas(root.querySelector("#ro-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 64, R = w - 10, T = 12, B = h - 22, pts = [];
      for (var m = 0; m <= 24; m++) pts.push(-V["ro-build"] + net * m);
      var lo = Math.min(0, Math.min.apply(null, pts)), hi = Math.max(1, Math.max.apply(null, pts)), Y = function (v) { return B - (B - T) * (v - lo) / (hi - lo); }, X = function (m) { return L + (R - L) * m / 24; };
      MK.line(ctx, L, Y(0), R, Y(0), pal.gridStrong, 1.2);
      [lo, hi].forEach(function (v) { MK.text(ctx, usd(v), L - 6, Y(v) + 4, pal.muted, pal, "right", 500, 9.5); });
      [0, 6, 12, 18, 24].forEach(function (m) { MK.text(ctx, m + " mo", X(m), h - 6, pal.muted, pal, "center", 500, 9.5); });
      ctx.beginPath(); pts.forEach(function (v, m) { m ? ctx.lineTo(X(m), Y(v)) : ctx.moveTo(X(m), Y(v)); }); ctx.strokeStyle = net > 0 ? pal.green : pal.red; ctx.lineWidth = 2.6; ctx.stroke();
      MK.text(ctx, "cumulative cash position", R, T + 10, pal.muted, pal, "right", 600, 10);
    }, { height: 200 });
    function upd() {
      var auto = V["ro-vol"] * V["ro-auto"], gross = auto * V["ro-cost"], err = auto * V["ro-err"] * V["ro-ec"], ai = V["ro-vol"] * V["ro-ai"] + V["ro-ops"];
      net = gross - err - ai;
      var perAuto = V["ro-cost"] - V["ro-err"] * V["ro-ec"];
      var be = perAuto > 0 ? (V["ro-vol"] * V["ro-ai"] + V["ro-ops"]) / (V["ro-vol"] * perAuto) : Infinity;
      root.querySelector("#ro-g").textContent = usd(gross); root.querySelector("#ro-e").textContent = usd(err); root.querySelector("#ro-c").textContent = usd(ai);
      root.querySelector("#ro-n").innerHTML = '<span class="' + (net > 0 ? "ok" : "bad") + '">' + usd(net) + "</span>";
      root.querySelector("#ro-p").textContent = net > 0 ? (V["ro-build"] / net).toFixed(1) + " months" : "never";
      root.querySelector("#ro-b").textContent = !isFinite(be) ? "none: each automated task loses money" : be > 1 ? "above 100%" : MK.pct(be, 1);
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Confidence router
     ====================================================================== */
  function gamma(k, r) { var d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { var x = MK.randn(r), v = 1 + c * x; if (v <= 0) continue; v = v * v * v; var u = r(); if (u < 1 - 0.0331 * x * x * x * x) return d * v; if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; } }
  function beta(a, b, r) { var x = gamma(a, r), y = gamma(b, r); return x / (x + y); }
  function router() {
    var rnd = MK.rng(21), C = [];
    for (var i = 0; i < 10000; i++) C.push(rnd() < 0.6 ? beta(40, 1.2, rnd) : beta(6, 2, rnd));
    C.sort(function (a, b) { return a - b; });
    var root = MK.mount("demo-router",
      `<p class="demo-desc">10,000 documents a day; the model's confidence scores are assumed <b>calibrated</b> (a 0.95 is right 95% of the time). Documents at or above the threshold are processed automatically; the rest go to human review. Set the costs and find the threshold that minimizes total daily cost. <i class="muted">(Synthetic confidence distribution.)</i></p>
      <div class="demo-split split-r"><div class="demo-controls" style="margin-top:0">
        ${MK.slider("rt-t", "confidence threshold", 0.5, 0.999, 0.001, 0.9, function (v) { return v.toFixed(3); })}
        ${MK.slider("rt-r", "cost per review ($)", 0.1, 5, 0.1, 0.8, function (v) { return "$" + v.toFixed(2); })}
        ${MK.slider("rt-e", "cost per error ($)", 1, 500, 1, 50, function (v) { return "$" + v.toFixed(0); })}
        <div class="readout"><div><span>automated</span><b id="rt-a"></b></div><div><span>errors / day</span><b id="rt-x"></b></div><div><span>reviews / day (2 min each)</span><b id="rt-v"></b></div><div><span>total cost / day</span><b id="rt-c" class="hl"></b></div><div><span>cost-minimizing threshold</span><b id="rt-o"></b></div></div>
      </div><div><div class="demo-stage"><canvas id="rt-cv"></canvas></div></div></div>
      <div class="note-line" id="rt-n"></div>`);
    if (!root) return;
    var S = { t: 0.9, r: 0.8, e: 50 };
    MK.bind(root, "rt-t", function (v) { return v.toFixed(3); }, function (v) { S.t = v; upd(); });
    MK.bind(root, "rt-r", function (v) { return "$" + v.toFixed(2); }, function (v) { S.r = v; upd(); });
    MK.bind(root, "rt-e", function (v) { return "$" + v.toFixed(0); }, function (v) { S.e = v; upd(); });
    // prefix sums of (1 - c) from the top for fast evaluation
    var N = C.length, errAbove = new Float64Array(N + 1);
    for (var j = N - 1; j >= 0; j--) errAbove[j] = errAbove[j + 1] + (1 - C[j]);
    function idx(t) { var lo = 0, hi = N; while (lo < hi) { var m = (lo + hi) >> 1; if (C[m] < t) lo = m + 1; else hi = m; } return lo; }
    function at(t) { var k = idx(t); return { auto: N - k, err: errAbove[k], rev: k, cost: errAbove[k] * S.e + k * S.r }; }
    var best = 0.9;
    var api = OG.canvas(root.querySelector("#rt-cv"), function (ctx, w, h) {
      var pal = OG.palette(), L = 52, R = w - 10, T = 12, B = h - 24, X = function (t) { return L + (R - L) * (t - 0.5) / 0.5; };
      var pts = []; for (var i2 = 0; i2 <= 200; i2++) { var t = 0.5 + 0.5 * i2 / 200 - (i2 === 200 ? 0.0005 : 0); pts.push([t, at(t)]); }
      var mx = Math.max.apply(null, pts.map(function (p) { return p[1].cost; })), Y = function (v) { return B - (B - T) * v / mx; };
      [0, 0.5, 1].forEach(function (f) { MK.line(ctx, L, Y(mx * f), R, Y(mx * f), pal.grid, 1); MK.text(ctx, usd(mx * f), L - 6, Y(mx * f) + 4, pal.muted, pal, "right", 500, 9.5); });
      [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach(function (t) { MK.text(ctx, t.toFixed(1), X(t), h - 8, pal.muted, pal, "center", 500, 9.5); });
      [["cost", pal.phase, "total cost"], ["errc", pal.red, "error cost"], ["revc", pal.blue, "review cost"]].forEach(function (c, ci) {
        ctx.beginPath(); pts.forEach(function (p, k) { var v = c[0] === "cost" ? p[1].cost : c[0] === "errc" ? p[1].err * S.e : p[1].rev * S.r; k ? ctx.lineTo(X(p[0]), Y(v)) : ctx.moveTo(X(p[0]), Y(v)); });
        ctx.strokeStyle = c[1]; ctx.lineWidth = ci ? 1.6 : 2.8; ctx.stroke(); MK.text(ctx, c[2], R - 8, T + (B - T) * 0.35 + ci * 14, c[1], pal, "right", 700, 10.5);
      });
      MK.line(ctx, X(S.t), T, X(S.t), B, pal.text, 1.4, [4, 3]);
      MK.dot(ctx, X(best), Y(at(best).cost), 5, pal.green);
    }, { height: 260 });
    function upd() {
      best = 0.5; var bc = Infinity; for (var t = 0.5; t < 0.9995; t += 0.0005) { var c = at(t).cost; if (c < bc) { bc = c; best = t; } }
      var s = at(S.t);
      root.querySelector("#rt-a").textContent = MK.pct(s.auto / N, 1);
      root.querySelector("#rt-x").textContent = s.err.toFixed(0) + "  (" + MK.pct(s.auto ? s.err / s.auto : 0, 2) + " of automated)";
      root.querySelector("#rt-v").textContent = OG.fmt(s.rev, 0) + "  (" + (s.rev * 2 / 60).toFixed(0) + " h)";
      root.querySelector("#rt-c").textContent = usd(s.cost);
      root.querySelector("#rt-o").textContent = best.toFixed(3) + "  (" + usd(bc) + ")";
      root.querySelector("#rt-n").innerHTML = "The green dot marks the cheapest threshold. Below it, errors cost more than reviews would; above it, you pay reviewers to check documents the model almost always gets right. With calibrated scores, the optimum is where one more error avoided is worth exactly one more review: at confidence c, automating costs (1 − c) × error cost and reviewing costs the review cost, so the break-even confidence is 1 − review cost / error cost = <b>" + Math.max(0, 1 - S.r / S.e).toFixed(3) + "</b>. Check that the review hours fit your team's capacity.";
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Risk-tier orientation (EU AI Act categories, simplified)
     ====================================================================== */
  function tier() {
    var T = {
      prohibited: ["Prohibited practice", "var(--red)", "The EU AI Act bans this practice outright (with narrow exceptions defined in the Act). Don't build it."],
      high: ["High-risk", "var(--amber)", "Expect requirements for risk management, data governance, technical documentation, logging, transparency to users, human oversight, accuracy and robustness, and a conformity assessment before deployment."],
      limited: ["Transparency obligations", "var(--blue)", "People must be told they are interacting with an AI, or that content is AI-generated or manipulated. Good practice (evals, guardrails) still applies."],
      minimal: ["Minimal risk", "var(--green)", "No specific obligations under the Act beyond general law; voluntary codes of conduct and your own governance tiers still apply."]
    };
    var U = [
      ["Customer-service chatbot", "limited", "A system that interacts directly with people must make clear that they are talking to an AI."],
      ["Email spam filter", "minimal", "Low-stakes, ubiquitous filtering is the Act's typical example of minimal risk."],
      ["CV screening for hiring", "high", "AI used to recruit or select people, or to evaluate candidates, is listed among high-risk uses in employment."],
      ["Creditworthiness scoring of individuals", "high", "Evaluating creditworthiness or credit scores of natural persons is a listed high-risk use (with an exception for detecting financial fraud)."],
      ["Grading student exams", "high", "AI used to evaluate learning outcomes or determine access to education is a listed high-risk use."],
      ["AI-generated marketing video with realistic people", "limited", "Deepfake-style synthetic content must be disclosed as artificially generated or manipulated."],
      ["Emotion recognition of employees at work", "prohibited", "Inferring emotions of people in the workplace or in education is prohibited, except for medical or safety reasons."],
      ["Social scoring leading to unfavorable treatment", "prohibited", "Evaluating or classifying people by social behavior or personal traits, leading to detrimental treatment in unrelated contexts, is prohibited."],
      ["Internal coding assistant", "minimal", "Developer productivity tools are generally minimal risk for the deployer; obligations for general-purpose AI models fall mainly on the model's provider."],
      ["AI component of a medical device", "high", "AI that is a safety component of products covered by EU product-safety legislation, such as medical devices, is high-risk."]
    ];
    var root = MK.mount("demo-tier",
      `<p class="demo-desc">Pick a use case to see where it would likely fall under the EU AI Act's risk categories, and why. <b>This is an educational simplification, not legal advice</b>: real classification depends on details, exceptions, your role (provider or deployer) and the current text and timelines of the regulation. Involve your legal team.</p>
      <div class="chips" id="tr-u"></div><div id="tr-o"></div>`);
    if (!root) return;
    function show(u) {
      var t = T[u[1]];
      root.querySelector("#tr-o").innerHTML = '<div class="tier-out"><span class="tag" style="color:' + t[1] + ";border:1px solid " + t[1] + '">' + t[0] + "</span><h5>" + OG.esc(u[0]) + "</h5><p><b>Why:</b> " + u[2] + "</p><p><b>What that means:</b> " + t[2] + "</p></div>";
    }
    MK.chips(root.querySelector("#tr-u"), U.map(function (u) { return { label: u[0], value: u }; }), U[2], show);
    show(U[2]);
  }
})();
