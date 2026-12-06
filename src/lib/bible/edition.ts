import { bookSortKey, parseBook, type Book } from './usfm';

/** The eBible.org editions kept, unchanged, in `bible-source/ebible`. */
export const sourceIds = [
	'eng-kjv2006',
	'eng-kjv',
	'engkjvcpb',
	'enggnv',
	'engwyc2017',
	'engDRA',
	'eng-rv',
	'eng-asv',
	'engwebp',
	'engwebu',
	'engwmb',
	'engbsb',
	'engmsb',
	'engnet',
	'eng-t4t',
] as const;
export type SourceId = (typeof sourceIds)[number];

/** What an edition's text has, so settings it cannot use can be greyed out. */
export interface SourceFeatures {
	/** `\add`: words the translators supplied. */
	add: boolean;
	/** `\nd`: the divine name marked as such. */
	nd: boolean;
	/** `\wj`: words of Jesus. */
	wj: boolean;
	/** `¶` marks. */
	pilcrows: boolean;
	/** Psalm titles, section headings and other headings. */
	headings: boolean;
	/** Parallel passage references under headings. */
	references: boolean;
	/** A preface, introduction or dedication. */
	frontMatter: boolean;
	/** A glossary. */
	glossary: boolean;
	/** Apocrypha or Deuterocanon books. */
	apocrypha: boolean;
}

export interface Source {
	id: SourceId;
	/** eBible.org's description of the edition. */
	description: string;
	/** Date of the source files, from the edition's `copr.htm`. */
	released: string;
	features: SourceFeatures;
}

const features = (list: string): SourceFeatures => {
	const has = new Set(list.split(/\s+/).filter(Boolean));
	return {
		add: has.has('add'),
		nd: has.has('nd'),
		wj: has.has('wj'),
		pilcrows: has.has('pilcrows'),
		headings: has.has('headings'),
		references: has.has('references'),
		frontMatter: has.has('frontMatter'),
		glossary: has.has('glossary'),
		apocrypha: has.has('apocrypha'),
	};
};

// The features of each source are checked against the files by the tests.
export const sources: Record<SourceId, Source> = {
	'eng-kjv2006': {
		id: 'eng-kjv2006',
		description:
			'The King James Version or Authorized Version of the Holy Bible, using the standardized text of 1769, protocanon only.',
		released: '2026-11-15',
		features: features('add nd wj pilcrows headings'),
	},
	'eng-kjv': {
		id: 'eng-kjv',
		description:
			'The King James Version or Authorized Version of the Holy Bible, using the standardized text of 1769, with Apocrypha/Deuterocanon.',
		released: '2026-11-15',
		features: features('add nd wj pilcrows headings frontMatter apocrypha'),
	},
	engkjvcpb: {
		id: 'engkjvcpb',
		description:
			'The King James Version or Authorized Version of the Holy Bible, Cambridge Paragraph Bible edition.',
		released: '2026-09-26',
		features: features('add pilcrows headings frontMatter apocrypha'),
	},
	enggnv: {
		id: 'enggnv',
		description:
			'The Geneva Bible in Old English of 1599. The spelling is the original spelling, not modern English.',
		released: '2025-12-12',
		features: features(''),
	},
	engwyc2017: {
		id: 'engwyc2017',
		description: "Wycliffe's Bible in modern spelling, with the Deuterocanon.",
		released: '2022-02-10',
		features: features('add apocrypha'),
	},
	engDRA: {
		id: 'engDRA',
		description:
			'The Holy Bible in English, Douay-Rheims American Edition of 1899, translated from the Latin Vulgate.',
		released: '2026-11-13',
		features: features('apocrypha'),
	},
	'eng-rv': {
		id: 'eng-rv',
		description: 'The Revised Version of the Holy Bible (1895) with Apocrypha.',
		released: '2026-10-30',
		features: features('add headings apocrypha'),
	},
	'eng-asv': {
		id: 'eng-asv',
		description:
			'The American Standard Version of the Holy Bible, first published in 1901.',
		released: '2026-10-30',
		features: features('add headings frontMatter'),
	},
	engwebp: {
		id: 'engwebp',
		description:
			'The World English Bible, a public domain translation of the Holy Bible into modern English, without the Deuterocanon.',
		released: '2026-11-24',
		features: features('wj headings frontMatter glossary'),
	},
	engwebu: {
		id: 'engwebu',
		description:
			'The World English Bible, a public domain translation of the Holy Bible into modern English, with the Deuterocanon.',
		released: '2026-11-24',
		features: features('wj headings frontMatter glossary apocrypha'),
	},
	engwmb: {
		id: 'engwmb',
		description:
			'The World Messianic Bible: the World English Bible as spoken among Messianic Jews, with Hebrew names.',
		released: '2026-11-24',
		features: features('wj headings'),
	},
	engbsb: {
		id: 'engbsb',
		description: 'The Holy Bible in English: Berean Standard Bible.',
		released: '2026-10-30',
		features: features('headings references'),
	},
	engmsb: {
		id: 'engmsb',
		description:
			'The Holy Bible in English, Majority Standard Bible, produced in cooperation with Bible Hub, Discovery Bible, unfoldingWord, Bible Aquifer, OpenBible.com, and the Berean Bible Translation Committee.',
		released: '2026-10-30',
		features: features(''),
	},
	engnet: {
		id: 'engnet',
		description: 'NET Bible®, New English Translation (NET).',
		released: '2026-10-30',
		features: features('nd headings'),
	},
	'eng-t4t': {
		id: 'eng-t4t',
		description:
			'A Bible Translation for Bible Translators, which makes implied information explicit in the text as an aid to translators.',
		released: '2026-10-30',
		features: features('add headings references frontMatter'),
	},
};

const KJV_PATENT =
	'Letters patent issued by King James with no expiration date mean that printing this translation in the United Kingdom, or importing printed copies into the UK, needs permission. Outside the UK it is in the public domain.';

/** A translation the reader can choose. */
export interface Translation {
	id: string;
	name: string;
	group: 'Classic' | 'Modern';
	/** The source without the Apocrypha. */
	base: SourceId;
	/** The source with the Apocrypha, if it is a different one. */
	withApocrypha?: SourceId;
	/** The copyright and licence notices, as the publisher asks for them. */
	notices: string[];
}

export const translations: Translation[] = [
	{
		id: 'kjv',
		name: 'King James Version',
		group: 'Classic',
		base: 'eng-kjv2006',
		withApocrypha: 'eng-kjv',
		notices: [
			`The King James Version is in the public domain. ${KJV_PATENT}`,
			'This free text of the King James Version is brought to you courtesy of the Crosswire Bible Society and eBible.org.',
		],
	},
	{
		id: 'kjvcpb',
		name: 'King James Version, Cambridge Paragraph Bible',
		group: 'Classic',
		base: 'engkjvcpb',
		notices: [`The King James Version is in the public domain. ${KJV_PATENT}`],
	},
	{
		id: 'gnv',
		name: 'Geneva Bible 1599',
		group: 'Classic',
		base: 'enggnv',
		notices: [
			'Public domain. This digital copy is freely available worldwide, with no copyright restrictions, courtesy of eBible.org and many others.',
		],
	},
	{
		id: 'wyc',
		name: "Wycliffe's Bible with Modern Spelling",
		group: 'Classic',
		base: 'engwyc2017',
		notices: [
			"Wycliffe's Bible with Modern Spelling. Copyright © 2001, 2010, 2011, 2012, 2013, 2015 Terry Noble. Translation by Terry Noble.",
			'Made available under the terms of the Creative Commons Attribution-Noncommercial-No Derivatives license 4.0, from eBible.org: it may be shared, but not sold for profit, and the words and punctuation of the Scriptures may not be changed. This PDF reproduces them unchanged.',
		],
	},
	{
		id: 'dra',
		name: 'Douay-Rheims 1899',
		group: 'Classic',
		base: 'engDRA',
		notices: [
			'The Douay-Rheims American Edition of 1899 is in the public domain. Translation by the English College, Douai. Brought to you courtesy of eBible.org.',
		],
	},
	{
		id: 'rv',
		name: 'Revised Version 1885',
		group: 'Classic',
		base: 'eng-rv',
		notices: ['The Revised Version of the Holy Bible is in the public domain.'],
	},
	{
		id: 'asv',
		name: 'American Standard Version 1901',
		group: 'Classic',
		base: 'eng-asv',
		notices: [
			'The American Standard Version of the Holy Bible is in the public domain. Brought to you courtesy of eBible.org.',
		],
	},
	{
		id: 'web',
		name: 'World English Bible',
		group: 'Modern',
		base: 'engwebp',
		withApocrypha: 'engwebu',
		notices: [
			'The World English Bible is in the public domain. “World English Bible” is a trademark of eBible.org. The text is reproduced here unchanged.',
		],
	},
	{
		id: 'wmb',
		name: 'World Messianic Bible',
		group: 'Modern',
		base: 'engwmb',
		notices: [
			'The World Messianic Bible is in the public domain. “World Messianic Bible” is a trademark. The text is reproduced here unchanged.',
		],
	},
	{
		id: 'bsb',
		name: 'Berean Standard Bible',
		group: 'Modern',
		base: 'engbsb',
		notices: [
			'The Berean Standard Bible is in the public domain. Contributor: BSB Publishing, LLC.',
		],
	},
	{
		id: 'msb',
		name: 'Majority Standard Bible',
		group: 'Modern',
		base: 'engmsb',
		notices: [
			'The Holy Bible, Majority Standard Bible, MSB has been dedicated to the public domain. Translation by the Berean Bible Translation Committee. Free resources are available at MajorityBible.com.',
		],
	},
	{
		id: 'net',
		name: 'NET Bible',
		group: 'Modern',
		base: 'engnet',
		notices: [
			'The Scriptures quoted are from the NET Bible® http://netbible.com copyright ©1996, 2019 used with permission from Biblical Studies Press, L.L.C. All rights reserved.',
			'The NET Bible notes are not included. For full copyright and permissions information see https://netbible.com/copyright/.',
		],
	},
	{
		id: 't4t',
		name: 'Translation for Translators',
		group: 'Modern',
		base: 'eng-t4t',
		notices: [
			'Translation for Translators. Copyright © 2008–2017 Ellis W. Deibler, Jr. From eBible.org.',
			'Made available under the terms of the Creative Commons Attribution Share-Alike license 4.0. The text is reproduced unchanged; this PDF may be shared under the same license.',
		],
	},
];

export const defaultTranslation = 'kjv';

export function getTranslation(id: string): Translation {
	return translations.find((t) => t.id === id) ?? translations[0];
}

/** The source used for a translation, with or without the Apocrypha. */
export function sourceFor(translation: Translation, apocrypha: boolean): Source {
	return sources[
		apocrypha && translation.withApocrypha ? translation.withApocrypha : translation.base
	];
}

/** Whether a translation has the Apocrypha at all. */
export function hasApocrypha(translation: Translation) {
	return !!translation.withApocrypha || sources[translation.base].features.apocrypha;
}

const loaders: Record<SourceId, Record<string, () => Promise<string>>> = {
	'eng-kjv2006': import.meta.glob<string>('/bible-source/ebible/eng-kjv2006/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	'eng-kjv': import.meta.glob<string>('/bible-source/ebible/eng-kjv/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engkjvcpb: import.meta.glob<string>('/bible-source/ebible/engkjvcpb/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	enggnv: import.meta.glob<string>('/bible-source/ebible/enggnv/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engwyc2017: import.meta.glob<string>('/bible-source/ebible/engwyc2017/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engDRA: import.meta.glob<string>('/bible-source/ebible/engDRA/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	'eng-rv': import.meta.glob<string>('/bible-source/ebible/eng-rv/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	'eng-asv': import.meta.glob<string>('/bible-source/ebible/eng-asv/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engwebp: import.meta.glob<string>('/bible-source/ebible/engwebp/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engwebu: import.meta.glob<string>('/bible-source/ebible/engwebu/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engwmb: import.meta.glob<string>('/bible-source/ebible/engwmb/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engbsb: import.meta.glob<string>('/bible-source/ebible/engbsb/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engmsb: import.meta.glob<string>('/bible-source/ebible/engmsb/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	engnet: import.meta.glob<string>('/bible-source/ebible/engnet/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	'eng-t4t': import.meta.glob<string>('/bible-source/ebible/eng-t4t/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
};

export interface Edition {
	source: SourceId;
	/** Prefaces, introductions and dedications, in the edition's order. */
	front: Book[];
	/** The books of the Bible: Old Testament, Apocrypha, New Testament. */
	books: Book[];
	/** The glossary, if the edition has one. */
	glossary: Book | null;
}

/** Turn the files of one source into books, in order. */
export function buildEdition(source: SourceId, files: Record<string, string>): Edition {
	const parsed = Object.entries(files)
		.map(([file, text]) => parseBook(text, file.split('/').pop()!))
		// Some files hold nothing but their `\id` line (the T4T glossary).
		.filter((book) => book.blocks.length || book.titles.length)
		.sort((a, b) => bookSortKey(a) - bookSortKey(b));
	return {
		source,
		front: parsed.filter((b) => b.place === 'FRONT'),
		books: parsed.filter((b) => b.place !== 'FRONT' && b.place !== 'BACK'),
		glossary: parsed.find((b) => b.place === 'BACK') ?? null,
	};
}

const cache = new Map<SourceId, Promise<Edition>>();

/** Load and parse a source in the browser. */
export function loadEdition(id: SourceId): Promise<Edition> {
	let promise = cache.get(id);
	if (!promise) {
		promise = (async () => {
			const entries = await Promise.all(
				Object.entries(loaders[id]).map(
					async ([file, load]) => [file, await load()] as const,
				),
			);
			return buildEdition(id, Object.fromEntries(entries));
		})();
		cache.set(id, promise);
	}
	return promise;
}

export const testamentLabels = { OT: 'OT', APOC: 'APOC', NT: 'NT' } as const;
export const testamentNames = {
	OT: 'The Old Testament',
	APOC: 'The Apocrypha',
	NT: 'The New Testament',
} as const;

/** Every character in an edition's text, once each, for loading fonts. */
export function editionCharacters(edition: Edition): string {
	const seen = new Set<string>();
	const add = (text: string) => {
		for (const c of text) seen.add(c);
	};
	for (const book of [
		...edition.front,
		...edition.books,
		...(edition.glossary ? [edition.glossary] : []),
	]) {
		add(book.name);
		for (const title of book.titles)
			for (const item of title.items) if ('text' in item) add(item.text);
		for (const block of book.blocks)
			for (const item of block.items) if ('text' in item) add(item.text);
		for (const label of Object.values(book.chapterLabels)) add(label);
	}
	return [...seen].join('');
}
