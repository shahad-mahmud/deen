// Reads content/<id>/ at build time. Layout is documented in README.md.
import fs from "node:fs";
import path from "node:path";
import { buildChapters, flatToc, type Chapter } from "./chapters.ts";

const CONTENT = path.resolve("content");

export type Heading = { title: string; level: number; page: number }; // page = 1-based Turath page index
export type Book = {
  id: number | string; // Turath book id, or "yt-<YouTube id>" for a video
  name: string;
  author: string;
  printed_pages: (number | null)[];
  headings: Heading[];
  title_bn: string;
  author_bn?: string;
  note_bn?: string;
  added?: string; // YYYY-MM-DD the book was added to the site (book.json); drives "recently added"
  video?: string; // book.json: YouTube link of a talk; ar/ is then its transcript, not a Turath book
  times?: number[]; // meta.json, videos only: second in the video where each page starts
  source_url?: string; // meta.json, books not from Turath (e.g. Urdu, from pathagar): where the source text comes from
  total: number;
  translated: Set<number>;
  dir: string;
  chapters: Chapter[];
  chapterOfPage: Map<number, number>; // page -> chapter no. containing its first segment
};

const pad = (n: number) => String(n).padStart(4, "0");
const read = (f: string) => fs.readFileSync(f, "utf-8");

export function loadBooks(): Book[] {
  return fs
    .readdirSync(CONTENT)
    .map((d) => path.join(CONTENT, d))
    .filter((dir) => fs.existsSync(path.join(dir, "meta.json")))
    .sort()
    .map((dir) => {
      const meta = JSON.parse(read(path.join(dir, "meta.json")));
      const extra = JSON.parse(read(path.join(dir, "book.json")));
      // "added" is compared as text for "recently added", so it must be zero-padded.
      if (extra.added !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(extra.added)) throw new Error(`${dir}/book.json: "added" must be YYYY-MM-DD, got ${JSON.stringify(extra.added)}`);
      const total = meta.printed_pages.length;
      const translated = new Set<number>();
      for (let n = 1; n <= total; n++) if (readBn({ dir } as Book, n)) translated.add(n);
      const book = { ...meta, ...extra, title_bn: extra.title_bn || meta.name, total, translated, dir } as Book;
      // book.json "single": true reads a short pamphlet as one chapter; its headings stay inside the text
      // and are listed as the chapter's topics. book.json "headings_bn" ({"<index>": title}) names the topics
      // whose heading the text does not mark.
      const toc = extra.single ? meta.headings.map((h: Heading, i: number) => ({ ...h, level: 2, title_bn: extra.headings_bn?.[i] })) : extra.flat ? flatToc(total, (n) => readAr(book, n)) : meta.headings;
      book.chapters = buildChapters(total, toc, (n) => readAr(book, n), (n) => readBn(book, n));
      if (extra.single) Object.assign(book.chapters[0], { title_ar: meta.name, title_bn: book.title_bn });
      book.chapterOfPage = new Map();
      for (const c of book.chapters) for (const s of c.segments) if (!book.chapterOfPage.has(s.page)) book.chapterOfPage.set(s.page, c.no);
      return book;
    });
}

// Where the source comes from: the Turath book, the video (at the page's time when known), or meta.json "source_url".
export function source(b: Book, n?: number): { href: string; label: string } {
  if (b.source_url) return { href: b.source_url, label: "মূল উৎস" };
  if (!b.video) return { href: `https://app.turath.io/book/${b.id}${n ? `?page=${n}` : ""}`, label: n ? "তুরাসে মূল পাঠ" : "তুরাসে মূল কিতাব" };
  const t = n ? b.times?.[n - 1] : undefined;
  return { href: t ? `${b.video}${b.video.includes("?") ? "&" : "?"}t=${t}s` : b.video, label: n ? "ভিডিওতে এই অংশ" : "YouTube-এ ভিডিও দেখুন" };
}

export const readAr = (b: Book, n: number) => read(path.join(b.dir, "ar", `${pad(n)}.txt`));

export function readBn(b: Pick<Book, "dir">, n: number): string | null {
  const f = path.join(b.dir, "bn", `${pad(n)}.md`);
  const text = fs.existsSync(f) ? read(f).trim() : "";
  return text || null;
}

// "Transliteration (meaning)" titles: the meaning leads, the transliteration goes under it.
export function splitTitle(t: string): { main: string; translit?: string } {
  const m = t.match(/^([^()]+?)\s*\(([^()]+)\)$/);
  return m ? { main: m[2], translit: m[1] } : { main: t };
}
