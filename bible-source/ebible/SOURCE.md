# Scripture source

These files are English Bible translations as published by [eBible.org](https://ebible.org).
They are copied here **exactly as downloaded**. Do not edit them. The app reads them as
the only authority for the scripture text.

Each folder is the unzipped `<id>_usfm.zip` from
`https://ebible.org/Scriptures/<id>_usfm.zip`. The release date comes from `copr.htm` in
the folder.

| Folder | Translation | Contents | eBible release | Downloaded | Zip SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `eng-kjv2006` | King James Version (default) | 66 books | 2026-11-15 | 2026-12-04 | `b6faa67117ccaba49df9e7df224a553f11758ae7c5d58f0f7979e2b73ac4480b` |
| `eng-kjv` | King James Version | + Apocrypha, 1611 preface | 2026-11-15 | 2026-12-04 | `9d37aa78180ceefd5e4aeeaedceccf16f21484e5eb17d5662e8beff31bc3d8a5` |
| `engkjvcpb` | KJV, Cambridge Paragraph Bible | + Apocrypha, front matter | 2026-09-26 | 2026-12-05 | `62a1ee0f996a20523663c37e3c7afbc1bb01443488049f32a8178393ac52831b` |
| `enggnv` | Geneva Bible 1599 | 66 books | 2025-12-12 | 2026-12-05 | `6ed7356ea8bee3c042e168c8a1650aefed08f1bf24f158794506608b27715ebe` |
| `engwyc2017` | Wycliffe's Bible, modern spelling | + Deuterocanon | 2022-02-10 | 2026-12-05 | `107912062138c2f17acc3866667602576ebe450ade78f9ec7a7605439b7ef55b` |
| `engDRA` | Douay-Rheims 1899 | + Deuterocanon | 2026-11-13 | 2026-12-05 | `28147740343e44cede8c86cffb91973f934ddd892a887f621f4df816ffc86834` |
| `eng-rv` | Revised Version 1885 | + Apocrypha | 2026-10-30 | 2026-12-05 | `69252651f89ed5922f650a9a965dff5cc88981708fe5dad87a392f734794208e` |
| `eng-asv` | American Standard Version 1901 | 66 books, front matter | 2026-10-30 | 2026-12-05 | `00b7b6c76cb1eb67b22ca51bd5ac13c2df526c13e1c38e78b862a7a2367f7071` |
| `engwebp` | World English Bible | 66 books, preface, glossary | 2026-11-24 | 2026-12-05 | `a78b49d0faf717d128ff95ed89c237722197eaf70ba4f0c169d708795a43964d` |
| `engwebu` | World English Bible | + Deuterocanon | 2026-11-24 | 2026-12-05 | `0f8b7a4ae72700c27e0aebaf6a30ae0a9d02695ecaf535292099a7f2f603d18c` |
| `engwmb` | World Messianic Bible | 66 books | 2026-11-24 | 2026-12-05 | `a85bee271ad4a0314fbebcb1837213e4ce8bc005f193bdf5c0a78c79a71dfc8b` |
| `engbsb` | Berean Standard Bible | 66 books | 2026-10-30 | 2026-12-05 | `75ca91d5a5c69ca4cbdeabdb03ea1a458db20cf3966abe15d86df086acf7fbc4` |
| `engmsb` | Majority Standard Bible | 66 books | 2026-10-30 | 2026-12-05 | `8224adbd55ddde440d2461234590caf01c3c91b2d0a260b6c00703769077384b` |
| `engnet` | NET Bible | 66 books (no notes) | 2026-10-30 | 2026-12-05 | `f6541e3790f9fc47ec77cb6cb574e85a0555db1c19ed1e7f588724a0eae606c1` |
| `eng-t4t` | Translation for Translators | 66 books, front matter | 2026-10-30 | 2026-12-05 | `c116f36cf7e21a5f8668dc556c98f5bcc10be3281fcf06456eb66c2e09ec2073` |

`<id>.SHA256SUMS` holds a checksum for every file in a folder. `pnpm test` fails if any
file no longer matches. It also checks each folder's book, chapter and verse counts and
the features recorded for it in `src/lib/bible/edition.ts`.

The T4T glossary file (`106-GLOeng-t4t.usfm`) holds only its `\id` line, so the app
treats T4T as having no glossary.

To update to a newer eBible release, replace a whole folder with a fresh unzip, then
regenerate its checksum file, for example:

```bash
cd bible-source/ebible/eng-kjv2006 && shasum -a 256 * > ../eng-kjv2006.SHA256SUMS
```

## Licences

The notices the app prints on the About page are in `src/lib/bible/edition.ts`.

- **Public domain:** KJV (both folders and the Cambridge Paragraph Bible), Geneva,
  Douay-Rheims, RV, ASV, WEB, WMB, BSB, MSB. For the KJV, letters patent issued by King
  James mean that printing it in the United Kingdom, or importing printed copies into
  the UK, needs permission. "World English Bible" and "World Messianic Bible" are
  trademarks: the text must not be changed under those names.
- **Wycliffe (Terry Noble):** CC BY-NC-ND 4.0. Share unchanged, not for profit.
- **Translation for Translators (Ellis W. Deibler, Jr.):** CC BY-SA 4.0.
- **NET Bible (Biblical Studies Press):** free non-commercial use of the text without the
  notes, with the acknowledgment printed on the About page. See
  https://netbible.com/copyright/.
