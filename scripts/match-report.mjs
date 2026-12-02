// Hulpscript: laat zien welke supermarktproducten bij ingrediënten gevonden worden.
// Gebruik:  node scripts/match-report.mjs <pad/naar/supermarkets.json> [ingredient-id ...]
// Zonder ids: een samenvatting van alle ingrediënten (aantal goede matches per keten).
import { readFileSync } from 'node:fs';
import { findCandidates, CONFIDENCE } from '../src/matching/match.js';

const [file, ...ids] = process.argv.slice(2);
const chains = JSON.parse(readFileSync(file, 'utf8')).filter((c) => c.d.length > 0);
const ingredients = JSON.parse(readFileSync(new URL('../src/data/ingredients.json', import.meta.url), 'utf8'));
const LIVE = ['jumbo', 'lidl', 'spar', 'ah', 'plus', 'dirk'];

const selected = ids.length ? ingredients.filter((i) => ids.includes(i.id)) : ingredients.filter((i) => !i.pantry);

for (const ing of selected) {
  if (ids.length) {
    console.log(`\n=== ${ing.id} (${ing.unit}) zoek=${JSON.stringify(ing.search)} uitsluit=${JSON.stringify(ing.exclude ?? [])}`);
    for (const chain of chains) {
      const cands = findCandidates(ing, chain.d, { limit: 4 });
      const shown = cands
        .map((c) => `${c.n} [${c.s}] €${c.p} a=${c.a} c=${c.c}`)
        .join(' | ');
      console.log(`  ${chain.n.padEnd(9)} ${String(cands.length).padStart(2)}: ${shown}`);
    }
  } else {
    const good = LIVE.map((id) => {
      const chain = chains.find((c) => c.n === id);
      return chain ? findCandidates(ing, chain.d).filter((c) => c.c >= CONFIDENCE.MEDIUM).length : 0;
    });
    const flag = good.filter((n) => n > 0).length < 4 ? '  <-- weinig matches' : '';
    console.log(`${ing.id.padEnd(24)} ${LIVE.map((id, i) => `${id}:${good[i]}`).join(' ')}${flag}`);
  }
}
