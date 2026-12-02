// Prijsdata laden (gemaakt door scripts/prepare-data.mjs, staat in public/data/).
import { createPriceIndex } from '../list/pricing.js';

const BASE = `${import.meta.env?.BASE_URL ?? './'}data/`;
let metaPromise = null;
const chainCache = new Map();

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** Overzicht van alle ketens met hun prijsdatum. */
export function loadMeta() {
  metaPromise ??= fetchJson(`${BASE}meta.json`).catch((e) => {
    metaPromise = null; // volgende keer opnieuw proberen
    throw e;
  });
  return metaPromise;
}

function loadChain(id) {
  if (!chainCache.has(id)) {
    chainCache.set(
      id,
      fetchJson(`${BASE}chains/${id}.json`).catch((e) => {
        chainCache.delete(id);
        throw e;
      }),
    );
  }
  return chainCache.get(id);
}

/**
 * Maakt een prijsindex voor de gekozen ketens.
 * Lukt laden niet (bijv. offline zonder eerdere bezoeken), dan werkt de app zonder prijzen.
 */
export async function loadPriceIndex(selectedIds, overrides = {}) {
  let meta;
  try {
    meta = await loadMeta();
  } catch {
    return { index: createPriceIndex({}), meta: null, selected: [], error: 'De prijsdata kon niet geladen worden. Weekmand werkt zonder prijzen.' };
  }
  const selected = meta.chains.filter((c) => selectedIds.includes(c.id) && c.productCount > 0);
  let chains = [];
  let error = null;
  try {
    chains = await Promise.all(selected.map((c) => loadChain(c.id)));
  } catch {
    error = 'De prijzen van je winkels konden niet geladen worden; Weekmand gebruikt schattingen.';
  }
  return { index: createPriceIndex({ chains, fallback: meta.fallback, overrides }), meta, selected, error };
}
