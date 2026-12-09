"""Add a video talk as a "book": its Arabic transcript becomes content/yt-<video id>/ar/NNNN.txt.

    python3 scripts/video.py <youtube url> <transcript.txt> "<Arabic title>" "<Arabic speaker>"

The transcript is plain Arabic text, one paragraph per line. A line may start with its time in the
video, e.g. "[12:30]" or "[1:02:05]". Paragraphs are packed into parts of about 1,400 characters
(the size of a Turath page), and each part remembers the time of its first timed paragraph.
Then fill in book.json (Bangla title and speaker) as for a book.
"""
import datetime, json, re, sys
from pathlib import Path

url, transcript, name, author = sys.argv[1:5]
vid = re.search(r"(?:v=|youtu\.be/|shorts/)([\w-]{11})", url).group(1)
url = f"https://www.youtube.com/watch?v={vid}"
out = Path("content") / f"yt-{vid}"
if out.exists():
    sys.exit(f"{out} exists")

TIME = re.compile(r"^\[(?:(\d+):)?(\d+):(\d\d)\]\s*")
parts, times, cur, t0, last = [], [], [], None, 0
for line in Path(transcript).read_text(encoding="utf-8").splitlines():
    line = line.strip()
    if not line:
        continue
    m = TIME.match(line)
    if m:
        h, mi, s = m.groups()
        last = int(h or 0) * 3600 + int(mi) * 60 + int(s)
        line = line[m.end():]
    if cur and sum(map(len, cur)) + len(line) > 1400:
        parts.append(cur); times.append(t0); cur, t0 = [], None
    if t0 is None:
        t0 = last
    cur.append(line)
if cur:
    parts.append(cur); times.append(t0)

(out / "ar").mkdir(parents=True)
(out / "bn").mkdir()
for i, p in enumerate(parts, 1):
    (out / "ar" / f"{i:04d}.txt").write_text("\n".join(p) + "\n", encoding="utf-8")
meta = {"id": f"yt-{vid}", "name": name, "author": author, "info": f"تفريغ صوتي لمحاضرة: {url}",
        "printed_pages": [None] * len(parts), "headings": [], "times": times}
(out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
book = {"title_bn": "", "author_bn": "", "note_bn": "", "added": datetime.date.today().isoformat(), "single": True, "video": url}
(out / "book.json").write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"{out}: {len(parts)} parts")
