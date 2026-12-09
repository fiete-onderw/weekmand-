// Eigen keuzes van de gebruiker per ingrediënt: een ander product en/of een eigen prijs.
// Alleen logica (geen HTML). Wordt alleen op het toestel bewaard (zie state.js); er wordt niets verstuurd.
//
// Vorm (versie 2):
//   { [ingId]: {
//       product?: { chainId, l },                       // zelf gekozen product
//       price?:   { amount, date, storePrice, chainId, l } // eigen prijs per verpakking (of totaal zonder product)
//   } }

import { parseEuroAmount } from '../profile.js';

export const OVERRIDES_VERSION = 2;
export const OWN_PRICE_MIN = 0; // groter dan
export const OWN_PRICE_MAX = 100; // kleiner dan

/** Versie 1 bewaarde alleen gekozen producten: { [ingId]: { chainId, l } }. */
export const OVERRIDE_MIGRATIONS = {
  1: (v1) =>
    Object.fromEntries(
      Object.entries(v1 ?? {})
        .filter(([, choice]) => choice && choice.chainId && choice.l)
        .map(([ingId, choice]) => [ingId, { product: { chainId: choice.chainId, l: choice.l } }]),
    ),
};

/** Leest een ingetypte prijs. Geeft { value } of { error } in gewone taal. */
export function parseOwnPrice(text) {
  if (typeof text !== 'string' || !text.trim()) return { error: 'Vul een prijs in, bijvoorbeeld 2,49.' };
  const value = parseEuroAmount(text);
  if (value === null) return { error: 'Dit is geen geldig bedrag. Gebruik bijvoorbeeld 2,49.' };
  if (!(value > OWN_PRICE_MIN) || !(value < OWN_PRICE_MAX)) return { error: 'Kies een bedrag groter dan € 0 en kleiner dan € 100.' };
  return { value };
}

function withEntry(overrides, ingId, change) {
  const next = { ...overrides, [ingId]: { ...(overrides[ingId] ?? {}), ...change } };
  for (const key of Object.keys(next[ingId])) if (next[ingId][key] === undefined) delete next[ingId][key];
  if (!Object.keys(next[ingId]).length) delete next[ingId];
  return next;
}

/**
 * Zelf een product kiezen (of met null: Weekmand weer laten kiezen).
 * Hoorde een eigen prijs bij een ander product, dan vervalt die (hij klopt niet meer).
 */
export function setProductChoice(overrides, ingId, option) {
  const price = overrides[ingId]?.price;
  const priceStillFits = price && option && price.chainId === option.chainId && price.l === option.cand.l;
  return withEntry(overrides, ingId, {
    product: option ? { chainId: option.chainId, l: option.cand.l } : undefined,
    price: priceStillFits ? price : undefined,
  });
}

/**
 * Eigen prijs vastleggen voor het product dat nu getoond wordt.
 * `storePrice` onthoudt de winkelprijs van dat moment, zodat we later kunnen zeggen dat die veranderde.
 */
export function setOwnPrice(overrides, ingId, { amount, option, date = new Date().toISOString().slice(0, 10) }) {
  return withEntry(overrides, ingId, {
    price: {
      amount,
      date,
      storePrice: option?.cand ? option.cand.p : option?.cost ?? null,
      chainId: option?.chainId ?? null,
      l: option?.cand?.l ?? null,
    },
  });
}

/** Terug naar de winkelprijs. */
export function clearOwnPrice(overrides, ingId) {
  return withEntry(overrides, ingId, { price: undefined });
}

/**
 * Is de winkelprijs veranderd sinds de gebruiker zijn eigen prijs invulde?
 * Geeft de nieuwe winkelprijs (per verpakking) terug, of null.
 */
export function storePriceChanged(ownPrice, storeOption) {
  if (!ownPrice || !storeOption?.cand || ownPrice.storePrice === null || ownPrice.storePrice === undefined) return null;
  if (ownPrice.l && storeOption.cand.l !== ownPrice.l) return null; // ander product: niet vergelijkbaar
  return Math.abs(storeOption.cand.p - ownPrice.storePrice) >= 0.005 ? storeOption.cand.p : null;
}
