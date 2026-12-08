// Opslag op het toestel zelf. Geen account, geen server: alles blijft in de browser.
//
// We gebruiken localStorage: een simpele sleutel → tekst-opslag in de browser.
// Elke waarde slaan we op als "envelop" met een versienummer:
//   { "version": 1, "savedAt": "2026-12-02T14:30:00.000Z", "data": { ... } }
// Verandert de vorm van de data in de toekomst, dan verhogen we het versienummer.
// Oude data met een ander nummer wordt dan genegeerd in plaats van dat de app crasht.

const PREFIX = 'weekmand:';

/**
 * Maakt een opslag-object.
 * `backend` is iets met getItem/setItem/removeItem (zoals localStorage).
 * In de tests geven we een nep-opslag mee, zodat we geen browser nodig hebben.
 */
export function createStore(backend = detectLocalStorage()) {
  const available = backend !== null;
  // Zonder werkende opslag gebruiken we geheugen: de app werkt, maar vergeet alles bij herladen.
  const target = backend ?? createMemoryBackend();

  return {
    /** true als gegevens bewaard blijven na herladen. */
    isPersistent: available,

    /**
     * Haalt data op. Geeft null als er niets is, de data kapot is, of de versie niet klopt.
     * `migrate` zet oudere versies om: { 1: (dataV1) => dataV2, 2: (dataV2) => dataV3, … }.
     * Na een geslaagde omzetting wordt de nieuwe versie meteen bewaard.
     */
    load(key, version, { migrate = {} } = {}) {
      try {
        const text = target.getItem(PREFIX + key);
        if (text === null) return null;
        const envelope = JSON.parse(text);
        if (!envelope || typeof envelope.version !== 'number') return null;
        let { data, version: v } = envelope;
        while (v < version && typeof migrate[v] === 'function') {
          data = migrate[v](data);
          v++;
        }
        if (v !== version) return null;
        if (envelope.version !== version) this.save(key, version, data);
        return { data, savedAt: envelope.savedAt ?? null };
      } catch {
        return null; // kapotte JSON of geblokkeerde opslag: doe alsof er niets is
      }
    },

    /** Slaat data op. Geeft true bij succes, false als het niet lukt (bijv. opslag vol). */
    save(key, version, data) {
      try {
        const envelope = { version, savedAt: new Date().toISOString(), data };
        target.setItem(PREFIX + key, JSON.stringify(envelope));
        return true;
      } catch {
        return false;
      }
    },

    remove(key) {
      try {
        target.removeItem(PREFIX + key);
      } catch {
        // niets aan te doen; negeren
      }
    },
  };
}

/** Een opslag in het geheugen (verdwijnt bij herladen). Ook handig voor tests. */
export function createMemoryBackend() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

/**
 * Kijkt of localStorage echt werkt. In sommige browsers (privémodus, geblokkeerde cookies)
 * bestaat localStorage wel, maar geeft opslaan een foutmelding.
 */
function detectLocalStorage() {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    const testKey = PREFIX + '__test__';
    ls.setItem(testKey, '1');
    ls.removeItem(testKey);
    return ls;
  } catch {
    return null;
  }
}
