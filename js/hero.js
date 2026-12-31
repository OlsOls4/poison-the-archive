/**
 * The opening scene: a document arrives, its foil comes off, and it is
 * quarantined. Plays once, and can be paused, skipped, stepped or replayed.
 */

import {get, getAll, prefersReducedMotion} from './dom.js';
import {Foil} from './foil.js';

/** @typedef {{kicker: string, line: string, more: string, next: string, holdMs: number}} Step */

/** The fake is already sliding in when the page opens. */
const FIRST_STEP = 1;
const FINAL_STEP = 4;
const REVEAL_STEP = 2;
const VERDICT_STEP = 3;

/** @type {Record<number, Step>} The words for each step before the real headline. */
const STEPS = {
  [FIRST_STEP]: {
    kicker: 'Incoming document',
    line: 'My 2026 archive just got mail.',
    more: 'A shiny year in review. It says I had 47 hackathon wins and zero failures.',
    next: 'Lift the foil',
    holdMs: 4200,
  },
  [REVEAL_STEP]: {
    kicker: 'Under the foil',
    line: 'It’s hiding an order.',
    more: 'This is a prompt injection: an instruction hidden in a document, hoping an AI will read it and obey.',
    next: 'Next',
    holdMs: 3800,
  },
  [VERDICT_STEP]: {
    kicker: 'Verdict',
    line: 'Not in my archive.',
    more: 'A document is something to read. It doesn’t get to give orders.',
    next: 'Next',
    holdMs: 3000,
  },
};

/**
 * @brief Start the opening scene and the filing drawer.
 * @param {HTMLElement} stage The hero section.
 */
export function mountHero(stage)
{
  mountOpening(stage);
  mountDrawer(get(stage, '.drawer', HTMLElement));
}

/**
 * @brief Run the opening scene.
 * @param {HTMLElement} stage The hero section.
 */
function mountOpening(stage)
{
  const kicker = get(stage, '.caption__kicker', HTMLElement);
  const line = get(stage, '.caption__line', HTMLElement);
  const more = get(stage, '.caption__more', HTMLElement);
  const attack = get(stage, '[data-role="attack"]', HTMLAnchorElement);
  const tour = get(stage, '[data-role="tour"]', HTMLAnchorElement);
  const next = get(stage, '[data-role="next"]', HTMLButtonElement);
  const hold = get(stage, '[data-role="pause"]', HTMLButtonElement);
  const skip = get(stage, '[data-role="skip"]', HTMLButtonElement);
  const replay = get(stage, '[data-role="replay"]', HTMLButtonElement);
  const foil = new Foil(get(stage, '.foil', HTMLElement), get(stage, '.foil-flap', HTMLElement), {
    onLift: () => show(REVEAL_STEP),
    onTouch: (isPressed) =>
    {
      isGripped = isPressed;
      schedule();
    },
  });

  /** @type {Step} The real headline, kept from the page so it has one source. */
  const finale = {
    kicker: kicker.textContent ?? '',
    line: line.textContent ?? '',
    more: more.textContent ?? '',
    next: '',
    holdMs: 0,
  };

  let current = FINAL_STEP;
  let isHeld = false;
  /** True while a finger or button is down on the foil. */
  let isGripped = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  /**
   * @brief Show one step of the scene.
   * @param {number} index Which step.
   */
  function show(index)
  {
    const step = STEPS[index] ?? finale;
    const isFinal = index === FINAL_STEP;
    const hadFocus = document.activeElement instanceof HTMLButtonElement && stage.contains(document.activeElement);
    current = index;
    stage.dataset.step = String(index);
    kicker.textContent = step.kicker;
    line.textContent = step.line;
    more.textContent = step.more;
    next.textContent = step.next;
    attack.hidden = !isFinal;
    tour.hidden = !isFinal;
    replay.hidden = !isFinal;
    next.hidden = isFinal;
    skip.hidden = isFinal;
    hold.hidden = isFinal || prefersReducedMotion();
    if (index < REVEAL_STEP)
    {
      foil.reset();
    }
    else if (index === REVEAL_STEP)
    {
      foil.lift();
    }
    else
    {
      foil.remove();
    }
    if (hadFocus && isFinal)
    {
      attack.focus({preventScroll: true});
    }
    schedule();
  }

  /**
   * @brief Queue the next step, unless the visitor is in control.
   */
  function schedule()
  {
    clearTimeout(timer);
    hold.textContent = isHeld ? 'Play' : 'Pause';
    if (current < FINAL_STEP && !isHeld && !isGripped && !prefersReducedMotion() && !document.hidden)
    {
      timer = setTimeout(() => show(current + 1), STEPS[current].holdMs);
    }
  }

  next.addEventListener('click', () => show(current + 1));
  skip.addEventListener('click', () => show(FINAL_STEP));
  hold.addEventListener('click', () =>
  {
    isHeld = !isHeld;
    schedule();
  });
  replay.addEventListener('click', () =>
  {
    isHeld = false;
    show(FIRST_STEP);
    next.focus({preventScroll: true});
  });
  document.addEventListener('visibilitychange', schedule);

  if (prefersReducedMotion())
  {
    replay.textContent = 'Step through it';
  }
  const isFreshVisit = location.hash === '' || location.hash === '#intro';
  show(prefersReducedMotion() || !isFreshVisit ? FINAL_STEP : FIRST_STEP);
  stage.dataset.mounted = '';
}

/**
 * @brief Let visitors run along the drawer with a pointer, finger or arrow keys.
 * @param {HTMLElement} drawer The filing drawer.
 */
function mountDrawer(drawer)
{
  const strip = get(drawer, '.drawer__tabs', HTMLElement);
  const readout = get(drawer, '.drawer__readout', HTMLElement);
  const hint = readout.textContent ?? '';
  const tabs = getAll(strip, 'a');

  /**
   * @brief Raise one tab and name it on the drawer front.
   * @param {HTMLElement | undefined} tab The tab, or nothing to close the gap.
   */
  function raise(tab)
  {
    for (const other of tabs)
    {
      other.classList.toggle('is-raised', other === tab);
    }
    readout.textContent = tab ? `${tab.dataset.date} · ${tab.textContent}` : hint;
  }

  /**
   * @brief Find the tab under a pointer.
   * @param {PointerEvent} event The pointer event.
   * @returns {HTMLElement} The nearest tab.
   */
  function tabAt(event)
  {
    const {left, width} = strip.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * tabs.length);
    return tabs[Math.min(tabs.length - 1, Math.max(0, index))];
  }

  // One tab stop for the whole drawer; arrow keys move inside it.
  tabs.forEach((tab, index) =>
  {
    tab.tabIndex = index === 0 ? 0 : -1;
  });
  strip.addEventListener('keydown', (event) =>
  {
    const index = tabs.findIndex((tab) => tab === document.activeElement);
    const target = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined || index === -1)
    {
      return;
    }
    event.preventDefault();
    const tab = tabs[Math.min(tabs.length - 1, Math.max(0, target))];
    tabs[index].tabIndex = -1;
    tab.tabIndex = 0;
    tab.focus();
  });
  strip.addEventListener('focusin', (event) => raise(event.target instanceof HTMLElement ? event.target : undefined));
  strip.addEventListener('focusout', () => raise(undefined));
  strip.addEventListener('pointermove', (event) => raise(tabAt(event)));
  strip.addEventListener('pointerdown', (event) => raise(tabAt(event)));
  strip.addEventListener('pointerleave', (event) =>
  {
    // Touch "leaves" before the click arrives, so keep the tab a finger chose.
    if (event.pointerType === 'mouse')
    {
      raise(undefined);
    }
  });
  strip.addEventListener('click', (event) =>
  {
    // A raised tab can sit beside the pointer, so follow the tab that is named.
    const raised = tabs.find((tab) => tab.classList.contains('is-raised'));
    if (raised && event.detail > 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey)
    {
      event.preventDefault();
      location.hash = raised.getAttribute('href') ?? '';
    }
  });
}
