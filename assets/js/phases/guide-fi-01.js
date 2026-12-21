/* ==========================================================================
   Fixed Income · Chapter 1 · Bond Math and Binomial Trees — demos
   Price–Yield Lab, Curve Builder and Binomial Tree Lab. The engine is a port
   of bondmath.py and tree.py, checked against them case by case. The curve is
   the U.S. Treasury par yield curve of 18 December 2026; the bonds are
   illustrative.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"date":"18 December 2026","source":"U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates","curve":[["1 Mo",0.08333333333333333,4.31],["1.5 Month",0.125,4.35],["2 Mo",0.16666666666666666,4.44],["3 Mo",0.25,4.42],["4 Mo",0.3333333333333333,4.52],["6 Mo",0.5,4.61],["1 Yr",1,4.74],["2 Yr",2,4.81],["3 Yr",3,4.82],["5 Yr",5,4.82],["7 Yr",7,4.88],["10 Yr",10,4.98],["20 Yr",20,5.41],["30 Yr",30,5.37]]};

  /* ---------- Engine (pure): bond math ---------- */
  function priceK(c, y, k, f, face) {
    if (f === undefined) f = 2; if (face === undefined) face = 100;
    var cpn = face * c / f, r = y / f, s = 0;
    for (var t = 1; t <= k; t++) s += cpn / Math.pow(1 + r, t);
    return s + face / Math.pow(1 + r, k);
  }
  function price(c, y, n, f, face) { if (f === undefined) f = 2; return priceK(c, y, Math.round(n * f), f, face); }
  function settle(c, y, k, w, f, face) {
    if (f === undefined) f = 2; if (face === undefined) face = 100;
    var full = priceK(c, y, k, f, face) * Math.pow(1 + y / f, w), accrued = face * c / f * w;
    return [full, accrued, full - accrued];
  }
  function ytm(P, c, n, f, face) {
    if (f === undefined) f = 2;
    var lo = -0.05, hi = 1.0;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (price(c, mid, n, f, face) > P) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function risk(c, y, n, f, face) {
    if (f === undefined) f = 2; if (face === undefined) face = 100;
    var k = Math.round(n * f), cpn = face * c / f, r = y / f, P = 0, m = 0, cx = 0;
    for (var t = 1; t <= k; t++) {
      var v = (cpn + (t === k ? face : 0)) / Math.pow(1 + r, t);
      P += v; m += t / f * v; cx += v * t * (t + 1);
    }
    var mac = m / P, mod = mac / (1 + r);
    return { price: P, macaulay: mac, modified: mod, convexity: cx / (P * f * f * Math.pow(1 + r, 2)), dv01: mod * P * 1e-4 };
  }
  function shiftCurve(curve, parallel, slope) {
    return curve.map(function (p) { return [p[0], p[1], p[2] + (parallel + slope * (p[1] - 5) / 8) / 100]; });
  }
  function parGrid(curve, f, horizon) {
    if (f === undefined) f = 2; if (horizon === undefined) horizon = 10;
    var pts = curve.filter(function (p) { return p[1] >= 1 / f - 1e-9; }).map(function (p) { return [p[1], p[2] / 100]; });
    var out = [];
    for (var k = 1; k <= Math.round(horizon * f); k++) {
      var t = k / f;
      for (var i = 0; i + 1 < pts.length; i++) {
        var t0 = pts[i][0], y0 = pts[i][1], t1 = pts[i + 1][0], y1 = pts[i + 1][1];
        if (t0 - 1e-9 <= t && t <= t1 + 1e-9) { out.push(y0 + (y1 - y0) * (t - t0) / (t1 - t0)); break; }
      }
    }
    return out;
  }
  function bootstrap(par, f) {
    if (f === undefined) f = 2;
    var D = [], sum = 0;
    par.forEach(function (c) { var d = (1 - c / f * sum) / (1 + c / f); D.push(d); sum += d; });
    return { D: D, spots: D.map(function (d, i) { return f * (Math.pow(d, -1 / (i + 1)) - 1); }) };
  }
  function forwards(D, f) {
    if (f === undefined) f = 2;
    return D.map(function (d, i) { return f * ((i ? D[i - 1] : 1) / d - 1); });
  }
  function priceSpots(c, n, D, f, face) {
    if (f === undefined) f = 2; if (face === undefined) face = 100;
    var k = Math.round(n * f), cpn = face * c / f, s = 0;
    for (var t = 1; t <= k; t++) s += cpn * D[t - 1];
    return s + face * D[k - 1];
  }

  /* ---------- Engine (pure): binomial tree ---------- */
  function annualDfs(Dsemi) { var a = [1]; for (var t = 1; t <= Math.floor(Dsemi.length / 2); t++) a.push(Dsemi[2 * t - 1]); return a; }
  function calibrate(dfs, sigma) {
    var rates = [], Q = [1];
    for (var t = 0; t < dfs.length - 1; t++) {
      var zero = function (lr) { var s = 0; for (var i = 0; i < Q.length; i++) s += Q[i] / (1 + lr * Math.exp(2 * sigma * i)); return s; };
      var lo = Math.max(-0.05, -0.5 * Math.exp(-2 * sigma * t)), hi = 1.0;
      for (var it = 0; it < 200; it++) { var mid = (lo + hi) / 2; if (zero(mid) > dfs[t + 1]) lo = mid; else hi = mid; }
      var base = (lo + hi) / 2, r = [];
      for (var i = 0; i <= t; i++) r.push(base * Math.exp(2 * sigma * i));
      rates.push(r);
      var nxt = []; for (i = 0; i < t + 2; i++) nxt.push(0);
      for (i = 0; i < Q.length; i++) { var v = Q[i] / (1 + r[i]); nxt[i] += 0.5 * v; nxt[i + 1] += 0.5 * v; }
      Q = nxt;
    }
    return rates;
  }
  // o: {call, put, first, oas}; returns {value, grid} where grid[t] are the values at year t
  function value(rates, coupon, o) {
    o = o || {};
    var face = 100, N = rates.length, cpn = face * coupon, first = o.first === undefined ? 1 : o.first, oas = o.oas || 0;
    var X = [], i; for (i = 0; i <= N; i++) X.push(face);
    var grid = []; grid[N] = X.slice();
    for (var t = N - 1; t >= 0; t--) {
      var Y = [];
      for (i = 0; i <= t; i++) Y.push(0.5 * ((X[i] + cpn) + (X[i + 1] + cpn)) / (1 + rates[t][i] + oas));
      if (t >= first && t >= 1) {
        if (o.call !== undefined && o.call !== null) Y = Y.map(function (x) { return Math.min(x, o.call); });
        if (o.put !== undefined && o.put !== null) Y = Y.map(function (x) { return Math.max(x, o.put); });
      }
      X = Y; grid[t] = X.slice();
    }
    return { value: X[0], grid: grid };
  }
  function withOas(o, s) { var c = {}; for (var k in o) c[k] = o[k]; c.oas = s; return c; }
  function solveOas(rates, coupon, market, o) {
    var lo = -0.05, hi = 0.10;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (value(rates, coupon, withOas(o || {}, mid)).value > market) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function shifted(dfs, dy) { return dfs.map(function (d, t) { return t === 0 ? 1 : Math.pow(Math.pow(d, -1 / t) + dy, -t); }); }
  function effective(dfs, sigma, coupon, o, dy) {
    if (dy === undefined) dy = 0.0025;
    var p0 = value(calibrate(dfs, sigma), coupon, o).value,
        up = value(calibrate(shifted(dfs, dy), sigma), coupon, o).value,
        dn = value(calibrate(shifted(dfs, -dy), sigma), coupon, o).value;
    return [p0, (dn - up) / (2 * p0 * dy), (dn + up - 2 * p0) / (p0 * dy * dy)];
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, priceK: priceK, price: price, settle: settle, ytm: ytm, risk: risk, shiftCurve: shiftCurve, parGrid: parGrid,
      bootstrap: bootstrap, forwards: forwards, priceSpots: priceSpots, annualDfs: annualDfs, calibrate: calibrate, value: value,
      solveOas: solveOas, shifted: shifted, effective: effective };
    return;
  }

  /* ======================================================================
     Shared styles and helpers
     ====================================================================== */
  MK.css([
    ".fi-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 8px}",
    ".fi-row .lbl{font-size:12px;color:var(--muted);min-width:7.5em;font-family:var(--font-mono);letter-spacing:.04em;text-transform:uppercase}",
    ".fi-msg{font-size:13.5px;color:var(--text-2);margin:12px 0 0;line-height:1.6}",
    ".fi-sl{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:4px 18px}",
    ".fi-scroll{overflow-x:auto;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".fi-t{width:100%;border-collapse:collapse;font-size:12.5px}",
    ".fi-t th{font-weight:600;color:var(--muted);font-size:10.5px;text-align:right;padding:6px 8px;font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}",
    ".fi-t th:first-child{text-align:left}",
    ".fi-t td{padding:4px 8px;border-top:1px solid var(--border);text-align:right;font-family:var(--font-mono);white-space:nowrap}",
    ".fi-t td:first-child{text-align:left;font-family:inherit}",
    ".fi-tree td{text-align:center;vertical-align:middle;line-height:1.25;padding:5px 6px}",
    ".fi-tree td:first-child{text-align:center;font-family:var(--font-mono)}",
    ".fi-tree td small{display:block;font-size:10.5px;color:var(--muted)}",
    ".fi-tree td.ex{background:rgba(234,179,8,.2);font-weight:700}",
    ".fi-tree td.nil{border-top-color:transparent}",
    ".fi-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:12px}",
    ".fi-kpi{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2)}",
    ".fi-kpi span{display:block;font:600 10.5px/1.3 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".fi-kpi b{display:block;font:600 17px/1.3 var(--font-mono);margin-top:4px}",
    ".fi-svg{display:block;width:100%;height:auto;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".fi-svg text{font:500 11px var(--font-mono);fill:var(--muted)}",
    ".fi-svg .grid{stroke:var(--border);stroke-width:1}",
    ".fi-svg .main{fill:none;stroke:rgb(var(--phase-rgb));stroke-width:2.5}",
    ".fi-svg .spot{fill:none;stroke:rgb(59,130,246);stroke-width:2.2}",
    ".fi-svg .fwd{fill:none;stroke:rgb(234,150,8);stroke-width:2.2;stroke-dasharray:6 4}",
    ".fi-svg .ghost{fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:3 4;opacity:.7}",
    ".fi-svg .tan{fill:none;stroke:var(--red);stroke-width:1.8;stroke-dasharray:5 4}",
    ".fi-svg .dot{fill:rgb(var(--phase-rgb))}.fi-svg .dot2{fill:var(--red)}.fi-svg .dot3{fill:rgb(16,185,129)}",
    ".fi-key{display:flex;flex-wrap:wrap;gap:4px 14px;font:500 11.5px var(--font-mono);color:var(--text-2);margin-top:6px}",
    ".fi-key i{display:inline-block;width:18px;height:3px;vertical-align:middle;margin-right:6px;border-radius:2px}",
    "@media (max-width:720px){.fi-sl{grid-template-columns:1fr}.fi-t{font-size:12px}}"
  ].join(""));

  function pct(v, dp) { return (v * 100).toFixed(dp === undefined ? 2 : dp) + "%"; }
  function num(v, dp) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(dp === undefined ? 2 : dp); }
  function sgn(v, dp) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(dp === undefined ? 2 : dp); }
  function kpis(el, list) { el.innerHTML = list.map(function (q) { return '<div class="fi-kpi"><span>' + q[0] + "</span><b>" + q[1] + "</b></div>"; }).join(""); }
  function chipRow(holder, items, isOn, pick) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var on = isOn(it.value);
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (on ? " is-on" : ""); b.textContent = it.label;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () { pick(it.value); });
      holder.appendChild(b);
    });
  }
  // a small chart frame: returns scale functions and the axes markup
  function frame(W, H, x0, x1, y0, y1, xt, yt, xl, yl) {
    var L = 46, R = 12, T = 12, B = 30;
    function X(v) { return L + (v - x0) / (x1 - x0) * (W - L - R); }
    function Y(v) { return T + (y1 - v) / (y1 - y0) * (H - T - B); }
    var g = "";
    xt.forEach(function (v) { g += '<line class="grid" x1="' + X(v) + '" x2="' + X(v) + '" y1="' + T + '" y2="' + (H - B) + '"/><text x="' + X(v) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + xl(v) + "</text>"; });
    yt.forEach(function (v) { g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + yl(v) + "</text>"; });
    return { X: X, Y: Y, axes: g, L: L, R: R, T: T, B: B };
  }
  function ticks(lo, hi, n) {
    var step = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log(step) / Math.LN10)), m = step / p;
    step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
    var out = []; for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-12; v += step) out.push(+v.toFixed(10));
    return out;
  }
  // draw charts at their real pixel width so labels stay readable on phones
  function size(svg) { var w = Math.round(svg.getBoundingClientRect().width) || 600; w = Math.max(280, Math.min(720, w)); var h = w < 480 ? 230 : 270; svg.setAttribute("viewBox", "0 0 " + w + " " + h); return [w, h]; }
  function onResize(fn) { var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(fn, 120); }); }
  function path(pts, F) { return pts.map(function (p, i) { return (i ? "L" : "M") + F.X(p[0]).toFixed(1) + " " + F.Y(p[1]).toFixed(1); }).join(""); }

  /* ======================================================================
     Lab 1: Price–Yield Lab
     ====================================================================== */
  function pricerLab() {
    var root = MK.mount("demo-pricer",
      `<p class="demo-desc">Price a plain bond from its coupon, yield and maturity. The red dashed line is what duration alone predicts; the curve is what really happens. Shock the yield and compare the two estimates with the true price. The defaults are a 5-year 4.5% bond at the real 5-year Treasury par yield of ${DATA.date}, 4.82%.</p>
       <div class="fi-row"><span class="lbl">coupons a year</span><span class="chips" id="pr-f"></span></div>
       <div class="fi-sl">${MK.slider("pr-c", "coupon (%)", 0, 10, 0.25, 4.5)}${MK.slider("pr-y", "yield to maturity (%)", 0.5, 12, 0.01, 4.82)}${MK.slider("pr-n", "years to maturity", 1, 30, 1, 5)}${MK.slider("pr-s", "yield shock (bp)", -300, 300, 25, 100)}${MK.slider("pr-w", "coupon period gone (%)", 0, 100, 1, 20)}</div>
       <svg class="fi-svg" id="pr-svg" viewBox="0 0 600 270" role="img" aria-label="Price against yield, with the duration tangent"></svg>
       <div class="fi-key"><span><i style="background:rgb(var(--phase-rgb))"></i>true price</span><span><i style="background:var(--red)"></i>duration line</span></div>
       <div class="fi-kpis" id="pr-k"></div>
       <div class="fi-kpis" id="pr-k2"></div>
       <p class="fi-msg" id="pr-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { f: 2, c: 4.5, y: 4.82, n: 5, sh: 100, w: 20 };
    function freq() { chipRow(root.querySelector("#pr-f"), [{ label: "1 (annual)", value: 1 }, { label: "2 (semiannual)", value: 2 }, { label: "4 (quarterly)", value: 4 }], function (v) { return v === s.f; }, function (v) { s.f = v; freq(); draw(); }); }
    MK.bind(root, "pr-c", function (v) { return v.toFixed(2); }, function (v) { s.c = v; draw(); });
    MK.bind(root, "pr-y", function (v) { return v.toFixed(2); }, function (v) { s.y = v; draw(); });
    MK.bind(root, "pr-n", function (v) { return v; }, function (v) { s.n = v; draw(); });
    MK.bind(root, "pr-s", function (v) { return (v > 0 ? "+" : "") + v; }, function (v) { s.sh = v; draw(); });
    MK.bind(root, "pr-w", function (v) { return v + "%"; }, function (v) { s.w = v; draw(); });
    function draw() {
      var c = s.c / 100, y = s.y / 100, dy = s.sh / 1e4, r = risk(c, y, s.n, s.f);
      var y2 = Math.max(y + dy, 0.0001), actual = price(c, y2, s.n, s.f), d2 = y2 - y;
      var est1 = r.price * (1 - r.modified * d2), est2 = r.price * (1 - r.modified * d2 + 0.5 * r.convexity * d2 * d2);
      // chart
      var ys = []; for (var v = 0.5; v <= 12.0001; v += 0.25) ys.push(v);
      var pts = ys.map(function (q) { return [q, price(c, q / 100, s.n, s.f)]; });
      var tan = [[0.5, r.price * (1 - r.modified * (0.005 - y))], [12, r.price * (1 - r.modified * (0.12 - y))]];
      var all = pts.map(function (p) { return p[1]; }).concat([actual]);
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.08 + 0.5;
      var svg = root.querySelector("#pr-svg"), WH = size(svg), W = WH[0], H = WH[1];
      var F = frame(W, H, 0.5, 12, lo - pad, hi + pad, W < 480 ? [3, 6, 9, 12] : [2, 4, 6, 8, 10, 12], ticks(lo - pad, hi + pad, 5), function (q) { return q + "%"; }, function (q) { return q.toFixed(0); });
      var tanClip = tan.map(function (p) { return [p[0], Math.max(lo - pad, Math.min(hi + pad, p[1]))]; });
      // recompute the tangent's x where it was clipped so the slope stays right
      tanClip = tanClip.map(function (p, i) { if (p[1] === tan[i][1]) return p; var q = y * 100 - (p[1] / r.price - 1) / r.modified * 100; return [q, p[1]]; });
      svg.innerHTML = F.axes + '<text x="' + (W - 14) + '" y="' + (H - 34) + '" text-anchor="end">yield</text><text x="50" y="24">price</text>' +
        '<path class="main" d="' + path(pts, F) + '"/><path class="tan" d="' + path(tanClip, F) + '"/>' +
        (Math.abs(d2) > 1e-9 && y2 * 100 <= 12 ? '<line class="grid" x1="' + F.X(y2 * 100) + '" x2="' + F.X(y2 * 100) + '" y1="' + F.T + '" y2="' + (H - F.B) + '" style="stroke-dasharray:3 3"/>' +
          '<circle class="dot2" cx="' + F.X(y2 * 100) + '" cy="' + F.Y(est1) + '" r="4"/><circle class="dot" cx="' + F.X(y2 * 100) + '" cy="' + F.Y(actual) + '" r="4.5"/>' : "") +
        '<circle class="dot" cx="' + F.X(s.y) + '" cy="' + F.Y(r.price) + '" r="5.5"/>';
      kpis(root.querySelector("#pr-k"), [["Price", num(r.price, 3)], ["Macaulay dur.", num(r.macaulay, 3) + " y"], ["Modified dur.", num(r.modified, 3)],
        ["DV01 per 100", num(r.dv01, 4)], ["Convexity", num(r.convexity, 2)]]);
      var k = Math.round(s.n * s.f), st = settle(c, y, k, s.w / 100, s.f);
      kpis(root.querySelector("#pr-k2"), [["Price after " + sgn(s.sh, 0) + "bp", num(actual, 3)], ["Duration only", num(est1, 3)], ["+ convexity", num(est2, 3)],
        ["Full price", num(st[0], 3)], ["Accrued", num(st[1], 3)], ["Clean price", num(st[2], 3)]]);
      var e1 = est1 - actual, e2 = est2 - actual, t;
      if (Math.abs(d2) < 1e-9) t = "Move the shock slider to see how well duration predicts a price change.";
      else t = "A " + sgn(s.sh, 0) + "bp move takes the price from " + num(r.price, 3) + " to " + num(actual, 3) + " (" + sgn(actual - r.price, 3) + "). Duration alone says " + num(est1, 3) + ", off by " + sgn(e1, 3) +
        "; adding convexity gets within " + Math.abs(e2).toFixed(3) + ". Duration always underestimates the price after a move in either direction, because the curve bends away from its tangent: that bend is convexity, and it works for the holder.";
      t += " Between coupons the buyer pays the full price: the quoted clean price plus " + num(st[1], 3) + " of accrued coupon owed to the seller.";
      root.querySelector("#pr-msg").textContent = t;
    }
    freq(); draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 2: Curve Builder
     ====================================================================== */
  function curveLab() {
    var root = MK.mount("demo-curve",
      `<p class="demo-desc">The dashed grey line is the real Treasury par curve of ${DATA.date}. Shift it in parallel or change its slope, then watch the bootstrapped spot curve and the six-month forward curve move with it, and see what a bond priced off the curve does.</p>
       <div class="fi-row"><span class="lbl">show</span><span class="chips"><button type="button" class="chip" id="cu-tp">par</button><button type="button" class="chip" id="cu-ts">spot</button><button type="button" class="chip" id="cu-tf">forward</button></span></div>
       <div class="fi-sl">${MK.slider("cu-p", "parallel shift (bp)", -150, 150, 5, 0)}${MK.slider("cu-s", "change in 10y − 2y (bp)", -150, 150, 5, 0)}${MK.slider("cu-c", "test bond coupon (%)", 0, 10, 0.25, 4.5)}${MK.slider("cu-n", "test bond maturity (years)", 1, 10, 0.5, 5)}</div>
       <svg class="fi-svg" id="cu-svg" viewBox="0 0 600 270" role="img" aria-label="Par, spot and forward curves"></svg>
       <div class="fi-key"><span><i style="background:rgb(var(--phase-rgb))"></i>par</span><span><i style="background:rgb(59,130,246)"></i>spot</span><span><i style="background:rgb(234,150,8)"></i>6-month forward</span><span><i style="background:var(--muted)"></i>real par curve</span></div>
       <div class="fi-scroll"><table class="fi-t" id="cu-t"></table></div>
       <div class="fi-kpis" id="cu-k"></div>
       <p class="fi-msg" id="cu-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { p: 0, s: 0, c: 4.5, n: 5, show: { par: true, spot: true, fwd: true } };
    MK.toggle(root.querySelector("#cu-tp"), true, function (on) { s.show.par = on; draw(); });
    MK.toggle(root.querySelector("#cu-ts"), true, function (on) { s.show.spot = on; draw(); });
    MK.toggle(root.querySelector("#cu-tf"), true, function (on) { s.show.fwd = on; draw(); });
    MK.bind(root, "cu-p", function (v) { return (v > 0 ? "+" : "") + v; }, function (v) { s.p = v; draw(); });
    MK.bind(root, "cu-s", function (v) { return (v > 0 ? "+" : "") + v; }, function (v) { s.s = v; draw(); });
    MK.bind(root, "cu-c", function (v) { return v.toFixed(2); }, function (v) { s.c = v; draw(); });
    MK.bind(root, "cu-n", function (v) { return v.toFixed(1); }, function (v) { s.n = v; draw(); });
    var base = bootstrap(parGrid(DATA.curve));
    function draw() {
      var cv = shiftCurve(DATA.curve, s.p, s.s), par = parGrid(cv), b = bootstrap(par), fw = forwards(b.D), par0 = parGrid(DATA.curve);
      var T = par.map(function (_, i) { return (i + 1) / 2; });
      var series = [par0, par, b.spots, fw], vals = [];
      series.forEach(function (a) { a.forEach(function (v) { vals.push(v * 100); }); });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = Math.max(0.1, (hi - lo) * 0.1);
      var svg = root.querySelector("#cu-svg"), WH = size(svg);
      var F = frame(WH[0], WH[1], 0, 10, lo - pad, hi + pad, [0, 2, 4, 6, 8, 10], ticks(lo - pad, hi + pad, 5), function (q) { return q + "y"; }, function (q) { return q.toFixed(2) + "%"; });
      function pts(a) { return a.map(function (v, i) { return [T[i], v * 100]; }); }
      var g = F.axes + '<path class="ghost" d="' + path(pts(par0), F) + '"/>';
      if (s.show.fwd) g += '<path class="fwd" d="' + path(pts(fw), F) + '"/>';
      if (s.show.spot) g += '<path class="spot" d="' + path(pts(b.spots), F) + '"/>';
      if (s.show.par) {
        g += '<path class="main" d="' + path(pts(par), F) + '"/>';
        cv.forEach(function (q) { if (q[1] >= 0.5 && q[1] <= 10) g += '<circle class="dot" cx="' + F.X(q[1]) + '" cy="' + F.Y(q[2]) + '" r="3.5"/>'; });
      }
      svg.innerHTML = g;
      var rows = [1, 2, 4, 6, 10, 14, 20].map(function (k) {
        return "<tr><td>" + (k / 2) + "y</td><td>" + pct(par[k - 1], 3) + "</td><td>" + pct(b.spots[k - 1], 3) + "</td><td>" + pct(fw[k - 1], 3) + "</td><td>" + b.D[k - 1].toFixed(5) + "</td></tr>";
      }).join("");
      root.querySelector("#cu-t").innerHTML = "<thead><tr><th>Tenor</th><th>Par</th><th>Spot</th><th>Fwd 6m</th><th>DF</th></tr></thead><tbody>" + rows + "</tbody>";
      var c = s.c / 100, P = priceSpots(c, s.n, b.D), P0 = priceSpots(c, s.n, base.D), Y = ytm(P, c, s.n), rk = risk(c, Y, s.n);
      kpis(root.querySelector("#cu-k"), [["Bond price", num(P, 3)], ["Its yield", pct(Y, 3)], ["Change vs real", sgn(P - P0, 3)], ["DV01 per 100", num(rk.dv01, 4)],
        ["10y − 2y", sgn((par[19] - par[3]) * 1e4, 0) + "bp"]]);
      var slope = (par[19] - par[3]) * 1e4, t;
      t = "The 10-year minus 2-year par spread is " + sgn(slope, 0) + "bp. ";
      t += slope > 5 ? "The curve slopes up, so spot rates sit above par yields at the long end and forwards sit above spots: each extra half-year is lent at a higher rate than the average so far." :
        slope < -5 ? "The curve is inverted, so forwards sit below spots: the market prices lower short rates in the future." :
        "The curve is nearly flat, so par, spot and forward rates sit close together.";
      t += " A " + s.c.toFixed(2) + "% bond maturing in " + s.n.toFixed(1) + " years is worth " + num(P, 3) + " discounted at the spot rates, which is a yield of " + pct(Y, 3) + ": one number that averages the spot rates its cash flows face.";
      if (Math.abs(s.p) + Math.abs(s.s) > 0) t += " Against the real curve its price has moved " + sgn(P - P0, 3) + ".";
      root.querySelector("#cu-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 3: Binomial Tree Lab
     ====================================================================== */
  function treeLab() {
    var root = MK.mount("demo-tree",
      `<p class="demo-desc">A five-year tree of one-year rates, calibrated to the real Treasury curve of ${DATA.date} so that it prices every zero-coupon bond correctly. Choose the bond, the volatility and the option's terms. Each column is a year; the state number counts the up-moves, so rates rise from the bottom row to the top. Each node shows the bond's value just after that year's coupon and, below it, the one-year rate there; at year 5 the bond pays 100 plus the coupon in every state. Shaded nodes are where the issuer calls or the holder puts. The bond is illustrative: annual coupons, $100 face.</p>
       <div class="fi-row"><span class="lbl">bond</span><span class="chips" id="tr-k"></span></div>
       <div class="fi-sl">${MK.slider("tr-v", "rate volatility σ (%)", 1, 40, 1, 15)}${MK.slider("tr-c", "coupon (%)", 2, 8, 0.05, 5.25)}${MK.slider("tr-x", "call or put price", 95, 105, 0.5, 100)}${MK.slider("tr-f", "first exercise year", 1, 4, 1, 2)}${MK.slider("tr-m", "market price", 94, 106, 0.25, 98.5)}</div>
       <div class="fi-scroll"><table class="fi-t fi-tree" id="tr-t"></table></div>
       <div class="fi-kpis" id="tr-kp"></div>
       <p class="fi-msg" id="tr-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { kind: "call", v: 15, c: 5.25, x: 100, f: 2, m: 98.5 };
    var dfs = annualDfs(bootstrap(parGrid(DATA.curve)).D).slice(0, 6);
    function kinds() { chipRow(root.querySelector("#tr-k"), [{ label: "option-free", value: "none" }, { label: "callable", value: "call" }, { label: "putable", value: "put" }], function (v) { return v === s.kind; }, function (v) { s.kind = v; kinds(); draw(); }); }
    MK.bind(root, "tr-v", function (v) { return v + "%"; }, function (v) { s.v = v; draw(); });
    MK.bind(root, "tr-c", function (v) { return v.toFixed(2); }, function (v) { s.c = v; draw(); });
    MK.bind(root, "tr-x", function (v) { return v.toFixed(1); }, function (v) { s.x = v; draw(); });
    MK.bind(root, "tr-f", function (v) { return v; }, function (v) { s.f = v; draw(); });
    MK.bind(root, "tr-m", function (v) { return v.toFixed(2); }, function (v) { s.m = v; draw(); });
    function draw() {
      var sig = s.v / 100, c = s.c / 100, rates = calibrate(dfs, sig);
      var o = s.kind === "call" ? { call: s.x, first: s.f } : s.kind === "put" ? { put: s.x, first: s.f } : {};
      var v = value(rates, c, o), straight = value(rates, c, {}), N = rates.length;
      var head = "<thead><tr><th>State</th>"; for (var t = 0; t < N; t++) head += "<th>Year " + t + "</th>"; head += "</tr></thead>";
      var body = "";
      for (var row = N - 1; row >= 0; row--) {
        body += "<tr><td>" + row + "</td>";
        for (t = 0; t < N; t++) {
          if (row > t) { body += '<td class="nil"></td>'; continue; }
          var val = v.grid[t][row], ex = s.kind !== "none" && t >= s.f && t >= 1 && t < N && Math.abs(val - s.x) < 1e-9;
          body += "<td" + (ex ? ' class="ex"' : "") + ">" + val.toFixed(2) + "<small>" + pct(rates[t][row], 2) + "</small></td>";
        }
        body += "</tr>";
      }
      root.querySelector("#tr-t").innerHTML = head + "<tbody>" + body + "</tbody>";
      var oas = solveOas(rates, c, s.m, o), eff = effective(dfs, sig, c, o), opt = s.kind === "call" ? straight.value - v.value : s.kind === "put" ? v.value - straight.value : 0;
      kpis(root.querySelector("#tr-kp"), [["Model value", num(v.value, 3)], ["Option-free", num(straight.value, 3)], ["Option value", num(opt, 3)],
        ["OAS at " + s.m.toFixed(2), sgn(oas * 1e4, 1) + "bp"], ["Eff. duration", num(eff[1], 2)], ["Eff. convexity", num(eff[2], 1)]]);
      var t2;
      if (s.kind === "none") t2 = "With no option the tree gives exactly the value you get by discounting the coupons at the curve's spot rates: " + num(straight.value, 3) + ". Volatility changes nothing, because the tree was calibrated to that curve. That is the check that the tree is right.";
      else if (s.kind === "call") t2 = "The issuer calls whenever the bond is worth more than " + s.x.toFixed(1) + " to the holder, so the holder owns the option-free bond and has sold a call worth " + num(opt, 3) + ". More volatility makes that call worth more and the bond worth less. Effective convexity is " + num(eff[2], 1) + (eff[2] < 0 ? ": negative, because falling rates push the price into the call price and stop it rising." : ".");
      else t2 = "The holder sells the bond back at " + s.x.toFixed(1) + " whenever it is worth less, so the holder owns the option-free bond plus a put worth " + num(opt, 3) + ". More volatility makes the put worth more. The put cuts the losses when rates rise, so effective duration falls to " + num(eff[1], 2) + " from the option-free " + num(effective(dfs, sig, c, {})[1], 2) + ".";
      t2 += " At a market price of " + s.m.toFixed(2) + " the option-adjusted spread is " + sgn(oas * 1e4, 1) + "bp: the constant spread over every rate in the tree that makes the model value equal the price.";
      root.querySelector("#tr-msg").textContent = t2;
    }
    kinds(); draw();
  }

  OG.onReady(function () { pricerLab(); curveLab(); treeLab(); });
})();
