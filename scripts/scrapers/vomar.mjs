// Prijs-scraper voor Vomar. Instellingen en schakelaar: config.mjs. Route en toestemming: docs/beslissingen.md.
// Vomar heeft geen product-JSON-LD, maar zet naam en prijs in een vaste zin in de paginabeschrijving:
//   <meta name="description" content="Gele Uien Verpakt (2000 gram) voor € 1,95 bij Vomar.">
import { parseProductPage } from './parse.mjs';

const DESCRIPTION = /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+?) voor €\s?(\d+(?:[.,]\d{1,2})?) bij Vomar\.?["']/i;

export function parseVomar(html) {
  const m = String(html).match(DESCRIPTION);
  if (m) return { name: m[1].trim(), price: Number(m[2].replace(',', '.')), via: 'beschrijving' };
  return parseProductPage(html);
}

export default {
  id: 'vomar',
  parse: parseVomar,
};
