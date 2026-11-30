/* ==========================================================================
   Phase 0 · Interactive demos (part A): Python & data handling
   ========================================================================== */
(function () {
  "use strict";

  /* Phase-local styles for these demos */
  var css = [
    ".seq{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:22px 8px 14px}",
    ".seq-cell{display:flex;flex-direction:column;align-items:center;gap:6px}",
    ".seq-cell .ix{font:600 11px/1 var(--font-mono);color:var(--muted)}",
    ".seq-cell .nx{font:600 11px/1 var(--font-mono);color:var(--faint)}",
    ".seq-cell .box{width:46px;height:50px;display:grid;place-items:center;border-radius:10px;font:700 20px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);color:var(--text-2);position:relative;transition:all .25s ease}",
    ".seq-cell.sel .box{background:rgba(var(--phase-rgb),.18);border-color:var(--phase);color:var(--text);box-shadow:0 0 16px rgba(var(--phase-rgb),.4);transform:translateY(-4px)}",
    ".seq-cell .ord{position:absolute;top:-9px;right:-7px;min-width:18px;height:18px;border-radius:9px;background:var(--phase);color:#111;font:700 10px/18px var(--font-mono);text-align:center;padding:0 4px}",
    ".slice-ctrls{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}",
    ".flow-row{display:flex;flex-wrap:wrap;gap:8px;min-height:44px;align-items:center}",
    ".flow-chip{padding:8px 12px;border-radius:9px;font:600 14px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);color:var(--text-2);transition:all .3s ease}",
    ".flow-chip.pass{border-color:var(--green);color:var(--text);box-shadow:0 0 12px color-mix(in srgb,var(--green) 40%,transparent)}",
    ".flow-chip.fail{opacity:.35;text-decoration:line-through}",
    ".flow-chip.active{transform:scale(1.12);border-color:var(--phase)}",
    ".flow-chip.out{border-color:var(--phase);background:rgba(var(--phase-rgb),.14);color:var(--text);animation:og-pop .4s cubic-bezier(.2,1.4,.4,1)}",
    ".flow-arrow{text-align:center;color:var(--muted);font:600 12px/1 var(--font-mono);margin:10px 0}",
    ".lanes{display:grid;gap:10px}",
    ".lane-title{display:flex;justify-content:space-between;font:600 13px/1 var(--font-sans);color:var(--text);margin:14px 0 8px}",
    ".lane-title b{font-family:var(--font-mono);color:var(--phase)}",
    ".lane{display:grid;grid-template-columns:110px 1fr;gap:10px;align-items:center;font:500 12.5px/1 var(--font-mono);color:var(--text-2)}",
    ".lane-track{position:relative;height:24px;border-radius:6px;background:var(--solid);border:1px solid var(--border);overflow:hidden}",
    ".lane-bar{position:absolute;top:3px;bottom:3px;border-radius:4px;background:rgba(var(--phase-rgb),.18);border:1px dashed rgba(var(--phase-rgb),.5)}",
    ".lane-fill{position:absolute;inset:0;width:0;background:var(--grad-phase);border-radius:3px}",
    ".lane-cursor{position:absolute;top:0;bottom:0;width:2px;background:var(--text);opacity:.6;left:0;pointer-events:none}",
    ".axis-stage{display:flex;flex-wrap:wrap;gap:28px;align-items:center;justify-content:center;padding:22px 10px;min-height:220px}",
    ".axis-legend{display:flex;gap:16px;justify-content:center;font:600 12px/1 var(--font-mono);color:var(--muted);margin-top:4px}",
    ".bc-table td,.bc-table th{padding:8px 12px;font-family:var(--font-mono);text-align:center}",
    ".df-table{font-size:13.5px}.df-table td,.df-table th{padding:8px 12px;font-family:var(--font-mono)}",
    ".df-table th:first-child,.df-table td:first-child{color:var(--faint)}",
    ".pd-ctrls{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px}",
    "@media (max-width:640px){.slice-ctrls{grid-template-columns:1fr}.lane{grid-template-columns:80px 1fr}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function codeBox(title, lang) {
    var w = document.createElement("div"); w.className = "code";
    w.innerHTML = '<div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span>' + title + '</span><span class="lang">' + lang + '</span></div><pre><code></code></pre>';
    return { el: w, set: function (src) { w.querySelector("code").innerHTML = OG.highlight(src, lang); } };
  }

  OG.onReady(function () {
    slicing();
    comprehension();
    asyncDemo();
    axisDemo();
    broadcastDemo();
    pandasDemo();
  });

  /* ======================================================================
     D1 · Slicing playground
     ====================================================================== */
  function slicing() {
    var root = document.getElementById("demo-slicing"); if (!root) return;
    var word = "FELLOWSHIP".split(""), n = word.length;
    var opts = function (min, max, omitLabel) {
      var s = '<option value="">' + omitLabel + "</option>";
      for (var i = min; i <= max; i++) s += '<option value="' + i + '">' + i + "</option>";
      return s;
    };
    root.innerHTML =
      '<p class="demo-desc">Pick <code>start</code>, <code>stop</code> and <code>step</code>, or use a preset. Highlighted boxes are selected, and the small badges show the order they come out in. Indices above count from the start; indices below count from the end.</p>' +
      '<div class="demo-stage"><div class="seq" id="sl-seq"></div></div>' +
      '<div class="demo-controls">' +
      '<div class="slice-ctrls">' +
      '<label class="ctrl"><span class="lbl">start</span><select id="sl-a">' + opts(-n, n, "(omit)") + "</select></label>" +
      '<label class="ctrl"><span class="lbl">stop</span><select id="sl-b">' + opts(-n, n, "(omit)") + "</select></label>" +
      '<label class="ctrl"><span class="lbl">step</span><select id="sl-c"><option value="">(omit)</option><option>-3</option><option>-2</option><option>-1</option><option>1</option><option>2</option><option>3</option></select></label>' +
      "</div>" +
      '<div><span class="lbl">Presets</span><div class="chips" id="sl-presets"></div></div>' +
      '<div class="out-line" id="sl-out"></div>' +
      '<div class="note-line" id="sl-note"></div>' +
      "</div>";
    var presets = [
      ["[2:7]", 2, 7, null, "Indices 2 to 6. Stop is excluded."],
      ["[:4]", null, 4, null, "The first 4 elements. Omitted start = beginning."],
      ["[-3:]", -3, null, null, "The last 3 elements. A negative start counts from the end."],
      ["[::2]", null, null, 2, "Every 2nd element, starting at 0."],
      ["[::-1]", null, null, -1, "Reversed! A negative step walks backwards."],
      ["[1:-1]", 1, -1, null, "Drop the first and last element: a very common idiom."],
      ["[7:2:-1]", 7, 2, -1, "Backwards from index 7 down to 3 (2 is excluded)."],
      ["[5:2]", 5, 2, null, "Empty! With a positive step, start must come before stop."]
    ];
    var pc = root.querySelector("#sl-presets");
    presets.forEach(function (p) {
      var b = OG.el("button", { class: "chip", type: "button" }, p[0]);
      b.addEventListener("click", function () {
        set("#sl-a", p[1]); set("#sl-b", p[2]); set("#sl-c", p[3]);
        render(p[4]); OG.$$(".chip", pc).forEach(function (x) { x.classList.toggle("is-on", x === b); });
      });
      pc.appendChild(b);
    });
    function set(sel, v) { root.querySelector(sel).value = v == null ? "" : String(v); }
    function val(sel) { var v = root.querySelector(sel).value; return v === "" ? null : parseInt(v, 10); }
    function sliceIdx(start, stop, step) {
      step = step == null ? 1 : step;
      var s, e, out = [], i;
      if (step > 0) {
        s = start == null ? 0 : (start < 0 ? Math.max(start + n, 0) : Math.min(start, n));
        e = stop == null ? n : (stop < 0 ? Math.max(stop + n, 0) : Math.min(stop, n));
        for (i = s; i < e; i += step) out.push(i);
      } else {
        s = start == null ? n - 1 : (start < 0 ? Math.max(start + n, -1) : Math.min(start, n - 1));
        e = stop == null ? -1 : (stop < 0 ? Math.max(stop + n, -1) : Math.min(stop, n - 1));
        for (i = s; i > e; i += step) out.push(i);
      }
      return out;
    }
    function render(note) {
      var a = val("#sl-a"), b = val("#sl-b"), c = val("#sl-c");
      var idx = sliceIdx(a, b, c);
      var seq = root.querySelector("#sl-seq"); seq.innerHTML = "";
      word.forEach(function (ch, i) {
        var k = idx.indexOf(i);
        var cell = OG.el("div", { class: "seq-cell" + (k >= 0 ? " sel" : "") },
          '<span class="ix">' + i + '</span><span class="box">' + ch + (k >= 0 ? '<span class="ord">' + (k + 1) + "</span>" : "") + '</span><span class="nx">' + (i - n) + "</span>");
        seq.appendChild(cell);
      });
      var expr = "[" + (a == null ? "" : a) + ":" + (b == null ? "" : b) + (c == null ? "" : ":" + c) + "]";
      var res = idx.map(function (i) { return word[i]; }).join("");
      root.querySelector("#sl-out").innerHTML = '<span class="p">&gt;&gt;&gt;</span> word' + OG.esc(expr) + '\n<span class="r">\'' + OG.esc(res) + "'</span>";
      root.querySelector("#sl-note").innerHTML = note || (idx.length ? "Selected indices: <b class=\"mono\">" + idx.join(", ") + "</b>, " + idx.length + " element" + (idx.length > 1 ? "s" : "") + "." : "Empty result: with this step direction, start never reaches stop. Python returns an empty sequence instead of throwing an error.");
    }
    ["#sl-a", "#sl-b", "#sl-c"].forEach(function (s) { root.querySelector(s).addEventListener("change", function () { render(); OG.$$(".chip", pc).forEach(function (x) { x.classList.remove("is-on"); }); }); });
    set("#sl-a", 2); set("#sl-b", 7); render(presets[0][4]); pc.firstChild.classList.add("is-on");
  }

  /* ======================================================================
     D2 · Comprehension builder
     ====================================================================== */
  function comprehension() {
    var root = document.getElementById("demo-comprehension"); if (!root) return;
    var SRC = {
      numbers: {
        label: "nums = [1..10]", items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], v: "x", it: "nums", jt: "IntStream.rangeClosed(1, 10).boxed()",
        maps: [
          ["x", function (x) { return x; }, "x -> x"],
          ["x * 2", function (x) { return x * 2; }, "x -> x * 2"],
          ["x ** 2", function (x) { return x * x; }, "x -> x * x"],
          ["x % 3", function (x) { return x % 3; }, "x -> x % 3"],
          ["-x", function (x) { return -x; }, "x -> -x"]
        ],
        filters: [
          ["(none)", null, null],
          ["x % 2 == 0", function (x) { return x % 2 === 0; }, "x -> x % 2 == 0"],
          ["x > 5", function (x) { return x > 5; }, "x -> x > 5"],
          ["x % 3 == 0", function (x) { return x % 3 === 0; }, "x -> x % 3 == 0"]
        ]
      },
      words: {
        label: "names = [6 names]", items: ["frodo", "sam", "gandalf", "aragorn", "legolas", "gimli"], v: "w", it: "names", jt: "names.stream()",
        maps: [
          ["w", function (w) { return w; }, "w -> w"],
          ["w.upper()", function (w) { return w.toUpperCase(); }, "String::toUpperCase"],
          ["len(w)", function (w) { return w.length; }, "String::length"],
          ["w[0]", function (w) { return w[0]; }, "w -> w.charAt(0)"],
          ["w.title()", function (w) { return w[0].toUpperCase() + w.slice(1); }, "w -> Character.toUpperCase(w.charAt(0)) + w.substring(1)"]
        ],
        filters: [
          ["(none)", null, null],
          ["len(w) > 4", function (w) { return w.length > 4; }, "w -> w.length() > 4"],
          ["'a' in w", function (w) { return w.indexOf("a") >= 0; }, "w -> w.contains(\"a\")"],
          ["w.startswith('g')", function (w) { return w[0] === "g"; }, "w -> w.startsWith(\"g\")"]
        ]
      }
    };
    var state = { src: "numbers", map: 2, filter: 1, kind: "list" };
    root.innerHTML =
      '<p class="demo-desc">Build a comprehension by choosing a source, a transformation (map) and a condition (filter). Press <b>Run</b> to watch each element flow through the filter and the map. The equivalent Java Stream pipeline is generated next to it.</p>' +
      '<div class="pd-ctrls">' +
      '<div><span class="lbl">Source</span><div class="chips" id="cp-src"></div></div>' +
      '<div><span class="lbl">Collect into</span><div class="chips" id="cp-kind"></div></div>' +
      "</div>" +
      '<div style="margin-top:14px"><span class="lbl">Map (expression)</span><div class="chips" id="cp-map"></div></div>' +
      '<div style="margin-top:14px"><span class="lbl">Filter (condition)</span><div class="chips" id="cp-filter"></div></div>' +
      '<div class="compare" id="cp-code" style="margin-top:18px"></div>' +
      '<div class="demo-stage" style="padding:18px">' +
      '<span class="lbl">Input</span><div class="flow-row" id="cp-in"></div>' +
      '<div class="flow-arrow">↓ filter → map ↓</div>' +
      '<span class="lbl">Output</span><div class="flow-row" id="cp-out"></div>' +
      "</div>" +
      '<div class="btn-row" style="margin-top:14px"><button class="btn primary" id="cp-run" type="button">▶ Run</button><button class="btn" id="cp-instant" type="button">Show result instantly</button></div>';

    var py = codeBox("comprehension.py", "python"), jv = codeBox("Streams.java", "java");
    root.querySelector("#cp-code").appendChild(py.el); root.querySelector("#cp-code").appendChild(jv.el);

    function chipGroup(id, list, key, onPick) {
      var holder = root.querySelector(id); holder.innerHTML = "";
      list.forEach(function (item, i) {
        var b = OG.el("button", { class: "chip" + (state[key] === (item.value != null ? item.value : i) ? " is-on" : ""), type: "button" }, OG.esc(item.label));
        b.addEventListener("click", function () { state[key] = item.value != null ? item.value : i; onPick && onPick(); build(); });
        holder.appendChild(b);
      });
    }
    function build() {
      var S = SRC[state.src];
      chipGroup("#cp-src", [{ label: "numbers", value: "numbers" }, { label: "words", value: "words" }], "src", function () { state.map = 1; state.filter = 1; });
      chipGroup("#cp-kind", [{ label: "list [ ]", value: "list" }, { label: "set { }", value: "set" }, { label: "dict {k: v}", value: "dict" }], "kind");
      chipGroup("#cp-map", S.maps.map(function (m) { return { label: m[0] }; }), "map");
      chipGroup("#cp-filter", S.filters.map(function (f) { return { label: f[0] }; }), "filter");
      var m = S.maps[state.map], f = S.filters[state.filter];
      var forPart = " for " + S.v + " in " + S.it + (f[1] ? " if " + f[0] : "");
      var pyExpr = state.kind === "list" ? "[" + m[0] + forPart + "]" : state.kind === "set" ? "{" + m[0] + forPart + "}" : "{" + S.v + ": " + m[0] + forPart + "}";
      py.set("result = " + pyExpr);
      var j = "var result = " + S.jt;
      if (f[1]) j += "\n    .filter(" + f[2] + ")";
      if (state.kind === "dict") j += "\n    .collect(Collectors.toMap(\n        " + S.v + " -> " + S.v + ",\n        " + m[2] + "));";
      else {
        if (m[0] !== S.v) j += "\n    .map(" + m[2] + ")";
        j += state.kind === "set" ? "\n    .collect(Collectors.toSet());" : "\n    .toList();";
      }
      jv.set(j);
      var inRow = root.querySelector("#cp-in"); inRow.innerHTML = "";
      S.items.forEach(function (x) { inRow.appendChild(OG.el("span", { class: "flow-chip" }, OG.esc(fmtVal(x)))); });
      root.querySelector("#cp-out").innerHTML = '<span class="muted small">Press Run ▶</span>';
    }
    function fmtVal(v) { return typeof v === "string" ? "'" + v + "'" : String(v); }
    function results() {
      var S = SRC[state.src], m = S.maps[state.map], f = S.filters[state.filter];
      return S.items.map(function (x) { var pass = !f[1] || f[1](x); return { x: x, pass: pass, y: pass ? m[1](x) : null }; });
    }
    var timer = null;
    function finalOut(rs) {
      var out = root.querySelector("#cp-out"); out.innerHTML = "";
      var seen = {}, vals = [];
      rs.forEach(function (r) {
        if (!r.pass) return;
        if (state.kind === "set") { if (seen[r.y]) return; seen[r.y] = 1; vals.push(fmtVal(r.y)); }
        else if (state.kind === "dict") vals.push(fmtVal(r.x) + ": " + fmtVal(r.y));
        else vals.push(fmtVal(r.y));
      });
      return { out: out, vals: vals };
    }
    function run(instant) {
      clearInterval(timer);
      var rs = results(), chips = OG.$$(".flow-chip", root.querySelector("#cp-in"));
      chips.forEach(function (c) { c.classList.remove("pass", "fail", "active"); });
      var o = finalOut(rs);
      if (instant) {
        rs.forEach(function (r, i) { chips[i].classList.add(r.pass ? "pass" : "fail"); });
        o.vals.forEach(function (v) { o.out.appendChild(OG.el("span", { class: "flow-chip out" }, OG.esc(v))); });
        if (!o.vals.length) o.out.innerHTML = '<span class="muted small">(empty)</span>';
        return;
      }
      var i = 0, seen = {};
      timer = setInterval(function () {
        chips.forEach(function (c) { c.classList.remove("active"); });
        if (i >= rs.length) { clearInterval(timer); if (!o.out.children.length) o.out.innerHTML = '<span class="muted small">(empty)</span>'; return; }
        var r = rs[i], c = chips[i];
        c.classList.add("active", r.pass ? "pass" : "fail");
        if (r.pass) {
          var label = state.kind === "dict" ? fmtVal(r.x) + ": " + fmtVal(r.y) : fmtVal(r.y);
          if (!(state.kind === "set" && seen[r.y])) { seen[r.y] = 1; o.out.appendChild(OG.el("span", { class: "flow-chip out" }, OG.esc(label))); }
        }
        i++;
      }, 380);
    }
    root.querySelector("#cp-run").addEventListener("click", function () { run(false); });
    root.querySelector("#cp-instant").addEventListener("click", function () { run(true); });
    build();
  }

  /* ======================================================================
     D3 · Sync vs async timeline
     ====================================================================== */
  function asyncDemo() {
    var root = document.getElementById("demo-async"); if (!root) return;
    var durs = [2.0, 3.5, 1.5, 2.5];
    root.innerHTML =
      '<p class="demo-desc">Four LLM calls with different latencies. Adjust each duration, then press <b>Play</b> to watch sequential <code>await</code>s against <code>asyncio.gather</code>. Both use a single thread; the difference is whether the waits overlap.</p>' +
      '<div class="demo-split">' +
      '<div class="demo-stage" style="padding:6px 16px 16px" id="as-stage"></div>' +
      '<div class="demo-controls" id="as-ctrls"></div>' +
      "</div>" +
      '<div class="readout"><div><span>Sequential</span><b id="as-seq">0s</b></div><div><span>Concurrent</span><b id="as-con" class="hl">0s</b></div><div><span>Speed-up</span><b id="as-sp">×1</b></div></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn primary" id="as-play" type="button">▶ Play</button><button class="btn" id="as-rand" type="button">🎲 Random latencies</button></div>';
    var ctr = root.querySelector("#as-ctrls");
    durs.forEach(function (d, i) {
      var c = OG.el("label", { class: "ctrl" }, '<div class="ctrl-row"><span>call_llm("q' + (i + 1) + '")</span><output>' + d.toFixed(1) + 's</output></div><input type="range" min="0.5" max="5" step="0.1" value="' + d + '">');
      c.querySelector("input").addEventListener("input", function (e) { durs[i] = parseFloat(e.target.value); c.querySelector("output").textContent = durs[i].toFixed(1) + "s"; layout(); });
      ctr.appendChild(c);
    });
    var stage = root.querySelector("#as-stage"), bars = { seq: [], con: [] }, cursors = [];
    function layout() {
      var total = durs.reduce(function (a, b) { return a + b; }, 0), mx = Math.max.apply(null, durs);
      stage.innerHTML = "";
      bars = { seq: [], con: [] }; cursors = [];
      [["seq", "Sequential: for q in qs: await call_llm(q)", total], ["con", "Concurrent: await asyncio.gather(*calls)", mx]].forEach(function (mode) {
        stage.appendChild(OG.el("div", { class: "lane-title" }, "<span>" + mode[1] + "</span><b>" + mode[2].toFixed(1) + "s</b>"));
        var lanes = OG.el("div", { class: "lanes" });
        var start = 0;
        durs.forEach(function (d, i) {
          var s = mode[0] === "seq" ? start : 0;
          var lane = OG.el("div", { class: "lane" }, "<span>q" + (i + 1) + " · " + d.toFixed(1) + "s</span>");
          var track = OG.el("div", { class: "lane-track" });
          var bar = OG.el("div", { class: "lane-bar", style: "left:" + (s / total * 100) + "%;width:" + (d / total * 100) + "%" }, '<div class="lane-fill"></div>');
          var cur = OG.el("div", { class: "lane-cursor" });
          track.appendChild(bar); track.appendChild(cur); lane.appendChild(track); lanes.appendChild(lane);
          bars[mode[0]].push({ s: s, d: d, fill: bar.firstChild }); cursors.push(cur);
          start += d;
        });
        stage.appendChild(lanes);
      });
      root.querySelector("#as-seq").textContent = total.toFixed(1) + "s";
      root.querySelector("#as-con").textContent = mx.toFixed(1) + "s";
      root.querySelector("#as-sp").textContent = "×" + (total / mx).toFixed(1);
      return total;
    }
    var raf;
    function play() {
      cancelAnimationFrame(raf);
      var total = layout(), t0 = performance.now(), realMs = 4200;
      (function tick(now) {
        var t = Math.min(1, (now - t0) / realMs) * total;
        ["seq", "con"].forEach(function (k) {
          bars[k].forEach(function (b) { b.fill.style.width = (OG.clamp((t - b.s) / b.d, 0, 1) * 100) + "%"; });
        });
        cursors.forEach(function (c) { c.style.left = (t / total * 100) + "%"; });
        if (t < total) raf = requestAnimationFrame(tick);
      })(t0);
    }
    root.querySelector("#as-play").addEventListener("click", play);
    root.querySelector("#as-rand").addEventListener("click", function () {
      OG.$$("input", ctr).forEach(function (inp, i) { durs[i] = Math.round((0.5 + Math.random() * 4.5) * 10) / 10; inp.value = durs[i]; inp.dispatchEvent(new Event("input")); });
      play();
    });
    layout();
  }

  /* ======================================================================
     D4 · Shape & axis explorer
     ====================================================================== */
  function axisDemo() {
    var root = document.getElementById("demo-axis"); if (!root) return;
    var A = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]];
    var ops = [
      { k: "a", label: "a" },
      { k: "s0", label: "a.sum(axis=0)" },
      { k: "s1", label: "a.sum(axis=1)" },
      { k: "s", label: "a.sum()" },
      { k: "m0", label: "a.mean(axis=0)" },
      { k: "x1", label: "a.max(axis=1)" },
      { k: "T", label: "a.T" },
      { k: "r26", label: "a.reshape(2, 6)" },
      { k: "r62", label: "a.reshape(6, 2)" },
      { k: "r12", label: "a.reshape(-1)" }
    ];
    root.innerHTML =
      '<p class="demo-desc">A <code>(3, 4)</code> array. Choose an operation and watch which elements combine and which axis disappears. Rows are colored for axis 1 and columns for axis 0.</p>' +
      '<div><div class="chips" id="ax-ops"></div></div>' +
      '<div class="demo-stage" style="margin-top:14px"><div class="axis-stage" id="ax-stage"></div><div class="axis-legend" id="ax-legend"></div></div>' +
      '<div class="out-line" id="ax-out" style="margin-top:14px"></div>' +
      '<div class="note-line" id="ax-note"></div>';
    var colors = ["var(--gold)", "var(--violet)", "var(--cyan)", "var(--pink)"];
    function matHTML(M, cls, styleFn) {
      var cols = M[0].length, s = '<div class="mat-br"><div class="mat" style="--cols:' + cols + '">';
      M.forEach(function (row, i) { row.forEach(function (v, j) { var stl = styleFn ? styleFn(i, j) : ""; s += '<span class="' + (cls || "") + '" style="' + stl + '">' + fmtN(v) + "</span>"; }); });
      return s + "</div></div>";
    }
    function fmtN(v) { return Number.isInteger(v) ? v : v.toFixed(1); }
    function tint(c) { return "background:color-mix(in srgb," + c + " 22%,var(--solid));border-color:" + c + ";"; }
    function block(html, cap) { return '<div style="text-align:center">' + html + '<span class="mat-cap">' + cap + "</span></div>"; }
    function arrow(t) { return '<span class="mat-op">' + t + "</span>"; }
    function show(k) {
      var stage = root.querySelector("#ax-stage"), out = "", res = "", note = "", legend = "";
      var colSum = [0, 1, 2, 3].map(function (j) { return A[0][j] + A[1][j] + A[2][j]; });
      var rowSum = A.map(function (r) { return r.reduce(function (a, b) { return a + b; }); });
      var flat = [].concat.apply([], A);
      if (k === "a") {
        out = block(matHTML(A), "shape (3, 4)"); res = "array([[ 1,  2,  3,  4],\n       [ 5,  6,  7,  8],\n       [ 9, 10, 11, 12]])";
        note = "Axis 0 runs <b>down</b> the rows (length 3). Axis 1 runs <b>across</b> the columns (length 4). Shape lists the axes in order: <code>(3, 4)</code>.";
        legend = "<span>axis 0 ↓ (3 rows)</span><span>axis 1 → (4 cols)</span>";
      } else if (k === "s0" || k === "m0") {
        var r0 = k === "s0" ? colSum : colSum.map(function (v) { return v / 3; });
        out = block(matHTML(A, "", function (i, j) { return tint(colors[j]); }), "(3, 4)") + arrow("↓ collapse axis 0 ↓") +
          block('<div class="mat-br"><div class="mat" style="--cols:4">' + r0.map(function (v, j) { return '<span class="new" style="' + tint(colors[j]) + '">' + fmtN(v) + "</span>"; }).join("") + "</div></div>", "shape (4,)");
        res = "array([" + r0.map(fmtN).join(", ") + "])";
        note = "Moving <b>along axis 0</b> (down each column) and " + (k === "s0" ? "summing" : "averaging") + ". The 3 rows collapse into one value <em>per column</em>, so <code>(3, 4)</code> becomes <code>(4,)</code>. This is how you get per-feature statistics from a dataset.";
      } else if (k === "s1" || k === "x1") {
        var r1 = k === "s1" ? rowSum : A.map(function (r) { return Math.max.apply(null, r); });
        out = block(matHTML(A, "", function (i) { return tint(colors[i]); }), "(3, 4)") + arrow("→ collapse axis 1 →") +
          block('<div class="mat-br"><div class="mat" style="--cols:1">' + r1.map(function (v, i) { return '<span class="new" style="' + tint(colors[i]) + '">' + fmtN(v) + "</span>"; }).join("") + "</div></div>", "shape (3,)");
        res = "array([" + r1.map(fmtN).join(", ") + "])";
        note = "Moving <b>along axis 1</b> (across each row) and taking the " + (k === "s1" ? "sum" : "max") + ". The 4 columns collapse into one value <em>per row</em>, so <code>(3, 4)</code> becomes <code>(3,)</code>. For example: one total score per sample.";
      } else if (k === "s") {
        out = block(matHTML(A, "on"), "(3, 4)") + arrow("→ all axes →") + block('<div class="mat-br"><div class="mat" style="--cols:1"><span class="on new">78</span></div></div>', "shape ()");
        res = "78"; note = "With no axis, every axis collapses and you get a single scalar with shape <code>()</code>. A loss function does exactly this: it averages errors over everything into one number.";
      } else if (k === "T") {
        var T = [0, 1, 2, 3].map(function (j) { return A.map(function (r) { return r[j]; }); });
        out = block(matHTML(A, "", function (i) { return tint(colors[i]); }), "(3, 4)") + arrow("ᵀ") + block(matHTML(T, "new", function (i, j) { return tint(colors[j]); }), "shape (4, 3)");
        res = "array([[ 1,  5,  9],\n       [ 2,  6, 10],\n       [ 3,  7, 11],\n       [ 4,  8, 12]])";
        note = "The transpose swaps the axes: rows become columns. You'll see <code>Kᵀ</code> in the attention formula in Phase 5.";
      } else {
        var shape = k === "r26" ? [2, 6] : k === "r62" ? [6, 2] : [1, 12];
        var R = []; for (var i = 0; i < shape[0]; i++) R.push(flat.slice(i * shape[1], (i + 1) * shape[1]));
        out = block(matHTML(A, "", function (i, j) { return tint(colors[(i * 4 + j) % 4]); }), "(3, 4)") + arrow("⇢") +
          block(matHTML(R, "new", function (i, j) { return tint(colors[(i * shape[1] + j) % 4]); }), k === "r12" ? "shape (12,)" : "shape (" + shape.join(", ") + ")");
        res = k === "r12" ? "array([ 1,  2,  3, ..., 11, 12])" : "same 12 values, new shape (" + shape.join(", ") + ")";
        note = "Reshape reads values in row-major order (row by row) and refills a new shape. The number of elements must stay the same: 3×4 = 2×6 = 6×2 = 12. <code>-1</code> means \"work this dimension out for me\". No data is copied; only the <em>view</em> changes.";
      }
      stage.innerHTML = out;
      root.querySelector("#ax-legend").innerHTML = legend;
      root.querySelector("#ax-out").innerHTML = '<span class="p">&gt;&gt;&gt;</span> ' + OG.esc(ops.filter(function (o) { return o.k === k; })[0].label) + "\n" + OG.esc(res);
      root.querySelector("#ax-note").innerHTML = note;
      OG.$$(".chip", root.querySelector("#ax-ops")).forEach(function (c) { c.classList.toggle("is-on", c.dataset.k === k); });
    }
    var holder = root.querySelector("#ax-ops");
    ops.forEach(function (o) { var b = OG.el("button", { class: "chip", type: "button" }, OG.esc(o.label)); b.dataset.k = o.k; b.addEventListener("click", function () { show(o.k); }); holder.appendChild(b); });
    show("s0");
  }

  /* ======================================================================
     D5 · Broadcasting visualizer
     ====================================================================== */
  function broadcastDemo() {
    var root = document.getElementById("demo-broadcast"); if (!root) return;
    var SH = ["(3, 4)", "(3, 1)", "(1, 4)", "(4,)", "(3,)", "()"];
    function parse(s) { var m = s.match(/\d+/g); return m ? m.map(Number) : []; }
    var opt = SH.map(function (s) { return "<option>" + s + "</option>"; }).join("");
    root.innerHTML =
      '<p class="demo-desc">Choose the shapes of <code>A</code> and <code>B</code>. Solid cells are real data. Dashed cells are <em>virtual copies</em> that NumPy stretches into place without using extra memory.</p>' +
      '<div class="pd-ctrls"><label class="ctrl"><span class="lbl">A.shape</span><select id="bc-a">' + opt + '</select></label><label class="ctrl"><span class="lbl">B.shape</span><select id="bc-b">' + opt + "</select></label></div>" +
      '<div style="margin-top:12px"><span class="lbl">Classic examples</span><div class="chips" id="bc-pre"></div></div>' +
      '<div class="demo-stage" style="margin-top:14px"><div class="mat-row" id="bc-stage"></div></div>' +
      '<div class="table-wrap" style="margin-top:14px"><table class="bc-table" id="bc-rules"></table></div>' +
      '<div class="note-line" id="bc-note"></div>';
    var pres = [["(3, 4)", "(4,)", "Add a bias per column"], ["(3, 4)", "(3, 1)", "Per-row offset"], ["(3, 1)", "(1, 4)", "Outer sum"], ["(3, 4)", "()", "Scalar"], ["(3, 4)", "(3,)", "Mismatch!"]];
    var pc = root.querySelector("#bc-pre");
    pres.forEach(function (p) {
      var b = OG.el("button", { class: "chip", type: "button" }, p[0] + " + " + p[1] + " · " + p[2]);
      b.addEventListener("click", function () { root.querySelector("#bc-a").value = p[0]; root.querySelector("#bc-b").value = p[1]; render(); });
      pc.appendChild(b);
    });
    root.querySelector("#bc-a").value = "(3, 4)"; root.querySelector("#bc-b").value = "(4,)";
    function to2d(sh) { return sh.length === 0 ? [1, 1] : sh.length === 1 ? [1, sh[0]] : sh; }
    function grid(real, target, valFn, label, isResult) {
      var R = target[0], C = target[1], s = '<div style="text-align:center"><div class="mat-br"><div class="mat" style="--cols:' + C + '">';
      for (var i = 0; i < R; i++) for (var j = 0; j < C; j++) {
        var isReal = i < real[0] && j < real[1];
        s += '<span class="' + (isResult ? "on new" : isReal ? "" : "ghost") + '">' + valFn(i % real[0], j % real[1]) + "</span>";
      }
      return s + '</div></div><span class="mat-cap">' + label + "</span></div>";
    }
    function render() {
      var sa = root.querySelector("#bc-a").value, sb = root.querySelector("#bc-b").value;
      var a = parse(sa), b = parse(sb);
      var nd = Math.max(a.length, b.length), rows = "", ok = true, out = [];
      rows += "<thead><tr><th>Dimension (from right)</th><th>A</th><th>B</th><th>Rule</th><th>Result</th></tr></thead><tbody>";
      for (var k = 1; k <= Math.max(nd, 1); k++) {
        var da = a[a.length - k], db = b[b.length - k];
        var dA = da == null ? "–" : da, dB = db == null ? "–" : db, rule, r;
        if (da == null && db == null) break;
        if (da == null || db == null) { rule = "missing → treat as 1"; r = da == null ? db : da; }
        else if (da === db) { rule = "equal ✓"; r = da; }
        else if (da === 1 || db === 1) { rule = "one is 1 → stretch ✓"; r = Math.max(da, db); }
        else { rule = '<span class="bad">' + da + " ≠ " + db + " and neither is 1 ✗</span>"; r = "✗"; ok = false; }
        out.unshift(r);
        rows += "<tr><td>" + (k === 1 ? "last" : k === 2 ? "2nd to last" : k + "th to last") + "</td><td>" + dA + "</td><td>" + dB + "</td><td>" + rule + "</td><td>" + r + "</td></tr>";
      }
      if (!nd) rows += "<tr><td colspan='5'>Both are scalars: result is a scalar ()</td></tr>";
      root.querySelector("#bc-rules").innerHTML = rows + "</tbody>";
      var stage = root.querySelector("#bc-stage"), note = root.querySelector("#bc-note");
      var A2 = to2d(a), B2 = to2d(b);
      var av = function (i, j) { return (i * A2[1] + j + 1) * 10; }, bv = function (i, j) { return i * B2[1] + j + 1; };
      if (!ok) {
        stage.innerHTML = grid(A2, A2, av, "A " + sa) + '<span class="mat-op">+</span>' + grid(B2, B2, bv, "B " + sb) + '<span class="mat-op bad">⚠</span>';
        note.innerHTML = '<span class="bad"><b>ValueError:</b> operands could not be broadcast together with shapes ' + sa + " " + sb + "</span>. Fix: reshape B so that its size-3 axis lines up with A's rows, e.g. <code>B.reshape(3, 1)</code> or <code>B[:, None]</code>.";
        return;
      }
      var T = to2d(out.length ? out : []);
      stage.innerHTML = grid(A2, T, av, "A " + sa + (A2[0] < T[0] || A2[1] < T[1] ? " → stretched" : "")) +
        '<span class="mat-op">+</span>' + grid(B2, T, bv, "B " + sb + (B2[0] < T[0] || B2[1] < T[1] ? " → stretched" : "")) +
        '<span class="mat-op">=</span>' + grid(T, T, function (i, j) { return av(i % A2[0], j % A2[1]) + bv(i % B2[0], j % B2[1]); }, "result (" + out.join(", ") + (out.length === 1 ? "," : "") + ")", true);
      note.innerHTML = "Compatible ✓ Result shape: <code>(" + out.join(", ") + (out.length === 1 ? "," : "") + ")</code>. Every dashed cell reuses an existing value, so broadcasting costs no extra memory, which is why it's so fast.";
    }
    root.querySelector("#bc-a").addEventListener("change", render);
    root.querySelector("#bc-b").addEventListener("change", render);
    render();
  }

  /* ======================================================================
     D6 · Pandas ⇄ SQL translator
     ====================================================================== */
  function pandasDemo() {
    var root = document.getElementById("demo-pandas"); if (!root) return;
    var DATA = [
      ["Frodo", "Hobbit", 50, 107], ["Sam", "Hobbit", 38, 110], ["Merry", "Hobbit", 36, 112], ["Pippin", "Hobbit", 28, 109],
      ["Gandalf", "Maia", 2019, 168], ["Aragorn", "Human", 87, 198], ["Boromir", "Human", 41, 193],
      ["Legolas", "Elf", 2931, 183], ["Gimli", "Dwarf", 139, 137], ["Galadriel", "Elf", 8372, 199]
    ];
    var COLS = ["name", "race", "age", "height_cm"];
    var S = { race: "", minH: 100, group: false, agg: "mean_height", sort: "", limit: 0, cols: { name: 1, race: 1, age: 1, height_cm: 1 } };
    root.innerHTML =
      '<p class="demo-desc">A DataFrame <code>df</code> of the Fellowship (and friends). Combine filters, grouping, sorting and limits. The result table, the Pandas code and the equivalent SQL all update live.</p>' +
      '<div class="pd-ctrls">' +
      '<label class="ctrl"><span class="lbl">WHERE race =</span><select id="pd-race"><option value="">(any)</option><option>Hobbit</option><option>Human</option><option>Elf</option><option>Dwarf</option><option>Maia</option></select></label>' +
      '<label class="ctrl"><div class="ctrl-row"><span class="lbl" style="margin:0">WHERE height_cm &gt;</span><output id="pd-hv">100</output></div><input type="range" id="pd-h" min="100" max="200" step="5" value="100"></label>' +
      '<label class="ctrl"><span class="lbl">ORDER BY</span><select id="pd-sort"></select></label>' +
      '<label class="ctrl"><div class="ctrl-row"><span class="lbl" style="margin:0">LIMIT</span><output id="pd-lv">all</output></div><input type="range" id="pd-l" min="0" max="10" step="1" value="0"></label>' +
      "</div>" +
      '<div class="pd-ctrls" style="margin-top:14px">' +
      '<div><span class="lbl">SELECT columns</span><div class="chips" id="pd-cols"></div></div>' +
      '<div><span class="lbl">GROUP BY race</span><div class="chips" id="pd-group"></div></div>' +
      "</div>" +
      '<div class="table-wrap" style="margin-top:16px"><table class="df-table" id="pd-table"></table></div>' +
      '<div class="compare" id="pd-code"></div>';
    var pyB = codeBox("pandas", "python"), sqlB = codeBox("SQL", "sql");
    root.querySelector("#pd-code").appendChild(pyB.el); root.querySelector("#pd-code").appendChild(sqlB.el);
    var AGGS = { mean_height: ["avg_height", "height_cm", "mean", "AVG(height_cm)"], count: ["n", "name", "count", "COUNT(*)"], max_age: ["max_age", "age", "max", "MAX(age)"] };

    function sortOptions() {
      var sel = root.querySelector("#pd-sort"), prev = S.sort;
      var opts = S.group ? [["", "(none)"], ["agg_desc", AGGS[S.agg][0] + " DESC"], ["race_asc", "race ASC"]]
        : [["", "(none)"], ["age_desc", "age DESC"], ["age_asc", "age ASC"], ["height_desc", "height_cm DESC"], ["name_asc", "name ASC"]];
      sel.innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; }).join("");
      S.sort = opts.some(function (o) { return o[0] === prev; }) ? prev : "";
      sel.value = S.sort;
    }
    function chips() {
      var cc = root.querySelector("#pd-cols"); cc.innerHTML = "";
      COLS.forEach(function (c) {
        var b = OG.el("button", { class: "chip" + (S.cols[c] ? " is-on" : ""), type: "button" }, c);
        if (S.group) b.disabled = true, b.style.opacity = .4;
        b.addEventListener("click", function () { S.cols[c] = S.cols[c] ? 0 : 1; if (!COLS.some(function (k) { return S.cols[k]; })) S.cols[c] = 1; update(); });
        cc.appendChild(b);
      });
      var gc = root.querySelector("#pd-group"); gc.innerHTML = "";
      [["off", "off"], ["mean_height", "mean height"], ["count", "count"], ["max_age", "max age"]].forEach(function (g) {
        var on = g[0] === "off" ? !S.group : S.group && S.agg === g[0];
        var b = OG.el("button", { class: "chip" + (on ? " is-on" : ""), type: "button" }, g[1]);
        b.addEventListener("click", function () { if (g[0] === "off") S.group = false; else { S.group = true; S.agg = g[0]; } sortOptions(); update(); });
        gc.appendChild(b);
      });
    }
    function update() {
      chips();
      var rows = DATA.map(function (r, i) { return { idx: i, name: r[0], race: r[1], age: r[2], height_cm: r[3] }; });
      rows = rows.filter(function (r) { return (!S.race || r.race === S.race) && r.height_cm > S.minH; });
      var headers, out;
      var A = AGGS[S.agg];
      if (S.group) {
        var g = {};
        rows.forEach(function (r) { (g[r.race] = g[r.race] || []).push(r); });
        out = Object.keys(g).sort().map(function (k) {
          var list = g[k], v;
          if (S.agg === "mean_height") v = list.reduce(function (a, r) { return a + r.height_cm; }, 0) / list.length;
          else if (S.agg === "count") v = list.length;
          else v = Math.max.apply(null, list.map(function (r) { return r.age; }));
          var o = { race: k }; o[A[0]] = v; return o;
        });
        headers = ["race", A[0]];
        if (S.sort === "agg_desc") out.sort(function (a, b) { return b[A[0]] - a[A[0]]; });
        if (S.sort === "race_asc") out.sort(function (a, b) { return a.race < b.race ? -1 : 1; });
      } else {
        out = rows;
        var cmp = {
          age_desc: function (a, b) { return b.age - a.age; }, age_asc: function (a, b) { return a.age - b.age; },
          height_desc: function (a, b) { return b.height_cm - a.height_cm; }, name_asc: function (a, b) { return a.name < b.name ? -1 : 1; }
        }[S.sort];
        if (cmp) out = out.slice().sort(cmp);
        headers = COLS.filter(function (c) { return S.cols[c]; });
      }
      if (S.limit) out = out.slice(0, S.limit);
      var t = "<thead><tr><th></th>" + headers.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>";
      if (!out.length) t += '<tr><td colspan="' + (headers.length + 1) + '" class="muted">Empty DataFrame: no rows match</td></tr>';
      out.forEach(function (r, i) {
        t += "<tr><td>" + (S.group ? i : r.idx) + "</td>" + headers.map(function (h) { var v = r[h]; return "<td>" + (typeof v === "number" && !Number.isInteger(v) ? v.toFixed(1) : OG.esc(v)) + "</td>"; }).join("") + "</tr>";
      });
      root.querySelector("#pd-table").innerHTML = t + "</tbody>";

      // ---- Pandas code
      var conds = [], sqlW = [];
      if (S.race) { conds.push('(df["race"] == "' + S.race + '")'); sqlW.push("race = '" + S.race + "'"); }
      if (S.minH > 100) { conds.push('(df["height_cm"] > ' + S.minH + ")"); sqlW.push("height_cm > " + S.minH); }
      var lines = [];
      lines.push(conds.length ? "df[" + conds.join(" & ") + "]" : "df");
      if (S.group) lines.push('.groupby("race", as_index=False)\n    .agg(' + A[0] + '=("' + A[1] + '", "' + A[2] + '"))');
      else if (headers.length < 4) lines.push("[" + JSON.stringify(headers).replace(/,/g, ", ") + "]");
      var sortMap = { age_desc: ['"age"', false], age_asc: ['"age"', true], height_desc: ['"height_cm"', false], name_asc: ['"name"', true], agg_desc: ['"' + A[0] + '"', false], race_asc: ['"race"', true] };
      if (S.sort) { var sm = sortMap[S.sort]; lines.push(".sort_values(" + sm[0] + (sm[1] ? "" : ", ascending=False") + ")"); }
      if (S.limit) lines.push(".head(" + S.limit + ")");
      var py = lines.length === 1 ? "result = " + lines[0] : "result = (\n    " + lines[0] + lines.slice(1).map(function (l) { return l.charAt(0) === "[" ? l : "\n    " + l; }).join("") + "\n)";
      pyB.set(py);

      // ---- SQL code
      var sel = S.group ? "race, " + A[3] + " AS " + A[0] : (headers.length === 4 ? "*" : headers.join(", "));
      var sql = "SELECT " + sel + "\nFROM df";
      if (sqlW.length) sql += "\nWHERE " + sqlW.join("\n  AND ");
      if (S.group) sql += "\nGROUP BY race";
      var sqlSort = { age_desc: "age DESC", age_asc: "age ASC", height_desc: "height_cm DESC", name_asc: "name ASC", agg_desc: A[0] + " DESC", race_asc: "race ASC" };
      if (S.sort) sql += "\nORDER BY " + sqlSort[S.sort];
      if (S.limit) sql += "\nLIMIT " + S.limit;
      sqlB.set(sql + ";");
    }
    root.querySelector("#pd-race").addEventListener("change", function (e) { S.race = e.target.value; update(); });
    root.querySelector("#pd-h").addEventListener("input", function (e) { S.minH = +e.target.value; root.querySelector("#pd-hv").textContent = S.minH; update(); });
    root.querySelector("#pd-l").addEventListener("input", function (e) { S.limit = +e.target.value; root.querySelector("#pd-lv").textContent = S.limit || "all"; update(); });
    root.querySelector("#pd-sort").addEventListener("change", function (e) { S.sort = e.target.value; update(); });
    sortOptions(); update();
  }
})();
