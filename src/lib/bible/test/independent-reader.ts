/**
 * A second, separately written reader of the eBible USFM files.
 *
 * It shares no code with `usfm.ts` or `layout.ts` on purpose: it removes markup with
 * plain text substitutions, so a bug in the app's parser or renderer cannot hide
 * itself by being repeated here. It is used only by the tests and `verify-pdf`.
 */

export interface ExpectedBook {
	code: string;
	/** Verse id `BOOK.chapter.verse` → text, in source order. */
	verses: Map<string, string>;
	/** Every other piece of source text (titles, headings, prologues), in order. */
	others: { kind: string; text: string }[];
	/** Chapter labels (`\cl`), which may be printed in place of "Chapter N". */
	chapterLabels: string[];
	/** Numbers a chapter or verse is printed with (`\cp`, `\vp`), e.g. "12a". */
	printedNumbers: string[];
}

export interface ExpectedOptions {
	showPilcrows: boolean;
	showHeadings: boolean;
	parallelRefs: boolean;
}

const PARAGRAPH_MARKERS = [
	'id',
	'ide',
	'h',
	'toc1',
	'toc2',
	'toc3',
	'periph',
	'mt1',
	'mt2',
	'mt3',
	'mt4',
	'imt1',
	'imt4',
	'is1',
	'is2',
	'ip',
	'im',
	'imi',
	'ipi',
	'iq1',
	'ili',
	'iex',
	'ib',
	'ms1',
	'ms2',
	's1',
	's2',
	'd',
	'qa',
	'sp',
	'r',
	'sr',
	'mr',
	'c',
	'cp',
	'cl',
	'v',
	'p',
	'm',
	'nb',
	'pi1',
	'pi2',
	'mi',
	'pmo',
	'pc',
	'li1',
	'li2',
	'li3',
	'q1',
	'q2',
	'q3',
	'qr',
	'qc',
	'pr',
	'tr',
	'b',
];
// prettier-ignore
const PARAGRAPH = new RegExp(`(?=\\\\(?:${PARAGRAPH_MARKERS.join('|')})(?:\\s|$))`);

/** Paragraphs whose text belongs to the verse before them. */
const TEXT_PARAGRAPHS = new Set([
	'p',
	'm',
	'nb',
	'pi1',
	'pi2',
	'mi',
	'pmo',
	'pc',
	'li1',
	'li2',
	'li3',
	'q1',
	'q2',
	'q3',
	'qr',
	'qc',
	'pr',
	'tr',
]);
const HEADINGS = new Set(['d', 's1', 's2', 'ms1', 'ms2', 'qa', 'sp']);
const REFERENCES = new Set(['r', 'sr', 'mr']);
const ALWAYS_SHOWN = new Set([
	'mt1',
	'mt2',
	'mt3',
	'mt4',
	'imt1',
	'imt4',
	'is1',
	'is2',
	'ip',
	'im',
	'imi',
	'ipi',
	'iq1',
	'ili',
	'iex',
]);
const SKIPPED = new Set(['ide', 'h', 'toc1', 'toc2', 'toc3', 'periph', 'b', 'ib', 'cp']);

const CHARACTER_MARKERS =
	'w|add|nd|wj|tl|it|bd|em|bk|k|qs|qt|sc|sup|wh|xt|va|qac|ord|tc1|tc2';

function clean(text: string, options: ExpectedOptions) {
	let out = text
		// character style markers: `\add `, `\add*`, `\+nd `, `\+nd*`, `\tc1 ` ...
		.replace(new RegExp(`\\\\\\+?(?:${CHARACTER_MARKERS})\\*`, 'g'), '')
		.replace(new RegExp(`\\\\\\+?(?:${CHARACTER_MARKERS})(?: |(?=\\s)|$)`, 'g'), '')
		// a verse number printed inside the text is kept as text
		.replace(/\\vp ([^\\]*)\\vp\*/g, '$1');
	if (!options.showPilcrows) out = out.replace(/¶\s*/g, '');
	if (/\\/.test(out)) throw new Error(`Unremoved marker in: ${out}`);
	return out.replace(/\s+/g, ' ').trim();
}

export function readExpected(source: string, options: ExpectedOptions): ExpectedBook {
	const printedNumbers = [
		...source.matchAll(/\\cp (\S+)/g),
		...source.matchAll(/\\v \S+ \\vp ([^\\]*)\\vp\*/g),
	].map((m) => m[1].trim());
	const text = source
		.replace(/^﻿/, '')
		// footnotes and cross-references are not scripture text and are not shown
		.replace(/\\f .*?\\f\*/gs, '')
		.replace(/\\x .*?\\x\*/gs, '')
		// pictures are not printed, and their captions with them
		.replace(/\\fig .*?\\fig\*/gs, '')
		// Strong's numbers: `\w word|strong="H1234"\w*` → `word`
		.replace(/\\\+?w ([^|\\]*)\|[^\\]*\\\+?w\*/g, '$1')
		// the number a verse is printed with (`\v 12a \vp 1\vp*`) is not text
		.replace(/(\\v \S+ )\\vp [^\\]*\\vp\*\s?/g, '$1');
	if (/\|\s*[a-z-]+="/.test(text)) throw new Error('Unremoved word attribute');

	const book: ExpectedBook = {
		code: '',
		verses: new Map(),
		others: [],
		chapterLabels: [],
		printedNumbers,
	};
	let chapter = '';
	let verse: string | null = null;
	for (const chunk of text.split(PARAGRAPH)) {
		const m = /^\\([a-z0-9]+)\s?([\s\S]*)$/.exec(chunk);
		if (!m) {
			if (chunk.trim())
				throw new Error(`Text before first marker: ${chunk.slice(0, 40)}`);
			continue;
		}
		const [, marker, rest] = m;
		if (marker === 'id') {
			book.code = rest.trim().split(/\s+/)[0];
		} else if (SKIPPED.has(marker)) {
			continue;
		} else if (marker === 'cl') {
			book.chapterLabels.push(rest.trim());
		} else if (marker === 'c') {
			chapter = rest.trim();
			verse = null;
		} else if (marker === 'v') {
			const v = /^(\S+)\s?([\s\S]*)$/.exec(rest)!;
			verse = v[1];
			book.verses.set(`${book.code}.${chapter}.${verse}`, clean(v[2], options));
		} else if (TEXT_PARAGRAPHS.has(marker)) {
			const body = clean(rest, options);
			if (!body) continue;
			if (verse) {
				const id = `${book.code}.${chapter}.${verse}`;
				book.verses.set(id, `${book.verses.get(id)} ${body}`.trim());
			} else {
				book.others.push({ kind: marker, text: body });
			}
		} else if (HEADINGS.has(marker)) {
			const body = clean(rest, options);
			if (options.showHeadings && body) book.others.push({ kind: marker, text: body });
		} else if (REFERENCES.has(marker)) {
			const body = clean(rest, options);
			if (options.parallelRefs && body) book.others.push({ kind: marker, text: body });
		} else if (ALWAYS_SHOWN.has(marker)) {
			const body = clean(rest, options);
			if (body) book.others.push({ kind: marker, text: body });
		} else {
			throw new Error(`Unknown marker \\${marker}`);
		}
	}
	return book;
}
