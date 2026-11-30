"""Find every place a time-sensitive fact is used, and keep "as of" dates current.

Run:  python tools/check_facts.py            report occurrences, stamp pages, regenerate the facts table
      python tools/check_facts.py --stale 180 also list facts whose as_of date is older than 180 days
      python tools/check_facts.py --fact price-opus   show every line that mentions one fact

What it does:
  1. Searches all pages for each fact's patterns (tools/facts.json) and prints where they occur.
  2. Sets data-asof="YYYY-MM" on the <body> of each page that uses time-sensitive facts;
     core.js turns that into a "Facts as of …" chip linking to changes.html.
  3. Rewrites the facts table in changes.html between the FACTS:BEGIN / FACTS:END markers.
"""
import datetime
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def pages():
    out = sorted(glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "phases", "*.html")))
    return [p for p in out if os.path.basename(p) != "changes.html"]


def main():
    args = sys.argv[1:]
    facts = json.load(open(os.path.join(ROOT, "tools", "facts.json"), encoding="utf8"))["facts"]
    only = args[args.index("--fact") + 1] if "--fact" in args else None
    usage = {f["id"]: {} for f in facts}
    page_asof = {}
    for p in pages():
        rel = os.path.relpath(p, ROOT).replace(os.sep, "/")
        lines = open(p, encoding="utf8").read().split("\n")
        for f in facts:
            rx = re.compile("|".join(f["patterns"]))
            hits = [(i + 1, l.strip()) for i, l in enumerate(lines) if rx.search(l)]
            if hits:
                usage[f["id"]][rel] = hits
                page_asof[rel] = max(page_asof.get(rel, ""), f["as_of"][:7])
    # 1. report
    for f in facts:
        if only and f["id"] != only:
            continue
        files = usage[f["id"]]
        total = sum(len(v) for v in files.values())
        print("%-20s %-10s %3d lines in %2d files   %s" % (f["id"], f["as_of"], total, len(files), f["value"]))
        if only:
            for rel, hits in files.items():
                for n, line in hits:
                    print("    %s:%d  %s" % (rel, n, re.sub(r"<[^>]+>", "", line)[:140]))
    # stale facts
    if "--stale" in args:
        days = int(args[args.index("--stale") + 1])
        today = datetime.date.today()
        stale = [f for f in facts if (today - datetime.date.fromisoformat(f["as_of"])).days > days]
        print("\nfacts older than %d days: %s" % (days, ", ".join(f["id"] for f in stale) or "none"))
    # 2. stamp pages
    for p in pages():
        rel = os.path.relpath(p, ROOT).replace(os.sep, "/")
        src = open(p, encoding="utf8", newline="").read()
        m = re.search(r"<body([^>]*)>", src)
        if not m:
            continue
        attrs = re.sub(r'\s*data-asof="[^"]*"', "", m.group(1))
        if rel in page_asof:
            attrs += ' data-asof="%s"' % page_asof[rel]
        new = src[: m.start()] + "<body" + attrs + ">" + src[m.end():]
        if new != src:
            open(p, "w", encoding="utf8", newline="").write(new)
    # 3. facts table in changes.html
    ch = os.path.join(ROOT, "changes.html")
    if os.path.exists(ch):
        rows = []
        for f in facts:
            files = usage[f["id"]]
            where = ", ".join(sorted({re.sub(r"^phases/|\.html$", "", r) for r in files})) or "not used"
            rows.append("      <tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td class=\"small\">%s</td></tr>" % (
                html.escape(f["label"]), html.escape(f["value"]), f["as_of"], html.escape(f["source"]), html.escape(where)))
        table = "\n".join(rows)
        src = open(ch, encoding="utf8", newline="").read()
        new, n = re.subn(r"<!-- FACTS:BEGIN -->.*?<!-- FACTS:END -->", lambda m: "<!-- FACTS:BEGIN -->\n" + table + "\n      <!-- FACTS:END -->", src, flags=re.S)
        if n != 1:
            print("WARNING: FACTS markers not found in changes.html")
        open(ch, "w", encoding="utf8", newline="").write(new)
    print("\npages stamped with data-asof: %d" % len(page_asof))


if __name__ == "__main__":
    main()
