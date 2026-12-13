/* ==========================================================================
   Elective 4 · Computer Vision in Depth — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  MK.css([
    ".cv-table{width:100%;border-collapse:collapse;font:500 12.5px/1.4 var(--font-mono);margin-top:10px}",
    ".cv-table th,.cv-table td{padding:5px 8px;border-bottom:1px solid var(--border);text-align:right;color:var(--text-2)}",
    ".cv-table th{color:var(--muted);font-weight:600;text-transform:uppercase;font-size:10.5px;letter-spacing:.06em}",
    ".cv-table tr.last td{color:var(--text);font-weight:700}",
    ".cv-msg{font-size:13.5px;color:var(--text-2);margin:10px 0 0}",
    ".cv-msg.bad{color:var(--red)}",
    ".ap-list{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}",
    ".ap-item{font:600 12px/1 var(--font-mono);padding:7px 9px;border-radius:9px;border:1px solid var(--border);cursor:pointer;background:var(--surface-2);color:var(--text-2)}",
    ".ap-item.tp{border-color:rgba(52,211,153,.6);background:color-mix(in srgb,var(--green) 14%,var(--surface-2));color:var(--text)}",
    ".ap-item.fp{border-color:rgba(248,113,113,.55);background:color-mix(in srgb,var(--red) 12%,var(--surface-2));color:var(--text)}",
    ".ap-item.cut{outline:2px solid var(--phase);outline-offset:1px}",
    ".ap-item small{display:block;margin-top:3px;font-weight:500;color:var(--muted)}"
  ]);

  OG.onReady(function () { conv(); aug(); nms(); ap(); });

  /* ======================================================================
     Convolution calculator
     ====================================================================== */
  function conv() {
    var root = MK.mount("demo-conv",
      `<p class="demo-desc">Stack the same convolution several times on a square image. The table applies the output-size formula layer by layer and tracks the receptive field \\(r\\) and the jump \\(j\\) (input pixels between neighbouring outputs). The picture shows the input image, the grid of positions in the last layer (dots) and the region one central output can see (the box). The first layer reads 3 RGB channels; every later layer has the channel count you set.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="cv-cv"></canvas></div><div id="cv-tab"></div><p class="cv-msg" id="cv-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("cv-w", "input size (pixels)", 16, 512, 16, 224)}
         <span class="lbl">kernel size K</span><div class="chips" id="cv-k"></div>
         ${MK.slider("cv-s", "stride S", 1, 3, 1, 2)}
         ${MK.slider("cv-p", "padding P", 0, 3, 1, 1)}
         ${MK.slider("cv-d", "dilation D", 1, 3, 1, 1)}
         ${MK.slider("cv-l", "layers", 1, 8, 1, 4)}
         ${MK.slider("cv-c", "channels per layer", 8, 512, 8, 64)}
       </div></div>`);
    if (!root) return;
    OG.renderMath(root.querySelector(".demo-desc"));
    var st = { w: 224, k: 3, s: 2, p: 1, d: 1, l: 4, c: 64 }, rows = [];
    MK.chips(root.querySelector("#cv-k"), [1, 3, 5, 7].map(function (k) { return { label: k + " × " + k, value: k }; }), 3, function (v) { st.k = v; upd(); });
    [["cv-w", "w"], ["cv-s", "s"], ["cv-p", "p"], ["cv-d", "d"], ["cv-l", "l"], ["cv-c", "c"]].forEach(function (a) {
      MK.bind(root, a[0], null, function (v) { st[a[1]] = v; upd(); });
    });
    function compute() {
      rows = []; var W = st.w, r = 1, j = 1, start = 0.5, ke = st.d * (st.k - 1) + 1, cin = 3, total = 0;
      for (var i = 0; i < st.l; i++) {
        var out = Math.floor((W + 2 * st.p - ke) / st.s) + 1;
        if (out < 1) { rows.push({ bad: true, layer: i + 1 }); break; }
        var params = st.k * st.k * cin * st.c + st.c; total += params;
        start = start + ((ke - 1) / 2 - st.p) * j;
        r = r + (ke - 1) * j; j = j * st.s;
        rows.push({ layer: i + 1, inp: W, out: out, r: r, j: j, params: params, start: start });
        W = out; cin = st.c;
      }
      rows.total = total;
    }
    var api = OG.canvas(root.querySelector("#cv-cv"), function (ctx, w, h) {
      var pal = OG.palette(), last = rows.filter(function (x) { return !x.bad; }).pop();
      var S = Math.min(w, h) - 30, ox = (w - S) / 2, oy = 14, sc = S / st.w;
      ctx.fillStyle = pal.phaseA(0.06); ctx.fillRect(ox, oy, S, S);
      ctx.strokeStyle = pal.gridStrong; ctx.lineWidth = 1; ctx.strokeRect(ox, oy, S, S);
      MK.text(ctx, st.w + " × " + st.w + " input", ox + S / 2, oy + S + 10, pal.muted, pal, "center", 600, 10.5);
      if (!last) return;
      var n = last.out, step = last.j * sc, x0 = ox + last.start * sc;
      var every = Math.max(1, Math.ceil(n / 28));
      for (var a = 0; a < n; a += every) for (var b = 0; b < n; b += every) {
        var px = x0 + a * step, py = oy + last.start * sc + b * step;
        if (px >= ox - 1 && px <= ox + S + 1 && py >= oy - 1 && py <= oy + S + 1) MK.dot(ctx, px, py, 1.6, pal.phaseA(0.55));
      }
      var mid = Math.floor((n - 1) / 2), cx = x0 + mid * step, cy = oy + last.start * sc + mid * step, half = last.r * sc / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, S, S); ctx.clip();
      ctx.fillStyle = pal.phaseA(0.16); ctx.fillRect(cx - half, cy - half, 2 * half, 2 * half);
      ctx.restore();
      ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.strokeRect(cx - half, cy - half, 2 * half, 2 * half);
      MK.dot(ctx, cx, cy, 4, pal.phase, pal.bg);
    }, { height: 300 });
    function upd() {
      compute();
      var bad = rows.length && rows[rows.length - 1].bad;
      var html = '<table class="cv-table"><thead><tr><th>layer</th><th>in</th><th>out</th><th>r</th><th>j</th><th>params</th></tr></thead><tbody>';
      rows.forEach(function (x, i) {
        if (x.bad) return;
        html += '<tr' + (i === rows.length - 1 || (bad && i === rows.length - 2) ? ' class="last"' : "") + "><td>" + x.layer + "</td><td>" + x.inp + "</td><td>" + x.out + "</td><td>" + x.r + "</td><td>" + x.j + "</td><td>" + x.params.toLocaleString("en-US") + "</td></tr>";
      });
      root.querySelector("#cv-tab").innerHTML = html + "</tbody></table>";
      var m = root.querySelector("#cv-msg"), last = rows.filter(function (x) { return !x.bad; }).pop();
      m.classList.toggle("bad", !!bad);
      if (bad) m.textContent = "Layer " + rows[rows.length - 1].layer + " has no valid output: the (dilated) kernel is larger than the padded input. Reduce the stride, the number of layers or the kernel size.";
      else m.textContent = "Last layer: " + last.out + " × " + last.out + " positions, each seeing " + Math.min(last.r, st.w) + (last.r > st.w ? " (its receptive field, " + last.r + ", exceeds the image)" : "") + " pixels across. Total weights: " + rows.total.toLocaleString("en-US") + ", the same for any input size.";
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Augmentation preview
     ====================================================================== */
  function aug() {
    var root = MK.mount("demo-aug",
      `<p class="demo-desc">A drawn stand-in for a training photo, and six random training views of it. Turn transforms on and off and press <b>New samples</b>. Notice what each one does to the evidence: a horizontal flip mirrors the sign's text and arrow (fine for a barn, wrong for a road-sign classifier), a tight crop can cut the object out, strong color jitter changes the colors a ripeness model would rely on.</p>
       <div class="chips" id="ag-t"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="ag-cv"></canvas></div></div>
       <div class="demo-controls">
         ${MK.slider("ag-c", "smallest crop (share of area)", 0.1, 1, 0.05, 0.5)}
         ${MK.slider("ag-r", "max rotation (degrees)", 0, 45, 5, 15)}
         ${MK.slider("ag-j", "color jitter strength", 0, 0.6, 0.05, 0.3)}
         <button class="chip" type="button" id="ag-new" style="margin-top:6px">🎲 New samples</button>
       </div></div>`);
    if (!root) return;
    var on = { flip: true, crop: true, rotate: false, color: true, erase: false }, cfg = { c: 0.5, r: 15, j: 0.3 }, seed = 4;
    var holder = root.querySelector("#ag-t");
    [["flip", "horizontal flip"], ["crop", "random resized crop"], ["rotate", "rotation"], ["color", "color jitter"], ["erase", "random erasing"]].forEach(function (t) {
      var b = OG.el("button", { class: "chip" + (on[t[0]] ? " is-on" : ""), type: "button", "aria-pressed": String(on[t[0]]) }, t[1]);
      b.addEventListener("click", function () { on[t[0]] = !on[t[0]]; b.classList.toggle("is-on", on[t[0]]); b.setAttribute("aria-pressed", String(on[t[0]])); api.redraw(); });
      holder.appendChild(b);
    });
    MK.bind(root, "ag-c", function (v) { return v.toFixed(2); }, function (v) { cfg.c = v; api.redraw(); });
    MK.bind(root, "ag-r", null, function (v) { cfg.r = v; api.redraw(); });
    MK.bind(root, "ag-j", function (v) { return v.toFixed(2); }, function (v) { cfg.j = v; api.redraw(); });
    root.querySelector("#ag-new").addEventListener("click", function () { seed++; api.redraw(); });

    var SW = 240, SH = 180, src = document.createElement("canvas");
    src.width = SW; src.height = SH;
    (function scene(c) {
      var g = c.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, "#7cc6ff"); g.addColorStop(0.62, "#d7efff"); g.addColorStop(0.62, "#6fbf5b"); g.addColorStop(1, "#3f8f3a");
      c.fillStyle = g; c.fillRect(0, 0, SW, SH);
      c.fillStyle = "#ffd34d"; c.beginPath(); c.arc(200, 34, 17, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#b5372f"; c.fillRect(52, 70, 78, 52);
      c.fillStyle = "#7d221c"; c.beginPath(); c.moveTo(44, 72); c.lineTo(91, 38); c.lineTo(138, 72); c.closePath(); c.fill();
      c.fillStyle = "#f4e7d0"; c.fillRect(80, 92, 22, 30);
      c.fillStyle = "#5b3a1e"; c.fillRect(170, 90, 8, 34);
      c.fillStyle = "#2f7d32"; c.beginPath(); c.arc(174, 82, 20, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#2a5fd6"; c.fillRect(150, 132, 70, 26);
      c.fillStyle = "#fff"; c.font = "700 14px sans-serif"; c.textBaseline = "middle"; c.fillText("EXIT →", 157, 145);
      c.fillStyle = "#555"; c.fillRect(183, 158, 4, 16);
    })(src.getContext("2d"));

    var api = OG.canvas(root.querySelector("#ag-cv"), function (ctx, w, h) {
      var pal = OG.palette(), r = MK.rng(seed * 101), cols = w < 520 ? 2 : 3, rowsN = 6 / cols, gap = 10, lab = 16;
      var cw = (w - gap * (cols + 1)) / cols, ch = cw * SH / SW;
      var dpr = ctx.canvas.width / w;
      for (var i = 0; i < 6; i++) {
        var cx = gap + (i % cols) * (cw + gap), cy = gap + Math.floor(i / cols) * (ch + gap + lab), ops = [];
        var sx = 0, sy = 0, sw = SW, sh = SH;
        if (on.crop) {
          var area = cfg.c + (1 - cfg.c) * r(), ar = Math.exp(Math.log(3 / 4) + (Math.log(4 / 3) - Math.log(3 / 4)) * r());
          sw = Math.min(SW, Math.sqrt(area * SW * SH * ar)); sh = Math.min(SH, Math.sqrt(area * SW * SH / ar));
          sx = r() * (SW - sw); sy = r() * (SH - sh); ops.push("crop " + Math.round(area * 100) + "%");
        }
        var flip = on.flip && r() < 0.5, ang = on.rotate ? (r() * 2 - 1) * cfg.r : 0;
        if (flip) ops.push("flip");
        if (on.rotate) ops.push("rot " + Math.round(ang) + "°");
        ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, cw, ch); ctx.clip();
        ctx.fillStyle = "#111"; ctx.fillRect(cx, cy, cw, ch);
        ctx.translate(cx + cw / 2, cy + ch / 2); ctx.rotate(ang * Math.PI / 180); if (flip) ctx.scale(-1, 1);
        ctx.drawImage(src, sx, sy, sw, sh, -cw / 2, -ch / 2, cw, ch);
        ctx.restore();
        if (on.color && cfg.j > 0) {
          var bri = 1 + (r() * 2 - 1) * cfg.j, con = 1 + (r() * 2 - 1) * cfg.j, sat = 1 + (r() * 2 - 1) * cfg.j;
          var img = ctx.getImageData(Math.round(cx * dpr), Math.round(cy * dpr), Math.round(cw * dpr), Math.round(ch * dpr)), d = img.data;
          for (var p = 0; p < d.length; p += 4) {
            var R = d[p] * bri, G = d[p + 1] * bri, B = d[p + 2] * bri, L = 0.299 * R + 0.587 * G + 0.114 * B;
            R = L + (R - L) * sat; G = L + (G - L) * sat; B = L + (B - L) * sat;
            d[p] = (R - 128) * con + 128; d[p + 1] = (G - 128) * con + 128; d[p + 2] = (B - 128) * con + 128;
          }
          ctx.putImageData(img, Math.round(cx * dpr), Math.round(cy * dpr));
          ops.push("color");
        }
        if (on.erase) {
          var ew = cw * (0.15 + 0.25 * r()), eh = ch * (0.15 + 0.25 * r());
          ctx.fillStyle = "#808080"; ctx.fillRect(cx + r() * (cw - ew), cy + r() * (ch - eh), ew, eh); ops.push("erase");
        }
        ctx.strokeStyle = pal.gridStrong; ctx.lineWidth = 1; ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
        MK.text(ctx, ops.length ? ops.join(" · ") : "original", cx + cw / 2, cy + ch + 9, pal.muted, pal, "center", 600, 10);
      }
    }, { height: function (w) { var cols = w < 520 ? 2 : 3, cw = (w - 10 * (cols + 1)) / cols; return Math.round((6 / cols) * (cw * 0.75 + 26) + 10); } });
  }

  /* ======================================================================
     IoU and NMS playground
     ====================================================================== */
  function iou(a, b) {
    var iw = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), ih = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (iw <= 0 || ih <= 0) return 0;
    var inter = iw * ih, ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter;
    return inter / ua;
  }
  function nms() {
    var GT = [[80, 60, 220, 260], [140, 65, 280, 265], [430, 150, 480, 210]];
    var P = [
      { b: [85, 58, 222, 262], s: 0.95 }, { b: [95, 70, 235, 270], s: 0.88 }, { b: [70, 50, 205, 245], s: 0.71 },
      { b: [145, 62, 283, 262], s: 0.83 }, { b: [150, 80, 290, 275], s: 0.64 },
      { b: [428, 148, 482, 212], s: 0.58 }, { b: [440, 160, 490, 215], s: 0.41 },
      { b: [520, 40, 580, 110], s: 0.35 }
    ];
    var root = MK.mount("demo-nms",
      `<p class="demo-desc">Three real objects (dashed outlines: two overlapping people and one small object) and eight raw detections with scores. Boxes below the score threshold are dropped first; NMS then keeps the best box and suppresses overlaps above the IoU threshold. Solid boxes survive, faint dashed ones were suppressed. Survivors are scored against the real objects at IoU 0.5.</p>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="nm-cv"></canvas></div>
         <div class="readout"><div><span>kept</span><b id="nm-k" class="hl"></b></div><div><span>suppressed</span><b id="nm-s"></b></div><div><span>true positives</span><b id="nm-tp"></b></div><div><span>false positives</span><b id="nm-fp"></b></div><div><span>missed objects</span><b id="nm-fn"></b></div></div>
         <p class="cv-msg" id="nm-msg"></p></div>
       <div class="demo-controls">
         ${MK.slider("nm-i", "NMS IoU threshold", 0.1, 0.95, 0.05, 0.5)}
         ${MK.slider("nm-c", "score threshold", 0, 0.9, 0.05, 0.3)}
         <p class="small muted" style="margin:6px 0 0">The two people overlap with IoU ${iou(GT[0], GT[1]).toFixed(2)}; their top boxes with IoU ${iou(P[0].b, P[3].b).toFixed(2)}.</p>
       </div></div>`);
    if (!root) return;
    var thr = 0.5, conf = 0.3, state = [];
    function run() {
      state = P.map(function (p, i) { return { i: i, b: p.b, s: p.s, st: p.s < conf ? "low" : "cand" }; });
      var cand = state.filter(function (x) { return x.st === "cand"; }).sort(function (a, b) { return b.s - a.s; });
      while (cand.length) {
        var top = cand.shift(); top.st = "keep";
        cand = cand.filter(function (x) { if (iou(top.b, x.b) > thr) { x.st = "supp"; return false; } return true; });
      }
    }
    var api = OG.canvas(root.querySelector("#nm-cv"), function (ctx, w, h) {
      var pal = OG.palette(), sc = Math.min(w / 600, h / 300), ox = (w - 600 * sc) / 2;
      var X = function (v) { return ox + v * sc; }, Y = function (v) { return v * sc + 4; };
      var names = ["person 1", "person 2", "object 3"];
      GT.forEach(function (g, gi) {
        ctx.fillStyle = pal.phaseA(0.06); ctx.fillRect(X(g[0]), Y(g[1]), (g[2] - g[0]) * sc, (g[3] - g[1]) * sc);
        ctx.setLineDash([6, 4]); ctx.strokeStyle = pal.text2; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.strokeRect(X(g[0]), Y(g[1]), (g[2] - g[0]) * sc, (g[3] - g[1]) * sc); ctx.setLineDash([]); ctx.globalAlpha = 1;
        MK.text(ctx, names[gi], X(g[0]) + (gi === 1 ? (g[2] - g[0]) * sc - 4 : 4), Y(g[3]) * 1 + 10, pal.muted, pal, gi === 1 ? "right" : "left", 600, 10);
      });
      var colors = [pal.phase, pal.cyan, pal.violet, pal.gold, pal.green, pal.pink, pal.amber, pal.blue];
      state.forEach(function (x) {
        if (x.st === "low") return;
        var c = colors[x.i % colors.length];
        ctx.lineWidth = x.st === "keep" ? 2.4 : 1.2; ctx.strokeStyle = c; ctx.globalAlpha = x.st === "keep" ? 1 : 0.35;
        if (x.st === "supp") ctx.setLineDash([3, 3]);
        ctx.strokeRect(X(x.b[0]), Y(x.b[1]), (x.b[2] - x.b[0]) * sc, (x.b[3] - x.b[1]) * sc); ctx.setLineDash([]);
        if (x.st === "keep") { ctx.fillStyle = c; ctx.fillRect(X(x.b[0]), Y(x.b[1]) - 14, 34, 14); MK.text(ctx, x.s.toFixed(2), X(x.b[0]) + 17, Y(x.b[1]) - 7, "#0b0d12", pal, "center", 700, 10); }
        ctx.globalAlpha = 1;
      });
    }, { height: 300 });
    MK.bind(root, "nm-i", function (v) { return v.toFixed(2); }, function (v) { thr = v; upd(); });
    MK.bind(root, "nm-c", function (v) { return v.toFixed(2); }, function (v) { conf = v; upd(); });
    function upd() {
      run();
      var kept = state.filter(function (x) { return x.st === "keep"; }).sort(function (a, b) { return b.s - a.s; });
      var used = GT.map(function () { return false; }), tp = 0;
      kept.forEach(function (k) {
        var best = -1, bi = -1;
        GT.forEach(function (g, gi) { var v = iou(k.b, g); if (!used[gi] && v >= 0.5 && v > best) { best = v; bi = gi; } });
        if (bi >= 0) { used[bi] = true; tp++; }
      });
      var fn = used.filter(function (u) { return !u; }).length, fp = kept.length - tp;
      root.querySelector("#nm-k").textContent = kept.length;
      root.querySelector("#nm-s").textContent = state.filter(function (x) { return x.st === "supp"; }).length;
      root.querySelector("#nm-tp").textContent = tp;
      root.querySelector("#nm-fp").textContent = fp;
      root.querySelector("#nm-fn").textContent = fn;
      var msg = [];
      if (!used[1] && state[3].st === "supp") msg.push("The second person's best box was suppressed by the first person's: the threshold is below their overlap, so a real person disappears.");
      if (fp > 0) msg.push(fp + " surviving box" + (fp > 1 ? "es are" : " is") + " a duplicate or a false alarm: raise the score threshold or lower the IoU threshold.");
      if (!used[2] && conf > 0.58) msg.push("The small object scored only 0.58, below the score threshold: small objects often get low confidence.");
      if (!msg.length) msg.push("Every object found once, with no duplicates or false alarms at these settings.");
      root.querySelector("#nm-msg").textContent = msg.join(" ");
      api.redraw();
    }
    upd();
  }

  /* ======================================================================
     Precision-recall and AP
     ====================================================================== */
  function ap() {
    var PRESETS = {
      "Worked example": { gt: 5, seq: [1, 1, 0, 1, 0, 1, 0] },
      "Good detector": { gt: 6, seq: [1, 1, 1, 1, 0, 1, 0, 1, 0, 0] },
      "Confident mistakes": { gt: 6, seq: [0, 0, 1, 1, 1, 0, 1, 1, 0, 1] }
    };
    var root = MK.mount("demo-ap",
      `<p class="demo-desc">Detections of one class, sorted by score. Click a detection to toggle it between true positive (green) and false positive (red); set how many real objects the test set contains. The chart shows the raw precision-recall points, the interpolated envelope (best precision at that recall or higher) and its area, the AP. The operating threshold marks where a deployed system would cut the list.</p>
       <div class="chips" id="ap-pre"></div><div class="ap-list" id="ap-list"></div>
       <div class="demo-split"><div><div class="demo-stage"><canvas id="ap-cv"></canvas></div>
         <div class="readout"><div><span>AP (all-point)</span><b id="ap-a" class="hl"></b></div><div><span>max recall</span><b id="ap-r"></b></div><div><span>at threshold: precision</span><b id="ap-p"></b></div><div><span>at threshold: recall</span><b id="ap-q"></b></div></div></div>
       <div class="demo-controls">
         ${MK.slider("ap-g", "real objects in the test set", 1, 10, 1, 5)}
         ${MK.slider("ap-t", "operating threshold (keep top k)", 1, 10, 1, 4)}
         <p class="cv-msg" id="ap-msg"></p>
       </div></div>`);
    if (!root) return;
    var seq = PRESETS["Worked example"].seq.slice(), gt = 5, cut = 4;
    var gIn = MK.bind(root, "ap-g", null, function (v) { gt = v; upd(); });
    var tIn = MK.bind(root, "ap-t", null, function (v) { cut = v; upd(); });
    MK.chips(root.querySelector("#ap-pre"), Object.keys(PRESETS).map(function (k) { return { label: k, value: k }; }), "Worked example", function (k) {
      seq = PRESETS[k].seq.slice(); gt = PRESETS[k].gt; gIn.set(gt); cut = Math.min(cut, seq.length); tIn.el.max = seq.length; tIn.set(cut); upd();
    });
    tIn.el.max = seq.length;
    function curve() {
      var tp = 0, pts = [];
      seq.forEach(function (v, i) { tp += v; pts.push({ p: tp / (i + 1), r: tp / gt }); });
      var ap = 0, prevR = 0;
      pts.forEach(function (pt, i) {
        if (pt.r > prevR + 1e-12) {
          var best = 0; for (var k = i; k < pts.length; k++) best = Math.max(best, pts[k].p);
          ap += (pt.r - prevR) * best; prevR = pt.r;
        }
      });
      return { pts: pts, ap: ap, tp: tp };
    }
    var api = OG.canvas(root.querySelector("#ap-cv"), function (ctx, w, h) {
      var pal = OG.palette(), c = curve(), L = 40, R = w - 12, T = 10, B = h - 28;
      var X = function (r) { return L + (R - L) * r; }, Y = function (p) { return B - (B - T) * p; };
      MK.line(ctx, L, B, R, B, pal.gridStrong, 1); MK.line(ctx, L, T, L, B, pal.gridStrong, 1);
      [0, 0.5, 1].forEach(function (v) { MK.text(ctx, v.toFixed(1), X(v), B + 12, pal.muted, pal, "center", 500, 10); MK.text(ctx, v.toFixed(1), L - 6, Y(v), pal.muted, pal, "right", 500, 10); });
      MK.text(ctx, "recall →", R, h - 4, pal.muted, pal, "right", 600, 10); MK.text(ctx, "precision", L + 4, T + 4, pal.muted, pal, "left", 600, 10);
      // interpolated envelope as filled steps
      ctx.beginPath(); ctx.moveTo(X(0), Y(0)); var prevR = 0;
      c.pts.forEach(function (pt, i) {
        if (pt.r > prevR + 1e-12) { var best = 0; for (var k = i; k < c.pts.length; k++) best = Math.max(best, c.pts[k].p); ctx.lineTo(X(prevR), Y(best)); ctx.lineTo(X(pt.r), Y(best)); prevR = pt.r; }
      });
      ctx.lineTo(X(prevR), Y(0)); ctx.closePath(); ctx.fillStyle = pal.phaseA(0.18); ctx.fill(); ctx.strokeStyle = pal.phase; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); c.pts.forEach(function (pt, i) { if (i === 0) ctx.moveTo(X(pt.r), Y(pt.p)); else ctx.lineTo(X(pt.r), Y(pt.p)); });
      ctx.strokeStyle = pal.muted; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
      c.pts.forEach(function (pt, i) { MK.dot(ctx, X(pt.r), Y(pt.p), i === cut - 1 ? 6 : 3.5, seq[i] ? pal.green : pal.red, i === cut - 1 ? pal.text : null); });
    }, { height: 260 });
    function upd() {
      var tpCount = seq.reduce(function (a, b) { return a + b; }, 0);
      if (gt < tpCount) { gt = tpCount; gIn.set(gt); }
      var c = curve();
      root.querySelector("#ap-list").innerHTML = seq.map(function (v, i) {
        var score = (0.97 - i * 0.07).toFixed(2);
        return '<button type="button" class="ap-item ' + (v ? "tp" : "fp") + (i === cut - 1 ? " cut" : "") + '" data-i="' + i + '">#' + (i + 1) + " " + (v ? "TP" : "FP") + "<small>score " + score + "</small></button>";
      }).join("");
      OG.$$(".ap-item", root).forEach(function (b) { b.addEventListener("click", function () { var i = +b.getAttribute("data-i"); seq[i] = seq[i] ? 0 : 1; upd(); }); });
      var at = c.pts[Math.min(cut, c.pts.length) - 1];
      root.querySelector("#ap-a").textContent = c.ap.toFixed(3);
      root.querySelector("#ap-r").textContent = (c.tp / gt).toFixed(2);
      root.querySelector("#ap-p").textContent = at.p.toFixed(2);
      root.querySelector("#ap-q").textContent = at.r.toFixed(2);
      var missed = gt - c.tp;
      root.querySelector("#ap-msg").textContent = (missed ? missed + " object" + (missed > 1 ? "s are" : " is") + " never detected, capping recall at " + (c.tp / gt).toFixed(2) + ". " : "Every object is eventually found. ") +
        "Keeping the top " + cut + " gives precision " + at.p.toFixed(2) + " and recall " + at.r.toFixed(2) + ".";
      api.redraw();
    }
    upd();
  }
})();
