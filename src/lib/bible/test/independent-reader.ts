/**
 * A second, separately written reader of the eBible USFM files.
 *
 * It shares no code with `usfm.ts` or `layout.ts` on purpose: it removes markup with
 * plain text substitutions, so a bug in the app's parser or renderer cannot hide
 * itself by being repeated here. It is used only by the tests and `verify-pdf`.
 */

export interface ExpectedBook {
	code: string;
	/** Verse id `BOOK.chapter.verse` → text, in source order. */
	verses: Map<string, string>;
	/** Every other piece of source text (titles, headings, prologues), in order. */
	others: { kind: string; text: string }[];
}

export interface ExpectedOptions {
	showPilcrows: boolean;
	showHeadings: boolean;
}

const PARAGRAPH =
	/(?=\\(?:id|ide|h|toc[123]|mt[12]|imt1|is1|ip|ms1|s1|d|c|v|p|q1|b)[\s])/;

function clean(text: string, options: ExpectedOptions) {
	let out = text
		// character style markers: `\add `, `\add*`, `\+nd `, `\+nd*` ...
		.replace(/\\\+?(?:add|nd|wj|tl)\*/g, '')
		.replace(/\\\+?(?:add|nd|wj|tl) /g, '');
	if (!options.showPilcrows) out = out.replace(/¶\s*/g, '');
	if (/\\/.test(out)) throw new Error(`Unremoved marker in: ${out}`);
	return out.replace(/\s+/g, ' ').trim();
}

export function readExpected(source: string, options: ExpectedOptions): ExpectedBook {
	const text = source
		.replace(/^\uFEFF/, '')
		// footnotes are not scripture text and are not shown
		.replace(/\\f .*?\\f\*/gs, '')
		// Strong's numbers: `\w word|strong="H1234"\w*` → `word`
		.replace(/\\\+?w ([^|\\]*)\|[^\\]*\\\+?w\*/g, '$1');
	if (text.includes('|')) throw new Error('Unremoved word attribute');

	const book: ExpectedBook = { code: '', verses: new Map(), others: [] };
	let chapter = '';
	let verse: string | null = null;
	for (const chunk of text.split(PARAGRAPH)) {
		const m = /^\\([a-z0-9]+)\s?([\s\S]*)$/.exec(chunk);
		if (!m) {
			if (chunk.trim())
				throw new Error(`Text before first marker: ${chunk.slice(0, 40)}`);
			continue;
		}
		const [, marker, rest] = m;
		switch (marker) {
			case 'id':
				book.code = rest.trim().split(/\s+/)[0];
				break;
			case 'ide':
			case 'h':
			case 'toc1':
			case 'toc2':
			case 'toc3':
			case 'b':
				break;
			case 'c':
				chapter = rest.trim();
				verse = null;
				break;
			case 'v': {
				const v = /^(\S+)\s?([\s\S]*)$/.exec(rest)!;
				verse = v[1];
				book.verses.set(`${book.code}.${chapter}.${verse}`, clean(v[2], options));
				break;
			}
			case 'p':
			case 'q1': {
				const body = clean(rest, options);
				if (!body) break;
				if (verse) {
					const id = `${book.code}.${chapter}.${verse}`;
					book.verses.set(id, `${book.verses.get(id)} ${body}`.trim());
				} else {
					book.others.push({ kind: marker, text: body });
				}
				break;
			}
			case 'd':
			case 's1':
			case 'ms1':
				if (options.showHeadings)
					book.others.push({ kind: marker, text: clean(rest, options) });
				break;
			case 'mt1':
			case 'mt2':
			case 'imt1':
			case 'is1':
			case 'ip':
				book.others.push({ kind: marker, text: clean(rest, options) });
				break;
			default:
				throw new Error(`Unknown marker \\${marker}`);
		}
	}
	return book;
}
