/** Starts the page. Everything readable is already in the HTML. */

import {mountArena} from './arena.js';
import {get, getAll} from './dom.js';
import {mountHero} from './hero.js';
import {mountInspector} from './inspector.js';
import {mountCards, mountSweep} from './memories.js';

const MEMORIES = get(document, '#memories', HTMLElement);

mountHero(get(document, '#intro', HTMLElement));
mountCards(MEMORIES);

try
{
  const [archive, manifest] = await Promise.all([
    /** @type {Promise<import('./types.js').Archive>} */ (load('data/archive.json')),
    /** @type {Promise<import('./types.js').Manifest>} */ (load('data/fingerprints.json')),
  ]);
  mountArena(get(document, '#arena', HTMLElement), archive, manifest);
  mountInspector(get(document, 'main', HTMLElement), archive.memories);
  mountSweep(MEMORIES, archive.memories);
}
catch (error)
{
  // Without the data the checks can't run, so take away the buttons that promise them.
  console.error('The archive data did not load.', error);
  for (const element of getAll(document, '#arena, [data-role="thaw"], [data-role="thaw-all"], a[href="#arena"]'))
  {
    element.remove();
  }
}

/**
 * @brief Load a JSON file from this site.
 * @param {string} path A path relative to the page.
 * @returns {Promise<unknown>} The parsed file.
 */
async function load(path)
{
  const response = await fetch(path);
  if (!response.ok)
  {
    throw new Error(`${path}: ${response.status}`);
  }
  return response.json();
}
