# reMarkable Bible

A web app that typesets the King James Bible as a PDF for e-ink tablets like the
reMarkable 2. Tabs along the left edge link to each chapter, and the bar along the top
links back to the book, the testament and the contents.

<p align="center">
  <img src="docs/screenshots/genesis-1.png" width="32%" alt="Genesis chapter 1, with chapter tabs on the left and the top bar reading OT / Genesis / Chapter 1">
  <img src="docs/screenshots/psalms-24-25.png" width="32%" alt="Psalms 24 and 25, set as poetry lines with large chapter numbers">
  <img src="docs/screenshots/john-3.png" width="32%" alt="John chapter 3, with the words of Jesus in bold">
</p>

## The pages

Every page has the same frame. The top bar shows where you are, for example
"OT / Psalms / Psalm 23", and each part of it is a link: the home icon opens the
contents, the testament opens a list of its books, and the book opens its chapter grid.
The tabs down the side link to the chapters of the current book, around the one you
are reading. The top of the side bar stays empty, so the reMarkable's menu button does
not cover anything.

<p align="center">
  <img src="docs/screenshots/cover.png" width="32%" alt="The cover: The Holy Bible, King James Version">
  <img src="docs/screenshots/contents.png" width="32%" alt="The contents page, with the Old and New Testament books in two columns each">
  <img src="docs/screenshots/genesis.png" width="32%" alt="The Genesis book page, with a grid of links to its 50 chapters">
</p>

- **Cover**: a clean first page.
- **Contents**: every book, linked, with the Apocrypha between the testaments when it
  is included.
- **Book pages**: the book's full title and a grid of its chapters. Books with one
  chapter go straight to the text.
- **Text pages**: paragraphs and poetry lines as the source has them, justified, with
  a large number at the start of each chapter.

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

<p align="center">
  <img src="docs/screenshots/builder.png" width="80%" alt="The builder in Chrome: a page preview with the settings panel open beside it">
</p>

The settings panel chooses:

- **Edition**: the 66 books, or with the Apocrypha (and, if you like, the 1611 preface).
- **Text**: italics for added words, small capitals for LORD and GOD, bold for the
  words of Jesus, Psalm titles and other headings, and ¶ marks. Each can be turned off.
- **Layout**: paragraphs or one verse per line, a new page at each book or each chapter,
  and a large number or a heading line at the start of each chapter.
- **Look**: the text font and size, the title and tab fonts, tabs on the left or the
  right, a dark cover, and a high-resolution PDF.

The page preview updates after each change. The settings are saved in the page address,
so a particular Bible can be shared.

<p align="center">
  <img src="docs/screenshots/other-settings.png" width="40%" alt="A page with one verse per line, chapter heading lines, EB Garamond and the tabs on the right">
</p>
<p align="center"><em>One verse per line, a heading line at each chapter, EB Garamond, and the tabs on the right.</em></p>

## Checking the text

```bash
pnpm test
```

The tests check the source files against their recorded checksums, then build every
book with the app's own code under several settings, and compare every verse and heading
with a second, separately written reader of the source files. They also check that
splitting a paragraph between pages never changes its text, and that small capitals are
only used on letters that are capitals in the source.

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
  pages, only where a line already starts. A chapter never starts with fewer than five
  lines at the foot of a page.
- `src/lib/bible/document.ts` builds the list of pages.

The screenshots in `docs/screenshots` are pages of a printed PDF, made with `pdftoppm`.

## Credits

Based on the Remarkably Organized planner by Brian Schwabauer (MIT License). Scripture text courtesy of the Crosswire Bible Society
and eBible.org.
