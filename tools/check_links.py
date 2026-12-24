"""Check every internal link and anchor in The One Guide.

Run:  python tools/check_links.py
Checks href="...html#anchor" links in all pages, data-e="<phaseId>#anchor" elective links (cheatsheet),
and the [phaseId, "anchor"] references inside glossary.html and map.html data.
"""
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ids_of(path):
    return set(re.findall(r'id="([^"]+)"', open(path, encoding="utf8").read()))


def main():
    pages = glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "phases", "*.html"))
    ids = {os.path.normpath(p): ids_of(p) for p in pages}
    by_phase = {}
    for p in pages:
        m = re.search(r'data-phase="(\d+)"', open(p, encoding="utf8").read())
        if m:
            by_phase[int(m.group(1))] = ids[os.path.normpath(p)]
    core = open(os.path.join(ROOT, "assets", "js", "core.js"), encoding="utf8").read()
    guide_keys = set(re.findall(r'\{ key: "([a-z0-9]+)", name:', core))   # OG.GUIDES
    bad = []
    for p in pages:
        src = open(p, encoding="utf8").read()
        base = os.path.dirname(p)
        for target, anchor in re.findall(r'href="([^"#:]+\.html)(?:#([^"]*))?"', src):
            t = os.path.normpath(os.path.join(base, target))
            if t not in ids:
                bad.append((os.path.relpath(p, ROOT), target, "missing file"))
            elif anchor and os.path.basename(t) == "interview.html" and re.fullmatch(r"p-\d+", anchor):
                if int(anchor[2:]) not in by_phase:   # a route that selects one chapter's questions: the chapter must exist
                    bad.append((os.path.relpath(p, ROOT), target + "#" + anchor, "no such chapter"))
            elif anchor and os.path.basename(t) == "interview.html" and re.fullmatch(r"g-[a-z0-9]+", anchor):
                if anchor[2:] not in guide_keys:   # a route that selects one guide's questions: the guide must exist
                    bad.append((os.path.relpath(p, ROOT), target + "#" + anchor, "no such guide"))
            elif anchor and anchor not in ids[t]:
                bad.append((os.path.relpath(p, ROOT), target + "#" + anchor, "missing anchor"))
        for ph, anchor in re.findall(r'data-e="(\d+)#([^"]+)"', src):
            if anchor not in by_phase.get(int(ph), set()):
                bad.append((os.path.relpath(p, ROOT), ph + "#" + anchor, "missing elective anchor"))
        if os.path.basename(p) in ("glossary.html", "map.html"):
            for ph, anchor in re.findall(r', (\d+), "([a-z0-9-]+)"\]', src) + re.findall(r'\[(\d+), "([a-z0-9-]+)", "', src):
                if anchor not in by_phase.get(int(ph), set()):
                    bad.append((os.path.relpath(p, ROOT), ph + "#" + anchor, "missing data anchor"))
    print("pages checked: %d; problems: %d" % (len(pages), len(bad)))
    for b in bad:
        print("  ", b)


if __name__ == "__main__":
    main()
