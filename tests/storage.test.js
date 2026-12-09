import { describe, it, expect } from 'vitest';
import { createStore, createMemoryBackend } from '../src/storage.js';

describe('createStore', () => {
  it('slaat op en laadt terug', () => {
    const store = createStore(createMemoryBackend());
    expect(store.save('test', 1, { a: 1 })).toBe(true);
    expect(store.load('test', 1).data).toEqual({ a: 1 });
  });

  it('geeft null als er niets is opgeslagen', () => {
    const store = createStore(createMemoryBackend());
    expect(store.load('bestaat-niet', 1)).toBeNull();
  });

  it('negeert data met een ander versienummer', () => {
    const store = createStore(createMemoryBackend());
    store.save('test', 1, { a: 1 });
    expect(store.load('test', 2)).toBeNull();
  });

  it('zet een oudere versie om met een migratie en bewaart de nieuwe versie', () => {
    const backend = createMemoryBackend();
    const store = createStore(backend);
    store.save('keuzes', 1, { kip: 'a' });
    const migrate = { 1: (old) => Object.fromEntries(Object.entries(old).map(([k, v]) => [k, { product: v }])) };
    expect(store.load('keuzes', 2, { migrate }).data).toEqual({ kip: { product: 'a' } });
    expect(JSON.parse(backend.getItem('weekmand:keuzes')).version).toBe(2); // meteen opgeslagen
    expect(store.load('keuzes', 2).data).toEqual({ kip: { product: 'a' } }); // daarna zonder migratie
  });

  it('geeft null als er geen migratie is voor een oude versie', () => {
    const store = createStore(createMemoryBackend());
    store.save('keuzes', 1, {});
    expect(store.load('keuzes', 3, { migrate: { 1: (d) => d } })).toBeNull(); // 2 → 3 ontbreekt
  });

  it('negeert kapotte JSON in plaats van te crashen', () => {
    const backend = createMemoryBackend();
    backend.setItem('weekmand:test', '{dit is geen json');
    expect(createStore(backend).load('test', 1)).toBeNull();
  });

  it('geeft false als opslaan mislukt (bijv. opslag vol)', () => {
    const fullBackend = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(createStore(fullBackend).save('test', 1, { a: 1 })).toBe(false);
  });

  it('werkt zonder opslag (privémodus) maar meldt dat het niet blijvend is', () => {
    const store = createStore(null);
    expect(store.isPersistent).toBe(false);
    expect(store.save('test', 1, 'x')).toBe(true);
    expect(store.load('test', 1).data).toBe('x');
  });

  it('verwijdert data', () => {
    const store = createStore(createMemoryBackend());
    store.save('test', 1, 'x');
    store.remove('test');
    expect(store.load('test', 1)).toBeNull();
  });
});
