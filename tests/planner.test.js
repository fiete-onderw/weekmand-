import { describe, it, expect } from 'vitest';
import { createContext, planWeek, planNewWeek, replaceDay, scoreRecipe, exclusionReason, explainMenu, rankCandidates } from '../src/planner/planner.js';
import { createPriceIndex, isVerified, priceStatus } from '../src/list/pricing.js';
import { computeNeeds, buildList, createCostFn } from '../src/list/buildList.js';
import { createDefaultProfile, normalizeProfile } from '../src/profile.js';

// ---- Kleine testwereld ----
const ING = [
  { id: 'kipfilet', name: 'Kipfilet', department: 'vlees-vis', unit: 'g', pantry: false, tags: ['meat'], allergens: [], search: ['kipfilet'], pack: 300 },
  { id: 'paprika', name: 'Paprika', department: 'groente-fruit', unit: 'stuk', unitWeight: 150, pantry: false, tags: [], allergens: [], search: ['paprika'], pack: 3 },
  { id: 'rijst', name: 'Rijst', department: 'droog', unit: 'g', pantry: false, tags: [], allergens: [], search: ['rijst'], pack: 1000 },
  { id: 'tofu', name: 'Tofu', department: 'zuivel', unit: 'g', pantry: false, tags: [], allergens: ['soja'], search: ['tofu'], pack: 375 },
  { id: 'pasta', name: 'Pasta', department: 'droog', unit: 'g', pantry: false, tags: [], allergens: ['gluten'], search: ['pasta'], pack: 500 },
  { id: 'kaas', name: 'Kaas', department: 'zuivel', unit: 'g', pantry: false, tags: ['dairy'], allergens: ['lactose'], search: ['kaas'], pack: 200 },
  { id: 'spek', name: 'Spekjes', department: 'vlees-vis', unit: 'g', pantry: false, tags: ['meat', 'pork', 'processed'], allergens: [], search: ['spek'], pack: 125 },
  { id: 'ui', name: 'Ui', department: 'groente-fruit', unit: 'stuk', unitWeight: 100, pantry: false, tags: [], allergens: [], search: [' ui '], pack: 10 },
  { id: 'bloemkool', name: 'Bloemkool', department: 'groente-fruit', unit: 'stuk', unitWeight: 800, pantry: false, tags: [], allergens: [], search: ['bloemkool'], pack: 1 },
  { id: 'zout', name: 'Zout', department: 'droog', unit: 'g', pantry: true, tags: [], allergens: [], search: ['zout'], pack: 500 },
  { id: 'melk', name: 'Halfvolle melk', department: 'zuivel', unit: 'ml', pantry: false, tags: ['dairy'], allergens: ['lactose'], search: ['melk'], pack: 1000 },
  { id: 'sojadrink', name: 'Sojadrink', department: 'zuivel', unit: 'ml', pantry: false, tags: [], allergens: ['soja'], search: ['soja'], pack: 1000 },
];
const ALL = ['alles', 'vegetarisch', 'veganistisch', 'pescotarisch', 'halal'];
const R = (id, main, cuisine, time, ingredients, diets, allergens = []) => ({ id, name: id, cuisine, time, servings: 4, main, diets, allergens, ingredients, steps: ['a', 'b'] });
const RECIPES = [
  R('kip-rijst', 'kip', 'indisch', 25, [{ id: 'kipfilet', amount: 400 }, { id: 'paprika', amount: 2 }, { id: 'rijst', amount: 300 }, { id: 'zout', amount: 5 }], ['alles', 'halal']),
  R('tofu-wok', 'tofu', 'thais', 20, [{ id: 'tofu', amount: 375 }, { id: 'paprika', amount: 1 }, { id: 'rijst', amount: 300 }], ALL, ['soja']),
  R('pasta-spek', 'varken', 'italiaans', 30, [{ id: 'pasta', amount: 400 }, { id: 'spek', amount: 125 }, { id: 'kaas', amount: 100 }], ['alles'], ['gluten', 'lactose']),
  R('bloemkool-kaas', 'kaas', 'hollands', 45, [{ id: 'bloemkool', amount: 1 }, { id: 'kaas', amount: 150 }, { id: 'ui', amount: 1 }], ['alles', 'vegetarisch', 'pescotarisch', 'halal'], ['lactose']),
  R('kip-curry', 'kip', 'indiaas', 35, [{ id: 'kipfilet', amount: 400 }, { id: 'bloemkool', amount: 0.5 }, { id: 'ui', amount: 1 }, { id: 'rijst', amount: 300 }], ['alles', 'halal']),
  R('paprika-pasta', 'groente', 'italiaans', 15, [{ id: 'pasta', amount: 400 }, { id: 'paprika', amount: 3 }, { id: 'ui', amount: 1 }], ALL, ['gluten']),
  R('tofu-bloemkool', 'tofu', 'chinees', 25, [{ id: 'tofu', amount: 375 }, { id: 'bloemkool', amount: 0.5 }, { id: 'rijst', amount: 300 }], ALL, ['soja']),
  R('kaas-pasta', 'kaas', 'italiaans', 20, [{ id: 'pasta', amount: 400 }, { id: 'kaas', amount: 200 }], ['alles', 'vegetarisch', 'pescotarisch', 'halal'], ['gluten', 'lactose']),
];
const BASICS = [{ ingredient: 'melk', perAdultPerWeek: 1500, alt: 'sojadrink' }];

const CHAIN = {
  id: 'jumbo',
  name: 'Jumbo',
  base: 'https://example.test/',
  products: {
    kipfilet: [{ n: 'Kipfilet 300 g', s: '300 g', p: 3.49, a: 300, c: 2, l: 'kip300' }, { n: 'Kipfilet 1 kg', s: '1 kg', p: 8.99, a: 1000, c: 2, l: 'kip1000' }],
    paprika: [{ n: 'Paprika rood', s: 'per stuk', p: 0.79, a: 1, c: 2, l: 'pap' }],
    rijst: [{ n: 'Rijst', s: '1 kg', p: 1.99, a: 1000, c: 2, l: 'rijst' }],
    tofu: [{ n: 'Tofu', s: '375 g', p: 2.49, a: 375, c: 2, l: 'tofu' }, { n: 'Tofu goedkoop?', s: '', p: 0.99, a: null, c: 0, l: 'tofu-x' }],
    pasta: [{ n: 'Penne', s: '500 g', p: 0.99, a: 500, c: 2, l: 'pasta' }],
    kaas: [{ n: 'Geraspte kaas', s: '200 g', p: 2.79, a: 200, c: 2, l: 'kaas' }],
    spek: [{ n: 'Spekblokjes', s: '125 g', p: 1.89, a: 125, c: 2, l: 'spek' }],
    bloemkool: [{ n: 'Bloemkool', s: 'per stuk', p: 1.69, a: 1, c: 2, l: 'bk' }],
    melk: [{ n: 'Halfvolle melk', s: '1 l', p: 1.15, a: 1000, c: 2, l: 'melk' }],
  },
};

const profile = (over = {}) => normalizeProfile({ ...createDefaultProfile(), weeklyBudget: 100, ...over });
const ctxFor = (p = profile(), priceInfo = null) => createContext({ recipes: RECIPES, ingredients: ING, profile: p, priceInfo });

describe('harde filters', () => {
  it('dieet, allergie, niet lusten en kooktijd sluiten recepten uit', () => {
    const veg = ctxFor(profile({ diet: 'vegetarisch' }));
    expect(exclusionReason(RECIPES[0], 0, veg)).toBe('dieet');
    expect(exclusionReason(RECIPES[1], 0, veg)).toBeNull();

    const lactose = ctxFor(profile({ allergens: ['lactose'] }));
    expect(exclusionReason(RECIPES[3], 0, lactose)).toBe('allergie');

    const dislike = ctxFor(profile({ dislikes: 'paprika' }));
    expect(exclusionReason(RECIPES[1], 0, dislike)).toBe('lust je niet');

    const quick = ctxFor(profile({ maxCookingTimeWeekday: 20 }));
    expect(exclusionReason(RECIPES[0], 0, quick)).toBe('kooktijd'); // maandag: 25 min te lang
    expect(exclusionReason(RECIPES[0], 6, quick)).toBeNull(); // zondag: geen limiet
  });
});

describe('planNewWeek', () => {
  const ctx = ctxFor(profile({ dinnersPerWeek: 5 }));
  const ids = (m) => m.days.map((d) => (d.skipped ? '-' : d.recipeId)).join();

  it('geeft een ander menu, ook als de eerste seed hetzelfde menu zou opleveren', () => {
    const previous = planWeek(ctx, { seed: 11 });
    // Met dezelfde seed zou planWeek exact hetzelfde menu geven …
    expect(ids(planWeek(ctx, { seed: 11, previous }))).toBe(ids(previous));
    // … planNewWeek probeert dan een volgende seed.
    const { menu, changed } = planNewWeek(ctx, { previous, seed: 11 });
    expect(changed).toBe(true);
    expect(ids(menu)).not.toBe(ids(previous));
  });

  it('meldt eerlijk dat er niets te veranderen valt als alle dagen vaststaan', () => {
    const previous = planWeek(ctx, { seed: 5 });
    for (const day of previous.days) if (!day.skipped) day.locked = true;
    const { menu, changed } = planNewWeek(ctx, { previous, seed: 5 });
    expect(changed).toBe(false);
    expect(ids(menu)).toBe(ids(previous));
  });

  it('zonder vorig menu telt elk menu als nieuw', () => {
    expect(planNewWeek(ctx, { seed: 3 }).changed).toBe(true);
  });
});

describe('planWeek', () => {
  const ctx = ctxFor(profile({ dinnersPerWeek: 5 }));

  it('plant het gevraagde aantal dagen zonder dubbele gerechten', () => {
    const menu = planWeek(ctx, { seed: 42 });
    expect(menu.days.map((d) => d.skipped)).toEqual([false, false, false, false, false, true, true]);
    const ids = menu.days.filter((d) => !d.skipped).map((d) => d.recipeId);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(5);
  });

  it('geeft met dezelfde seed hetzelfde menu', () => {
    expect(planWeek(ctx, { seed: 7 }).days).toEqual(planWeek(ctx, { seed: 7 }).days);
  });

  it('zet niet twee dagen achter elkaar hetzelfde hoofdingrediënt', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const mains = planWeek(ctx, { seed }).days.filter((d) => !d.skipped).map((d) => ctx.recipesById[d.recipeId].main);
      for (let i = 1; i < mains.length; i++) expect(mains[i], `seed ${seed}`).not.toBe(mains[i - 1]);
    }
  });

  it('houdt vastgezette dagen en overgeslagen dagen bij een nieuw menu', () => {
    const first = planWeek(ctx, { seed: 3 });
    first.days[2].locked = true;
    first.days[0].skipped = true; // maandag uit eten…
    first.days[5].skipped = false; // …zaterdag koken: nog steeds 5 avonden
    const second = planWeek(ctx, { seed: 99, previous: first });
    expect(second.days[2].recipeId).toBe(first.days[2].recipeId);
    expect(second.days[0].skipped).toBe(true);
    expect(second.days[5].skipped).toBe(false);
  });

  it('volgt een gewijzigd aantal avonden uit het profiel', () => {
    const first = planWeek(ctx, { seed: 3 }); // 5 avonden
    const ctx3 = ctxFor(profile({ dinnersPerWeek: 3 }));
    const second = planWeek(ctx3, { seed: 4, previous: first });
    expect(second.days.filter((d) => !d.skipped).length).toBe(3);
  });

  it('laat nooit een dag leeg: rekt eerst de kooktijd op, dan herhaling', () => {
    const quick = ctxFor(profile({ maxCookingTimeWeekday: 15, dinnersPerWeek: 7 })); // maar 1 recept ≤ 15 min
    const menu = planWeek(quick, { seed: 1 });
    expect(menu.days.every((d) => d.recipeId)).toBe(true);
    const relaxedDay = menu.days.findIndex((d) => d.relaxed === 'kooktijd');
    expect(menu.days.slice(0, 5).filter((d) => d.relaxed === 'kooktijd').length).toBe(4);
    expect(explainMenu(menu, quick)[relaxedDay].note).toMatch(/geen sneller recept/);
    expect(explainMenu(menu, quick)[relaxedDay].excluded).toBeNull();

    const vegan = ctxFor(profile({ diet: 'veganistisch', dinnersPerWeek: 7 })); // maar 3 vegan recepten
    const veganMenu = planWeek(vegan, { seed: 2 });
    expect(veganMenu.days.every((d) => d.recipeId)).toBe(true);
    expect(veganMenu.days.some((d) => d.relaxed === 'herhaling')).toBe(true);
    for (const d of veganMenu.days) expect(vegan.recipesById[d.recipeId].diets).toContain('veganistisch');
    const ids = veganMenu.days.map((d) => d.recipeId);
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]); // geen herhaling op een buurdag
  });

  it('"ander gerecht" geeft een ander recept dat nog niet in de week staat', () => {
    const menu = planWeek(ctx, { seed: 5 });
    const next = replaceDay(menu, 1, ctx);
    expect(next.days[1].recipeId).not.toBe(menu.days[1].recipeId);
    const others = next.days.filter((d, i) => i !== 1 && !d.skipped).map((d) => d.recipeId);
    expect(others).not.toContain(next.days[1].recipeId);
  });
});

describe('niet lusten', () => {
  const byId = Object.fromEntries(ING.map((i) => [i.id, i]));
  it('herkent hele woorden, meervouden en samenstellingen, maar niet stukjes van woorden', async () => {
    const { termInText, ingredientDisliked } = await import('../src/planner/rules.js');
    expect(termInText('ui', 'Ui')).toBe(true);
    expect(termInText('ui', 'Uien')).toBe(true);
    expect(termInText('ui', 'Kruidenmix')).toBe(false);
    expect(termInText('ui', 'Fruit')).toBe(false);
    expect(termInText('ei', 'Prei')).toBe(false);
    expect(termInText('kip', 'Kipdijfilet')).toBe(true);
    expect(termInText('champignons', 'Kastanjechampignon')).toBe(true);
    expect(termInText('bonen', 'Sperziebonen')).toBe(true);
    expect(ingredientDisliked({ name: 'Zalmfilet', tags: ['fish'] }, ['vis'])).toBe(true);
    expect(ingredientDisliked({ name: 'Paprika', tags: [] }, ['vis'])).toBe(false);
  });

  it('sluit via de planner alleen recepten met dat ingrediënt uit', () => {
    const ctx = ctxFor(profile({ dislikes: 'ui' }));
    const out = RECIPES.filter((r) => exclusionReason(r, 6, ctx)).map((r) => r.id);
    expect(out).toEqual(RECIPES.filter((r) => r.ingredients.some((i) => byId[i.id].id === 'ui')).map((r) => r.id));
  });
});

describe('score en uitleg', () => {
  it('beloont het opmaken van restjes en legt uit waarom', () => {
    const ctx = ctxFor();
    const days = Array.from({ length: 7 }, () => ({ recipeId: null, skipped: false }));
    days[0].recipeId = 'kip-rijst'; // 2 van de 3 paprika's
    const { reasons } = scoreRecipe(ctx.recipesById['tofu-wok'], 1, days, ctx);
    expect(reasons.join(' ')).toMatch(/paprika van maandag/);
  });

  it('noemt favoriete keukens', () => {
    const ctx = ctxFor(profile({ favoriteCuisines: ['thais'] }));
    const days = Array.from({ length: 7 }, () => ({ recipeId: null, skipped: false }));
    expect(scoreRecipe(ctx.recipesById['tofu-wok'], 0, days, ctx).reasons).toContain('Thais: een van je favoriete keukens');
  });

  it('explainMenu meldt vastgezette dagen', () => {
    const ctx = ctxFor();
    const menu = planWeek(ctx, { seed: 1 });
    menu.days[0].locked = true;
    expect(explainMenu(menu, ctx)[0].reasons[0]).toBe('Vastgezet door jou');
  });
});

describe('prijzen en budget', () => {
  const index = createPriceIndex({ chains: [CHAIN], fallback: { ui: 0.2, zout: 0.002 } });

  it('kiest de verpakking met de laagste totaalprijs voor de benodigde hoeveelheid', () => {
    expect(index.best('kipfilet', 300).cand.l).toBe('kip300');
    expect(index.best('kipfilet', 900).cand.l).toBe('kip1000'); // 8,99 < 3 × 3,49
    expect(index.best('kipfilet', 310).packs).toBe(1); // 5% speling
  });

  it('verkiest een zekere match boven een goedkopere onzekere', () => {
    expect(index.best('tofu', 375).cand.l).toBe('tofu');
  });

  it('geeft bij elke optie de bron, de datum en de leeftijd van de prijs', () => {
    const today = new Date('2026-12-08T12:00:00');
    const fresh = createPriceIndex({ chains: [{ ...CHAIN, lastChanged: '2026-12-01', source: { name: 'Checkjebon' } }], today });
    const old = createPriceIndex({ chains: [{ ...CHAIN, lastChanged: '2025-11-13' }], today });
    const o = fresh.best('kipfilet', 300);
    expect(o).toMatchObject({ source: 'Checkjebon', priceDate: '2026-12-01', age: 'actueel' });
    expect(isVerified(o)).toBe(true);
    const outdated = old.best('kipfilet', 300);
    expect(outdated.age).toBe('verouderd');
    expect(isVerified(outdated)).toBe(false); // zekere match, maar verouderde prijs
    expect(isVerified(fresh.best('ui', 2))).toBe(false); // geschat is nooit gecontroleerd
  });

  it('geeft elke prijs één status', () => {
    const today = new Date('2026-12-08T12:00:00');
    const at = (lastChanged) => createPriceIndex({ chains: [{ ...CHAIN, lastChanged }], fallback: { ui: 0.2 }, today });
    expect(priceStatus(at('2026-12-01').best('kipfilet', 300))).toBe('gecontroleerd');
    expect(priceStatus(at('2026-10-20').best('kipfilet', 300))).toBe('oud');
    expect(priceStatus(at('2025-11-13').best('kipfilet', 300))).toBe('verouderd');
    expect(priceStatus(at('2026-12-01').best('ui', 2))).toBe('geschat');
    const unsure = createPriceIndex({ chains: [{ ...CHAIN, lastChanged: '2026-12-01', products: { tofu: [CHAIN.products.tofu[1]] } }], today });
    expect(priceStatus(unsure.best('tofu', 375))).toBe('controleer');
    expect(priceStatus(null)).toBe('geschat');
  });

  it('respecteert de keuze van de gebruiker', () => {
    const own = createPriceIndex({ chains: [CHAIN], overrides: { kipfilet: { product: { chainId: 'jumbo', l: 'kip1000' } } } });
    const best = own.best('kipfilet', 300);
    expect(best.cand.l).toBe('kip1000');
    expect(best.userChoice).toBe(true);
  });

  it('valt terug op een schatting als een keten iets niet heeft', () => {
    const ui = index.best('ui', 2);
    expect(ui.estimated).toBe(true);
    expect(ui.cost).toBeCloseTo(0.4);
  });

  it('kiest goedkopere gerechten als de week boven budget is', () => {
    const p = profile({ weeklyBudget: 5 }); // onhaalbaar laag
    const ctx = ctxFor(p, index);
    const costFn = createCostFn({ recipesById: ctx.recipesById, ingredientsById: ctx.ingredientsById, profile: p, basics: [], priceIndex: index });
    const plain = planWeek(ctx, { seed: 11 });
    const fitted = planWeek(ctx, { seed: 11, costFn });
    expect(costFn(fitted.days)).toBeLessThanOrEqual(costFn(plain.days));
    expect(fitted.days.some((d) => d.budgetSwap)).toBe(true);
  });

  it('rankCandidates geeft goedkope recepten voorrang als "goedkoop" belangrijk is', () => {
    const ctx = ctxFor(profile({ priorities: { cheap: 4, healthy: 0, variety: 0 } }), index);
    const empty = Array.from({ length: 7 }, () => ({ recipeId: null, skipped: false }));
    const ranked = rankCandidates(6, empty, ctx).map((r) => r.recipe.id); // zondag: geen kooktijdlimiet
    expect(ranked.indexOf('paprika-pasta')).toBeLessThan(ranked.indexOf('kip-curry'));
  });
});

describe('boodschappenlijst', () => {
  it('telt hoeveelheden op en rekent porties om (kind = halve portie)', () => {
    const p = profile({ adults: 2, children: 2 }); // 3 porties
    const days = [{ recipeId: 'kip-rijst' }, { recipeId: 'kip-curry' }, ...Array(5).fill({ recipeId: null, skipped: true })];
    const ctx = ctxFor(p);
    const needs = computeNeeds({ days, recipesById: ctx.recipesById, ingredientsById: ctx.ingredientsById, profile: p });
    const kip = needs.find((n) => n.ingId === 'kipfilet');
    expect(kip.amount).toBeCloseTo((400 + 400) * 0.75);
    expect(kip.uses).toEqual(['Maandag: kip-rijst', 'Dinsdag: kip-curry']);
  });

  it('kiest bij ontbijt/lunch het alternatief bij een allergie', () => {
    const p = profile({ includeBreakfastLunch: true, allergens: ['lactose'], adults: 1 });
    const ctx = ctxFor(p);
    const needs = computeNeeds({ days: [], recipesById: ctx.recipesById, ingredientsById: ctx.ingredientsById, profile: p, basics: BASICS });
    expect(needs.map((n) => n.ingId)).toEqual(['sojadrink']);
  });

  it('groepeert per winkel en afdeling, en laat de voorraadkast weg als je die al hebt', () => {
    const index = createPriceIndex({ chains: [CHAIN], fallback: { ui: 0.2 } });
    const ctx = ctxFor();
    const days = [{ recipeId: 'kip-rijst' }, { recipeId: 'bloemkool-kaas' }];
    const needs = computeNeeds({ days, recipesById: ctx.recipesById, ingredientsById: ctx.ingredientsById, profile: profile() });
    const list = buildList({ needs, ingredientsById: ctx.ingredientsById, priceIndex: index, pantryHave: new Set(['zout']) });
    expect(list.stores).toHaveLength(1);
    expect(list.stores[0].departments.map((d) => d.id)).toEqual(['groente-fruit', 'vlees-vis', 'zuivel', 'droog']);
    expect(list.pantry).toEqual([{ ingId: 'zout', name: 'Zout', have: true }]);
    expect(list.unmatched.map((i) => i.ingId)).toEqual(['ui']); // niet bij Jumbo → schatting
    const sum = list.stores[0].total + list.estimatedTotal;
    expect(list.total).toBeCloseTo(sum);
  });
});
