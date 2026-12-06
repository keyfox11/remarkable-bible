/**
 * Editions from the user's own USFM files.
 *
 * Each folder in `bible-source/local/` (ignored by git) is one edition: its USFM files,
 * and optionally an `edition.json` with its name and copyright notices. Nothing is
 * downloaded and nothing leaves the computer: the dev server reads the folder and passes
 * the files to the page, the same way it passes a downloaded eBible.org edition.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	buildEdition,
	detectFeatures,
	type LocalEdition,
	type SourceFeatures,
} from '../bible/edition';
import { BOOK_CODES } from '../bible/usfm';

export const localRoot = fileURLToPath(new URL('../../../bible-source/local', import.meta.url));

const PREFIX = 'local-';
/** Folder names that are safe in a URL and a file path. */
const FOLDER_NAME = /^[\w-][\w.-]*$/;
const USFM_FILE = /\.(usfm|sfm)$/i;

export const localId = (folder: string) => PREFIX + folder;

/** The folder of a `local-<folder>` id, if it is one. */
export function localFolder(id: string): string | null {
	if (!id.startsWith(PREFIX)) return null;
	const folder = id.slice(PREFIX.length);
	return FOLDER_NAME.test(folder) ? folder : null;
}

/** The folders in `bible-source/local/` that hold USFM files. */
export function listLocalFolders(root = localRoot): string[] {
	if (!existsSync(root)) return [];
	return readdirSync(root, { withFileTypes: true })
		.filter((entry) => FOLDER_NAME.test(entry.name))
		.filter((entry) => {
			const dir = join(root, entry.name);
			return (
				statSync(dir).isDirectory() && readdirSync(dir).some((f) => USFM_FILE.test(f))
			);
		})
		.map((entry) => entry.name)
		.sort();
}

/** What `edition.json` may say. Every field is optional. */
interface EditionInfo {
	name?: string;
	description?: string;
	notices?: string[];
}

function readInfo(dir: string): EditionInfo {
	const path = join(dir, 'edition.json');
	if (!existsSync(path)) return {};
	let info: unknown;
	try {
		info = JSON.parse(readFileSync(path, 'utf8'));
	} catch (e) {
		throw new Error(`edition.json is not valid JSON: ${(e as Error).message}`);
	}
	if (!info || typeof info !== 'object' || Array.isArray(info))
		throw new Error('edition.json must hold an object, such as {"name": "My Bible"}');
	const { name, description, notices } = info as Record<string, unknown>;
	if (name !== undefined && typeof name !== 'string')
		throw new Error('edition.json: "name" must be text');
	if (description !== undefined && typeof description !== 'string')
		throw new Error('edition.json: "description" must be text');
	if (
		notices !== undefined &&
		!(Array.isArray(notices) && notices.every((n) => typeof n === 'string'))
	)
		throw new Error('edition.json: "notices" must be a list of paragraphs of text');
	return { name, description, notices };
}

/**
 * The USFM files of a folder, by name. The app orders the Apocrypha and the front and
 * back matter by the number at the start of a file name, as eBible.org names them
 * (`02-GENeng-kjv.usfm`). Files named any other way are given the usual order of their
 * book, from the `\id` line.
 */
function readFiles(dir: string): Record<string, string> {
	const files: Record<string, string> = {};
	for (const name of readdirSync(dir)
		.filter((f) => USFM_FILE.test(f))
		.sort()) {
		const text = readFileSync(join(dir, name), 'utf8');
		if (/^\d+-/.test(name)) {
			files[name] = text;
			continue;
		}
		const code = /^﻿?\\id\s+(\S+)/.exec(text)?.[1]?.toUpperCase();
		if (!code) throw new Error(`${name} does not start with an \\id line`);
		const order = BOOK_CODES.indexOf(code);
		if (order < 0) throw new Error(`${name}: unknown book code ${code}`);
		files[`${String(order + 1).padStart(3, '0')}-${name}`] = text;
	}
	return files;
}

/** The date of the newest file in a folder, for the About page. */
function newestFileDate(dir: string): string {
	const newest = new Date(
		Math.max(...readdirSync(dir).map((f) => statSync(join(dir, f)).mtimeMs)),
	);
	const two = (n: number) => String(n).padStart(2, '0');
	return `${newest.getFullYear()}-${two(newest.getMonth() + 1)}-${two(newest.getDate())}`;
}

export interface LocalSource {
	files: Record<string, string>;
	/** The date of the newest file in the folder. */
	released: string;
}

/** Read a local folder's USFM files. */
export function readLocalSource(folder: string, root = localRoot): LocalSource {
	if (!FOLDER_NAME.test(folder)) throw new Error(`Not a folder name: ${folder}`);
	const dir = join(root, folder);
	if (!existsSync(dir)) throw new Error(`No folder bible-source/local/${folder}`);
	return { files: readFiles(dir), released: newestFileDate(dir) };
}

const NO_FEATURES: SourceFeatures = {
	add: false,
	nd: false,
	wj: false,
	pilcrows: false,
	headings: false,
	references: false,
	frontMatter: false,
	glossary: false,
	footnotes: false,
	apocrypha: false,
};

/** Every local folder, with what its files have. A folder that cannot be read says why. */
export function localEditions(root = localRoot): LocalEdition[] {
	return listLocalFolders(root).map((folder) => {
		const dir = join(root, folder);
		const edition: LocalEdition = {
			id: localId(folder),
			folder,
			name: folder,
			description: '',
			notices: [],
			features: NO_FEATURES,
		};
		try {
			const info = readInfo(dir);
			edition.name = info.name?.trim() || folder;
			edition.description = info.description ?? '';
			edition.notices = info.notices ?? [];
			const { files, released } = readLocalSource(folder, root);
			edition.features = detectFeatures(buildEdition(edition.id, files, released));
		} catch (e) {
			edition.error = (e as Error).message;
		}
		return edition;
	});
}
