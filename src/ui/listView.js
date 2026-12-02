// Boodschappenlijst: per winkel en afdeling, met prijzen, budget en afvinken.
import { h, toast, loading, budgetBar, openSheet } from './dom.js';
import { loadPlanningData } from '../state.js';
import { computeNeeds, buildList } from '../list/buildList.js';
import { euro, formatAmount, freshness } from '../format.js';

export function renderListView(container, { store }) {
  const section = h('section', { class: 'view' }, h('h2', { class: 'view-title' }, 'Boodschappenlijst'), loading());
  container.append(section);
  let data = null;

  const reload = () =>
    loadPlanningData(store).then((d) => {
      data = d;
      if (section.isConnected) render();
    });
  reload();

  function render() {
    const { state, ctx, profile, prices, basics } = data;
    const menu = state.getMenu();
    if (!menu) {
      section.replaceChildren(
        h('h2', { class: 'view-title' }, 'Boodschappenlijst'),
        h('div', { class: 'card empty-state' }, h('p', { class: 'big', 'aria-hidden': 'true' }, '🛒'), h('p', {}, 'Je lijst wordt gemaakt uit je weekmenu.'), h('a', { href: '#/menu', class: 'btn btn-primary btn-block' }, 'Maak eerst je weekmenu')),
      );
      return;
    }

    const pantryHave = state.getPantry();
    const needs = computeNeeds({ days: menu.days, recipesById: ctx.recipesById, ingredientsById: ctx.ingredientsById, profile, basics });
    const list = buildList({ needs, ingredientsById: ctx.ingredientsById, priceIndex: prices.index, pantryHave });
    const checks = state.getChecks(menu.createdAt);
    const allItems = [...list.stores.flatMap((s) => s.items), ...list.unmatched];
    const done = allItems.filter((i) => checks.has(i.key)).length;
    const budget = profile.weeklyBudget;

    const toggleCheck = (key, checked) => {
      if (checked) checks.add(key);
      else checks.delete(key);
      state.setChecks(menu.createdAt, checks);
      progress.textContent = progressText(allItems.filter((i) => checks.has(i.key)).length, allItems.length);
    };
    const progress = h('p', { class: 'progress', 'aria-live': 'polite' }, progressText(done, allItems.length));

    const summary = h(
      'div',
      { class: 'card summary' },
      h('div', { class: 'summary-row' }, h('span', {}, 'Totaal deze week'), h('strong', {}, euro(list.total))),
      budget && budgetBar(list.total, budget),
      budget && h('p', { class: 'hint hint-below' }, list.total > budget ? `${euro(list.total - budget)} boven je budget van ${euro(budget)}.` : `Binnen je budget van ${euro(budget)} (nog ${euro(budget - list.total)} over).`),
      list.stores.length > 1 && h('ul', { class: 'store-totals' }, list.stores.map((s) => h('li', {}, h('span', {}, s.chainName), h('span', {}, euro(s.total))))),
      list.estimatedTotal > 0 && h('p', { class: 'hint' }, `Waarvan ${euro(list.estimatedTotal)} geschat (niet gevonden bij je winkels).`),
      progress,
    );

    const dataNotice = h(
      'div',
      { class: 'notice' },
      h('strong', {}, 'Over de prijzen'),
      prices.selected.length
        ? h('ul', { class: 'freshness' }, prices.selected.map((c) => {
            const f = freshness(c);
            return h('li', {}, `${c.name}: `, h('span', { class: `badge badge-${f.level}` }, f.label));
          }))
        : h('p', {}, 'Geen winkels gekozen: alle prijzen zijn schattingen. ', h('a', { href: '#/winkels', class: 'next-link' }, 'Kies winkels →')),
      h('p', { class: 'hint' }, 'Prijzen komen van Checkjebon en kunnen in de winkel afwijken. Aanbiedingen staan er niet in.'),
    );

    const pantryCard =
      list.pantry.length > 0 &&
      h(
        'div',
        { class: 'card' },
        h('h3', { class: 'card-title' }, 'Voorraadkast'),
        h('p', { class: 'hint' }, 'Heb je dit al in huis? Tik het aan, dan komt het niet op je lijst. Weekmand onthoudt dit.'),
        h(
          'div',
          { class: 'pills' },
          list.pantry.map((p) =>
            h('label', { class: 'pill' }, h('input', { type: 'checkbox', checked: p.have, onchange: (e) => {
              if (e.target.checked) pantryHave.add(p.ingId);
              else pantryHave.delete(p.ingId);
              state.setPantry(pantryHave);
              reload();
            } }), h('span', {}, p.name)),
          ),
        ),
      );

    const storeSections = list.stores.map((s) =>
      h(
        'section',
        { class: 'store-section' },
        h('h3', { class: 'store-head' }, h('span', {}, s.chainName), h('span', {}, euro(s.total))),
        s.departments.map((dep) =>
          h('div', { class: 'card dept' }, h('h4', { class: 'dept-title' }, dep.label), dep.items.map((item) => itemRow(item, checks, toggleCheck))),
        ),
      ),
    );

    const unmatchedSection =
      list.unmatched.length > 0 &&
      h(
        'section',
        { class: 'store-section' },
        h('h3', { class: 'store-head' }, h('span', {}, 'Niet gevonden bij je winkels'), h('span', {}, list.estimatedTotal ? `± ${euro(list.estimatedTotal)}` : '')),
        h('p', { class: 'hint' }, 'Hiervoor vond Weekmand geen passend product. Kies het zelf in de winkel; de prijs is een schatting.'),
        h('div', { class: 'card dept' }, list.unmatched.map((item) => itemRow(item, checks, toggleCheck))),
      );

    section.replaceChildren(
      h('h2', { class: 'view-title' }, 'Boodschappenlijst'),
      summary,
      dataNotice,
      pantryCard,
      ...storeSections,
      unmatchedSection,
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost btn-block',
          onclick: () => {
            state.setChecks(menu.createdAt, []);
            toast('Alle vinkjes weggehaald');
            render();
          },
        },
        'Alles uitvinken',
      ),
    );
  }

  function itemRow(item, checks, toggleCheck) {
    const o = item.option;
    const productLine = o?.cand ? `${o.packs > 1 ? `${o.packs}× ` : ''}${o.cand.n}${o.cand.s ? ` (${o.cand.s})` : ''}` : 'Kies zelf een product';
    const price = o ? (o.estimated ? `± ${euro(o.cost)}` : euro(o.cost)) : '–';
    const checkbox = h('input', { type: 'checkbox', class: 'check', checked: checks.has(item.key), onchange: (e) => toggleCheck(item.key, e.target.checked) });

    return h(
      'div',
      { class: 'item' },
      h(
        'label',
        { class: 'item-main' },
        checkbox,
        h(
          'span',
          { class: 'item-text' },
          h('span', { class: 'item-name' }, h('strong', {}, item.name), ' ', h('span', { class: 'hint-inline' }, formatAmount(item.need, item.unit))),
          h('span', { class: 'item-product' }, productLine),
          h('span', { class: 'item-uses' }, usesText(item.uses)),
        ),
        h('span', { class: 'item-price' }, price),
      ),
      o?.chainId &&
        h(
          'button',
          { type: 'button', class: `item-choose${item.uncertain ? ' uncertain' : ''}`, onclick: () => chooseProduct(item) },
          item.uncertain ? '⚠️ Onzekere match – kies product' : o.userChoice ? 'Jouw keuze · wijzig' : 'Ander product',
        ),
    );
  }

  function chooseProduct(item) {
    const { state, prices } = data;
    const options = prices.index.options(item.ingId, item.need);
    const overrides = state.getOverrides();
    const pick = (o) => {
      if (o) overrides[item.ingId] = { chainId: o.chainId, l: o.cand.l };
      else delete overrides[item.ingId];
      state.setOverrides(overrides);
      close();
      toast(o ? 'Product gekozen ✓' : 'Weekmand kiest weer zelf');
      reload();
    };
    const close = openSheet(
      `${item.name} (${formatAmount(item.need, item.unit)})`,
      h('p', { class: 'hint' }, 'Gesorteerd op prijs voor de hoeveelheid die je nodig hebt. "Onzeker" betekent dat Weekmand niet zeker weet of het product past.'),
      h(
        'div',
        { class: 'option-list' },
        options.map((o) =>
          h(
            'button',
            { type: 'button', class: 'option', onclick: () => pick(o) },
            h('span', { class: 'item-text' }, h('strong', {}, o.cand.n), h('span', { class: 'hint-inline' }, `${o.chainName}${o.cand.s ? ` · ${o.cand.s}` : ''}${o.packs > 1 ? ` · ${o.packs}×` : ''}`), !o.confident && h('span', { class: 'badge badge-oud' }, 'Onzeker')),
            h('span', { class: 'item-price' }, euro(o.cost)),
          ),
        ),
      ),
      h('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => pick(null) }, 'Laat Weekmand kiezen'),
    );
  }
}

function progressText(done, total) {
  return done === total && total > 0 ? `✓ Alles afgevinkt (${total})` : `${done} van ${total} afgevinkt`;
}

function usesText(uses) {
  const days = uses.map((u) => u.split(':')[0]);
  return `Voor: ${[...new Set(days)].join(', ')}`;
}
