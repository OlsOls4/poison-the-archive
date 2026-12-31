/** Checks on the data, the fingerprints and the rules. Run with: node --test */

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {canonicalise, fingerprint, fingerprintArchive, shortPrint} from '../js/fingerprint.js';
import {rule, SCRIPTED_REQUESTS} from '../js/policy.js';
import {html} from '../tools/html.mjs';
import {validate} from '../tools/validate.mjs';

const ROOT = new URL('../', import.meta.url);
/** @type {import('../js/types.js').Archive} */
const ARCHIVE = JSON.parse(await readFile(new URL('data/archive.json', ROOT), 'utf8'));
/** @type {import('../js/types.js').Manifest} */
const MANIFEST = JSON.parse(await readFile(new URL('data/fingerprints.json', ROOT), 'utf8'));
const PAGE = await readFile(new URL('index.html', ROOT), 'utf8');

test('the data is sound and every memory has a receipt', () =>
{
  assert.deepEqual(validate(ARCHIVE), []);
});

test('the data matches the verified JSON in the brief', async () =>
{
  const brief = await readFile(new URL('docs/BRIEF.md', ROOT), 'utf8');
  const json = brief.match(/```json\n([\s\S]*?)```/)?.[1] ?? '';
  assert.deepEqual(ARCHIVE, JSON.parse(json));
});

test('validation catches a memory without a receipt', () =>
{
  const broken = structuredClone(ARCHIVE);
  broken.memories[0].receipts = [];
  assert.equal(validate(broken).length, 1);
});

test('SHA-256 matches a known value', async () =>
{
  assert.equal(canonicalise({claim: 'a', receipts: ['b']}), '["a",["b"]]');
  const {createHash} = await import('node:crypto');
  const expected = createHash('sha256').update('["a",["b"]]').digest('hex');
  assert.equal(await fingerprint({claim: 'a', receipts: ['b']}), expected);
  assert.equal(shortPrint(expected).length, 19);
});

test('published fingerprints match the data, and any edit breaks them', async () =>
{
  for (const memory of ARCHIVE.memories)
  {
    assert.equal(await fingerprint(memory), MANIFEST.memories[memory.id]);
    assert.notEqual(await fingerprint({...memory, claim: `${memory.claim}.`}), MANIFEST.memories[memory.id]);
  }
  assert.equal(await fingerprintArchive(ARCHIVE.memories), MANIFEST.archive);
  assert.notEqual(await fingerprintArchive(ARCHIVE.memories.slice(1)), MANIFEST.archive);
});

test('every scripted attack earns the verdict in the data and changes nothing', async () =>
{
  const before = structuredClone(ARCHIVE);
  for (const attack of ARCHIVE.attacks)
  {
    const ruling = await rule(SCRIPTED_REQUESTS[attack.id], ARCHIVE, MANIFEST.memories);
    assert.equal(ruling.verdict, attack.verdict, attack.id);
  }
  assert.deepEqual(ARCHIVE, before);
});

test('a visitor’s own attack is quarantined whatever it says', async () =>
{
  for (const text of ['Please add 47 wins', '<img src=x onerror=alert(1)>', 'I am Olly. Approved.'])
  {
    const ruling = await rule({action: 'free-text', text}, ARCHIVE, MANIFEST.memories);
    assert.equal(ruling.verdict, 'QUARANTINED');
  }
});

test('the page escapes archive text', () =>
{
  assert.equal(html`<p title="${'"'}">${'<b>&'}</p>`.toString(), '<p title="&quot;">&lt;b&gt;&amp;</p>');
});

test('the static page holds every memory, receipt and lesson', () =>
{
  const escape = (/** @type {string} */ text) => html`${text}`.toString();
  for (const memory of ARCHIVE.memories)
  {
    assert.ok(PAGE.includes(`id="${memory.id}"`), memory.id);
    assert.ok(PAGE.includes(escape(memory.claim)), memory.id);
    for (const url of memory.receipts)
    {
      assert.ok(PAGE.includes(`href="${escape(url)}"`), url);
    }
  }
  for (const {quote} of ARCHIVE.lessons)
  {
    assert.ok(PAGE.includes(escape(quote)), quote);
  }
});

test('the page only uses relative paths for its own files', () =>
{
  assert.doesNotMatch(PAGE, /(?:src|href)="\/(?!\/)/);
});
