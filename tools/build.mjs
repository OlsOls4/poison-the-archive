/**
 * Builds index.html and data/fingerprints.json from data/archive.json.
 * Run with --check to verify that the committed files are up to date.
 */

import {readFile, writeFile} from 'node:fs/promises';
import {fingerprint, fingerprintArchive} from '../js/fingerprint.js';
import {validate} from './validate.mjs';
import {renderPage} from './template.mjs';

const ROOT = new URL('../', import.meta.url);

/** @type {import('../js/types.js').Archive} */
const ARCHIVE = JSON.parse(await readFile(new URL('data/archive.json', ROOT), 'utf8'));

const PROBLEMS = validate(ARCHIVE);
if (PROBLEMS.length > 0)
{
  console.error(PROBLEMS.join('\n'));
  process.exit(1);
}

/** @type {import('../js/types.js').Manifest} */
const MANIFEST = {
  archive: await fingerprintArchive(ARCHIVE.memories),
  memories: Object.fromEntries(
    await Promise.all(ARCHIVE.memories.map(async (memory) => [memory.id, await fingerprint(memory)])),
  ),
};

const OUTPUTS = {
  'index.html': renderPage(ARCHIVE, MANIFEST),
  'data/fingerprints.json': `${JSON.stringify(MANIFEST, null, 2)}\n`,
};

for (const [path, content] of Object.entries(OUTPUTS))
{
  const file = new URL(path, ROOT);
  if (process.argv.includes('--check'))
  {
    if (await readFile(file, 'utf8') !== content)
    {
      console.error(`${path} is out of date. Run: npm run build`);
      process.exitCode = 1;
    }
  }
  else
  {
    await writeFile(file, content);
    console.log(`Wrote ${path}`);
  }
}
