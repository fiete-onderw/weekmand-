// Prijs-scraper voor ah. Instellingen en schakelaar: config.mjs. Route en toestemming: docs/beslissingen.md.
// parse() krijgt de HTML van één productpagina en geeft { name, price } of null.
import { parseProductPage } from './parse.mjs';

export default {
  id: 'ah',
  parse: (html) => parseProductPage(html),
};
