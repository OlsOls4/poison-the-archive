/**
 * Tiny HTML templating. Every interpolated value is escaped unless it is
 * already Markup, so archive text can never become tags.
 */

/** Text that is safe to place in a page unescaped. */
export class Markup
{
  /**
   * @brief Wrap a finished piece of HTML.
   * @param {string} text HTML that needs no more escaping.
   */
  constructor(text)
  {
    this.text = text;
  }

  /**
   * @brief Give the HTML text.
   * @returns {string} The HTML.
   */
  toString()
  {
    return this.text;
  }
}

/** @typedef {string | number | Markup | Markup[] | undefined | false} Value */

/**
 * @brief Build HTML, escaping every interpolated value.
 * @param {TemplateStringsArray} parts The literal HTML.
 * @param {...Value} values The values between the literals.
 * @returns {Markup} The finished HTML.
 */
export function html(parts, ...values)
{
  return new Markup(parts.reduce((out, part, index) => out + render(values[index - 1]) + part));
}

/**
 * @brief Turn one value into safe HTML.
 * @param {Value} value The value to render.
 * @returns {string} Escaped text or trusted markup.
 */
function render(value)
{
  if (value === undefined || value === false)
  {
    return '';
  }
  if (Array.isArray(value))
  {
    return value.join('\n');
  }
  if (value instanceof Markup)
  {
    return value.text;
  }
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
