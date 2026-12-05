import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { EditionId } from '../edition';

export const sourceRoot = resolve(__dirname, '../../../../bible-source/ebible');

/** Read the USFM files of an edition straight from disk. */
export function readEditionFiles(id: EditionId): Record<string, string> {
	const dir = join(sourceRoot, id);
	const files: Record<string, string> = {};
	for (const name of readdirSync(dir)
		.filter((f) => f.endsWith('.usfm'))
		.sort()) {
		files[name] = readFileSync(join(dir, name), 'utf8');
	}
	return files;
}
