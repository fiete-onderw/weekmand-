// Weekmenu: overzicht per dag, recept in een paneel, wisselen / vastzetten / overslaan.
import { h, setContent, toast, skeleton, openSheet, pageHead, banner, receipt } from './dom.js';
import { icon, MAIN_EMOJI } from './icons.js';
import { loadPlanningData } from '../state.js';
import { planNewWeek, replaceDay, explainMenu, pickForDay, DAY_NAMES } from '../planner/planner.js';
import { missingFields } from '../profile.js';
import { CUISINES } from '../data/constants.js';
import { euro, formatAmount } from '../format.js';

const cuisineLabel = Object.fromEntries(CUISINES.map((c) => [c.id, c.label]));
const DAY_SHORT = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

/** Korte versie van een reden voor het weekbriefje; de volledige zin staat in het receptpaneel. */
function shortReason(reason) {
  if (reason.includes('favoriete keukens')) return 'Favoriete keuken';
  return reason.split(':')[0].split(' (')[0];
}
const EXCLUDED_TEXT = { dieet: 'je dieet', allergie: 'je allergieën', 'lust je niet': 'iets wat je niet lust', kooktijd: 'je kooktijd' };

export function renderMenuView(container, { store }) {
  const view = h('section', { class: 'view' }, pageHead('Deze week'), ...skeleton(130, 96, 96, 96, 96));
  container.append(view);
  let data = null;

  loadPlanningData(store).then((d) => {
    data = d;
    if (!view.isConnected) return;
    // Nog geen menu, maar wel een compleet profiel? Dan meteen een menu maken.
    if (!data.state.getMenu() && data.profileExists && !missingFields(data.profile).length) return newMenu(false);
    repairMenu();
    render();
  });

  const getMenu = () => data.state.getMenu();

  /** Oudere menu's konden lege dagen hebben (of recepten die niet meer bestaan): die vullen we nu aan. */
  function repairMenu() {
    const menu = getMenu();
    if (!menu) return;
    let changed = false;
    menu.days.forEach((day, i) => {
      if (!day.skipped && !data.ctx.recipesById[day.recipeId]) {
        Object.assign(day, { locked: false, ...pickForDay(i, menu.days, data.ctx) });
        changed = true;
      }
    });
    if (changed) data.state.setMenu(menu);
  }

  /** Slaat het menu op. Met `previous` krijgt de melding "Ongedaan maken": dan komt dat menu terug. */
  function save(menu, message, previous = null) {
    data.state.setMenu(menu);
    if (message) {
      const undo = previous && {
        label: 'Ongedaan maken',
        onClick: () => {
          data.state.setMenu(previous);
          render();
          toast('Je vorige menu staat weer klaar');
        },
      };
      toast(message, undo);
    }
    render();
  }

  function newMenu(announce = true) {
    const previous = getMenu();
    const { menu, changed } = planNewWeek(data.ctx, { previous, costFn: data.costFn });
    if (!announce) return save(menu, null);
    if (!changed) return toast('Weekmand vond geen ander menu: alle dagen staan vast, of je profiel laat weinig keus.');
    save(menu, 'Nieuw weekmenu gemaakt', previous);
  }

  function updateDay(i, changes, message) {
    const menu = getMenu();
    menu.days[i] = { ...menu.days[i], ...changes };
    save(menu, message);
  }

  function swap(i, reopen = false) {
    save(replaceDay(getMenu(), i, data.ctx), `${DAY_NAMES[i]}: ander gerecht`, getMenu());
    if (reopen) openRecipe(i);
  }

  function cookAnyway(i) {
    const menu = getMenu();
    menu.days[i].skipped = false;
    const taken = menu.days.some((d, j) => j !== i && !d.skipped && d.recipeId === menu.days[i].recipeId);
    if (!menu.days[i].recipeId || taken) Object.assign(menu.days[i], pickForDay(i, menu.days, data.ctx));
    save(menu, `${DAY_NAMES[i]}: weer ingepland`);
  }

  function render() {
    const { profile, prices } = data;
    const menu = getMenu();

    if (!data.profileExists || missingFields(profile).length) {
      setContent(view, 
        pageHead('Deze week'),
        h(
          'div',
          { class: 'card empty' },
          h('div', { class: 'emoji', 'aria-hidden': 'true' }, '👋'),
          h('h2', {}, 'Eerst even kennismaken'),
          h('p', {}, 'Vertel in een paar stappen wie er mee-eten en wat je lekker vindt. Daarna staat je weekmenu meteen klaar.'),
          h('a', { class: 'btn btn-primary btn-lg btn-block', href: data.profileExists ? '#/profiel' : '#/welkom' }, data.profileExists ? 'Profiel afmaken' : 'Aan de slag'),
        ),
      );
      return;
    }
    if (!menu) {
      setContent(view, 
        pageHead('Deze week'),
        h('div', { class: 'card empty' }, h('div', { class: 'emoji', 'aria-hidden': 'true' }, '🍽️'), h('h2', {}, 'Klaar voor je weekmenu?'), h('p', {}, `Weekmand kiest ${profile.dinnersPerWeek} avondmaaltijden die bij je passen.`), h('button', { type: 'button', class: 'btn btn-primary btn-lg btn-block', onclick: () => newMenu() }, 'Maak mijn weekmenu')),
      );
      return;
    }

    const explained = explainMenu(menu, data.ctx);
    const cost = data.costFn(menu.days);
    const budget = profile.weeklyBudget;
    const planned = menu.days.filter((d) => !d.skipped && d.recipeId).length;
    const portions = data.ctx.portions;
    const priced = explained.filter((e) => e.costPerPortion !== null);
    const perPortion = priced.length ? priced.reduce((sum, e) => sum + e.costPerPortion, 0) / priced.length : null;
    const outdated = explained.filter((e) => e.excluded).length;

    setContent(
      view,
      pageHead(
        'Deze week',
        `${planned} avondmaaltijden voor ${formatPortions(portions)}`,
        h('button', { type: 'button', class: 'btn btn-icon', 'aria-label': 'Nieuw menu maken', title: 'Nieuw menu', onclick: () => newMenu() }, icon('refresh')),
      ),
      outdated > 0 && banner('warn', `${outdated === 1 ? 'Eén gerecht past' : `${outdated} gerechten passen`} niet meer bij je profiel. Maak een nieuw menu of wissel ze.`),
      !prices.selected.length && banner('info', 'Je hebt nog geen winkel gekozen, dus de prijzen zijn schattingen.', { href: '#/winkels', label: 'Kies winkels' }),
      prices.error && banner('warn', prices.error),
      budget && cost > budget && banner('warn', 'Dit menu is duurder dan je budget. Tik op het vernieuw-icoon bovenaan: Weekmand kiest dan goedkopere gerechten. Vastgezette dagen blijven staan.'),
      h('section', { class: 'week', 'aria-label': 'Je weekmenu' }, menu.days.map((day, i) => dayRow(day, i, explained[i]))),
      h(
        'div',
        { class: 'stack' },
        h('a', { class: 'btn btn-primary btn-lg btn-block', href: '#/lijst' }, icon('cart'), 'Naar je boodschappenlijst'),
        h('button', { type: 'button', class: 'btn btn-tonal btn-block', onclick: () => newMenu() }, icon('refresh'), 'Nieuw menu (vastgezette dagen blijven)'),
      ),
      receipt({
        label: profile.includeBreakfastLunch ? 'Boodschappen' : 'Avondeten',
        total: cost,
        budget,
        bar: budget ? cost / budget : 0,
        note: perPortion !== null ? `gemiddeld ${euro(perPortion)} per portie` : '',
      }),
    );
  }

  /** Eén regel van het weekbriefje: dag, gerecht, meta in woorden, de belangrijkste reden en "ander gerecht". */
  function dayRow(day, i, info) {
    const name = DAY_NAMES[i];
    const dayCol = (emoji) => h('div', { class: 'week-day', 'aria-hidden': 'true' }, h('span', { class: 'week-dayname' }, DAY_SHORT[i]), emoji && h('span', { class: 'week-emoji' }, emoji));
    if (day.skipped || !info.recipe) {
      return h(
        'div',
        { class: 'week-row skipped' },
        dayCol(null),
        h('p', { class: 'week-name muted' }, h('span', { class: 'visually-hidden' }, `${name}: `), 'Geen maaltijd'),
        h('button', { type: 'button', class: 'btn btn-tonal week-cook', onclick: () => cookAnyway(i) }, 'Toch koken'),
      );
    }
    const r = info.recipe;
    const more = info.reasons.length - 1;
    const why = info.excluded
      ? h('p', { class: 'dish-why warn' }, `Past niet meer bij ${EXCLUDED_TEXT[info.excluded] ?? 'je profiel'}`)
      : info.note
        ? h('p', { class: 'dish-why warn' }, info.note)
        : info.reasons[0] && h('p', { class: 'dish-why' }, shortReason(info.reasons[0]) + (more > 0 ? `, en nog ${more} ${more === 1 ? 'reden' : 'redenen'}` : ''));
    const meta = [`${r.time} min`, cuisineLabel[r.cuisine], info.costPerPortion !== null ? `${euro(info.costPerPortion)} per portie` : null].filter(Boolean).join(', ');

    return h(
      'article',
      { class: `week-row${day.locked ? ' locked' : ''}` },
      dayCol(MAIN_EMOJI[r.main] ?? '🍽️'),
      h(
        'button',
        { type: 'button', class: 'week-name week-open dish-name', 'aria-label': `${name}: ${r.name}${day.locked ? ', vastgezet' : ''}`, onclick: () => openRecipe(i) },
        r.name,
      ),
      day.locked
        ? h('span', { class: 'week-lock', title: 'Vastgezet', 'aria-hidden': 'true' }, icon('lock', 18))
        : h(
            'button',
            {
              type: 'button',
              class: 'btn btn-icon btn-quiet week-swap',
              'aria-label': `${name}: ander gerecht`,
              title: 'Ander gerecht',
              onclick: (e) => {
                e.stopPropagation();
                swap(i);
              },
            },
            icon('refresh', 18),
          ),
      h('p', { class: 'dish-meta' }, meta),
      why,
    );
  }

  function openRecipe(i) {
    const day = getMenu().days[i];
    const info = explainMenu(getMenu(), data.ctx)[i];
    const r = info.recipe;
    if (!r) return;
    const scale = data.ctx.portions / r.servings;
    let close = () => {};
    const act = (fn) => () => {
      close();
      fn();
    };

    close = openSheet(
      DAY_NAMES[i],
      h(
        'div',
        { class: 'recipe-hero' },
        h('span', { class: 'dish-tile', 'aria-hidden': 'true' }, MAIN_EMOJI[r.main] ?? '🍽️'),
        h('div', {}, h('h2', {}, r.name), h('div', { class: 'dish-meta' }, h('span', {}, icon('clock', 14), `${r.time} min`), h('span', {}, cuisineLabel[r.cuisine]), info.costPerPortion !== null && h('span', {}, `± ${euro(info.costPerPortion)} p.p.`))),
      ),
      (info.reasons.length || info.note || info.excluded) &&
        h(
          'ul',
          { class: 'reasons', 'aria-label': 'Waarom dit gerecht' },
          info.excluded && h('li', { class: 'warn' }, icon('alert', 16), `Past niet meer bij ${EXCLUDED_TEXT[info.excluded] ?? 'je profiel'}.`),
          info.note && h('li', { class: 'warn' }, icon('info', 16), info.note),
          info.reasons.map((reason) => h('li', {}, icon('check', 16), reason)),
        ),
      h(
        'div',
        { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn btn-tonal', disabled: day.locked, onclick: () => { close(); swap(i, true); } }, icon('refresh'), 'Ander gerecht'),
        h('button', { type: 'button', class: 'btn btn-tonal', 'aria-pressed': String(day.locked), onclick: act(() => updateDay(i, { locked: !day.locked }, day.locked ? `${DAY_NAMES[i]} losgemaakt` : `${DAY_NAMES[i]} vastgezet`)) }, icon(day.locked ? 'unlock' : 'lock'), day.locked ? 'Losmaken' : 'Vastzetten'),
        h('button', { type: 'button', class: 'btn btn-tonal', disabled: day.locked, onclick: act(() => updateDay(i, { skipped: true }, `${DAY_NAMES[i]}: geen maaltijd`)) }, icon('skip'), 'Overslaan'),
      ),
      h('h3', { class: 'sub-title' }, `Ingrediënten · ${formatPortions(data.ctx.portions)}`),
      h(
        'ul',
        { class: 'ingredients' },
        r.ingredients.map(({ id, amount }) => {
          const ing = data.ctx.ingredientsById[id];
          return h('li', {}, h('span', {}, ing?.name ?? id), h('span', {}, formatAmount(amount * scale, ing?.unit ?? 'g')));
        }),
      ),
      h('h3', { class: 'sub-title' }, 'Bereiding'),
      h('ol', { class: 'steps' }, r.steps.map((s) => h('li', {}, s))),
    );
  }
}

function formatPortions(p) {
  const text = Number.isInteger(p) ? String(p) : `${Math.floor(p)}½`;
  return `${text} ${p === 1 ? 'portie' : 'porties'}`;
}
