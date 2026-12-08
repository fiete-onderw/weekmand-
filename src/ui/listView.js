// Boodschappenlijst: per winkel en afdeling, met prijzen, budget en afvinken.
import { h, setContent, toast, skeleton, budgetBar, openSheet, pageHead, banner, avatar } from './dom.js';
import { icon } from './icons.js';
import { loadPlanningData } from '../state.js';
import { computeNeeds, buildList } from '../list/buildList.js';
import { setProductChoice, setOwnPrice, clearOwnPrice, parseOwnPrice } from '../list/userPrices.js';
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
          checked && h('span', { class: 'item-price' }, o ? (o.estimated ? `± ${euro(o.cost)}` : euro(o.cost)) : '–'),
        ),
        !checked &&
          h(
            'button',
            { type: 'button', class: `item-price-btn${o?.ownPrice ? ' own' : ''}`, 'aria-label': `Prijs aanpassen voor ${item.name}`, title: 'Prijs aanpassen', onclick: () => editPrice(item) },
            h('span', {}, o ? (o.estimated ? `± ${euro(o.cost)}` : euro(o.cost)) : '–'),
            icon('edit', 13),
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
      if (o?.ownPrice) {
        return [
          h('span', { class: 'item-source own' }, icon('edit', 13), `Jouw prijs · ${formatDate(o.ownPrice.date)}`),
          o.storePriceNow !== null && o.storePriceNow !== undefined && h('span', { class: 'item-source stale' }, `Winkelprijs is nu ${euro(o.storePriceNow)}`),
        ];
      }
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

  function editPrice(item) {
    const { state } = data;
    const o = item.option;
    const store = o?.ownPrice ? o.storeOption : o; // de winkelprijs (zonder eigen prijs)
    const perPack = Boolean(store?.cand);
    const input = h('input', {
      class: 'input',
      id: 'own-price',
      name: 'prijs',
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      enterkeyhint: 'done',
      placeholder: store?.cand ? euro(store.cand.p).replace('€ ', '') : '2,49',
      value: o?.ownPrice ? String(o.ownPrice.amount.toFixed(2)).replace('.', ',') : '',
      'aria-describedby': 'own-price-hint own-price-error',
    });
    const error = h('p', { class: 'error', id: 'own-price-error', 'aria-live': 'polite' });
    const save = (e) => {
      e.preventDefault();
      const result = parseOwnPrice(input.value);
      if (result.error) {
        error.textContent = result.error;
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      state.setOverrides(setOwnPrice(state.getOverrides(), item.ingId, { amount: result.value, option: store }));
      close();
      toast('Jouw prijs is opgeslagen');
      load();
    };
    const reset = () => {
      state.setOverrides(clearOwnPrice(state.getOverrides(), item.ingId));
      close();
      toast('Terug naar de winkelprijs');
      load();
    };
    const close = openSheet(
      `${item.name} · prijs aanpassen`,
      store?.cand &&
        h(
          'div',
          { class: 'price-facts' },
          h('p', { class: 'item-product' }, `${store.packs > 1 ? `${store.packs}× ` : ''}${store.cand.n}${store.cand.s ? ` · ${store.cand.s}` : ''}`),
          h('p', { class: 'muted small' }, `Winkelprijs ${euro(store.cand.p)} per pak bij ${store.chainName} · ${store.source}, ${store.priceDate ? `prijs van ${formatDate(store.priceDate)}` : 'datum onbekend'}`),
        ),
      o?.storePriceNow !== null && o?.storePriceNow !== undefined && banner('info', `Winkelprijs is nu ${euro(o.storePriceNow)}. Toen je jouw prijs invulde was dat ${euro(o.storeOption.cand ? state.getOverrides()[item.ingId]?.price?.storePrice ?? o.storeOption.cand.p : o.storeOption.cost)}.`),
      h(
        'form',
        { class: 'price-form', onsubmit: save, novalidate: true },
        h('label', { class: 'label', for: 'own-price' }, perPack ? 'Jouw prijs per pak' : 'Jouw prijs voor deze hoeveelheid'),
        h('span', { class: 'hint', id: 'own-price-hint' }, perPack ? `Je betaalt dan ${store.packs > 1 ? `${store.packs} × jouw prijs` : 'jouw prijs'}. Gebruik een komma, bijvoorbeeld 2,49.` : 'Gebruik een komma, bijvoorbeeld 2,49.'),
        h('div', { class: 'money' }, h('span', { 'aria-hidden': 'true' }, '€'), input),
        error,
        h('div', { class: 'stack' }, h('button', { type: 'submit', class: 'btn btn-primary btn-lg btn-block' }, 'Opslaan'), o?.ownPrice && h('button', { type: 'button', class: 'btn btn-tonal btn-block', onclick: reset }, 'Terug naar winkelprijs')),
        h('p', { class: 'muted small' }, 'Jouw prijs wordt alleen op dit toestel bewaard. Er wordt niets verstuurd.'),
      ),
    );
    setTimeout(() => input.focus(), 50);
  }

  function chooseProduct(item) {
    const { state, prices } = data;
    const options = prices.index.options(item.ingId, item.need);
    const current = item.option;
    const pick = (o) => {
      state.setOverrides(setProductChoice(state.getOverrides(), item.ingId, o));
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
