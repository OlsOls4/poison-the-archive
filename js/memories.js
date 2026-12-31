/**
 * The memory cards: search, filters, lids, deep links and the "check all" sweep.
 * Months stay closed until someone opens, filters or searches them.
 *
 * @typedef {import('./types.js').Memory} Memory
 */

import {create, get, getAll, pause} from './dom.js';
import {fingerprint, shortPrint} from './fingerprint.js';

const SWEEP_PAUSE_MS = 22;

/**
 * @brief Set up the parts of the cards that need no archive data.
 * @param {HTMLElement} section The memories section.
 */
export function mountCards(section)
{
  const cards = getAll(section, '.card');
  const months = Array.from(section.querySelectorAll('details'));
  const filters = getAll(section, '[data-filter]');
  const search = get(section, '[data-role="search"]', HTMLInputElement);
  const nothing = get(section, '[data-role="nothing"]', HTMLElement);
  const status = get(section, '[data-role="filter-status"]', HTMLElement);
  const index = get(document, '#index details', HTMLDetailsElement);
  const words = new Map(cards.map((card) => [card, describe(card)]));

  /** The pressed filter: a month name, a flag, "all", or nothing. */
  let filter = '';

  /**
   * @brief Show the cards that match the filter and the search, or close every month if neither is set.
   */
  function apply()
  {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const isActive = filter !== '' || terms.length > 0;
    let shown = 0;
    for (const card of cards)
    {
      const month = card.closest('.month');
      const isInFilter = filter === '' || filter === 'all'
        || (month instanceof HTMLElement && month.dataset.month === filter)
        || (card.dataset.flags ?? '').split(' ').includes(filter);
      const isMatch = isInFilter && terms.every((term) => words.get(card)?.includes(term));
      card.hidden = !isMatch;
      shown += isMatch ? 1 : 0;
    }
    for (const month of months)
    {
      month.hidden = getAll(month, '.card').every((card) => card.hidden);
      month.open = isActive && !month.hidden;
    }
    for (const button of filters)
    {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    }
    nothing.hidden = shown > 0;
    status.textContent = isActive ? `Showing ${shown} memories` : 'All months closed';
  }

  /**
   * @brief Bring the card in the address bar into view, whatever is closed or filtered.
   */
  function followHash()
  {
    if (location.hash === '#index')
    {
      index.open = true;
      return;
    }
    const card = cards.find(({id}) => id === decodeURIComponent(location.hash.slice(1)));
    if (!card)
    {
      return;
    }
    if (card.hidden)
    {
      filter = '';
      search.value = '';
      apply();
    }
    const month = card.closest('details');
    if (month)
    {
      month.open = true;
    }
    card.scrollIntoView({block: 'start'});
    card.focus({preventScroll: true});
  }

  for (const button of filters)
  {
    button.addEventListener('click', () =>
    {
      const chosen = button.dataset.filter ?? 'all';
      filter = filter === chosen ? '' : chosen;
      apply();
      // The bar is sticky, so go back to the first result if it is above.
      if (section.getBoundingClientRect().top < 0)
      {
        months.find((month) => !month.hidden)?.scrollIntoView({block: 'start'});
      }
    });
  }
  search.addEventListener('input', apply);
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
 * @brief Set up the button that checks every card against its published fingerprint.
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
  const button = card.querySelector('[data-role="lid"]');
  if (!(button instanceof HTMLButtonElement))
  {
    return;
  }
  const lid = get(card, '.card__lid', HTMLElement);
  const inside = get(card, '.card__inside', HTMLElement);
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
 * @brief Collect the words a search can find on a card.
 * @param {HTMLElement} card The card.
 * @returns {string} Its date, title, claim and details, in lower case.
 */
function describe(card)
{
  const parts = [...getAll(card, 'header, h4, .card__case, .card__receipts')];
  return parts.map((part) => part.textContent).join(' ').toLowerCase();
}
