// Prijs-scraper voor vomar. Instellingen en schakelaar: config.mjs. Route en toestemming: docs/beslissingen.md.
// parse() krijgt de HTML van één productpagina en geeft { name, price } of null.
import { parseProductPage } from './parse.mjs';

export default {
  id: 'vomar',
  parse: (html) => parseProductPage(html),
};
