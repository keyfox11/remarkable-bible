import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { buildEdition } from '../bible/edition';
import {
	listLocalFolders,
	localEditions,
	localFolder,
	localId,
	readLocalSource,
} from './local';

// Made-up placeholder text, not scripture.
const book = (code: string, extra = '') =>
	`\\id ${code} Test\n\\h Book ${code}\n\\mt1 Book ${code}\n\\c 1\n\\p\n\\v 1 First \\add sample\\add* line.${extra}\n\\v 2 Second line.\n`;

const root = mkdtempSync(join(tmpdir(), 'local-editions-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function folder(name: string, files: Record<string, string>) {
	mkdirSync(join(root, name));
	for (const [file, text] of Object.entries(files)) writeFileSync(join(root, name, file), text);
}

folder('named', {
	'MAT.usfm': book('MAT'),
	'GEN.SFM': book('GEN', '\\f + \\fr 1:1 \\ft A note.\\f*'),
	'TOB.usfm': book('TOB'),
	'edition.json': JSON.stringify({ name: 'My Bible', notices: ['Used by permission.'] }),
});
folder('ebible-style', { '02-GENtest.usfm': book('GEN') });
folder('bad-code', { 'XYZ.usfm': book('XYZ') });
folder('bad-json', { 'GEN.usfm': book('GEN'), 'edition.json': '{"name": ' });
folder('empty', { 'notes.txt': 'not USFM' });
folder('.hidden', { 'GEN.usfm': book('GEN') });

describe('local folders', () => {
	test('lists folders that hold USFM files', () => {
		expect(listLocalFolders(root)).toEqual(['bad-code', 'bad-json', 'ebible-style', 'named']);
		expect(listLocalFolders(join(root, 'missing'))).toEqual([]);
	});

	test('ids name a folder, and nothing outside it', () => {
		expect(localFolder(localId('named'))).toBe('named');
		expect(localFolder('local-../secret')).toBeNull();
		expect(localFolder('local-a/b')).toBeNull();
		expect(localFolder('eng-kjv')).toBeNull();
		expect(() => readLocalSource('../x', root)).toThrow();
	});

	test('orders books by their code when files are not numbered', () => {
		const { files } = readLocalSource('named', root);
		const edition = buildEdition('local-named', files);
		expect(edition.books.map((b) => b.code)).toEqual(['GEN', 'TOB', 'MAT']);
		expect(readLocalSource('ebible-style', root).files).toHaveProperty(['02-GENtest.usfm']);
	});

	test('reads the name, notices and features', () => {
		const named = localEditions(root).find((e) => e.folder === 'named')!;
		expect(named).toMatchObject({
			id: 'local-named',
			name: 'My Bible',
			notices: ['Used by permission.'],
		});
		expect(named.error).toBeUndefined();
		expect(named.features).toMatchObject({ add: true, footnotes: true, apocrypha: true });
		const plain = localEditions(root).find((e) => e.folder === 'ebible-style')!;
		expect(plain.name).toBe('ebible-style');
		expect(plain.features.footnotes).toBe(false);
	});

	test('says why a folder cannot be used', () => {
		const editions = localEditions(root);
		expect(editions.find((e) => e.folder === 'bad-code')!.error).toMatch(
			/unknown book code XYZ/,
		);
		expect(editions.find((e) => e.folder === 'bad-json')!.error).toMatch(
			/edition.json is not valid JSON/,
		);
	});
});
