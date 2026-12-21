/* ==========================================================================
   Equity Research · Chapter 4 · Earnings Quality and Red Flags — demos
   One engine, three labs. Kestrel Instruments is fictional: four years of
   statements with six ways to flatter year 1. The engine is a port of
   forensic.py shown in the chapter and was checked against it. The screening
   universe is fictional too, generated from the same engine.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {
 "mcos": [
  {
   "name": "Kestrel, clean",
   "note": "Steady 5% growth, no tricks.",
   "c": {
    "rev": 1050.0,
    "cogs": 577.5,
    "sga": 315.0,
    "da": 43.0,
    "ni": 61.125,
    "cfo": 97.9538,
    "ar": 129.4521,
    "ppe": 460.5,
    "ca": 335.5725,
    "cl": 94.7877,
    "ta": 896.0725
   },
   "p": {
    "rev": 1000.0,
    "cogs": 550.0,
    "sga": 300.0,
    "da": 40.0,
    "ni": 58.5,
    "cfo": 92.6226,
    "ar": 123.2877,
    "ppe": 430.0,
    "ca": 318.7713,
    "cl": 90.274,
    "ta": 848.7713
   }
  },
  {
   "name": "Kestrel, stuffing the channel",
   "note": "Next year's orders shipped early on long credit terms.",
   "c": {
    "rev": 1138.2,
    "cogs": 626.01,
    "sga": 341.46,
    "da": 43.0,
    "ni": 69.7245,
    "cfo": 55.9772,
    "ar": 228.526,
    "ppe": 466.674,
    "ca": 343.3803,
    "cl": 102.7498,
    "ta": 910.0543
   },
   "p": {
    "rev": 1000.0,
    "cogs": 550.0,
    "sga": 300.0,
    "da": 40.0,
    "ni": 58.5,
    "cfo": 92.6226,
    "ar": 123.2877,
    "ppe": 430.0,
    "ca": 318.7713,
    "cl": 90.274,
    "ta": 848.7713
   }
  },
  {
   "name": "Kestrel, capitalising costs",
   "note": "3% of revenue of operating costs booked as capital spending.",
   "c": {
    "rev": 1050.0,
    "cogs": 577.5,
    "sga": 283.5,
    "da": 43.0,
    "ni": 84.75,
    "cfo": 121.5788,
    "ar": 129.4521,
    "ppe": 492.0,
    "ca": 320.61,
    "cl": 94.7877,
    "ta": 912.61
   },
   "p": {
    "rev": 1000.0,
    "cogs": 550.0,
    "sga": 300.0,
    "da": 40.0,
    "ni": 58.5,
    "cfo": 92.6226,
    "ar": 123.2877,
    "ppe": 430.0,
    "ca": 318.7713,
    "cl": 90.274,
    "ta": 848.7713
   }
  },
  {
   "name": "Fast grower, honest",
   "note": "90% growth (a young company), nothing wrong: watch SGI.",
   "c": {
    "rev": 1900.0,
    "cogs": 1045.0,
    "sga": 570.0,
    "da": 43.0,
    "ni": 144.0,
    "cfo": 75.9178,
    "ar": 234.2466,
    "ppe": 520.0,
    "ca": 358.2309,
    "cl": 171.5205,
    "ta": 978.2309
   },
   "p": {
    "rev": 1000.0,
    "cogs": 550.0,
    "sga": 300.0,
    "da": 40.0,
    "ni": 58.5,
    "cfo": 40.0357,
    "ar": 123.2877,
    "ppe": 430.0,
    "ca": 266.1843,
    "cl": 90.274,
    "ta": 796.1843
   }
  }
 ],
 "screen": [
  {
   "name": "Alder Robotics",
   "growth": 0.3,
   "m": -2.274,
   "accr": -0.0065,
   "ddso": -0.0,
   "cfo_ni": 1.07,
   "capex_da": 2.116,
   "auditor": 0,
   "related": 0,
   "short": 1,
   "truth": false,
   "tricks": []
  },
  {
   "name": "Birchway Foods",
   "growth": 0.06,
   "m": -1.699,
   "accr": 0.0175,
   "ddso": 28.53,
   "cfo_ni": 0.775,
   "capex_da": 1.872,
   "auditor": 0,
   "related": 1,
   "short": 0,
   "truth": true,
   "tricks": [
    "stuff"
   ]
  },
  {
   "name": "Cobalt Health",
   "growth": 0.04,
   "m": -2.652,
   "accr": -0.0425,
   "ddso": -0.0,
   "cfo_ni": 1.633,
   "capex_da": 1.693,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": false,
   "tricks": []
  },
  {
   "name": "Driftwood Media",
   "growth": 0.08,
   "m": -2.567,
   "accr": -0.0362,
   "ddso": -0.0,
   "cfo_ni": 1.375,
   "capex_da": 2.512,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": true,
   "tricks": [
    "capitalise"
   ]
  },
  {
   "name": "Ember Software",
   "growth": 0.35,
   "m": -2.202,
   "accr": 0.0002,
   "ddso": 0.0,
   "cfo_ni": 0.998,
   "capex_da": 2.198,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": false,
   "tricks": []
  },
  {
   "name": "Fernhill Logistics",
   "growth": 0.05,
   "m": -2.937,
   "accr": -0.0799,
   "ddso": -4.5,
   "cfo_ni": 2.203,
   "capex_da": 1.709,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": true,
   "tricks": [
    "window"
   ]
  },
  {
   "name": "Granite Tools",
   "growth": 0.02,
   "m": -2.681,
   "accr": -0.0453,
   "ddso": 0.0,
   "cfo_ni": 1.696,
   "capex_da": 1.66,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": false,
   "tricks": []
  },
  {
   "name": "Harbour Retail",
   "growth": 0.1,
   "m": -1.47,
   "accr": 0.0496,
   "ddso": 29.52,
   "cfo_ni": 0.504,
   "capex_da": 1.948,
   "auditor": 1,
   "related": 0,
   "short": 1,
   "truth": true,
   "tricks": [
    "reserve",
    "stuff"
   ]
  },
  {
   "name": "Ironleaf Chemicals",
   "growth": 0.03,
   "m": -2.666,
   "accr": -0.0439,
   "ddso": 0.0,
   "cfo_ni": 1.664,
   "capex_da": 1.677,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": false,
   "tricks": []
  },
  {
   "name": "Juniper Devices",
   "growth": 0.07,
   "m": -2.491,
   "accr": -0.0237,
   "ddso": 0.0,
   "cfo_ni": 1.295,
   "capex_da": 2.488,
   "auditor": 0,
   "related": 0,
   "short": 0,
   "truth": true,
   "tricks": [
    "lives"
   ]
  },
  {
   "name": "Kilnworth Brands",
   "growth": 0.12,
   "m": -2.535,
   "accr": -0.0313,
   "ddso": -0.0,
   "cfo_ni": 1.415,
   "capex_da": 1.823,
   "auditor": 0,
   "related": 0,
   "short": 1,
   "truth": false,
   "tricks": []
  },
  {
   "name": "Lumen Payments",
   "growth": 0.25,
   "m": -1.701,
   "accr": -0.001,
   "ddso": 25.36,
   "cfo_ni": 1.011,
   "capex_da": 2.238,
   "auditor": 1,
   "related": 1,
   "short": 1,
   "truth": true,
   "tricks": [
    "stuff",
    "window"
   ]
  }
 ]
};

  /* ---------- Engine (pure) ---------- */
  function simulate(k, growth) {
    k = k || {}; if (growth === undefined) growth = 0.05;
    var rev = {}; rev[-1] = 1000 / (1 + growth);
    for (var t = 0; t <= 2; t++) rev[t] = rev[t - 1] * (1 + growth);
    var pull = k.stuff ? 0.08 * rev[2] : 0;
    rev[1] += pull; rev[2] -= pull;
    if (k.cut) rev[2] -= 0.03 * rev[1];
    var b = {}; b[-1] = { cash: 100, ar: rev[-1] * 45 / 365, inv: rev[-1] * 0.55 * 60 / 365, ppe: 400, gw: 100, ap: rev[-1] * 0.55 * 40 / 365, res: 0.03 * rev[-1], debt: 200 };
    var out = {};
    for (t = 0; t <= 2; t++) {
      var o = b[t - 1], r = rev[t];
      var cogs = 0.55 * r;
      var sga = 0.30 * r - ((k.cut && t === 1) ? 0.02 * r : 0);
      var moved = (k.capitalise && t >= 1) ? 0.03 * r : 0;
      sga -= moved;
      var depRate = (k.lives && t >= 1) ? 0.07 : 0.10;
      var da = depRate * o.ppe;
      var res = 0.03 * r - ((k.reserve && t >= 1) ? 20 : 0);
      var warranty = 0.02 * r + (res - 0.03 * r) - (o.res - 0.03 * rev[t - 1]);
      var ebit = r - cogs - sga - warranty - da;
      var ni = (ebit - 0.06 * o.debt) * 0.75;
      var ar = r * 45 / 365 + (t === 1 ? pull : 0), dpo = 40;
      if (k.window && t === 1) { ar *= 0.90; dpo = 55; }
      var inv = cogs * 60 / 365 - (t === 1 ? 0.55 * pull : 0);
      var ap = cogs * dpo / 365;
      var cfo = ni + da + (res - o.res) - (ar - o.ar) - (inv - o.inv) + (ap - o.ap);
      var capex = 0.07 * r + moved;
      var cash = o.cash + cfo - capex - 0.3 * Math.max(ni, 0);
      var ppe = o.ppe + capex - da;
      b[t] = { cash: cash, ar: ar, inv: inv, ppe: ppe, gw: 100, ap: ap, res: res, debt: 200 };
      var ta = cash + ar + inv + ppe + 100;
      out[t] = { rev: r, cogs: cogs, sga: sga, da: da, warranty: warranty, ebit: ebit, ni: ni, cfo: cfo, capex: capex, fcf: cfo - capex, ar: ar, inv: inv, ap: ap, ppe: ppe,
        ca: cash + ar + inv, cl: ap + res, ta: ta, res: res, cash: cash };
    }
    return out;
  }

  var W = { DSRI: 0.92, GMI: 0.528, AQI: 0.404, SGI: 0.892, DEPI: 0.115, SGAI: -0.172, TATA: 4.679, LVGI: -0.327 };
  var CUTOFF = -1.78;
  function mscore(c, p) {
    var idx = {
      DSRI: (c.ar / c.rev) / (p.ar / p.rev),
      GMI: ((p.rev - p.cogs) / p.rev) / ((c.rev - c.cogs) / c.rev),
      AQI: (1 - (c.ca + c.ppe) / c.ta) / (1 - (p.ca + p.ppe) / p.ta),
      SGI: c.rev / p.rev,
      DEPI: (p.da / (p.ppe + p.da)) / (c.da / (c.ppe + c.da)),
      SGAI: (c.sga / c.rev) / (p.sga / p.rev),
      LVGI: ((c.cl + 200) / c.ta) / ((p.cl + 200) / p.ta),
      TATA: (c.ni - c.cfo) / c.ta
    };
    var m = -4.84; for (var key in W) m += W[key] * idx[key];
    return { m: m, idx: idx };
  }

  function metrics(y, p) {
    return { dso: 365 * y.ar / y.rev, dio: 365 * y.inv / y.cogs, dpo: 365 * y.ap / y.cogs, cfoNi: y.cfo / y.ni, accr: (y.ni - y.cfo) / y.ta,
      capexDa: y.capex / y.da, resPct: y.res / y.rev, gm: 1 - y.cogs / y.rev, growth: p ? y.rev / p.rev - 1 : null };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, simulate: simulate, mscore: mscore, metrics: metrics, W: W, CUTOFF: CUTOFF };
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
    ".er-t td.up{background:rgba(16,185,129,.12)}",
    ".er-t td.dn{background:rgba(239,68,68,.12)}",
    ".er-t td.flag{background:rgba(239,68,68,.16);font-weight:700}",
    ".er-t tr.hit td{background:rgba(239,68,68,.10)}",
    ".er-t td.ok{color:rgb(16,185,129);font-weight:700}",
    ".er-t td.bad{color:var(--red);font-weight:700}",
    ".er-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:12px}",
    ".er-kpi{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2)}",
    ".er-kpi span{display:block;font:600 10.5px/1.3 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".er-kpi b{display:block;font:600 17px/1.3 var(--font-mono);margin-top:4px}",
    ".er-bar{position:relative;height:16px;min-width:120px;background:var(--bg);border-radius:3px}",
    ".er-bar i{position:absolute;top:2px;bottom:2px;border-radius:2px}",
    ".er-bar i.pos{background:rgba(239,68,68,.6)}",
    ".er-bar i.neg{background:rgba(16,185,129,.6)}",
    ".er-bar em{position:absolute;top:0;bottom:0;left:50%;width:1px;background:var(--text);opacity:.4}",
    ".er-gauge{position:relative;height:26px;margin:14px 0 4px;border-radius:6px;background:linear-gradient(90deg,rgba(16,185,129,.35),rgba(234,179,8,.35) 55%,rgba(239,68,68,.45))}",
    ".er-gauge b{position:absolute;top:-4px;bottom:-4px;width:3px;background:var(--text)}",
    ".er-gauge s{position:absolute;top:0;bottom:0;width:2px;background:var(--red);text-decoration:none}",
    ".er-gauge span{position:absolute;top:30px;font:500 10.5px/1 var(--font-mono);color:var(--muted);transform:translateX(-50%);white-space:nowrap}",
    "@media (max-width:720px){.er-sl{grid-template-columns:1fr}.er-t{font-size:12px}}"
  ].join(""));

  function n1(x) { return (Math.round(x * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(x) { return x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function acct(v) { if (Math.abs(v) < 0.05) return "–"; var s = n1(Math.abs(v)); return v < 0 ? "(" + s + ")" : s; }
  function pct(v, dp) { return (v * 100).toFixed(dp === undefined ? 1 : dp) + "%"; }
  function sgn(v, dp) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(dp === undefined ? 2 : dp); }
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

  /* ======================================================================
     Lab 1: Earnings Manipulation Simulator
     ====================================================================== */
  var TRICKS = [
    { key: "stuff", label: "stuff the channel", note: "Next year's orders were shipped early on long credit terms. Year-1 revenue and profit rise; cash does not, because customers have not paid: receivable days jump and cash from operations falls. Year 2 pays it back: revenue drops by what was pulled forward. Watch DSO, the accruals line and the M-score, which crosses the −1.78 line." },
    { key: "capitalise", label: "capitalise costs", note: "Operating costs (3% of revenue) were booked as capital spending, as WorldCom did with line costs. Profit and cash from operations both rise, because the cost moved to investing; free cash flow does not (it falls slightly, by the extra tax). The M-score barely moves. What catches it: capex rising against depreciation and against peers, and free cash flow failing to follow profit." },
    { key: "reserve", label: "release reserves", note: "20 of the warranty reserve was released into profit (a \"cookie jar\"). Profit rises; cash does not (it falls by the extra tax). The reserve falls as a share of revenue even though nothing about the products changed. Watch reserves against revenue, year by year and against claims, in the notes." },
    { key: "lives", label: "lengthen asset lives", note: "Depreciation was cut from 10% to 7% of PP&E by assuming the assets last longer. Profit rises in every year that follows; cash does not. The accounting-policy note discloses the change; capex/depreciation and DEPI rise." },
    { key: "cut", label: "cut R&D and marketing", note: "Real earnings management: spending was cut below what the business needs. Profit and cash both rise in year 1, so accruals tests see nothing, but year-2 growth falls. Watch SG&A and R&D against revenue and against what management said it would spend." },
    { key: "window", label: "window-dress cash flow", note: "At year end the company paid suppliers late (payable days 40 → 55) and sold 10% of its receivables. Cash from operations jumps and receivable days fall: the forensic ratios look BETTER. Year 2 reverses it. Watch payable days, disclosures of supplier finance and factoring, and cash flow from operations in the fourth quarter against the other three." }
  ];
  var ROWS = [
    ["rev", "Revenue", "n"], ["gm", "Gross margin", "p"], ["ebit", "Operating profit", "n"], ["ni", "Net income", "n", 1], ["cfo", "Cash from operations", "n", 1],
    ["capex", "Capital spending", "n"], ["fcf", "Free cash flow", "n", 1], ["accrual", "Accruals (net income − CFO)", "n"], ["accr", "Accruals ÷ total assets", "p"],
    ["dso", "Receivable days (DSO)", "d"], ["dpo", "Payable days (DPO)", "d"], ["capexDa", "Capex ÷ depreciation", "x"], ["resPct", "Warranty reserve ÷ revenue", "p"], ["m", "Beneish M-score (vs prior year)", "m", 1]
  ];
  function rowVals(s, t) {
    var y = s[t], p = s[t - 1], m = metrics(y, p);
    return { rev: y.rev, gm: m.gm, ebit: y.ebit, ni: y.ni, cfo: y.cfo, capex: y.capex, fcf: y.fcf, accrual: y.ni - y.cfo, accr: m.accr, dso: m.dso, dpo: m.dpo, capexDa: m.capexDa, resPct: m.resPct,
      m: p ? mscore(y, p).m : null };
  }
  function fmtv(kind, v) {
    if (v === null) return "–";
    if (kind === "p") return pct(v, 1); if (kind === "d") return v.toFixed(1); if (kind === "x") return v.toFixed(2) + "×"; if (kind === "m") return v.toFixed(2); return acct(v);
  }
  function trickLab() {
    var root = MK.mount("demo-trick",
      `<p class="demo-desc">Kestrel Instruments (fictional) grows 5% a year. Switch on one or more ways to flatter year 1 and compare what is reported with what would have been reported without them, in year 1 and in year 2. Shaded cells changed: green where the reported number looks better, red where a forensic measure moves the wrong way.</p>
       <div class="er-row"><span class="lbl">tricks</span><span class="chips" id="tk-c"></span></div>
       <div class="er-scroll"><table class="er-t" id="tk-t"></table></div>
       <div class="er-kpis" id="tk-k"></div>
       <p class="er-msg" id="tk-msg" aria-live="polite"></p>`);
    if (!root) return;
    var on = {};
    var clean = simulate({}, 0.05);
    function draw() {
      chipRow(root.querySelector("#tk-c"), TRICKS.map(function (t) { return { label: t.label, value: t.key }; }), function (v) { return !!on[v]; }, function (v) { on[v] = !on[v]; draw(); });
      var s = simulate(on, 0.05);
      var c0 = rowVals(clean, 0), c1 = rowVals(clean, 1), r1 = rowVals(s, 1), c2 = rowVals(clean, 2), r2 = rowVals(s, 2);
      var worse = { accrual: 1, accr: 1, dso: 1, dpo: 1, capexDa: 1, m: 1 }, better = { rev: 1, gm: 1, ebit: 1, ni: 1, cfo: 1, fcf: 1 };
      function cell(kind, key, v, base) {
        var d = v === null || base === null ? 0 : v - base, cls = "";
        if (Math.abs(d) > 1e-6 * Math.max(1, Math.abs(base))) {
          if (worse[key]) cls = (key === "dpo" ? d > 0 : d > 0) ? "flag" : "up";
          else if (better[key]) cls = d > 0 ? "up" : "dn";
          else if (key === "resPct") cls = d < 0 ? "flag" : "";
        }
        if (key === "m") cls = v === null ? "" : v > CUTOFF ? "flag" : d < -0.1 ? "up" : "";
        return '<td class="' + cls + '">' + fmtv(kind, v) + "</td>";
      }
      root.querySelector("#tk-t").innerHTML = "<thead><tr><th>$m</th><th>Year 0</th><th>Yr 1 clean</th><th>Yr 1 reported</th><th>Yr 2 clean</th><th>Yr 2 reported</th></tr></thead><tbody>" +
        ROWS.map(function (rw) {
          var k = rw[0];
          return '<tr class="' + (rw[3] ? "sub" : "") + '"><td>' + rw[1] + "</td><td>" + fmtv(rw[2], c0[k]) + "</td><td>" + fmtv(rw[2], c1[k]) + "</td>" + cell(rw[2], k, r1[k], c1[k]) + "<td>" + fmtv(rw[2], c2[k]) + "</td>" + cell(rw[2], k, r2[k], c2[k]) + "</tr>";
        }).join("") + "</tbody>";
      var dNi1 = r1.ni / c1.ni - 1, dNi2 = r2.ni / c2.ni - 1, dCfo1 = r1.cfo - c1.cfo, dFcf = r1.fcf - c1.fcf;
      root.querySelector("#tk-k").innerHTML = [["Year-1 profit", (dNi1 >= 0 ? "+" : "") + pct(dNi1)], ["Year-2 profit", (dNi2 >= 0 ? "+" : "") + pct(dNi2)], ["Year-1 CFO", sgn(dCfo1, 1)], ["Year-1 FCF", sgn(dFcf, 1)]]
        .map(function (x) { return '<div class="er-kpi"><span>' + x[0] + " vs clean</span><b>" + x[1] + "</b></div>"; }).join("");
      var act = TRICKS.filter(function (t) { return on[t.key]; });
      root.querySelector("#tk-msg").textContent = act.length ? act.map(function (t) { return t.note; }).join(" ") + (act.length > 1 ? " Combined, the tricks interact: some flags cancel, which is why no single ratio is enough." : "") + " Year-1 free cash flow changes by " + sgn(dFcf, 1) + ": accounting choices cannot create cash (in this model they cost tax), while real actions and timing tricks move it, and the timing tricks reverse."
        : "No tricks: profit and cash grow together at 5%; cash from operations exceeds net income because depreciation is a non-cash cost. Switch one on.";
    }
    draw();
  }

  /* ======================================================================
     Lab 2: The Beneish M-score
     ====================================================================== */
  var IDX = [
    ["DSRI", "Days' sales in receivables index", "receivables growing faster than sales"],
    ["GMI", "Gross margin index", "gross margin falling (above 1 = worse)"],
    ["AQI", "Asset quality index", "more assets outside current assets and PP&E"],
    ["SGI", "Sales growth index", "fast growth: pressure and opportunity"],
    ["DEPI", "Depreciation index", "depreciation rate falling"],
    ["SGAI", "SG&A index", "SG&A rising as a share of sales"],
    ["LVGI", "Leverage index", "leverage rising"],
    ["TATA", "Total accruals ÷ total assets", "profit not backed by cash"]
  ];
  function mLab() {
    var root = MK.mount("demo-mscore",
      `<p class="demo-desc">The M-score combines eight indices, each comparing this year with last, into one number. Above −1.78, Beneish's model classes a company as a likely manipulator. Pick a company (all fictional), see which indices drive its score, then override two of them to see how much each moves it.</p>
       <div class="er-row"><span class="lbl">company</span><span class="chips" id="ms-c"></span></div>
       <div class="er-scroll"><table class="er-t" id="ms-t"></table></div>
       <div class="er-gauge" id="ms-g" aria-hidden="true"></div>
       <div class="er-kpis" id="ms-k" style="margin-top:28px"></div>
       <div class="er-sl" style="margin-top:12px">${MK.slider("ms-dsri", "override DSRI", 0.6, 2, 0.01, 1)}${MK.slider("ms-sgi", "override SGI", 0.6, 2, 0.01, 1)}</div>
       <div class="er-row"><button type="button" class="chip" id="ms-ov">use the overrides</button></div>
       <p class="er-msg" id="ms-msg" aria-live="polite"></p>`);
    if (!root) return;
    var ci = 0, useOv = false, ov = { DSRI: 1, SGI: 1 };
    var bD = MK.bind(root, "ms-dsri", function (v) { return (+v).toFixed(2); }, function (v) { ov.DSRI = v; if (useOv) draw(); });
    var bS = MK.bind(root, "ms-sgi", function (v) { return (+v).toFixed(2); }, function (v) { ov.SGI = v; if (useOv) draw(); });
    var ovBtn = root.querySelector("#ms-ov");
    MK.toggle(ovBtn, false, function (o) { useOv = o; draw(); });
    function draw() {
      chipRow(root.querySelector("#ms-c"), DATA.mcos.map(function (c, i) { return { label: c.name, value: i }; }), function (v) { return v === ci; }, function (v) {
        ci = v; var r = mscore(DATA.mcos[ci].c, DATA.mcos[ci].p).idx; ov.DSRI = r.DSRI; ov.SGI = r.SGI; bD.set(+r.DSRI.toFixed(2)); bS.set(+r.SGI.toFixed(2)); draw();
      });
      var co = DATA.mcos[ci], res = mscore(co.c, co.p), idx = {};
      for (var k in res.idx) idx[k] = res.idx[k];
      if (useOv) { idx.DSRI = ov.DSRI; idx.SGI = ov.SGI; }
      var m = -4.84, neutral = -4.84; IDX.forEach(function (r) { m += W[r[0]] * idx[r[0]]; neutral += W[r[0]] * (r[0] === "TATA" ? 0 : 1); });
      var maxC = 0.6;
      root.querySelector("#ms-t").innerHTML = "<thead><tr><th>Index</th><th>Value</th><th>Weight</th><th>Push vs a neutral year</th><th></th><th>Above 1 means</th></tr></thead><tbody>" + IDX.map(function (r) {
        var v = idx[r[0]], push = W[r[0]] * (v - (r[0] === "TATA" ? 0 : 1)), w = Math.min(Math.abs(push) / maxC, 1) * 50;
        return "<tr><td><b>" + r[0] + "</b> " + r[1] + "</td><td>" + v.toFixed(3) + "</td><td>" + W[r[0]].toFixed(3) + "</td><td>" + sgn(push, 3) + '</td><td><div class="er-bar"><em></em><i class="' + (push > 0 ? "pos" : "neg") + '" style="' + (push > 0 ? "left:50%" : "right:50%") + ";width:" + w.toFixed(1) + '%"></i></div></td><td>' + r[2] + "</td></tr>";
      }).join("") + "</tbody>";
      var lo = -4, hi = 0; function x(v) { return (100 * (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)).toFixed(1) + "%"; }
      root.querySelector("#ms-g").innerHTML = '<s style="left:' + x(CUTOFF) + '"></s><b style="left:' + x(m) + '"></b><span style="left:' + x(CUTOFF) + '">−1.78 cut-off</span><span style="left:0;transform:none">−4</span><span style="left:100%;transform:translateX(-100%)">0</span>';
      root.querySelector("#ms-k").innerHTML = [["M-score", m.toFixed(2)], ["Neutral year", neutral.toFixed(2)], ["Classed as", m > CUTOFF ? "likely manipulator" : "unlikely"]]
        .map(function (q) { return '<div class="er-kpi"><span>' + q[0] + "</span><b>" + q[1] + "</b></div>"; }).join("");
      var top = IDX.map(function (r) { return [r[0], W[r[0]] * (idx[r[0]] - (r[0] === "TATA" ? 0 : 1))]; }).sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); })[0];
      root.querySelector("#ms-msg").textContent = co.note + " The biggest push comes from " + top[0] + " (" + sgn(top[1], 2) + "). A neutral year (every index 1, accruals 0) scores " + neutral.toFixed(2) + ". " +
        (ci === 3 ? "Nothing is wrong here, yet the score is above the cut-off: very fast growth raises SGI and, through working capital, total accruals. The M-score flags candidates for a closer look, not frauds." :
         ci === 2 ? "Capitalised costs land in PP&E, which the asset quality index treats as hard assets, so the score barely notices; capex against depreciation does." : "");
    }
    var r0 = mscore(DATA.mcos[0].c, DATA.mcos[0].p).idx; ov.DSRI = r0.DSRI; ov.SGI = r0.SGI; bD.set(+r0.DSRI.toFixed(2)); bS.set(+r0.SGI.toFixed(2));
    draw();
  }

  /* ======================================================================
     Lab 3: A forensic screen
     ====================================================================== */
  var RULES = [
    { key: "m", label: "M-score > −1.78", test: function (c) { return c.m > CUTOFF; } },
    { key: "accr", label: "accruals > 0", test: function (c) { return c.accr > 0; } },
    { key: "dso", label: "DSO up > 10 days", test: function (c) { return c.ddso > 10; } },
    { key: "cfo", label: "CFO < 0.8 × net income", test: function (c) { return c.cfo_ni < 0.8; } },
    { key: "capex", label: "capex > 2.3 × depreciation", test: function (c) { return c.capex_da > 2.3; } },
    { key: "aud", label: "auditor changed", test: function (c) { return !!c.auditor; } },
    { key: "rel", label: "related-party sales", test: function (c) { return !!c.related; } },
    { key: "short", label: "short-seller report", test: function (c) { return !!c.short; } }
  ];
  function screenLab() {
    var root = MK.mount("demo-screen",
      `<p class="demo-desc">Twelve fictional companies. Choose the rules of a screen and how many a company must break to be flagged. Then reveal which companies were really flattering their numbers, and count the hits, the false alarms and the misses.</p>
       <div class="er-row"><span class="lbl">rules</span><span class="chips" id="sc-r"></span></div>
       <div class="er-sl">${MK.slider("sc-n", "flag when at least this many rules are broken", 1, 4, 1, 1)}</div>
       <div class="er-row"><button type="button" class="chip" id="sc-rev">reveal what happened</button></div>
       <div class="er-scroll"><table class="er-t" id="sc-t"></table></div>
       <div class="er-kpis" id="sc-k"></div>
       <p class="er-msg" id="sc-msg" aria-live="polite"></p>`);
    if (!root) return;
    var on = { m: true, dso: true }, need = 1, reveal = false;
    MK.bind(root, "sc-n", function (v) { return v; }, function (v) { need = v; draw(); }).set(1);
    MK.toggle(root.querySelector("#sc-rev"), false, function (o) { reveal = o; draw(); });
    function draw() {
      chipRow(root.querySelector("#sc-r"), RULES.map(function (r) { return { label: r.label, value: r.key }; }), function (v) { return !!on[v]; }, function (v) { on[v] = !on[v]; draw(); });
      var act = RULES.filter(function (r) { return on[r.key]; });
      var tp = 0, fp = 0, fn = 0;
      var rows = DATA.screen.map(function (c) {
        var broken = act.filter(function (r) { return r.test(c); }), flag = act.length > 0 && broken.length >= need;
        if (flag && c.truth) tp++; else if (flag) fp++; else if (c.truth) fn++;
        function td(key, txt) { var r = RULES.filter(function (q) { return q.key === key; })[0]; return '<td class="' + (on[key] && r.test(c) ? "flag" : "") + '">' + txt + "</td>"; }
        return '<tr class="' + (flag ? "hit" : "") + '"><td>' + (flag ? "⚑ " : "") + c.name + "</td><td>" + pct(c.growth, 0) + "</td>" + td("m", c.m.toFixed(2)) + td("accr", pct(c.accr, 1)) + td("dso", sgn(c.ddso, 1)) + td("cfo", c.cfo_ni.toFixed(2)) + td("capex", c.capex_da.toFixed(2) + "×") +
          td("aud", c.auditor ? "yes" : "–") + td("rel", c.related ? "yes" : "–") + td("short", c.short ? "yes" : "–") +
          (reveal ? '<td class="' + (c.truth ? "bad" : "ok") + '">' + (c.truth ? c.tricks.join(", ") : "clean") + "</td>" : "") + "</tr>";
      });
      root.querySelector("#sc-t").innerHTML = "<thead><tr><th>Company</th><th>Growth</th><th>M-score</th><th>Accruals/TA</th><th>ΔDSO</th><th>CFO/NI</th><th>Capex/D&amp;A</th><th>Auditor</th><th>Rel. party</th><th>Short rpt</th>" + (reveal ? "<th>What happened</th>" : "") + "</tr></thead><tbody>" + rows.join("") + "</tbody>";
      var k = root.querySelector("#sc-k"), msg = root.querySelector("#sc-msg");
      var nT = DATA.screen.filter(function (c) { return c.truth; }).length;
      if (!reveal) { k.innerHTML = '<div class="er-kpi"><span>Flagged</span><b>' + (tp + fp) + " of 12</b></div>"; msg.textContent = "A flag is a reason to read the notes, not a conclusion. Decide which flagged companies you would investigate first, then reveal."; return; }
      k.innerHTML = [["Caught", tp + " of " + nT], ["False alarms", fp], ["Missed", fn], ["Precision", tp + fp ? pct(tp / (tp + fp), 0) : "–"]].map(function (q) { return '<div class="er-kpi"><span>' + q[0] + "</span><b>" + q[1] + "</b></div>"; }).join("");
      msg.textContent = "Six of the twelve used a trick. Capitalising costs and longer asset lives leave the M-score and the working-capital rules untouched: only capex against depreciation (and the policy notes) find them. Window dressing makes the ratios look better. Fast honest growers trip growth-sensitive rules. No screen catches everything without false alarms; that is why the next step is always the notes.";
    }
    draw();
  }

  OG.onReady(function () { trickLab(); mLab(); screenLab(); });
})();
