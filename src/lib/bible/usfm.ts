/**
 * USFM reader for the eBible.org King James Version files in `bible-source/`.
 *
 * The reader never changes scripture text. It only:
 * - removes markup (markers, Strong's numbers, footnote bodies), and
 * - collapses runs of whitespace to one space, as USFM defines whitespace.
 *
 * Any marker it does not know makes it throw, so no text can be dropped silently.
 */

export type Testament = 'OT' | 'APOC' | 'NT';

/** Character styles from the source. */
export interface RunStyle {
	/** `\add`: words the translators supplied (printed in italics). */
	add?: boolean;
	/** `\nd`: the divine name, e.g. LORD, GOD, Jah. */
	nd?: boolean;
	/** `\wj`: words of Jesus. */
	wj?: boolean;
	/** `\tl`: transliterated word, e.g. the Hebrew letters in Psalm 119. */
	tl?: boolean;
}

export type Inline =
	| ({ k: 'text'; text: string } & RunStyle)
	/** A `¶` from the source, with the whitespace that follows it. */
	| { k: 'pilcrow'; text: string }
	/** A verse marker `\v N`. The verse's text is every run until the next marker. */
	| { k: 'verse'; n: string };

export type BlockType =
	| 'p' // paragraph
	| 'q1' // poetry line
	| 'b' // blank line
	| 'd' // Psalm title
	| 's1' // section heading (Psalm 119 letters, epistle subscriptions, ...)
	| 'ms1' // major section heading
	| 'imt1' // introduction main title (1611 preface)
	| 'is1' // introduction section heading
	| 'ip'; // introduction paragraph

export interface Block {
	type: BlockType;
	/** The chapter this block is in, or null before the first `\c`. */
	chapter: number | null;
	/** True for the first block after a `\c` marker. */
	chapterStart: boolean;
	items: Inline[];
}

export interface Note {
	verseId: string;
	/** The footnote text with markup removed. Not shown in the PDF yet. */
	text: string;
}

export interface Book {
	/** The USFM book code, e.g. `GEN`, `1KI`, `PSA`. */
	code: string;
	/** The source file name the book came from. */
	file: string;
	/** Order in the edition. */
	order: number;
	testament: Testament | 'FRONT';
	/** `\h`: the short name, e.g. "1 Kings". */
	name: string;
	/** `\toc1`: the long name. */
	longName: string;
	/** `\mt1` / `\mt2`: the main title lines. */
	titles: Inline[][];
	/** Chapter numbers as they appear in the source (Greek Esther starts at 10). */
	chapters: number[];
	blocks: Block[];
	notes: Note[];
}

const PARAGRAPH_MARKERS = new Set<BlockType>([
	'p',
	'q1',
	'b',
	'd',
	's1',
	'ms1',
	'imt1',
	'is1',
	'ip',
]);
const CHAR_STYLES = new Set(['add', 'nd', 'wj', 'tl']);
const METADATA_MARKERS = new Set(['id', 'ide', 'h', 'toc1', 'toc2', 'toc3']);

/** Order number from the eBible file name, e.g. `02-GENeng-kjv2006.usfm` → 2. */
export function fileOrder(file: string) {
	const match = /^(\d+)-/.exec(file.split('/').pop() || '');
	if (!match) throw new Error(`Unexpected source file name: ${file}`);
	return Number(match[1]);
}

/** eBible numbers its files 00 front matter, 01-40 OT, 41-69 Apocrypha, 70+ NT. */
export function testamentFromOrder(order: number): Book['testament'] {
	if (order === 0) return 'FRONT';
	if (order <= 40) return 'OT';
	if (order <= 69) return 'APOC';
	return 'NT';
}

const MARKER = /\\(\+?)([a-z]+[0-9]*)(\*?)/g;

/** Parse one USFM book file. */
export function parseBook(source: string, file: string): Book {
	const text = source.replace(/^﻿/, '');
	const order = fileOrder(file);
	const book: Book = {
		code: '',
		file,
		order,
		testament: testamentFromOrder(order),
		name: '',
		longName: '',
		titles: [],
		chapters: [],
		blocks: [],
		notes: [],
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
		const style: RunStyle = {};
		for (const s of styles) style[s as keyof RunStyle] = true;
		// Split out pilcrows so they can be hidden without touching the words.
		const parts = value.split(/(¶\s*)/);
		for (const part of parts) {
			if (!part) continue;
			if (part.startsWith('¶')) target.push({ k: 'pilcrow', text: part });
			else target.push({ k: 'text', text: part, ...style });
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
			} else if (CHAR_STYLES.has(name)) {
				const top = styles.pop();
				if (top !== name) throw new Error(`${file}: \\${name}* closes \\${top}`);
			} else {
				throw new Error(`${file}: unknown closing marker \\${plus}${name}*`);
			}
		} else if (METADATA_MARKERS.has(name)) {
			const value = restOfLine();
			if (name === 'id') book.code = value.split(/\s+/)[0];
			if (name === 'h') book.name = value;
			if (name === 'toc1') book.longName = value;
		} else if (name === 'mt1' || name === 'mt2') {
			const title: Inline[] = [];
			book.titles.push(title);
			target = title;
			eatSpace();
		} else if (name === 'c') {
			chapter = Number(word());
			if (!Number.isInteger(chapter)) throw new Error(`${file}: bad chapter number`);
			book.chapters.push(chapter);
			chapterStartPending = true;
			verse = null;
			target = null;
		} else if (name === 'v') {
			verse = word();
			if (!target || !book.blocks.length || target === book.titles.at(-1)) {
				throw new Error(`${file}: verse ${chapter}:${verse} outside of a paragraph`);
			}
			target.push({ k: 'verse', n: verse });
		} else if (PARAGRAPH_MARKERS.has(name as BlockType)) {
			if (styles.length || inWord)
				throw new Error(`${file}: \\${name} inside \\${styles}`);
			startBlock(name as BlockType);
			eatSpace();
		} else if (name === 'w') {
			inWord = true;
			inWordAttributes = false;
			eatSpace();
		} else if (CHAR_STYLES.has(name)) {
			styles.push(name);
			eatSpace();
		} else if (name === 'f') {
			const end = text.indexOf('\\f*', next);
			if (end === -1) throw new Error(`${file}: unclosed footnote`);
			const body = text.slice(next, end);
			book.notes.push({
				verseId: `${book.code}.${chapter}.${verse}`,
				text: body
					.replace(/^\s*\+\s*/, '')
					.replace(/\\fr\s+\S+\s*/, '')
					.replace(/\\[a-z]+\*?\s?/g, '')
					.replace(/\s+/g, ' ')
					.trim(),
			});
			next = end + 3;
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
	book.titles = book.titles.map(normalizeWhitespace);
	return book;
}

/**
 * Collapse whitespace the way USFM defines it: any run of whitespace is one space.
 * Trims at the start and end of each block and around each verse marker, because
 * the space between verses is layout, not text.
 */
function normalizeWhitespace(items: Inline[]): Inline[] {
	const out: Inline[] = [];
	let lastEndsWithSpace = true; // start of block: drop leading space
	for (const item of items) {
		if (item.k === 'verse') {
			trimEnd(out);
			out.push(item);
			lastEndsWithSpace = true;
			continue;
		}
		let value = item.text.replace(/\s+/g, ' ');
		if (lastEndsWithSpace) value = value.replace(/^ /, '');
		if (!value) continue;
		lastEndsWithSpace = value.endsWith(' ');
		const prev = out.at(-1);
		if (
			prev &&
			prev.k === 'text' &&
			item.k === 'text' &&
			!!prev.add === !!item.add &&
			!!prev.nd === !!item.nd &&
			!!prev.wj === !!item.wj &&
			!!prev.tl === !!item.tl
		) {
			prev.text += value;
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
		last.text = last.text.replace(/ $/, '');
		if (last.text) return;
		out.pop();
	}
}

/** Text of a list of inline runs, with or without the pilcrows. */
export function inlineText(items: Inline[], showPilcrows = true) {
	return items
		.map((item) =>
			item.k === 'verse' ? '' : item.k === 'pilcrow' && !showPilcrows ? '' : item.text,
		)
		.join('');
}
