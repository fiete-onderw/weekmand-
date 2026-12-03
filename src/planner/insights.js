// Inzicht voor het profielscherm: hoeveel recepten passen bij de keuzes van de gebruiker?
// Zo zie je vóór het plannen al dat bijvoorbeeld "15 minuten" weinig keuze geeft.
import { createContext, exclusionReason } from './planner.js';
import { dislikedIn } from './rules.js';
import { COOKING_TIME_OPTIONS } from '../profile.js';

export function profileInsights(recipes, ingredients, profile) {
  const ctx = createContext({ recipes, ingredients, profile });
  // Dag 6 (zondag) heeft geen kooktijdgrens: zo tellen we alleen dieet, allergie en niet lusten.
  const fits = recipes.filter((r) => !exclusionReason(r, 6, ctx));
  const byTime = Object.fromEntries(
    COOKING_TIME_OPTIONS.map((t) => [String(t), fits.filter((r) => t === null || r.time <= t).length]),
  );
  return {
    total: recipes.length,
    fits: fits.length,
    weekday: byTime[String(profile.maxCookingTimeWeekday)],
    byTime,
    dislikeHits: profile.dislikes.map((word) => ({
      word,
      count: recipes.filter((r) => dislikedIn(r, ctx.ingredientsById, [word])).length,
    })),
  };
}
