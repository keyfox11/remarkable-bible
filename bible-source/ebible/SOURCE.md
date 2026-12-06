# Scripture source

**No scripture text is kept in this repository.** The app downloads each edition from
[eBible.org](https://ebible.org) the first time it is needed:

1. It fetches `https://ebible.org/Scriptures/<id>_usfm.zip`.
2. It unzips it, unchanged, into `bible-source/ebible/<id>/`. Git ignores these folders.
3. It writes `download.json` beside the files, with the address, the date and the zip's
   SHA-256.

After that, the app and the tests read the files from that folder. The files are the
only authority for the scripture text. Never edit them.

To get eBible's latest release of an edition, delete its folder. The next use downloads
it again. The release date printed on the About page comes from `copr.htm` in the folder.

`pnpm test` checks each edition's book, chapter and verse counts, and the features
recorded for it in `src/lib/bible/edition.ts`. If a new eBible release changes either,
the tests say so.

| Folder | Translation | Contents | Licence |
| --- | --- | --- | --- |
| `eng-kjv2006` | King James Version (default) | 66 books | Public domain (see below) |
| `eng-kjv` | King James Version | + Apocrypha, 1611 preface | Public domain (see below) |
| `engkjvcpb` | KJV, Cambridge Paragraph Bible | + Apocrypha, front matter | Public domain (see below) |
| `enggnv` | Geneva Bible 1599 | 66 books | Public domain |
| `engwyc2017` | Wycliffe's Bible, modern spelling | + Deuterocanon | CC BY-NC-ND 4.0 |
| `engDRA` | Douay-Rheims 1899 | + Deuterocanon | Public domain |
| `eng-rv` | Revised Version 1885 | + Apocrypha | Public domain |
| `eng-asv` | American Standard Version 1901 | 66 books, front matter | Public domain |
| `engasvbt` | ASV, Byzantine Text | + Apocrypha, introduction | Public domain |
| `engwebster` | Noah Webster Bible | 66 books | Public domain |
| `engylt` | Young's Literal Translation | 66 books | Public domain |
| `engDBY` | Darby Translation | 66 books | Public domain |
| `engwebp` | World English Bible | 66 books, preface, glossary | Public domain |
| `engwebu` | World English Bible | + Deuterocanon | Public domain |
| `engwebpb` | World English Bible, British Edition | 66 books, preface, glossary | Public domain |
| `eng-webbe` | World English Bible, British Edition | + Deuterocanon | Public domain |
| `eng-web-c` | World English Bible, Catholic | Catholic book set | Public domain |
| `eng-web` | World English Bible Classic | + Deuterocanon, preface, glossary | Public domain |
| `engwmb` | World Messianic Bible | 66 books | Public domain |
| `engbsb` | Berean Standard Bible | 66 books | Public domain |
| `engmsb` | Majority Standard Bible | 66 books | Public domain |
| `engnet` | NET Bible | 66 books (no notes) | Free non-commercial use (see below) |
| `eng-t4t` | Translation for Translators | 66 books, front matter | CC BY-SA 4.0 |
| `englsv` | Literal Standard Version | 66 books | CC BY-SA 4.0 |
| `engULB` | Unlocked Literal Bible | 66 books | CC BY-SA 4.0 |
| `engfbv` | Free Bible Version | 66 books | CC BY-SA 4.0 |
| `engBBE` | Bible in Basic English | 66 books | Public domain in the United States |
| `engojb` | Orthodox Jewish Bible | 66 books | CC BY 4.0 |
| `engoebus` | Open English Bible, U.S. spelling | 44 books (in progress), preface | Public domain |
| `engjps` | JPS Tanakh 1917 | 39 books | Public domain |
| `englee` | Isaac Leeser Tanakh | 39 books | Public domain |
| `eng-Brenton` | Brenton Septuagint | Old Testament and Apocrypha, front and back matter | Public domain |
| `eng-lxx2012` | LXX2012 Septuagint | Old Testament + Apocrypha, front matter | Public domain |
| `engtnt` | Tyndale New Testament | 27 books | Public domain |
| `engemtv` | English Majority Text Version | 27 books, front matter | CC BY-NC-ND 4.0 |
| `engtcent` | Text-Critical English New Testament | 27 books, introduction (no footnotes) | CC BY 4.0 |

The T4T glossary file (`106-GLOeng-t4t.usfm`) holds only its `\id` line, so the app
treats T4T as having no glossary.

## Licences

The notices the app prints on the About page are in `src/lib/bible/edition.ts`.

- **KJV:** letters patent issued by King James mean that printing it in the United
  Kingdom, or importing printed copies into the UK, needs permission.
- **World English Bible** and **World Messianic Bible** are trademarks: the text must
  not be changed under those names. So are "The Text-Critical English New Testament" and
  "Byzantine Text Version".
- **CC BY-NC-ND 4.0** (Wycliffe, EMTV): share unchanged, not for profit.
- **CC BY-SA 4.0** and **CC BY 4.0**: share with the copyright notice; CC BY-SA copies
  must use the same licence.
- **NET Bible (Biblical Studies Press):** free non-commercial use of the text without the
  notes, with the acknowledgment printed on the About page. See
  https://netbible.com/copyright/.

Translations that are not offered, and why, are listed in the main README under "Why
is ______ not an option?".
