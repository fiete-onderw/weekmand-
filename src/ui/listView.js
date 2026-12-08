// Boodschappenlijst, ontworpen als kassabon (zie docs/ontwerp.md):
// per winkel één bon met afdelingen, bedragen rechts, onderaan een meelopende kassastrook.
// Hier staat alleen schermcode; de rekenlogica zit in src/list/.

import { h, setContent, toast, skeleton, openSheet, pageHead, banner } from './dom.js';
import { icon } from './icons.js';
import { loadPlanningData } from '../state.js';
import { computeNeeds, buildList } from '../list/buildList.js';
import { setProductChoice, setOwnPrice, clearOwnPrice, parseOwnPrice } from '../list/userPrices.js';
import { topOptions } from '../list/topOptions.js';
import { euro, formatAmount, freshnessShort, formatDate, unitPriceText } from '../format.js';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const amountInput = (n) => n.toFixed(2).replace('.', ',');

export function renderListView(container, { store }) {
  const view = h('section', { class: 'view list-view' }, pageHead('Boodschappen'), ...skeleton(48, 320, 220));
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

  // -------------------------------------------------------------------------
  // Het scherm
  // -------------------------------------------------------------------------

  function render() {
    const { state, profile, prices } = data;
    if (!state.getMenu()) {
      setContent(
        view,
        pageHead('Boodschappen'),
        h('div', { class: 'empty' }, h('h2', {}, 'Nog geen lijst'), h('p', {}, 'Je lijst wordt gemaakt uit je weekmenu.'), h('a', { class: 'btn btn-primary btn-lg btn-block', href: '#/menu' }, 'Naar je weekmenu')),
      );
      return;
    }

    const { menu, list } = currentList();
    const checks = state.getChecks(menu.createdAt);
    const all = [...list.stores.flatMap((s) => s.items), ...list.unmatched];
    const done = all.filter((i) => checks.has(i.key));
    const remaining = all.length - done.length;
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
      }, reducedMotion() ? 0 : 200);
    };

    const row = (item) => itemRow(item, checks.has(item.key), toggle);
    const chainMeta = Object.fromEntries(prices.selected.map((c) => [c.id, c]));
    const staleNote = (chainId) => {
      const c = chainMeta[chainId];
      if (!c || freshnessShort(c).level !== 'verouderd') return null;
      return h('p', { class: 'bon-note warn' }, icon('clock', 14), `Deze prijzen zijn van ${formatDate(c.lastChanged)} en kunnen in de winkel anders zijn.`);
    };
    const bon = (s) => {
      const open = s.departments.map((d) => ({ ...d, items: d.items.filter((i) => !checks.has(i.key)) })).filter((d) => d.items.length);
      if (!open.length) return null;
      return h(
        'section',
        { class: 'bon', 'aria-label': `Boodschappen bij ${s.chainName}` },
        h('div', { class: 'bon-head' }, h('h2', { translate: 'no' }, s.chainName), h('span', { class: 'amount' }, euro(s.total))),
        staleNote(s.chainId),
        open.map((d) => [h('h3', { class: 'bon-dept' }, h('span', {}, d.label)), d.items.map(row)]),
      );
    };
    const unmatched = list.unmatched.filter((i) => !checks.has(i.key));

    setContent(
      view,
      pageHead('Boodschappen', remaining ? `Nog ${remaining} van ${all.length} producten` : 'Alles staat in je mandje'),
      !remaining && all.length > 0 && banner('info', 'Klaar. Alles staat in je mandje.'),
      prices.error && banner('warn', prices.error),
      list.stores.length > 1 &&
        h(
          'div',
          { class: 'segmented', role: 'group', 'aria-label': 'Toon winkel' },
          [{ id: null, label: 'Alles' }, ...list.stores.map((s) => ({ id: s.chainId, label: s.chainName }))].map((opt) =>
            h('button', { type: 'button', 'aria-pressed': String(filter === opt.id), onclick: () => ((filter = opt.id), render()) }, opt.label),
          ),
        ),
      list.stores.filter((s) => !filter || s.chainId === filter).map(bon),
      !filter &&
        unmatched.length > 0 &&
        h(
          'section',
          { class: 'bon', 'aria-label': 'Niet gevonden bij je winkels' },
          h('div', { class: 'bon-head' }, h('h2', {}, 'Zelf kiezen in de winkel'), h('span', { class: 'amount' }, `± ${euro(list.estimatedTotal)}`)),
          h('p', { class: 'bon-note' }, 'Hiervoor vond Weekmand geen passend product bij je winkels. De prijs is een schatting.'),
          unmatched.map(row),
        ),
      done.length > 0 &&
        fold(
          `In je mandje (${done.length})`,
          null,
          h('div', { class: 'bon bon-flat' }, done.map(row)),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-block',
              onclick: () => {
                if (!confirm(`Alle ${done.length} vinkjes weghalen? Alles komt dan weer op je lijst.`)) return;
                state.setChecks(menu.createdAt, []);
                toast('Alles staat weer op je lijst');
                render();
              },
            },
            'Alles weer op de lijst zetten',
          ),
        ),
      list.pantry.length > 0 && pantryFold(list.pantry),
      priceFold(prices),
      receipt(list.total, profile.weeklyBudget, done.length, all.length),
    );

    function pantryFold(pantry) {
      const missing = pantry.filter((p) => !p.have).length;
      return fold(
        'Voorraadkast',
        missing ? `${missing} op je lijst` : 'alles in huis',
        h('p', { class: 'muted small fold-intro' }, 'Tik aan wat je al in huis hebt. Dat komt dan niet op je lijst; Weekmand onthoudt het.'),
        h(
          'div',
          { class: 'pills' },
          pantry.map((p) =>
            h(
              'label',
              { class: 'pill' },
              h('input', {
                type: 'checkbox',
                checked: p.have,
                onchange: (e) => {
                  const have = state.getPantry();
                  if (e.target.checked) have.add(p.ingId);
                  else have.delete(p.ingId);
                  state.setPantry(have);
                  render();
                },
              }),
              h('span', {}, p.name),
            ),
          ),
        ),
        { open: (pantryOpen ??= state.getPantry().size === 0), ontoggle: (e) => (pantryOpen = e.target.open) },
      );
    }
  }

  /** Eén product op de lijst: hele rij = afvinken; rechts de prijsknop en "ander product". */
  function itemRow(item, checked, toggle) {
    const o = item.option;
    const el = h('div', { class: `item${checked ? ' done' : ''}` });
    const product = o?.cand ? `${o.packs > 1 ? `${o.packs} × ` : ''}${o.cand.n}${o.cand.s ? `, ${o.cand.s}` : ''}` : null;
    const priceText = o ? (o.estimated ? `± ${euro(o.cost)}` : euro(o.cost)) : '–';
    el.append(
      h(
        'label',
        { class: 'item-main' },
        h('input', { type: 'checkbox', class: 'check', checked, 'aria-label': `${item.name}, ${formatAmount(item.need, item.unit)}${checked ? ', in je mandje' : ''}`, onchange: (e) => toggle(el, item, e.target.checked) }),
        h(
          'span',
          { class: 'item-text' },
          h('span', { class: 'item-name' }, item.name, ' ', h('span', { class: 'item-amount' }, formatAmount(item.need, item.unit))),
          !checked && product && h('span', { class: 'item-product' }, product),
          !checked && priceLine(item),
        ),
      ),
      checked
        ? h('span', { class: 'amount item-done-price' }, priceText)
        : h(
            'span',
            { class: 'item-actions' },
            h('button', { type: 'button', class: `price-btn${o?.ownPrice ? ' own' : ''}`, 'aria-label': `Prijs aanpassen voor ${item.name}, nu ${priceText}`, onclick: () => editPrice(item) }, h('span', { class: 'amount' }, priceText), icon('edit', 14)),
            o?.chainId && h('button', { type: 'button', class: `swap-btn${item.priceStatus === 'controleer' && !o.userChoice ? ' attention' : ''}`, 'aria-label': `Ander product kiezen voor ${item.name}`, onclick: () => chooseProduct(item) }, icon('swap', 18)),
          ),
    );
    return el;
  }

  /** Bron en datum van de prijs, in gewone woorden. */
  function priceLine(item) {
    const o = item.option;
    if (o?.ownPrice) {
      const changed = o.storePriceNow !== null && o.storePriceNow !== undefined;
      return [
        h('span', { class: 'item-source own' }, icon('edit', 13), `Jouw prijs, ingevuld op ${formatDate(o.ownPrice.date)}`),
        changed && h('span', { class: 'item-source warn' }, `Winkelprijs is nu ${euro(o.storePriceNow)}`),
      ];
    }
    if (!o || o.estimated) return h('span', { class: 'item-source' }, 'Geschatte prijs');
    const date = o.priceDate ? `prijs van ${formatDate(o.priceDate)}` : 'datum onbekend';
    const flags = {
      verouderd: h('span', { class: 'item-source warn' }, icon('clock', 13), `${o.source}, ${date}`, h('span', { class: 'visually-hidden' }, ', kan verouderd zijn')),
      controleer: h('span', { class: 'item-source warn' }, icon('alert', 13), `Controleer of dit product past (${o.source}, ${date})`),
      gecontroleerd: h('span', { class: 'item-source ok' }, icon('check', 13), `${o.source}, ${date}`),
    };
    return flags[item.priceStatus] ?? h('span', { class: 'item-source' }, `${o.source}, ${date}`);
  }

  function priceFold(prices) {
    return fold(
      'Over de prijzen',
      null,
      h(
        'div',
        { class: 'price-note' },
        prices.selected.length
          ? h(
              'ul',
              {},
              prices.selected.map((c) => {
                const f = freshnessShort(c);
                return h('li', {}, h('span', {}, `${c.name}, via ${c.source?.name ?? 'Checkjebon'}`), h('span', { class: `status status-${f.level}` }, f.label));
              }),
            )
          : h('p', {}, 'Je hebt nog geen winkel gekozen, dus alle prijzen zijn schattingen. ', h('a', { href: '#/winkels' }, 'Kies winkels')),
        h('p', {}, 'Prijzen gelden per keten, niet per filiaal, en kunnen in de winkel afwijken. “Gecontroleerd” betekent: het product past zeker en de prijs is hooguit 14 dagen oud.'),
      ),
    );
  }

  // -------------------------------------------------------------------------
  // Panelen
  // -------------------------------------------------------------------------

  function editPrice(item) {
    const { state } = data;
    const o = item.option;
    const storeOpt = o?.ownPrice ? o.storeOption : o; // de winkelprijs, zonder eigen prijs
    const perPack = Boolean(storeOpt?.cand);
    const own = state.getOverrides()[item.ingId]?.price;
    const input = h('input', {
      class: 'input',
      id: 'own-price',
      name: 'prijs',
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      enterkeyhint: 'done',
      placeholder: `bijv. ${storeOpt?.cand ? amountInput(storeOpt.cand.p) : '2,49'}…`,
      value: o?.ownPrice ? amountInput(o.ownPrice.amount) : '',
      'aria-describedby': 'own-price-hint own-price-error',
    });
    const error = h('p', { class: 'error', id: 'own-price-error', 'aria-live': 'polite' });
    input.addEventListener('input', () => {
      // Oude foutmelding weg zodra je opnieuw typt.
      error.textContent = '';
      input.removeAttribute('aria-invalid');
    });
    const finish = (overrides, message) => {
      state.setOverrides(overrides);
      close();
      toast(message);
      load();
    };
    const save = (e) => {
      e.preventDefault();
      const result = parseOwnPrice(input.value);
      if (result.error) {
        error.textContent = result.error;
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      finish(setOwnPrice(state.getOverrides(), item.ingId, { amount: result.value, option: storeOpt }), 'Jouw prijs is opgeslagen');
    };
    const close = openSheet(
      `Prijs aanpassen: ${item.name}`,
      storeOpt?.cand &&
        h(
          'div',
          { class: 'sheet-facts' },
          h('p', { class: 'strong' }, `${storeOpt.packs > 1 ? `${storeOpt.packs} × ` : ''}${storeOpt.cand.n}${storeOpt.cand.s ? `, ${storeOpt.cand.s}` : ''}`),
          h('p', { class: 'muted small' }, `Winkelprijs ${euro(storeOpt.cand.p)} per pak bij ${storeOpt.chainName}. ${storeOpt.source}, ${storeOpt.priceDate ? `prijs van ${formatDate(storeOpt.priceDate)}` : 'datum onbekend'}.`),
        ),
      o?.storePriceNow !== null && o?.storePriceNow !== undefined && own?.storePrice && banner('info', `Winkelprijs is nu ${euro(o.storePriceNow)}. Toen je jouw prijs invulde was dat ${euro(own.storePrice)}.`),
      h(
        'form',
        { class: 'sheet-form', onsubmit: save, novalidate: true },
        h('label', { class: 'label', for: 'own-price' }, perPack ? 'Jouw prijs per pak' : 'Jouw prijs voor deze hoeveelheid'),
        h('span', { class: 'hint', id: 'own-price-hint' }, perPack && storeOpt.packs > 1 ? `Je hebt ${storeOpt.packs} pakken nodig; Weekmand rekent dat zelf uit.` : 'Bijvoorbeeld 2,49.'),
        h('div', { class: 'money' }, h('span', { 'aria-hidden': 'true' }, '€'), input),
        error,
        h(
          'div',
          { class: 'stack' },
          h('button', { type: 'submit', class: 'btn btn-primary btn-lg btn-block' }, 'Prijs opslaan'),
          o?.ownPrice && h('button', { type: 'button', class: 'btn btn-tonal btn-block', onclick: () => finish(clearOwnPrice(state.getOverrides(), item.ingId), 'Winkelprijs staat weer op je lijst') }, 'Terug naar winkelprijs'),
        ),
        h('p', { class: 'muted small' }, 'Jouw prijs blijft alleen op dit toestel. Er wordt niets verstuurd.'),
      ),
    );
  }

  function chooseProduct(item) {
    const { state, prices, ctx } = data;
    const ing = ctx.ingredientsById[item.ingId];
    const all = prices.index.options(item.ingId, item.need);
    const top = topOptions(all);
    const topLinks = new Set(top.map((o) => `${o.chainId}|${o.cand.l}`));
    const rest = all.filter((o) => !topLinks.has(`${o.chainId}|${o.cand.l}`));
    const current = item.option;
    const isCurrent = (o) => current?.cand?.l === o.cand.l && current?.chainId === o.chainId;

    const pick = (o) => {
      const before = state.getOverrides()[item.ingId]?.price;
      const next = setProductChoice(state.getOverrides(), item.ingId, o);
      state.setOverrides(next);
      close();
      toast(before && !next[item.ingId]?.price ? 'Product gekozen. Je eigen prijs hoorde bij het vorige product en is weggehaald.' : o ? 'Product gekozen' : 'Weekmand kiest weer zelf');
      load();
    };

    const optionCard = (o) =>
      h(
        'article',
        { class: `option-card${isCurrent(o) ? ' current' : ''}` },
        h('div', { class: 'option-top' }, h('span', { class: 'option-chain', translate: 'no' }, o.chainName), h('span', { class: 'amount option-total' }, euro(o.cost))),
        h('p', { class: 'option-name' }, o.cand.n),
        h('p', { class: 'muted small' }, `${o.packs} ${o.packs === 1 ? 'pak' : 'pakken'} van ${o.cand.s || formatAmount(o.cand.a, ing.unit)}, ${unitPriceText(o.unitPrice, ing)}`),
        h(
          'p',
          { class: `small option-status${o.verified ? ' ok' : o.age === 'verouderd' || !o.confident ? ' warn' : ''}` },
          o.verified ? icon('check', 13) : o.age === 'verouderd' || !o.confident ? icon('alert', 13) : null,
          optionStatus(o),
        ),
        h(
          'div',
          { class: 'option-actions' },
          isCurrent(o) ? h('span', { class: 'chip chip-ok' }, 'Nu op je lijst') : h('button', { type: 'button', class: 'btn btn-tonal', onclick: () => pick(o) }, 'Kies dit product'),
          h('a', { class: 'btn btn-ghost', href: o.link, target: '_blank', rel: 'noopener noreferrer' }, `Bekijk bij ${o.chainName}`, icon('external', 15)),
        ),
      );

    const close = openSheet(
      `${item.name}, ${formatAmount(item.need, item.unit)}`,
      top.length
        ? [h('h3', { class: 'sub-title' }, `Goedkoopste opties voor ${formatAmount(item.need, item.unit)}`), h('div', { class: 'options' }, top.map(optionCard))]
        : h('p', { class: 'muted' }, 'Weekmand vond geen producten met een bekende verpakking. Kies hieronder zelf, of pas de prijs aan.'),
      rest.length > 0 &&
        h(
          'details',
          { class: 'fold' },
          h('summary', {}, h('span', {}, `Meer producten (${rest.length})`), icon('chevron', 18)),
          h(
            'div',
            { class: 'options' },
            rest.map((o) =>
              h(
                'button',
                { type: 'button', class: `option${isCurrent(o) ? ' current' : ''}`, onclick: () => pick(o) },
                h('span', { class: 'item-text' }, h('strong', {}, o.cand.n), h('span', { class: 'item-product' }, `${o.chainName}${o.cand.s ? `, ${o.cand.s}` : ''}${o.packs > 1 ? `, ${o.packs} pakken` : ''}`), !o.confident && h('span', { class: 'item-source warn' }, 'Controleer of dit product past')),
                h('span', { class: 'amount' }, euro(o.cost)),
              ),
            ),
          ),
        ),
      current?.userChoice && h('button', { type: 'button', class: 'btn btn-ghost btn-block', onclick: () => pick(null) }, 'Laat Weekmand weer kiezen'),
    );
  }
}

/** Eén zin over een optie: gecontroleerd, verouderd of onzeker, met datum en bron. */
function optionStatus(o) {
  const when = o.priceDate ? `prijs van ${formatDate(o.priceDate)} via ${o.source}` : `prijs via ${o.source}`;
  if (o.verified) return `Gecontroleerd, ${when}`;
  if (!o.confident) return `Controleer of dit product past; ${when}`;
  if (o.age === 'verouderd') return `${when[0].toUpperCase()}${when.slice(1)}, kan verouderd zijn`;
  return `${when[0].toUpperCase()}${when.slice(1)}`;
}

/** Inklapbaar blok met een titel en een korte toelichting rechts. */
function fold(title, aside, ...rest) {
  const last = rest.at(-1);
  const props = last && !(last instanceof Node) && !Array.isArray(last) ? rest.pop() : {};
  return h(
    'details',
    { class: 'fold', ...props },
    h('summary', {}, h('span', {}, title, aside && h('span', { class: 'muted small' }, `, ${aside}`)), icon('chevron', 18)),
    h('div', { class: 'fold-body' }, ...rest),
  );
}

/** De kassastrook: plakt onderaan en loopt mee met je totaal, budget en mandje. */
function receipt(total, budget, done, count) {
  const share = budget ? total / budget : 0;
  const level = share > 1 ? 'over' : share > 0.9 ? 'near' : 'ok';
  return h(
    'div',
    { class: `receipt ${level}`, role: 'status', 'aria-live': 'polite' },
    h(
      'div',
      { class: 'receipt-row' },
      h('span', { class: 'receipt-total' }, 'Totaal ', h('span', { class: 'amount' }, euro(total))),
      h('span', { class: 'receipt-budget' }, budget ? (total > budget ? `${euro(total - budget)} boven budget` : `nog ${euro(budget - total)} over`) : 'geen budget ingesteld'),
    ),
    h(
      'div',
      { class: 'receipt-row' },
      h('span', { class: 'receipt-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${count ? Math.round((done / count) * 100) : 0}%` })),
      h('span', { class: 'receipt-count' }, `${done} van ${count} in je mandje`),
    ),
  );
}
