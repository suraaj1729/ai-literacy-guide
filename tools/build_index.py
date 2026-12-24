"""Build the offline search index and the flashcard deck for The One Guide.

Run after editing any page:  python tools/build_index.py
Writes:
  assets/js/search-index.js   window.OG_SEARCH = [...]   (loaded on demand by the search dialog)
  assets/js/cards-data.js     window.OG_CARDS  = [...]   (used by review.html)
  assets/js/pow-data.js       window.OG_POW    = [...]   (the proof-of-work briefs, used by proof.html)
  assets/js/interview-data.js window.OG_IV     = [...]   (the chapters' interview questions, used by interview.html)
The guide works from file://, where pages can't read each other, so these data files are prebuilt.
"""
import html
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_TEXT = 1800  # characters of body text kept per searchable chunk


def clean(fragment):
    fragment = re.sub(r"<script.*?</script>|<style.*?</style>", " ", fragment, flags=re.S)
    fragment = re.sub(r'<div class="quiz".*?</div>\s*</div>\s*</div>', " ", fragment, flags=re.S)
    fragment = re.sub(r'<div class="demo-body"[^>]*></div>', " ", fragment)
    fragment = re.sub(r"<[^>]+>", " ", fragment)
    text = html.unescape(fragment)
    text = re.sub(r"\\\(|\\\)|\$\$", " ", text)      # drop math delimiters, keep the LaTeX source words
    return re.sub(r"\s+", " ", text).strip()


def page_label(path, src):
    m = re.search(r"<title>(.*?)</title>", src, flags=re.S)
    title = html.unescape(m.group(1)).replace(" — The One Guide", "").strip() if m else os.path.basename(path)
    return title


def chunks_for(path, rel):
    src = open(path, encoding="utf8").read()
    label = page_label(path, src)
    main = src.split('<main class="content"', 1)[-1] if '<main class="content"' in src else src
    # split at headings that carry an id (h2 sections use the section id)
    out = []
    parts = re.split(r'(<section class="section[^"]*"(?: id="[^"]*")?>|<h3 id="[^"]+">.*?</h3>|<h4>.*?</h4>)', main, flags=re.S)
    cur_h2, cur_anchor, cur_title = "", "", label
    buf = []

    def flush():
        text = clean(" ".join(buf))
        if len(text) > 60:
            out.append({"p": label, "t": cur_title, "u": rel + ("#" + cur_anchor if cur_anchor else ""), "x": text[:MAX_TEXT]})

    for part in parts:
        sec = re.match(r'<section class="section[^"]*"(?: id="([^"]*)")?>', part)
        h3 = re.match(r'<h3 id="([^"]+)">(.*?)</h3>', part, flags=re.S)
        h4 = re.match(r"<h4>(.*?)</h4>", part, flags=re.S)
        if sec:
            flush(); buf = []
            cur_anchor = sec.group(1) or cur_anchor
            cur_h2 = ""
            cur_title = label
        elif h3:
            flush(); buf = []
            cur_anchor, cur_title = h3.group(1), clean(h3.group(2))
        elif h4:
            flush(); buf = []
            cur_title = clean(h4.group(1))
        else:
            h2 = re.search(r"<h2>(.*?)</h2>", part, flags=re.S)
            if h2 and not buf:
                cur_title = clean(h2.group(1))
            buf.append(part)
    flush()
    return out


def clean_card(fragment):
    """Like clean(), but keeps the math delimiters so review.html can typeset the formula."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", fragment))
    return re.sub(r"\s+", " ", text).strip()


def cards_for(path, phase_id):
    src = open(path, encoding="utf8").read()
    cards = re.findall(r'<div class="flash" data-front="([^"]*)">(.*?)</div>', src, flags=re.S)
    return [{"id": "%s-%d" % (phase_id, i), "p": phase_id, "f": html.unescape(f), "b": clean_card(b)} for i, (f, b) in enumerate(cards)]


POW_KEYS = {"What to build.": "intro", "Quality bar.": "q", "How to publish.": "pub", "How to use it in an interview.": "iv", "Time.": "time"}


def pow_for(path, phase_id):
    """The chapter's proof-of-work brief, if it has one: the deliverables and the four notes that follow them."""
    src = open(path, encoding="utf8").read()
    m = re.search(r'<h3 id="proof-of-work">(.*?)</h3>\s*<div class="callout key"><span class="callout-title">Proof of work[^<]*</span>(.*?)</div>', src, flags=re.S)
    if not m:
        return None
    body = m.group(2)
    ol = re.search(r"<ol>(.*?)</ol>", body, flags=re.S)
    items = [re.sub(r"\s+", " ", li).strip() for li in re.findall(r"<li>(.*?)</li>", ol.group(1), flags=re.S)] if ol else []
    assert items and "<a " not in body, "unexpected proof-of-work markup in " + path
    out = {"p": phase_id, "t": re.sub(r"^Proof of work:\s*", "", clean_card(m.group(1))), "items": items}
    for label, rest in re.findall(r"<p><b>(.*?)</b>\s*(.*?)</p>", body, flags=re.S):
        if label in POW_KEYS:
            out[POW_KEYS[label]] = re.sub(r"\s+", " ", rest).strip()
    return out


IV_KINDS = {"explain": "Explain", "numbers": "Numbers", "judgement": "Judgement", "design": "Design"}


def iv_for(path, phase_id):
    """The chapter's interview questions: kind, question, model answer and what a strong answer shows."""
    src = open(path, encoding="utf8").read()
    m = re.search(r'<h3 id="interview">.*?<div class="iv-set">(.*?)</div><!-- /iv-set -->', src, flags=re.S)
    if not m:
        return []
    out = []
    for i, (kind, label, q, body) in enumerate(re.findall(
            r'<details class="ivq" id="iv-\d+-\d+" data-k="(\w+)"><summary><span class="iv-k">([^<]*)</span>(.*?)</summary>\s*<div class="iv-a">(.*?)</div></details>', m.group(1), flags=re.S)):
        assert IV_KINDS.get(kind) == label and "<div" not in body, "unexpected interview markup in %s, question %d" % (path, i + 1)
        look = re.search(r'<p class="iv-look"><b>What a strong answer shows\.</b>\s*(.*?)</p>', body, flags=re.S)
        assert look, "no 'what a strong answer shows' in %s, question %d" % (path, i + 1)
        out.append({"p": phase_id, "id": "%d-%d" % (phase_id, i + 1), "k": kind, "q": re.sub(r"\s+", " ", q).strip(),
                    "a": re.sub(r"\s+", " ", body[:look.start()]).strip(), "l": re.sub(r"\s+", " ", look.group(1)).strip()})
    assert len(out) == m.group(1).count('<details class="ivq"'), "an interview question in %s did not parse" % path
    return out


def main():
    pages = [("index.html", "index.html"), ("map.html", "map.html"), ("glossary.html", "glossary.html"), ("cheatsheet.html", "cheatsheet.html"), ("changes.html", "changes.html"), ("projects.html", "projects.html")]
    phase_files = sorted(f for f in os.listdir(os.path.join(ROOT, "phases")) if f.endswith(".html"))
    pages += [(os.path.join("phases", f), "phases/" + f) for f in phase_files]
    index, cards, briefs, ivs = [], [], [], []
    for path, rel in pages:
        full = os.path.join(ROOT, path)
        if not os.path.exists(full):
            continue
        if rel in ("map.html", "glossary.html"):
            continue  # their content lives in JS data; the pages have their own search
        index.extend(chunks_for(full, rel))
        m = re.search(r'data-phase="(\d+)"', open(full, encoding="utf8").read())
        if m:
            cards.extend(cards_for(full, int(m.group(1))))
            brief = pow_for(full, int(m.group(1)))
            if brief:
                briefs.append(brief)
            ivs.extend(iv_for(full, int(m.group(1))))
    order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 17, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41]  # ORDER in core.js (capstones after Phase 13), then the library guides
    cards.sort(key=lambda c: (order.index(c["p"]) if c["p"] in order else 100 + c["p"], int(c["id"].split("-")[1])))  # later guides by id
    briefs.sort(key=lambda b: b["p"])
    ivs.sort(key=lambda q: (order.index(q["p"]) if q["p"] in order else 100 + q["p"], int(q["id"].split("-")[1])))
    # glossary terms as individual entries
    gsrc = open(os.path.join(ROOT, "glossary.html"), encoding="utf8").read()
    gterms = []
    for term, defin, ph, anchor in re.findall(r'^\s+\["(.+?)", "(.*)", (\d+), "([^"]*)"\],?\s*$', gsrc, flags=re.M):
        index.append({"p": "Glossary", "t": term, "u": "glossary.html", "x": defin.replace('\\"', '"'), "g": [int(ph), anchor]})
        gterms.append([term, defin.replace('\\"', '"'), int(ph), anchor])
    js_dir = os.path.join(ROOT, "assets", "js")
    gvariants = glossary_variants(gterms)
    with open(os.path.join(js_dir, "glossary-data.js"), "w", encoding="utf8") as f:
        f.write("/* generated by tools/build_index.py from glossary.html — do not edit */\nwindow.OG_GLOSS="
                + json.dumps({"t": gterms, "v": gvariants}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(os.path.join(js_dir, "search-index.js"), "w", encoding="utf8") as f:
        f.write("/* generated by tools/build_index.py — do not edit */\nwindow.OG_SEARCH=" + json.dumps(index, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(os.path.join(js_dir, "cards-data.js"), "w", encoding="utf8") as f:
        f.write("/* generated by tools/build_index.py — do not edit */\nwindow.OG_CARDS=" + json.dumps(cards, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(os.path.join(js_dir, "pow-data.js"), "w", encoding="utf8") as f:
        f.write("/* generated by tools/build_index.py from the chapters' proof-of-work briefs — do not edit */\nwindow.OG_POW=" + json.dumps(briefs, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(os.path.join(js_dir, "interview-data.js"), "w", encoding="utf8") as f:
        f.write("/* generated by tools/build_index.py from the chapters' interview questions — do not edit */\nwindow.OG_IV=" + json.dumps(ivs, ensure_ascii=False, separators=(",", ":")) + ";\n")
    size = os.path.getsize(os.path.join(js_dir, "search-index.js"))
    print("search entries: %d (%.0f KB), flashcards: %d, glossary link variants: %d, proof-of-work briefs: %d (%d deliverables), interview questions: %d in %d chapters" % (
        len(index), size / 1024, len(cards), len(gvariants), len(briefs), sum(len(b["items"]) for b in briefs), len(ivs), len({q["p"] for q in ivs})))


# Glossary auto-linking: which phrases in the prose should link to which term.
# Ambiguous words (they mean different things in different phases) are never linked.
G_SKIP_TERMS = {
    "Agent", "Adapter", "Advisor (Spring AI)", "Bias (statistical)", "Variance (statistical)", "Memory (chat / agent)",
    "Pipeline (scikit-learn)", "Generator (Python)", "Workflow (vs agent)", "Compaction", "Cold start", "Position bias",
    "Regression", "Effort (API parameter)", "Assist / augment / automate", "Batch, mini-batch", "Attention (seq2seq)",
    "Query, key, value", "Streaming (SSE)", "Precision / recall",
}
G_SKIP_VARIANTS = {"ANN", "Batch", "Stream"}
G_KEEP_PARENS_WORDS = {  # descriptive long forms worth linking on their own
    "approximate nearest neighbor", "Byte-Pair Encoding", "convolutional neural network", "Direct Preference Optimization",
    "inverse document frequency", "Model Context Protocol", "mean reciprocal rank", "retrieval-augmented generation",
    "support vector machine", "function calling", "Population Stability Index",
}
G_EXTRA = {  # extra phrasings -> term
    "Precision / recall": ["precision and recall"], "Streaming (SSE)": ["SSE"], "N-gram model": ["n-gram"],
    "Query, key, value": ["queries, keys and values"],
}


def glossary_variants(terms):
    out, seen = [], set()

    def add(v, i):
        v = re.sub(r"\s+", " ", v).strip()
        if len(v) < 3 or v in G_SKIP_VARIANTS:
            return
        forms = [v]
        if "–" in v:
            forms.append(v.replace("–", "-"))
        if "'" in v:
            forms.append(v.replace("'", "’"))
        for f in forms:
            if f.lower() in seen:
                continue
            seen.add(f.lower())
            # acronyms and mixed-case names (BERT, ReAct, LoRA, vLLM, LangChain) match case-sensitively,
            # so the verb "react" never links to ReAct; ordinary words and phrases ignore case
            cs = 1 if any(re.search(r"[A-Z]", w[1:]) for w in re.split(r"[\s/]+", f)) else 0
            out.append([f, i, cs])

    for i, (term, _d, _p, _a) in enumerate(terms):
        for extra in G_EXTRA.get(term, []):
            add(extra, i)
        if term in G_SKIP_TERMS:
            continue
        parens = re.findall(r"\(([^)]*)\)", term)
        base = re.sub(r"\s*\([^)]*\)\s*", " ", term).strip()
        parts = [p.strip() for p in base.split(" / ")]
        # slash terms whose parts share words are spelled out explicitly
        if term == "L1 / L2 regularization":
            parts = ["L1 regularization", "L2 regularization"]
        elif term == "Residual connection / stream":
            parts = ["residual connection", "residual stream"]
        elif term == "Context precision / recall":
            parts = ["context precision", "context recall"]
        elif term == "Kafka partition / consumer group":
            parts = ["consumer group"]
        elif term == "Top-p / top-k sampling":
            parts = ["top-p sampling", "top-k sampling", "top-p"]  # bare "top-k" also means top-k retrieval
        elif term == "Text-to-speech (TTS) / neural codec":
            parts = ["text-to-speech", "neural codec"]
        elif term == "Pinball (quantile) loss":
            parts = ["pinball loss", "quantile loss"]
        for p in parts:
            add(p, i)
        for pv in parens:
            if pv in G_KEEP_PARENS_WORDS or (re.fullmatch(r"[A-Za-z0-9\-]+", pv) and len(re.findall(r"[A-Z]", pv)) >= 2):
                add(pv, i)
            elif pv in ("function calling", "re-ranker"):
                add(pv, i)
    out.sort(key=lambda r: -len(r[0]))
    return out


if __name__ == "__main__":
    main()
