/* ==========================================================================
   Portfolio Management · Chapter 1 · Objectives, Constraints and Asset Allocation — demos
   A Century of Returns (real annual returns, Damodaran, 1928-2025, deflated by the
   Minneapolis Fed's CPI), Efficient Frontier and Rebalancing. The engine is a port of
   history.py, frontier.py, rebalance.py and ips.py, checked against them case by case.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"years":[1928,1929,1930,1931,1932,1933,1934,1935,1936,1937,1938,1939,1940,1941,1942,1943,1944,1945,1946,1947,1948,1949,1950,1951,1952,1953,1954,1955,1956,1957,1958,1959,1960,1961,1962,1963,1964,1965,1966,1967,1968,1969,1970,1971,1972,1973,1974,1975,1976,1977,1978,1979,1980,1981,1982,1983,1984,1985,1986,1987,1988,1989,1990,1991,1992,1993,1994,1995,1996,1997,1998,1999,2000,2001,2002,2003,2004,2005,2006,2007,2008,2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025],"ret":{"stocks":[0.4381,-0.083,-0.2512,-0.4384,-0.0864,0.4998,-0.0119,0.4674,0.3194,-0.3534,0.2928,-0.011,-0.1067,-0.1277,0.1917,0.2506,0.1903,0.3582,-0.0843,0.052,0.057,0.183,0.3081,0.2368,0.1815,-0.0121,0.5256,0.326,0.0744,-0.1046,0.4372,0.1206,0.0034,0.2664,-0.0881,0.2261,0.1642,0.124,-0.0997,0.238,0.1081,-0.0824,0.0356,0.1422,0.1876,-0.1431,-0.259,0.37,0.2383,-0.0698,0.0651,0.1852,0.3174,-0.047,0.2042,0.2234,0.0615,0.3124,0.1849,0.0581,0.1654,0.3148,-0.0306,0.3023,0.0749,0.0997,0.0133,0.372,0.2268,0.331,0.2834,0.2089,-0.0903,-0.1185,-0.2197,0.2836,0.1074,0.0483,0.1561,0.0548,-0.3655,0.2594,0.1482,0.021,0.1589,0.3215,0.1352,0.0138,0.1177,0.2161,-0.0423,0.3121,0.1802,0.2847,-0.1804,0.2606,0.2488,0.1778],"small":[0.6215,-0.4608,-0.4835,-0.4362,0.2865,1.466,0.2307,0.549,0.9641,-0.5394,0.0516,-0.0486,-0.3288,-0.0675,0.6301,1.4302,0.7115,0.9441,-0.1373,-0.0174,-0.0001,0.276,0.5281,0.0387,0.0102,-0.0597,0.6497,0.2672,-0.0089,-0.1519,0.688,0.127,-0.0357,0.2945,-0.0978,0.1965,0.2325,0.4524,-0.0947,1.1587,0.6069,-0.3295,-0.1878,0.1596,0.0016,-0.388,-0.269,0.5968,0.4862,0.3029,0.2889,0.4169,0.4192,-0.0429,0.2685,0.3486,-0.145,0.2451,0.0209,-0.14,0.1715,0.0696,-0.2777,0.4607,0.2534,0.2556,-0.0476,0.3212,0.1479,0.2206,-0.1347,0.3771,-0.0913,0.3214,-0.0361,0.9123,0.173,0.0378,0.184,-0.0911,-0.4468,0.4694,0.2773,-0.1404,0.1896,0.503,0.0153,-0.0912,0.1702,0.1513,-0.1621,0.1192,0.3416,0.2241,-0.229,0.0519,0.087,0.1653],"bills":[0.0308,0.0316,0.0455,0.0231,0.0107,0.0096,0.0028,0.0017,0.0017,0.0028,0.0007,0.0005,0.0004,0.0013,0.0034,0.0038,0.0038,0.0038,0.0038,0.006,0.0105,0.0112,0.012,0.0152,0.0172,0.0189,0.0094,0.0172,0.0262,0.0322,0.0177,0.0339,0.0287,0.0235,0.0277,0.0316,0.0355,0.0395,0.0486,0.0429,0.0534,0.0667,0.0639,0.0433,0.0406,0.0704,0.0785,0.0579,0.0498,0.0526,0.0718,0.1005,0.1139,0.1404,0.1109,0.0895,0.0992,0.0772,0.0615,0.0596,0.0689,0.0839,0.0775,0.0554,0.0351,0.0307,0.0437,0.0566,0.0515,0.052,0.0491,0.0478,0.06,0.0348,0.0164,0.0103,0.014,0.0322,0.0485,0.0448,0.014,0.0015,0.0014,0.0005,0.0009,0.0006,0.0003,0.0005,0.0032,0.0095,0.0197,0.0211,0.0036,0.0004,0.0209,0.0528,0.0518,0.0421],"treasuries":[0.0084,0.042,0.0454,-0.0256,0.0879,0.0186,0.0796,0.0447,0.0502,0.0138,0.0421,0.0441,0.054,-0.0202,0.0229,0.0249,0.0258,0.038,0.0313,0.0092,0.0195,0.0466,0.0043,-0.003,0.0227,0.0414,0.0329,-0.0134,-0.0226,0.068,-0.021,-0.0265,0.1164,0.0206,0.0569,0.0168,0.0373,0.0072,0.0291,-0.0158,0.0327,-0.0501,0.1675,0.0979,0.0282,0.0366,0.0199,0.0361,0.1598,0.0129,-0.0078,0.0067,-0.0299,0.082,0.3281,0.032,0.1373,0.2571,0.2428,-0.0496,0.0822,0.1769,0.0624,0.15,0.0936,0.1421,-0.0804,0.2348,0.0143,0.0994,0.1492,-0.0825,0.1666,0.0557,0.1512,0.0038,0.0449,0.0287,0.0196,0.1021,0.201,-0.1112,0.0846,0.1604,0.0297,-0.091,0.1075,0.0128,0.0069,0.028,-0.0002,0.0964,0.1133,-0.0442,-0.1783,0.0388,-0.0164,0.078],"baa":[0.0322,0.0302,0.0054,-0.1568,0.2359,0.1297,0.1882,0.1331,0.1138,-0.0442,0.0924,0.0798,0.0865,0.0501,0.0518,0.0804,0.0657,0.068,0.0251,0.0026,0.0344,0.0538,0.0424,-0.0019,0.0444,0.0162,0.0616,0.0204,-0.0235,-0.0072,0.0643,0.0157,0.0666,0.051,0.065,0.0546,0.0516,0.0319,-0.0345,0.009,0.0485,-0.0203,0.0565,0.14,0.1141,0.0432,-0.0438,0.1105,0.1975,0.0995,0.0314,-0.0201,-0.0332,0.0846,0.2905,0.1619,0.1562,0.2386,0.2215,0.0112,0.1568,0.1631,0.0565,0.164,0.1368,0.1644,-0.0123,0.2009,0.0528,0.113,0.081,0.0097,0.0938,0.086,0.1206,0.1238,0.1033,0.0513,0.0527,0.049,-0.0344,0.1996,0.094,0.1226,0.094,-0.0113,0.1075,-0.015,0.1152,0.0915,-0.0318,0.1525,0.106,0.0102,-0.1523,0.0874,0.0174,0.0696],"realestate":[0.0149,-0.0206,-0.043,-0.0815,-0.1047,-0.0381,0.0291,0.0977,0.0322,0.0256,-0.0087,-0.013,0.0331,-0.0838,0.0333,0.1145,0.1658,0.1178,0.241,0.2126,0.0206,0.0009,0.0364,0.0605,0.0441,0.1152,0.0092,0.0,0.0091,0.0272,0.0066,0.0011,0.0077,0.0098,0.0032,0.0214,0.0126,0.0166,0.0122,0.0232,0.0413,0.0699,0.0822,0.0424,0.0298,0.0342,0.1007,0.0677,0.0818,0.1465,0.1572,0.1374,0.074,0.051,0.0056,0.0475,0.0468,0.0747,0.0961,0.0785,0.0722,0.0439,-0.0069,-0.0017,0.0082,0.0216,0.0252,0.0179,0.0243,0.0402,0.0644,0.0768,0.0929,0.0668,0.0956,0.0981,0.1364,0.1351,0.0173,-0.054,-0.12,-0.0385,-0.0412,-0.0389,0.0644,0.1072,0.045,0.0519,0.0531,0.0621,0.0452,0.0369,0.1043,0.1886,0.0565,0.0568,0.0396,0.0158],"gold":[0.001,-0.0015,0.001,-0.1738,0.2128,0.2726,0.3175,0.0043,0.0009,-0.0023,0.0017,-0.0123,-0.0166,0.0,0.0,0.0,0.0,0.0254,0.0,0.0,0.0,-0.087,0.0956,0.0,-0.0035,0.0069,0.0057,-0.0003,-0.0011,-0.0011,0.0043,0.0,0.0048,-0.0006,-0.0006,-0.004,0.0003,0.0006,0.0003,-0.0051,0.1247,0.0501,-0.0945,0.1669,0.4878,0.7296,0.6615,-0.248,-0.041,0.2264,0.3701,1.2655,0.1519,-0.326,0.1562,-0.168,-0.1938,0.06,0.1896,0.2453,-0.1526,-0.0284,-0.0311,-0.0856,-0.0573,0.1768,-0.0217,0.0098,-0.0459,-0.2141,-0.0083,0.0085,-0.0544,0.0075,0.2557,0.1989,0.0465,0.1777,0.232,0.3192,0.0432,0.2504,0.2924,0.1202,0.0568,-0.2761,0.0012,-0.1211,0.081,0.1266,-0.0093,0.1908,0.2417,-0.0375,0.0055,0.1326,0.2596,0.6622]},"infl":[-0.011494,0.0,-0.02907,-0.08982,-0.105263,-0.051471,0.03876,0.022388,0.014599,0.035971,-0.020833,-0.014184,0.007194,0.05,0.108844,0.06135,0.017341,0.022727,0.083333,0.14359,0.076233,-0.008333,0.012605,0.078838,0.023077,0.007519,0.003731,-0.003717,0.014925,0.033088,0.02847,0.010381,0.013699,0.010135,0.013378,0.009901,0.013072,0.016129,0.031746,0.027692,0.041916,0.054598,0.057221,0.043814,0.032099,0.062201,0.11036,0.091278,0.057621,0.065026,0.075908,0.113497,0.134986,0.103155,0.061606,0.032124,0.043173,0.035611,0.018587,0.036496,0.041373,0.048183,0.054032,0.042081,0.030103,0.029936,0.025606,0.02834,0.029528,0.022945,0.015576,0.022086,0.033613,0.028455,0.01581,0.02279,0.02663,0.03388,0.032258,0.028274,0.038591,-0.003716,0.016783,0.031178,0.020898,0.014808,0.01588,0.001267,0.012658,0.02125,0.02448,0.018319,0.012124,0.047141,0.080074,0.040998,0.029537,0.02614],"bb":{"names":["U.S. equities","10y Treasuries","Baa corporates"],"mu":[0.0918,0.0528,0.0665],"cash":0.0431}};

  /* ---------- Engine (pure): return statistics ---------- */
  function arith(r) { var s = 0; for (var i = 0; i < r.length; i++) s += r[i]; return s / r.length; }
  function geo(r) { var g = 1; for (var i = 0; i < r.length; i++) g *= 1 + r[i]; return Math.pow(g, 1 / r.length) - 1; }
  function stdev(r) { var m = arith(r), s = 0; for (var i = 0; i < r.length; i++) s += (r[i] - m) * (r[i] - m); return Math.sqrt(s / (r.length - 1)); }
  function real(r, inf) { return r.map(function (x, i) { return (1 + x) / (1 + inf[i]) - 1; }); }
  function wealth(r) { var w = 1, out = []; for (var i = 0; i < r.length; i++) { w *= 1 + r[i]; out.push(w); } return out; }
  function maxDrawdown(r) {
    var peak = 1, worst = 0, w = 1;
    for (var i = 0; i < r.length; i++) { w *= 1 + r[i]; peak = Math.max(peak, w); worst = Math.min(worst, w / peak - 1); }
    return worst;
  }

  /* ---------- Engine (pure): long-only mean-variance by subset enumeration ---------- */
  function solve(M, b) {
    var n = b.length, A = M.map(function (row, i) { return row.slice().concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c;
      for (var r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-14) return null;
      var tmp = A[c]; A[c] = A[p]; A[p] = tmp;
      for (r = 0; r < n; r++) if (r !== c) {
        var f = A[r][c] / A[c][c];
        for (var k = c; k <= n; k++) A[r][k] -= f * A[c][k];
      }
    }
    return A.map(function (row, i) { return row[n] / row[i]; });
  }
  function cov(series) {
    var n = series.length, T = series[0].length, m = series.map(arith), S = [];
    for (var i = 0; i < n; i++) { S.push([]); for (var j = 0; j < n; j++) { var s = 0; for (var t = 0; t < T; t++) s += (series[i][t] - m[i]) * (series[j][t] - m[j]); S[i].push(s / (T - 1)); } }
    return S;
  }
  function pvar(w, S) { var v = 0; for (var i = 0; i < w.length; i++) for (var j = 0; j < w.length; j++) v += w[i] * S[i][j] * w[j]; return v; }
  function pmean(w, mu) { var s = 0; for (var i = 0; i < w.length; i++) s += w[i] * mu[i]; return s; }
  function subsets(n) {   // same order as itertools.combinations by size
    var out = [];
    function rec(start, k, cur) { if (cur.length === k) { out.push(cur.slice()); return; } for (var i = start; i < n; i++) { cur.push(i); rec(i + 1, k, cur); cur.pop(); } }
    for (var k = 1; k <= n; k++) rec(0, k, []);
    return out;
  }
  function expand(idx, x, n) { var w = []; for (var i = 0; i < n; i++) w.push(0); idx.forEach(function (i, j) { w[i] = x[j]; }); return w; }
  function ones(k) { var o = []; for (var i = 0; i < k; i++) o.push(1); return o; }
  function zeros(k) { var o = []; for (var i = 0; i < k; i++) o.push(0); return o; }
  function minVar(mu, S, target) {
    var n = mu.length, best = null, hasT = target !== undefined && target !== null;
    subsets(n).forEach(function (idx) {
      var k = idx.length, x;
      if (!hasT) {
        var M = idx.map(function (i) { return idx.map(function (j) { return 2 * S[i][j]; }).concat([1]); }).concat([ones(k).concat([0])]);
        x = solve(M, zeros(k).concat([1]));
      } else if (k === 1) {
        x = Math.abs(mu[idx[0]] - target) < 1e-12 ? [1, 0, 0] : null;
      } else {
        var M2 = idx.map(function (i) { return idx.map(function (j) { return 2 * S[i][j]; }).concat([1, mu[i]]); })
          .concat([ones(k).concat([0, 0]), idx.map(function (i) { return mu[i]; }).concat([0, 0])]);
        x = solve(M2, zeros(k).concat([1, target]));
      }
      if (!x || Math.min.apply(null, x.slice(0, k)) < -1e-10) return;
      var w = expand(idx, x.slice(0, k).map(function (v) { return Math.max(v, 0); }), n), v = pvar(w, S);
      if (best === null || v < best[1] - 1e-15) best = [w, v];
    });
    return best === null ? null : best[0];
  }
  function maxUtility(mu, S, A) {
    var n = mu.length, best = null;
    subsets(n).forEach(function (idx) {
      var k = idx.length;
      var M = idx.map(function (i) { return idx.map(function (j) { return A * S[i][j]; }).concat([1]); }).concat([ones(k).concat([0])]);
      var x = solve(M, idx.map(function (i) { return mu[i]; }).concat([1]));
      if (!x || Math.min.apply(null, x.slice(0, k)) < -1e-10) return;
      var w = expand(idx, x.slice(0, k).map(function (v) { return Math.max(v, 0); }), n), u = pmean(w, mu) - A / 2 * pvar(w, S);
      if (best === null || u > best[1] + 1e-15) best = [w, u];
    });
    return best[0];
  }
  function tangency(mu, S, rf) {
    var n = mu.length, best = null;
    subsets(n).forEach(function (idx) {
      var z = solve(idx.map(function (i) { return idx.map(function (j) { return S[i][j]; }); }), idx.map(function (i) { return mu[i] - rf; }));
      if (!z) return;
      var sz = z.reduce(function (a, b) { return a + b; }, 0);
      if (Math.min.apply(null, z) < -1e-10 || sz <= 0) return;
      var w = expand(idx, z.map(function (v) { return Math.max(v, 0) / sz; }), n), ex = pmean(w, mu) - rf;
      if (ex <= 0) return;
      var sr = ex / Math.sqrt(pvar(w, S));
      if (best === null || sr > best[1] + 1e-12) best = [w, sr];
    });
    return best === null ? null : best[0];
  }
  function frontier(mu, S, points) {
    points = points || 25;
    var g = minVar(mu, S), lo = pmean(g, mu), hi = Math.max.apply(null, mu), out = [];
    for (var i = 0; i < points; i++) {
      var t = lo + (hi - lo) * i / (points - 1), w = i === 0 ? g : minVar(mu, S, t);
      if (w) out.push([pmean(w, mu), Math.sqrt(pvar(w, S)), w]);
    }
    return out;
  }

  /* ---------- Engine (pure): rebalancing and policy maths ---------- */
  function simulate(stock, bond, target, policy, band) {
    band = band === undefined ? 0.05 : band;
    var w = target, rets = [], weights = [], n = 0;
    for (var i = 0; i < stock.length; i++) {
      var r = w * stock[i] + (1 - w) * bond[i];
      w = w * (1 + stock[i]) / (1 + r);
      rets.push(r); weights.push(w);
      if (policy === "annual" || (policy === "band" && Math.abs(w - target) > band)) { if (Math.abs(w - target) > 1e-12) n++; w = target; }
    }
    return [rets, weights, n];
  }
  function fv(pv, pmt, r, n) { return pv * Math.pow(1 + r, n) + (Math.abs(r) < 1e-12 ? pmt * n : pmt * (Math.pow(1 + r, n) - 1) / r); }
  function requiredSaver(pv, pmt, goal, n) {
    var lo = -0.5, hi = 0.5;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (fv(pv, pmt, mid, n) < goal) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function requiredFoundation(spend, inflation, costs) { return (1 + spend) * (1 + inflation) * (1 + costs) - 1; }
  function erfc(x) {   // Numerical Recipes erfcc: fractional error below 1.2e-7
    var z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    var r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  function ncdf(x) { return 0.5 * erfc(-x / Math.SQRT2); }
  function shortfall(mean, sd, required, years) {
    var s2 = Math.log(1 + sd * sd / ((1 + mean) * (1 + mean))), m = Math.log(1 + mean) - s2 / 2;
    return ncdf((Math.log(1 + required) - m) * Math.sqrt(years) / Math.sqrt(s2));
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, arith: arith, geo: geo, stdev: stdev, real: real, wealth: wealth, maxDrawdown: maxDrawdown, solve: solve, cov: cov,
      pvar: pvar, pmean: pmean, minVar: minVar, maxUtility: maxUtility, tangency: tangency, frontier: frontier, simulate: simulate, fv: fv,
      requiredSaver: requiredSaver, requiredFoundation: requiredFoundation, shortfall: shortfall };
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
    ".fi-svg .ln{fill:none;stroke-width:2}",
    ".fi-svg .cal{fill:none;stroke:var(--text-2);stroke-width:1.3;stroke-dasharray:5 4}",
    ".fi-svg .tg{stroke:var(--text-2);stroke-width:1;stroke-dasharray:2 4}",
    ".fi-svg .lbl{font:600 11px var(--font-mono);fill:var(--text-2)}",
    ".fi-svg .band{fill:rgba(var(--phase-rgb),.10)}",
    ".pm-note{font-size:12.5px;color:var(--muted);margin:8px 0 0}"
  ].join(""));
  var COLS = ["rgb(var(--phase-rgb))", "rgb(234,150,8)", "rgb(6,182,212)", "rgb(16,185,129)", "rgb(239,68,68)", "rgb(168,85,247)", "rgb(234,179,8)", "var(--muted)"];
  function P(v, dp) { return (v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(dp === undefined ? 1 : dp) + "%"; }
  function money(v) { return "$" + (v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2)); }
  function sw(c) { return '<i style="background:' + c + '"></i>'; }
  function toggleRow(holder, items, on, flip) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (on(it.value) ? " is-on" : ""); b.textContent = it.label;
      b.setAttribute("aria-pressed", on(it.value) ? "true" : "false");
      b.addEventListener("click", function () { flip(it.value); });
      holder.appendChild(b);
    });
  }
  function logTicks(lo, hi) {
    var out = [], a = Math.floor(Math.log(lo) / Math.LN10), b = Math.ceil(Math.log(hi) / Math.LN10);
    var mult = b - a <= 1 ? [1, 2, 5] : b - a <= 2 ? [1, 3] : [1];
    for (var e = a; e <= b; e++) mult.forEach(function (m) { var v = m * Math.pow(10, e); if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v); });
    if (out.length < 2) out = [lo, hi];
    return out;
  }
  function cover(lo, hi, n) {   // ticks that cover [lo, hi] at both ends
    var t = ticks(lo, hi, n), st = t.length > 1 ? t[1] - t[0] : Math.abs(hi - lo) || 1;
    if (!t.length) t = [lo];
    while (t[0] > lo + 1e-12) t.unshift(+(t[0] - st).toFixed(10));
    while (t[t.length - 1] < hi - 1e-12) t.push(+(t[t.length - 1] + st).toFixed(10));
    return t;
  }
  function moneyTick(v) { return v >= 1000 ? "$" + (v >= 1e6 ? (v / 1e6) + "m" : (v / 1000) + "k") : v >= 1 ? "$" + v : "$" + v.toFixed(v >= 0.1 ? 1 : 2); }

  var ASSETS = [
    { key: "stocks", label: "S&P 500" }, { key: "small", label: "Small caps" }, { key: "bills", label: "T-bills" },
    { key: "treasuries", label: "10y Treasuries" }, { key: "baa", label: "Baa corporates" }, { key: "realestate", label: "Home prices" }, { key: "gold", label: "Gold" }];
  var Y = DATA.years;

  /* ======================================================================
     Lab 1: A Century of Returns (real annual data, 1928-2025)
     ====================================================================== */
  function historyLab() {
    var root = MK.mount("demo-hist",
      `<p class="demo-desc">Actual annual total returns from Aswath Damodaran's data, 1928 to 2025, and inflation from the annual-average U.S. consumer price index. Pick the assets, choose nominal or real (after inflation), and set the years. The chart shows the growth of $1 on a log scale, where equal vertical distances are equal percentage gains.</p>
       <div class="fi-row"><span class="lbl">assets</span><span class="chips" id="hs-a"></span></div>
       <div class="fi-row"><span class="lbl">returns</span><span class="chips" id="hs-m"></span></div>
       <div class="fi-sl">${MK.slider("hs-s", "first year", 1928, 2016, 1, 1928)}${MK.slider("hs-e", "last year", 1937, 2025, 1, 2025)}</div>
       <svg class="fi-svg" id="hs-svg" viewBox="0 0 600 270" role="img" aria-label="Growth of one dollar"></svg>
       <div class="fi-key" id="hs-key"></div>
       <div class="fi-scroll"><table class="fi-t" id="hs-tab"></table></div>
       <p class="fi-msg" id="hs-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { on: { stocks: true, treasuries: true, bills: true }, real: false, a: 1928, b: 2025 };
    var A = MK.bind(root, "hs-s", null, function (v) { s.a = v; if (s.b < s.a + 9) { s.b = Math.min(2025, s.a + 9); B.set(s.b); } draw(); });
    var B = MK.bind(root, "hs-e", null, function (v) { s.b = v; if (s.b < s.a + 9) { s.a = Math.max(1928, s.b - 9); A.set(s.a); } draw(); });
    function draw() {
      toggleRow(root.querySelector("#hs-a"), ASSETS.map(function (a) { return { label: a.label, value: a.key }; }), function (k) { return !!s.on[k]; },
        function (k) { var n = Object.keys(s.on).filter(function (q) { return s.on[q]; }).length; if (s.on[k] && n === 1) return; s.on[k] = !s.on[k]; draw(); });
      chipRow(root.querySelector("#hs-m"), [{ label: "nominal", value: false }, { label: "real (after inflation)", value: true }], function (v) { return v === s.real; }, function (v) { s.real = v; draw(); });
      var i0 = Y.indexOf(s.a), i1 = Y.indexOf(s.b) + 1, infl = DATA.infl.slice(i0, i1);
      var sel = ASSETS.filter(function (a) { return s.on[a.key]; }), lines = [], all = [1];
      sel.forEach(function (a) {
        var r = DATA.ret[a.key].slice(i0, i1); if (s.real) r = real(r, infl);
        var w = [1].concat(wealth(r)); all = all.concat(w);
        lines.push({ a: a, r: r, w: w, c: COLS[ASSETS.indexOf(a)] });
      });
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      var svg = root.querySelector("#hs-svg"), WH = size(svg), yt = logTicks(lo, hi), L = function (v) { return Math.log(v) / Math.LN10; };
      var span = s.b - s.a + 1, step = span > 60 ? (WH[0] < 480 ? 25 : 10) : span > 30 ? (WH[0] < 480 ? 10 : 5) : span > 15 ? 5 : 2, xt = [];
      for (var y = Math.ceil((s.a - 1) / step) * step; y <= s.b; y += step) if (y >= s.a - 1) xt.push(y);
      var F = frame(WH[0], WH[1], s.a - 1, s.b, L(Math.min(lo, yt[0])), L(Math.max(hi, yt[yt.length - 1])), xt, yt.map(L), function (v) { return String(v); }, function (v) { return moneyTick(Math.pow(10, v)); });
      var g = F.axes;
      lines.forEach(function (l) { g += '<path class="ln" style="stroke:' + l.c + '" d="' + path(l.w.map(function (v, i) { return [s.a - 1 + i, L(v)]; }), F) + '"/>'; });
      svg.innerHTML = g;
      root.querySelector("#hs-key").innerHTML = lines.map(function (l) { return "<span>" + sw(l.c) + l.a.label + "</span>"; }).join("");
      root.querySelector("#hs-tab").innerHTML = "<thead><tr><th>Asset</th><th>Arithmetic</th><th>Geometric</th><th>Volatility</th><th>Worst year</th><th>Max drawdown</th><th>$1 grew to</th></tr></thead><tbody>" +
        lines.map(function (l) {
          var wi = l.r.indexOf(Math.min.apply(null, l.r));
          return "<tr><td>" + l.a.label + "</td><td>" + P(arith(l.r)) + "</td><td>" + P(geo(l.r)) + "</td><td>" + P(stdev(l.r)) + "</td><td>" + P(l.r[wi]) + " (" + (s.a + wi) + ")</td><td>" + P(maxDrawdown(l.r)) + "</td><td>" + money(l.w[l.w.length - 1]) + "</td></tr>";
        }).join("") + "</tbody>";
      var f = lines[0], ga = arith(f.r) - geo(f.r), sd = stdev(f.r);
      var t = (s.real ? "After inflation, " : "") + "$1 in " + f.a.label + " at the start of " + s.a + " became " + money(f.w[f.w.length - 1]) + " by the end of " + s.b + ": " + P(geo(f.r)) + " a year compounded, against an arithmetic average of " + P(arith(f.r)) + ". ";
      t += "The gap of " + P(ga) + " is the cost of volatility: with " + P(sd, 1) + " volatility, half the variance (" + P(sd * sd / 2) + ") is close to it. ";
      t += s.real ? "Real returns show what wealth could buy; T-bills only just kept pace with prices over the century: their buying power fell 46% between 1933 and 1952, and was still about 30% below its 1933 level in 1983." :
        "Nominal returns flatter every asset in inflationary decades; switch to real returns to see what the money could buy.";
      root.querySelector("#hs-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 2: Efficient Frontier
     ====================================================================== */
  function frontierLab() {
    var INPUTS = [{ label: "history 1928–2025", value: "1928" }, { label: "history 1970–2025", value: "1970" }, { label: "history 2000–2025", value: "2000" },
      { label: "building blocks, Dec 2026", value: "bb" }];
    var RISKY = ["stocks", "small", "treasuries", "baa", "realestate", "gold"];
    var root = MK.mount("demo-frontier",
      `<p class="demo-desc">Long-only mean-variance optimisation, solved exactly. Expected returns, volatilities and correlations come from the annual returns of the chosen window, or from this chapter's December 2026 building blocks for equities, Treasuries and Baa corporates (with 1928–2025 risk). Cash earns the T-bill rate. Pick the inputs and assets, then the risk aversion. Portfolios below are shown as expected return / volatility.</p>
       <div class="fi-row"><span class="lbl">inputs</span><span class="chips" id="ef-i"></span></div>
       <div class="fi-row" id="ef-arow"><span class="lbl">assets</span><span class="chips" id="ef-a"></span></div>
       <div class="fi-sl">${MK.slider("ef-r", "risk aversion A", 1, 12, 0.5, 4)}</div>
       <svg class="fi-svg" id="ef-svg" viewBox="0 0 600 270" role="img" aria-label="Efficient frontier"></svg>
       <div class="fi-key"><span>${sw("rgb(var(--phase-rgb))")}efficient frontier</span><span>${sw("var(--text-2)")}capital allocation line</span><span>${sw("rgb(6,182,212)")}minimum variance</span><span>${sw("var(--red)")}tangency</span><span>${sw("rgb(16,185,129)")}best for A</span></div>
       <div class="fi-kpis" id="ef-k"></div>
       <div class="fi-scroll"><table class="fi-t" id="ef-tab"></table></div>
       <p class="fi-msg" id="ef-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { inp: "1928", on: { stocks: true, treasuries: true, baa: true, gold: true }, A: 4 };
    MK.bind(root, "ef-r", function (v) { return v.toFixed(1); }, function (v) { s.A = v; draw(); });
    function inputs() {
      var i0 = s.inp === "bb" ? 0 : Y.indexOf(+s.inp), keys, mu, S, rf, names;
      if (s.inp === "bb") {
        keys = ["stocks", "treasuries", "baa"]; names = DATA.bb.names;
        S = cov(keys.map(function (k) { return DATA.ret[k]; })); mu = DATA.bb.mu; rf = DATA.bb.cash;
      } else {
        keys = RISKY.filter(function (k) { return s.on[k]; }); names = keys.map(function (k) { return ASSETS.filter(function (a) { return a.key === k; })[0].label; });
        var ser = keys.map(function (k) { return DATA.ret[k].slice(i0); });
        S = cov(ser); mu = ser.map(arith); rf = arith(DATA.ret.bills.slice(i0));
      }
      return { keys: keys, names: names, mu: mu, S: S, rf: rf };
    }
    function draw() {
      chipRow(root.querySelector("#ef-i"), INPUTS, function (v) { return v === s.inp; }, function (v) { s.inp = v; draw(); });
      root.querySelector("#ef-arow").style.display = s.inp === "bb" ? "none" : "";
      toggleRow(root.querySelector("#ef-a"), RISKY.map(function (k) { return { label: ASSETS.filter(function (a) { return a.key === k; })[0].label, value: k }; }),
        function (k) { return !!s.on[k]; }, function (k) { var n = RISKY.filter(function (q) { return s.on[q]; }).length; if (s.on[k] && n === 2) return; s.on[k] = !s.on[k]; draw(); });
      var I = inputs(), mu = I.mu, S = I.S, n = mu.length;
      var fr = frontier(mu, S, 31), g = minVar(mu, S), tp = tangency(mu, S, I.rf), u = maxUtility(mu, S, s.A);
      var sd = function (w) { return Math.sqrt(pvar(w, S)); };
      var vols = mu.map(function (m, i) { return Math.sqrt(S[i][i]); });
      var xmax = Math.max.apply(null, vols.concat([0.05])) * 1.08, ymax = Math.max.apply(null, mu.concat([I.rf])) * 1.12, ymin = Math.min(0, Math.min.apply(null, mu));
      var svg = root.querySelector("#ef-svg"), WH = size(svg), xt = cover(0, xmax, WH[0] < 480 ? 4 : 6), yt = cover(ymin, ymax, 5);
      var F = frame(WH[0], WH[1], 0, xt[xt.length - 1], yt[0], yt[yt.length - 1], xt, yt, function (v) { return P(v, 0); }, function (v) { return P(v, 0); });
      var h = F.axes;
      if (tp) {
        var et = pmean(tp, mu), st = sd(tp), x2 = xt[xt.length - 1], y2 = I.rf + (et - I.rf) / st * x2;
        if (y2 > yt[yt.length - 1]) { x2 = (yt[yt.length - 1] - I.rf) / ((et - I.rf) / st); y2 = yt[yt.length - 1]; }
        h += '<path class="cal" d="M' + F.X(0) + " " + F.Y(I.rf) + "L" + F.X(x2) + " " + F.Y(y2) + '"/>';
      }
      h += '<path class="main" d="' + path(fr.map(function (p) { return [p[1], p[0]]; }), F) + '"/>';
      mu.forEach(function (m, i) { h += '<circle cx="' + F.X(vols[i]) + '" cy="' + F.Y(m) + '" r="4" style="fill:var(--text-2)"/><text class="lbl" x="' + (F.X(vols[i]) + 6) + '" y="' + (F.Y(m) - 6) + '">' + I.names[i].replace("10y ", "").replace(" corporates", "").replace("U.S. ", "") + "</text>"; });
      h += '<circle cx="' + F.X(0) + '" cy="' + F.Y(I.rf) + '" r="4" style="fill:var(--text-2)"/><text class="lbl" x="' + (F.X(0) + 6) + '" y="' + (F.Y(I.rf) + 14) + '">cash</text>';
      h += '<circle cx="' + F.X(sd(g)) + '" cy="' + F.Y(pmean(g, mu)) + '" r="5.5" style="fill:rgb(6,182,212)"/>';
      if (tp) h += '<circle cx="' + F.X(sd(tp)) + '" cy="' + F.Y(pmean(tp, mu)) + '" r="5.5" style="fill:var(--red)"/>';
      h += '<circle cx="' + F.X(sd(u)) + '" cy="' + F.Y(pmean(u, mu)) + '" r="5.5" style="fill:rgb(16,185,129)"/>';
      svg.innerHTML = h;
      var k = [["Cash rate", P(I.rf, 2)], ["Min-variance", P(pmean(g, mu), 2) + " / " + P(sd(g), 1)]];
      var y = null;
      if (tp) {
        var e2 = pmean(tp, mu), s2 = sd(tp); y = (e2 - I.rf) / (s.A * s2 * s2);
        k.push(["Tangency", P(e2, 2) + " / " + P(s2, 1)], ["Sharpe", ((e2 - I.rf) / s2).toFixed(2)], ["Best mix, A = " + s.A.toFixed(1), P(pmean(u, mu), 2) + " / " + P(sd(u), 1)], ["Tangency share with cash", P(y, 0)]);
      } else k.push(["Tangency", "none beats cash"]);
      kpis(root.querySelector("#ef-k"), k);
      var rows = [["Minimum variance", g], ["Tangency", tp], ["Best for A = " + s.A.toFixed(1), u]];
      root.querySelector("#ef-tab").innerHTML = "<thead><tr><th>Portfolio</th>" + I.names.map(function (nm) { return "<th>" + nm + "</th>"; }).join("") + "</tr></thead><tbody>" +
        rows.map(function (r) { return "<tr><td>" + r[0] + "</td>" + (r[1] ? r[1].map(function (w) { return "<td>" + P(w, 1) + "</td>"; }).join("") : I.names.map(function () { return "<td>·</td>"; }).join("")) + "</tr>"; }).join("") + "</tbody>";
      var big = 0; u.forEach(function (w, i) { if (w > u[big]) big = i; });
      var t = "With risk aversion " + s.A.toFixed(1) + ", the best long-only mix earns " + P(pmean(u, mu), 2) + " with " + P(sd(u), 1) + " volatility, and its largest holding is " + I.names[big] + " at " + P(u[big], 0) + ". ";
      if (y !== null) t += y > 1 ? "With cash available, this investor would borrow to hold " + P(y, 0) + " of wealth in the tangency portfolio. " : "With cash available, this investor would hold " + P(y, 0) + " in the tangency portfolio and the rest in cash. ";
      t += s.inp === "bb" ? "Building-block expectations give equities a much smaller premium than history did, so the optimiser leans on bonds." :
        "Change the window and watch the weights move: the optimiser treats the window's averages as certain, which PM3 shows is its main weakness.";
      root.querySelector("#ef-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 3: Rebalancing
     ====================================================================== */
  function rebalanceLab() {
    var root = MK.mount("demo-rebal",
      `<p class="demo-desc">A mix of the S&P 500 and 10-year Treasuries, actual annual returns before inflation, checked once a year. Never rebalanced, the stock weight drifts with the markets; rebalanced every year it returns to target; with a band it is reset only when it drifts too far.</p>
       <div class="fi-sl">${MK.slider("rb-w", "target in stocks (%)", 0, 100, 5, 60)}${MK.slider("rb-s", "first year", 1928, 2016, 1, 1928)}${MK.slider("rb-b", "band (± percentage points)", 1, 20, 1, 5)}</div>
       <div class="fi-row"><span class="lbl">policy shown</span><span class="chips" id="rb-p"></span></div>
       <svg class="fi-svg" id="rb-svg" viewBox="0 0 600 270" role="img" aria-label="Stock weight over time"></svg>
       <div class="fi-key"><span>${sw("rgb(var(--phase-rgb))")}stock weight, policy shown</span><span>${sw("var(--muted)")}never rebalanced</span><span>${sw("rgba(var(--phase-rgb),.35)")}band</span></div>
       <div class="fi-scroll"><table class="fi-t" id="rb-tab"></table></div>
       <p class="fi-msg" id="rb-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { w: 60, a: 1928, b: 5, p: "band" };
    MK.bind(root, "rb-w", null, function (v) { s.w = v; draw(); });
    MK.bind(root, "rb-s", null, function (v) { s.a = v; draw(); });
    MK.bind(root, "rb-b", null, function (v) { s.b = v; draw(); });
    function draw() {
      chipRow(root.querySelector("#rb-p"), [{ label: "never", value: "none" }, { label: "every year", value: "annual" }, { label: "band", value: "band" }], function (v) { return v === s.p; }, function (v) { s.p = v; draw(); });
      var i0 = Y.indexOf(s.a), st = DATA.ret.stocks.slice(i0), bd = DATA.ret.treasuries.slice(i0), w = s.w / 100, band = s.b / 100;
      var res = { none: simulate(st, bd, w, "none"), annual: simulate(st, bd, w, "annual"), band: simulate(st, bd, w, "band", band) };
      var svg = root.querySelector("#rb-svg"), WH = size(svg), n = st.length, xt = [], step = n > 60 ? (WH[0] < 480 ? 25 : 10) : n > 30 ? 10 : 5;
      for (var y = Math.ceil(s.a / step) * step; y <= 2025; y += step) xt.push(y);
      var F = frame(WH[0], WH[1], s.a - 1, 2025, 0, 1, xt, [0, 0.25, 0.5, 0.75, 1], String, function (v) { return P(v, 0); });
      var h = F.axes;
      if (s.p === "band") h += '<rect class="band" x="' + F.X(s.a - 1) + '" y="' + F.Y(Math.min(1, w + band)) + '" width="' + (F.X(2025) - F.X(s.a - 1)) + '" height="' + (F.Y(Math.max(0, w - band)) - F.Y(Math.min(1, w + band))) + '"/>';
      h += '<line class="tg" x1="' + F.X(s.a - 1) + '" x2="' + F.X(2025) + '" y1="' + F.Y(w) + '" y2="' + F.Y(w) + '"/>';
      var pts = function (ws) { return [[s.a - 1, w]].concat(ws.map(function (v, i) { return [s.a + i, v]; })); };
      if (s.p !== "none") h += '<path class="ghost" d="' + path(pts(res.none[1]), F) + '"/>';
      h += '<path class="main" d="' + path(pts(res[s.p][1]), F) + '"/>';
      svg.innerHTML = h;
      var row = function (lab, r) { var g = geo(r[0]); return "<tr><td>" + lab + "</td><td>" + money(wealth(r[0])[n - 1]) + "</td><td>" + P(g, 2) + "</td><td>" + P(stdev(r[0]), 1) + "</td><td>" + P(maxDrawdown(r[0]), 1) + "</td><td>" + r[2] + "</td><td>" + P(r[1][n - 1], 1) + "</td></tr>"; };
      root.querySelector("#rb-tab").innerHTML = "<thead><tr><th>Policy</th><th>$1 grew to</th><th>A year</th><th>Volatility</th><th>Max drawdown</th><th>Rebalances</th><th>Stocks at end</th></tr></thead><tbody>" +
        row("Never", res.none) + row("Every year", res.annual) + row("Band ±" + s.b, res.band) + "</tbody>";
      var dr = res.none[1], hiW = Math.max.apply(null, dr), loW = Math.min.apply(null, dr), t;
      if (s.w === 0 || s.w === 100) {
        t = "With " + s.w + "% in stocks the portfolio holds only one asset, so there is nothing to rebalance: every policy gives the same result. Choose a mix to see drift.";
      } else {
        var wn = wealth(res.none[0])[n - 1], wa = wealth(res.annual[0])[n - 1];
        t = "Left alone from " + s.a + ", a " + s.w + "% stock mix drifted between " + P(loW, 0) + " and " + P(hiW, 0) + " stocks, ending at " + P(dr[n - 1], 1) + ". ";
        t += wn > wa ? "It ended with more money than yearly rebalancing (" + money(wn) + " against " + money(wa) + ") because stocks beat bonds and its stock weight grew, so by the end it was a riskier portfolio than the policy chose. "
          : "It ended with less money than yearly rebalancing (" + money(wn) + " against " + money(wa) + "): over this period, buying what had fallen paid off. ";
        t += "Volatility: " + P(stdev(res.none[0]), 1) + " left alone, " + P(stdev(res.annual[0]), 1) + " rebalanced yearly. A ±" + s.b + "-point band needed " + res.band[2] + " rebalance" + (res.band[2] === 1 ? "" : "s") + " instead of " + res.annual[2] + ".";
      }
      root.querySelector("#rb-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  OG.onReady(function () { historyLab(); frontierLab(); rebalanceLab(); });
})();
