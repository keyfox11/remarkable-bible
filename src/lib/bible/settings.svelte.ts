import {
	defaultTranslation,
	getTranslation,
	hasApocrypha,
	sourceFor,
	type SourceFeatures,
} from './edition';

/** Every choice a reader can make. The defaults are the agreed design. */
export interface BibleOptions {
	/** The translation, by id, e.g. `kjv`. */
	translation: string;
	/** Include the Apocrypha / Deuterocanon, if the translation has it. */
	apocrypha: boolean;
	/** Include the edition's preface, introduction or dedication, if it has one. */
	frontMatter: boolean;
	/** Add the edition's glossary and appendices at the back, if it has any. */
	glossary: boolean;
	/** Mark footnotes in the text and print them in an appendix, if the edition has them. */
	footnotes: boolean;
	/** Footnote marks: letters that start again each chapter, or numbers through a book. */
	footnoteMarks: 'letters' | 'numbers';
	/** Show parallel passage references under headings, if the edition has them. */
	parallelRefs: boolean;
	/** How `\add` words are shown. */
	addedWords: 'italic' | 'plain';
	/** How `\nd` words (LORD, GOD) are shown. */
	divineName: 'small-caps' | 'source';
	/** Psalm titles, Psalm 119 letters, epistle subscriptions and other source headings. */
	showHeadings: boolean;
	/** Show the `¶` marks. */
	showPilcrows: boolean;
	/** How `\wj` words are shown. */
	wordsOfJesus: 'bold' | 'plain';
	/** Source paragraphs and poetry lines, or one verse per line. */
	verseLayout: 'paragraphs' | 'verse-per-line';
	/** Start a new page at each book or at each chapter. */
	pageBreaks: 'book' | 'chapter';
	/** A large chapter number in the text, or a heading line. */
	chapterStyle: 'drop-number' | 'heading';
	/** Line up both edges by word spacing, or only the left edge. */
	justify: boolean;
	textFont: string;
	/** Bible text size in CSS px at the 702×936 page size. */
	textSize: number;
	navFont: string;
	titleFont: string;
	sideNavLeft: boolean;
	/** Light text on a dark background on the cover. Changes the cover only. */
	darkCover: boolean;
	/** The translation's name under "The Holy Bible" on the cover. Changes the cover only. */
	coverSubtitle: boolean;
}

export const defaultOptions: BibleOptions = {
	translation: defaultTranslation,
	apocrypha: false,
	frontMatter: false,
	glossary: false,
	footnotes: false,
	footnoteMarks: 'letters',
	parallelRefs: true,
	addedWords: 'italic',
	divineName: 'small-caps',
	showHeadings: true,
	showPilcrows: true,
	wordsOfJesus: 'bold',
	verseLayout: 'paragraphs',
	pageBreaks: 'book',
	chapterStyle: 'drop-number',
	justify: true,
	textFont: 'Literata',
	textSize: 15,
	navFont: 'Roboto Condensed',
	titleFont: 'Playfair Display',
	sideNavLeft: true,
	darkCover: false,
	coverSubtitle: false,
};

/**
 * The options that decide where pages break: all but the cover's colours, which can
 * change without typesetting the whole Bible again.
 */
export function layoutOptions(options: BibleOptions): BibleOptions {
	return {
		...options,
		darkCover: defaultOptions.darkCover,
		coverSubtitle: defaultOptions.coverSubtitle,
	};
}

/** Read options from the `settings` URL parameter, ignoring anything unknown. */
export function parseOptions(json: string | null | undefined): BibleOptions {
	const options = { ...defaultOptions };
	if (!json) return options;
	let saved: Record<string, unknown>;
	try {
		saved = JSON.parse(json);
	} catch {
		return options;
	}
	if (!saved || typeof saved !== 'object') return options;
	// Addresses saved before the translation setting existed.
	if (saved.edition === 'eng-kjv') saved.apocrypha ??= true;
	if (saved.showPreface === true) saved.frontMatter ??= true;
	for (const key of Object.keys(defaultOptions) as (keyof BibleOptions)[]) {
		const value = saved[key];
		if (value !== undefined && typeof value === typeof defaultOptions[key]) {
			(options as Record<string, unknown>)[key] = value;
		}
	}
	return options;
}

/** The options that differ from the defaults, for the URL. */
export function changedOptions(options: BibleOptions): Partial<BibleOptions> | null {
	const changed: Partial<BibleOptions> = {};
	let any = false;
	for (const key of Object.keys(defaultOptions) as (keyof BibleOptions)[]) {
		if (options[key] !== defaultOptions[key]) {
			(changed as Record<string, unknown>)[key] = options[key];
			any = true;
		}
	}
	return any ? changed : null;
}

/** Reactive options for the settings panel. */
export class BibleSettings {
	options = $state<BibleOptions>({ ...defaultOptions });

	constructor(initial?: BibleOptions) {
		if (initial) this.options = { ...initial };
	}
}

/** What the chosen translation and source can show, for greying out settings. */
export function availableFeatures(options: BibleOptions): SourceFeatures {
	const translation = getTranslation(options.translation);
	const features = sourceFor(translation, options.apocrypha).features;
	// An edition that always has its Apocrypha offers no choice.
	return {
		...features,
		apocrypha: hasApocrypha(translation) && !translation.apocryphaAlways,
		footnotes: features.footnotes && !translation.noFootnotes,
	};
}
