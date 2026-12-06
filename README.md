# reMarkable Bible

A web app that typesets the Bible as a PDF for e-ink tablets like the reMarkable 2. The
King James Version is the default, and 32 other public-domain or freely licensed English
translations can be chosen. Tabs along the left edge link to each chapter, and the bar along the top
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
  <img src="docs/screenshots/cover.png" width="32%" alt="The cover: The Holy Bible">
  <img src="docs/screenshots/contents.png" width="32%" alt="The contents page, with the Old and New Testament books in two columns each">
  <img src="docs/screenshots/genesis.png" width="32%" alt="The Genesis book page, with a grid of links to its 50 chapters">
</p>

- **Cover**: a clean first page, with the translation's name under the title if you
  choose.
- **Contents**: every book, linked, with the Apocrypha between the testaments when it
  is included, and links to any front matter and the glossary.
- **Book pages**: the book's full title and a grid of its chapters. Books with one
  chapter go straight to the text.
- **Text pages**: paragraphs and poetry lines as the source has them, justified, with
  a large number at the start of each chapter.

## The scripture text

The text comes from [eBible.org](https://ebible.org). **No scripture text is stored in
this repository.** The first time a translation is used, the app downloads it from
eBible.org (`https://ebible.org/Scriptures/<id>_usfm.zip`) and unzips it, unchanged,
into `bible-source/ebible/<id>/` on your own computer, a folder git ignores. After that
it reads the files from there. Delete a folder to download eBible's latest release of
that translation. [`bible-source/ebible/SOURCE.md`](bible-source/ebible/SOURCE.md) lists
every edition and its licence.

**Classic**

- King James Version (default; with or without the Apocrypha)
- KJV, Cambridge Paragraph Bible
- Geneva Bible 1599
- Wycliffe's Bible, modern spelling
- Douay-Rheims 1899
- Revised Version 1885
- American Standard Version 1901
- American Standard Version, Byzantine Text (with or without the Apocrypha)
- Noah Webster Bible 1833
- Young's Literal Translation
- Darby Translation

**Modern**

- World English Bible (with or without the Deuterocanon)
- World English Bible, British Edition (with or without the Deuterocanon)
- World English Bible, Catholic (with the Deuterocanon)
- World English Bible Classic (with or without the Deuterocanon)
- World Messianic Bible
- Berean Standard Bible
- Majority Standard Bible
- NET Bible (text only, no notes)
- Translation for Translators
- Literal Standard Version
- Unlocked Literal Bible
- Free Bible Version
- Bible in Basic English
- Orthodox Jewish Bible
- Open English Bible (in progress: the New Testament, Psalms and some other books)

**Old Testament only**

- JPS Tanakh 1917
- Isaac Leeser Tanakh
- Brenton Septuagint (with the Apocrypha)
- LXX2012 Septuagint (with or without the Apocrypha)

**New Testament only**

- Tyndale New Testament 1534
- English Majority Text Version
- Text-Critical English New Testament

Each translation's copyright or licence notice is printed on the About page.

**The source files are the only authority for the text. Never edit them.** The app
removes markup only (USFM markers, Strong's numbers, cross-references, and pictures
with their captions). Footnotes are left out unless you turn them on.
Settings change how the text looks, never its letters:

- Styling only: italics for words the translators added, the printed-Bible LORD (small
  capitals by CSS, the letters stay "LORD"), bold for the words of Jesus. Text marked
  as small capitals in the source (`\sc`) is shown as written.
- No hyphens are added. A line may break after a hyphen or dash that is already in the
  source, such as "Beth-el".
- Footnotes, when turned on, are printed whole in an appendix (see below). Only a small
  mark is added to the text, where the source calls the note. Cross-references are not
  printed.

## Why is ______ not an option?

Only translations whose owners allow a whole copy to be made are offered. Most of the
best-known modern translations are under copyright, and their publishers allow only a
limited number of verses to be quoted without written permission.

Downloading the text when it is needed, instead of keeping it in this repository, does
not change that. Copyright covers making a copy, and a PDF of the whole Bible is a copy,
wherever the text came from.

| Translation | Why not |
| --- | --- |
| New American Standard Bible (NASB), Amplified Bible (AMP) | The Lockman Foundation lets eBible.org show them to read online only. They cannot be downloaded or copied whole. |
| New International Version (NIV), New King James Version (NKJV), English Standard Version (ESV), New Living Translation (NLT), Christian Standard Bible (CSB), New Revised Standard Version (NRSV) | Not on eBible.org. Their publishers allow only limited quotation without written permission. |
| Easy-to-Read Version (ERV) | eBible.org has the files, but Bible League International allows quoting at most 1,000 verses, and never a complete book, without written permission. |
| GOD'S WORD (GW) | eBible.org has the files, but God's Word to the Nations Mission Society allows quoting at most 250 verses without written permission. |
| BibliaTodo New Translation (BTNT) | eBible.org has the files, but they are copyrighted by BibliaTodo LLC and may not be redistributed. |

To use one of these, ask its publisher for permission. Most have a permissions form on
their website.

A few other English editions on eBible.org are left out because they hold only a few
books, or are another spelling of an edition already here, such as the Commonwealth
spelling of the Open English Bible. Any freely licensed one can be added.

## Making the PDF

```bash
pnpm i
pnpm run dev
```

Open http://localhost:5173, choose settings, then click **Print to PDF**. The first time
you choose a translation, it is downloaded from eBible.org, so an internet connection is
needed. In Chrome's
print dialog choose "Save as PDF", set Margins to "None" and turn on "Background
graphics". The whole Bible is well over 1,000 pages, so saving takes a while and needs
a fair amount of memory.

<p align="center">
  <img src="docs/screenshots/builder.png" width="80%" alt="The builder in Chrome: a page preview with the settings panel open beside it">
</p>

The settings panel chooses:

- **Edition**: the translation, and whether to include the Apocrypha, the edition's
  preface or introduction, and its glossary or appendices.
- **Text**: italics for added words, small capitals for LORD and GOD, bold for the
  words of Jesus, Psalm titles and other headings, parallel passage references, and
  ¶ marks. Each can be turned off. Settings the chosen edition has no use for are
  greyed out.
- **Layout**: paragraphs or one verse per line, a new page at each book or each chapter,
  and a large number or a heading line at the start of each chapter.
- **Look**: the text font and size, the title and tab fonts, tabs on the left or the
  right, a dark cover, the translation's name on the cover, and a high-resolution PDF.
- **Footnotes**: off by default. When on, each note the source calls gets a small mark
  in the text, letters (a, b, c, starting again at each chapter) or numbers (1, 2, 3,
  through each book). The mark links to the note in a Footnotes appendix after the last
  book, where the notes are listed under book headings by chapter and verse. Each note
  links back to its mark. Notes in the front matter and glossary are included. The NET
  Bible's notes are never printed, because its free licence covers the text only.
  Only the notes in the eBible.org files are printed, and some editions have notes in
  only part of the Bible:
  - KJV: Old Testament only (none in the Apocrypha or New Testament).
  - Wycliffe: Old Testament and Apocrypha, and one in the New Testament.
  - Revised Version: Apocrypha and New Testament only.
  - American Standard Version: New Testament only, 16 notes.
  - Translation for Translators and the English Majority Text Version: a handful of
    notes.

  Editions with no notes at all have the setting greyed out.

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

The tests download any edition not already here (about 80 MB to download and
450 MB unzipped for all of them, the first time). They check each edition's book, chapter and verse counts, then build every book of
every edition with the app's own code under several settings, and compare every verse
and heading, and the text of every footnote,
with a second, separately written reader of the source files. With footnotes on, they
also check that every mark and its note link to each other. They also check that
splitting a paragraph between pages never changes its text, and that small capitals are
only used on letters that are capitals in the source.

To check a PDF you have printed:

```bash
pnpm verify-pdf path/to/bible.pdf
```

If you printed with changed settings, pass the `settings` value from the page address:

```bash
pnpm verify-pdf path/to/bible.pdf --settings '{"translation":"web","apocrypha":true}'
```

It reads the text of every page's text area and checks that every verse and heading
appears exactly, whole and in order. With footnotes on, it also checks every note in the
appendix, and allows only a footnote mark where a note was called.

## How it works

- `src/lib/server/ebible.ts` downloads an edition from eBible.org when it is first
  needed. The dev server passes it to the page from `/source/<id>`, because eBible.org
  does not let a web page fetch its files directly.
- `src/lib/bible/usfm.ts` reads the USFM files.
- `src/lib/bible/layout.ts` turns books into blocks and renders them to HTML.
- `src/lib/bible/paginate.ts` measures the text in the browser and splits it into
  pages, only where a line already starts. A chapter never starts with fewer than five
  lines at the foot of a page.
- `src/lib/bible/document.ts` builds the list of pages.

The screenshots in `docs/screenshots` are pages of a printed PDF, made with `pdftoppm`.

## Credits

Page design based on the
[Remarkably Organized](https://github.com/brianschwabauer/remarkably-organized) planner by
Brian Schwabauer (MIT License). Scripture text courtesy of eBible.org and the publishers
named on each edition's About page.
