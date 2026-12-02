// Winkels kiezen: via je locatie (OpenStreetMap) of door zelf ketens aan te vinken. Maximaal 2.
import { h, toast, loading } from './dom.js';
import { createAppState, MAX_STORES } from '../state.js';
import { loadMeta } from '../data/priceData.js';
import { freshness } from '../format.js';
import { getPosition, findNearby, RADIUS_M } from '../stores/nearby.js';

export function renderStoresView(container, { store }) {
  const state = createAppState(store);
  const section = h('section', { class: 'view' }, h('h2', { class: 'view-title' }, 'Winkels'), loading());
  container.append(section);
  let meta = null;
  let nearby = null;

  loadMeta()
    .then((m) => (meta = m))
    .catch(() => (meta = null))
    .finally(() => section.isConnected && render());

  function toggle(id) {
    const selected = state.getStores();
    if (selected.includes(id)) {
      state.setStores(selected.filter((x) => x !== id));
    } else if (selected.length >= MAX_STORES) {
      toast(`Je kunt maximaal ${MAX_STORES} winkels kiezen. Haal er eerst één weg.`);
      return;
    } else {
      state.setStores([...selected, id]);
      toast('Winkel gekozen ✓');
    }
    render();
  }

  async function searchNearby(button) {
    button.disabled = true;
    button.textContent = 'Locatie zoeken…';
    try {
      const position = await getPosition();
      button.textContent = 'Supermarkten zoeken…';
      nearby = { stores: await findNearby(position) };
    } catch (e) {
      nearby = { error: e.message };
    }
    render();
  }

  function chainRow(chain, extra = null) {
    const selected = state.getStores().includes(chain.id);
    const fresh = freshness(chain);
    const disabled = fresh.level === 'leeg';
    return h(
      'button',
      {
        type: 'button',
        class: `store-row${selected ? ' selected' : ''}`,
        'aria-pressed': String(selected),
        disabled,
        onclick: () => toggle(chain.id),
      },
      h('span', { class: 'store-check', 'aria-hidden': 'true' }, selected ? '✓' : ''),
      h(
        'span',
        { class: 'store-text' },
        h('strong', {}, chain.name),
        extra && h('span', { class: 'hint' }, extra),
        h('span', { class: `badge badge-${fresh.level}` }, fresh.label),
      ),
    );
  }

  function render() {
    const selected = state.getStores();
    const chainsById = Object.fromEntries((meta?.chains ?? []).map((c) => [c.id, c]));

    const nearbyCard = h(
      'div',
      { class: 'card' },
      h('h3', { class: 'card-title' }, 'In de buurt'),
      h('p', { class: 'hint' }, `Weekmand vraagt OpenStreetMap welke supermarkten er binnen ${RADIUS_M / 1000} km zijn. Je locatie wordt afgerond, alleen hiervoor gebruikt en niet bewaard.`),
      h('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: (e) => searchNearby(e.currentTarget) }, '📍 Zoek supermarkten in de buurt'),
      nearby?.error && h('p', { class: 'notice notice-warn notice-inline', role: 'alert' }, nearby.error),
      nearby?.stores &&
        (nearby.stores.length
          ? h(
              'div',
              { class: 'store-list' },
              nearby.stores.map((s) => {
                const extra = `${s.distance.toFixed(1).replace('.', ',')} km · ${s.name}${s.address ? `, ${s.address}` : ''}${s.count > 1 ? ` (+${s.count - 1} meer)` : ''}`;
                const chain = s.chainId && chainsById[s.chainId];
                return chain
                  ? chainRow(chain, extra)
                  : h('div', { class: 'store-row disabled' }, h('span', { class: 'store-check' }), h('span', { class: 'store-text' }, h('strong', {}, s.name), h('span', { class: 'hint' }, extra), h('span', { class: 'badge badge-leeg' }, 'Geen prijsdata voor deze winkel')));
              }),
            )
          : h('p', { class: 'hint hint-below' }, `Geen supermarkten gevonden binnen ${RADIUS_M / 1000} km.`)),
    );

    const allCard = h(
      'div',
      { class: 'card' },
      h('h3', { class: 'card-title' }, 'Alle ketens'),
      meta
        ? h('div', { class: 'store-list' }, meta.chains.map((c) => chainRow(c)))
        : h('p', { class: 'notice notice-warn notice-inline' }, 'De prijsdata kon niet geladen worden. Je kunt nog steeds een menu maken; prijzen zijn dan schattingen.'),
    );

    section.replaceChildren(
      h('h2', { class: 'view-title' }, 'Winkels'),
      h('p', { class: 'intro' }, `Kies 1 of 2 supermarktketens. Weekmand zoekt daar de goedkoopste producten voor je lijst.`),
      h('p', { class: 'notice' }, 'Prijzen gelden per keten, niet per filiaal. In jouw winkel kan een prijs afwijken. Bij een verouderde keten zijn de prijzen alleen een indicatie.'),
      h(
        'p',
        { class: `notice ${selected.length ? 'notice-ok' : 'notice-warn'}`, 'aria-live': 'polite' },
        selected.length
          ? [`✓ Gekozen: ${selected.map((id) => chainsById[id]?.name ?? id).join(' en ')}. `, h('a', { href: '#/menu', class: 'next-link' }, 'Volgende: je weekmenu →')]
          : 'Nog geen winkel gekozen.',
      ),
      nearbyCard,
      allCard,
      meta && h('p', { class: 'hint' }, `Prijsdata: ${meta.source.name} (${meta.source.license}-licentie), bijgewerkt op ${new Date(meta.generatedAt).toLocaleDateString('nl-NL')}.`),
    );
  }
}
