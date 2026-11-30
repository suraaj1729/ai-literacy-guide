/* ==========================================================================
   Phase 3 · Deep Learning — demos part A (neural network basics)
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".bp-node rect{rx:10;ry:10}",
    ".bp-step{font-size:14.5px;line-height:1.6;color:var(--text-2);padding:12px 16px;border-radius:12px;background:var(--surface-2);border-left:3px solid var(--phase);min-height:72px}",
    ".pg-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px}",
    "@media (max-width:860px){.pg-grid{grid-template-columns:1fr}}"
  ]);
  var ACT = {
    sigmoid: { f: function (z) { return 1 / (1 + Math.exp(-z)); }, d: function (z) { var s = 1 / (1 + Math.exp(-z)); return s * (1 - s); }, tex: "\\sigma(z) = \\frac{1}{1+e^{-z}}" },
    tanh: { f: Math.tanh, d: function (z) { var t = Math.tanh(z); return 1 - t * t; }, tex: "\\tanh(z)" },
    relu: { f: function (z) { return Math.max(0, z); }, d: function (z) { return z > 0 ? 1 : 0; }, tex: "\\max(0, z)" },
    leaky: { f: function (z) { return z > 0 ? z : 0.1 * z; }, d: function (z) { return z > 0 ? 1 : 0.1; }, tex: "\\max(0.1z,\\, z)" },
    gelu: { f: function (z) { return 0.5 * z * (1 + Math.tanh(0.7978845608 * (z + 0.044715 * z * z * z))); }, d: function (z) { var h = 1e-4, g = ACT.gelu.f; return (g(z + h) - g(z - h)) / (2 * h); }, tex: "z\\,\\Phi(z)" },
    step: { f: function (z) { return z >= 0 ? 1 : 0; }, d: function () { return 0; }, tex: "\\mathbb{1}[z \\ge 0]" }
  };

  OG.onReady(function () { neuron(); acts(); backprop(); playground(); optim(); dropout(); });

  /* ======================================================================
     Anatomy of a neuron (SVG)
     ====================================================================== */
  function neuron() {
    var root = MK.mount("demo-neuron",
      `<p class="demo-desc">Adjust inputs, weights and bias. Edge thickness shows the size of each weight; <b style="color:var(--phase)">color</b> = positive and <b style="color:var(--pink)">pink</b> = negative. Switch the activation to see how the same weighted sum gets transformed. With the <b>step</b> activation this is Rosenblatt's 1958 perceptron.</p>
      <div class="demo-split"><div class="demo-stage" style="padding:8px"><svg id="ne-svg" class="net-svg" viewBox="0 0 560 300"></svg></div>
      <div class="demo-controls"><div class="chips" id="ne-act"></div>
        <div class="grid-2" style="margin:0">${MK.slider("ne-x1", "x₁", -2, 2, 0.1, 1, f2)}${MK.slider("ne-w1", "w₁", -2, 2, 0.1, 0.8, f2)}${MK.slider("ne-x2", "x₂", -2, 2, 0.1, -0.5, f2)}${MK.slider("ne-w2", "w₂", -2, 2, 0.1, -1.2, f2)}${MK.slider("ne-x3", "x₃", -2, 2, 0.1, 0.7, f2)}${MK.slider("ne-w3", "w₃", -2, 2, 0.1, 0.5, f2)}</div>
        ${MK.slider("ne-b", "bias b", -2, 2, 0.1, 0.1, f2)}</div></div>
      <div class="math-live" id="ne-math"></div>`);
    if (!root) return;
    var S = { x: [1, -0.5, 0.7], w: [0.8, -1.2, 0.5], b: 0.1, act: "sigmoid" };
    function draw() {
      var A = ACT[S.act], z = S.b + S.x[0] * S.w[0] + S.x[1] * S.w[1] + S.x[2] * S.w[2], a = A.f(z), svg = root.querySelector("#ne-svg"), s = "";
      var ys = [60, 150, 240];
      ys.forEach(function (y, i) {
        var w = S.w[i], col = w >= 0 ? "rgb(var(--phase-rgb))" : "var(--pink)";
        s += '<line x1="70" y1="' + y + '" x2="300" y2="150" stroke="' + col + '" stroke-width="' + (1 + Math.abs(w) * 4) + '" stroke-opacity=".85"/>';
        s += '<text x="185" y="' + ((y + 150) / 2 - 8) + '" fill="var(--text-2)" font-family="var(--font-mono)" font-size="12.5" text-anchor="middle">w' + (i + 1) + "=" + w.toFixed(1) + "</text>";
        s += '<circle cx="50" cy="' + y + '" r="26" fill="var(--solid)" stroke="var(--cyan)" stroke-width="2"/><text x="50" y="' + (y + 5) + '" fill="var(--text)" font-family="var(--font-mono)" font-size="13" font-weight="700" text-anchor="middle">' + S.x[i].toFixed(1) + "</text>";
        s += '<text x="12" y="' + (y + 4) + '" fill="var(--muted)" font-size="11" font-family="var(--font-mono)">x' + (i + 1) + "</text>";
      });
      s += '<line x1="300" y1="70" x2="300" y2="110" stroke="var(--violet)" stroke-width="2"/><text x="300" y="60" fill="var(--violet)" font-family="var(--font-mono)" font-size="12" text-anchor="middle">b=' + S.b.toFixed(1) + "</text>";
      s += '<circle cx="300" cy="150" r="40" fill="var(--solid-2)" stroke="var(--border-strong)" stroke-width="2"/><text x="300" y="146" fill="var(--text)" font-size="22" text-anchor="middle">Σ</text><text x="300" y="170" fill="rgb(var(--phase-rgb))" font-family="var(--font-mono)" font-size="13" font-weight="700" text-anchor="middle">z=' + z.toFixed(2) + "</text>";
      s += '<line x1="340" y1="150" x2="400" y2="150" stroke="var(--text-2)" stroke-width="2"/>';
      // mini activation plot
      var px = function (zz) { return 410 + (zz + 4) / 8 * 80; }, py = function (v) { return 190 - (v + 1) / 3 * 80; }, path = "";
      for (var k = 0; k <= 60; k++) { var zz = -4 + 8 * k / 60, v = OG.clamp(A.f(zz), -1, 2); path += (k ? "L" : "M") + px(zz).toFixed(1) + "," + py(v).toFixed(1); }
      s += '<rect x="402" y="100" width="96" height="100" rx="12" fill="var(--solid-2)" stroke="var(--border-strong)"/><path d="' + path + '" fill="none" stroke="rgb(var(--phase-rgb))" stroke-width="2.2"/>';
      s += '<circle cx="' + px(OG.clamp(z, -4, 4)) + '" cy="' + py(OG.clamp(a, -1, 2)) + '" r="4.5" fill="var(--text)"/><text x="450" y="92" fill="var(--muted)" font-family="var(--font-mono)" font-size="11" text-anchor="middle">φ = ' + S.act + "</text>";
      s += '<line x1="498" y1="150" x2="520" y2="150" stroke="var(--text-2)" stroke-width="2"/><circle cx="535" cy="150" r="20" fill="rgba(var(--phase-rgb),.2)" stroke="rgb(var(--phase-rgb))" stroke-width="2"/><text x="535" y="155" fill="var(--text)" font-family="var(--font-mono)" font-size="12" font-weight="700" text-anchor="middle">' + a.toFixed(2) + "</text>";
      svg.innerHTML = s;
      OG.tex(root.querySelector("#ne-math"), "z = (" + S.w.map(function (w, i) { return w.toFixed(1) + ")(" + S.x[i].toFixed(1); }).join(") + (") + ") + " + S.b.toFixed(1) + " = " + z.toFixed(2) + "\\qquad a = " + A.tex.split("=")[0] + "\\big|_{z=" + z.toFixed(2) + "} = " + a.toFixed(3), true);
    }
    MK.chips(root.querySelector("#ne-act"), ["sigmoid", "tanh", "relu", "step"].map(function (k) { return { label: k, value: k }; }), "sigmoid", function (v) { S.act = v; draw(); });
    [1, 2, 3].forEach(function (i) { MK.bind(root, "ne-x" + i, f2, function (v) { S.x[i - 1] = v; draw(); }); MK.bind(root, "ne-w" + i, f2, function (v) { S.w[i - 1] = v; draw(); }); });
    MK.bind(root, "ne-b", f2, function (v) { S.b = v; draw(); });
    draw();
  }

  /* ======================================================================
     Activation gallery
     ====================================================================== */
  function acts() {
    var NOTES = {
      sigmoid: "Smooth, outputs in (0, 1), so it can be read as a probability. But its slope is at most 0.25 and nearly zero for |z| &gt; 5, so deep stacks of sigmoids suffer <b>vanishing gradients</b>. Today it's used at outputs and in LSTM gates.",
      tanh: "Like sigmoid but zero-centered in (−1, 1), which usually trains better in hidden layers. Its slope reaches 1 at z = 0 but still saturates at the extremes. The classic RNN activation.",
      relu: "Dead simple: pass positives, zero out negatives. Its slope is exactly 1 for z &gt; 0, so gradients don't shrink, and it's very cheap to compute. The default since AlexNet (2012). Risk: <b>dead neurons</b> stuck at z &lt; 0 forever.",
      leaky: "ReLU with a small slope (here 0.1) for negatives, so a neuron can always recover. Variants include PReLU (a learned slope) and ELU.",
      gelu: "A smooth, probabilistic cousin of ReLU (it weighs z by the probability that a standard normal is below it). Slightly negative dip near −0.75. Used in BERT, GPT-2/3 and most transformers; Llama uses the related SwiGLU.",
      step: "The original perceptron: fire or don't. Its gradient is zero everywhere (and undefined at 0), so it <b>can't be trained by gradient descent</b>, which is why smooth activations replaced it."
    };
    var root = MK.mount("demo-acts",
      `<div class="chips" id="ac-sel"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="ac-cv"></canvas></div>
      <div class="demo-controls"><div class="math-live" id="ac-tex" style="margin-top:0"></div>${MK.slider("ac-z", "input z", -5, 5, 0.05, 1, f2)}
        <div class="readout" style="margin-top:0"><div><span>φ(z)</span><b id="ac-f" class="hl"></b></div><div><span>slope φ′(z)</span><b id="ac-d" style="color:var(--violet)"></b></div></div>
        <div class="note-line" id="ac-note"></div></div></div>`);
    if (!root) return;
    var S = { k: "relu", z: 1 };
    var api = OG.canvas(root.querySelector("#ac-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.mapper(w, h, -5.2, 5.2, -1.6, 3.2), A = ACT[S.k];
      MK.grid(ctx, P, 1, pal, 1);
      MK.curve(ctx, P, A.d, pal.violet, 2, [6, 5]);
      MK.curve(ctx, P, A.f, pal.phase, 3.2);
      MK.line(ctx, P.X(S.z), P.Y(0), P.X(S.z), P.Y(A.f(S.z)), pal.muted, 1, [3, 3]);
      MK.dot(ctx, P.X(S.z), P.Y(A.f(S.z)), 7, pal.phase, null, pal.phase); MK.dot(ctx, P.X(S.z), P.Y(A.d(S.z)), 5, pal.violet);
      MK.text(ctx, "φ(z)", 12, 16, pal.phase, pal, "left", 700); MK.text(ctx, "φ′(z) (dashed)", 60, 16, pal.violet, pal, "left", 600);
    }, { height: 300 });
    function upd() { var A = ACT[S.k]; root.querySelector("#ac-f").textContent = f3(A.f(S.z)); root.querySelector("#ac-d").textContent = f3(A.d(S.z)); root.querySelector("#ac-note").innerHTML = NOTES[S.k]; OG.tex(root.querySelector("#ac-tex"), "\\phi(z) = " + A.tex.replace(/^.*= /, ""), true); api.redraw(); }
    MK.chips(root.querySelector("#ac-sel"), ["sigmoid", "tanh", "relu", "leaky", "gelu", "step"].map(function (k) { return { label: k === "leaky" ? "leaky relu" : k, value: k }; }), "relu", function (v) { S.k = v; upd(); });
    MK.bind(root, "ac-z", f2, function (v) { S.z = v; upd(); });
    upd();
  }

  /* ======================================================================
     Backprop step-through on a tiny computational graph
     ====================================================================== */
  function backprop() {
    var root = MK.mount("demo-backprop",
      `<p class="demo-desc">A one-neuron "network": <code>L = (σ(w·x + b) − y)²</code>. Press <b>Next</b> to run the <b style="color:var(--phase)">forward pass</b> node by node, then the <b style="color:var(--violet)">backward pass</b>, where each node multiplies the incoming gradient by its local derivative (chain rule). Finally the weights are updated. Keep pressing and you're training.</p>
      <div class="demo-stage" style="padding:8px"><svg id="bp-svg" class="net-svg" viewBox="0 0 760 230"></svg></div>
      <div class="bp-step" id="bp-txt" style="margin-top:14px"></div>
      <div class="mk-row" style="margin-top:14px"><div class="btn-row"><button class="btn primary" id="bp-next" type="button">Next →</button><button class="btn" id="bp-auto" type="button">▶ Auto-train</button><button class="btn" id="bp-reset" type="button">↺ Reset</button></div>
        <div style="flex:1;min-width:220px">${MK.slider("bp-lr", "learning rate η", 0.1, 3, 0.1, 1, f2)}</div></div>
      <div class="readout"><div><span>step</span><b id="bp-k">0 / 10</b></div><div><span>iteration</span><b id="bp-it">0</b></div><div><span>loss L</span><b id="bp-L" class="hl">–</b></div><div><span>w</span><b id="bp-w"></b></div><div><span>b</span><b id="bp-b"></b></div></div>`);
    if (!root) return;
    var x = 1.5, y = 1, S = { w: -0.6, b: 0.2, lr: 1, k: 0, it: 0 }, V = {};
    function compute() {
      V.u = S.w * x; V.z = V.u + S.b; V.a = 1 / (1 + Math.exp(-V.z)); V.L = (V.a - y) * (V.a - y);
      V.dA = 2 * (V.a - y); V.dZ = V.dA * V.a * (1 - V.a); V.dU = V.dZ; V.dB = V.dZ; V.dW = V.dU * x;
    }
    var STEPS = [
      ["Ready", "Inputs: <b>x = 1.5</b>, target <b>y = 1</b>. Learnable parameters <b>w</b> and <b>b</b>. We want σ(w·x + b) to output 1."],
      ["fwd", function () { return "Forward ①: multiply: \\(u = w \\cdot x = " + f2(S.w) + " \\times 1.5 = " + f3(V.u) + "\\)"; }],
      ["fwd", function () { return "Forward ②: add bias: \\(z = u + b = " + f3(V.u) + " + " + f2(S.b) + " = " + f3(V.z) + "\\)"; }],
      ["fwd", function () { return "Forward ③: activation: \\(a = \\sigma(z) = " + f3(V.a) + "\\)"; }],
      ["fwd", function () { return "Forward ④: loss: \\(L = (a - y)^2 = (" + f3(V.a) + " - 1)^2 = " + f3(V.L) + "\\). Now walk backwards…"; }],
      ["bwd", function () { return "Backward ①: \\(\\frac{\\partial L}{\\partial a} = 2(a - y) = " + f3(V.dA) + "\\). Negative means increasing a would <em>reduce</em> the loss."; }],
      ["bwd", function () { return "Backward ②: through σ, local slope \\(\\sigma'(z) = a(1-a) = " + f3(V.a * (1 - V.a)) + "\\), so \\(\\frac{\\partial L}{\\partial z} = " + f3(V.dA) + " \\times " + f3(V.a * (1 - V.a)) + " = " + f3(V.dZ) + "\\)"; }],
      ["bwd", function () { return "Backward ③: the + node passes the gradient through unchanged (local slope 1): \\(\\frac{\\partial L}{\\partial b} = \\frac{\\partial L}{\\partial u} = " + f3(V.dZ) + "\\)"; }],
      ["bwd", function () { return "Backward ④: the × node multiplies by the <em>other</em> input: \\(\\frac{\\partial L}{\\partial w} = \\frac{\\partial L}{\\partial u} \\cdot x = " + f3(V.dU) + " \\times 1.5 = " + f3(V.dW) + "\\)"; }],
      ["upd", function () { return "Update: \\(w \\leftarrow w - \\eta \\frac{\\partial L}{\\partial w} = " + f2(S.w) + " - " + f2(S.lr) + " \\times (" + f3(V.dW) + ") = " + f3(S.w - S.lr * V.dW) + "\\), and \\(b \\leftarrow " + f3(S.b - S.lr * V.dB) + "\\). Press Next to run the next iteration with the improved weights."; }]
    ];
    function node(x0, y0, w, label, val, grad, on, gon) {
      return '<g><rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="62" rx="12" fill="' + (on ? "rgba(var(--phase-rgb),.14)" : "var(--solid)") + '" stroke="' + (on ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '" stroke-width="' + (on ? 2 : 1) + '"/>' +
        '<text x="' + (x0 + w / 2) + '" y="' + (y0 + 20) + '" fill="var(--muted)" font-family="var(--font-mono)" font-size="12" text-anchor="middle">' + label + "</text>" +
        '<text x="' + (x0 + w / 2) + '" y="' + (y0 + 42) + '" fill="' + (val != null ? "rgb(var(--phase-rgb))" : "var(--faint)") + '" font-family="var(--font-mono)" font-size="15" font-weight="700" text-anchor="middle">' + (val != null ? val : "?") + "</text>" +
        (grad != null ? '<text x="' + (x0 + w / 2) + '" y="' + (y0 + 84) + '" fill="var(--violet)" font-family="var(--font-mono)" font-size="12.5" font-weight="700" text-anchor="middle"' + (gon ? ' style="filter:drop-shadow(0 0 6px var(--violet))"' : "") + ">∂L=" + grad + "</text>" : "") + "</g>";
    }
    function arrow(x1, x2, y, active) { return '<line x1="' + x1 + '" y1="' + y + '" x2="' + (x2 - 6) + '" y2="' + y + '" stroke="' + (active ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '" stroke-width="2"/><polygon points="' + (x2 - 8) + "," + (y - 5) + " " + x2 + "," + y + " " + (x2 - 8) + "," + (y + 5) + '" fill="' + (active ? "rgb(var(--phase-rgb))" : "var(--border-strong)") + '"/>'; }
    function render() {
      var k = S.k, s = "", F = function (n) { return k >= n; }, B = function (n) { return k >= n; };
      s += node(10, 20, 80, "w", f2(S.w), B(8) ? f3(V.dW) : null, false, k === 8);
      s += node(10, 128, 80, "x", "1.5", null);
      s += '<line x1="90" y1="51" x2="140" y2="96" stroke="var(--border-strong)" stroke-width="2"/><line x1="90" y1="159" x2="140" y2="110" stroke="var(--border-strong)" stroke-width="2"/>';
      s += node(140, 72, 90, "u = w·x", F(1) ? f3(V.u) : null, B(7) ? f3(V.dU) : null, k === 1, k === 7);
      s += node(260, 128, 70, "b", f2(S.b), B(7) ? f3(V.dB) : null, false, k === 7);
      s += '<line x1="295" y1="128" x2="320" y2="110" stroke="var(--border-strong)" stroke-width="2"/>';
      s += arrow(230, 300, 103, F(2));
      s += node(300, 72, 100, "z = u + b", F(2) ? f3(V.z) : null, B(6) ? f3(V.dZ) : null, k === 2, k === 6);
      s += arrow(400, 440, 103, F(3));
      s += node(440, 72, 100, "a = σ(z)", F(3) ? f3(V.a) : null, B(5) ? f3(V.dA) : null, k === 3, k === 5);
      s += arrow(540, 580, 103, F(4));
      s += node(580, 72, 170, "L = (a − y)²", F(4) ? f3(V.L) : null, null, k === 4);
      if (k >= 5) s += '<text x="380" y="222" fill="var(--violet)" font-family="var(--font-mono)" font-size="12" text-anchor="middle">◀── gradients flow backward (chain rule) ──</text>';
      root.querySelector("#bp-svg").innerHTML = s;
      var st = STEPS[k], txt = typeof st[1] === "function" ? st[1]() : st[1], el = root.querySelector("#bp-txt");
      el.innerHTML = txt; el.style.borderLeftColor = st[0] === "bwd" ? "var(--violet)" : st[0] === "upd" ? "var(--green)" : "rgb(var(--phase-rgb))";
      OG.renderMath(el);
      root.querySelector("#bp-k").textContent = k + " / 9"; root.querySelector("#bp-it").textContent = S.it;
      root.querySelector("#bp-L").textContent = k >= 4 ? f3(V.L) : "–"; root.querySelector("#bp-w").textContent = f3(S.w); root.querySelector("#bp-b").textContent = f3(S.b);
    }
    function next() {
      if (S.k === 9) { S.w -= S.lr * V.dW; S.b -= S.lr * V.dB; S.it++; S.k = 1; compute(); }
      else S.k++;
      render();
    }
    var tm;
    root.querySelector("#bp-next").addEventListener("click", function () { clearInterval(tm); tm = null; root.querySelector("#bp-auto").textContent = "▶ Auto-train"; next(); });
    root.querySelector("#bp-auto").addEventListener("click", function () { if (tm) { clearInterval(tm); tm = null; this.textContent = "▶ Auto-train"; return; } this.textContent = "⏸ Pause"; tm = setInterval(next, 260); });
    root.querySelector("#bp-reset").addEventListener("click", function () { clearInterval(tm); tm = null; S.w = -0.6; S.b = 0.2; S.k = 0; S.it = 0; compute(); render(); });
    MK.bind(root, "bp-lr", f2, function (v) { S.lr = v; if (S.k >= 9) render(); });
    compute(); render();
  }

  /* ======================================================================
     Neural network playground (MLP + Adam, in-browser)
     ====================================================================== */
  function playground() {
    var root = MK.mount("demo-playground",
      `<div class="mk-row"><span class="lbl" style="margin:0">Data</span><div class="chips" id="pg-ds"></div></div>
      <div class="mk-row" style="margin-top:10px"><span class="lbl" style="margin:0">Input features</span><div class="chips" id="pg-feat"></div></div>
      <div class="pg-grid" style="margin-top:14px">
        <div><div class="demo-stage"><canvas id="pg-cv"></canvas></div>
          <div class="readout"><div><span>epoch</span><b id="pg-ep">0</b></div><div><span>train loss</span><b id="pg-tr" style="color:var(--cyan)"></b></div><div><span>test loss</span><b id="pg-te" style="color:var(--pink)"></b></div><div><span>test acc</span><b id="pg-acc" class="hl"></b></div></div></div>
        <div class="demo-controls" style="margin-top:0">
          <div class="demo-stage" style="padding:6px"><svg id="pg-net" class="net-svg" viewBox="0 0 400 230"></svg></div>
          <div class="grid-2" style="margin:0">${MK.slider("pg-L", "hidden layers", 0, 3, 1, 2)}${MK.slider("pg-N", "neurons / layer", 1, 8, 1, 5)}</div>
          <div class="grid-2" style="margin:0">${MK.slider("pg-lr", "learning rate", 0.003, 0.1, 0.001, 0.03, f3)}<div><span class="lbl">activation</span><div class="chips" id="pg-act"></div></div></div>
          <div class="btn-row"><button class="btn primary" id="pg-run" type="button">▶ Train</button><button class="btn" id="pg-step" type="button">+1 epoch</button><button class="btn" id="pg-reset" type="button">↺ New weights</button></div>
          <div class="demo-stage"><canvas id="pg-loss"></canvas></div>
        </div></div>`);
    if (!root) return;
    var FEATS = { x: function (p) { return p.x; }, y: function (p) { return p.y; }, "x²": function (p) { return p.x * p.x; }, "y²": function (p) { return p.y * p.y; }, xy: function (p) { return p.x * p.y; }, "sin x": function (p) { return Math.sin(3 * p.x); }, "sin y": function (p) { return Math.sin(3 * p.y); } };
    var S = { ds: "circles", feats: { x: 1, y: 1 }, L: 2, N: 5, lr: 0.03, act: "tanh", ep: 0, hist: [], seed: 1 }, train, test, net;
    function load() { train = P(S.ds, 7); test = P(S.ds, 71); }
    function P(name, seed) {
      if (name === "circles") return MK.data.circles(200, 0.08, seed);
      if (name === "xor") return MK.data.xor(200, 0.04, seed);
      if (name === "spiral") return MK.data.spiral(240, 0.04, seed);
      if (name === "moons") return MK.data.moons(200, 0.1, seed);
      return MK.data.linear(200, 0.05, seed);
    }
    function featList() { return Object.keys(FEATS).filter(function (k) { return S.feats[k]; }); }
    function phi(p) { return featList().map(function (k) { return FEATS[k](p); }); }
    function build() {
      var r = MK.rng(S.seed * 977 + 13), sizes = [featList().length]; for (var i = 0; i < S.L; i++) sizes.push(S.N); sizes.push(1);
      net = { sizes: sizes, W: [], B: [], mW: [], vW: [], mB: [], vB: [], t: 0 };
      for (var l = 1; l < sizes.length; l++) {
        var sc = Math.sqrt((S.act === "relu" ? 2 : 1) / sizes[l - 1]), W = [], z = [];
        for (var j = 0; j < sizes[l]; j++) { var row = []; for (var k = 0; k < sizes[l - 1]; k++) row.push(MK.randn(r) * sc); W.push(row); z.push(new Array(sizes[l - 1]).fill(0)); }
        net.W.push(W); net.B.push(new Array(sizes[l]).fill(0)); net.mW.push(z.map(function (q) { return q.slice(); })); net.vW.push(z.map(function (q) { return q.slice(); })); net.mB.push(new Array(sizes[l]).fill(0)); net.vB.push(new Array(sizes[l]).fill(0));
      }
      S.ep = 0; S.hist = [];
    }
    function act(z) { return S.act === "relu" ? Math.max(0, z) : S.act === "sigmoid" ? 1 / (1 + Math.exp(-z)) : Math.tanh(z); }
    function dact(a) { return S.act === "relu" ? (a > 0 ? 1 : 0) : S.act === "sigmoid" ? a * (1 - a) : 1 - a * a; }
    function forward(x) {
      var A = [x];
      for (var l = 0; l < net.W.length; l++) {
        var W = net.W[l], B = net.B[l], prev = A[l], out = new Array(W.length), last = l === net.W.length - 1;
        for (var j = 0; j < W.length; j++) { var s = B[j], row = W[j]; for (var k = 0; k < prev.length; k++) s += row[k] * prev[k]; out[j] = last ? 1 / (1 + Math.exp(-s)) : act(s); }
        A.push(out);
      }
      return A;
    }
    function predict(p) { return forward(phi(p))[net.W.length][0]; }
    function epoch() {
      var data = MK.shuffle(train.slice(), MK.rng(S.ep * 13 + 1)), bs = 16;
      for (var s = 0; s < data.length; s += bs) {
        var gW = net.W.map(function (W) { return W.map(function (r) { return new Array(r.length).fill(0); }); }), gB = net.B.map(function (b) { return new Array(b.length).fill(0); });
        var batch = data.slice(s, s + bs);
        batch.forEach(function (p) {
          var A = forward(phi(p)), Lc = net.W.length, delta = [A[Lc][0] - p.c];
          for (var l = Lc - 1; l >= 0; l--) {
            var prev = A[l], W = net.W[l], nd = new Array(prev.length).fill(0);
            for (var j = 0; j < W.length; j++) { gB[l][j] += delta[j]; for (var k = 0; k < prev.length; k++) { gW[l][j][k] += delta[j] * prev[k]; nd[k] += delta[j] * W[j][k]; } }
            if (l > 0) delta = nd.map(function (d, k) { return d * dact(A[l][k]); });
          }
        });
        net.t++;
        var b1 = 0.9, b2 = 0.999, lr = S.lr * Math.sqrt(1 - Math.pow(b2, net.t)) / (1 - Math.pow(b1, net.t)), n = batch.length;
        for (var l = 0; l < net.W.length; l++) for (var j = 0; j < net.W[l].length; j++) {
          for (var k = 0; k < net.W[l][j].length; k++) { var g = gW[l][j][k] / n + 1e-4 * net.W[l][j][k]; net.mW[l][j][k] = b1 * net.mW[l][j][k] + (1 - b1) * g; net.vW[l][j][k] = b2 * net.vW[l][j][k] + (1 - b2) * g * g; net.W[l][j][k] -= lr * net.mW[l][j][k] / (Math.sqrt(net.vW[l][j][k]) + 1e-8); }
          var gb = gB[l][j] / n; net.mB[l][j] = b1 * net.mB[l][j] + (1 - b1) * gb; net.vB[l][j] = b2 * net.vB[l][j] + (1 - b2) * gb * gb; net.B[l][j] -= lr * net.mB[l][j] / (Math.sqrt(net.vB[l][j]) + 1e-8);
        }
      }
      S.ep++;
    }
    function lossOf(pts) { var L = 0, ok = 0; pts.forEach(function (p) { var q = OG.clamp(predict(p), 1e-6, 1 - 1e-6); L -= p.c ? Math.log(q) : Math.log(1 - q); if ((q >= 0.5 ? 1 : 0) === p.c) ok++; }); return [L / pts.length, ok / pts.length]; }
    load(); build();
    var api = OG.canvas(root.querySelector("#pg-cv"), function (ctx, w, h) {
      var pal = OG.palette(), Pm = MK.squareMapper(w, h, 1.25);
      MK.heat(ctx, Pm, function (x, y) { return predict({ x: x, y: y }); }, 6, 0.55);
      MK.grid(ctx, Pm, 0.5, pal);
      test.forEach(function (p) { MK.dot(ctx, Pm.X(p.x), Pm.Y(p.y), 3, null, MK.cls(p.c, .55)); });
      MK.points(ctx, Pm, train, 4, pal);
    }, { height: 380 });
    var lapi = OG.canvas(root.querySelector("#pg-loss"), function (ctx, w, h) {
      var pal = OG.palette(), H = S.hist; if (H.length < 2) { MK.text(ctx, "loss curve appears while training", w / 2, h / 2, pal.muted, pal, "center"); return; }
      var mx = Math.max(0.75, Math.max.apply(null, H.map(function (e) { return Math.max(e[0], e[1]); })));
      [0, 1].forEach(function (k) { ctx.beginPath(); H.forEach(function (e, i) { var x = 4 + (w - 8) * i / (H.length - 1), y = h - 4 - (h - 8) * Math.min(e[k], mx) / mx; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = MK.cls(k); ctx.lineWidth = 2; ctx.stroke(); });
    }, { height: 70 });
    function drawNet() {
      var sizes = net.sizes, cols = sizes.length, s = "", pos = [], fl = featList();
      sizes.forEach(function (n, l) { var x = 40 + (320 * l) / (cols - 1), arr = []; for (var j = 0; j < n; j++) arr.push([x, 115 + (j - (n - 1) / 2) * Math.min(28, 200 / Math.max(n, 1))]); pos.push(arr); });
      var mx = 0.01; net.W.forEach(function (W) { W.forEach(function (r) { r.forEach(function (v) { mx = Math.max(mx, Math.abs(v)); }); }); });
      net.W.forEach(function (W, l) { W.forEach(function (r, j) { r.forEach(function (v, k) { var a = pos[l][k], b = pos[l + 1][j]; s += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + (v >= 0 ? "rgb(var(--phase-rgb))" : "var(--pink)") + '" stroke-opacity="' + (0.15 + 0.85 * Math.abs(v) / mx).toFixed(2) + '" stroke-width="' + (0.6 + 3 * Math.abs(v) / mx).toFixed(2) + '"/>'; }); }); });
      pos.forEach(function (arr, l) { arr.forEach(function (p, j) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (l === 0 || l === cols - 1 ? 10 : 8) + '" fill="var(--solid-2)" stroke="' + (l === 0 ? "var(--cyan)" : l === cols - 1 ? "var(--pink)" : "var(--text-2)") + '" stroke-width="2"/>'; if (l === 0) s += '<text x="' + (p[0] - 16) + '" y="' + (p[1] + 4) + '" fill="var(--text-2)" font-family="var(--font-mono)" font-size="10" text-anchor="end">' + fl[j] + "</text>"; }); });
      s += '<text x="200" y="224" fill="var(--muted)" font-family="var(--font-mono)" font-size="10.5" text-anchor="middle">' + sizes.join(" → ") + "  ·  " + net.W.reduce(function (a, W) { return a + W.length * (W[0].length + 1); }, 0) + " parameters</text>";
      root.querySelector("#pg-net").innerHTML = s;
    }
    function upd() {
      var tr = lossOf(train), te = lossOf(test);
      if (S.ep) { S.hist.push([tr[0], te[0]]); if (S.hist.length > 300) S.hist.shift(); }
      root.querySelector("#pg-ep").textContent = S.ep; root.querySelector("#pg-tr").textContent = f3(tr[0]); root.querySelector("#pg-te").textContent = f3(te[0]); root.querySelector("#pg-acc").textContent = MK.pct(te[1]);
      api.redraw(); lapi.redraw(); drawNet();
    }
    var frame = 0, loop = MK.loop(function () { epoch(); frame++; if (frame % 2 === 0) upd(); if (S.ep > 3000) stop(); });
    function stop() { loop.stop(); root.querySelector("#pg-run").textContent = "▶ Train"; }
    function rebuild() { stop(); build(); upd(); }
    root.querySelector("#pg-run").addEventListener("click", function () { if (loop.running) stop(); else { loop.start(); this.textContent = "⏸ Pause"; } });
    root.querySelector("#pg-step").addEventListener("click", function () { epoch(); upd(); });
    root.querySelector("#pg-reset").addEventListener("click", function () { S.seed++; rebuild(); });
    MK.chips(root.querySelector("#pg-ds"), ["circles", "xor", "moons", "spiral", "linear"].map(function (d) { return { label: d, value: d }; }), "circles", function (v) { S.ds = v; load(); rebuild(); });
    MK.chips(root.querySelector("#pg-act"), ["tanh", "relu", "sigmoid"].map(function (d) { return { label: d, value: d }; }), "tanh", function (v) { S.act = v; rebuild(); });
    var fh = root.querySelector("#pg-feat");
    Object.keys(FEATS).forEach(function (k) {
      var b = OG.el("button", { class: "chip" + (S.feats[k] ? " is-on" : ""), type: "button" }, k);
      b.addEventListener("click", function () { S.feats[k] = !S.feats[k]; if (!featList().length) S.feats[k] = 1; b.classList.toggle("is-on", !!S.feats[k]); rebuild(); });
      fh.appendChild(b);
    });
    MK.bind(root, "pg-L", null, function (v) { S.L = v; rebuild(); });
    MK.bind(root, "pg-N", null, function (v) { S.N = v; rebuild(); });
    MK.bind(root, "pg-lr", f3, function (v) { S.lr = v; });
    upd();
  }

  /* ======================================================================
     Optimizer race on Rosenbrock-style valley
     ====================================================================== */
  function optim() {
    var root = MK.mount("demo-optim",
      `<p class="demo-desc">A curved, narrow valley, a classic hard case (a Rosenbrock function). The minimum ★ is at (1, 1). Four optimizers start from the same point. <b>Click the landscape</b> to choose a new start, then press <b>Race</b>. Notice SGD crawling along the valley floor, Momentum overshooting and swinging, and RMSProp and Adam adapting their step sizes.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="op-cv"></canvas></div>
      <div class="demo-controls">${MK.slider("op-lr", "learning-rate multiplier", 0.2, 3, 0.1, 1, f2)}
        <div class="btn-row"><button class="btn primary" id="op-run" type="button">🏁 Race</button><button class="btn" id="op-reset" type="button">↺ Reset</button></div>
        <div id="op-board" class="bars"></div><div class="note-line" id="op-step">step 0</div></div></div>`);
    if (!root) return;
    function f(x, y) { return (1 - x) * (1 - x) + 5 * (y - x * x) * (y - x * x); }
    function g(x, y) { return [-2 * (1 - x) - 20 * x * (y - x * x), 10 * (y - x * x)]; }
    var OPT = [
      { n: "SGD", c: "#e9eaf2", lr: 0.012 }, { n: "Momentum", c: "#3dd6d0", lr: 0.004 }, { n: "RMSProp", c: "#ff6fae", lr: 0.02 }, { n: "Adam", c: "#f5c451", lr: 0.06 }
    ];
    var S = { start: [-1.6, 2.4], mult: 1, t: 0, st: [] }, P;
    function reset() { S.t = 0; S.st = OPT.map(function () { return { p: S.start.slice(), v: [0, 0], s: [0, 0], m: [0, 0], path: [S.start.slice()] }; }); }
    function stepAll() {
      S.t++;
      OPT.forEach(function (o, k) {
        var s = S.st[k], gr = g(s.p[0], s.p[1]), lr = o.lr * S.mult;
        if (!isFinite(s.p[0]) || Math.abs(s.p[0]) > 20) return;
        for (var i = 0; i < 2; i++) {
          if (o.n === "SGD") s.p[i] -= lr * gr[i];
          else if (o.n === "Momentum") { s.v[i] = 0.9 * s.v[i] + gr[i]; s.p[i] -= lr * s.v[i]; }
          else if (o.n === "RMSProp") { s.s[i] = 0.9 * s.s[i] + 0.1 * gr[i] * gr[i]; s.p[i] -= lr * gr[i] / (Math.sqrt(s.s[i]) + 1e-8); }
          else { s.m[i] = 0.9 * s.m[i] + 0.1 * gr[i]; s.s[i] = 0.999 * s.s[i] + 0.001 * gr[i] * gr[i]; var mh = s.m[i] / (1 - Math.pow(0.9, S.t)), vh = s.s[i] / (1 - Math.pow(0.999, S.t)); s.p[i] -= lr * mh / (Math.sqrt(vh) + 1e-8); }
        }
        s.path.push(s.p.slice());
      });
    }
    reset();
    var api = OG.canvas(root.querySelector("#op-cv"), function (ctx, w, h) {
      var pal = OG.palette(); P = MK.mapper(w, h, -2.2, 2.2, -1.2, 3.4);
      MK.landscape(ctx, P, f, Math.log(0.01), Math.log(f(-2.2, -1.2) + 1), 9);
      MK.text(ctx, "★", P.X(1), P.Y(1), pal.text, pal, "center", 700, 20);
      OPT.forEach(function (o, k) {
        var s = S.st[k]; ctx.beginPath(); s.path.forEach(function (q, i) { var x = P.X(OG.clamp(q[0], -50, 50)), y = P.Y(OG.clamp(q[1], -50, 50)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = o.c; ctx.lineWidth = 2; ctx.globalAlpha = .9; ctx.stroke(); ctx.globalAlpha = 1;
        MK.dot(ctx, P.X(OG.clamp(s.p[0], -50, 50)), P.Y(OG.clamp(s.p[1], -50, 50)), 6, o.c, "#000", o.c);
      });
      MK.dot(ctx, P.X(S.start[0]), P.Y(S.start[1]), 5, null, pal.text);
    }, { height: 380 });
    function board() {
      root.querySelector("#op-board").innerHTML = OPT.map(function (o, k) {
        var s = S.st[k], L = f(s.p[0], s.p[1]), ok = isFinite(L) && L < 1e6, wd = ok ? Math.max(2, 100 - Math.log10(L + 1e-6) * -20 - 40) : 100;
        return '<div class="bar-row"><span class="name" style="color:' + o.c + '">' + o.n + '</span><div class="bar-track"><div class="bar-fill" style="width:' + OG.clamp(100 - (Math.log10(Math.max(L, 1e-6)) + 6) / 9 * 100, 2, 100) + "%;background:" + o.c + '"></div></div><span class="val">' + (ok ? (L < 0.001 ? L.toExponential(0) : L.toFixed(3)) : "💥") + "</span></div>";
      }).join("");
      root.querySelector("#op-step").innerHTML = "step <b>" + S.t + "</b> · bars show progress toward the minimum (log scale); the value is the current loss";
    }
    var loop = MK.loop(function () { for (var k = 0; k < 3; k++) stepAll(); api.redraw(); board(); if (S.t >= 900) { loop.stop(); root.querySelector("#op-run").textContent = "🏁 Race"; } });
    root.querySelector("#op-run").addEventListener("click", function () { if (loop.running) { loop.stop(); this.textContent = "🏁 Race"; return; } if (S.t >= 900) reset(); loop.start(); this.textContent = "⏸ Pause"; });
    root.querySelector("#op-reset").addEventListener("click", function () { loop.stop(); root.querySelector("#op-run").textContent = "🏁 Race"; reset(); api.redraw(); board(); });
    MK.bind(root, "op-lr", f2, function (v) { S.mult = v; });
    var cv = root.querySelector("#op-cv"); cv.style.cursor = "crosshair";
    cv.addEventListener("click", function (e) { var p = OG.pointer(cv, e); S.start = [P.ix(p.x), P.iy(p.y)]; loop.stop(); root.querySelector("#op-run").textContent = "🏁 Race"; reset(); api.redraw(); board(); });
    board();
  }

  /* ======================================================================
     Dropout visual
     ====================================================================== */
  function dropout() {
    var root = MK.mount("demo-dropout",
      `<p class="demo-desc">Each training step randomly drops (✕) each hidden neuron with probability <b>p</b>, so every step trains a different thinned sub-network. In <b>inference</b> mode all neurons are active.</p>
      <div class="demo-split"><div class="demo-stage" style="padding:8px"><svg id="do-svg" class="net-svg" viewBox="0 0 520 260"></svg></div>
      <div class="demo-controls">${MK.slider("do-p", "dropout probability p", 0, 0.8, 0.05, 0.4, f2)}
        <div class="chips" id="do-mode"></div>
        <div class="btn-row"><button class="btn primary" id="do-step" type="button">Next training step</button><button class="btn" id="do-auto" type="button">▶ Auto</button></div>
        <div class="readout" style="margin-top:0"><div><span>active hidden neurons</span><b id="do-a" class="hl"></b></div><div><span>possible sub-networks</span><b id="do-n">2¹⁶</b></div></div>
        <div class="note-line" id="do-note"></div></div></div>`);
    if (!root) return;
    var L = [4, 8, 8, 2], S = { p: 0.4, train: true, mask: [] };
    function sample() { S.mask = L.map(function (n, l) { var m = []; for (var i = 0; i < n; i++) m.push(l === 0 || l === L.length - 1 || !S.train ? 1 : (Math.random() >= S.p ? 1 : 0)); return m; }); }
    function draw() {
      var s = "", pos = L.map(function (n, l) { var arr = []; for (var j = 0; j < n; j++) arr.push([60 + l * 133, 130 + (j - (n - 1) / 2) * 28]); return arr; });
      for (var l = 0; l < L.length - 1; l++) pos[l].forEach(function (a, i) { pos[l + 1].forEach(function (b, j) { var on = S.mask[l][i] && S.mask[l + 1][j]; s += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + (on ? "rgb(var(--phase-rgb))" : "var(--border)") + '" stroke-opacity="' + (on ? 0.55 : 0.25) + '" stroke-width="' + (on ? 1.3 : 0.6) + '"/>'; }); });
      pos.forEach(function (arr, l) { arr.forEach(function (p, j) { var on = S.mask[l][j]; s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="10" fill="' + (on ? "var(--solid-2)" : "var(--bg)") + '" stroke="' + (on ? (l === 0 ? "var(--cyan)" : l === L.length - 1 ? "var(--pink)" : "rgb(var(--phase-rgb))") : "var(--faint)") + '" stroke-width="2"/>'; if (!on) s += '<text x="' + p[0] + '" y="' + (p[1] + 5) + '" fill="var(--red)" font-size="14" font-weight="700" text-anchor="middle">✕</text>'; }); });
      root.querySelector("#do-svg").innerHTML = s;
      var act = S.mask[1].concat(S.mask[2]).filter(Boolean).length;
      root.querySelector("#do-a").textContent = act + " / 16";
      root.querySelector("#do-note").innerHTML = S.train ? "Training mode: each step uses a random sub-network. Over training, the full network behaves like an average of up to 2¹⁶ = 65,536 sub-networks, a cheap ensemble." : "Inference mode: all neurons active. (In PyTorch, <code>model.eval()</code>; activations were scaled by 1/(1−p) during training so magnitudes match.)";
    }
    MK.chips(root.querySelector("#do-mode"), [{ label: "training", value: true }, { label: "inference", value: false }], true, function (v) { S.train = v; sample(); draw(); });
    MK.bind(root, "do-p", f2, function (v) { S.p = v; sample(); draw(); });
    root.querySelector("#do-step").addEventListener("click", function () { sample(); draw(); });
    var tm; root.querySelector("#do-auto").addEventListener("click", function () { if (tm) { clearInterval(tm); tm = null; this.textContent = "▶ Auto"; return; } this.textContent = "⏸ Stop"; tm = setInterval(function () { sample(); draw(); }, 600); });
    sample(); draw();
  }
})();
