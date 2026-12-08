/* ==========================================================================
   The One Guide · reader.js
   The editorial reading layer, loaded by core.js on every page with
   main.content:
     1. Reading settings: text size, line length, typeface, line spacing
     2. Focus mode (F): no sidebar, auto-hiding header, optional paragraph spotlight
     3. Margin notes: short tips, analogies and Java notes move into the
        right margin on wide screens
     4. Glossary links: the first mention of each glossary term on a phase
        page links to its definition and shows a preview card on hover/tap
   ========================================================================== */
(function () {
  "use strict";
  if (!window.OG) return;
  var OG = window.OG, root = document.documentElement, $ = OG.$, $$ = OG.$$, el = OG.el, esc = OG.esc;
  var ROOT = OG.ROOT(), PHASE = OG.PHASE();
  var base = ROOT === "." ? "" : ROOT + "/";
  var main = $("main.content");
  if (!main) return;
  var K = OG.keys.reading;
  var prefs = OG.store.get(K, null) || {};

  function save() { OG.store.set(K, prefs); OG.applyReading(prefs); syncPanel(); syncFocus(); }

  /* ------------------------------------------------------------------
     1. Reading settings panel
     ------------------------------------------------------------------ */
  var OPTIONS = [
    { key: "theme", label: "Theme", def: "dark", items: [["dark", "Dark"], ["light", "Light"]] },
    { key: "fs", label: "Text size", def: "m", items: [["s", "A", "Smaller"], ["m", "A", "Default"], ["l", "A", "Larger"], ["xl", "A", "Largest"]] },
    { key: "measure", label: "Line length", def: "normal", items: [["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]] },
    { key: "face", label: "Typeface", def: "sans", items: [["sans", "Sans"], ["serif", "Serif"]] },
    { key: "leading", label: "Line spacing", def: "normal", items: [["tight", "Tight"], ["normal", "Normal"], ["loose", "Loose"]] }
  ];

  var panel = el("div", { class: "og-read", role: "dialog", "aria-label": "Reading settings", hidden: "" });
  var html = '<div class="og-read-head"><b>Reading</b><button type="button" class="og-read-x" aria-label="Close">✕</button></div>';
  OPTIONS.forEach(function (o) {
    html += '<div class="og-read-row"><span>' + o.label + '</span><div class="og-seg" data-key="' + o.key + '">';
    o.items.forEach(function (it, i) {
      html += '<button type="button" data-val="' + it[0] + '"' + (o.key === "fs" ? ' class="fs-' + it[0] + '" title="' + it[2] + '" aria-label="' + it[2] + ' text"' : "") + ">" + it[1] + "</button>";
    });
    html += "</div></div>";
  });
  html += '<label class="og-switch"><input type="checkbox" data-key="focus"><span class="og-sw"></span><span>Focus mode <kbd>F</kbd><small>Hide the sidebar and header while you read</small></span></label>';
  html += '<label class="og-switch"><input type="checkbox" data-key="spot"><span class="og-sw"></span><span>Spotlight<small>Dim everything except the passage at eye level (in focus mode)</small></span></label>';
  html += '<div class="og-read-foot"><button type="button" class="og-read-reset">Reset to defaults</button><span>Saved on this device</span></div>';
  panel.innerHTML = html;
  document.body.appendChild(panel);

  function syncPanel() {
    OPTIONS.forEach(function (o) {
      var cur = o.key === "theme" ? root.getAttribute("data-theme") : (prefs[o.key] || o.def);
      $$('.og-seg[data-key="' + o.key + '"] button', panel).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-val") === cur)); });
    });
    $('input[data-key="focus"]', panel).checked = !!prefs.focus;
    var spot = $('input[data-key="spot"]', panel);
    spot.checked = !!prefs.spot;
    spot.closest(".og-switch").classList.toggle("is-off", !prefs.focus);
  }
  syncPanel();
  window.addEventListener("og:theme", syncPanel);

  panel.addEventListener("click", function (e) {
    var b = e.target.closest(".og-seg button");
    if (b) {
      var key = b.parentNode.getAttribute("data-key"), val = b.getAttribute("data-val");
      if (key === "theme") { if (root.getAttribute("data-theme") !== val) OG.toggleTheme(); syncPanel(); return; }
      prefs[key] = val; save(); return;
    }
    if (e.target.closest(".og-read-x")) { closePanel(); return; }
    if (e.target.closest(".og-read-reset")) { prefs = {}; save(); }
  });
  panel.addEventListener("change", function (e) {
    var k = e.target.getAttribute("data-key");
    if (!k) return;
    prefs[k] = e.target.checked;
    if (k === "spot" && e.target.checked) prefs.focus = true;
    save();
  });

  var btn = el("button", { class: "og-icon-btn og-read-btn", type: "button", title: "Reading settings", "aria-label": "Reading settings", "aria-expanded": "false" }, '<span aria-hidden="true">A<small>a</small></span>');
  var actions = $(".og-actions");
  if (actions) actions.insertBefore(btn, actions.lastChild);

  function placePanel() {
    var r = btn.getBoundingClientRect();
    panel.style.top = (r.bottom + 10) + "px";
    panel.style.right = Math.max(12, window.innerWidth - r.right - 8) + "px";
  }
  function openPanel() { placePanel(); panel.hidden = false; btn.setAttribute("aria-expanded", "true"); requestAnimationFrame(function () { panel.classList.add("is-open"); }); }
  function closePanel() { panel.classList.remove("is-open"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  btn.addEventListener("click", function (e) { e.stopPropagation(); if (panel.hidden) openPanel(); else closePanel(); });
  document.addEventListener("click", function (e) { if (!panel.hidden && !panel.contains(e.target) && e.target !== btn) closePanel(); });
  window.addEventListener("resize", function () { if (!panel.hidden) placePanel(); });

  /* ------------------------------------------------------------------
     2. Focus mode
     ------------------------------------------------------------------ */
  var pill = el("button", { class: "og-focus-pill", type: "button", title: "Leave focus mode (F)" }, "Focus · <b>F</b> to exit");
  pill.addEventListener("click", function () { prefs.focus = false; save(); });
  document.body.appendChild(pill);

  var lastY = window.scrollY, ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY;
      if (root.classList.contains("og-focus") && panel.hidden) {
        if (y > lastY + 6 && y > 200) root.classList.add("og-hdr-hide");
        else if (y < lastY - 6) root.classList.remove("og-hdr-hide");
      }
      lastY = y; ticking = false;
    });
  }, { passive: true });

  var spotIO = null;
  function syncFocus() {
    if (!root.classList.contains("og-focus")) root.classList.remove("og-hdr-hide");
    var want = root.classList.contains("og-spot");
    if (want && !spotIO && "IntersectionObserver" in window) {
      spotIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.target.classList.toggle("is-lit", en.isIntersecting); });
      }, { rootMargin: "-38% 0px -38% 0px" });
      $$(".section > *, .section-head", main).forEach(function (n) { spotIO.observe(n); });
    } else if (!want && spotIO) {
      spotIO.disconnect(); spotIO = null;
      $$(".is-lit", main).forEach(function (n) { n.classList.remove("is-lit"); });
    }
  }
  syncFocus();

  document.addEventListener("keydown", function (e) {
    var t = e.target.tagName;
    if (e.key === "Escape" && !panel.hidden) { closePanel(); btn.focus(); return; }
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "f" || e.key === "F") {
      if ($(".og-search.is-open")) return;
      prefs.focus = !prefs.focus; save();
      OG.toast && OG.toast(prefs.focus ? "Focus mode on · press F to leave" : "Focus mode off");
    }
  });

  /* ------------------------------------------------------------------
     3. Margin notes
     ------------------------------------------------------------------ */
  $$(".section > .callout", main).forEach(function (c) {
    if (!/\b(tip|analogy|java)\b/.test(c.className)) return;
    if (c.querySelector("ol, ul, pre, table, .katex-display, .demo, img, svg, figure")) return;
    if (c.textContent.replace(/\s+/g, " ").trim().length > 480) return;
    c.classList.add("is-side");
  });

  /* ------------------------------------------------------------------
     4. Glossary links with preview cards (phase pages)
     ------------------------------------------------------------------ */
  if (!PHASE) return;

  function loadGloss(cb) {
    if (window.OG_GLOSS) { cb(); return; }
    var s = document.createElement("script");
    s.src = base + "assets/js/glossary-data.js";
    s.onload = cb;
    document.body.appendChild(s);
  }

  var SKIP = "a, code, pre, kbd, samp, .katex, h1, h2, h3, h4, h5, h6, button, label, select, textarea, svg, figure, " +
             ".demo, .quiz, .callout-title, .fig-cap, .text-figure, .explainer-cta, .ex-title, .w-head, .tabs, .flashcards, .section-head, .og-pager";
  var MAX_LINKS = 90, T = null;

  function linkTerms() {
    var G = window.OG_GLOSS;
    if (!G) return;
    T = G.t;
    var V = G.v, byLower = {};
    V.forEach(function (v) { byLower[v[0].toLowerCase()] = v; });
    var alts = V.map(function (v) { return v[0].replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"); }).join("|");
    var re;
    try { re = new RegExp("(?<![\\w-])(" + alts + ")(?:e?s)?(?![\\w-])", "gi"); }
    catch (err) { re = new RegExp("\\b(" + alts + ")(?:e?s)?(?![\\w-])", "gi"); } // engines without look-behind

    var nodes = [], walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeValue.length < 3 || !/[A-Za-z]{2}/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        return p && !p.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    while (walker.nextNode()) nodes.push(walker.currentNode);

    var done = {}, count = 0, ownSection = {};
    function ownSec(i) {
      if (!(i in ownSection)) {
        var a = T[i][3] && document.getElementById(T[i][3]);
        ownSection[i] = a ? a.closest(".section") : null;
      }
      return ownSection[i];
    }
    function hrefFor(i) {
      var r = T[i], p = OG.PHASES[r[2]];
      return (r[2] === PHASE.id ? "" : p.file) + (r[3] ? "#" + r[3] : "");
    }

    for (var k = 0; k < nodes.length && count < MAX_LINKS; k++) {
      var node = nodes[k], text = node.nodeValue, m, last = 0, frag = null;
      re.lastIndex = 0;
      while ((m = re.exec(text)) && count < MAX_LINKS) {
        var v = byLower[m[1].toLowerCase()];
        if (!v || done[v[1]]) continue;
        if (v[2] && m[1] !== v[0]) continue;                 // acronyms are case-sensitive
        var i = v[1];
        if (T[i][2] === PHASE.id) {                           // own phase: not inside the defining section
          var sec = ownSec(i);
          if (sec && sec.contains(node)) continue;
        }
        if (!OG.PHASES[T[i][2]] || !OG.PHASES[T[i][2]].ready) continue;
        frag = frag || document.createDocumentFragment();
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var a = document.createElement("a");
        a.className = "gl-term"; a.href = hrefFor(i); a.setAttribute("data-g", i);
        a.textContent = m[0];
        frag.appendChild(a);
        last = m.index + m[0].length;
        done[i] = true; count++;
      }
      if (frag) {
        frag.appendChild(document.createTextNode(text.slice(last)));
        node.parentNode.replaceChild(frag, node);
      }
    }
    main.setAttribute("data-gl-links", count);
  }

  // Preview card
  var pop = el("div", { class: "gl-pop", id: "gl-pop", role: "tooltip" });
  document.body.appendChild(pop);
  var showT = 0, hideT = 0, cur = null;

  function show(a) {
    clearTimeout(hideT);
    if (cur === a && pop.classList.contains("is-open")) return;
    var r = T[+a.getAttribute("data-g")], ph = OG.PHASES[r[2]], same = r[2] === PHASE.id;
    pop.style.setProperty("--phase-rgb", ph.rgb);
    pop.innerHTML =
      '<div class="gl-pop-k">' + ph.icon + " " + esc(OG.phaseName(ph)) + " · " + esc(ph.title) + "</div>" +
      '<div class="gl-pop-t">' + esc(r[0]) + "</div>" +
      "<p>" + esc(r[1]) + "</p>" +
      '<div class="gl-pop-f"><a href="' + a.getAttribute("href") + '">' + (same ? "Go to the section" : "Read it in " + esc(OG.phaseName(ph))) + ' ›</a>' +
      '<a href="' + base + 'glossary.html">All terms</a></div>';
    if (cur) cur.removeAttribute("aria-describedby");
    cur = a; a.setAttribute("aria-describedby", "gl-pop");
    pop.classList.remove("is-open", "is-above");
    pop.style.left = "0px"; pop.style.top = "0px";
    var ar = a.getClientRects()[0] || a.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    var vw = document.documentElement.clientWidth;
    var left = Math.max(12, Math.min(ar.left + ar.width / 2 - w / 2, vw - w - 12));
    var above = ar.bottom + h + 16 > window.innerHeight && ar.top - h - 16 > 70;
    var top = above ? ar.top - h - 10 : ar.bottom + 10;
    pop.style.left = (left + window.scrollX) + "px";
    pop.style.top = (top + window.scrollY) + "px";
    pop.style.setProperty("--ax", Math.max(16, Math.min(w - 16, ar.left + ar.width / 2 - left)) + "px");
    pop.classList.toggle("is-above", above);
    requestAnimationFrame(function () { pop.classList.add("is-open"); });
  }
  function hide() {
    clearTimeout(showT);
    pop.classList.remove("is-open");
    if (cur) cur.removeAttribute("aria-describedby");
    cur = null;
  }
  function hideSoon() { clearTimeout(showT); clearTimeout(hideT); hideT = setTimeout(hide, 220); }

  var touchTap = false;
  main.addEventListener("pointerdown", function (e) { touchTap = e.pointerType !== "mouse"; }, true);
  main.addEventListener("mouseover", function (e) {
    var a = e.target.closest && e.target.closest(".gl-term");
    if (!a || touchTap) return;
    clearTimeout(hideT); clearTimeout(showT);
    showT = setTimeout(function () { show(a); }, 160);
  });
  main.addEventListener("mouseout", function (e) {
    var a = e.target.closest && e.target.closest(".gl-term");
    if (a && !a.contains(e.relatedTarget)) hideSoon();
  });
  main.addEventListener("focusin", function (e) { if (e.target.classList && e.target.classList.contains("gl-term")) show(e.target); });
  main.addEventListener("focusout", function (e) {
    if (e.target.classList && e.target.classList.contains("gl-term") && !pop.contains(e.relatedTarget)) hideSoon();
  });
  main.addEventListener("click", function (e) {
    var a = e.target.closest(".gl-term");
    if (!a || !touchTap) return;
    if (cur !== a || !pop.classList.contains("is-open")) { e.preventDefault(); show(a); } // first tap previews, second follows
  });
  pop.addEventListener("mouseenter", function () { clearTimeout(hideT); });
  pop.addEventListener("mouseleave", hideSoon);
  pop.addEventListener("focusout", function (e) { if (!pop.contains(e.relatedTarget) && e.relatedTarget !== cur) hideSoon(); });
  document.addEventListener("click", function (e) { if (cur && !pop.contains(e.target) && !e.target.closest(".gl-term")) hide(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && cur) { var a = cur; hide(); a.focus(); } });
  window.addEventListener("resize", hide);

  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 250); };
  idle(function () { loadGloss(linkTerms); });
})();
