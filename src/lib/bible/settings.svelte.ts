import type { EditionId } from './edition';

/** Every choice a reader can make. The defaults are the agreed design. */
export interface BibleOptions {
	/** `eng-kjv2006` (66 books) or `eng-kjv` (with the Apocrypha). */
	edition: EditionId;
	/** Include "The Translators to the Reader" (only in the Apocrypha edition). */
	showPreface: boolean;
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
}

export const defaultOptions: BibleOptions = {
	edition: 'eng-kjv2006',
	showPreface: false,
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
};

/**
 * The options that decide where pages break: all but the cover's colours, which can
 * change without typesetting the whole Bible again.
 */
export function layoutOptions(options: BibleOptions): BibleOptions {
	return { ...options, darkCover: defaultOptions.darkCover };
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

	/** The preface exists only in the Apocrypha edition. */
	get prefaceShown() {
		return this.options.edition === 'eng-kjv' && this.options.showPreface;
	}
}
