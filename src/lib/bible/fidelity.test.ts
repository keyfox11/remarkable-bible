/**
 * The scripture text must reach the page exactly as the source has it.
 *
 * These tests build every book's pages with the app's own code and compare every verse
 * and every heading with a second, separately written reader of the source files.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { buildEdition, sourceIds, sources, type SourceId } from './edition';
import {
	blockHTML,
	buildFlow,
	canStartLine,
	endPos,
	START,
	type FlowBlock,
	type Pos,
} from './layout';
import { defaultOptions, type BibleOptions } from './settings.svelte';
import { extractUnits } from './test/extract';
import { readExpected } from './test/independent-reader';
import { navigationName } from './usfm';
import { readEditionFiles, sourceRoot } from './test/source-files';

/** Books, chapters and verses in each source, counted when it was added. */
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
};

describe('source files', () => {
	for (const id of sourceIds) {
		test(`${id} matches its recorded checksums`, () => {
			const sums = readFileSync(join(sourceRoot, `${id}.SHA256SUMS`), 'utf8')
				.trim()
				.split('\n')
				.map((line) => /^([0-9a-f]{64})\s+\*?(.+)$/.exec(line)!);
			const files = readdirSync(join(sourceRoot, id)).sort();
			expect(sums.map((m) => m[2]).sort()).toEqual(files);
			for (const [, sum, name] of sums) {
				const actual = createHash('sha256')
					.update(readFileSync(join(sourceRoot, id, name)))
					.digest('hex');
				expect(actual, name).toBe(sum);
			}
		});
	}
});

const optionSets: [string, Partial<BibleOptions>][] = [
	['default options', {}],
	['parallel references hidden', { parallelRefs: false }],
	['pilcrows hidden', { showPilcrows: false }],
	['headings hidden', { showHeadings: false }],
	['one verse per line', { verseLayout: 'verse-per-line' }],
	[
		'chapter headings, chapter page breaks',
		{ chapterStyle: 'heading', pageBreaks: 'chapter' },
	],
];

function compareBook(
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
}

for (const id of sourceIds) {
	describe(`${id}: every verse and heading is rendered exactly`, () => {
		const files = readEditionFiles(id);
		const edition = buildEdition(id, files);
		const all = [
			...edition.front,
			...edition.books,
			...(edition.glossary ? [edition.glossary] : []),
		];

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
				glossary: edition.glossary !== null,
				apocrypha: edition.books.some((b) => b.place === 'APOC'),
			}).toEqual(sources[id].features);
		});

		for (const [name, partial] of optionSets) {
			test(name, () => {
				const options = { ...defaultOptions, ...partial };
				for (const book of all) {
					const blocks = buildFlow(book, options, true);
					const html = blocks.map((b, i) => blockHTML(b, i)).join('');
					compareBook(blocks, html, files[book.file], options);
				}
			});
		}
	});
}

describe('splitting a block between pages', () => {
	const files = readEditionFiles('eng-kjv');
	const edition = buildEdition('eng-kjv', files);

	/** Every place a line may start: the same rule the paginator uses. */
	function lineStarts(block: FlowBlock): Pos[] {
		const out: Pos[] = [];
		let prev = ' ';
		block.segs.forEach((seg, s) => {
			if (seg.k === 'space') {
				prev = ' ';
				return;
			}
			if (seg.k === 'chap') return;
			if (seg.k === 'cell') return;
			const text = seg.k === 'vnum' ? seg.n : seg.text;
			for (let off = 0; off < text.length; off++) {
				const c = text[off];
				if (canStartLine(prev, c) && (s > 0 || off > 0)) {
					out.push({ seg: s, off: seg.k === 'vnum' ? 0 : off });
				}
				prev = c;
			}
		});
		return out;
	}

	test('pieces of a split block join back into the same text', () => {
		const options = { ...defaultOptions };
		let seed = 1;
		const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
		for (const book of edition.books) {
			const blocks = buildFlow(book, options, true);
			const whole = blocks.map((b, i) => blockHTML(b, i)).join('');
			const pieces = blocks
				.map((block, i) => {
					const starts = lineStarts(block);
					const cuts = starts.filter(() => random() < 0.08);
					const bounds = [START, ...cuts, endPos(block)];
					return bounds
						.slice(0, -1)
						.map((from, j) => blockHTML(block, i, from, bounds[j + 1]))
						.join('');
				})
				.join('');
			const a = extractUnits(whole);
			const b = extractUnits(pieces);
			expect([...b.verses.entries()]).toEqual([...a.verses.entries()]);
			expect(b.others).toEqual(a.others);
		}
	});
});

describe('styles never change the text', () => {
	test('no text-transform or generated content in the text styles', () => {
		const css = readFileSync(resolve(__dirname, 'text.scss'), 'utf8')
			.replace(/\/\*[\s\S]*?\*\//g, '')
			.replace(/\/\/.*$/gm, '');
		expect(css).not.toMatch(/text-transform/);
		expect(css).not.toMatch(/\bcontent\s*:/);
		expect(css).not.toMatch(/hyphens\s*:\s*auto/);
	});

	// Small capitals draw a lowercase letter as a capital (and a PDF reads it back as
	// one), so only letters that are capitals in the source may be set in them.
	test('small capitals hold only letters that are capitals in the source', () => {
		const edition = buildEdition('eng-kjv', readEditionFiles('eng-kjv'));
		const options = { ...defaultOptions, divineName: 'small-caps' } as BibleOptions;
		let count = 0;
		for (const book of edition.books) {
			const html = buildFlow(book, options, true)
				.map((b, i) => blockHTML(b, i))
				.join('');
			for (const m of html.matchAll(/<span class="sc">([^<]*)<\/span>/g)) {
				expect(m[1], book.code).toMatch(/^\p{Lu}+$/u);
				count++;
			}
		}
		expect(count).toBeGreaterThan(6000);
	});
});

describe('book names', () => {
	test('names in capitals become title case, and a cut-off name is completed', () => {
		expect(navigationName('1ST SAMUEL', '1ST SAMUEL')).toBe('1st Samuel');
		expect(navigationName('SONG OF SONGS', 'SONG OF SONGS')).toBe('Song of Songs');
		expect(navigationName('APOCALYPSE of JOHN', '')).toBe('Apocalypse of John');
		expect(navigationName('2ND KI', '2ND KINGS')).toBe('2nd Kings');
		expect(navigationName('Ecclesiastes', 'Ecclesiastes or, the Preacher')).toBe(
			'Ecclesiastes',
		);
		expect(navigationName('Psalms', 'The Book of Psalms')).toBe('Psalms');
	});
});
