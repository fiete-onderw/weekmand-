// Regels die uit de ingrediënten afleiden voor welk dieet een recept geschikt is,
// welke allergenen erin zitten en of er iets in zit wat de gebruiker niet lust.
// Een test (tests/data.test.js) controleert hiermee of recipes.json klopt.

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

// ---------------------------------------------------------------------------
// "Dit lust ik niet"
// ---------------------------------------------------------------------------

/** Woorden die voor een hele groep staan: "vis" betekent ook zalm en tonijn. */
const CATEGORY_TAGS = {
  vis: 'fish',
  vissen: 'fish',
  vlees: 'meat',
  varken: 'pork',
  varkensvlees: 'pork',
  zuivel: 'dairy',
  schaaldieren: 'shellfish',
  schelpdieren: 'shellfish',
  alcohol: 'alcohol',
  ei: 'egg',
  eieren: 'egg',
};

const normalize = (text) =>
  String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/**
 * Komt een "niet lusten"-woord voor in een tekst?
 * - Hele woorden en meervouden: "ui" → "ui", "uien" (maar niet "kruiden" of "fruit").
 * - Begin van een samengesteld woord: "kip" → "kipfilet".
 * - Lange woorden (5+ letters) ook midden in een woord: "champignon" → "kastanjechampignons".
 */
export function termInText(term, text) {
  const t = normalize(term).trim();
  if (!t) return false;
  const words = normalize(text).split(/[^a-z]+/).filter(Boolean);
  if (t.includes(' ')) return ` ${words.join(' ')} `.includes(` ${t.split(/[^a-z]+/).filter(Boolean).join(' ')} `);
  const stem = t.length > 4 && t.endsWith('en') ? t.slice(0, -2) : t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t;
  return words.some(
    (w) => w.startsWith(t) || w.startsWith(stem) || (t.length >= 5 && w.includes(t)) || (stem.length >= 5 && w.includes(stem)),
  );
}

/** Lust de gebruiker dit ingrediënt niet? */
export function ingredientDisliked(ingredient, dislikes) {
  return dislikes.some((word) => {
    const tag = CATEGORY_TAGS[normalize(word).trim()];
    return (tag && ingredient.tags?.includes(tag)) || termInText(word, ingredient.name);
  });
}

/** Bevat het recept iets wat de gebruiker niet lust? Geeft het gevonden woord terug, of null. */
export function dislikedIn(recipe, ingredientsById, dislikes) {
  if (!dislikes?.length) return null;
  for (const word of dislikes) {
    if (termInText(word, recipe.name)) return word;
    for (const { id } of recipe.ingredients) {
      const ing = ingredientsById[id];
      if (ing && ingredientDisliked(ing, [word])) return word;
    }
  }
  return null;
}
