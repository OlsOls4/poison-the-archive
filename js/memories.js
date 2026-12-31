/**
 * The memory cards: month filters, lids, deep links and the "Thaw all" sweep.
 *
 * @typedef {import('./types.js').Memory} Memory
 */

import {create, get, getAll, pause} from './dom.js';
import {fingerprint, shortPrint} from './fingerprint.js';

const SWEEP_PAUSE_MS = 22;
/** How many cards a month shows on a small screen before "Show all". */
const SHORT_LIST = 6;

/**
 * @brief Set up the parts of the cards that need no archive data.
 * @param {HTMLElement} section The memories section.
 */
export function mountCards(section)
{
  const cards = getAll(section, '.card');
  const months = getAll(section, '.month');
  const filters = getAll(section, '[data-filter]');
  const status = get(section, '[data-role="filter-status"]', HTMLElement);

  /**
   * @brief Show only the cards that match a filter.
   * @param {string} filter A month name, a flag or "all".
   */
  function apply(filter)
  {
    let shown = 0;
    for (const card of cards)
    {
      const month = card.closest('.month');
      const isMatch = filter === 'all'
        || (month instanceof HTMLElement && month.dataset.month === filter)
        || (card.dataset.flags ?? '').split(' ').includes(filter);
      card.hidden = !isMatch;
      shown += isMatch ? 1 : 0;
    }
    for (const month of months)
    {
      month.hidden = getAll(month, '.card').every((card) => card.hidden);
      month.classList.toggle('is-short', filter === 'all' && !month.classList.contains('is-expanded'));
    }
    for (const button of filters)
    {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    }
    status.textContent = `Showing ${shown} memories`;
  }

  /**
   * @brief Bring the card in the address bar into view, whatever is filtered.
   */
  function followHash()
  {
    const card = cards.find(({id}) => id === decodeURIComponent(location.hash.slice(1)));
    if (!card)
    {
      return;
    }
    if (card.hidden)
    {
      apply('all');
    }
    const month = card.closest('.month');
    if (month instanceof HTMLElement && card.offsetParent === null)
    {
      expand(month);
    }
    card.scrollIntoView({block: 'start'});
    card.focus({preventScroll: true});
  }

  for (const button of filters)
  {
    button.addEventListener('click', () =>
    {
      apply(button.dataset.filter ?? 'all');
      // The bar is sticky, so go back to the first result if it is above.
      if (section.getBoundingClientRect().top < 0)
      {
        months.find((month) => !month.hidden)?.scrollIntoView({block: 'start'});
      }
    });
  }
  for (const month of months)
  {
    const more = get(month, '.month__more', HTMLButtonElement);
    const count = getAll(month, '.card').length;
    more.hidden = count <= SHORT_LIST;
    more.addEventListener('click', () =>
    {
      const next = getAll(month, '.card')[SHORT_LIST];
      expand(month);
      next.focus({preventScroll: true});
    });
    month.classList.toggle('is-short', count > SHORT_LIST);
  }
  for (const card of cards)
  {
    mountLid(card);
  }
  window.addEventListener('hashchange', followHash);
  document.addEventListener('click', (event) =>
  {
    // Clicking a link to the current hash fires no hashchange.
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    if (anchor && anchor.hash !== '' && anchor.href === location.href)
    {
      followHash();
    }
  });
  followHash();
}

/**
 * @brief Set up "Thaw all", which checks every card against its published fingerprint.
 * @param {HTMLElement} section The memories section.
 * @param {Memory[]} memories Every memory on file.
 */
export function mountSweep(section, memories)
{
  const button = get(section, '[data-role="thaw-all"]', HTMLButtonElement);
  const status = get(section, '[data-role="filter-status"]', HTMLElement);
  button.addEventListener('click', async () =>
  {
    button.setAttribute('aria-disabled', 'true');
    let matches = 0;
    try
    {
      for (const memory of memories)
      {
        matches += await thawCard(memory) ? 1 : 0;
        button.textContent = `${matches} of ${memories.length} match`;
        await pause(SWEEP_PAUSE_MS);
      }
      status.textContent = `${matches} of ${memories.length} memories match their published fingerprints`;
    }
    catch
    {
      button.textContent = 'SHA-256 isn’t available here';
    }
    button.removeAttribute('aria-disabled');
  });
}

/**
 * @brief Fingerprint one memory and mark its card and drawer tab.
 * @param {Memory} memory The memory to check.
 * @returns {Promise<boolean>} True when it matches the published fingerprint.
 */
export async function thawCard(memory)
{
  const print = await fingerprint(memory);
  const card = document.getElementById(memory.id);
  if (!card)
  {
    return false;
  }
  const isMatch = print === card.dataset.print;
  card.dataset.thawed = isMatch ? 'match' : 'mismatch';
  document.querySelector(`.drawer a[href="#${memory.id}"]`)?.classList.toggle('is-thawed', isMatch);
  const header = get(card, 'header', HTMLElement);
  header.querySelector('.card__print')?.remove();
  header.append(create('code', `${isMatch ? '✓' : '✗'} ${shortPrint(print, 2)}`, 'card__print'));
  return isMatch;
}

/**
 * @brief Let one card's lid open and close.
 * @param {HTMLElement} card The card.
 */
function mountLid(card)
{
  const lid = get(card, '.card__lid', HTMLElement);
  const inside = get(card, '.card__inside', HTMLElement);
  const button = get(card, '[data-role="lid"]', HTMLButtonElement);
  const label = get(card, '[data-role="lid-label"]', HTMLElement);
  inside.inert = true;
  button.addEventListener('click', () =>
  {
    const isOpen = card.classList.toggle('is-open');
    lid.inert = isOpen;
    inside.inert = !isOpen;
    button.setAttribute('aria-expanded', String(isOpen));
    label.textContent = isOpen ? 'Close the case' : 'Open the case';
  });
}

/**
 * @brief Show every card in a month.
 * @param {HTMLElement} month The month group.
 */
function expand(month)
{
  month.classList.add('is-expanded');
  month.classList.remove('is-short');
  get(month, '.month__more', HTMLButtonElement).hidden = true;
}
