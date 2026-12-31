/**
 * A sheet of foil that peels away from its bottom-right corner. The fold is
 * real geometry: the sheet is cut along a line, and the part past the line is
 * mirrored back over it.
 *
 * @typedef {[number, number]} Point
 *
 * @typedef {object} FoilEvents
 * @property {() => void} onLift Called when the visitor pulls the foil off.
 * @property {(isPressed: boolean) => void} onTouch Called while a pointer is moving or pressed on the foil.
 */

import {prefersReducedMotion} from './dom.js';

/** Unit vector pointing from the flat foil towards the lifted corner. */
const NORMAL_X = 0.6;
const NORMAL_Y = 0.8;
/** How far a drag must go, as a share of the sheet, before the foil comes off. */
const RELEASE_AT = 0.16;
const PEEL_MS = 1100;
const RESTING_PEEL = 0.09;
/** A swipe within about 20 degrees of vertical scrolls the page. Anything else peels. */
const SCROLL_SLOPE = 0.36;

export class Foil
{
  /** @type {number} */
  #peel = 0;
  /** @type {number} */
  #frame = 0;
  /** @type {HTMLElement} */
  #sheet;
  /** @type {HTMLElement} */
  #flap;
  /** @type {HTMLElement} */
  #skin;

  /**
   * @brief Set up the foil.
   * @param {HTMLElement} sheet The flat foil.
   * @param {HTMLElement} flap The layer that shows the folded part.
   * @param {FoilEvents} events What to tell the scene.
   */
  constructor(sheet, flap, events)
  {
    this.#sheet = sheet;
    this.#flap = flap;
    this.#skin = /** @type {HTMLElement} */ (flap.firstElementChild);
    this.#listen(events);
    this.#sortSwipes();
    new ResizeObserver(() => this.#draw()).observe(sheet);
  }

  /**
   * @brief Lay the foil flat, with one corner slightly raised.
   */
  reset()
  {
    cancelAnimationFrame(this.#frame);
    this.#set(RESTING_PEEL);
  }

  /**
   * @brief Hold the foil part of the way off.
   * @param {number} peel From 0 (flat) to 1 (gone).
   */
  hold(peel)
  {
    cancelAnimationFrame(this.#frame);
    this.#set(peel);
  }

  /**
   * @brief Take the foil off at once.
   */
  remove()
  {
    cancelAnimationFrame(this.#frame);
    this.#set(1);
  }

  /**
   * @brief Peel the foil off from wherever it is now.
   */
  lift()
  {
    if (prefersReducedMotion())
    {
      this.remove();
      return;
    }
    this.#animateTo(1, PEEL_MS * (1 - this.#peel));
  }

  /**
   * @brief Let the visitor drag or tap the foil.
   * @param {FoilEvents} events What to tell the scene.
   */
  #listen({onLift, onTouch})
  {
    /** @type {{x: number, y: number, moved: boolean} | undefined} */
    let grip;

    this.#sheet.addEventListener('pointerdown', (event) =>
    {
      if (event.button !== 0 || this.#peel >= 1)
      {
        return;
      }
      cancelAnimationFrame(this.#frame);
      grip = {x: event.clientX, y: event.clientY, moved: false};
      this.#sheet.setPointerCapture(event.pointerId);
      onTouch(true);
    });
    this.#sheet.addEventListener('pointermove', (event) =>
    {
      if (!grip)
      {
        // Reading or reaching for the foil restarts the wait. A resting mouse doesn't stall it.
        onTouch(false);
        return;
      }
      const distance = Math.hypot(event.clientX - grip.x, event.clientY - grip.y);
      grip.moved ||= distance > 6;
      this.#set(Math.min(0.75, RESTING_PEEL + distance / (this.#reach() * 1.6)));
    });
    this.#sheet.addEventListener('pointerup', () =>
    {
      if (!grip)
      {
        return;
      }
      const isLifted = !grip.moved || this.#peel > RESTING_PEEL + RELEASE_AT;
      grip = undefined;
      onTouch(false);
      if (isLifted)
      {
        onLift();
      }
      else
      {
        this.#animateTo(RESTING_PEEL, 200);
      }
    });
    this.#sheet.addEventListener('pointercancel', () =>
    {
      if (grip)
      {
        grip = undefined;
        onTouch(false);
        this.#animateTo(RESTING_PEEL, 200);
      }
    });
  }

  /**
   * @brief Decide whether a finger is peeling the foil or scrolling past it.
   *
   * Browsers make this choice on the first touchmove, and `touch-action` alone
   * would give them every steep diagonal.
   */
  #sortSwipes()
  {
    /** @type {{x: number, y: number, isPeel: boolean | undefined} | undefined} */
    let swipe;
    this.#sheet.addEventListener('touchstart', ({touches}) =>
    {
      swipe = touches.length === 1 ? {x: touches[0].clientX, y: touches[0].clientY, isPeel: undefined} : undefined;
    }, {passive: true});
    this.#sheet.addEventListener('touchmove', (event) =>
    {
      if (!swipe)
      {
        return;
      }
      const across = Math.abs(event.touches[0].clientX - swipe.x);
      const down = Math.abs(event.touches[0].clientY - swipe.y);
      swipe.isPeel ??= across > down * SCROLL_SLOPE;
      if (swipe.isPeel && event.cancelable)
      {
        event.preventDefault();
      }
    }, {passive: false});
  }

  /**
   * @brief Animate the fold line.
   * @param {number} target Where to stop, from 0 (flat) to 1 (gone).
   * @param {number} duration How long to take in milliseconds.
   */
  #animateTo(target, duration)
  {
    cancelAnimationFrame(this.#frame);
    const from = this.#peel;
    const start = performance.now();
    /**
     * @brief Draw one frame.
     * @param {number} now The frame time.
     */
    const step = (now) =>
    {
      const time = Math.min(1, Math.max(0, (now - start) / Math.max(1, duration)));
      const eased = time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2;
      this.#set(from + (target - from) * eased);
      if (time < 1)
      {
        this.#frame = requestAnimationFrame(step);
      }
    };
    this.#frame = requestAnimationFrame(step);
  }

  /**
   * @brief Move the fold line and redraw.
   * @param {number} peel From 0 (flat) to 1 (gone).
   */
  #set(peel)
  {
    this.#peel = peel;
    this.#draw();
  }

  /**
   * @brief Measure the sheet along the peel direction.
   * @returns {number} The distance in pixels.
   */
  #reach()
  {
    return this.#sheet.offsetWidth * NORMAL_X + this.#sheet.offsetHeight * NORMAL_Y;
  }

  /**
   * @brief Cut the flat foil and mirror the lifted part.
   */
  #draw()
  {
    const width = this.#sheet.offsetWidth;
    const height = this.#sheet.offsetHeight;
    const fold = this.#reach() * (1 - this.#peel);
    /** @type {Point[]} */
    const corners = [[0, 0], [width, 0], [width, height], [0, height]];
    const lifted = cut(corners, fold, 1).map((point) => mirror(point, fold));
    this.#sheet.style.clipPath = toPolygon(cut(corners, fold, -1), 0, 0);
    this.#skin.style.clipPath = toPolygon(lifted, width, height);
    this.#flap.style.setProperty('--fold', `${fold + this.#reach()}px`);
    this.#flap.style.opacity = String(Math.min(1, (1 - this.#peel) * 4));
  }
}

/**
 * @brief Keep the part of a shape on one side of the fold.
 * @param {Point[]} shape The corners, in order.
 * @param {number} fold Where the fold is along the peel direction.
 * @param {1 | -1} side 1 keeps the lifted side, -1 keeps the flat side.
 * @returns {Point[]} The remaining corners.
 */
function cut(shape, fold, side)
{
  /** @type {Point[]} */
  const kept = [];
  shape.forEach((point, index) =>
  {
    const next = shape[(index + 1) % shape.length];
    const here = (along(point) - fold) * side;
    const there = (along(next) - fold) * side;
    if (here >= 0)
    {
      kept.push(point);
    }
    if (here * there < 0)
    {
      const share = here / (here - there);
      kept.push([point[0] + (next[0] - point[0]) * share, point[1] + (next[1] - point[1]) * share]);
    }
  });
  return kept;
}

/**
 * @brief Measure how far a point is along the peel direction.
 * @param {Point} point The point.
 * @returns {number} The distance in pixels.
 */
function along([x, y])
{
  return x * NORMAL_X + y * NORMAL_Y;
}

/**
 * @brief Mirror a point across the fold.
 * @param {Point} point The point.
 * @param {number} fold Where the fold is.
 * @returns {Point} The mirrored point.
 */
function mirror(point, fold)
{
  const past = 2 * (along(point) - fold);
  return [point[0] - past * NORMAL_X, point[1] - past * NORMAL_Y];
}

/**
 * @brief Write a shape as a CSS polygon.
 * @param {Point[]} shape The corners.
 * @param {number} offsetX How far to shift right.
 * @param {number} offsetY How far to shift down.
 * @returns {string} A CSS clip-path value.
 */
function toPolygon(shape, offsetX, offsetY)
{
  if (shape.length < 3)
  {
    return 'polygon(0 0, 0 0, 0 0)';
  }
  return `polygon(${shape.map(([x, y]) => `${(x + offsetX).toFixed(1)}px ${(y + offsetY).toFixed(1)}px`).join(', ')})`;
}
