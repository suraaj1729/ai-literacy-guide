/* ==========================================================================
   Equity Research · Chapter 2 · The Forecast Model — demos
   One engine, three labs. The engine is a five-year three-statement model of
   Northbeam Ltd (the fictional company of ER1's Statement Linker). It is a
   line-for-line port of model.py shown in the chapter, and was checked against
   it on random driver sets. Planted bugs (the kind found in drafted models)
   can be switched on to see which checks catch them.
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
 "sens": [
  {
   "key": "growth",
   "label": "revenue growth",
   "step": 0.02,
   "scale": 100,
   "unit": "pp",
   "su": "pp",
   "dp": 0
  },
  {
   "key": "gross_margin",
   "label": "gross margin",
   "step": 0.01,
   "scale": 100,
   "unit": "%",
   "su": "pp",
   "dp": 0
  },
  {
   "key": "sga",
   "label": "SG&A",
   "step": 0.01,
   "scale": 100,
   "unit": "%",
   "su": "pp",
   "dp": 0
  },
  {
   "key": "capex",
   "label": "capex",
   "step": 0.01,
   "scale": 100,
   "unit": "%",
   "su": "pp",
   "dp": 0
  },
  {
   "key": "dso",
   "label": "receivable days",
   "step": 10,
   "scale": 1,
   "unit": " d",
   "su": " days",
   "dp": 0
  },
  {
   "key": "dio",
   "label": "inventory days",
   "step": 10,
   "scale": 1,
   "unit": " d",
   "su": " days",
   "dp": 0
  },
  {
   "key": "tax",
   "label": "tax rate",
   "step": 0.05,
   "scale": 100,
   "unit": "%",
   "su": "pp",
   "dp": 0
  },
  {
   "key": "r_debt",
   "label": "interest rate",
   "step": 0.02,
   "scale": 100,
   "unit": "%",
   "su": "pp",
   "dp": 0
  },
  {
   "key": "buyback",
   "label": "buybacks",
   "step": 20,
   "scale": 1,
   "unit": "",
   "su": " $m",
   "dp": 0
  }
 ]
};

  /* ---------- Engine (pure) ---------- */
  var OPEN = { rev: 1000, cash: 120, ar: 80, inv: 60, ppe: 300, gw: 90, ap: 50, defrev: 40, term: 200, revolver: 0, cap: 150, treasury: 0, re: 210, shares: 100 };
  var Y0 = { rev: 1000, cogs: 600, gp: 400, sga: 200, sbc: 10, da: 30, ebit: 160, intexp: 12, intinc: 3, pbt: 151, tax: 37.75, ni: 113.25 };
  var BASE = { g1: 0.09, g5: 0.04, gross_margin: 0.40, sga: 0.20, sbc: 0.01, dep_rate: 0.10, capex: 0.05, dso: 30, dio: 36, dpo: 30, def_rev: 0.04, tax: 0.25, r_debt: 0.06, r_rev: 0.07, r_cash: 0.03, repay: 20, min_cash: 50, payout: 0.30, buyback: 20, price: 18, average_interest: true };
  var HARD_Y3 = 1250;   // the hard-coded year-3 revenue of the "hard" bug

  function clone(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
  function withD(over) { var d = clone(BASE); for (var k in over) d[k] = over[k]; return d; }
  function growth(d, t, years) { return d.g1 + (d.g5 - d.g1) * (t - 1) / (years - 1); }

  // One forecast year. bugs: { da, wc, sbc, iter, hard } (booleans). opts.trace collects iterations.
  function year(o, d, g, bugs, t, opts) {
    bugs = bugs || {}; opts = opts || {};
    var rev = o.rev * (1 + g);
    if (bugs.hard && t === 3) rev = HARD_Y3;
    var cogs = rev * (1 - d.gross_margin);
    var sga = rev * d.sga, sbc = rev * d.sbc;
    var da = o.ppe * d.dep_rate;
    var ebit = rev - cogs - sga - sbc - da;
    var capex = rev * d.capex;
    var ar = rev * d.dso / 365, inv = cogs * d.dio / 365;
    var ap = cogs * d.dpo / 365, defrev = rev * d.def_rev;
    var repay = Math.min(d.repay, o.term);
    var term = o.term - repay;
    var k = d.average_interest ? 0.5 : 0;
    var revolver = opts.guess ? opts.guess.revolver : o.revolver, cash = opts.guess ? opts.guess.cash : o.cash;   // first guess
    var interest, income, pbt, ni, div, cfo, pre, it = 0, trace = [];
    var maxIt = bugs.iter ? 1 : (opts.maxIt || 100);
    var kk = bugs.iter ? 0 : k;   // the bug: one pass, interest on opening balances
    for (it = 1; it <= maxIt; it++) {
      interest = d.r_debt * ((1 - kk) * o.term + kk * term) + d.r_rev * ((1 - kk) * o.revolver + kk * revolver);
      income = d.r_cash * ((1 - kk) * o.cash + kk * cash);
      pbt = ebit - interest + income;
      ni = pbt * (1 - d.tax);
      div = Math.max(ni, 0) * d.payout;
      var dAR = ar - o.ar, dInv = inv - o.inv;
      cfo = ni + (bugs.da ? 0 : da) + sbc + (bugs.wc ? (dAR + dInv) : -(dAR + dInv)) + (ap - o.ap) + (defrev - o.defrev);
      pre = o.cash + cfo - capex - repay - div - d.buyback;
      var newRev = Math.max(0, o.revolver + d.min_cash - pre);
      var newCash = pre + newRev - o.revolver;
      var change = Math.abs(newRev - revolver) + Math.abs(newCash - cash);
      if (opts.trace) trace.push({ it: it, revIn: revolver, cashIn: cash, interest: interest, income: income, ni: ni, revOut: newRev, cashOut: newCash, change: change });
      revolver = newRev; cash = newCash;
      if (change < 1e-9) break;
    }
    var shares = o.shares + (sbc - d.buyback) / d.price;
    var c = { rev: rev, cash: cash, ar: ar, inv: inv, ppe: o.ppe + capex - da, gw: o.gw, ap: ap, defrev: defrev, term: term, revolver: revolver,
      cap: o.cap + (bugs.sbc ? 0 : sbc), treasury: o.treasury - d.buyback, re: o.re + ni - div, shares: shares };
    var L = {
      rev: rev, cogs: cogs, gp: rev - cogs, sga: sga, sbc: sbc, da: da, ebit: ebit, intexp: interest, intinc: income, pbt: pbt, tax: pbt * d.tax, ni: ni,
      shares: shares, eps: ni / ((o.shares + shares) / 2),
      cf_ni: ni, cf_da: bugs.da ? 0 : da, cf_sbc: sbc, cf_ar: bugs.wc ? (ar - o.ar) : -(ar - o.ar), cf_inv: bugs.wc ? (inv - o.inv) : -(inv - o.inv), cf_ap: ap - o.ap, cf_def: defrev - o.defrev, cfo: cfo,
      capex: -capex, cfi: -capex, repay: -repay, revdraw: revolver - o.revolver, div: -div, buyback: -d.buyback,
      cff: -repay + (revolver - o.revolver) - div - d.buyback, net: cfo - capex - repay + (revolver - o.revolver) - div - d.buyback,
      fcf: cfo - capex, net_debt: term + revolver - cash, iterations: it > maxIt ? maxIt : it, trace: trace
    };
    return { c: c, L: L };
  }

  function sums(b) {
    var ta = b.cash + b.ar + b.inv + b.ppe + b.gw, tl = b.ap + b.defrev + b.term + b.revolver, te = b.cap + b.treasury + b.re;
    return { ta: ta, tl: tl, te: te, tle: tl + te };
  }

  // Five checks a reviewer runs on every model; each returns the worst absolute error over the years.
  function checks(d, ys) {
    var o = OPEN, res = { balance: 0, re: 0, ppe: 0, interest: 0, drivers: 0, cash: 0 };
    ys.forEach(function (y, i) {
      var c = y.c, L = y.L, t = i + 1, s = sums(c);
      res.balance = Math.max(res.balance, Math.abs(s.ta - s.tle));
      res.re = Math.max(res.re, Math.abs(c.re - (o.re + L.ni + L.div)));
      res.ppe = Math.max(res.ppe, Math.abs(c.ppe - (o.ppe - L.capex - L.da)));
      var k = d.average_interest ? 0.5 : 0;
      var want = d.r_debt * ((1 - k) * o.term + k * c.term) + d.r_rev * ((1 - k) * o.revolver + k * c.revolver) - d.r_cash * ((1 - k) * o.cash + k * c.cash);
      res.interest = Math.max(res.interest, Math.abs((L.intexp - L.intinc) - want));
      res.drivers = Math.max(res.drivers, Math.abs(c.rev - o.rev * (1 + growth(d, t, ys.length))));
      var bad = c.cash < d.min_cash - 1e-6 || (c.revolver > 1e-6 && c.cash > d.min_cash + 1e-6) ? 1 : 0;
      res.cash = Math.max(res.cash, bad);
      o = c;
    });
    return res;
  }

  function forecast(d, bugs, years) {
    years = years || 5;
    var o = OPEN, ys = [];
    for (var t = 1; t <= years; t++) { var y = year(o, d, growth(d, t, years), bugs, t); ys.push(y); o = y.c; }
    return { years: ys, checks: checks(d, ys) };
  }

  // Headline outputs used by the scenario lab
  function outputs(d) {
    var f = forecast(d), ys = f.years, last = ys[ys.length - 1];
    var cumFcf = 0; ys.forEach(function (y) { cumFcf += y.L.fcf; });
    return { eps5: last.L.eps, rev5: last.L.rev, margin5: last.L.ebit / last.L.rev, fcf: cumFcf, netdebt5: last.L.net_debt, maxRev: Math.max.apply(null, ys.map(function (y) { return y.c.revolver; })) };
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { DATA: DATA, OPEN: OPEN, BASE: BASE, Y0: Y0, year: year, forecast: forecast, checks: checks, outputs: outputs, withD: withD, sums: sums, growth: growth }; return; }

  /* ======================================================================
     Shared styles and helpers
     ====================================================================== */
  MK.css([
    ".er-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 8px}",
    ".er-row .lbl{font-size:12px;color:var(--muted);min-width:7.5em;font-family:var(--font-mono);letter-spacing:.04em;text-transform:uppercase}",
    ".er-msg{font-size:13.5px;color:var(--text-2);margin:12px 0 0;line-height:1.6}",
    ".er-btns{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}",
    ".er-btn{font:600 13px/1 var(--font-text,inherit);padding:9px 14px;border-radius:999px;border:1px solid var(--border);background:var(--solid);color:var(--text);cursor:pointer;min-height:36px}",
    ".er-btn.pri{background:rgb(var(--phase-rgb));border-color:rgb(var(--phase-rgb));color:#1a1405}",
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
    ".er-t td.hist,.er-t th.hist{color:var(--muted)}",
    ".er-t tr.hit td{background:rgba(239,68,68,.10)}",
    ".er-t td.z{color:var(--muted);opacity:.6}",
    ".er-checks{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
    ".er-check{font-size:12.5px;padding:5px 10px;border-radius:8px;border:1px solid var(--border)}",
    ".er-check.ok{border-color:rgba(16,185,129,.5);background:rgba(16,185,129,.08)}",
    ".er-check.bad{border-color:var(--red);background:rgba(239,68,68,.08)}",
    ".er-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:12px}",
    ".er-kpi{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2)}",
    ".er-kpi span{display:block;font:600 10.5px/1.3 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".er-kpi b{display:block;font:600 17px/1.3 var(--font-mono);margin-top:4px}",
    ".er-grid td{font-family:var(--font-mono);text-align:center;padding:6px 4px;border:1px solid var(--border)}",
    ".er-grid th{font:600 11px/1.3 var(--font-mono);padding:6px 6px;color:var(--muted);text-align:center;text-transform:none;letter-spacing:0}",
    ".er-grid td.base{outline:2px solid rgb(var(--phase-rgb));outline-offset:-2px;font-weight:700}",
    ".er-torn{display:grid;grid-template-columns:minmax(96px,150px) 1fr;gap:6px 10px;align-items:center;margin-top:10px;font-size:12.5px}",
    ".er-torn .bar{position:relative;height:20px;background:var(--bg-2);border-radius:4px}",
    ".er-torn .bar i{position:absolute;top:0;bottom:0;border-radius:3px}",
    ".er-torn .bar i.lo{background:rgba(239,68,68,.55)}",
    ".er-torn .bar i.hi{background:rgba(16,185,129,.6)}",
    ".er-torn .bar em{position:absolute;top:0;bottom:0;width:2px;background:var(--text);opacity:.5}",
    ".er-torn .nums{font:500 10.5px/1 var(--font-mono);color:var(--muted);display:flex;justify-content:space-between;margin-top:2px}",
    ".er-conv{display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:10px;padding:6px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".er-conv div{flex:1;background:rgba(var(--phase-rgb),.75);border-radius:3px 3px 0 0;position:relative;min-height:2px}",
    ".er-conv div span{position:absolute;bottom:-18px;left:0;right:0;text-align:center;font:500 10px/1 var(--font-mono);color:var(--muted)}",
    "@media (max-width:720px){.er-sl{grid-template-columns:1fr}.er-t{font-size:12px}}"
  ].join(""));

  function n1(x) { return (Math.round(x * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(x) { return x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function acct(v, dp) {   // accounting style: negatives in parentheses, zero as a dash
    if (Math.abs(v) < (dp === 2 ? 0.005 : 0.05)) return "–";
    var s = dp === 2 ? n2(Math.abs(v)) : n1(Math.abs(v));
    return v < 0 ? "(" + s + ")" : s;
  }
  function pct(v, dp) { return (v * 100).toFixed(dp === undefined ? 1 : dp) + "%"; }
  function chipRow(holder, items, cur, pick) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var on = Array.isArray(cur) ? cur.indexOf(it.value) >= 0 : it.value === cur;
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (on ? " is-on" : ""); b.textContent = it.label;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () { pick(it.value); });
      holder.appendChild(b);
    });
  }

  /* driver sliders: key, label, min, max, step, scale (shown = value × scale), unit */
  var SLIDERS = {
    revenue: [["g1", "growth, year 1", -20, 30, 0.5, 100, "%"], ["g5", "growth, year 5", -10, 15, 0.5, 100, "%"]],
    costs: [["gross_margin", "gross margin", 20, 70, 0.5, 100, "%"], ["sga", "SG&A (cash), % revenue", 5, 40, 0.5, 100, "%"], ["sbc", "stock-based pay, % revenue", 0, 8, 0.5, 100, "%"]],
    investment: [["capex", "capex, % revenue", 0, 15, 0.5, 100, "%"], ["dep_rate", "depreciation, % opening PP&E", 3, 25, 0.5, 100, "%"]],
    "working capital": [["dso", "receivable days (DSO)", 0, 90, 1, 1, " d"], ["dio", "inventory days (DIO)", 0, 120, 1, 1, " d"], ["dpo", "payable days (DPO)", 0, 120, 1, 1, " d"], ["def_rev", "deferred revenue, % revenue", 0, 20, 0.5, 100, "%"]],
    financing: [["tax", "tax rate", 0, 40, 1, 100, "%"], ["r_debt", "rate on term debt", 0, 15, 0.25, 100, "%"], ["r_rev", "rate on revolver", 0, 20, 0.25, 100, "%"], ["r_cash", "rate earned on cash", 0, 8, 0.25, 100, "%"], ["repay", "term debt repaid, $m/yr", 0, 60, 5, 1, ""], ["min_cash", "minimum cash, $m", 0, 200, 5, 1, ""]],
    payouts: [["payout", "dividends, % net income", 0, 100, 5, 100, "%"], ["buyback", "buybacks, $m/yr", 0, 250, 5, 1, ""], ["price", "share price, $", 5, 60, 1, 1, ""]]
  };

  var IS_ROWS = [["rev", "Revenue"], ["cogs", "Cost of goods sold", 0, -1], ["gp", "Gross profit", 1], ["sga", "SG&A (cash)", 0, -1], ["sbc", "Stock-based compensation", 0, -1], ["da", "Depreciation", 0, -1], ["ebit", "Operating profit (EBIT)", 1], ["intexp", "Interest expense", 0, -1], ["intinc", "Interest income"], ["pbt", "Profit before tax", 1], ["tax", "Income tax", 0, -1], ["ni", "Net income", 2], ["shares", "Shares, closing (m)"], ["eps", "EPS ($, average shares)", 0, 1, 2]];
  var CF_ROWS = [["cf_ni", "Net income"], ["cf_da", "+ Depreciation"], ["cf_sbc", "+ Stock-based compensation"], ["cf_ar", "− Increase in receivables"], ["cf_inv", "− Increase in inventory"], ["cf_ap", "+ Increase in payables"], ["cf_def", "+ Increase in deferred revenue"], ["cfo", "Cash from operations", 1], ["capex", "Capital expenditure"], ["cfi", "Cash from investing", 1], ["repay", "Term debt repaid"], ["revdraw", "Revolver drawn / (repaid)"], ["div", "Dividends"], ["buyback", "Buybacks"], ["cff", "Cash from financing", 1], ["net", "Net change in cash", 2], ["fcf", "Free cash flow (CFO − capex)", 1]];
  var BS_ROWS = [["cash", "Cash"], ["ar", "Receivables"], ["inv", "Inventory"], ["ppe", "PP&E"], ["gw", "Goodwill"], ["ta", "Total assets", 2], ["ap", "Payables"], ["defrev", "Deferred revenue"], ["term", "Term debt"], ["revolver", "Revolver"], ["tl", "Total liabilities", 1], ["cap", "Share capital"], ["treasury", "Treasury stock"], ["re", "Retained earnings"], ["te", "Total equity", 1], ["tle", "Liabilities + equity", 2]];

  var CHECKS = [
    ["balance", "Balance sheet balances", "assets − (liabilities + equity) = 0"],
    ["re", "Retained earnings roll forward", "RE = RE₀ + net income − dividends"],
    ["ppe", "PP&E rolls forward", "PP&E = PP&E₀ + capex − depreciation"],
    ["interest", "Interest matches balances", "interest = rate × balance the drivers specify"],
    ["drivers", "Rows follow the drivers", "revenue = prior year × (1 + growth)"],
    ["cash", "Cash policy holds", "cash ≥ minimum; no revolver while cash is spare"]
  ];
  function checkChips(holder, ch) {
    holder.innerHTML = CHECKS.map(function (c) {
      var v = ch[c[0]], bad = c[0] === "cash" ? v > 0 : v > 0.005;
      return '<span class="er-check ' + (bad ? "bad" : "ok") + '" title="' + c[2] + '">' + (bad ? "✗ " : "✓ ") + c[1] + (bad && c[0] !== "cash" ? " (off by " + n2(v) + ")" : "") + "</span>";
    }).join("");
  }

  var BUGS = [
    { key: "da", label: "D&A not added back", note: "The draft forgot to add depreciation back in cash from operations. Cash is understated by the depreciation each year, so the balance sheet stops balancing by a growing amount: the balance check catches it." },
    { key: "wc", label: "working-capital signs flipped", note: "Increases in receivables and inventory were added instead of subtracted. Cash rises when the company ties up money in stock and unpaid invoices, the opposite of reality. The balance check catches it, by twice the change in those balances." },
    { key: "sbc", label: "SBC not credited to equity", note: "Stock-based pay is added back in the cash flow statement but the shares issued never reach share capital. Equity is short by the cumulative stock-based compensation: the balance check catches it." },
    { key: "iter", label: "interest not iterated", note: "The drivers say interest is on average balances, but the draft computes it once on opening balances (as if iterative calculation were switched off and the circularity cut). The balance sheet still balances: only the interest check notices. Balancing proves the model is internally consistent, not that it does what its assumptions say." },
    { key: "hard", label: "year-3 revenue hard-coded", note: "Year-3 revenue was typed in as 1,250 instead of computed. In the base case it is within 0.1% of the formula, so it looks right; change any growth assumption and year 3 ignores you. Only a check that recomputes each row from its drivers catches it. Hard-coded numbers in formula rows are the most common modelling error of all." }
  ];

  /* ======================================================================
     Lab 1: Model Builder
     ====================================================================== */
  function modelLab() {
    var groups = Object.keys(SLIDERS);
    var sliderHtml = groups.map(function (g) {
      return '<div class="er-sl" data-g="' + g + '"' + (g === "revenue" ? "" : " hidden") + ">" + SLIDERS[g].map(function (s) {
        return MK.slider("md-" + s[0], s[1], s[2], s[3], s[4], +(BASE[s[0]] * s[5]).toFixed(4));
      }).join("") + "</div>";
    }).join("");
    var root = MK.mount("demo-model",
      `<p class="demo-desc">Northbeam Ltd, the made-up company from ER1's Statement Linker, with a five-year forecast. Year 0 is its last reported year (revenue $1,000m). Pick a group of drivers and move them: all three statements update, and the checks underneath show whether the model still holds together. Then switch on a bug of the kind found in drafted models and see which check catches it. Amounts in $ millions.</p>
       <div class="er-row"><span class="lbl">drivers</span><span class="chips" id="md-g"></span></div>
       ${sliderHtml}
       <div class="er-btns"><button type="button" class="chip" id="md-avg">interest on average balances (circular)</button><button type="button" class="er-btn" id="md-reset">Reset to the base case</button></div>
       <div class="er-row"><span class="lbl">show</span><span class="chips" id="md-v"></span></div>
       <div class="er-scroll"><table class="er-t" id="md-t"></table></div>
       <div class="er-kpis" id="md-k"></div>
       <div class="er-checks" id="md-ck"></div>
       <div class="er-row" style="margin-top:14px"><span class="lbl">plant a bug</span><span class="chips" id="md-b"></span></div>
       <div class="er-btns"><button type="button" class="er-btn" id="md-myst">Plant a mystery bug</button><button type="button" class="er-btn" id="md-rev" hidden>Reveal the bug</button></div>
       <p class="er-msg" id="md-msg" aria-live="polite"></p>`);
    if (!root) return;
    var d = withD({}), group = "revenue", view = "is", bugs = {}, mystery = null, revealed = false;
    var binds = {};
    groups.forEach(function (g) {
      SLIDERS[g].forEach(function (s) {
        var fmtf = function (v) { return (s[4] < 1 && s[5] === 100 ? (+v).toFixed(s[4] < 0.5 ? 2 : 1) : v) + s[6]; };
        binds[s[0]] = MK.bind(root, "md-" + s[0], fmtf, function (v) { d[s[0]] = v / s[5]; draw(); });
        binds[s[0]].set(+(BASE[s[0]] * s[5]).toFixed(4));
      });
    });
    var avgBtn = root.querySelector("#md-avg");
    MK.toggle(avgBtn, true, function (on) { d.average_interest = on; draw(); });
    root.querySelector("#md-reset").addEventListener("click", function () {
      d = withD({}); bugs = {}; mystery = null; revealed = false; root.querySelector("#md-rev").hidden = true; drawChips(); groups.forEach(function (g) { SLIDERS[g].forEach(function (s) { binds[s[0]].set(+(BASE[s[0]] * s[5]).toFixed(4)); }); });
      if (!avgBtn.classList.contains("is-on")) avgBtn.click(); else draw();
    });
    function pickGroup(g) { group = g; root.querySelectorAll(".er-sl").forEach(function (el) { el.hidden = el.getAttribute("data-g") !== g; }); drawChips(); }
    function drawChips() {
      chipRow(root.querySelector("#md-g"), groups.map(function (g) { return { label: g, value: g }; }), group, pickGroup);
      chipRow(root.querySelector("#md-v"), [{ label: "income statement", value: "is" }, { label: "cash flow", value: "cf" }, { label: "balance sheet", value: "bs" }], view, function (v) { view = v; drawChips(); draw(); });
      var on = Object.keys(bugs).filter(function (k) { return bugs[k]; });
      chipRow(root.querySelector("#md-b"), BUGS.map(function (b) { return { label: mystery && !revealed && b.key === mystery ? "? mystery bug" : b.label, value: b.key }; }), on, function (k) {
        if (mystery && !revealed) return;
        bugs[k] = !bugs[k]; mystery = null; drawChips(); draw();
      });
    }
    root.querySelector("#md-myst").addEventListener("click", function () {
      var pool = BUGS.map(function (b) { return b.key; });
      mystery = pool[Math.floor(Math.random() * pool.length)]; revealed = false; bugs = {}; bugs[mystery] = true;
      root.querySelector("#md-rev").hidden = false; drawChips(); draw();
    });
    root.querySelector("#md-rev").addEventListener("click", function () { revealed = true; root.querySelector("#md-rev").hidden = true; drawChips(); draw(); });

    function draw() {
      var f = forecast(d, bugs), ys = f.years;
      var rows = view === "is" ? IS_ROWS : view === "cf" ? CF_ROWS : BS_ROWS;
      var hist = view === "cf" ? null : view === "is" ? Y0 : OPEN;
      var head = "<thead><tr><th></th>" + (hist ? '<th class="hist">Year 0</th>' : "") + ys.map(function (y, i) { return "<th>Year " + (i + 1) + "</th>"; }).join("") + "</tr></thead>";
      var body = rows.map(function (r) {
        var k = r[0], cls = r[2] === 2 ? "tot" : r[2] === 1 ? "sub" : "";
        var dp = r[4] || 1, sign = r[3] === -1 ? -1 : 1;
        function val(src, isHist) {
          if (view === "bs") { var s = sums(src); return k in s ? s[k] : src[k]; }
          if (isHist) { if (k === "shares") return OPEN.shares; if (k === "eps") return Y0.ni / OPEN.shares; return src[k]; }
          return src[k];
        }
        var cells = (hist ? ['<td class="hist">' + acct(sign * val(hist, true), dp) + "</td>"] : []).concat(ys.map(function (y) {
          var v = view === "bs" ? val(y.c) : val(y.L);
          return "<td" + (Math.abs(v) < 0.05 ? ' class="z"' : "") + ">" + acct(sign * v, dp) + "</td>";
        }));
        if (view === "bs" && k === "tle") {
          var off = ys.some(function (y) { var s = sums(y.c); return Math.abs(s.ta - s.tle) > 0.005; });
          if (off) cls += " hit";
        }
        return '<tr class="' + cls + '"><td>' + r[1] + "</td>" + cells.join("") + "</tr>";
      }).join("");
      root.querySelector("#md-t").innerHTML = head + "<tbody>" + body + "</tbody>";
      var last = ys[4].L, cum = 0, peak = 0; ys.forEach(function (y) { cum += y.L.fcf; peak = Math.max(peak, y.c.revolver); });
      root.querySelector("#md-k").innerHTML = [["Year-5 revenue", n1(last.rev)], ["Year-5 EBIT margin", pct(last.ebit / last.rev)], ["Year-5 EPS", "$" + n2(last.eps)], ["FCF, years 1–5", n1(cum)], [last.net_debt < 0 ? "Year-5 net cash" : "Year-5 net debt", n1(Math.abs(last.net_debt))], ["Peak revolver", n1(peak)]]
        .map(function (k) { return '<div class="er-kpi"><span>' + k[0] + "</span><b>" + k[1] + "</b></div>"; }).join("");
      checkChips(root.querySelector("#md-ck"), f.checks);
      var on = Object.keys(bugs).filter(function (k) { return bugs[k]; }), msg = "";
      if (mystery && !revealed) msg = "A bug has been planted. Which checks fail? Look at the statements to find the line it is on, then reveal it.";
      else if (on.length) msg = on.map(function (k) { return BUGS.filter(function (b) { return b.key === k; })[0].note; }).join(" ");
      else {
        var y1 = ys[0].L;
        msg = "All checks pass. Year 1: revenue " + n1(y1.rev) + ", net income " + n1(y1.ni) + ", cash from operations " + n1(y1.cfo) + ", free cash flow " + n1(y1.fcf) + "."
          + (peak > 0.05 ? " The revolver is drawn (peak " + n1(peak) + "): the company spends more than it generates, and the model borrows to keep cash at the minimum." : " The revolver is never drawn; spare cash accumulates, which a real model should give a use (buybacks, debt repayment, acquisitions) or explain.")
          + (d.average_interest ? " Interest is on average balances, solved by iteration (" + ys[0].L.iterations + " passes in year 1)." : " Interest is on opening balances: no circularity, slightly less accurate.");
      }
      root.querySelector("#md-msg").textContent = msg;
    }
    drawChips(); draw();
  }

  /* ======================================================================
     Lab 2: Circularity Solver
     ====================================================================== */
  function circLab() {
    var root = MK.mount("demo-circ",
      `<p class="demo-desc">Year 1 of Northbeam's model, solved step by step. Interest depends on the closing debt and cash, which depend on net income, which depends on interest: a loop. The solver starts from a guess, computes the year, uses the result as the next guess, and stops when nothing changes. Raise the buybacks to force a revolver draw, and the rates to see convergence slow down.</p>
       <div class="er-sl">${MK.slider("cc-bb", "buybacks, $m", 0, 300, 5, 150)}${MK.slider("cc-r", "rate on revolver", 0, 60, 1, 7, function (v) { return v + "%"; })}${MK.slider("cc-t", "tax rate", 0, 40, 1, 25, function (v) { return v + "%"; })}${MK.slider("cc-p", "dividend payout", 0, 100, 5, 30, function (v) { return v + "%"; })}</div>
       <div class="er-row"><span class="lbl">first guess</span><span class="chips" id="cc-g"></span></div>
       <div class="er-btns"><button type="button" class="chip" id="cc-avg">interest on average balances</button></div>
       <div class="er-scroll"><table class="er-t" id="cc-tab"></table></div>
       <div class="er-conv" id="cc-c" aria-hidden="true"></div>
       <p class="er-msg" id="cc-msg" style="margin-top:24px" aria-live="polite"></p>`);
    if (!root) return;
    var bb = 150, r = 0.07, t = 0.25, p = 0.30, guess = "open", avg = true;
    MK.bind(root, "cc-bb", null, function (v) { bb = v; draw(); });
    MK.bind(root, "cc-r", function (v) { return v + "%"; }, function (v) { r = v / 100; draw(); });
    MK.bind(root, "cc-t", function (v) { return v + "%"; }, function (v) { t = v / 100; draw(); });
    MK.bind(root, "cc-p", function (v) { return v + "%"; }, function (v) { p = v / 100; draw(); });
    MK.toggle(root.querySelector("#cc-avg"), true, function (on) { avg = on; draw(); });
    function chips() { chipRow(root.querySelector("#cc-g"), [{ label: "opening balances", value: "open" }, { label: "a wild guess (revolver 1,000)", value: "wild" }], guess, function (v) { guess = v; chips(); draw(); }); }
    function draw() {
      var d = withD({ buyback: bb, r_rev: r, tax: t, payout: p, average_interest: avg });
      var y = yearFrom(clone(OPEN), d, guess === "wild");
      var tr = y.L.trace;
      root.querySelector("#cc-tab").innerHTML = "<thead><tr><th>Pass</th><th>Revolver in</th><th>Cash in</th><th>Net interest</th><th>Net income</th><th>Revolver out</th><th>Cash out</th><th>Change</th></tr></thead><tbody>" +
        tr.map(function (s) { return "<tr><td>" + s.it + "</td><td>" + n2(s.revIn) + "</td><td>" + n2(s.cashIn) + "</td><td>" + n2(s.interest - s.income) + "</td><td>" + n2(s.ni) + "</td><td>" + n2(s.revOut) + "</td><td>" + n2(s.cashOut) + "</td><td>" + s.change.toExponential(1) + "</td></tr>"; }).join("") + "</tbody>";
      var lo = -10, hi = 3;
      root.querySelector("#cc-c").innerHTML = tr.map(function (s) {
        var lg = Math.log10(Math.max(s.change, 1e-12)), h = Math.max(2, (lg - lo) / (hi - lo) * 100);
        return '<div style="height:' + Math.min(100, h).toFixed(0) + '%" title="pass ' + s.it + ": change " + s.change.toExponential(1) + '"><span>' + s.it + "</span></div>";
      }).join("");
      var fin = tr[tr.length - 1], drawn = fin.revOut > 1e-6;
      var rate = drawn ? r : d.r_cash, k = avg ? (rate / 2) * (1 - t) * (fin.ni > 0 ? 1 - p : 1) : 0;
      var ratios = []; for (var i = 2; i < tr.length; i++) if (tr[i - 1].change > 1e-10) ratios.push(tr[i].change / tr[i - 1].change);
      var meas = ratios.length ? ratios[ratios.length - 1] : 0;
      var msg = !avg ? "With interest on opening balances, nothing in the year depends on its own result: the first pass is already exact (the second only confirms that nothing changed), and there is no circularity. The price is accuracy: a company that borrows during the year pays interest on the new debt, and this version misses it."
        : "Converged in " + tr.length + " passes. " + (drawn ? "The revolver closes at " + n2(fin.revOut) + " and cash at the minimum of 50." : "No revolver is needed; the moving balance is cash, earning " + (d.r_cash * 100).toFixed(0) + "%.") +
          " Each pass shrinks the error by about " + (drawn ? "(r/2)" : "(r_cash/2)") + " × (1 − tax) × (1 − payout) = " + k.toFixed(4) + (meas ? "; measured on the last passes: " + meas.toFixed(4) : "") + ". The factor is far below 1 at any realistic rate, which is why the loop always settles"
          + (k > 0.2 ? " — and why, at a rate this extreme, it takes visibly more passes." : ".");
      root.querySelector("#cc-msg").textContent = msg;
    }
    chips(); draw();
  }
  function yearFrom(o, d, wild) {
    return year(o, d, growth(d, 1, 5), {}, 1, { trace: true, guess: wild ? { revolver: 1000, cash: d.min_cash } : null });
  }

  /* ======================================================================
     Lab 3: Scenarios and Sensitivities
     ====================================================================== */
  function scenLab() {
    var OUTS = [
      { key: "eps5", label: "year-5 EPS", f: function (v) { return "$" + n2(v); }, df: function (v) { return (v >= 0 ? "+" : "−") + "$" + n2(Math.abs(v)); } },
      { key: "fcf", label: "free cash flow, years 1–5", f: n1, df: function (v) { return (v >= 0 ? "+" : "−") + n1(Math.abs(v)); } },
      { key: "margin5", label: "year-5 EBIT margin", f: function (v) { return pct(v); }, df: function (v) { return (v >= 0 ? "+" : "−") + (Math.abs(v) * 100).toFixed(1) + "pp"; } },
      { key: "netdebt5", label: "year-5 net debt", row: "year-5 net debt (brackets = net cash)", f: acct, df: function (v) { return (v >= 0 ? "+" : "−") + n1(Math.abs(v)); } }
    ];
    var DRV = DATA.sens;   // key, label, step, unit scale, unit
    var root = MK.mount("demo-scen",
      `<p class="demo-desc">Three scenarios for Northbeam and the two tools analysts use to see which assumptions matter: a two-way sensitivity table and a tornado chart. Every number is a full re-run of the five-year model.</p>
       <div class="er-scroll"><table class="er-t" id="sc-s"></table></div>
       <div class="er-row" style="margin-top:14px"><span class="lbl">output</span><span class="chips" id="sc-o"></span></div>
       <div class="er-row"><span class="lbl">rows</span><span class="chips" id="sc-r"></span></div>
       <div class="er-row"><span class="lbl">columns</span><span class="chips" id="sc-c"></span></div>
       <div class="er-scroll"><table class="er-t er-grid" id="sc-g"></table></div>
       <h5 style="margin:16px 0 0;font-size:13px">Tornado: each driver moved by one step down and up, from the base case</h5>
       <div class="er-torn" id="sc-t"></div>
       <p class="er-msg" id="sc-msg" aria-live="polite"></p>`);
    if (!root) return;
    var out = "eps5", rk = "growth", ck = "gross_margin";
    function apply(base, key, k) {   // move driver `key` by k steps from base
      var dd = clone(base), s = DRV.filter(function (x) { return x.key === key; })[0];
      if (key === "growth") { dd.g1 = base.g1 + k * s.step; dd.g5 = base.g5 + k * s.step; }
      else dd[key] = Math.max(0, base[key] + k * s.step);
      return dd;
    }
    function lab(key, k) { var s = DRV.filter(function (x) { return x.key === key; })[0]; var v = key === "growth" ? k * s.step : Math.max(0, BASE[key] + k * s.step); return (key === "growth" ? (k > 0 ? "+" : k < 0 ? "−" : "±") + Math.abs(v * s.scale).toFixed(s.dp) : (v * s.scale).toFixed(s.dp)) + s.unit; }
    function chips() {
      chipRow(root.querySelector("#sc-o"), OUTS.map(function (o) { return { label: o.label, value: o.key }; }), out, function (v) { out = v; chips(); draw(); });
      chipRow(root.querySelector("#sc-r"), DRV.map(function (s) { return { label: s.label, value: s.key }; }), rk, function (v) { if (v === ck) return; rk = v; chips(); draw(); });
      chipRow(root.querySelector("#sc-c"), DRV.map(function (s) { return { label: s.label, value: s.key }; }), ck, function (v) { if (v === rk) return; ck = v; chips(); draw(); });
    }
    function draw() {
      var O = OUTS.filter(function (o) { return o.key === out; })[0];
      // scenarios
      var sc = DATA.scenarios.map(function (s) { var dd = withD(s.d); return { s: s, o: outputs(dd), d: dd }; });
      var rowsS = [["g1", "growth, year 1 → year 5", function (d) { return pct(d.g1) + " → " + pct(d.g5); }], ["gross_margin", "gross margin", function (d) { return pct(d.gross_margin); }], ["sga", "SG&A, % revenue", function (d) { return pct(d.sga); }], ["capex", "capex, % revenue", function (d) { return pct(d.capex); }], ["dso", "receivable / inventory days", function (d) { return d.dso + " / " + d.dio; }]];
      root.querySelector("#sc-s").innerHTML = "<thead><tr><th>Scenario</th>" + sc.map(function (x) { return "<th>" + x.s.name + "</th>"; }).join("") + "</tr></thead><tbody>" +
        rowsS.map(function (r) { return "<tr><td>" + r[1] + "</td>" + sc.map(function (x) { return "<td>" + r[2](x.d) + "</td>"; }).join("") + "</tr>"; }).join("") +
        OUTS.map(function (o) { return '<tr class="sub"><td>' + (o.row || o.label) + "</td>" + sc.map(function (x) { return "<td>" + o.f(x.o[o.key]) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
      // two-way grid
      var base = withD({}), b0 = outputs(base)[out], ks = [-2, -1, 0, 1, 2], vals = [], mx = 0;
      ks.forEach(function (i) { var row = []; ks.forEach(function (j) { var v = outputs(apply(apply(base, rk, i), ck, j))[out]; row.push(v); mx = Math.max(mx, Math.abs(v - b0)); }); vals.push(row); });
      var better = out === "netdebt5" ? -1 : 1;
      root.querySelector("#sc-g").innerHTML = "<thead><tr><th>" + DRV.filter(function (x) { return x.key === rk; })[0].label + " ↓ / " + DRV.filter(function (x) { return x.key === ck; })[0].label + " →</th>" + ks.map(function (j) { return "<th>" + lab(ck, j) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ks.map(function (i, a) { return "<tr><th>" + lab(rk, i) + "</th>" + ks.map(function (j, b) { var v = vals[a][b], x = mx ? better * (v - b0) / mx : 0; var col = x >= 0 ? "16,185,129" : "239,68,68"; return '<td class="' + (i === 0 && j === 0 ? "base" : "") + '" style="background:rgba(' + col + "," + (Math.abs(x) * 0.45).toFixed(2) + ')">' + O.f(v) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
      // tornado
      var bars = DRV.map(function (s) { var lo = outputs(apply(base, s.key, -1))[out] - b0, hi = outputs(apply(base, s.key, 1))[out] - b0; return { s: s, lo: lo, hi: hi, r: Math.abs(hi - lo) }; }).sort(function (a, b) { return b.r - a.r; });
      var m = Math.max.apply(null, bars.map(function (b) { return Math.max(Math.abs(b.lo), Math.abs(b.hi)); })) || 1;
      root.querySelector("#sc-t").innerHTML = bars.map(function (b) {
        function seg(v, cls) { var w = Math.abs(v) / m * 50, left = v < 0 ? 50 - w : 50; return '<i class="' + cls + '" style="left:' + left.toFixed(2) + "%;width:" + w.toFixed(2) + '%"></i>'; }
        var down = b.lo, up = b.hi, L = down <= up ? ["down", down, "up", up] : ["up", up, "down", down];
        return "<div>" + b.s.label + " <span style=\"color:var(--muted)\">±" + (b.s.step * b.s.scale).toFixed(b.s.dp) + b.s.su + "</span></div><div><div class=\"bar\">" + seg(down, down * better < 0 ? "lo" : "hi") + seg(up, up * better < 0 ? "lo" : "hi") + '<em style="left:50%"></em></div><div class="nums"><span>' + L[0] + ": " + O.df(L[1]) + "</span><span>" + L[2] + ": " + O.df(L[3]) + "</span></div></div>";
      }).join("");
      var top = bars[0], bot = bars[bars.length - 1];
      root.querySelector("#sc-msg").textContent = "Base case " + O.label + ": " + O.f(b0) + ". The largest effect comes from " + top.s.label + " (a range of " + O.df(top.r).replace("+", "") + " for one step each way); the smallest from " + bot.s.label + ". Spend your research time in the order of this chart. Green is better than the base case, red worse" + (out === "netdebt5" ? " (for net debt, lower is better)." : ".");
    }
    chips(); draw();
  }

  OG.onReady(function () { modelLab(); circLab(); scenLab(); });
})();
