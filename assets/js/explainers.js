/* ==========================================================================
   The One Guide · Scroll-driven explainers
   A small engine: a sticky stage + step cards. As each card reaches the middle
   of the viewport, the stage is told to show that step. Stages are plain SVG,
   restyled by CSS transitions, so motion is smooth and cheap.
   ========================================================================== */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function mk(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function col(v) { // diverging: cool (negative) to warm (positive)
    v = Math.max(-1, Math.min(1, v));
    var a = Math.abs(v), c = v < 0 ? [90, 169, 255] : [255, 138, 61];
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (0.12 + 0.82 * a).toFixed(3) + ")";
  }

  /* ----------------------------- engine ----------------------------- */
  function engine(stage) {
    var steps = OG.$$(".sc-step"), rail = document.getElementById("sc-rail"), cap = document.getElementById("sc-cap"), cur = 0;
    steps.forEach(function (s, i) {
      var b = OG.el("button", { type: "button", "aria-label": "Go to step " + (i + 1) });
      b.addEventListener("click", function () { s.scrollIntoView({ behavior: "smooth", block: "center" }); });
      rail.appendChild(b);
    });
    function go(n) {
      if (n === cur) return; cur = n;
      steps.forEach(function (s, i) { s.classList.toggle("is-active", i + 1 === n); });
      OG.$$("button", rail).forEach(function (b, i) { b.classList.toggle("is-on", i + 1 === n); b.classList.toggle("is-past", i + 1 < n); });
      cap.textContent = steps[n - 1].querySelector(".sc-n").textContent;
      stage(n);
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) go(+e.target.getAttribute("data-step")); });
      }, { rootMargin: "-45% 0px -45% 0px" });
      steps.forEach(function (s) { io.observe(s); });
    }
    go(1);
  }

  /* ----------------------- transformer stage ------------------------ */
  function transformer() {
    var svg = document.getElementById("sc-svg"), r = rng(42);
    var TOK = ["One", "ring", "to", "rule", "them"], IDS = ["3,412", "12,907", "311", "6,281", "2,847"], X = [70, 174, 278, 382, 486], TY = 132;
    var D = 8, VEC = TOK.map(function () { var v = []; for (var i = 0; i < D; i++) v.push(r() * 2 - 1); return v; });
    var POSV = TOK.map(function (t, p) { var v = []; for (var i = 0; i < D; i++) v.push(0.35 * Math.sin(p / Math.pow(4, i / D) + i)); return v; });
    var A = [0.08, 0.46, 0.06, 0.22, 0.18], B = [0.03, 0.07, 0.10, 0.55, 0.25];
    var withPos = VEC.map(function (v, p) { return v.map(function (x, i) { return Math.max(-1, Math.min(1, x + POSV[p][i])); }); });
    var mixed = withPos[4].map(function (x, i) { var s = 0; for (var p = 0; p < 5; p++) s += (0.5 * A[p] + 0.5 * B[p]) * withPos[p][i]; return Math.max(-1, Math.min(1, x + 0.9 * s)); });
    var ffn = mixed.map(function (x, i) { return Math.tanh(1.6 * x + 0.5 * Math.sin(3 * i)); });
    var final = [0.92, -0.71, 0.66, 0.85, -0.6, 0.18, -0.88, 0.74];
    var LOG = [["all", 9.1], ["the", 6.2], ["both", 5.0], ["us", 4.4], ["men", 3.1]];
    function sm(T) { var m = 9.1, e = LOG.map(function (l) { return Math.exp((l[1] - m) / T); }), s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (x) { return x / s; }); }
    var P1 = sm(1);

    // arcs (drawn first so tokens sit on top)
    var gA = mk("g", { class: "g-attn g-attn-a" }, svg), gB = mk("g", { class: "g-attn g-attn-b" }, svg);
    [[gA, A, "a"], [gB, B, "b"]].forEach(function (h) {
      for (var p = 0; p < 4; p++) {
        var x1 = X[4] - 10, x2 = X[p] + 12, mid = (x1 + x2) / 2, lift = 18 + (x1 - x2) * 0.16;
        mk("path", { d: "M" + x1 + "," + (TY - 22) + " Q" + mid + "," + (TY - 22 - lift * 1.6) + " " + x2 + "," + (TY - 22), class: "sc-arc sc-arc-" + h[2], style: "stroke-width:" + (1 + h[1][p] * 16).toFixed(1) }, h[0]);
        mk("text", { x: X[p] - 18, y: TY - 30, class: "sc-pct sc-pct-" + h[2] }, h[0], Math.round(h[1][p] * 100) + "%");
      }
      mk("text", { x: X[4] + 24, y: TY - 30, class: "sc-pct sc-pct-" + h[2] }, h[0], Math.round(h[1][4] * 100) + "% self");
    });

    // tokens and ids
    var gT = mk("g", { class: "g-tok" }, svg), boxes = [];
    TOK.forEach(function (t, i) {
      var g = mk("g", { class: "sc-tok" + (i === 4 ? " is-last" : "") }, gT);
      boxes.push(g);
      mk("rect", { x: X[i] - 46, y: TY - 20, width: 92, height: 40, rx: 10 }, g);
      mk("text", { x: X[i], y: TY + 6, class: "sc-word" }, g, t);
      mk("text", { x: X[i], y: TY + 42, class: "sc-id g-ids" }, g, "#" + IDS[i]);
    });
    var gNew = mk("g", { class: "g-new sc-tok is-new" }, svg);
    mk("rect", { x: 544, y: TY - 20, width: 92, height: 40, rx: 10 }, gNew);
    mk("text", { x: 590, y: TY + 6, class: "sc-word" }, gNew, "all");

    // vectors
    var gV = mk("g", { class: "g-vec" }, svg), cells = [];
    TOK.forEach(function (t, p) {
      cells.push([]);
      for (var i = 0; i < D; i++) cells[p].push(mk("rect", { x: X[p] - 20, y: 196 + i * 11, width: 40, height: 9, rx: 2, class: "sc-cell" }, gV));
      mk("text", { x: X[p], y: 298, class: "sc-pos g-posl" }, gV, "pos " + p);
      mk("text", { x: X[p], y: 316, class: "sc-kv g-kv" }, gV, "K V cached");
    });
    mk("text", { x: 18, y: 240, class: "sc-side" }, gV, "d");

    // layer stack
    var gS = mk("g", { class: "g-stack" }, svg), blocks = [];
    for (var b = 0; b < 6; b++) {
      var y = 500 - b * 34, gb = mk("g", { class: "sc-block" + (b === 0 ? " is-first" : "") }, gS);
      blocks.push(gb);
      mk("rect", { x: 150, y: y - 26, width: 150, height: 26, rx: 6, class: "sc-att" }, gb);
      mk("rect", { x: 304, y: y - 26, width: 150, height: 26, rx: 6, class: "sc-ffn" }, gb);
      mk("text", { x: 225, y: y - 9, class: "sc-blabel" }, gb, "attention");
      mk("text", { x: 379, y: y - 9, class: "sc-blabel" }, gb, "feed-forward");
    }
    mk("text", { x: 302, y: 532, class: "sc-times g-times", "text-anchor": "middle" }, gS, "× 32 layers: the same block, repeated");
    mk("text", { x: 302, y: 532, class: "sc-times sc-times-1", "text-anchor": "middle" }, gS, "one block = attention + feed-forward");
    mk("line", { x1: 130, y1: 505, x2: 130, y2: 300, class: "sc-resid" }, gS);
    mk("text", { x: 122, y: 400, class: "sc-side", transform: "rotate(-90 122 400)" }, gS, "residual stream");
    var traveler = mk("g", { class: "sc-trav" }, gS), tcells = [];
    for (var i2 = 0; i2 < D; i2++) tcells.push(mk("rect", { x: 520 + i2 * 13, y: 0, width: 11, height: 18, rx: 2, class: "sc-cell" }, traveler));

    // logits / probabilities
    var gL = mk("g", { class: "g-logit" }, svg), bars = [], vals = [];
    LOG.forEach(function (l, i) {
      var y = 362 + i * 36;
      mk("text", { x: 150, y: y + 15, class: "sc-cand" }, gL, l[0]);
      mk("rect", { x: 162, y: y, width: 380, height: 22, rx: 5, class: "sc-bar-bg" }, gL);
      bars.push(mk("rect", { x: 162, y: y, width: 0, height: 22, rx: 5, class: "sc-bar" + (i === 0 ? " is-top" : "") }, gL));
      vals.push(mk("text", { x: 550, y: y + 15, class: "sc-val" }, gL, ""));
    });
    mk("text", { x: 162, y: 548, class: "sc-side g-note" }, gL, "top 5 of ~50,000 tokens · renormalized over these five");

    // bottom panels for the early steps
    var b1 = mk("g", { class: "g-b1" }, svg);
    mk("text", { x: 320, y: 420, class: "sc-prompt" }, b1, "One ring to rule them");
    mk("rect", { x: 506, y: 398, width: 3, height: 30, class: "sc-cursor" }, b1);
    mk("text", { x: 320, y: 458, class: "sc-side", "text-anchor": "middle" }, b1, "the model must predict what comes next");
    var b2 = mk("g", { class: "g-b2" }, svg);
    mk("text", { x: 170, y: 352, class: "sc-side" }, b2, "VOCABULARY (≈ 50,000 entries)");
    [["#311", "to"], ["#2,847", "them"], ["#3,412", "One"], ["#6,281", "rule"], ["#12,907", "ring"], ["#48,113", "Mordor"]].forEach(function (v, i) {
      var y = 376 + i * 26; mk("rect", { x: 170, y: y - 16, width: 300, height: 22, rx: 5, class: "sc-vrow" + (i < 5 ? " is-used" : "") }, b2);
      mk("text", { x: 182, y: y, class: "sc-vid" }, b2, v[0]); mk("text", { x: 290, y: y, class: "sc-vword" }, b2, v[1]);
    });
    var b3 = mk("g", { class: "g-b3" }, svg), rr = rng(7);
    mk("text", { x: 150, y: 352, class: "sc-side" }, b3, "EMBEDDING TABLE · one learned row per token");
    ["#2,845", "#2,846", "#2,847", "#2,848", "#2,849"].forEach(function (lbl, i) {
      var y = 372 + i * 28, hot = i === 2;
      mk("text", { x: 150, y: y + 15, class: "sc-vid" + (hot ? " is-hot" : "") }, b3, lbl);
      for (var c = 0; c < D; c++) mk("rect", { x: 230 + c * 30, y: y, width: 26, height: 20, rx: 3, style: "fill:" + (hot ? col(VEC[4][c]) : col((rr() * 2 - 1) * 0.6)), class: hot ? "" : "sc-dim" }, b3);
      if (hot) mk("text", { x: 478, y: y + 15, class: "sc-pct sc-pct-b", "text-anchor": "start" }, b3, "← \"them\"");
    });
    var b4 = mk("g", { class: "g-b4" }, svg);
    mk("text", { x: 120, y: 352, class: "sc-side" }, b4, "\"them\" at position 4");
    [["token", VEC[4]], ["+ position", POSV[4]], ["= input", withPos[4]]].forEach(function (row, k) {
      var y = 372 + k * 40;
      mk("text", { x: 220, y: y + 16, class: "sc-vid", "text-anchor": "end" }, b4, row[0]);
      for (var c = 0; c < D; c++) mk("rect", { x: 236 + c * 32, y: y, width: 28, height: 24, rx: 3, style: "fill:" + col(row[1][c]) }, b4);
    });
    [["g-b5", A, "a", "head A: which noun does \"them\" refer to?"], ["g-b6", B, "b", "head B: what is the previous word?"]].forEach(function (h) {
      var g = mk("g", { class: h[0] }, svg);
      mk("text", { x: 320, y: 360, class: "sc-side", "text-anchor": "middle" }, g, "weights = softmax( q·k / √d )   ·   " + h[3]);
      h[1].forEach(function (wv, p) {
        mk("rect", { x: X[p] - 18, y: 500 - 240 * wv, width: 36, height: 240 * wv, rx: 4, class: "sc-wbar sc-wbar-" + h[2] }, g);
        mk("text", { x: X[p], y: 518, class: "sc-id" }, g, TOK[p]);
      });
    });

    var b12 = mk("g", { class: "g-b12" }, svg);
    mk("text", { x: 320, y: 368, class: "sc-side", "text-anchor": "middle" }, b12, "NEXT FORWARD PASS · only the new token is computed");
    TOK.forEach(function (t, p) {
      mk("rect", { x: X[p] - 34, y: 420, width: 68, height: 34, rx: 7, class: "sc-cache" }, b12);
      mk("text", { x: X[p], y: 442, class: "sc-id" }, b12, "K,V · " + t);
      mk("path", { d: "M590,412 Q" + ((590 + X[p]) / 2) + "," + (380 - (590 - X[p]) * 0.05) + " " + X[p] + ",418", class: "sc-arc sc-arc-b", style: "stroke-width:1.4;opacity:.6" }, b12);
    });
    mk("rect", { x: 548, y: 412, width: 84, height: 44, rx: 8, class: "sc-qbox" }, b12);
    mk("text", { x: 590, y: 431, class: "sc-vword", "text-anchor": "middle" }, b12, "q, k, v");
    mk("text", { x: 590, y: 447, class: "sc-id" }, b12, "for \"all\"");
    mk("text", { x: 320, y: 492, class: "sc-side", "text-anchor": "middle" }, b12, "cache read: 5 tokens × 32 layers · new work: 1 token instead of 6");

    function paint(vecs) { vecs.forEach(function (v, p) { v.forEach(function (x, i) { cells[p][i].style.fill = col(x); }); }); }
    function stage(n) {
      svg.setAttribute("class", "sc-svg s-" + n + " " + Array.apply(null, { length: n }).map(function (_, i) { return "ge-" + (i + 1); }).join(" "));
      var v = VEC.map(function (x) { return x.slice(); });
      if (n >= 4) v = withPos.map(function (x) { return x.slice(); });
      if (n >= 6) v[4] = mixed; if (n >= 7) v[4] = ffn; if (n >= 8) v[4] = final;
      paint(v);
      var tv = n >= 8 ? final : n >= 7 ? ffn : mixed;
      tcells.forEach(function (c, i) { c.style.fill = col(tv[i]); });
      traveler.style.transform = "translateY(" + (n >= 8 ? 318 : n === 7 ? 474 : 490) + "px)";
      var showP = n >= 10;
      bars.forEach(function (b, i) { b.setAttribute("width", n >= 9 ? (showP ? 380 * P1[i] : 380 * LOG[i][1] / 9.1).toFixed(1) : 0); });
      vals.forEach(function (t, i) { t.textContent = n >= 9 ? (showP ? (100 * P1[i]).toFixed(1) + "%" : LOG[i][1].toFixed(1)) : ""; });
    }
    engine(stage);
  }

  OG.onReady(function () {
    var svg = document.getElementById("sc-svg"); if (!svg) return;
    var kind = svg.getAttribute("data-kind");
    if (kind === "transformer") transformer();
    if (window.OG_EXPLAINERS && window.OG_EXPLAINERS[kind]) window.OG_EXPLAINERS[kind]({ mk: mk, rng: rng, col: col, engine: engine });
  });
  window.OG_SCROLLY = { mk: mk, rng: rng, col: col, engine: engine };
})();
