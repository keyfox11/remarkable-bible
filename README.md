# reMarkable Bible

A web app that typesets the Bible as a PDF for e-ink tablets like the reMarkable 2. Choose
from 33 public-domain or freely licensed English translations, the King James Version by
default. Every page links to the rest of the Bible: tabs down the side go to each chapter,
and the bar along the top goes back to the book, the testament and the contents.

<p align="center">
  <img src="docs/screenshots/genesis-1.png" width="32%" alt="Genesis chapter 1, with chapter tabs on the left and the top bar reading OT / Genesis / Chapter 1">
  <img src="docs/screenshots/psalms-24-25.png" width="32%" alt="Psalms 24 and 25, set as poetry lines with large chapter numbers">
  <img src="docs/screenshots/john-3.png" width="32%" alt="John chapter 3, with the words of Jesus in bold">
</p>

## Making the PDF

```bash
pnpm i
pnpm run dev
```

1. Open http://localhost:5173.
2. Choose a translation and settings. The preview updates after each change. The first
   time you choose a translation, the app downloads it from eBible.org, so you need an
   internet connection.
3. Click **Print to PDF**. In Chrome's print dialog, choose "Save as PDF", set Margins to
   "None" and turn on "Background graphics".

The whole Bible is well over 1,000 pages, so saving takes a while and needs a fair amount
of memory. The settings are saved in the page address, so you can bookmark or share a
particular Bible.

<p align="center">
  <img src="docs/screenshots/builder.png" width="80%" alt="The builder in Chrome: a page preview with the settings panel open beside it">
</p>

## The pages

<p align="center">
  <img src="docs/screenshots/cover.png" width="32%" alt="The cover: The Holy Bible">
  <img src="docs/screenshots/contents.png" width="32%" alt="The contents page, with the Old and New Testament books in two columns each">
  <img src="docs/screenshots/genesis.png" width="32%" alt="The Genesis book page, with a grid of links to its 50 chapters">
</p>

- **Cover**: the title, and the translation's name if you choose.
- **Contents**: every book, linked. The Apocrypha goes between the testaments when you
  include it, and any front matter, glossary and footnotes are linked at the end.
- **Book pages**: the book's full title and a grid of its chapters. A book with one
  chapter goes straight to its text.
- **Text pages**: paragraphs and poetry lines as the source has them, with a large number
  at the start of each chapter.

Every page has the same frame. The top bar shows where you are, for example "OT / Psalms /
Psalm 23", and each part is a link: the home icon goes to the contents, the testament to a
list of its books, and the book to its chapter grid. The tabs down the side link to the
chapters around the one you are reading. The top of the side bar stays empty, so the
reMarkable's menu button covers nothing.

## Settings

- **Edition**: the translation, and whether to include the Apocrypha, the edition's
  preface or introduction, and its glossary or appendices.
- **Text**: italics for words the translators added, small capitals for LORD and GOD,
  bold for the words of Jesus, Psalm titles and other headings, parallel passage
  references, and ¶ marks.
- **Footnotes**: see below.
- **Layout**: paragraphs or one verse per line, a new page at each book or each chapter,
  and a large number or a heading line at the start of each chapter.
- **Look**: the text font and size, the title and tab fonts, tabs on the left or right, a
  dark cover, the translation's name on the cover, and a high-resolution PDF.

A setting the chosen translation has no use for is greyed out. For example, "words of
Jesus" is greyed out for a translation that does not mark them.

<p align="center">
  <img src="docs/screenshots/other-settings.png" width="32%" alt="A page with one verse per line, chapter heading lines, EB Garamond and the tabs on the right">
</p>
<p align="center"><em>One verse per line, a heading line at each chapter, EB Garamond, and the tabs on the right.</em></p>

### Footnotes

Footnotes are off by default. When you turn them on, a small mark goes in the text where
the source calls each note, and the notes are printed together in a Footnotes appendix
after the last book. The mark links to its note, and the note links back to the mark. In
the appendix, the notes are listed under book headings, by chapter and verse.

Marks are letters by default (a, b, c), starting again at each chapter. You can choose
numbers (1, 2, 3) instead, which count through each book.

<p align="center">
  <img src="docs/screenshots/footnote-marks.png" width="32%" alt="Genesis chapter 1 with small letter footnote marks in the text">
  <img src="docs/screenshots/footnotes.png" width="32%" alt="The Footnotes appendix: notes listed under the heading Genesis, each starting with its chapter, verse and mark">
</p>

Only the notes in the eBible.org files are printed. Some translations have notes in only
part of the Bible:

| Translation | Notes |
| --- | --- |
| King James Version | Old Testament only |
| Wycliffe's Bible | Old Testament and Apocrypha, and one in the New Testament |
| Revised Version | Apocrypha and New Testament only |
| American Standard Version | New Testament only (16 notes) |
| Translation for Translators, English Majority Text Version | A few notes |
| NET Bible | Never printed: its free licence covers the text only, not the notes |

The setting is greyed out for translations with no notes.

## The translations

**Classic**: King James Version (with or without the Apocrypha) · KJV, Cambridge
Paragraph Bible · Geneva Bible 1599 · Wycliffe's Bible, modern spelling · Douay-Rheims
1899 · Revised Version 1885 · American Standard Version 1901 · American Standard Version,
Byzantine Text (with or without the Apocrypha) · Noah Webster Bible 1833 · Young's Literal
Translation · Darby Translation

**Modern**: World English Bible, and its British, Catholic and Classic editions (with or
without the Deuterocanon; the Catholic edition always has it) · World Messianic Bible · Berean Standard Bible · Majority
Standard Bible · NET Bible (text only) · Translation for Translators · Literal Standard
Version · Unlocked Literal Bible · Free Bible Version · Bible in Basic English · Orthodox
Jewish Bible · Open English Bible (in progress: the New Testament, Psalms and some other
books)

**Old Testament only**: JPS Tanakh 1917 · Isaac Leeser Tanakh · Brenton Septuagint (with
the Apocrypha) · LXX2012 Septuagint (with or without the Apocrypha)

**New Testament only**: Tyndale New Testament 1534 · English Majority Text Version ·
Text-Critical English New Testament

Each translation's copyright or licence notice is printed on its About page.
[`bible-source/ebible/SOURCE.md`](bible-source/ebible/SOURCE.md) lists every edition and
its licence.

### Where the text comes from

The text comes from [eBible.org](https://ebible.org). **No scripture text is stored in
this repository.** The first time you use a translation, the app downloads it from
`https://ebible.org/Scriptures/<id>_usfm.zip` and unzips it, unchanged, into
`bible-source/ebible/<id>/`, a folder git ignores. After that it reads the files from
there. To get eBible's latest release of a translation, delete its folder.

**The source files are the only authority for the text, and they are never edited.** The
app removes markup only: USFM markers, Strong's numbers, cross-references, and pictures
with their captions. Settings change how the text looks, never its letters:

- Added words, LORD in small capitals, and the words of Jesus are styled by CSS. The
  letters stay as the source has them: "LORD" stays "LORD".
- No hyphens are added. A line may break only after a hyphen or dash that is already in
  the source, such as "Beth-el".
- Footnotes, when on, are printed whole in the appendix. The only thing added to the text
  is the mark.

## Why is ______ not an option?

Only translations whose owners allow a whole copy to be made are offered. Most well-known
modern translations are under copyright, and their publishers allow only a limited number
of verses to be quoted without written permission.

Downloading the text when it is needed, instead of keeping it in this repository, does not
change that. Copyright covers making a copy, and a PDF of the whole Bible is a copy,
wherever the text came from.

| Translation | Why not |
| --- | --- |
| New American Standard Bible (NASB), Amplified Bible (AMP) | The Lockman Foundation lets eBible.org show them to read online only. They cannot be downloaded. |
| New International Version (NIV), New King James Version (NKJV), English Standard Version (ESV), New Living Translation (NLT), Christian Standard Bible (CSB), New Revised Standard Version (NRSV) | Not on eBible.org. Their publishers allow only limited quotation without written permission. |
| Easy-to-Read Version (ERV) | Bible League International allows quoting at most 1,000 verses, and never a complete book, without written permission. |
| GOD'S WORD (GW) | God's Word to the Nations Mission Society allows quoting at most 250 verses without written permission. |
| BibliaTodo New Translation (BTNT) | Copyrighted by BibliaTodo LLC, and may not be redistributed. |

To use one of these, ask its publisher for permission; most have a permissions form on
their website. If you get permission and the USFM files, you can
[use your own USFM files](#using-your-own-usfm-files).

A few other English editions on eBible.org are left out because they have only a few
books, or are another spelling of an edition already here. Any freely licensed one can be
added.

## Using your own USFM files

You can make a PDF from USFM files of your own, such as an edition you have permission to
print or a draft translation. The files stay on your computer: they are not uploaded or
committed.

1. Make a folder for the edition in `bible-source/local/`, for example
   `bible-source/local/my-bible/`. Use only letters, numbers, `-`, `_` and `.` in the
   name. Git ignores everything in `bible-source/local/` except its README.
2. Put the USFM files in the folder, one book per file, named `.usfm` or `.sfm`. Each
   file must start with an `\id` line, such as `\id GEN`.
3. Optionally, add an `edition.json`:

   ```json
   {
   	"name": "My Bible",
   	"description": "A short description for the About page.",
   	"notices": ["Copyright © 2026 The Publisher. Used by permission."]
   }
   ```

   `name` is shown in the Translation list and on the cover; without it, the folder name
   is used. Each of the `notices` is printed as a paragraph on the About page: include
   every notice the publisher asks for.
4. Reload the page. The edition is in the Translation list, under **Your own files**.

The Old and New Testament books are always in the usual order. The Apocrypha, front
matter and back matter follow the numbers at the start of the file names, if they have
them (`02-GEN.usfm`, `41-TOB.usfm`, as eBible.org names its files), or the standard USFM
book order if they do not.

If a folder cannot be used, the settings panel says why, under the Translation list. The
app reads USFM strictly: a book code or marker it does not know stops it, with the file
name. Fix the file and reload the page.

You are responsible for having the right to print the files you use. A page address names
the folder, not its text, so a shared address works only on a computer with the same
folder.

## Checking the text

```bash
pnpm test
```

The tests build every book of every translation with the app's own code, under several
settings, and compare every verse, heading and footnote with a second, separately written
reader of the source files. They also check:

- each translation's book, chapter and verse counts
- that every footnote mark and its note link to each other
- that splitting a paragraph between pages never changes its text
- that small capitals are used only on letters that are capitals in the source

The first run downloads every translation: about 80 MB, or 450 MB unzipped. The tests
check each folder in `bible-source/local/` too, comparing its text the same way.

To check a PDF you have printed, pass the `settings` value from its page address, if it
has one:

```bash
pnpm verify-pdf path/to/bible.pdf
pnpm verify-pdf path/to/bible.pdf --settings '{"translation":"web","apocrypha":true}'
```

This reads the text of every page and checks that every verse, heading and footnote is
there exactly, whole and in order. Between the verses, only layout may appear: verse
numbers, chapter labels, headings and footnote marks. For a folder of your own, the
translation is `local-` and the folder name, such as `"translation":"local-my-bible"`.

## How it works

- `src/lib/server/ebible.ts` downloads a translation from eBible.org when it is first
  needed, and `src/lib/server/local.ts` reads folders of your own. The dev server passes
  the files to the page from `/source/<id>`, because eBible.org does not let a web page
  fetch them directly.
- `src/lib/bible/usfm.ts` reads the USFM files.
- `src/lib/bible/layout.ts` turns books into blocks and renders them to HTML.
- `src/lib/bible/paginate.ts` measures the text in the browser and splits it into pages,
  only where a line already starts. A chapter never starts with fewer than five lines at
  the foot of a page.
- `src/lib/bible/document.ts` builds the list of pages.

The page images in `docs/screenshots` are pages of printed PDFs, made with `pdftoppm`.

## Credits

Page design based on the
[Remarkably Organized](https://github.com/brianschwabauer/remarkably-organized) planner by
Brian Schwabauer (MIT License). Scripture text courtesy of eBible.org and the publishers
named on each translation's About page.
