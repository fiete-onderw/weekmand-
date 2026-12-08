// Gereedschap voor verantwoord scrapen. De harde regels uit .claude/skills/verantwoord-scrapen
// staan hier als code: eerlijke User-Agent, robots.txt, vertraging, stoppen bij weerstand.
// De pure functies (robots.txt lezen, weerstand herkennen, controleren) worden getest
// in tests/scrapers.test.js, zonder internet.

import { USER_AGENT, DELAY_MS } from './config.mjs';

// ---------------------------------------------------------------------------
// robots.txt (vereenvoudigde RFC 9309: groepen per user-agent, Allow/Disallow, * en $)
// ---------------------------------------------------------------------------

/** Leest robots.txt en geeft de regels terug die voor ons gelden (WeekmandBot, anders *). */
export function parseRobots(text, agent = 'WeekmandBot') {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const field = m[1].toLowerCase();
    const value = m[2].trim();
    if (field === 'user-agent') {
      if (!lastWasAgent) {
        current = { agents: [], rules: [], crawlDelay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === 'allow' || field === 'disallow') current.rules.push({ allow: field === 'allow', path: value });
    if (field === 'crawl-delay') current.crawlDelay = Number(value) || null;
  }
  const name = agent.toLowerCase();
  const own = groups.filter((g) => g.agents.some((a) => a !== '*' && name.includes(a)));
  const chosen = own.length ? own : groups.filter((g) => g.agents.includes('*'));
  return {
    rules: chosen.flatMap((g) => g.rules),
    crawlDelay: chosen.map((g) => g.crawlDelay).find((d) => d) ?? null,
  };
}

function ruleMatches(pattern, path) {
  if (pattern === '') return false; // "Disallow:" zonder pad = alles mag
  const anchored = pattern.endsWith('$');
  const body = (anchored ? pattern.slice(0, -1) : pattern).replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`).test(path);
}

/** Mag dit pad volgens robots.txt? De langste passende regel wint; bij gelijkspel wint Allow. */
export function isAllowed(robots, path) {
  let best = null;
  for (const rule of robots.rules) {
    if (!ruleMatches(rule.path, path)) continue;
    const len = rule.path.length;
    if (!best || len > best.len || (len === best.len && rule.allow)) best = { len, allow: rule.allow };
  }
  return best ? best.allow : true;
}

// ---------------------------------------------------------------------------
// Weerstand herkennen (regel 6)
// ---------------------------------------------------------------------------

export const STOP_STATUSES = [401, 403, 429, 451];
const BLOCK_MARKERS = [
  /captcha/i,
  /access denied/i,
  /pardon our interruption/i,
  /just a moment\.\.\./i,
  /cf-chl-|challenge-platform/i,
  /request unsuccessful\. incapsula/i,
  /are you a robot|ben je een robot|geen robot/i,
  /bot (detection|protection)/i,
];

/** Lijkt dit antwoord op een blokkade- of captchapagina? Geeft de gevonden aanwijzing terug. */
export function detectBlock(status, body = '') {
  if (STOP_STATUSES.includes(status)) return `HTTP ${status}`;
  const head = String(body).slice(0, 20000);
  const hit = BLOCK_MARKERS.find((re) => re.test(head));
  return hit ? `blokkadepagina (${hit.source})` : null;
}

// ---------------------------------------------------------------------------
// Controleren van de uitkomst (stap 5 van de werkwijze)
// ---------------------------------------------------------------------------

export const PRICE_MIN = 0.05;
export const PRICE_MAX = 100;

export function validPrice(p) {
  return Number.isFinite(p) && p >= PRICE_MIN && p <= PRICE_MAX;
}

/** Minder dan 70% van de vorige geslaagde run? Dan telt de hele bron als mislukt. */
export function enoughProducts(count, previousCount) {
  if (!previousCount) return count > 0;
  return count >= previousCount * 0.7;
}

/** Prijs meer dan 3× hoger of lager dan de vorige keer? Dan twijfelachtig. */
export function suspiciousChange(price, previousPrice) {
  if (!previousPrice) return false;
  return price > previousPrice * 3 || price < previousPrice / 3;
}

// ---------------------------------------------------------------------------
// Beleefde client: één verzoek tegelijk, vaste pauze, teller en stopknop
// ---------------------------------------------------------------------------

/**
 * Maakt een client voor één domein. Stopt zichzelf bij weerstand of na 3 fouten op rij.
 * @param {object} opts
 * @param {number} opts.maxRequests  maximum aantal verzoeken (naast robots.txt)
 * @param {typeof fetch} [opts.fetchFn]
 */
export function createPoliteClient({ maxRequests, fetchFn = fetch, delayMs = DELAY_MS, sleep = defaultSleep }) {
  let last = 0;
  let count = 0;
  let errorsInRow = 0;
  const state = { stopped: null, requests: 0, errors: 0, notFound: 0 };

  async function get(url, { countTowardsLimit = true } = {}) {
    if (state.stopped) return { skipped: true };
    if (countTowardsLimit && count >= maxRequests) {
      state.stopped = `maximum van ${maxRequests} verzoeken bereikt`;
      return { skipped: true };
    }
    const wait = last + delayMs - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    if (countTowardsLimit) count++;
    state.requests++;
    let res;
    let body = '';
    try {
      res = await fetchFn(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/json;q=0.9,*/*;q=0.5' }, redirect: 'follow' });
      body = await res.text();
    } catch (e) {
      state.errors++;
      if (++errorsInRow >= 3) state.stopped = `3 fouten op rij (laatste: ${e.message})`;
      return { error: e.message };
    }
    const block = detectBlock(res.status, body);
    if (block) {
      state.stopped = `weerstand: ${block} op ${new URL(url).pathname}`;
      return { status: res.status, body, blocked: block };
    }
    if (res.status === 404 || res.status === 410) {
      state.notFound++; // product bestaat niet meer: geen weerstand, wel meetellen
      errorsInRow = 0;
      return { status: res.status, body };
    }
    if (!res.ok) {
      state.errors++;
      if (++errorsInRow >= 3) state.stopped = `3 fouten op rij (laatste: HTTP ${res.status})`;
      return { status: res.status, body };
    }
    errorsInRow = 0;
    return { status: res.status, body };
  }

  return { get, state };
}

function defaultSleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
