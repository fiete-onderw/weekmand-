// Supermarkten in de buurt via OpenStreetMap (Overpass API).
// Alleen na toestemming voor je locatie. We sturen een afgeronde locatie (± 100 m) naar Overpass
// en bewaren de locatie zelf niet.

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const RADIUS_M = 3000;

/** Naam/merk in OpenStreetMap → keten-id in de prijsdata. */
const CHAIN_PATTERNS = [
  ['ah', /albert\s*heijn|^ah\b|^ah to go/i],
  ['jumbo', /jumbo/i],
  ['lidl', /lidl/i],
  ['aldi', /aldi/i],
  ['plus', /^plus\b|plus supermarkt/i],
  ['dirk', /dirk/i],
  ['dekamarkt', /deka\s*markt|dekamarkt/i],
  ['hoogvliet', /hoogvliet/i],
  ['vomar', /vomar/i],
  ['poiesz', /poiesz/i],
  ['spar', /\bspar\b/i],
  ['ekoplaza', /ekoplaza/i],
];

/** Welke keten is dit? Kijkt eerst naar het merk (brand), dan naar de naam. */
export function chainForTags(tags = {}) {
  for (const text of [tags.brand, tags.name, tags.operator]) {
    if (!text) continue;
    const hit = CHAIN_PATTERNS.find(([, re]) => re.test(text));
    if (hit) return hit[0];
  }
  return null;
}

/** Afstand in km tussen twee punten (haversine-formule). */
export function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function roundCoord(x) {
  return Math.round(x * 1000) / 1000;
}

export function buildQuery({ lat, lon }, radius = RADIUS_M) {
  const around = `around:${radius},${roundCoord(lat)},${roundCoord(lon)}`;
  return `[out:json][timeout:20];(node["shop"="supermarket"](${around});way["shop"="supermarket"](${around}););out center tags;`;
}

/** Vraagt je locatie aan de browser (de browser toont zelf een toestemmingsvraag). */
export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Je browser ondersteunt geen locatie.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? 'Je hebt geen toestemming gegeven voor je locatie. Kies hieronder zelf je ketens.'
              : 'Je locatie kon niet bepaald worden. Kies hieronder zelf je ketens.',
          ),
        ),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  });
}

/**
 * Supermarkten binnen 3 km, gegroepeerd per keten (dichtstbijzijnde filiaal per keten eerst).
 * @returns {Promise<Array<{chainId:string|null, name:string, distance:number, address:string, count:number}>>}
 */
export async function findNearby(position, fetchFn = fetch) {
  const res = await fetchFn(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(buildQuery(position)),
  });
  if (!res.ok) throw new Error('OpenStreetMap is even niet bereikbaar. Probeer het later of kies zelf je ketens.');
  const json = await res.json();
  return groupStores(json.elements ?? [], position);
}

export function groupStores(elements, position) {
  const groups = new Map();
  for (const el of elements) {
    const point = el.center ?? { lat: el.lat, lon: el.lon };
    if (point.lat === undefined) continue;
    const tags = el.tags ?? {};
    const chainId = chainForTags(tags);
    const key = chainId ?? `overig:${tags.brand ?? tags.name ?? 'Supermarkt'}`;
    const distance = distanceKm(position, point);
    const address = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ') || tags['addr:city'] || '';
    const name = tags.name ?? tags.brand ?? 'Supermarkt';
    const g = groups.get(key);
    if (!g) groups.set(key, { chainId, name, distance, address, count: 1 });
    else {
      g.count++;
      if (distance < g.distance) Object.assign(g, { name, distance, address });
    }
  }
  return [...groups.values()].sort((a, b) => a.distance - b.distance);
}
