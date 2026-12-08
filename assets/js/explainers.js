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

  /* --------------------------- RAG stage ---------------------------- */
  function setStep(svg, n) { svg.setAttribute("class", "sc-svg s-" + n + " " + Array.apply(null, { length: n }).map(function (_, i) { return "ge-" + (i + 1); }).join(" ")); }
  function rag() {
    var svg = document.getElementById("sc-svg");
    var DOCS = [["Leave policy 2026", [90, 169, 255]], ["Contractor handbook", [52, 211, 153]], ["Expense policy", [139, 124, 255]]];
    // id, doc, short text, embedding-space position
    var CH = [["A1", 0, "Employees: 25 days", 225, 350], ["A2", 0, "Parental leave 16 wk", 190, 300], ["A3", 0, "Sick-leave rules", 150, 330],
      ["B1", 1, "Contractors: 20 days", 262, 318], ["B2", 1, "Contractor proration", 285, 345], ["B3", 1, "Contractor invoicing", 330, 430], ["B4", 1, "Contractor equipment", 350, 400],
      ["C1", 2, "Travel expenses", 90, 470], ["C2", 2, "Per-diem rates", 120, 500], ["C3", 2, "Receipts required", 60, 430]];
    var Q = [250, 330];
    var LISTS = {
      6: [["B1", "0.91"], ["A1", "0.84"], ["B2", "0.82"], ["A2", "0.71"]],
      7: [["B1", "7.2"], ["B2", "6.8"], ["B3", "5.1"], ["B4", "4.9"]],
      8: [["B1", ".0328"], ["B2", ".0320"], ["A1", ".0161"], ["B3", ".0159"], ["A2", ".0156"], ["B4", ".0156"]],
      9: [["B1", "0.97"], ["B2", "0.93"], ["A1", "0.31"], ["A2", "0.12"], ["B3", "0.05"], ["B4", "0.03"]]
    };
    var TITLES = { 6: "VECTOR SEARCH · cosine", 7: "KEYWORD SEARCH · BM25", 8: "FUSED · RRF score", 9: "RE-RANKED · cross-encoder" };
    function rgb(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
    // docs
    var gD = mk("g", { class: "g-docs" }, svg);
    DOCS.forEach(function (d, i) {
      var x = 30 + i * 200;
      mk("rect", { x: x, y: 24, width: 180, height: 54, rx: 10, class: "rg-doc" }, gD);
      mk("rect", { x: x, y: 24, width: 6, height: 54, rx: 3, style: "fill:" + rgb(d[1], 1) }, gD);
      mk("text", { x: x + 18, y: 47, class: "sc-vword" }, gD, d[0]);
      mk("text", { x: x + 18, y: 65, class: "sc-id", "text-anchor": "start" }, gD, ["3 sections · 12 pages", "4 sections · 18 pages", "3 sections · 6 pages"][i]);
    });
    var gQ = mk("g", { class: "g-query" }, svg);
    mk("rect", { x: 30, y: 24, width: 580, height: 54, rx: 12, class: "rg-query" }, gQ);
    mk("text", { x: 50, y: 57, class: "rg-qtext" }, gQ, "❝ How many vacation days do contractors get? ❞");
    // embedding panel
    var gP = mk("g", { class: "g-panel" }, svg);
    mk("rect", { x: 24, y: 160, width: 372, height: 380, rx: 14, class: "rg-panel" }, gP);
    mk("text", { x: 38, y: 182, class: "sc-side" }, gP, "EMBEDDING SPACE (2-D sketch of ~1,000 dimensions)");
    // index edges
    var gE = mk("g", { class: "g-edges" }, svg);
    CH.forEach(function (a, i) {
      var near = CH.map(function (b, j) { return [Math.hypot(a[3] - b[3], a[4] - b[4]), j]; }).filter(function (p) { return p[1] !== i; }).sort(function (p, q) { return p[0] - q[0]; }).slice(0, 2);
      near.forEach(function (p) { var b = CH[p[1]]; mk("line", { x1: a[3], y1: a[4], x2: b[3], y2: b[4], class: "rg-edge" }, gE); });
    });
    // vector-search halo
    var gH = mk("g", { class: "g-halo" }, svg);
    mk("circle", { cx: Q[0], cy: Q[1], r: 72, class: "rg-halo" }, gH);
    ["B1", "A1", "B2", "A2"].forEach(function (id) { var c = CH.filter(function (x) { return x[0] === id; })[0]; mk("line", { x1: Q[0], y1: Q[1], x2: c[3], y2: c[4], class: "rg-ray" }, gH); });
    // chunks (tile in step 2, dot from step 3)
    var chunkEls = {};
    CH.forEach(function (c, i) {
      var d = c[1], k = CH.filter(function (x, j) { return x[1] === d && j < i; }).length;
      var g = mk("g", { class: "rg-chunk", "data-id": c[0] }, svg);
      g.style.setProperty("--tx", (30 + d * 200 + 10 + k * 42) + "px"); g.style.setProperty("--ty", "104px");
      g.style.setProperty("--ex", c[3] + "px"); g.style.setProperty("--ey", c[4] + "px");
      mk("rect", { x: -18, y: -12, width: 36, height: 24, rx: 5, class: "rg-tile", style: "fill:" + rgb(DOCS[d][1], 0.25) + ";stroke:" + rgb(DOCS[d][1], 0.8) }, g);
      mk("text", { x: 0, y: 4, class: "rg-tl" }, g, c[0]);
      mk("circle", { r: 7, class: "rg-dot", style: "fill:" + rgb(DOCS[d][1], 0.9) }, g);
      mk("rect", { x: -12, y: -12, width: 24, height: 24, rx: 4, class: "rg-kw" }, g);
      mk("circle", { r: 12, class: "rg-hit" }, g);
      chunkEls[c[0]] = g;
    });
    var star = mk("g", { class: "g-star", transform: "translate(" + Q[0] + "," + Q[1] + ")" }, svg);
    mk("path", { d: "M0,-11 L3,-3 L11,-3 L5,2 L7,10 L0,5 L-7,10 L-5,2 L-11,-3 L-3,-3 Z", class: "rg-star" }, star);
    mk("line", { x1: 8, y1: -8, x2: 58, y2: -52, class: "rg-ray", style: "opacity:.5" }, star);
    mk("text", { x: 62, y: -56, class: "sc-id", "text-anchor": "start" }, star, "your question");
    // ranked list
    var gL = mk("g", { class: "g-list" }, svg), listTitle = mk("text", { x: 414, y: 182, class: "sc-side" }, gL, ""), rows = {};
    mk("rect", { x: 404, y: 160, width: 214, height: 380, rx: 14, class: "rg-panel" }, gL).parentNode.insertBefore(gL.lastChild, gL.firstChild);
    CH.forEach(function (c) {
      var g = mk("g", { class: "rg-row" }, gL);
      mk("rect", { x: 414, y: 0, width: 194, height: 34, rx: 7, class: "rg-rowbg", style: "stroke:" + rgb(DOCS[c[1]][1], 0.6) }, g);
      mk("text", { x: 424, y: 21, class: "rg-rank" }, g, "");
      mk("text", { x: 444, y: 21, class: "rg-rtext" }, g, c[2]);
      mk("text", { x: 602, y: 21, class: "rg-score" }, g, "");
      rows[c[0]] = g;
    });
    // prompt, answer, metrics
    var gPr = mk("g", { class: "g-prompt" }, svg);
    mk("rect", { x: 24, y: 104, width: 592, height: 236, rx: 14, class: "rg-panel" }, gPr);
    ["system: Answer only from the sources below. Cite them as [n].", "         If they don't contain the answer, say so.", '<source id="1" doc="Contractor handbook §2.1">', "  Contractors receive 20 days of paid leave per year.", "</source>", '<source id="2" doc="Contractor handbook §2.3">', "  Leave is prorated for partial years of service.", "</source>", "user: How many vacation days do contractors get?"].forEach(function (l, i) {
      mk("text", { x: 44, y: 136 + i * 22, class: "rg-code" + (l.indexOf("<") === 0 || l.indexOf("</") === 0 ? " is-tag" : l.indexOf("user") === 0 || l.indexOf("system") === 0 ? " is-role" : "") }, gPr, l);
    });
    var gAn = mk("g", { class: "g-answer" }, svg);
    mk("rect", { x: 24, y: 356, width: 592, height: 92, rx: 14, class: "rg-answer" }, gAn);
    mk("text", { x: 44, y: 388, class: "rg-ans" }, gAn, "Contractors get 20 days of paid leave per year [1],");
    mk("text", { x: 44, y: 414, class: "rg-ans" }, gAn, "prorated if they join or leave partway through the year [2].");
    mk("text", { x: 44, y: 436, class: "sc-id", "text-anchor": "start" }, gAn, "[1] Contractor handbook §2.1   [2] Contractor handbook §2.3");
    var gM = mk("g", { class: "g-metrics" }, svg);
    [["retrieval recall@5", "2/2 chunks found"], ["faithfulness", "2/2 claims grounded"], ["answer relevance", "on the question"]].forEach(function (m, i) {
      var x = 24 + i * 200;
      mk("rect", { x: x, y: 464, width: 192, height: 64, rx: 12, class: "rg-metric" }, gM);
      mk("text", { x: x + 14, y: 488, class: "sc-side" }, gM, m[0].toUpperCase());
      mk("text", { x: x + 14, y: 512, class: "rg-mval" }, gM, "✓ " + m[1]);
    });

    function stage(n) {
      setStep(svg, n);
      CH.forEach(function (c) { chunkEls[c[0]].classList.toggle("is-near", n === 6 && LISTS[6].some(function (r) { return r[0] === c[0]; })); chunkEls[c[0]].classList.toggle("is-kw", n === 7 && LISTS[7].some(function (r) { return r[0] === c[0]; })); });
      var list = LISTS[n];
      listTitle.textContent = TITLES[n] || "";
      CH.forEach(function (c) {
        var row = rows[c[0]], idx = list ? list.map(function (r) { return r[0]; }).indexOf(c[0]) : -1;
        row.style.opacity = idx >= 0 ? 1 : 0;
        if (idx >= 0) {
          row.style.transform = "translateY(" + (196 + idx * 42) + "px)";
          row.querySelector(".rg-rank").textContent = idx + 1;
          row.querySelector(".rg-score").textContent = list[idx][1];
          row.classList.toggle("is-top", n === 9 && idx < 2);
        }
      });
    }
    engine(stage);
  }

  /* ------------------------ backprop stage -------------------------- */
  function backprop() {
    var svg = document.getElementById("sc-svg");
    var N = { x1: [80, 170], x2: [80, 350], h1: [285, 130], h2: [285, 390], y: [470, 260], L: [585, 260] };
    var E = [ // from, to, weight label, gradient, updated
      ["x1", "h1", "0.4", "−0.090", "0.409"], ["x2", "h1", "−0.6", "−0.045", "−0.596"], ["x1", "h2", "0.7", "0.048", "0.695"], ["x2", "h2", "0.2", "0.024", "0.198"],
      ["h1", "y", "0.5", "−0.399", "0.540"], ["h2", "y", "−0.3", "−0.485", "−0.252"]];
    var gE = mk("g", {}, svg), edges = [];
    E.forEach(function (e, i) {
      var a = N[e[0]], b = N[e[1]], t = e[0][0] === "x" ? (e[1] === "h1" ? 0.38 : 0.62) : 0.5;
      var mx = a[0] + (b[0] - a[0]) * t, my = a[1] + (b[1] - a[1]) * t;
      var g = mk("g", { class: "bp-edge " + (i < 4 ? "is-l1" : "is-l2") }, gE);
      mk("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "bp-line" }, g);
      mk("line", { x1: b[0], y1: b[1], x2: a[0], y2: a[1], class: "bp-back" }, g);
      mk("rect", { x: mx - 26, y: my - 13, width: 52, height: 22, rx: 6, class: "bp-wbox" }, g);
      var wt = mk("text", { x: mx, y: my + 3, class: "bp-w" }, g, e[2]);
      var gt = mk("text", { x: mx, y: my + 24, class: "bp-g" }, g, "∂ " + e[3]);
      edges.push({ g: g, w: wt, gt: gt, e: e });
    });
    mk("line", { x1: N.y[0], y1: N.y[1], x2: N.L[0], y2: N.L[1], class: "bp-line" }, gE);
    var yl = mk("line", { x1: N.L[0], y1: N.L[1], x2: N.y[0], y2: N.y[1], class: "bp-back bp-back-out" }, gE);
    var nodes = {};
    [["x1", "x₁"], ["x2", "x₂"], ["h1", "h₁"], ["h2", "h₂"], ["y", "ŷ"], ["L", "L"]].forEach(function (n) {
      var p = N[n[0]], g = mk("g", { class: "bp-node bp-" + n[0] }, svg);
      mk("circle", { cx: p[0], cy: p[1], r: n[0] === "L" ? 30 : 34 }, g);
      mk("text", { x: p[0], y: p[1] - 6, class: "bp-name" }, g, n[1]);
      nodes[n[0]] = { v: mk("text", { x: p[0], y: p[1] + 14, class: "bp-val" }, g, ""), d: mk("text", { x: p[0], y: p[1] + (n[0] === "h1" ? -46 : 54), class: "bp-delta" }, g, "") };
    });
    mk("text", { x: 285, y: 470, class: "sc-side bp-lab", "text-anchor": "middle" }, svg, "hidden: sigmoid");
    mk("text", { x: 80, y: 420, class: "sc-side bp-lab", "text-anchor": "middle" }, svg, "inputs");
    mk("text", { x: 470, y: 330, class: "sc-side bp-lab", "text-anchor": "middle" }, svg, "output: linear");
    var eq = mk("text", { x: 320, y: 520, class: "bp-eq" }, svg, "");
    // loss curve
    var LS = [0.2632, 0.17722, 0.11924, 0.08018, 0.05388, 0.0362, 0.02431, 0.01632, 0.01095, 0.00735, 0.00493, 0.00331, 0.00222, 0.00149, 0.001, 0.00067, 0.00045, 0.0003, 0.0002, 0.00014, 0.00009, 0.00006, 0.00004, 0.00003, 0.00002, 0.00001, 0.00001, 0.00001, 0, 0];
    var gC = mk("g", { class: "g-curve" }, svg);
    mk("rect", { x: 24, y: 24, width: 592, height: 512, rx: 14, class: "rg-panel bp-solid" }, gC);
    var cx = function (i) { return 70 + i * 520 / 29; }, cy = function (v) { return 470 - v / 0.2632 * 380; };
    [0, 0.1, 0.2].forEach(function (v) { mk("line", { x1: 70, y1: cy(v), x2: 590, y2: cy(v), class: "rg-edge" }, gC); mk("text", { x: 62, y: cy(v) + 4, class: "sc-id", "text-anchor": "end" }, gC, v.toFixed(1)); });
    mk("path", { d: "M" + LS.map(function (v, i) { return cx(i) + "," + cy(v); }).join(" L"), class: "bp-curve", pathLength: 100 }, gC);
    LS.slice(0, 4).forEach(function (v, i) { mk("circle", { cx: cx(i), cy: cy(v), r: 4.5, class: "bp-pt" }, gC); mk("text", { x: cx(i) + 8, y: cy(v) - 8, class: "bp-ptl" }, gC, v.toFixed(3)); });
    mk("text", { x: 330, y: 506, class: "sc-side", "text-anchor": "middle" }, gC, "training step →   (same example, learning rate 0.1)");
    mk("text", { x: 70, y: 62, class: "sc-vword" }, gC, "loss after each update");

    var EQ = {
      1: "x = (1.0, 0.5)      target y = 1",
      2: "z = W₁x + b₁ = (0.2, 0.7)",
      3: "h = σ(z) = (0.550, 0.668)",
      4: "ŷ = w₂·h + b₂ = 0.2745",
      5: "L = ½(ŷ − y)² = 0.2632",
      6: "∂L/∂ŷ = ŷ − y = −0.7255",
      7: "∂L/∂w₂ = (∂L/∂ŷ)·h = (−0.399, −0.485)",
      8: "δ = (∂L/∂ŷ)·w₂ ⊙ h(1−h) = (−0.090, 0.048)",
      9: "∂L/∂W₁ = δ xᵀ",
      10: "w ← w − 0.1·∂L/∂w      ŷ: 0.2745 → 0.4046      L: 0.263 → 0.177",
      12: "forward → loss → backward → update, × millions"
    };
    function stage(n) {
      setStep(svg, n);
      nodes.x1.v.textContent = "1.0"; nodes.x2.v.textContent = "0.5";
      nodes.h1.v.textContent = n >= 3 ? (n >= 10 ? "0.552" : "0.550") : n >= 2 ? "z 0.2" : "";
      nodes.h2.v.textContent = n >= 3 ? (n >= 10 ? "0.669" : "0.668") : n >= 2 ? "z 0.7" : "";
      nodes.y.v.textContent = n >= 4 ? (n >= 10 ? "0.405" : "0.2745") : "";
      nodes.L.v.textContent = n >= 5 ? (n >= 10 ? "0.177" : "0.263") : "";
      nodes.y.d.textContent = n >= 6 && n < 10 ? "∂ −0.726" : "";
      nodes.h1.d.textContent = n >= 8 && n < 10 ? "δ −0.090" : ""; nodes.h2.d.textContent = n >= 8 && n < 10 ? "δ 0.048" : "";
      edges.forEach(function (ed, i) {
        var showG = (i >= 4 && n >= 7 && n < 10) || (i < 4 && n === 9);
        ed.gt.style.opacity = showG ? 1 : 0;
        ed.w.textContent = n >= 10 ? ed.e[4] : ed.e[2];
        ed.g.classList.toggle("is-grad", showG); ed.g.classList.toggle("is-new", n >= 10);
      });
      yl.classList.toggle("is-on", n >= 6 && n < 10);
      eq.textContent = EQ[n] || "";
    }
    engine(stage);
  }

  OG.onReady(function () {
    var svg = document.getElementById("sc-svg"); if (!svg) return;
    var kind = svg.getAttribute("data-kind");
    if (kind === "transformer") transformer();
    if (kind === "rag") rag();
    if (kind === "backprop") backprop();
    if (window.OG_EXPLAINERS && window.OG_EXPLAINERS[kind]) window.OG_EXPLAINERS[kind]({ mk: mk, rng: rng, col: col, engine: engine });
  });
  window.OG_SCROLLY = { mk: mk, rng: rng, col: col, engine: engine };
})();
