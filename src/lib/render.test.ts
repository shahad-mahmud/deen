import { test } from "node:test";
import assert from "node:assert/strict";
import { renderBlocks, bnNum } from "./render.ts";

test("renderBlocks escapes HTML and supports the subset", () => {
  assert.equal(
    renderBlocks("## a<b\n\nx **y**\nz\n\n> q"),
    "<h2>a&lt;b</h2>\n<p>x <strong>y</strong><br>z</p>\n<blockquote>q</blockquote>",
  );
  assert.equal(renderBlocks('<script>alert("x")</script>'), "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>");
  // Gemini-style: bold heading, ayah quote with italic reference
  assert.equal(
    renderBlocks('### **কবিরা গুনাহ**\n\n> **"আয়াত"** *(সূরা আন-নিসা: ৩১)*'),
    '<h2>কবিরা গুনাহ</h2>\n<blockquote><strong>&quot;আয়াত&quot;</strong> <em>(সূরা আন-নিসা: ৩১)</em></blockquote>',
  );
});

test("renderBlocks: a title glued to a paragraph is plain text", () => {
  assert.equal(renderBlocks("isnad:\n## matn\nrest"), "<p>isnad:<br>matn<br>rest</p>");
});

test("renderBlocks decodes source entities instead of escaping them twice", () => {
  assert.equal(renderBlocks("قال: &quot;لا&quot; &lt;x&gt;"), "<p>قال: &quot;لا&quot; &lt;x&gt;</p>");
});

test("renderBlocks sets an Arabic ayah or dua line in a quote right-to-left", () => {
  assert.equal(
    renderBlocks('> ﴿وَإِذَا مَرِضْتُ فَهُوَ يَشْفِينِ﴾\n> "আর যখন আমি অসুস্থ হই"'),
    '<blockquote><span class="ar q" lang="ar" dir="rtl">﴿وَإِذَا مَرِضْتُ فَهُوَ يَشْفِينِ﴾</span>&quot;আর যখন আমি অসুস্থ হই&quot;</blockquote>',
  );
});

test("bnNum", () => assert.equal(bnNum(234), "২৩৪"));

test("a paragraph that starts with a footnote number is a footnote", () => {
  assert.equal(renderBlocks("কথা (১)।\n\n(১) সূরা আল-আসর, আয়াত: ১।"), '<p>কথা (১)।</p>\n<p class="fn">(১) সূরা আল-আসর, আয়াত: ১।</p>');
});
