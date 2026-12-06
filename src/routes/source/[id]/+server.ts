import { error, json } from '@sveltejs/kit';
import { isSourceId, readSource } from '$lib/server/ebible';
import { localFolder, readLocalSource } from '$lib/server/local';
import type { RequestHandler } from './$types';

/**
 * An edition's USFM files: downloaded from eBible.org the first time they are asked
 * for (the browser cannot fetch them from eBible.org itself, which does not allow it),
 * or read from one of the user's own folders in `bible-source/local/`.
 */
export const GET: RequestHandler = async ({ params }) => {
	const folder = localFolder(params.id);
	if (folder) {
		try {
			return json(readLocalSource(folder));
		} catch (e) {
			error(422, `Could not read bible-source/local/${folder}: ${(e as Error).message}`);
		}
	}
	if (!isSourceId(params.id)) error(404, `Unknown edition ${params.id}`);
	try {
		const { files, released } = await readSource(params.id);
		return json({ files, released });
	} catch (e) {
		console.error(e);
		error(502, `Could not get ${params.id} from eBible.org: ${(e as Error).message}`);
	}
};
