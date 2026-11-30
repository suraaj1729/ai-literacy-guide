/* ==========================================================================
   Phase 8 · Embeddings, Vector DBs & RAG — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".rank-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}",
    "@media(max-width:860px){.rank-cols{grid-template-columns:1fr}}",
    ".rank-col h6{margin:0 0 8px;font:700 12px/1 var(--font-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--phase)}",
    ".rk{display:grid;grid-template-columns:24px 1fr 52px;gap:8px;align-items:center;padding:8px 10px;border-radius:9px;background:var(--solid);border:1px solid var(--border);margin:5px 0;font-size:13px;color:var(--text-2)}",
    ".rk b{font:700 12px/1 var(--font-mono);color:var(--muted)}",
    ".rk span.s{font:600 11.5px/1 var(--font-mono);color:var(--phase);text-align:right}",
    ".rk.hit{border-color:var(--green);background:color-mix(in srgb,var(--green) 10%,var(--solid));color:var(--text)}",
    ".rag-steps{display:flex;gap:6px;flex-wrap:wrap}",
    ".rag-steps span{flex:1;min-width:110px;text-align:center;padding:10px 8px;border-radius:10px;font:600 12px/1.3 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);color:var(--muted);transition:all .3s}",
    ".rag-steps span.on{background:rgba(var(--phase-rgb),.16);border-color:var(--phase);color:var(--text);box-shadow:0 0 16px rgba(var(--phase-rgb),.25)}",
    ".rag-steps span.done{color:var(--text-2);border-color:rgba(var(--phase-rgb),.4)}",
    ".rag-panel{margin-top:12px;padding:14px 16px;border-radius:12px;background:var(--solid);border:1px solid var(--border);min-height:180px;animation:og-fade .35s ease}",
    ".vecbar{display:flex;gap:2px;height:42px;align-items:flex-end;margin:8px 0}",
    ".vecbar i{flex:1;border-radius:2px 2px 0 0;background:var(--grad-phase)}",
    ".pr{font:500 12.5px/1.65 var(--font-mono);white-space:pre-wrap;color:var(--code-text);background:var(--code-bg);padding:12px 14px;border-radius:10px;max-height:300px;overflow:auto}",
    ".pr .src{color:#ffcb6b}",
    ".chunked{font-size:14px;line-height:2;padding:14px 16px;border-radius:12px;background:var(--solid);border:1px solid var(--border);white-space:pre-wrap}",
    ".chunked span{border-radius:4px;padding:1px 0}",
    ".cite{display:inline-block;font:700 11px/1 var(--font-mono);padding:2px 5px;border-radius:5px;background:rgba(var(--phase-rgb),.2);color:var(--phase);margin:0 2px}"
  ]);

  OG.onReady(function () { metrics(); semantic(); ann(); rag(); chunk(); rrf(); });

  /* ---------------- shared toy semantic model (concept lexicon) ---------------- */
  var CON = ["access", "money", "leave", "hardware", "security", "payroll", "travel", "error", "network", "onboard"];
  var LEX = { password: [0], login: [0], "log": [0], credentials: [0], account: [0, 4], locked: [0], reset: [0], sso: [0], mfa: [0, 4],
    refund: [1], money: [1], reimburse: [1, 6], reimbursement: [1, 6], expense: [1, 6], expenses: [1, 6], back: [1], receipt: [1], pay: [1, 5], paid: [1, 5], cost: [1],
    vacation: [2], holiday: [2], holidays: [2], leave: [2], pto: [2], "off": [2], days: [2], sick: [2],
    laptop: [3], computer: [3], monitor: [3], bag: [3], hardware: [3], keyboard: [3], device: [3],
    phishing: [4], suspicious: [4], scam: [4], security: [4], malware: [4], email: [4, 0], virus: [4],
    salary: [5], payroll: [5], payslip: [5], bonus: [5], wage: [5],
    trip: [6], travel: [6], travelling: [6], flight: [6], hotel: [6], business: [6], per: [6], diem: [6],
    error: [7], err: [7], fails: [7], broken: [7], crash: [7], code: [7],
    vpn: [8, 0], wifi: [8], network: [8], connect: [8], internet: [8], remote: [8],
    new: [9], onboarding: [9], first: [9], joining: [9], employee: [9], employees: [9], starter: [9] };
  function concept(text) { var v = new Array(CON.length).fill(0), n = 0; (text.toLowerCase().match(/[a-z0-9]+/g) || []).forEach(function (w) { (LEX[w] || []).forEach(function (c) { v[c] += 1; n++; }); }); return v; }
  function vcos(a, b) { var d = 0, na = 0, nb = 0; for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return na && nb ? d / Math.sqrt(na * nb) : 0; }
  var STOP = { the: 1, a: 1, an: 1, i: 1, my: 1, to: 1, of: 1, for: 1, and: 1, is: 1, do: 1, how: 1, what: 1, when: 1, can: 1, in: 1, on: 1, get: 1, with: 1, if: 1, are: 1, be: 1, you: 1, it: 1, me: 1, at: 1, or: 1 };
  function toks(s) { return (s.toLowerCase().match(/[a-z0-9-]+/g) || []).filter(function (w) { return !STOP[w]; }); }
  function bm25(query, docs) {
    var D = docs.map(function (d) { return toks(d.text); }), N = D.length, avg = MK.mean(D.map(function (t) { return t.length; })), df = {};
    D.forEach(function (t) { var s = {}; t.forEach(function (w) { if (!s[w]) { df[w] = (df[w] || 0) + 1; s[w] = 1; } }); });
    var q = toks(query);
    return D.map(function (t) { var sc = 0; q.forEach(function (w) { var f = t.filter(function (x) { return x === w; }).length; if (!f) return; var idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5)); sc += idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * t.length / avg)); }); return sc; });
  }
  var DOCS = [
    { t: "Password reset", text: "To reset a forgotten password, open the SSO portal and click Reset. Accounts lock after 5 failed login attempts.", c: [3, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
    { t: "Travel expenses", text: "Business trip costs (flights, hotels, per diem) are reimbursed within 30 days. Submit receipts in the expense tool.", c: [0, 3, 0, 0, 0, 0, 3, 0, 0, 0] },
    { t: "Vacation policy", text: "Full-time staff get 25 days of paid annual leave. New employees accrue leave from their first day.", c: [0, 0, 3, 0, 0, 1, 0, 0, 0, 1] },
    { t: "Laptop & equipment", text: "Each employee receives a laptop, monitor and bag. Accessories under 100 EUR can be expensed without approval.", c: [0, 1, 0, 3, 0, 0, 0, 0, 0, 1] },
    { t: "Phishing", text: "Report suspicious emails with the Report Phish button. Never enter credentials from links in unexpected messages.", c: [1, 0, 0, 0, 3, 0, 0, 0, 0, 0] },
    { t: "Payroll calendar", text: "Salaries are paid on the 25th of each month. Payslips are available in the HR portal.", c: [0, 1, 0, 0, 0, 3, 0, 0, 0, 0] },
    { t: "VPN error ERR-4812", text: "ERR-4812 means your VPN token expired. Re-enroll your token in the security app, then reconnect.", c: [1, 0, 0, 0, 1, 0, 0, 3, 3, 0] },
    { t: "Onboarding checklist", text: "In the first week, new starters complete security training, set up MFA and meet their buddy.", c: [1, 0, 0, 0, 1, 0, 0, 0, 0, 3] },
    { t: "Remote work & Wi-Fi", text: "When working remotely, connect through the corporate VPN. Public wifi requires the VPN at all times.", c: [0, 0, 0, 0, 1, 0, 1, 0, 3, 0] },
    { t: "Sick leave", text: "Notify your manager before 10:00 when sick. A doctor's note is required after 3 sick days.", c: [0, 0, 3, 0, 0, 0, 0, 0, 0, 0] }
  ];

  /* ======================================================================
     Similarity metrics
     ====================================================================== */
  function metrics() {
    var root = MK.mount("demo-metrics",
      `<p class="demo-desc">A query vector <b style="color:var(--text)">q</b> (white, draggable) and five document vectors with <em>different lengths</em>. Compare how each metric ranks them. Then switch on <b>normalize</b>: every vector is scaled to length 1, and all three rankings agree.</p>
      <div class="demo-split"><div class="demo-stage"><canvas id="mt-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0"><div class="chips"><button class="chip" id="mt-n" type="button">normalize all vectors</button></div><div class="table-wrap" style="margin:0"><table id="mt-t"></table></div><div class="note-line" id="mt-note" style="margin-top:0"></div></div></div>`);
    if (!root) return;
    var D = [["A", [2.6, 0.9]], ["B", [0.9, 0.5]], ["C", [1.2, 2.2]], ["D", [-1.4, 1.2]], ["E", [2.8, -1.5]]], S = { q: [1.6, 0.8], norm: false }, P, drag = false;
    function vec(v) { if (!S.norm) return v; var n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n]; }
    var api = OG.canvas(root.querySelector("#mt-cv"), function (ctx, w, h) {
      var pal = OG.palette(); P = MK.squareMapper(w, h, 3.2); MK.grid(ctx, P, 1, pal);
      if (S.norm) { ctx.beginPath(); ctx.arc(P.X(0), P.Y(0), P.sx, 0, Math.PI * 2); ctx.strokeStyle = pal.gridStrong; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]); }
      D.forEach(function (d, i) { var v = vec(d[1]); OG.arrow(ctx, P.X(0), P.Y(0), P.X(v[0]), P.Y(v[1]), MK.cls(i), 2.5, 11); MK.text(ctx, d[0], P.X(v[0]) + 8, P.Y(v[1]) - 8, MK.cls(i), pal, "left", 700, 13); });
      var q = vec(S.q); OG.arrow(ctx, P.X(0), P.Y(0), P.X(q[0]), P.Y(q[1]), pal.text, 3.5, 13); MK.dot(ctx, P.X(q[0]), P.Y(q[1]), 7, pal.text, null, pal.text); MK.text(ctx, "q", P.X(q[0]) + 10, P.Y(q[1]) - 10, pal.text, pal, "left", 700, 14);
    }, { height: 340 });
    function upd() {
      var q = vec(S.q), rows = D.map(function (d, i) { var v = vec(d[1]); return { n: d[0], i: i, cos: vcos(q, v), dot: q[0] * v[0] + q[1] * v[1], l2: Math.hypot(q[0] - v[0], q[1] - v[1]) }; });
      function rank(key, asc) { var s = rows.slice().sort(function (a, b) { return asc ? a[key] - b[key] : b[key] - a[key]; }); return s.map(function (r) { return r.n; }); }
      var rc = rank("cos"), rd = rank("dot"), rl = rank("l2", true);
      root.querySelector("#mt-t").innerHTML = "<thead><tr><th>rank</th><th>cosine ↓</th><th>dot ↓</th><th>L2 ↑</th></tr></thead><tbody>" + [0, 1, 2, 3, 4].map(function (k) { function cell(n, key, asc) { var r = rows.filter(function (x) { return x.n === n; })[0]; return '<td style="color:' + MK.cls(r.i) + ';font-weight:700">' + n + ' <span class="muted small">' + r[key].toFixed(2) + "</span></td>"; } return "<tr><td>#" + (k + 1) + "</td>" + cell(rc[k], "cos") + cell(rd[k], "dot") + cell(rl[k], "l2") + "</tr>"; }).join("") + "</tbody>";
      var same = rc.join() === rd.join() && rd.join() === rl.join();
      root.querySelector("#mt-note").innerHTML = same ? '<span class="ok"><b>All three rankings agree.</b></span> With unit-length vectors, cosine = dot product, and L2 distance is a monotonic function of it.' : "Rankings <b>differ</b>: dot product favors long vectors (like A and E) even when they point less precisely toward q. Cosine only cares about direction.";
      api.redraw();
    }
    var cv = root.querySelector("#mt-cv");
    function mv(e) { var p = OG.pointer(cv, e); S.q = [P.ix(p.x), P.iy(p.y)]; if (S.norm) { var n = Math.hypot(S.q[0], S.q[1]) || 1; S.q = [S.q[0] / n * 1.6, S.q[1] / n * 1.6]; } upd(); }
    cv.addEventListener("pointerdown", function (e) { drag = true; cv.setPointerCapture(e.pointerId); mv(e); }); cv.addEventListener("pointermove", function (e) { if (drag) mv(e); }); cv.addEventListener("pointerup", function () { drag = false; });
    MK.toggle(root.querySelector("#mt-n"), false, function (on) { S.norm = on; upd(); });
    upd();
  }

  /* ======================================================================
     Search arena
     ====================================================================== */
  function semantic() {
    var root = MK.mount("demo-semantic",
      `<p class="demo-desc">Ten documents from an employee handbook. Type a question or pick one. <b>Keyword</b> uses BM25 (exact words); <b>semantic</b> uses meaning-level vectors; <b>hybrid</b> fuses both rankings with RRF. The <span style="color:var(--green)">green</span> row is the document that actually answers the question. <i class="muted">(The semantic model is a small concept-based toy that behaves like a real embedding model.)</i></p>
      <div class="mk-row"><input type="text" id="sa-q" value="I forgot my login" style="flex:1;min-width:220px"></div>
      <div class="chips" id="sa-ex" style="margin-top:8px"></div>
      <div class="rank-cols" style="margin-top:12px"><div class="rank-col"><h6>Keyword · BM25</h6><div id="sa-k"></div></div><div class="rank-col"><h6>Semantic · embeddings</h6><div id="sa-s"></div></div><div class="rank-col"><h6>Hybrid · RRF</h6><div id="sa-h"></div></div></div>`);
    if (!root) return;
    var EX = [["I forgot my login", 0], ["ERR-4812", 6], ["how do I get money back for a business trip", 1], ["how many days off do I get", 2], ["got a weird email asking for my password", 4], ["laptop bag", 3]];
    var target = 0;
    function render() {
      var q = root.querySelector("#sa-q").value, bk = bm25(q, DOCS), qv = concept(q), sem = DOCS.map(function (d) { return vcos(qv, d.c); });
      function order(sc) { return sc.map(function (s, i) { return [s, i]; }).sort(function (a, b) { return b[0] - a[0]; }); }
      var ok = order(bk), os = order(sem), rk = {}, rs = {};
      ok.forEach(function (x, r) { rk[x[1]] = r + 1; }); os.forEach(function (x, r) { rs[x[1]] = r + 1; });
      var oh = DOCS.map(function (_, i) { return [(bk[i] > 0 ? 1 / (60 + rk[i]) : 0) + (sem[i] > 0 ? 1 / (60 + rs[i]) : 0), i]; }).sort(function (a, b) { return b[0] - a[0]; });
      function col(list, fmt) { return list.slice(0, 5).map(function (x, r) { return '<div class="rk' + (x[1] === target ? " hit" : "") + '" style="opacity:' + (x[0] > 0 ? 1 : 0.35) + '"><b>' + (r + 1) + "</b><span>" + DOCS[x[1]].t + '</span><span class="s">' + (x[0] > 0 ? fmt(x[0]) : "0") + "</span></div>"; }).join(""); }
      root.querySelector("#sa-k").innerHTML = col(ok, f2); root.querySelector("#sa-s").innerHTML = col(os, f2); root.querySelector("#sa-h").innerHTML = col(oh, function (v) { return v.toFixed(4); });
    }
    MK.chips(root.querySelector("#sa-ex"), EX.map(function (e) { return { label: '"' + e[0] + '"', value: e }; }), null, function (e) { root.querySelector("#sa-q").value = e[0]; target = e[1]; render(); });
    root.querySelector("#sa-q").addEventListener("input", function () { target = -1; render(); });
    render();
  }

  /* ======================================================================
     ANN: flat vs IVF vs graph
     ====================================================================== */
  function ann() {
    var root = MK.mount("demo-ann",
      `<p class="demo-desc">500 vectors (2-D for visibility; real ones have hundreds of dimensions). <b>Click anywhere</b> to place a query and find its 5 nearest neighbors. Compare how many distance computations each method needs and whether it finds the true top-5 (<b>recall@5</b>). Highlighted points were examined.</p>
      <div class="chips" id="an-m"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="an-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0"><div id="an-ctl"></div>
        <div class="readout" style="margin-top:0"><div><span>distance computations</span><b id="an-c" class="hl"></b></div><div><span>vs. brute force</span><b id="an-p"></b></div><div><span>recall@5</span><b id="an-r"></b></div></div>
        <div class="note-line" id="an-note" style="margin-top:0"></div></div></div>`);
    if (!root) return;
    var r = MK.rng(23), N = 500, pts = [], i, j;
    for (i = 0; i < N; i++) { var c = i % 7, cx = Math.cos(c * 0.9) * 0.6, cy = Math.sin(c * 1.7) * 0.6; pts.push([cx + MK.randn(r) * 0.22, cy + MK.randn(r) * 0.22]); }
    function d2(a, b) { return (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]); }
    // IVF: k-means 16 cells
    var K = 16, C = []; for (i = 0; i < K; i++) C.push(pts[Math.floor(r() * N)].slice()); var asg = new Array(N);
    for (var it = 0; it < 15; it++) { pts.forEach(function (p, k) { var bi = 0, bd = 1e9; C.forEach(function (cc, q) { var dd = d2(p, cc); if (dd < bd) { bd = dd; bi = q; } }); asg[k] = bi; }); C = C.map(function (cc, q) { var m = pts.filter(function (_, k) { return asg[k] === q; }); return m.length ? [MK.mean(m.map(function (p) { return p[0]; })), MK.mean(m.map(function (p) { return p[1]; }))] : cc; }); }
    // graph: each node -> 6 nearest + 1 random long link
    var G = pts.map(function (p, k) { var nb = pts.map(function (q, m) { return [d2(p, q), m]; }).filter(function (x) { return x[1] !== k; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 6).map(function (x) { return x[1]; }); nb.push(Math.floor(r() * N)); return nb; });
    G.forEach(function (nb, k) { nb.forEach(function (m) { if (G[m].indexOf(k) < 0 && G[m].length < 12) G[m].push(k); }); });
    var S = { mode: "graph", q: [0.35, -0.2], nprobe: 2, ef: 10, res: null };
    function search() {
      var q = S.q, truth = pts.map(function (p, k) { return [d2(p, q), k]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 5).map(function (x) { return x[1]; }), visited = [], found, path = [];
      if (S.mode === "flat") { visited = pts.map(function (_, k) { return k; }); found = truth; }
      else if (S.mode === "ivf") {
        var cells = C.map(function (cc, q2) { return [d2(cc, q), q2]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, S.nprobe).map(function (x) { return x[1]; });
        visited = pts.map(function (_, k) { return k; }).filter(function (k) { return cells.indexOf(asg[k]) >= 0; });
        found = visited.map(function (k) { return [d2(pts[k], q), k]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 5).map(function (x) { return x[1]; });
        S.cells = cells;
      } else {
        var entry = 0, seen = {}, cand = [[d2(pts[entry], q), entry]], res = [[d2(pts[entry], q), entry]]; seen[entry] = 1; visited.push(entry);
        while (cand.length) {
          cand.sort(function (a, b) { return a[0] - b[0]; }); var cur = cand.shift(); res.sort(function (a, b) { return a[0] - b[0]; });
          if (res.length >= S.ef && cur[0] > res[res.length - 1][0]) break;
          path.push(cur[1]);
          G[cur[1]].forEach(function (m) { if (seen[m]) return; seen[m] = 1; var dd = d2(pts[m], q); visited.push(m); if (res.length < S.ef || dd < res[res.length - 1][0]) { cand.push([dd, m]); res.push([dd, m]); res.sort(function (a, b) { return a[0] - b[0]; }); if (res.length > S.ef) res.pop(); } });
        }
        found = res.slice(0, 5).map(function (x) { return x[1]; });
      }
      S.res = { truth: truth, visited: visited, found: found, path: path };
    }
    search();
    var P;
    var api = OG.canvas(root.querySelector("#an-cv"), function (ctx, w, h) {
      var pal = OG.palette(); P = MK.squareMapper(w, h, 1.25);
      var R = S.res, vis = {}; R.visited.forEach(function (k) { vis[k] = 1; });
      if (S.mode === "ivf") C.forEach(function (cc, q) { var on = S.cells.indexOf(q) >= 0; MK.dot(ctx, P.X(cc[0]), P.Y(cc[1]), on ? 7 : 4, on ? pal.phase : null, pal.phaseA(.6)); });
      if (S.mode === "graph") { ctx.strokeStyle = pal.grid; ctx.lineWidth = 0.6; G.forEach(function (nb, k) { if (!vis[k]) return; nb.forEach(function (m) { ctx.beginPath(); ctx.moveTo(P.X(pts[k][0]), P.Y(pts[k][1])); ctx.lineTo(P.X(pts[m][0]), P.Y(pts[m][1])); ctx.stroke(); }); });
        ctx.beginPath(); R.path.forEach(function (k, n) { var x = P.X(pts[k][0]), y = P.Y(pts[k][1]); n ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.stroke(); }
      pts.forEach(function (p, k) { MK.dot(ctx, P.X(p[0]), P.Y(p[1]), vis[k] ? 3 : 2.2, vis[k] ? pal.phaseA(.75) : pal.faint); });
      R.truth.forEach(function (k) { MK.dot(ctx, P.X(pts[k][0]), P.Y(pts[k][1]), 7, null, pal.green); });
      R.found.forEach(function (k) { MK.dot(ctx, P.X(pts[k][0]), P.Y(pts[k][1]), 4, pal.green); });
      MK.dot(ctx, P.X(S.q[0]), P.Y(S.q[1]), 8, pal.text, null, pal.text);
      MK.text(ctx, "○ true top-5   ● found", 10, 14, pal.green, pal, "left", 600, 11);
    }, { height: 380 });
    function ctl() {
      var c = root.querySelector("#an-ctl");
      if (S.mode === "ivf") { c.innerHTML = MK.slider("an-np", "nprobe (cells searched of 16)", 1, 16, 1, S.nprobe); MK.bind(root, "an-np", null, function (v) { S.nprobe = v; upd(); }); }
      else if (S.mode === "graph") { c.innerHTML = MK.slider("an-ef", "ef (search breadth)", 5, 60, 1, S.ef); MK.bind(root, "an-ef", null, function (v) { S.ef = v; upd(); }); }
      else c.innerHTML = '<p class="small muted" style="margin:0">Exact search: compare the query with every vector.</p>';
    }
    function upd() {
      search(); var R = S.res, rec = R.found.filter(function (k) { return R.truth.indexOf(k) >= 0; }).length / 5;
      root.querySelector("#an-c").textContent = R.visited.length; root.querySelector("#an-p").textContent = Math.round(R.visited.length / N * 100) + "%"; root.querySelector("#an-r").innerHTML = '<span class="' + (rec === 1 ? "ok" : rec >= 0.6 ? "warn-t" : "bad") + '">' + (rec * 100).toFixed(0) + "%</span>";
      root.querySelector("#an-note").innerHTML = S.mode === "flat" ? "Perfect recall, but the cost grows linearly with the collection: 10M vectors means 10M comparisons per query." : S.mode === "ivf" ? "Only the nearest cells' members are compared. With few probes, neighbors just across a cell border can be missed. Raise nprobe." : "Greedy hops through the neighbor graph (the orange path) reach the query's neighborhood after examining a small fraction of points. That's the core of HNSW, which adds coarse 'highway' layers on top.";
      api.redraw();
    }
    MK.chips(root.querySelector("#an-m"), [{ label: "flat (brute force)", value: "flat" }, { label: "IVF", value: "ivf" }, { label: "graph (HNSW-style)", value: "graph" }], "graph", function (v) { S.mode = v; ctl(); upd(); });
    var cv = root.querySelector("#an-cv"); cv.style.cursor = "crosshair";
    cv.addEventListener("click", function (e) { var p = OG.pointer(cv, e); S.q = [P.ix(p.x), P.iy(p.y)]; upd(); });
    search(); ctl(); upd();
  }

  /* ======================================================================
     RAG end to end
     ====================================================================== */
  function rag() {
    var QS = [
      ["How many vacation days do new employees get?", "New full-time employees get **25 days** of paid annual leave per year, and they start accruing leave from their first day [1]. If you're sick, notify your manager before 10:00; that's handled separately from vacation [2]."],
      ["Can I expense a laptop bag?", "You likely don't need to: every employee **receives a laptop bag** with their laptop [1]. Other accessories under 100 EUR can be expensed without approval [1]."],
      ["I got an email asking for my password, what do I do?", "Don't enter your credentials. Use the **Report Phish** button to report it [1]. If you think your account is affected, reset your password via the SSO portal [2]."],
      ["What is the CEO's favorite color?", "I couldn't find this in the provided handbook sources, so I don't know. The retrieved documents cover policies like phishing and onboarding, but nothing about the CEO's preferences."]
    ];
    var STEPS = ["① embed question", "② retrieve top-3", "③ augment prompt", "④ generate answer"];
    var root = MK.mount("demo-rag",
      `<p class="demo-desc">The handbook from the search demo is our knowledge base. Pick a question and step through the query-time pipeline. The last question has no answer in the documents: watch the grounded model say so instead of hallucinating. <i class="muted">(Retrieval uses the toy embedding model; answers are scripted.)</i></p>
      <div class="chips" id="rg-q"></div>
      <div class="rag-steps" id="rg-s" style="margin-top:12px"></div>
      <div class="rag-panel" id="rg-p"></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" id="rg-n" type="button">Next step →</button><button class="btn" id="rg-all" type="button">▶ Run all</button></div>`);
    if (!root) return;
    var S = { q: 0, st: -1 }, tm;
    function top3() { var qv = concept(QS[S.q][0]); return DOCS.map(function (d, i) { return [vcos(qv, d.c), i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 3); }
    function render() {
      root.querySelector("#rg-s").innerHTML = STEPS.map(function (s, i) { return '<span class="' + (i === S.st ? "on" : i < S.st ? "done" : "") + '">' + s + "</span>"; }).join("");
      var p = root.querySelector("#rg-p"), q = QS[S.q][0], T = top3();
      if (S.st < 0) { p.innerHTML = '<span class="lbl">user question</span><div class="bubble" style="font-size:16px;color:var(--text)">❓ ' + OG.esc(q) + '</div><p class="muted small">Press Next to start.</p>'; return; }
      if (S.st === 0) { var v = concept(q), r = MK.rng(q.length); var bars = ""; for (var i = 0; i < 48; i++) { var base = v[i % 10] ? 0.6 + 0.4 * r() : 0.15 * r(); bars += '<i style="height:' + Math.round(base * 100) + '%;opacity:' + (0.4 + base * 0.6) + '"></i>'; } p.innerHTML = '<span class="lbl">embedding model(question) → vector (showing 48 of 384 dims)</span><div class="vecbar">' + bars + '</div><p class="small muted">The question becomes a point in the same vector space as every chunk in the index.</p>'; }
      if (S.st === 1) p.innerHTML = '<span class="lbl">vector search: top-3 by cosine similarity</span>' + T.map(function (x, k) { return '<div class="rk' + (x[0] > 0.3 ? " hit" : "") + '"><b>[' + (k + 1) + "]</b><span><b style='color:var(--text)'>" + DOCS[x[1]].t + "</b>: " + OG.esc(DOCS[x[1]].text) + '</span><span class="s">' + x[0].toFixed(2) + "</span></div>"; }).join("") + (T[0][0] < 0.3 ? '<p class="small warn-t">Low similarity scores: nothing in the index is really about this question.</p>' : "");
      if (S.st === 2) p.innerHTML = '<span class="lbl">augmented prompt sent to the LLM</span><div class="pr"><span class="muted">[system]</span> Answer using ONLY the provided sources. Cite sources like [1]. If the sources don\'t contain the answer, say you don\'t know.\n\n&lt;sources&gt;\n' + T.map(function (x, k) { return '<span class="src">&lt;source id="' + (k + 1) + '" title="' + DOCS[x[1]].t + '"&gt;</span>\n' + OG.esc(DOCS[x[1]].text) + '\n<span class="src">&lt;/source&gt;</span>'; }).join("\n") + "\n&lt;/sources&gt;\n\nQuestion: " + OG.esc(q) + "</div>";
      if (S.st === 3) p.innerHTML = '<span class="lbl">grounded answer with citations</span><div class="bubble a" style="max-width:100%;background:rgba(var(--phase-rgb),.08);border:1px solid rgba(var(--phase-rgb),.3);padding:14px 16px;border-radius:12px;color:var(--text)">' + OG.esc(QS[S.q][1]).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[(\d)\]/g, '<span class="cite">[$1]</span>') + '</div><p class="small muted" style="margin-top:10px">Citations let users click through to the source and verify, which builds trust and makes errors visible.</p>';
    }
    function next() { S.st = S.st >= 3 ? -1 : S.st + 1; render(); }
    MK.chips(root.querySelector("#rg-q"), QS.map(function (q, i) { return { label: q[0], value: i }; }), 0, function (v) { clearInterval(tm); S.q = v; S.st = -1; render(); });
    root.querySelector("#rg-n").addEventListener("click", function () { clearInterval(tm); next(); });
    root.querySelector("#rg-all").addEventListener("click", function () { clearInterval(tm); S.st = -1; render(); tm = setInterval(function () { next(); if (S.st >= 3) clearInterval(tm); }, 1500); });
    render();
  }

  /* ======================================================================
     Chunking lab
     ====================================================================== */
  function chunk() {
    var DOC = "# Kafka consumer troubleshooting\n\n## Consumer lag\nConsumer lag is the difference between the latest offset and the committed offset. Rising lag means consumers can't keep up. Check processing time per record first.\n\n## Rebalance storms\nA rebalance happens when consumers join or leave a group. If session.timeout.ms is too low, slow consumers are considered dead, which triggers repeated rebalances. Raise session.timeout.ms or speed up processing.\n\n## Monitoring\nTrack lag per partition in Datadog. Alert when lag grows for more than 5 minutes.";
    var root = MK.mount("demo-chunk",
      `<p class="demo-desc">A short runbook, chunked three ways. Each color is one chunk; <u>underlined</u> text is overlap, which appears in two chunks. Watch for chunks that cut sentences in half or separate a heading from its content. Those hurt retrieval.</p>
      <div class="chips" id="ck-m"></div>
      <div class="grid-2" style="margin:12px 0 0">${MK.slider("ck-s", "chunk size (characters)", 80, 400, 10, 180)}${MK.slider("ck-o", "overlap (characters)", 0, 80, 5, 20)}</div>
      <div class="chunked" id="ck-t" style="margin-top:10px"></div>
      <div class="readout"><div><span>chunks</span><b id="ck-n" class="hl"></b></div><div><span>avg size</span><b id="ck-a"></b></div><div><span>cut mid-sentence</span><b id="ck-c"></b></div><div><span>orphaned headings</span><b id="ck-h"></b></div></div>`);
    if (!root) return;
    var S = { m: "fixed", s: 180, o: 20 };
    function spans() {
      var out = [];
      if (S.m === "fixed") { var step = Math.max(10, S.s - S.o); for (var i = 0; i < DOC.length; i += step) { out.push([i, Math.min(DOC.length, i + S.s)]); if (i + S.s >= DOC.length) break; } }
      else if (S.m === "sentence") { var sents = [], re = /[^.\n]+(?:\.|\n|$)\s*/g, m; while ((m = re.exec(DOC)) && m[0].length) sents.push([m.index, m.index + m[0].length]); var cur = null; sents.forEach(function (s) { if (!cur) cur = s.slice(); else if (s[1] - cur[0] <= S.s) cur[1] = s[1]; else { out.push(cur); cur = s.slice(); } }); if (cur) out.push(cur); }
      else { var secs = [], idx = [], re2 = /^#+ .*$/gm, mm; while ((mm = re2.exec(DOC))) idx.push(mm.index); idx.push(DOC.length); for (var k = 0; k < idx.length - 1; k++) { var a = idx[k], b = idx[k + 1]; if (b - a <= S.s * 1.6) secs.push([a, b]); else { var mid = DOC.lastIndexOf(". ", a + S.s); if (mid <= a) mid = a + S.s; secs.push([a, mid + 1]); secs.push([mid + 2, b]); } } out = secs; }
      return out;
    }
    var COL = ["rgba(var(--phase-rgb),.22)", "rgba(139,124,255,.22)", "rgba(61,214,208,.22)", "rgba(255,111,174,.22)", "rgba(52,211,153,.22)"];
    function render() {
      var sp = spans(), owner = [], over = [];
      for (var i = 0; i < DOC.length; i++) { var o = -1, n = 0; sp.forEach(function (s, k) { if (i >= s[0] && i < s[1]) { if (o < 0) o = k; n++; } }); owner.push(o); over.push(n > 1); }
      var html = "", cur = null, buf = "";
      function flush() { if (buf) html += '<span style="background:' + (cur[0] >= 0 ? COL[cur[0] % 5] : "transparent") + (cur[1] ? ";text-decoration:underline" : "") + '">' + OG.esc(buf) + "</span>"; buf = ""; }
      for (i = 0; i < DOC.length; i++) { var key = [owner[i], over[i]]; if (!cur || cur[0] !== key[0] || cur[1] !== key[1]) { if (cur) flush(); cur = key; } buf += DOC[i]; } flush();
      root.querySelector("#ck-t").innerHTML = html;
      var cuts = sp.filter(function (s) { var end = DOC.slice(s[0], s[1]).trim(); return s[1] < DOC.length && !/[.\n]$/.test(DOC.slice(s[0], s[1])) && !/[.:]$/.test(end); }).length;
      var orph = sp.filter(function (s) { var t = DOC.slice(s[0], s[1]).trim(); return /^#+ [^\n]*$/.test(t.split("\n").pop()) && t.split("\n").pop().indexOf("#") === 0; }).length;
      root.querySelector("#ck-n").textContent = sp.length; root.querySelector("#ck-a").textContent = Math.round(MK.mean(sp.map(function (s) { return s[1] - s[0]; })));
      root.querySelector("#ck-c").innerHTML = '<span class="' + (cuts ? "bad" : "ok") + '">' + cuts + "</span>"; root.querySelector("#ck-h").innerHTML = '<span class="' + (orph ? "warn-t" : "ok") + '">' + orph + "</span>";
    }
    MK.chips(root.querySelector("#ck-m"), [{ label: "fixed-size + overlap", value: "fixed" }, { label: "sentence-packed", value: "sentence" }, { label: "structure-aware (headings)", value: "struct" }], "fixed", function (v) { S.m = v; render(); });
    MK.bind(root, "ck-s", null, function (v) { S.s = v; render(); }); MK.bind(root, "ck-o", null, function (v) { S.o = v; render(); });
    render();
  }

  /* ======================================================================
     Hybrid + RRF + rerank
     ====================================================================== */
  function rrf() {
    var DS = { a: "VPN error ERR-4812: token expired — re-enroll token", b: "Remote work & Wi-Fi: always use the VPN", c: "Error code index (ERR-1000 to ERR-4999)", d: "Security app: enroll and manage MFA tokens", e: "Password reset via SSO portal", f: "Network outage status page", g: "Onboarding: set up MFA in week one", h: "Release notes 4.8.12" };
    var KW = ["c", "a", "h", "f", "e"], VEC = ["b", "d", "a", "g", "f"], CE = { a: 0.97, d: 0.71, b: 0.55, c: 0.38, g: 0.30, f: 0.22, e: 0.15, h: 0.05 };
    var root = MK.mount("demo-rrf",
      `<p class="demo-desc">Query: <b>"VPN keeps failing with ERR-4812"</b>. The correct document is <span style="color:var(--green)">green</span>. Keyword search ranks it #2 (the exact code matches, but an index page wins); vector search ranks it #3 (the meaning matches, but generic VPN docs win). <b>RRF</b> fuses the ranks, and a <b>cross-encoder re-ranker</b> then reads query and document together to finish the job. <i class="muted">(Illustrative rankings and scores.)</i></p>
      <div class="mk-row">${MK.slider("rf-k", "RRF constant k", 1, 100, 1, 60)}<button class="chip" id="rf-r" type="button">apply cross-encoder re-ranking</button></div>
      <div class="rank-cols" style="margin-top:12px;grid-template-columns:repeat(2,minmax(0,1fr))" id="rf-cols"></div>`);
    if (!root) return;
    MK.css(["@media(max-width:860px){#rf-cols{grid-template-columns:1fr 1fr!important}}"]);
    var S = { k: 60, rr: false };
    function render() {
      var sc = {};
      [KW, VEC].forEach(function (L) { L.forEach(function (d, i) { sc[d] = (sc[d] || 0) + 1 / (S.k + i + 1); }); });
      var fused = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; });
      var rer = fused.slice(0, 5).sort(function (a, b) { return CE[b] - CE[a]; });
      function col(title, list, fmt) { return '<div class="rank-col"><h6>' + title + "</h6>" + list.map(function (d, i) { return '<div class="rk' + (d === "a" ? " hit" : "") + '"><b>' + (i + 1) + "</b><span>" + DS[d] + '</span><span class="s">' + (fmt ? fmt(d) : "") + "</span></div>"; }).join("") + "</div>"; }
      root.querySelector("#rf-cols").innerHTML = col("Keyword (BM25)", KW) + col("Vector", VEC) + col("RRF fused", fused.slice(0, 5), function (d) { return sc[d].toFixed(4); }) + (S.rr ? col("Re-ranked", rer, function (d) { return CE[d].toFixed(2); }) : '<div class="rank-col"><h6>Re-ranked</h6><p class="small muted">Turn on re-ranking ↑</p></div>');
    }
    MK.bind(root, "rf-k", null, function (v) { S.k = v; render(); });
    MK.toggle(root.querySelector("#rf-r"), false, function (on) { S.rr = on; render(); });
    render();
  }
})();
