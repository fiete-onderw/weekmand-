// Opmaak van bedragen, hoeveelheden en datums in Nederlandse notatie.

const EURO = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });
const ONE_DECIMAL = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });
const INPUT_CENTS = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const INPUT_WHOLE = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0, useGrouping: false });
const KM = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Bedrag zoals je het in een invoerveld typt: 2.5 → "2,50", zonder euroteken en zonder punt voor
 * duizendtallen. Met `trimWhole` wordt een heel bedrag kort geschreven: 80 → "80".
 */
export function amountInput(amount, { trimWhole = false } = {}) {
  return trimWhole && Number.isInteger(amount) ? INPUT_WHOLE.format(amount) : INPUT_CENTS.format(amount);
}

/** Afstand in kilometers: 0.43 → "0,4 km". */
export function formatKm(km) {
  return `${KM.format(km)} km`;
}

/** 3.5 → "€ 3,50" (met een vaste spatie, zodat € en bedrag niet over twee regels breken) */
export function euro(amount) {
  return EURO.format(Number(amount));
}

/** Prijs per kg / liter / stuk als tekst. `valuePerUnit` is per gram, ml of stuk. */
export function unitPriceText(valuePerUnit, ingredient) {
  if (ingredient.unit === 'g') return `${euro(valuePerUnit * 1000)}/kg`;
  if (ingredient.unit === 'ml') return `${euro(valuePerUnit * 1000)}/liter`;
  return `${euro(valuePerUnit)}/stuk`;
}

const dec = (n) => ONE_DECIMAL.format(n);

/** Hoeveelheid leesbaar: 1250 g → "1,3 kg", 2.5 stuk → "2½ stuks". */
export function formatAmount(amount, unit) {
  if (unit === 'g' || unit === 'ml') {
    const big = unit === 'g' ? 'kg' : 'liter';
    if (amount >= 1000) return `${dec(amount / 1000)} ${big}`;
    const rounded = amount >= 100 ? Math.round(amount / 10) * 10 : Math.max(1, Math.round(amount));
    return `${rounded} ${unit}`;
  }
  const n = Math.max(0.5, Math.ceil(amount * 2) / 2);
  const text = Number.isInteger(n) ? String(n) : n < 1 ? '½' : `${Math.floor(n)}½`;
  return `${text} ${n <= 1 ? 'stuk' : 'stuks'}`;
}

/** "2026-11-25" → "25 nov 2026" */
export function formatDate(isoDate) {
  if (!isoDate) return 'onbekend';
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Aantal hele dagen tussen een datum en vandaag. */
export function daysSince(isoDate, today = new Date()) {
  if (!isoDate) return null;
  const then = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  return Math.max(0, Math.round((today - then) / 86400000));
}

/** Hoe oud is een prijs? 'actueel' (≤ 14 dagen), 'oud' (≤ 60), 'verouderd' (> 60) of 'onbekend'. */
export function ageLevel(isoDate, today = new Date()) {
  const days = daysSince(isoDate, today);
  if (days === null) return 'onbekend';
  return days <= 14 ? 'actueel' : days <= 60 ? 'oud' : 'verouderd';
}

/**
 * Hoe vers zijn de prijzen van een keten?
 * @returns {{level:'actueel'|'oud'|'verouderd'|'leeg'|'onbekend', label:string}}
 */
export function freshness(chain, today = new Date()) {
  if (!chain.productCount) return { level: 'leeg', label: 'Geen prijsdata beschikbaar' };
  const days = daysSince(chain.lastChanged, today);
  if (days === null) return { level: 'onbekend', label: 'Datum van de prijzen onbekend' };
  if (days <= 14) return { level: 'actueel', label: `Actueel (prijzen van ${formatDate(chain.lastChanged)})` };
  if (days <= 60) return { level: 'oud', label: `Prijzen van ${formatDate(chain.lastChanged)} (${Math.round(days / 7)} weken oud)` };
  return { level: 'verouderd', label: `Verouderd: prijzen van ${formatDate(chain.lastChanged)}` };
}

/** Korte versie voor in lijsten: "Actueel, prijzen van 25 nov 2026". */
export function freshnessShort(chain, today = new Date()) {
  const f = freshness(chain, today);
  if (f.level === 'leeg') return { level: f.level, label: 'Geen prijsdata' };
  if (f.level === 'onbekend') return { level: f.level, label: 'Datum onbekend' };
  const weeks = Math.round(daysSince(chain.lastChanged, today) / 7);
  const word = f.level === 'actueel' ? 'Actueel' : f.level === 'oud' ? `${weeks} weken oud` : 'Verouderd';
  return { level: f.level, label: `${word}, prijzen van ${formatDate(chain.lastChanged)}` };
}
