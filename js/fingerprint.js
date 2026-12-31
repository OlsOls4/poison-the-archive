/**
 * SHA-256 fingerprints for memories. The build script and the browser share
 * this file, so the published fingerprints and the live ones use one encoding.
 *
 * @typedef {Pick<import('./types.js').Memory, 'claim' | 'receipts'>} Fingerprintable
 */

/**
 * @brief Encode a memory as canonical JSON. Receipt order is part of the record.
 * @param {Fingerprintable} record The claim and its receipt URLs.
 * @returns {string} The exact text that gets hashed.
 */
export function canonicalise({claim, receipts})
{
  return JSON.stringify([claim, receipts]);
}

/**
 * @brief Fingerprint one memory with SHA-256.
 * @param {Fingerprintable} record The claim and its receipt URLs.
 * @returns {Promise<string>} 64 lowercase hex characters.
 */
export async function fingerprint(record)
{
  return sha256(canonicalise(record));
}

/**
 * @brief Fingerprint the whole archive, in filing order.
 * @param {import('./types.js').Memory[]} memories Every memory on file.
 * @returns {Promise<string>} One hash that changes if any memory changes, moves or goes missing.
 */
export async function fingerprintArchive(memories)
{
  const prints = await Promise.all(memories.map(async (memory) => [memory.id, await fingerprint(memory)]));
  return sha256(JSON.stringify(prints));
}

/**
 * @brief Shorten a fingerprint for labels.
 * @param {string} hash A full hex fingerprint.
 * @param {number} [groups] How many groups of four characters to keep.
 * @returns {string} For example "3fa9 01bc 77de 4410".
 */
export function shortPrint(hash, groups = 4)
{
  return (hash.match(/.{4}/g) ?? []).slice(0, groups).join(' ');
}

/**
 * @brief Hash UTF-8 text with Web Crypto.
 * @param {string} text The text to hash.
 * @returns {Promise<string>} 64 lowercase hex characters.
 */
export async function sha256(text)
{
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
