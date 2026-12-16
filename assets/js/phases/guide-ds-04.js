/* ==========================================================================
   Distributed Systems & Kafka · Chapter 4 · Delivery Guarantees and Transactions — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".ds-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".ds-msg.bad{color:var(--red)}",
    ".ds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ds-row .lbl{font-size:12.5px;color:var(--text-3);min-width:9.5em}"
  ]);

  OG.onReady(function () { semanticsLab(); retryLab(); });

  function n0(v) { return Math.round(v).toLocaleString("en-US"); }
  function fmtS(s) { return s >= 10 ? s.toFixed(1) + " s" : s >= 1 ? s.toFixed(2) + " s" : Math.round(s * 1000) + " ms"; }

  /* ======================================================================
     Delivery semantics: where loss and duplicates come from
     ====================================================================== */
  function semanticsLab() {
    var N = 10000, COLS = 200;
    var root = MK.mount("demo-semantics",
      `<p class="demo-desc">${N.toLocaleString("en-US")} events, each with a unique event id, travel from a producer through a Kafka topic to a consumer that writes each one to a database (the side effect). Some produce requests fail before the record is written; for others the record is written but the acknowledgement is lost, so the producer cannot tell. The consumer reads in batches and sometimes crashes mid-batch, restarting from the last committed position. Each square is one event: <b>green</b> took effect exactly once, <b>amber</b> more than once, <b>red</b> never.</p>
       <div class="ds-row"><span class="lbl">producer</span><span id="se-p"></span></div>
       <div class="ds-row"><span class="lbl">consumer</span><span id="se-c"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="se-cv"></canvas></div>
         <div class="readout"><div><span>events lost</span><b id="se-l"></b></div><div><span>duplicate effects</span><b id="se-d" class="hl"></b></div><div><span>duplicates written to the topic</span><b id="se-t"></b></div><div><span>consumer crashes</span><b id="se-k"></b></div></div>
         <p class="ds-msg" id="se-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("se-f", "produce requests failing before the write (%)", 0, 5, 0.1, 1)}
         ${MK.slider("se-a", "writes whose acknowledgement is lost (%)", 0, 5, 0.1, 1)}
         ${MK.slider("se-x", "consumer crashes per 1,000 records", 0, 5, 0.1, 1)}
         ${MK.slider("se-b", "records per batch (poll)", 1, 500, 1, 100)}
         <p class="small muted" style="margin:6px 0 0">"Dedup by event id" inserts the event id into a table with a unique key in the same database transaction as the effect. "Offsets with the result" stores the consumer's position in the database, in the same transaction as the effect, and seeks there on restart.</p>
       </div></div>`);
    if (!root) return;
    var st = { p: "retry", c: "after", f: 1, a: 1, x: 1, b: 100 }, res = null;

    function sim() {
      var r = MK.rng(41), log = [], lostProd = 0, topicDups = 0;
      for (var id = 0; id < N; id++) {
        var u = r();
        if (u < st.f / 100) { if (st.p === "none") lostProd++; else log.push(id); }      // a retry succeeds
        else if (u < (st.f + st.a) / 100) { log.push(id); if (st.p === "retry") { log.push(id); topicDups++; } }  // retried after a lost ack
        else log.push(id);
      }
      var effects = new Int32Array(N), seen = new Uint8Array(N), committed = 0, dbOffset = 0, crashes = 0, pos = 0, guard = 0;
      while (pos < log.length && guard++ < 100000) {
        var start = st.c === "offsets" ? dbOffset : committed, end = Math.min(log.length, start + st.b), crashed = false;
        if (st.c === "before") committed = end;                                           // commit the batch first
        for (var i = start; i < end; i++) {
          var crash = r() < st.x / 1000, afterEffect = r() < 0.5;
          if (crash && !afterEffect) { crashed = true; crashes++; break; }
          var e = log[i];
          if (st.c === "dedup") { if (!seen[e]) { seen[e] = 1; effects[e]++; } }
          else effects[e]++;
          if (st.c === "offsets") dbOffset = i + 1;                                       // same transaction as the effect
          if (crash) { crashed = true; crashes++; break; }
        }
        if (!crashed) { if (st.c !== "before") committed = end; if (st.c === "offsets") dbOffset = end; }
        pos = st.c === "offsets" ? dbOffset : committed;
      }
      var lost = 0, dupEff = 0, status = new Uint8Array(N);
      for (id = 0; id < N; id++) {
        if (effects[id] === 0) { lost++; status[id] = 2; }
        else if (effects[id] > 1) { dupEff += effects[id] - 1; status[id] = 1; }
      }
      return { lost: lost, lostProd: lostProd, dupEff: dupEff, topicDups: topicDups, crashes: crashes, status: status };
    }

    var api = OG.canvas(root.querySelector("#se-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), rows = N / COLS, cw = (w - 8) / COLS, ch = (h - 8) / rows;
      for (var i = 0; i < N; i++) {
        var s = res.status[i];
        ctx.fillStyle = [pal.green, pal.amber, pal.red][s]; ctx.globalAlpha = s ? 1 : 0.35;
        ctx.fillRect(4 + (i % COLS) * cw, 4 + Math.floor(i / COLS) * ch, Math.max(1, cw - 0.6), Math.max(1, ch - 0.6));
      }
      ctx.globalAlpha = 1;
    }, { height: 170 });

    function upd() {
      res = sim();
      root.querySelector("#se-l").textContent = n0(res.lost);
      root.querySelector("#se-d").textContent = n0(res.dupEff);
      root.querySelector("#se-t").textContent = n0(res.topicDups);
      root.querySelector("#se-k").textContent = n0(res.crashes);
      var m = root.querySelector("#se-msg"), t, sem;
      if (res.lost && res.dupEff) sem = "Neither at-most-once nor at-least-once: events are both lost and duplicated.";
      else if (res.lost) sem = "At-most-once: no duplicates, but " + n0(res.lost) + " events never took effect" + (res.lostProd ? " (" + n0(res.lostProd) + " of them never reached the topic)" : "") + ".";
      else if (res.dupEff) sem = "At-least-once: nothing lost, but " + n0(res.dupEff) + " duplicate effects" + (res.topicDups && st.c === "offsets" ? ", all of them from duplicates the producer wrote to the topic: storing offsets cannot recognise a second copy at a different offset" : "") + ".";
      else sem = "Every event took effect exactly once" + (st.c === "dedup" && res.topicDups ? ", although the topic holds " + n0(res.topicDups) + " duplicate records: deduplication by event id removes producer duplicates and consumer replays alike" : "") + ".";
      t = sem;
      m.classList.toggle("bad", res.lost > 0);
      m.textContent = t;
      api.redraw();
    }
    MK.chips(root.querySelector("#se-p"), [{ label: "no retries", value: "none" }, { label: "retries", value: "retry" }, { label: "retries + idempotence (default)", value: "idem" }], st.p, function (v) { st.p = v; upd(); });
    MK.chips(root.querySelector("#se-c"), [{ label: "commit, then process", value: "before" }, { label: "process, then commit", value: "after" }, { label: "+ dedup by event id", value: "dedup" }, { label: "offsets with the result", value: "offsets" }], st.c, function (v) { st.c = v; upd(); });
    MK.bind(root, "se-f", null, function (v) { st.f = v; upd(); });
    MK.bind(root, "se-a", null, function (v) { st.a = v; upd(); });
    MK.bind(root, "se-x", null, function (v) { st.x = v; upd(); });
    MK.bind(root, "se-b", null, function (v) { st.b = v; upd(); });
    upd();
  }

  /* ======================================================================
     Retry strategies: ordering, delay and dead letters during an outage
     ====================================================================== */
  function retryLab() {
    var RATE = 100, DUR = 30, SVC = 0.004, KEYS = 20, BAD = 5, T0 = 5, BACKOFF = 1;
    var root = MK.mount("demo-retry",
      `<p class="demo-desc">A consumer applies account events (${RATE} a second, ${KEYS} accounts, keyed by account so each account's events are in order in the partition). At t = ${T0} s the downstream service for ${BAD} of the accounts (violet) goes down for the chosen time; the other ${KEYS - BAD} (cyan) are unaffected. Each dot is one event: its arrival time and how long until it was applied. <b>Red</b> dots were applied after a later event of the same account: out of order. Dead-lettered events are marked along the top.</p>
       <div class="ds-row"><span class="lbl">on failure</span><span id="rt-s"></span></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="rt-cv"></canvas></div>
         <div class="readout"><div><span>events applied out of order</span><b id="rt-o" class="hl"></b></div><div><span>events dead-lettered</span><b id="rt-d"></b></div><div><span>worst delay, unaffected accounts</span><b id="rt-h"></b></div><div><span>worst delay, affected accounts</span><b id="rt-a"></b></div></div>
         <p class="ds-msg" id="rt-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("rt-w", "outage duration (s)", 0, 20, 0.5, 8)}
         ${MK.slider("rt-r", "retries before the dead-letter topic", 1, 6, 1, 3)}
         <p class="small muted" style="margin:6px 0 0">Blocking retries wait ${BACKOFF} s between attempts and never give up. Retry topics wait 1 s, 2 s, 4 s, … (doubling) before each retry. Parking keys holds every later event of a failing account behind the failed one, retrying the head every ${BACKOFF} s. Applying an event takes ${SVC * 1000} ms.</p>
       </div></div>`);
    if (!root) return;
    var st = { s: "retrytopic", w: 8, r: 3 }, res = null;

    function events() {
      var r = MK.rng(5), ev = [], seq = new Array(KEYS).fill(0);
      for (var i = 0; i < RATE * DUR; i++) { var k = Math.floor(r() * KEYS); ev.push({ i: i, t: i / RATE, k: k, seq: seq[k]++, bad: k < BAD }); }
      return ev;
    }
    function ok(e, t) { return !(e.bad && t >= T0 && t < T0 + st.w); }

    function sim() {
      var ev = events(), applied = [], dlt = [], last = new Array(KEYS).fill(-1), ooo = 0;
      function apply(e, t) {
        var o = e.seq < last[e.k];
        if (o) ooo++; else last[e.k] = e.seq;
        applied.push({ e: e, t: t, ooo: o });
      }
      var now = 0, i = 0, e;
      if (st.s === "blocking") {
        for (i = 0; i < ev.length; i++) {
          e = ev[i]; now = Math.max(now, e.t);
          while (!ok(e, now)) now += SVC + BACKOFF;              // the whole partition waits
          now += SVC; apply(e, now);
        }
      } else if (st.s === "dlt") {
        for (i = 0; i < ev.length; i++) {
          e = ev[i]; now = Math.max(now, e.t) + SVC;
          if (ok(e, now)) apply(e, now); else dlt.push({ e: e, t: now });
        }
      } else if (st.s === "retrytopic") {
        var retry = [];                                          // {e, due, n}
        for (i = 0; i < ev.length; i++) {
          e = ev[i]; now = Math.max(now, e.t) + SVC;
          if (ok(e, now)) apply(e, now); else retry.push({ e: e, due: now + 1, n: 1 });
        }
        var rnow = 0;                                            // a separate consumer works through the retry topic
        retry.sort(function (a, b) { return a.due - b.due; });
        while (retry.length) {
          var it = retry.shift();
          rnow = Math.max(rnow, it.due) + SVC;
          if (ok(it.e, rnow)) apply(it.e, rnow);
          else if (it.n >= st.r) dlt.push({ e: it.e, t: rnow });
          else {
            var nx = { e: it.e, due: rnow + Math.pow(2, it.n), n: it.n + 1 }, j = 0;
            while (j < retry.length && retry[j].due <= nx.due) j++;
            retry.splice(j, 0, nx);
          }
        }
        applied.sort(function (a, b) { return a.t - b.t; });
        ooo = 0; last.fill(-1);                                  // recount in application order
        applied.forEach(function (a) { a.ooo = a.e.seq < last[a.e.k]; if (a.ooo) ooo++; else last[a.e.k] = a.e.seq; });
      } else {                                                   // park the key
        var parked = {}, next = {};                              // key -> queue, key -> time of next attempt
        var flush = function (k, t) {                            // try the head of a parked key's queue at time t
          var q = parked[k];
          while (q.length) {
            if (!ok(q[0], t)) { next[k] = t + BACKOFF; return t; }
            t += SVC; apply(q.shift(), t);
          }
          delete parked[k]; delete next[k]; return t;
        };
        for (i = 0; i < ev.length; i++) {
          e = ev[i]; now = Math.max(now, e.t);
          Object.keys(next).forEach(function (k) { if (next[k] <= now) now = flush(+k, Math.max(now, next[k])); });
          if (parked[e.k]) { parked[e.k].push(e); continue; }   // keep the account's order: wait behind the failed event
          now += SVC;
          if (ok(e, now)) apply(e, now); else { parked[e.k] = [e]; next[e.k] = now + BACKOFF; }
        }
        var guard = 0;
        while (Object.keys(parked).length && guard++ < 10000) {
          var ks = Object.keys(next).sort(function (a, b) { return next[a] - next[b]; }), k0 = +ks[0];
          now = flush(k0, Math.max(now, next[k0]));
        }
      }
      var hMax = 0, aMax = 0;
      applied.forEach(function (a) { var d = a.t - a.e.t; if (a.e.bad) aMax = Math.max(aMax, d); else hMax = Math.max(hMax, d); });
      return { applied: applied, dlt: dlt, ooo: ooo, hMax: hMax, aMax: aMax };
    }

    var api = OG.canvas(root.querySelector("#rt-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 46, R = 12, top = 40, B = 26, x = function (t) { return L + t / DUR * (w - L - R); };
      var ymax = 1; res.applied.forEach(function (a) { ymax = Math.max(ymax, a.t - a.e.t); });
      var nice = [0.05, 0.1, 0.5, 1, 2, 5, 10, 20, 30, 60], yTop = nice.filter(function (v) { return v >= ymax; })[0] || ymax;
      var y = function (v) { return h - B - Math.sqrt(v / yTop) * (h - B - top); };
      if (st.w > 0) { ctx.fillStyle = pal.red; ctx.globalAlpha = 0.08; ctx.fillRect(x(T0), top, x(Math.min(DUR, T0 + st.w)) - x(T0), h - B - top); ctx.globalAlpha = 1; }
      [0, yTop / 4, yTop].forEach(function (v) { MK.line(ctx, L, y(v), w - R, y(v), pal.grid, 1); MK.text(ctx, fmtS(v), L - 6, y(v), pal.muted, pal, "right", 600, 9.5); });
      MK.text(ctx, "delay until applied (square-root scale)", w - R, 10, pal.muted, pal, "right", 600, 9.5);
      res.applied.forEach(function (a) {
        if (a.ooo) return;
        ctx.fillStyle = a.e.bad ? pal.violet : pal.cyan; ctx.globalAlpha = 0.6;
        ctx.fillRect(x(a.e.t) - 1, y(a.t - a.e.t) - 1, 2.4, 2.4);
      });
      ctx.globalAlpha = 1;
      res.applied.forEach(function (a) { if (a.ooo) MK.dot(ctx, x(a.e.t), y(a.t - a.e.t), 2.6, pal.red); });
      if (res.dlt.length) {
        MK.text(ctx, "DLT", L - 6, 26, pal.red, pal, "right", 700, 9.5);
        res.dlt.forEach(function (d) { MK.line(ctx, x(d.e.t), 20, x(d.e.t), 32, pal.red, 1.2); });
      }
      for (var s = 0; s <= DUR; s += 5) MK.text(ctx, s + " s", x(s), h - 10, pal.muted, pal, "center", 600, 9.5);
      if (st.w > 0) MK.text(ctx, "outage", x(T0) + 4, top + 10, pal.red, pal, "left", 700, 10);
    }, { height: 250 });

    function upd() {
      res = sim();
      root.querySelector("#rt-o").textContent = n0(res.ooo);
      root.querySelector("#rt-d").textContent = n0(res.dlt.length);
      root.querySelector("#rt-h").textContent = fmtS(res.hMax);
      root.querySelector("#rt-a").textContent = fmtS(res.aMax);
      var m = root.querySelector("#rt-msg"), t;
      if (st.w === 0) t = "No outage: every strategy applies every event in order within a few milliseconds.";
      else if (st.s === "blocking") t = "Blocking retries keep every account in order and lose nothing, but the whole partition waits for the outage: unaffected accounts were delayed up to " + fmtS(res.hMax) + ".";
      else if (st.s === "dlt") t = "Dead-lettering at once keeps the partition moving, but " + n0(res.dlt.length) + " events of the affected accounts were skipped; when they are replayed from the dead-letter topic, they will be applied after newer events of the same accounts.";
      else if (st.s === "retrytopic") t = "Retry topics keep unaffected accounts fast (" + fmtS(res.hMax) + " at worst), but later events of an affected account overtake its failed ones: " + n0(res.ooo) + " events applied out of order" + (res.dlt.length ? ", and " + n0(res.dlt.length) + " still failing after " + st.r + " retr" + (st.r > 1 ? "ies" : "y") + " went to the dead-letter topic." : ".");
      else t = "Parking the failing accounts keeps their events in order behind the failed one and lets the other accounts flow (" + fmtS(res.hMax) + " at worst); affected accounts wait for the outage, up to " + fmtS(res.aMax) + ".";
      m.classList.toggle("bad", res.ooo > 0 || res.dlt.length > 0);
      m.textContent = t;
      api.redraw();
    }
    MK.chips(root.querySelector("#rt-s"), [{ label: "blocking retries", value: "blocking" }, { label: "retry topics", value: "retrytopic" }, { label: "dead-letter at once", value: "dlt" }, { label: "park the key", value: "park" }], st.s, function (v) { st.s = v; upd(); });
    MK.bind(root, "rt-w", null, function (v) { st.w = v; upd(); });
    MK.bind(root, "rt-r", null, function (v) { st.r = v; upd(); });
    upd();
  }
})();
