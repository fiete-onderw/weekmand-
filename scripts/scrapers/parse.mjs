// Algemene parser voor een productpagina: haalt naam en prijs uit gestructureerde data.
// Volgorde (lichtste en meest betrouwbare eerst, zoals de skill vraagt):
// 1. JSON-LD met "@type": "Product" en offers.price
// 2. Meta-tags: product:price:amount / og:price:amount / itemprop="price"
// Pure functie: HTML erin, { name, price } eruit (of null). Wordt getest op tests/fixtures/.

const decode = (s) =>
  String(s)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();

function toPrice(value) {
  if (value === null || value === undefined) return null;
  const n = Number(String(value).replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** Alle JSON-LD-blokken uit de pagina (kapotte blokken worden overgeslagen). */
export function jsonLdBlocks(html) {
  const blocks = [];
  for (const m of String(html).matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      blocks.push(JSON.parse(m[1].trim()));
    } catch {
      // geen geldige JSON: overslaan
    }
  }
  return blocks;
}

function findProducts(node, out = []) {
  if (Array.isArray(node)) node.forEach((n) => findProducts(n, out));
  else if (node && typeof node === 'object') {
    const type = node['@type'];
    if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) out.push(node);
    if (node['@graph']) findProducts(node['@graph'], out);
  }
  return out;
}

function offerPrice(offers) {
  for (const offer of [].concat(offers ?? [])) {
    // Sommige sites (zoals Dirk) schrijven "Price" met een hoofdletter.
    const p = toPrice(offer?.price ?? offer?.Price ?? offer?.lowPrice ?? offer?.priceSpecification?.price);
    if (p) return p;
  }
  return null;
}

function meta(html, attr, name) {
  const re = new RegExp(`<meta[^>]*${attr}=["']${name}["'][^>]*content=["']([^"']*)["']|<meta[^>]*content=["']([^"']*)["'][^>]*${attr}=["']${name}["']`, 'i');
  const m = String(html).match(re);
  return m ? decode(m[1] ?? m[2]) : null;
}

/** Naam en prijs van een productpagina, of null als er geen gestructureerde prijs in staat. */
export function parseProductPage(html) {
  for (const product of findProducts(jsonLdBlocks(html))) {
    const price = offerPrice(product.offers);
    if (price) return { name: product.name ? decode(product.name) : null, price, via: 'json-ld' };
  }
  const price = toPrice(meta(html, 'property', 'product:price:amount') ?? meta(html, 'property', 'og:price:amount') ?? meta(html, 'itemprop', 'price'));
  if (price) return { name: meta(html, 'property', 'og:title'), price, via: 'meta' };
  return null;
}
