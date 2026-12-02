// Vaste lijsten die door de hele app gedeeld worden (profiel, recepten, planner, lijst).

/**
 * Keukens. Indeling gebaseerd op hoe Allerhande (AH) recepten groepeert,
 * samengevoegd tot groepen waar genoeg recepten in zitten.
 * Let op: "Indisch" (Indonesisch-Nederlands) is iets anders dan "Indiaas" (India).
 */
export const CUISINES = [
  { id: 'hollands', label: 'Hollands' },
  { id: 'italiaans', label: 'Italiaans' },
  { id: 'mediterraan', label: 'Mediterraan', hint: 'Grieks, Spaans, Frans' },
  { id: 'midden-oosters', label: 'Midden-Oosters', hint: 'ook Turks en Marokkaans' },
  { id: 'indiaas', label: 'Indiaas' },
  { id: 'indisch', label: 'Indisch', hint: 'Indonesisch, zoals nasi en sajoe' },
  { id: 'surinaams', label: 'Surinaams' },
  { id: 'chinees', label: 'Chinees' },
  { id: 'thais', label: 'Thais' },
  { id: 'japans', label: 'Japans & Koreaans' },
  { id: 'mexicaans', label: 'Mexicaans' },
];

/** Afdelingen in de supermarkt, in de volgorde waarin je ze meestal tegenkomt. */
export const DEPARTMENTS = [
  { id: 'groente-fruit', label: 'Groente & fruit' },
  { id: 'brood', label: 'Brood' },
  { id: 'vlees-vis', label: 'Vlees & vis' },
  { id: 'zuivel', label: 'Zuivel, kaas & eieren' },
  { id: 'droog', label: 'Houdbaar (droog, blik, pot)' },
  { id: 'diepvries', label: 'Diepvries' },
  { id: 'overig', label: 'Overig' },
];

/**
 * Hoofdingrediënt-groepen, voor de straf op herhaling
 * (bijv. geen kip twee dagen achter elkaar).
 */
export const MAIN_GROUPS = ['kip', 'rund', 'varken', 'gehakt', 'vis', 'schaaldieren', 'peulvruchten', 'tofu', 'ei', 'kaas', 'groente'];

/**
 * Labels op ingrediënten waarmee de planner diëten afleidt.
 * - meat: alle vlees (ook kip). pork: varkensvlees. fish / shellfish: vis / schaal- en schelpdieren.
 * - dairy: zuivel van dieren. egg: ei. honey: honing. alcohol: wijn, bier e.d. gelatin: gelatine.
 * - processed: bewerkt vlees (rookworst, spek); telt negatief bij "gezond".
 */
export const INGREDIENT_TAGS = ['meat', 'pork', 'fish', 'shellfish', 'dairy', 'egg', 'honey', 'alcohol', 'gelatin', 'processed'];

/** Welke labels per dieet NIET mogen. */
export const DIET_FORBIDDEN_TAGS = {
  alles: [],
  vegetarisch: ['meat', 'pork', 'fish', 'shellfish', 'gelatin'],
  veganistisch: ['meat', 'pork', 'fish', 'shellfish', 'gelatin', 'dairy', 'egg', 'honey'],
  pescotarisch: ['meat', 'pork', 'gelatin'],
  halal: ['pork', 'alcohol', 'gelatin'],
};
