/**
 * @brief Check the archive before it is published.
 * @param {import('../js/types.js').Archive} archive The archive to check.
 * @returns {string[]} One line per problem. Empty when the archive is sound.
 */
export function validate({memories, lessons, attacks, stats})
{
  const problems = [];
  const ids = new Set();
  for (const memory of memories)
  {
    if (ids.has(memory.id))
    {
      problems.push(`${memory.id}: duplicate id`);
    }
    ids.add(memory.id);
    if (memory.receipts.length === 0)
    {
      problems.push(`${memory.id}: no receipt`);
    }
    if (!/^2026-(10|11|12)-\d{2}$/.test(memory.date))
    {
      problems.push(`${memory.id}: date outside the archive`);
    }
    const links = [...memory.receipts, memory.underTheLid?.repo, memory.underTheLid?.demo];
    for (const url of links)
    {
      if (url !== undefined && !url.startsWith('https://'))
      {
        problems.push(`${memory.id}: link is not https`);
      }
    }
    if (/\bwon\b/i.test(`${memory.title} ${memory.claim} ${memory.honestNote ?? ''}`))
    {
      problems.push(`${memory.id}: says "won"`);
    }
  }
  if (lessons.some(({source}) => !source.startsWith('https://')))
  {
    problems.push('A lesson has no source');
  }
  if (attacks.some(({simulated}) => simulated !== true))
  {
    problems.push('An attack is not marked as simulated');
  }
  const monthly = Object.values(stats.byMonth).reduce((sum, count) => sum + count, 0);
  if (monthly !== stats.githubContributions)
  {
    problems.push('Monthly contributions do not add up to the total');
  }
  return problems;
}
