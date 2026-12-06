/**
 * Check a printed PDF against its source: an eBible edition or a folder in
 * `bible-source/local/`.
 *
 *   pnpm verify-pdf bible.pdf
 *   pnpm verify-pdf bible.pdf --settings '{"translation":"web","apocrypha":true}'
 *
 * `--settings` is the `settings` value from the page address the PDF was printed from
 * (leave it out for the default settings).
 *
 * The text in each page's text area is read out of the PDF. Then every verse and
 * every heading from the source, read by the separate test reader, must appear in that
 * text, in order, each one whole and unbroken. Spaces and line breaks are ignored,
 * because a PDF does not keep them reliably.
 */
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PAGE } from '../src/lib/bible/document';
import {
	buildEdition,
	getTranslation,
	includesApocrypha,
	registerLocalEditions,
	sourceFor,
} from '../src/lib/bible/edition';
import { localEditions } from '../src/lib/server/local';
import { parseOptions } from '../src/lib/bible/settings.svelte';
import { readExpected } from '../src/lib/bible/test/independent-reader';
import { readEditionFiles } from '../src/lib/bible/test/source-files';

const args = process.argv.slice(2).filter((a) => a !== '--');
const file = args.find(
	(a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--settings',
);
const settingsIndex = args.indexOf('--settings');
const options = parseOptions(settingsIndex >= 0 ? args[settingsIndex + 1] : null);
if (!file) {
	console.error("Usage: pnpm verify-pdf <file.pdf> [--settings '<json from the URL>']");
	process.exit(2);
}

/**
 * Text for comparison: no spaces, and two things a PDF does not keep reliably.
 * - Hebrew comes out in visual (right-to-left) order, so Hebrew letters and points are
 *   left out on both sides.
 * - Some fallback fonts draw ► (U+25BA) and ▶ (U+25B6) with one glyph, so the PDF may
 *   give back either: both count as ►.
 */
const squash = (text: string) =>
	text
		.normalize('NFKC')
		.replace(/\s+/g, '')
		.replace(/[\u0590-\u05FF\uFB1D-\uFB4F]/g, '')
		// Invisible direction marks beside the Hebrew.
		.replace(/[\u200E\u200F]/g, '')
		.replace(/\u25B6/g, '\u25BA');

async function readPdfText(path: string) {
	const data = new Uint8Array(readFileSync(path));
	const pdf = await getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;
	let text = '';
	for (let n = 1; n <= pdf.numPages; n++) {
		const page = await pdf.getPage(n);
		const viewport = page.getViewport({ scale: 1 });
		// PDF units per CSS px of the page design (covers normal and high resolution).
		const s = viewport.width / PAGE.width;
		const left = (options.sideNavLeft ? PAGE.sideNav : 0) * s;
		const right = viewport.width - (options.sideNavLeft ? 0 : PAGE.sideNav) * s;
		const top = PAGE.topNav * s;
		// Large chapter numbers float, so Chrome paints them before the page's lines:
		// leave them out by size. They are layout, not source text.
		const tooBig = options.textSize * s * 2.2;
		const content = await page.getTextContent();
		for (const item of content.items) {
			if (!('str' in item)) continue;
			const x = item.transform[4];
			const yFromTop = viewport.height - item.transform[5];
			const size = Math.hypot(item.transform[0], item.transform[1]);
			if (x >= left && x < right && yFromTop > top && size < tooBig) text += item.str;
		}
		page.cleanup();
	}
	return { text: squash(text), pages: pdf.numPages };
}

const { text, pages } = await readPdfText(file);

/** Where the source calls a footnote: the PDF has the note's mark there. */
const NOTE = '';
/** A footnote's mark: letters ("a", "ab") or a number. */
const MARK = /^(?:[a-z]{1,3}|\d{1,4})/;

/** A heading or label that may stand between verses, as a sticky pattern. */
const skippable = (text: string) =>
	new RegExp(
		text
			.split(NOTE)
			.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
			.join('(?:[a-z]{1,3}|\\d{1,4})'),
		'y',
	);

/**
 * Find `needle` in the PDF text from `from`. A heading may stand inside a verse (a
 * speaker's name in the Song of Songs, a section heading between two paragraphs of one
 * verse), so where the text differs, one of the book's `headings` may be passed over.
 * Where the needle has a footnote placeholder, the PDF must have a mark.
 */
function find(needle: string, from: number, headings: RegExp[]) {
	if (!needle.includes(NOTE)) {
		const exact = text.indexOf(needle, from);
		if (exact !== -1) return { at: exact, end: exact + needle.length };
	}
	for (let at = text.indexOf(needle[0], from); at !== -1 && at < from + 20000; ) {
		const end = matchFrom(needle, 0, at, headings, 0);
		if (end !== -1) return { at, end };
		at = text.indexOf(needle[0], at + 1);
	}
	return null;
}

/** Find `needle` anywhere after `from`, with marks where it has placeholders. */
function findAnywhere(needle: string, from: number) {
	if (!needle.includes(NOTE)) return text.indexOf(needle, from) !== -1;
	const prefix = needle.slice(0, needle.indexOf(NOTE));
	if (!prefix) return find(needle, from, []) !== null;
	for (let at = text.indexOf(prefix, from); at !== -1; at = text.indexOf(prefix, at + 1))
		if (matchFrom(needle, 0, at, [], 0) !== -1) return true;
	return false;
}

/** Match `needle` from `i` against the PDF text from `j`, passing over headings. */
function matchFrom(
	needle: string,
	i: number,
	j: number,
	headings: RegExp[],
	skipped: number,
): number {
	while (i < needle.length) {
		if (needle[i] === NOTE) {
			// Try each length of mark: "a" then "ab", in case the text goes on in letters.
			const mark = MARK.exec(text.slice(j, j + 4));
			if (!mark) return -1;
			for (let n = mark[0].length; n > 0; n--) {
				const end = matchFrom(needle, i + 1, j + n, headings, skipped);
				if (end !== -1) return end;
			}
			return -1;
		}
		// A heading may start where the verse goes on with the same letters, so try
		// passing over it first, then the plain match.
		if (i > 0 && skipped < 3) {
			for (const heading of headings) {
				heading.lastIndex = j;
				const m = heading.exec(text);
				if (!m || !m[0]) continue;
				const end = matchFrom(needle, i, j + m[0].length, headings, skipped + 1);
				if (end !== -1) return end;
			}
		}
		if (text[j] !== needle[i]) return -1;
		i++;
		j++;
	}
	return j;
}

// The user's own folders in bible-source/local/ can be checked too.
registerLocalEditions(localEditions());
const translation = getTranslation(options.translation);
const apocrypha = includesApocrypha(translation, options.apocrypha);
const footnotes = options.footnotes && !translation.noFootnotes;
const source = sourceFor(translation, options.apocrypha);
const files = await readEditionFiles(source.id);
const edition = buildEdition(source.id, files);
const readerOptions = { ...options, noteMark: footnotes ? NOTE : '' };
// The parts of the edition the PDF holds, in order. The footnotes appendix comes after
// the last book, before the back matter.
const front = options.frontMatter ? edition.front : [];
const books = edition.books.filter((b) => apocrypha || b.place !== 'APOC');
const back = options.glossary ? edition.back : [];
console.log(
	`Checking against ${source.id}: ${front.length + books.length + back.length} books${footnotes ? ' and their footnotes' : ''}.`,
);

let cursor = 0;
let checked = 0;
let failures = 0;
const fail = (message: string) => {
	failures++;
	if (failures <= 10) console.error(message);
};

function checkBook(name: string) {
	const expected = readExpected(files[name], readerOptions);
	// Titles and headings come first in their book only roughly, so check verses and
	// other text as two ordered lists, each from the start of the book.
	const bookStart = cursor;
	for (const other of expected.others) {
		const needle = squash(other.text);
		if (!findAnywhere(needle, bookStart))
			fail(`Missing ${expected.code} ${other.kind}: ${other.text}`);
		checked++;
	}
	// Text that may stand between verses: headings, and the labels and printed numbers
	// of chapters and verses. Longest first, so a short one never cuts a longer one.
	const headings = [
		...expected.others.map((o) => o.text),
		...expected.chapterLabels,
		...expected.printedNumbers,
		// Verse numbers with letters, such as "2a" in the Brenton Septuagint.
		...[...expected.verses.keys()]
			.map((id) => id.split('.').pop()!)
			.filter((n) => /\p{L}/u.test(n)),
	]
		.map(squash)
		.filter(Boolean)
		.sort((a, b) => b.length - a.length)
		.map(skippable);
	let previous: string | null = null;
	// Marks of a verse that is only a note: they stand after its number, before the next verse.
	let owed = 0;
	for (const [id, verse] of expected.verses) {
		let needle = squash(verse);
		// A note called before any of the verse's text: its mark stands after the number.
		const leading = needle.length - needle.replace(/^+/, '').length;
		needle = needle.slice(leading);
		const found = needle ? find(needle, cursor, headings) : { at: cursor, end: cursor };
		if (!found) {
			fail(
				`\nNot found in order: ${id}\n  expected: ${verse}\n  PDF text here: ${text.slice(cursor, cursor + 200)}`,
			);
			checked++;
			continue;
		}
		// Between two verses of a book, only layout may appear: verse numbers, chapter
		// labels, footnote marks and this book's own headings. Anything else is text the
		// source lacks.
		if (previous) {
			let gap = text.slice(cursor, found.at);
			for (const heading of headings)
				gap = gap.replace(new RegExp(heading.source, 'g'), '');
			for (let n = 0; n < leading; n++) gap = gap.replace(/(?:[a-z]{1,3}|\d{1,4})$/, '');
			// A numbered mark is removed with the verse numbers below.
			for (let n = 0; n < owed; n++) gap = gap.replace(/(\d)[a-z]{1,3}/, '$1');
			// Verse numbers, including ranges such as "16-17".
			gap = gap
				.replace(/(Chapter|Psalm)\d+/g, '')
				.replace(/\d+[-–]\d+/g, '')
				.replace(/\d+/g, '');
			if (gap)
				fail(`\nUnexpected text between ${previous} and ${id}: ${gap.slice(0, 200)}`);
		}
		owed = needle ? 0 : owed + leading;
		cursor = found.end;
		previous = id;
		checked++;
	}
	return expected.footnotes;
}

const notes: string[] = [];
for (const book of [...front, ...books]) notes.push(...checkBook(book.file));
// The footnotes appendix: every note's text, whole and in order.
if (footnotes) {
	for (const book of back)
		notes.push(...readExpected(files[book.file], readerOptions).footnotes);
	for (const note of notes) {
		const needle = squash(note);
		const at = text.indexOf(needle, cursor);
		if (at === -1) fail(`\nFootnote not found in order: ${note}`);
		else cursor = at + needle.length;
		checked++;
	}
}
for (const book of back) checkBook(book.file);

if (failures) {
	console.error(
		`\n✗ ${failures} of ${checked} pieces of source text were not found exactly, in order.`,
	);
	process.exit(1);
}
console.log(
	`✓ ${checked} verses, headings and footnotes found exactly and in order in ${pages} pages.`,
);
