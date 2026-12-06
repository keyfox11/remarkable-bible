/**
 * Downloads eBible.org editions when they are first needed.
 *
 * No scripture text is kept in this repository. Each edition is fetched from
 * `https://ebible.org/Scriptures/<id>_usfm.zip` the first time it is used, unzipped
 * unchanged into `bible-source/ebible/<id>/` (ignored by git), and read from there
 * after that. Delete a folder to fetch eBible's latest release of that edition again.
 */
import { createHash } from 'node:crypto';
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { sourceIds, type SourceId } from '../bible/edition';

export const sourceRoot = fileURLToPath(
	new URL('../../../bible-source/ebible', import.meta.url),
);

export const zipURL = (id: SourceId) => `https://ebible.org/Scriptures/${id}_usfm.zip`;

/** What was downloaded, kept beside the files as `download.json`. */
export interface DownloadRecord {
	url: string;
	downloaded: string;
	zipSha256: string;
}

export interface SourceFiles {
	/** The USFM files, by file name. */
	files: Record<string, string>;
	/** Date of the source files, from the edition's `copr.htm`. */
	released: string;
	download: DownloadRecord | null;
}

const pending = new Map<SourceId, Promise<void>>();

export function isSourceId(id: string): id is SourceId {
	return (sourceIds as readonly string[]).includes(id);
}

/** Download and unzip an edition, unless it is already here. */
export function ensureDownloaded(id: SourceId): Promise<void> {
	const dir = join(sourceRoot, id);
	if (existsSync(dir)) return Promise.resolve();
	let promise = pending.get(id);
	if (!promise) {
		promise = download(id).finally(() => pending.delete(id));
		pending.set(id, promise);
	}
	return promise;
}

async function download(id: SourceId) {
	const url = zipURL(id);
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(
			`Could not download ${url}: ${response.status} ${response.statusText}`,
		);
	}
	const zip = new Uint8Array(await response.arrayBuffer());
	const entries = unzipSync(zip);
	const names = Object.keys(entries).filter((name) => !name.endsWith('/'));
	// eBible's zips hold plain files with no folders.
	for (const name of names) {
		if (!/^[\w.-]+$/.test(name) || name.startsWith('.')) {
			throw new Error(`${url}: unexpected file name in the zip: ${name}`);
		}
	}
	if (!names.some((name) => name.endsWith('.usfm'))) {
		throw new Error(`${url}: no USFM files in the zip`);
	}
	// Write to a temporary folder, then rename, so a failed download leaves nothing.
	const dir = join(sourceRoot, id);
	const temporary = `${dir}.part-${process.pid}`;
	rmSync(temporary, { recursive: true, force: true });
	mkdirSync(temporary, { recursive: true });
	for (const name of names) writeFileSync(join(temporary, name), entries[name]);
	const record: DownloadRecord = {
		url,
		downloaded: new Date().toISOString().slice(0, 10),
		zipSha256: createHash('sha256').update(zip).digest('hex'),
	};
	writeFileSync(
		join(temporary, 'download.json'),
		JSON.stringify(record, null, '\t') + '\n',
	);
	if (existsSync(dir)) rmSync(temporary, { recursive: true, force: true });
	else renameSync(temporary, dir);
}

/** The date of the source files, from `copr.htm`: "from source files dated 24 Nov 2026". */
export function releaseDate(copyrightPage: string): string {
	const match = /source files dated (\d{1,2}) ([A-Z][a-z]{2}) (\d{4})/.exec(
		copyrightPage,
	);
	if (!match) return '';
	const month = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(match[2]) / 3 + 1;
	if (!month) return '';
	return `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
}

/** Read an edition's files, downloading it first if needed. */
export async function readSource(id: SourceId): Promise<SourceFiles> {
	await ensureDownloaded(id);
	const dir = join(sourceRoot, id);
	const files: Record<string, string> = {};
	for (const name of readdirSync(dir)
		.filter((f) => f.endsWith('.usfm'))
		.sort()) {
		files[name] = readFileSync(join(dir, name), 'utf8');
	}
	const copr = join(dir, 'copr.htm');
	const record = join(dir, 'download.json');
	return {
		files,
		released: existsSync(copr) ? releaseDate(readFileSync(copr, 'utf8')) : '',
		download: existsSync(record) ? JSON.parse(readFileSync(record, 'utf8')) : null,
	};
}
