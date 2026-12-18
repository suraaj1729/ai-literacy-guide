/* The One Guide — back up and restore progress (loaded on demand by core.js).
   Everything the site remembers lives in this browser's localStorage under keys that
   start with "og.". A backup is a small JSON file of those keys; restoring merges it
   into this browser (or replaces what is here). Nothing leaves the device. */
(function () {
  "use strict";
  var OG = window.OG, $ = OG.$, el = OG.el, esc = OG.esc;
  var FORMAT = "the-one-guide-progress", VERSION = 1, UNDO = "og-undo-restore", MAX = 5 * 1024 * 1024;
  var PREFS = { "og.theme.v1": 1, "og.lang": 1, "og.reading.v1": 1 };

  /* ---------- reading and writing the site's keys ---------- */
  function ourKeys() {
    var ks = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^og\./.test(k)) ks.push(k); }
    return ks.sort();
  }
  function snapshot() {
    var data = {};
    ourKeys().forEach(function (k) { try { data[k] = JSON.parse(localStorage.getItem(k)); } catch (e) { data[k] = localStorage.getItem(k); } });
    return data;
  }
  function writeAll(data, clearFirst) {
    if (clearFirst) ourKeys().forEach(function (k) { localStorage.removeItem(k); });
    Object.keys(data).forEach(function (k) { localStorage.setItem(k, JSON.stringify(data[k])); });
  }

  /* ---------- a human summary of a snapshot ---------- */
  function summary(d) {
    var sections = 0, chapters = 0, quizzes = 0, cards = 0, milestones = 0;
    var prog = d["og.progress.v1"] || {};
    Object.keys(prog).forEach(function (p) {
      var n = 0; Object.keys(prog[p] || {}).forEach(function (s) { if (prog[p][s]) n++; });
      sections += n; if (n) chapters++;
    });
    quizzes = Object.keys(d["og.quiz.v1"] || {}).length;
    cards = Object.keys(d["og.srs.v1"] || {}).length;
    var cap = (d["og.capstones.v1"] || {}).ms || {};
    Object.keys(cap).forEach(function (c) { (cap[c] || []).forEach(function (v) { if (v) milestones++; }); });
    return { sections: sections, chapters: chapters, quizzes: quizzes, cards: cards, milestones: milestones };
  }
  function plural(n, one, many) { return n.toLocaleString("en-US") + " " + (n === 1 ? one : many); }
  function describe(s) {
    if (!s.sections && !s.quizzes && !s.cards && !s.milestones) return "No progress yet: nothing marked complete, no quizzes or flashcard reviews.";
    var parts = [plural(s.sections, "section", "sections") + " complete" + (s.sections ? " in " + plural(s.chapters, "chapter", "chapters") : ""),
      plural(s.quizzes, "quiz", "quizzes") + " finished", plural(s.cards, "flashcard", "flashcards") + " in review"];
    if (s.milestones) parts.push(plural(s.milestones, "capstone milestone", "capstone milestones"));
    return parts.join(" · ");
  }

  /* ---------- merging: keep the most progress from both sides ---------- */
  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
  var MERGE = {
    "og.progress.v1": function (a, b) {          // a section counts as complete if it is complete on either side
      var out = JSON.parse(JSON.stringify(a));
      Object.keys(b).forEach(function (p) {
        out[p] = out[p] || {};
        Object.keys(b[p] || {}).forEach(function (s) { out[p][s] = !!(out[p][s] || b[p][s]); });
      });
      return out;
    },
    "og.totals.v1": function (a, b) {
      var out = Object.assign({}, a); Object.keys(b).forEach(function (k) { out[k] = Math.max(out[k] || 0, b[k] || 0); }); return out;
    },
    "og.quiz.v1": function (a, b) {              // keep the better score
      var out = Object.assign({}, a);
      Object.keys(b).forEach(function (k) {
        var x = out[k], y = b[k];
        if (!x || (y && (y.correct / (y.total || 1)) > (x.correct / (x.total || 1)))) out[k] = y;
      });
      return out;
    },
    "og.srs.v1": function (a, b) {               // keep the card history with more reviews
      var out = Object.assign({}, a);
      Object.keys(b).forEach(function (k) {
        var x = out[k], y = b[k];
        if (!x || (y && ((y.n || 0) > (x.n || 0) || ((y.n || 0) === (x.n || 0) && (y.due || 0) > (x.due || 0))))) out[k] = y;
      });
      return out;
    },
    "og.capstones.v1": function (a, b) {         // milestones: done on either side; rubric scores: this browser's first
      var out = { ms: Object.assign({}, a.ms || {}), rb: Object.assign({}, a.rb || {}) };
      Object.keys(b.ms || {}).forEach(function (c) {
        var x = out.ms[c] || [], y = b.ms[c] || [], n = Math.max(x.length, y.length), r = [];
        for (var i = 0; i < n; i++) r.push(!!(x[i] || y[i]));
        out.ms[c] = r;
      });
      Object.keys(b.rb || {}).forEach(function (c) {
        var x = out.rb[c] || [], y = b.rb[c] || [], n = Math.max(x.length, y.length), r = [];
        for (var i = 0; i < n; i++) r.push(x[i] || y[i] || 0);
        out.rb[c] = r;
      });
      return out;
    },
    "og.last.v1": function (a, b) { return (b && (b.at || 0) > (a.at || 0)) ? b : a; }
  };
  function merge(cur, inc) {
    var out = Object.assign({}, cur);
    Object.keys(inc).forEach(function (k) {
      if (!(k in out)) { out[k] = inc[k]; return; }
      if (PREFS[k]) return;                       // keep this browser's theme, language and reading settings
      var fn = MERGE[k];
      if (fn && isObj(out[k]) && isObj(inc[k])) { try { out[k] = fn(out[k], inc[k]); } catch (e) { /* keep this browser's value */ } }
    });
    return out;
  }

  /* ---------- the file format ---------- */
  function makeFile() {
    return JSON.stringify({ format: FORMAT, version: VERSION, site: "The One Guide", exported: new Date().toISOString(), data: snapshot() }, null, 1);
  }
  function parseFile(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error("This file is not valid JSON, so it is not a One Guide backup."); }
    if (!obj || obj.format !== FORMAT || !isObj(obj.data)) throw new Error("This JSON file is not a One Guide progress backup.");
    if (obj.version > VERSION) throw new Error("This backup was made by a newer version of the guide. Update your copy of the guide, then try again.");
    var data = {};
    Object.keys(obj.data).forEach(function (k) { if (/^og\.[A-Za-z0-9._-]+$/.test(k) && obj.data[k] !== undefined) data[k] = obj.data[k]; });
    if (!Object.keys(data).length) throw new Error("This backup contains no progress.");
    return { data: data, exported: obj.exported };
  }
  function download() {
    var blob = new Blob([makeFile()], { type: "application/json" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "one-guide-progress-" + new Date().toISOString().slice(0, 10) + ".json" });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- the dialog ---------- */
  var ui, lastFocus, pending;
  function build() {
    var ov = el("div", { class: "og-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ogb-title" },
      '<div class="og-modal-box">' +
        '<div class="og-modal-head"><h3 id="ogb-title">Back up and restore your progress</h3><button class="og-modal-x" type="button" aria-label="Close">✕</button></div>' +
        '<p class="og-modal-lede">Your progress is saved only in this browser. Download a backup file to keep it safe, or to move it to another browser, device, or between the online site and an offline copy. The file stays on your device; nothing is uploaded.</p>' +
        '<div class="ogb-block"><h4>This browser</h4><p class="ogb-now"></p>' +
          '<button class="btn primary" type="button" data-act="download">⬇ Download backup</button></div>' +
        '<div class="ogb-block ogb-drop"><h4>Restore from a backup</h4><p>Choose a <code>one-guide-progress-….json</code> file, or drop it here.</p>' +
          '<label class="btn" tabindex="0">📂 Choose backup file<input type="file" accept=".json,application/json" hidden></label>' +
          '<div class="ogb-preview" hidden></div></div>' +
        '<p class="ogb-msg" role="status" aria-live="polite"></p>' +
        '<p class="ogb-undo" hidden><button class="btn sm" type="button" data-act="undo">↺ Undo the last restore</button></p>' +
      '</div>');
    document.body.appendChild(ov);
    ui = { ov: ov, now: $(".ogb-now", ov), file: $("input[type=file]", ov), preview: $(".ogb-preview", ov), msg: $(".ogb-msg", ov), undo: $(".ogb-undo", ov), drop: $(".ogb-drop", ov) };
    ov.addEventListener("click", function (e) {
      if (e.target === ov || e.target.closest(".og-modal-x")) return close();
      var b = e.target.closest("[data-act]"); if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "download") { download(); say("Backup downloaded. Keep it somewhere you can reach from your other devices.", "ok"); }
      else if (act === "merge") apply(false);
      else if (act === "replace") {
        if (!b.classList.contains("is-armed")) { b.classList.add("is-armed"); b.textContent = "Click again to replace"; return; }
        apply(true);
      }
      else if (act === "cancel") clearPending();
      else if (act === "undo") undo();
    });
    ov.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") {                        // keep focus inside the dialog
        var f = Array.prototype.filter.call(ov.querySelectorAll("button, label[tabindex]"), function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    $("label.btn", ov).addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.file.click(); } });
    ui.file.addEventListener("change", function () { if (ui.file.files[0]) read(ui.file.files[0]); ui.file.value = ""; });
    ["dragenter", "dragover"].forEach(function (t) { ui.drop.addEventListener(t, function (e) { e.preventDefault(); ui.drop.classList.add("is-over"); }); });
    ["dragleave", "drop"].forEach(function (t) { ui.drop.addEventListener(t, function (e) { e.preventDefault(); ui.drop.classList.remove("is-over"); }); });
    ui.drop.addEventListener("drop", function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) read(f); });
  }
  function say(text, kind) { ui.msg.textContent = text; ui.msg.className = "ogb-msg" + (kind ? " is-" + kind : ""); }
  function refresh() {
    ui.now.textContent = describe(summary(snapshot()));
    ui.undo.hidden = !localStorage.getItem(UNDO);
  }
  function clearPending() { pending = null; ui.preview.hidden = true; ui.preview.innerHTML = ""; say(""); }
  function read(file) {
    clearPending();
    if (file.size > MAX) return say("That file is too large to be a progress backup.", "bad");
    var fr = new FileReader();
    fr.onload = function () {
      try { pending = parseFile(String(fr.result)); }
      catch (e) { return say(e.message, "bad"); }
      var when = pending.exported ? new Date(pending.exported) : null;
      ui.preview.innerHTML =
        '<p><b>' + esc(file.name) + '</b>' + (when && !isNaN(when) ? ' · saved ' + esc(when.toLocaleString()) : '') + '</p>' +
        '<p>' + esc(describe(summary(pending.data))) + '</p>' +
        '<div class="btn-row"><button class="btn primary" type="button" data-act="merge">Merge into this browser</button>' +
        '<button class="btn" type="button" data-act="replace">Replace this browser\'s progress</button>' +
        '<button class="btn" type="button" data-act="cancel">Cancel</button></div>' +
        '<p class="ogb-hint"><b>Merge</b> keeps everything from both: a section is complete if it is complete in either, the better quiz score wins, and each flashcard keeps its longer review history. Your theme and reading settings here are kept. <b>Replace</b> makes this browser exactly match the file.</p>';
      ui.preview.hidden = false;
      var m = $("[data-act=merge]", ui.preview); if (m) m.focus();
    };
    fr.onerror = function () { say("The file could not be read.", "bad"); };
    fr.readAsText(file);
  }
  function apply(replace) {
    if (!pending) return;
    var before = snapshot();
    try {
      localStorage.setItem(UNDO, JSON.stringify(before));
      writeAll(replace ? pending.data : merge(before, pending.data), replace);
    } catch (e) { return say("The browser refused to save the progress (storage full or disabled).", "bad"); }
    clearPending(); refresh();
    say((replace ? "Progress replaced. " : "Backup merged. ") + "Now: " + describe(summary(snapshot())) + " Reloading the page…", "ok");
    setTimeout(function () { location.reload(); }, 1600);
  }
  function undo() {
    var raw = localStorage.getItem(UNDO); if (!raw) return;
    try { writeAll(JSON.parse(raw), true); localStorage.removeItem(UNDO); }
    catch (e) { return say("The previous progress could not be restored.", "bad"); }
    refresh(); say("Restored the progress this browser had before the last restore. Reloading the page…", "ok");
    setTimeout(function () { location.reload(); }, 1600);
  }
  function open() {
    if (!ui) build();
    lastFocus = document.activeElement;
    clearPending(); refresh();
    ui.ov.classList.add("is-open"); document.documentElement.classList.add("og-noscroll");
    $("[data-act=download]", ui.ov).focus();
  }
  function close() {
    ui.ov.classList.remove("is-open"); document.documentElement.classList.remove("og-noscroll");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  OG.backup = { open: open, snapshot: snapshot, merge: merge, summary: summary, makeFile: makeFile, parseFile: parseFile };
})();
