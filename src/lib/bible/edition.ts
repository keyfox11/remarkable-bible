import { parseBook, type Book } from './usfm';

export type EditionId = 'eng-kjv2006' | 'eng-kjv';

export const editions: Record<
	EditionId,
	{ id: EditionId; name: string; description: string; released: string }
> = {
	'eng-kjv2006': {
		id: 'eng-kjv2006',
		name: 'King James Version',
		description:
			'The King James Version or Authorized Version of the Holy Bible, using the standardized text of 1769, protocanon only.',
		released: '2026-11-15',
	},
	'eng-kjv': {
		id: 'eng-kjv',
		name: 'King James Version + Apocrypha',
		description:
			'The King James Version or Authorized Version of the Holy Bible, using the standardized text of 1769, with Apocrypha/Deuterocanon.',
		released: '2026-11-15',
	},
};

const sources = {
	'eng-kjv2006': import.meta.glob<string>('/bible-source/ebible/eng-kjv2006/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
	'eng-kjv': import.meta.glob<string>('/bible-source/ebible/eng-kjv/*.usfm', {
		query: '?raw',
		import: 'default',
	}),
};

export interface Edition {
	id: EditionId;
	/** Front matter (the 1611 preface), if the edition has it. */
	preface: Book | null;
	books: Book[];
}

/** Turn the files of one edition into books, in the edition's own order. */
export function buildEdition(id: EditionId, files: Record<string, string>): Edition {
	const parsed = Object.entries(files)
		.map(([file, text]) => parseBook(text, file.split('/').pop()!))
		.sort((a, b) => a.order - b.order);
	return {
		id,
		preface: parsed.find((b) => b.testament === 'FRONT') ?? null,
		books: parsed.filter((b) => b.testament !== 'FRONT'),
	};
}

const cache = new Map<EditionId, Promise<Edition>>();

/** Load and parse an edition in the browser. */
export function loadEdition(id: EditionId): Promise<Edition> {
	let promise = cache.get(id);
	if (!promise) {
		promise = (async () => {
			const loaders = sources[id];
			const entries = await Promise.all(
				Object.entries(loaders).map(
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
