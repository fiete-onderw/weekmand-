// Tests voor de scraper. Ze gaan nooit het internet op: alleen opgeslagen voorbeeldbestanden.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseRobots, isAllowed, detectBlock, validPrice, enoughProducts, suspiciousChange, createPoliteClient } from '../scripts/scrapers/lib.mjs';
import { parseProductPage } from '../scripts/scrapers/parse.mjs';
import { USER_AGENT, SOURCES } from '../scripts/scrapers/config.mjs';
import dirk from '../scripts/scrapers/dirk.mjs';
import vomar from '../scripts/scrapers/vomar.mjs';
import hoogvliet from '../scripts/scrapers/hoogvliet.mjs';
import dekamarkt from '../scripts/scrapers/dekamarkt.mjs';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('robots.txt', () => {
  const robots = parseRobots(fixture('robots-voorbeeld.txt'));

  it('volgt de regels voor * (en niet die voor Googlebot)', () => {
    expect(isAllowed(robots, '/producten/product/wi123/kipfilet')).toBe(true);
    expect(isAllowed(robots, '/zoeken?query=kip')).toBe(false);
    expect(isAllowed(robots, '/mijn/lijst')).toBe(false);
    expect(robots.crawlDelay).toBe(3);
  });

  it('de langste regel wint, en wildcards werken', () => {
    expect(isAllowed(robots, '/producten/intern/x')).toBe(false);
    expect(isAllowed(robots, '/aanbiedingen?sort=prijs')).toBe(false); // wildcard-regel
    expect(isAllowed(robots, '/producten/kip?sort=prijs')).toBe(true); // RFC 9309: langere Allow wint
    expect(isAllowed(robots, '/')).toBe(true);
  });

  it('een eigen groep voor WeekmandBot gaat voor *', () => {
    const own = parseRobots('User-agent: *\nDisallow:\n\nUser-agent: WeekmandBot\nDisallow: /\n');
    expect(isAllowed(own, '/producten/x')).toBe(false);
  });
});

describe('productpagina lezen', () => {
  it('haalt naam en prijs uit JSON-LD (ook in @graph)', () => {
    expect(parseProductPage(fixture('product-jsonld.html'))).toEqual({ name: 'Huismerk Kipfilet & kruiden', price: 4.79, via: 'json-ld' });
  });

  it('valt terug op meta-tags met Nederlandse komma', () => {
    expect(parseProductPage(fixture('product-meta.html'))).toEqual({ name: 'Bloemkool', price: 1.69, via: 'meta' });
  });

  it('geeft null als er geen gestructureerde prijs is', () => {
    expect(parseProductPage('<html><body>€ 2,49</body></html>')).toBeNull();
  });
});

describe('parsers per keten (echte voorbeelden uit de verkenningsrun)', () => {
  it('Dirk: prijs uit JSON-LD met "Price" (hoofdletter)', () => {
    expect(dirk.parse(fixture('dirk-product.html'))).toEqual({ name: '1 de Beste Rode uien', price: 1.19, via: 'json-ld' });
  });

  it('Vomar: naam en prijs uit de paginabeschrijving', () => {
    expect(vomar.parse(fixture('vomar-product.html'))).toEqual({ name: 'Gele Uien Verpakt (2000 gram)', price: 1.95, via: 'beschrijving' });
  });

  it('Hoogvliet: prijs uit JSON-LD (bron staat uit vanwege de voorwaarden, parser blijft getest)', () => {
    expect(hoogvliet.parse(fixture('hoogvliet-product.html'))).toEqual({ name: 'Hoogvliet Olijven knoflook', price: 2.79, via: 'json-ld' });
  });

  it('DekaMarkt: een "niet gevonden"-pagina levert geen prijs op', () => {
    expect(dekamarkt.parse(fixture('dekamarkt-niet-gevonden.html'))).toBeNull();
  });
});

describe('weerstand en controles', () => {
  it('herkent stop-statussen en blokkadepagina\'s', () => {
    for (const status of [401, 403, 429, 451]) expect(detectBlock(status, '')).toBe(`HTTP ${status}`);
    expect(detectBlock(200, fixture('blokkade.html'))).toMatch(/blokkadepagina/);
    expect(detectBlock(200, fixture('product-jsonld.html'))).toBeNull();
  });

  it('controleert prijzen en aantallen', () => {
    expect(validPrice(0.04)).toBe(false);
    expect(validPrice(2.49)).toBe(true);
    expect(validPrice(100.01)).toBe(false);
    expect(enoughProducts(69, 100)).toBe(false);
    expect(enoughProducts(70, 100)).toBe(true);
    expect(enoughProducts(1, null)).toBe(true);
    expect(suspiciousChange(10, 3)).toBe(true);
    expect(suspiciousChange(1, 3.5)).toBe(true);
    expect(suspiciousChange(4, 3)).toBe(false);
  });
});

describe('beleefde client', () => {
  const response = (status, body = '') => Promise.resolve({ status, ok: status >= 200 && status < 300, text: () => Promise.resolve(body) });
  const noSleep = () => Promise.resolve();

  it('stuurt de eerlijke User-Agent mee en wacht tussen verzoeken', async () => {
    const seen = [];
    const waits = [];
    const client = createPoliteClient({ maxRequests: 5, delayMs: 2500, sleep: (ms) => (waits.push(ms), Promise.resolve()), fetchFn: (url, opts) => (seen.push(opts.headers['User-Agent']), response(200, 'ok')) });
    await client.get('https://x.nl/a');
    await client.get('https://x.nl/b');
    expect(seen).toEqual([USER_AGENT, USER_AGENT]);
    expect(USER_AGENT).toMatch(/^WeekmandBot\/[\d.]+ \(\+https:\/\/github\.com\/fiete-onderw\/weekmand-\)$/);
    expect(waits.length).toBe(1);
    expect(waits[0]).toBeGreaterThan(2000);
  });

  it('stopt meteen bij HTTP 403 en doet daarna niets meer', async () => {
    let calls = 0;
    const client = createPoliteClient({ maxRequests: 10, sleep: noSleep, fetchFn: () => (calls++, response(403)) });
    expect((await client.get('https://x.nl/a')).blocked).toBe('HTTP 403');
    expect((await client.get('https://x.nl/b')).skipped).toBe(true);
    expect(calls).toBe(1);
    expect(client.state.stopped).toMatch(/weerstand/);
  });

  it('stopt na 3 fouten op rij, maar 404 telt niet als weerstand', async () => {
    const statuses = [404, 404, 500, 500, 500, 200];
    const client = createPoliteClient({ maxRequests: 10, sleep: noSleep, fetchFn: () => response(statuses.shift()) });
    for (let i = 0; i < 6; i++) await client.get(`https://x.nl/${i}`);
    expect(client.state.notFound).toBe(2);
    expect(client.state.stopped).toMatch(/3 fouten op rij/);
    expect(client.state.requests).toBe(5);
  });

  it('houdt zich aan het maximum aantal verzoeken', async () => {
    const client = createPoliteClient({ maxRequests: 2, sleep: noSleep, fetchFn: () => response(200, 'ok') });
    for (let i = 0; i < 4; i++) await client.get(`https://x.nl/${i}`);
    expect(client.state.requests).toBe(2);
    expect(client.state.stopped).toMatch(/maximum/);
  });
});

describe('configuratie', () => {
  it('heeft per bron een schakelaar en een https-adres', () => {
    for (const s of Object.values(SOURCES)) {
      expect(typeof s.enabled).toBe('boolean');
      if (!s.enabled) expect(s.reason, `${s.name}: reden bij uitgezette bron`).toBeTruthy();
      expect(s.origin).toMatch(/^https:\/\//);
      expect(s.productBase.startsWith(s.origin)).toBe(true);
    }
  });
});
