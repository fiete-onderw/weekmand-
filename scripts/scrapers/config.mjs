// Eén plek met een schakelaar per prijsbron (regel 9 van verantwoord-scrapen).
// Vraagt een supermarkt om te stoppen: zet `enabled: false` en leg dat vast in docs/beslissingen.md.
//
// Voor Jumbo, SPAR, Poiesz en Lidl blijft Checkjebon de bron (daar actueel), dus die staan hier niet.

export const USER_AGENT = 'WeekmandBot/0.1 (+https://github.com/fiete-onderw/weekmand-)';

/** Minimaal 2 seconden tussen verzoeken naar hetzelfde domein (regel 5). */
export const DELAY_MS = 2500;

/** Maximaal aantal productpagina's per keten per run (regel 5). */
export const MAX_PRODUCT_REQUESTS = 200;

/** Per ingrediënt hoeveel bekende producten we verversen (de beste eerst). */
export const PRODUCTS_PER_INGREDIENT = 2;

export const SOURCES = {
  ah: {
    enabled: false,
    reason: 'robots.txt geeft HTTP 403 aan WeekmandBot (verkenning 8 dec 2026): weerstand, dus niet scrapen.',
    name: 'Albert Heijn',
    origin: 'https://www.ah.nl',
    productBase: 'https://www.ah.nl/producten/product/',
  },
  dirk: {
    enabled: false,
    reason: 'Algemene voorwaarden (dirk.nl/algemene-voorwaarden) verbieden robots, spideren en scrapen, en het systematisch opvragen en hergebruiken van inhoud.',
    name: 'Dirk',
    origin: 'https://www.dirk.nl',
    productBase: 'https://www.dirk.nl/boodschappen/x/x/x/',
  },
  plus: {
    enabled: false,
    reason: 'Productpagina\'s bevatten geen prijs of gestructureerde data (alleen een JavaScript-schil); de interne API nabootsen mag niet.',
    name: 'PLUS',
    origin: 'https://www.plus.nl',
    productBase: 'https://www.plus.nl/product/',
  },
  dekamarkt: {
    enabled: false,
    reason: 'Bekende productlinks werken niet meer ("artikel niet gevonden"); een lichte route via productpagina\'s bestaat niet.',
    name: 'DekaMarkt',
    origin: 'https://www.dekamarkt.nl',
    productBase: 'https://www.dekamarkt.nl/boodschappen/x/x/x/',
  },
  hoogvliet: {
    enabled: false,
    reason: 'Algemene voorwaarden verbieden het verveelvoudigen en openbaar maken van website-informatie zonder toestemming.',
    name: 'Hoogvliet',
    origin: 'https://www.hoogvliet.com',
    productBase: 'https://www.hoogvliet.com/product/',
  },
  vomar: {
    enabled: false,
    reason: 'Voorwaarden niet gevonden of gelezen, en de server verbrak in twee runs 3 verbindingen op rij. Eerst de voorwaarden handmatig controleren.',
    name: 'Vomar',
    origin: 'https://www.vomar.nl',
    productBase: 'https://www.vomar.nl/producten/',
  },
};

/** Volgorde waarin de ketens aan de beurt komen (zoals afgesproken: eerst AH). */
export const ORDER = ['ah', 'dirk', 'plus', 'dekamarkt', 'hoogvliet', 'vomar'];
