# Scripture source

These files are the King James Version as published by [eBible.org](https://ebible.org).
They are copied here **exactly as downloaded**. Do not edit them. The app reads them as
the only authority for the scripture text.

| Edition | Contents | Downloaded from | Zip SHA-256 |
| --- | --- | --- | --- |
| `eng-kjv2006` | 66 books (default) | https://ebible.org/Scriptures/eng-kjv2006_usfm.zip | `b6faa67117ccaba49df9e7df224a553f11758ae7c5d58f0f7979e2b73ac4480b` |
| `eng-kjv` | 66 books + Apocrypha + 1611 preface | https://ebible.org/Scriptures/eng-kjv_usfm.zip | `9d37aa78180ceefd5e4aeeaedceccf16f21484e5eb17d5662e8beff31bc3d8a5` |

- eBible.org release date: **2026-11-15** (from `copr.htm` in each folder).
- Downloaded: 2026-12-04.
- `eng-kjv2006.SHA256SUMS` and `eng-kjv.SHA256SUMS` hold a checksum for every file.
  `pnpm test` fails if any file no longer matches.

To update to a newer eBible release, replace a whole folder with a fresh unzip, then
regenerate its checksum file:

```bash
cd bible-source/ebible/eng-kjv2006 && shasum -a 256 * > ../eng-kjv2006.SHA256SUMS
```

## License

Public domain. From eBible.org's `copr.htm`: letters patent issued by King James mean
that printing this translation in the United Kingdom, or importing printed copies into
the UK, needs permission. Outside the UK it is in the public domain.
