/** Small, typed helpers for finding elements and waiting. */

const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * @brief Find an element that must exist.
 * @template {Element} T
 * @param {ParentNode} root Where to look.
 * @param {string} selector What to look for.
 * @param {new () => T} type The class the element must have.
 * @returns {T} The element.
 */
export function get(root, selector, type)
{
  const element = root.querySelector(selector);
  if (!(element instanceof type))
  {
    throw new Error(`Missing element: ${selector}`);
  }
  return element;
}

/**
 * @brief Find every matching HTML element.
 * @param {ParentNode} root Where to look.
 * @param {string} selector What to look for.
 * @returns {HTMLElement[]} The elements, in page order.
 */
export function getAll(root, selector)
{
  return Array.from(root.querySelectorAll(selector)).filter((element) => element instanceof HTMLElement);
}

/**
 * @brief Create an element with text. Text is never parsed as HTML.
 * @param {string} tag The tag name.
 * @param {string} [text] The text inside it.
 * @param {string} [className] Its class.
 * @returns {HTMLElement} The new element.
 */
export function create(tag, text = '', className = '')
{
  const element = document.createElement(tag);
  element.textContent = text;
  if (className)
  {
    element.className = className;
  }
  return element;
}

/**
 * @brief Say whether the visitor asked for less motion.
 * @returns {boolean} True when motion should be skipped.
 */
export function prefersReducedMotion()
{
  return REDUCED_MOTION.matches;
}

/**
 * @brief Wait for a pause in an animation. Does not wait when motion is reduced.
 * @param {number} ms How long to wait.
 * @returns {Promise<void>} Resolves after the pause.
 */
export function pause(ms)
{
  return new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : ms));
}
