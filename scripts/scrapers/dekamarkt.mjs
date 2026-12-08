// Prijs-scraper voor dekamarkt. Instellingen en schakelaar: config.mjs. Route en toestemming: docs/beslissingen.md.
// parse() krijgt de HTML van één productpagina en geeft { name, price } of null.
import { parseProductPage } from './parse.mjs';

export default {
  id: 'dekamarkt',
  parse: (html) => parseProductPage(html),
};
