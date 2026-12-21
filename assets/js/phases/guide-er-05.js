/* ==========================================================================
   Equity Research · Chapter 5 · From Model to Pitch — demos
   Payoff Lab (a port of payoff.py, checked against it), Thesis Monitor and
   Pitch Drill. Northbeam is fictional; its bear, base and bull values are
   ER3's DCFs, and the $14 price and the quarterly paths are hypothetical.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {
 "worlds": [
  {
   "key": "A",
   "story": "The thesis was right. The weak quarter was a customer running down its stock; orders came back, growth returned to the base case and the margin held. The price moved towards the base-case value.",
   "growth": [
    2.0,
    5.0,
    7.5,
    9.0,
    9.5,
    9.0,
    8.5,
    9.0
   ],
   "gm": [
    39.2,
    39.6,
    40.0,
    40.1,
    40.3,
    40.2,
    40.4,
    40.3
   ],
   "price": [
    14.3,
    15.2,
    16.4,
    17.6,
    18.9,
    19.8,
    20.6,
    21.5
   ]
  },
  {
   "key": "B",
   "story": "The thesis was wrong. The lost orders went to a competitor with a cheaper product, and Northbeam cut prices to keep the rest. Growth never came back and the margin broke through 38% in quarter 3: the kill criterion said sell at $12.20.",
   "growth": [
    1.0,
    0.5,
    -1.0,
    1.5,
    2.0,
    1.0,
    1.5,
    2.0
   ],
   "gm": [
    38.6,
    38.2,
    37.6,
    37.4,
    37.2,
    37.3,
    37.0,
    37.1
   ],
   "price": [
    13.6,
    13.1,
    12.2,
    11.8,
    11.2,
    10.9,
    10.6,
    10.4
   ]
  },
  {
   "key": "C",
   "story": "The thesis was right, but the path was noisy. The first quarter was worse than the one that made the stock cheap, and the price fell further. Growth then recovered above the base case. Anyone who sold on the first bad quarter, before the evidence the thesis depended on had arrived, missed the recovery.",
   "growth": [
    -1.0,
    4.0,
    3.0,
    8.0,
    10.0,
    11.0,
    10.5,
    11.0
   ],
   "gm": [
    38.8,
    38.9,
    39.4,
    40.2,
    41.0,
    41.5,
    41.6,
    41.8
   ],
   "price": [
    12.9,
    12.5,
    13.8,
    16.0,
    18.4,
    20.5,
    22.0,
    23.2
   ]
  },
  {
   "key": "D",
   "story": "Growth recovered, but the margin eroded slowly as a new competitor forced price cuts. Every quarter looked acceptable on growth, which is the measure the market watched. The margin crossed the 38% kill line in quarter 5, at $14.40; holding on cost a further 16%.",
   "growth": [
    6.0,
    8.0,
    8.5,
    8.0,
    7.5,
    7.0,
    7.0,
    6.5
   ],
   "gm": [
    39.5,
    39.0,
    38.6,
    38.3,
    37.9,
    37.6,
    37.2,
    37.0
   ],
   "price": [
    14.5,
    15.3,
    15.6,
    15.2,
    14.4,
    13.5,
    12.8,
    12.1
   ]
  }
 ],
 "questions": [
  {
   "q": "Pitch me the stock in two minutes.",
   "c": [
    "The company in one sentence: what it sells and to whom",
    "Your view and the value against the price, as a range",
    "What the market believes (the price's implied expectations)",
    "Why you disagree, in two or three points with evidence",
    "The catalyst and when",
    "The main risk and what would make you wrong"
   ]
  },
  {
   "q": "What does the market believe, and why is it wrong?",
   "c": [
    "The expectation implied by the price (a reverse DCF number)",
    "The specific point of disagreement",
    "Evidence for your view, not opinion",
    "Why the evidence is not yet in the price"
   ]
  },
  {
   "q": "What is your downside?",
   "c": [
    "The bear-case value and how you got it",
    "The probability you give it, and why",
    "What would have to happen to get there",
    "The loss from today's price, in per cent"
   ]
  },
  {
   "q": "Why hasn't the market already priced this in?",
   "c": [
    "A concrete reason: a short-term problem, neglect, complexity, forced sellers",
    "Evidence that the reason applies here",
    "Not 'the market is irrational'",
    "What will make others see it (the catalyst)"
   ]
  },
  {
   "q": "What would make you sell?",
   "c": [
    "Written kill criteria tied to the thesis KPIs",
    "Thresholds and timing",
    "Selling at value as well as on failure",
    "How you would tell noise from a broken thesis"
   ]
  },
  {
   "q": "Walk me through your valuation.",
   "c": [
    "The method and why it suits the company",
    "The three assumptions that matter most, with sources",
    "The cross-check (multiples or economic profit)",
    "The sensitivity of value to the cost of capital and growth"
   ]
  },
  {
   "q": "What is the biggest risk?",
   "c": [
    "A risk specific to this company, not 'the economy'",
    "Its effect on value, quantified",
    "How you will monitor it",
    "Whether the price already reflects it"
   ]
  },
  {
   "q": "How do you know the earnings are real?",
   "c": [
    "Cash conversion over several years",
    "Working-capital days and revenue recognition",
    "Capitalisation and reserves",
    "Non-GAAP adjustments you rejected"
   ]
  },
  {
   "q": "Who is selling it to you, and why?",
   "c": [
    "The likely sellers (funds with a short horizon, index changes, disappointed growth investors)",
    "Why their reason to sell is not a reason the business is worse",
    "What they might know that you do not"
   ]
  },
  {
   "q": "What is the catalyst?",
   "c": [
    "A specific event (results, product launch, capital return, contract renewal)",
    "Its approximate timing",
    "How it changes what the market believes",
    "What happens to the thesis if it is delayed"
   ]
  },
  {
   "q": "Tell me about management and capital allocation.",
   "c": [
    "Track record against what they promised",
    "How they are paid, and on which measures",
    "Return on capital against the cost of capital",
    "Use of cash: investment, acquisitions, buybacks, dividends"
   ]
  },
  {
   "q": "How sensitive is your value to the cost of capital?",
   "c": [
    "Value at one point higher and lower",
    "Why your cost of capital is reasonable (sources)",
    "Whether the thesis survives the higher rate"
   ]
  },
  {
   "q": "What did you get wrong in your first version of the model?",
   "c": [
    "A real error, named honestly",
    "How you found it (a check, a peer comparison, a filing)",
    "What you changed in your process"
   ]
  },
  {
   "q": "How does it compare with its closest competitor?",
   "c": [
    "Growth, margins and return on capital side by side",
    "Why the differences exist",
    "Whether the valuation gap is justified"
   ]
  }
 ],
 "entry": 14.0,
 "kill": {
  "gm": 38.0,
  "growth": 5.0,
  "grace": 2
 }
};

  /* ---------- Engine (pure) ---------- */
  function payoff(c, price, ke, years) {
    if (ke === undefined) ke = 0.095; if (years === undefined) years = 2;
    var pBase = 1 - c.p_bear - c.p_bull;
    if (Math.min(c.p_bear, c.p_bull, pBase) < -1e-12) return null;
    var ev = c.p_bear * c.bear + pBase * c.base + c.p_bull * c.bull;
    var up = c.bull - price, down = price - c.bear;
    var be = c.p_bear + (ev - price) / (c.base - c.bear);
    return {
      ev: ev, ret: ev / price - 1, upside: c.bull / price - 1, downside: c.bear / price - 1,
      ratio: down > 0 ? up / down : Infinity,
      breakeven_bear: (be >= 0 && be <= c.p_bear + pBase) ? be : null,
      annual: Math.pow(ev * Math.pow(1 + ke, years) / price, 1 / years) - 1, p_base: pBase
    };
  }
  function brier(f, o) { var s = 0; for (var i = 0; i < f.length; i++) s += (f[i] - o[i]) * (f[i] - o[i]); return s / f.length; }

  // Thesis Monitor: does quarter q (1-based) break a kill criterion?
  function band(kind, v) {
    if (kind === "gm") return v >= 39 ? "ok" : v >= DATA.kill.gm ? "watch" : "broken";
    return v >= 7 ? "ok" : v >= DATA.kill.growth ? "watch" : "below";
  }
  function breaks(w, q) {
    var i = q - 1, K = DATA.kill;
    if (w.gm[i] < K.gm) return "gross margin " + w.gm[i].toFixed(1) + "% is below " + K.gm + "%";
    if (q > K.grace + 1 && w.growth[i] < K.growth && w.growth[i - 1] < K.growth) return "growth below " + K.growth + "% for two quarters in a row";
    return null;
  }
  function ruleExit(w) { for (var q = 1; q <= 8; q++) if (breaks(w, q)) return q; return null; }
  // P&L per share bought at entry: actions[q-1] in {hold, add, trim, exit}, traded at that quarter's price
  function trade(w, actions) {
    var units = 1, cash = -DATA.entry;
    for (var q = 1; q <= actions.length; q++) {
      var px = w.price[q - 1], a = actions[q - 1], nu = units;
      if (a === "add") nu = Math.min(2, units + 0.5); else if (a === "trim") nu = Math.max(0, units - 0.5); else if (a === "exit") nu = 0;
      cash -= (nu - units) * px; units = nu;
    }
    var last = w.price[actions.length - 1];
    return { units: units, pnl: cash + units * last };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, payoff: payoff, brier: brier, breaks: breaks, ruleExit: ruleExit, trade: trade, band: band };
    return;
  }

  /* ======================================================================
     Shared styles and helpers
     ====================================================================== */
  MK.css([
    ".er-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 8px}",
    ".er-row .lbl{font-size:12px;color:var(--muted);min-width:7.5em;font-family:var(--font-mono);letter-spacing:.04em;text-transform:uppercase}",
    ".er-msg{font-size:13.5px;color:var(--text-2);margin:12px 0 0;line-height:1.6}",
    ".er-sl{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:4px 18px}",
    ".er-scroll{overflow-x:auto;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".er-t{width:100%;border-collapse:collapse;font-size:12.5px}",
    ".er-t th{font-weight:600;color:var(--muted);font-size:10.5px;text-align:right;padding:6px 8px;font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}",
    ".er-t th:first-child{text-align:left}",
    ".er-t td{padding:4px 8px;border-top:1px solid var(--border);text-align:right;font-family:var(--font-mono);white-space:nowrap}",
    ".er-t td:first-child{text-align:left;font-family:inherit}",
    ".er-t td.ok{background:rgba(16,185,129,.14)}",
    ".er-t td.watch{background:rgba(234,179,8,.18)}",
    ".er-t td.below,.er-t td.broken{background:rgba(239,68,68,.16);font-weight:700}",
    ".er-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:12px}",
    ".er-kpi{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2)}",
    ".er-kpi span{display:block;font:600 10.5px/1.3 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".er-kpi b{display:block;font:600 17px/1.3 var(--font-mono);margin-top:4px}",
    ".er-line{position:relative;height:88px;margin:30px 8px 4px}",
    ".er-line .ax{position:absolute;left:0;right:0;top:34px;height:2px;background:var(--border)}",
    ".er-line .mk{position:absolute;top:22px;width:2px;height:26px;transform:translateX(-1px)}",
    ".er-line .mk span{position:absolute;left:50%;transform:translateX(-50%);font:500 10.5px/1.2 var(--font-mono);white-space:nowrap;color:var(--text-2)}",
    ".er-line .mk.t span{top:-18px}.er-line .mk.b span{top:30px}",
    ".er-line .bear{background:var(--red)}.er-line .base{background:rgb(var(--phase-rgb))}.er-line .bull{background:rgb(16,185,129)}",
    ".er-line .px{background:var(--text);width:3px}.er-line .ev{background:rgb(96,165,250);width:3px}",
    ".er-q{font:600 16px/1.45 var(--font-text,inherit);margin:4px 0 10px}",
    ".er-ck{display:grid;gap:6px;margin:8px 0}",
    ".er-ck label{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;line-height:1.45;cursor:pointer}",
    ".er-ck input{margin-top:3px}",
    ".er-timer{font:600 22px/1 var(--font-mono);min-width:4.5em}",
    ".er-timer.late{color:var(--red)}",
    "@media (max-width:720px){.er-sl{grid-template-columns:1fr}.er-t{font-size:12px}}"
  ].join(""));

  function pct(v, dp) { return (v * 100).toFixed(dp === undefined ? 1 : dp) + "%"; }
  function spct(v, dp) { return (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(dp === undefined ? 1 : dp) + "%"; }
  function usd(v) { return (v < 0 ? "−$" : "$") + Math.abs(v).toFixed(2); }
  function kpis(el, list) { el.innerHTML = list.map(function (q) { return '<div class="er-kpi"><span>' + q[0] + "</span><b>" + q[1] + "</b></div>"; }).join(""); }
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
     Lab 1: Payoff Lab
     ====================================================================== */
  function payoffLab() {
    var root = MK.mount("demo-payoff",
      `<p class="demo-desc">Northbeam's bear, base and bull values come from ER3's DCFs. Set the price and the probability of each scenario (the base case gets what is left), and see the expected value, the skew between upside and downside, and how wrong your probabilities could be before the idea stops working.</p>
       <div class="er-sl">${MK.slider("po-px", "share price ($)", 8, 30, 0.5, 14)}${MK.slider("po-pb", "probability of bear (%)", 0, 100, 5, 30)}${MK.slider("po-pu", "probability of bull (%)", 0, 100, 5, 20)}${MK.slider("po-yr", "years for the gap to close", 1, 5, 1, 2)}</div>
       <div class="er-sl">${MK.slider("po-vb", "bear value ($)", 4, 20, 0.01, 10.21)}${MK.slider("po-vm", "base value ($)", 10, 30, 0.01, 18.48)}${MK.slider("po-vu", "bull value ($)", 14, 40, 0.01, 24.09)}</div>
       <div class="er-line" id="po-line" aria-hidden="true"></div>
       <div class="er-kpis" id="po-k"></div>
       <p class="er-msg" id="po-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { px: 14, pb: 30, pu: 20, yr: 2, vb: 10.21, vm: 18.48, vu: 24.09 };
    function f2(v) { return (+v).toFixed(2); }
    MK.bind(root, "po-px", function (v) { return (+v).toFixed(1); }, function (v) { s.px = v; draw(); });
    MK.bind(root, "po-pb", function (v) { return v + "%"; }, function (v) { s.pb = v; draw(); });
    MK.bind(root, "po-pu", function (v) { return v + "%"; }, function (v) { s.pu = v; draw(); });
    MK.bind(root, "po-yr", function (v) { return v; }, function (v) { s.yr = v; draw(); });
    MK.bind(root, "po-vb", f2, function (v) { s.vb = v; draw(); });
    MK.bind(root, "po-vm", f2, function (v) { s.vm = v; draw(); });
    MK.bind(root, "po-vu", f2, function (v) { s.vu = v; draw(); });
    function draw() {
      var k = root.querySelector("#po-k"), msg = root.querySelector("#po-msg"), line = root.querySelector("#po-line");
      if (!(s.vb < s.vm && s.vm < s.vu)) { kpis(k, []); line.innerHTML = ""; msg.textContent = "The bear value must be below the base and the base below the bull."; return; }
      var r = payoff({ bear: s.vb, base: s.vm, bull: s.vu, p_bear: s.pb / 100, p_bull: s.pu / 100 }, s.px, 0.095, s.yr);
      if (!r) { kpis(k, []); line.innerHTML = ""; msg.textContent = "The bear and bull probabilities add up to more than 100%. Lower one of them."; return; }
      var lo = Math.min(s.vb, s.px) * 0.9, hi = Math.max(s.vu, s.px) * 1.05;
      function x(v) { return (100 * (v - lo) / (hi - lo)).toFixed(2) + "%"; }
      line.innerHTML = '<div class="ax"></div>' +
        [["bear", s.vb, "t", "bear " + usd(s.vb)], ["base", s.vm, "t", "base " + usd(s.vm)], ["bull", s.vu, "t", "bull " + usd(s.vu)],
         ["px", s.px, "b", "price " + usd(s.px)], ["ev", r.ev, "b", "expected " + usd(r.ev)]]
          .map(function (m) { return '<div class="mk ' + m[0] + " " + m[2] + '" style="left:' + x(m[1]) + '"><span>' + m[3] + "</span></div>"; }).join("");
      // move a label to the next row out if it would overlap its neighbour
      ["t", "b"].forEach(function (row) {
        var placed = [];
        [].slice.call(line.querySelectorAll(".mk." + row + " span")).sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; }).forEach(function (sp) {
          var r = sp.getBoundingClientRect(), lvl = 0;
          while (placed.some(function (q) { return q.lvl === lvl && r.left < q.right + 6; })) lvl++;
          placed.push({ lvl: lvl, right: r.right });
          if (lvl) sp.style.top = (row === "t" ? -18 - 15 * lvl : 30 + 15 * lvl) + "px";
        });
      });
      kpis(k, [["Base probability", pct(r.p_base, 0)], ["Expected value", usd(r.ev)], ["Expected return", spct(r.ret)], ["Upside to bull", spct(r.upside)],
        ["Downside to bear", spct(r.downside)], ["Up ÷ down", isFinite(r.ratio) ? r.ratio.toFixed(2) : "no downside"],
        ["Break-even bear prob.", r.breakeven_bear === null ? "none" : pct(r.breakeven_bear, 0)], ["Per year over " + s.yr + (s.yr > 1 ? " yrs" : " yr"), spct(r.annual)]]);
      var t;
      if (r.ret <= 0) t = "At this price the expected value is below the price: the idea does not work even if your probabilities are right.";
      else if (r.breakeven_bear === null) t = "Even a 100% chance of the bear case leaves the expected value above the price: the price is below your bear value. Check the bear case before believing it.";
      else t = "The idea works as long as the bear case is less likely than " + pct(r.breakeven_bear, 0) + " (taking probability from the base case). You have assumed " + s.pb + "%: the margin for error is " + Math.round(r.breakeven_bear * 100 - s.pb) + " points.";
      t += r.ratio >= 2 ? " Upside is more than twice the downside: an asymmetric payoff." : r.ratio < 1 ? " Downside is larger than upside: you need high confidence to own it." : "";
      t += " If the gap takes " + s.yr + (s.yr > 1 ? " years" : " year") + " to close while value grows at a 9.5% cost of equity, the expected return is " + spct(r.annual) + " a year.";
      msg.textContent = t;
    }
    draw();
  }

  /* ======================================================================
     Lab 2: Thesis Monitor
     ====================================================================== */
  var ACTS = [["hold", "hold"], ["add", "add ½"], ["trim", "trim ½"], ["exit", "exit"]];
  function monitorLab() {
    var root = MK.mount("demo-monitor",
      `<p class="demo-desc">You bought Northbeam at a hypothetical $14 on the thesis of ER5.1. Your written kill criteria: sell if the gross margin falls below 38% in any quarter, or if revenue growth stays below 5% for two quarters in a row once the first two quarters (the recovery period) are over. Pick one of four possible futures, then decide after each quarter's results. The futures are not labelled: you learn which one you were in at the end.</p>
       <div class="er-row"><span class="lbl">future</span><span class="chips" id="mo-w"></span></div>
       <div class="er-scroll"><table class="er-t" id="mo-t"></table></div>
       <div class="er-row" style="margin-top:10px"><span class="lbl" id="mo-lbl">quarter 1</span><span class="chips" id="mo-a"></span></div>
       <div class="er-kpis" id="mo-k"></div>
       <p class="er-msg" id="mo-msg" aria-live="polite"></p>`);
    if (!root) return;
    var wi = 0, acts = [];
    function draw() {
      var w = DATA.worlds[wi], n = acts.length, done = n === 8 || (n > 0 && acts[n - 1] === "exit");
      chipRow(root.querySelector("#mo-w"), DATA.worlds.map(function (x, i) { return { label: "future " + (i + 1), value: i }; }), function (v) { return v === wi; }, function (v) { wi = v; acts = []; draw(); });
      var shown = Math.min(8, done ? 8 : n + 1);
      var head = "<thead><tr><th>Quarter</th>" + w.growth.map(function (_, i) { return "<th>Q" + (i + 1) + "</th>"; }).join("") + "</tr></thead>";
      function rowOf(label, key, fmt) {
        return "<tr><td>" + label + "</td>" + w[key].map(function (v, i) {
          if (i >= shown) return "<td>·</td>";
          var cls = key === "price" ? "" : band(key, v);
          return '<td class="' + cls + '">' + fmt(v) + "</td>";
        }).join("") + "</tr>";
      }
      var actRow = "<tr><td>Your action</td>" + w.growth.map(function (_, i) { return "<td>" + (acts[i] ? ACTS.filter(function (a) { return a[0] === acts[i]; })[0][1] : "") + "</td>"; }).join("") + "</tr>";
      var killRow = "<tr><td>Kill criterion</td>" + w.growth.map(function (_, i) { return "<td>" + (i < shown ? (breaks(w, i + 1) ? "⚑" : "–") : "") + "</td>"; }).join("") + "</tr>";
      root.querySelector("#mo-t").innerHTML = head + "<tbody>" + rowOf("Revenue growth", "growth", function (v) { return v.toFixed(1) + "%"; }) +
        rowOf("Gross margin", "gm", function (v) { return v.toFixed(1) + "%"; }) + rowOf("Share price", "price", function (v) { return "$" + v.toFixed(2); }) + killRow + actRow + "</tbody>";
      var actHolder = root.querySelector("#mo-a"), lbl = root.querySelector("#mo-lbl"), k = root.querySelector("#mo-k"), msg = root.querySelector("#mo-msg");
      if (!done) {
        lbl.textContent = "after Q" + (n + 1);
        chipRow(actHolder, ACTS.map(function (a) { return { label: a[1], value: a[0] }; }), function () { return false; }, function (v) { acts.push(v); draw(); });
        var br = breaks(w, n + 1);
        kpis(k, [["Quarter", (n + 1) + " of 8"], ["Price", usd(w.price[n])], ["Position", trade(w, acts.concat(["hold"])).units + " ×"]]);
        msg.textContent = br ? "Quarter " + (n + 1) + ": the kill criterion is hit (" + br + "). You wrote down what you would do in this case before you bought." :
          "Quarter " + (n + 1) + ": no kill criterion is hit. Is the evidence telling you something the criteria do not, or is it noise?";
        return;
      }
      lbl.textContent = "result";
      actHolder.innerHTML = '<button type="button" class="chip" id="mo-again">play this future again</button>';
      root.querySelector("#mo-again").addEventListener("click", function () { acts = []; draw(); });
      var you = trade(w, acts.concat(Array(8 - acts.length).fill("hold"))).pnl;
      var hold = w.price[7] - DATA.entry, re = ruleExit(w), rule = (re ? w.price[re - 1] : w.price[7]) - DATA.entry;
      kpis(k, [["You", usd(you)], ["Buy and hold", usd(hold)], ["Kill rule", usd(rule)], ["Rule exit", re ? "Q" + re : "never"]]);
      msg.textContent = "Future " + (wi + 1) + ": " + w.story + " Results are per share bought at $14; adding and trimming trade half a share at that quarter's price. Compare your decisions with the written rule: where you overrode it, were you responding to evidence about the thesis, or to the price?";
    }
    draw();
  }

  /* ======================================================================
     Lab 3: Pitch Drill
     ====================================================================== */
  function drillLab() {
    var root = MK.mount("demo-drill",
      `<p class="demo-desc">Interview questions about a stock pitch. Draw one, answer it aloud about your own company before the timer runs out, then tick what your answer covered. The checklist is what a strong answer contains, not a script.</p>
       <div class="er-row"><button type="button" class="chip" id="dr-next">draw a question</button><span class="chips" id="dr-len"></span><span class="er-timer" id="dr-time" aria-live="off">–</span><button type="button" class="chip" id="dr-go">start timer</button></div>
       <p class="er-q" id="dr-q"></p>
       <div class="er-ck" id="dr-ck"></div>
       <div class="er-kpis" id="dr-k"></div>
       <p class="er-msg" id="dr-msg" aria-live="polite"></p>`);
    if (!root) return;
    var Q = DATA.questions, order = [], qi = -1, len = 60, left = 0, timer = null, scores = {};
    function shuffle() { order = Q.map(function (_, i) { return i; }); for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; } }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function showTime() { var el = root.querySelector("#dr-time"); el.textContent = left > 0 || timer ? Math.floor(left / 60) + ":" + ("0" + left % 60).slice(-2) : "–"; el.classList.toggle("late", timer !== null && left <= 10); }
    function lens() { chipRow(root.querySelector("#dr-len"), [{ label: "60 s", value: 60 }, { label: "120 s", value: 120 }], function (v) { return v === len; }, function (v) { len = v; lens(); }); }
    function score() {
      var boxes = root.querySelectorAll("#dr-ck input"), got = 0; boxes.forEach(function (b) { if (b.checked) got++; });
      if (qi >= 0) scores[qi] = got / boxes.length;
      var keys = Object.keys(scores), avg = keys.reduce(function (s, k) { return s + scores[k]; }, 0) / (keys.length || 1);
      kpis(root.querySelector("#dr-k"), [["This answer", qi >= 0 ? got + " of " + boxes.length : "–"], ["Questions tried", keys.length + " of " + Q.length], ["Average coverage", keys.length ? pct(avg, 0) : "–"]]);
    }
    function next() {
      stop(); if (!order.length) shuffle(); qi = order.shift(); left = 0; showTime();
      var q = Q[qi];
      root.querySelector("#dr-q").textContent = "“" + q.q + "”";
      root.querySelector("#dr-ck").innerHTML = q.c.map(function (c, i) { return '<label><input type="checkbox" data-i="' + i + '"> <span>' + c + "</span></label>"; }).join("");
      root.querySelectorAll("#dr-ck input").forEach(function (b) { b.addEventListener("change", score); });
      root.querySelector("#dr-msg").textContent = "Answer aloud, then tick each point you covered. Unticked points are what to add next time.";
      score();
    }
    root.querySelector("#dr-next").addEventListener("click", next);
    root.querySelector("#dr-go").addEventListener("click", function () {
      if (qi < 0) next();
      stop(); left = len; showTime();
      timer = setInterval(function () { left--; showTime(); if (left <= 0) { stop(); showTime(); root.querySelector("#dr-msg").textContent = "Time. Now tick what your answer covered."; } }, 1000);
    });
    lens(); score();
    root.querySelector("#dr-q").textContent = "Press “draw a question” to begin.";
  }

  OG.onReady(function () { payoffLab(); monitorLab(); drillLab(); });
})();
