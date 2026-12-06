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
	/** The text of each footnote in printed text, in order (not its `\fr` reference). */
	footnotes: string[];
}

export interface ExpectedOptions {
	showPilcrows: boolean;
	showHeadings: boolean;
	parallelRefs: boolean;
	/**
	 * What to put in the text where a footnote is called from. Nothing by default; the
	 * PDF check puts a placeholder there, because the PDF has the footnote's mark.
	 */
	noteMark?: string;
}

const NOTE = /\uE000(\d+)\uE001/g;

/** A footnote's text: no caller, no `\fr` reference, no markers, no Strong's numbers. */
function footnoteText(body: string) {
	return (
		body
			.replace(/^\s*\S+\s?/, '')
			.replace(/^\\fr [^\\]*/, '')
			// the note's own markers (`\ft`, `\fq*` ...) first: one may stand inside `\w`
			.replace(/\\\+?f[a-z]+\*/g, '')
			.replace(/\\\+?f[a-z]+ ?/g, '')
			.replace(/\\\+?w ([^|\\]*)\|[^\\]*\\\+?w\*/g, '$1')
			.replace(/\\\+?[a-z]+\d*\*/g, '')
			.replace(/\\\+?[a-z]+\d* ?/g, '')
			.replace(/\s+/g, ' ')
			.trim()
	);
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
		.replace(/\\vp ([^\\]*)\\vp\*/g, '$1')
		.replace(NOTE, options.noteMark ?? '');
	if (!options.showPilcrows) out = out.replace(/¶\s*/g, '');
	if (/\\/.test(out)) throw new Error(`Unremoved marker in: ${out}`);
	return out.replace(/\s+/g, ' ').trim();
}

export function readExpected(source: string, options: ExpectedOptions): ExpectedBook {
	const printedNumbers = [
		...source.matchAll(/\\cp (\S+)/g),
		...source.matchAll(/\\v \S+ \\vp ([^\\]*)\\vp\*/g),
	].map((m) => m[1].trim());
	const notes: string[] = [];
	const text = source
		.replace(/^﻿/, '')
		// footnotes are read on their own; a placeholder keeps their place in the text
		.replace(/\\f (.*?)\\f\*/gs, (_, body: string) => {
			const note = footnoteText(body);
			// A note with no text (only a mark and a reference) is not printed.
			if (!note) return '';
			notes.push(note);
			return `\uE000${notes.length - 1}\uE001`;
		})
		// cross-references are not shown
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
		footnotes: [],
	};
	/** The footnotes called from a piece of text that is printed. */
	const shown = (piece: string) => {
		for (const m of piece.matchAll(NOTE)) book.footnotes.push(notes[Number(m[1])]);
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
			shown(v[2]);
			book.verses.set(`${book.code}.${chapter}.${verse}`, clean(v[2], options));
		} else if (TEXT_PARAGRAPHS.has(marker)) {
			shown(rest);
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
			if (options.showHeadings) shown(rest);
			if (options.showHeadings && body) book.others.push({ kind: marker, text: body });
		} else if (REFERENCES.has(marker)) {
			const body = clean(rest, options);
			if (options.parallelRefs) shown(rest);
			if (options.parallelRefs && body) book.others.push({ kind: marker, text: body });
		} else if (ALWAYS_SHOWN.has(marker)) {
			shown(rest);
			const body = clean(rest, options);
			if (body) book.others.push({ kind: marker, text: body });
		} else {
			throw new Error(`Unknown marker \\${marker}`);
		}
	}
	return book;
}
