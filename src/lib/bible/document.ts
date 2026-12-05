/**
 * Builds the list of pages for the whole PDF.
 */
import type { Edition } from './edition';
import { blockHTML, buildFlow, buildTitleBlocks, type FlowBlock } from './layout';
import { paginateFlow } from './paginate';
import type { BibleOptions } from './settings.svelte';
import type { Book, Testament } from './usfm';

/** Page size in CSS px. Printing at high resolution doubles it. */
export const PAGE = {
	width: 702,
	height: 936,
	sideNav: 52,
	topNav: 45,
	/** Space around the text inside the page. */
	padTop: 18,
	padBottom: 22,
	padSide: 28,
};

export function textMetrics(options: BibleOptions) {
	const lineHeight = Math.round(options.textSize * 1.45);
	const width = PAGE.width - PAGE.sideNav - PAGE.padSide * 2;
	const available = PAGE.height - PAGE.topNav - PAGE.padTop - PAGE.padBottom;
	const height = Math.floor(available / lineHeight) * lineHeight;
	return { lineHeight, width, height };
}

export interface BookInfo {
	code: string;
	name: string;
	testament: Testament;
	chapters: number[];
	/** True when the book has its own page with a chapter grid. */
	hasBookPage: boolean;
}

export type BiblePage =
	| { kind: 'cover'; key: string }
	| { kind: 'about'; key: string }
	| { kind: 'contents'; key: string }
	| { kind: 'testament'; key: string; testament: Testament; books: BookInfo[] }
	| { kind: 'book'; key: string; book: BookInfo; titleHTML: string }
	| {
			kind: 'text';
			key: string;
			/** Null for the 1611 preface. */
			book: BookInfo | null;
			chapter: number | null;
			html: string;
			id?: string;
	  };

export interface BibleDocument {
	pages: BiblePage[];
	testaments: { testament: Testament; books: BookInfo[] }[];
}

function bookInfo(book: Book): BookInfo {
	return {
		code: book.code,
		name: book.name,
		testament: book.testament as Testament,
		chapters: book.chapters,
		hasBookPage: book.chapters.length > 1,
	};
}

function pagesFromFlow(
	container: HTMLElement,
	blocks: FlowBlock[],
	options: BibleOptions,
	keyPrefix: string,
) {
	const { height, lineHeight } = textMetrics(options);
	const slices = paginateFlow(container, blocks, height, lineHeight);
	return slices.map((slice, i) => ({
		key: `${keyPrefix}-${i}`,
		chapter: slice.chapter,
		html: slice.frags
			.map((f) => blockHTML(blocks[f.block], f.block, f.from, f.to, false))
			.join(''),
	}));
}

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Typeset the whole Bible. `container` must be an empty, off-screen element with the
 * same text classes and width as a page's text area.
 */
export async function buildDocument(
	edition: Edition,
	options: BibleOptions,
	container: HTMLElement,
	onProgress: (label: string, done: number, total: number) => void,
	isCancelled: () => boolean,
): Promise<BibleDocument | null> {
	const pages: BiblePage[] = [
		{ kind: 'cover', key: 'cover' },
		{ kind: 'about', key: 'about' },
		{ kind: 'contents', key: 'contents' },
	];

	const total = edition.books.length + (edition.preface ? 1 : 0);
	let done = 0;

	if (edition.preface && options.showPreface) {
		onProgress('The Translators to the Reader', done, total);
		await nextFrame();
		if (isCancelled()) return null;
		const blocks = buildFlow(edition.preface, options, false);
		pagesFromFlow(container, blocks, options, 'preface').forEach((p, i) =>
			pages.push({ kind: 'text', book: null, ...p, id: i === 0 ? 'preface' : undefined }),
		);
	}

	const order: Testament[] = ['OT', 'APOC', 'NT'];
	const testaments = order
		.map((testament) => ({
			testament,
			books: edition.books.filter((b) => b.testament === testament).map(bookInfo),
		}))
		.filter((t) => t.books.length);

	for (const { testament, books } of testaments) {
		pages.push({ kind: 'testament', key: testament, testament, books });
		for (const info of books) {
			const book = edition.books.find((b) => b.code === info.code)!;
			onProgress(book.name, done, total);
			await nextFrame();
			if (isCancelled()) return null;
			if (info.hasBookPage) {
				pages.push({
					kind: 'book',
					key: `book-${book.code}`,
					book: info,
					titleHTML: buildTitleBlocks(book, options)
						.map((b, i) => blockHTML(b, i, undefined, undefined, false))
						.join(''),
				});
			}
			const blocks = buildFlow(book, options, !info.hasBookPage);
			pagesFromFlow(container, blocks, options, `text-${book.code}`).forEach((p, i) =>
				pages.push({
					kind: 'text',
					book: info,
					...p,
					chapter: p.chapter ?? info.chapters[0],
					id: i === 0 && !info.hasBookPage ? book.code : undefined,
				}),
			);
			done++;
		}
	}
	onProgress('Done', total, total);
	return { pages, testaments };
}
