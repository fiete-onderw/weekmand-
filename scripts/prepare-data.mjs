// Maakt de prijsdata voor de app (map public/data/).
//
// Gebruik:
//   npm run data                         → downloadt de nieuwste Checkjebon-data
//   node scripts/prepare-data.mjs --file pad/naar/supermarkets.json   → gebruikt een lokaal bestand
//
// In GitHub Actions wijst PREV_DATA_URL naar de huidige live data. Daarmee weten we per keten
// wanneer de prijzen voor het laatst veranderden. Zonder vorige data gebruiken we
// scripts/freshness-seed.json (uitgezocht in fase 0, zie docs/fase-0-data-onderzoek.md).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chainHash, decideLastChanged, chainProducts, fallbackPrices, displayName } from './prepare-lib.mjs';

const SOURCE_URL = 'https://raw.githubusercontent.com/supermarkt/checkjebon/main/data/supermarkets.json';
const CHECKJEBON = { name: 'Checkjebon', url: 'https://github.com/supermarkt/checkjebon' };
const OUT_DIR = new URL('../public/data/', import.meta.url);
const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const fileArg = process.argv.indexOf('--file');
  const source = fileArg > -1 ? JSON.parse(readFileSync(process.argv[fileArg + 1], 'utf8')) : await fetchJson(SOURCE_URL);
  const ingredients = read('../src/data/ingredients.json');
  const seed = read('./freshness-seed.json');
  const prevBase = process.env.PREV_DATA_URL ?? null;
  const today = new Date().toISOString().slice(0, 10);

  let prevMeta = null;
  if (prevBase) {
    try {
      prevMeta = await fetchJson(prevBase + 'meta.json');
    } catch (e) {
      console.warn('Geen vorige live data gevonden, seed wordt gebruikt:', e.message);
    }
  }

  mkdirSync(new URL('chains/', OUT_DIR), { recursive: true });
  const chainsMeta = [];
  const chainFiles = [];

  for (const chain of source) {
    const previous = prevMeta?.chains.find((c) => c.id === chain.n) ?? seed[chain.n] ?? null;
    let file = {
      id: chain.n,
      name: displayName(chain),
      base: chain.u,
      source: CHECKJEBON,
      products: chainProducts(ingredients, chain.d),
    };
    let entry = {
      id: chain.n,
      name: file.name,
      base: chain.u,
      source: CHECKJEBON,
      productCount: chain.d.length,
      hash: chainHash(chain.d),
      lastChanged: null,
      note: null,
    };
    entry.lastChanged = decideLastChanged({ hash: entry.hash, previous, today });

    // Keten vandaag leeg (mislukte scrape bij de bron)? Dan de vorige versie houden.
    if (chain.d.length === 0 && previous?.productCount > 0 && prevBase) {
      try {
        file = await fetchJson(`${prevBase}chains/${chain.n}.json`);
        entry = { ...entry, productCount: previous.productCount, hash: previous.hash, lastChanged: previous.lastChanged, note: 'Vandaag geen nieuwe data bij de bron; vorige versie gebruikt.' };
      } catch {
        // niets te doen: keten blijft leeg
      }
    }

    file.lastChanged = entry.lastChanged;
    writeFileSync(new URL(`chains/${chain.n}.json`, OUT_DIR), JSON.stringify(file));
    chainsMeta.push(entry);
    chainFiles.push(file);
    console.log(`${chain.n.padEnd(10)} ${String(entry.productCount).padStart(6)} producten, ${Object.keys(file.products).length} ingrediënten gevonden, prijzen van ${entry.lastChanged ?? 'onbekend'}`);
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    source: { name: 'Checkjebon', url: 'https://github.com/supermarkt/checkjebon', license: 'MIT' },
    chains: chainsMeta.sort((a, b) => a.name.localeCompare(b.name, 'nl')),
    fallback: fallbackPrices(ingredients, chainFiles),
  };
  writeFileSync(new URL('meta.json', OUT_DIR), JSON.stringify(meta));
  console.log(`Klaar: ${chainsMeta.length} ketens, schatting voor ${Object.keys(meta.fallback).length} ingrediënten.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
