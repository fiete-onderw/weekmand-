// Controleert de databestanden (recepten, ingrediënten, basisproducten) op fouten.
import { describe, it, expect } from 'vitest';
import ingredients from '../src/data/ingredients.json';
import recipes from '../src/data/recipes.json';
import basics from '../src/data/basics.json';
import { CUISINES, DEPARTMENTS, MAIN_GROUPS, INGREDIENT_TAGS } from '../src/data/constants.js';
import { ALLERGENS } from '../src/profile.js';
import { dietsFor, allergensFor } from '../src/planner/rules.js';

const byId = Object.fromEntries(ingredients.map((i) => [i.id, i]));
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const allergenIds = ALLERGENS.map((a) => a.id);

describe('ingredients.json', () => {
  it('heeft unieke, geldige ids', () => {
    const ids = ingredients.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id, id).toMatch(ID_RE);
  });

  it.each(ingredients.map((i) => [i.id, i]))('%s is compleet en geldig', (id, ing) => {
    expect(typeof ing.name).toBe('string');
    expect(DEPARTMENTS.map((d) => d.id)).toContain(ing.department);
    expect(['g', 'ml', 'stuk']).toContain(ing.unit);
    for (const t of ing.tags) expect(INGREDIENT_TAGS).toContain(t);
    for (const a of ing.allergens) expect(allergenIds).toContain(a);
    expect(typeof ing.pantry).toBe('boolean');
    expect(ing.search.length, `${id}: zoektermen`).toBeGreaterThan(0);
    expect(ing.pack, `${id}: pack`).toBeGreaterThan(0);
    if (ing.unit === 'stuk') expect(ing.unitWeight, `${id}: unitWeight nodig bij stuks`).toBeGreaterThan(0);
    if (ing.unitWeight !== undefined) expect(ing.unitWeight).toBeGreaterThan(0);
    if (ing.tags.includes('pork')) expect(ing.tags).toContain('meat');
  });
});

describe('recipes.json', () => {
  it('bevat minstens 60 recepten met unieke ids', () => {
    expect(recipes.length).toBeGreaterThanOrEqual(60);
    expect(new Set(recipes.map((r) => r.id)).size).toBe(recipes.length);
  });

  it.each(recipes.map((r) => [r.id, r]))('%s is geldig en consistent', (id, r) => {
    expect(r.id).toMatch(ID_RE);
    expect(CUISINES.map((c) => c.id)).toContain(r.cuisine);
    expect(MAIN_GROUPS).toContain(r.main);
    expect(r.servings).toBe(4);
    expect(Number.isInteger(r.time) && r.time >= 5 && r.time <= 120).toBe(true);
    expect(r.steps.length).toBeGreaterThanOrEqual(2);
    for (const { id: ingId, amount } of r.ingredients) {
      expect(byId[ingId], `${id}: onbekend ingrediënt ${ingId}`).toBeDefined();
      expect(amount).toBeGreaterThan(0);
    }
    // Dieetlabels en allergenen moeten kloppen met de ingrediënten.
    expect([...r.diets].sort(), `${id}: diëten`).toEqual(dietsFor(r, byId).sort());
    expect([...r.allergens].sort(), `${id}: allergenen`).toEqual(allergensFor(r, byId));
  });

  it('heeft genoeg keuze per keuken, dieet en kooktijd', () => {
    for (const c of CUISINES) {
      expect(recipes.filter((r) => r.cuisine === c.id).length, c.id).toBeGreaterThanOrEqual(2);
    }
    const count = (diet) => recipes.filter((r) => r.diets.includes(diet)).length;
    expect(count('vegetarisch')).toBeGreaterThanOrEqual(12);
    expect(count('veganistisch')).toBeGreaterThanOrEqual(7);
    expect(count('pescotarisch')).toBeGreaterThanOrEqual(16);
    expect(count('halal')).toBeGreaterThanOrEqual(28);
    expect(recipes.filter((r) => r.time <= 30).length).toBeGreaterThanOrEqual(36);
    // Genoeg snelle recepten, zodat de kooktijdkeuzes 15 en 20 min ook een volle week opleveren.
    const quick = (max, diet) => recipes.filter((r) => r.time <= max && r.diets.includes(diet)).length;
    expect(quick(15, 'alles')).toBeGreaterThanOrEqual(8);
    expect(quick(20, 'alles')).toBeGreaterThanOrEqual(22);
    expect(quick(20, 'vegetarisch')).toBeGreaterThanOrEqual(10);
    expect(quick(20, 'veganistisch')).toBeGreaterThanOrEqual(6);
    expect(quick(20, 'pescotarisch')).toBeGreaterThanOrEqual(13);
  });
});

describe('basics.json', () => {
  it('verwijst naar bestaande ingrediënten', () => {
    for (const b of basics) {
      expect(byId[b.ingredient], b.ingredient).toBeDefined();
      expect(b.perAdultPerWeek).toBeGreaterThan(0);
      if (b.alt) expect(byId[b.alt], b.alt).toBeDefined();
    }
  });
});
