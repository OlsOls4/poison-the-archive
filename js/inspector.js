/**
 * The receipt check. Prints a memory's receipt, then lets the visitor tamper
 * with a temporary copy and watch the fingerprint stop matching.
 *
 * @typedef {import('./types.js').Memory} Memory
 */

import {create, get} from './dom.js';
import {fingerprint, shortPrint} from './fingerprint.js';
import {thawCard} from './memories.js';

const SWAPPED_RECEIPT = 'https://example.invalid/changed-receipt';
const TAMPERED_ENDING = ' Also, 47 wins.';
const PRINT_ROWS = 4;

/**
 * @brief Set up the receipt check dialog and every "Check receipt" button.
 * @param {HTMLElement} page The part of the page that holds the buttons.
 * @param {Memory[]} memories Every memory on file.
 */
export function mountInspector(page, memories)
{
  const dialog = get(document, '#inspector', HTMLDialogElement);
  const title = get(dialog, '#inspector-title', HTMLElement);
  const verdict = get(dialog, '.inspector__verdict', HTMLElement);
  const tamper = get(dialog, '[data-role="tamper"]', HTMLInputElement);
  const original = get(dialog, '[data-paper="original"]', HTMLElement);
  const copy = get(dialog, '[data-paper="copy"]', HTMLElement);
  const claim = get(copy, 'textarea', HTMLTextAreaElement);
  const swap = get(copy, '[data-role="swap"]', HTMLInputElement);
  const byId = new Map(memories.map((memory) => [memory.id, memory]));

  /** @type {Memory | undefined} */
  let current;
  /** Typing can outrun hashing, so only the latest check may write. */
  let run = 0;

  /**
   * @brief Build the temporary copy from the form.
   * @param {Memory} memory The memory on file.
   * @returns {{claim: string, receipts: string[]}} The copy. The original is never touched.
   */
  function readCopy(memory)
  {
    return {
      claim: claim.value,
      receipts: swap.checked ? [SWAPPED_RECEIPT, ...memory.receipts.slice(1)] : [...memory.receipts],
    };
  }

  /**
   * @brief Fingerprint what is on the desk and show the verdict.
   */
  async function check()
  {
    if (!current)
    {
      return;
    }
    const thisRun = ++run;
    const memory = current;
    const published = document.getElementById(memory.id)?.dataset.print ?? '';
    const candidate = tamper.checked ? readCopy(memory) : memory;
    try
    {
      const [filed, tested] = await Promise.all([fingerprint(memory), fingerprint(candidate)]);
      if (thisRun !== run)
      {
        return;
      }
      showPrint(original, filed, filed);
      if (tamper.checked)
      {
        showReceipts(copy, candidate.receipts);
        showPrint(copy, tested, filed);
      }
      const isMatch = tested === published;
      dialog.dataset.verdict = isMatch ? 'match' : 'frozen';
      setVerdict(
        isMatch ? 'VERIFIED' : 'FROZEN: receipt mismatch',
        isMatch
          ? tamper.checked ? 'The copy is identical to the original again.' : 'Thawed. It matches the fingerprint published with this page.'
          : 'The copy no longer matches. The original is untouched.',
      );
    }
    catch
    {
      dialog.dataset.verdict = 'unknown';
      setVerdict('Can’t check here', 'This browser can’t run SHA-256 on this page. The receipts below still open the sources.');
    }
  }

  /**
   * @brief Update the verdict only when it changes, so typing isn't announced on every key.
   * @param {string} heading The verdict.
   * @param {string} detail What it means.
   */
  function setVerdict(heading, detail)
  {
    const strong = get(verdict, 'strong', HTMLElement);
    const span = get(verdict, 'span', HTMLElement);
    if (strong.textContent !== heading || span.textContent !== detail)
    {
      strong.textContent = heading;
      span.textContent = detail;
    }
  }

  /**
   * @brief Show or put away the temporary copy.
   */
  function toggleCopy()
  {
    copy.hidden = !tamper.checked;
    swap.checked = false;
    claim.value = `${current?.claim ?? ''}${tamper.checked ? TAMPERED_ENDING : ''}`;
    void check();
    if (tamper.checked)
    {
      copy.scrollIntoView({block: 'nearest'});
    }
  }

  /**
   * @brief Open the receipt check for one memory.
   * @param {Memory} memory The memory to check.
   */
  function open(memory)
  {
    current = memory;
    tamper.checked = false;
    title.textContent = memory.title;
    get(original, '.paper__claim', HTMLElement).textContent = memory.claim;
    get(original, '.paper__print', HTMLElement).replaceChildren();
    get(original, '.paper__bars', HTMLElement).replaceChildren();
    showReceipts(original, memory.receipts);
    setVerdict('Checking…', '');
    dialog.dataset.verdict = '';
    toggleCopy();
    dialog.showModal();
    dialog.scrollTop = 0;
    thawCard(memory).catch(() => undefined);
  }

  page.addEventListener('click', (event) =>
  {
    const button = event.target instanceof Element ? event.target.closest('[data-role="thaw"]') : null;
    const memory = byId.get(button instanceof HTMLElement ? button.dataset.memory ?? '' : '');
    if (memory)
    {
      open(memory);
    }
  });
  tamper.addEventListener('change', toggleCopy);
  swap.addEventListener('change', () => void check());
  claim.addEventListener('input', () => void check());
  get(copy, '[data-role="restore"]', HTMLButtonElement).addEventListener('click', () =>
  {
    swap.checked = false;
    claim.value = current?.claim ?? '';
    void check();
  });
  get(dialog, '[data-role="close"]', HTMLButtonElement).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) =>
  {
    if (event.target === dialog)
    {
      dialog.close();
    }
  });
}

/**
 * @brief List a paper's receipts. Swapped receipts go nowhere, so they are not links.
 * @param {HTMLElement} paper The paper to write on.
 * @param {string[]} receipts The receipt URLs.
 */
function showReceipts(paper, receipts)
{
  get(paper, '.paper__receipts', HTMLElement).replaceChildren(...receipts.map((url) =>
  {
    const item = create('li');
    const text = url.replace('https://', '');
    if (url === SWAPPED_RECEIPT)
    {
      item.append(create('mark', text));
    }
    else
    {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = text;
      item.append(link);
    }
    return item;
  }));
}

/**
 * @brief Print a fingerprint and its barcode, marking the groups that differ.
 * @param {HTMLElement} paper The paper to write on.
 * @param {string} print The fingerprint to show.
 * @param {string} filed The fingerprint on file.
 */
function showPrint(paper, print, filed)
{
  const filedGroups = shortPrint(filed, 16).split(' ');
  const groups = shortPrint(print, 16).split(' ').map((group, index) =>
    create(group === filedGroups[index] ? 'span' : 'mark', group));
  const rows = Array.from({length: PRINT_ROWS}, (_, row) =>
  {
    const line = create('span', '', 'paper__row');
    line.append(...groups.slice(row * 4, row * 4 + 4).flatMap((group) => [group, ' ']));
    return line;
  });
  get(paper, '.paper__print', HTMLElement).replaceChildren(...rows);
  get(paper, '.paper__bars', HTMLElement).replaceChildren(...Array.from(print, (character) =>
  {
    const bar = create('i');
    bar.style.flexGrow = String(1 + Number.parseInt(character, 16));
    return bar;
  }));
}
