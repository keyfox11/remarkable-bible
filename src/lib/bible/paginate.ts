/**
 * Splits flowing text into pages by measuring it in the browser.
 *
 * The whole flow is rendered once, off screen, with the same HTML and CSS as the pages.
 * Each page then takes the lines that fit. A block that does not fit is split at the
 * start of a line, found by measuring where words land. Pieces are cut only where a
 * line already starts, so the words on each page are exactly the words of those lines.
 */
import { BODY_TYPES } from './usfm';
import {
	blockHTML,
	canStartLine,
	endPos,
	START,
	type FlowBlock,
	type Pos,
} from './layout';

export interface Fragment {
	block: number;
	from: Pos;
	to: Pos;
}

export interface PageSlice {
	frags: Fragment[];
	/** The chapter the page starts in. */
	chapter: number | null;
}

interface Candidate {
	pos: Pos;
	node: Text;
	offset: number;
}

const samePos = (a: Pos, b: Pos) => a.seg === b.seg && a.off === b.off;

/** A chapter that would have fewer lines than this before a page break starts on the next page. */
const MIN_CHAPTER_START_LINES = 5;

/** Every position in a rendered block where a line can start. */
function lineStartCandidates(el: HTMLElement): Candidate[] {
	const out: Candidate[] = [];
	const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	let prev = ' ';
	let node: Text | null;
	while ((node = walker.nextNode() as Text | null)) {
		const host = node.parentElement?.closest<HTMLElement>('[data-s]');
		const text = node.data;
		if (!host) {
			// the space between verses, or a label
			prev = text.at(-1) ?? prev;
			continue;
		}
		if (host.classList.contains('dn')) continue;
		const seg = Number(host.dataset.s);
		const isVerseNumber = host.classList.contains('vn');
		// Offset of this text node inside its segment (the divine name has inner spans).
		let base = Number(host.dataset.o ?? 0);
		if (!isVerseNumber) {
			const range = document.createRange();
			range.setStart(host, 0);
			range.setEnd(node, 0);
			base += range.toString().length;
		}
		for (let i = 0; i < text.length; i++) {
			const c = text[i];
			if (canStartLine(prev, c)) {
				out.push({
					pos: { seg, off: isVerseNumber ? 0 : base + i },
					node,
					offset: i,
				});
			}
			prev = c;
		}
	}
	return out;
}

function charRect(c: Candidate) {
	const range = document.createRange();
	range.setStart(c.node, c.offset);
	range.setEnd(c.node, c.offset + 1);
	return range.getBoundingClientRect();
}

/**
 * Find blocks with a large chapter number whose text is one line long. When a poetry
 * line or paragraph follows, its first line moves up beside the number, so there is no
 * empty line under the short first line. Marks both blocks by class, here and in the
 * measuring copy, so the pages are rendered the same way.
 */
/** Blocks whose first line may sit beside a large chapter number: text, not table rows. */
const BESIDE_DROP = new Set<string>(BODY_TYPES.filter((t) => t !== 'tr'));

function markShortDrops(els: HTMLElement[], blocks: FlowBlock[], lineHeight: number) {
	// Measure everything first, then change classes, so layout is not redone each time.
	const short: number[] = [];
	for (let i = 0; i + 1 < blocks.length; i++) {
		const block = blocks[i];
		const next = blocks[i + 1];
		if (!block.cls.includes('has-dn')) continue;
		if (!BESIDE_DROP.has(next.type) || next.breakBefore) continue;
		const candidates = lineStartCandidates(els[i]);
		if (!candidates.length) continue;
		const top = els[i].getBoundingClientRect().top;
		const last = charRect(candidates[candidates.length - 1]);
		if ((last.top + last.bottom) / 2 - top < lineHeight) short.push(i);
	}
	for (const i of short) {
		blocks[i].cls += ' dn-short';
		blocks[i + 1].cls += ' beside-dn';
		els[i].classList.add('dn-short');
		els[i + 1].classList.add('beside-dn');
	}
}

/**
 * @param container element holding the measuring copy (its children are the blocks)
 * @param height usable text height of a page, a whole number of lines
 * @param lineHeight line height in px
 */
export function paginateFlow(
	container: HTMLElement,
	blocks: FlowBlock[],
	height: number,
	lineHeight: number,
): PageSlice[] {
	container.innerHTML = blocks.map((b, i) => blockHTML(b, i)).join('');
	const els = Array.from(container.children) as HTMLElement[];
	markShortDrops(els, blocks, lineHeight);
	const base = container.getBoundingClientRect().top;
	const pages: PageSlice[] = [];
	let page: PageSlice = { frags: [], chapter: null };
	let pageTop = 0;
	const elTop = (block: number) => els[block].getBoundingClientRect().top - base;

	/**
	 * Where the latest chapter starts on this page: the index of its first fragment
	 * (its headings included), that fragment's block, and the top of its first text.
	 */
	let chapterStart: { frag: number; block: number; textTop: number | null } | null = null;

	const startPage = (top: number) => {
		if (page.frags.length) pages.push(page);
		page = { frags: [], chapter: null };
		pageTop = top;
		chapterStart = null;
	};
	/** Number of fragments at the end of the page that are headings waiting for text. */
	const trailingHeadings = () => {
		let n = 0;
		for (let f = page.frags.length - 1; f > 0; f--) {
			const frag = page.frags[f];
			if (!blocks[frag.block].keepWithNext || !samePos(frag.from, START)) break;
			n++;
		}
		return n;
	};
	const add = (block: number, from: Pos, to: Pos) => {
		const b = blocks[block];
		if (!page.frags.length) page.chapter = b.chapter;
		if (b.anchor && b.chapter !== null && samePos(from, START))
			chapterStart = chapterStartBefore(block);
		if (
			chapterStart &&
			chapterStart.textTop === null &&
			b.splittable &&
			samePos(from, START)
		)
			chapterStart.textTop = elTop(block);
		page.frags.push({ block, from, to });
	};
	/** The chapter start made by adding `block`, a chapter's first block, to the page. */
	const chapterStartBefore = (block: number) => {
		let f = page.frags.length;
		while (
			f > 0 &&
			blocks[page.frags[f - 1].block].keepWithNext &&
			samePos(page.frags[f - 1].from, START)
		)
			f--;
		return {
			frag: f,
			block: page.frags[f]?.block ?? block,
			textTop: blocks[block].splittable ? elTop(block) : null,
		};
	};
	/** Top of the next page if trailing headings move to it with what follows. */
	const pulledTop = (fallbackTop: number) => {
		const n = trailingHeadings();
		return n ? elTop(page.frags[page.frags.length - n].block) : fallbackTop;
	};
	/** Move trailing headings to the next page, so they stay with what follows. */
	const pullHeadings = (fallbackTop: number) => {
		const top = pulledTop(fallbackTop);
		const pulled = page.frags.splice(page.frags.length - trailingHeadings());
		startPage(top);
		for (const f of pulled) add(f.block, f.from, f.to);
	};
	/**
	 * Before breaking the page at `breakTop`: if a chapter started on this page with
	 * fewer than MIN_CHAPTER_START_LINES lines above the break, move the whole chapter
	 * start, headings included, to a new page. Returns the block to lay out again from,
	 * or -1. A chapter already at the top of its page stays.
	 */
	const moveShortChapterStart = (breakTop: number, current: number, from: Pos) => {
		// The block being placed may itself be a chapter's first block, not yet added.
		const b = blocks[current];
		const start =
			b.anchor && b.chapter !== null && samePos(from, START)
				? chapterStartBefore(current)
				: chapterStart;
		if (!start || start.frag === 0) return -1;
		const lines =
			start.textTop === null ? 0 : Math.round((breakTop - start.textTop) / lineHeight);
		if (lines >= MIN_CHAPTER_START_LINES) return -1;
		const restart = start.block;
		page.frags.length = start.frag;
		startPage(elTop(restart));
		return restart;
	};

	blockLoop: for (let i = 0; i < blocks.length; i++) {
		const block = blocks[i];
		const el = els[i];
		const rect = el.getBoundingClientRect();
		const top = rect.top - base;
		const bottom = rect.bottom - base;
		if (block.breakBefore && page.frags.length) startPage(top);
		if (!page.frags.length) pageTop = top;

		// A one-line block's large number reaches into the next line: keep room for both.
		if (block.cls.includes('dn-short') && top + 2 * lineHeight > pageTop + height + 0.5) {
			if (page.frags.length) {
				const restart = moveShortChapterStart(pulledTop(top), i, START);
				if (restart >= 0) {
					i = restart - 1;
					continue blockLoop;
				}
				pullHeadings(top);
				i--;
				continue;
			}
		}

		let from: Pos = START;
		let candidates: Candidate[] | null = null;
		for (let guard = 0; guard < 1000; guard++) {
			const limit = pageTop + height + 0.5;
			if (bottom <= limit) {
				add(i, from, endPos(block));
				break;
			}
			if (!block.splittable) {
				if (page.frags.length) {
					const restart = moveShortChapterStart(pulledTop(top), i, START);
					if (restart >= 0) {
						i = restart - 1;
						continue blockLoop;
					}
					pullHeadings(top);
					continue;
				}
				add(i, from, endPos(block)); // taller than a page: cannot happen for headings
				break;
			}
			candidates ??= lineStartCandidates(el);
			const firstIndex = samePos(from, START)
				? 0
				: candidates.findIndex((c) => samePos(c.pos, from));
			// The middle of the line a candidate is on. Measured from the character, then
			// set to the line's own middle: a raised verse number sits higher than the
			// line's text, and would otherwise seem to fit when the line does not.
			const center = (c: Candidate) => {
				const r = charRect(c);
				const mid = (r.top + r.bottom) / 2 - base;
				return top + (Math.floor((mid - top) / lineHeight) + 0.5) * lineHeight;
			};
			// First word, at or after `from`, that does not fit on this page.
			let lo = Math.max(0, firstIndex);
			let hi = candidates.length;
			while (lo < hi) {
				const mid = (lo + hi) >> 1;
				if (center(candidates[mid]) > limit - lineHeight / 2) hi = mid;
				else lo = mid + 1;
			}
			if (lo >= candidates.length) {
				if (bottom <= limit + lineHeight / 2) {
					// Only descenders hang over: the rest of the block fits.
					add(i, from, endPos(block));
					break;
				}
				// Every line fits, but the block is taller than its lines (a large chapter
				// number is two lines tall): move the whole block on.
				if (page.frags.length && samePos(from, START)) {
					const restart = moveShortChapterStart(pulledTop(top), i, START);
					if (restart >= 0) {
						i = restart - 1;
						continue blockLoop;
					}
					pullHeadings(top);
					continue;
				}
				add(i, from, endPos(block));
				break;
			}
			// Back up to the first word of that line.
			const lineCenter = center(candidates[lo]);
			let a = Math.max(0, firstIndex);
			let b = lo;
			while (a < b) {
				const mid = (a + b) >> 1;
				if (center(candidates[mid]) >= lineCenter - lineHeight / 2) b = mid;
				else a = mid + 1;
			}
			const lineIndex = Math.floor((lineCenter - top) / lineHeight);
			const lineTop = top + lineIndex * lineHeight;
			const breakPos = candidates[a].pos;
			const nothingFits =
				samePos(breakPos, from) || (firstIndex <= 0 && a === 0 && samePos(from, START));
			// A large chapter number is two lines tall: keep at least two lines together.
			const dropTooShort =
				samePos(from, START) && block.cls.includes('has-dn') && lineIndex < 2;
			if (nothingFits || dropTooShort) {
				if (page.frags.length) {
					const atStart = samePos(from, START);
					const restart = moveShortChapterStart(
						atStart ? pulledTop(top) : lineTop,
						i,
						from,
					);
					if (restart >= 0) {
						i = restart - 1;
						continue blockLoop;
					}
					if (atStart) pullHeadings(top);
					else startPage(lineTop);
					continue;
				}
				// A page that cannot hold one line: give up splitting.
				add(i, from, endPos(block));
				break;
			}
			const restart = moveShortChapterStart(lineTop, i, from);
			if (restart >= 0) {
				i = restart - 1;
				continue blockLoop;
			}
			add(i, from, breakPos);
			startPage(lineTop);
			from = breakPos;
		}
	}
	if (page.frags.length) pages.push(page);
	container.innerHTML = '';
	return pages;
}
