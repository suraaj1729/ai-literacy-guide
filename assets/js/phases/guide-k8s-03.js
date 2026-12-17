/* ==========================================================================
   Kubernetes · Chapter 3 · Networking — demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".k3-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".k3-msg.bad{color:var(--red)}",
    ".k3-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".k3-row .lbl{font-size:12.5px;color:var(--text-3);min-width:8.5em}",
    ".np-grid{width:100%;border-collapse:separate;border-spacing:4px;font-size:12.5px;margin-top:6px}",
    ".np-grid th{font-weight:600;color:var(--text-3);text-align:left;padding:4px 6px;font-family:var(--font-mono);font-size:11.5px}",
    ".np-grid td{text-align:center;padding:7px 4px;border-radius:8px;font-family:var(--font-mono);font-size:13px;font-weight:700}",
    ".np-grid td.allow{background:rgba(52,211,153,.16);color:var(--green)}",
    ".np-grid td.deny{background:rgba(248,113,113,.14);color:var(--red)}",
    ".np-grid td.chg{outline:2px solid var(--amber)}"
  ]);

  OG.onReady(function () { lbLab(); netpolLab(); });

  /* ======================================================================
     Service load balancing and long-lived connections
     ====================================================================== */
  function lbLab() {
    var DUR = 300, SCALE_AT = 100, CLIENTS = 12, RATE = 100;
    var MODES = {
      perreq: "HTTP/1.1, a new connection per request",
      pool: "HTTP/1.1 keep-alive, 4 pooled connections per client",
      grpc: "gRPC, one connection per client",
      age: "gRPC + server max connection age 60 s",
      client: "gRPC + client-side round robin (headless Service, re-resolve every 30 s)"
    };
    var root = MK.mount("demo-lb",
      `<p class="demo-desc">${CLIENTS} clients each send ${RATE} requests a second to a Service backed by 3 Pods. At ${SCALE_AT} s the HPA scales the Deployment to 6. kube-proxy balances <b>connections</b>, not requests: it picks a Pod when a connection opens, and every request on that connection goes to the same Pod. Choose how the clients connect and watch the requests per second each Pod receives.</p>
       <div class="k3-row"><span class="lbl">clients use</span><span id="lb-mode"></span></div>
       <div class="demo-stage"><canvas id="lb-cv"></canvas></div>
       <div class="readout"><div><span>busiest Pod after scale-out</span><b id="lb-max" class="hl"></b></div><div><span>idlest Pod after scale-out</span><b id="lb-min"></b></div><div><span>share on the 3 new Pods at 300 s</span><b id="lb-new"></b></div><div><span>fair share per Pod</span><b id="lb-fair"></b></div></div>
       <p class="k3-msg" id="lb-msg"></p>`);
    if (!root) return;
    var st = { mode: "grpc" }, res = null;

    function sim() {
      var r = MK.rng(5), conns = [], series = [], i, c;
      function pods(t) { return t < SCALE_AT ? 3 : 6; }
      function pick(t) { return Math.floor(r() * pods(t)); }
      if (st.mode === "pool") for (c = 0; c < CLIENTS; c++) for (i = 0; i < 4; i++) conns.push({ client: c, pod: pick(0) });
      if (st.mode === "grpc" || st.mode === "age") for (c = 0; c < CLIENTS; c++) conns.push({ client: c, pod: pick(0), born: -Math.floor(r() * 60) });
      var known = [];   // client-side LB: the Pods each client knows from its last DNS lookup
      for (c = 0; c < CLIENTS; c++) known.push({ n: 3, next: Math.floor(r() * 30) });
      for (var t = 0; t < DUR; t++) {
        var load = [0, 0, 0, 0, 0, 0];
        if (st.mode === "perreq") {
          for (i = 0; i < CLIENTS * RATE; i++) load[pick(t)]++;
        } else if (st.mode === "client") {
          for (c = 0; c < CLIENTS; c++) {
            if (t >= known[c].next) { known[c].n = pods(t); known[c].next = t + 30; }
            for (i = 0; i < RATE; i++) load[(c + i) % known[c].n]++;
          }
        } else {
          if (st.mode === "age") conns.forEach(function (k) { if (t - k.born >= 60 + Math.floor(r() * 6)) { k.pod = pick(t); k.born = t; } });
          conns.forEach(function (k) { load[k.pod] += st.mode === "pool" ? RATE / 4 : RATE; });
        }
        series.push(load);
      }
      var after = [0, 0, 0, 0, 0, 0];
      series.slice(SCALE_AT + 30).forEach(function (l) { for (var p = 0; p < 6; p++) after[p] += l[p]; });
      var n = DUR - SCALE_AT - 30;
      after = after.map(function (v) { return v / n; });
      var last = series[DUR - 1], tot = last.reduce(function (a, b) { return a + b; }, 0);
      return { series: series, max: Math.max.apply(null, after), min: Math.min.apply(null, after), newShare: (last[3] + last[4] + last[5]) / tot };
    }

    var api = OG.canvas(root.querySelector("#lb-cv"), function (ctx, w, h) {
      if (!res) return;
      var pal = OG.palette(), L = 44, R = 10, T = 24, B = 22, peak = 0;
      res.series.forEach(function (l) { peak = Math.max(peak, Math.max.apply(null, l)); });
      var ymax = Math.max(600, Math.ceil(peak / 200) * 200);
      var x = function (t) { return L + t / DUR * (w - L - R); }, y = function (v) { return h - B - Math.min(v, ymax) / ymax * (h - B - T); };
      for (var v = 0; v <= ymax; v += 200) { MK.line(ctx, L, y(v), w - R, y(v), pal.grid, 1); MK.text(ctx, String(v), L - 6, y(v), pal.muted, pal, "right", 600, 9.5); }
      for (var s = 0; s <= DUR; s += 50) MK.text(ctx, s + " s", x(s), h - 8, pal.muted, pal, "center", 600, 9.5);
      MK.line(ctx, x(SCALE_AT), T, x(SCALE_AT), h - B, pal.amber, 1.2, [4, 3]);
      MK.text(ctx, "scale 3 → 6", x(SCALE_AT) + 4, T + 8, pal.amber, pal, "left", 700, 9.5);
      MK.line(ctx, x(SCALE_AT), y(200), w - R, y(200), pal.text, 1, [2, 4]);
      MK.text(ctx, "fair share", w - R - 2, y(200) - 8, pal.text, pal, "right", 600, 9);
      var colors = [pal.phase, pal.cyan, pal.green, pal.amber, pal.red, pal.gold];
      for (var p = 0; p < 6; p++) {
        ctx.strokeStyle = colors[p]; ctx.lineWidth = 1.6; ctx.beginPath();
        var started = false;
        res.series.forEach(function (l, t) {
          if (p >= 3 && t < SCALE_AT) return;
          var yy = y(l[p] + (p % 3) * 2);
          if (!started) { ctx.moveTo(x(t), yy); started = true; } else ctx.lineTo(x(t), yy);
        });
        ctx.stroke();
        MK.text(ctx, "pod " + (p + 1), L + 4 + p * 46, 10, colors[p], pal, "left", 700, 9.5);
      }
      MK.text(ctx, "requests/s", w - R, 10, pal.muted, pal, "right", 600, 9.5);
    }, { height: 240 });

    function upd() {
      res = sim();
      root.querySelector("#lb-max").textContent = Math.round(res.max) + " req/s";
      root.querySelector("#lb-min").textContent = Math.round(res.min) + " req/s";
      root.querySelector("#lb-new").textContent = Math.round(res.newShare * 100) + "%";
      root.querySelector("#lb-fair").textContent = (CLIENTS * RATE / 6) + " req/s";
      var m = root.querySelector("#lb-msg"), t, bad = false;
      if (st.mode === "perreq") t = "Every request opens a connection, so every request is balanced: the new Pods take their share at once. The price is a TCP (and TLS) handshake per request, which is why nobody runs HTTP clients this way.";
      else if (st.mode === "pool") { t = "Pooled connections were placed at random when the pools opened and never move: the busiest Pod gets " + Math.round(res.max) + " req/s against a fair " + (CLIENTS * RATE / 6) + ", and the new Pods get " + Math.round(res.newShare * 100) + "% of the traffic. Clients only reach new Pods when they open new connections."; bad = true; }
      else if (st.mode === "grpc") { t = "Each client's single HTTP/2 connection is pinned to one Pod for good. With 12 clients on 3 Pods the split is already uneven, and after scaling to 6 the new Pods receive " + Math.round(res.newShare * 100) + "% of the requests: the HPA added capacity that nobody uses. This is the classic gRPC-on-Kubernetes problem."; bad = true; }
      else if (st.mode === "age") t = "The server closes each connection after about 60 s; the client reconnects and kube-proxy picks a Pod again, now among 6. Within a minute or two the new Pods carry " + Math.round(res.newShare * 100) + "% of the load. Balance stays coarse (12 connections over 6 Pods: the busiest gets " + Math.round(res.max) + " req/s), but it heals.";
      else t = "With a headless Service the clients resolve every Pod IP, connect to each, and spread requests round robin. Each client picks up the new Pods at its next DNS refresh (within 30 s), and then every Pod gets exactly the fair share. A service mesh does the same per request, without client changes.";
      m.classList.toggle("bad", bad);
      m.textContent = t;
      api.redraw();
    }
    root._res = function () { return res; };
    MK.chips(root.querySelector("#lb-mode"), Object.keys(MODES).map(function (k) { return { label: MODES[k], value: k }; }), st.mode, function (v) { st.mode = v; upd(); });
    upd();
  }

  /* ======================================================================
     NetworkPolicy lab
     ====================================================================== */
  function netpolLab() {
    var NAMESPACES = { shop: { team: "shop" }, monitoring: { team: "obs" }, other: {} };
    var PODS = { "shop/web": { app: "web" }, "shop/api": { app: "api" }, "shop/db": { app: "db" },
      "monitoring/prometheus": { app: "prometheus" }, "monitoring/grafana": { app: "grafana" }, "other/web": { app: "web" } };
    var POLICIES = {
      deny: { ns: "shop", name: "default-deny", podSelector: {}, ingress: [] },
      webapi: { ns: "shop", name: "web-to-api", podSelector: { app: "api" }, ingress: [{ from: [{ podSelector: { app: "web" } }], ports: [8080] }] },
      apidb: { ns: "shop", name: "api-to-db", podSelector: { app: "db" }, ingress: [{ from: [{ podSelector: { app: "api" } }], ports: [5432] }] },
      scrapeAnd: { ns: "shop", name: "scrape", podSelector: { app: "api" }, ingress: [{ from: [{ namespaceSelector: { team: "obs" }, podSelector: { app: "prometheus" } }], ports: [9090] }] },
      scrapeOr: { ns: "shop", name: "scrape", podSelector: { app: "api" }, ingress: [{ from: [{ namespaceSelector: { team: "obs" } }, { podSelector: { app: "prometheus" } }], ports: [9090] }] },
      webIn: { ns: "shop", name: "web-from-anywhere", podSelector: { app: "web" }, ingress: [{ ports: [8080] }] }
    };
    var SOURCES = ["shop/web", "shop/api", "other/web", "monitoring/prometheus", "monitoring/grafana"];
    var TARGETS = [["shop/web", 8080], ["shop/api", 8080], ["shop/api", 9090], ["shop/db", 5432]];
    var root = MK.mount("demo-netpol",
      `<p class="demo-desc">Six Pods in three namespaces (<code>shop</code> labelled <code>team=shop</code>, <code>monitoring</code> labelled <code>team=obs</code>, and <code>other</code>). Switch NetworkPolicies in the <code>shop</code> namespace on and off and see which connections the network plugin allows. Cells outlined in amber changed with your last click. The evaluation is the same as in <code>netpol.py</code>: a Pod no policy selects accepts everything; a selected Pod accepts only what some selecting policy allows.</p>
       <div class="k3-row"><span class="lbl">default-deny (all Pods)</span><span id="np-deny"></span></div>
       <div class="k3-row"><span class="lbl">web → api :8080</span><span id="np-webapi"></span></div>
       <div class="k3-row"><span class="lbl">api → db :5432</span><span id="np-apidb"></span></div>
       <div class="k3-row"><span class="lbl">Prometheus scrape :9090</span><span id="np-scrape"></span></div>
       <div class="k3-row"><span class="lbl">web from anywhere :8080</span><span id="np-webin"></span></div>
       <div class="table-wrap"><table class="np-grid" id="np-grid"></table></div>
       <div class="readout"><div><span>connections allowed</span><b id="np-allowed" class="hl"></b></div><div><span>Pods isolated</span><b id="np-iso"></b></div></div>
       <p class="k3-msg" id="np-msg"></p>`);
    if (!root) return;
    var st = { deny: "on", webapi: "on", apidb: "on", scrape: "and", webin: "off" }, prev = null;

    function matches(sel, labels) { for (var k in sel) if (labels[k] !== sel[k]) return false; return true; }
    function peerMatches(peer, ns, src) {
      var sns = src.split("/")[0];
      if (peer.namespaceSelector && !matches(peer.namespaceSelector, NAMESPACES[sns])) return false;
      if (!peer.namespaceSelector && sns !== ns) return false;
      return matches(peer.podSelector || {}, PODS[src]);
    }
    function active() {
      var a = [];
      if (st.deny === "on") a.push(POLICIES.deny);
      if (st.webapi === "on") a.push(POLICIES.webapi);
      if (st.apidb === "on") a.push(POLICIES.apidb);
      if (st.scrape === "and") a.push(POLICIES.scrapeAnd);
      if (st.scrape === "or") a.push(POLICIES.scrapeOr);
      if (st.webin === "on") a.push(POLICIES.webIn);
      return a;
    }
    function allowed(pols, src, dst, port) {
      var dns = dst.split("/")[0];
      var sel = pols.filter(function (p) { return p.ns === dns && matches(p.podSelector, PODS[dst]); });
      if (!sel.length) return true;
      return sel.some(function (p) {
        return p.ingress.some(function (rule) {
          var peersOk = !rule.from || !rule.from.length || rule.from.some(function (peer) { return peerMatches(peer, p.ns, src); });
          var portsOk = !rule.ports || rule.ports.indexOf(port) >= 0;
          return peersOk && portsOk;
        });
      });
    }
    function upd() {
      var pols = active(), grid = {}, n = 0, html = "<tr><th>from \\ to</th>" + TARGETS.map(function (t) { return "<th>" + t[0] + ":" + t[1] + "</th>"; }).join("") + "</tr>";
      SOURCES.forEach(function (s) {
        html += "<tr><th>" + s + "</th>";
        TARGETS.forEach(function (t) {
          var key = s + ">" + t[0] + t[1], ok = s === t[0] ? null : allowed(pols, s, t[0], t[1]);
          if (ok === null) { html += "<td>–</td>"; return; }
          grid[key] = ok; if (ok) n++;
          var chg = prev && prev[key] !== ok ? " chg" : "";
          html += '<td class="' + (ok ? "allow" : "deny") + chg + '">' + (ok ? "allow" : "deny") + "</td>";
        });
        html += "</tr>";
      });
      root.querySelector("#np-grid").innerHTML = html;
      prev = grid;
      var total = Object.keys(grid).length;
      root.querySelector("#np-allowed").textContent = n + " of " + total;
      var iso = Object.keys(PODS).filter(function (p) { return p.indexOf("shop/") === 0 && pols.some(function (q) { return matches(q.podSelector, PODS[p]); }); });
      root.querySelector("#np-iso").textContent = iso.length ? iso.join(", ") : "none";
      var m = root.querySelector("#np-msg"), t;
      if (!pols.length) t = "No policy selects any Pod, so nothing is isolated: every Pod can reach every other, across namespaces. This is a cluster's default.";
      else if (pols.length === 1 && st.deny === "on") t = "Default deny alone: every Pod in shop is selected and no rule allows anything, so every connection into shop is refused, even between its own Pods. Each additional policy now opens exactly one path.";
      else if (st.deny === "off" && st.webin === "off") t = "Without the default-deny policy, only Pods that some policy selects are isolated (here: " + iso.join(", ") + "); shop/web still accepts anything. Policies only add allowances to the Pods they select.";
      else if (st.scrape === "or") t = "The OR form: two separate peers, so any Pod in a team=obs namespace (including Grafana), or any Pod labelled app=prometheus in the shop namespace, may reach port 9090. One dash in the YAML widened the rule.";
      else if (st.webin === "on") t = "An ingress rule with ports but no 'from' allows every source, in any namespace: shop/web is reachable from everywhere on 8080, as a public front end must be (an Ingress controller usually sits in its own namespace).";
      else if (!(st.deny === "on" && st.webapi === "on" && st.apidb === "on" && st.scrape === "and")) t = n + " of " + total + " connections allowed. Policies are additive: each one only adds allowances to the Pods it selects, and no policy can take away what another allows.";
      else t = "Default deny plus one policy per allowed path: web → api, api → db, and Prometheus (and only Prometheus, in a team=obs namespace) → api:9090. Everything else in shop is refused, including other/web, whose labels match but whose namespace does not.";
      m.textContent = t;
    }
    function bind(id, key, opts) { MK.chips(root.querySelector("#" + id), opts, st[key], function (v) { st[key] = v; upd(); }); }
    var onoff = [{ label: "on", value: "on" }, { label: "off", value: "off" }];
    bind("np-deny", "deny", onoff); bind("np-webapi", "webapi", onoff); bind("np-apidb", "apidb", onoff);
    bind("np-scrape", "scrape", [{ label: "one peer: namespace AND pod", value: "and" }, { label: "two peers: namespace OR pod", value: "or" }, { label: "off", value: "off" }]);
    bind("np-webin", "webin", onoff);
    root._res = function () { return { st: st, grid: prev }; };
    upd();
  }
})();
