import { describe, it, expect } from 'vitest';
import { parseSize, toIngredientUnits, normalizeName, nameMatches, findCandidates } from '../src/matching/match.js';
import { chainForTags, groupStores, buildQuery, geocode, findNearby, permissionHelp, NearbyError } from '../src/stores/nearby.js';
import { decideLastChanged, fallbackPrices, displayName, chainHash, pickNewest, previousCheckjebon } from '../scripts/prepare-lib.mjs';
import { formatAmount, freshness } from '../src/format.js';
import { normalizeProfile } from '../src/profile.js';

describe('parseSize', () => {
  it.each([
    ['500 g', 500, 'g'],
    ['Per 250 g', 250, 'g'],
    ['250 gram', 250, 'g'],
    ['1 kg', 1000, 'g'],
    ['1,5 liter', 1500, 'ml'],
    ['0,75 l', 750, 'ml'],
    ['2 x 330 ml', 660, 'ml'],
    ['ca. 805 g', 805, 'g'],
    ['per stuk', 1, 'stuk'],
    ['Per 3 st', 3, 'stuk'],
    ['500GR', 500, 'g'],
    ['75 cl', 750, 'ml'],
    ['per kilo', 1000, 'g'],
  ])('%s → %s %s', (text, amount, unit) => {
    expect(parseSize(text)).toEqual({ amount, unit });
  });

  it('leest de maat uit de naam als het maatveld leeg is', () => {
    expect(parseSize('', 'Aldelis Kipfilet 155 g')).toEqual({ amount: 155, unit: 'g' });
  });

  it('geeft null als er geen maat te vinden is', () => {
    expect(parseSize('', 'Bloemkool')).toBeNull();
    expect(parseSize('6 wasbeurten')).toBeNull();
  });
});

describe('matching', () => {
  const ui = { id: 'ui', unit: 'stuk', unitWeight: 100, search: [' ui ', ' uien '], exclude: ['soep'] };

  it('" ui " vindt geen "fruit" of "uitjes"', () => {
    expect(nameMatches(normalizeName('Fruit mix'), ui)).toBeNull();
    expect(nameMatches(normalizeName('Zilveruitjes'), ui)).toBeNull();
    expect(nameMatches(normalizeName('AH Uien 1 kg'), ui)).toBe(' uien ');
    expect(nameMatches(normalizeName('Uiensoep'), ui)).toBeNull();
  });

  it('rekent stuks en gram om met unitWeight', () => {
    expect(toIngredientUnits({ amount: 1000, unit: 'g' }, ui)).toBe(10);
    expect(toIngredientUnits({ amount: 2, unit: 'stuk' }, { unit: 'g', unitWeight: 800 })).toBe(1600);
    expect(toIngredientUnits({ amount: 1, unit: 'stuk' }, { unit: 'g' })).toBeNull();
  });

  it('slaat nep-prijzen over en zet zekere, goedkope matches voorop', () => {
    const products = [
      { n: 'Uien', s: '1 kg', p: 1.29, l: 'a' },
      { n: 'Uien', s: '', p: 0.01, l: 'nep' },
      { n: 'Rode uien biologisch verpakt extra special', s: '500 g', p: 1.49, l: 'b' },
      { n: 'Uien', s: '3 kg', p: 2.99, l: 'c' },
    ];
    const cands = findCandidates(ui, products);
    expect(cands.map((c) => c.l)).toEqual(['c', 'a', 'b']);
    expect(cands[0].a).toBe(30);
  });
});

describe('winkels in de buurt', () => {
  it('herkent ketens aan merk of naam', () => {
    expect(chainForTags({ brand: 'Albert Heijn' })).toBe('ah');
    expect(chainForTags({ name: 'PLUS Jansen' })).toBe('plus');
    expect(chainForTags({ name: 'Spar City' })).toBe('spar');
    expect(chainForTags({ name: 'Toko Ramee' })).toBeNull();
  });

  it('groepeert per keten met het dichtstbijzijnde filiaal', () => {
    const here = { lat: 52.0, lon: 5.0 };
    const groups = groupStores(
      [
        { lat: 52.01, lon: 5.0, tags: { brand: 'Jumbo', name: 'Jumbo Ver' } },
        { lat: 52.001, lon: 5.0, tags: { brand: 'Jumbo', name: 'Jumbo Dichtbij' } },
        { center: { lat: 52.005, lon: 5.0 }, tags: { name: 'Lidl' } },
      ],
      here,
    );
    expect(groups.map((g) => g.chainId)).toEqual(['jumbo', 'lidl']);
    expect(groups[0]).toMatchObject({ name: 'Jumbo Dichtbij', count: 2 });
  });

  const json = (body, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) });

  it('zet een postcode om naar een plek', async () => {
    let asked = '';
    const pos = await geocode('3511 AB', (url) => ((asked = url), json([{ lat: '52.09', lon: '5.12' }])));
    expect(pos).toEqual({ lat: 52.09, lon: 5.12 });
    expect(asked).toContain('countrycodes=nl');
    expect(asked).toContain('3511%20AB');
  });

  it('geeft een duidelijke melding als een postcode niet bestaat of te kort is', async () => {
    await expect(geocode('0000 XX', () => json([]))).rejects.toMatchObject({ kind: 'notfound' });
    await expect(geocode('ab', () => json([]))).rejects.toBeInstanceOf(NearbyError);
  });

  it('probeert OpenStreetMap nog een keer als de server druk is', async () => {
    let calls = 0;
    const fetchFn = () => (++calls === 1 ? json({}, false) : json({ elements: [{ lat: 52, lon: 5, tags: { brand: 'Lidl' } }] }));
    const stores = await findNearby({ lat: 52, lon: 5 }, fetchFn, 0);
    expect(calls).toBe(2);
    expect(stores[0].chainId).toBe('lidl');
  });

  it('meldt het netjes als OpenStreetMap twee keer niet reageert', async () => {
    await expect(findNearby({ lat: 52, lon: 5 }, () => Promise.reject(new Error('offline')), 0)).rejects.toMatchObject({ kind: 'network' });
  });

  it('geeft uitleg per soort toestel', () => {
    expect(permissionHelp('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)').join(' ')).toMatch(/Locatievoorzieningen/);
    expect(permissionHelp('Mozilla/5.0 (Linux; Android 15) Chrome/130').join(' ')).toMatch(/Machtigingen/);
    expect(permissionHelp('Mozilla/5.0 (Windows NT 10.0)').join(' ')).toMatch(/webadres/);
  });

  it('stuurt alleen een afgeronde locatie mee', () => {
    expect(buildQuery({ lat: 52.123456, lon: 4.987654 })).toContain('around:3000,52.123,4.988');
  });
});

describe('dataverwerking', () => {
  it('houdt de oude datum als de prijzen niet veranderd zijn', () => {
    const previous = { hash: 'abc', lastChanged: '2025-11-13' };
    expect(decideLastChanged({ hash: 'abc', previous, today: '2026-12-02' })).toBe('2025-11-13');
    expect(decideLastChanged({ hash: 'xyz', previous, today: '2026-12-02' })).toBe('2026-12-02');
    expect(decideLastChanged({ hash: 'xyz', previous: null, today: '2026-12-02' })).toBeNull();
  });

  it('hash verandert alleen als prijzen of producten veranderen', () => {
    const a = [{ n: 'X', l: 'x', p: 1 }];
    expect(chainHash(a)).toBe(chainHash([{ n: 'andere naam', l: 'x', p: 1 }]));
    expect(chainHash(a)).not.toBe(chainHash([{ n: 'X', l: 'x', p: 2 }]));
  });

  it('schatting = mediaan van de goedkoopste prijs per keten', () => {
    const file = (p) => ({ products: { rijst: [{ a: 1000, p, c: 2 }] } });
    expect(fallbackPrices([{ id: 'rijst' }], [file(1), file(2), file(3)]).rijst).toBeCloseTo(0.002);
  });

  it('kiest per keten de bron met de nieuwste prijsdatum', () => {
    const p = [{ n: 'x', l: 'x', p: 1, s: '' }];
    const cj = { kind: 'checkjebon', date: '2025-11-13', products: p };
    const today = { kind: 'scraper', date: '2026-12-08', products: p };
    const earlier = { kind: 'scraper', date: '2026-12-01', products: p };
    expect(pickNewest([today, earlier, cj])).toBe(today);
    expect(pickNewest([null, earlier, cj])).toBe(earlier);
    expect(pickNewest([null, null, { ...cj, date: null }])).toMatchObject({ kind: 'checkjebon' });
    expect(pickNewest([{ ...today, products: [] }, cj])).toBe(cj); // lege scraperrun telt niet
    const fresh = { kind: 'checkjebon', date: '2026-12-08', products: p };
    expect(pickNewest([{ ...today }, fresh])).toMatchObject({ kind: 'scraper' }); // gelijk: eerste wint
  });

  it('leest de Checkjebon-versheid uit oud en nieuw formaat', () => {
    expect(previousCheckjebon({ hash: 'a', lastChanged: '2025-01-01' })).toEqual({ hash: 'a', lastChanged: '2025-01-01' });
    expect(previousCheckjebon({ hash: 'b', lastChanged: '2026-12-08', checkjebon: { hash: 'a', lastChanged: '2025-01-01' } })).toEqual({ hash: 'a', lastChanged: '2025-01-01' });
    expect(previousCheckjebon(undefined)).toBeNull();
  });

  it('maakt nette ketennamen', () => {
    expect(displayName({ c: 'Lidl (via boodschaapje.nl)' })).toBe('Lidl');
  });
});

describe('opmaak', () => {
  it('maakt hoeveelheden leesbaar', () => {
    expect(formatAmount(1250, 'g')).toBe('1,3 kg');
    expect(formatAmount(347, 'g')).toBe('350 g');
    expect(formatAmount(2.3, 'stuk')).toBe('2½ stuks');
    expect(formatAmount(0.4, 'stuk')).toBe('½ stuk');
    expect(formatAmount(1500, 'ml')).toBe('1,5 liter');
  });

  it('bepaalt de versheid van prijzen', () => {
    const today = new Date('2026-12-02T12:00:00');
    expect(freshness({ productCount: 10, lastChanged: '2026-11-30' }, today).level).toBe('actueel');
    expect(freshness({ productCount: 10, lastChanged: '2026-10-20' }, today).level).toBe('oud');
    expect(freshness({ productCount: 10, lastChanged: '2024-07-17' }, today).level).toBe('verouderd');
    expect(freshness({ productCount: 0, lastChanged: null }, today).level).toBe('leeg');
  });
});

describe('profiel: favoriete keukens', () => {
  it('bewaart alleen bekende keukens', () => {
    expect(normalizeProfile({ favoriteCuisines: ['thais', 'marsiaans', 'thais'] }).favoriteCuisines).toEqual(['thais']);
  });
});
