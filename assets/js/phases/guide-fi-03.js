/* ==========================================================================
   Fixed Income · Chapter 3 · Credit Analysis — demos
   Credit Ratio Dashboard (real 10-K data for AT&T, Charter, Delta and Hertz),
   Liquidity Runway (an illustrative stress on the scale of Delta's 2019 accounts)
   and Recovery Waterfall. The engine is a port of credit.py, checked against it.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"rows":[{"company":"AT&T","fy":2019,"accn":"0001562762-20-000064","revenue":181193.0,"op_income":27955.0,"pretax":18468.0,"da":28217.0,"interest":8422.0,"debt":163143.0,"lstc":0.0,"cash":12130.0,"st_inv":0.0,"cfo":48668.0,"capex":19435.0,"invest":-16690.0,"lease":25255.0,"lease_cost":5684.0,"dividends":14888.0,"buybacks":2417.0,"equity":201934.0,"assets":551669.0,"capex_reported":true},{"company":"AT&T","fy":2025,"accn":"0000732717-26-000120","revenue":125648.0,"op_income":24162.0,"pretax":27007.0,"da":20886.0,"interest":6804.0,"debt":136100.0,"lstc":0.0,"cash":18234.0,"st_inv":0.0,"cfo":40284.0,"capex":20842.0,"invest":-18777.0,"lease":22524.0,"lease_cost":5927.0,"dividends":8180.0,"buybacks":4500.0,"equity":126491.0,"assets":420198.0,"capex_reported":true},{"company":"Charter","fy":2019,"accn":"0001091667-20-000024","revenue":45764.0,"op_income":6511.0,"pretax":2431.0,"da":9926.0,"interest":3797.0,"debt":79078.0,"lstc":0.0,"cash":3483.0,"st_inv":0.0,"cfo":11748.0,"capex":7195.0,"invest":-7331.0,"lease":1193.0,"lease_cost":428.0,"dividends":0.0,"buybacks":6873.0,"equity":31445.0,"assets":148188.0,"capex_reported":true},{"company":"Charter","fy":2025,"accn":"0001091667-26-000017","revenue":54774.0,"op_income":12908.0,"pretax":7458.0,"da":8711.0,"interest":5042.0,"debt":94756.0,"lstc":0.0,"cash":477.0,"st_inv":0.0,"cfo":16077.0,"capex":11659.0,"invest":-11620.0,"lease":1442.0,"lease_cost":538.0,"dividends":0.0,"buybacks":5132.0,"equity":16054.0,"assets":154213.0,"capex_reported":true},{"company":"Delta","fy":2019,"accn":"0000027904-20-000004","revenue":47007.0,"op_income":6618.0,"pretax":6198.0,"da":2581.0,"interest":301.0,"debt":11160.0,"lstc":0.0,"cash":2882.0,"st_inv":0.0,"cfo":8425.0,"capex":4936.0,"invest":-4563.0,"lease":6095.0,"lease_cost":1013.0,"dividends":980.0,"buybacks":2027.0,"equity":15358.0,"assets":64532.0,"capex_reported":true},{"company":"Delta","fy":2020,"accn":"0000027904-21-000003","revenue":17095.0,"op_income":-12469.0,"pretax":-15587.0,"da":2312.0,"interest":929.0,"debt":29157.0,"lstc":0.0,"cash":8307.0,"st_inv":5789.0,"cfo":-3793.0,"capex":1899.0,"invest":-9238.0,"lease":6391.0,"lease_cost":1019.0,"dividends":260.0,"buybacks":344.0,"equity":1534.0,"assets":71996.0,"capex_reported":true},{"company":"Delta","fy":2025,"accn":"0000027904-26-000013","revenue":63364.0,"op_income":5822.0,"pretax":6185.0,"da":2443.0,"interest":679.0,"debt":14112.0,"lstc":0.0,"cash":4310.0,"st_inv":0.0,"cfo":8342.0,"capex":4499.0,"invest":-4186.0,"lease":6162.0,"lease_cost":976.0,"dividends":440.0,"buybacks":0.0,"equity":20853.0,"assets":81317.0,"capex_reported":true},{"company":"Hertz","fy":2019,"accn":"0001657853-20-000007","revenue":9779.0,"op_income":null,"pretax":13.0,"da":203.0,"interest":805.0,"debt":17089.0,"lstc":0.0,"cash":865.0,"st_inv":0.0,"cfo":2900.0,"capex":0.0,"invest":-4425.0,"lease":1848.0,"lease_cost":675.0,"dividends":0.0,"buybacks":0.0,"equity":1769.0,"assets":24627.0,"capex_reported":false},{"company":"Hertz","fy":2020,"accn":"0001657853-21-000006","revenue":5258.0,"op_income":null,"pretax":-2052.0,"da":225.0,"interest":608.0,"debt":6267.0,"lstc":4965.0,"cash":1096.0,"st_inv":0.0,"cfo":953.0,"capex":0.0,"invest":4591.0,"lease":1636.0,"lease_cost":669.0,"dividends":0.0,"buybacks":0.0,"equity":93.0,"assets":16908.0,"capex_reported":false}]};

  /* ---------- Engine (pure) ---------- */
  function ratios(r, withLstc) {
    var ebitda = r.op_income !== null ? r.op_income + r.da : r.pretax + r.interest + r.da;
    var capex = r.capex_reported ? r.capex : -r.invest;
    var debt = r.debt + (withLstc ? r.lstc : 0), liquid = r.cash + r.st_inv, pos = ebitda > 0;
    return {
      ebitda: ebitda, ebitda_margin: ebitda / r.revenue, debt: debt,
      leverage: pos ? debt / ebitda : null,
      net_leverage: pos ? (debt - liquid) / ebitda : null,
      lease_adj: ebitda + r.lease_cost > 0 ? (debt + r.lease) / (ebitda + r.lease_cost) : null,
      coverage: pos ? ebitda / r.interest : null,
      fcf: r.cfo - capex, fcf_debt: (r.cfo - capex) / debt, rcf_debt: (r.cfo - r.dividends) / debt,
      liquidity: liquid, debt_with_lstc: r.debt + r.lstc
    };
  }
  function scenario(baseRev, baseCost, varShare, drop, deep, recov, capex, interest, months) {
    months = months || 24; var out = [];
    for (var m = 1; m <= months; m++) {
      var f = m <= deep ? 1 : (m < deep + recov ? 1 - (m - deep) / recov : 0);
      var rev = baseRev * (1 - drop * f);
      var cost = baseCost * (1 - varShare) + baseCost * varShare * rev / baseRev;
      out.push(rev - cost - capex - interest);
    }
    return out;
  }
  function runway(L, flows, funding, months) {
    months = months || 36; var path = [], out = null;
    for (var m = 1; m <= months; m++) {
      L += m <= flows.length ? flows[m - 1] : flows[flows.length - 1];
      L += (funding && funding[m]) || 0;
      path.push(L);
      if (L < 0 && out === null) out = m;
    }
    return { path: path, out: out };
  }
  function waterfall(value, classes) {
    var left = value;
    return classes.map(function (c) {
      var paid = Math.min(c[1], Math.max(left, 0)); left -= paid;
      return [c[0], c[1], paid, c[1] ? paid / c[1] : 1];
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, ratios: ratios, scenario: scenario, runway: runway, waterfall: waterfall };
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
    ".fi-hbar{display:grid;grid-template-columns:7.4em 1fr 4.6em;gap:5px 8px;align-items:center;margin-top:12px;font:500 12px var(--font-mono)}",
    ".fi-hbar .track{position:relative;height:14px;border-radius:4px;background:var(--bg-3,rgba(127,127,127,.08))}",
    ".fi-hbar .fill{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:rgba(var(--phase-rgb),.55)}",
    ".fi-hbar .fill.sel{background:rgb(var(--phase-rgb))}",
    ".fi-hbar .fill.neg{background:var(--red)}",
    ".fi-hbar .v{text-align:right}",
    ".fi-hbar .nm{color:var(--muted)}",
    ".fi-hbar button{all:unset;cursor:pointer;color:var(--text-2)}",
    ".fi-hbar button.on{color:var(--text);font-weight:700}",
    ".fi-src{font:500 11.5px var(--font-mono);color:var(--muted);margin-top:8px;word-break:break-word}",
    ".fi-svg .neg{fill:rgba(239,68,68,.14)}",
    ".fi-svg .zero{stroke:var(--red);stroke-width:1.4;stroke-dasharray:4 4}",
    ".fi-svg .c1{fill:none;stroke:rgb(var(--phase-rgb));stroke-width:2.4}",
    ".fi-svg .c2{fill:none;stroke:rgb(59,130,246);stroke-width:2.4}",
    ".fi-svg .c3{fill:none;stroke:rgb(234,150,8);stroke-width:2.4}",
    ".fi-svg .vline{stroke:var(--text-2);stroke-width:1.2;stroke-dasharray:3 3}",
    ".fi-stack{margin-top:12px;display:grid;gap:8px}",
    ".fi-stack .cls{display:grid;grid-template-columns:9.5em 1fr;gap:8px;align-items:center;font-size:12.5px}",
    ".fi-stack .bar{position:relative;height:18px;border:1px solid var(--border);border-radius:5px;overflow:hidden;background:var(--bg-2)}",
    ".fi-stack .paid{position:absolute;left:0;top:0;bottom:0}",
    ".fi-stack .lab{position:absolute;right:6px;top:0;font:600 11px/18px var(--font-mono);color:var(--text)}",
    "@media (max-width:560px){.fi-hbar{grid-template-columns:6.4em 1fr 4.2em;font-size:11px}.fi-stack .cls{grid-template-columns:1fr}}"
  ].join(""));
  function mm(v) { var a = Math.abs(v), s = v < 0 ? "−$" : "$"; return a >= 10000 ? s + (a / 1000).toFixed(1) + "bn" : s + Math.round(a).toLocaleString("en-US") + "m"; }
  function xx(v) { return v === null ? "n.m." : num(v, 2) + "×"; }
  function pc(v) { return v === null ? "n.m." : num(v * 100, 1) + "%"; }

  /* ======================================================================
     Lab 1: Credit Ratio Dashboard (real 10-K data)
     ====================================================================== */
  function ratioLab() {
    var rows = DATA.rows, label = function (r) { return r.company + " " + r.fy; };
    var METRICS = [
      { k: "leverage", l: "debt / EBITDA", f: xx, lever: true },
      { k: "net_leverage", l: "net debt / EBITDA", f: xx, lever: true },
      { k: "lease_adj", l: "lease-adjusted", f: xx, lever: true },
      { k: "coverage", l: "EBITDA / interest", f: xx },
      { k: "fcf_debt", l: "FCF / debt", f: pc },
      { k: "rcf_debt", l: "RCF / debt", f: pc }
    ];
    var NOTES = {
      "AT&T": "A large investment-grade telecom: steady cash flow and capital spending on networks. Debt fell from 2019 to 2025 after the Time Warner acquisition was unwound, and the dividend was cut.",
      "Charter": "A cable company that runs deliberately close to its leverage target and returns cash through buybacks, not dividends, borrowing more as EBITDA grows.",
      "Delta": "An airline: low leverage in a normal year, but revenue can collapse. In 2020 EBITDA turned negative, so leverage and coverage stop meaning anything and liquidity is what matters.",
      "Hertz": "A rental-car company: most of its debt financed the fleet through asset-backed securities, repaid as cars are sold. EBITDA here is after the depreciation of the cars, so ratios built for an ordinary company mislead."
    };
    var root = MK.mount("demo-ratios",
      `<p class="demo-desc">Credit ratios computed from each company's 10-K, every number pinned to the filing's accession number. Choose a company-year and a measure; the bars compare all nine. EBITDA is operating income plus depreciation and amortization, before any company adjustments.</p>
       <div class="fi-row"><span class="lbl">company-year</span><span class="chips" id="cr-c"></span></div>
       <div class="fi-row"><span class="lbl">measure</span><span class="chips" id="cr-m"></span></div>
       <div class="fi-row"><span class="lbl">Hertz 2020</span><span class="chips" id="cr-l"></span></div>
       <div class="fi-kpis" id="cr-k"></div>
       <div class="fi-hbar" id="cr-b"></div>
       <p class="fi-msg" id="cr-msg" aria-live="polite"></p>
       <p class="fi-src" id="cr-src"></p>`);
    if (!root) return;
    var s = { i: 0, m: "leverage", lstc: false };
    function draw() {
      chipRow(root.querySelector("#cr-c"), rows.map(function (r, i) { return { label: label(r), value: i }; }), function (v) { return v === s.i; }, function (v) { s.i = v; draw(); });
      chipRow(root.querySelector("#cr-m"), METRICS.map(function (m) { return { label: m.l, value: m.k }; }), function (v) { return v === s.m; }, function (v) { s.m = v; draw(); });
      chipRow(root.querySelector("#cr-l"), [{ label: "debt as tagged", value: false }, { label: "add liabilities subject to compromise", value: true }], function (v) { return v === s.lstc; }, function (v) { s.lstc = v; draw(); });
      var r = rows[s.i], x = ratios(r, s.lstc), M = METRICS.filter(function (m) { return m.k === s.m; })[0];
      kpis(root.querySelector("#cr-k"), [["Revenue", mm(r.revenue)], ["EBITDA", mm(x.ebitda)], ["Margin", pc(x.ebitda_margin)], ["Debt", mm(x.debt)],
        ["Cash + ST inv.", mm(x.liquidity)], ["Debt / EBITDA", xx(x.leverage)], ["Net", xx(x.net_leverage)], ["Lease-adj.", xx(x.lease_adj)],
        ["EBITDA / int.", xx(x.coverage)], ["FCF / debt", pc(x.fcf_debt)], ["RCF / debt", pc(x.rcf_debt)]]);
      var vals = rows.map(function (q) { return ratios(q, s.lstc)[s.m]; });
      var finite = vals.filter(function (v) { return v !== null; });
      var hi = Math.max.apply(null, finite.map(Math.abs).concat([M.lever ? 5 : 0.1]));
      root.querySelector("#cr-b").innerHTML = rows.map(function (q, i) {
        var v = vals[i], w = v === null ? 0 : Math.min(100, Math.abs(v) / hi * 100);
        return '<button type="button" class="' + (i === s.i ? "on" : "") + '" data-i="' + i + '">' + label(q) + '</button><span class="track"><span class="fill' + (i === s.i ? " sel" : "") + (v !== null && v < 0 ? " neg" : "") + '" style="width:' + w.toFixed(1) + '%"></span></span><span class="v' + (v === null ? " nm" : "") + '">' + M.f(v) + "</span>";
      }).join("");
      root.querySelectorAll("#cr-b button").forEach(function (b) { b.addEventListener("click", function () { s.i = +b.getAttribute("data-i"); draw(); }); });
      var fv = M.f(x[s.m]), t = label(r) + ": " + M.l + " " + fv + (fv.slice(-1) === "." ? " " : ". ") + NOTES[r.company];
      if (x.ebitda <= 0) t += " EBITDA was negative (" + mm(x.ebitda) + "), so the leverage and coverage ratios are not meaningful.";
      if (r.lstc > 0) t += s.lstc ? " Including the " + mm(r.lstc) + " of liabilities subject to compromise (mostly unsecured notes frozen in bankruptcy), debt is " + mm(r.debt + r.lstc) + "." :
        " Debt as tagged excludes " + mm(r.lstc) + " of liabilities subject to compromise: the unsecured notes moved there when Hertz filed for bankruptcy. Switch them on.";
      if (!r.capex_reported) t += " Hertz buys and sells cars in investing cash flow, so free cash flow here is operating cash flow plus net investing.";
      root.querySelector("#cr-msg").textContent = t;
      root.querySelector("#cr-src").textContent = "Source: " + r.company + " 10-K for fiscal " + r.fy + ", SEC accession " + r.accn + " (XBRL company facts). $m.";
    }
    draw();
  }

  /* ======================================================================
     Lab 2: Liquidity Runway (illustrative stress on Delta's 2019 scale)
     ====================================================================== */
  function runwayLab() {
    var d19 = DATA.rows.filter(function (r) { return r.company === "Delta" && r.fy === 2019; })[0], x19 = ratios(d19, false);
    var REV = d19.revenue / 12, COST = (d19.revenue - x19.ebitda) / 12, CAPEX = d19.capex / 12, INT = d19.interest / 12, START = d19.cash + 3109;
    var root = MK.mount("demo-runway",
      `<p class="demo-desc">An illustrative stress on the scale of Delta's 2019 accounts: monthly revenue ${mm(REV)}, costs before depreciation ${mm(COST)}, capital spending ${mm(CAPEX)} and interest ${mm(INT)}. Starting liquidity is the ${mm(d19.cash)} of cash at the end of 2019 plus the $3,109m undrawn credit line. Choose the shock and the response, and watch how long the cash lasts.</p>
       <div class="fi-sl">${MK.slider("rw-d", "revenue drop (%)", 0, 100, 1, 85)}${MK.slider("rw-m", "months at the bottom", 0, 12, 1, 3)}${MK.slider("rw-r", "months to recover", 1, 36, 1, 18)}${MK.slider("rw-v", "costs that vary with revenue (%)", 0, 100, 5, 50)}${MK.slider("rw-c", "capex cut (%)", 0, 100, 5, 0)}${MK.slider("rw-f", "new funding ($bn)", 0, 30, 0.5, 0)}${MK.slider("rw-t", "funding arrives in month", 1, 24, 1, 2)}</div>
       <svg class="fi-svg" id="rw-svg" viewBox="0 0 600 270" role="img" aria-label="Liquidity month by month"></svg>
       <div class="fi-kpis" id="rw-k"></div>
       <p class="fi-msg" id="rw-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { d: 85, m: 3, r: 18, v: 50, c: 0, f: 0, t: 2 };
    [["rw-d", "d"], ["rw-m", "m"], ["rw-r", "r"], ["rw-v", "v"], ["rw-c", "c"], ["rw-f", "f"], ["rw-t", "t"]].forEach(function (p) {
      MK.bind(root, p[0], function (v) { return p[1] === "f" ? v.toFixed(1) : v; }, function (v) { s[p[1]] = v; draw(); });
    });
    function draw() {
      var flows = scenario(REV, COST, s.v / 100, s.d / 100, s.m, s.r, CAPEX * (1 - s.c / 100), INT, 24);
      var fund = {}; fund[s.t] = s.f * 1000;
      var base = runway(START, flows, null, 24), res = runway(START, flows, fund, 24);
      var need = Math.max(0, -Math.min.apply(null, base.path));
      var svg = root.querySelector("#rw-svg"), WH = size(svg);
      var lo = Math.min(0, Math.min.apply(null, res.path)), hi = Math.max(START, Math.max.apply(null, res.path));
      var yt = ticks(lo / 1000, hi / 1000, 5), F = frame(WH[0], WH[1], 0, 24, yt[0] * 1000, yt[yt.length - 1] * 1000, [0, 6, 12, 18, 24], yt.map(function (v) { return v * 1000; }), function (v) { return v ? "m" + v : "0"; }, function (v) { return (v < 0 ? "\u2212$" : "$") + Math.abs(v / 1000).toFixed(0) + "bn"; });
      var g = F.axes;
      if (lo < 0) g += '<rect class="neg" x="' + F.L + '" y="' + F.Y(0) + '" width="' + (WH[0] - F.L - F.R) + '" height="' + (F.Y(yt[0] * 1000) - F.Y(0)) + '"/>';
      g += '<line class="zero" x1="' + F.L + '" x2="' + (WH[0] - F.R) + '" y1="' + F.Y(0) + '" y2="' + F.Y(0) + '"/>';
      if (s.f > 0) g += '<path class="ghost" d="' + path([[0, START]].concat(base.path.map(function (v, i) { return [i + 1, v]; })), F) + '"/>';
      g += '<path class="main" d="' + path([[0, START]].concat(res.path.map(function (v, i) { return [i + 1, v]; })), F) + '"/>';
      svg.innerHTML = g;
      var burn = flows.filter(function (v) { return v < 0; }).reduce(function (a, b) { return a + b; }, 0);
      kpis(root.querySelector("#rw-k"), [["Month 1 cash flow", mm(flows[0])], ["Total burn", mm(burn)], ["Runs out", res.out === null ? "not in 24m" : "month " + res.out], ["Lowest point", mm(Math.min.apply(null, res.path))], ["Funding needed", mm(need)]]);
      var t = res.out === null ? "Liquidity lasts the full 24 months" + (s.f > 0 ? " with the new funding." : ".") : "Liquidity runs out in month " + res.out + ".";
      t += " Without new money the company would need " + mm(need) + " to stay above zero" + (need > 0 ? ", before any cushion for further shocks." : ".");
      t += " In 2020 Delta's revenue fell 64% for the year; it cut capital spending from $4,936m to $1,899m and raised $22,790m of new long-term debt.";
      root.querySelector("#rw-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 3: Recovery Waterfall (illustrative)
     ====================================================================== */
  function waterLab() {
    var root = MK.mount("demo-water",
      `<p class="demo-desc">An illustrative bankrupt company. The value of the business at emergence is shared among the creditor classes in order of priority: each class is paid in full before the next receives anything. Change the value and the claims; the chart shows each class's recovery for every possible value.</p>
       <div class="fi-sl">${MK.slider("wf-v", "value of the business ($m)", 0, 1500, 10, 600)}${MK.slider("wf-a", "secured claims ($m)", 0, 800, 10, 300)}${MK.slider("wf-b", "senior unsecured ($m)", 0, 800, 10, 400)}${MK.slider("wf-c", "subordinated ($m)", 0, 600, 10, 200)}</div>
       <div class="fi-stack" id="wf-st"></div>
       <svg class="fi-svg" id="wf-svg" viewBox="0 0 600 270" role="img" aria-label="Recovery of each class against the value of the business"></svg>
       <div class="fi-key"><span><i style="background:rgb(var(--phase-rgb))"></i>secured</span><span><i style="background:rgb(59,130,246)"></i>senior unsecured</span><span><i style="background:rgb(234,150,8)"></i>subordinated</span></div>
       <div class="fi-kpis" id="wf-k"></div>
       <p class="fi-msg" id="wf-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { v: 600, a: 300, b: 400, c: 200 };
    [["wf-v", "v"], ["wf-a", "a"], ["wf-b", "b"], ["wf-c", "c"]].forEach(function (p) { MK.bind(root, p[0], function (v) { return v; }, function (v) { s[p[1]] = v; draw(); }); });
    var COL = ["rgb(var(--phase-rgb))", "rgb(59,130,246)", "rgb(234,150,8)"];
    function draw() {
      var cl = [["secured", s.a], ["senior unsecured", s.b], ["subordinated", s.c]], w = waterfall(s.v, cl);
      var total = s.a + s.b + s.c, equity = Math.max(0, s.v - total);
      root.querySelector("#wf-st").innerHTML = w.map(function (q, i) {
        return '<div class="cls"><span>' + q[0] + " · claim $" + q[1] + 'm</span><span class="bar"><span class="paid" style="width:' + (q[1] ? q[3] * 100 : 0).toFixed(1) + "%;background:" + COL[i] + ';opacity:.8"></span><span class="lab">' + (q[3] * 100).toFixed(0) + "%</span></span></div>";
      }).join("") + '<div class="cls"><span>equity (what is left)</span><span class="bar"><span class="lab">$' + equity + "m</span></span></div>";
      var svg = root.querySelector("#wf-svg"), WH = size(svg), F = frame(WH[0], WH[1], 0, 1500, 0, 100, [0, 300, 600, 900, 1200, 1500], [0, 25, 50, 75, 100], function (v) { return "$" + v; }, function (v) { return v + "%"; });
      var g = F.axes, cls = ["c1", "c2", "c3"];
      cl.forEach(function (c, i) {
        var pts = []; for (var v = 0; v <= 1500; v += 10) pts.push([v, waterfall(v, cl)[i][3] * 100]);
        g += '<path class="' + cls[i] + '" d="' + path(pts, F) + '"/>';
      });
      g += '<line class="vline" x1="' + F.X(s.v) + '" x2="' + F.X(s.v) + '" y1="' + F.T + '" y2="' + (WH[1] - F.B) + '"/>';
      svg.innerHTML = g;
      var fulcrum = w.filter(function (q) { return q[3] < 1; })[0];
      kpis(root.querySelector("#wf-k"), [["Total claims", "$" + total + "m"], ["Value", "$" + s.v + "m"], ["Secured", (w[0][3] * 100).toFixed(1) + "%"], ["Senior unsecured", (w[1][3] * 100).toFixed(1) + "%"], ["Subordinated", (w[2][3] * 100).toFixed(1) + "%"], ["Fulcrum", fulcrum ? fulcrum[0] : "none"]]);
      var t = fulcrum ? "The " + fulcrum[0] + " class is the fulcrum: the most senior class not paid in full. In a reorganisation it usually receives most of the new equity, so its holders, not the old shareholders, end up owning the company. " :
        "Every class is paid in full and $" + equity + "m is left for the shareholders, as in Hertz's case in 2021, when used-car prices rose during the bankruptcy. ";
      t += "Recoveries are steps on the chart: a junior class receives nothing until every class above it is whole.";
      root.querySelector("#wf-msg").textContent = t;
    }
    draw(); onResize(draw);
  }

  OG.onReady(function () { ratioLab(); runwayLab(); waterLab(); });
})();
