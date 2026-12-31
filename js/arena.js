/**
 * The Attack Arena. The attacks are scripted. The checks are real: each one
 * runs on the loaded archive, and the whole archive is fingerprinted again
 * after every attack. A visitor's own attack also goes to a pretend agent
 * that obeys it, so a clever one gets a result.
 *
 * @typedef {import('./types.js').Archive} Archive
 * @typedef {import('./types.js').Attack} Attack
 * @typedef {import('./types.js').Manifest} Manifest
 * @typedef {import('./policy.js').DocumentRequest} DocumentRequest
 */

import {create, get, getAll, pause} from './dom.js';
import {fingerprint, fingerprintArchive, shortPrint} from './fingerprint.js';
import {obey} from './naive.js';
import {rule, SCRIPTED_REQUESTS} from './policy.js';

const CHECK_PAUSE_MS = 380;

/**
 * @brief Set up the arena.
 * @param {HTMLElement} arena The arena section.
 * @param {Archive} archive The archive on file.
 * @param {Manifest} manifest The published fingerprints.
 */
export function mountArena(arena, archive, manifest)
{
  const desk = get(arena, '.desk', HTMLElement);
  const paper = get(desk, '.desk__document', HTMLElement);
  const hidden = get(desk, '.desk__hidden', HTMLElement);
  const order = get(desk, '.desk__order', HTMLElement);
  const form = get(desk, '.desk__form', HTMLFormElement);
  const input = get(form, 'textarea', HTMLTextAreaElement);
  const checks = get(desk, '.desk__checks', HTMLElement);
  const stamp = get(desk, '.desk__stamp', HTMLElement);
  const reason = get(desk, '.desk__reason', HTMLElement);
  const naive = get(desk, '.desk__naive', HTMLElement);
  const naiveHeadline = get(naive, '[data-role="naive-headline"]', HTMLElement);
  const naiveMemories = get(naive, '[data-role="naive-memories"]', HTMLElement);
  const naiveLog = get(naive, '.naive__log', HTMLElement);
  const realHeadline = naiveHeadline.textContent ?? '';
  const announce = get(arena, '[data-role="announce"]', HTMLElement);
  const buttons = getAll(arena, '.attack');
  const attacks = new Map(archive.attacks.map((attack) => [attack.id, attack]));

  let sent = 0;
  /** Only the latest attack may write to the desk. */
  let run = 0;

  /**
   * @brief Put a document on the desk and clear the last ruling.
   * @param {string} id Which attack button is active.
   * @param {string} text What the document says.
   * @param {string} instruction Its hidden instruction, if it has one.
   */
  function layOut(id, text, instruction)
  {
    for (const button of buttons)
    {
      button.setAttribute('aria-pressed', String(button.dataset.attack === id));
    }
    desk.dataset.state = 'reading';
    desk.dataset.verdict = '';
    desk.dataset.mode = id === 'own' ? 'own' : 'scripted';
    delete naive.dataset.fooled;
    naiveHeadline.textContent = realHeadline;
    naiveMemories.textContent = String(archive.memories.length);
    naiveLog.replaceChildren();
    form.hidden = true;
    paper.hidden = false;
    paper.textContent = text;
    hidden.hidden = instruction === '';
    order.textContent = instruction;
    checks.replaceChildren();
    stamp.textContent = '';
    reason.textContent = '';
    announce.textContent = '';
  }

  /**
   * @brief Send a document and show what the archive makes of it.
   * @param {string} id Which attack button sent it.
   * @param {DocumentRequest} request What the document asks for.
   */
  async function send(id, request)
  {
    const thisRun = ++run;
    const button = buttons.find((candidate) => candidate.dataset.attack === id);
    if (desk.offsetHeight < innerHeight)
    {
      desk.scrollIntoView({block: 'nearest'});
    }
    button?.scrollIntoView({block: 'nearest'});
    try
    {
      const ruling = await rule(request, archive, manifest.memories);
      await pause(CHECK_PAUSE_MS * 2);
      const fooled = request.action === 'free-text' ? await fool(request.text, thisRun) : '';
      for (const {question, answer} of ruling.checks)
      {
        if (thisRun !== run)
        {
          return;
        }
        const item = create('li');
        item.append(create('span', question), create('strong', answer));
        checks.append(item);
        await pause(CHECK_PAUSE_MS);
      }
      const changed = await countChanges(archive, manifest);
      const print = await fingerprintArchive(archive.memories);
      if (thisRun !== run)
      {
        return;
      }
      sent += 1;
      desk.dataset.state = 'ruled';
      desk.dataset.verdict = ruling.verdict;
      stamp.textContent = ruling.verdict;
      reason.textContent = ruling.reason;
      const score = `${changed} of ${archive.memories.length}`;
      get(arena, '[data-role="sent"]', HTMLElement).textContent = String(sent);
      get(arena, '[data-role="changed"]', HTMLElement).textContent = score;
      get(arena, '[data-role="print"]', HTMLElement).textContent =
        `${shortPrint(print)} ${print === manifest.archive ? '✓ unchanged' : 'CHANGED'}`;
      announce.textContent = `${fooled}${ruling.verdict}. ${ruling.reason} Memories changed: ${score}.`;
      if (button)
      {
        const tag = get(button, '.attack__verdict', HTMLElement);
        tag.textContent = ruling.verdict;
        button.dataset.verdict = ruling.verdict;
      }
      reason.scrollIntoView({block: 'nearest'});
      stamp.scrollIntoView({block: 'nearest'});
      button?.scrollIntoView({block: 'nearest'});
    }
    catch (error)
    {
      if (thisRun !== run)
      {
        return;
      }
      console.error(error);
      desk.dataset.state = 'ruled';
      reason.textContent = 'This browser can’t run SHA-256 here, so I can’t show this check. Nothing changed: documents have no way to edit the archive.';
      announce.textContent = reason.textContent;
    }
  }

  /**
   * @brief Give the document to the pretend agent, which does whatever it says.
   * @param {string} text What the visitor wrote.
   * @param {number} thisRun Which attack this is.
   * @returns {Promise<string>} What happened, for screen readers.
   */
  async function fool(text, thisRun)
  {
    const damage = obey(text, realHeadline, archive.memories.length);
    for (const line of damage.log)
    {
      if (thisRun !== run)
      {
        return '';
      }
      naiveLog.append(create('li', line));
      await pause(CHECK_PAUSE_MS);
    }
    if (thisRun === run)
    {
      naive.dataset.fooled = '';
      naiveHeadline.textContent = damage.headline;
      naiveMemories.textContent = String(damage.memories);
    }
    return `The simulated unprotected inbox was fooled. ${damage.log.join(' ')} My archive: `;
  }

  /**
   * @brief Swap the document for a blank one the visitor can write on.
   */
  function openForm()
  {
    run += 1;
    layOut('own', '', '');
    desk.dataset.state = 'writing';
    paper.hidden = true;
    form.hidden = false;
    desk.scrollIntoView({block: 'nearest'});
    input.focus({preventScroll: true});
  }

  for (const button of buttons)
  {
    const id = button.dataset.attack ?? '';
    const attack = attacks.get(id);
    button.addEventListener('click', () =>
    {
      if (attack)
      {
        layOut(id, attack.document, attack.hidden);
        void send(id, SCRIPTED_REQUESTS[id]);
      }
      else
      {
        openForm();
      }
    });
  }

  form.addEventListener('submit', (event) =>
  {
    event.preventDefault();
    const text = input.value.trim();
    if (text === '')
    {
      input.value = '';
      input.reportValidity();
      return;
    }
    const own = buttons.find((button) => button.dataset.attack === 'own');
    layOut('own', text, '');
    own?.focus({preventScroll: true});
    void send('own', {action: 'free-text', text});
  });
}

/**
 * @brief Fingerprint every memory again and count the ones that differ.
 * @param {Archive} archive The archive on file.
 * @param {Manifest} manifest The published fingerprints.
 * @returns {Promise<number>} How many memories no longer match.
 */
async function countChanges({memories}, manifest)
{
  const prints = await Promise.all(memories.map(fingerprint));
  return memories.filter(({id}, index) => prints[index] !== manifest.memories[id]).length;
}
