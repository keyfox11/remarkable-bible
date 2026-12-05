/**
 * Turns parsed books into flow blocks (what is typeset) and renders them to HTML.
 *
 * The HTML is built here, by hand, so that no template formatter can add or remove
 * whitespace inside scripture text. The same function renders the measuring copy, the
 * printed pages and the text check in the tests.
 */
import type { Book, BlockType, Inline } from './usfm';
import type { BibleOptions } from './settings.svelte';

export type Seg =
	/** The space between two verses. Layout only. */
	| { k: 'space' }
	/** A verse number. Layout only. */
	| { k: 'vnum'; n: string }
	/** A large chapter number at the start of a chapter. Layout only. */
	| { k: 'chap'; n: number }
	/** Source text. `unit` names the verse or heading it belongs to. */
	| {
			k: 'text';
			text: string;
			unit: string;
			add?: boolean;
			nd?: boolean;
			wj?: boolean;
			tl?: boolean;
			pil?: boolean;
	  };

export type FlowBlockType = BlockType | 'mt1' | 'mt2' | 'chead';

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
	/** Layout-only text, such as "Chapter 4". Not source text. */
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

/** The label for a chapter in headings and the top bar. */
export function chapterLabel(bookCode: string, chapter: number) {
	return bookCode === 'PSA' ? `Psalm ${chapter}` : `Chapter ${chapter}`;
}

const HEADING_TYPES = new Set<FlowBlockType>(['d', 's1', 'ms1', 'imt1', 'is1']);

/**
 * Build the blocks for one book's text.
 * @param withTitle put the book's main title first (one-chapter books and the preface)
 */
export function buildFlow(book: Book, options: BibleOptions, withTitle: boolean) {
	const blocks: FlowBlock[] = [];
	let extra = 0;
	const nextExtraUnit = (kind: string) => `${book.code}~${kind}~${++extra}`;

	// Titles always get unit numbers first, so numbering does not depend on options.
	extra = book.titles.length;
	if (withTitle) blocks.push(...buildTitleBlocks(book, options));

	let verse: string | null = null;
	let currentChapter: number | null = null;
	let pendingDrop: number | null = null;
	let pendingAnchor: string | null = null;
	let pendingBreak = false;

	for (const source of book.blocks) {
		if (source.chapter !== currentChapter) {
			currentChapter = source.chapter;
			verse = null;
		}
		const isHeading = HEADING_TYPES.has(source.type);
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
					label: chapterLabel(book.code, n),
					chapter: n,
					anchor: pendingAnchor,
					keepWithNext: true,
					splittable: false,
					breakBefore: pendingBreak,
				});
				pendingAnchor = null;
				pendingBreak = false;
			} else {
				pendingDrop = n;
			}
		}

		if (
			isHeading &&
			!options.showHeadings &&
			source.type !== 'imt1' &&
			source.type !== 'is1'
		) {
			continue;
		}

		if (source.type === 'b') {
			if (options.verseLayout === 'paragraphs') {
				blocks.push({
					type: 'b',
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

		if (isHeading) {
			blocks.push({
				type: source.type,
				cls: '',
				segs: inlineSegs(source.items, unit, options),
				chapter: source.chapter,
				anchor: takeAnchor(),
				keepWithNext: true,
				splittable: false,
				breakBefore: takeBreak(),
			});
			continue;
		}

		// Paragraphs and poetry lines. In verse-per-line mode every verse is its own block.
		const pieces =
			options.verseLayout === 'verse-per-line'
				? splitAtVerses(source.items)
				: [source.items];
		for (const items of pieces) {
			const segs: Seg[] = [];
			let blockUnit = verse ? verseUnit(book.code, source.chapter, verse) : unit;
			let drop = false;
			if (
				pendingDrop !== null &&
				(source.type === 'p' || source.type === 'q1') &&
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
					const atStart = segs.every((s) => s.k === 'chap');
					if (!atStart) segs.push({ k: 'space' });
					// A printed Bible leaves out verse number 1 after a large chapter number.
					if (!(drop && atStart && item.n === '1')) segs.push({ k: 'vnum', n: item.n });
					continue;
				}
				if (item.k === 'pilcrow') {
					if (options.showPilcrows) {
						segs.push({ k: 'text', text: item.text, unit: blockUnit, pil: true });
					}
					continue;
				}
				segs.push({
					k: 'text',
					text: item.text,
					unit: blockUnit,
					add: item.add,
					nd: item.nd,
					wj: item.wj,
					tl: item.tl,
				});
			}
			const type = source.type === 'ip' ? 'ip' : source.type;
			blocks.push({
				type,
				cls:
					(options.verseLayout === 'verse-per-line' && type !== 'ip' ? 'vpl' : '') +
					(drop ? ' has-dn' : ''),
				segs,
				chapter: source.chapter,
				anchor: takeAnchor(),
				keepWithNext: false,
				splittable: true,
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

/** The book's main title lines (`\mt1`, `\mt2`) as blocks. */
export function buildTitleBlocks(book: Book, options: BibleOptions): FlowBlock[] {
	return book.titles.map((title, i) => ({
		type: i === 0 ? 'mt1' : 'mt2',
		cls: '',
		segs: inlineSegs(title, `${book.code}~${i === 0 ? 'mt1' : 'mt2'}~${i + 1}`, options),
		chapter: null,
		keepWithNext: true,
		splittable: false,
		breakBefore: false,
	}));
}

function splitAtVerses(items: Inline[]): Inline[][] {
	const out: Inline[][] = [];
	for (const item of items) {
		if (item.k === 'verse' || !out.length) out.push([]);
		out[out.length - 1].push(item);
	}
	return out;
}

function inlineSegs(items: Inline[], unit: string, options: BibleOptions): Seg[] {
	const segs: Seg[] = [];
	for (const item of items) {
		if (item.k === 'verse') throw new Error(`Verse marker in heading ${unit}`);
		if (item.k === 'pilcrow') {
			if (options.showPilcrows)
				segs.push({ k: 'text', text: item.text, unit, pil: true });
			continue;
		}
		segs.push({
			k: 'text',
			text: item.text,
			unit,
			add: item.add,
			nd: item.nd,
			wj: item.wj,
			tl: item.tl,
		});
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
	if (block.label) inner += escapeHTML(block.label);
	for (let s = from.seg; s < block.segs.length && s <= to.seg; s++) {
		if (s === to.seg && to.off === 0) break;
		const seg = block.segs[s];
		const mark = marks ? ` data-s="${s}"` : '';
		if (seg.k === 'space') {
			inner += ' ';
		} else if (seg.k === 'vnum') {
			inner += `<span class="vn"${mark}>${escapeHTML(seg.n)}</span>`;
		} else if (seg.k === 'chap') {
			inner += `<span class="dn"${mark}>${seg.n}</span>`;
		} else {
			const start = s === from.seg ? from.off : 0;
			const end = s === to.seg ? to.off : seg.text.length;
			const text = seg.text.slice(start, end);
			if (!text) continue;
			const cls = ['t'];
			if (seg.add) cls.push('add');
			if (seg.nd) cls.push('nd');
			if (seg.wj) cls.push('wj');
			if (seg.tl) cls.push('tl');
			if (seg.pil) cls.push('pil');
			const body = seg.nd ? divineNameHTML(text, start === 0) : escapeHTML(text);
			if (marks) {
				inner += `<span class="${cls.join(' ')}" data-u="${escapeHTML(seg.unit)}" data-s="${s}" data-o="${start}">${body}</span>`;
			} else {
				// Same elements as the measuring copy, so text is shaped the same way.
				inner += `<span class="${cls.join(' ')}">${body}</span>`;
			}
		}
	}
	return `<div class="${classes.join(' ')}"${id} data-b="${index}">${inner}</div>`;
}
