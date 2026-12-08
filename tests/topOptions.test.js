import { describe, it, expect } from 'vitest';
import { topOptions } from '../src/list/topOptions.js';
import { createPriceIndex } from '../src/list/pricing.js';
import { setOwnPrice, setProductChoice } from '../src/list/userPrices.js';

const today = new Date('2026-12-08T12:00:00');
const chain = (id, lastChanged, products) => ({ id, name: id === 'jumbo' ? 'Jumbo' : 'Lidl', base: `https://${id}.example/`, lastChanged, products });
const JUMBO = chain('jumbo', '2026-12-01', {
  kipfilet: [
    { n: 'Kipfilet 300 g', s: '300 g', p: 3.49, a: 300, c: 2, l: 'j300' },
    { n: 'Kipfilet 1 kg', s: '1 kg', p: 8.99, a: 1000, c: 2, l: 'j1000' },
    { n: 'Kipfilet 300 g', s: '300 g', p: 3.49, a: 300, c: 2, l: 'j300-dubbel' }, // zelfde product, andere link
    { n: 'Kipfilet los', s: '', p: 0.99, a: null, c: 0, l: 'jlos' }, // geen verpakking: telt niet
  ],
});
const LIDL = chain('lidl', '2025-11-13', {
  kipfilet: [
    { n: 'Kipfilet', s: '500 g', p: 4.49, a: 500, c: 2, l: 'l500' },
    { n: 'Kipfilet gemarineerd?', s: '400 g', p: 1.99, a: 400, c: 0, l: 'lgok' }, // onzeker en goedkoop
  ],
});

describe('topOptions', () => {
  const index = createPriceIndex({ chains: [JUMBO, LIDL], today });

  it('geeft de 3 goedkoopste zekere opties op totaalprijs voor de benodigde hoeveelheid', () => {
    const top = topOptions(index.options('kipfilet', 600));
    // 600 g: Jumbo 2 × 300 g = € 6,98; Lidl 2 × 500 g = € 8,98; Jumbo 1 kg = € 8,99
    expect(top.map((o) => o.cand.l)).toEqual(['j300', 'l500', 'j1000']);
    expect(top.map((o) => Math.round(o.cost * 100) / 100)).toEqual([6.98, 8.98, 8.99]);
  });

  it('rekent met het aantal pakken en geeft de prijs per eenheid', () => {
    const top = topOptions(index.options('kipfilet', 900));
    const j300 = top.find((o) => o.cand.l === 'j300');
    expect(j300.packs).toBe(3);
    expect(j300.cost).toBeCloseTo(10.47);
    expect(j300.unitPrice).toBeCloseTo(3.49 / 300);
  });

  it('noemt alleen actuele, zekere prijzen gecontroleerd', () => {
    const top = topOptions(index.options('kipfilet', 300));
    const byLink = Object.fromEntries(top.map((o) => [o.cand.l, o]));
    expect(byLink.j300.verified).toBe(true); // Jumbo: actueel
    expect(byLink.l500.verified).toBe(false); // Lidl-prijs is verouderd
    expect(byLink.l500.priceDate).toBe('2025-11-13');
  });

  it('vult met onzekere opties aan als er te weinig zekere zijn, en laat schattingen weg', () => {
    const onlyLidl = createPriceIndex({ chains: [LIDL], fallback: { kipfilet: 0.01 }, today });
    const top = topOptions(onlyLidl.options('kipfilet', 400));
    expect(top.map((o) => [o.cand.l, o.confident])).toEqual([['l500', true], ['lgok', false]]);
    expect(top.every((o) => !o.estimated)).toBe(true);
  });

  it('laat dubbele producten en producten zonder verpakking weg', () => {
    const links = topOptions(index.options('kipfilet', 300), { max: 10 }).map((o) => o.cand.l);
    expect(links).not.toContain('j300-dubbel');
    expect(links).not.toContain('jlos');
  });

  it('een gekozen product en een eigen prijs blijven werken naast de opties', () => {
    const own = setOwnPrice(setProductChoice({}, 'kipfilet', { chainId: 'jumbo', cand: { l: 'j1000' } }), 'kipfilet', { amount: 7.99, option: { chainId: 'jumbo', cand: { l: 'j1000', p: 8.99 } } });
    const withChoices = createPriceIndex({ chains: [JUMBO, LIDL], overrides: own, today });
    const best = withChoices.best('kipfilet', 600);
    expect(best.cand.l).toBe('j1000');
    expect(best.cost).toBeCloseTo(7.99);
    // Ander product kiezen: de eigen prijs hoorde bij het oude product en vervalt.
    const switched = setProductChoice(own, 'kipfilet', { chainId: 'jumbo', cand: { l: 'j300' } });
    expect(switched.kipfilet).toEqual({ product: { chainId: 'jumbo', l: 'j300' } });
  });
});
