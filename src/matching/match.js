// Matching: welk supermarktproduct hoort bij een ingrediënt uit een recept?
//
// Stappen per ingrediënt per keten:
// 1. Zoeken: de productnaam moet een van de zoektermen bevatten en geen van de uitsluitwoorden.
//    Een term met spaties eromheen (" ui ") moet een los woord zijn; zonder spaties mag hij
//    ook midden in een woord staan ("kipfilet" vindt ook "scharrelkipfilet").
// 2. Verpakking lezen: "500 g", "Per 250 g", "1,5 liter", "2 x 330 ml", "per stuk" …
// 3. Omrekenen naar de eenheid van het ingrediënt (g, ml of stuk) en prijs per eenheid berekenen.
// 4. Zekerheid bepalen: hoe meer extra woorden in de naam, hoe minder zeker de match.
//
// Dit bestand draait zowel in de browser als in Node (scripts/prepare-data.mjs).

/** Zekerheid van een match. */
export const CONFIDENCE = { LOW: 0, MEDIUM: 1, HIGH: 2 };

/** Woorden die niets zeggen over WAT het product is (merken, kwaliteit). Tellen niet als "extra". */
const NEUTRAL_WORDS = new Set(
  (
    'ah jumbo plus lidl spar dirk deka dekavers hoogvliet poiesz vomar aldi g woon 1 de beste huismerk ' +
    'biologisch bio biologische vers verse hollandse hollands nederlandse scharrel naturel puur ' +
    'voordeelverpakking voordeel grootverpakking kleinverpakking pak zak bak los stuk stuks per ' +
    'basic basis excellent everyday budget premium kwaliteit slagers slagerskwaliteit fairtrade'
  ).split(' '),
);

const UNIT_WORDS = new Set(
  'g gr grm gram kg kilo kilogram ml milliliter mililiters cl centiliter l liter liters st stuk stuks x ca'.split(' '),
);

/** Kleine letters, accenten weg, leestekens → spatie, met een spatie ervoor en erachter. */
export function normalizeName(text) {
  const clean = String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return ` ${clean} `;
}

/** Zoekterm normaliseren, maar spaties aan het begin/eind behouden (die betekenen "los woord"). */
export function normalizeTerm(term) {
  return String(term)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ');
}

const NUM = '(\\d+(?:[.,]\\d+)?)';
const UNIT = '(kilogram|kilo|kg|gram|grm|gr|g|milliliters?|mililiters?|ml|centiliter|cl|liters?|l|stuks|stuk|st)';
const MULTI_RE = new RegExp(`${NUM}\\s*x\\s*${NUM}\\s*${UNIT}(?![a-z])`, 'i');
const SINGLE_RE = new RegExp(`${NUM}\\s*${UNIT}(?![a-z])`, 'i');

function toNumber(text, unit) {
  // "1.000 g" = duizend gram (punt als duizendtal); anders is punt of komma een decimaalteken.
  if (/^\d{1,3}\.\d{3}$/.test(text) && /^(g|gr|grm|gram|ml|milliliters?|mililiters?)$/i.test(unit)) {
    return Number(text.replace('.', ''));
  }
  return Number(text.replace(',', '.'));
}

function toBase(amount, unit) {
  const u = unit.toLowerCase();
  if (['kilogram', 'kilo', 'kg'].includes(u)) return { amount: amount * 1000, unit: 'g' };
  if (['gram', 'grm', 'gr', 'g'].includes(u)) return { amount, unit: 'g' };
  if (u.startsWith('millil') || u.startsWith('milil') || u === 'ml') return { amount, unit: 'ml' };
  if (['centiliter', 'cl'].includes(u)) return { amount: amount * 10, unit: 'ml' };
  if (u.startsWith('liter') || u === 'l') return { amount: amount * 1000, unit: 'ml' };
  return { amount, unit: 'stuk' };
}

/**
 * Leest de verpakkingsgrootte. Probeert eerst het maatveld, daarna de productnaam
 * (bij Jumbo staat de maat vaak alleen in de naam).
 * @returns {{amount:number, unit:'g'|'ml'|'stuk'} | null}
 */
export function parseSize(sizeText, name = '') {
  for (const source of [sizeText, name]) {
    const text = String(source ?? '').toLowerCase();
    if (!text.trim()) continue;

    const multi = text.match(MULTI_RE);
    if (multi) {
      const base = toBase(toNumber(multi[1], multi[3]) * toNumber(multi[2], multi[3]), multi[3]);
      if (base.amount > 0) return base;
    }
    const single = text.match(SINGLE_RE);
    if (single) {
      const base = toBase(toNumber(single[1], single[2]), single[2]);
      if (base.amount > 0) return base;
    }
    if (source === sizeText) {
      if (/per\s*(kilo|kg)\b/.test(text)) return { amount: 1000, unit: 'g' };
      if (/per\s*(stuk|st|pak|pakket|bos|krop|zak|bak)\b/.test(text)) return { amount: 1, unit: 'stuk' };
    }
  }
  return null;
}

/**
 * Rekent een verpakking om naar de eenheid van het ingrediënt.
 * g en ml behandelen we als gelijk (1 ml ≈ 1 g). Voor stuks ↔ gram is `unitWeight` nodig.
 * @returns {number | null}
 */
export function toIngredientUnits(size, ingredient) {
  if (!size) return null;
  const want = ingredient.unit;
  const isMass = (u) => u === 'g' || u === 'ml';
  if (size.unit === want || (isMass(size.unit) && isMass(want))) return size.amount;
  if (!ingredient.unitWeight) return null;
  if (size.unit === 'stuk' && isMass(want)) return size.amount * ingredient.unitWeight;
  if (isMass(size.unit) && want === 'stuk') return size.amount / ingredient.unitWeight;
  return null;
}

/** Komt de (genormaliseerde) productnaam overeen met de zoek- en uitsluitwoorden? */
export function nameMatches(normalizedName, ingredient) {
  const hit = ingredient.search.find((t) => normalizedName.includes(normalizeTerm(t)));
  if (!hit) return null;
  if ((ingredient.exclude ?? []).some((t) => normalizedName.includes(normalizeTerm(t)))) return null;
  return hit;
}

/** Aantal woorden in de naam die niet bij de zoekterm, het merk of de maat horen. */
export function extraWords(normalizedName, term) {
  const termWords = new Set(normalizeTerm(term).trim().split(/\s+/));
  return normalizedName
    .trim()
    .split(/\s+/)
    .filter((w) => w && !termWords.has(w) && !NEUTRAL_WORDS.has(w) && !UNIT_WORDS.has(w) && !/^\d+[a-z]{0,3}$/.test(w))
    .filter((w) => ![...termWords].some((t) => w.includes(t))).length; // "scharrelkipfilet" telt niet als extra
}

/**
 * Zoekt de beste kandidaten voor één ingrediënt in de producten van één keten.
 * @param {object} ingredient  uit ingredients.json
 * @param {Array<{n:string,p:number,s:string,l:string}>} products  Checkjebon-producten
 * @returns {Array<{n:string,s:string,p:number,a:number,c:number,l:string}>}
 *   n = naam, s = maat-tekst, p = prijs, a = hoeveelheid in ingrediënt-eenheden,
 *   c = zekerheid (0-2), l = link. Gesorteerd: zekerste en goedkoopste (per eenheid) eerst.
 */
export function findCandidates(ingredient, products, { limit = 10 } = {}) {
  const found = [];
  for (const product of products) {
    if (!(product.p >= 0.1)) continue; // nep-prijzen zoals €0,01 overslaan
    const normalized = normalizeName(product.n);
    const term = nameMatches(normalized, ingredient);
    if (!term) continue;

    const amount = toIngredientUnits(parseSize(product.s, product.n), ingredient);
    const extra = extraWords(normalized, term);
    let confidence = extra <= 1 ? CONFIDENCE.HIGH : extra <= 3 ? CONFIDENCE.MEDIUM : CONFIDENCE.LOW;
    if (amount === null) confidence = CONFIDENCE.LOW;

    found.push({
      n: product.n,
      s: product.s ?? '',
      p: product.p,
      a: amount === null ? null : Math.round(amount * 10) / 10,
      c: confidence,
      l: product.l,
    });
  }

  // Zonder maat kunnen we geen prijs per eenheid berekenen: alleen gebruiken als er niets anders is.
  const withSize = found.filter((c) => c.a > 0);
  const pool = withSize.length ? withSize : found;

  // Uitschieters weg: een "prijs per kg" die veel te laag is, komt meestal door een verkeerd gelezen maat.
  const unitPrices = pool.filter((c) => c.a > 0 && c.c > 0).map((c) => c.p / c.a).sort((x, y) => x - y);
  const median = unitPrices.length ? unitPrices[Math.floor(unitPrices.length / 2)] : null;
  const sane = median ? pool.filter((c) => !(c.a > 0) || c.p / c.a >= median * 0.25) : pool;

  return sane
    .sort((x, y) => y.c - x.c || unitPrice(x) - unitPrice(y))
    .slice(0, limit);
}

/** Prijs per ingrediënt-eenheid (oneindig als onbekend, zodat hij achteraan komt). */
export function unitPrice(candidate) {
  return candidate.a > 0 ? candidate.p / candidate.a : Infinity;
}
