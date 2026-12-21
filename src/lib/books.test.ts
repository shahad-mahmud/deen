import { test } from "node:test";
import assert from "node:assert/strict";
import { source, splitTitle, type Book } from "./books.ts";

test("source: Turath book, or the video at the part's time", () => {
  assert.equal(source({ id: 216 } as Book, 5).href, "https://app.turath.io/book/216?page=5");
  const v = { id: "yt-x", video: "https://www.youtube.com/watch?v=x", times: [0, 95] } as unknown as Book;
  assert.equal(source(v).href, "https://www.youtube.com/watch?v=x");
  assert.equal(source(v, 2).href, "https://www.youtube.com/watch?v=x&t=95s");
  assert.equal(source({ id: "x", source_url: "https://example.org/" } as Book, 3).href, "https://example.org/");
});

test("splitTitle: the meaning in brackets leads; other titles stay whole", () => {
  assert.deepEqual(splitTitle("আল-ওয়াকতু (সময়: যে নিঃশ্বাস আর ফেরে না)"), { main: "সময়: যে নিঃশ্বাস আর ফেরে না", translit: "আল-ওয়াকতু" });
  assert.deepEqual(splitTitle("যার ওপর রোগ চেপে বসেছে তার চিকিৎসা"), { main: "যার ওপর রোগ চেপে বসেছে তার চিকিৎসা" });
});
