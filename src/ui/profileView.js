// Profiel: als welkomstflow in stappen (eerste keer) of als instellingenscherm.
//
// Werkwijze:
// 1. De HTML komt uit sjablonen met ALLEEN vaste teksten uit profile.js / constants.js
//    (nooit tekst die de gebruiker typte: zo kan niemand HTML injecteren).
// 2. fillForm() zet de opgeslagen waarden in de velden, readForm() leest ze uit.
// 3. Bij elke wijziging: refresh() werkt de details bij en we slaan automatisch op.

import {
  DIETS,
  ALLERGENS,
  CUISINES,
  COOKING_TIME_OPTIONS,
  PRIORITIES,
  PRIORITY_LEVELS,
  LIMITS,
  createDefaultProfile,
  normalizeProfile,
  parseDislikes,
  budgetError,
  loadProfile,
  saveProfile,
  clearProfile,
} from '../profile.js';
import recipes from '../data/recipes.json';
import ingredients from '../data/ingredients.json';
import { profileInsights } from '../planner/insights.js';
import { h, toast } from './dom.js';
import { amountInput } from '../format.js';
import { iconMarkup } from './icons.js';

const SAVE_DELAY_MS = 350;

const STEPPERS = [
  { name: 'adults', label: 'Volwassenen', limits: LIMITS.adults },
  { name: 'children', label: 'Kinderen', limits: LIMITS.children, hint: 'Een kind telt als een halve portie.' },
  { name: 'dinnersPerWeek', label: 'Avondmaaltijden per week', limits: LIMITS.dinnersPerWeek, hint: 'Hoeveel avonden plant Weekmand voor je?' },
];

const STEPS = [
  { id: 'huishouden', title: 'Wie eten er mee?', sub: 'Zo klopt de hoeveelheid op je lijst.' },
  { id: 'eten', title: 'Wat eet je?', sub: 'Weekmand stelt alleen gerechten voor die hierbij passen.' },
  { id: 'smaak', title: 'Wat vind je fijn?', sub: 'Hiermee kiest Weekmand gerechten die bij je passen.' },
  { id: 'budget', title: 'Wat mag het kosten?', sub: 'Weekmand houdt je weekmenu binnen dit bedrag.' },
];

export function renderProfileView(container, { store, wizard = false }) {
  const { profile, exists } = loadProfile(store);
  let step = wizard ? 0 : null; // 0 = welkom, 1-4 = stappen
  let budgetTouched = false;
  let saveTimer = null;

  const view = h('section', { class: 'view' });
  container.append(view);
  view.innerHTML = template({ wizard, persistent: store.isPersistent });
  const form = view.querySelector('form');
  fillForm(form, profile);
  refresh();
  if (wizard) showStep(exists ? 1 : 0);

  // ---- opslaan ----
  function saveNow(showToast = !wizard) {
    clearTimeout(saveTimer);
    saveTimer = null;
    const ok = saveProfile(store, readForm(form));
    if (showToast) toast(ok ? 'Opgeslagen' : 'Opslaan is niet gelukt');
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
  }

  // ---- details bijwerken ----
  function refresh() {
    const current = normalizeProfile(readForm(form));

    for (const { name, limits } of STEPPERS) {
      const value = Number(form.elements[name].value);
      form.querySelector(`[data-for="${name}"][data-step="-1"]`).disabled = value <= limits.min;
      form.querySelector(`[data-for="${name}"][data-step="1"]`).disabled = value >= limits.max;
    }
    for (const { id } of PRIORITIES) {
      const level = PRIORITY_LEVELS[current.priorities[id]];
      form.querySelector(`#pf-priority-${id}-out`).textContent = level;
      form.elements[`priority-${id}`].setAttribute('aria-valuetext', level);
    }
    form.querySelector('#pf-halal-hint').hidden = current.diet !== 'halal';

    // Inzicht: hoeveel recepten passen er?
    const insight = profileInsights(recipes, ingredients, current);
    for (const el of form.querySelectorAll('[data-count-for]')) {
      const n = insight.byTime[el.dataset.countFor];
      el.textContent = `${n} recepten`;
    }
    const tags = form.querySelector('#pf-dislike-tags');
    tags.replaceChildren(
      ...(insight.dislikeHits.length
        ? insight.dislikeHits.map(({ word, count }) =>
            h('span', { class: `chip ${count > 25 ? 'chip-warn' : 'chip-ok'}` }, `${word}: ${count === 0 ? 'zit in geen recept' : `${count} recepten minder`}`),
          )
        : [h('span', { class: 'hint' }, 'Nog niets ingevuld.')]),
    );
    for (const box of view.querySelectorAll('.insight')) {
      const few = insight.weekday < Math.min(5, current.dinnersPerWeek);
      box.classList.toggle('warn', few);
      box.querySelector('.insight-num').textContent = insight.fits;
      box.querySelector('.insight-text').textContent =
        `van de ${insight.total} recepten passen bij je profiel` +
        (current.maxCookingTimeWeekday ? `; ${insight.weekday} daarvan kun je doordeweeks binnen ${current.maxCookingTimeWeekday} minuten maken.` : '.') +
        (few ? ' Dat is weinig: kies een ruimere kooktijd voor meer afwisseling.' : '');
    }

    const input = form.elements.weeklyBudget;
    const error = budgetTouched ? budgetError(input.value) : null;
    form.querySelector('#pf-budget-error').textContent = error ?? '';
    input.setAttribute('aria-invalid', error ? 'true' : 'false');
  }

  // ---- stappen (welkomstflow) ----
  function showStep(n) {
    step = n;
    view.querySelector('.wizard-hero').hidden = n !== 0;
    for (const el of view.querySelectorAll('.wizard-progress, .wizard-head')) el.hidden = n === 0;
    for (const section of form.querySelectorAll('[data-step-id]')) {
      section.hidden = section.dataset.stepIndex !== String(n);
    }
    if (n > 0) {
      const meta = STEPS[n - 1];
      view.querySelector('.wizard-title').textContent = meta.title;
      view.querySelector('.wizard-sub').textContent = meta.sub;
      view.querySelector('.wizard-count').textContent = `Stap ${n} van ${STEPS.length}`;
      view.querySelector('.wizard-progress .bar span').style.transform = `scaleX(${n / STEPS.length})`;
    }
    const back = view.querySelector('#wz-back');
    const next = view.querySelector('#wz-next');
    back.hidden = n === 0;
    next.textContent = n === 0 ? 'Aan de slag' : n === STEPS.length ? 'Kies je winkels' : 'Volgende';
    window.scrollTo({ top: 0 });
  }

  function next() {
    if (step === STEPS.length) {
      budgetTouched = true;
      refresh();
      if (budgetError(form.elements.weeklyBudget.value)) {
        form.elements.weeklyBudget.focus();
        return;
      }
      saveNow(false);
      store.save('welkom', 1, true);
      location.hash = '#/winkels';
      return;
    }
    if (step > 0) saveNow(false);
    showStep(step + 1);
  }

  // ---- gebeurtenissen ----
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (wizard) next();
  });
  form.addEventListener('input', (e) => {
    if (e.target.name === 'weeklyBudget') budgetTouched = true;
    refresh();
    scheduleSave();
  });
  form.addEventListener('change', (e) => {
    const stepper = STEPPERS.find((s) => s.name === e.target.name);
    if (stepper) e.target.value = normalizeProfile(readForm(form))[stepper.name];
    if (e.target.name === 'weeklyBudget') budgetTouched = true;
    refresh();
    scheduleSave();
  });
  form.addEventListener('click', (e) => {
    const button = e.target.closest('[data-step]');
    if (!button) return;
    const input = form.elements[button.dataset.for];
    const { limits } = STEPPERS.find((s) => s.name === button.dataset.for);
    input.value = Math.min(limits.max, Math.max(limits.min, Number(input.value) + Number(button.dataset.step)));
    refresh();
    scheduleSave();
  });

  if (wizard) {
    view.querySelector('#wz-next').addEventListener('click', next);
    view.querySelector('#wz-back').addEventListener('click', () => showStep(Math.max(0, step - 1)));
  } else {
    view.querySelector('#pf-reset').addEventListener('click', () => {
      if (!confirm('Weet je zeker dat je je profiel wilt wissen? Je begint dan opnieuw.')) return;
      clearTimeout(saveTimer);
      saveTimer = null;
      clearProfile(store);
      store.remove('welkom');
      budgetTouched = false;
      fillForm(form, createDefaultProfile());
      refresh();
      location.hash = '#/welkom';
    });
  }

  const flush = () => saveTimer && saveNow(false);
  window.addEventListener('pagehide', flush);
  return () => {
    flush();
    window.removeEventListener('pagehide', flush);
  };
}

// ---------------------------------------------------------------------------
// Formulier ↔ profiel
// ---------------------------------------------------------------------------

function fillForm(form, profile) {
  const el = form.elements;
  for (const { name } of STEPPERS) el[name].value = profile[name];
  el.includeBreakfastLunch.checked = profile.includeBreakfastLunch;
  checkRadio(form, 'diet', profile.diet);
  setChecks(form, 'allergens', profile.allergens);
  setChecks(form, 'favoriteCuisines', profile.favoriteCuisines);
  el.dislikes.value = profile.dislikes.join(', ');
  el.weeklyBudget.value = profile.weeklyBudget === null ? '' : formatEuroInput(profile.weeklyBudget);
  checkRadio(form, 'maxCookingTimeWeekday', profile.maxCookingTimeWeekday ?? 'none');
  for (const { id } of PRIORITIES) el[`priority-${id}`].value = profile.priorities[id];
}

function readForm(form) {
  const el = form.elements;
  const checked = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
  const cookTime = checked('maxCookingTimeWeekday')[0];
  return {
    adults: Number(el.adults.value),
    children: Number(el.children.value),
    dinnersPerWeek: Number(el.dinnersPerWeek.value),
    includeBreakfastLunch: el.includeBreakfastLunch.checked,
    diet: checked('diet')[0],
    allergens: checked('allergens'),
    favoriteCuisines: checked('favoriteCuisines'),
    dislikes: parseDislikes(el.dislikes.value),
    weeklyBudget: el.weeklyBudget.value,
    maxCookingTimeWeekday: cookTime === 'none' ? null : Number(cookTime),
    priorities: Object.fromEntries(PRIORITIES.map(({ id }) => [id, Number(el[`priority-${id}`].value)])),
  };
}

function checkRadio(form, name, value) {
  for (const input of form.querySelectorAll(`input[name="${name}"]`)) input.checked = input.value === String(value);
}

function setChecks(form, name, values) {
  for (const input of form.querySelectorAll(`input[name="${name}"]`)) input.checked = values.includes(input.value);
}

function formatEuroInput(amount) {
  return amountInput(amount, { trimWhole: true });
}

// ---------------------------------------------------------------------------
// HTML-sjablonen (alleen vaste teksten, nooit gebruikersinvoer!)
// ---------------------------------------------------------------------------

function template({ wizard, persistent }) {
  const warnStorage = persistent
    ? ''
    : `<div class="banner banner-warn" role="alert">${iconMarkup('alert')}<div class="banner-body"><p>Je browser staat opslaan niet toe (bijvoorbeeld in privémodus). Je profiel wordt niet onthouden als je de app sluit.</p></div></div>`;

  const insightCard = `
    <p class="insight" aria-live="polite"><strong class="insight-num">–</strong> <span class="insight-text"></span></p>`;

  const sections = [
    // 1. Huishouden
    `<div class="card sheet">
       ${STEPPERS.map(stepper).join('')}
       <label class="row-between field">
         <span><span class="label">Ontbijt en lunch ook op de lijst</span>
         <span class="hint" style="margin:0">Brood, beleg, zuivel en fruit per persoon.</span></span>
         <input type="checkbox" class="switch" name="includeBreakfastLunch" />
       </label>
     </div>`,
    // 2. Eten
    `<div class="card sheet">
       <div>
         <fieldset class="field">
           <legend class="label">Dieet</legend>
           <div class="pills">${DIETS.map((d) => pill('radio', 'diet', d.id, d.label)).join('')}</div>
           <p id="pf-halal-hint" class="hint" style="margin:10px 0 0" hidden>Weekmand kiest recepten zonder varkensvlees en alcohol. Of vlees halal is, staat op het etiket.</p>
         </fieldset>
       </div>
       <div>
         <fieldset class="field">
           <legend class="label">Allergieën en intoleranties</legend>
           <div class="pills">${ALLERGENS.map((a) => pill('checkbox', 'allergens', a.id, a.label)).join('')}</div>
         </fieldset>
         <div class="banner banner-warn" style="margin:0">${iconMarkup('alert')}<div class="banner-body"><p><strong>Controleer altijd het etiket.</strong> Weekmand filtert op de ingrediënten van zijn recepten, maar productdata kan onvolledig zijn en producten kunnen sporen bevatten.</p></div></div>
       </div>
       <div>
         <label class="label" for="pf-dislikes">Wat je niet lust</label>
         <span class="hint" id="pf-dislikes-hint">Scheid met komma’s. Ook groepen werken, zoals “vis” of “vlees”.</span>
         <textarea id="pf-dislikes" name="dislikes" rows="2" autocomplete="off" placeholder="bijv. champignons, koriander…" aria-describedby="pf-dislikes-hint"></textarea>
         <div id="pf-dislike-tags" class="tags" aria-live="polite"></div>
       </div>
     </div>`,
    // 3. Smaak
    `<div class="card sheet">
       <div>
         <fieldset class="field">
           <legend class="label">Maximale kooktijd op doordeweekse dagen</legend>
           <span class="hint">In het weekend mag het langer duren.</span>
           <div class="pills">${COOKING_TIME_OPTIONS.map((m) => pill('radio', 'maxCookingTimeWeekday', m ?? 'none', m ? `${m} min` : 'Geen limiet', `<small data-count-for="${m}"></small>`)).join('')}</div>
         </fieldset>
       </div>
       <div>
         <fieldset class="field">
           <legend class="label">Favoriete keukens</legend>
           <span class="hint">Deze keukens krijgen voorrang. Kies je er geen, dan heb je geen voorkeur.</span>
           <div class="pills">${CUISINES.map((c) => pill('checkbox', 'favoriteCuisines', c.id, c.label)).join('')}</div>
         </fieldset>
       </div>
       <div>
         <span class="label">Wat vind je belangrijk?</span>
         <span class="hint">Weekmand weegt dit mee bij het kiezen van gerechten.</span>
         ${PRIORITIES.map(slider).join('')}
       </div>
     </div>`,
    // 4. Budget
    `<div class="card">
       <label class="label" for="pf-budget">Weekbudget voor boodschappen</label>
       <span class="hint" id="pf-budget-hint">Voor alle boodschappen van de week, ook ontbijt en lunch als je die aanzet.</span>
       <div class="money"><span aria-hidden="true">€</span>
         <input id="pf-budget" class="input" name="weeklyBudget" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="bijv. 75…" aria-describedby="pf-budget-hint pf-budget-error" />
       </div>
       <p id="pf-budget-error" class="error" aria-live="polite"></p>
     </div>
     ${wizard ? insightCard : ''}`,
  ];

  if (wizard) {
    return `
      <div class="wizard-hero hero">
        <img class="hero-logo" src="./icons/icon.svg" alt="" width="84" height="84" />
        <h1>Welkom bij Weekmand</h1>
        <p>Je weekmenu en boodschappenlijst in één keer klaar, afgestemd op jouw huishouden en budget.</p>
        <ul class="features">
          <li>${iconMarkup('utensils', 22)}<span>Een weekmenu dat past bij je dieet, smaak en tijd</span></li>
          <li>${iconMarkup('cart', 22)}<span>Een complete lijst met de prijzen van jouw supermarkt</span></li>
          <li>${iconMarkup('lock', 22)}<span>Geen account: alles blijft op je eigen telefoon</span></li>
        </ul>
      </div>
      <div class="wizard-progress" hidden><span class="wizard-count"></span><div class="bar"><span></span></div></div>
      <div class="page-head wizard-head" hidden><div><h1 class="page-title wizard-title"></h1><p class="page-sub wizard-sub"></p></div></div>
      ${warnStorage}
      <form novalidate>
        ${sections.map((html, i) => `<div data-step-id="${STEPS[i].id}" data-step-index="${i + 1}" hidden>${html}</div>`).join('')}
        <button type="submit" hidden></button>
      </form>
      <div class="wizard-foot"><div class="btn-row">
        <button type="button" id="wz-back" class="btn btn-ghost">Terug</button>
        <button type="button" id="wz-next" class="btn btn-primary btn-lg">Volgende</button>
      </div></div>`;
  }

  return `
    <div class="page-head"><div><h1 class="page-title">Profiel</h1><p class="page-sub">Weekmand bewaart je wijzigingen meteen.</p></div></div>
    ${warnStorage}
    ${insightCard}
    <form novalidate>
      ${sections.map((html, i) => `<h2 class="section-title">${STEPS[i].title}</h2>${html}`).join('')}
    </form>
    <div class="stack">
      <a class="btn btn-tonal btn-block" href="#/menu">Naar je weekmenu</a>
      <button type="button" id="pf-reset" class="btn btn-ghost btn-block">Profiel wissen en opnieuw beginnen</button>
    </div>`;
}

function stepper({ name, label, limits, hint }) {
  return `
    <div class="field stepper-field">
      <label class="label" for="pf-${name}">${label}</label>
      <span class="stepper">
        <button type="button" data-step="-1" data-for="${name}" aria-label="${label}: één minder">${iconMarkup('minus', 18)}</button>
        <input id="pf-${name}" name="${name}" type="number" inputmode="numeric" autocomplete="off" min="${limits.min}" max="${limits.max}" step="1"${hint ? ` aria-describedby="pf-${name}-hint"` : ''} />
        <button type="button" data-step="1" data-for="${name}" aria-label="${label}: één meer">${iconMarkup('plus', 18)}</button>
      </span>
      ${hint ? `<span class="hint" id="pf-${name}-hint">${hint}</span>` : ''}
    </div>`;
}

function pill(type, name, value, label, extra = '') {
  return `<label class="pill"><input type="${type}" name="${name}" value="${value}" /><span>${label}${extra}</span></label>`;
}

function slider({ id, label }) {
  const { min, max } = LIMITS.priority;
  return `
    <div class="field">
      <label class="label" for="pf-priority-${id}">${label}</label>
      <div class="slider-row">
        <input id="pf-priority-${id}" name="priority-${id}" type="range" min="${min}" max="${max}" step="1" />
        <output id="pf-priority-${id}-out" for="pf-priority-${id}"></output>
      </div>
    </div>`;
}
