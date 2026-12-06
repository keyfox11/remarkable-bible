import { error, json } from '@sveltejs/kit';
import { isSourceId, readSource } from '$lib/server/ebible';
import type { RequestHandler } from './$types';

/**
 * An edition's USFM files, downloaded from eBible.org the first time they are asked
 * for. The browser cannot fetch them from eBible.org itself, which does not allow it.
 */
export const GET: RequestHandler = async ({ params }) => {
	if (!isSourceId(params.id)) error(404, `Unknown edition ${params.id}`);
	try {
		const { files, released } = await readSource(params.id);
		return json({ files, released });
	} catch (e) {
		console.error(e);
		error(502, `Could not get ${params.id} from eBible.org: ${(e as Error).message}`);
	}
};
