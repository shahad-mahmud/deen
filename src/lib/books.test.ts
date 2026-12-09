import { test } from "node:test";
import assert from "node:assert/strict";
import { source, type Book } from "./books.ts";

test("source: Turath book, or the video at the part's time", () => {
  assert.equal(source({ id: 216 } as Book, 5).href, "https://app.turath.io/book/216?page=5");
  const v = { id: "yt-x", video: "https://www.youtube.com/watch?v=x", times: [0, 95] } as unknown as Book;
  assert.equal(source(v).href, "https://www.youtube.com/watch?v=x");
  assert.equal(source(v, 2).href, "https://www.youtube.com/watch?v=x&t=95s");
});
