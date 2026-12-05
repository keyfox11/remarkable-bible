/**
 * Check a printed PDF against the eBible source.
 *
 *   pnpm verify-pdf bible.pdf
 *   pnpm verify-pdf bible.pdf --settings '{"edition":"eng-kjv"}'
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

const squash = (text: string) => text.normalize('NFKC').replace(/\s+/g, '');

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
const files = readEditionFiles(options.edition);
const names = Object.keys(files).sort();

let cursor = 0;
let checked = 0;
let failures = 0;
for (const name of names) {
	const isPreface = name.startsWith('00-');
	if (isPreface && !options.showPreface) continue;
	const expected = readExpected(files[name], options);
	// Titles and headings come first in their book only roughly, so check verses and
	// other text as two ordered lists, each from the start of the book.
	const bookStart = cursor;
	for (const other of expected.others) {
		const needle = squash(other.text);
		const at = text.indexOf(needle, bookStart);
		if (at === -1) {
			failures++;
			if (failures <= 10)
				console.error(`Missing ${expected.code} ${other.kind}: ${other.text}`);
		}
		checked++;
	}
	const headings = expected.others
		.map((o) => squash(o.text))
		.sort((a, b) => b.length - a.length);
	let previous: string | null = null;
	for (const [id, verse] of expected.verses) {
		const needle = squash(verse);
		const at = text.indexOf(needle, cursor);
		if (at === -1) {
			failures++;
			if (failures <= 10) {
				console.error(`\nNot found in order: ${id}\n  expected: ${verse}`);
				console.error(`  PDF text here: ${text.slice(cursor, cursor + 200)}`);
			}
			checked++;
			continue;
		}
		// Between two verses of a book, only layout may appear: verse numbers, chapter
		// labels and this book's own headings. Anything else is text the source lacks.
		if (previous) {
			let gap = text.slice(cursor, at);
			for (const heading of headings) gap = gap.split(heading).join('');
			gap = gap.replace(/(Chapter|Psalm)\d+/g, '').replace(/\d+/g, '');
			if (gap) {
				failures++;
				if (failures <= 10) {
					console.error(
						`\nUnexpected text between ${previous} and ${id}: ${gap.slice(0, 200)}`,
					);
				}
			}
		}
		cursor = at + needle.length;
		previous = id;
		checked++;
	}
}

if (failures) {
	console.error(
		`\n✗ ${failures} of ${checked} pieces of source text were not found exactly, in order.`,
	);
	process.exit(1);
}
console.log(
	`✓ ${checked} verses and headings found exactly and in order in ${pages} pages.`,
);
