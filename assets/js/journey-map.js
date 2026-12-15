/* ==========================================================================
   The One Guide · Journey Map
   An original, procedurally drawn fantasy map of the course. Every phase is a
   place on a winding road; completed phases light the road gold. Terrain is
   generated from a fixed seed, so the map is identical on every visit, and all
   colors come from CSS variables, so theme switches restyle it instantly.
   ========================================================================== */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg", W = 1200, H = 720;

  // Waypoint positions (viewBox units). 0–13: the main road; 17: Mount Doom (Phase 14, capstones); 14–16: the Grey Havens (electives).
  var POS = {
    0: [125, 590], 1: [228, 522], 2: [335, 578], 3: [455, 478], 4: [548, 400], 5: [648, 282], 6: [765, 222],
    7: [885, 278], 8: [968, 356], 9: [888, 446], 10: [990, 522], 11: [1090, 458], 12: [1012, 636], 13: [1128, 612],
    14: [118, 352], 15: [130, 262], 16: [228, 150], 17: [1150, 524],
    18: [330, 112], 19: [430, 138], 20: [470, 232], 21: [392, 286]
  };
  var REGIONS = [
    ["The Shire", "Book I · Foundations", 245, 668],
    ["Moria", "Book II · Deep Learning", 430, 392],
    ["Rivendell", "Book III · The Transformer", 705, 150],
    ["The Forge", "Book IV · LLM apps", 1062, 318],
    ["Minas Tirith", "Book V · Production", 1068, 696],
    ["Mount Doom", "Phase 14 · Capstones", 1100, 398],
    ["The Grey Havens", "Book VI · Electives", 248, 318]
  ];

  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mk(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // Catmull–Rom segment i -> i+1 as a cubic Bézier, using neighbors for tangents.
  function seg(pts, i) {
    var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    var c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    return { d: "M" + p1 + " C" + c1 + " " + c2 + " " + p2, p1: p1, c1: c1, c2: c2, p2: p2 };
  }
  function bez(s, t) {
    var u = 1 - t;
    return [u * u * u * s.p1[0] + 3 * u * u * t * s.c1[0] + 3 * u * t * t * s.c2[0] + t * t * t * s.p2[0],
            u * u * u * s.p1[1] + 3 * u * u * t * s.c1[1] + 3 * u * t * t * s.c2[1] + t * t * t * s.p2[1]];
  }

  function build(host) {
    var PH = OG.PHASES, prog = OG.store.get(OG.keys.progress, {}), totals = OG.store.get(OG.keys.totals, {}), last = OG.store.get(OG.keys.last, null);
    var pct = {}; PH.forEach(function (p) { pct[p.id] = p.ready ? OG.phasePercent(p, prog, totals) : 0; });
    var core = PH.filter(function (p) { return !p.elective && !p.guide; }).map(function (p) { return p.id; });
    var here = core.filter(function (id) { return pct[id] < 100; })[0];
    if (last && PH[last.phase] && !PH[last.phase].guide && pct[last.phase] < 100) here = last.phase;
    var r = rng(1729);

    var svg = mk("svg", { viewBox: "0 0 " + W + " " + H, class: "jm-svg", role: "img", "aria-label": "Illustrated map of the course: a road through fourteen phases to the capstones at Mount Doom, and a harbor road through the electives" });
    var defs = mk("defs", {}, svg);
    var f = mk("filter", { id: "jm-paper", x: "0", y: "0", width: "100%", height: "100%" }, defs);
    mk("feTurbulence", { type: "fractalNoise", baseFrequency: "0.8", numOctaves: "3", seed: "7", result: "n" }, f);
    mk("feColorMatrix", { in: "n", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.09 0" }, f);
    var g = mk("filter", { id: "jm-glow", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
    mk("feGaussianBlur", { stdDeviation: "4", result: "b" }, g);
    var gm = mk("feMerge", {}, g); mk("feMergeNode", { in: "b" }, gm); mk("feMergeNode", { in: "SourceGraphic" }, gm);
    var rg = mk("radialGradient", { id: "jm-vig", cx: "50%", cy: "50%", r: "75%" }, defs);
    mk("stop", { offset: "60%", "stop-color": "#000", "stop-opacity": "0" }, rg); mk("stop", { offset: "100%", "stop-color": "#000", "stop-opacity": "0.45" }, rg);
    var fg = mk("radialGradient", { id: "jm-forge" }, defs);
    mk("stop", { offset: "0%", class: "jm-forge-a" }, fg); mk("stop", { offset: "100%", class: "jm-forge-b" }, fg);

    // paper and sea
    mk("rect", { x: 0, y: 0, width: W, height: H, class: "jm-paper" }, svg);
    var coast = [[236, 0], [206, 92], [150, 168], [70, 222], [46, 318], [74, 404], [34, 476], [0, 508]];
    mk("path", { d: "M0,0 L" + coast.join(" L") + " L0,508 Z", class: "jm-sea" }, svg);
    mk("path", { d: "M" + coast.join(" L"), class: "jm-coast" }, svg);
    for (var w = 0; w < 26; w++) {
      var wx = 12 + r() * 150, wy = 14 + r() * 440;
      if (wx > coastX(wy) - 18) continue;
      mk("path", { d: "M" + wx + "," + wy + " q6,-5 12,0 q6,5 12,0", class: "jm-wave" }, svg);
    }
    function coastX(y) { for (var i = 0; i < coast.length - 1; i++) if (y >= coast[i][1] && y <= coast[i + 1][1]) { var t = (y - coast[i][1]) / (coast[i + 1][1] - coast[i][1]); return coast[i][0] + t * (coast[i + 1][0] - coast[i][0]); } return 0; }

    // road geometry (sampled for terrain avoidance)
    var pts = core.map(function (id) { return POS[id]; }), segs = [], samples = [];
    for (var i = 0; i < pts.length - 1; i++) { var s = seg(pts, i); segs.push(s); for (var t = 0; t <= 1; t += 0.05) samples.push(bez(s, t)); }
    var hav = [POS[0], [92, 470]].concat([14, 15, 16, 18, 19, 20, 21].filter(function (id) { return PH[id]; }).map(function (id) { return POS[id]; }));
    for (var h = 0; h < hav.length - 1; h++) { var hs = seg(hav, h); for (var t2 = 0; t2 <= 1; t2 += 0.1) samples.push(bez(hs, t2)); }
    function clear(x, y, d) {
      for (var k = 0; k < samples.length; k++) { var dx = samples[k][0] - x, dy = samples[k][1] - y; if (dx * dx + dy * dy < d * d) return false; }
      for (var id in POS) { if (!PH[id]) continue; var dx2 = POS[id][0] - x, dy2 = POS[id][1] - y; if (dx2 * dx2 + dy2 * dy2 < 46 * 46) return false; }
      if (x > 360 && x < 840 && y < 96) return false;                       // title cartouche
      for (var q = 0; q < REGIONS.length; q++) { var R = REGIONS[q]; if (Math.abs(x - R[2]) < 112 && y > R[3] - 30 && y < R[3] + 24) return false; }
      if (x > 1060 && y < 160) return false;                                   // compass
      if (x > 1104 && x < 1200 && y > 420 && y < 506) return false;           // Mount Doom
      return x > coastX(y) + 14;
    }

    // river from the northern hills down past Rivendell, under the road, to the southern edge
    mk("path", { d: "M800,0 C780,70 700,120 712,190 S820,300 790,380 S700,520 760,600 S840,680 820,720", class: "jm-river" }, svg);

    // the Forge's glow
    mk("ellipse", { cx: 990, cy: 420, rx: 160, ry: 130, fill: "url(#jm-forge)" }, svg);
    mk("ellipse", { cx: 1152, cy: 470, rx: 70, ry: 60, fill: "url(#jm-forge)" }, svg);       // Mount Doom's glow

    // mountains: the long range the road passes under (Moria), and a smaller eastern range
    var layer = mk("g", { class: "jm-terrain" }, svg);
    function mountain(x, y, s) {
      mk("path", { d: "M" + (x - s) + "," + y + " L" + x + "," + (y - s * 1.35) + " L" + (x + s) + "," + y + " Z", class: "jm-mtn" }, layer);
      mk("path", { d: "M" + (x - s * 0.32) + "," + (y - s * 0.92) + " L" + x + "," + (y - s * 1.35) + " L" + (x + s * 0.3) + "," + (y - s * 0.95), class: "jm-snow" }, layer);
      mk("path", { d: "M" + x + "," + (y - s * 1.35) + " L" + (x + s * 0.18) + "," + y, class: "jm-ridge" }, layer);
    }
    var peaks = [];
    for (var m = 0; m < 70; m++) { var tt = m / 70, x = 640 - 150 * tt + (r() - 0.5) * 50, y = 40 + 520 * tt + (r() - 0.5) * 30; if (clear(x, y, 34)) peaks.push([x, y, 13 + r() * 13]); }
    for (var m2 = 0; m2 < 24; m2++) { var x2 = 1150 + (r() - 0.5) * 70, y2 = 380 + r() * 170; if (clear(x2, y2, 30)) peaks.push([x2, y2, 10 + r() * 10]); }
    peaks.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (p) { mountain(p[0], p[1], p[2]); });

    // forests and hills
    function tree(x, y, s) { mk("path", { d: "M" + x + "," + (y - s * 2) + " L" + (x - s) + "," + y + " L" + (x + s) + "," + y + " Z", class: "jm-tree" }, layer); }
    [[250, 430, 420, 500, 46], [690, 330, 860, 470, 40], [840, 40, 1080, 170, 60], [330, 210, 480, 330, 34]].forEach(function (b) {
      for (var n = 0; n < b[4]; n++) { var x = b[0] + r() * (b[2] - b[0]), y = b[1] + r() * (b[3] - b[1]); if (clear(x, y, 22)) tree(x, y, 4 + r() * 3); }
    });
    for (var hh = 0; hh < 22; hh++) { var hx = 150 + r() * 300, hy = 610 + r() * 90; if (clear(hx, hy, 24)) mk("path", { d: "M" + (hx - 16) + "," + hy + " Q" + hx + "," + (hy - 14) + " " + (hx + 16) + "," + hy, class: "jm-hill" }, layer); }

    // landmarks: Rivendell's waterfall house, Minas Tirith's tiers, the harbor's ship
    var lm = mk("g", { class: "jm-landmark" }, svg);
    mk("path", { d: "M690,246 l0,-14 l10,-8 l10,8 l0,14 M700,224 l0,-6", class: "jm-ink" }, lm);
    [24, 17, 10].forEach(function (rr) { mk("path", { d: "M" + (1070 - rr) + ",668 A" + rr + "," + rr + " 0 0 1 " + (1070 + rr) + ",668", class: "jm-ink" }, lm); });
    mk("path", { d: "M1070,642 l0,-12", class: "jm-ink" }, lm);
    mk("path", { d: "M30,215 q22,10 44,0 l-6,8 q-16,6 -32,0 Z M52,214 l0,-26 l14,20 Z", class: "jm-ship" }, lm);
    // Mount Doom: a cone with a glowing crater and a plume of smoke
    mk("path", { d: "M1114,500 L1140,452 Q1152,446 1164,452 L1190,500 Z", class: "jm-mtn" }, lm);
    mk("path", { d: "M1142,453 Q1152,459 1162,453", class: "jm-lava" }, lm);
    mk("path", { d: "M1150,470 l-3,12 l4,8 M1158,466 l2,10", class: "jm-lava jm-lava-run" }, lm);
    mk("path", { d: "M1152,446 C1146,432 1160,424 1154,410 S1166,394 1176,392", class: "jm-smoke" }, lm);

    // compass rose
    var cp = mk("g", { class: "jm-compass", transform: "translate(1112,104)" }, svg);
    mk("circle", { r: 40, class: "jm-ink" }, cp); mk("circle", { r: 30, class: "jm-ink jm-thin" }, cp);
    mk("path", { d: "M0,-46 L7,0 L0,46 L-7,0 Z", class: "jm-needle" }, cp);
    mk("path", { d: "M-46,0 L0,7 L46,0 L0,-7 Z", class: "jm-needle jm-needle2" }, cp);
    mk("text", { y: -52, class: "jm-cardinal" }, cp).textContent = "N";

    // title cartouche
    var tc = mk("g", { class: "jm-title" }, svg);
    mk("text", { x: 600, y: 52, class: "jm-title-1" }, tc).textContent = "The Road to Mastery";
    mk("text", { x: 600, y: 76, class: "jm-title-2" }, tc).textContent = "being a true map of the One Guide, with all its phases and havens";

    // the roads
    var roads = mk("g", {}, svg);
    for (var h2 = 0; h2 < hav.length - 1; h2++) mk("path", { d: seg(hav, h2).d, class: "jm-road jm-sea-road" }, roads);
    segs.forEach(function (s, i) {
      mk("path", { d: s.d, class: "jm-road" }, roads);
      if (pct[core[i]] >= 100) mk("path", { d: s.d, class: "jm-road-done", pathLength: 100, style: "--d:" + (i * 0.12) + "s" }, roads);
    });

    // region names
    REGIONS.forEach(function (rg2) {
      var t = mk("text", { x: rg2[2], y: rg2[3], class: "jm-region" }, svg); t.textContent = rg2[0];
      var t2 = mk("text", { x: rg2[2], y: rg2[3] + 16, class: "jm-book" }, svg); t2.textContent = rg2[1].toUpperCase();
    });

    // waypoints
    var tip = OG.el("div", { class: "jm-tip", role: "tooltip" }); host.appendChild(tip);
    PH.forEach(function (p) {
      var xy = POS[p.id]; if (!xy) return;
      var state = pct[p.id] >= 100 ? "done" : pct[p.id] > 0 ? "started" : "new";
      var a = mk("a", { href: p.ready ? OG.phaseHref(p) : "#", class: "jm-node is-" + state + (p.id === here ? " is-here" : "") + (p.elective ? " is-elective" : ""), "aria-label": OG.phaseName(p) + ": " + p.title + (state === "done" ? " (complete)" : state === "started" ? " (" + pct[p.id] + "% complete)" : "") }, svg);
      a.style.setProperty("--c", p.rgb);
      if (p.id === here) mk("circle", { cx: xy[0], cy: xy[1], r: 20, class: "jm-pulse" }, a);
      mk("circle", { cx: xy[0], cy: xy[1], r: 19, class: "jm-dot" }, a);
      if (state === "started") mk("circle", { cx: xy[0], cy: xy[1], r: 19, class: "jm-ring", pathLength: 100, "stroke-dasharray": pct[p.id] + " 100", transform: "rotate(-90 " + xy[0] + " " + xy[1] + ")" }, a);
      mk("text", { x: xy[0], y: xy[1] + 4.5, class: "jm-num" }, a).textContent = state === "done" ? "✓" : OG.phaseLabel(p);
      function show() {
        tip.innerHTML = '<small>' + OG.phaseName(p) + "</small><b>" + p.icon + " " + OG.esc(p.title) + "</b><p>" + OG.esc(p.blurb) + '</p><div class="jm-tip-bar"><i style="width:' + pct[p.id] + '%"></i></div><span>' + (state === "done" ? "Complete · revisit →" : state === "started" ? pct[p.id] + "% · continue →" : "Not started · enter →") + "</span>";
        tip.style.left = (100 * xy[0] / W) + "%"; tip.style.top = (100 * xy[1] / H) + "%";
        tip.classList.toggle("is-left", xy[0] > W * 0.72); tip.classList.toggle("is-right", xy[0] < W * 0.2); tip.classList.toggle("is-up", xy[1] > H * 0.6);
        tip.classList.add("is-on");
      }
      function hide() { tip.classList.remove("is-on"); }
      a.addEventListener("mouseenter", show); a.addEventListener("focus", show);
      a.addEventListener("mouseleave", hide); a.addEventListener("blur", hide);
    });

    mk("rect", { x: 0, y: 0, width: W, height: H, fill: "url(#jm-vig)", class: "jm-vignette", "pointer-events": "none" }, svg);
    mk("rect", { x: 0, y: 0, width: W, height: H, filter: "url(#jm-paper)", class: "jm-grain", "pointer-events": "none" }, svg);
    mk("rect", { x: 6, y: 6, width: W - 12, height: H - 12, rx: 10, class: "jm-frame", "pointer-events": "none" }, svg);

    var scroller = OG.el("div", { class: "jm-scroll" }); scroller.appendChild(svg);
    host.insertBefore(scroller, tip);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { host.classList.add("is-in"); io.disconnect(); } }); }, { threshold: 0.2 });
      io.observe(host);
    } else host.classList.add("is-in");
    // on small screens, start the scrollable map near the traveller
    if (scroller.scrollWidth > scroller.clientWidth && here != null) {
      scroller.scrollLeft = Math.max(0, scroller.scrollWidth * POS[here][0] / W - scroller.clientWidth / 2);
    }
  }

  OG.onReady(function () { var host = document.getElementById("jmap"); if (host) build(host); });
})();
