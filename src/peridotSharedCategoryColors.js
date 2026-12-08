/* Shared, rainbow-ordered category colors used by Timeline II and Charts II.
 * Keep one authoritative palette; changes must be validated in both workspaces. */
export const RAINBOW_CATEGORY_COLORS = [
  '#7C211E','#A63D2B','#C35161','#D17885','#E2A79E','#8F2443','#A34764','#D58BA2',
  '#C45F32','#D47C40','#E5A65E','#B17B2C','#D7A23D','#E1BF66','#8F662D','#B99248',
  '#6C6A2D','#7C8A6B','#345B46','#54885B','#74A36A','#97B877','#2C6654','#77A993',
  '#3C7A7A','#55A1A7','#7BBCC2','#245C69','#2F6C8F','#254C77','#447AB1','#6F9DCE','#2E3D8C',
  '#49346F','#5E3B8C','#7B5A9A','#A084BD',
  '#725A67','#5A3C2E','#897A69','#B59E83','#3B3B3B',
];

// Researcher-defined families; preserve the manual swatch order above.
export const CATEGORY_COLOR_FAMILIES = Object.freeze([
  ['reds-and-oranges', ['#7C211E','#A63D2B','#C45F32','#D47C40']],
  ['pinks', ['#C35161','#D17885','#E2A79E','#8F2443','#A34764','#D58BA2']],
  ['yellows', ['#E5A65E','#B17B2C','#D7A23D','#E1BF66','#8F662D','#B99248']],
  ['greens', ['#6C6A2D','#7C8A6B','#345B46','#54885B','#74A36A','#97B877','#2C6654']],
  ['blue-greens', ['#77A993','#3C7A7A','#55A1A7','#7BBCC2','#245C69']],
  ['blues', ['#2F6C8F','#254C77','#447AB1','#6F9DCE']],
  ['indigo-and-purples', ['#2E3D8C','#49346F','#5E3B8C','#7B5A9A','#A084BD']],
  ['browns-and-grays', ['#725A67','#5A3C2E','#897A69','#B59E83']],
  ['uncategorized', ['#3B3B3B']],
].map(([id, colors]) => Object.freeze({id, colors:Object.freeze(colors)})));

export const RESERVED_UNCATEGORIZED_COLOR = '#3B3B3B';
export const AUTOMATIC_CATEGORY_COLORS = Object.freeze(
  RAINBOW_CATEGORY_COLORS.filter(color => color !== RESERVED_UNCATEGORIZED_COLOR)
);

const familyByColor = new Map(CATEGORY_COLOR_FAMILIES.flatMap(({id, colors}) =>
  colors.map(color => [color, id])
));

export function categoryColorFamily(color) {
  return typeof color === 'string' ? familyByColor.get(color.toUpperCase()) ?? null : null;
}
