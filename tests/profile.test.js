import { describe, it, expect } from 'vitest';
import {
  createDefaultProfile,
  parseEuroAmount,
  parseDislikes,
  normalizeProfile,
  budgetError,
  missingFields,
  loadProfile,
  saveProfile,
} from '../src/profile.js';
import { createStore, createMemoryBackend } from '../src/storage.js';

describe('parseEuroAmount', () => {
  it('leest gewone en Nederlandse bedragen', () => {
    expect(parseEuroAmount('75')).toBe(75);
    expect(parseEuroAmount('75,50')).toBe(75.5);
    expect(parseEuroAmount('75.50')).toBe(75.5);
    expect(parseEuroAmount('€ 80')).toBe(80);
    expect(parseEuroAmount(' 1.250,00 ')).toBe(1250);
    expect(parseEuroAmount(42)).toBe(42);
  });

  it('geeft null bij onzin', () => {
    expect(parseEuroAmount('')).toBeNull();
    expect(parseEuroAmount('abc')).toBeNull();
    expect(parseEuroAmount('7,5,0')).toBeNull();
    expect(parseEuroAmount('-20')).toBeNull();
    expect(parseEuroAmount(undefined)).toBeNull();
    expect(parseEuroAmount(NaN)).toBeNull();
  });
});

describe('parseDislikes', () => {
  it('splitst op komma, puntkomma en nieuwe regel, maakt klein en ontdubbelt', () => {
    expect(parseDislikes('Champignons, koriander;spruitjes\nchampignons, ,')).toEqual([
      'champignons',
      'koriander',
      'spruitjes',
    ]);
  });

  it('accepteert ook een bestaande lijst', () => {
    expect(parseDislikes(['Ui', 'ui', 'Knoflook'])).toEqual(['ui', 'knoflook']);
  });

  it('geeft een lege lijst bij niets', () => {
    expect(parseDislikes('')).toEqual([]);
    expect(parseDislikes(null)).toEqual([]);
  });
});

describe('createDefaultProfile', () => {
  it('heeft 7 avondmaaltijden en geen budget als standaard', () => {
    const p = createDefaultProfile();
    expect(p.dinnersPerWeek).toBe(7);
    expect(p.weeklyBudget).toBeNull();
  });

  it('geeft elke keer een nieuw object (geen gedeelde lijsten)', () => {
    const a = createDefaultProfile();
    a.allergens.push('ei');
    expect(createDefaultProfile().allergens).toEqual([]);
  });
});

describe('normalizeProfile', () => {
  it('maakt van kapotte data een geldig standaardprofiel', () => {
    expect(normalizeProfile(null)).toEqual(createDefaultProfile());
    expect(normalizeProfile('onzin')).toEqual(createDefaultProfile());
  });

  it('zet getallen binnen de grenzen', () => {
    const p = normalizeProfile({ adults: 0, children: 99, dinnersPerWeek: 10 });
    expect(p.adults).toBe(1);
    expect(p.children).toBe(12);
    expect(p.dinnersPerWeek).toBe(7);
  });

  it('gooit onbekende diëten en allergenen weg', () => {
    const p = normalizeProfile({ diet: 'carnivoor', allergens: ['ei', 'kryptoniet', 'ei'] });
    expect(p.diet).toBe('alles');
    expect(p.allergens).toEqual(['ei']);
  });

  it('vult ontbrekende velden aan met standaardwaarden (bijv. oude opgeslagen data)', () => {
    const p = normalizeProfile({ adults: 3 });
    expect(p.adults).toBe(3);
    expect(p.priorities).toEqual({ cheap: 2, healthy: 2, variety: 2 });
    expect(p.maxCookingTimeWeekday).toBe(30);
  });

  it('accepteert "geen limiet" (null) als kooktijd', () => {
    expect(normalizeProfile({ maxCookingTimeWeekday: null }).maxCookingTimeWeekday).toBeNull();
    expect(normalizeProfile({ maxCookingTimeWeekday: 17 }).maxCookingTimeWeekday).toBe(30);
  });

  it('accepteert alleen een budget binnen de grenzen', () => {
    expect(normalizeProfile({ weeklyBudget: '85,50' }).weeklyBudget).toBe(85.5);
    expect(normalizeProfile({ weeklyBudget: 1 }).weeklyBudget).toBeNull();
    expect(normalizeProfile({ weeklyBudget: 'veel' }).weeklyBudget).toBeNull();
  });
});

describe('budgetError', () => {
  it('geeft een duidelijke melding bij lege of foute invoer', () => {
    expect(budgetError('')).toBe('Vul je weekbudget in, bijvoorbeeld 75.');
    expect(budgetError('abc')).toMatch(/geen geldig bedrag/);
    expect(budgetError('2')).toMatch(/tussen/);
  });

  it('geeft null bij een goed bedrag', () => {
    expect(budgetError('75,50')).toBeNull();
  });
});

describe('missingFields', () => {
  it('meldt een ontbrekend budget', () => {
    expect(missingFields(createDefaultProfile())).toEqual(['weekbudget']);
    expect(missingFields({ ...createDefaultProfile(), weeklyBudget: 80 })).toEqual([]);
  });
});

describe('loadProfile / saveProfile', () => {
  it('geeft een standaardprofiel als er nog niets is opgeslagen', () => {
    const store = createStore(createMemoryBackend());
    const result = loadProfile(store);
    expect(result.exists).toBe(false);
    expect(result.profile).toEqual(createDefaultProfile());
  });

  it('bewaart en herlaadt een profiel', () => {
    const store = createStore(createMemoryBackend());
    const profile = { ...createDefaultProfile(), adults: 1, children: 2, diet: 'halal', weeklyBudget: 95 };
    expect(saveProfile(store, profile)).toBe(true);

    const result = loadProfile(store);
    expect(result.exists).toBe(true);
    expect(result.profile).toEqual(profile);
    expect(result.savedAt).toEqual(expect.any(String));
  });
});
