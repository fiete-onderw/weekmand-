// Winkels kiezen: via je locatie (OpenStreetMap) of door zelf ketens aan te tikken. Maximaal 2.
import { h, setContent, toast, skeleton, pageHead, banner, avatar } from './dom.js';
import { icon } from './icons.js';
import { createAppState, MAX_STORES } from '../state.js';
import { loadMeta } from '../data/priceData.js';
import { freshness, freshnessShort } from '../format.js';
import { getPosition, findNearby, RADIUS_M } from '../stores/nearby.js';

const LEVEL_ORDER = { actueel: 0, oud: 1, onbekend: 2, verouderd: 3, leeg: 4 };

export function renderStoresView(container, { store }) {
  const state = createAppState(store);
  const view = h('section', { class: 'view' }, pageHead('Winkels'), ...skeleton(120, 72, 72, 72));
  container.append(view);
  let meta = null;
  let nearby = null;
  let searching = false;

  loadMeta()
    .then((m) => (meta = m))
    .catch(() => (meta = null))
    .finally(() => view.isConnected && render());

  function toggle(id) {
    const selected = state.getStores();
    if (selected.includes(id)) state.setStores(selected.filter((x) => x !== id));
    else if (selected.length >= MAX_STORES) return toast(`Je kunt maximaal ${MAX_STORES} winkels kiezen`);
    else state.setStores([...selected, id]);
    render();
  }

  async function searchNearby() {
    searching = true;
    render();
    try {
      nearby = { stores: await findNearby(await getPosition()) };
    } catch (e) {
      nearby = { error: e.message };
    }
    searching = false;
    render();
  }

  function chainButton(chain, meta2 = null) {
    const selected = state.getStores().includes(chain.id);
    const fresh = freshness(chain);
    return h(
      'button',
      { type: 'button', class: `store${selected ? ' selected' : ''}`, 'aria-pressed': String(selected), disabled: fresh.level === 'leeg', onclick: () => toggle(chain.id) },
      avatar(chain.name),
      h(
        'span',
        { class: 'store-text' },
        h('span', { class: 'store-name' }, chain.name),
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

    const nearbyCard = h(
      'div',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Supermarkten in de buurt'),
      h('p', { class: 'card-sub' }, `Binnen ${RADIUS_M / 1000} km, via OpenStreetMap. Je locatie wordt afgerond en niet bewaard.`),
      !nearby?.stores &&
        h('button', { type: 'button', class: 'btn btn-tonal btn-block', disabled: searching, onclick: searchNearby }, icon('pin'), searching ? 'Zoeken…' : 'Zoek in de buurt'),
      nearby?.error && banner('warn', nearby.error),
      nearby?.stores &&
        (nearby.stores.length
          ? h(
              'div',
              { class: 'store-list' },
              nearby.stores.slice(0, 8).map((s) => {
                const where = `${s.distance.toFixed(1).replace('.', ',')} km · ${s.name}${s.address ? `, ${s.address}` : ''}`;
                const chain = s.chainId && chainsById[s.chainId];
                return chain
                  ? chainButton(chain, where)
                  : h('div', { class: 'store unknown' }, avatar(s.name), h('span', { class: 'store-text' }, h('span', { class: 'store-name' }, s.name), h('span', { class: 'store-meta' }, where), h('span', { class: 'status' }, 'Geen prijsdata voor deze winkel')));
              }),
            )
          : h('p', { class: 'muted' }, `Geen supermarkten gevonden binnen ${RADIUS_M / 1000} km.`)),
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
          : h('a', { class: 'btn btn-ghost btn-block', href: '#/menu' }, 'Later kiezen (prijzen worden geschat)'),
      ),
      meta && h('p', { class: 'muted small', style: 'text-align:center' }, `Bron: ${meta.source.name} (${meta.source.license}) · © OpenStreetMap-bijdragers`),
    );
  }
}
