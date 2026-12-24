# Instructions for AI agents

This repo publishes Bangla translations of classical Arabic Islamic books. Before you translate or edit anything under `content/<book_id>/bn/`, read **[docs/TRANSLATING.md](docs/TRANSLATING.md)**. It holds the file format and the translation rules, and it overrides anything here when the two disagree.

## Choose the edition before translating a book

Turath often has the same work in several editions, and they are not equally good. Before you add a book, or start translating a book that has no `bn` pages yet, run:

```bash
python3 scripts/editions.py <turath_book_id>
```

It lists the other editions of that title on Turath, with each one's editor, publisher and Turath's notes, and marks any edition that is already in `content/`. Then:

- **If a better edition exists, stop and tell the user** before fetching or translating anything. Name both editions (Turath ID, editor, publisher) and say why one is better. Let the user decide.
- **A better edition** is a critical edition made from manuscripts by a named editor (محقق), especially one from a known scholarly project. For example, the "ط عطاءات العلم" editions of Ibn al-Qayyim (al-Islahi, Uzayr Shams, al-Nushayri, …) are better than older trade printings such as "ط العلمية" or "ط دار المعرفة". These older printings often drop whole lines and misread words. An edition with no named editor, or a reprint by Dar al-Kutub al-Ilmiyya, is usually the weaker choice.
- **Read Turath's `(تنبيه)` notes** in the book's details. They may say that a text is wrongly attributed or is an old, superseded version, as with `6848`.
- **Never translate two editions of the same work.** If `editions.py` marks another edition as already in `content/`, tell the user and continue that book instead.
- **If no better edition exists**, say so in one line and carry on.

To compare two editions in detail, check whether one has lines the other lacks. A run of words missing from one edition, which usually starts and ends on the same word, is a copyist's skip. Several such skips in a short stretch mean that edition is the weaker text.

## Bulk translation: batches, each translated by one subagent and checked by two reviewers

When asked to translate more than a few pages (e.g. "translate 6848 pages 51–100"), do not translate them all in one go. Work in batches:

1. **Size the batch.** The default is **5 pages**. Size by the Arabic text, not the page count: a batch should be about 7,000 Arabic characters (`wc -m content/<id>/ar/NNNN.txt`; a typical page is ~1,400). So use 3–4 pages when they are long and 6–8 when they are short. Never split a page across batches.
2. **Translate with a subagent.** Give one subagent only that batch: the page numbers, the path to `docs/TRANSLATING.md`, and the last page of the previous batch to read for continuity (rule 14). It writes `content/<id>/bn/NNNN.md` for each page.
3. **Review with two more subagents, run in parallel.** Neither wrote the batch, and neither changes any file. Each returns a list of issues, each with the page, the Arabic, the current Bangla and the fix, and names the pages it found clean.

   **a. Full audit (structure and rules).** For every page in the batch, it checks things that can be counted or matched against the Arabic and `docs/TRANSLATING.md`:
   - **Pages:** every page in the batch has a `bn` file.
   - **Headings:** one `## ` per Arabic `## ` that is a real heading (not a hadith or verse Turath marked as a title; see `docs/TRANSLATING.md`), in order, plus one for each table-of-contents heading the Arabic leaves unmarked (rule 16, `meta.json` `headings`). No other `#` headings.
   - **Hadith numbers:** they match the Arabic, in Bangla digits (rule 15).
   - **Sources:** every hadith source or collection in the Bangla is named in the Arabic on that page, and every one named in the Arabic is in the Bangla (rule 4).
   - **Quran and duas:** every `﴿ … ﴾` is an ayah quote block that starts with the Arabic ayah line. Every dua or dhikr the reader is meant to say has its Arabic line with full tashkeel (rule 3a). A `*(সূরা …)*` reference appears only where the reviewer is certain of it.
   - **Leftovers:** no untranslated Arabic (except the Arabic ayah and dua lines of rules 3 and 3a) and no `⦗n⦘` page numbers. No "here is the translation" text, introductions or closing lines.
   - **Format and terms:** only the allowed markdown, honorifics as in rule 5, conventional Islamic terms (rules 7 and 11; no ঈশ্বর or স্বর্গ), and `…` at page-break fragments.
   - **Length:** pages whose Bangla is much shorter or longer than usual for the Arabic. These often hide a skipped passage, or text that belongs to the previous or next page.

   **b. Meaning audit.** It reads every `bn` page alongside its `ar` page, sentence by sentence:
   - **Correctness:** nothing skipped, shortened, softened or added. Every narrator in each chain is present.
   - **Misinterpretation:** sentences whose meaning has changed, such as a lost negation, the wrong subject or speaker, a ruling or grading made stronger or weaker than the Arabic (e.g. `واهية` = very weak, not just weak), or a scholar's view presented as the author's. It also checks who narrated from whom in a chain.
   - **Quran:** the Arabic line is the exact mushaf text with full tashkeel and covers the words the author quotes, the meaning matches the ayah, and each reference names the right surah and ayah number. If it is not certain, it flags the reference for removal.
   - **Hadith and duas:** the wording is close. Each dua's Arabic line matches the book's wording, and its tashkeel is correct. The author's notes on where a hadith is recorded are read correctly (which book, which chapter, from which narrator). Sources follow rule 4, e.g. `الصحيحين` / `متفق عليه` = সহিহ বুখারি ও সহিহ মুসলিম and `في السنن` = সুনান গ্রন্থসমূহ.
   - **Other books and people:** names of scholars, Companions, books and places are rendered correctly and consistently with earlier pages.
4. **Fix, then verify.** Check each finding against the Arabic, then apply the fixes (or send them back to the translating subagent). Then run `npm test && npm run build`.
5. **Next batch.** Start it only after the previous batch is fixed, because each batch continues from the previous batch's last page.

Commit only the `content/<id>/bn/*.md` files, on a branch, and open a PR (see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)).

## The Arabic source is read-only

`content/<id>/ar/` is Turath's text, downloaded by `scripts/fetch.py`. "Where the Arabic comes from" in [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) lists exactly what the script changes.

- Never edit, reformat or "fix" `ar/` files, and don't change how `fetch.py` treats the text. That includes adding missing `## ` headings, removing `⦗n⦘` page numbers and joining or splitting lines. To add a book, run `fetch.py` as it is.
- If the Arabic looks wrong or a heading isn't marked, handle it in the translation (see `docs/TRANSLATING.md`) or report it to the user. Don't change the source.
