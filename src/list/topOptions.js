// De 2 à 3 goedkoopste echte opties voor een product, voor in "Kies een product".
// Alleen logica, geen HTML (getest in tests/topOptions.test.js).

import { isVerified } from './pricing.js';

/**
 * @param {Array} options  uit priceIndex.options(ingId, need)
 * @param {object} [opts]
 * @param {number} [opts.max=3]
 * @returns {Array} opties met extra velden: unitPrice (per g, ml of stuk), verified
 *
 * Regels:
 * - Alleen echte producten met een link en een bekende verpakking (geen schattingen).
 * - Gesorteerd op totaalprijs voor de benodigde hoeveelheid.
 * - Zekere matches eerst; onzekere vullen alleen aan als er te weinig zekere zijn.
 * - Hetzelfde product (keten + naam + verpakking) maar één keer.
 */
export function topOptions(options, { max = 3 } = {}) {
  const real = options.filter((o) => !o.estimated && o.cand && o.link && o.cand.a > 0);
  const seen = new Set();
  const unique = real.filter((o) => {
    const key = `${o.chainId}|${o.cand.n.toLowerCase()}|${o.cand.s}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const byCost = (a, b) => a.cost - b.cost || a.cand.p / a.cand.a - b.cand.p / b.cand.a;
  const sure = unique.filter((o) => o.confident).sort(byCost);
  const unsure = unique.filter((o) => !o.confident).sort(byCost);
  return [...sure, ...unsure].slice(0, max).map((o) => ({ ...o, unitPrice: o.cand.p / o.cand.a, verified: isVerified(o) }));
}
