// Tests voor eigen keuzes en eigen prijzen (alleen logica, geen scherm).
import { describe, it, expect } from 'vitest';
import { parseOwnPrice, setOwnPrice, clearOwnPrice, setProductChoice, storePriceChanged, OVERRIDE_MIGRATIONS, OVERRIDES_VERSION } from '../src/list/userPrices.js';
import { createPriceIndex, priceStatus } from '../src/list/pricing.js';
import { createStore, createMemoryBackend } from '../src/storage.js';
import { createAppState } from '../src/state.js';

const CHAIN = {
  id: 'jumbo',
  name: 'Jumbo',
  base: 'https://example.test/',
  lastChanged: '2026-12-01',
  products: {
    kipfilet: [{ n: 'Kipfilet 300 g', s: '300 g', p: 3.49, a: 300, c: 2, l: 'kip300' }, { n: 'Kipfilet 1 kg', s: '1 kg', p: 8.99, a: 1000, c: 2, l: 'kip1000' }],
  },
};
const today = new Date('2026-12-08T12:00:00');

describe('eigen prijs invoeren', () => {
  it('accepteert Nederlandse notatie tussen € 0 en € 100', () => {
    expect(parseOwnPrice('2,49')).toEqual({ value: 2.49 });
    expect(parseOwnPrice('€ 12')).toEqual({ value: 12 });
    expect(parseOwnPrice('99,99')).toEqual({ value: 99.99 });
  });

  it('weigert lege, ongeldige en te hoge of te lage bedragen', () => {
    expect(parseOwnPrice('').error).toMatch(/Vul een prijs in/);
    expect(parseOwnPrice('abc').error).toMatch(/geen geldig bedrag/);
    expect(parseOwnPrice('0').error).toMatch(/groter dan € 0/);
    expect(parseOwnPrice('100').error).toMatch(/kleiner dan € 100/);
    expect(parseOwnPrice('-3').error).toBeDefined();
  });
});

describe('eigen prijs in de prijsindex', () => {
  const index0 = createPriceIndex({ chains: [CHAIN], today });
  const store = index0.best('kipfilet', 600); // 2 × 300 g = € 6,98

  it('telt mee in het totaal (per verpakking × aantal) en krijgt status "eigen"', () => {
    const overrides = setOwnPrice({}, 'kipfilet', { amount: 2.99, option: store, date: '2026-12-08' });
    const index = createPriceIndex({ chains: [CHAIN], overrides, today });
    const best = index.best('kipfilet', 600);
    expect(best.cost).toBeCloseTo(5.98);
    expect(best.ownPrice).toEqual({ amount: 2.99, date: '2026-12-08' });
    expect(best.storeOption.cost).toBeCloseTo(6.98);
    expect(priceStatus(best)).toBe('eigen');
    expect(index.unitPrice('kipfilet').value).toBeCloseTo(2.99 / 300); // ook in de menuplanner
  });

  it('meldt het als de winkelprijs later anders is', () => {
    const overrides = setOwnPrice({}, 'kipfilet', { amount: 2.99, option: store });
    const cheaper = { ...CHAIN, products: { kipfilet: [{ ...CHAIN.products.kipfilet[0], p: 3.19 }, CHAIN.products.kipfilet[1]] } };
    const best = createPriceIndex({ chains: [cheaper], overrides, today }).best('kipfilet', 600);
    expect(best.storePriceNow).toBe(3.19);
    expect(storePriceChanged(overrides.kipfilet.price, { cand: { l: 'kip300', p: 3.49 } })).toBeNull();
  });

  it('terug naar winkelprijs haalt alleen de eigen prijs weg, niet de productkeuze', () => {
    let overrides = setProductChoice({}, 'kipfilet', { chainId: 'jumbo', cand: { l: 'kip1000' } });
    overrides = setOwnPrice(overrides, 'kipfilet', { amount: 7.5, option: store });
    overrides = clearOwnPrice(overrides, 'kipfilet');
    expect(overrides).toEqual({ kipfilet: { product: { chainId: 'jumbo', l: 'kip1000' } } });
    const best = createPriceIndex({ chains: [CHAIN], overrides, today }).best('kipfilet', 600);
    expect(best.userChoice).toBe(true);
    expect(best.ownPrice).toBeUndefined();
    expect(clearOwnPrice(clearOwnPrice(overrides, 'kipfilet'), 'x')).toEqual(overrides);
    expect(setProductChoice(overrides, 'kipfilet', null)).toEqual({});
  });

  it('werkt ook zonder product (geschatte prijs wordt eigen totaalprijs)', () => {
    const fallbackIndex = createPriceIndex({ chains: [], fallback: { ui: 0.2 }, overrides: setOwnPrice({}, 'ui', { amount: 1.5, option: null }), today });
    const best = fallbackIndex.best('ui', 3);
    expect(best.cost).toBe(1.5);
    expect(best.estimated).toBe(false);
    expect(priceStatus(best)).toBe('eigen');
  });
});

describe('opslag en migratie', () => {
  it('zet oude productkeuzes (versie 1) om naar versie 2', () => {
    expect(OVERRIDE_MIGRATIONS[1]({ kip: { chainId: 'jumbo', l: 'x' }, kapot: null })).toEqual({ kip: { product: { chainId: 'jumbo', l: 'x' } } });
  });

  it('state leest versie 1 uit de opslag en bewaart hem als versie 2', () => {
    const backend = createMemoryBackend();
    const store = createStore(backend);
    store.save('productkeuzes', 1, { kipfilet: { chainId: 'jumbo', l: 'kip1000' } });
    const state = createAppState(store);
    expect(state.getOverrides()).toEqual({ kipfilet: { product: { chainId: 'jumbo', l: 'kip1000' } } });
    expect(JSON.parse(backend.getItem('weekmand:productkeuzes')).version).toBe(OVERRIDES_VERSION);
  });
});
