/* ==========================================================================
   Distributed Systems & Kafka · Chapter 3 · Kafka Internals — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ds-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ds-msg.bad{color:var(--red)}",
    ".ds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ds-row .lbl{font-size:12.5px;color:var(--text-3);min-width:9.5em}"
  ]);

  OG.onReady(function () { isrLab(); rebalanceLab(); });

  function hatch(ctx, x, y, w, h, color) {                           // red diagonal stripes: "nobody is processing this"
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = color; ctx.globalAlpha = 0.16; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 0.95;
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
    for (var k = x - h; k < x + w; k += 5) { ctx.moveTo(k, y + h); ctx.lineTo(k + h, y); }
    ctx.stroke(); ctx.restore();
  }
  function fmtS(ms) { return ms >= 1000 ? (ms / 1000).toFixed(ms >= 10000 ? 1 : 2) + " s" : Math.round(ms) + " ms"; }

  /* ======================================================================
     Replication lab: acks, min.insync.replicas, ISR shrink and leader election
     ====================================================================== */
  function isrLab() {
    var DT = 10, DUR = 60000, CATCH = 20, REQTO = 30000, S0 = 10000, SAMPLE = 10;
    var root = MK.mount("demo-isr",
      `<p class="demo-desc">One partition with three replicas; broker 1 starts as leader. A producer sends 100 records a second, one record per request. Followers normally trail the leader by 0–3 records. At <b>t = 10 s</b> one follower (or both) stalls, for example on a slow disk, and stops fetching for the chosen time, then catches up at 2,000 records a second. A follower that has not caught up for <code>replica.lag.time.max.ms</code> is removed from the ISR (the leader checks every half of that interval), and it rejoins once it has caught up. Then the leader crashes and does not come back. The strips show each broker's ISR membership and what happened to every produce request.</p>
       <div class="ds-row"><span class="lbl">producer acks</span><span id="is-acks"></span></div>
       <div class="ds-row"><span class="lbl">min.insync.replicas</span><span id="is-min"></span></div>
       <div class="ds-row"><span class="lbl">when the ISR is empty</span><span id="is-el"></span></div>
       <div class="ds-row"><span class="lbl">stalled followers</span><span id="is-sc"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="is-cv"></canvas></div>
         <div class="readout"><div><span>requests that failed (the client sees an error)</span><b id="is-f"></b></div><div><span>acknowledged records lost</span><b id="is-l" class="hl"></b></div><div><span>slowest acknowledgement</span><b id="is-s"></b></div><div><span>partition offline</span><b id="is-o"></b></div></div>
         <p class="ds-msg" id="is-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("is-d", "stall duration (s)", 0, 40, 1, 20)}
         ${MK.slider("is-c", "leader crashes at (s)", 5, 55, 1, 27)}
         ${MK.slider("is-lag", "replica.lag.time.max.ms (s)", 2, 30, 1, 10)}
         <p class="small muted" style="margin:6px 0 0">Produce requests time out after 30 s (<code>request.timeout.ms</code>). Requests in flight on the crashed leader fail and would be retried by the client. Kafka's default for <code>replica.lag.time.max.ms</code> is 30 s; 10 s matches the lab cluster below.</p>
       </div></div>`);
    if (!root) return;
    var st = { acks: "all", min: 2, el: "classic", both: true, stall: 20, crash: 27, lag: 10 }, res = null;

    function sim() {
      var r = MK.rng(11), leo = [0, 0, 0], alive = [1, 1, 1], isr = [1, 1, 1], elr = [0, 0, 0], caught = [0, 0, 0], leader = 0, hw = 0;
      var nT = DUR / DT, out = new Int8Array(nT), offTick = [], acked = [], pending = [];
      var maxAt = 0, samples = [], fails = 0, lost = 0, written = 0, maxLat = 0, offlineMs = 0, crashed = false, offline = false, how = "", nl = -1;
      function nIsr() { var n = 0; for (var i = 0; i < 3; i++) if (alive[i] && isr[i]) n++; return n; }
      function minLeo() { var m = Infinity; for (var i = 0; i < 3; i++) if (alive[i] && isr[i]) m = Math.min(m, leo[i]); return m; }
      function crash(t) {
        crashed = true; alive[0] = 0; isr[0] = 0; elr[0] = 0;
        var c = [1, 2].filter(function (f) { return isr[f]; });
        var e = [1, 2].filter(function (f) { return elr[f]; });
        if (c.length) { nl = c[0]; how = "clean"; }
        else if (st.el === "elr" && e.length) { nl = e[0]; how = "elr"; }
        else if (st.el === "unclean") { nl = 1; how = "unclean"; }
        else { offline = true; how = "offline"; }
        pending.forEach(function (p) { out[p.k] = 2; fails++; }); pending = [];
        if (nl < 0) return;
        written = leo[0] - leo[nl];
        for (var o = leo[nl]; o < leo[0]; o++) if (acked[o]) { lost++; out[offTick[o]] = 3; }
        leader = nl;
        for (var f = 0; f < 3; f++) {
          if (!alive[f]) continue;
          if (f !== nl) leo[f] = Math.min(leo[f], leo[nl]);           // a follower ahead of the new leader truncates
          isr[f] = f === nl || (isr[f] ? 1 : 0); elr[f] = 0;
          if (isr[f]) caught[f] = t;
        }
        hw = Math.min(hw, leo[nl]);
      }
      for (var k = 0; k < nT; k++) {
        var t = k * DT;
        if (!crashed && t >= st.crash * 1000) crash(t);
        if (!offline) {
          for (var f = 0; f < 3; f++) {
            if (f === leader || !alive[f]) continue;
            var stalled = (f === 1 || (st.both && f === 2)) && t >= S0 && t < S0 + st.stall * 1000;
            if (stalled) continue;                                       // no fetch, so the leader learns nothing about this replica
            var target = leo[leader] - Math.floor(r() * 3); if (target > leo[f]) leo[f] = Math.min(target, leo[f] + CATCH);
            if (leo[leader] - leo[f] <= 3) caught[f] = t;
            if (!isr[f] && leo[f] >= hw && leo[leader] - leo[f] <= 3) { isr[f] = 1; elr[f] = 0; }   // caught up again: rejoin
          }
          if (t > 0 && t % (st.lag * 500) === 0) {                     // the leader's periodic ISR check
            var removed = [];
            for (f = 0; f < 3; f++) if (f !== leader && alive[f] && isr[f] && t - caught[f] > st.lag * 1000) { isr[f] = 0; removed.push(f); }
            if (st.el === "elr" && removed.length && nIsr() < st.min) removed.forEach(function (x) { elr[x] = 1; });
          }
        }
        var n = nIsr();
        if (offline) { out[k] = 2; fails++; offlineMs += DT; }
        else if (st.acks === "all" && n < st.min) { out[k] = 2; fails++; }      // NotEnoughReplicas: rejected before the append
        else {
          var o = leo[leader]++; offTick[o] = k;
          if (st.acks === "1") acked[o] = 1; else pending.push({ o: o, k: k });
        }
        if (!offline) {
          var m = minLeo();
          if (st.el !== "elr" || n >= st.min) hw = Math.max(hw, m);       // with ELR the high watermark waits for min.insync replicas
        }
        while (pending.length && pending[0].o < hw) {
          var p = pending.shift();
          if (n < st.min) { out[p.k] = 2; fails++; }                       // NotEnoughReplicasAfterAppend
          else { acked[p.o] = 1; var lat = t - p.k * DT; if (lat > maxLat) { maxLat = lat; maxAt = p.k * DT; } out[p.k] = lat > 500 ? 1 : 0; }
        }
        while (pending.length && t - pending[0].k * DT >= REQTO) { out[pending.shift().k] = 2; fails++; }
        if (k % SAMPLE === 0) {
          var s = { lag: [], role: [] };
          for (f = 0; f < 3; f++) {
            s.role[f] = !alive[f] ? 3 : offline ? 0 : f === leader ? 2 : isr[f] ? 1 : elr[f] ? 4 : 0;
            s.lag[f] = alive[f] && !offline && f !== leader ? leo[leader] - leo[f] : null;
          }
          samples.push(s);
        }
      }
      pending.forEach(function (p) { maxLat = Math.max(maxLat, DUR - p.k * DT); out[p.k] = 1; });
      return { maxAt: maxAt, out: out, samples: samples, fails: fails, lost: lost, written: written, maxLat: maxLat, offlineMs: offlineMs, how: how, nl: nl };
    }

    var api = OG.canvas(root.querySelector("#is-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 74, R = 12, top = 24, lagH = 112, x = function (ms) { return L + ms / DUR * (w - L - R); };
      var maxLag = 10; res.samples.forEach(function (s) { s.lag.forEach(function (v) { if (v != null && v > maxLag) maxLag = v; }); });
      var nice = [10, 50, 100, 500, 1000, 2000, 3000, 5000], ymax = nice.filter(function (v) { return v >= maxLag; })[0] || maxLag;
      var y = function (v) { return top + lagH - v / ymax * lagH; };
      ctx.fillStyle = pal.amber; ctx.globalAlpha = 0.1;
      ctx.fillRect(x(S0), top, x(S0 + st.stall * 1000) - x(S0), lagH); ctx.globalAlpha = 1;
      [0, ymax / 2, ymax].forEach(function (v) { MK.line(ctx, L, y(v), w - R, y(v), pal.grid, 1); MK.text(ctx, String(v), L - 6, y(v), pal.muted, pal, "right", 600, 9.5); });
      MK.text(ctx, "records each follower is behind the leader", L, 9, pal.muted, pal, "left", 600, 9.5);
      [[1, pal.cyan, 4, null], [2, pal.violet, 1.8, [6, 4]]].forEach(function (b) {
        ctx.beginPath(); var on = false;
        res.samples.forEach(function (s, i) {
          var v = s.lag[b[0]], xx = x(i * SAMPLE * DT);
          if (v == null) { on = false; return; }
          if (on) ctx.lineTo(xx, y(v)); else { ctx.moveTo(xx, y(v)); on = true; }
        });
        ctx.strokeStyle = b[1]; ctx.lineWidth = b[2]; ctx.setLineDash(b[3] || []); ctx.stroke(); ctx.setLineDash([]);
      });
      MK.text(ctx, "━ broker 2", w - R - 136, 9, pal.cyan, pal, "left", 700, 10);
      MK.text(ctx, "┅ broker 3", w - R - 66, 9, pal.violet, pal, "left", 700, 10);
      var rowY = top + lagH + 14, rowH = 13, gap = 5, bw = Math.max(1, (w - L - R) / res.samples.length + 0.5);
      ["broker 1", "broker 2", "broker 3"].forEach(function (name, b) {
        var yy = rowY + b * (rowH + gap);
        MK.text(ctx, name, L - 6, yy + rowH / 2, pal.text, pal, "right", 600, 10);
        res.samples.forEach(function (s, i) {
          var c = { 1: pal.green, 2: pal.gold, 3: pal.muted, 4: pal.violet }[s.role[b]];
          if (!c) return;
          ctx.fillStyle = c; ctx.globalAlpha = s.role[b] === 1 ? 0.75 : s.role[b] === 3 ? 0.25 : 0.95; ctx.fillRect(x(i * SAMPLE * DT), yy, bw, rowH);
        });
        ctx.globalAlpha = 1; ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.strokeRect(L, yy, w - L - R, rowH);
      });
      var py = rowY + 3 * (rowH + gap) + 4;
      MK.text(ctx, "requests", L - 6, py + rowH / 2, pal.text, pal, "right", 600, 10);
      var bins = res.samples.length, per = res.out.length / bins;
      for (var i = 0; i < bins; i++) {
        var worst = 0; for (var j = 0; j < per; j++) worst = Math.max(worst, res.out[i * per + j]);
        ctx.fillStyle = [pal.green, pal.gold, pal.phase, pal.red][worst]; ctx.globalAlpha = worst === 0 ? 0.55 : 0.95;
        ctx.fillRect(x(i * per * DT), py, bw, rowH);
      }
      ctx.globalAlpha = 1;
      var cx = x(st.crash * 1000);
      MK.line(ctx, cx, top, cx, py + rowH, pal.red, 1.6, [5, 4]);
      MK.text(ctx, "leader crashes", cx + (cx > w - 120 ? -5 : 5), top + 30, pal.red, pal, cx > w - 120 ? "right" : "left", 700, 10);
      for (var s = 0; s <= 60; s += 10) MK.text(ctx, s + " s", x(s * 1000), py + rowH + 12, pal.muted, pal, "center", 600, 9.5);
      ctx.font = "600 10px sans-serif";
      [["brokers:", [[pal.gold, "leader"], [pal.green, "in ISR", 0.75], [pal.violet, "ELR"], [pal.muted, "crashed", 0.25]]],
       ["requests:", [[pal.green, "ok", 0.55], [pal.gold, "ack > 0.5 s"], [pal.phase, "failed"], [pal.red, "acked, then lost"]]]].forEach(function (row, ri) {
        var ly = py + rowH + 30 + ri * 16, lx = L;
        MK.text(ctx, row[0], lx - 6, ly, pal.muted, pal, "right", 600, 10);
        row[1].forEach(function (it) {
          if (it[1] === "ELR" && st.el !== "elr") return;
          ctx.fillStyle = it[0]; ctx.globalAlpha = it[2] || 0.95; ctx.fillRect(lx, ly - 5, 10, 10); ctx.globalAlpha = 1;
          MK.text(ctx, it[1], lx + 14, ly, pal.muted, pal, "left", 600, 10);
          lx += 14 + ctx.measureText(it[1]).width + 14;
        });
      });
    }, { height: 284 });

    function upd() {
      res = sim(); root._res = res;
      root.querySelector("#is-f").textContent = res.fails.toLocaleString("en-US");
      root.querySelector("#is-l").textContent = res.lost.toLocaleString("en-US");
      root.querySelector("#is-s").textContent = fmtS(res.maxLat);
      root.querySelector("#is-o").textContent = res.offlineMs ? fmtS(res.offlineMs) : "never";
      var m = root.querySelector("#is-msg"), t;
      m.classList.toggle("bad", res.lost > 0);
      if (res.how === "offline") t = "When the leader crashed the ISR held only the leader, so no replica could take over without losing data and the partition went offline: every later request failed. It stays offline until broker 1 returns, or until an operator allows an unclean election.";
      else if (res.how === "unclean") t = "The ISR held only the leader, so the controller made an out-of-sync replica leader (an unclean election). " + res.written.toLocaleString("en-US") + " records the old leader had written are gone, " + (res.lost ? res.lost.toLocaleString("en-US") + " of them acknowledged to the producer." : "none of them acknowledged, because the producer had been refused while the ISR was too small.");
      else if (res.how === "elr") t = "The ISR held only the leader, but the stalled replica was in the ELR: the high watermark had not advanced while the ISR was below min.insync.replicas, so it held every committed record and became leader cleanly. It lacked " + res.written.toLocaleString("en-US") + " uncommitted records" + (res.lost ? ", " + res.lost.toLocaleString("en-US") + " of which acks=1 had already acknowledged." : ", none of them acknowledged.");
      else t = "An in-sync follower took over. " + (res.written ? "It lacked the " + res.written.toLocaleString("en-US") + " newest record" + (res.written > 1 ? "s" : "") + (res.lost ? ", and acks=1 had already acknowledged " + res.lost.toLocaleString("en-US") + " of them: lost." : ", none acknowledged.") : "It had every record.") +
        (res.written > 10 ? " It still counted as in sync because it had been behind for less than replica.lag.time.max.ms." : "");
      if (res.how !== "offline" && st.acks === "all" && st.min === 1 && res.lost === 0 && res.how === "clean") t += " Note that min.insync.replicas = 1 let acks=all succeed with the leader alone while the followers were stalled.";
      m.textContent = t;
      api.redraw();
    }
    MK.chips(root.querySelector("#is-acks"), [{ label: "acks=1", value: "1" }, { label: "acks=all", value: "all" }], st.acks, function (v) { st.acks = v; upd(); });
    MK.chips(root.querySelector("#is-min"), [{ label: "1", value: 1 }, { label: "2", value: 2 }], st.min, function (v) { st.min = v; upd(); });
    MK.chips(root.querySelector("#is-el"), [{ label: "stay offline (classic)", value: "classic" }, { label: "unclean election", value: "unclean" }, { label: "elect from ELR (Kafka 4.x)", value: "elr" }], st.el, function (v) { st.el = v; upd(); });
    MK.chips(root.querySelector("#is-sc"), [{ label: "broker 2 only", value: false }, { label: "brokers 2 and 3", value: true }], st.both, function (v) { st.both = v; upd(); });
    MK.bind(root, "is-d", null, function (v) { st.stall = v; upd(); });
    MK.bind(root, "is-c", null, function (v) { st.crash = v; upd(); });
    MK.bind(root, "is-lag", null, function (v) { st.lag = v; upd(); });
    upd();
  }

  /* ======================================================================
     Consumer-group rebalances: eager vs cooperative vs static membership
     ====================================================================== */
  function rebalanceLab() {
    var NP = 12, T = 90, HB = 3, SYNC = 0.1, RESTART = 8;
    var root = MK.mount("demo-rebalance",
      `<p class="demo-desc">A consumer group reads a 12-partition topic with the classic group protocol. Each row is a partition, coloured by the consumer processing it; <b>red gaps are time when nobody processes it</b>. When membership changes, the coordinator starts a rebalance; each member notices on its next heartbeat (every ${HB} s) and rejoins on its next <code>poll()</code>, after finishing the batch it is working on. A crashed consumer is noticed only when its session times out.</p>
       <div class="ds-row"><span class="lbl">what happens</span><span id="rb-sc"></span></div>
       <div class="ds-row"><span class="lbl">rebalance protocol</span><span id="rb-pr"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="rb-cv"></canvas></div>
         <div class="readout"><div><span>partitions that stopped at some point</span><b id="rb-n"></b></div><div><span>partitions that changed owner</span><b id="rb-m"></b></div><div><span>partition-seconds without processing</span><b id="rb-p" class="hl"></b></div><div><span>longest gap on one partition</span><b id="rb-g"></b></div></div>
         <p class="ds-msg" id="rb-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("rb-b", "time to process one poll's batch (s)", 0.1, 5, 0.1, 2)}
         ${MK.slider("rb-s", "session.timeout.ms (s)", 10, 60, 1, 45)}
         ${MK.slider("rb-w", "warm-up after a partition changes owner (s)", 0, 10, 0.5, 5)}
         <p class="small muted" style="margin:6px 0 0">Eager uses the range assignor; cooperative uses the cooperative-sticky assignor. In the rolling restart each consumer is down for ${RESTART} s. Static membership means each consumer sets <code>group.instance.id</code>. Warm-up is the time a new owner needs before it processes at full speed: restoring local state, filling caches, re-reading from the committed offset.</p>
       </div></div>`);
    if (!root) return;
    var st = { sc: "out", pr: "eager", b: 2, s: 45, w: 5 }, res = null;
    var COLORS = ["cyan", "violet", "gold", "phase"];

    function rangeAssign(ms) {
      var tgt = [], n = ms.length, base = Math.floor(NP / n), extra = NP % n, p = 0;
      ms.slice().sort().forEach(function (m, i) { for (var k = 0; k < base + (i < extra ? 1 : 0); k++) tgt[p++] = m; });
      return tgt;
    }
    function stickyAssign(ms, owner) {
      var n = ms.length, base = Math.floor(NP / n), extra = NP % n, cap = {}, tgt = [], have = {};
      ms.forEach(function (m) { have[m] = owner.filter(function (o) { return o === m; }).length; });
      ms.slice().sort(function (a, b) { return have[b] - have[a] || a - b; }).forEach(function (m, i) { cap[m] = base + (i < extra ? 1 : 0); });
      var used = {}; ms.forEach(function (m) { used[m] = 0; });
      for (var p = 0; p < NP; p++) if (ms.indexOf(owner[p]) >= 0 && used[owner[p]] < cap[owner[p]]) { tgt[p] = owner[p]; used[owner[p]]++; }
      for (p = 0; p < NP; p++) if (tgt[p] === undefined) {
        var m = ms.filter(function (x) { return used[x] < cap[x]; })[0]; tgt[p] = m; used[m]++;
      }
      return tgt;
    }

    function sim() {
      var r = MK.rng(23), B = st.b, SES = st.s, coop = st.pr !== "eager", stat = st.pr === "static";
      var initial = st.sc === "in" ? [0, 1, 2, 3] : [0, 1, 2];
      var members = initial.slice(), owner = rangeAssign(members), seg = [], rounds = 0, moves = 0, busy = 0, marks = [];
      for (var p = 0; p < NP; p++) seg.push([{ a: 0, b: T, c: owner[p] }]);
      function setP(p, t, c) {
        var s = seg[p][seg[p].length - 1];
        if (s.c === c) return;
        if (t <= s.a) { s.c = c; return; }
        s.b = t; seg[p].push({ a: t, b: T, c: c });
      }
      function delay() { return r() * HB + r() * B; }
      function assign(p, t, c) {                                       // a new owner first warms up; the old owner resumes at once
        if (c !== owner[p]) { moves++; setP(p, t, -1); owner[p] = c; setP(p, t + st.w, c); }
        else setP(p, t, c);
      }
      function rebalance(t0, joiner) {
        t0 = Math.max(t0, busy);
        var ms = members.slice(), d = {}, tB = t0;
        ms.forEach(function (m) { d[m] = m === joiner ? 0 : delay(); tB = Math.max(tB, t0 + d[m]); });
        rounds++;
        if (!coop) {
          for (var p = 0; p < NP; p++) if (ms.indexOf(owner[p]) >= 0) setP(p, t0 + d[owner[p]], -1);   // eager: everyone revokes everything
          tB += SYNC;
          var tgt = rangeAssign(ms);
          for (p = 0; p < NP; p++) assign(p, tB, tgt[p]);
          busy = tB; return;
        }
        tB += SYNC;
        var tg = stickyAssign(ms, owner), moved = [];
        for (p = 0; p < NP; p++) {
          if (ms.indexOf(owner[p]) < 0) assign(p, tB, tg[p]);          // unowned: assigned at once
          else if (tg[p] !== owner[p]) { moved.push(p); setP(p, tB, -1); }                          // revoked now, assigned next round
        }
        busy = tB;
        if (!moved.length) return;
        rounds++;
        var revokers = moved.map(function (p) { return owner[p]; }), tB2 = tB;
        ms.forEach(function (m) { tB2 = Math.max(tB2, tB + (revokers.indexOf(m) >= 0 ? 0 : delay())); });
        tB2 += SYNC;
        moved.forEach(function (p) { assign(p, tB2, tg[p]); });
        busy = tB2;
      }
      function pauseOwned(c, t) { for (var p = 0; p < NP; p++) if (owner[p] === c) setP(p, t, -1); }
      function leave(c, t, graceful) {
        pauseOwned(c, t);
        if (stat || !graceful) {                                     // no LeaveGroup: the coordinator waits for the session to expire
          marks.push([t, graceful ? "C" + (c + 1) + " stops" : "C" + (c + 1) + " crashes"]);
          return t + SES;
        }
        marks.push([t, "C" + (c + 1) + " leaves"]);
        members.splice(members.indexOf(c), 1); rebalance(t, -1); return null;
      }
      function expel(c, t) { marks.push([t, "session of C" + (c + 1) + " expires"]); members.splice(members.indexOf(c), 1); rebalance(t, -1); }
      if (st.sc === "out") { marks.push([10, "C4 joins"]); members.push(3); rebalance(10, 3); }
      else if (st.sc === "in") { var ex = leave(3, 10, true); if (ex !== null) expel(3, ex); }
      else if (st.sc === "crash") { leave(2, 10, false); expel(2, 10 + SES); }
      else {
        [0, 1, 2].forEach(function (c, i) {
          var t = 10 + 25 * i, back = t + RESTART, ex2 = leave(c, t, true);
          if (ex2 !== null && back < ex2) {                           // static member back before its session expired: same partitions, no rebalance
            marks.push([back, "C" + (c + 1) + " back"]);
            for (var p = 0; p < NP; p++) if (owner[p] === c) setP(p, back, c);
          } else {
            if (ex2 !== null) expel(c, ex2);
            marks.push([Math.max(back, busy), "C" + (c + 1) + " rejoins"]); members.push(c); members.sort(); rebalance(back, c);
          }
        });
      }
      var paused = 0, longest = 0, hit = 0;
      seg.forEach(function (ss) {
        var any = false;
        ss.forEach(function (s) { if (s.c === -1) { var len = Math.min(s.b, T) - s.a; paused += len; longest = Math.max(longest, len); any = true; } });
        if (any) hit++;
      });
      return { hit: hit, seg: seg, rounds: rounds, moves: moves, paused: paused, longest: longest, marks: marks };
    }

    var api = OG.canvas(root.querySelector("#rb-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 34, R = 12, top = 40, rh = 13, gap = 3, x = function (t) { return L + t / T * (w - L - R); };
      res.seg.forEach(function (ss, p) {
        var y = top + p * (rh + gap);
        MK.text(ctx, "P" + p, L - 6, y + rh / 2, pal.muted, pal, "right", 600, 9.5);
        ss.forEach(function (s) {
          var x0 = x(s.a), ww = Math.max(1, x(Math.min(s.b, T)) - x0);
          if (s.c === -1) hatch(ctx, x0, y, ww, rh, pal.red);
          else { ctx.fillStyle = pal[COLORS[s.c]]; ctx.globalAlpha = 0.6; ctx.fillRect(x0, y, ww, rh); }
        });
        ctx.globalAlpha = 1;
      });
      var bottom = top + NP * (rh + gap);
      res.marks.forEach(function (mk, i) {
        var xx = x(mk[0]), yy = i % 2 ? 26 : 12, right = xx > w - 110;
        MK.line(ctx, xx, yy + 5, xx, bottom, pal.text, 1, [3, 3]);
        MK.text(ctx, mk[1], xx + (right ? -4 : 4), yy, pal.text, pal, right ? "right" : "left", 700, 10);
      });
      for (var s = 0; s <= T; s += 10) MK.text(ctx, s + " s", x(s), bottom + 10, pal.muted, pal, "center", 600, 9.5);
      var lx = L, ly = bottom + 28;
      ctx.font = "600 10px sans-serif";
      ["C1", "C2", "C3", "C4", "nobody"].forEach(function (lab, i) {
        if (i < 4) { ctx.fillStyle = pal[COLORS[i]]; ctx.globalAlpha = 0.6; ctx.fillRect(lx, ly - 5, 10, 10); ctx.globalAlpha = 1; }
        else hatch(ctx, lx, ly - 5, 10, 10, pal.red);
        MK.text(ctx, lab, lx + 14, ly, pal.muted, pal, "left", 600, 10); lx += 14 + ctx.measureText(lab).width + 14;
      });
    }, { height: 274 });

    function upd() {
      res = sim();
      root.querySelector("#rb-n").textContent = res.hit + " of 12";
      root.querySelector("#rb-m").textContent = res.moves;
      root.querySelector("#rb-p").textContent = Math.round(res.paused);
      root.querySelector("#rb-g").textContent = res.longest.toFixed(1) + " s";
      var m = root.querySelector("#rb-msg"), t, ps = Math.round(res.paused);
      var rounds = res.rounds + " rebalance round" + (res.rounds === 1 ? "" : "s");
      m.classList.toggle("bad", res.longest > 20);
      if (st.sc === "crash") t = "The crashed consumer's partitions sit unprocessed until its session times out (" + st.s + " s) and a rebalance hands them over: " + res.longest.toFixed(1) + " s for the worst one. A shorter session timeout notices crashes sooner but also evicts healthy consumers that miss heartbeats for that long.";
      else if (st.pr === "eager") t = "Eager rebalancing stops the world: every consumer gives up all its partitions and waits for the slowest member to rejoin, so all 12 partitions stop, " + res.moves + " change owner and must warm up again, " + ps + " partition-seconds in total over " + rounds + ".";
      else if (st.pr === "static" && st.sc === "in") t = "With static membership a consumer that shuts down sends no LeaveGroup, so its partitions wait for the session timeout (" + st.s + " s) before anyone takes them over: " + ps + " partition-seconds. Removing a static member for good is slow unless an operator removes it from the group.";
      else if (st.pr === "static" && st.sc === "rolling") t = "No rebalance and no partition changes owner: each consumer returns within its session timeout under the same group.instance.id and gets its own partitions back. The price is that those partitions wait for the whole " + RESTART + " s restart: " + ps + " partition-seconds. Static membership pays when a move is expensive (raise the warm-up to see it).";
      else if (res.hit === NP) t = "Each cooperative rebalance stops only the partitions that change owner, but across the whole rolling restart every partition moves at least once: " + res.moves + " moves, " + ps + " partition-seconds over " + rounds + ".";
      else t = "Cooperative rebalancing stops only the " + res.hit + " partition" + (res.hit === 1 ? "" : "s") + " that change owner; the others keep being processed throughout. " + ps + " partition-seconds in total over " + rounds + ".";
      m.textContent = t;
      api.redraw();
    }
    MK.chips(root.querySelector("#rb-sc"), [{ label: "scale out 3 → 4", value: "out" }, { label: "scale in 4 → 3", value: "in" }, { label: "a consumer crashes", value: "crash" }, { label: "rolling restart", value: "rolling" }], st.sc, function (v) { st.sc = v; upd(); });
    MK.chips(root.querySelector("#rb-pr"), [{ label: "eager", value: "eager" }, { label: "cooperative", value: "coop" }, { label: "cooperative + static membership", value: "static" }], st.pr, function (v) { st.pr = v; upd(); });
    MK.bind(root, "rb-b", null, function (v) { st.b = v; upd(); });
    MK.bind(root, "rb-w", null, function (v) { st.w = v; upd(); });
    MK.bind(root, "rb-s", null, function (v) { st.s = v; upd(); });
    upd();
  }
})();
