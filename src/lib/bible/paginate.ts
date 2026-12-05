/**
 * Splits flowing text into pages by measuring it in the browser.
 *
 * The whole flow is rendered once, off screen, with the same HTML and CSS as the pages.
 * Each page then takes the lines that fit. A block that does not fit is split at the
 * start of a line, found by measuring where words land. Pieces are cut only where a
 * line already starts, so the words on each page are exactly the words of those lines.
 */
import { blockHTML, endPos, START, type FlowBlock, type Pos } from './layout';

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
			if (c !== ' ' && (prev === ' ' || prev === '-')) {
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
	const base = container.getBoundingClientRect().top;
	const pages: PageSlice[] = [];
	let page: PageSlice = { frags: [], chapter: null };
	let pageTop = 0;

	const startPage = (top: number) => {
		if (page.frags.length) pages.push(page);
		page = { frags: [], chapter: null };
		pageTop = top;
	};
	const add = (block: number, from: Pos, to: Pos) => {
		if (!page.frags.length) page.chapter = blocks[block].chapter;
		page.frags.push({ block, from, to });
	};
	/** Move trailing headings to the next page, so they stay with what follows. */
	const pullHeadings = (fallbackTop: number) => {
		const pulled: Fragment[] = [];
		while (page.frags.length > 1) {
			const last = page.frags[page.frags.length - 1];
			const b = blocks[last.block];
			if (!b.keepWithNext || !samePos(last.from, START)) break;
			pulled.unshift(page.frags.pop()!);
		}
		const top = pulled.length
			? els[pulled[0].block].getBoundingClientRect().top - base
			: fallbackTop;
		startPage(top);
		for (const f of pulled) add(f.block, f.from, f.to);
	};

	for (let i = 0; i < blocks.length; i++) {
		const block = blocks[i];
		const el = els[i];
		const rect = el.getBoundingClientRect();
		const top = rect.top - base;
		const bottom = rect.bottom - base;
		if (block.breakBefore && page.frags.length) startPage(top);
		if (!page.frags.length) pageTop = top;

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
			const center = (c: Candidate) => {
				const r = charRect(c);
				return (r.top + r.bottom) / 2 - base;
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
					if (samePos(from, START)) pullHeadings(top);
					else startPage(lineTop);
					continue;
				}
				// A page that cannot hold one line: give up splitting.
				add(i, from, endPos(block));
				break;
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
