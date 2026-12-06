import { parseHTML } from 'linkedom';

export interface Extracted {
	verses: Map<string, string>;
	others: { unit: string; text: string }[];
}

/**
 * Read the source text back out of rendered HTML, using only the `data-u` marks.
 * Verse numbers, chapter numbers and labels are not inside `data-u`, so they are left out
 * (a verse number's `data-v` only records that the verse is there).
 */
export function extractUnits(html: string): Extracted {
	const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
	const texts = new Map<string, string>();
	const lastBlock = new Map<string, Element>();
	const order: string[] = [];
	for (const el of document.querySelectorAll('[data-u], [data-v]')) {
		const numbered = el.getAttribute('data-v');
		if (numbered !== null) {
			// A verse number: the verse is there even if it has no text.
			if (!texts.has(numbered)) {
				order.push(numbered);
				texts.set(numbered, '');
			}
			continue;
		}
		const unit = el.getAttribute('data-u')!;
		const block = el.closest('.blk')!;
		let text = el.textContent ?? '';
		if (!texts.has(unit)) {
			order.push(unit);
			texts.set(unit, text);
		} else {
			// A unit that goes on in another block is joined with a space. The next piece of
			// the same block, split between pages, carries on without one: its spaces are
			// already in the text, and a line may break right after a hyphen ("Beth-|el").
			const prev = lastBlock.get(unit);
			const samePiece = prev === block;
			const continuation =
				block.classList.contains('contd') &&
				prev?.getAttribute('data-b') === block.getAttribute('data-b');
			if (!samePiece && !continuation) text = ' ' + text;
			texts.set(unit, texts.get(unit) + text);
		}
		lastBlock.set(unit, block);
	}
	const out: Extracted = { verses: new Map(), others: [] };
	for (const unit of order) {
		const text = texts.get(unit)!.replace(/\s+/g, ' ').trim();
		if (unit.includes('~')) out.others.push({ unit, text });
		else out.verses.set(unit, text);
	}
	return out;
}
