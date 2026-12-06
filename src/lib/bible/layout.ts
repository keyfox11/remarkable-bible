/**
 * Turns parsed books into flow blocks (what is typeset) and renders them to HTML.
 *
 * The HTML is built here, by hand, so that no template formatter can add or remove
 * whitespace inside scripture text. The same function renders the measuring copy, the
 * printed pages and the text check in the tests.
 */
import {
	BODY_TYPES,
	HEADING_TYPES,
	INTRO_TYPES,
	TITLE_TYPES,
	REFERENCE_TYPES,
	type Book,
	type Block,
	type BlockType,
	type Inline,
} from './usfm';
import { getTranslation } from './edition';
import type { BibleOptions } from './settings.svelte';

export type Seg =
	/** The space between two verses. Layout only. */
	| { k: 'space' }
	/** A verse number. Layout only. */
	| { k: 'vnum'; n: string; unit: string }
	/** A large chapter number at the start of a chapter. Layout only. */
	| { k: 'chap'; n: string }
	/** The start of a table cell. Layout only. */
	| { k: 'cell'; n: number }
	/** A footnote's mark in the text, linking to the note. Layout only. */
	| { k: 'note'; id: string; mark: string }
	/** A footnote's reference in the appendix, linking back to the text. Layout only. */
	| { k: 'fnback'; id: string; label: string }
	/** Source text. `unit` names the verse or heading it belongs to. */
	| {
			k: 'text';
			text: string;
			unit: string;
			/** Character styles from the source, space separated. */
			style: string;
			pil?: boolean;
	  };

export type FlowBlockType =
	| BlockType
	| 'mt1'
	| 'mt2'
	| 'mt3'
	| 'mt4'
	| 'chead'
	/** In the footnotes appendix: a book's name, and one footnote. */
	| 'fnbook'
	| 'fn';

export interface FlowBlock {
	type: FlowBlockType;
	/** Extra CSS classes. */
	cls: string;
	segs: Seg[];
	/** Chapter the block is in; null before the first chapter. */
	chapter: number | null;
	/** Element id for links, e.g. `GEN-1`. */
	anchor?: string;
	/** Keep on the same page as the block after it (headings). */
	keepWithNext: boolean;
	/** Can be split between pages at a line break. */
	splittable: boolean;
	/** In "chapter" page break mode, this block starts a new page. */
	breakBefore: boolean;
	/** Layout-only text, such as "Chapter 4". Not source text, except a `\cl` label. */
	label?: string;
}

/** A position inside a block: segment index and character offset. */
export interface Pos {
	seg: number;
	off: number;
}

export function verseUnit(book: string, chapter: number | null, verse: string) {
	return `${book}.${chapter}.${verse}`;
}

/** What is needed to name a book's chapters. */
export type ChapterNaming = Pick<
	Book,
	'code' | 'chapterNames' | 'chapterLabelWord' | 'chapterLabels'
>;

/** How a chapter is numbered in print: `\cp` if the edition gives one. */
export function chapterName(book: Pick<Book, 'chapterNames'>, chapter: number) {
	return book.chapterNames[chapter] ?? String(chapter);
}

/** The label for a chapter in the top bar, e.g. "Chapter 4", "Psalm 62". */
export function chapterLabel(book: ChapterNaming, chapter: number) {
	const word = book.chapterLabelWord ?? (book.code === 'PSA' ? 'Psalm' : 'Chapter');
	return `${word} ${chapterName(book, chapter)}`;
}

/** The heading for a chapter in "heading" style: the edition's own label, if it has one. */
export function chapterHeading(book: ChapterNaming, chapter: number) {
	return book.chapterLabels[chapter] ?? chapterLabel(book, chapter);
}

const BODY = new Set<string>(BODY_TYPES);
const HEADINGS = new Set<string>(HEADING_TYPES);
const REFERENCES = new Set<string>(REFERENCE_TYPES);
// Introductions, and title lines that come after other text, are shown as they are.
const TITLE = new Set<string>(TITLE_TYPES);
const INTRO = new Set<string>([...INTRO_TYPES, ...TITLE_TYPES]);

/**
 * True if a source block is printed with these options. Headings and parallel references
 * can be hidden, unless they hold verses (a psalm title that is verse 1).
 */
export function blockShown(source: Block, options: BibleOptions) {
	if (source.items.some((i) => i.k === 'verse')) return true;
	if (HEADINGS.has(source.type)) return options.showHeadings;
	if (REFERENCES.has(source.type)) return options.parallelRefs;
	return true;
}

/** The element ids of a footnote's mark in the text and of its entry in the appendix. */
export const footnoteIds = (book: string, n: number) => ({
	mark: `fnref-${book}-${n}`,
	note: `fn-${book}-${n}`,
});

/** "a" … "z", then "aa", "ab" … */
export function letterMark(count: number) {
	let out = '';
	for (let n = count; n > 0; n = Math.floor((n - 1) / 26))
		out = String.fromCharCode(97 + ((n - 1) % 26)) + out;
	return out;
}

/**
 * The mark of each printed footnote of a book, by its index: letters that start again
 * at each chapter, or numbers through the book. Notes in hidden headings get none.
 */
export function footnoteMarks(book: Book, options: BibleOptions): Map<number, string> {
	const marks = new Map<number, string>();
	// Some licences do not cover an edition's notes (see `noFootnotes`).
	if (!options.footnotes || getTranslation(options.translation).noFootnotes) return marks;
	let count = 0;
	let chapter: number | null = null;
	const visit = (items: Inline[], inChapter: number | null) => {
		for (const item of items) {
			if (item.k !== 'note') continue;
			// A note with no text (only a mark and a reference) is not printed.
			if (!book.footnotes[item.n].items.length) continue;
			if (options.footnoteMarks === 'letters' && inChapter !== chapter) {
				chapter = inChapter;
				count = 0;
			}
			count++;
			marks.set(
				item.n,
				options.footnoteMarks === 'letters' ? letterMark(count) : String(count),
			);
		}
	};
	for (const title of book.titles) visit(title.items, null);
	for (const block of book.blocks)
		if (blockShown(block, options)) visit(block.items, block.chapter);
	return marks;
}

/** The segment for a footnote's mark, or null if footnotes are not printed. */
function noteSeg(book: Book, n: number, marks: Map<number, string>): Seg | null {
	const mark = marks.get(n);
	return mark === undefined
		? null
		: { k: 'note', id: footnoteIds(book.code, n).mark, mark };
}

/**
 * Build the blocks for one book's text.
 * @param withTitle put the book's main title first (one-chapter books, front matter)
 */
export function buildFlow(book: Book, options: BibleOptions, withTitle: boolean) {
	const blocks: FlowBlock[] = [];
	let extra = 0;
	const nextExtraUnit = (kind: string) => `${book.code}~${kind}~${++extra}`;

	const marks = footnoteMarks(book, options);
	// Titles always get unit numbers first, so numbering does not depend on options.
	extra = book.titles.length;
	if (withTitle) blocks.push(...buildTitleBlocks(book, options));

	let verse: string | null = null;
	let currentChapter: number | null = null;
	let pendingDrop: string | null = null;
	let pendingAnchor: string | null = null;
	let pendingBreak = false;

	for (const source of book.blocks) {
		if (source.chapter !== currentChapter) {
			currentChapter = source.chapter;
			verse = null;
		}
		const isHeading = HEADINGS.has(source.type) || REFERENCES.has(source.type);
		// Unit numbers are given to every heading, shown or not, so they stay stable.
		const unit =
			isHeading || source.items[0]?.k !== 'verse' ? nextExtraUnit(source.type) : '';

		if (source.chapterStart && source.chapter !== null) {
			const n = source.chapter;
			pendingAnchor = `${book.code}-${n}`;
			pendingBreak = options.pageBreaks === 'chapter';
			if (options.chapterStyle === 'heading') {
				blocks.push({
					type: 'chead',
					cls: '',
					segs: [],
					label: chapterHeading(book, n),
					chapter: n,
					anchor: pendingAnchor,
					keepWithNext: true,
					splittable: false,
					breakBefore: pendingBreak,
				});
				pendingAnchor = null;
				pendingBreak = false;
			} else {
				pendingDrop = chapterName(book, n);
			}
		}

		// A heading may hold verses (a psalm title that is verse 1): that is verse text.
		const verseHeading = isHeading && source.items.some((i) => i.k === 'verse');
		if (!blockShown(source, options)) continue;

		if (source.type === 'b' || source.type === 'ib') {
			if (options.verseLayout === 'paragraphs') {
				blocks.push({
					type: source.type,
					cls: '',
					segs: [],
					chapter: source.chapter,
					keepWithNext: false,
					splittable: false,
					breakBefore: false,
				});
			}
			continue;
		}

		if (isHeading && !verseHeading) {
			const segs = inlineSegs(book, source.items, unit, options, marks);
			// An empty heading prints nothing.
			if (!segs.length) continue;
			blocks.push({
				type: source.type,
				cls: '',
				segs,
				chapter: source.chapter,
				anchor: takeAnchor(),
				keepWithNext: true,
				splittable: false,
				breakBefore: takeBreak(),
			});
			continue;
		}

		if (!BODY.has(source.type) && !INTRO.has(source.type) && !verseHeading)
			throw new Error(`No layout for \\${source.type}`);

		// Scripture paragraphs, poetry lines, table rows and introductions. In
		// verse-per-line mode every verse is its own block (a table row is one already).
		const isRow = source.type === 'tr';
		const pieces =
			options.verseLayout === 'verse-per-line' && BODY.has(source.type) && !isRow
				? splitAtVerses(source.items)
				: [source.items];
		for (const items of pieces) {
			const segs: Seg[] = [];
			// Introduction text between verses is not part of the verse before it.
			let blockUnit =
				verse && !INTRO.has(source.type)
					? verseUnit(book.code, source.chapter, verse)
					: unit;
			let drop = false;
			if (
				pendingDrop !== null &&
				BODY.has(source.type) &&
				!isRow &&
				items.some((i) => i.k === 'verse')
			) {
				segs.push({ k: 'chap', n: pendingDrop });
				pendingDrop = null;
				drop = true;
			}
			for (const item of items) {
				if (item.k === 'verse') {
					verse = item.n;
					blockUnit = verseUnit(book.code, source.chapter, verse);
					const atStart = segs.every((s) => s.k === 'chap' || s.k === 'cell');
					if (!atStart) segs.push({ k: 'space' });
					const shown = item.pub ?? item.n;
					// A printed Bible leaves out verse number 1 after a large chapter number,
					// unless the verse is empty: then its number is all there is to show.
					const empty =
						items
							.slice(items.indexOf(item) + 1)
							.find((i) => i.k === 'verse' || i.k === 'text')?.k !== 'text';
					if (!(drop && atStart && shown === '1' && !empty))
						segs.push({ k: 'vnum', n: shown, unit: blockUnit });
					continue;
				}
				if (item.k === 'cell') {
					segs.push({ k: 'cell', n: item.n });
					continue;
				}
				if (item.k === 'note') {
					const seg = noteSeg(book, item.n, marks);
					if (seg) segs.push(seg);
					continue;
				}
				if (item.k === 'pilcrow') {
					if (options.showPilcrows) {
						segs.push({
							k: 'text',
							text: item.text,
							unit: blockUnit,
							style: '',
							pil: true,
						});
					}
					continue;
				}
				segs.push({ k: 'text', text: item.text, unit: blockUnit, style: item.style });
			}
			const vpl = options.verseLayout === 'verse-per-line' && BODY.has(source.type);
			blocks.push({
				type: source.type,
				cls: (vpl ? 'vpl' : '') + (drop ? ' has-dn' : ''),
				segs,
				chapter: source.chapter,
				anchor: takeAnchor(),
				// A title line stays with the text after it.
				keepWithNext: TITLE.has(source.type),
				// A table row is laid out as a grid, and a title line has its own line
				// height, so each stays whole.
				splittable: !isRow && !TITLE.has(source.type),
				breakBefore: takeBreak(),
			});
		}
	}
	return blocks;

	function takeAnchor() {
		const a = pendingAnchor ?? undefined;
		pendingAnchor = null;
		return a;
	}
	function takeBreak() {
		const b = pendingBreak;
		pendingBreak = false;
		return b;
	}
}

/** The book's main title lines (`\mt1` ... `\mt4`) as blocks. */
export function buildTitleBlocks(book: Book, options: BibleOptions): FlowBlock[] {
	const marks = footnoteMarks(book, options);
	return book.titles.map((title, i) => ({
		type: `mt${title.level}` as FlowBlockType,
		cls: '',
		segs: title.items.flatMap((item): Seg[] => {
			if (item.k === 'text')
				return [{ k: 'text', text: item.text, unit: titleUnit(i), style: item.style }];
			if (item.k === 'pilcrow')
				return [{ k: 'text', text: item.text, unit: titleUnit(i), style: '', pil: true }];
			if (item.k === 'note') {
				const seg = noteSeg(book, item.n, marks);
				return seg ? [seg] : [];
			}
			throw new Error(`Unexpected ${item.k} in ${book.code} title`);
		}),
		chapter: null,
		keepWithNext: true,
		splittable: false,
		breakBefore: false,
	}));

	function titleUnit(i: number) {
		return `${book.code}~mt${book.titles[i].level}~${i + 1}`;
	}
}

function splitAtVerses(items: Inline[]): Inline[][] {
	const out: Inline[][] = [];
	for (const item of items) {
		if (item.k === 'verse' || !out.length) out.push([]);
		out[out.length - 1].push(item);
	}
	return out;
}

function inlineSegs(
	book: Book,
	items: Inline[],
	unit: string,
	options: BibleOptions,
	marks: Map<number, string>,
): Seg[] {
	const segs: Seg[] = [];
	for (const item of items) {
		if (item.k === 'verse' || item.k === 'cell')
			throw new Error(`Unexpected ${item.k} in heading ${unit}`);
		if (item.k === 'note') {
			const seg = noteSeg(book, item.n, marks);
			if (seg) segs.push(seg);
			continue;
		}
		if (item.k === 'pilcrow') {
			if (options.showPilcrows)
				segs.push({ k: 'text', text: item.text, unit, style: '', pil: true });
			continue;
		}
		segs.push({ k: 'text', text: item.text, unit, style: item.style });
	}
	return segs;
}

const escapeMap: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
};
export function escapeHTML(value: string) {
	return value.replace(/[&<>"]/g, (c) => escapeMap[c]);
}

/** Render the divine name: each word's first letter, then the rest for small caps. */
function divineNameHTML(text: string, isRunStart: boolean) {
	return text
		.split(/( )/)
		.map((word, i) => {
			if (!word || word === ' ') return word;
			const wordStart = i > 0 || isRunStart;
			if (!wordStart || word.length < 2) return escapeHTML(word);
			// Only letters that are capitals in the source become small capitals, so
			// "LORD’s" keeps its small "s" (small caps would draw it, and the PDF would
			// read it, as a capital S).
			return (
				escapeHTML(word[0]) +
				word
					.slice(1)
					.split(/(\p{Lu}+)/u)
					.map((part, j) =>
						j % 2 ? `<span class="sc">${escapeHTML(part)}</span>` : escapeHTML(part),
					)
					.join('')
			);
		})
		.join('');
}

/** Characters a line may break after: spaces, hyphens, dashes and slashes. */
const BREAK_AFTER = new Set([' ', '-', '\u2010', '\u2013', '\u2014', '/', '\u2026']);

/**
 * True if a line may start at `c` when `prev` comes before it. It may say yes where the
 * browser would not break: the paginator only uses the first such place on each line,
 * so it must never say no where the browser could break.
 */
export function canStartLine(prev: string, c: string) {
	if (c === ' ') return false;
	// An em dash may also start a line.
	return BREAK_AFTER.has(prev) || c === '\u2014';
}

const footnoteIdsFromMark = (id: string) => ({ note: id.replace(/^fnref-/, 'fn-') });
const footnoteIdsFromNote = (id: string) => ({ mark: id.replace(/^fn-/, 'fnref-') });

export const START: Pos = { seg: 0, off: 0 };
export function endPos(block: FlowBlock): Pos {
	return { seg: block.segs.length, off: 0 };
}

/**
 * Render one block, or the part of it from `from` up to (not including) `to`.
 * `contd`: the part continues from the previous page. `cont`: it goes on to the next.
 */
export function blockHTML(
	block: FlowBlock,
	index: number,
	from: Pos = START,
	to: Pos = endPos(block),
	/** Add the `data-u`/`data-s` marks used for measuring and checking. */
	marks = true,
): string {
	const isStart = from.seg === 0 && from.off === 0;
	const isEnd = to.seg >= block.segs.length;
	const classes = ['blk', `blk-${block.type}`];
	if (block.cls) classes.push(block.cls.trim());
	if (!isStart) classes.push('contd');
	if (isStart && block.anchor) classes.push('ch-start');
	if (!isEnd) classes.push('cont');
	const id = isStart && block.anchor ? ` id="${escapeHTML(block.anchor)}"` : '';
	let inner = '';
	let inCell = false;
	if (block.label) inner += escapeHTML(block.label);
	for (let s = from.seg; s < block.segs.length && s <= to.seg; s++) {
		if (s === to.seg && to.off === 0) break;
		const seg = block.segs[s];
		const mark = marks ? ` data-s="${s}"` : '';
		if (seg.k === 'space') {
			inner += ' ';
		} else if (seg.k === 'vnum') {
			// `data-v` lets the check see a verse that has a number but no text.
			const v = marks ? ` data-v="${escapeHTML(seg.unit)}"` : '';
			inner += `<span class="vn"${mark}${v}>${escapeHTML(seg.n)}</span>`;
		} else if (seg.k === 'chap') {
			inner += `<span class="dn"${mark}>${escapeHTML(seg.n)}</span>`;
		} else if (seg.k === 'note') {
			// Only the first piece of a split block holds the id, as with chapter anchors.
			const { note } = footnoteIdsFromMark(seg.id);
			inner += `<a class="fn" id="${seg.id}" href="#${note}">${escapeHTML(seg.mark)}</a>`;
		} else if (seg.k === 'fnback') {
			const { mark } = footnoteIdsFromNote(seg.id);
			inner += `<a class="fnback" id="${seg.id}" href="#${mark}">${escapeHTML(seg.label)}</a>`;
		} else if (seg.k === 'cell') {
			if (inCell) inner += '</span>';
			inner += `<span class="tc tc${seg.n}">`;
			inCell = true;
		} else {
			const start = s === from.seg ? from.off : 0;
			const end = s === to.seg ? to.off : seg.text.length;
			const text = seg.text.slice(start, end);
			if (!text) continue;
			const styles = seg.style ? seg.style.split(' ') : [];
			const cls = ['t', ...styles.map((st) => `c-${st}`)];
			if (seg.pil) cls.push('pil');
			const body = styles.includes('nd')
				? divineNameHTML(text, start === 0)
				: escapeHTML(text);
			if (marks) {
				inner += `<span class="${cls.join(' ')}" data-u="${escapeHTML(seg.unit)}" data-s="${s}" data-o="${start}">${body}</span>`;
			} else {
				// Same elements as the measuring copy, so text is shaped the same way.
				inner += `<span class="${cls.join(' ')}">${body}</span>`;
			}
		}
	}
	if (inCell) inner += '</span>';
	return `<div class="${classes.join(' ')}"${id} data-b="${index}">${inner}</div>`;
}

/**
 * The footnotes appendix: for each book with printed footnotes, its name, then one
 * block per note, starting with a link back to where it is called from. The reference
 * is the note's own (`\fr`), or its chapter and verse. Front and back matter show the
 * mark alone.
 */
export function buildFootnoteFlow(books: Book[], options: BibleOptions): FlowBlock[] {
	const blocks: FlowBlock[] = [];
	for (const book of books) {
		const marks = footnoteMarks(book, options);
		if (!marks.size) continue;
		blocks.push({
			type: 'fnbook',
			cls: '',
			segs: [],
			label: book.name || book.longName || book.code,
			chapter: null,
			keepWithNext: true,
			splittable: false,
			breakBefore: false,
		});
		const isPart = book.place === 'FRONT' || book.place === 'BACK';
		for (const note of book.footnotes) {
			const mark = marks.get(note.n);
			if (mark === undefined) continue;
			const ref = isPart
				? ''
				: note.ref ||
					(note.chapter !== null && note.verse ? `${note.chapter}:${note.verse}` : '');
			const unit = `${book.code}~fn~${note.n + 1}`;
			blocks.push({
				type: 'fn',
				cls: '',
				segs: [
					{
						k: 'fnback',
						id: footnoteIds(book.code, note.n).note,
						label: ref ? `${ref} ${mark}` : mark,
					},
					...note.items.map(
						(item): Seg =>
							item.k === 'text'
								? { k: 'text', text: item.text, unit, style: item.style }
								: (() => {
										throw new Error(`Unexpected ${item.k} in a footnote`);
									})(),
					),
				],
				chapter: null,
				keepWithNext: false,
				splittable: true,
				breakBefore: false,
			});
		}
	}
	return blocks;
}
