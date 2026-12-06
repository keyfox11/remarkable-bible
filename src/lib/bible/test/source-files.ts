import { readSource } from '../../server/ebible';
import type { SourceId } from '../edition';

/** Read the USFM files of an edition, downloading it from eBible.org if needed. */
export async function readEditionFiles(id: SourceId): Promise<Record<string, string>> {
	return (await readSource(id)).files;
}
