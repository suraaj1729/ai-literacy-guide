/* ==========================================================================
   Observability · Chapter 1 · Signals, SLOs and Alerting — demos
   Error Budget Calculator: budget = (1 − SLO) × period × traffic; a burn rate
   b spends the budget in period / b; the threshold that spends a fraction f in
   a window w is f × period / w (SRE Workbook, chapter 5).
   Burn-Rate Alert Simulator: one week of per-minute traffic (1,000 req/min,
   0.05% baseline errors, Poisson noise) with an incident on day 4, evaluated
   every minute against three rules, including the Workbook's multi-window,
   multi-burn-rate alert (14.4 over 1 h and 5 min, 6 over 6 h and 30 min,
   1 over 3 days and 6 h).
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Error budgets and burn rates (pure) ---------- */
  var DAY = 1440;                       // minutes
  function budget(slo, periodDays, reqPerMin) {
    var bad = 1 - slo, minutes = periodDays * DAY;
    return { badFraction: bad, badMinutes: bad * minutes, badRequests: bad * minutes * reqPerMin, totalRequests: minutes * reqPerMin };
  }
  /* Burn rate that spends `fraction` of the budget in `windowMin` minutes of a period of `periodDays`. */
  function burnFor(fraction, windowMin, periodDays) { return fraction * periodDays * DAY / windowMin; }
  /* Minutes until the whole budget is gone at burn rate b. */
  function exhaustMin(b, periodDays) { return periodDays * DAY / b; }

  /* ---------- Burn-rate alert simulator (pure, minute resolution) ---------- */
  var SIM_DAYS = 7, START = 4 * DAY;    // 4 quiet days first, so the 3-day windows are full
  var SCEN = {
    outage:  { label: "Full outage: 100% errors for 20 min", ratio: 1, dur: 20 },
    deploy:  { label: "Bad deploy: 2% errors for 3 h", ratio: 0.02, dur: 180 },
    slow:    { label: "Slow burn: 0.3% errors for 2 days", ratio: 0.003, dur: 2 * DAY },
    blip:    { label: "Blip: 5% errors for 3 min", ratio: 0.05, dur: 3 },
    quiet:   { label: "Quiet week: baseline noise only", ratio: 0, dur: 0 }
  };
  /* Poisson draw (Knuth for small means, normal approximation above 30). */
  function poisson(mean, r) {
    if (mean > 30) { var u = 1 - r(), v = r(); return Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v))); }
    var L = Math.exp(-mean), k = 0, p = 1;
    do { k++; p *= r(); } while (p > L);
    return k - 1;
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /* One week of traffic: per-minute requests and errors. Baseline error ratio 0.05% (half the 0.1% budget). */
  function traffic(key, seed, reqPerMin, baseRatio) {
    var sc = SCEN[key], r = rng(seed || 7), n = SIM_DAYS * DAY, req = new Float64Array(n), err = new Float64Array(n);
    reqPerMin = reqPerMin || 1000; baseRatio = baseRatio == null ? 0.0005 : baseRatio;
    for (var i = 0; i < n; i++) {
      req[i] = reqPerMin;
      var inc = i >= START && i < START + sc.dur, ratio = inc ? Math.max(sc.ratio, baseRatio) : baseRatio;
      err[i] = Math.min(reqPerMin, inc && sc.ratio >= 1 ? reqPerMin : poisson(reqPerMin * ratio, r));
    }
    return { req: req, err: err, start: START, end: START + sc.dur, n: n };
  }
  function prefix(a) { var p = new Float64Array(a.length + 1); for (var i = 0; i < a.length; i++) p[i + 1] = p[i] + a[i]; return p; }
  /* Error ratio over the `w` minutes ending at minute i (inclusive). */
  function ratioOver(P, i, w) { var a = Math.max(0, i + 1 - w), e = P.e[i + 1] - P.e[a], q = P.q[i + 1] - P.q[a]; return q > 0 ? e / q : 0; }
  var STRATS = {
    threshold: { label: "Error ratio over 10 min > 0.1% (the SLO itself)", short: "Static: 10 min ratio > SLO",
      rules: function (slo) { return [{ sev: "page", long: 10, short: 0, burn: 1 }]; } },
    single: { label: "Burn rate over 1 h > 14.4 (single window)", short: "Single window: 1 h > 14.4",
      rules: function () { return [{ sev: "page", long: 60, short: 0, burn: 14.4 }]; } },
    mwmb: { label: "Multi-window, multi-burn-rate (SRE Workbook)", short: "Multi-window multi-burn",
      rules: function () { return [{ sev: "page", long: 60, short: 5, burn: 14.4 }, { sev: "page", long: 360, short: 30, burn: 6 }, { sev: "ticket", long: 3 * DAY, short: 360, burn: 1 }]; } }
  };
  /* Evaluate a strategy every minute. Returns firing episodes per severity and the burn traces for the chart. */
  function evaluate(tr, stratKey, slo) {
    var P = { e: prefix(tr.err), q: prefix(tr.req) }, bad = 1 - slo, rules = STRATS[stratKey].rules(slo);
    var sev = { page: [], ticket: [] }, on = { page: -1, ticket: -1 };
    for (var i = 0; i < tr.n; i++) {
      var firing = { page: false, ticket: false };
      rules.forEach(function (ru) {
        if (i + 1 < ru.long) return;                              // window not yet full
        var ok = ratioOver(P, i, ru.long) / bad > ru.burn;
        if (ok && ru.short) ok = ratioOver(P, i, ru.short) / bad > ru.burn;
        if (ok) firing[ru.sev] = true;
      });
      ["page", "ticket"].forEach(function (s) {
        if (firing[s] && on[s] < 0) on[s] = i;
        if (!firing[s] && on[s] >= 0) { sev[s].push([on[s], i]); on[s] = -1; }
      });
    }
    ["page", "ticket"].forEach(function (s) { if (on[s] >= 0) sev[s].push([on[s], tr.n]); });
    return sev;
  }
  /* Summarise against the incident: detection delay, reset delay after the incident ends, and false alarms. */
  function summarise(tr, sev, slo) {
    var out = {}, P = { e: prefix(tr.err), q: prefix(tr.req) };
    ["page", "ticket"].forEach(function (s) {
      var eps = sev[s], hit = null, falses = 0;
      eps.forEach(function (ep) {
        var related = tr.end > tr.start && ep[0] >= tr.start && ep[0] < tr.end + 6 * 60;
        if (related && !hit) hit = ep; else if (!related) falses++;
        else if (related) { /* a second episode for the same incident: flapping */ hit.flaps = (hit.flaps || 0) + 1; }
      });
      out[s] = { episodes: eps.length, falses: falses, detect: hit ? hit[0] - tr.start : null, resetAfterEnd: hit ? hit[1] - tr.end : null, flaps: hit ? hit.flaps || 0 : 0 };
    });
    var incErr = P.e[tr.end] - P.e[tr.start], periodBudget = (1 - slo) * 30 * DAY * tr.req[0];
    out.budgetUsed = tr.end > tr.start ? incErr / periodBudget : 0;
    out.budgetUsedBeforePage = out.page.detect != null ? (P.e[tr.start + out.page.detect + 1] - P.e[tr.start]) / periodBudget : null;
    return out;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { budget: budget, burnFor: burnFor, exhaustMin: exhaustMin, SCEN: SCEN, STRATS: STRATS, traffic: traffic, evaluate: evaluate, summarise: summarise }; return; }

  MK.css([
    ".ob-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ob-row .lbl{font-size:12.5px;color:var(--muted);min-width:6.5em}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0}",
    "#demo-budget .readout b,#demo-burn .readout b{overflow-wrap:anywhere}",
    ".ob-table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}",
    ".ob-table th,.ob-table td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:right;font-variant-numeric:tabular-nums}",
    ".ob-table th:first-child,.ob-table td:first-child{text-align:left}",
    ".ob-table th{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:600}",
    ".ob-table tr.sel td{background:rgba(var(--phase-rgb),.10)}",
    ".ob-chart{width:100%;height:auto;display:block;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".ob-chart text{font-family:var(--font-mono);font-size:10.5px;fill:var(--muted)}",
    ".ob-legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:6px}",
    ".ob-legend i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:5px;vertical-align:3px}",
    ".ob-legend i.box{height:10px;width:10px;vertical-align:-1px}",
    "@media (max-width:640px){.ob-table{font-size:12px}.ob-table th,.ob-table td{padding:5px 4px}}"
  ]);
  function fmtMin(m) {
    if (m == null) return "—";
    if (m < 1) return "under 1 min";
    if (m < 120) return Math.round(m) + " min";
    if (m < 2 * DAY) return (m / 60).toFixed(1) + " h";
    return (m / DAY).toFixed(1) + " days";
  }
  function num(x) { return x >= 100 ? Math.round(x).toLocaleString("en-US") : x >= 10 ? x.toFixed(1) : x.toFixed(2); }
  function pctS(x) { var p = x * 100; return (p >= 10 ? p.toFixed(1) : p >= 1 ? p.toFixed(2) : p >= 0.01 ? p.toFixed(3) : p.toFixed(4)).replace(/\.?0+$/, "") + "%"; }

  /* ======================================================================
     Error Budget Calculator
     ====================================================================== */
  function budgetLab() {
    var root = MK.mount("demo-budget",
      `<p class="demo-desc">Choose an SLO, a period and your traffic. The calculator gives the error budget in requests and in minutes of full outage, how long the budget lasts at each burn rate, and, for an alert you design ("page when X% of the budget is spent in a window of W"), the burn-rate threshold and the error ratio it corresponds to.</p>
       <div class="ob-row"><span class="lbl">SLO</span><span id="eb-s"></span></div>
       <div class="ob-row"><span class="lbl">period</span><span id="eb-p"></span></div>
       <div>${MK.slider("eb-r", "traffic (requests per second)", 1, 2000, 1, 200)}</div>
       <div class="readout"><div><span>allowed bad requests</span><b id="eb-n" class="hl"></b></div><div><span>of all requests</span><b id="eb-t"></b></div><div><span>as full outage</span><b id="eb-m"></b></div><div><span>burn rate of a full outage</span><b id="eb-o"></b></div></div>
       <div class="table-wrap"><table class="ob-table" id="eb-tab"></table></div>
       <h5 style="margin:16px 0 6px">Design an alert</h5>
       <div class="demo-split"><div>${MK.slider("eb-f", "budget spent (%)", 0.5, 20, 0.5, 2)}</div><div>${MK.slider("eb-w", "in a window of (hours)", 0.25, 72, 0.25, 1)}</div></div>
       <div class="readout"><div><span>burn-rate threshold</span><b id="eb-b" class="hl"></b></div><div><span>error ratio over the window</span><b id="eb-e"></b></div><div><span>bad requests in the window</span><b id="eb-x"></b></div><div><span>budget gone after</span><b id="eb-g"></b></div></div>
       <p class="sb-msg" id="eb-msg" aria-live="polite"></p>`);
    if (!root) return;
    var slo = 0.999, days = 30, rps = 200, frac = 0.02, winH = 1;
    MK.chips(root.querySelector("#eb-s"), [0.99, 0.995, 0.999, 0.9995, 0.9999].map(function (v) { return { label: +(v * 100).toFixed(2) + "%", value: v }; }), slo, function (v) { slo = v; draw(); });
    MK.chips(root.querySelector("#eb-p"), [{ label: "7 days", value: 7 }, { label: "28 days", value: 28 }, { label: "30 days", value: 30 }], days, function (v) { days = v; draw(); });
    MK.bind(root, "eb-r", null, function (v) { rps = v; draw(); });
    MK.bind(root, "eb-f", null, function (v) { frac = v / 100; draw(); });
    MK.bind(root, "eb-w", null, function (v) { winH = v; draw(); });
    function draw() {
      var b = budget(slo, days, rps * 60);
      root.querySelector("#eb-n").textContent = Math.round(b.badRequests).toLocaleString("en-US");
      root.querySelector("#eb-t").textContent = Math.round(b.totalRequests).toLocaleString("en-US");
      root.querySelector("#eb-m").textContent = fmtMin(b.badMinutes);
      root.querySelector("#eb-o").textContent = num(1 / (1 - slo));
      var rows = [1, 2, 6, 14.4, 36, 1 / (1 - slo)].filter(function (v, i, a) { return a.indexOf(v) === i && v <= 1 / (1 - slo); });
      var html = "<tr><th>burn rate</th><th>error ratio</th><th>budget lasts</th><th>budget spent in 1 h</th></tr>";
      rows.forEach(function (r) {
        html += "<tr><td>" + num(r) + (r === 1 / (1 - slo) ? " (full outage)" : r === 1 ? " (exactly on budget)" : "") + "</td><td>" + pctS(r * (1 - slo)) + "</td><td>" + fmtMin(exhaustMin(r, days)) + "</td><td>" + pctS(Math.min(1, r * 60 / (days * DAY))) + "</td></tr>";
      });
      root.querySelector("#eb-tab").innerHTML = html;
      var w = winH * 60, thr = burnFor(frac, w, days), ratio = thr * (1 - slo);
      root.querySelector("#eb-b").textContent = num(thr);
      root.querySelector("#eb-e").textContent = ratio > 1 ? "over 100%: impossible" : pctS(ratio);
      root.querySelector("#eb-x").textContent = ratio > 1 ? "—" : Math.round(ratio * rps * 60 * w).toLocaleString("en-US");
      root.querySelector("#eb-g").textContent = fmtMin(exhaustMin(thr, days));
      var msg;
      if (ratio > 1) msg = "This alert can never fire: even a full outage burns at only " + num(1 / (1 - slo)) + ". Spending " + pctS(frac) + " of the budget takes at least " + fmtMin(frac * b.badMinutes) + ".";
      else if (thr < 1) msg = "A threshold below 1 fires even when you are inside the SLO. Make the fraction larger or the window shorter.";
      else if (Math.abs(thr - 14.4) < 0.05 && days === 30) msg = "This is the SRE Workbook's fast-burn page: 2% of a 30-day budget in 1 hour is a burn rate of 0.02 × 720 h / 1 h = 14.4.";
      else if (Math.abs(thr - 6) < 0.05 && days === 30) msg = "This is the Workbook's second page: 5% of a 30-day budget in 6 hours, burn rate 6.";
      else msg = "Threshold = fraction × period / window = " + pctS(frac) + " × " + days * 24 + " h / " + winH + " h = " + num(thr) + ". The alert fires when the error ratio over the window exceeds " + num(thr) + " × " + pctS(1 - slo) + ".";
      root.querySelector("#eb-msg").textContent = msg;
    }
    draw();
  }

  /* ======================================================================
     Burn-Rate Alert Simulator
     ====================================================================== */
  function burnLab() {
    var root = MK.mount("demo-burn",
      `<p class="demo-desc">A service with a 99.9% SLO over 30 days serves 1,000 requests a minute. Its normal error ratio is 0.05% (half the budget), with random noise. On day 4 an incident starts. Choose the incident and the alerting rule, and see when the rule pages (red) or opens a ticket (amber), how long it keeps firing after the problem is fixed, and how many false pages it sends during the week. The chart shows the burn rate over the last 5 minutes and the last hour, on a log scale.</p>
       <div class="ob-row"><span class="lbl">incident</span><span id="br-s"></span></div>
       <div class="ob-row"><span class="lbl">alert rule</span><span id="br-a"></span></div>
       <div class="ob-row"><span class="lbl">view</span><span id="br-v"></span><button class="btn" id="br-n" type="button">New random noise</button></div>
       <svg class="ob-chart" id="br-c" viewBox="0 0 720 270" role="img" aria-label="Burn rate over time with alert periods"></svg>
       <div class="ob-legend"><span><i style="background:rgb(var(--phase-rgb))"></i>burn rate, 5 min</span><span><i style="background:var(--text-2)"></i>burn rate, 1 h</span><span><i class="box" style="background:rgba(127,127,127,.25)"></i>incident</span><span><i class="box" style="background:rgba(239,68,68,.55)"></i>page</span><span><i class="box" style="background:rgba(245,158,11,.6)"></i>ticket</span></div>
       <div class="readout"><div><span>pages after</span><b id="br-d" class="hl"></b></div><div><span>page clears after the fix</span><b id="br-r"></b></div><div><span>false pages this week</span><b id="br-f"></b></div><div><span>ticket after</span><b id="br-t"></b></div><div><span>budget the incident used</span><b id="br-u"></b></div></div>
       <div class="table-wrap"><table class="ob-table" id="br-tab"></table></div>
       <p class="sb-msg" id="br-msg" aria-live="polite"></p>`);
    if (!root) return;
    var sk = "deploy", st = "mwmb", view = "zoom", seed = 7, SLO = 0.999, tr = null;
    MK.chips(root.querySelector("#br-s"), Object.keys(SCEN).map(function (k) { return { label: SCEN[k].label, value: k }; }), sk, function (v) { sk = v; tr = null; draw(); });
    MK.chips(root.querySelector("#br-a"), Object.keys(STRATS).map(function (k) { return { label: STRATS[k].label, value: k }; }), st, function (v) { st = v; draw(); });
    MK.chips(root.querySelector("#br-v"), [{ label: "around the incident", value: "zoom" }, { label: "whole week", value: "week" }], view, function (v) { view = v; draw(); });
    root.querySelector("#br-n").addEventListener("click", function () { seed = 1 + Math.floor(Math.random() * 1e6); tr = null; draw(); });
    function chart(tr, sev) {
      var W = 720, H = 270, L = 46, R = 10, T = 10, Bt = 48, ph = H - T - Bt;
      var a, b;
      if (view === "week" || tr.end === tr.start) { a = 0; b = tr.n; }
      else { var pad = Math.max(120, (tr.end - tr.start) * 0.6); a = Math.max(0, Math.round(tr.start - pad)); b = Math.min(tr.n, Math.round(tr.end + Math.max(pad, 90))); }
      var P = { e: prefix(tr.err), q: prefix(tr.req) }, span = b - a, stepM = Math.max(1, Math.floor(span / 600));
      var ylo = Math.log10(0.1), yhi = Math.log10(1000);
      function X(i) { return L + (i - a) / span * (W - L - R); }
      function Y(burn) { var v = Math.log10(Math.max(burn, 0.1)); return T + (1 - (v - ylo) / (yhi - ylo)) * ph; }
      var s = "";
      // incident band
      if (tr.end > tr.start) s += '<rect x="' + X(Math.max(a, tr.start)) + '" y="' + T + '" width="' + Math.max(1.5, X(Math.min(b, tr.end)) - X(Math.max(a, tr.start))) + '" height="' + ph + '" fill="rgba(127,127,127,.18)"/>';
      // grid
      [0.1, 1, 10, 100, 1000].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--border)" stroke-width="1"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3.5) + '" text-anchor="end">' + v + "</text>"; });
      STRATS[st].rules().forEach(function (ru) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(ru.burn) + '" y2="' + Y(ru.burn) + '" stroke="' + (ru.sev === "page" ? "var(--red)" : "var(--amber,#f59e0b)") + '" stroke-dasharray="5 4" stroke-width="1.2"/><text x="' + (W - R - 4) + '" y="' + (Y(ru.burn) - 4) + '" text-anchor="end">' + (ru.long < 60 ? ru.long + " min" : ru.long >= DAY ? ru.long / DAY + " d" : ru.long / 60 + " h") + " > " + ru.burn + "</text>"; });
      function path(w) {
        var d = "";
        for (var i = a; i < b; i += stepM) { var burn = (P.e[i + 1] - P.e[Math.max(0, i + 1 - w)]) / (P.q[i + 1] - P.q[Math.max(0, i + 1 - w)]) / (1 - SLO); d += (d ? "L" : "M") + X(i).toFixed(1) + " " + Y(burn).toFixed(1); }
        return d;
      }
      s += '<path d="' + path(5) + '" fill="none" stroke="rgb(var(--phase-rgb))" stroke-width="1.3" opacity=".85"/>';
      s += '<path d="' + path(60) + '" fill="none" stroke="var(--text-2)" stroke-width="1.8"/>';
      // alert bands
      var by = H - Bt + 8;
      [["page", "rgba(239,68,68,.6)", by], ["ticket", "rgba(245,158,11,.65)", by + 11]].forEach(function (z) {
        s += '<text x="' + (L - 6) + '" y="' + (z[2] + 8) + '" text-anchor="end">' + z[0] + "</text>";
        sev[z[0]].forEach(function (ep) { var x0 = Math.max(a, ep[0]), x1 = Math.min(b, ep[1]); if (x1 <= x0) return; s += '<rect x="' + X(x0) + '" y="' + z[2] + '" width="' + Math.max(2, X(x1) - X(x0)) + '" height="9" rx="2" fill="' + z[1] + '"/>'; });
      });
      // time axis
      var tick = span > 3 * DAY ? DAY : span > 12 * 60 ? 6 * 60 : span > 240 ? 60 : 30;
      for (var t = Math.ceil(a / tick) * tick; t <= b; t += tick) {
        var lab = tick >= DAY ? "day " + (t / DAY) : "d" + Math.floor(t / DAY) + " " + String(Math.floor(t % DAY / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
        if (X(t) < L + 28 || X(t) > W - R - 28) continue;
        s += '<text x="' + X(t) + '" y="' + (H - 4) + '" text-anchor="middle">' + lab + "</text>";
      }
      root.querySelector("#br-c").innerHTML = s;
    }
    function draw() {
      if (!tr) tr = traffic(sk, seed);
      var sev = evaluate(tr, st, SLO), sm = summarise(tr, sev, SLO), inc = tr.end > tr.start;
      chart(tr, sev);
      root.querySelector("#br-d").textContent = !inc ? "no incident" : sm.page.detect == null ? "never" : fmtMin(sm.page.detect + 1);
      root.querySelector("#br-r").textContent = sm.page.resetAfterEnd == null ? "—" : fmtMin(Math.max(0, sm.page.resetAfterEnd)) + (sm.page.flaps ? " (" + (sm.page.flaps + 1) + " separate pages)" : "");
      root.querySelector("#br-f").textContent = sm.page.falses;
      root.querySelector("#br-t").textContent = !inc ? "—" : sm.ticket.detect == null ? (STRATS[st].rules().some(function (r) { return r.sev === "ticket"; }) ? "never" : "no ticket rule") : fmtMin(sm.ticket.detect + 1);
      root.querySelector("#br-u").textContent = inc ? pctS(sm.budgetUsed) : "—";
      var html = "<tr><th>rule</th><th>pages after</th><th>clears after fix</th><th>false pages</th><th>ticket after</th></tr>";
      Object.keys(STRATS).forEach(function (k) {
        var m = summarise(tr, evaluate(tr, k, SLO), SLO);
        html += '<tr class="' + (k === st ? "sel" : "") + '"><td>' + STRATS[k].short + "</td><td>" + (!inc ? "—" : m.page.detect == null ? "never" : fmtMin(m.page.detect + 1)) + "</td><td>" + (m.page.resetAfterEnd == null ? "—" : fmtMin(Math.max(0, m.page.resetAfterEnd))) + "</td><td>" + m.page.falses + "</td><td>" + (!inc || m.ticket.detect == null ? "—" : fmtMin(m.ticket.detect + 1)) + "</td></tr>";
      });
      root.querySelector("#br-tab").innerHTML = html;
      var msg;
      if (st === "threshold") msg = "Alerting on the SLO ratio itself catches everything, fast, and also pages " + sm.page.falses + " times this week for random noise that costs almost no budget. Nobody keeps answering a pager like that.";
      else if (sk === "quiet") msg = "No incident, no page. Burn-rate rules ignore noise because a short spike cannot move a 1-hour or 6-hour average far enough.";
      else if (sk === "blip") msg = "The blip used " + pctS(sm.budgetUsed) + " of the month's budget. Not paging for it is correct: a page should mean that someone needs to act now.";
      else if (sk === "slow" && st === "single") msg = "A burn rate of 3 never reaches 14.4, so this rule stays silent while the incident eats " + pctS(sm.budgetUsed) + " of the budget. That is why the Workbook adds slower rules.";
      else if (sk === "slow") msg = "Too slow for a page, but the 3-day rule opens a ticket after " + fmtMin(sm.ticket.detect + 1) + ": someone fixes it in working hours before the budget runs out.";
      else if (st === "single") msg = "The 1-hour window catches it, but keeps firing for up to an hour after the fix, because the bad minutes stay in the window. Compare the multi-window rule.";
      else msg = "The long window decides whether enough budget is burning; the short window (one twelfth as long) makes the alert stop soon after the fix. Paged after " + fmtMin(sm.page.detect + 1) + ", when about " + pctS(sm.budgetUsedBeforePage || 0) + " of the budget was gone.";
      root.querySelector("#br-msg").textContent = msg;
    }
    draw();
  }

  OG.onReady(function () { budgetLab(); burnLab(); });
})();
