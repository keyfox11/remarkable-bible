import { registerLocalEditions, type LocalEdition } from '$lib/bible/edition';
import type { PageLoad } from './$types';

// The Bible is typeset by measuring text in the browser, so this page runs only there.
export const ssr = false;

/** Add the user's own folders of USFM files to the translations, before the settings are read. */
export const load: PageLoad = async ({ fetch }) => {
	const response = await fetch('/local');
	const local: LocalEdition[] = response.ok ? await response.json() : [];
	registerLocalEditions(local);
	return { local };
};
