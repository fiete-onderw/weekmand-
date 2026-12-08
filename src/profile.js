// Profiel: wat de gebruiker invult, met standaardwaarden en controles.
//
// Dit bestand bevat GEEN schermcode (geen HTML, geen DOM). Daardoor kun je
// alles hier automatisch testen (zie tests/profile.test.js), en kunnen de
// planner (fase 2) en de lijstopbouw (fase 4) dezelfde lijsten gebruiken.

import { CUISINES } from './data/constants.js';

export { CUISINES };

/** Diëten. `id` gebruiken we in de code en in recipes.json, `label` op het scherm. */
export const DIETS = [
  { id: 'alles', label: 'Alles' },
  { id: 'vegetarisch', label: 'Vegetarisch' },
  { id: 'veganistisch', label: 'Veganistisch' },
  { id: 'pescotarisch', label: 'Pescotarisch' },
  { id: 'halal', label: 'Halal' },
];

/** Allergieën en intoleranties waarop de planner recepten wegfiltert. */
export const ALLERGENS = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'lactose', label: 'Lactose' },
  { id: 'noten', label: 'Noten' },
  { id: 'pinda', label: 'Pinda' },
  { id: 'ei', label: 'Ei' },
  { id: 'vis', label: 'Vis' },
  { id: 'schaaldieren', label: 'Schaaldieren' },
  { id: 'soja', label: 'Soja' },
];

/** Keuzes voor maximale kooktijd (minuten). `null` betekent: geen limiet. */
export const COOKING_TIME_OPTIONS = [15, 20, 30, 45, 60, null];

/** Wat de gebruiker belangrijk vindt. Elk krijgt een schuifje van 0 t/m 4. */
export const PRIORITIES = [
  { id: 'cheap', label: 'Zo goedkoop mogelijk' },
  { id: 'healthy', label: 'Gezond' },
  { id: 'variety', label: 'Afwisselend' },
];

/** Tekst bij elke stand van een schuifje (index 0 t/m 4). */
export const PRIORITY_LEVELS = ['Niet belangrijk', 'Een beetje', 'Gemiddeld', 'Belangrijk', 'Heel belangrijk'];

/** Grenzen voor getallen. Buiten deze grenzen corrigeren we de waarde. */
export const LIMITS = {
  adults: { min: 1, max: 12 },
  children: { min: 0, max: 12 },
  dinnersPerWeek: { min: 1, max: 7 },
  weeklyBudget: { min: 5, max: 2000 },
  priority: { min: 0, max: 4 },
};

/** Een nieuw profiel met standaardwaarden. Geeft elke keer een NIEUW object terug. */
export function createDefaultProfile() {
  return {
    adults: 2,
    children: 0,
    dinnersPerWeek: 7,
    includeBreakfastLunch: false,
    diet: 'alles',
    allergens: [],
    dislikes: [],
    weeklyBudget: null, // bewust leeg: een verzonnen standaardbudget zou misleidend zijn
    maxCookingTimeWeekday: 30,
    favoriteCuisines: [], // leeg = geen voorkeur
    priorities: { cheap: 2, healthy: 2, variety: 2 },
  };
}

/**
 * Zet een bedrag dat iemand intypt om naar een getal.
 * Werkt met Nederlandse notatie: "75", "75,50", "€ 75", "1.250,00", maar ook "75.50".
 * Geeft `null` terug als het geen geldig bedrag is.
 */
export function parseEuroAmount(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? round2(text) : null;
  if (typeof text !== 'string') return null;

  let s = text.replace(/€|eur(o)?/gi, '').replace(/\s/g, '');
  if (s === '') return null;

  if (s.includes('.') && s.includes(',')) {
    // Beide tekens: punt = duizendtal, komma = decimaal ("1.250,00")
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  // Alleen cijfers met hooguit één decimaalpunt mogen overblijven.
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return round2(Number(s));
}

/**
 * Zet de vrije tekst "dingen die ik niet lust" om naar een nette lijst.
 * Scheiden mag met komma, puntkomma of nieuwe regel. Dubbele woorden vallen weg.
 * Voorbeeld: "Champignons, koriander\nchampignons" → ["champignons", "koriander"]
 */
export function parseDislikes(text) {
  if (Array.isArray(text)) text = text.join(',');
  if (typeof text !== 'string') return [];
  const items = text
    .split(/[,;\n]/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
  return [...new Set(items)];
}

/**
 * Maakt van willekeurige (bijv. oude of beschadigde) opgeslagen data een geldig profiel.
 * Onbekende waarden worden vervangen door de standaard, getallen worden binnen de grenzen gezet.
 * Zo crasht de app niet als we later velden toevoegen of iemand oude data heeft.
 */
export function normalizeProfile(raw) {
  const defaults = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return defaults;

  const dietIds = DIETS.map((d) => d.id);
  const allergenIds = ALLERGENS.map((a) => a.id);
  const cuisineIds = CUISINES.map((c) => c.id);
  const priorities = raw.priorities && typeof raw.priorities === 'object' ? raw.priorities : {};

  const budget = parseEuroAmount(raw.weeklyBudget);

  return {
    adults: clampInt(raw.adults, LIMITS.adults, defaults.adults),
    children: clampInt(raw.children, LIMITS.children, defaults.children),
    dinnersPerWeek: clampInt(raw.dinnersPerWeek, LIMITS.dinnersPerWeek, defaults.dinnersPerWeek),
    includeBreakfastLunch: typeof raw.includeBreakfastLunch === 'boolean' ? raw.includeBreakfastLunch : defaults.includeBreakfastLunch,
    diet: dietIds.includes(raw.diet) ? raw.diet : defaults.diet,
    allergens: Array.isArray(raw.allergens) ? [...new Set(raw.allergens.filter((a) => allergenIds.includes(a)))] : [],
    dislikes: parseDislikes(raw.dislikes),
    weeklyBudget: budget !== null && budget >= LIMITS.weeklyBudget.min && budget <= LIMITS.weeklyBudget.max ? budget : null,
    maxCookingTimeWeekday: COOKING_TIME_OPTIONS.includes(raw.maxCookingTimeWeekday) ? raw.maxCookingTimeWeekday : defaults.maxCookingTimeWeekday,
    favoriteCuisines: Array.isArray(raw.favoriteCuisines) ? [...new Set(raw.favoriteCuisines.filter((c) => cuisineIds.includes(c)))] : [],
    priorities: {
      cheap: clampInt(priorities.cheap, LIMITS.priority, defaults.priorities.cheap),
      healthy: clampInt(priorities.healthy, LIMITS.priority, defaults.priorities.healthy),
      variety: clampInt(priorities.variety, LIMITS.priority, defaults.priorities.variety),
    },
  };
}

/**
 * Controleert de invoer van het weekbudget en geeft een foutmelding in gewone taal,
 * of `null` als alles goed is. `text` is wat de gebruiker letterlijk typte.
 */
export function budgetError(text) {
  if (typeof text !== 'string' || text.trim() === '') return 'Vul je weekbudget in, bijvoorbeeld 75.';
  const amount = parseEuroAmount(text);
  if (amount === null) return 'Dit is geen geldig bedrag. Bijvoorbeeld: 75 of 75,50';
  const { min, max } = LIMITS.weeklyBudget;
  if (amount < min || amount > max) return `Kies een bedrag tussen € ${min} en € ${max}.`;
  return null;
}

/** Wat ontbreekt er nog voordat de planner een menu kan maken? Lege lijst = compleet. */
export function missingFields(profile) {
  const missing = [];
  if (profile.weeklyBudget === null) missing.push('weekbudget');
  return missing;
}

// ---- opslaan en laden ----

export const PROFILE_KEY = 'profiel';
export const PROFILE_VERSION = 1;

/**
 * Laadt het profiel uit de opslag (zie storage.js).
 * `exists` is false als de gebruiker nog nooit iets heeft opgeslagen.
 */
export function loadProfile(store) {
  const result = store.load(PROFILE_KEY, PROFILE_VERSION);
  return {
    profile: normalizeProfile(result?.data),
    savedAt: result?.savedAt ?? null,
    exists: result !== null,
  };
}

/** Slaat het profiel op. Geeft true bij succes. */
export function saveProfile(store, profile) {
  return store.save(PROFILE_KEY, PROFILE_VERSION, normalizeProfile(profile));
}

/** Wist het opgeslagen profiel. */
export function clearProfile(store) {
  store.remove(PROFILE_KEY);
}

// ---- hulpfuncties (alleen binnen dit bestand) ----

function round2(n) {
  return Math.round(n * 100) / 100;
}

function clampInt(value, { min, max }, fallback) {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
