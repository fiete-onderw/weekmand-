// Supermarkten in de buurt via OpenStreetMap.
// Twee manieren:
// 1. Je locatie (alleen na toestemming; we sturen een afgeronde locatie, ± 100 m).
// 2. Je postcode of plaats (geen toestemming nodig), omgezet naar een plek via Nominatim.
// Daarna vraagt de Overpass API welke supermarkten er binnen 3 km zijn.
// De locatie zelf wordt nergens bewaard.

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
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

/** Fout met een soort, zodat het scherm passende uitleg kan tonen. */
export class NearbyError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind; // 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'network' | 'notfound'
  }
}

/** Mag de app je locatie vragen? 'granted' | 'denied' | 'prompt' | 'unknown' (niet elke browser zegt het). */
export async function locationPermission() {
  try {
    const status = await navigator.permissions?.query({ name: 'geolocation' });
    return status?.state ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Vraagt je locatie. Roep dit DIRECT aan in de klik-afhandeling (niet na een await),
 * anders tonen sommige browsers geen toestemmingsvraag.
 */
export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new NearbyError('unsupported', 'Deze browser kan geen locatie delen.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => {
        if (err.code === 1) reject(new NearbyError('denied', 'Weekmand mag je locatie niet gebruiken.'));
        else if (err.code === 3) reject(new NearbyError('timeout', 'Het bepalen van je locatie duurde te lang. Probeer het nog eens of zoek op postcode.'));
        else reject(new NearbyError('unavailable', 'Je locatie is niet te bepalen. Staat locatie aan op je telefoon? Je kunt ook op postcode zoeken.'));
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  });
}

/** Postcode of plaats → plek op de kaart (via Nominatim van OpenStreetMap). */
export async function geocode(query, fetchFn = fetch) {
  const q = String(query).trim();
  if (q.length < 3) throw new NearbyError('notfound', 'Vul een postcode (bijv. 3511 AB) of plaatsnaam in.');
  const url = `${NOMINATIM_URL}?format=jsonv2&countrycodes=nl&limit=1&q=${encodeURIComponent(q)}`;
  let res;
  try {
    res = await fetchFn(url, { headers: { 'Accept-Language': 'nl' } });
  } catch {
    throw new NearbyError('network', 'Geen verbinding met OpenStreetMap. Controleer je internet.');
  }
  if (!res.ok) throw new NearbyError('network', 'OpenStreetMap is even niet bereikbaar. Probeer het zo nog eens.');
  const [hit] = await res.json();
  if (!hit) throw new NearbyError('notfound', `"${q}" niet gevonden. Probeer een postcode zoals 3511 AB.`);
  return { lat: Number(hit.lat), lon: Number(hit.lon) };
}

/**
 * Supermarkten binnen 3 km, gegroepeerd per keten (dichtstbijzijnde filiaal per keten eerst).
 * Probeert het één keer opnieuw als de server druk is.
 */
export async function findNearby(position, fetchFn = fetch, retryDelay = 1500) {
  const body = 'data=' + encodeURIComponent(buildQuery(position));
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(OVERPASS_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      if (res.ok) return groupStores((await res.json()).elements ?? [], position);
    } catch {
      // netwerkfout: hieronder nog een keer proberen
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, retryDelay));
  }
  throw new NearbyError('network', 'OpenStreetMap is even niet bereikbaar. Probeer het later nog eens, of kies hieronder zelf je ketens.');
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

/** Uitleg om locatie weer toe te staan, per soort toestel. */
export function permissionHelp(userAgent = navigator.userAgent) {
  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    return [
      'Open Instellingen › Privacy en beveiliging › Locatievoorzieningen en zet die aan.',
      'Kies in dezelfde lijst je browser (bijv. "Safari-websites") en zet toegang op "Bij gebruik van app" of "Vraag".',
      'In Safari: tik in de adresbalk op "aA" › Website-instellingen › Locatie › "Vraag".',
      'Kom terug naar Weekmand en tik nog eens op "Gebruik mijn locatie".',
    ];
  }
  if (/Android/i.test(userAgent)) {
    return [
      'Tik in Chrome op het icoon links van het webadres › Machtigingen › Locatie › Toestaan.',
      'Staat locatie uit op je telefoon? Veeg het snelmenu omlaag en zet Locatie aan.',
      'Kom terug naar Weekmand en tik nog eens op "Gebruik mijn locatie".',
    ];
  }
  return ['Klik op het icoon links van het webadres en sta Locatie toe voor deze site.', 'Tik daarna nog eens op "Gebruik mijn locatie".'];
}
