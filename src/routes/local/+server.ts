import { json } from '@sveltejs/kit';
import { localEditions } from '$lib/server/local';
import type { RequestHandler } from './$types';

/** The user's own folders of USFM files in `bible-source/local/`, and what they have. */
export const GET: RequestHandler = () => json(localEditions());
