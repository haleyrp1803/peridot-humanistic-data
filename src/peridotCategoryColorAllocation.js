/* Shared automatic category allocation. Owners persist the ordered history per
 * dataset/visualization context; do not call with a fresh history on each render.
 * Manual overrides are resolved separately and never rewrite automatic history. */
import {AUTOMATIC_CATEGORY_COLORS, categoryColorFamily} from './peridotSharedCategoryColors.js';

/** Extend an ordered, JSON-serializable array of {identity, color} assignments.
 * Existing identities in the supplied history retain their colors.
 * Without removals each palette-sized block uses every eligible color exactly once.
 * After an owner releases identities, prefer the least-used colors among survivors.
 * reservedColors: optional manual colors to avoid while alternatives remain.
 * random: injectable uniform random source in [0, 1), for reproducible tests.
 * Returns the original history when no identities are added; never mutates input.
 */
export function allocateCategoryColors(history = [], identities = [], {
  reservedColors = [], random = Math.random,
} = {}) {
  const palette = AUTOMATIC_CATEGORY_COLORS;
  const seen = new Set(history.map(entry => entry.identity));
  const reserved = new Set(Array.from(reservedColors, color => String(color).toUpperCase()));
  const usage = new Map(palette.map(color => [color, 0]));
  for (const {color} of history) usage.set(color, (usage.get(color) || 0) + 1);
  let lastFamily = categoryColorFamily(history.at(-1)?.color);
  let result = history;

  for (const identity of identities) {
    if (typeof identity !== 'string' || !identity.length || seen.has(identity)) continue;
    const minimum = Math.min(...palette.map(color => usage.get(color)));
    const remaining = palette.filter(color => usage.get(color) === minimum);
    // Prefer another family whenever possible, including at cycle boundaries.
    const otherFamily = remaining.filter(color => categoryColorFamily(color) !== lastFamily);
    const candidates = otherFamily.length ? otherFamily : remaining;
    // Overrides are a soft reservation, not a reason to break a cycle.
    const unreserved = candidates.filter(color => !reserved.has(color));
    const eligible = unreserved.length ? unreserved : candidates;
    const draw = random();
    if (!Number.isFinite(draw) || draw < 0 || draw >= 1) {
      throw new RangeError('Category color random source must return a number in [0, 1).');
    }
    const color = eligible[Math.floor(draw * eligible.length)];
    if (result === history) result = history.slice();
    result.push({identity, color});
    seen.add(identity);
    usage.set(color, usage.get(color) + 1);
    lastFamily = categoryColorFamily(color);
  }
  return result;
}

/** Safe identity lookup, including arbitrary source labels such as __proto__. */
export function categoryColorAssignments(history = []) {
  return new Map(history.map(({identity, color}) => [identity, color]));
}
