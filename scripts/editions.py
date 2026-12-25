"""List the other editions of a book that Turath has, so you can pick the best one before translating.

Usage: python3 scripts/editions.py 12029

Finds books by the same author whose title shares its main words with this one (e.g. "طريق الهجرتين - ط الدار السلفية"
and "طريق الهجرتين - ط عطاءات العلم"), and prints each edition's editor, publisher and Turath's notes. It also says
whether another edition is already in content/. It doesn't decide which edition is better; see "Choose the edition"
in AGENTS.md.
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STOP = set("في من على إلى عن و ط ت ابن أبي بن لابن للنووي للبيهقي للذهبي الله تعالى".split())
INFO_KEYS = ("المحقق", "تحقيق", "حققه", "بعناية", "عني به", "عُنِيَ بِهِ", "خرج أحاديثه", "راجعه", "الناشر", "الطبعة", "تنبيه")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "deen-reader (personal study site)"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def title_words(name):
    name = re.split(r" - | ط | ت |ط\.", name)[0]  # drop the edition part: "- ط العلمية", "ت الأرنؤوط"
    name = re.sub(r"[()\[\]،,=\-«»]", " ", name)
    return {w for w in name.split() if w not in STOP and len(w) > 2}


def info_lines(book_id):
    info = get(f"https://api.turath.io/book?id={book_id}&ver=3")["meta"].get("info") or ""
    return [l.strip() for l in info.splitlines() if any(k in l for k in INFO_KEYS)]


def main(book_id):
    data = get("https://files.turath.io/data-v3.json")
    books, authors = data["books"], data["authors"]
    me = books[str(book_id)]
    words = title_words(me["name"])
    found = []
    for bid, b in books.items():
        if b["author_id"] != me["author_id"] or bid == str(book_id):
            continue
        other = title_words(b["name"])
        if words and other and len(words & other) / min(len(words), len(other)) >= 0.5:
            found.append(b)
    local = {p.name for p in (ROOT / "content").iterdir() if p.is_dir()}
    author = authors.get(str(me["author_id"]), {}).get("name", "?")
    print(f"{book_id}: {me['name']} [{author}], {me['page_count']} Turath pages")
    for line in info_lines(book_id):
        print("    " + line)
    if not found:
        print("\nNo other edition of this title on Turath.")
        return
    print("\nOther editions on Turath (check each title is really the same work):")
    for b in sorted(found, key=lambda b: -b["page_count"]):
        mark = "  <- already in content/" if str(b["id"]) in local else ""
        print(f"\n{b['id']}: {b['name']}, {b['page_count']} Turath pages{mark}")
        for line in info_lines(b["id"]):
            print("    " + line)


if __name__ == "__main__":
    main(sys.argv[1])
