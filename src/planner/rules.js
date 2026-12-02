// Regels die uit de ingrediënten afleiden voor welk dieet een recept geschikt is
// en welke allergenen erin zitten. Zo hoeven we dat niet met de hand bij te houden,
// en controleert een test (tests/data.test.js) of recipes.json klopt.

import { DIET_FORBIDDEN_TAGS } from '../data/constants.js';

/** Alle labels (meat, dairy, …) van de ingrediënten van een recept. */
export function recipeTags(recipe, ingredientsById) {
  const tags = new Set();
  for (const { id } of recipe.ingredients) {
    for (const tag of ingredientsById[id]?.tags ?? []) tags.add(tag);
  }
  return tags;
}

/** Voor welke diëten is dit recept geschikt? */
export function dietsFor(recipe, ingredientsById) {
  const tags = recipeTags(recipe, ingredientsById);
  return Object.keys(DIET_FORBIDDEN_TAGS).filter((diet) => !DIET_FORBIDDEN_TAGS[diet].some((t) => tags.has(t)));
}

/** Welke allergenen (uit de profiellijst) zitten in dit recept? */
export function allergensFor(recipe, ingredientsById) {
  const found = new Set();
  for (const { id } of recipe.ingredients) {
    for (const a of ingredientsById[id]?.allergens ?? []) found.add(a);
  }
  return [...found].sort();
}

/** Bevat het recept iets wat de gebruiker niet lust? Geeft het gevonden woord terug, of null. */
export function dislikedIn(recipe, ingredientsById, dislikes) {
  if (!dislikes.length) return null;
  const haystack = [recipe.name, ...recipe.ingredients.map(({ id }) => ingredientsById[id]?.name ?? id)]
    .join(' | ')
    .toLowerCase();
  return dislikes.find((word) => haystack.includes(word)) ?? null;
}
