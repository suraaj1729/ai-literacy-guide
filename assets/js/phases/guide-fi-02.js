/* ==========================================================================
   Fixed Income · Chapter 2 · Curves, Swaps and Margin — demos
   SOFR Compounder (real New York Fed fixings and index), Swap & Cap Lab
   (illustrative SOFR swap quotes) and Margin Simulator. The engine is a port
   of sofr.py, swaps.py and margin.py, checked against them case by case.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"fixings":[["2025-10-03",4.18],["2025-10-06",4.15],["2025-10-07",4.14],["2025-10-08",4.12],["2025-10-09",4.13],["2025-10-10",4.15],["2025-10-14",4.19],["2025-10-15",4.29],["2025-10-16",4.3],["2025-10-17",4.18],["2025-10-20",4.16],["2025-10-21",4.23],["2025-10-22",4.21],["2025-10-23",4.24],["2025-10-24",4.24],["2025-10-27",4.27],["2025-10-28",4.31],["2025-10-29",4.27],["2025-10-30",4.04],["2025-10-31",4.22],["2025-11-03",4.13],["2025-11-04",4.0],["2025-11-05",3.91],["2025-11-06",3.92],["2025-11-07",3.93],["2025-11-10",3.95],["2025-11-12",3.98],["2025-11-13",4.0],["2025-11-14",3.95],["2025-11-17",4.0],["2025-11-18",3.94],["2025-11-19",3.91],["2025-11-20",3.91],["2025-11-21",3.93],["2025-11-24",3.96],["2025-11-25",4.01],["2025-11-26",4.05],["2025-11-28",4.12],["2025-12-01",4.12],["2025-12-02",4.01],["2025-12-03",3.95],["2025-12-04",3.92],["2025-12-05",3.93],["2025-12-08",3.95],["2025-12-09",3.93],["2025-12-10",3.9],["2025-12-11",3.66],["2025-12-12",3.67],["2025-12-15",3.75],["2025-12-16",3.69],["2025-12-17",3.69],["2025-12-18",3.66],["2025-12-19",3.66],["2025-12-22",3.68],["2025-12-23",3.66],["2025-12-24",3.66],["2025-12-26",3.76],["2025-12-29",3.77],["2025-12-30",3.71],["2025-12-31",3.87],["2026-01-02",3.75],["2026-01-05",3.7],["2026-01-06",3.66],["2026-01-07",3.65],["2026-01-08",3.64],["2026-01-09",3.64],["2026-01-12",3.64],["2026-01-13",3.65],["2026-01-14",3.64],["2026-01-15",3.66],["2026-01-16",3.65],["2026-01-20",3.64],["2026-01-21",3.63],["2026-01-22",3.64],["2026-01-23",3.65],["2026-01-26",3.66],["2026-01-27",3.66],["2026-01-28",3.64],["2026-01-29",3.65],["2026-01-30",3.68],["2026-02-02",3.69],["2026-02-03",3.69],["2026-02-04",3.65],["2026-02-05",3.65],["2026-02-06",3.64],["2026-02-09",3.63],["2026-02-10",3.65],["2026-02-11",3.65],["2026-02-12",3.65],["2026-02-13",3.66],["2026-02-17",3.71],["2026-02-18",3.73],["2026-02-19",3.67],["2026-02-20",3.66],["2026-02-23",3.66],["2026-02-24",3.67],["2026-02-25",3.67],["2026-02-26",3.67],["2026-02-27",3.68],["2026-03-02",3.71],["2026-03-03",3.7],["2026-03-04",3.67],["2026-03-05",3.66],["2026-03-06",3.65],["2026-03-09",3.65],["2026-03-10",3.64],["2026-03-11",3.64],["2026-03-12",3.65],["2026-03-13",3.65],["2026-03-16",3.7],["2026-03-17",3.65],["2026-03-18",3.62],["2026-03-19",3.62],["2026-03-20",3.62],["2026-03-23",3.62],["2026-03-24",3.63],["2026-03-25",3.64],["2026-03-26",3.65],["2026-03-27",3.63],["2026-03-30",3.63],["2026-03-31",3.68],["2026-04-01",3.65],["2026-04-02",3.66],["2026-04-06",3.65],["2026-04-07",3.62],["2026-04-08",3.59],["2026-04-09",3.57],["2026-04-10",3.61],["2026-04-13",3.63],["2026-04-14",3.66],["2026-04-15",3.72],["2026-04-16",3.67],["2026-04-17",3.65],["2026-04-20",3.63],["2026-04-21",3.63],["2026-04-22",3.64],["2026-04-23",3.65],["2026-04-24",3.66],["2026-04-27",3.66],["2026-04-28",3.64],["2026-04-29",3.63],["2026-04-30",3.66],["2026-05-01",3.64],["2026-05-04",3.63],["2026-05-05",3.62],["2026-05-06",3.61],["2026-05-07",3.6],["2026-05-08",3.6],["2026-05-11",3.6],["2026-05-12",3.6],["2026-05-13",3.59],["2026-05-14",3.56],["2026-05-15",3.55],["2026-05-18",3.53],["2026-05-19",3.51],["2026-05-20",3.5],["2026-05-21",3.51],["2026-05-22",3.55],["2026-05-26",3.63],["2026-05-27",3.63],["2026-05-28",3.62],["2026-05-29",3.63],["2026-06-01",3.65],["2026-06-02",3.63],["2026-06-03",3.61],["2026-06-04",3.62],["2026-06-05",3.63],["2026-06-08",3.63],["2026-06-09",3.6],["2026-06-10",3.59],["2026-06-11",3.6],["2026-06-12",3.65],["2026-06-15",3.69],["2026-06-16",3.63],["2026-06-17",3.63],["2026-06-18",3.62],["2026-06-22",3.61],["2026-06-23",3.62],["2026-06-24",3.62],["2026-06-25",3.64],["2026-06-26",3.62],["2026-06-29",3.62],["2026-06-30",3.68],["2026-07-01",3.66],["2026-07-02",3.64],["2026-07-06",3.63],["2026-07-07",3.62],["2026-07-08",3.58],["2026-07-09",3.53],["2026-07-10",3.55],["2026-07-13",3.6],["2026-07-14",3.63],["2026-07-15",3.64],["2026-07-16",3.62],["2026-07-17",3.59],["2026-07-20",3.57],["2026-07-21",3.61],["2026-07-22",3.62],["2026-07-23",3.64],["2026-07-24",3.64],["2026-07-27",3.64],["2026-07-28",3.65],["2026-07-29",3.65],["2026-07-30",3.65],["2026-07-31",3.66],["2026-08-03",3.65],["2026-08-04",3.66],["2026-08-05",3.64],["2026-08-06",3.65],["2026-08-07",3.62],["2026-08-10",3.63],["2026-08-11",3.64],["2026-08-12",3.62],["2026-08-13",3.62],["2026-08-14",3.62],["2026-08-17",3.66],["2026-08-18",3.65],["2026-08-19",3.62],["2026-08-20",3.63],["2026-08-21",3.65],["2026-08-24",3.65],["2026-08-25",3.66],["2026-08-26",3.64],["2026-08-27",3.64],["2026-08-28",3.65],["2026-08-31",3.68],["2026-09-01",3.66],["2026-09-02",3.65],["2026-09-03",3.66],["2026-09-04",3.65],["2026-09-08",3.64],["2026-09-09",3.64],["2026-09-10",3.62],["2026-09-11",3.62],["2026-09-14",3.62],["2026-09-15",3.64],["2026-09-16",3.62],["2026-09-17",3.85],["2026-09-18",3.85],["2026-09-21",3.85],["2026-09-22",3.87],["2026-09-23",3.87],["2026-09-24",3.88],["2026-09-25",3.9],["2026-09-28",3.9],["2026-09-29",3.88],["2026-09-30",3.9],["2026-10-01",3.87],["2026-10-02",3.88],["2026-10-05",3.89],["2026-10-06",3.9],["2026-10-07",3.88],["2026-10-08",3.87],["2026-10-09",3.87],["2026-10-13",3.89],["2026-10-14",3.88],["2026-10-15",3.89],["2026-10-16",3.88],["2026-10-19",3.87],["2026-10-20",3.88],["2026-10-21",3.88],["2026-10-22",3.9],["2026-10-23",3.92],["2026-10-26",3.93],["2026-10-27",3.95],["2026-10-28",3.94],["2026-10-29",3.94],["2026-10-30",3.95],["2026-11-02",3.95],["2026-11-03",3.97],["2026-11-04",3.94],["2026-11-05",3.92],["2026-11-06",3.89],["2026-11-09",3.88],["2026-11-10",3.89],["2026-11-12",3.9],["2026-11-13",3.9],["2026-11-16",3.93],["2026-11-17",3.92],["2026-11-18",3.9],["2026-11-19",3.91],["2026-11-20",3.92],["2026-11-23",3.92],["2026-11-24",3.94],["2026-11-25",3.95],["2026-11-27",3.98],["2026-11-30",4.03],["2026-12-01",4.02],["2026-12-02",3.99],["2026-12-03",3.93],["2026-12-04",3.91],["2026-12-07",3.91],["2026-12-08",3.91],["2026-12-09",3.91],["2026-12-10",4.15],["2026-12-11",4.13],["2026-12-14",4.14],["2026-12-15",4.2],["2026-12-16",4.18],["2026-12-17",4.17]],"index":[["2026-06-29",1.24897683],["2026-06-30",1.24910242],["2026-07-01",1.2492301],["2026-07-02",1.24935711],["2026-07-06",1.2498624],["2026-07-07",1.24998843],["2026-07-08",1.25011412],["2026-07-09",1.25023844],["2026-07-10",1.25036103],["2026-07-13",1.25073093],["2026-07-14",1.25085601],["2026-07-15",1.25098213],["2026-07-16",1.25110862],["2026-07-17",1.25123443],["2026-07-20",1.25160876],["2026-07-21",1.25173287],["2026-07-22",1.25185839],["2026-07-23",1.25198428],["2026-07-24",1.25211087],["2026-07-27",1.25249067],["2026-07-28",1.25261731],["2026-07-29",1.25274431],["2026-07-30",1.25287133],["2026-07-31",1.25299836],["2026-08-03",1.25338052],["2026-08-04",1.2535076],["2026-08-05",1.25363504],["2026-08-06",1.2537618],["2026-08-07",1.25388891],["2026-08-10",1.25426717],["2026-08-11",1.25439364],["2026-08-12",1.25452047],["2026-08-13",1.25464662],["2026-08-14",1.25477279],["2026-08-17",1.25515131],["2026-08-18",1.25527892],["2026-08-19",1.25540619],["2026-08-20",1.25553243],["2026-08-21",1.25565902],["2026-08-24",1.25604095],["2026-08-25",1.2561683],["2026-08-26",1.25629601],["2026-08-27",1.25642304],["2026-08-28",1.25655008],["2026-08-31",1.25693228],["2026-09-01",1.25706076],["2026-09-02",1.25718857],["2026-09-03",1.25731603],["2026-09-04",1.25744386],["2026-09-08",1.25795382],["2026-09-09",1.25808101],["2026-09-10",1.25820822],["2026-09-11",1.25833474],["2026-09-14",1.25871434],["2026-09-15",1.25884091],["2026-09-16",1.25896819],["2026-09-17",1.25909479],["2026-09-18",1.25922944],["2026-09-21",1.25963344],["2026-09-22",1.25976815],["2026-09-23",1.25990358],["2026-09-24",1.26003902],["2026-09-25",1.26017482],["2026-09-28",1.26058438],["2026-09-29",1.26072094],["2026-09-30",1.26085682],["2026-10-01",1.26099341],["2026-10-02",1.26112897],["2026-10-05",1.26153674],["2026-10-06",1.26167305],["2026-10-07",1.26180973],["2026-10-08",1.26194573],["2026-10-09",1.26208139],["2026-10-13",1.26262408],["2026-10-14",1.26276052],["2026-10-15",1.26289661],["2026-10-16",1.26303308],["2026-10-19",1.26344146],["2026-10-20",1.26357728],["2026-10-21",1.26371346],["2026-10-22",1.26384966],["2026-10-23",1.26398658],["2026-10-26",1.26439948],["2026-10-27",1.26453751],["2026-10-28",1.26467626],["2026-10-29",1.26481467],["2026-10-30",1.2649531],["2026-11-02",1.26536948],["2026-11-03",1.26550832],["2026-11-04",1.26564788],["2026-11-05",1.26578639],["2026-11-06",1.26592422],["2026-11-09",1.26633459],["2026-11-10",1.26647108],["2026-11-12",1.26674478],["2026-11-13",1.26688201],["2026-11-16",1.26729374],["2026-11-17",1.26743209],["2026-11-18",1.2675701],["2026-11-19",1.26770742],["2026-11-20",1.26784511],["2026-11-23",1.26825927],["2026-11-24",1.26839737],["2026-11-25",1.26853619],["2026-11-27",1.26881456],["2026-11-30",1.26923538],["2026-12-01",1.26937747],["2026-12-02",1.26951921],["2026-12-03",1.26965992],["2026-12-04",1.26979852],["2026-12-07",1.27021227],["2026-12-08",1.27035023],["2026-12-09",1.2704882],["2026-12-10",1.27062619],["2026-12-11",1.27077266],["2026-12-14",1.27121002],["2026-12-15",1.27135621],["2026-12-16",1.27150454],["2026-12-17",1.27165217],["2026-12-18",1.27179947]],"tenors":[1,2,3,5,7,10,20,30],"quotes":[0.044,0.0455,0.0458,0.0457,0.046,0.0466,0.0488,0.0475],"treasury":[0.0474,0.0481,0.0482,0.0482,0.0488,0.0498,0.0541,0.0537]};

  /* ---------- Engine (pure): SOFR ---------- */
  function dayNum(iso) { return Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5); }
  function isoOf(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  var FIX = DATA.fixings.map(function (f) { return [dayNum(f[0]), f[1]]; });
  var BUS = {}; FIX.forEach(function (f) { BUS[f[0]] = true; });
  function rateOn(d) { var best = null; for (var i = 0; i < FIX.length; i++) { if (FIX[i][0] <= d) best = FIX[i][1]; else break; } return best; }
  // compounded SOFR from start (inclusive) to end (exclusive), day numbers; percent, actual/360
  function compound(start, end) {
    var g = 1, d = start;
    while (d < end) {
      var r = rateOn(d), n = 1;
      while (d + n < end && !BUS[d + n]) n++;
      g *= 1 + r / 100 * n / 360; d += n;
    }
    return (g - 1) * 360 / (end - start) * 100;
  }
  function simpleAvg(start, end) { var s = 0; for (var d = start; d < end; d++) s += rateOn(d); return s / (end - start); }
  var IDX = {}; DATA.index.forEach(function (r) { IDX[dayNum(r[0])] = r[1]; });
  function fromIndex(start, end) { return (IDX[start] === undefined || IDX[end] === undefined) ? null : (IDX[end] / IDX[start] - 1) * 360 / (end - start) * 100; }

  /* ---------- Engine (pure): swaps and caps ---------- */
  var ALPHA = 365 / 360, TENORS = DATA.tenors;
  function parRates(q, horizon) {
    horizon = horizon || 30; var out = [];
    for (var n = 1; n <= horizon; n++)
      for (var i = 0; i + 1 < TENORS.length; i++)
        if (TENORS[i] <= n && n <= TENORS[i + 1]) { out.push(q[i] + (q[i + 1] - q[i]) * (n - TENORS[i]) / (TENORS[i + 1] - TENORS[i])); break; }
    return out;
  }
  function bootstrap(q) { var D = [], total = 0; parRates(q).forEach(function (s) { var d = (1 - s * ALPHA * total) / (1 + s * ALPHA); D.push(d); total += d; }); return D; }
  function forwards(D) { return D.map(function (d, i) { return ((i ? D[i - 1] : 1) / d - 1) / ALPHA; }); }
  function swap(D, n, K, notional, payer) {
    if (notional === undefined) notional = 1; if (payer === undefined) payer = true;
    var A = 0; for (var i = 0; i < n; i++) A += ALPHA * D[i];
    var flt = 1 - D[n - 1], fix = K * A;
    return { par: flt / A, annuity: A, pv_float: flt * notional, pv_fixed: fix * notional, value: (flt - fix) * (payer ? 1 : -1) * notional };
  }
  function bump(q, i, bp) { if (bp === undefined) bp = 1; return q.map(function (x, j) { return x + ((i === null || j === i) ? bp / 1e4 : 0); }); }
  function dv01(q, n, K, notional, payer) {
    var base = swap(bootstrap(q), n, K, notional, payer).value;
    var total = base - swap(bootstrap(bump(q, null)), n, K, notional, payer).value;
    return { total: total, buckets: q.map(function (_, i) { return base - swap(bootstrap(bump(q, i)), n, K, notional, payer).value; }) };
  }
  // erf by its everywhere-positive series (no cancellation); exactly 1 beyond 6, as in double precision
  function erf(x) {
    var s = x < 0 ? -1 : 1; x = Math.abs(x);
    if (x > 6) return s;
    var term = x, sum = x, n = 0;
    while (term > 1e-17 * sum) { n++; term *= 2 * x * x / (2 * n + 1); sum += term; }
    return s * 2 / Math.sqrt(Math.PI) * Math.exp(-x * x) * sum;
  }
  function ncdf(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }
  function npdf(x) { return Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI); }
  function caplets(D, n, K, vol, floor) {
    var F = forwards(D), out = [];
    for (var k = 1; k <= n; k++) {
      var T = (k - 1) + 1 / 3, s = vol * Math.sqrt(T), d = (F[k - 1] - K) / s;
      var call = (F[k - 1] - K) * ncdf(d) + s * npdf(d), put = call - (F[k - 1] - K);
      out.push(ALPHA * D[k - 1] * (floor ? put : call));
    }
    return out;
  }

  /* ---------- Engine (pure): margin ---------- */
  function roundUp(x, r) { return Math.ceil(x / r - 1e-9) * r; }
  function roundDown(x, r) { return Math.floor(x / r + 1e-9) * r; }
  function transfer(E, C, mta, rnd) {
    var gap = E - C;
    if (Math.abs(gap) < mta) return 0;
    var s = gap > 0 ? 1 : -1, g = Math.abs(gap), held = Math.max(-s * C, 0);
    return s * (roundDown(Math.min(g, held), rnd) + roundUp(Math.max(g - held, 0), rnd));
  }
  function Rng(seed) {
    var a = seed >>> 0;
    this.random = function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.gauss = function () { var u = Math.max(this.random(), 1e-12), v = this.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  }
  function simulate(o) {
    var rng = new Rng(o.seed), shift = 0, C = 0, rows = [];
    for (var d = 1; d <= o.days; d++) {
      shift += o.sigma_bp * rng.gauss() + (d === o.jump_day ? o.jump_bp : 0);
      var E = swap(bootstrap(DATA.quotes.map(function (q) { return q + shift / 1e4; })), o.n, o.K, o.notional, o.payer).value;
      var t = o.cleared ? E - C : transfer(E, C, o.mta, o.rnd);
      C += t; rows.push({ day: d, shift: shift, value: E, transfer: t, held: C });
    }
    return rows;
  }
  function initialMargin(n, K, notional, sigma_bp, horizon) { return 2.326 * sigma_bp * Math.sqrt(horizon) * Math.abs(dv01(DATA.quotes, n, K, notional, true).total); }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, dayNum: dayNum, compound: compound, simpleAvg: simpleAvg, fromIndex: fromIndex, bootstrap: bootstrap, forwards: forwards,
      swap: swap, dv01: dv01, caplets: caplets, erf: erf, transfer: transfer, Rng: Rng, simulate: simulate, initialMargin: initialMargin };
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


  MK.css([
    ".fi-svg .band{fill:rgba(var(--phase-rgb),.16)}",
    ".fi-svg .coll{fill:none;stroke:rgb(234,150,8);stroke-width:2.2}",
    ".fi-svg .tsy{fill:var(--muted);opacity:.8}",
    ".fi-svg .zero{fill:none;stroke:rgb(59,130,246);stroke-width:2.2}",
    ".fi-bars{margin-top:12px;display:grid;grid-template-columns:3.2em 1fr 6.5em;gap:4px 8px;align-items:center;font:500 12px var(--font-mono)}",
    ".fi-bars .bar{height:12px;border-radius:3px;background:rgba(var(--phase-rgb),.75)}",
    ".fi-bars .bar.neg{background:var(--red)}",
    ".fi-bars span:last-child,.fi-bars .v{text-align:right}",
    ".fi-list{max-height:240px;overflow-y:auto}"
  ].join(""));
  function money(v, dp) { return (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: dp || 0, minimumFractionDigits: dp || 0 }); }
  function mny(v) { var a = Math.abs(v), s = v < 0 ? "−$" : "$"; return a >= 1e6 ? s + (a / 1e6).toFixed(2) + "m" : a >= 1e3 ? s + (a / 1e3).toFixed(0) + "k" : s + a.toFixed(0); }
  function bp2(v) { return Math.abs(v) < 0.005 ? "0.00" : num(v, 2); }
  function fmtDate(n) { var d = new Date(n * 864e5); return d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] + " " + d.getUTCFullYear(); }

  /* ======================================================================
     Lab 1: SOFR Compounder (real fixings)
     ====================================================================== */
  function sofrLab() {
    var days = FIX.map(function (f) { return f[0]; }), ends = days.slice(1).concat([days[days.length - 1] + 1]);
    var iA = days.indexOf(dayNum("2026-09-17")), iB = ends.indexOf(dayNum("2026-12-17"));
    var root = MK.mount("demo-sofr",
      `<p class="demo-desc">Every SOFR fixing published by the New York Fed from ${fmtDate(days[0])} to ${fmtDate(days[days.length - 1])}. Choose an interest period and compare the rate compounded in arrears, the simple average of the daily rates, and the rate implied by the published SOFR Index (available from ${fmtDate(dayNum(DATA.index[0][0]))}).</p>
       <div class="fi-row"><span class="lbl">period</span><span class="chips" id="so-p"></span></div>
       <div class="fi-sl">${MK.slider("so-a", "start", 0, days.length - 2, 1, iA, function (v) { return fmtDate(days[v]); })}${MK.slider("so-b", "end", 0, ends.length - 1, 1, iB, function (v) { return fmtDate(ends[v]); })}${MK.slider("so-n", "notional ($m)", 10, 1000, 10, 100)}</div>
       <svg class="fi-svg" id="so-svg" viewBox="0 0 600 270" role="img" aria-label="Daily SOFR with the chosen period shaded"></svg>
       <div class="fi-kpis" id="so-k"></div>
       <p class="fi-msg" id="so-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { a: iA, b: iB, n: 100 };
    var A = MK.bind(root, "so-a", function (v) { return fmtDate(days[v]); }, function (v) { s.a = v; draw(); });
    var B = MK.bind(root, "so-b", function (v) { return fmtDate(ends[v]); }, function (v) { s.b = v; draw(); });
    MK.bind(root, "so-n", function (v) { return v; }, function (v) { s.n = v; draw(); });
    var presets = [{ label: "17 Sep – 17 Dec 2026", value: ["2026-09-17", "2026-12-17"] }, { label: "year end: 1 Dec 2025 – 2 Jan 2026", value: ["2025-12-01", "2026-01-02"] }, { label: "whole series", value: [DATA.fixings[0][0], null] }];
    function chips() { chipRow(root.querySelector("#so-p"), presets, function (v) { return days[s.a] === dayNum(v[0]) && ends[s.b] === (v[1] ? dayNum(v[1]) : ends[ends.length - 1]); }, function (v) {
      s.a = days.indexOf(dayNum(v[0])); s.b = v[1] ? ends.indexOf(dayNum(v[1])) : ends.length - 1; A.set(s.a); B.set(s.b); draw(); }); }
    function draw() {
      chips();
      var a = days[s.a], b = ends[s.b], svg = root.querySelector("#so-svg"), WH = size(svg);
      var lo = 3.4, hi = 4.4, F = frame(WH[0], WH[1], days[0], ends[ends.length - 1], lo, hi, [], [3.4, 3.6, 3.8, 4.0, 4.2, 4.4], function () { return ""; }, function (q) { return q.toFixed(1) + "%"; });
      var xt = ["2025-10-01", "2026-01-01", "2026-04-01", "2026-07-01", "2026-10-01"].map(dayNum), g = F.axes;
      xt.forEach(function (x) { g += '<line class="grid" x1="' + F.X(x) + '" x2="' + F.X(x) + '" y1="' + F.T + '" y2="' + (WH[1] - F.B) + '"/><text x="' + F.X(x) + '" y="' + (WH[1] - F.B + 16) + '" text-anchor="middle">' + fmtDate(x).slice(-8) + "</text>"; });
      if (b > a) g += '<rect class="band" x="' + F.X(a) + '" y="' + F.T + '" width="' + Math.max(1, F.X(b) - F.X(a)) + '" height="' + (WH[1] - F.T - F.B) + '"/>';
      var pts = []; FIX.forEach(function (f, i) { var nx = i + 1 < FIX.length ? FIX[i + 1][0] : f[0] + 1; pts.push([f[0], f[1]], [nx, f[1]]); });
      g += '<path class="main" style="stroke-width:1.6" d="' + path(pts, F) + '"/>';
      svg.innerHTML = g;
      if (b <= a) { kpis(root.querySelector("#so-k"), []); root.querySelector("#so-msg").textContent = "The end must be after the start."; return; }
      var D = b - a, c = compound(a, b), sm = simpleAvg(a, b), ix = fromIndex(a, b), N = s.n * 1e6;
      kpis(root.querySelector("#so-k"), [["Days", D], ["Compounded", c.toFixed(5) + "%"], ["From the index", ix === null ? "n/a" : ix.toFixed(5) + "%"], ["Simple average", sm.toFixed(5) + "%"],
        ["Interest", money(N * c / 100 * D / 360, 2)], ["Compounding adds", money(N * (c - sm) / 100 * D / 360, 2)]]);
      var t = "Over " + D + " days the compounded rate is " + c.toFixed(5) + "%, " + ((c - sm) * 100).toFixed(2) + "bp above the simple average, because interest earned each day earns interest for the rest of the period. On $" + s.n + "m that is " + money(N * (c - sm) / 100 * D / 360, 2) + " of the " + money(N * c / 100 * D / 360, 2) + " coupon.";
      t += ix === null ? " The index loaded here starts on " + fmtDate(dayNum(DATA.index[0][0])) + ", so it cannot check this period." : (Math.abs(ix - c) < 5e-6 ? " The rate from the published SOFR Index agrees to five decimals: the calculation is right." : " The index gives " + ix.toFixed(5) + "%: check the dates.");
      root.querySelector("#so-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 2: Swap & Cap Lab
     ====================================================================== */
  function swapLab() {
    var root = MK.mount("demo-swap",
      `<p class="demo-desc">An illustrative SOFR swap curve (teal) set below the real Treasury par curve of 18 December 2026 (grey dots), bootstrapped into zero rates (blue) and one-year forwards (orange, dashed). Price a swap, a cap or a floor on it, and see where the swap's risk sits along the curve.</p>
       <div class="fi-row"><span class="lbl">product</span><span class="chips" id="sw-k"></span></div>
       <div class="fi-sl">${MK.slider("sw-n", "maturity (years)", 1, 30, 1, 10)}${MK.slider("sw-r", "fixed rate or strike (%)", 2, 7, 0.01, 4.66)}${MK.slider("sw-m", "notional ($m)", 10, 500, 10, 100)}${MK.slider("sw-s", "parallel shift of quotes (bp)", -200, 200, 5, 0)}${MK.slider("sw-v", "normal volatility (bp a year)", 40, 200, 5, 100)}</div>
       <svg class="fi-svg" id="sw-svg" viewBox="0 0 600 270" role="img" aria-label="Swap par, zero and forward curves"></svg>
       <div class="fi-key"><span><i style="background:rgb(var(--phase-rgb))"></i>swap par</span><span><i style="background:rgb(59,130,246)"></i>zero</span><span><i style="background:rgb(234,150,8)"></i>1y forward</span><span><i style="background:var(--muted)"></i>Treasury par</span></div>
       <div class="fi-kpis" id="sw-kp"></div>
       <div id="sw-x"></div>
       <p class="fi-msg" id="sw-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { k: "payer", n: 10, r: 4.66, m: 100, sh: 0, v: 100 };
    function prods() { chipRow(root.querySelector("#sw-k"), [{ label: "payer swap", value: "payer" }, { label: "receiver swap", value: "receiver" }, { label: "cap", value: "cap" }, { label: "floor", value: "floor" }], function (v) { return v === s.k; }, function (v) { s.k = v; prods(); draw(); }); }
    MK.bind(root, "sw-n", function (v) { return v; }, function (v) { s.n = v; draw(); });
    MK.bind(root, "sw-r", function (v) { return v.toFixed(2); }, function (v) { s.r = v; draw(); });
    MK.bind(root, "sw-m", function (v) { return v; }, function (v) { s.m = v; draw(); });
    MK.bind(root, "sw-s", function (v) { return (v > 0 ? "+" : "") + v; }, function (v) { s.sh = v; draw(); });
    MK.bind(root, "sw-v", function (v) { return v; }, function (v) { s.v = v; draw(); });
    function draw() {
      var q = DATA.quotes.map(function (x) { return x + s.sh / 1e4; }), D = bootstrap(q), Fw = forwards(D), par = parRates(q), N = s.m * 1e6, K = s.r / 100;
      var zero = D.map(function (d, i) { return Math.pow(d, -1 / (i + 1)) - 1; });
      var all = par.concat(zero, Fw, DATA.treasury).map(function (x) { return x * 100; });
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = 0.1;
      var svg = root.querySelector("#sw-svg"), WH = size(svg);
      var F = frame(WH[0], WH[1], 0, 30, lo - pad, hi + pad, [0, 5, 10, 15, 20, 25, 30], ticks(lo - pad, hi + pad, 5), function (x) { return x + "y"; }, function (x) { return x.toFixed(1) + "%"; });
      function pts(a) { return a.map(function (v, i) { return [i + 1, v * 100]; }); }
      var g = F.axes + '<path class="fwd" d="' + path(pts(Fw), F) + '"/><path class="zero" d="' + path(pts(zero), F) + '"/><path class="main" d="' + path(pts(par), F) + '"/>';
      TENORS.forEach(function (t, i) { g += '<circle class="dot" cx="' + F.X(t) + '" cy="' + F.Y(q[i] * 100) + '" r="3.5"/><circle class="tsy" cx="' + F.X(t) + '" cy="' + F.Y(DATA.treasury[i] * 100) + '" r="3"/>'; });
      svg.innerHTML = g;
      var x = root.querySelector("#sw-x"), msg = root.querySelector("#sw-msg"), t;
      if (s.k === "payer" || s.k === "receiver") {
        var pay = s.k === "payer", w = swap(D, s.n, K, N, pay), r = dv01(q, s.n, K, N, pay);
        kpis(root.querySelector("#sw-kp"), [["Par rate", (w.par * 100).toFixed(4) + "%"], ["Value", money(w.value)], ["Float leg", mny(w.pv_float)], ["Fixed leg", mny(w.pv_fixed)], ["Annuity", w.annuity.toFixed(4)], ["DV01", money(r.total)]]);
        var mx = Math.max.apply(null, r.buckets.map(Math.abs)) || 1;
        x.innerHTML = '<div class="fi-bars">' + TENORS.map(function (tt, i) { var b = r.buckets[i]; return "<span>" + tt + "y</span><div><div class=\"bar" + (b < 0 ? " neg" : "") + "\" style=\"width:" + (100 * Math.abs(b) / mx).toFixed(1) + "%\"></div></div><span class=\"v\">" + money(b) + "</span>"; }).join("") + "</div>";
        t = "A " + s.n + "-year " + s.k + " swap at " + s.r.toFixed(2) + "% against a par rate of " + (w.par * 100).toFixed(4) + "% is worth " + money(w.value) + ": roughly (par − fixed) × annuity × notional" + (pay ? "" : ", with the sign reversed") + ". ";
        t += "DV01 is " + money(r.total) + " per basis point (the change in value if every quote falls 1bp); the bars show which quotes it comes from. " + (pay ? "A payer gains when rates rise, like a short bond position." : "A receiver gains when rates fall, like a long bond position.");
        if (TENORS.indexOf(s.n) >= 0 && Math.abs(K - w.par) < 5e-5) t += " At the par rate of a quoted tenor, all the risk sits in that tenor's quote.";
      } else {
        var m = Math.min(s.n, 10), fl = s.k === "floor", cl = caplets(D, m, K, s.v / 1e4, fl), tot = cl.reduce(function (a, b) { return a + b; }, 0);
        var other = caplets(D, m, K, s.v / 1e4, !fl).reduce(function (a, b) { return a + b; }, 0), sw = swap(D, m, K).value;
        kpis(root.querySelector("#sw-kp"), [["Maturity", m + (s.n > 10 ? " (max 10)" : "") + " y"], [fl ? "Floor" : "Cap", (tot * 1e4).toFixed(1) + "bp"], ["In dollars", money(tot * N)], [(fl ? "Cap" : "Floor") + " same K", (other * 1e4).toFixed(1) + "bp"], ["Cap − floor", bp2((fl ? other - tot : tot - other) * 1e4) + "bp"], ["Payer swap", bp2(sw * 1e4) + "bp"]]);
        x.innerHTML = '<div class="fi-scroll"><table class="fi-t"><thead><tr><th>Year</th><th>Forward</th><th>Expiry</th><th>' + (fl ? "Floorlet" : "Caplet") + " (bp)</th></tr></thead><tbody>" +
          cl.map(function (c, i) { return "<tr><td>" + (i + 1) + "</td><td>" + (Fw[i] * 100).toFixed(3) + "%</td><td>" + (i + 1 / 3).toFixed(2) + "y</td><td>" + (c * 1e4).toFixed(2) + "</td></tr>"; }).join("") + "</tbody></table></div>";
        t = "A " + m + "-year " + s.k + " at " + s.r.toFixed(2) + "% with " + s.v + "bp normal volatility costs " + (tot * 1e4).toFixed(1) + "bp of notional, " + money(tot * N) + " on $" + s.m + "m, paid up front. ";
        t += "Each " + (fl ? "floorlet" : "caplet") + " is an option on one year's compounded SOFR; later ones are worth more because there is more time for rates to move. Cap minus floor at the same strike equals the payer swap, " + (sw * 1e4).toFixed(2) + "bp: put-call parity, checked live.";
        if (s.n > 10) t += " Caps here run to 10 years.";
      }
      msg.textContent = t;
    }
    prods(); draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 3: Margin Simulator
     ====================================================================== */
  function marginLab() {
    var root = MK.mount("demo-margin",
      `<p class="demo-desc">A $100m 10-year SOFR swap struck at the par rate, revalued every business day for 60 days as the curve moves randomly. Collateral (orange) follows the swap's value (teal) in steps under a two-way CSA, or exactly under central clearing. Each path is simulated, not historical; the shift chart is in basis points.</p>
       <div class="fi-row"><span class="lbl">set-up</span><span class="chips" id="mg-c"></span><span class="chips" id="mg-d"></span></div>
       <div class="fi-sl">${MK.slider("mg-v", "daily rate volatility (bp)", 1, 15, 0.5, 6)}${MK.slider("mg-t", "minimum transfer ($k)", 0, 1000, 50, 250)}${MK.slider("mg-r", "rounding ($k)", 1, 100, 1, 10)}${MK.slider("mg-j", "jump day (0 = none)", 0, 60, 1, 0)}${MK.slider("mg-js", "jump size (bp)", -100, 100, 5, 50)}${MK.slider("mg-s", "random path", 1, 50, 1, 4)}</div>
       <svg class="fi-svg" id="mg-svg" viewBox="0 0 600 270" role="img" aria-label="Swap value and collateral held over 60 days"></svg>
       <div class="fi-key"><span><i style="background:rgb(var(--phase-rgb))"></i>swap value to us</span><span><i style="background:rgb(234,150,8)"></i>collateral we hold</span></div>
       <div class="fi-kpis" id="mg-k"></div>
       <div class="fi-scroll fi-list"><table class="fi-t" id="mg-tab"></table></div>
       <p class="fi-msg" id="mg-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { cleared: false, payer: true, v: 6, mta: 250, rnd: 10, jd: 0, js: 50, seed: 4 };
    function chips() {
      chipRow(root.querySelector("#mg-c"), [{ label: "bilateral CSA", value: false }, { label: "cleared", value: true }], function (v) { return v === s.cleared; }, function (v) { s.cleared = v; chips(); draw(); });
      chipRow(root.querySelector("#mg-d"), [{ label: "we pay fixed", value: true }, { label: "we receive fixed", value: false }], function (v) { return v === s.payer; }, function (v) { s.payer = v; chips(); draw(); });
    }
    MK.bind(root, "mg-v", function (v) { return v.toFixed(1); }, function (v) { s.v = v; draw(); });
    MK.bind(root, "mg-t", function (v) { return v; }, function (v) { s.mta = v; draw(); });
    MK.bind(root, "mg-r", function (v) { return v; }, function (v) { s.rnd = v; draw(); });
    MK.bind(root, "mg-j", function (v) { return v; }, function (v) { s.jd = v; draw(); });
    MK.bind(root, "mg-js", function (v) { return (v > 0 ? "+" : "") + v; }, function (v) { s.js = v; draw(); });
    MK.bind(root, "mg-s", function (v) { return v; }, function (v) { s.seed = v; draw(); });
    function draw() {
      var rows = simulate({ n: 10, K: 0.0466, notional: 1e8, payer: s.payer, days: 60, sigma_bp: s.v, seed: s.seed, mta: s.mta * 1e3, rnd: s.rnd * 1e3, cleared: s.cleared, jump_day: s.jd || null, jump_bp: s.js });
      var vals = [0]; rows.forEach(function (r) { vals.push(r.value / 1e6, r.held / 1e6); });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = Math.max(0.2, (hi - lo) * 0.08);
      var svg = root.querySelector("#mg-svg"), WH = size(svg);
      var F = frame(WH[0], WH[1], 0, 60, lo - pad, hi + pad, [0, 10, 20, 30, 40, 50, 60], ticks(lo - pad, hi + pad, 5), function (x) { return "d" + x; }, function (x) { return (x < 0 ? "−" : "") + "$" + Math.abs(x).toFixed(1) + "m"; });
      var v = [[0, 0]].concat(rows.map(function (r) { return [r.day, r.value / 1e6]; }));
      var c = [[0, 0]]; rows.forEach(function (r) { c.push([r.day, c[c.length - 1][1]], [r.day, r.held / 1e6]); });
      var g = F.axes + '<line class="grid" x1="' + F.L + '" x2="' + (WH[0] - F.R) + '" y1="' + F.Y(0) + '" y2="' + F.Y(0) + '" style="stroke-width:1.6"/><path class="coll" d="' + path(c, F) + '"/><path class="main" d="' + path(v, F) + '"/>';
      rows.forEach(function (r) { if (r.transfer) g += '<circle class="' + (r.transfer > 0 ? "dot3" : "dot2") + '" cx="' + F.X(r.day) + '" cy="' + F.Y(r.held / 1e6) + '" r="2.6"/>'; });
      svg.innerHTML = g;
      var mv = rows.filter(function (r) { return r.transfer; }), paid = 0, recd = 0, big = 0, gap = 0;
      mv.forEach(function (r) { if (r.transfer < 0) paid -= r.transfer; else recd += r.transfer; big = Math.max(big, Math.abs(r.transfer)); });
      rows.forEach(function (r) { gap = Math.max(gap, Math.abs(r.value - r.held)); });
      var im = initialMargin(10, 0.0466, 1e8, s.v, s.cleared ? 5 : 10);
      kpis(root.querySelector("#mg-k"), [["Transfers", mv.length], ["Largest", mny(big)], ["We received", mny(recd)], ["We paid", mny(paid)], ["Max unsecured", mny(gap)], ["IM each (" + (s.cleared ? "5" : "10") + "-day)", mny(im)]]);
      root.querySelector("#mg-tab").innerHTML = "<thead><tr><th>Day</th><th>Shift</th><th>Value</th><th>Transfer</th><th>Held</th></tr></thead><tbody>" +
        mv.map(function (r) { return "<tr><td>" + r.day + "</td><td>" + (r.shift >= 0 ? "+" : "−") + Math.abs(r.shift).toFixed(1) + "bp</td><td>" + mny(r.value) + "</td><td>" + mny(r.transfer) + "</td><td>" + mny(r.held) + "</td></tr>"; }).join("") + "</tbody>";
      var last = rows[rows.length - 1], t;
      t = "Over 60 days the curve ends " + (last.shift >= 0 ? "+" : "−") + Math.abs(last.shift).toFixed(1) + "bp and the swap is worth " + money(last.value) + " to us. ";
      t += s.cleared ? "Cleared, the full change moves every day (" + mv.length + " transfers), so neither side is ever unsecured; in exchange each posts initial margin, here " + mny(im) + " on a 5-day horizon." :
        "Under the CSA collateral moved on " + mv.length + " of 60 days; the minimum transfer and rounding left up to " + mny(gap) + " unsecured. Each side also posts initial margin, here " + mny(im) + " on a 10-day horizon.";
      t += " Across the period we paid " + mny(paid) + " and received " + mny(recd) + ": even a perfect hedge needs cash on hand to meet calls.";
      if (s.jd) t += " The " + (s.js > 0 ? "+" : "−") + Math.abs(s.js) + "bp jump on day " + s.jd + " alone moves about " + mny(Math.abs(s.js) * 79505) + " in one day.";
      root.querySelector("#mg-msg").textContent = t;
    }
    chips(); draw(); onResize(draw);
  }

  OG.onReady(function () { sofrLab(); swapLab(); marginLab(); });
})();
