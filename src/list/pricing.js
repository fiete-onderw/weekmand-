// Prijsindex: voor een ingrediënt de beste producten bij de gekozen ketens vinden.
//
// De kandidaten per ingrediënt per keten zijn al vooraf berekend (scripts/prepare-data.mjs).
// Hier kiezen we per benodigde hoeveelheid het product met de LAAGSTE TOTAALPRIJS:
// voor 300 g kipfilet is een bakje van 300 g vaak beter dan een goedkope kilozak.

import { CONFIDENCE } from '../matching/match.js';
import { ageLevel } from '../format.js';

/** Speling: 510 g nodig en een pak van 500 g? Dan is één pak genoeg. */
const PACK_TOLERANCE = 0.05;

/**
 * Mag een prijs "gecontroleerd" heten? Alleen bij een zekere match ÉN een actuele prijs.
 * Een verouderde of geschatte prijs is nooit gecontroleerd.
 */
export function isVerified(option) {
  return Boolean(option && !option.estimated && option.confident === true && option.age === 'actueel');
}

/**
 * Eén status per prijs, voor op de lijst:
 * - 'geschat'       geen echt product, alleen een schatting
 * - 'verouderd'     prijs ouder dan 60 dagen (rustige waarschuwing)
 * - 'controleer'    product past misschien niet (onzekere match)
 * - 'gecontroleerd' zekere match én actuele prijs
 * - 'oud'           zekere match, prijs 2 tot 8 weken oud (of datum onbekend)
 */
export function priceStatus(option) {
  if (!option || option.estimated) return 'geschat';
  if (option.age === 'verouderd') return 'verouderd';
  if (!option.confident) return 'controleer';
  return isVerified(option) ? 'gecontroleerd' : 'oud';
}

/**
 * @param {object} input
 * @param {Array<{id:string,name:string,base:string,source?:{name:string},lastChanged?:string,products:Record<string,Array>}>} input.chains  gekozen ketens
 * @param {Record<string,number>} [input.fallback]  geschatte prijs per eenheid (mediaan van alle ketens)
 * @param {Record<string,{chainId:string,l:string}>} [input.overrides]  door de gebruiker gekozen producten
 */
export function createPriceIndex({ chains = [], fallback = {}, overrides = {}, today = new Date() }) {
  function options(ingId, need) {
    const opts = [];
    for (const chain of chains) {
      for (const cand of chain.products?.[ingId] ?? []) {
        const known = cand.a > 0;
        const packs = known ? Math.max(1, Math.ceil(need / cand.a - PACK_TOLERANCE)) : 1;
        opts.push({
          chainId: chain.id,
          chainName: chain.name,
          cand,
          packs,
          cost: packs * cand.p,
          leftover: known ? packs * cand.a - need : null,
          confident: known && cand.c >= CONFIDENCE.MEDIUM,
          link: cand.l ? chain.base + cand.l : null,
          estimated: false,
          source: chain.source?.name ?? 'Checkjebon',
          priceDate: chain.lastChanged ?? null,
          age: ageLevel(chain.lastChanged, today),
        });
      }
    }
    return opts.sort((a, b) => Number(b.confident) - Number(a.confident) || a.cost - b.cost);
  }

  function best(ingId, need) {
    const opts = options(ingId, need);
    const chosen = overrides[ingId];
    if (chosen) {
      const match = opts.find((o) => o.chainId === chosen.chainId && o.cand.l === chosen.l);
      if (match) return { ...match, confident: true, userChoice: true };
    }
    if (opts.length) return opts[0];
    if (fallback[ingId]) {
      return { chainId: null, chainName: null, cand: null, packs: null, cost: fallback[ingId] * need, leftover: null, confident: false, estimated: true, source: null, priceDate: null, age: 'onbekend' };
    }
    return null;
  }

  function unitPrice(ingId) {
    let found = null;
    for (const chain of chains) {
      for (const cand of chain.products?.[ingId] ?? []) {
        if (!(cand.a > 0) || cand.c < CONFIDENCE.MEDIUM) continue;
        const value = cand.p / cand.a;
        if (!found || value < found.value) found = { value, chainId: chain.id, chainName: chain.name, estimated: false };
      }
    }
    if (found) return found;
    return fallback[ingId] ? { value: fallback[ingId], chainId: null, chainName: null, estimated: true } : null;
  }

  function packSize(ingId, need) {
    return best(ingId, need)?.cand?.a ?? null;
  }

  /** Geschatte prijs per eenheid over alle ketens (om "voordelig hier" te kunnen bepalen). */
  function typicalPrice(ingId) {
    return fallback[ingId] ?? null;
  }

  return { options, best, unitPrice, packSize, typicalPrice, chains };
}
