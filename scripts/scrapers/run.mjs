// Start de prijs-scrapers. Draait alleen in GitHub Actions bij het dagelijkse schema of handmatig.
//
//   node scripts/scrapers/run.mjs                 alle ingeschakelde ketens, volledige run
//   node scripts/scrapers/run.mjs --verken        alleen robots.txt, voorwaarden en 3 productpagina's per keten
//   node scripts/scrapers/run.mjs --ketens=ah,dirk
//
// Werkwijze (zie .claude/skills/verantwoord-scrapen):
// - We zoeken niet op de site, maar verversen alleen bekende productpagina's die bij onze
//   ingrediënten horen (links uit Checkjebon). Zo blijft het aantal verzoeken klein.
// - Uitvoer in Checkjebon-formaat { n, l, p, s } in scraped/<keten>.json, plus scraped/rapport.md.
// - Lukt een keten niet, dan schrijven we niets voor die keten: de vorige data blijft staan.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SOURCES, ORDER, MAX_PRODUCT_REQUESTS, PRODUCTS_PER_INGREDIENT } from './config.mjs';
import { parseRobots, isAllowed, createPoliteClient, validPrice, enoughProducts, suspiciousChange } from './lib.mjs';
import { jsonLdBlocks } from './parse.mjs';
import { findCandidates } from '../../src/matching/match.js';

const CHECKJEBON_URL = 'https://raw.githubusercontent.com/supermarkt/checkjebon/main/data/supermarkets.json';
const OUT = new URL('../../scraped/', import.meta.url);
const RAW_PER_CHAIN = 5;
const args = process.argv.slice(2);
const explore = args.includes('--verken');
const only = (args.find((a) => a.startsWith('--ketens=')) ?? '').slice(9).split(',').filter(Boolean);
const localCheckjebon = (args.find((a) => a.startsWith('--checkjebon=')) ?? '').slice(13); // alleen voor lokaal testen

const modules = Object.fromEntries(
  await Promise.all(ORDER.map(async (id) => [id, (await import(`./${id}.mjs`)).default])),
);

async function fetchJson(url) {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Bekende productlinks voor onze ingrediënten, de beste per ingrediënt eerst. */
export function targetsFor(chainProducts, ingredients, perIngredient = PRODUCTS_PER_INGREDIENT) {
  const ranked = ingredients.map((ing) => findCandidates(ing, chainProducts, { limit: perIngredient }));
  const seen = new Set();
  const out = [];
  for (let rank = 0; rank < perIngredient; rank++) {
    for (const cands of ranked) {
      const c = cands[rank];
      if (c && c.l && !seen.has(c.l)) {
        seen.add(c.l);
        out.push(c);
      }
    }
  }
  return out;
}

/** Zinnen uit de voorwaarden die iets zeggen over geautomatiseerd verzamelen. */
function termsSentences(html) {
  const text = String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const re = /scrap|robot|spider|crawler|geautomatiseerd|data ?mining|systematisch|databank|database|verveelvoudig|kopi[eë]ren|hergebruik|openbaar (te )?maken|toestemming|auteursrecht|intellectuele/i;
  return text.split(/(?<=[.!?])\s+/).filter((s) => re.test(s)).slice(0, 8).map((s) => s.slice(0, 400));
}

async function main() {
  mkdirSync(new URL('raw/', OUT), { recursive: true });
  const active = ORDER.filter((id) => SOURCES[id].enabled && (!only.length || only.includes(id)));
  if (!active.length) {
    const lines = ['# Scraper-rapport', '', 'Geen ingeschakelde bronnen; Checkjebon blijft voor alle ketens de bron.', ''];
    for (const id of ORDER) lines.push(`- ${SOURCES[id].name}: uit (${SOURCES[id].reason ?? 'geen reden opgegeven'})`);
    writeFileSync(new URL('rapport.md', OUT), lines.join('\n'));
    console.log(lines.join('\n'));
    return;
  }
  const checkjebon = localCheckjebon ? JSON.parse(readFileSync(localCheckjebon, 'utf8')) : await fetchJson(CHECKJEBON_URL);
  if (!checkjebon) throw new Error('Checkjebon-data niet op te halen; zonder bekende links kunnen we niets verversen.');
  const ingredients = JSON.parse(readFileSync(new URL('../../src/data/ingredients.json', import.meta.url), 'utf8'));
  const prevBase = process.env.PREV_DATA_URL ?? null;
  const prevMeta = prevBase ? await fetchJson(prevBase + 'meta.json') : null;
  const today = new Date().toISOString().slice(0, 10);
  const report = [];

  for (const id of ORDER) {
    const source = SOURCES[id];
    if (!source.enabled || (only.length && !only.includes(id))) continue;
    const started = Date.now();
    const entry = { id, name: source.name, status: 'bezig', requests: 0, products: 0, notFound: 0, robotsSkipped: 0, parseFailed: 0, suspicious: [], notes: [] };
    report.push(entry);
    const rawDir = new URL(`raw/${id}/`, OUT);
    mkdirSync(rawDir, { recursive: true });
    const client = createPoliteClient({ maxRequests: explore ? 8 : MAX_PRODUCT_REQUESTS });
    const finish = (status) => {
      entry.status = status;
      entry.requests = client.state.requests;
      entry.notFound = client.state.notFound;
      entry.stopped = client.state.stopped;
      entry.seconds = Math.round((Date.now() - started) / 1000);
    };

    // 1. robots.txt bij elke run (regel 3). Niet op te halen = keten overslaan.
    const robotsRes = await client.get(`${source.origin}/robots.txt`, { countTowardsLimit: false });
    if (robotsRes.status !== 200) {
      entry.notes.push(`robots.txt niet op te halen (${robotsRes.blocked ?? robotsRes.error ?? `HTTP ${robotsRes.status}`})`);
      finish('overgeslagen');
      continue;
    }
    writeFileSync(new URL('robots.txt', rawDir), robotsRes.body);
    const robots = parseRobots(robotsRes.body);
    if (robots.crawlDelay) entry.notes.push(`Crawl-delay ${robots.crawlDelay}s gevonden`);
    const productPath = new URL(source.productBase).pathname;
    entry.notes.push(`robots.txt: productpagina's (${productPath}…) ${isAllowed(robots, productPath + 'test') ? 'toegestaan' : 'NIET toegestaan'}`);

    const chain = checkjebon.find((c) => c.n === id);
    const targets = chain ? targetsFor(chain.d, ingredients) : [];
    const prevPrices = new Map((chain?.d ?? []).map((p) => [p.l, p.p]));

    if (explore) {
      // 2a. Voorwaarden zoeken via links op de homepage (alleen als robots.txt het toestaat).
      if (isAllowed(robots, '/')) {
        const home = await client.get(source.origin + '/');
        const hrefs = [...String(home.body ?? '').matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => m[1]);
        entry.serviceLinks = [...new Set(hrefs.filter((h) => /voorwaard|disclaimer|juridisch|copyright|klantenservice|privacy|service/i.test(h)))].slice(0, 15);
        const links = entry.serviceLinks.filter((h) => /voorwaard|disclaimer|juridisch|copyright/i.test(h)).map((h) => new URL(h, source.origin).href);
        // Niet gevonden op de homepage? Dan een paar gangbare adressen proberen.
        const guesses = ['/disclaimer', '/voorwaarden', '/algemene-voorwaarden', '/gebruiksvoorwaarden'].map((p) => source.origin + p);
        entry.termsLinks = [...new Set([...links, ...guesses])].slice(0, 4);
        // Hoe zien productlinks er nu uit? (handig als oude links niet meer werken)
        entry.productLinkSamples = [...new Set([...String(home.body ?? '').matchAll(/href=["'](\/(?:boodschappen|producten|product)\/[^"'#?]+)["']/gi)].map((m) => m[1]))].slice(0, 5);
        for (const [i, link] of entry.termsLinks.entries()) {
          if (!isAllowed(robots, new URL(link).pathname)) continue;
            const t = await client.get(link);
          if (t.status !== 200) continue;
          writeFileSync(new URL(`voorwaarden-${i}.html`, rawDir), t.body);
          entry[`voorwaarden ${link}`] = termsSentences(t.body ?? '');
        }
      }
      // 2b. Drie productpagina's als voorbeeld.
      for (const [i, t] of targets.slice(0, 3).entries()) {
        const url = source.productBase + t.l;
        if (!isAllowed(robots, new URL(url).pathname)) {
          entry.robotsSkipped++;
          continue;
        }
        const res = await client.get(url);
        if (res.body) writeFileSync(new URL(`product-${i}.html`, rawDir), res.body);
        const parsed = res.status === 200 ? modules[id].parse(res.body) : null;
        entry.notes.push(`product ${i}: HTTP ${res.status ?? res.error} ${parsed ? `prijs ${parsed.price} via ${parsed.via}` : 'geen prijs gevonden'} (${res.body?.length ?? 0} tekens, json-ld: ${/application\/ld\+json/i.test(res.body ?? '')})`);
        // Voor het bouwen van fixtures: gestructureerde data en prijs-achtige stukjes in het log.
        console.log(`\n--- VOORBEELD ${id} product ${i} ${url} HTTP ${res.status}`);
        console.log('JSON-LD:', JSON.stringify(jsonLdBlocks(res.body ?? '')).slice(0, 2500));
        console.log('META:', [...String(res.body ?? '').matchAll(/<meta[^>]*(?:price|og:title)[^>]*>/gi)].map((m) => m[0]).join(' ').slice(0, 800));
        console.log('PRIJS-ACHTIG:', [...String(res.body ?? '').matchAll(/.{0,80}(?:"price"|€\s?\d|price&quot;).{0,80}/gi)].slice(0, 6).map((m) => m[0]).join(' | ').slice(0, 1500));
      }
      finish(client.state.stopped ? 'gestopt' : 'verkend');
      continue;
    }

    // 3. Volledige run: bekende productpagina's verversen.
    const products = [];
    let rawSaved = 0;
    for (const t of targets) {
      const url = source.productBase + t.l;
      if (!isAllowed(robots, new URL(url).pathname)) {
        entry.robotsSkipped++;
        continue;
      }
      const res = await client.get(url);
      if (res.skipped || client.state.stopped?.startsWith('weerstand')) break;
      if (res.status !== 200) continue;
      const parsed = modules[id].parse(res.body);
      if (rawSaved < RAW_PER_CHAIN || (!parsed && rawSaved < RAW_PER_CHAIN * 2)) {
        writeFileSync(new URL(`product-${rawSaved}.html`, rawDir), res.body);
        rawSaved++;
      }
      if (!parsed || !validPrice(parsed.price)) {
        entry.parseFailed++;
        continue;
      }
      if (suspiciousChange(parsed.price, prevPrices.get(t.l))) entry.suspicious.push(`${t.n}: was ${prevPrices.get(t.l)}, nu ${parsed.price}`);
      products.push({ n: parsed.name || t.n, l: t.l, p: parsed.price, s: t.s ?? '' });
    }

    entry.products = products.length;
    const previousCount = prevMeta?.scrape?.[id]?.count ?? null;
    const resisted = client.state.stopped?.startsWith('weerstand') || client.state.stopped?.startsWith('3 fouten');
    if (resisted) {
      finish('gestopt');
    } else if (!enoughProducts(products.length, previousCount)) {
      entry.notes.push(`te weinig producten (${products.length}, vorige geslaagde run ${previousCount ?? 0})`);
      finish('mislukt');
    } else {
      writeFileSync(
        new URL(`${id}.json`, OUT),
        JSON.stringify({ id, source: { name: `${source.name} (eigen scraper)`, url: source.origin }, date: today, products }),
      );
      finish('gelukt');
    }
  }

  writeFileSync(new URL('rapport.json', OUT), JSON.stringify(report, null, 2));
  const md = [`# Scraper-rapport ${today}${explore ? ' (verkenning)' : ''}`, ''];
  for (const e of report) {
    md.push(`## ${e.name}: ${e.status}`, `verzoeken ${e.requests}, producten ${e.products}, niet gevonden ${e.notFound}, door robots.txt overgeslagen ${e.robotsSkipped}, geen prijs ${e.parseFailed}, duur ${e.seconds}s`);
    if (e.stopped) md.push(`gestopt: ${e.stopped}`);
    for (const n of e.notes) md.push(`- ${n}`);
    for (const s of e.suspicious) md.push(`- twijfelachtig: ${s}`);
    for (const [k, v] of Object.entries(e)) if (k.startsWith('voorwaarden ')) md.push(`- ${k}:`, ...v.map((x) => `  > ${x}`));
    if (e.termsLinks) md.push(`- geprobeerde voorwaarden: ${e.termsLinks.join(', ')}`);
    if (e.serviceLinks) md.push(`- service-links op de homepage: ${e.serviceLinks.join(', ') || 'geen'}`);
    if (e.productLinkSamples) md.push(`- voorbeelden van productlinks op de homepage: ${e.productLinkSamples.join(', ') || 'geen'}`);
    md.push('');
  }
  writeFileSync(new URL('rapport.md', OUT), md.join('\n'));
  console.log(md.join('\n'));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error('Scraper afgebroken:', e.message);
    process.exit(1);
  });
}
