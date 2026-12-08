// Boodschappenlijst: per winkel en afdeling, met prijzen, budget en afvinken.
import { h, setContent, toast, skeleton, budgetBar, openSheet, pageHead, banner, avatar } from './dom.js';
import { icon } from './icons.js';
import { loadPlanningData } from '../state.js';
import { computeNeeds, buildList } from '../list/buildList.js';
import { euro, formatAmount, freshnessShort, formatDate } from '../format.js';


export function renderListView(container, { store }) {
  const view = h('section', { class: 'view' }, pageHead('Boodschappen'), ...skeleton(150, 56, 220, 220));
  container.append(view);
  let data = null;
  let filter = null; // null = alle winkels
  let busy = false;
  let pantryOpen = null; // null = nog niet bepaald

  const load = () =>
    loadPlanningData(store).then((d) => {
      data = d;
      if (view.isConnected) render();
    });
  load();

  function currentList() {
    const { state, ctx, profile, prices, basics } = data;
    const menu = state.getMenu();
    const needs = computeNeeds({ days: menu.days, recipesById: ctx.recipesById, ingredientsById: ctx.ingredientsById, profile, basics });
    return { menu, list: buildList({ needs, ingredientsById: ctx.ingredientsById, priceIndex: prices.index, pantryHave: state.getPantry() }) };
  }

  function render() {
    const { state, profile, prices } = data;
    if (!state.getMenu()) {
      setContent(view, 
        pageHead('Boodschappen'),
        h('div', { class: 'card empty' }, h('div', { class: 'emoji', 'aria-hidden': 'true' }, '🛒'), h('h2', {}, 'Nog geen lijst'), h('p', {}, 'Je lijst wordt automatisch gemaakt uit je weekmenu.'), h('a', { class: 'btn btn-primary btn-lg btn-block', href: '#/menu' }, 'Naar je weekmenu')),
      );
      return;
    }

    const { menu, list } = currentList();
    const checks = state.getChecks(menu.createdAt);
    const all = [...list.stores.flatMap((s) => s.items), ...list.unmatched];
    const done = all.filter((i) => checks.has(i.key));
    const budget = profile.weeklyBudget;
    if (filter && !list.stores.some((s) => s.chainId === filter)) filter = null;

    const toggle = (row, item, checked) => {
      if (busy) return;
      busy = true;
      if (checked) checks.add(item.key);
      else checks.delete(item.key);
      state.setChecks(menu.createdAt, checks);
      row.classList.add('leaving');
      setTimeout(() => {
        busy = false;
        render();
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
    };

    const itemRow = (item) => {
      const o = item.option;
      const checked = checks.has(item.key);
      const product = o?.cand ? `${o.packs > 1 ? `${o.packs}× ` : ''}${o.cand.n}${o.cand.s ? ` · ${o.cand.s}` : ''}` : 'Kies zelf in de winkel';
      const row = h('div', { class: `item${checked ? ' done' : ''}` });
      row.append(
        h(
          'label',
          { class: 'item-main' },
          h('input', { type: 'checkbox', class: 'check', checked, 'aria-label': `${item.name} ${checked ? 'afgevinkt' : 'afvinken'}`, onchange: (e) => toggle(row, item, e.target.checked) }),
          h(
            'span',
            { class: 'item-text' },
            h('span', { class: 'item-name' }, item.name, ' ', h('span', { class: 'item-amount' }, formatAmount(item.need, item.unit))),
            h('span', { class: 'item-product' }, product),
            !checked && priceLine(item),
            !checked &&
              (item.uncertain || o?.userChoice) &&
              h('span', { class: 'item-flags' }, o?.userChoice ? h('span', { class: 'chip chip-ok' }, 'Jouw keuze') : o?.estimated || !o ? h('span', { class: 'chip' }, 'Prijs geschat') : h('span', { class: 'chip chip-warn' }, 'Controleer product')),
          ),
          h('span', { class: 'item-price' }, o ? (o.estimated ? `± ${euro(o.cost)}` : euro(o.cost)) : '–'),
        ),
        o?.chainId && !checked
          ? h('button', { type: 'button', class: `item-swap${item.uncertain && !o.userChoice ? ' uncertain' : ''}`, 'aria-label': `Ander product kiezen voor ${item.name}`, onclick: () => chooseProduct(item) }, icon('swap', 18))
          : null,
      );
      return row;
    };

    // Bron en datum van de prijs; een verouderde prijs krijgt een rustige waarschuwing.
    const priceLine = (item) => {
      const o = item.option;
      if (!o || o.estimated) return h('span', { class: 'item-source' }, 'Geschatte prijs: niet gevonden bij je winkels');
      const date = o.priceDate ? `prijs van ${formatDate(o.priceDate)}` : 'datum onbekend';
      if (item.priceStatus === 'verouderd') {
        return h('span', { class: 'item-source stale' }, icon('clock', 13), `${o.source} · ${date} · kan verouderd zijn`);
      }
      if (item.priceStatus === 'gecontroleerd') {
        return h('span', { class: 'item-source verified' }, icon('check', 13), `${o.source} · ${date}`);
      }
      return h('span', { class: 'item-source' }, `${o.source} · ${date}`);
    };

    const storeBlock = (s) => {
      const open = s.items.filter((i) => !checks.has(i.key));
      if (!open.length) return null;
      const departments = s.departments.map((d) => ({ ...d, items: d.items.filter((i) => !checks.has(i.key)) })).filter((d) => d.items.length);
      return [
        h('div', { class: 'store-heading' }, avatar(s.chainName), h('h2', {}, s.chainName), h('span', { class: 'muted' }, euro(s.total))),
        ...departments.map((d) => h('div', { class: 'group' }, h('div', { class: 'group-head' }, h('h3', {}, d.label)), d.items.map(itemRow))),
      ];
    };

    const visibleStores = list.stores.filter((s) => !filter || s.chainId === filter);
    const openUnmatched = list.unmatched.filter((i) => !checks.has(i.key));
    const remaining = all.length - done.length;

    setContent(view, 
      pageHead('Boodschappen', remaining ? `Nog ${remaining} van ${all.length} producten` : `Alles in je mandje`),
      h(
        'div',
        { class: 'card summary' },
        h('div', { class: 'summary-top' }, h('span', { class: 'muted' }, 'Totaal'), h('span', { class: 'big-number' }, euro(list.total))),
        budget && budgetBar(list.total, budget),
        h(
          'div',
          { class: 'summary-foot' },
          h('span', {}, budget ? (list.total > budget ? `${euro(list.total - budget)} boven budget` : `Nog ${euro(budget - list.total)} over`) : 'Geen budget ingesteld'),
          list.stores.length > 1 && h('span', {}, list.stores.map((s) => `${s.chainName} ${euro(s.total)}`).join(' · ')),
        ),
        h('div', { class: 'summary-foot' }, h('span', {}, 'In je mandje'), h('span', {}, `${done.length} van ${all.length}`)),
        h('div', { class: 'progress-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': all.length, 'aria-valuenow': done.length, 'aria-label': 'Afgevinkt' }, h('span', { style: `width:${all.length ? (done.length / all.length) * 100 : 0}%` })),
      ),
      !remaining && all.length > 0 && banner('info', 'Klaar! Alles staat in je mandje. Fijne week en eet smakelijk.'),
      list.stores.length > 1 &&
        h(
          'div',
          { class: 'segmented', role: 'group', 'aria-label': 'Toon winkel' },
          [{ id: null, label: 'Alles' }, ...list.stores.map((s) => ({ id: s.chainId, label: s.chainName }))].map((opt) =>
            h('button', { type: 'button', 'aria-pressed': String(filter === opt.id), onclick: () => ((filter = opt.id), render()) }, opt.label),
          ),
        ),
      list.pantry.length > 0 && pantryFold(list.pantry),
      priceFold(),
      ...visibleStores.flatMap(storeBlock).filter(Boolean),
      !filter &&
        openUnmatched.length > 0 && [
          h('div', { class: 'store-heading' }, h('span', { class: 'avatar', style: 'background:var(--faint)', 'aria-hidden': 'true' }, '?'), h('h2', {}, 'Zelf kiezen'), h('span', { class: 'muted' }, `± ${euro(list.estimatedTotal)}`)),
          h('div', { class: 'group' }, h('div', { class: 'group-head' }, h('h3', {}, 'Niet gevonden bij je winkels · prijs geschat')), openUnmatched.map(itemRow)),
        ],
      done.length > 0 &&
        h(
          'details',
          { class: 'group fold' },
          h('summary', {}, h('span', {}, `In je mandje (${done.length})`), icon('chevron', 18)),
          h('div', {}, done.map(itemRow)),
          h('div', { class: 'fold-body' }, h('button', { type: 'button', class: 'btn btn-ghost btn-block', onclick: () => { state.setChecks(menu.createdAt, []); toast('Alles weer op de lijst'); render(); } }, 'Alles weer uitvinken')),
        ),
    );

    function pantryFold(pantry) {
      const missing = pantry.filter((p) => !p.have).length;
      return h(
        'details',
        { class: 'group fold', open: (pantryOpen ??= state.getPantry().size === 0), ontoggle: (e) => (pantryOpen = e.target.open) },
        h('summary', {}, h('span', {}, 'Voorraadkast ', h('span', { class: 'muted small' }, missing ? `· ${missing} op je lijst` : '· alles in huis')), icon('chevron', 18)),
        h(
          'div',
          { class: 'fold-body' },
          h('p', { class: 'muted small', style: 'margin:0 0 12px' }, 'Tik aan wat je al in huis hebt. Dat komt dan niet op je lijst; Weekmand onthoudt het.'),
          h(
            'div',
            { class: 'pills' },
            pantry.map((p) =>
              h('label', { class: 'pill' }, h('input', { type: 'checkbox', checked: p.have, onchange: (e) => {
                const have = state.getPantry();
                if (e.target.checked) have.add(p.ingId);
                else have.delete(p.ingId);
                state.setPantry(have);
                render();
              } }), h('span', {}, p.name)),
            ),
          ),
        ),
      );
    }

    function priceFold() {
      return h(
        'details',
        { class: 'group fold' },
        h('summary', {}, h('span', {}, 'Over de prijzen'), icon('chevron', 18)),
        h(
          'div',
          { class: 'fold-body price-note' },
          prices.selected.length
            ? h('ul', {}, prices.selected.map((c) => {
                const f = freshnessShort(c);
                return h('li', {}, h('span', {}, c.name), h('span', { class: `status status-${f.level}` }, f.label));
              }))
            : h('p', { style: 'margin:0' }, 'Geen winkel gekozen: alle prijzen zijn schattingen. ', h('a', { href: '#/winkels' }, 'Kies winkels')),
          h('p', { style: 'margin:0' }, 'Prijzen komen van Checkjebon (per keten, niet per filiaal) en kunnen in de winkel afwijken. Aanbiedingen staan er niet in.'),
          prices.error && h('p', { style: 'margin:0' }, prices.error),
        ),
      );
    }
  }

  function chooseProduct(item) {
    const { state, prices } = data;
    const options = prices.index.options(item.ingId, item.need);
    const current = item.option;
    const pick = (o) => {
      const overrides = state.getOverrides();
      if (o) overrides[item.ingId] = { chainId: o.chainId, l: o.cand.l };
      else delete overrides[item.ingId];
      state.setOverrides(overrides);
      close();
      toast(o ? 'Product gekozen' : 'Weekmand kiest weer zelf');
      load();
    };
    const close = openSheet(
      `${item.name} · ${formatAmount(item.need, item.unit)}`,
      h('p', { class: 'muted small', style: 'margin:0' }, 'Gesorteerd op prijs voor de hoeveelheid die je nodig hebt. Bij "controleer" weet Weekmand niet zeker of het product past.'),
      h(
        'div',
        { class: 'options' },
        options.map((o) =>
          h(
            'button',
            { type: 'button', class: `option${current?.cand?.l === o.cand.l && current?.chainId === o.chainId ? ' current' : ''}`, onclick: () => pick(o) },
            h('span', { class: 'item-text' }, h('strong', {}, o.cand.n), h('span', { class: 'item-product' }, `${o.chainName}${o.cand.s ? ` · ${o.cand.s}` : ''}${o.packs > 1 ? ` · ${o.packs}×` : ''}`), !o.confident && h('span', { class: 'item-flags' }, h('span', { class: 'chip chip-warn' }, 'Controleer'))),
            h('span', { class: 'item-price' }, euro(o.cost)),
          ),
        ),
      ),
      h('button', { type: 'button', class: 'btn btn-tonal btn-block', onclick: () => pick(null) }, 'Laat Weekmand kiezen'),
    );
  }
}
