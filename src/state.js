// Alles wat de app onthoudt naast het profiel: gekozen winkels, menu, vinkjes, voorraad, productkeuzes.
// Elke waarde heeft een eigen sleutel en versienummer (zie storage.js).

import recipes from './data/recipes.json';
import ingredients from './data/ingredients.json';
import basics from './data/basics.json';
import { loadProfile } from './profile.js';
import { loadPriceIndex } from './data/priceData.js';
import { createContext } from './planner/planner.js';
import { createCostFn } from './list/buildList.js';
import { OVERRIDES_VERSION, OVERRIDE_MIGRATIONS } from './list/userPrices.js';

export const MAX_STORES = 2;

export function createAppState(store) {
  const get = (key, fallback) => store.load(key, 1)?.data ?? fallback;
  const set = (key, value) => store.save(key, 1, value);
  return {
    getStores: () => get('winkels', []),
    setStores: (ids) => set('winkels', ids.slice(0, MAX_STORES)),
    getMenu: () => get('menu', null),
    setMenu: (menu) => set('menu', menu),
    /** Vinkjes horen bij één menu; bij een nieuw menu beginnen we leeg. */
    getChecks: (menuId) => {
      const saved = get('vinkjes', null);
      return new Set(saved?.menuId === menuId ? saved.keys : []);
    },
    setChecks: (menuId, keys) => set('vinkjes', { menuId, keys: [...keys] }),
    getPantry: () => new Set(get('voorraad', [])),
    setPantry: (ids) => set('voorraad', [...ids]),
    /** Laatst gevonden winkels in de buurt (alleen namen en afstanden, géén locatie). */
    getNearby: () => get('buurt', null),
    setNearby: (result) => set('buurt', result),
    /** Eigen productkeuzes en prijzen (versie 2; versie 1 wordt automatisch omgezet). */
    getOverrides: () => store.load('productkeuzes', OVERRIDES_VERSION, { migrate: OVERRIDE_MIGRATIONS })?.data ?? {},
    setOverrides: (overrides) => store.save('productkeuzes', OVERRIDES_VERSION, overrides),
  };
}

/** Laadt alles wat menu- en lijstscherm nodig hebben. */
export async function loadPlanningData(store) {
  const state = createAppState(store);
  const { profile, exists } = loadProfile(store);
  const prices = await loadPriceIndex(state.getStores(), state.getOverrides());
  const ctx = createContext({ recipes, ingredients, profile, priceInfo: prices.index });
  const pantryHave = state.getPantry();
  const costFn = createCostFn({
    recipesById: ctx.recipesById,
    ingredientsById: ctx.ingredientsById,
    profile,
    basics,
    priceIndex: prices.index,
    pantryHave,
  });
  return { state, profile, profileExists: exists, ctx, prices, costFn, basics, pantryHave };
}
