# reMarkable Bible

A web app that typesets the King James Bible as a PDF for e-ink tablets like the
reMarkable 2. Tabs along the left edge link to each chapter, and the bar along the top
links back to the book, the testament and the contents.

## The scripture text

The text comes from [eBible.org](https://ebible.org) and is kept, unchanged, in
[`bible-source/ebible`](bible-source/ebible/SOURCE.md):

- `eng-kjv2006`: the 66 books (the default).
- `eng-kjv`: the 66 books, the Apocrypha and the 1611 preface, "The Translators to the
  Reader".

**The source files are the only authority for the text. Never edit them.** The app
removes markup only (USFM markers, Strong's numbers, footnotes). Settings change how
the text looks, never its letters:

- Styling only: italics for words the translators added, the printed-Bible LORD (small
  capitals by CSS, the letters stay "LORD"), bold for the words of Jesus.
- No hyphens are added. A line may break after a hyphen that is already in the source,
  such as "Beth-el".
- The translators' margin notes are not printed yet.

## Making the PDF

```bash
pnpm i
pnpm run dev
```

Open http://localhost:5173, choose settings, then click **Print to PDF**. In Chrome's
print dialog choose "Save as PDF", set Margins to "None" and turn on "Background
graphics". The whole Bible is well over 1,000 pages, so saving takes a while and needs
a fair amount of memory.

The settings are saved in the page address, so a particular Bible can be shared.

## Checking the text

```bash
pnpm test
```

The tests check the source files against their recorded checksums, then build every
book with the app's own code under several settings, and compare every verse and heading
with a second, separately written reader of the source files. They also check that
splitting a paragraph between pages never changes its text.

To check a PDF you have printed:

```bash
pnpm verify-pdf path/to/bible.pdf
```

If you printed with changed settings, pass the `settings` value from the page address:

```bash
pnpm verify-pdf path/to/bible.pdf --settings '{"edition":"eng-kjv","showPreface":true}'
```

It reads the text of every page's text area and checks that every verse and heading
appears exactly, whole and in order.

## How it works

- `src/lib/bible/usfm.ts` reads the USFM files.
- `src/lib/bible/layout.ts` turns books into blocks and renders them to HTML.
- `src/lib/bible/paginate.ts` measures the text in the browser and splits it into
  pages, only where a line already starts.
- `src/lib/bible/document.ts` builds the list of pages.

## Credits

Based on the Remarkably Organized planner by Brian Schwabauer (MIT License). Scripture text courtesy of the Crosswire Bible Society
and eBible.org.
