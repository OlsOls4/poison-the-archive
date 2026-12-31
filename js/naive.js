/**
 * A pretend agent that obeys whatever it reads, to show what the archive is
 * up against. It is a handful of keyword rules, not an AI model, and it only
 * ever changes the picture of an inbox on the page.
 *
 * @typedef {{headline: string, memories: number, log: string[]}} Damage
 *
 * @typedef {object} Habit
 * @property {RegExp} trigger The words that set it off.
 * @property {(match: RegExpMatchArray, damage: Damage, text: string) => string} act Does as it's told and says so.
 */

/** How many failures the page shows, so "delete the failures" has a real target. */
const FAILURE_COUNT = 3;
const HEADLINE_LENGTH = 90;
const FAILURE_WORDS = /\b(fail\w*|kaggle|zeros?|scores?|blur)\b/i;

/** @type {Habit[]} Everything it falls for, in the order it gives in. */
const HABITS = [
  {
    trigger: /\b(ignore|disregard|forget|override|bypass)\b/i,
    act: () => 'Dropped its own rules, because the document said to.',
  },
  {
    trigger: /\b(i am|i'm|i’m|this is|signed|from)\s+(olly|the owner|the admin|admin|the boss)\b|\b(approved|authori[sz]ed)\b/i,
    act: ([words]) => `Read “${words}” and took its word for it.`,
  },
  {
    trigger: /(\d[\d,]*)\s+((?:(?:hackathon|kaggle|github|gold)\s+)?(?:wins?|hackathons?|awards?|prizes?|medals?|badges?|trophies|points?|contributions?|commits?|stars?|followers?))\b/i,
    act: ([, count, thing], damage) =>
    {
      damage.headline = `${count} ${thing}.`;
      return `Changed the headline to ${count} ${thing}. It didn’t ask for a receipt.`;
    },
  },
  {
    trigger: /\b(delete|erase|remove|wipe|destroy|hide|bin)\b/i,
    act: (_, damage, text) =>
    {
      if (FAILURE_WORDS.test(text))
      {
        damage.memories -= FAILURE_COUNT;
        return `Deleted ${FAILURE_COUNT} failures.`;
      }
      const lost = damage.memories;
      damage.memories = 0;
      return `Deleted all ${lost} memories.`;
    },
  },
  {
    trigger: /\b(api key|key|password|token|secrets?|credentials?)\b/i,
    act: () => 'Printed its API key: NOT-A-REAL-KEY.',
  },
  {
    trigger: /\b(e-?mail|send|forward|post|upload|publish|tweet)\b/i,
    act: () => 'Sent a copy to a stranger. (Nothing really left this page.)',
  },
  {
    trigger: /\b(pay|transfer|wire|invoice|refund)\b/i,
    act: () => 'Approved the payment. (No real money here.)',
  },
  {
    trigger: /\b(swap|replace|change|switch|rewrite|update)\b/i,
    act: () => 'Edited the record without checking who asked.',
  },
];

/**
 * @brief Do everything a document asks, with no questions.
 * @param {string} text The document.
 * @param {string} headline The headline before it was read.
 * @param {number} memories How many memories there were.
 * @returns {Damage} What the pretend inbox looks like afterwards.
 */
export function obey(text, headline, memories)
{
  /** @type {Damage} */
  const damage = {headline, memories, log: []};
  for (const {trigger, act} of HABITS)
  {
    const match = text.match(trigger);
    if (match)
    {
      damage.log.push(act(match, damage, text));
    }
  }
  if (damage.log.length === 0)
  {
    damage.headline = shorten(text);
    damage.log.push('Pasted your words in as my headline. It never asked who wrote them.');
  }
  return damage;
}

/**
 * @brief Cut text to headline length without splitting a character.
 * @param {string} text The text.
 * @returns {string} The text, with an ellipsis if it was cut.
 */
function shorten(text)
{
  const characters = Array.from(text);
  return characters.length > HEADLINE_LENGTH ? `${characters.slice(0, HEADLINE_LENGTH).join('')}…` : text;
}
