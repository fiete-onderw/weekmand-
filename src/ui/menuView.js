// Weekmenu: maken, per dag vervangen / vastzetten / overslaan, en uitleg waarom.
import { h, toast, loading, budgetBar } from './dom.js';
import { loadPlanningData } from '../state.js';
import { planWeek, replaceDay, explainMenu, rankCandidates, eligibleCounts, DAY_NAMES } from '../planner/planner.js';
import { missingFields } from '../profile.js';
import { CUISINES } from '../data/constants.js';
import { euro, formatAmount } from '../format.js';

const cuisineLabel = Object.fromEntries(CUISINES.map((c) => [c.id, c.label]));
const EXCLUDED_TEXT = { dieet: 'je dieet', allergie: 'je allergieën', 'lust je niet': 'iets wat je niet lust', kooktijd: 'je maximale kooktijd' };

export function renderMenuView(container, { store }) {
  const section = h('section', { class: 'view' }, h('h2', { class: 'view-title' }, 'Weekmenu'), loading());
  container.append(section);
  let data = null;

  loadPlanningData(store).then((d) => {
    data = d;
    if (section.isConnected) render();
  });

  function save(menu, message) {
    data.state.setMenu(menu);
    if (message) toast(message);
    render();
  }

  function newMenu() {
    const previous = data.state.getMenu();
    const keep = previous ? { days: previous.days.map((d) => ({ ...d, recipeId: d.locked ? d.recipeId : null })) } : null;
    const menu = planWeek(data.ctx, { seed: Date.now() % 2147483647, previous: keep, costFn: data.costFn });
    save(menu, 'Nieuw weekmenu gemaakt ✓');
  }

  function updateDay(i, changes, message) {
    const menu = data.state.getMenu();
    menu.days[i] = { ...menu.days[i], ...changes };
    save(menu, message);
  }

  function render() {
    const { profile, ctx, prices, state } = data;
    const menu = state.getMenu();
    const notices = [];

    if (missingFields(profile).length || !data.profileExists) {
      notices.push(h('p', { class: 'notice notice-warn' }, 'Vul eerst je profiel in, dan past het menu bij je huishouden. ', h('a', { href: '#/profiel', class: 'next-link' }, 'Naar profiel →')));
    }
    if (!prices.selected.length) {
      notices.push(h('p', { class: 'notice' }, 'Je hebt nog geen winkels gekozen; prijzen zijn schattingen. ', h('a', { href: '#/winkels', class: 'next-link' }, 'Kies winkels →')));
    }
    if (prices.error) notices.push(h('p', { class: 'notice notice-warn' }, prices.error));

    const counts = eligibleCounts(ctx);
    if (counts.weekday < Math.min(5, profile.dinnersPerWeek) || counts.weekend < 2) {
      notices.push(
        h('p', { class: 'notice notice-warn' }, `Weinig keuze: met je profiel passen ${counts.weekday} recepten doordeweeks en ${counts.weekend} in het weekend. Ruimere kooktijd of minder "niet lusten" geeft meer afwisseling.`),
      );
    }

    if (!menu) {
      section.replaceChildren(
        h('h2', { class: 'view-title' }, 'Weekmenu'),
        ...notices,
        h(
          'div',
          { class: 'card empty-state' },
          h('p', { class: 'big', 'aria-hidden': 'true' }, '🍽️'),
          h('p', {}, `Weekmand kiest ${profile.dinnersPerWeek} avondmaaltijden die passen bij je profiel, budget en winkels.`),
          h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: newMenu }, 'Maak mijn weekmenu'),
        ),
      );
      return;
    }

    const explained = explainMenu(menu, ctx);
    const cost = data.costFn(menu.days);
    const budget = profile.weeklyBudget;
    const planned = menu.days.filter((d) => !d.skipped && d.recipeId).length;

    const summary = h(
      'div',
      { class: 'card summary' },
      h('div', { class: 'summary-row' }, h('span', {}, `${planned} avondmaaltijden`), h('strong', {}, `± ${euro(cost)}`)),
      budget && budgetBar(cost, budget),
      h(
        'p',
        { class: 'hint hint-below' },
        budget
          ? cost > budget
            ? `${euro(cost - budget)} boven je budget van ${euro(budget)}. Tip: tik op "Nieuw menu"; Weekmand kiest dan goedkopere gerechten (vastgezette dagen blijven).`
            : `Binnen je budget van ${euro(budget)}.`
          : 'Vul een weekbudget in bij je profiel voor een budgetcontrole.',
        ` Inclusief ${profile.includeBreakfastLunch ? 'ontbijt en lunch' : 'alleen avondeten'}${prices.selected.length ? '' : ', geschatte prijzen'}.`,
      ),
    );

    const cards = menu.days.map((day, i) => dayCard(day, i, explained[i]));

    section.replaceChildren(
      h('h2', { class: 'view-title' }, 'Weekmenu'),
      ...notices,
      summary,
      ...cards,
      h(
        'div',
        { class: 'action-stack' },
        h('a', { href: '#/lijst', class: 'btn btn-primary btn-block' }, 'Naar boodschappenlijst →'),
        h('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: newMenu }, '🔄 Nieuw menu (vastgezette dagen blijven)'),
      ),
    );
  }

  function dayCard(day, i, info) {
    const name = DAY_NAMES[i];
    if (day.skipped) {
      return h(
        'article',
        { class: 'card day skipped' },
        h('div', { class: 'day-head' }, h('h3', {}, name), h('span', { class: 'badge' }, 'Geen maaltijd')),
        h('button', {
          type: 'button',
          class: 'btn btn-secondary',
          onclick: () => {
            const menu = data.state.getMenu();
            menu.days[i].skipped = false;
            if (!menu.days[i].recipeId || menu.days.some((d, j) => j !== i && !d.skipped && d.recipeId === menu.days[i].recipeId)) {
              menu.days[i].recipeId = rankCandidates(i, menu.days, data.ctx)[0]?.recipe.id ?? null;
            }
            save(menu, `${name}: toch koken ✓`);
          },
        }, 'Toch koken'),
      );
    }
    const recipe = info.recipe;
    if (!recipe) {
      return h('article', { class: 'card day' }, h('div', { class: 'day-head' }, h('h3', {}, name)), h('p', { class: 'notice notice-warn notice-inline' }, 'Geen passend recept gevonden voor deze dag.'));
    }
    const scale = data.ctx.portions / recipe.servings;
    const meta = [`${recipe.time} min`, cuisineLabel[recipe.cuisine], info.costPerPortion !== null ? `± ${euro(info.costPerPortion)} p.p.` : null].filter(Boolean).join(' · ');

    return h(
      'article',
      { class: `card day${day.locked ? ' locked' : ''}` },
      h('div', { class: 'day-head' }, h('h3', {}, name), day.locked && h('span', { class: 'badge badge-actueel' }, '🔒 Vast')),
      h('p', { class: 'dish' }, recipe.name),
      h('p', { class: 'hint' }, meta),
      info.excluded && h('p', { class: 'notice notice-warn notice-inline' }, `Past niet meer bij ${EXCLUDED_TEXT[info.excluded] ?? 'je profiel'}. Tik op "Ander gerecht".`),
      info.reasons.length && h('ul', { class: 'reasons', 'aria-label': 'Waarom dit gerecht' }, info.reasons.map((r) => h('li', {}, r))),
      h(
        'div',
        { class: 'day-actions' },
        h('button', { type: 'button', class: 'btn btn-secondary', disabled: day.locked, onclick: () => save(replaceDay(data.state.getMenu(), i, data.ctx), `${name}: ander gerecht ✓`) }, '🔄 Ander gerecht'),
        h('button', { type: 'button', class: 'btn btn-secondary', 'aria-pressed': String(day.locked), onclick: () => updateDay(i, { locked: !day.locked }, day.locked ? `${name} losgemaakt` : `${name} vastgezet 🔒`) }, day.locked ? '🔓 Losmaken' : '🔒 Vastzetten'),
        h('button', { type: 'button', class: 'btn btn-ghost', disabled: day.locked, onclick: () => updateDay(i, { skipped: true }, `${name}: geen maaltijd`) }, 'Overslaan'),
      ),
      h(
        'details',
        { class: 'recipe' },
        h('summary', {}, 'Recept bekijken'),
        h('h4', {}, `Ingrediënten (${formatPortions(data.ctx.portions)})`),
        h(
          'ul',
          { class: 'ingredients' },
          recipe.ingredients.map(({ id, amount }) => {
            const ing = data.ctx.ingredientsById[id];
            return h('li', {}, h('span', {}, ing?.name ?? id), h('span', { class: 'hint' }, formatAmount(amount * scale, ing?.unit ?? 'g')));
          }),
        ),
        h('h4', {}, 'Bereiding'),
        h('ol', { class: 'steps' }, recipe.steps.map((s) => h('li', {}, s))),
      ),
    );
  }
}

function formatPortions(p) {
  const text = Number.isInteger(p) ? String(p) : String(p).replace('.5', '½');
  return `${text} ${p === 1 ? 'portie' : 'porties'}`;
}
