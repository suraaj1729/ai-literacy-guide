/* ==========================================================================
   Distributed Systems & Kafka · Chapter 2 · Replication and Consensus — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ds-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ds-msg.bad{color:var(--red)}",
    ".ds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ds-log{font-family:var(--mono,monospace);font-size:12.5px;color:var(--text-2);margin:8px 0 0;min-height:3.9em;line-height:1.3}"
  ]);

  OG.onReady(function () { raftLab(); electionLab(); });

  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }

  /* ======================================================================
     A live Raft cluster: elections, log replication, crashes, partitions
     ====================================================================== */
  function raftLab() {
    var N = 5, HB = 50, EMIN = 150, EMAX = 300;
    var root = MK.mount("demo-raft",
      `<p class="demo-desc">Five servers run Raft (heartbeats every ${HB} ms, election timeouts drawn at random from ${EMIN}–${EMAX} ms, message delays of 5–15 ms), shown in slow motion. The ring shows each server's role (<b>leader</b> gold, candidate violet, follower cyan) and term, with messages in flight as dots: vote requests (amber), vote replies (green) and AppendEntries (white). The grid shows each server's log, one cell per entry labelled with its term; <b>filled cells are committed</b>, outlined cells are not. Crash the leader, split the cluster, and send client writes, which go to every server that believes it is leader.</p>
       <div class="ds-row"><button class="btn" id="rf-w">client write</button><button class="btn" id="rf-c">crash the leader</button><button class="btn" id="rf-r">restart crashed servers</button><button class="btn" id="rf-p">partition: leader + 1 | 3</button><button class="btn" id="rf-h">heal partition</button></div>
       <div class="ds-row" id="rf-speed"></div>
       <div class="demo-stage"><canvas id="rf-cv"></canvas></div>
       <div class="readout"><div><span>leader</span><b id="rf-ld" class="hl"></b></div><div><span>elections started</span><b id="rf-el"></b></div><div><span>committed entries</span><b id="rf-cm"></b></div><div><span>simulated time · without a leader</span><b id="rf-t"></b></div></div>
       <div class="ds-log" id="rf-log"></div>`);
    if (!root) return;
    var rnd = MK.rng(7), now = 0, msgs = [], nodes = [], group = [0, 0, 0, 0, 0], events = [], elections = 0, noLeader = 0, speed = 1 / 25;
    function rand(a, b) { return a + rnd() * (b - a); }
    function reset() {
      nodes = []; msgs = []; now = 0; elections = 0; noLeader = 0; events = [];
      for (var i = 0; i < N; i++) nodes.push({ id: i, up: true, role: "follower", term: 0, voted: null, log: [], commit: 0, deadline: rand(EMIN, EMAX), votes: 0, next: [], match: [], hbAt: 0 });
    }
    function say(t) { events.push("t=" + Math.round(now) + " ms  " + t); if (events.length > 3) events.shift(); }
    function send(from, to, m) { m.from = from; m.to = to; m.sent = now; m.at = now + rand(5, 15); msgs.push(m); }
    function linked(a, b) { return group[a] === group[b]; }
    function stepDown(n, t) { n.term = t; n.role = "follower"; n.voted = null; n.deadline = now + rand(EMIN, EMAX); }
    function lastTerm(n) { return n.log.length ? n.log[n.log.length - 1].term : 0; }
    function startElection(n) {
      n.role = "candidate"; n.term++; n.voted = n.id; n.votes = 1; n.deadline = now + rand(EMIN, EMAX); elections++;
      say("S" + (n.id + 1) + " timed out and asks for votes in term " + n.term);
      for (var j = 0; j < N; j++) if (j !== n.id) send(n.id, j, { type: "RV", term: n.term, li: n.log.length, lt: lastTerm(n) });
    }
    function becomeLeader(n) {
      n.role = "leader"; n.next = []; n.match = [];
      n.log.push({ term: n.term, noop: true });                    // a no-op entry commits earlier terms' entries
      for (var j = 0; j < N; j++) { n.next[j] = n.log.length; n.match[j] = 0; }
      n.match[n.id] = n.log.length; n.hbAt = now;
      say("S" + (n.id + 1) + " won term " + n.term + " with " + n.votes + " votes and appends a no-op entry");
    }
    function heartbeat(n) {
      for (var j = 0; j < N; j++) if (j !== n.id) {
        var prev = n.next[j] - 1;
        send(n.id, j, { type: "AE", term: n.term, prev: prev, pt: prev > 0 ? n.log[prev - 1].term : 0, ents: n.log.slice(prev).map(function (e) { return { term: e.term, noop: e.noop }; }), lc: n.commit });
      }
      n.hbAt = now + HB;
    }
    function advanceCommit(n) {
      for (var k = n.log.length; k > n.commit; k--) {
        if (n.log[k - 1].term !== n.term) break;
        var c = 0; for (var j = 0; j < N; j++) if (n.match[j] >= k) c++;
        if (c > N / 2) { say("S" + (n.id + 1) + " commits up to entry " + k + " (stored on " + c + " servers)"); n.commit = k; break; }
      }
    }
    function deliver(m) {
      var n = nodes[m.to];
      if (!n.up || !linked(m.from, m.to)) return;
      if (m.term > n.term) stepDown(n, m.term);
      if (m.type === "RV") {
        var upToDate = m.lt > lastTerm(n) || (m.lt === lastTerm(n) && m.li >= n.log.length);
        var grant = m.term === n.term && (n.voted === null || n.voted === m.from) && upToDate;
        if (grant) { n.voted = m.from; n.deadline = now + rand(EMIN, EMAX); }
        send(n.id, m.from, { type: "RVR", term: n.term, ok: grant });
      } else if (m.type === "RVR") {
        if (n.role === "candidate" && m.term === n.term && m.ok) { n.votes++; if (n.votes > N / 2) becomeLeader(n); }
      } else if (m.type === "AE") {
        if (m.term < n.term) { send(n.id, m.from, { type: "AER", term: n.term, ok: false, hint: n.log.length + 1 }); return; }
        n.role = "follower"; n.deadline = now + rand(EMIN, EMAX);
        if (m.prev > n.log.length || (m.prev > 0 && n.log[m.prev - 1].term !== m.pt)) {
          send(n.id, m.from, { type: "AER", term: n.term, ok: false, hint: Math.min(m.prev, n.log.length + 1) });
          return;
        }
        for (var k = 0; k < m.ents.length; k++) {
          var idx = m.prev + 1 + k;
          if (n.log.length >= idx && n.log[idx - 1].term !== m.ents[k].term) n.log.length = idx - 1;   // drop a conflicting suffix
          if (n.log.length < idx) n.log.push(m.ents[k]);
        }
        n.commit = Math.max(n.commit, Math.min(m.lc, m.prev + m.ents.length));
        send(n.id, m.from, { type: "AER", term: n.term, ok: true, match: m.prev + m.ents.length });
      } else if (m.type === "AER") {
        if (n.role !== "leader" || m.term !== n.term) return;
        if (m.ok) { n.match[m.from] = Math.max(n.match[m.from], m.match); n.next[m.from] = n.match[m.from] + 1; advanceCommit(n); }
        else n.next[m.from] = Math.max(1, Math.min(n.next[m.from] - 1, m.hint));
      }
    }
    function leaders() { return nodes.filter(function (n) { return n.up && n.role === "leader"; }); }
    function realLeader() {                         // a leader that can reach a majority (including itself)
      return leaders().filter(function (l) { var c = 0; nodes.forEach(function (n) { if (n.up && linked(l.id, n.id)) c++; }); return c > N / 2; })
        .sort(function (a, b) { return b.term - a.term; })[0] || null;
    }
    function advance(dt) {
      var target = now + dt;
      for (var guard = 0; guard < 100000; guard++) {
        var t = Infinity, kind = null, who = null;
        msgs.forEach(function (m) { if (m.at < t) { t = m.at; kind = "msg"; who = m; } });
        nodes.forEach(function (n) {
          if (!n.up) return;
          var tt = n.role === "leader" ? n.hbAt : n.deadline;
          if (tt < t) { t = tt; kind = "node"; who = n; }
        });
        if (t > target) break;
        if (!realLeader()) noLeader += t - now;
        now = t;
        if (kind === "msg") { msgs.splice(msgs.indexOf(who), 1); deliver(who); }
        else if (who.role === "leader") heartbeat(who); else startElection(who);
      }
      if (!realLeader()) noLeader += target - now;
      now = target;
    }
    var api = OG.canvas(root.querySelector("#rf-cv"), function (ctx, w, h) {
      if (!nodes.length) return;
      var pal = OG.palette(), cx = Math.min(150, w * 0.26), cy = h / 2, R = Math.min(92, h / 2 - 34);
      var pos = nodes.map(function (n, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / N; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
      for (var i = 0; i < N; i++) for (var j = i + 1; j < N; j++) MK.line(ctx, pos[i][0], pos[i][1], pos[j][0], pos[j][1], linked(i, j) ? pal.grid : pal.red, 1, linked(i, j) ? null : [3, 4]);
      msgs.forEach(function (m) {
        var f = Math.min(1, (now - m.sent) / (m.at - m.sent)), a = pos[m.from], b = pos[m.to];
        var c = m.type === "RV" ? pal.amber : m.type === "RVR" ? pal.green : pal.text;
        MK.dot(ctx, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, m.type === "AE" && m.ents.length ? 4 : 3, c);
      });
      nodes.forEach(function (n, i) {
        var col = !n.up ? pal.muted : n.role === "leader" ? pal.gold : n.role === "candidate" ? pal.violet : pal.cyan;
        MK.dot(ctx, pos[i][0], pos[i][1], 19, col, n.up ? pal.text : null);
        MK.text(ctx, n.up ? "S" + (i + 1) : "✕", pos[i][0], pos[i][1], "#0b0d12", pal, "center", 800, 12);
        MK.text(ctx, (n.up ? n.role : "down") + " · t" + n.term, pos[i][0], pos[i][1] + (pos[i][1] < cy ? -31 : 31), pal.muted, pal, "center", 600, 10);
      });
      // Logs
      var gx = Math.max(cx * 2 + 30, w * 0.5), cw = 26, maxLen = 0;
      nodes.forEach(function (n) { maxLen = Math.max(maxLen, n.log.length); });
      var cols = Math.max(1, Math.floor((w - gx - 40) / cw)), start = Math.max(0, maxLen - cols);
      MK.text(ctx, "logs" + (start > 0 ? " (last " + cols + " entries)" : ""), gx, 16, pal.muted, pal, "left", 600, 10);
      for (var c = 0; c < Math.min(cols, Math.max(maxLen, 1)); c++) MK.text(ctx, String(start + c + 1), gx + 34 + c * cw + cw / 2 - 2, 34, pal.muted, pal, "center", 600, 9);
      var hues = [pal.cyan, pal.violet, pal.green, pal.amber, pal.red, pal.gold];
      nodes.forEach(function (n, i) {
        var y = 52 + i * ((h - 70) / N);
        MK.text(ctx, "S" + (i + 1), gx, y + 10, n.up ? pal.text : pal.muted, pal, "left", 700, 11);
        for (var k = start; k < n.log.length; k++) {
          var x = gx + 34 + (k - start) * cw, e = n.log[k], col = hues[e.term % hues.length];
          ctx.globalAlpha = n.up ? 1 : 0.45;
          if (k < n.commit) { ctx.fillStyle = col; ctx.fillRect(x, y, cw - 4, 20); }
          ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, cw - 5, 19);
          MK.text(ctx, e.noop ? "·" + e.term : String(e.term), x + (cw - 4) / 2, y + 10, k < n.commit ? "#0b0d12" : col, pal, "center", 700, 10);
          ctx.globalAlpha = 1;
        }
      });
    }, { height: 280 });
    function upd() {
      var L = realLeader(), all = leaders();
      var stale = all.filter(function (l) { return l !== L; });
      root.querySelector("#rf-ld").textContent = (L ? "S" + (L.id + 1) + " · term " + L.term : "none") + (stale.length ? " (stale: " + stale.map(function (s) { return "S" + (s.id + 1); }).join(", ") + ")" : "");
      root.querySelector("#rf-el").textContent = elections;
      var maxC = 0; nodes.forEach(function (n) { maxC = Math.max(maxC, n.commit); });
      root.querySelector("#rf-cm").textContent = maxC;
      root.querySelector("#rf-t").textContent = (now / 1000).toFixed(2) + " s · " + (noLeader / 1000).toFixed(2) + " s";
      root.querySelector("#rf-log").innerHTML = events.map(OG.esc).join("<br>");
      root.dataset.leader = L ? L.id + 1 : 0; root.dataset.term = L ? L.term : 0; root.dataset.commit = maxC; root.dataset.elections = elections;
      root.dataset.logs = nodes.map(function (n) { return n.log.map(function (e) { return e.term; }).join(",") + "/" + n.commit; }).join(" | ");
      api.redraw();
    }
    root.querySelector("#rf-w").addEventListener("click", function () {
      var ls = leaders();
      if (!ls.length) { say("client write: no server believes it is leader; the client must retry"); upd(); return; }
      ls.forEach(function (l) { l.log.push({ term: l.term }); l.match[l.id] = l.log.length; say("client write appended at index " + l.log.length + " on S" + (l.id + 1) + " (term " + l.term + "), not yet committed"); });
      upd();
    });
    root.querySelector("#rf-c").addEventListener("click", function () {
      var L = realLeader() || leaders()[0];
      if (L) { L.up = false; say("S" + (L.id + 1) + " (leader, term " + L.term + ") crashed"); }
      upd();
    });
    root.querySelector("#rf-r").addEventListener("click", function () {
      nodes.forEach(function (n) { if (!n.up) { n.up = true; n.role = "follower"; n.deadline = now + rand(EMIN, EMAX); say("S" + (n.id + 1) + " restarted with its log and term " + n.term + " from disk"); } });
      upd();
    });
    root.querySelector("#rf-p").addEventListener("click", function () {
      var L = realLeader() || leaders()[0] || nodes[0], other = (L.id + 1) % N;
      group = nodes.map(function (n) { return n.id === L.id || n.id === other ? 1 : 0; });
      say("partition: {S" + (L.id + 1) + ", S" + (other + 1) + "} cannot reach the other three");
      upd();
    });
    root.querySelector("#rf-h").addEventListener("click", function () { group = [0, 0, 0, 0, 0]; say("partition healed"); upd(); });
    MK.chips(root.querySelector("#rf-speed"), [{ label: "slow motion (1/25)", value: 1 / 25 }, { label: "faster (1/5)", value: 1 / 5 }, { label: "pause", value: 0 }], speed, function (v) { speed = v; });
    reset();
    var last = null;
    function frame(ts) {
      if (last !== null && speed > 0 && document.visibilityState !== "hidden") { advance(Math.min(100, ts - last) * speed); upd(); }
      last = ts; requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    root._sim = { advance: function (ms) { advance(ms); upd(); }, pause: function () { speed = 0; } };
    upd();
  }

  /* ======================================================================
     Election timing: randomized timeouts versus split votes
     ====================================================================== */
  function electionLab() {
    var T = 150, HB = 50, TRIALS = 2000, CAP = 10000;
    var root = MK.mount("demo-election",
      `<p class="demo-desc">The leader of an N-server Raft cluster crashes. Each follower's election timer was last reset by a heartbeat (sent every ${HB} ms) and fires after ${T} ms plus a random extra drawn from \\([0, R]\\). The first follower to fire asks for votes; anyone whose timer fires before that request reaches them also becomes a candidate, and the votes may split, forcing another round. The simulation runs ${TRIALS.toLocaleString("en-US")} crashes and plots the distribution of the time until a new leader is elected.</p>
       <div class="ds-row" id="el-n"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="el-cv"></canvas></div>
         <div class="readout"><div><span>median time without a leader</span><b id="el-med" class="hl"></b></div><div><span>99th percentile</span><b id="el-p99"></b></div><div><span>crashes needing more than one round</span><b id="el-split"></b></div><div><span>worst of ${TRIALS.toLocaleString("en-US")}</span><b id="el-max"></b></div></div>
         <p class="ds-msg" id="el-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("el-r", "randomization range R (ms)", 0, 300, 5, 150)}
         ${MK.slider("el-d", "one-way message delay (ms)", 1, 60, 1, 5)}
         <p class="small muted" style="margin:6px 0 0">Each message's delay varies by ±50% around the chosen value. A candidate whose round fails waits a new random timeout before trying again in a higher term.</p>
       </div></div>`);
    if (!root) return;
    OG.renderMath(root);
    var st = { n: 5, r: 150, d: 5 }, res = null;
    function trial(r) {
      var n = st.n, live = n - 1, need = Math.floor(n / 2) + 1, q = [];
      function push(ev) { var i = q.length; while (i > 0 && q[i - 1].t > ev.t) i--; q.splice(i, 0, ev); }
      function delay() { return st.d * (0.5 + r()); }
      var nodes = [], crashT = r() * HB;                             // the crash comes at a random point in the heartbeat cycle
      for (var i = 0; i < live; i++) {
        var lastHb = -crashT + delay();                             // last heartbeat received, relative to the crash
        nodes.push({ term: 0, voted: -1, cand: false, votes: 0, timer: 0 });
        nodes[i].timer = lastHb + T + r() * st.r;
        push({ t: nodes[i].timer, k: "timeout", i: i, gen: 0 });
      }
      var gens = new Array(live).fill(0), rounds = 0, maxTerm = 0;
      while (q.length) {
        var ev = q.shift();
        if (ev.t > CAP) return { t: CAP, rounds: rounds };
        var nd = nodes[ev.i];
        if (ev.k === "timeout") {
          if (ev.gen !== gens[ev.i]) continue;                     // timer was reset
          nd.term++; nd.cand = true; nd.voted = ev.i; nd.votes = 1;
          if (nd.term > maxTerm) { maxTerm = nd.term; rounds++; }
          gens[ev.i]++; push({ t: ev.t + T + r() * st.r, k: "timeout", i: ev.i, gen: gens[ev.i] });
          for (var j = 0; j < live; j++) if (j !== ev.i) push({ t: ev.t + delay(), k: "rv", i: j, from: ev.i, term: nd.term });
        } else if (ev.k === "rv") {
          if (ev.term > nd.term) { nd.term = ev.term; nd.cand = false; nd.voted = -1; }
          var grant = ev.term === nd.term && (nd.voted === -1 || nd.voted === ev.from);
          if (grant) { nd.voted = ev.from; gens[ev.i]++; push({ t: ev.t + T + r() * st.r, k: "timeout", i: ev.i, gen: gens[ev.i] }); }
          push({ t: ev.t + delay(), k: "rvr", i: ev.from, term: nd.term, ok: grant });
        } else if (ev.k === "rvr") {
          if (ev.term > nd.term) { nd.term = ev.term; nd.cand = false; nd.voted = -1; continue; }
          if (nd.cand && ev.term === nd.term && ev.ok) { nd.votes++; if (nd.votes >= need) return { t: ev.t, rounds: rounds }; }
        }
      }
      return { t: CAP, rounds: rounds };
    }
    function run() {
      var r = MK.rng(101 + st.n), ts = [], multi = 0;
      for (var k = 0; k < TRIALS; k++) { var o = trial(r); ts.push(o.t); if (o.rounds > 1) multi++; }
      ts.sort(function (a, b) { return a - b; });
      return { ts: ts, multi: multi / TRIALS, med: ts[Math.floor(TRIALS / 2)], p99: ts[Math.floor(0.99 * (TRIALS - 1))], max: ts[TRIALS - 1] };
    }
    function fmt(v) { return v >= CAP ? "≥ 10 s" : v >= 1000 ? (v / 1000).toFixed(2) + " s" : Math.round(v) + " ms"; }
    var api = OG.canvas(root.querySelector("#el-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), P = mp(w, h, 2, 4, 0, 1, { l: 46, r: 14, t: 14, b: 30 });
      [100, 200, 300, 500, 1000, 2000, 5000, 10000].forEach(function (v) { var x = P.x(Math.log10(v)); MK.line(ctx, x, P.y(0), x, P.y(1), pal.grid, 1); MK.text(ctx, fmt(v).replace("≥ ", ""), x, h - 12, pal.muted, pal, "center", 600, 9.5); });
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { MK.line(ctx, P.x(2), P.y(q), P.x(4), P.y(q), pal.grid, 1); MK.text(ctx, Math.round(q * 100) + "%", P.x(2) - 6, P.y(q), pal.muted, pal, "right", 600, 9.5); });
      MK.text(ctx, "share of crashes with a new leader within…", P.x(4) - 6, P.y(0.1), pal.muted, pal, "right", 600, 10);
      ctx.beginPath();
      var n = res.ts.length;
      for (var i = 0; i < n; i++) { var x = P.x(Math.log10(Math.max(100, res.ts[i]))), y = P.y((i + 1) / n); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2.6; ctx.stroke();
      MK.line(ctx, P.x(Math.log10(res.p99)), P.y(0), P.x(Math.log10(res.p99)), P.y(0.99), pal.red, 1.2, [4, 4]);
      MK.text(ctx, "p99", P.x(Math.log10(res.p99)) + 4, P.y(0.12), pal.red, pal, "left", 700, 10);
    }, { height: 230 });
    function upd() {
      res = run();
      root.querySelector("#el-med").textContent = fmt(res.med);
      root.querySelector("#el-p99").textContent = fmt(res.p99);
      root.querySelector("#el-split").textContent = (res.multi * 100).toFixed(1) + "%";
      root.querySelector("#el-max").textContent = fmt(res.max);
      var m = root.querySelector("#el-msg");
      m.classList.toggle("bad", res.p99 > 1000);
      m.textContent = st.r === 0
        ? "Without randomization every follower times out at almost the same moment, all become candidates, and the votes split again and again: " + (res.multi * 100).toFixed(1) + "% of crashes need more than one round."
        : res.p99 > 1000
          ? "The random range is too small compared with the message delay: candidates collide often (" + (res.multi * 100).toFixed(1) + "% of crashes need several rounds), and the slowest elections take " + fmt(res.p99) + " at p99."
          : "Spreading timeouts over " + st.r + " ms lets one follower usually time out, win and announce itself before the others fire: only " + (res.multi * 100).toFixed(1) + "% of crashes need a second round.";
      api.redraw();
    }
    MK.chips(root.querySelector("#el-n"), [{ label: "3 servers", value: 3 }, { label: "5 servers", value: 5 }, { label: "7 servers", value: 7 }], st.n, function (v) { st.n = v; upd(); });
    MK.bind(root, "el-r", null, function (v) { st.r = v; upd(); });
    MK.bind(root, "el-d", null, function (v) { st.d = v; upd(); });
    upd();
  }
})();
