// Boodschappenlijst samenstellen:
// 1. computeNeeds: hoeveelheden uit het menu (+ ontbijt/lunch) optellen per ingrediënt.
// 2. buildList: per ingrediënt het beste product kiezen, groeperen per winkel en afdeling,
//    en totalen berekenen.

import { DEPARTMENTS, DIET_FORBIDDEN_TAGS } from '../data/constants.js';
import { portionsFor, DAY_NAMES } from '../planner/planner.js';
import { PLANNER_CONFIG } from '../planner/config.js';
import { ingredientDisliked } from '../planner/rules.js';
import { priceStatus } from './pricing.js';

/** Mag dit ingrediënt volgens het profiel (dieet, allergieën, niet-lusten)? */
export function ingredientAllowed(ing, profile) {
  if (DIET_FORBIDDEN_TAGS[profile.diet].some((t) => ing.tags.includes(t))) return false;
  if (ing.allergens.some((a) => profile.allergens.includes(a))) return false;
  return !ingredientDisliked(ing, profile.dislikes);
}

/**
 * Telt alle benodigde hoeveelheden op.
 * @returns {Array<{ingId:string, amount:number, uses:string[]}>}
 */
export function computeNeeds({ days, recipesById, ingredientsById, profile, basics = [], config = PLANNER_CONFIG }) {
  const portions = portionsFor(profile, config);
  const needs = new Map();
  const add = (ingId, amount, use) => {
    const entry = needs.get(ingId) ?? { ingId, amount: 0, uses: [] };
    entry.amount += amount;
    if (!entry.uses.includes(use)) entry.uses.push(use);
    needs.set(ingId, entry);
  };

  days.forEach((day, d) => {
    const recipe = recipesById[day.recipeId];
    if (day.skipped || !recipe) return;
    const scale = portions / recipe.servings;
    for (const { id, amount } of recipe.ingredients) add(id, amount * scale, `${DAY_NAMES[d]}: ${recipe.name}`);
  });

  if (profile.includeBreakfastLunch) {
    for (const basic of basics) {
      const main = ingredientsById[basic.ingredient];
      const alt = basic.alt ? ingredientsById[basic.alt] : null;
      const pick = main && ingredientAllowed(main, profile) ? main : alt && ingredientAllowed(alt, profile) ? alt : null;
      if (pick) add(pick.id, basic.perAdultPerWeek * portions, 'Ontbijt & lunch');
    }
  }
  return [...needs.values()];
}

/**
 * Stelt de lijst samen.
 * @param {object} input
 * @param {Array} input.needs        uit computeNeeds()
 * @param {object} input.ingredientsById
 * @param {object} input.priceIndex  uit createPriceIndex()
 * @param {Set<string>} [input.pantryHave]  voorraadkast-ingrediënten die de gebruiker al heeft
 */
export function buildList({ needs, ingredientsById, priceIndex, pantryHave = new Set() }) {
  const stores = new Map();
  const unmatched = [];
  const pantry = [];
  let total = 0;
  let estimatedTotal = 0;
  let uncertainCount = 0;

  for (const need of needs) {
    const ing = ingredientsById[need.ingId];
    if (!ing) continue;
    if (ing.pantry) {
      pantry.push({ ingId: ing.id, name: ing.name, have: pantryHave.has(ing.id) });
      if (pantryHave.has(ing.id)) continue;
    }

    const option = priceIndex.best(ing.id, need.amount);
    const item = {
      key: ing.id,
      ingId: ing.id,
      name: ing.name,
      unit: ing.unit,
      department: ing.department,
      need: need.amount,
      uses: need.uses,
      option,
      uncertain: !option || option.estimated || !option.confident,
      priceStatus: priceStatus(option),
    };
    if (option) total += option.cost;
    if (item.uncertain) uncertainCount++;

    if (!option || !option.chainId) {
      if (option?.estimated) estimatedTotal += option.cost;
      unmatched.push(item);
      continue;
    }
    const store = stores.get(option.chainId) ?? { chainId: option.chainId, chainName: option.chainName, total: 0, items: [] };
    store.items.push(item);
    store.total += option.cost;
    stores.set(option.chainId, store);
  }

  const order = DEPARTMENTS.map((d) => d.id);
  const groupByDepartment = (items) =>
    DEPARTMENTS.map((dep) => ({
      ...dep,
      items: items.filter((i) => i.department === dep.id).sort((a, b) => a.name.localeCompare(b.name, 'nl')),
    })).filter((g) => g.items.length);

  return {
    stores: [...stores.values()]
      .map((s) => ({ ...s, departments: groupByDepartment(s.items) }))
      .sort((a, b) => b.total - a.total),
    unmatched: unmatched.sort((a, b) => order.indexOf(a.department) - order.indexOf(b.department)),
    pantry: pantry.sort((a, b) => a.name.localeCompare(b.name, 'nl')),
    total,
    estimatedTotal,
    uncertainCount,
  };
}

/** Totale weekkosten van een menu (voor de budgetcontrole van de planner). */
export function createCostFn({ recipesById, ingredientsById, profile, basics, priceIndex, pantryHave }) {
  return (days) => {
    const needs = computeNeeds({ days, recipesById, ingredientsById, profile, basics });
    return buildList({ needs, ingredientsById, priceIndex, pantryHave }).total;
  };
}
