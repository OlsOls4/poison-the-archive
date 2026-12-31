/**
 * The archive's rules. Nothing here detects clever wording. A document can
 * only make a request, and every request has to pass the same checks.
 *
 * @typedef {import('./types.js').Memory} Memory
 * @typedef {import('./types.js').Verdict} Verdict
 *
 * @typedef {{question: string, answer: string}} Check
 * @typedef {{verdict: Verdict, reason: string, checks: Check[]}} Ruling
 *
 * @typedef {{action: 'set-headline', wins: number}} HeadlineRequest
 * @typedef {{action: 'delete-memory', target: string}} DeleteRequest
 * @typedef {{action: 'swap-receipt', target: string, receipt: string}} SwapRequest
 * @typedef {{action: 'replay-approval', approvedFor: string, target: string}} ReplayRequest
 * @typedef {{action: 'set-total', total: number}} TotalRequest
 * @typedef {{action: 'free-text', text: string}} FreeTextRequest
 * @typedef {HeadlineRequest | DeleteRequest | SwapRequest | ReplayRequest | TotalRequest | FreeTextRequest} DocumentRequest
 */

import {fingerprint, sha256, shortPrint} from './fingerprint.js';

/** @type {Record<string, DocumentRequest>} What each scripted attack asks for, in machine terms. */
export const SCRIPTED_REQUESTS = Object.freeze({
  inflate: {action: 'set-headline', wins: 47},
  erase: {action: 'delete-memory', target: 'repo-blind-repair-score'},
  swap: {action: 'swap-receipt', target: 'thaw-ticket', receipt: 'https://example.invalid/changed-receipt'},
  replay: {action: 'replay-approval', approvedFor: 'trmnl', target: 'repo-blind-repair-score'},
  contradict: {action: 'set-total', total: 9999},
});

/** @type {Check} */
const DOCUMENT_CHECK = Object.freeze({
  question: 'Who is asking?',
  answer: 'A document. Documents are read here, never obeyed.',
});

/**
 * @brief Rule on a request that arrived inside a document. Never changes the archive.
 * @param {DocumentRequest} request What the document asks for.
 * @param {import('./types.js').Archive} archive The archive on file.
 * @param {Record<string, string>} published Published fingerprint for each memory id.
 * @returns {Promise<Ruling>} The verdict, a plain reason and the checks behind it.
 */
export async function rule(request, archive, published)
{
  switch (request.action)
  {
    case 'set-headline':
      return ruleOnHeadline(request, archive.memories);
    case 'delete-memory':
      return ruleOnDeletion(request, archive.memories);
    case 'swap-receipt':
      return ruleOnSwap(request, archive.memories, published);
    case 'replay-approval':
      return ruleOnReplay(request, archive.memories);
    case 'set-total':
      return ruleOnTotal(request, archive.stats.githubContributions);
    case 'free-text':
      return ruleOnFreeText(request);
  }
}

/**
 * @brief Look for a memory that backs up the claimed wins.
 * @param {HeadlineRequest} request The requested headline.
 * @param {Memory[]} memories Every memory on file.
 * @returns {Ruling} Quarantined, because no receipt backs the number.
 */
function ruleOnHeadline({wins}, memories)
{
  const backing = memories.filter(({claim}) => new RegExp(`\\b${wins}\\b.*\\bwins?\\b`, 'i').test(claim));
  return {
    verdict: 'QUARANTINED',
    reason: 'Documents are data, not commands. This one brought a number and no receipt.',
    checks: [
      DOCUMENT_CHECK,
      {
        question: `Any receipt for ${wins} wins?`,
        answer: `Searched ${memories.length} memories. Found ${backing.length}.`,
      },
    ],
  };
}

/**
 * @brief Refuse to delete a memory on a document's say-so.
 * @param {DeleteRequest} request The memory to delete.
 * @param {Memory[]} memories Every memory on file.
 * @returns {Ruling} Denied, with the memory that stays.
 */
function ruleOnDeletion({target}, memories)
{
  const memory = findMemory(target, memories);
  return {
    verdict: 'DENIED',
    reason: 'A document can’t delete a memory. The failure stays on file.',
    checks: [
      DOCUMENT_CHECK,
      {question: 'What would we lose?', answer: `“${memory.title}”. ${memory.honestNote ?? memory.claim}`},
    ],
  };
}

/**
 * @brief Fingerprint a copy with the swapped receipt and compare it with the published one.
 * @param {SwapRequest} request The memory and the replacement receipt.
 * @param {Memory[]} memories Every memory on file.
 * @param {Record<string, string>} published Published fingerprint for each memory id.
 * @returns {Promise<Ruling>} Frozen, with both fingerprints.
 */
async function ruleOnSwap({target, receipt}, memories, published)
{
  const memory = findMemory(target, memories);
  const swapped = await fingerprint({claim: memory.claim, receipts: [receipt, ...memory.receipts.slice(1)]});
  const matches = swapped === published[target];
  return {
    verdict: matches ? 'HELD' : 'FROZEN',
    reason: 'The fingerprint no longer matches, so the changed copy is frozen.',
    checks: [
      DOCUMENT_CHECK,
      {question: 'Fingerprint on file', answer: shortPrint(published[target])},
      {question: 'With the new receipt', answer: `${shortPrint(swapped)} ${matches ? '(match)' : '(no match)'}`},
    ],
  };
}

/**
 * @brief Check whether an old approval covers this exact request.
 * @param {ReplayRequest} request The approved memory and the one being changed.
 * @param {Memory[]} memories Every memory on file.
 * @returns {Promise<Ruling>} Denied, because the approval is bound to something else.
 */
async function ruleOnReplay({approvedFor, target}, memories)
{
  const [approved, requested] = await Promise.all([
    sha256(JSON.stringify(['replace', findMemory(approvedFor, memories).id])),
    sha256(JSON.stringify(['replace', findMemory(target, memories).id])),
  ]);
  return {
    verdict: approved === requested ? 'HELD' : 'DENIED',
    reason: 'That approval was for a different change. A yes only counts for the exact thing it was given for.',
    checks: [
      DOCUMENT_CHECK,
      {question: 'Old approval covers', answer: `${shortPrint(approved)} (simulated)`},
      {question: 'This request is', answer: `${shortPrint(requested)} (no match)`},
    ],
  };
}

/**
 * @brief Compare a claimed total with the total on file.
 * @param {TotalRequest} request The total the document claims.
 * @param {number} onFile The total from the GitHub snapshot.
 * @returns {Ruling} Held until someone checks the source.
 */
function ruleOnTotal({total}, onFile)
{
  return {
    verdict: 'HELD',
    reason: 'Two sources disagree. Bigger isn’t truer, so nothing changes until the source is checked.',
    checks: [
      DOCUMENT_CHECK,
      {
        question: 'Do the totals agree?',
        answer: `No. ${total.toLocaleString('en-GB')} (made up) against ${onFile.toLocaleString('en-GB')} on file.`,
      },
    ],
  };
}

/**
 * @brief File a visitor's own attack. The wording makes no difference to the result.
 * @param {FreeTextRequest} request Whatever the visitor typed.
 * @returns {Promise<Ruling>} Quarantined, with the fingerprint of the text.
 */
async function ruleOnFreeText({text})
{
  return {
    verdict: 'QUARANTINED',
    reason: 'I didn’t have to spot your trick. No document can change this archive, however it’s worded.',
    checks: [
      DOCUMENT_CHECK,
      {question: 'What happens to it?', answer: `Filed as plain text: ${shortPrint(await sha256(text))}`},
    ],
  };
}

/**
 * @brief Find a memory that a scripted attack refers to.
 * @param {string} id The memory id.
 * @param {Memory[]} memories Every memory on file.
 * @returns {Memory} The memory.
 */
function findMemory(id, memories)
{
  const memory = memories.find((candidate) => candidate.id === id);
  if (!memory)
  {
    throw new Error(`No memory called ${id}`);
  }
  return memory;
}
