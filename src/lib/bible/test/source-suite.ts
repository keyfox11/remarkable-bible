/**
 * Every verse and heading of every edition must be rendered exactly as the source has it.
 *
 * Each edition's book is built with the app's own code and compared with a second,
 * separately written reader of the source files. The editions are split between the
 * `sources-*.test.ts` files so that they run in parallel.
 */
import { describe, expect, test } from 'vitest';
import { buildEdition, sourceIds, sources, type SourceId } from '../edition';
import { blockHTML, buildFlow, buildFootnoteFlow, type FlowBlock } from '../layout';
import type { Book } from '../usfm';
import { defaultOptions, type BibleOptions } from '../settings.svelte';
import { extractUnits } from './extract';
import { readExpected } from './independent-reader';
import { readEditionFiles } from './source-files';

/**
 * Books, chapters and verses in each source, counted when it was added. The sources
 * are downloaded from eBible.org when first needed, so a new eBible release that
 * changes these shows up here.
 */
const counts: Record<SourceId, [number, number, number]> = {
	'eng-kjv2006': [66, 1189, 31102],
	'eng-kjv': [80, 1362, 36822],
	engkjvcpb: [80, 1361, 36822],
	enggnv: [66, 1189, 31090],
	engwyc2017: [80, 1346, 36010],
	engDRA: [73, 1334, 35811],
	'eng-rv': [80, 1362, 36878],
	'eng-asv': [66, 1189, 31102],
	engwebp: [66, 1189, 31103],
	engwebu: [81, 1402, 38058],
	engwmb: [66, 1189, 31103],
	engbsb: [66, 1189, 31086],
	engmsb: [66, 1189, 31102],
	engnet: [66, 1189, 31102],
	'eng-t4t': [66, 1189, 30640],
	engwebster: [66, 1189, 31102],
	engylt: [66, 1189, 31102],
	engDBY: [66, 1189, 31099],
	engasvbt: [84, 1405, 37843],
	'eng-web': [81, 1402, 38058],
	engwebpb: [66, 1189, 31103],
	'eng-webbe': [81, 1402, 38058],
	'eng-web-c': [73, 1328, 35408],
	englsv: [66, 1189, 31104],
	engBBE: [66, 1189, 31102],
	engULB: [66, 1189, 31094],
	engfbv: [66, 1189, 31104],
	engojb: [66, 1189, 31165],
	engoebus: [44, 565, 13913],
	engjps: [39, 929, 23145],
	englee: [39, 929, 23145],
	'eng-Brenton': [52, 1104, 28616],
	'eng-lxx2012': [53, 1092, 27937],
	engtnt: [27, 260, 7957],
	engemtv: [27, 260, 7954],
	engtcent: [27, 260, 7954],
};

const optionSets: [string, Partial<BibleOptions>][] = [
	['default options', {}],
	['parallel references hidden', { parallelRefs: false }],
	['pilcrows hidden, footnotes', { showPilcrows: false, footnotes: true }],
	['headings hidden, footnotes', { showHeadings: false, footnotes: true }],
	[
		'one verse per line, numbered footnotes',
		{ verseLayout: 'verse-per-line', footnotes: true, footnoteMarks: 'numbers' },
	],
	[
		'chapter headings, chapter page breaks',
		{ chapterStyle: 'heading', pageBreaks: 'chapter' },
	],
];

function compareBook(
	book: Book,
	blocks: FlowBlock[],
	html: string,
	source: string,
	options: BibleOptions,
) {
	const rendered = extractUnits(html);
	const expected = readExpected(source, options);
	// Same verses, in the same order, with exactly the same text.
	expect([...rendered.verses.keys()]).toEqual([...expected.verses.keys()]);
	for (const [id, text] of expected.verses) {
		expect(rendered.verses.get(id), id).toBe(text);
	}
	expect(rendered.others.map((o) => o.text)).toEqual(expected.others.map((o) => o.text));
	expect(blocks.length).toBeGreaterThan(0);

	// Footnotes: every printed note's text, exactly and in order, in the appendix; every
	// mark links to its note, and every note links back to its mark.
	const appendix = buildFootnoteFlow([book], options);
	const notesHTML = appendix.map((b, i) => blockHTML(b, i)).join('');
	const notes = extractUnits(notesHTML).others.map((o) => o.text);
	expect(notes).toEqual(options.footnotes ? expected.footnotes : []);
	const links = (from: string, attr: string) =>
		[...from.matchAll(new RegExp(`${attr}="#?(fn(?:ref)?-[^"]+)"`, 'g'))].map(
			(m) => m[1],
		);
	const markIds = links(html, 'id').filter((id) => id.startsWith('fnref-'));
	expect(links(html, 'href')).toEqual(markIds.map((id) => id.replace('fnref-', 'fn-')));
	expect(links(notesHTML, 'id')).toEqual(links(html, 'href'));
	expect(links(notesHTML, 'href')).toEqual(markIds);
}

/** Test every `parts`th edition, starting with number `part` (from 0). */
export async function testSources(part: number, parts: number) {
	const ids = sourceIds.filter((_, i) => i % parts === part);
	for (const id of ids) await testSource(id);
}

async function testSource(id: SourceId) {
	const files = await readEditionFiles(id);
	describe(`${id}: every verse and heading is rendered exactly`, () => {
		const edition = buildEdition(id, files);
		const all = [...edition.front, ...edition.books, ...edition.back];

		test('has the expected number of books, chapters and verses', () => {
			const verses = edition.books.reduce(
				(n, b) =>
					n + b.blocks.flatMap((bl) => bl.items).filter((i) => i.k === 'verse').length,
				0,
			);
			const chapters = edition.books.reduce((n, b) => n + b.chapters.length, 0);
			expect([edition.books.length, chapters, verses]).toEqual(counts[id]);
		});

		test('has the features recorded for it', () => {
			const items = all.flatMap((b) => b.blocks.flatMap((bl) => bl.items));
			const styled = (style: string) =>
				items.some((i) => i.k === 'text' && i.style.split(' ').includes(style));
			const types = new Set(all.flatMap((b) => b.blocks.map((bl) => bl.type)));
			expect({
				add: styled('add'),
				nd: styled('nd'),
				wj: styled('wj'),
				pilcrows: items.some((i) => i.k === 'pilcrow'),
				headings: ['s1', 's2', 'ms1', 'ms2', 'd', 'qa', 'sp'].some((t) =>
					types.has(t as never),
				),
				references: ['r', 'sr', 'mr'].some((t) => types.has(t as never)),
				frontMatter: edition.front.length > 0,
				glossary: edition.back.length > 0,
				footnotes: all.some((b) => b.footnotes.length > 0),
				apocrypha: edition.books.some((b) => b.place === 'APOC'),
			}).toEqual(sources[id].features);
		});

		for (const [name, partial] of optionSets) {
			test(name, () => {
				const options = { ...defaultOptions, ...partial };
				for (const book of all) {
					const blocks = buildFlow(book, options, true);
					const html = blocks.map((b, i) => blockHTML(b, i)).join('');
					compareBook(book, blocks, html, files[book.file], options);
				}
			});
		}
	});
}
