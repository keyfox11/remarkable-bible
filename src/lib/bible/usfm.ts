/**
 * USFM reader for the eBible.org Bibles in `bible-source/`.
 *
 * The reader never changes scripture text. It only:
 * - removes markup (markers, Strong's numbers, footnote and cross-reference bodies), and
 * - collapses runs of whitespace to one space, as USFM defines whitespace.
 *
 * Any marker it does not know makes it throw, so no text can be dropped silently.
 */

export type Testament = 'OT' | 'APOC' | 'NT';
/** Where a book goes: a testament, the front matter, or the glossary at the back. */
export type BookPlace = Testament | 'FRONT' | 'BACK';

/** Character styles from the source, by USFM marker name. */
export const CHAR_STYLES = [
	'add', // words the translators supplied (italics)
	'nd', // the divine name, e.g. LORD
	'wj', // words of Jesus
	'tl', // transliterated words, e.g. Hebrew letters
	'it', // italic
	'bd', // bold
	'em', // emphasis
	'bk', // a book's name
	'k', // a keyword (glossary entries)
	'qs', // "Selah"
	'qt', // quoted text
	'sc', // small capitals: shown as written, see layout.ts
	'sup', // superscript
	'wh', // a word from the glossary
	'xt', // a reference to another passage, in the text itself
	'vp', // a verse number printed inside a verse's text (not after \v)
	'va', // an alternative verse number, printed in the text
	'qac', // an acrostic letter at the start of a poetry line
	'ord', // the ending of an ordinal number, e.g. "th" in "8th"
] as const;
export type CharStyle = (typeof CHAR_STYLES)[number];

export type Inline =
	/** Source text. `style` lists its character styles, sorted, space separated. */
	| { k: 'text'; text: string; style: string }
	/** A `¶` from the source, with the whitespace that follows it. */
	| { k: 'pilcrow'; text: string }
	/**
	 * A verse marker `\v N`. The verse's text is every run until the next marker.
	 * `pub` is the number the edition prints instead (`\vp`), if it differs.
	 */
	| { k: 'verse'; n: string; pub?: string }
	/** The start of a table cell (`\tc1`, `\tc2`). Layout only. */
	| { k: 'cell'; n: number }
	/** Where a footnote is called from: index into `Book.footnotes`. Layout only. */
	| { k: 'note'; n: number };

/** Paragraphs of scripture text. Text in them belongs to the verse before it. */
export const BODY_TYPES = [
	'p', // paragraph
	'm', // paragraph without first-line indent
	'nb', // paragraph that goes on from the previous chapter
	'pi1', // indented paragraph
	'pi2',
	'mi', // indented, no first-line indent
	'pmo', // embedded opening or closing
	'pc', // centred
	'li1', // list items
	'li2',
	'li3',
	'q1', // poetry lines
	'q2',
	'q3',
	'qr', // poetry line, right aligned
	'qc', // poetry line, centred
	'pr', // paragraph, right aligned
	'tr', // table row
] as const;
/** Headings from the source, shown with the "headings" setting. */
export const HEADING_TYPES = [
	'd', // Psalm title
	's1', // section heading
	's2',
	'ms1', // major section heading
	'ms2',
	'qa', // acrostic heading (Psalm 119 letters)
	'sp', // speaker (Song of Solomon)
] as const;
/** Parallel passage references, shown with their own setting. */
export const REFERENCE_TYPES = [
	'r', // parallel passages, under a heading
	'sr', // the passage a section covers
	'mr', // the range a major section covers, e.g. "Psalms 1—41"
] as const;
/** Introductions, prefaces and glossaries. Always shown with their book. */
export const INTRO_TYPES = [
	'imt1', // introduction titles
	'imt4',
	'is1', // introduction section heading
	'is2',
	'ip', // introduction paragraph
	'im', // introduction paragraph without indent
	'imi', // indented
	'ipi', // indented, with first-line indent
	'iq1', // introduction poetry line
	'ili', // introduction list item (and glossary entries)
	'iex', // explanation in the text, e.g. where Greek Esther's chapters go
] as const;

/** Title lines that come after other text, e.g. a "Preface" title inside the front matter. */
export const TITLE_TYPES = ['mt1', 'mt2', 'mt3', 'mt4'] as const;

export type BlockType =
	| (typeof BODY_TYPES)[number]
	| (typeof TITLE_TYPES)[number]
	| (typeof HEADING_TYPES)[number]
	| (typeof REFERENCE_TYPES)[number]
	| (typeof INTRO_TYPES)[number]
	| 'b' // blank line
	| 'ib'; // blank line in an introduction

export interface Block {
	type: BlockType;
	/** The chapter this block is in, or null before the first `\c`. */
	chapter: number | null;
	/** True for the first block after a `\c` marker. */
	chapterStart: boolean;
	items: Inline[];
}

/** A footnote (`\f ... \f*`). Its text is source text; the rest is where it belongs. */
export interface Footnote {
	/** Index in `Book.footnotes`, in source order. */
	n: number;
	/** The chapter it is in, or null before the first `\c`. */
	chapter: number | null;
	/** The verse it is in, or null outside verses. */
	verse: string | null;
	/** `\fr`: the reference the note gives for itself, e.g. "1:1". */
	ref: string;
	/** The note text. Its `\fq`, `\fqa` ... parts are styles named after their markers. */
	items: Inline[];
}

export interface Title {
	/** 1 for `\mt1`, 2 for `\mt2` ... */
	level: number;
	items: Inline[];
}

export interface Book {
	/** The USFM book code, e.g. `GEN`, `1KI`, `PSA`. */
	code: string;
	/** The source file name the book came from. */
	file: string;
	/** Order number from the file name. */
	order: number;
	place: BookPlace;
	/** `\h`: the short name, e.g. "1 Kings". */
	name: string;
	/** `\toc1`: the long name. */
	longName: string;
	/** `\mt1` ... `\mt4`: the main title lines. */
	titles: Title[];
	/** Chapter numbers from the `\c` markers (Greek Esther may start at 10). */
	chapters: number[];
	/**
	 * How each chapter is numbered in print, when the edition says (`\cp`), e.g. "11" for
	 * chapter 1 of the Greek additions to Esther. Otherwise the `\c` number.
	 */
	chapterNames: Record<number, string>;
	/**
	 * Chapter labels from the source (`\cl`): a word for every chapter, e.g. "Psalm",
	 * when it comes before the first chapter, or a whole label, e.g. "CHAPTER 1".
	 */
	chapterLabelWord: string | null;
	chapterLabels: Record<number, string>;
	blocks: Block[];
	footnotes: Footnote[];
}

const OT_BOOKS =
	`GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO
	ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL`.split(/\s+/);
const NT_BOOKS =
	`MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS
	1PE 2PE 1JN 2JN 3JN JUD REV`.split(/\s+/);
/** Front matter: prefaces, introductions, and other matter such as a dedication. */
const FRONT_BOOKS = ['FRT', 'INT', 'OTH'];
/** Back matter: glossaries, appendices, and extra matter such as errata. */
const BACK_BOOKS = ['GLO', 'BAK', 'XXA', 'XXB', 'XXC', 'XXD', 'XXE', 'XXF', 'XXG'];
/** Deuterocanonical books and other Apocrypha that eBible's editions use. */
const APOC_BOOKS =
	`TOB JDT ESG WIS SIR BAR LJE S3Y SUS BEL 1MA 2MA 3MA 4MA 1ES 2ES MAN PS2 DAG PSS`.split(
		/\s+/,
	);

/** Every book code the app knows, front matter first, in the usual order. */
export const BOOK_CODES = [
	...FRONT_BOOKS,
	...OT_BOOKS,
	...APOC_BOOKS,
	...NT_BOOKS,
	...BACK_BOOKS,
];

/** Where a book belongs, from its code. */
export function bookPlace(code: string): BookPlace {
	if (OT_BOOKS.includes(code)) return 'OT';
	if (NT_BOOKS.includes(code)) return 'NT';
	if (APOC_BOOKS.includes(code)) return 'APOC';
	if (FRONT_BOOKS.includes(code)) return 'FRONT';
	if (BACK_BOOKS.includes(code)) return 'BACK';
	throw new Error(`Unknown book code ${code}`);
}

/**
 * Sort key for a book. The testaments use the usual order. The Apocrypha and the front
 * and back matter keep the edition's own order, from the file names.
 */
export function bookSortKey(book: Pick<Book, 'code' | 'place' | 'order'>) {
	const place = ['FRONT', 'OT', 'APOC', 'NT', 'BACK'].indexOf(book.place);
	const within =
		book.place === 'OT'
			? OT_BOOKS.indexOf(book.code)
			: book.place === 'NT'
				? NT_BOOKS.indexOf(book.code)
				: book.order;
	return place * 1000 + within;
}

/** Order number from an eBible file name, e.g. `02-GENeng-kjv2006.usfm` → 2. */
export function fileOrder(file: string) {
	const match = /^(\d+)-/.exec(file.split('/').pop() || '');
	if (!match) throw new Error(`Unexpected source file name: ${file}`);
	return Number(match[1]);
}

const PARAGRAPH_MARKERS = new Set<string>([
	...BODY_TYPES,
	...HEADING_TYPES,
	...REFERENCE_TYPES,
	...INTRO_TYPES,
	'b',
	'ib',
]);
const CHAR_STYLE_SET = new Set<string>(CHAR_STYLES);
/** Lines that name or describe a file, not printed. `\periph` names a part of the front matter. */
const METADATA_MARKERS = new Set(['id', 'ide', 'h', 'toc1', 'toc2', 'toc3', 'periph']);
const TITLE_MARKER = /^mt([1-4])$/;
/** Cross-references, and pictures with their captions: not shown. */
const SKIPPED_NOTES = new Set(['x', 'fig']);

const MARKER = /\\(\+?)([a-z]+[0-9]*)(\*?)/g;

/** Parse one USFM book file. */
export function parseBook(source: string, file: string): Book {
	const text = source.replace(/^﻿/, '');
	const order = fileOrder(file);
	const book: Book = {
		code: '',
		file,
		order,
		place: 'OT',
		name: '',
		longName: '',
		titles: [],
		chapters: [],
		chapterNames: {},
		chapterLabelWord: null,
		chapterLabels: {},
		blocks: [],
		footnotes: [],
	};

	let chapter: number | null = null;
	let chapterStartPending = false;
	let verse: string | null = null;
	/** Where inline content currently goes. */
	let target: Inline[] | null = null;
	const styles: string[] = [];
	/** Inside `\w ...\w*`: text after `|` is attributes, not scripture. */
	let inWord = false;
	let inWordAttributes = false;

	const startBlock = (type: BlockType) => {
		const block: Block = {
			type,
			chapter,
			chapterStart: chapterStartPending,
			items: [],
		};
		chapterStartPending = false;
		book.blocks.push(block);
		target = block.items;
	};

	const addText = (raw: string) => {
		if (!raw) return;
		let value = raw;
		if (inWord) {
			if (inWordAttributes) return;
			const bar = value.indexOf('|');
			if (bar !== -1) {
				value = value.slice(0, bar);
				inWordAttributes = true;
			}
		}
		if (!value) return;
		if (!target) {
			if (/^\s*$/.test(value)) return;
			throw new Error(`${file}: text outside of a paragraph: ${JSON.stringify(value)}`);
		}
		const style = [...new Set(styles)].sort().join(' ');
		// Split out pilcrows so they can be hidden without touching the words.
		const parts = value.split(/(¶\s*)/);
		for (const part of parts) {
			if (!part) continue;
			if (part.startsWith('¶')) target.push({ k: 'pilcrow', text: part });
			else target.push({ k: 'text', text: part, style });
		}
	};

	let pos = 0;
	MARKER.lastIndex = 0;
	let match: RegExpExecArray | null;
	while ((match = MARKER.exec(text))) {
		addText(text.slice(pos, match.index));
		const [, plus, name, close] = match;
		let next = MARKER.lastIndex;
		const restOfLine = () => {
			const end = text.indexOf('\n', next);
			const value = text.slice(next, end === -1 ? text.length : end);
			next = end === -1 ? text.length : end;
			return value.trim();
		};
		const word = () => {
			const m = /^[ \t]*(\S+)[ \t]?/.exec(text.slice(next));
			if (!m) throw new Error(`${file}: \\${name} has no number`);
			next += m[0].length;
			return m[1];
		};
		const eatSpace = () => {
			if (text[next] === ' ') next += 1;
		};

		if (close) {
			if (name === 'w') {
				if (!inWord) throw new Error(`${file}: unexpected \\${plus}w*`);
				inWord = false;
				inWordAttributes = false;
			} else if (CHAR_STYLE_SET.has(name)) {
				const top = styles.pop();
				if (top !== name) throw new Error(`${file}: \\${name}* closes \\${top}`);
			} else {
				throw new Error(`${file}: unknown closing marker \\${plus}${name}*`);
			}
		} else if (METADATA_MARKERS.has(name)) {
			const value = restOfLine();
			if (name === 'id') {
				book.code = value.split(/\s+/)[0];
				book.place = bookPlace(book.code);
			}
			if (name === 'h') book.name = value;
			if (name === 'toc1') book.longName = value;
		} else if (TITLE_MARKER.test(name)) {
			if (book.blocks.length) {
				// A title after other text stays where it is.
				startBlock(name as BlockType);
			} else {
				const title: Title = { level: Number(name.slice(2)), items: [] };
				book.titles.push(title);
				target = title.items;
			}
			eatSpace();
		} else if (name === 'c') {
			chapter = Number(word());
			if (!Number.isInteger(chapter)) throw new Error(`${file}: bad chapter number`);
			book.chapters.push(chapter);
			chapterStartPending = true;
			verse = null;
			target = null;
		} else if (name === 'cp') {
			if (chapter === null) throw new Error(`${file}: \\cp before \\c`);
			book.chapterNames[chapter] = restOfLine();
		} else if (name === 'cl') {
			const label = restOfLine();
			if (chapter === null) book.chapterLabelWord = label;
			else book.chapterLabels[chapter] = label;
		} else if (name === 'v') {
			verse = word();
			if (!target || !book.blocks.length || book.titles.some((t) => t.items === target)) {
				throw new Error(`${file}: verse ${chapter}:${verse} outside of a paragraph`);
			}
			target.push({ k: 'verse', n: verse });
		} else if (name === 'vp' && target?.at(-1)?.k === 'verse') {
			// The number printed for the verse just started. (A \vp anywhere else is a
			// number printed inside the text, kept as text with the `vp` style.)
			const end = text.indexOf('\\vp*', next);
			if (end === -1) throw new Error(`${file}: unclosed \\vp`);
			const last = target.at(-1) as Extract<Inline, { k: 'verse' }>;
			last.pub = text.slice(next, end).trim();
			next = end + 4;
			eatSpace();
		} else if (name === 'tc1' || name === 'tc2') {
			if (!target || book.blocks.at(-1)?.type !== 'tr')
				throw new Error(`${file}: \\${name} outside a table row`);
			target.push({ k: 'cell', n: Number(name.slice(2)) });
			eatSpace();
		} else if (PARAGRAPH_MARKERS.has(name)) {
			if (styles.length || inWord)
				throw new Error(`${file}: \\${name} inside \\${styles}`);
			startBlock(name as BlockType);
			eatSpace();
		} else if (name === 'w') {
			inWord = true;
			inWordAttributes = false;
			eatSpace();
		} else if (CHAR_STYLE_SET.has(name)) {
			styles.push(name);
			eatSpace();
		} else if (name === 'f' || SKIPPED_NOTES.has(name)) {
			const end = text.indexOf(`\\${name}*`, next);
			if (end === -1) throw new Error(`${file}: unclosed \\${name}`);
			if (name === 'f') {
				if (!target) throw new Error(`${file}: footnote outside of a paragraph`);
				const note: Footnote = {
					n: book.footnotes.length,
					chapter,
					verse,
					...parseFootnote(text.slice(next, end), file),
				};
				book.footnotes.push(note);
				target.push({ k: 'note', n: note.n });
			}
			next = end + name.length + 2;
		} else {
			throw new Error(`${file}: unknown marker \\${plus}${name}`);
		}
		pos = next;
		MARKER.lastIndex = next;
	}
	addText(text.slice(pos));
	if (styles.length || inWord)
		throw new Error(`${file}: unclosed \\${styles.join(', \\')}`);
	if (!book.code) throw new Error(`${file}: no \\id`);

	for (const block of book.blocks) block.items = normalizeWhitespace(block.items);
	for (const title of book.titles) title.items = normalizeWhitespace(title.items);
	book.name = navigationName(book.name, book.longName);
	return book;
}

/** Markers that start a part of a footnote, and the style that part is shown in. */
const FOOTNOTE_PARTS: Record<string, string> = {
	ft: '', // the note's text
	fq: 'fq', // a quotation from the verse
	fqa: 'fqa', // an alternative translation
	fk: 'fk', // a keyword
	fl: 'fl', // a label, e.g. "Translator's Note"
	fv: 'fv', // a verse number in the note
	fw: 'fw', // the witness, e.g. a manuscript
	fp: '', // a new paragraph in the note
	xo: '', // a reference written in the note
	xt: 'xt', // a reference to another passage, often left open until the next part
};

/**
 * Read a footnote's body, from after `\f` to before `\f*`: its caller (`+`, `-` or a
 * mark), its `\fr` reference, and its text. The text keeps every letter; markers are
 * removed and become styles, and Strong's numbers are removed as in the verse text.
 */
export function parseFootnote(body: string, file: string) {
	const caller = /^\s*(\S+)\s?/.exec(body);
	if (!caller) throw new Error(`${file}: footnote without a caller`);
	let rest = body.slice(caller[0].length);
	let ref = '';
	const fr = /^\\fr ([^\\]*)/.exec(rest);
	if (fr) {
		ref = fr[1].trim();
		rest = rest.slice(fr[0].length);
	}
	const items: Inline[] = [];
	let part = '';
	const styles: string[] = [];
	let inWordAttributes = false;
	const add = (value: string) => {
		if (!value || inWordAttributes) return;
		const bar = value.indexOf('|');
		if (bar !== -1 && styles.at(-1) === 'w') {
			value = value.slice(0, bar);
			inWordAttributes = true;
		}
		const style = [...new Set([part, ...styles.filter((st) => st !== 'w')])]
			.filter(Boolean)
			.sort()
			.join(' ');
		if (value) items.push({ k: 'text', text: value, style });
	};
	const marker = /\\(\+?)([a-z]+[0-9]*)(\*?)/g;
	let pos = 0;
	let m: RegExpExecArray | null;
	while ((m = marker.exec(rest))) {
		add(rest.slice(pos, m.index));
		pos = marker.lastIndex;
		const [, , name, close] = m;
		// One space ends an opening marker. After a closing marker, a space is text.
		if (!close && rest[pos] === ' ') pos++;
		marker.lastIndex = pos;
		if (name in FOOTNOTE_PARTS) {
			// `\fq*` and the like end their part; the note text goes on.
			part = close ? '' : FOOTNOTE_PARTS[name];
		} else if (name === 'w' || CHAR_STYLE_SET.has(name)) {
			if (close) {
				const top = styles.pop();
				if (top !== name)
					throw new Error(`${file}: \\${name}* closes \\${top} in a footnote`);
				if (name === 'w') inWordAttributes = false;
			} else {
				styles.push(name);
			}
		} else {
			throw new Error(`${file}: unknown marker \\${name} in a footnote`);
		}
	}
	add(rest.slice(pos));
	if (styles.length)
		throw new Error(`${file}: unclosed \\${styles.join(', \\')} in a footnote`);
	return { ref, items: normalizeWhitespace(items) };
}

const SMALL_WORDS = new Set(['of', 'the', 'and', 'to', 'in', 'a', 'an', 'on', 'for']);

/**
 * The book's name for tabs, the top bar and the contents (`\h`, not scripture text).
 * Some editions write it in capitals ("1ST SAMUEL") or cut it short ("2ND KI"): use the
 * full name, in title case ("1st Samuel"), so every book's name looks alike.
 */
export function navigationName(short: string, long: string) {
	let name = short.trim();
	const full = long.trim();
	// Cut off in the middle of a word: "2ND KI" for "2ND KINGS".
	if (full.startsWith(name) && /^\p{L}/u.test(full.slice(name.length))) name = full;
	// Capitals throughout, apart from small words such as "of" ("APOCALYPSE of JOHN").
	const words = name.split(' ');
	const capitals = words.every((w) => !/\p{Ll}/u.test(w) || SMALL_WORDS.has(w));
	if (!capitals || !/\p{Lu}/u.test(name)) return name;
	return name
		.toLowerCase()
		.split(' ')
		.map((word, i) =>
			i > 0 && SMALL_WORDS.has(word)
				? word
				: word.replace(/^\p{Ll}/u, (c) => c.toUpperCase()),
		)
		.join(' ');
}

/**
 * Collapse whitespace the way USFM defines it: any run of whitespace is one space.
 * Trims at the start and end of each block and around each verse marker, because
 * the space between verses is layout, not text. Table cell starts take no space.
 */
function normalizeWhitespace(items: Inline[]): Inline[] {
	const out: Inline[] = [];
	let lastEndsWithSpace = true; // start of block: drop leading space
	let spaceOwed = false;
	for (const item of items) {
		if (item.k === 'verse') {
			trimEnd(out);
			out.push(item);
			lastEndsWithSpace = true;
			continue;
		}
		if (item.k === 'cell') {
			out.push(item);
			continue;
		}
		if (item.k === 'note') {
			// A footnote's mark goes against the word before it: "God\u1d43 created", not
			// "God \u1d43created". The space moves after the mark; the text is the same.
			const prev = out.at(-1);
			if (prev && prev.k === 'text' && prev.text.endsWith(' ')) {
				prev.text = prev.text.slice(0, -1);
				if (!prev.text) out.pop();
				spaceOwed = true;
				lastEndsWithSpace = false;
			}
			out.push(item);
			continue;
		}
		let value = item.text.replace(/\s+/g, ' ');
		if (spaceOwed && !value.startsWith(' ')) value = ' ' + value;
		spaceOwed = false;
		if (lastEndsWithSpace) value = value.replace(/^ /, '');
		if (!value) continue;
		lastEndsWithSpace = value.endsWith(' ');
		const last = out.at(-1);
		if (last && last.k === 'text' && item.k === 'text' && last.style === item.style) {
			last.text += value;
		} else {
			out.push({ ...item, text: value });
		}
	}
	trimEnd(out);
	return out;
}

function trimEnd(out: Inline[]) {
	while (out.length) {
		const last = out[out.length - 1];
		if (last.k === 'verse') return;
		if (last.k === 'cell' || last.k === 'note') {
			// Look past a cell start or footnote mark for the text before it.
			const index = out.findLastIndex((i) => i.k !== 'cell' && i.k !== 'note');
			if (index === -1) return;
			const item = out[index];
			if (item.k === 'verse' || item.k === 'cell' || item.k === 'note') return;
			item.text = item.text.replace(/ $/, '');
			if (!item.text) out.splice(index, 1);
			else return;
			continue;
		}
		last.text = last.text.replace(/ $/, '');
		if (last.text) return;
		out.pop();
	}
}

/** True if the run has the character style. */
export function hasStyle(item: { style: string }, style: CharStyle) {
	return item.style === style || item.style.split(' ').includes(style);
}

/** Text of a list of inline runs, with or without the pilcrows. */
export function inlineText(items: Inline[], showPilcrows = true) {
	return items
		.map((item) =>
			item.k === 'text' || (item.k === 'pilcrow' && showPilcrows) ? item.text : '',
		)
		.join('');
}
