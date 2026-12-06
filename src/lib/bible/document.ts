/**
 * Builds the list of pages for the whole PDF.
 */
import { getTranslation, includesApocrypha, type Edition } from './edition';
import {
	blockHTML,
	buildFlow,
	buildFootnoteFlow,
	buildTitleBlocks,
	type FlowBlock,
} from './layout';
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
	/** How each chapter is numbered in print, when it differs from its number. */
	chapterNames: Record<number, string>;
	chapterLabelWord: string | null;
	chapterLabels: Record<number, string>;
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
			/** Null for front and back matter. */
			book: BookInfo | null;
			/** For front and back matter: what the page is part of. */
			part?: PartInfo;
			chapter: number | null;
			html: string;
			id?: string;
	  };

/** A preface, introduction, dedication, glossary or appendix. */
export interface PartInfo {
	code: string;
	name: string;
}

export interface BibleDocument {
	pages: BiblePage[];
	testaments: { testament: Testament; books: BookInfo[] }[];
	front: PartInfo[];
	back: PartInfo[];
	/** Date of the source files. */
	released: string;
}

function partInfo(book: Book): PartInfo {
	return { code: book.code, name: book.name || book.longName || book.code };
}

function bookInfo(book: Book): BookInfo {
	return {
		code: book.code,
		name: book.name,
		testament: book.place as Testament,
		chapters: book.chapters,
		chapterNames: book.chapterNames,
		chapterLabelWord: book.chapterLabelWord,
		chapterLabels: book.chapterLabels,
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

	const apocrypha = includesApocrypha(
		getTranslation(options.translation),
		options.apocrypha,
	);
	const books = edition.books.filter((b) => apocrypha || b.place !== 'APOC');
	const front = options.frontMatter ? edition.front : [];
	const back = options.glossary ? edition.back : [];
	const total = books.length + front.length + back.length + (options.footnotes ? 1 : 0);
	let done = 0;

	/** Front and back matter: text pages with no chapter tabs. */
	async function addPart(book: Book) {
		onProgress(book.name, done, total);
		await nextFrame();
		if (isCancelled()) return false;
		const part = partInfo(book);
		const blocks = buildFlow(book, options, true);
		pagesFromFlow(container, blocks, options, `part-${book.code}`).forEach((p, i) =>
			pages.push({
				kind: 'text',
				book: null,
				part,
				...p,
				chapter: null,
				id: i === 0 ? book.code : undefined,
			}),
		);
		done++;
		return true;
	}

	for (const book of front) if (!(await addPart(book))) return null;

	const order: Testament[] = ['OT', 'APOC', 'NT'];
	const testaments = order
		.map((testament) => ({
			testament,
			books: books.filter((b) => b.place === testament).map(bookInfo),
		}))
		.filter((t) => t.books.length);

	for (const section of testaments) {
		const { testament } = section;
		pages.push({ kind: 'testament', key: testament, testament, books: section.books });
		for (const info of section.books) {
			const book = books.find((b) => b.code === info.code)!;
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
	// Footnotes go after the last book, before the glossary and appendices.
	let footnotes: PartInfo | null = null;
	if (options.footnotes) {
		onProgress('Footnotes', done, total);
		await nextFrame();
		if (isCancelled()) return null;
		const blocks = buildFootnoteFlow([...front, ...books, ...back], options);
		if (blocks.length) {
			footnotes = { code: 'FOOTNOTES', name: 'Footnotes' };
			const part = footnotes;
			pagesFromFlow(container, blocks, options, 'footnotes').forEach((p, i) =>
				pages.push({
					kind: 'text',
					book: null,
					part,
					...p,
					chapter: null,
					id: i === 0 ? part.code : undefined,
				}),
			);
		}
		done++;
	}
	for (const book of back) if (!(await addPart(book))) return null;
	onProgress('Done', total, total);
	return {
		pages,
		testaments,
		front: front.map(partInfo),
		back: [...(footnotes ? [footnotes] : []), ...back.map(partInfo)],
		released: edition.released,
	};
}
