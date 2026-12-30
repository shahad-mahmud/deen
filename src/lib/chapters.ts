// Groups Turath pages into chapters (level-1 TOC headings) so a chapter reads continuously.
// Pure functions only; books.ts feeds them file contents.

export type TocHeading = { title: string; level: number; page: number; title_bn?: string; part?: string }; // part: contents label above this chapter
export type Segment = { page: number; ar: string; bn: string | null }; // bn null = not translated yet
export type SubHeading = { title_ar: string; title_bn: string | null; page: number };
export type Chapter = {
  no: number; // 1-based
  title_ar: string;
  title_bn: string | null;
  segments: Segment[];
  subs: SubHeading[];
  part?: string; // shown above this chapter in the contents
  inPart?: boolean; // indented under the last part label
};

// A heading glued to a paragraph (no blank line) is a title highlighted inside a report (e.g. book 13113),
// not a section break, so it never cuts a page, and render.ts shows it as plain text.
const blocks = (t: string) => t.trim().split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
const isHead = (b: string) => /^#{1,6}\s/.test(b);
export const headingTexts = (t: string) =>
  blocks(t).filter(isHead).map((b) => b.replace(/^#+\s+/, "").replace(/^\*\*(.*)\*\*$/, "$1").trim());

/** Blocks from the `from`-th heading (null = page start) up to, not including, the `to`-th heading (null = page end). */
export function slice(t: string, from: number | null, to: number | null): string {
  const bs = blocks(t);
  const hi = bs.flatMap((b, i) => (isHead(b) ? [i] : []));
  return bs.slice(from == null ? 0 : hi[from], to == null ? bs.length : hi[to]).join("\n\n");
}

// A chapter that is only its heading (perhaps with a basmalah) reads as an empty page: it joins the next one.
const BASMALAH = /^\**(﷽|(بسم الله|বিসমিল্লাহ)[^\n]{0,60})\**$/;
const isStub = (c: Chapter) =>
  c.segments.every((s) => blocks(s.bn ?? s.ar).every((b) => isHead(b) || BASMALAH.test(b.replace(/[\u064B-\u0652]/g, ""))));

function merge(stub: Chapter, next: Chapter): Chapter {
  const segments = [...stub.segments];
  for (const s of next.segments) {
    const last = segments.at(-1)!;
    if (last.page !== s.page) segments.push(s);
    else segments[segments.length - 1] = { page: s.page, ar: `${last.ar}\n\n${s.ar}`, bn: last.bn == null || s.bn == null ? null : `${last.bn}\n\n${s.bn}` };
  }
  const join = (a: string | null, b: string | null) => (a && b ? (a === b ? a : `${a} - ${b}`) : b ?? a);
  const labelled = stub.part === (stub.title_bn ?? stub.title_ar);
  const title_ar = labelled ? next.title_ar : join(stub.title_ar, next.title_ar)!;
  const title_bn = labelled ? next.title_bn : join(stub.title_bn, next.title_bn);
  return { ...next, title_ar, title_bn, inPart: next.inPart || stub.inPart, part: next.part ?? stub.part, segments, subs: [...stub.subs, ...next.subs] };
}

// A top-level Turath chapter longer than this many pages is split at its second-level headings.
const LONG = 40;

// A flat collection of numbered narrations (book.json "flat": true) has no chapters; Turath's TOC there
// just lists each narration's opening words. Group every `size` pages, titled by the narration numbers in them.
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export function flatToc(total: number, ar: (n: number) => string, size = 10): TocHeading[] {
  const toc: TocHeading[] = [];
  for (let p = 1; p <= total; p += size) {
    const nums: string[] = [];
    for (let n = p; n < Math.min(p + size, total + 1); n++) nums.push(...[...ar(n).matchAll(/^([٠-٩]+) ?-/gm)].map((m) => m[1]));
    const [a, b] = [nums[0] ?? "", nums.at(-1) ?? ""];
    const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
    const bn = (s: string) => latin(s).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
    toc.push(a
      ? { title: `${a} – ${b}`, title_bn: `হাদিস ${bn(a)}–${bn(b)}`, level: 1, page: p }
      : { title: String(p), level: 1, page: p });
  }
  return toc;
}

export function buildChapters(
  total: number,
  toc: TocHeading[],
  ar: (n: number) => string,
  bn: (n: number) => string | null,
): Chapter[] {
  const onPage = new Map<number, number>(); // toc headings per page
  const pos = toc.map((h) => {
    const idx = onPage.get(h.page) ?? 0;
    onPage.set(h.page, idx + 1);
    return { ...h, idx };
  });
  const count = (n: number) => onPage.get(n) ?? 0;
  // A page can be cut at its headings only if both texts mark exactly the TOC's headings.
  const splittable = (n: number) => {
    const b = bn(n);
    return headingTexts(ar(n)).length === count(n) && (b == null || headingTexts(b).length === count(n));
  };
  const bnTitle = (n: number, idx: number) => {
    const b = bn(n);
    const hs = b ? headingTexts(b) : [];
    return hs.length === count(n) ? hs[idx] : null;
  };

  type Point = { page: number; idx: number | null };
  const starts: { at: Point; title_ar: string; title_bn: string | null; part?: string; inPart?: boolean }[] = [
    { at: { page: 1, idx: null }, title_ar: "مقدمة", title_bn: "ভূমিকা" },
  ];
  const tops = pos.filter((h) => h.level === 1);
  tops.forEach((top, k) => {
    const next = tops[k + 1];
    const inside = pos.slice(pos.indexOf(top) + 1, next ? pos.indexOf(next) : pos.length);
    const long = (next?.page ?? total + 1) - top.page > LONG && inside.some((h) => h.level === 2);
    for (const h of [top, ...(long ? inside.filter((h) => h.level === 2) : [])]) {
      const title_bn = h.title_bn ?? bnTitle(h.page, h.idx);
      const part = long && h === top ? title_bn ?? h.title : h.part;
      starts.push({ at: { page: h.page, idx: h.idx }, title_ar: h.title, title_bn, part, inPart: long });
    }
  });

  const chapters: Chapter[] = [];
  starts.forEach((s, k) => {
    const end: Point | null = starts[k + 1]?.at ?? null;
    const segments: Segment[] = [];
    const subs: SubHeading[] = [];
    for (let n = s.at.page; n <= (end ? end.page : total); n++) {
      const from = n === s.at.page ? s.at.idx : null;
      const to = end && n === end.page ? end.idx : null;
      let a: string, b: string | null, lo: number, hi: number; // [lo, hi) = TOC headings on this page covered
      if (splittable(n)) {
        a = slice(ar(n), from, to);
        const raw = bn(n);
        b = raw == null ? null : slice(raw, from, to);
        [lo, hi] = [from ?? 0, to ?? count(n)];
      } else if (to != null) {
        continue; // unsplittable page belongs wholly to the last chapter starting on it
      } else {
        [a, b, lo, hi] = [ar(n), bn(n), 0, count(n)];
      }
      if (!a.trim()) continue;
      segments.push({ page: n, ar: a, bn: b });
      for (const h of pos)
        if (h.page === n && h.level > 1 && h.idx >= lo && h.idx < hi && !starts.some((x) => x.at.page === n && x.at.idx === h.idx))
          subs.push({ title_ar: h.title, title_bn: bnTitle(n, h.idx) ?? h.title_bn ?? null, page: n });
    }
    if (segments.length) chapters.push({ no: 0, title_ar: s.title_ar, title_bn: s.title_bn, segments, subs, part: s.part, inPart: s.inPart });
  });
  for (let i = chapters.length - 2; i >= 0; i--)
    if (isStub(chapters[i])) chapters.splice(i, 2, merge(chapters[i], chapters[i + 1]));
  chapters.forEach((c, i) => (c.no = i + 1));
  return chapters;
}
