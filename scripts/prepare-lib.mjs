// Losse rekenstappen van prepare-data.mjs (apart, zodat ze getest kunnen worden).
import { createHash } from 'node:crypto';
import { findCandidates, CONFIDENCE } from '../src/matching/match.js';

/** Vingerafdruk van alle producten+prijzen van een keten. Verandert er iets, dan verandert de hash. */
export function chainHash(products) {
  return createHash('md5')
    .update(JSON.stringify(products.map((p) => [p.l, p.p])))
    .digest('hex')
    .slice(0, 12);
}

/**
 * Wanneer veranderden de prijzen van deze keten voor het laatst?
 * Zelfde hash als vorige keer → oude datum houden; anders → vandaag.
 * Geen vorige gegevens → onbekend (null).
 */
export function decideLastChanged({ hash, previous, today }) {
  if (!previous) return null;
  return previous.hash === hash ? previous.lastChanged : today;
}

/** Kandidaten per ingrediënt voor één keten (alleen ingrediënten met minstens één kandidaat). */
export function chainProducts(ingredients, products) {
  const result = {};
  for (const ing of ingredients) {
    const cands = findCandidates(ing, products, { limit: 8 });
    if (cands.length) result[ing.id] = cands;
  }
  return result;
}

/**
 * Geschatte prijs per eenheid per ingrediënt: de mediaan over alle ketens van de
 * goedkoopste zekere prijs per eenheid. Gebruikt als een keten iets niet heeft.
 */
export function fallbackPrices(ingredients, chainFiles) {
  const fallback = {};
  for (const ing of ingredients) {
    const perChain = chainFiles
      .map((file) =>
        Math.min(...(file.products[ing.id] ?? []).filter((c) => c.a > 0 && c.c >= CONFIDENCE.MEDIUM).map((c) => c.p / c.a)),
      )
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    if (perChain.length) fallback[ing.id] = Number(perChain[Math.floor(perChain.length / 2)].toPrecision(4));
  }
  return fallback;
}

/** "Lidl (via boodschaapje.nl)" → "Lidl" */
export function displayName(chain) {
  return String(chain.c ?? chain.n).replace(/\s*\(.*\)\s*$/, '');
}

/**
 * Kies per keten de bron met de nieuwste prijsdatum (Checkjebon, scraper van vandaag of een eerdere
 * scraperrun). Een bron zonder producten telt niet mee; zonder datum telt als oudst.
 * Bij gelijke datum wint de bron die eerst in de lijst staat.
 */
export function pickNewest(candidates) {
  let best = null;
  for (const c of candidates) {
    if (!c?.products?.length) continue;
    if (!best || (c.date ?? '') > (best.date ?? '')) best = c;
  }
  return best;
}

/** De Checkjebon-gegevens van de vorige run (nieuw formaat in .checkjebon, oud formaat los). */
export function previousCheckjebon(previous) {
  return previous?.checkjebon ?? previous ?? null;
}
