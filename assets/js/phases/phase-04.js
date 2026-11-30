/* ==========================================================================
   Phase 4 · NLP Foundations — interactive demos
   ========================================================================== */
(function () {
  "use strict";
  var f2 = function (v) { return MK.f(v, 2); }, f3 = function (v) { return MK.f(v, 3); };
  MK.css([
    ".tok-row{display:flex;flex-wrap:wrap;gap:3px;padding:10px;border-radius:10px;background:var(--solid);border:1px solid var(--border);min-height:44px;align-items:center}",
    ".tok-row span{padding:4px 6px;border-radius:5px;font:600 13px/1.2 var(--font-mono);color:var(--text);white-space:pre}",
    ".tok-row span.dim{opacity:.35;text-decoration:line-through}",
    ".tk0{background:rgba(var(--phase-rgb),.25)}.tk1{background:rgba(139,124,255,.25)}.tk2{background:rgba(61,214,208,.22)}.tk3{background:rgba(255,111,174,.22)}.tk4{background:rgba(251,191,36,.22)}",
    ".stage-lbl{display:flex;justify-content:space-between;font:600 11.5px/1 var(--font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:14px 0 6px}",
    ".res-row{display:grid;grid-template-columns:28px 1fr 120px;gap:10px;align-items:center;padding:9px 12px;border-radius:10px;background:var(--solid);border:1px solid var(--border);margin:6px 0;font-size:14px}",
    ".res-row b{font:700 12px/1 var(--font-mono);color:var(--muted)}",
    ".res-row mark{background:rgba(var(--phase-rgb),.3);color:var(--text);border-radius:3px;padding:0 2px}",
    ".res-row .sc{display:flex;align-items:center;gap:6px;font:600 12px/1 var(--font-mono);color:var(--phase)}",
    ".res-row .sc i{flex:1;height:6px;border-radius:3px;background:var(--surface-3);position:relative;overflow:hidden}",
    ".res-row .sc i::after{content:'';position:absolute;inset:0;width:var(--w);background:var(--grad-phase)}",
    ".bpe-words{display:grid;gap:6px}",
    ".bpe-w{display:flex;align-items:center;gap:8px;font:600 13px/1 var(--font-mono)}",
    ".bpe-w .cnt{width:38px;color:var(--muted);text-align:right}",
    ".bpe-w .pc{padding:5px 7px;border-radius:5px;background:var(--solid-2);border:1px solid var(--border-strong);color:var(--text)}",
    ".bpe-w .pc.new{border-color:var(--phase);background:rgba(var(--phase-rgb),.2);animation:og-pop .4s ease}",
    ".sg-sent{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:18px 8px}",
    ".sg-sent span{padding:8px 11px;border-radius:9px;font:600 14px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border-strong);cursor:pointer;transition:all .2s}",
    ".sg-sent span.c{background:var(--grad-phase);color:#0b0b0f;border-color:transparent}",
    ".sg-sent span.x{border-color:var(--phase);background:rgba(var(--phase-rgb),.15)}",
    ".pairs{display:flex;flex-wrap:wrap;gap:6px}",
    ".pairs span{padding:5px 9px;border-radius:7px;font:600 12px/1 var(--font-mono);background:var(--solid);border:1px solid var(--border)}",
    ".pairs span.pos{border-color:var(--green);color:var(--text)}.pairs span.neg{border-color:var(--red);color:var(--muted)}",
    ".gen-out{font:500 17px/1.7 var(--font-serif);font-style:italic;padding:14px 18px;border-radius:12px;background:var(--solid);border:1px solid var(--border);min-height:60px;color:var(--text)}",
    ".gen-out b{font-style:normal;color:var(--phase)}"
  ]);
  var STOP = { the: 1, a: 1, an: 1, is: 1, was: 1, were: 1, of: 1, to: 1, and: 1, in: 1, into: 1, on: 1, at: 1, it: 1, his: 1, her: 1, who: 1, by: 1, for: 1, with: 1, from: 1, that: 1, this: 1, be: 1, are: 1, had: 1, has: 1 };
  function words(s) { return (s.toLowerCase().match(/[a-z0-9']+/g) || []); }

  OG.onReady(function () { prep(); search(); bpe(); tok(); skipgram(); emb(); context(); ngram(); });

  /* ======================================================================
     Preprocessing pipeline
     ====================================================================== */
  function prep() {
    var LEM = { carried: "carry", carrying: "carry", carries: "carry", went: "go", gone: "go", better: "good", best: "good", was: "be", were: "be", is: "be", hobbits: "hobbit", rings: "ring", walked: "walk", walking: "walk", running: "run", ran: "run", feet: "foot", mice: "mouse", wizards: "wizard", mountains: "mountain", fought: "fight", dwarves: "dwarf", elves: "elf" };
    function stem(w) { var rules = [["ational", "ate"], ["ization", "ize"], ["iness", "i"], ["ies", "i"], ["ing", ""], ["edly", ""], ["ed", ""], ["ly", ""], ["es", ""], ["s", ""]]; for (var i = 0; i < rules.length; i++) { var r = rules[i]; if (w.length > r[0].length + 2 && w.slice(-r[0].length) === r[0]) return w.slice(0, -r[0].length) + r[1]; } return w; }
    var root = MK.mount("demo-prep",
      `<p class="demo-desc">Type any text and toggle each step. Watch how the token list shrinks and how stemming produces crude non-words while lemmatization gives real dictionary forms.</p>
      <textarea id="pp-in" rows="2" style="width:100%;font:500 15px/1.5 var(--font-sans);padding:12px;border-radius:10px;background:var(--solid);color:var(--text);border:1px solid var(--border-strong);resize:vertical">The Hobbits were carrying the Rings, walking wearily into the Mountains!!! Better hurry, Wizards.</textarea>
      <div class="chips" id="pp-steps" style="margin-top:10px"></div>
      <div id="pp-out"></div>`);
    if (!root) return;
    var S = { lower: true, punct: true, stop: true, norm: "lemma" };
    var chips = root.querySelector("#pp-steps");
    [["lower", "lowercase"], ["punct", "strip punctuation"], ["stop", "remove stop-words"]].forEach(function (c) { var b = OG.el("button", { class: "chip is-on", type: "button" }, c[1]); MK.toggle(b, true, function (on) { S[c[0]] = on; run(); }); chips.appendChild(b); });
    var nc = OG.el("span", { class: "chips" }); chips.appendChild(nc);
    MK.chips(nc, [{ label: "no normalization", value: "none" }, { label: "stemming", value: "stem" }, { label: "lemmatization", value: "lemma" }], "lemma", function (v) { S.norm = v; run(); });
    function row(label, toks, cls) { return '<div class="stage-lbl"><span>' + label + "</span><span>" + toks.filter(function (t) { return !t.d; }).length + ' tokens</span></div><div class="tok-row">' + toks.map(function (t, i) { return '<span class="tk' + (i % 5) + (t.d ? " dim" : "") + '">' + OG.esc(t.t) + "</span>"; }).join("") + "</div>"; }
    function run() {
      var txt = root.querySelector("#pp-in").value, out = "";
      var t0 = (txt.match(/\S+/g) || []).map(function (t) { return { t: t }; }); out += row("① raw whitespace split", t0);
      var t1 = t0.map(function (x) { return { t: S.lower ? x.t.toLowerCase() : x.t }; });
      var t2 = []; t1.forEach(function (x) { var v = S.punct ? x.t.replace(/[^\w']/g, "") : x.t; if (v) t2.push({ t: v }); });
      out += row("② " + (S.lower ? "lowercased" : "case kept") + " · " + (S.punct ? "punctuation stripped" : "punctuation kept"), t2);
      var t3 = t2.map(function (x) { return { t: x.t, d: S.stop && STOP[x.t.toLowerCase()] }; });
      out += row("③ stop-words " + (S.stop ? "struck out" : "kept"), t3);
      var t4 = t3.filter(function (x) { return !x.d; }).map(function (x) { var w = x.t; return { t: S.norm === "stem" ? stem(w.toLowerCase()) : S.norm === "lemma" ? (LEM[w.toLowerCase()] || w) : w }; });
      out += row("④ " + (S.norm === "stem" ? "stemmed (Porter-style rules)" : S.norm === "lemma" ? "lemmatized (dictionary forms)" : "no normalization"), t4);
      var uniq = {}; t4.forEach(function (x) { uniq[x.t] = 1; });
      out += '<div class="note-line">Final vocabulary for this text: <b>' + Object.keys(uniq).length + "</b> unique terms (from " + t0.length + " raw tokens).</div>";
      root.querySelector("#pp-out").innerHTML = out;
    }
    root.querySelector("#pp-in").addEventListener("input", run);
    run();
  }

  /* ======================================================================
     TF-IDF search engine
     ====================================================================== */
  function search() {
    var DOCS = [
      "Frodo carried the ring from the Shire toward Mordor",
      "Gandalf the grey wizard fought the Balrog on the bridge",
      "Sam cooked potatoes and herbs for Frodo in the wild",
      "The ring of power was forged in the fires of Mount Doom",
      "Elves of Rivendell held a council about the ring",
      "Gimli the dwarf and Legolas the elf became friends",
      "The wizard Saruman built an army at Isengard",
      "Hobbits of the Shire love food, gardens and long naps"
    ];
    var root = MK.mount("demo-search",
      `<p class="demo-desc">Eight tiny documents. Type a query and compare ranking by raw <b>Bag-of-Words</b> counts with <b>TF-IDF</b> weighting (both use cosine similarity). Try <i>"the ring"</i>: BoW is fooled by the common word "the", TF-IDF is not. Then try <i>"sorcerer"</i>: no keyword method can know it means "wizard".</p>
      <div class="mk-row"><input type="text" id="se-q" value="the ring" style="flex:1;min-width:200px"><div class="chips" id="se-m"></div></div>
      <div class="chips" id="se-ex" style="margin-top:8px"></div>
      <div class="demo-split" style="margin-top:12px"><div id="se-res"></div><div><span class="lbl">Query term weights</span><div class="table-wrap" style="margin:0"><table id="se-w"></table></div></div></div>`);
    if (!root) return;
    var S = { mode: "tfidf" }, toks = DOCS.map(function (d) { return words(d); }), N = DOCS.length, df = {};
    toks.forEach(function (t) { var seen = {}; t.forEach(function (w) { if (!seen[w]) { df[w] = (df[w] || 0) + 1; seen[w] = 1; } }); });
    function vec(t) { var v = {}; t.forEach(function (w) { v[w] = (v[w] || 0) + 1; }); if (S.mode === "tfidf") Object.keys(v).forEach(function (w) { v[w] = (v[w] / t.length) * Math.log(N / (df[w] || N)); }); return v; }
    function cos(a, b) { var d = 0, na = 0, nb = 0; Object.keys(a).forEach(function (k) { na += a[k] * a[k]; if (b[k]) d += a[k] * b[k]; }); Object.keys(b).forEach(function (k) { nb += b[k] * b[k]; }); return na && nb ? d / Math.sqrt(na * nb) : 0; }
    function run() {
      var q = words(root.querySelector("#se-q").value), qv = vec(q), DV = toks.map(vec);
      var res = DV.map(function (v, i) { return { i: i, s: cos(qv, v) }; }).sort(function (a, b) { return b.s - a.s; });
      var mx = res[0].s || 1;
      root.querySelector("#se-res").innerHTML = res.map(function (r, k) {
        var html = DOCS[r.i].replace(/[A-Za-z']+/g, function (w) { return q.indexOf(w.toLowerCase()) >= 0 ? "<mark>" + w + "</mark>" : w; });
        return '<div class="res-row" style="opacity:' + (r.s > 0 ? 1 : 0.4) + '"><b>#' + (k + 1) + "</b><span>" + html + '</span><span class="sc"><i style="--w:' + (r.s / mx * 100) + '%"></i>' + r.s.toFixed(3) + "</span></div>";
      }).join("") + (res[0].s === 0 ? '<div class="note-line">No document shares a single word with the query. Keyword search returns nothing, even if a document means the same thing. That gap is why we need embeddings.</div>' : "");
      var uq = q.filter(function (w, i) { return q.indexOf(w) === i; });
      root.querySelector("#se-w").innerHTML = "<thead><tr><th>term</th><th>df</th><th>idf = log(N/df)</th><th>" + (S.mode === "tfidf" ? "tf-idf in query" : "count") + "</th></tr></thead><tbody>" +
        uq.map(function (w) { return "<tr><td><code>" + OG.esc(w) + "</code></td><td>" + (df[w] || 0) + "</td><td>" + (df[w] ? Math.log(N / df[w]).toFixed(2) : "–") + "</td><td>" + (qv[w] != null ? f3(qv[w]) : "0") + "</td></tr>"; }).join("") + "</tbody>";
    }
    MK.chips(root.querySelector("#se-m"), [{ label: "Bag of Words", value: "bow" }, { label: "TF-IDF", value: "tfidf" }], "tfidf", function (v) { S.mode = v; run(); });
    MK.chips(root.querySelector("#se-ex"), ["the ring", "wizard", "shire hobbits", "elf friends", "sorcerer"].map(function (q) { return { label: '"' + q + '"', value: q }; }), null, function (v) { root.querySelector("#se-q").value = v; run(); });
    root.querySelector("#se-q").addEventListener("input", run);
    run();
  }

  /* ======================================================================
     BPE trainer
     ====================================================================== */
  function bpe() {
    var CORPUS = { "hobbit": 8, "hobbits": 6, "rabbit": 4, "habit": 3, "ring": 9, "rings": 5, "ringing": 2, "king": 6, "kings": 4, "thing": 5, "things": 3 };
    var root = MK.mount("demo-bpe",
      `<p class="demo-desc">A mini corpus of words with frequencies (×count). Each word starts as characters plus an end-of-word marker <code>_</code>. Press <b>Merge</b> to find the most frequent adjacent pair across the corpus and fuse it into a new token. Watch frequent pieces like <code>ing</code> and <code>bbit</code> emerge. Then tokenize unseen words with the learned rules.</p>
      <div class="demo-split"><div><span class="lbl">Corpus segmentation</span><div class="bpe-words" id="bp-words"></div></div>
      <div class="demo-controls" style="margin-top:0">
        <div class="btn-row"><button class="btn primary" id="bp-1" type="button">Merge →</button><button class="btn" id="bp-5" type="button">×5</button><button class="btn" id="bp-r" type="button">↺ Reset</button></div>
        <span class="lbl">Top pair counts (next merge first)</span><div class="table-wrap" style="margin:0"><table id="bp-pairs"></table></div>
        <span class="lbl">Learned merge rules</span><div class="pairs" id="bp-merges"></div>
        <span class="lbl">Tokenize a new word with these rules</span><input type="text" id="bp-test" value="rabbits">
        <div class="tok-row" id="bp-tok"></div>
        <div class="readout" style="margin-top:0"><div><span>vocabulary size</span><b id="bp-v" class="hl"></b></div><div><span>tokens in corpus</span><b id="bp-n"></b></div></div>
      </div></div>`);
    if (!root) return;
    var segs, merges, lastNew;
    function reset() { segs = {}; Object.keys(CORPUS).forEach(function (w) { segs[w] = w.split("").concat(["_"]); }); merges = []; lastNew = null; }
    function pairs() { var c = {}; Object.keys(segs).forEach(function (w) { var s = segs[w]; for (var i = 0; i < s.length - 1; i++) { var k = s[i] + " " + s[i + 1]; c[k] = (c[k] || 0) + CORPUS[w]; } }); return Object.keys(c).map(function (k) { return [k, c[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }); }
    function applyMerge(s, a, b) { var out = []; for (var i = 0; i < s.length; i++) { if (i < s.length - 1 && s[i] === a && s[i + 1] === b) { out.push(a + b); i++; } else out.push(s[i]); } return out; }
    function merge() { var p = pairs(); if (!p.length) return; var ab = p[0][0].split(" "); merges.push(ab); lastNew = ab[0] + ab[1]; Object.keys(segs).forEach(function (w) { segs[w] = applyMerge(segs[w], ab[0], ab[1]); }); }
    function tokenize(w) { var s = w.toLowerCase().split("").concat(["_"]); merges.forEach(function (m) { s = applyMerge(s, m[0], m[1]); }); return s; }
    function render() {
      root.querySelector("#bp-words").innerHTML = Object.keys(segs).map(function (w) { return '<div class="bpe-w"><span class="cnt">×' + CORPUS[w] + "</span>" + segs[w].map(function (p) { return '<span class="pc' + (p === lastNew ? " new" : "") + '">' + p + "</span>"; }).join("") + "</div>"; }).join("");
      root.querySelector("#bp-pairs").innerHTML = "<thead><tr><th>pair</th><th>count</th></tr></thead><tbody>" + pairs().slice(0, 5).map(function (p, i) { return "<tr" + (i === 0 ? ' style="color:var(--text)"' : "") + "><td><code>" + p[0].replace(" ", " + ") + "</code></td><td>" + p[1] + "</td></tr>"; }).join("") + "</tbody>";
      root.querySelector("#bp-merges").innerHTML = merges.length ? merges.map(function (m, i) { return '<span class="pos">' + (i + 1) + ". " + m[0] + "+" + m[1] + "</span>"; }).join("") : '<span class="muted small">none yet</span>';
      var vocab = {}; Object.keys(segs).forEach(function (w) { segs[w].forEach(function (p) { vocab[p] = 1; }); }); "abcdefghijklmnopqrstuvwxyz_".split("").forEach(function (c) { vocab[c] = 1; });
      root.querySelector("#bp-v").textContent = Object.keys(vocab).length;
      root.querySelector("#bp-n").textContent = Object.keys(segs).reduce(function (a, w) { return a + segs[w].length * CORPUS[w]; }, 0);
      var tw = root.querySelector("#bp-test").value.replace(/[^a-z]/gi, "");
      root.querySelector("#bp-tok").innerHTML = tw ? tokenize(tw).map(function (p, i) { return '<span class="tk' + (i % 5) + '">' + p + "</span>"; }).join("") : "";
    }
    root.querySelector("#bp-1").addEventListener("click", function () { merge(); render(); });
    root.querySelector("#bp-5").addEventListener("click", function () { for (var i = 0; i < 5; i++) merge(); render(); });
    root.querySelector("#bp-r").addEventListener("click", function () { reset(); render(); });
    root.querySelector("#bp-test").addEventListener("input", render);
    reset(); render();
  }

  /* ======================================================================
     Tokenizer playground (toy subword vocabulary)
     ====================================================================== */
  function tok() {
    var V = ("the of and to in is was for that on with as it his by at from be this are or an have not but had they you which one all were we when there can been has more if will would so no what out about up into them some could time only new these two may first any like now my then other over also back after use our just used how most well even good very through me where much should because each those people mr how too little state good very make world still own see men work long here get both between life being under never day same another know while last might us great old year off come since against go came right used take three himself few house use during without again place american around however home small found thought went say part once general high upon school every far does got left number course war until always away something fact though water less public put think almost hand enough took head yet government system set told nothing end why called eyes find going look asked later knew ring rings hobbit hobbits wizard shire frodo gandalf mordor rule them token tokens model models language learning machine data code function return class public static void string int print def import self true false none").split(" ");
    var PIECES = ("believ ably ized izing ization abl ing ed er ers est ly tion tions ment ments ness able ible ize ise al ial ous ful less ive un re pre dis over under inter tran trans con com pro per ex in im non anti auto bio geo micro multi semi sub super tele ation ance ence ant ent ist ism ity ic ical s es y en th st ch sh qu ck ll ss nd nt ng mp er re an on at or ar al le in it is ou ow ea ee oo ai ay oi oy un de").split(" ");
    var VOC = {}; V.forEach(function (w) { VOC[w] = 1; }); PIECES.forEach(function (p) { VOC[p] = 1; });
    var root = MK.mount("demo-tok",
      `<p class="demo-desc">Type or pick an example. The same text is split three ways. The subword row uses a small toy vocabulary with greedy longest-match, similar in spirit to real tokenizers (whose vocabularies have 50k–200k entries). Watch what happens to numbers, rare words and non-English text.</p>
      <textarea id="tk-in" rows="2" style="width:100%;font:500 15px/1.5 var(--font-sans);padding:12px;border-radius:10px;background:var(--solid);color:var(--text);border:1px solid var(--border-strong);resize:vertical">One Ring to rule them all, unbelievably tokenized!</textarea>
      <div class="chips" id="tk-ex" style="margin-top:8px"></div>
      <div id="tk-out"></div>
      <div class="mk-row" style="margin-top:12px"><label class="ctrl" style="flex:1;min-width:220px"><span class="lbl">Example price, $ per 1M input tokens (illustrative)</span><input type="number" id="tk-price" value="3" min="0" step="0.25"></label></div>
      <div class="readout"><div><span>characters</span><b id="tk-c"></b></div><div><span>chars ÷ 4 estimate</span><b id="tk-e"></b></div><div><span>subword tokens</span><b id="tk-s" class="hl"></b></div><div><span>cost of 1M such texts</span><b id="tk-cost"></b></div></div>`);
    if (!root) return;
    function subword(text) {
      var chunks = text.match(/\s*[A-Za-z]+|\s*\d|\s*[^\sA-Za-z\d]|\s+/g) || [], out = [];
      chunks.forEach(function (ch) {
        var sp = /^\s/.test(ch) ? " " : "", core = ch.trim(), low = core.toLowerCase();
        if (!core) { out.push(ch); return; }
        if (/^\d$/.test(core) || !/^[a-z]+$/i.test(core) || VOC[low]) { out.push(sp + core); return; }
        var i = 0, first = true;
        while (i < core.length) {
          var best = 1;
          for (var L = Math.min(10, core.length - i); L >= 2; L--) { if (VOC[low.substr(i, L)]) { best = L; break; } }
          out.push((first ? sp : "") + core.substr(i, best)); i += best; first = false;
        }
      });
      return out;
    }
    function row(label, toks) { return '<div class="stage-lbl"><span>' + label + "</span><span>" + toks.length + ' tokens</span></div><div class="tok-row">' + toks.map(function (t, i) { return '<span class="tk' + (i % 5) + '">' + OG.esc(t).replace(/ /g, "·") + "</span>"; }).join("") + "</div>"; }
    function run() {
      var t = root.querySelector("#tk-in").value;
      var wt = t.match(/[A-Za-zÀ-ÿ]+|\d+|[^\sA-Za-zÀ-ÿ\d]/g) || [], ct = t.split(""), st = subword(t);
      root.querySelector("#tk-out").innerHTML = row("word-level", wt) + row("subword-level (toy BPE-like) · '·' marks a leading space", st) + row("character-level", ct);
      var price = parseFloat(root.querySelector("#tk-price").value) || 0;
      root.querySelector("#tk-c").textContent = t.length; root.querySelector("#tk-e").textContent = Math.ceil(t.length / 4);
      root.querySelector("#tk-s").textContent = st.length; root.querySelector("#tk-cost").textContent = "$" + (st.length * price).toLocaleString(undefined, { maximumFractionDigits: 2 });
    }
    var EX = { "English": "One Ring to rule them all, unbelievably tokenized!", "Code": "public static void main(String[] args) { return x * 2; }", "Numbers": "The order total was 1234567.89 on 2025-11-29", "German": "Die Gefährten wanderten unermüdlich durch Mittelerde.", "strawberry": "How many r's are in strawberry?", "Rare words": "Antidisestablishmentarianism hyperparameterization" };
    MK.chips(root.querySelector("#tk-ex"), Object.keys(EX).map(function (k) { return { label: k, value: k }; }), "English", function (v) { root.querySelector("#tk-in").value = EX[v]; run(); });
    root.querySelector("#tk-in").addEventListener("input", run); root.querySelector("#tk-price").addEventListener("input", run);
    run();
  }

  /* ======================================================================
     Skip-gram context window
     ====================================================================== */
  function skipgram() {
    var SENT = "the brave hobbit carried the ring across the dark land".split(" ");
    var NEG = ["potato", "laptop", "kafka", "violin", "glacier", "taxes", "pizza", "jenkins"];
    var root = MK.mount("demo-skipgram",
      `<p class="demo-desc">Skip-gram generates its own training data from raw text: for each <b>center</b> word, every word inside the window becomes a <b style="color:var(--green)">positive (center, context)</b> pair. Random vocabulary words become <b style="color:var(--red)">negative</b> pairs. <b>Click a word</b> to make it the center, or press <b>Slide</b>.</p>
      <div class="demo-stage"><div class="sg-sent" id="sg-s"></div></div>
      <div class="mk-row" style="margin-top:12px"><div style="flex:1;min-width:220px">${MK.slider("sg-w", "window size", 1, 4, 1, 2)}</div><button class="btn primary" id="sg-slide" type="button">▶ Slide across sentence</button></div>
      <span class="lbl" style="margin-top:12px">Training pairs for this center word</span><div class="pairs" id="sg-p"></div>
      <div class="note-line" id="sg-note"></div>`);
    if (!root) return;
    var S = { c: 3, w: 2, total: 0 };
    function render() {
      root.querySelector("#sg-s").innerHTML = SENT.map(function (w, i) { var cls = i === S.c ? "c" : Math.abs(i - S.c) <= S.w ? "x" : ""; return '<span data-i="' + i + '" class="' + cls + '">' + w + "</span>"; }).join("");
      var pos = [], neg = [];
      for (var i = Math.max(0, S.c - S.w); i <= Math.min(SENT.length - 1, S.c + S.w); i++) if (i !== S.c) pos.push(SENT[i]);
      for (var k = 0; k < 3; k++) neg.push(NEG[(S.c * 3 + k) % NEG.length]);
      root.querySelector("#sg-p").innerHTML = pos.map(function (p) { return '<span class="pos">(' + SENT[S.c] + ", " + p + ") → 1</span>"; }).join("") + neg.map(function (p) { return '<span class="neg">(' + SENT[S.c] + ", " + p + ") → 0</span>"; }).join("");
      var tot = 0; for (var c = 0; c < SENT.length; c++) tot += Math.min(SENT.length - 1, c + S.w) - Math.max(0, c - S.w);
      root.querySelector("#sg-note").innerHTML = "This one 10-word sentence yields <b>" + tot + "</b> positive pairs with window " + S.w + ". A corpus of a billion words yields billions of training examples, with <b>zero human labeling</b>. Over training, \"hobbit\" and \"dwarf\" end up close because they keep the same company (\"brave\", \"carried\", \"the\").";
    }
    root.querySelector("#sg-s").addEventListener("click", function (e) { if (e.target.dataset.i != null) { S.c = +e.target.dataset.i; render(); } });
    MK.bind(root, "sg-w", null, function (v) { S.w = v; render(); });
    var tm; root.querySelector("#sg-slide").addEventListener("click", function () { clearInterval(tm); S.c = 0; render(); tm = setInterval(function () { S.c++; if (S.c >= SENT.length) { clearInterval(tm); S.c = SENT.length - 1; } render(); }, 650); });
    render();
  }

  /* ======================================================================
     Embedding explorer (hand-crafted semantic vectors + PCA projection)
     ====================================================================== */
  var DIMS = 16;
  function V(spec) { var v = new Array(DIMS).fill(0); Object.keys(spec).forEach(function (k) { v[+k] = spec[k]; }); return v; }
  // dims: 0 person 1 gender(+m) 2 royal 3 young 4 fantasy-race 5 place 6 capital(vs country) 7 past-tense 8 verb
  // 9 france 10 italy 11 japan 12 germany 13 walk 14 swim 15 run
  var EMB = {
    king: [V({ 0: 1, 1: 1, 2: 1 }), "royalty"], queen: [V({ 0: 1, 1: -1, 2: 1 }), "royalty"], prince: [V({ 0: 1, 1: 1, 2: 1, 3: 1 }), "royalty"], princess: [V({ 0: 1, 1: -1, 2: 1, 3: 1 }), "royalty"],
    man: [V({ 0: 1, 1: 1 }), "people"], woman: [V({ 0: 1, 1: -1 }), "people"], boy: [V({ 0: 1, 1: 1, 3: 1 }), "people"], girl: [V({ 0: 1, 1: -1, 3: 1 }), "people"],
    hobbit: [V({ 0: 0.7, 4: 1, 3: 0.3, 1: 0.2 }), "races"], elf: [V({ 0: 0.7, 4: 1.1, 2: 0.3 }), "races"], dwarf: [V({ 0: 0.7, 4: 1, 1: 0.5 }), "races"], wizard: [V({ 0: 0.8, 4: 0.9, 1: 0.6, 2: 0.2 }), "races"],
    shire: [V({ 5: 1, 4: 0.6, 3: 0.2 }), "places"], mordor: [V({ 5: 1, 4: 0.7, 1: 0.2 }), "places"], rivendell: [V({ 5: 1, 4: 0.8, 2: 0.2 }), "places"], gondor: [V({ 5: 1, 4: 0.5, 2: 0.5 }), "places"],
    france: [V({ 5: 1, 9: 1.2 }), "geography"], paris: [V({ 5: 1, 6: 1, 9: 1.2 }), "geography"], italy: [V({ 5: 1, 10: 1.2 }), "geography"], rome: [V({ 5: 1, 6: 1, 10: 1.2 }), "geography"],
    japan: [V({ 5: 1, 11: 1.2 }), "geography"], tokyo: [V({ 5: 1, 6: 1, 11: 1.2 }), "geography"], germany: [V({ 5: 1, 12: 1.2 }), "geography"], berlin: [V({ 5: 1, 6: 1, 12: 1.2 }), "geography"],
    walk: [V({ 8: 1, 13: 1.2 }), "verbs"], walked: [V({ 8: 1, 7: 1, 13: 1.2 }), "verbs"], swim: [V({ 8: 1, 14: 1.2 }), "verbs"], swam: [V({ 8: 1, 7: 1, 14: 1.2 }), "verbs"], run: [V({ 8: 1, 15: 1.2 }), "verbs"], ran: [V({ 8: 1, 7: 1, 15: 1.2 }), "verbs"]
  };
  (function noise() { var r = MK.rng(42); Object.keys(EMB).forEach(function (w) { EMB[w][0] = EMB[w][0].map(function (x) { return x + MK.randn(r) * 0.06; }); }); })();
  var GROUPS = ["royalty", "people", "races", "places", "geography", "verbs"];
  function vcos(a, b) { var d = 0, na = 0, nb = 0; for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb); }
  function pca2(vs) {
    var n = vs.length, d = vs[0].length, m = new Array(d).fill(0); vs.forEach(function (v) { v.forEach(function (x, i) { m[i] += x / n; }); });
    var X = vs.map(function (v) { return v.map(function (x, i) { return x - m[i]; }); }), C = [];
    for (var i = 0; i < d; i++) { C.push(new Array(d).fill(0)); for (var j = 0; j < d; j++) { var s = 0; X.forEach(function (x) { s += x[i] * x[j]; }); C[i][j] = s / n; } }
    function power(Cm, avoid) { var v = new Array(d).fill(0).map(function (_, k) { return Math.sin(k + 1); }); for (var it = 0; it < 200; it++) { var nv = new Array(d).fill(0); for (var a = 0; a < d; a++) for (var b = 0; b < d; b++) nv[a] += Cm[a][b] * v[b]; if (avoid) { var p = 0; for (a = 0; a < d; a++) p += nv[a] * avoid[a]; for (a = 0; a < d; a++) nv[a] -= p * avoid[a]; } var nn = Math.hypot.apply(null, nv); v = nv.map(function (x) { return x / nn; }); } return v; }
    var p1 = power(C), p2 = power(C, p1);
    return { m: m, p: [p1, p2], proj: function (v) { var c = v.map(function (x, i) { return x - m[i]; }); return [c.reduce(function (s, x, i) { return s + x * p1[i]; }, 0), c.reduce(function (s, x, i) { return s + x * p2[i]; }, 0)]; } };
  }
  function emb() {
    var root = MK.mount("demo-emb",
      `<p class="demo-desc">30 words embedded in a 16-dimensional space, projected to 2-D with a fixed linear projection (linear projections keep analogy parallelograms parallel). <b>Click a word</b> to see its nearest neighbors by cosine similarity. Or run an <b>analogy</b>: A − B + C, and the result is the nearest word to the computed point. <i class="muted">(Vectors are hand-crafted to behave like trained embeddings; real ones have 300–4096 dimensions.)</i></p>
      <div class="mk-row"><select id="em-a" style="width:auto"></select><span class="mat-op" style="font-size:18px">−</span><select id="em-b" style="width:auto"></select><span class="mat-op" style="font-size:18px">+</span><select id="em-c" style="width:auto"></select><button class="btn primary" id="em-go" type="button">= ?</button></div>
      <div class="chips" id="em-pre" style="margin-top:8px"></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="em-cv"></canvas></div>
      <div class="demo-controls" style="margin-top:0"><div class="note-line" id="em-res" style="margin-top:0">Pick an analogy or click a word.</div><span class="lbl">Nearest neighbors</span><div class="bars" id="em-nn"></div>
      <div class="mk-legend" id="em-leg"></div></div></div>`);
    if (!root) return;
    // fixed linear projection 16-D -> 2-D (linear maps preserve analogy parallelograms)
    var DIR = [[-0.2, 1.0], [0, -0.5], [0.9, 0], [0.45, -0.25], [-1.4, 0.45], [-0.6, -1.8], [0.25, -0.55], [0.5, 0.4], [3.0, 2.3], [0.9, 0.35], [1.5, -0.3], [2.1, 0.35], [2.7, -0.3], [-0.6, 0], [0, 0.55], [0.6, 0]];
    var P = { proj: function (v) { var x = 0, y = 0; for (var i = 0; i < DIMS; i++) { x += v[i] * DIR[i][0]; y += v[i] * DIR[i][1]; } return [x, y]; } };
    var W = Object.keys(EMB), XY = {}, S = { sel: "king", an: null }; void pca2;
    W.forEach(function (w) { XY[w] = P.proj(EMB[w][0]); });
    ["#em-a", "#em-b", "#em-c"].forEach(function (id, k) { var s = root.querySelector(id); s.innerHTML = W.map(function (w) { return "<option>" + w + "</option>"; }).join(""); s.value = ["king", "man", "woman"][k]; });
    root.querySelector("#em-leg").innerHTML = GROUPS.map(function (g, i) { return '<span><i style="background:' + MK.cls(i) + '"></i>' + g + "</span>"; }).join("");
    var M;
    var api = OG.canvas(root.querySelector("#em-cv"), function (ctx, w, h) {
      var pal = OG.palette(), xs = W.map(function (k) { return XY[k][0]; }), ys = W.map(function (k) { return XY[k][1]; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), px = (x1 - x0) * 0.12, py = (y1 - y0) * 0.12;
      M = MK.mapper(w, h, x0 - px, x1 + px, y0 - py, y1 + py);
      if (S.sel) nn(EMB[S.sel][0], [S.sel]).slice(0, 4).forEach(function (o) { MK.line(ctx, M.X(XY[S.sel][0]), M.Y(XY[S.sel][1]), M.X(XY[o.w][0]), M.Y(XY[o.w][1]), pal.phaseA(.5), 1.5, [4, 3]); });
      if (S.an) {
        var A = XY[S.an.a], B = XY[S.an.b], C = XY[S.an.c], R = P.proj(S.an.v), D = XY[S.an.best];
        OG.arrow(ctx, M.X(B[0]), M.Y(B[1]), M.X(A[0]), M.Y(A[1]), pal.violet, 2, 9);
        OG.arrow(ctx, M.X(C[0]), M.Y(C[1]), M.X(R[0]), M.Y(R[1]), pal.violet, 2, 9);
        MK.dot(ctx, M.X(R[0]), M.Y(R[1]), 9, null, pal.text); MK.line(ctx, M.X(R[0]), M.Y(R[1]), M.X(D[0]), M.Y(D[1]), pal.text, 1, [2, 3]);
      }
      W.forEach(function (k) { var g = GROUPS.indexOf(EMB[k][1]), hi = k === S.sel || (S.an && k === S.an.best); MK.dot(ctx, M.X(XY[k][0]), M.Y(XY[k][1]), hi ? 7 : 4.5, MK.cls(g), pal.bg, hi ? MK.cls(g) : null); MK.text(ctx, k, M.X(XY[k][0]) + 7, M.Y(XY[k][1]) - 7, hi ? pal.text : pal.text2, pal, "left", hi ? 700 : 500, 11); });
    }, { height: 400 });
    function nn(v, excl) { return W.filter(function (w) { return excl.indexOf(w) < 0; }).map(function (w) { return { w: w, s: vcos(v, EMB[w][0]) }; }).sort(function (a, b) { return b.s - a.s; }); }
    function showNN(v, excl) { root.querySelector("#em-nn").innerHTML = nn(v, excl).slice(0, 5).map(function (o) { return '<div class="bar-row"><span class="name">' + o.w + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.max(0, o.s) * 100 + '%"></div></div><span class="val">' + o.s.toFixed(3) + "</span></div>"; }).join(""); }
    function analogy(a, b, c) {
      var v = EMB[a][0].map(function (x, i) { return x - EMB[b][0][i] + EMB[c][0][i]; }), r = nn(v, [a, b, c]);
      S.an = { a: a, b: b, c: c, v: v, best: r[0].w }; S.sel = null;
      root.querySelector("#em-res").innerHTML = "<b>" + a + "</b> − <b>" + b + "</b> + <b>" + c + "</b> ≈ <b style='color:var(--phase);font-size:18px'>" + r[0].w + "</b> (cosine " + r[0].s.toFixed(3) + ")";
      showNN(v, [a, b, c]); api.redraw();
    }
    root.querySelector("#em-go").addEventListener("click", function () { analogy(root.querySelector("#em-a").value, root.querySelector("#em-b").value, root.querySelector("#em-c").value); });
    MK.chips(root.querySelector("#em-pre"), [["king", "man", "woman"], ["paris", "france", "italy"], ["walked", "walk", "swim"], ["princess", "girl", "boy"], ["tokyo", "japan", "germany"]].map(function (t) { return { label: t[0] + " − " + t[1] + " + " + t[2], value: t }; }), null, function (t) { ["#em-a", "#em-b", "#em-c"].forEach(function (id, k) { root.querySelector(id).value = t[k]; }); analogy(t[0], t[1], t[2]); });
    var cv = root.querySelector("#em-cv"); cv.style.cursor = "pointer";
    cv.addEventListener("click", function (e) { var p = OG.pointer(cv, e), best = null, bd = 1e9; W.forEach(function (w) { var d = Math.hypot(M.X(XY[w][0]) - p.x, M.Y(XY[w][1]) - p.y); if (d < bd) { bd = d; best = w; } }); if (bd < 30) { S.sel = best; S.an = null; root.querySelector("#em-res").innerHTML = "Neighbors of <b>" + best + "</b>: notice they come from the same semantic group."; showNN(EMB[best][0], [best]); api.redraw(); } });
    showNN(EMB.king[0], ["king"]);
  }

  /* ======================================================================
     Contextual embeddings ("bank")
     ====================================================================== */
  function context() {
    var LEX = { river: [-1, 0.6], water: [-0.9, 0.8], fish: [-1, 0.3], fishing: [-1, 0.4], grassy: [-0.8, 0.9], sat: [-0.5, 0.5], muddy: [-0.9, 0.5], stream: [-1, 0.7], boat: [-0.8, 0.2], shore: [-0.95, 0.6],
      money: [1, 0.5], loan: [1, 0.3], account: [1, 0.6], robbed: [0.8, -0.2], deposit: [1, 0.4], cash: [0.9, 0.5], interest: [0.9, 0.2], manager: [0.7, 0.4], vault: [0.8, 0.1], savings: [1, 0.6], blood: [0.3, -0.8], data: [0.4, -0.6], memory: [0.3, -0.7] };
    var SENTS = ["She sat on the grassy river bank", "Fish swam near the muddy bank of the stream", "The boat drifted to the bank", "He took a loan from the bank", "Robbers emptied the bank vault", "I opened a savings account at the bank", "The blood bank needs donors", "Store it in the memory bank"];
    var root = MK.mount("demo-context",
      `<p class="demo-desc">A <b>static</b> model gives "bank" one point (✕ in the middle): an awkward average of all its meanings. A <b>contextual</b> model mixes in information from the surrounding words, the way attention does, so each occurrence moves toward its real meaning. Type your own sentence containing "bank". <i class="muted">(Toy 2-D illustration of what transformers do in hundreds of dimensions.)</i></p>
      <div class="mk-row"><input type="text" id="cx-in" value="We went fishing by the bank of the river" style="flex:1;min-width:240px"><button class="btn primary" id="cx-add" type="button">Embed sentence</button></div>
      <div class="demo-split" style="margin-top:12px"><div class="demo-stage"><canvas id="cx-cv"></canvas></div><div class="demo-controls" style="margin-top:0"><div class="bars" id="cx-list"></div><div class="note-line" id="cx-note"></div></div></div>`);
    if (!root) return;
    var pts = [];
    function embed(s) {
      var ws = words(s), ctxv = [0, 0], n = 0;
      ws.forEach(function (w) { if (LEX[w]) { ctxv[0] += LEX[w][0]; ctxv[1] += LEX[w][1]; n++; } });
      if (n) { ctxv[0] /= n; ctxv[1] /= n; }
      return { s: s, v: [0.25 * 0 + 0.75 * ctxv[0], 0.25 * 0 + 0.75 * ctxv[1]], known: n };
    }
    SENTS.forEach(function (s) { pts.push(embed(s)); });
    var api = OG.canvas(root.querySelector("#cx-cv"), function (ctx, w, h) {
      var pal = OG.palette(), P = MK.squareMapper(w, h, 1.1); MK.grid(ctx, P, 0.5, pal);
      MK.text(ctx, "🌊 nature / rivers", P.X(-0.85), P.Y(1.0), MK.cls(0), pal, "center", 700); MK.text(ctx, "💰 finance", P.X(0.85), P.Y(1.0), MK.cls(2), pal, "center", 700); MK.text(ctx, "🩸💾 storage / reserve", P.X(0.35), P.Y(-0.95), MK.cls(3), pal, "center", 700);
      pts.forEach(function (p, i) { var col = p.v[1] < -0.2 ? MK.cls(3) : p.v[0] < 0 ? MK.cls(0) : MK.cls(2); MK.line(ctx, P.X(0), P.Y(0), P.X(p.v[0]), P.Y(p.v[1]), pal.faint, 1, [3, 3]); MK.dot(ctx, P.X(p.v[0]), P.Y(p.v[1]), i === pts.length - 1 && pts.length > SENTS.length ? 8 : 6, col, pal.bg, col); MK.text(ctx, "bank" + (i + 1), P.X(p.v[0]) + 9, P.Y(p.v[1]) - 9, pal.text2, pal, "left", 500, 10.5); });
      var x = P.X(0), y = P.Y(0); ctx.strokeStyle = pal.text; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y + 8); ctx.moveTo(x + 8, y - 8); ctx.lineTo(x - 8, y + 8); ctx.stroke();
      MK.text(ctx, "static 'bank'", x + 12, y + 14, pal.text, pal, "left", 700, 11);
    }, { height: 340 });
    function list() {
      root.querySelector("#cx-list").innerHTML = pts.map(function (p, i) { return '<div style="font-size:13px;color:var(--text-2);padding:4px 0"><b class="mono" style="color:var(--text)">bank' + (i + 1) + "</b> · " + OG.esc(p.s).replace(/bank/i, "<b>bank</b>") + "</div>"; }).join("");
      var last = pts[pts.length - 1];
      root.querySelector("#cx-note").innerHTML = last.known ? "Same word, different vectors: the context words pulled each \"bank\" toward its meaning." : "None of the context words are in this toy lexicon, so the vector stays near the ambiguous center. Real models know far more words.";
      api.redraw();
    }
    root.querySelector("#cx-add").addEventListener("click", function () { var s = root.querySelector("#cx-in").value; if (!/bank/i.test(s)) { OG.toast('Include the word "bank" in your sentence'); return; } pts.push(embed(s)); if (pts.length > 14) pts.splice(SENTS.length, 1); list(); });
    list();
  }

  /* ======================================================================
     N-gram language model
     ====================================================================== */
  function ngram() {
    var TEXT = "the hobbit walked to the shire . the hobbit carried the ring . the wizard walked to the mountain . the ring was heavy . the wizard carried a staff . the dwarf walked into the mine . the elf walked into the forest . the hobbit was tired . the ring was golden . the dwarf carried an axe . the elf carried a bow . the wizard was wise . the hobbit walked into the forest . the ring was dangerous . the elf was ancient . the dwarf was stubborn . the hobbit ate a second breakfast . the wizard spoke to the hobbit . the elf spoke to the wizard . the shire was green and quiet .";
    var root = MK.mount("demo-ngram",
      `<p class="demo-desc">Trained on 20 short original sentences. Choose a <b>bigram</b> (1 word of context) or <b>trigram</b> (2 words) model. The chart shows the model's probability distribution for the <b>next word</b> given the current context. Press <b>Next word</b> to sample one, or <b>Generate</b> a whole sentence. Notice how it produces locally plausible but globally aimless text, with no long-range memory.</p>
      <div class="mk-row"><div class="chips" id="ng-n"></div><div style="flex:1;min-width:200px">${MK.slider("ng-t", "temperature", 0.1, 2, 0.1, 1, f2)}</div></div>
      <div class="gen-out" id="ng-out" style="margin-top:12px"></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" id="ng-1" type="button">Next word →</button><button class="btn" id="ng-gen" type="button">✨ Generate sentence</button><button class="btn" id="ng-r" type="button">↺ Restart</button></div>
      <span class="lbl" style="margin-top:14px" id="ng-ctx"></span><div class="bars" id="ng-dist"></div>`);
    if (!root) return;
    var toks = TEXT.split(" "), S = { n: 2, T: 1, out: ["the"] }, C2 = {}, C3 = {};
    for (var i = 0; i < toks.length - 1; i++) { var a = toks[i], b = toks[i + 1]; (C2[a] = C2[a] || {})[b] = (C2[a][b] || 0) + 1; if (i < toks.length - 2) { var k = a + " " + b; (C3[k] = C3[k] || {})[toks[i + 2]] = (C3[k][toks[i + 2]] || 0) + 1; } }
    function dist() {
      var o = S.out, ctx = S.n === 3 && o.length >= 2 ? o.slice(-2).join(" ") : o[o.length - 1], tab = S.n === 3 && o.length >= 2 ? C3[ctx] : C2[ctx];
      if (!tab) { tab = C2[o[o.length - 1]] || { ".": 1 }; ctx = o[o.length - 1]; }
      var tot = 0; Object.keys(tab).forEach(function (w) { tot += tab[w]; });
      var items = Object.keys(tab).map(function (w) { return { w: w, p: tab[w] / tot, c: tab[w] }; });
      var z = items.map(function (it) { return Math.pow(it.p, 1 / S.T); }), zs = z.reduce(function (x, y) { return x + y; }, 0);
      items.forEach(function (it, i) { it.q = z[i] / zs; }); items.sort(function (x, y) { return y.q - x.q; });
      return { ctx: ctx, items: items, tot: tot };
    }
    function render() {
      var d = dist();
      root.querySelector("#ng-out").innerHTML = S.out.map(function (w, i) { return i === S.out.length - 1 ? "<b>" + w + "</b>" : w; }).join(" ").replace(/ \./g, ".");
      root.querySelector("#ng-ctx").innerHTML = "P(next | <code>" + OG.esc(d.ctx) + "</code>) = count(" + OG.esc(d.ctx) + " → w) / " + d.tot + (S.T !== 1 ? " · reshaped by temperature" : "");
      root.querySelector("#ng-dist").innerHTML = d.items.slice(0, 8).map(function (it) { return '<div class="bar-row"><span class="name">' + it.w + '</span><div class="bar-track"><div class="bar-fill" style="width:' + it.q * 100 + '%"></div></div><span class="val">' + (it.q * 100).toFixed(0) + "%</span></div>"; }).join("");
    }
    function step() {
      var d = dist(), r = Math.random(), acc = 0, pick = d.items[0].w;
      for (var i = 0; i < d.items.length; i++) { acc += d.items[i].q; if (r <= acc) { pick = d.items[i].w; break; } }
      if (S.out[S.out.length - 1] === ".") S.out = ["the"]; else S.out.push(pick);
      if (S.out.length > 40) S.out = S.out.slice(-40);
      render(); return pick;
    }
    MK.chips(root.querySelector("#ng-n"), [{ label: "bigram (n=2)", value: 2 }, { label: "trigram (n=3)", value: 3 }], 2, function (v) { S.n = v; render(); });
    MK.bind(root, "ng-t", f2, function (v) { S.T = v; render(); });
    root.querySelector("#ng-1").addEventListener("click", step);
    var tm; root.querySelector("#ng-gen").addEventListener("click", function () { clearInterval(tm); S.out = ["the"]; render(); var k = 0; tm = setInterval(function () { var w = step(); k++; if (w === "." || k > 20) clearInterval(tm); }, 260); });
    root.querySelector("#ng-r").addEventListener("click", function () { clearInterval(tm); S.out = ["the"]; render(); });
    render();
  }
})();
