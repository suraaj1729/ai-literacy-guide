/* ==========================================================================
   Elective 5 · Reinforcement Learning — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".rl-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".rl-btns{display:flex;flex-wrap:wrap;gap:6px}",
    ".rl-legend{display:flex;flex-wrap:wrap;gap:12px;font:600 12px/1.2 var(--font-mono);color:var(--text-2);margin:8px 0 0}",
    ".rl-legend i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}"
  ]);

  OG.onReady(function () { grid(); cliff(); ppo(); bandit(); });
  function mp(w, h, x0, x1, y0, y1, p) {
    return {
      x: function (v) { return p.l + (v - x0) / (x1 - x0) * (w - p.l - p.r); },
      y: function (v) { return h - p.b - (v - y0) / (y1 - y0) * (h - p.t - p.b); }
    };
  }

  /* ======================================================================
     Gridworld value iteration
     ====================================================================== */
  function grid() {
    var MAP = ["...#.G", ".#...P", ".#.P..", "S....."];
    var C = 6, R = 4, D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    var root = MK.mount("demo-grid",
      `<p class="demo-desc">A small world with a goal (+10) and two pits (−10). Every move costs the living reward; with probability <em>slip</em> the move goes sideways instead (half to each side); bumping into a wall or the edge means staying put. Value iteration applies the Bellman optimality backup to every cell at once, once per sweep. Each cell shows its current value \\(V(s)\\) and the greedy action. Press <b>Reset</b>, then <b>One sweep</b> a few times to watch the value spread backwards from the goal.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="gw-cv"></canvas></div>
         <div class="readout"><div><span>sweeps</span><b id="gw-n" class="hl"></b></div><div><span>largest change</span><b id="gw-d"></b></div><div><span>V(start)</span><b id="gw-v"></b></div></div>
         <p class="rl-msg" id="gw-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("gw-g", "discount γ", 0.5, 0.99, 0.01, 0.9)}
         ${MK.slider("gw-s", "slip probability", 0, 0.6, 0.05, 0.2)}
         ${MK.slider("gw-l", "living reward per move", -5, 0, 0.05, -0.1)}
         <div class="rl-btns"><button class="chip" type="button" id="gw-1">One sweep</button><button class="chip" type="button" id="gw-all">Solve</button><button class="chip" type="button" id="gw-0">Reset</button></div>
       </div></div>`);
    if (!root) return;
    OG.renderMath(root.querySelector(".demo-desc"));
    var st = { g: 0.9, slip: 0.2, live: -0.1 }, V, sweeps, delta;
    function at(x, y) { return MAP[y][x]; }
    function term(c) { return c === "G" || c === "P"; }
    function move(x, y, d) {
      var nx = x + D[d][0], ny = y + D[d][1];
      if (nx < 0 || ny < 0 || nx >= C || ny >= R || at(nx, ny) === "#") return [x, y];
      return [nx, ny];
    }
    function q(x, y, a, Vv) {
      var outs = [[a, 1 - st.slip]], s = 0;
      if (st.slip > 0) outs.push([(a + 1) % 4, st.slip / 2], [(a + 3) % 4, st.slip / 2]);
      outs.forEach(function (o) {
        var n = move(x, y, o[0]), c = at(n[0], n[1]);
        var r = st.live + (c === "G" ? 10 : c === "P" ? -10 : 0);
        s += o[1] * (r + st.g * (term(c) ? 0 : Vv[n[1]][n[0]]));
      });
      return s;
    }
    function greedy(x, y) { var b = 0, bv = -1e9; for (var a = 0; a < 4; a++) { var v = q(x, y, a, V); if (v > bv + 1e-9) { bv = v; b = a; } } return b; }
    function reset() { V = []; for (var y = 0; y < R; y++) { V.push([0, 0, 0, 0, 0, 0]); } sweeps = 0; delta = null; }
    function sweep() {
      var N = V.map(function (row) { return row.slice(); }), d = 0;
      for (var y = 0; y < R; y++) for (var x = 0; x < C; x++) {
        var c = at(x, y); if (c === "#" || term(c)) continue;
        var best = -1e9; for (var a = 0; a < 4; a++) best = Math.max(best, q(x, y, a, V));
        d = Math.max(d, Math.abs(best - V[y][x])); N[y][x] = best;
      }
      V = N; sweeps++; delta = d;
    }
    function solve() { reset(); do { sweep(); } while (delta > 1e-4 && sweeps < 2000); }
    function path() {
      var x = 0, y = 3, seen = {}, n = 0;
      while (n < 40) {
        var c = at(x, y); if (term(c)) return { n: n, end: c };
        if (seen[x + "," + y]) return { n: n, end: "loop" };
        seen[x + "," + y] = 1; var m = move(x, y, greedy(x, y));
        if (m[0] === x && m[1] === y) return { n: n, end: "stall" };
        x = m[0]; y = m[1]; n++;
      }
      return { n: n, end: "loop" };
    }
    var api = OG.canvas(root.querySelector("#gw-cv"), function (ctx, w, h) {
      if (!V) return;
      var pal = OG.palette(), cs = Math.min((w - 16) / C, (h - 16) / R), ox = (w - cs * C) / 2, oy = (h - cs * R) / 2;
      var trail = {}, x = 0, y = 3, k = 0;
      while (sweeps > 0 && k++ < 40 && !term(at(x, y)) && !trail[x + "," + y]) { trail[x + "," + y] = 1; var m = move(x, y, greedy(x, y)); x = m[0]; y = m[1]; }
      for (var yy = 0; yy < R; yy++) for (var xx = 0; xx < C; xx++) {
        var c = at(xx, yy), px = ox + xx * cs, py = oy + yy * cs;
        if (c === "#") { ctx.fillStyle = pal.gridStrong; ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2); continue; }
        if (term(c)) {
          ctx.fillStyle = c === "G" ? pal.green : pal.red; ctx.globalAlpha = 0.75; ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2); ctx.globalAlpha = 1;
          MK.text(ctx, c === "G" ? "+10" : "−10", px + cs / 2, py + cs / 2, "#0b0d12", pal, "center", 800, Math.max(11, cs * 0.24));
          continue;
        }
        var v = V[yy][xx], a = Math.min(1, Math.abs(v) / 10);
        ctx.fillStyle = v >= 0 ? pal.green : pal.red; ctx.globalAlpha = 0.08 + 0.5 * a; ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2); ctx.globalAlpha = 1;
        if (trail[xx + "," + yy]) { ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.strokeRect(px + 2.5, py + 2.5, cs - 5, cs - 5); }
        else { ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, cs - 1, cs - 1); }
        MK.text(ctx, v.toFixed(2), px + cs / 2, py + cs * 0.3, pal.text, pal, "center", 700, Math.max(9, cs * 0.17));
        if (sweeps > 0) {
          var g = greedy(xx, yy), cx = px + cs / 2, cy = py + cs * 0.66, L = cs * 0.2;
          OG.arrow(ctx, cx - D[g][0] * L, cy - D[g][1] * L, cx + D[g][0] * L, cy + D[g][1] * L, pal.text2, 2, 8);
        }
        if (c === "S") MK.text(ctx, "start", px + 4, py + cs - 8, pal.muted, pal, "left", 600, 9);
      }
    }, { height: function (w) { return Math.round(Math.min((w - 16) / C, 88) * R + 16); } });
    function upd() {
      root.querySelector("#gw-n").textContent = sweeps;
      root.querySelector("#gw-d").textContent = delta == null ? "–" : delta.toFixed(4);
      root.querySelector("#gw-v").textContent = V[3][0].toFixed(2);
      var m = root.querySelector("#gw-msg");
      if (!sweeps) m.textContent = "All values start at zero, so every action looks equally good. Press One sweep.";
      else {
        var p = path(), conv = delta <= 1e-4;
        m.textContent = (conv ? "Converged after " + sweeps + " sweeps. " : "Not converged yet: values are still changing. ") +
          (p.end === "G" ? "The greedy path from start (outlined) reaches the goal in " + p.n + " moves if no slip happens." :
            p.end === "P" ? "The greedy path from start (outlined) walks into a pit after " + p.n + " moves: ending the episode early beats paying the living reward much longer." :
              p.end === "stall" ? "The greedy path from start (outlined) stalls: at its last cell the best action deliberately walks into a wall. Every real move from there risks a sideways slip into a pit, so the agent pays the living reward and waits for a slip to carry it on safely." :
              "The greedy path from start (outlined) does not reach a terminal cell yet.");
      }
      api.redraw();
    }
    [["gw-g", "g"], ["gw-s", "slip"], ["gw-l", "live"]].forEach(function (b) {
      MK.bind(root, b[0], function (v) { return v.toFixed(2); }, function (v) { st[b[1]] = v; solve(); upd(); });
    });
    root.querySelector("#gw-1").addEventListener("click", function () { sweep(); upd(); });
    root.querySelector("#gw-all").addEventListener("click", function () { solve(); upd(); });
    root.querySelector("#gw-0").addEventListener("click", function () { reset(); upd(); });
    solve(); upd();
  }

  /* ======================================================================
     Cliff walking: Q-learning vs SARSA
     ====================================================================== */
  function cliff() {
    var W = 12, H = 4, RUNS = 10;
    var root = MK.mount("demo-cliff",
      `<p class="demo-desc">The classic cliff-walking task from Sutton and Barto. Start bottom-left, goal bottom-right, every move costs −1, and stepping onto the cliff costs −100 and sends you back to the start. Both agents explore with ε-greedy and learn with the same step size; the only difference is the update target. The chart shows the return per episode while learning (averaged over ${RUNS} runs, smoothed over 10 episodes); the grid shows each agent's greedy path, using its Q-values averaged over the ${RUNS} runs.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="cl-g"></canvas></div><div class="demo-stage" style="margin-top:10px"><canvas id="cl-c"></canvas></div>
         <div class="rl-legend"><span><i style="background:var(--cyan)"></i>Q-learning (off-policy)</span><span><i style="background:var(--gold)"></i>SARSA (on-policy)</span></div>
         <div class="readout"><div><span>Q-learning return</span><b id="cl-qr"></b></div><div><span>SARSA return</span><b id="cl-sr"></b></div><div><span>Q-learning path</span><b id="cl-qp"></b></div><div><span>SARSA path</span><b id="cl-sp"></b></div></div>
         <p class="rl-msg" id="cl-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("cl-e", "exploration ε", 0, 0.3, 0.01, 0.1)}
         ${MK.slider("cl-a", "step size α", 0.1, 1, 0.1, 0.5)}
         ${MK.slider("cl-n", "episodes", 100, 1000, 50, 500)}
         <button class="chip" type="button" id="cl-new">🎲 New random seed</button>
         <p class="small muted" style="margin:6px 0 0">"Return" is the average over the last 100 episodes, exploration included: what the agent actually earned.</p>
       </div></div>`);
    if (!root) return;
    var st = { e: 0.1, a: 0.5, n: 500, seed: 1 }, res = null;
    var D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    function idx(x, y) { return y * W + x; }
    function run(alg, seed) {
      var r = MK.rng(seed), Q = new Float64Array(W * H * 4), rets = [];
      function pick(s) {
        if (r() < st.e) return Math.floor(r() * 4);
        var best = -1e18, ties = [];
        for (var a = 0; a < 4; a++) { var v = Q[s * 4 + a]; if (v > best + 1e-12) { best = v; ties = [a]; } else if (Math.abs(v - best) <= 1e-12) ties.push(a); }
        return ties[Math.floor(r() * ties.length)];
      }
      for (var ep = 0; ep < st.n; ep++) {
        var x = 0, y = 3, s = idx(x, y), a = pick(s), G = 0, steps = 0;
        while (steps++ < 2000) {
          var nx = Math.min(W - 1, Math.max(0, x + D[a][0])), ny = Math.min(H - 1, Math.max(0, y + D[a][1])), rew = -1, done = false;
          if (ny === 3 && nx >= 1 && nx <= 10) { rew = -100; nx = 0; ny = 3; }
          else if (ny === 3 && nx === 11) done = true;
          G += rew;
          var s2 = idx(nx, ny), target;
          if (done) target = rew;
          else if (alg === "q") { var m = -1e18; for (var b = 0; b < 4; b++) m = Math.max(m, Q[s2 * 4 + b]); target = rew + m; }
          var a2 = done ? 0 : pick(s2);
          if (!done && alg === "s") target = rew + Q[s2 * 4 + a2];
          Q[s * 4 + a] += st.a * (target - Q[s * 4 + a]);
          if (done) break;
          x = nx; y = ny; s = s2; a = a2;
        }
        rets.push(G);
      }
      return { Q: Q, rets: rets };
    }
    function greedyPath(Q) {
      var x = 0, y = 3, pts = [[x, y]], seen = {};
      for (var k = 0; k < 60; k++) {
        if (y === 3 && x === 11) return { pts: pts, ok: true };
        if (seen[x + "," + y]) break; seen[x + "," + y] = 1;
        var s = idx(x, y), b = 0; for (var a = 1; a < 4; a++) if (Q[s * 4 + a] > Q[s * 4 + b]) b = a;
        x = Math.min(W - 1, Math.max(0, x + D[b][0])); y = Math.min(H - 1, Math.max(0, y + D[b][1]));
        if (y === 3 && x >= 1 && x <= 10) { pts.push([x, y]); return { pts: pts, ok: false, cliff: true }; }
        pts.push([x, y]);
      }
      return { pts: pts, ok: false };
    }
    function compute() {
      res = { q: [], s: [] };
      for (var k = 0; k < RUNS; k++) { res.q.push(run("q", st.seed * 1000 + k)); res.s.push(run("s", st.seed * 1000 + k)); }
      ["q", "s"].forEach(function (alg) {
        var avg = []; for (var ep = 0; ep < st.n; ep++) { var t = 0; res[alg].forEach(function (rr) { t += rr.rets[ep]; }); avg.push(t / RUNS); }
        var sm = avg.map(function (v, i) { var lo = Math.max(0, i - 9), t = 0; for (var j = lo; j <= i; j++) t += avg[j]; return t / (i - lo + 1); });
        var last = avg.slice(-100); res[alg + "avg"] = sm; res[alg + "last"] = last.reduce(function (s, v) { return s + v; }, 0) / last.length;
        var mean = new Float64Array(W * H * 4);
        res[alg].forEach(function (rr) { rr.Q.forEach(function (v, i) { mean[i] += v / RUNS; }); });
        res[alg + "path"] = greedyPath(mean);
        res[alg + "min"] = Math.min.apply(null, sm.slice(Math.min(50, sm.length - 1)));
      });
    }
    var gapi = OG.canvas(root.querySelector("#cl-g"), function (ctx, w, h) {
      var pal = OG.palette(), cs = Math.min((w - 12) / W, (h - 12) / H), ox = (w - cs * W) / 2, oy = (h - cs * H) / 2;
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
        var px = ox + x * cs, py = oy + y * cs, isC = y === 3 && x >= 1 && x <= 10;
        ctx.fillStyle = isC ? pal.red : pal.phaseA(0.04); ctx.globalAlpha = isC ? 0.35 : 1; ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2); ctx.globalAlpha = 1;
        ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, cs - 1, cs - 1);
      }
      MK.text(ctx, "cliff", ox + cs * 6, oy + cs * 3.5, pal.red, pal, "center", 700, Math.max(10, cs * 0.35));
      function ends() {
        MK.text(ctx, "S", ox + cs * 0.5, oy + cs * 3.5, pal.text, pal, "center", 800, Math.max(10, cs * 0.4));
        MK.text(ctx, "G", ox + cs * 11.5, oy + cs * 3.5, pal.text, pal, "center", 800, Math.max(10, cs * 0.4));
      }
      if (!res) { ends(); return; }
      [["spath", pal.gold, 0.18], ["qpath", pal.cyan, -0.18]].forEach(function (p) {
        var pts = res[p[0]].pts; ctx.strokeStyle = p[1]; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.beginPath();
        pts.forEach(function (q, i) { var X = ox + (q[0] + 0.5) * cs, Y = oy + (q[1] + 0.5 + p[2]) * cs; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.stroke();
      });
      ends();
    }, { height: function (w) { return Math.round(Math.min((w - 12) / W, 44) * H + 12); } });
    var capi = OG.canvas(root.querySelector("#cl-c"), function (ctx, w, h) {
      var pal = OG.palette(); if (!res) return;
      var lo = Math.min(-100, Math.floor(Math.min(res.qmin, res.smin) / 50) * 50), ticks = [];
      for (var tv = 0; tv >= lo; tv -= (lo < -200 ? 100 : 25)) ticks.push(tv);
      var P = mp(w, h, 0, st.n, lo, 0, { l: 40, r: 10, t: 10, b: 24 });
      ticks.forEach(function (v) { MK.line(ctx, P.x(0), P.y(v), P.x(st.n), P.y(v), pal.grid, 1); MK.text(ctx, String(v), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 10); });
      MK.text(ctx, "episode " + st.n + " →", P.x(st.n), h - 8, pal.muted, pal, "right", 600, 10);
      MK.text(ctx, "0", P.x(0), h - 8, pal.muted, pal, "center", 600, 10);
      [["savg", pal.gold], ["qavg", pal.cyan]].forEach(function (s) {
        ctx.strokeStyle = s[1]; ctx.lineWidth = 2; ctx.beginPath();
        res[s[0]].forEach(function (v, i) { var X = P.x(i), Y = P.y(Math.max(lo, v)); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.stroke();
      });
    }, { height: 190 });
    function desc(p) { return p.ok ? (p.pts.length - 1) + " moves" : p.cliff ? "falls off" : "no stable path"; }
    function upd() {
      compute();
      root.querySelector("#cl-qr").textContent = res.qlast.toFixed(1);
      root.querySelector("#cl-sr").textContent = res.slast.toFixed(1);
      root.querySelector("#cl-qp").textContent = desc(res.qpath);
      root.querySelector("#cl-sp").textContent = desc(res.spath);
      var m = root.querySelector("#cl-msg"), qp = res.qpath, sp = res.spath;
      if (st.e === 0) m.textContent = "With ε = 0 neither agent explores on purpose: both behave greedily, so on-policy and off-policy targets coincide and the two methods learn the same way.";
      else if (qp.ok && sp.ok && qp.pts.length < sp.pts.length && res.qlast < res.slast) m.textContent = "Q-learning learned the shortest path along the cliff edge, but while exploring it sometimes slips over, so it earns less while learning. SARSA's targets include its own exploratory moves, so it learned a longer, safer route and earns more.";
      else m.textContent = "Q-learning: " + desc(qp) + ", SARSA: " + desc(sp) + ". Compare the returns earned while learning.";
      gapi.redraw(); capi.redraw();
    }
    MK.bind(root, "cl-e", function (v) { return v.toFixed(2); }, function (v) { st.e = v; upd(); });
    MK.bind(root, "cl-a", function (v) { return v.toFixed(1); }, function (v) { st.a = v; upd(); });
    MK.bind(root, "cl-n", null, function (v) { st.n = v; upd(); });
    root.querySelector("#cl-new").addEventListener("click", function () { st.seed++; upd(); });
    upd();
  }

  /* ======================================================================
     PPO clipped objective
     ====================================================================== */
  function ppo() {
    var root = MK.mount("demo-ppo",
      `<p class="demo-desc">PPO's surrogate for one action: the probability ratio \\(r = \\pi_\\theta(a \\mid s) / \\pi_{\\text{old}}(a \\mid s)\\) times the advantage \\(A\\), clipped to \\([1-\\epsilon,\\,1+\\epsilon]\\), taking the smaller of the clipped and unclipped values. The dashed line is the unclipped term \\(rA\\); the solid line is what PPO maximizes. Where the solid line is flat, the gradient for this action is zero: the update has already moved this probability far enough.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="pp-cv"></canvas></div>
         <div class="readout"><div><span>unclipped r·A</span><b id="pp-u"></b></div><div><span>clipped term</span><b id="pp-c"></b></div><div><span>objective (min)</span><b id="pp-o" class="hl"></b></div><div><span>gradient</span><b id="pp-g"></b></div></div>
         <p class="rl-msg" id="pp-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("pp-r", "probability ratio r", 0, 2, 0.01, 1.4)}
         ${MK.slider("pp-a", "advantage A", -2, 2, 0.25, 1)}
         ${MK.slider("pp-e", "clip range ε", 0.05, 0.4, 0.05, 0.2)}
       </div></div>`);
    if (!root) return;
    OG.renderMath(root.querySelector(".demo-desc"));
    var st = { r: 1.4, a: 1, e: 0.2 };
    function L(r) { var c = Math.min(Math.max(r, 1 - st.e), 1 + st.e); return Math.min(r * st.a, c * st.a); }
    function flat(r) { return st.a === 0 || (st.a > 0 && r > 1 + st.e) || (st.a < 0 && r < 1 - st.e); }
    var api = OG.canvas(root.querySelector("#pp-cv"), function (ctx, w, h) {
      var pal = OG.palette(), lim = Math.max(1, Math.abs(st.a) * 2.1);
      var P = mp(w, h, 0, 2, -lim, lim, { l: 40, r: 12, t: 12, b: 26 });
      ctx.fillStyle = pal.phaseA(0.08);
      ctx.fillRect(P.x(1 - st.e), P.y(lim), P.x(1 + st.e) - P.x(1 - st.e), P.y(-lim) - P.y(lim));
      [-lim, 0, lim].forEach(function (v) { MK.line(ctx, P.x(0), P.y(v), P.x(2), P.y(v), v === 0 ? pal.gridStrong : pal.grid, 1); MK.text(ctx, v.toFixed(1), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 10); });
      [0, 0.5, 1, 1.5, 2].forEach(function (v) { MK.text(ctx, v.toFixed(1), P.x(v), h - 9, pal.muted, pal, "center", 600, 10); });
      MK.text(ctx, "trust region 1 ± ε", P.x(1), P.y(lim) + 10, pal.phase, pal, "center", 700, 10);
      MK.line(ctx, P.x(0), P.y(0), P.x(2), P.y(2 * st.a), pal.muted, 1.5, [5, 4]);
      ctx.lineWidth = 3; ctx.beginPath();
      for (var i = 0; i <= 200; i++) {
        var r = i / 100, X = P.x(r), Y = P.y(L(r));
        ctx.strokeStyle = pal.phase; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.stroke();
      for (var j = 0; j < 200; j++) {
        var r0 = j / 100, r1 = (j + 1) / 100;
        if (flat((r0 + r1) / 2)) MK.line(ctx, P.x(r0), P.y(L(r0)), P.x(r1), P.y(L(r1)), pal.red, 4);
      }
      MK.dot(ctx, P.x(st.r), P.y(L(st.r)), 6, flat(st.r) ? pal.red : pal.phase, pal.bg);
    }, { height: 260 });
    function upd() {
      var c = Math.min(Math.max(st.r, 1 - st.e), 1 + st.e);
      root.querySelector("#pp-u").textContent = (st.r * st.a).toFixed(2);
      root.querySelector("#pp-c").textContent = (c * st.a).toFixed(2);
      root.querySelector("#pp-o").textContent = L(st.r).toFixed(2);
      root.querySelector("#pp-g").textContent = flat(st.r) ? "zero (clipped)" : "flows";
      var m = root.querySelector("#pp-msg");
      if (st.a === 0) m.textContent = "Zero advantage: this action was exactly as good as expected, so there is nothing to learn from it.";
      else if (st.a > 0) m.textContent = st.r > 1 + st.e ? "A good action whose probability has already grown by more than ε: PPO stops pushing it up (red segment)." :
        st.r < 1 - st.e ? "A good action that has become less likely: the unclipped term is the smaller one, so the full gradient pulls its probability back up." :
          "Inside the trust region: the ordinary policy-gradient step applies.";
      else m.textContent = st.r < 1 - st.e ? "A bad action whose probability has already shrunk by more than ε: PPO stops pushing it down (red segment)." :
        st.r > 1 + st.e ? "A bad action that has become more likely: the unclipped term is the smaller (more negative) one, so the full gradient pushes it back down." :
          "Inside the trust region: the ordinary policy-gradient step applies.";
      api.redraw();
    }
    MK.bind(root, "pp-r", function (v) { return v.toFixed(2); }, function (v) { st.r = v; upd(); });
    MK.bind(root, "pp-a", function (v) { return v.toFixed(2); }, function (v) { st.a = v; upd(); });
    MK.bind(root, "pp-e", function (v) { return v.toFixed(2); }, function (v) { st.e = v; upd(); });
    upd();
  }

  /* ======================================================================
     Bandits: A/B test vs epsilon-greedy vs UCB1 vs Thompson sampling
     ====================================================================== */
  function gamma(r, k) { // Marsaglia–Tsang, k >= 1
    var d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      var x = MK.randn(r), v = 1 + c * x; if (v <= 0) continue;
      v = v * v * v; var u = r();
      if (u < 1 - 0.0331 * x * x * x * x || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  }
  function beta(r, a, b) { var x = gamma(r, a), y = gamma(r, b); return x / (x + y); }
  function bandit() {
    var PRESETS = {
      clear: { label: "One clear winner", p: [0.030, 0.032, 0.035, 0.031, 0.060] },
      close: { label: "Close race", p: [0.040, 0.045, 0.050, 0.055, 0.060] },
      tiny: { label: "Tiny differences", p: [0.050, 0.051, 0.052, 0.053, 0.054] }
    };
    var T = 10000, RUNS = 20, EVERY = 50;
    var root = MK.mount("demo-bandit",
      `<p class="demo-desc">Five subject lines for a marketing email, each with a hidden click rate. ${T.toLocaleString("en-US")} recipients arrive one at a time; each strategy picks a subject line, sees click or no click, and learns. <b>Regret</b> is the expected number of clicks lost compared with always sending the best line. Curves are averaged over ${RUNS} simulated campaigns.</p>
       <div class="chips" id="bd-p"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="bd-cv"></canvas></div>
         <div class="rl-legend"><span><i style="background:var(--muted)"></i>A/B test, then commit</span><span><i style="background:var(--violet)"></i>ε-greedy</span><span><i style="background:var(--cyan)"></i>UCB1</span><span><i style="background:var(--green)"></i>Thompson sampling</span></div>
         <div class="readout" id="bd-r"></div>
         <p class="rl-msg" id="bd-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("bd-t", "A/B test share of traffic", 0.05, 0.5, 0.05, 0.2)}
         ${MK.slider("bd-e", "ε for ε-greedy", 0.01, 0.3, 0.01, 0.1)}
         <button class="chip" type="button" id="bd-new">🎲 New campaigns</button>
         <p class="small muted" style="margin:6px 0 0">Each readout shows regret · the share of the last 1,000 recipients who got the best line.</p>
         <p class="small muted" id="bd-rates" style="margin:6px 0 0"></p>
       </div></div>`);
    if (!root) return;
    var st = { preset: "clear", t: 0.2, e: 0.1, seed: 7 }, res = null;
    var NAMES = ["A/B test", "ε-greedy", "UCB1", "Thompson"];
    function sim(kind, p, r) {
      var K = p.length, n = new Float64Array(K), s = new Float64Array(K), best = Math.max.apply(null, p), reg = 0, curve = [], late = 0, ab = Math.round(T * st.t), commit = -1;
      for (var t = 0; t < T; t++) {
        var a = 0, i;
        if (kind === 0) {
          if (t < ab) a = t % K;
          else { if (commit < 0) { var bm = -1; for (i = 0; i < K; i++) { var mm = n[i] ? s[i] / n[i] : 0; if (mm > bm) { bm = mm; commit = i; } } } a = commit; }
        } else if (kind === 1) {
          if (r() < st.e) a = Math.floor(r() * K);
          else { var bv = -1, ties = []; for (i = 0; i < K; i++) { var m = n[i] ? s[i] / n[i] : 0; if (m > bv + 1e-12) { bv = m; ties = [i]; } else if (Math.abs(m - bv) <= 1e-12) ties.push(i); } a = ties[Math.floor(r() * ties.length)]; }
        } else if (kind === 2) {
          if (t < K) a = t;
          else { var bu = -1; for (i = 0; i < K; i++) { var u = s[i] / n[i] + Math.sqrt(2 * Math.log(t) / n[i]); if (u > bu) { bu = u; a = i; } } }
        } else {
          var bd = -1; for (i = 0; i < K; i++) { var d = beta(r, 1 + s[i], 1 + n[i] - s[i]); if (d > bd) { bd = d; a = i; } }
        }
        var click = r() < p[a] ? 1 : 0; n[a]++; s[a] += click; reg += best - p[a];
        if (t >= T - 1000 && p[a] === best) late++;
        if ((t + 1) % EVERY === 0) curve.push(reg);
      }
      return { reg: reg, curve: curve, late: late / 1000 };
    }
    function compute() {
      var p = PRESETS[st.preset].p; res = [];
      for (var k = 0; k < 4; k++) {
        var acc = null, reg = 0, late = 0;
        for (var run = 0; run < RUNS; run++) {
          var o = sim(k, p, MK.rng(st.seed * 7919 + run * 31 + k));
          if (!acc) acc = o.curve.slice(); else o.curve.forEach(function (v, i) { acc[i] += v; });
          reg += o.reg; late += o.late;
        }
        res.push({ curve: acc.map(function (v) { return v / RUNS; }), reg: reg / RUNS, late: late / RUNS });
      }
    }
    var COLS = function (pal) { return [pal.muted, pal.violet, pal.cyan, pal.green]; };
    var api = OG.canvas(root.querySelector("#bd-cv"), function (ctx, w, h) {
      var pal = OG.palette(); if (!res) return;
      var top = Math.ceil(Math.max.apply(null, res.map(function (x) { return x.reg; })) * 1.05 / 20) * 20;
      var P = mp(w, h, 0, T, 0, top, { l: 44, r: 12, t: 10, b: 24 });
      for (var g = 0; g <= 4; g++) { var v = top * g / 4; MK.line(ctx, P.x(0), P.y(v), P.x(T), P.y(v), pal.grid, 1); MK.text(ctx, v.toFixed(0), P.x(0) - 6, P.y(v), pal.muted, pal, "right", 600, 10); }
      MK.text(ctx, "recipients →", P.x(T), h - 8, pal.muted, pal, "right", 600, 10);
      MK.text(ctx, "0", P.x(0), h - 8, pal.muted, pal, "center", 600, 10);
      var cols = COLS(pal);
      res.forEach(function (x, k) {
        ctx.strokeStyle = cols[k]; ctx.lineWidth = k === 3 ? 2.6 : 2; ctx.beginPath(); ctx.moveTo(P.x(0), P.y(0));
        x.curve.forEach(function (v, i) { ctx.lineTo(P.x((i + 1) * EVERY), P.y(v)); });
        ctx.stroke();
      });
      MK.text(ctx, "regret (clicks lost)", P.x(0) + 6, P.y(top) + 8, pal.muted, pal, "left", 600, 10);
    }, { height: 250 });
    function upd() {
      compute();
      var p = PRESETS[st.preset].p;
      root.querySelector("#bd-rates").textContent = "Hidden click rates: " + p.map(function (v) { return (v * 100).toFixed(1) + "%"; }).join(", ") + ". The best line would earn about " + Math.round(T * Math.max.apply(null, p)) + " clicks.";
      root.querySelector("#bd-r").innerHTML = res.map(function (x, k) {
        return "<div><span>" + NAMES[k] + "</span><b" + (k === 3 ? ' class="hl"' : "") + ">" + x.reg.toFixed(0) + " · " + Math.round(x.late * 100) + "%</b></div>";
      }).join("");
      var order = res.map(function (x, k) { return k; }).sort(function (a, b) { return res[a].reg - res[b].reg; });
      root.querySelector("#bd-msg").textContent = "Lowest regret here: " + NAMES[order[0]] + " (" + res[order[0]].reg.toFixed(0) + " clicks lost), highest: " + NAMES[order[3]] + " (" + res[order[3]].reg.toFixed(0) + ").";
      api.redraw();
    }
    MK.chips(root.querySelector("#bd-p"), Object.keys(PRESETS).map(function (k) { return { label: PRESETS[k].label, value: k }; }), st.preset, function (v) { st.preset = v; upd(); });
    MK.bind(root, "bd-t", function (v) { return Math.round(v * 100) + "%"; }, function (v) { st.t = v; upd(); });
    MK.bind(root, "bd-e", function (v) { return v.toFixed(2); }, function (v) { st.e = v; upd(); });
    root.querySelector("#bd-new").addEventListener("click", function () { st.seed++; upd(); });
    upd();
  }
})();
