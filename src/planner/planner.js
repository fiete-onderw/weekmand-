// Menuplanner: kiest per dag een recept met een uitlegbare score.
//
// 1. Harde filters: dieet, allergenen, niet-lusten, kooktijd (doordeweeks) → recept valt af.
// 2. Score per overgebleven recept (gewichten in config.js):
//    + goedkoop, + gezond, + favoriete keuken, + restjes opmaken, + gedeelde ingrediënten,
//    − herhaling (zelfde hoofdingrediënt of keuken als de buurdag), + een beetje toeval.
// 3. Dag voor dag het recept met de hoogste score kiezen.
// 4. Budget: is de week te duur, dan ruilen we gerechten voor goedkopere tot het past.
//
// Bij elk gekozen gerecht onthouden we de redenen, zodat de app kan laten zien WAAROM.

import { PLANNER_CONFIG } from './config.js';
import { CUISINES } from '../data/constants.js';
import { dislikedIn } from './rules.js';
import { euro, unitPriceText } from '../format.js';

export const DAY_NAMES = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
export const MENU_VERSION = 1;

const cuisineLabel = Object.fromEntries(CUISINES.map((c) => [c.id, c.label]));

/** Aantal porties voor het huishouden (een kind telt als halve portie). */
export function portionsFor(profile, config = PLANNER_CONFIG) {
  return profile.adults + profile.children * config.childPortion;
}

/** Voorspelbaar "toeval": dezelfde seed geeft hetzelfde menu (handig voor testen). */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bereidt alles voor wat de planner nodig heeft.
 * @param {object} input
 * @param {Array} input.recipes
 * @param {Array} input.ingredients
 * @param {object} input.profile
 * @param {object|null} input.priceInfo  zie src/list/pricing.js (mag null zijn: dan zonder prijzen)
 */
export function createContext({ recipes, ingredients, profile, priceInfo = null, config = PLANNER_CONFIG }) {
  const ingredientsById = Object.fromEntries(ingredients.map((i) => [i.id, i]));
  const recipesById = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const ctx = { recipes, recipesById, ingredientsById, profile, priceInfo, config, portions: portionsFor(profile, config) };

  // Per recept vooraf berekenen: kosten per portie, groente per portie, duurste ingrediënt.
  ctx.stats = {};
  for (const r of recipes) ctx.stats[r.id] = recipeStats(r, ctx);
  const costs = Object.values(ctx.stats).map((s) => s.costPerPortion).filter((c) => c !== null).sort((a, b) => a - b);
  ctx.medianCost = costs.length ? costs[Math.floor(costs.length / 2)] : null;
  return ctx;
}

function recipeStats(recipe, ctx) {
  let cost = 0;
  let priced = true;
  let veg = 0;
  let driver = null;
  for (const { id, amount } of recipe.ingredients) {
    const ing = ctx.ingredientsById[id];
    if (!ing) continue;
    const perPortion = amount / recipe.servings;
    if (ing.department === 'groente-fruit') veg += ing.unit === 'stuk' ? perPortion * (ing.unitWeight ?? 0) : perPortion;
    if (ing.pantry) continue;
    const price = ctx.priceInfo?.unitPrice(id) ?? null;
    if (!price) {
      priced = false;
      continue;
    }
    const part = perPortion * price.value;
    cost += part;
    // "Voordelig bij": een flink ingrediënt dat bij jouw winkel duidelijk goedkoper is dan gemiddeld.
    const typical = ctx.priceInfo.typicalPrice?.(id);
    if (!price.estimated && typical) {
      const saving = 1 - price.value / typical;
      const weight = part * saving;
      if (saving >= 0.15 && (!driver || weight > driver.weight)) driver = { weight, ingredient: ing, price, saving };
    }
  }
  const processed = recipe.ingredients.some(({ id }) => ctx.ingredientsById[id]?.tags.includes('processed'));
  return { costPerPortion: ctx.priceInfo && priced ? cost : null, vegPerPortion: veg, processed, driver };
}

/** Waarom valt dit recept af voor deze dag? Geeft null als het mag. */
export function exclusionReason(recipe, dayIndex, ctx, { ignoreTime = false } = {}) {
  const { profile, config } = ctx;
  if (!recipe.diets.includes(profile.diet)) return 'dieet';
  if (recipe.allergens.some((a) => profile.allergens.includes(a))) return 'allergie';
  if (dislikedIn(recipe, ctx.ingredientsById, profile.dislikes)) return 'lust je niet';
  const max = profile.maxCookingTimeWeekday;
  if (!ignoreTime && max !== null && config.weekdays.includes(dayIndex) && recipe.time > max) return 'kooktijd';
  return null;
}

/** Hoeveel recepten blijven er over na de harde filters (doordeweeks / weekend)? */
export function eligibleCounts(ctx) {
  const count = (day) => ctx.recipes.filter((r) => !exclusionReason(r, day, ctx)).length;
  return { weekday: count(0), weekend: count(6) };
}

/** Wat is er na de dagen vóór `dayIndex` nog over van gekochte verpakkingen? */
function stockBefore(dayIndex, days, ctx) {
  const stock = {};
  for (let d = 0; d < dayIndex; d++) {
    const recipe = ctx.recipesById[days[d]?.recipeId];
    if (!recipe || days[d].skipped) continue;
    const scale = ctx.portions / recipe.servings;
    for (const { id, amount } of recipe.ingredients) {
      const ing = ctx.ingredientsById[id];
      if (!ing || ing.pantry) continue;
      const need = amount * scale;
      const entry = stock[id] ?? { left: 0, pack: packSize(ing, need, ctx), day: d };
      if (entry.left >= need) {
        entry.left -= need;
      } else {
        const packs = Math.ceil((need - entry.left) / entry.pack - 1e-9);
        entry.left = entry.left + packs * entry.pack - need;
        entry.day = d;
      }
      stock[id] = entry;
    }
  }
  return stock;
}

function packSize(ing, need, ctx) {
  return ctx.priceInfo?.packSize(ing.id, need) || ing.pack;
}

/**
 * Score van een recept op een dag, met de onderdelen en redenen.
 * `days` is de huidige stand van de week (andere dagen kunnen al gevuld zijn).
 */
export function scoreRecipe(recipe, dayIndex, days, ctx, rand = null) {
  const { weights, vegetableBaseline, processedPenalty, minLeftoverShare, weekdays } = ctx.config;
  const { priorities, favoriteCuisines } = ctx.profile;
  const parts = [];
  const add = (points, reason = null) => parts.push({ points, reason });
  const stats = ctx.stats[recipe.id];

  // Goedkoop
  if (stats.costPerPortion !== null && ctx.medianCost) {
    const r = clamp((ctx.medianCost - stats.costPerPortion) / ctx.medianCost, -1, 1);
    let reason = null;
    if (r >= 0.15) {
      reason = `Goedkoop: ± ${euro(stats.costPerPortion)} per portie`;
      const d = stats.driver;
      if (d) reason += ` (${d.ingredient.name.toLowerCase()} voordelig bij ${d.price.chainName}: ${unitPriceText(d.price.value, d.ingredient)})`;
    }
    add(weights.cheap * priorities.cheap * r, reason);
  }

  // Gezond
  const health = clamp((stats.vegPerPortion - vegetableBaseline) / 100, -1, 1) - (stats.processed ? processedPenalty : 0);
  add(
    weights.healthy * priorities.healthy * health,
    stats.vegPerPortion >= 200 ? `Veel groente: ± ${Math.round(stats.vegPerPortion / 10) * 10} g per portie` : null,
  );

  // Favoriete keuken
  if (favoriteCuisines.includes(recipe.cuisine)) {
    add(weights.favoriteCuisine, `${cuisineLabel[recipe.cuisine]}: een van je favoriete keukens`);
  }

  // Restjes opmaken en gedeelde ingrediënten
  const stock = stockBefore(dayIndex, days, ctx);
  const scale = ctx.portions / recipe.servings;
  const leftoverNames = [];
  for (const { id, amount } of recipe.ingredients) {
    const ing = ctx.ingredientsById[id];
    const entry = stock[id];
    if (!ing || ing.pantry || !entry) continue;
    if (entry.left >= minLeftoverShare * entry.pack) {
      add(weights.leftover * Math.min(1, (amount * scale) / entry.left));
      leftoverNames.push(`${ing.name.toLowerCase()} van ${DAY_NAMES[entry.day].toLowerCase()}`);
    } else {
      add(weights.sharedIngredient);
    }
  }
  if (leftoverNames.length) add(0, `Maakt restjes op: ${joinNl(leftoverNames.slice(0, 2))}`);

  // Herhaling
  const varietyFactor = 1 + weights.varietyBoost * priorities.variety;
  for (const n of [dayIndex - 1, dayIndex + 1]) {
    const other = ctx.recipesById[days[n]?.recipeId];
    if (!other || days[n].skipped) continue;
    if (other.main === recipe.main) add(weights.repeatMain * varietyFactor);
    if (other.cuisine === recipe.cuisine) add(weights.repeatCuisine * varietyFactor);
  }
  const sameMain = days.filter((d, i) => i !== dayIndex && !d.skipped && ctx.recipesById[d.recipeId]?.main === recipe.main).length;
  add(weights.mainInWeek * sameMain * varietyFactor);

  // Snel klaar (alleen een reden, geen punten: de kooktijd is al een harde grens)
  if (weekdays.includes(dayIndex) && recipe.time <= 20) add(0, `Snel klaar: ${recipe.time} minuten`);

  if (rand) add((rand() - 0.5) * 2 * weights.randomness);

  const total = parts.reduce((s, p) => s + p.points, 0);
  return { total, reasons: parts.filter((p) => p.reason).map((p) => p.reason) };
}

/** Alle toegestane recepten voor een dag, beste eerst. Recepten die al elders in de week staan, vallen af. */
export function rankCandidates(dayIndex, days, ctx, rand = null, exclude = [], { ignoreTime = false, allowRepeat = false } = {}) {
  const blocked = new Set(
    days
      .filter((d, i) => i !== dayIndex && !d.skipped && d.recipeId && (!allowRepeat || Math.abs(i - dayIndex) === 1))
      .map((d) => d.recipeId),
  );
  return ctx.recipes
    .filter((r) => !blocked.has(r.id) && !exclude.includes(r.id) && !exclusionReason(r, dayIndex, ctx, { ignoreTime }))
    .map((r) => ({ recipe: r, ...scoreRecipe(r, dayIndex, days, ctx, rand) }))
    .sort((a, b) => b.total - a.total);
}

/**
 * Kiest een recept voor een dag. Lukt het niet binnen de regels, dan rekken we stap voor stap op
 * (nooit dieet, allergieën of "niet lusten"!):
 * 1. alles volgens de regels;
 * 2. kooktijd oprekken: het snelste passende recept;
 * 3. herhaling toestaan (niet op een buurdag).
 * @returns {{recipeId:string|null, relaxed:null|'kooktijd'|'herhaling'}}
 */
export function pickForDay(dayIndex, days, ctx, rand = null, exclude = []) {
  const strict = rankCandidates(dayIndex, days, ctx, rand, exclude);
  if (strict.length) return { recipeId: strict[0].recipe.id, relaxed: null };

  const slower = rankCandidates(dayIndex, days, ctx, rand, exclude, { ignoreTime: true }).sort(
    (a, b) => a.recipe.time - b.recipe.time || b.total - a.total,
  );
  if (slower.length) return { recipeId: slower[0].recipe.id, relaxed: 'kooktijd' };

  for (const ignoreTime of [false, true]) {
    const again = rankCandidates(dayIndex, days, ctx, rand, exclude, { ignoreTime, allowRepeat: true });
    if (again.length) return { recipeId: again[0].recipe.id, relaxed: 'herhaling' };
  }
  return { recipeId: null, relaxed: null };
}

/**
 * Maakt een weekmenu.
 * @param {object} ctx  van createContext()
 * @param {object} options
 * @param {number} options.seed
 * @param {object|null} options.previous  vorig menu: vastgezette dagen en overgeslagen dagen blijven staan
 * @param {(days:Array)=>number|null} [options.costFn]  weekkosten van een menu (voor de budgetcontrole)
 */
export function planWeek(ctx, { seed = Date.now(), previous = null, costFn = null } = {}) {
  const rand = seededRandom(seed);
  // Overgeslagen dagen van het vorige menu houden, zolang het aantal avonden nog klopt met het profiel.
  const prevPlanned = previous?.days ? previous.days.filter((d) => !d.skipped).length : null;
  const keepSkips = prevPlanned === ctx.profile.dinnersPerWeek;
  const days = DAY_NAMES.map((_, i) => {
    const prev = previous?.days?.[i];
    const locked = Boolean(prev?.locked && prev.recipeId && ctx.recipesById[prev.recipeId]);
    return {
      recipeId: locked ? prev.recipeId : null,
      locked,
      skipped: locked ? false : keepSkips ? Boolean(prev?.skipped) : i >= ctx.profile.dinnersPerWeek,
      rejected: [],
      budgetSwap: false,
      relaxed: locked ? prev.relaxed ?? null : null,
    };
  });

  for (let d = 0; d < days.length; d++) {
    if (days[d].skipped || days[d].locked) continue;
    Object.assign(days[d], pickForDay(d, days, ctx, rand));
  }

  const menu = { version: MENU_VERSION, createdAt: new Date().toISOString(), seed, days };
  if (costFn && ctx.profile.weeklyBudget) fitBudget(menu, ctx, costFn);
  return menu;
}

/**
 * Nieuw menu op verzoek (de knop "Nieuw menu"). De toevalsfactor in de score is klein, dus één
 * nieuwe seed geeft soms precies hetzelfde menu. Daarom proberen we een paar seeds, tot minstens
 * één dag anders is dan in `previous`. Vastgezette dagen blijven, net als bij planWeek.
 * @returns {{menu: object, changed: boolean}} changed is false als er geen ander menu te vinden was
 *   (bijvoorbeeld omdat alle dagen vaststaan of het profiel bijna niets toelaat).
 */
export function planNewWeek(ctx, { previous = null, seed = Date.now(), costFn = null, tries = 12 } = {}) {
  const ids = (m) => m.days.map((d) => (d.skipped ? '-' : d.recipeId)).join();
  const before = previous?.days ? ids(previous) : null;
  let menu = null;
  for (let t = 0; t < tries; t++) {
    menu = planWeek(ctx, { seed: (seed + t * 7919) % 2147483647, previous, costFn });
    if (ids(menu) !== before) return { menu, changed: true };
  }
  return { menu, changed: before === null };
}

/** Ruilt gerechten voor goedkopere tot de week binnen het budget past (of het niet goedkoper kan). */
export function fitBudget(menu, ctx, costFn) {
  const budget = ctx.profile.weeklyBudget;
  let cost = costFn(menu.days);
  for (let round = 0; round < ctx.config.maxBudgetSwaps && cost !== null && cost > budget; round++) {
    let best = null;
    menu.days.forEach((day, d) => {
      if (day.skipped || day.locked || !day.recipeId) return;
      const current = scoreRecipe(ctx.recipesById[day.recipeId], d, menu.days, ctx).total;
      for (const cand of rankCandidates(d, menu.days, ctx, null, [day.recipeId])) {
        const trial = menu.days.map((x, i) => (i === d ? { ...x, recipeId: cand.recipe.id } : x));
        const newCost = costFn(trial);
        if (newCost === null) continue;
        const saving = cost - newCost;
        const value = saving + 0.05 * (cand.total - current);
        if (saving > 0.01 && (!best || value > best.value)) best = { d, id: cand.recipe.id, newCost, value };
      }
    });
    if (!best) break;
    menu.days[best.d] = { ...menu.days[best.d], recipeId: best.id, budgetSwap: true, relaxed: null };
    cost = best.newCost;
  }
  return cost;
}

/** Vervangt het gerecht van één dag door het volgende beste ("Ander gerecht"). */
export function replaceDay(menu, dayIndex, ctx) {
  const day = menu.days[dayIndex];
  let rejected = day.recipeId ? [...new Set([...(day.rejected ?? []), day.recipeId])] : day.rejected ?? [];
  const rand = seededRandom((menu.seed ?? 1) + dayIndex * 101 + rejected.length);
  let pick = pickForDay(dayIndex, menu.days, ctx, rand, rejected);
  if (!pick.recipeId) {
    // Alles al eens langsgekomen: opnieuw beginnen, maar niet hetzelfde gerecht terug.
    rejected = day.recipeId ? [day.recipeId] : [];
    pick = pickForDay(dayIndex, menu.days, ctx, rand, rejected);
  }
  const days = menu.days.map((d, i) =>
    i === dayIndex && pick.recipeId ? { ...d, ...pick, skipped: false, rejected, budgetSwap: false } : d,
  );
  return { ...menu, days };
}

/** Uitleg per dag (redenen + kosten), opnieuw berekend op basis van de huidige week. */
export function explainMenu(menu, ctx) {
  return menu.days.map((day, d) => {
    const recipe = ctx.recipesById[day.recipeId];
    if (day.skipped || !recipe) return { recipe: null, reasons: [], note: null, costPerPortion: null, excluded: null };
    const { reasons } = scoreRecipe(recipe, d, menu.days, ctx);
    if (day.budgetSwap) reasons.unshift('Gekozen om binnen je budget te blijven');
    if (day.locked) reasons.unshift('Vastgezet door jou');
    let note = null;
    if (day.relaxed === 'kooktijd') note = `Duurt ${recipe.time} min: er past geen sneller recept bij je profiel.`;
    if (day.relaxed === 'herhaling') note = 'Komt vaker voor deze week: er passen te weinig verschillende recepten bij je profiel.';
    const excluded = exclusionReason(recipe, d, ctx, { ignoreTime: day.relaxed !== null && day.relaxed !== undefined });
    return { recipe, reasons, note, costPerPortion: ctx.stats[recipe.id].costPerPortion, excluded };
  });
}

// ---- kleine hulpjes ----

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function joinNl(items) {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} en ${items.at(-1)}`;
}
