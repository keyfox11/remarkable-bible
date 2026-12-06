import { isSourceId, readSource } from '../../server/ebible';
import { localFolder, readLocalSource } from '../../server/local';

/**
 * Read the USFM files of an edition: downloaded from eBible.org if needed, or from one
 * of the user's own folders in `bible-source/local/`.
 */
export async function readEditionFiles(id: string): Promise<Record<string, string>> {
	const folder = localFolder(id);
	if (folder) return readLocalSource(folder).files;
	if (!isSourceId(id)) throw new Error(`Unknown edition ${id}`);
	return (await readSource(id)).files;
}
