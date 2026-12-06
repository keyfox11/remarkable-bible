import { bookSortKey, parseBook, type Book } from './usfm';

/**
 * The eBible.org editions the app can use. None is kept in this repository: each is
 * downloaded from eBible.org when first needed (see `src/lib/server/ebible.ts`).
 */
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
	'engwebster',
	'engylt',
	'engDBY',
	'engasvbt',
	'eng-web',
	'engwebpb',
	'eng-webbe',
	'eng-web-c',
	'englsv',
	'engBBE',
	'engULB',
	'engfbv',
	'engojb',
	'engoebus',
	'engjps',
	'englee',
	'eng-Brenton',
	'eng-lxx2012',
	'engtnt',
	'engemtv',
	'engtcent',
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
	/** A glossary, appendix or other back matter. */
	glossary: boolean;
	/** Footnotes. */
	footnotes: boolean;
	/** Apocrypha or Deuterocanon books. */
	apocrypha: boolean;
}

export interface Source {
	/** An eBible.org edition's id, or `local-<folder>` for a folder of the user's own. */
	id: string;
	/** eBible.org's description of the edition, or the one in a local folder's `edition.json`. */
	description: string;
	features: SourceFeatures;
	/** For the user's own files: the folder's name in `bible-source/local/`. */
	local?: string;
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
		footnotes: has.has('footnotes'),
		apocrypha: has.has('apocrypha'),
	};
};

// The features of each source are checked against the files by the tests.
export const sources: Record<SourceId, Source> = {
	'eng-kjv2006': {
		id: 'eng-kjv2006',
		description:
			'The King James Version or Authorized Version of the Holy Bible, using the standardized text of 1769, protocanon only.',
		features: features('add nd wj pilcrows headings footnotes'),
	},
	'eng-kjv': {
		id: 'eng-kjv',
		description:
			'The King James Version or Authorized Version of the Holy Bible, using the standardized text of 1769, with Apocrypha/Deuterocanon.',
		features: features('add nd wj pilcrows headings frontMatter apocrypha footnotes'),
	},
	engkjvcpb: {
		id: 'engkjvcpb',
		description:
			'The King James Version or Authorized Version of the Holy Bible, Cambridge Paragraph Bible edition.',
		features: features('add pilcrows headings frontMatter apocrypha'),
	},
	enggnv: {
		id: 'enggnv',
		description:
			'The Geneva Bible in Old English of 1599. The spelling is the original spelling, not modern English.',
		features: features(''),
	},
	engwyc2017: {
		id: 'engwyc2017',
		description: "Wycliffe's Bible in modern spelling, with the Deuterocanon.",
		features: features('add apocrypha footnotes'),
	},
	engDRA: {
		id: 'engDRA',
		description:
			'The Holy Bible in English, Douay-Rheims American Edition of 1899, translated from the Latin Vulgate.',
		features: features('apocrypha'),
	},
	'eng-rv': {
		id: 'eng-rv',
		description: 'The Revised Version of the Holy Bible (1895) with Apocrypha.',
		features: features('add headings apocrypha footnotes'),
	},
	'eng-asv': {
		id: 'eng-asv',
		description:
			'The American Standard Version of the Holy Bible, first published in 1901.',
		features: features('add headings frontMatter footnotes'),
	},
	engwebp: {
		id: 'engwebp',
		description:
			'The World English Bible, a public domain translation of the Holy Bible into modern English, without the Deuterocanon.',
		features: features('wj headings frontMatter glossary footnotes'),
	},
	engwebu: {
		id: 'engwebu',
		description:
			'The World English Bible, a public domain translation of the Holy Bible into modern English, with the Deuterocanon.',
		features: features('wj headings frontMatter glossary apocrypha footnotes'),
	},
	engwmb: {
		id: 'engwmb',
		description:
			'The World Messianic Bible: the World English Bible as spoken among Messianic Jews, with Hebrew names.',
		features: features('wj headings footnotes'),
	},
	engbsb: {
		id: 'engbsb',
		description: 'The Holy Bible in English: Berean Standard Bible.',
		features: features('headings references footnotes'),
	},
	engmsb: {
		id: 'engmsb',
		description:
			'The Holy Bible in English, Majority Standard Bible, produced in cooperation with Bible Hub, Discovery Bible, unfoldingWord, Bible Aquifer, OpenBible.com, and the Berean Bible Translation Committee.',
		features: features(''),
	},
	engnet: {
		id: 'engnet',
		description: 'NET Bible®, New English Translation (NET).',
		features: features('nd headings footnotes'),
	},
	'eng-t4t': {
		id: 'eng-t4t',
		description:
			'A Bible Translation for Bible Translators, which makes implied information explicit in the text as an aid to translators.',
		features: features('add headings references frontMatter footnotes'),
	},
	engwebster: {
		id: 'engwebster',
		description:
			'The Holy Bible, Containing the Old and New Testaments, in the Common Version, with Amendments of the language by Noah Webster, LL.D.',
		features: features('add'),
	},
	engylt: {
		id: 'engylt',
		description: "Young's Literal Translation of the Holy Bible.",
		features: features(''),
	},
	engDBY: {
		id: 'engDBY',
		description:
			'The Holy Scriptures, a New Translation from the Original Languages by J. N. Darby.',
		features: features('headings footnotes'),
	},
	engasvbt: {
		id: 'engasvbt',
		description:
			'The Holy Bible with Apocrypha, American Standard Version conformed to the Byzantine Text New Testament.',
		features: features('add headings frontMatter apocrypha'),
	},
	'eng-web': {
		id: 'eng-web',
		description:
			'The World English Bible Classic edition, in American English, with the Apocrypha/Deuterocanon. It uses "Yahweh" for God\'s proper name in the Old Testament.',
		features: features('wj headings frontMatter glossary apocrypha footnotes'),
	},
	engwebpb: {
		id: 'engwebpb',
		description:
			'The World English Bible British Edition, a public domain translation of the Holy Bible into contemporary British/International English, without the Deuterocanon.',
		features: features('wj headings frontMatter glossary footnotes'),
	},
	'eng-webbe': {
		id: 'eng-webbe',
		description:
			'The World English Bible British Edition, a public domain translation of the Holy Bible into contemporary British/International English, with the Apocrypha/Deuterocanon.',
		features: features('wj headings frontMatter glossary apocrypha footnotes'),
	},
	'eng-web-c': {
		id: 'eng-web-c',
		description:
			'The World English Bible with the Catholic book set. Esther and Daniel include the sections translated from the Greek Septuagint.',
		features: features('wj headings frontMatter apocrypha footnotes'),
	},
	englsv: {
		id: 'englsv',
		description: 'The Holy Bible in English, Literal Standard Version.',
		features: features(''),
	},
	engBBE: {
		id: 'engBBE',
		description: 'The Bible in Basic English.',
		features: features('headings'),
	},
	engULB: {
		id: 'engULB',
		description:
			'The Holy Bible in English, Unlocked Literal Bible: an open-licensed update of the ASV that keeps close to the word order and structure of the originals.',
		features: features('headings footnotes'),
	},
	engfbv: {
		id: 'engfbv',
		description:
			'The Holy Bible in the Free Bible Version translation in American English.',
		features: features('headings footnotes'),
	},
	engojb: {
		id: 'engojb',
		description: 'The Orthodox Jewish Bible: Tanakh and Orthodox Jewish Brit Chadasha.',
		features: features('add nd headings footnotes'),
	},
	engoebus: {
		id: 'engoebus',
		description:
			'The Holy Bible, Open English Bible translation, U. S. spelling edition. The translation is in progress: only some books of the Old Testament are finished.',
		features: features('nd wj headings frontMatter footnotes'),
	},
	engjps: {
		id: 'engjps',
		description:
			'The Jewish Bible (Old Testament) in English, published by the Jewish Publication Society in 1917.',
		features: features(''),
	},
	englee: {
		id: 'englee',
		description: 'The Isaac Leeser Tanakh (Jewish Bible).',
		features: features(''),
	},
	'eng-Brenton': {
		id: 'eng-Brenton',
		description:
			'Translation of the Greek Septuagint into English by Sir Lancelot Charles Lee Brenton, published in 1851.',
		features: features('add headings frontMatter glossary apocrypha footnotes'),
	},
	'eng-lxx2012': {
		id: 'eng-lxx2012',
		description:
			'The Septuagint with Apocrypha, translated from Greek to English by Sir Lancelot C. L. Brenton and published in 1885, with some language updates (American English).',
		features: features('add headings frontMatter apocrypha footnotes'),
	},
	engtnt: {
		id: 'engtnt',
		description: 'The Tyndale New Testament (1534).',
		features: features(''),
	},
	engemtv: {
		id: 'engemtv',
		description: 'The New Testament, English Majority Text Version.',
		features: features('add headings frontMatter footnotes'),
	},
	engtcent: {
		id: 'engtcent',
		description: 'The New Testament based on the Byzantine Text.',
		features: features('wj headings frontMatter footnotes'),
	},
};

const KJV_PATENT =
	'Letters patent issued by King James with no expiration date mean that printing this translation in the United Kingdom, or importing printed copies into the UK, needs permission. Outside the UK it is in the public domain.';

export const translationGroups = [
	'Classic',
	'Modern',
	'Old Testament only',
	'New Testament only',
	'Your own files',
] as const;
export type TranslationGroup = (typeof translationGroups)[number];

const PUBLIC_DOMAIN = 'is in the public domain. Brought to you courtesy of eBible.org.';
const WEB_NOTICE =
	'The World English Bible is in the public domain. “World English Bible” is a trademark of eBible.org. The text is reproduced here unchanged.';
const ccBySa = (work: string) => [
	`${work} From eBible.org.`,
	'Made available under the terms of the Creative Commons Attribution Share-Alike license 4.0. The text is reproduced unchanged; this PDF may be shared under the same license.',
];
const ccBy = (work: string) => [
	`${work} From eBible.org.`,
	'Made available under the terms of the Creative Commons Attribution license 4.0. The words of the text are reproduced unchanged.',
];

/** A translation the reader can choose. */
export interface Translation {
	id: string;
	name: string;
	group: TranslationGroup;
	/** The source without the Apocrypha. */
	base: string;
	/** The source with the Apocrypha, if it is a different one. */
	withApocrypha?: string;
	/**
	 * The Apocrypha cannot be left out: some books are only there, such as Esther and
	 * Daniel with their Greek parts in a Catholic or Septuagint edition.
	 */
	apocryphaAlways?: boolean;
	/** What the edition calls the Apocrypha, if not "The Apocrypha". */
	apocryphaName?: string;
	/** The licence does not cover the edition's notes, so footnotes are never printed. */
	noFootnotes?: boolean;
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
		id: 'asvbt',
		name: 'American Standard Version, Byzantine Text',
		group: 'Classic',
		base: 'engasvbt',
		notices: [
			'The American Standard Version is in the public domain due to copyright expiration. The changes to conform its New Testament to the Byzantine Text were dedicated to the public domain by Adam Boyd in 2021.',
		],
	},
	{
		id: 'webster',
		name: 'Noah Webster Bible 1833',
		group: 'Classic',
		base: 'engwebster',
		notices: [`The Noah Webster Bible ${PUBLIC_DOMAIN}`],
	},
	{
		id: 'ylt',
		name: "Young's Literal Translation",
		group: 'Classic',
		base: 'engylt',
		notices: [`Young's Literal Translation ${PUBLIC_DOMAIN}`],
	},
	{
		id: 'darby',
		name: 'Darby Translation',
		group: 'Classic',
		base: 'engDBY',
		notices: [`The Darby Translation by J. N. Darby ${PUBLIC_DOMAIN}`],
	},
	{
		id: 'web',
		name: 'World English Bible',
		group: 'Modern',
		base: 'engwebp',
		withApocrypha: 'engwebu',
		notices: [WEB_NOTICE],
	},
	{
		id: 'webbe',
		name: 'World English Bible, British Edition',
		group: 'Modern',
		base: 'engwebpb',
		withApocrypha: 'eng-webbe',
		notices: [WEB_NOTICE],
	},
	{
		id: 'webc',
		name: 'World English Bible, Catholic',
		group: 'Modern',
		base: 'eng-web-c',
		apocryphaAlways: true,
		apocryphaName: 'The Deuterocanon',
		notices: [WEB_NOTICE],
	},
	{
		id: 'webclassic',
		name: 'World English Bible Classic',
		group: 'Modern',
		base: 'eng-web',
		notices: [WEB_NOTICE],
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
		noFootnotes: true,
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
	{
		id: 'lsv',
		name: 'Literal Standard Version',
		group: 'Modern',
		base: 'englsv',
		notices: ccBySa('Literal Standard Version. Copyright © 2020 Covenant Press.'),
	},
	{
		id: 'ulb',
		name: 'Unlocked Literal Bible',
		group: 'Modern',
		base: 'engULB',
		notices: ccBySa(
			'Unlocked Literal Bible. Copyright © 2017 Door43 World Missions Community.',
		),
	},
	{
		id: 'fbv',
		name: 'Free Bible Version',
		group: 'Modern',
		base: 'engfbv',
		notices: ccBySa('Free Bible Version. Copyright © 2018 Dr. Jonathan Gallagher.'),
	},
	{
		id: 'bbe',
		name: 'Bible in Basic English',
		group: 'Modern',
		base: 'engBBE',
		notices: [
			'The Bible in Basic English, translated by Samuel Henry Hooke and printed in 1965 by Cambridge Press, was published without a copyright notice and is in the public domain in the United States. Brought to you courtesy of eBible.org.',
		],
	},
	{
		id: 'ojb',
		name: 'Orthodox Jewish Bible',
		group: 'Modern',
		base: 'engojb',
		notices: ccBy(
			'The Orthodox Jewish Bible. Copyright © 2002–2011, 2021, 2024 Artists for Israel International.',
		),
	},
	{
		id: 'oeb',
		name: 'Open English Bible (in progress)',
		group: 'Modern',
		base: 'engoebus',
		notices: [
			'The Open English Bible is in the public domain. See OpenEnglishBible.org for information about this translation.',
		],
	},
	{
		id: 'jps',
		name: 'JPS Tanakh 1917',
		group: 'Old Testament only',
		base: 'engjps',
		notices: [
			'The JPS Tanakh, published by the Jewish Publication Society in 1917, is in the public domain. Brought to you courtesy of eBible.org.',
		],
	},
	{
		id: 'leeser',
		name: 'Isaac Leeser Tanakh',
		group: 'Old Testament only',
		base: 'englee',
		notices: [`The Isaac Leeser Tanakh ${PUBLIC_DOMAIN}`],
	},
	{
		id: 'brenton',
		name: 'Brenton Septuagint',
		group: 'Old Testament only',
		base: 'eng-Brenton',
		apocryphaAlways: true,
		notices: [
			'The Brenton Septuagint Translation, by Sir Lancelot Charles Lee Brenton, was published in 1851 and is now in the public domain.',
		],
	},
	{
		id: 'lxx2012',
		name: 'LXX2012 Septuagint',
		group: 'Old Testament only',
		base: 'eng-lxx2012',
		notices: [
			'LXX2012: Septuagint in American English 2012, translated by Sir Lancelot Charles Lee Brenton and updated by Michael Paul Johnson, is in the public domain.',
		],
	},
	{
		id: 'tyndale',
		name: 'Tyndale New Testament 1534',
		group: 'New Testament only',
		base: 'engtnt',
		notices: [`The Tyndale New Testament ${PUBLIC_DOMAIN}`],
	},
	{
		id: 'emtv',
		name: 'English Majority Text Version',
		group: 'New Testament only',
		base: 'engemtv',
		notices: [
			'The New Testament, English Majority Text Version. Copyright © 2014 Dr. Paul W. Esposito. From eBible.org.',
			'Made available under the terms of the Creative Commons Attribution-Noncommercial-No Derivatives license 4.0: it may be shared, but not sold for profit, and the words and punctuation of the Scriptures may not be changed. This PDF reproduces them unchanged.',
		],
	},
	{
		id: 'tcent',
		name: 'Text-Critical English New Testament',
		group: 'New Testament only',
		base: 'engtcent',
		notices: [
			...ccBy(
				'The Text-Critical English New Testament. Copyright © 2022 Robert Adam Boyd.',
			),
			'“The Text-Critical English New Testament” and “Byzantine Text Version” are trademarks of Robert Adam Boyd. The pictures are not included in this PDF.',
		],
	},
];

export const defaultTranslation = 'kjv';

export function getTranslation(id: string): Translation {
	return translations.find((t) => t.id === id) ?? translations[0];
}

/** The sources of the user's own folders, from `registerLocalEditions`. */
const localSources: Record<string, Source> = {};

/** A source by id: an eBible.org edition or one of the user's own folders. */
export function getSource(id: string): Source {
	const source = (sources as Record<string, Source>)[id] ?? localSources[id];
	if (!source) throw new Error(`Unknown edition ${id}`);
	return source;
}

/** The source used for a translation, with or without the Apocrypha. */
export function sourceFor(translation: Translation, apocrypha: boolean): Source {
	return getSource(
		includesApocrypha(translation, apocrypha) && translation.withApocrypha
			? translation.withApocrypha
			: translation.base,
	);
}

/** Whether the Apocrypha is printed, given the reader's choice. */
export function includesApocrypha(translation: Translation, apocrypha: boolean) {
	return translation.apocryphaAlways || (apocrypha && hasApocrypha(translation));
}

/** Whether a translation has the Apocrypha at all. */
export function hasApocrypha(translation: Translation) {
	return !!translation.withApocrypha || getSource(translation.base).features.apocrypha;
}

export interface Edition {
	source: string;
	/** Prefaces, introductions and dedications, in the edition's order. */
	front: Book[];
	/** The books of the Bible: Old Testament, Apocrypha, New Testament. */
	books: Book[];
	/** Glossaries, appendices and other back matter, in the edition's order. */
	back: Book[];
	/** Date of the source files, from the edition's `copr.htm`. */
	released: string;
}

/** Turn the files of one source into books, in order. */
export function buildEdition(
	source: string,
	files: Record<string, string>,
	released = '',
): Edition {
	const parsed = Object.entries(files)
		.map(([file, text]) => parseBook(text, file.split('/').pop()!))
		// Some files hold nothing but their `\id` line (the T4T glossary).
		.filter((book) => book.blocks.length || book.titles.length)
		.sort((a, b) => bookSortKey(a) - bookSortKey(b));
	return {
		source,
		front: parsed.filter((b) => b.place === 'FRONT'),
		books: parsed.filter((b) => b.place !== 'FRONT' && b.place !== 'BACK'),
		back: parsed.filter((b) => b.place === 'BACK'),
		released,
	};
}

const cache = new Map<string, Promise<Edition>>();

/**
 * Load and parse a source in the browser. The dev server downloads it from eBible.org
 * the first time (`src/routes/source/[id]/+server.ts`).
 */
export function loadEdition(id: string): Promise<Edition> {
	let promise = cache.get(id);
	if (!promise) {
		promise = (async () => {
			const response = await fetch(`/source/${id}`);
			if (!response.ok) {
				const body = await response.text();
				let message = body;
				try {
					message = JSON.parse(body).message ?? body;
				} catch {
					// Not JSON: show the text as it is.
				}
				throw new Error(message);
			}
			const { files, released } = (await response.json()) as {
				files: Record<string, string>;
				released: string;
			};
			return buildEdition(id, files, released);
		})();
		promise.catch(() => cache.delete(id));
		cache.set(id, promise);
	}
	return promise;
}

/** What an edition's files have, so settings it cannot use can be greyed out. */
export function detectFeatures(edition: Edition): SourceFeatures {
	const all = [...edition.front, ...edition.books, ...edition.back];
	const items = all.flatMap((b) => b.blocks.flatMap((bl) => bl.items));
	const styled = (style: string) =>
		items.some((i) => i.k === 'text' && i.style.split(' ').includes(style));
	const types = new Set<string>(all.flatMap((b) => b.blocks.map((bl) => bl.type)));
	return {
		add: styled('add'),
		nd: styled('nd'),
		wj: styled('wj'),
		pilcrows: items.some((i) => i.k === 'pilcrow'),
		headings: ['s1', 's2', 'ms1', 'ms2', 'd', 'qa', 'sp'].some((t) => types.has(t)),
		references: ['r', 'sr', 'mr'].some((t) => types.has(t)),
		frontMatter: edition.front.length > 0,
		glossary: edition.back.length > 0,
		footnotes: all.some((b) => b.footnotes.length > 0),
		apocrypha: edition.books.some((b) => b.place === 'APOC'),
	};
}

/** One of the user's own folders of USFM files, in `bible-source/local/<folder>/`. */
export interface LocalEdition {
	/** `local-<folder>`. */
	id: string;
	folder: string;
	/** From `edition.json`, or the folder's name. */
	name: string;
	description: string;
	/** Copyright and licence notices from `edition.json`, printed on the About page. */
	notices: string[];
	features: SourceFeatures;
	/** Why the files cannot be used, if they cannot. */
	error?: string;
}

/** Add the user's own folders to the translations, under "Your own files". */
export function registerLocalEditions(editions: LocalEdition[]) {
	for (const edition of editions) {
		localSources[edition.id] = {
			id: edition.id,
			description: edition.description,
			features: edition.features,
			local: edition.folder,
		};
		const translation: Translation = {
			id: edition.id,
			name: edition.name,
			group: 'Your own files',
			base: edition.id,
			notices: edition.notices,
		};
		const at = translations.findIndex((t) => t.id === edition.id);
		if (at >= 0) translations[at] = translation;
		else translations.push(translation);
	}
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
	for (const book of [...edition.front, ...edition.books, ...edition.back]) {
		add(book.name);
		for (const title of book.titles)
			for (const item of title.items) if ('text' in item) add(item.text);
		for (const block of book.blocks)
			for (const item of block.items) if ('text' in item) add(item.text);
		for (const label of Object.values(book.chapterLabels)) add(label);
		for (const note of book.footnotes)
			for (const item of note.items) if ('text' in item) add(item.text);
		for (const note of book.footnotes) add(note.ref);
	}
	return [...seen].join('');
}
