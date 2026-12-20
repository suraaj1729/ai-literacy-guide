/* ==========================================================================
   Equity Research · Chapter 3 · Valuation — demos
   One engine, three labs. The engine values Northbeam Ltd (fictional) from the
   ER2 forecast: free cash flow to the firm at the WACC with a value-driver
   terminal value, and again by economic profit. It is a port of dcf.py shown in
   the chapter and was checked against it on random cases. Peers are fictional.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {
 "scenarios": [
  {
   "name": "Bear",
   "d": {
    "g1": 0.02,
    "g5": 0.01,
    "gross_margin": 0.37,
    "sga": 0.21,
    "capex": 0.045,
    "dso": 40,
    "dio": 45
   }
  },
  {
   "name": "Base",
   "d": {}
  },
  {
   "name": "Bull",
   "d": {
    "g1": 0.13,
    "g5": 0.06,
    "gross_margin": 0.42,
    "sga": 0.195,
    "capex": 0.06
   }
  }
 ],
 "peers": [
  {
   "name": "Aldgate Supply",
   "price": 24.21,
   "shares": 120,
   "nd": 300,
   "g": 0.06,
   "roic": 0.18,
   "note": "",
   "rev_t": 1800,
   "rev_f": 1908.0,
   "ebitda_t": 306.0,
   "ebitda_f": 324.36,
   "ebit_t": 252.00000000000003,
   "ebit_f": 267.12,
   "ni_t": 175.50000000000003,
   "ni_f": 186.84
  },
  {
   "name": "Brightwell Parts",
   "price": 19.91,
   "shares": 60,
   "nd": 50,
   "g": 0.04,
   "roic": 0.14,
   "note": "",
   "rev_t": 950,
   "rev_f": 988.0,
   "ebitda_t": 137.75,
   "ebitda_f": 143.26,
   "ebit_t": 114.0,
   "ebit_f": 118.56,
   "ni_t": 83.25,
   "ni_f": 86.67
  },
  {
   "name": "Calder Industrial",
   "price": 25.39,
   "shares": 150,
   "nd": 900,
   "g": 0.05,
   "roic": 0.16,
   "note": "",
   "rev_t": 2600,
   "rev_f": 2730.0,
   "ebitda_t": 481.0,
   "ebitda_f": 505.05,
   "ebit_t": 390.0,
   "ebit_f": 409.5,
   "ni_t": 252.0,
   "ni_f": 266.625
  },
  {
   "name": "Dunmore Components",
   "price": 16.11,
   "shares": 45,
   "nd": -40,
   "g": 0.03,
   "roic": 0.11,
   "note": "",
   "rev_t": 700,
   "rev_f": 721.0,
   "ebitda_t": 91.0,
   "ebitda_f": 93.73,
   "ebit_t": 70.0,
   "ebit_f": 72.10000000000001,
   "ni_t": 53.400000000000006,
   "ni_f": 54.97500000000001
  },
  {
   "name": "Elster Systems",
   "price": 50.16,
   "shares": 80,
   "nd": 100,
   "g": 0.12,
   "roic": 0.3,
   "note": "Faster growth and higher returns than the rest",
   "rev_t": 1200,
   "rev_f": 1344.0000000000002,
   "ebitda_t": 252.0,
   "ebitda_f": 282.24000000000007,
   "ebit_t": 216.0,
   "ebit_f": 241.92000000000004,
   "ni_t": 157.5,
   "ni_f": 176.94000000000003
  },
  {
   "name": "Fenwick Group",
   "price": 18.52,
   "shares": 100,
   "nd": 400,
   "g": 0.05,
   "roic": 0.15,
   "note": "Trailing net income includes a one-off gain of 60 on selling a division",
   "rev_t": 1500,
   "rev_f": 1575.0,
   "ebitda_t": 240.0,
   "ebitda_f": 252.0,
   "ebit_t": 195.0,
   "ebit_f": 204.75,
   "ni_t": 173.25,
   "ni_f": 135.5625
  }
 ]
};

  /* ---------- Engine (pure) ---------- */
  var OPEN = { rev: 1000, cash: 120, ar: 80, inv: 60, ppe: 300, gw: 90, ap: 50, defrev: 40, term: 200, revolver: 0, cap: 150, treasury: 0, re: 210, shares: 100 };
  var BASE = { g1: 0.09, g5: 0.04, gross_margin: 0.40, sga: 0.20, sbc: 0.01, dep_rate: 0.10, capex: 0.05, dso: 30, dio: 36, dpo: 30, def_rev: 0.04, tax: 0.25, r_debt: 0.06, r_rev: 0.07, r_cash: 0.03, repay: 20, min_cash: 50, payout: 0.30, buyback: 20, price: 18, average_interest: true };
  var MARKET = { rf: 0.04, erp: 0.05, beta: 1.10, kd: 0.06, price: 18, g: 0.03, ronic: 0.15, mid_year: false };
  // Northbeam's last reported year (trailing) and year 1 of the base forecast (forward)
  var NB = { shares: 100, nd: 80, rev_t: 1000, ebitda_t: 190, ebit_t: 160, ni_t: 113.25 };

  function clone(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
  function over(base, o) { var r = clone(base); for (var k in o) r[k] = o[k]; return r; }

  // One forecast year (ER2's model.py, without the planted bugs)
  function year(o, d, g) {
    var rev = o.rev * (1 + g), cogs = rev * (1 - d.gross_margin);
    var sga = rev * d.sga, sbc = rev * d.sbc, da = o.ppe * d.dep_rate;
    var ebit = rev - cogs - sga - sbc - da, capex = rev * d.capex;
    var ar = rev * d.dso / 365, inv = cogs * d.dio / 365, ap = cogs * d.dpo / 365, defrev = rev * d.def_rev;
    var repay = Math.min(d.repay, o.term), term = o.term - repay;
    var k = d.average_interest ? 0.5 : 0, revolver = o.revolver, cash = o.cash, ni = 0, interest = 0, income = 0;
    for (var it = 0; it < 100; it++) {
      interest = d.r_debt * ((1 - k) * o.term + k * term) + d.r_rev * ((1 - k) * o.revolver + k * revolver);
      income = d.r_cash * ((1 - k) * o.cash + k * cash);
      ni = (ebit - interest + income) * (1 - d.tax);
      var div = Math.max(ni, 0) * d.payout;
      var cfo = ni + da + sbc - (ar - o.ar) - (inv - o.inv) + (ap - o.ap) + (defrev - o.defrev);
      var pre = o.cash + cfo - capex - repay - div - d.buyback;
      var nr = Math.max(0, o.revolver + d.min_cash - pre), nc = pre + nr - o.revolver;
      var done = Math.abs(nr - revolver) + Math.abs(nc - cash) < 1e-9;
      revolver = nr; cash = nc;
      if (done) break;
    }
    var shares = o.shares + (sbc - d.buyback) / d.price;
    return {
      c: { rev: rev, cash: cash, ar: ar, inv: inv, ppe: o.ppe + capex - da, gw: o.gw, ap: ap, defrev: defrev, term: term, revolver: revolver, shares: shares },
      L: { rev: rev, ebit: ebit, da: da, sbc: sbc, capex: capex, ebitda: ebit + da, ni: ni, eps: ni / ((o.shares + shares) / 2) }
    };
  }

  function investedCapital(b) { return b.ar + b.inv - b.ap - b.defrev + b.ppe + b.gw; }

  function wacc(d, mk, debt, shares) {
    var e = mk.price * shares, ke = mk.rf + mk.beta * mk.erp;
    return { w: (e * ke + debt * mk.kd * (1 - d.tax)) / (e + debt), ke: ke, kdAt: mk.kd * (1 - d.tax), wE: e / (e + debt) };
  }

  // Value. bugs: { tv6: discount TV one year too far, sbc: add stock-based pay back to FCFF, bridge: subtract cash }
  function value(d, mk, bugs) {
    bugs = bugs || {};
    var o = clone(OPEN), debt = o.term + o.revolver, cash = o.cash, shares = o.shares;
    var W = wacc(d, mk, debt, shares), w = mk.w_fixed != null ? mk.w_fixed : W.w;   // w_fixed: sensitivity grids
    var ic0 = investedCapital(o), ic = ic0, rows = [];
    for (var t = 1; t <= 5; t++) {
      var g = d.g1 + (d.g5 - d.g1) * (t - 1) / 4;
      var y = year(o, d, g);
      var nopat = y.L.ebit * (1 - d.tax), icNew = investedCapital(y.c);
      var fcff = nopat - (icNew - ic) + (bugs.sbc ? y.L.sbc : 0);
      rows.push({ year: t, rev: y.L.rev, ebit: y.L.ebit, ebitda: y.L.ebitda, sbc: y.L.sbc, eps: y.L.eps, ni: y.L.ni, nopat: nopat, icOpen: ic, ic: icNew, reinv: icNew - ic,
        fcff: fcff, ep: nopat - w * ic, roic: nopat / ic, df: Math.pow(1 + w, -t) });
      o = y.c; ic = icNew;
    }
    var last = rows[4], n6 = last.nopat * (1 + mk.g);
    var tv = n6 * (1 - mk.g / mk.ronic) / (w - mk.g);
    var tvEp = (n6 - w * ic) / w + n6 * (mk.g / mk.ronic) * (mk.ronic - w) / (w * (w - mk.g));
    var adj = mk.mid_year ? Math.pow(1 + w, 0.5) : 1;
    var pvF = 0, pvE = 0;
    rows.forEach(function (r) { r.pv = r.fcff * r.df * adj; pvF += r.pv; pvE += r.ep * r.df; });
    var pvTv = tv * (bugs.tv6 ? Math.pow(1 + w, -6) : last.df) * adj;
    var ev = pvF + pvTv, evEp = (ic0 + pvE + tvEp * last.df) * adj;
    var equity = bugs.bridge ? ev - debt - cash : ev - debt + cash;
    return { rows: rows, w: w, ke: W.ke, kdAt: W.kdAt, wE: W.wE, tv: tv, pvF: pvF, pvTv: pvTv, ev: ev, evEp: evEp, debt: debt, cash: cash,
      equity: equity, perShare: equity / shares, tvShare: pvTv / ev, exitEbitda: tv / last.ebitda, exitEbit: tv / last.ebit, n6: n6, ic5: ic };
  }

  // The checks a reviewer runs on a DCF
  function checks(d, mk, v) {
    return [
      { key: "ep", label: "DCF equals the economic-profit value", ok: Math.abs(v.ev - v.evEp) < 1e-6 * Math.max(1, Math.abs(v.ev)), info: "gap " + (v.ev - v.evEp).toFixed(2) },
      { key: "bridge", label: "Equity bridge: EV − debt + cash", ok: Math.abs(v.equity - (v.ev - v.debt + v.cash)) < 1e-9, info: "gap " + (v.equity - (v.ev - v.debt + v.cash)).toFixed(2) },
      { key: "gw", label: "Terminal growth below the WACC", ok: mk.g < v.w - 1e-9, info: "" },
      { key: "glong", label: "Terminal growth at most 4% (the long-run economy)", ok: mk.g <= 0.04 + 1e-9, warn: true, info: "" },
      { key: "tvs", label: "Terminal value under 85% of EV", ok: v.tvShare < 0.85, warn: true, info: (100 * v.tvShare).toFixed(0) + "%" }
    ];
  }

  function peerMultiples(p) {
    var mc = p.price * p.shares, ev = mc + p.nd;
    return { ev_sales_t: ev / p.rev_t, ev_sales_f: ev / p.rev_f, ev_ebitda_t: ev / p.ebitda_t, ev_ebitda_f: ev / p.ebitda_f,
      ev_ebit_t: ev / p.ebit_t, ev_ebit_f: ev / p.ebit_f, pe_t: mc / p.ni_t, pe_f: mc / p.ni_f, mc: mc, ev: ev };
  }

  // Northbeam's own metrics: trailing from year 0, forward from year 1 of a forecast
  function nbMetrics(d) {
    var y = year(clone(OPEN), d, d.g1).L;
    return { rev_t: NB.rev_t, rev_f: y.rev, ebitda_t: NB.ebitda_t, ebitda_f: y.ebitda, ebit_t: NB.ebit_t, ebit_f: y.ebit, ni_t: NB.ni_t, ni_f: y.ni };
  }

  // Inclusive quantile (as Python's statistics.quantiles(method="inclusive"))
  function quantile(xs, q) {
    var s = xs.slice().sort(function (a, b) { return a - b; }), h = (s.length - 1) * q, lo = Math.floor(h);
    return lo + 1 < s.length ? s[lo] + (h - lo) * (s[lo + 1] - s[lo]) : s[lo];
  }
  function median(xs) { return quantile(xs, 0.5); }

  // Reverse DCF: find the value of one input at which value per share equals the price.
  var SOLVE = {
    g1: { label: "year-1 revenue growth", lo: -0.3, hi: 0.6, set: function (d, mk, x) { d.g1 = x; } },
    gross_margin: { label: "gross margin, every year", lo: 0.2, hi: 0.7, set: function (d, mk, x) { d.gross_margin = x; } },
    g: { label: "growth after year 5", lo: -0.05, hi: null, set: function (d, mk, x) { mk.g = x; } }
  };
  function solve(what, d0, mk0, price) {
    var s = SOLVE[what], d = clone(d0), mk = clone(mk0);
    mk.price = price;   // the WACC weights use the price being tested
    var w = value(d, mk).w, lo = s.lo, hi = s.hi === null ? w - 0.0005 : s.hi;
    function f(x) { var dd = clone(d), mm = clone(mk); s.set(dd, mm, x); return value(dd, mm).perShare - price; }
    var flo = f(lo), fhi = f(hi);
    if (flo * fhi > 0) return { ok: false, lo: lo, hi: hi, below: flo > 0 };
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2, fm = f(mid);
      if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid;
    }
    return { ok: true, x: (lo + hi) / 2 };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, OPEN: OPEN, BASE: BASE, MARKET: MARKET, NB: NB, over: over, clone: clone, year: year, value: value, wacc: wacc,
      checks: checks, peerMultiples: peerMultiples, nbMetrics: nbMetrics, quantile: quantile, median: median, solve: solve, SOLVE: SOLVE };
    return;
  }

  /* ======================================================================
     Shared styles and helpers
     ====================================================================== */
  MK.css([
    ".er-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 8px}",
    ".er-row .lbl{font-size:12px;color:var(--muted);min-width:7.5em;font-family:var(--font-mono);letter-spacing:.04em;text-transform:uppercase}",
    ".er-msg{font-size:13.5px;color:var(--text-2);margin:12px 0 0;line-height:1.6}",
    ".er-btn{font:600 13px/1 var(--font-text,inherit);padding:9px 14px;border-radius:999px;border:1px solid var(--border);background:var(--solid);color:var(--text);cursor:pointer;min-height:36px}",
    ".er-btn:focus-visible{outline:2px solid rgb(var(--phase-rgb));outline-offset:2px}",
    ".er-sl{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:4px 18px}",
    ".er-scroll{overflow-x:auto;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".er-t{width:100%;border-collapse:collapse;font-size:12.5px}",
    ".er-t th{font-weight:600;color:var(--muted);font-size:10.5px;text-align:right;padding:6px 8px;font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}",
    ".er-t th:first-child{text-align:left}",
    ".er-t td{padding:4px 8px;border-top:1px solid var(--border);text-align:right;font-family:var(--font-mono);white-space:nowrap}",
    ".er-t td:first-child{text-align:left;font-family:inherit;white-space:nowrap}",
    ".er-t tr.sub td{font-weight:600}",
    ".er-t tr.tot td{font-weight:700;border-top:2px solid var(--border)}",
    ".er-t td.tv,.er-t th.tv{background:rgba(var(--phase-rgb),.08)}",
    ".er-t tr.off td{opacity:.45}",
    ".er-t tr.hit td{background:rgba(239,68,68,.10)}",
    ".er-t button.inc{font:600 11px/1 var(--font-mono);padding:4px 7px;border-radius:6px;border:1px solid var(--border);background:var(--solid);color:var(--text);cursor:pointer;min-width:28px}",
    ".er-t button.inc.is-on{background:rgb(var(--phase-rgb));border-color:rgb(var(--phase-rgb));color:#1a1405}",
    ".er-checks{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
    ".er-check{font-size:12.5px;padding:5px 10px;border-radius:8px;border:1px solid var(--border)}",
    ".er-check.ok{border-color:rgba(16,185,129,.5);background:rgba(16,185,129,.08)}",
    ".er-check.bad{border-color:var(--red);background:rgba(239,68,68,.08)}",
    ".er-check.warn{border-color:rgba(234,179,8,.7);background:rgba(234,179,8,.10)}",
    ".er-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:12px}",
    ".er-kpi{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2)}",
    ".er-kpi span{display:block;font:600 10.5px/1.3 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".er-kpi b{display:block;font:600 17px/1.3 var(--font-mono);margin-top:4px}",
    ".er-grid td{font-family:var(--font-mono);text-align:center;padding:6px 4px;border:1px solid var(--border)}",
    ".er-grid th{font:600 11px/1.3 var(--font-mono);padding:6px 6px;color:var(--muted);text-align:center;text-transform:none;letter-spacing:0}",
    ".er-grid td.base{outline:2px solid rgb(var(--phase-rgb));outline-offset:-2px;font-weight:700}",
    ".er-sub{font:600 13px/1.4 var(--font-text,inherit);margin:16px 0 4px}",
    ".er-ff{display:grid;grid-template-columns:minmax(110px,190px) 1fr;gap:10px 12px;align-items:center;margin-top:10px;font-size:12.5px}",
    ".er-ff .bar{position:relative;height:22px;background:var(--bg-2);border-radius:4px}",
    ".er-ff .bar i{position:absolute;top:3px;bottom:3px;border-radius:3px;background:rgba(var(--phase-rgb),.7)}",
    ".er-ff .bar i.mkt{background:rgba(99,102,241,.6)}",
    ".er-ff .bar em{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--red)}",
    ".er-ff .nums{font:500 10.5px/1 var(--font-mono);color:var(--muted);display:flex;justify-content:space-between;margin-top:3px}",
    ".er-ff .axis{position:relative;height:16px;font:500 10px/1 var(--font-mono);color:var(--muted)}",
    ".er-ff .axis span{position:absolute;transform:translateX(-50%)}",
    "@media (max-width:720px){.er-sl{grid-template-columns:1fr}.er-t{font-size:12px}.er-ff{grid-template-columns:1fr;gap:2px 0}.er-ff>div:nth-child(odd){margin-top:8px}}"
  ].join(""));

  function n1(x) { return (Math.round(x * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(x) { return x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function acct(v, dp) {
    if (Math.abs(v) < (dp === 2 ? 0.005 : 0.05)) return "–";
    var s = dp === 2 ? n2(Math.abs(v)) : n1(Math.abs(v));
    return v < 0 ? "(" + s + ")" : s;
  }
  function pct(v, dp) { return (v * 100).toFixed(dp === undefined ? 1 : dp) + "%"; }
  function usd(v) { return (v < 0 ? "−$" : "$") + n2(Math.abs(v)); }
  function chipRow(holder, items, cur, pick) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var on = it.value === cur;
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (on ? " is-on" : ""); b.textContent = it.label;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () { pick(it.value); });
      holder.appendChild(b);
    });
  }
  function scenD(name) {
    var s = DATA.scenarios.filter(function (x) { return x.name === name; })[0];
    return over(BASE, s ? s.d : {});
  }
  var SCEN = [{ label: "bear", value: "Bear" }, { label: "base", value: "Base" }, { label: "bull", value: "Bull" }];

  /* ======================================================================
     Lab 1: DCF Workbench
     ====================================================================== */
  // key, label, min, max, step, scale, unit
  var MSL = {
    "cost of capital": [["rf", "risk-free rate", 0, 8, 0.25, 100, "%"], ["erp", "equity risk premium", 3, 8, 0.25, 100, "%"], ["beta", "equity beta", 0.5, 2, 0.05, 1, ""],
      ["kd", "cost of debt, pre-tax", 2, 12, 0.25, 100, "%"], ["price", "share price for the weights, $", 8, 40, 1, 1, ""]],
    "terminal value": [["g", "growth after year 5", -2, 6, 0.25, 100, "%"], ["ronic", "return on new capital", 5, 40, 1, 100, "%"]]
  };
  var DBUGS = [
    { key: "tv6", label: "terminal value discounted 6 years", note: "The terminal value is the value at the end of year 5 of everything after it, so it is discounted for five years. The draft used six, because the formula's numerator is a year-6 cash flow. Value falls by about 8% (one year at the WACC, on three-quarters of EV). Only the economic-profit check catches it: nothing else looks odd." },
    { key: "sbc", label: "stock-based pay added back", note: "The draft started from cash from operations, which adds back stock-based compensation as non-cash. But the shares are real pay: adding it back and also using today's share count counts the cost nowhere. Value rises. The economic-profit check catches it because economic profit starts from NOPAT, which keeps the expense." },
    { key: "bridge", label: "cash subtracted in the bridge", note: "\"Subtract net debt\" was applied as subtract debt and subtract cash: equity is 2 × 120 = 240 too low. The bridge check catches it; DCF and economic profit still agree, because the error is after enterprise value." }
  ];

  function dcfLab() {
    var groups = Object.keys(MSL);
    var sliderHtml = groups.map(function (g) {
      return '<div class="er-sl" data-g="' + g + '"' + (g === groups[0] ? "" : " hidden") + ">" + MSL[g].map(function (s) {
        return MK.slider("dc-" + s[0], s[1], s[2], s[3], s[4], +(MARKET[s[0]] * s[5]).toFixed(4));
      }).join("") + "</div>";
    }).join("");
    var root = MK.mount("demo-dcf",
      `<p class="demo-desc">A DCF of Northbeam Ltd (fictional) built on ER2's forecast. Free cash flow to the firm for years 1–5, a terminal value for everything after, both discounted at the WACC, then the bridge from enterprise value to value per share. Switch the view to economic profit: the value must come out the same. The scenarios are ER2's.</p>
       <div class="er-row"><span class="lbl">forecast</span><span class="chips" id="dc-s"></span></div>
       <div class="er-row"><span class="lbl">inputs</span><span class="chips" id="dc-grp"></span></div>
       ${sliderHtml}
       <div class="er-row"><button type="button" class="chip" id="dc-mid">mid-year convention</button><button type="button" class="er-btn" id="dc-reset">Reset to the base case</button></div>
       <div class="er-row"><span class="lbl">show</span><span class="chips" id="dc-v"></span></div>
       <div class="er-scroll"><table class="er-t" id="dc-t"></table></div>
       <div class="er-scroll"><table class="er-t" id="dc-br"></table></div>
       <div class="er-kpis" id="dc-k"></div>
       <div class="er-checks" id="dc-ck"></div>
       <div class="er-row" style="margin-top:14px"><span class="lbl">plant a bug</span><span class="chips" id="dc-b"></span></div>
       <p class="er-msg" id="dc-msg" aria-live="polite"></p>
       <p class="er-sub">Value per share: WACC down, growth after year 5 across</p>
       <div class="er-scroll"><table class="er-t er-grid" id="dc-grid"></table></div>`);
    if (!root) return;
    var mk = clone(MARKET), scen = "Base", group = groups[0], view = "fcf", bugs = {};
    var binds = {};
    groups.forEach(function (g) {
      MSL[g].forEach(function (s) {
        var f = function (v) { return (s[5] === 100 ? (+v).toFixed(2) : (+v).toFixed(s[4] < 0.1 ? 2 : 0)) + s[6]; };
        binds[s[0]] = MK.bind(root, "dc-" + s[0], f, function (v) { mk[s[0]] = v / s[5]; draw(); });
        binds[s[0]].set(+(MARKET[s[0]] * s[5]).toFixed(4));
      });
    });
    var midBtn = root.querySelector("#dc-mid");
    MK.toggle(midBtn, false, function (on) { mk.mid_year = on; draw(); });
    root.querySelector("#dc-reset").addEventListener("click", function () {
      mk = clone(MARKET); scen = "Base"; bugs = {};
      groups.forEach(function (g) { MSL[g].forEach(function (s) { binds[s[0]].set(+(MARKET[s[0]] * s[5]).toFixed(4)); }); });
      if (midBtn.classList.contains("is-on")) midBtn.click();
      drawChips(); draw();
    });
    function drawChips() {
      chipRow(root.querySelector("#dc-s"), SCEN, scen, function (v) { scen = v; drawChips(); draw(); });
      chipRow(root.querySelector("#dc-grp"), groups.map(function (g) { return { label: g, value: g }; }), group, function (v) {
        group = v; root.querySelectorAll(".er-sl").forEach(function (el) { el.hidden = el.getAttribute("data-g") !== v; }); drawChips();
      });
      chipRow(root.querySelector("#dc-v"), [{ label: "free cash flow", value: "fcf" }, { label: "economic profit", value: "ep" }], view, function (v) { view = v; drawChips(); draw(); });
      var bh = root.querySelector("#dc-b"); bh.innerHTML = "";
      DBUGS.forEach(function (b) {
        var el = document.createElement("button"); el.type = "button"; el.className = "chip" + (bugs[b.key] ? " is-on" : ""); el.textContent = b.label;
        el.setAttribute("aria-pressed", bugs[b.key] ? "true" : "false");
        el.addEventListener("click", function () { bugs[b.key] = !bugs[b.key]; drawChips(); draw(); });
        bh.appendChild(el);
      });
    }
    function draw() {
      var d = scenD(scen);
      var w0 = wacc(d, mk, 200, 100).w;
      if (mk.g >= w0 - 1e-9) {
        root.querySelector("#dc-t").innerHTML = "<tbody><tr><td style=\"white-space:normal\">Growth after year 5 (" + pct(mk.g, 2) + ") is at or above the WACC (" + pct(w0, 2) + "): the terminal-value formula has no meaning. A company cannot grow faster than its cost of capital for ever.</td></tr></tbody>";
        root.querySelector("#dc-br").innerHTML = ""; root.querySelector("#dc-k").innerHTML = ""; root.querySelector("#dc-grid").innerHTML = "";
        root.querySelector("#dc-ck").innerHTML = '<span class="er-check bad">✗ Terminal growth below the WACC</span>';
        root.querySelector("#dc-msg").textContent = "Lower the growth after year 5, or raise the WACC.";
        return;
      }
      var v = value(d, mk, bugs), R = v.rows, adj = mk.mid_year ? Math.pow(1 + v.w, 0.5) : 1;
      var head = "<thead><tr><th>$m</th>" + R.map(function (r) { return "<th>Year " + r.year + "</th>"; }).join("") + '<th class="tv">After yr 5</th></tr></thead>';
      var rows;
      if (view === "fcf") {
        var f6 = v.n6 * (1 - mk.g / mk.ronic);
        rows = [
          ["Revenue", R.map(function (r) { return n1(r.rev); }), ""],
          ["Operating profit (EBIT)", R.map(function (r) { return n1(r.ebit); }), ""],
          ["NOPAT = EBIT × (1 − tax)", R.map(function (r) { return n1(r.nopat); }), n1(v.n6) + " (yr 6)"],
          ["Invested capital, closing", R.map(function (r) { return n1(r.ic); }), ""],
          ["− Reinvestment (Δ invested capital)", R.map(function (r) { return acct(-r.reinv); }), acct(-(v.n6 - f6))],
          ["Free cash flow to the firm", R.map(function (r) { return n1(r.fcff); }), n1(f6) + " (yr 6)", "sub"],
          ["Discount factor at " + pct(v.w, 2), R.map(function (r) { return r.df.toFixed(4); }), (bugs.tv6 ? Math.pow(1 + v.w, -6) : R[4].df).toFixed(4)],
          ["Present value" + (mk.mid_year ? " (× " + adj.toFixed(4) + " mid-year)" : ""), R.map(function (r) { return n1(r.pv); }), n1(v.pvTv), "sub"]
        ];
        head = head.replace("After yr 5", "Terminal");
        rows.splice(7, 0, ["Terminal value at end of year 5", R.map(function () { return ""; }), n1(v.tv)]);
      } else {
        rows = [
          ["Invested capital, opening", R.map(function (r) { return n1(r.icOpen); }), n1(v.ic5)],
          ["NOPAT", R.map(function (r) { return n1(r.nopat); }), n1(v.n6) + " (yr 6)"],
          ["ROIC on opening capital", R.map(function (r) { return pct(r.roic); }), pct(v.n6 / v.ic5)],
          ["− Capital charge (WACC × capital)", R.map(function (r) { return acct(-v.w * r.icOpen); }), acct(-v.w * v.ic5)],
          ["Economic profit", R.map(function (r) { return n1(r.ep); }), n1(v.n6 - v.w * v.ic5) + " (yr 6)", "sub"],
          ["Present value" + (mk.mid_year ? " (mid-year)" : ""), R.map(function (r) { return n1(r.ep * r.df * adj); }), "", "sub"]
        ];
      }
      root.querySelector("#dc-t").innerHTML = head + "<tbody>" + rows.map(function (rw) {
        return '<tr class="' + (rw[3] || "") + '"><td>' + rw[0] + "</td>" + rw[1].map(function (c) { return "<td>" + c + "</td>"; }).join("") + '<td class="tv">' + rw[2] + "</td></tr>";
      }).join("") + "</tbody>";
      var ic0 = 440, pvEp = 0; R.forEach(function (r) { pvEp += r.ep * r.df * adj; });
      var br = view === "fcf" ? [
        ["PV of free cash flow, years 1–5", n1(v.pvF)], ["PV of terminal value", n1(v.pvTv)], ["Enterprise value", n1(v.ev), "tot"]
      ] : [
        ["Invested capital today" + (mk.mid_year ? " (× mid-year)" : ""), n1(ic0 * adj)], ["PV of economic profit, years 1–5", n1(pvEp)], ["PV of economic profit after year 5", n1(v.evEp - ic0 * adj - pvEp)], ["Enterprise value", n1(v.evEp), "tot"]
      ];
      var eq = view === "fcf" ? v.equity : (bugs.bridge ? v.evEp - v.debt - v.cash : v.evEp - v.debt + v.cash);
      br = br.concat([["− Debt", acct(-v.debt)], [(bugs.bridge ? "− Cash (the bug)" : "+ Cash"), bugs.bridge ? acct(-v.cash) : n1(v.cash), bugs.bridge ? "hit" : ""],
        ["Equity value", n1(eq), "tot"], ["Value per share (100m shares)", usd(eq / 100), "sub"], ["Assumed share price", usd(mk.price)]]);
      root.querySelector("#dc-br").innerHTML = "<tbody>" + br.map(function (b) { return '<tr class="' + (b[2] || "") + '"><td>' + b[0] + "</td><td>" + b[1] + "</td></tr>"; }).join("") + "</tbody>";
      var k = [["WACC", pct(v.w, 2)], ["Cost of equity", pct(v.ke, 2)], ["Enterprise value", n1(v.ev)], ["Value per share", usd(v.perShare)],
        ["Terminal value, % of EV", pct(v.tvShare, 0)], ["Implied exit EV/EBITDA", v.exitEbitda.toFixed(1) + "×"]];
      root.querySelector("#dc-k").innerHTML = k.map(function (x) { return '<div class="er-kpi"><span>' + x[0] + "</span><b>" + x[1] + "</b></div>"; }).join("");
      var ch = checks(d, mk, v);
      root.querySelector("#dc-ck").innerHTML = ch.map(function (c) {
        var cls = c.ok ? "ok" : (c.warn ? "warn" : "bad");
        return '<span class="er-check ' + cls + '">' + (c.ok ? "✓ " : (c.warn ? "! " : "✗ ")) + c.label + (!c.ok && c.info ? " (" + c.info + ")" : "") + "</span>";
      }).join("");
      var on = DBUGS.filter(function (b) { return bugs[b.key]; });
      var msg;
      if (on.length) msg = on.map(function (b) { return b.note; }).join(" ");
      else {
        msg = "Value per share " + usd(v.perShare) + " against an assumed price of " + usd(mk.price) + ". " + pct(v.tvShare, 0) + " of the value is in the terminal value, which is normal for a business that keeps growing; it is why the assumptions after year 5 deserve as much thought as the five forecast years. ";
        msg += mk.ronic > v.w ? "New capital after year 5 earns " + pct(mk.ronic, 0) + " against a WACC of " + pct(v.w, 1) + ", so growth adds value." : (mk.ronic < v.w ? "New capital after year 5 earns less than the WACC, so growth destroys value: try raising the growth after year 5." : "New capital earns exactly the WACC: growth after year 5 adds nothing.");
      }
      root.querySelector("#dc-msg").textContent = msg;
      // grid: WACC x terminal growth
      var ws = [-0.02, -0.01, 0, 0.01, 0.02].map(function (x) { return Math.round((v.w + x) * 10000) / 10000; });
      var gs = [-0.01, -0.005, 0, 0.005, 0.01].map(function (x) { return mk.g + x; });
      root.querySelector("#dc-grid").innerHTML = "<thead><tr><th>WACC \\ g</th>" + gs.map(function (g) { return "<th>" + pct(g, 1) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ws.map(function (w, i) {
          return "<tr><th>" + pct(w, 1) + "</th>" + gs.map(function (g, j) {
            if (g >= w) return "<td>n/a</td>";
            var x = value(d, over(mk, { w_fixed: w, g: g })).perShare;
            return '<td class="' + (i === 2 && j === 2 ? "base" : "") + '">' + usd(x) + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody>";
    }
    drawChips(); draw();
  }

  /* ======================================================================
     Lab 2: Multiples
     ====================================================================== */
  var MULTS = [
    { value: "ev_sales", label: "EV / sales", metric: "rev", ev: true },
    { value: "ev_ebitda", label: "EV / EBITDA", metric: "ebitda", ev: true },
    { value: "ev_ebit", label: "EV / EBIT", metric: "ebit", ev: true },
    { value: "pe", label: "P / E", metric: "ni", ev: false }
  ];
  function multLab() {
    var root = MK.mount("demo-mult",
      `<p class="demo-desc">Six listed peers for Northbeam (all fictional, like Northbeam). Pick a multiple, trailing (last year) or forward (next year), and the statistic; switch peers in and out. The lab applies the peer multiple to Northbeam's own figure and walks to a value per share. Below, the justified multiple: what a DCF says the multiple should be.</p>
       <div class="er-row"><span class="lbl">multiple</span><span class="chips" id="mu-m"></span></div>
       <div class="er-row"><span class="lbl">basis</span><span class="chips" id="mu-b"></span></div>
       <div class="er-row"><span class="lbl">statistic</span><span class="chips" id="mu-s"></span></div>
       <div class="er-scroll"><table class="er-t" id="mu-t"></table></div>
       <div class="er-scroll"><table class="er-t" id="mu-r"></table></div>
       <p class="er-msg" id="mu-msg" aria-live="polite"></p>
       <p class="er-sub">Justified multiple (a steady-state DCF in one line)</p>
       <div class="er-sl">${MK.slider("mu-g", "long-run growth", 0, 6, 0.25, 3)}${MK.slider("mu-ro", "return on new capital", 5, 40, 1, 15)}${MK.slider("mu-w", "WACC", 6, 12, 0.25, 9)}</div>
       <div class="er-kpis" id="mu-k"></div>
       <p class="er-msg" id="mu-jm"></p>`);
    if (!root) return;
    var mult = "ev_ebit", basis = "f", stat = "median", inc = DATA.peers.map(function () { return true; });
    var J = { g: 0.03, ro: 0.15, w: 0.09 };
    MK.bind(root, "mu-g", function (v) { return (+v).toFixed(2) + "%"; }, function (v) { J.g = v / 100; drawJ(); }).set(3);
    MK.bind(root, "mu-ro", function (v) { return v + "%"; }, function (v) { J.ro = v / 100; drawJ(); }).set(15);
    MK.bind(root, "mu-w", function (v) { return (+v).toFixed(2) + "%"; }, function (v) { J.w = v / 100; drawJ(); }).set(9);
    function drawChips() {
      chipRow(root.querySelector("#mu-m"), MULTS, mult, function (v) { mult = v; drawChips(); draw(); });
      chipRow(root.querySelector("#mu-b"), [{ label: "trailing", value: "t" }, { label: "forward", value: "f" }], basis, function (v) { basis = v; drawChips(); draw(); });
      chipRow(root.querySelector("#mu-s"), [{ label: "median", value: "median" }, { label: "mean", value: "mean" }], stat, function (v) { stat = v; drawChips(); draw(); });
    }
    function draw() {
      var M = MULTS.filter(function (m) { return m.value === mult; })[0], key = M.value + "_" + basis, mkey = M.metric + "_" + basis;
      var xs = [];
      var rows = DATA.peers.map(function (p, i) {
        var pm = peerMultiples(p), x = pm[key];
        if (inc[i]) xs.push(x);
        return '<tr class="' + (inc[i] ? "" : "off") + '"><td><button type="button" class="inc' + (inc[i] ? " is-on" : "") + '" data-i="' + i + '" aria-pressed="' + inc[i] + '" aria-label="include ' + p.name + '">' + (inc[i] ? "✓" : "–") + "</button> " + p.name + (p.note ? " *" : "") + "</td><td>" + usd(p.price) + "</td><td>" + n1(pm.mc) + "</td><td>" + acct(p.nd) + "</td><td>" + n1(pm.ev) + "</td><td>" + n1(p[mkey]) + "</td><td><b>" + x.toFixed(2) + "×</b></td><td>" + pct(p.g, 0) + "</td><td>" + pct(p.roic, 0) + "</td></tr>";
      });
      root.querySelector("#mu-t").innerHTML = "<thead><tr><th>Peer</th><th>Price</th><th>Mkt cap</th><th>Net debt</th><th>EV</th><th>" + M.metric.toUpperCase().replace("REV", "Sales").replace("NI", "Net inc.") + (basis === "f" ? " (fwd)" : " (ttm)") + "</th><th>" + M.label + "</th><th>Growth</th><th>ROIC</th></tr></thead><tbody>" + rows.join("") + "</tbody>";
      root.querySelectorAll("#mu-t button.inc").forEach(function (b) {
        b.addEventListener("click", function () {
          var i = +b.getAttribute("data-i"), n = inc.filter(Boolean).length;
          if (inc[i] && n <= 2) return;   // keep at least two peers
          inc[i] = !inc[i]; draw();
        });
      });
      var nb = nbMetrics(BASE), metric = nb[mkey];
      var mean = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length, med = median(xs);
      var m = stat === "median" ? med : mean, q1 = quantile(xs, 0.25), q3 = quantile(xs, 0.75);
      function toShare(mm) { return M.ev ? (mm * metric - NB.nd) / NB.shares : mm * metric / NB.shares; }
      var r = [["Northbeam " + (M.metric === "rev" ? "sales" : M.metric === "ni" ? "net income" : M.metric.toUpperCase()) + (basis === "f" ? ", year 1 (base forecast)" : ", last year"), n1(metric)],
        ["× peer " + stat + " " + M.label + " (" + xs.length + " peers)", m.toFixed(2) + "×"],
        [M.ev ? "= Implied enterprise value" : "= Implied equity value", n1(m * metric), "sub"]];
      if (M.ev) r = r.concat([["− Net debt", acct(-NB.nd)], ["= Implied equity value", n1(m * metric - NB.nd), "sub"]]);
      r = r.concat([["Value per share (100m shares)", usd(toShare(m)), "tot"], ["Range from the peers' interquartile multiples (" + q1.toFixed(2) + "× to " + q3.toFixed(2) + "×)", usd(toShare(q1)) + " – " + usd(toShare(q3))],
        ["Northbeam's own multiple at $18", (M.ev ? (1800 + NB.nd) / metric : 1800 / metric).toFixed(2) + "×"]]);
      root.querySelector("#mu-r").innerHTML = "<tbody>" + r.map(function (x) { return '<tr class="' + (x[2] || "") + '"><td>' + x[0] + "</td><td>" + x[1] + "</td></tr>"; }).join("") + "</tbody>";
      var notes = [];
      if (inc[4]) notes.push("Elster Systems grows twice as fast as the rest and earns 30% on capital: its multiple is high for reasons Northbeam does not share. Watch the mean move when you switch it off; the median barely does.");
      if (inc[5] && mult === "pe" && basis === "t") notes.push("Fenwick's trailing P/E of " + peerMultiples(DATA.peers[5]).pe_t.toFixed(2) + "× is flattered by a one-off gain of 60 on selling a division; on clean earnings it would be about 14.4×. Use forward or cleaned earnings.");
      if (mult === "ev_sales") notes.push("EV/sales ignores margins: Northbeam's EBIT margin (16%) is above most peers', so sales multiples understate it. Use sales multiples only when earnings are negative or not comparable.");
      if (!notes.length) notes.push("Median " + med.toFixed(2) + "×, mean " + mean.toFixed(2) + "×. The median resists outliers. A multiple is only as good as the peer set: same business, similar growth and returns, and clean, comparable earnings.");
      root.querySelector("#mu-msg").textContent = notes.join(" ");
    }
    function drawJ() {
      var k = root.querySelector("#mu-k"), jm = root.querySelector("#mu-jm");
      if (J.g >= J.w) { k.innerHTML = ""; jm.textContent = "Growth must be below the WACC for a steady state to exist."; return; }
      var evN = (1 - J.g / J.ro) / (J.w - J.g), evE = 0.75 * evN;
      k.innerHTML = [["EV / NOPAT (fwd)", evN.toFixed(2) + "×"], ["EV / EBIT (fwd, 25% tax)", evE.toFixed(2) + "×"], ["Reinvestment rate g/RONIC", pct(J.g / J.ro, 0)]].map(function (x) { return '<div class="er-kpi"><span>' + x[0] + "</span><b>" + x[1] + "</b></div>"; }).join("");
      jm.textContent = "EV/NOPAT = (1 − g/RONIC) / (WACC − g). " + (J.ro > J.w ? "Returns above the WACC: more growth means a higher multiple." : J.ro < J.w ? "Returns below the WACC: more growth means a LOWER multiple, because growth costs more than it earns." : "Returns equal to the WACC: the multiple is 1/WACC whatever the growth.") + " Compare with the peers' forward EV/EBIT above: Elster's high multiple is what high growth with high returns looks like.";
    }
    drawChips(); draw(); drawJ();
  }

  /* ======================================================================
     Lab 3: Reverse DCF and the football field
     ====================================================================== */
  function revLab() {
    var root = MK.mount("demo-rev",
      `<p class="demo-desc">Turn the DCF around: start from a share price and solve for the one assumption that makes the DCF equal to it, everything else at the base case. Then compare every method on one chart, the "football field", with the price as a line.</p>
       <div class="er-sl">${MK.slider("rv-p", "share price, $", 8, 40, 0.5, 18)}</div>
       <div class="er-row"><span class="lbl">solve for</span><span class="chips" id="rv-w"></span></div>
       <div class="er-kpis" id="rv-k"></div>
       <p class="er-msg" id="rv-msg" aria-live="polite"></p>
       <p class="er-sub">Football field: value per share by method (red line = price)</p>
       <div class="er-ff" id="rv-ff"></div>`);
    if (!root) return;
    var price = 18, what = "g1";
    MK.bind(root, "rv-p", function (v) { return "$" + (+v).toFixed(2); }, function (v) { price = +v; draw(); }).set(18);
    var BASEV = { g1: BASE.g1, gross_margin: BASE.gross_margin, g: MARKET.g };
    function fmt(w, x) { return pct(x, 2); }
    // the ranges do not depend on the price slider: compute once
    var bw = value(BASE, MARKET).w;
    function vs(d, m) { return value(d, m).perShare; }
    var pm = DATA.peers.map(peerMultiples), nb = nbMetrics(BASE);
    function iqr(key) { var xs = pm.map(function (p) { return p[key]; }); return [quantile(xs, 0.25), quantile(xs, 0.75)]; }
    var eb = iqr("ev_ebitda_f"), ei = iqr("ev_ebit_f"), pe = iqr("pe_f");
    var RANGES = [
      { label: "DCF, WACC ±1 point", lo: vs(BASE, over(MARKET, { w_fixed: bw + 0.01 })), hi: vs(BASE, over(MARKET, { w_fixed: bw - 0.01 })) },
      { label: "DCF, growth after yr 5 2–4%", lo: vs(BASE, over(MARKET, { g: 0.02 })), hi: vs(BASE, over(MARKET, { g: 0.04 })) },
      { label: "DCF, bear to bull (ER2)", lo: vs(scenD("Bear"), MARKET), hi: vs(scenD("Bull"), MARKET) },
      { label: "Peers' EV/EBITDA, fwd (IQR)", lo: (eb[0] * nb.ebitda_f - NB.nd) / 100, hi: (eb[1] * nb.ebitda_f - NB.nd) / 100, mkt: true },
      { label: "Peers' EV/EBIT, fwd (IQR)", lo: (ei[0] * nb.ebit_f - NB.nd) / 100, hi: (ei[1] * nb.ebit_f - NB.nd) / 100, mkt: true },
      { label: "Peers' P/E, fwd (IQR)", lo: pe[0] * nb.ni_f / 100, hi: pe[1] * nb.ni_f / 100, mkt: true }
    ];
    function drawChips() {
      chipRow(root.querySelector("#rv-w"), Object.keys(SOLVE).map(function (k) { return { label: SOLVE[k].label, value: k }; }), what, function (v) { what = v; drawChips(); draw(); });
    }
    function draw() {
      var s = solve(what, BASE, MARKET, price), k = root.querySelector("#rv-k"), msg = "";
      var base = BASEV[what];
      if (s.ok) {
        k.innerHTML = [["Implied " + SOLVE[what].label, fmt(what, s.x)], ["Base case", fmt(what, base)], ["Difference", (s.x - base >= 0 ? "+" : "−") + (Math.abs(s.x - base) * 100).toFixed(2) + " pts"]]
          .map(function (x) { return '<div class="er-kpi"><span>' + x[0] + "</span><b>" + x[1] + "</b></div>"; }).join("");
        if (what === "g1") msg = "At " + usd(price) + " the market is paying for year-1 growth of " + pct(s.x, 1) + " (fading to 4% by year 5), against 9% in the base case. " + (s.x > 0.15 ? "Growth that high, sustained into the fade, is well above the base rates of ER2.2 for a company this size: the price needs a reason." : s.x < 0.02 ? "That is little or no growth: the price assumes the business stalls." : "That is within the range of the company's history: the price asks nothing extraordinary.");
        else if (what === "gross_margin") msg = "At " + usd(price) + " the price implies a gross margin of " + pct(s.x, 1) + " in every year, against 40% now. Each point of gross margin is worth about $" + ((value(over(BASE, { gross_margin: 0.41 }), MARKET).perShare - value(BASE, MARKET).perShare)).toFixed(2) + " a share.";
        else msg = "At " + usd(price) + " the price implies growth after year 5 of " + pct(s.x, 2) + " a year for ever, with new capital earning 15%. " + (s.x > 0.04 ? "Above the long-run growth of the economy: no company can do that for ever." : "");
      } else {
        k.innerHTML = "";
        msg = "No value of " + SOLVE[what].label + " in the range tried (" + fmt(what, s.lo) + " to " + fmt(what, s.hi) + ") gives " + usd(price) + ": the price is " + (s.below ? "below" : "above") + " what that one assumption can explain. Solve for a different one.";
      }
      root.querySelector("#rv-msg").textContent = msg;
      var all = []; RANGES.forEach(function (r) { all.push(r.lo, r.hi); }); all.push(price);
      var lo = Math.floor(Math.min.apply(null, all) - 1), hi = Math.ceil(Math.max.apply(null, all) + 1);
      function x(v) { return (100 * (v - lo) / (hi - lo)).toFixed(2) + "%"; }
      var html = RANGES.map(function (r) {
        return "<div>" + r.label + "</div><div><div class=\"bar\"><i class=\"" + (r.mkt ? "mkt" : "") + "\" style=\"left:" + x(r.lo) + ";width:calc(" + x(r.hi) + " - " + x(r.lo) + ")\"></i><em style=\"left:" + x(price) + "\"></em></div><div class=\"nums\"><span>" + usd(r.lo) + "</span><span>" + usd(r.hi) + "</span></div></div>";
      }).join("");
      var ticks = []; for (var t = Math.ceil(lo / 5) * 5; t <= hi; t += 5) ticks.push(t);
      html += "<div></div><div class=\"axis\">" + ticks.map(function (t) { return "<span style=\"left:" + x(t) + "\">$" + t + "</span>"; }).join("") + "</div>";
      root.querySelector("#rv-ff").innerHTML = html;
    }
    drawChips(); draw();
  }

  OG.onReady(function () { dcfLab(); multLab(); revLab(); });
})();
