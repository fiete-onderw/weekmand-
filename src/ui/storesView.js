// Winkels kiezen: via je locatie (OpenStreetMap) of door zelf ketens aan te tikken. Maximaal 2.
import { h, setContent, toast, skeleton, pageHead, banner } from './dom.js';
import { icon } from './icons.js';
import { createAppState, MAX_STORES } from '../state.js';
import { loadMeta } from '../data/priceData.js';
import { freshness, freshnessShort, formatKm } from '../format.js';
import { getPosition, findNearby, geocode, locationPermission, permissionHelp, RADIUS_M } from '../stores/nearby.js';

const LEVEL_ORDER = { actueel: 0, oud: 1, onbekend: 2, verouderd: 3, leeg: 4 };

export function renderStoresView(container, { store }) {
  const state = createAppState(store);
  const view = h('section', { class: 'view' }, pageHead('Winkels'), ...skeleton(120, 72, 72, 72));
  container.append(view);
  let meta = null;
  let nearby = state.getNearby(); // laatst gevonden winkels in de buurt
  let busy = null; // 'locating' | 'searching'
  let error = null;
  let permission = 'unknown';
  let postcode = '';

  loadMeta()
    .then((m) => (meta = m))
    .catch(() => (meta = null))
    .finally(() => view.isConnected && render());
  locationPermission().then((p) => {
    permission = p;
    if (view.isConnected && meta !== null) render();
  });

  function toggle(id) {
    const selected = state.getStores();
    if (selected.includes(id)) state.setStores(selected.filter((x) => x !== id));
    else if (selected.length >= MAX_STORES) return toast(`Je kunt maximaal ${MAX_STORES} winkels kiezen`);
    else state.setStores([...selected, id]);
    render();
  }

  function finish(promise, label) {
    promise
      .then((stores) => {
        nearby = { label, stores, at: new Date().toISOString() };
        state.setNearby(nearby);
      })
      .catch((e) => {
        error = e;
        if (e.kind === 'denied') permission = 'denied';
      })
      .finally(() => {
        busy = null;
        if (view.isConnected) render();
      });
  }

  function useLocation() {
    // Eerst de locatie vragen (direct bij de tik), pas daarna het scherm bijwerken.
    const position = getPosition();
    busy = 'locating';
    error = null;
    render();
    finish(
      position.then((pos) => {
        busy = 'searching';
        render();
        return findNearby(pos);
      }),
      'bij je locatie',
    );
  }

  function searchPostcode(e) {
    e.preventDefault();
    postcode = e.target.elements.postcode.value.trim();
    busy = 'searching';
    error = null;
    render();
    finish(geocode(postcode).then(findNearby), `bij ${postcode.toUpperCase()}`);
  }

  function chainButton(chain, meta2 = null) {
    const selected = state.getStores().includes(chain.id);
    const fresh = freshness(chain);
    return h(
      'button',
      { type: 'button', class: `store${selected ? ' selected' : ''}`, 'aria-pressed': String(selected), disabled: fresh.level === 'leeg', onclick: () => toggle(chain.id) },
      h(
        'span',
        { class: 'store-text' },
        h('span', { class: 'store-name', translate: 'no' }, chain.name),
        meta2 && h('span', { class: 'store-meta' }, meta2),
        h('span', { class: `status status-${fresh.level}` }, freshnessShort(chain).label),
      ),
      h('span', { class: 'tick', 'aria-hidden': 'true' }, icon('check', 16)),
    );
  }

  function render() {
    const selected = state.getStores();
    const chainsById = Object.fromEntries((meta?.chains ?? []).map((c) => [c.id, c]));
    const sorted = [...(meta?.chains ?? [])].sort(
      (a, b) => LEVEL_ORDER[freshness(a).level] - LEVEL_ORDER[freshness(b).level] || a.name.localeCompare(b.name, 'nl'),
    );

    const denied = permission === 'denied' || error?.kind === 'denied';
    const nearbyCard = h(
      'div',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Supermarkten in de buurt'),
      nearby
        ? [
            h('p', { class: 'card-sub' }, `Binnen ${RADIUS_M / 1000} km ${nearby.label}.`),
            nearby.stores.length
              ? h(
                  'div',
                  { class: 'store-list' },
                  nearby.stores.slice(0, 8).map((s) => {
                    const where = `${formatKm(s.distance)}, ${s.name}${s.address ? `, ${s.address}` : ''}`;
                    const chain = s.chainId && chainsById[s.chainId];
                    return chain
                      ? chainButton(chain, where)
                      : h('div', { class: 'store unknown' }, h('span', { class: 'store-text' }, h('span', { class: 'store-name', translate: 'no' }, s.name), h('span', { class: 'store-meta' }, where), h('span', { class: 'status' }, 'Geen prijsdata voor deze winkel')));
                  }),
                )
              : h('p', { class: 'muted' }, `Geen supermarkten gevonden binnen ${RADIUS_M / 1000} km.`),
            h('button', { type: 'button', class: 'link-btn', onclick: () => ((nearby = null), state.setNearby(null), render()) }, icon('refresh', 16), 'Opnieuw zoeken'),
          ]
        : [
            h('p', { class: 'card-sub' }, `Vind de supermarkten binnen ${RADIUS_M / 1000} km, via OpenStreetMap. Weekmand rondt je locatie af en bewaart hem niet.`),
            h(
              'button',
              { type: 'button', class: 'btn btn-tonal btn-block', disabled: Boolean(busy), onclick: useLocation },
              icon('pin'),
              busy === 'locating' ? 'Locatie bepalen…' : busy === 'searching' ? 'Supermarkten zoeken…' : 'Gebruik je locatie',
            ),
            !denied && h('p', { class: 'muted small', style: 'margin:8px 2px 0' }, 'Je telefoon vraagt hierna om toestemming.'),
            error && error.kind !== 'denied' && banner('warn', error.message),
            h('div', { class: 'or-divider' }, h('span', {}, 'of zoek op postcode')),
            h(
              'form',
              { class: 'search-row', onsubmit: searchPostcode },
              h('input', { class: 'input', name: 'postcode', value: postcode, placeholder: 'bijv. 3511 AB of Utrecht…', autocomplete: 'postal-code', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Postcode of plaats', required: true }),
              h('button', { type: 'submit', class: 'btn btn-primary', disabled: Boolean(busy) }, 'Zoek'),
            ),
            denied &&
              h(
                'div',
                { class: 'banner banner-warn', style: 'margin:12px 0 0' },
                icon('alert'),
                h(
                  'div',
                  { class: 'banner-body' },
                  h('p', {}, h('strong', {}, 'Locatie staat uit voor Weekmand.'), ' Je browser vraagt het daarom niet meer. Zo zet je het aan:'),
                  h('ol', { class: 'help-steps' }, permissionHelp().map((step) => h('li', {}, step))),
                  h('p', {}, 'De namen kunnen per toestel iets verschillen. Je kunt ook gewoon hieronder op postcode zoeken.'),
                ),
              ),
          ],
    );

    setContent(view, 
      pageHead('Winkels', 'Kies 1 of 2 ketens. Weekmand zoekt daar de goedkoopste producten voor je lijst.'),
      nearbyCard,
      h('h2', { class: 'section-title' }, 'Alle ketens'),
      meta ? h('div', { class: 'store-list' }, sorted.map((c) => chainButton(c))) : banner('warn', 'De prijsdata kon niet geladen worden. Je kunt wel een menu maken; prijzen zijn dan schattingen.'),
      h('p', { class: 'muted small', style: 'margin:14px 4px' }, 'Prijzen gelden per keten, niet per filiaal, en kunnen in de winkel afwijken. Bij verouderde prijzen is het bedrag een indicatie.'),
      h(
        'div',
        { class: 'stack' },
        selected.length
          ? h('a', { class: 'btn btn-primary btn-lg btn-block', href: '#/menu' }, `Verder met ${selected.map((id) => chainsById[id]?.name ?? id).join(' en ')}`, icon('chevron'))
          : h('a', { class: 'btn btn-ghost btn-block', href: '#/menu' }, 'Later kiezen, met geschatte prijzen'),
      ),
      meta && h('p', { class: 'muted small', style: 'text-align:center' }, `Prijzen: ${meta.source.name} (${meta.source.license}). Winkels in de buurt: © OpenStreetMap-bijdragers.`),
    );
  }
}
