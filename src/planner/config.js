// ============================================================================
//  INSTELLINGEN VAN DE MENUPLANNER — hier mag je mee spelen!
// ============================================================================
// Elk recept krijgt per dag een score. Het recept met de hoogste score wint.
// Positieve gewichten geven pluspunten, negatieve geven minpunten.
// Na een wijziging: `npm test` draaien om te zien of alles nog werkt.

export const PLANNER_CONFIG = {
  /** Een kind eet ongeveer een halve portie. */
  childPortion: 0.5,

  /** Op deze dagen (0 = maandag … 4 = vrijdag) geldt de maximale kooktijd uit het profiel. */
  weekdays: [0, 1, 2, 3, 4],

  weights: {
    /** Goedkoop: × de stand van het schuifje "Zo goedkoop mogelijk" (0-4) × hoe goedkoop (−1 tot +1). */
    cheap: 3,

    /** Gezond: × de stand van het schuifje "Gezond" (0-4) × gezondheidsscore (−1 tot +1). */
    healthy: 2.5,

    /** Restjes opmaken: per ingrediënt waarvan nog iets over is van een eerdere dag. */
    leftover: 6,

    /** Ingrediënt dat deze week al gekocht wordt (minder verschillende producten). */
    sharedIngredient: 0.75,

    /** Gerecht uit een van je favoriete keukens. */
    favoriteCuisine: 5,

    /** Zelfde hoofdingrediënt (bijv. kip) als de dag ervoor of erna. */
    repeatMain: -10,

    /** Zelfde keuken als de dag ervoor of erna. */
    repeatCuisine: -5,

    /** Per keer dat dit hoofdingrediënt al eerder in de week voorkomt. */
    mainInWeek: -2.5,

    /** Extra herhalingsstraf per stand van het schuifje "Afwisselend" (0-4). */
    varietyBoost: 0.25,

    /** Toeval, zodat "Nieuw menu" ook echt iets anders oplevert. */
    randomness: 1.5,
  },

  /** Gezondheid: zoveel gram groente per persoon telt als 0, en +100 g telt als +1. */
  vegetableBaseline: 150,

  /** Bewerkt vlees (rookworst, spek) kost zoveel gezondheidspunten (op de schaal −1 tot +1). */
  processedPenalty: 0.5,

  /** Een restje telt pas mee als het minstens zo'n deel van de verpakking is. */
  minLeftoverShare: 0.2,

  /** Budget: maximaal zoveel ruilrondes om onder het budget te komen. */
  maxBudgetSwaps: 14,
};
