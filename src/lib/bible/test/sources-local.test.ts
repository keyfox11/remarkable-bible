/**
 * The user's own folders of USFM files in `bible-source/local/`, if there are any:
 * every verse, heading and footnote must be rendered exactly as the files have it.
 */
import { test } from 'vitest';
import { listLocalFolders, localId } from '../../server/local';
import { testSource } from './source-suite';

const folders = listLocalFolders();
if (!folders.length) test.skip('no folders in bible-source/local/', () => {});
for (const folder of folders) await testSource(localId(folder));
