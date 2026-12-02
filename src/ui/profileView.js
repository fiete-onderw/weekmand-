// Profielscherm: formulier tekenen, invullen, uitlezen en automatisch opslaan.
//
// Werkwijze:
// 1. template() maakt de HTML. Die bevat ALLEEN vaste teksten uit profile.js,
//    nooit tekst die de gebruiker typte (veiligheid: zo kan niemand HTML injecteren).
// 2. fillForm() zet de opgeslagen waarden in de velden.
// 3. Bij elke wijziging: refresh() werkt de zichtbare details bij,
//    en na een korte pauze slaan we op (saveProfile).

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
  missingFields,
  loadProfile,
  saveProfile,
  clearProfile,
} from '../profile.js';

/** Wachttijd na de laatste toetsaanslag voordat we opslaan (in milliseconden). */
const SAVE_DELAY_MS = 300;

/** Steppers (− / +) in het formulier, met hun grenzen. */
const STEPPERS = [
  { name: 'adults', label: 'Volwassenen', limits: LIMITS.adults },
  { name: 'children', label: 'Kinderen', limits: LIMITS.children, hint: 'Een kind telt als een halve portie.' },
  {
    name: 'dinnersPerWeek',
    label: 'Avondmaaltijden per week',
    limits: LIMITS.dinnersPerWeek,
    hint: 'Hoeveel avonden moet Weekmand voor je plannen?',
  },
];

/**
 * Tekent het profielscherm in `container`.
 * Geeft een opruimfunctie terug (de router roept die aan bij wisselen van scherm).
 */
export function renderProfileView(container, { store }) {
  const { profile, exists } = loadProfile(store);
  container.innerHTML = template({ firstVisit: !exists, persistent: store.isPersistent });

  const form = container.querySelector('#profile-form');
  const toast = container.querySelector('.save-toast');
  let budgetTouched = false;
  let saveTimer = null;
  let toastTimer = null;

  fillForm(form, profile);
  refresh();

  // ---- opslaan ----

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    const ok = saveProfile(store, readForm(form));
    showToast(ok ? 'Opgeslagen ✓' : 'Opslaan mislukt');
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
  }

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 1500);
  }

  // ---- zichtbare details bijwerken ----

  function refresh() {
    const current = normalizeProfile(readForm(form));

    // − / + knoppen uitzetten aan de rand van het bereik.
    for (const { name, limits } of STEPPERS) {
      const value = Number(form.elements[name].value);
      form.querySelector(`[data-for="${name}"][data-step="-1"]`).disabled = value <= limits.min;
      form.querySelector(`[data-for="${name}"][data-step="1"]`).disabled = value >= limits.max;
    }

    // Tekst naast de schuifjes ("Belangrijk" enz.), ook voor schermlezers.
    for (const { id } of PRIORITIES) {
      const input = form.elements[`priority-${id}`];
      const level = PRIORITY_LEVELS[current.priorities[id]];
      form.querySelector(`#pf-priority-${id}-out`).textContent = level;
      input.setAttribute('aria-valuetext', level);
    }

    // Uitleg bij halal alleen tonen als halal gekozen is.
    form.querySelector('#pf-halal-hint').hidden = current.diet !== 'halal';

    // "Niet lusten" als losse labels tonen, zodat je ziet hoe de app het begrijpt.
    const chips = form.querySelector('#pf-dislikes-chips');
    chips.replaceChildren();
    const dislikes = parseDislikes(form.elements.dislikes.value);
    if (dislikes.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'hint';
      empty.textContent = 'Nog niets ingevuld.';
      chips.append(empty);
    }
    for (const item of dislikes) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = item; // textContent: veilig, wordt nooit als HTML gelezen
      chips.append(chip);
    }

    // Foutmelding bij het budget (pas na de eerste keer invullen, niet meteen bij openen).
    const budgetInput = form.elements.weeklyBudget;
    const error = budgetTouched ? budgetError(budgetInput.value) : null;
    const errorEl = form.querySelector('#pf-budget-error');
    errorEl.textContent = error ?? '';
    budgetInput.setAttribute('aria-invalid', error ? 'true' : 'false');

    // Bovenaan: is het profiel compleet?
    const status = container.querySelector('#pf-completeness');
    const missing = missingFields(current);
    status.className = missing.length ? 'notice notice-warn' : 'notice notice-ok';
    container.querySelector('#pf-completeness-text').textContent = missing.length
      ? `Nog in te vullen: ${missing.join(', ')}.`
      : '✓ Je profiel is compleet.';
    // De links blijven hetzelfde element (alleen tonen/verbergen). Opnieuw maken zou een tik
    // kunnen "missen" als het budgetveld net de focus verliest.
    for (const link of container.querySelectorAll('.pf-next')) link.hidden = missing.length > 0;
  }

  // ---- gebeurtenissen ----

  form.addEventListener('submit', (event) => event.preventDefault()); // Enter mag de pagina niet herladen

  form.addEventListener('input', (event) => {
    if (event.target.name === 'weeklyBudget') budgetTouched = true;
    refresh();
    scheduleSave();
  });

  // 'change' komt als je een veld verlaat: dan zetten we getallen netjes binnen de grenzen.
  form.addEventListener('change', (event) => {
    const stepper = STEPPERS.find((s) => s.name === event.target.name);
    if (stepper) {
      event.target.value = normalizeProfile(readForm(form))[stepper.name];
      refresh();
    }
    if (event.target.name === 'weeklyBudget') {
      budgetTouched = true;
      refresh();
    }
    scheduleSave();
  });

  form.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    const input = form.elements[button.dataset.for];
    const { limits } = STEPPERS.find((s) => s.name === button.dataset.for);
    const next = Number(input.value) + Number(button.dataset.step);
    input.value = Math.min(limits.max, Math.max(limits.min, next));
    refresh();
    scheduleSave();
  });

  container.querySelector('#pf-reset').addEventListener('click', () => {
    if (!confirm('Weet je zeker dat je je profiel wilt wissen?')) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    clearProfile(store);
    budgetTouched = false;
    fillForm(form, createDefaultProfile());
    refresh();
    showToast('Profiel gewist');
  });

  // Als de app gesloten wordt vlak na een wijziging: toch nog opslaan.
  const flush = () => {
    if (saveTimer) saveNow();
  };
  window.addEventListener('pagehide', flush);

  // Opruimen als de gebruiker naar een ander scherm gaat.
  return () => {
    flush();
    clearTimeout(toastTimer);
    window.removeEventListener('pagehide', flush);
  };
}

// ---------------------------------------------------------------------------
// Formulier ↔ profiel
// ---------------------------------------------------------------------------

/** Zet de waarden van een profiel in de formuliervelden. */
function fillForm(form, profile) {
  const el = form.elements;
  for (const { name } of STEPPERS) el[name].value = profile[name];
  el.includeBreakfastLunch.checked = profile.includeBreakfastLunch;
  checkRadio(form, 'diet', profile.diet);
  for (const input of form.querySelectorAll('input[name="allergens"]')) {
    input.checked = profile.allergens.includes(input.value);
  }
  for (const input of form.querySelectorAll('input[name="favoriteCuisines"]')) {
    input.checked = profile.favoriteCuisines.includes(input.value);
  }
  el.dislikes.value = profile.dislikes.join(', ');
  el.weeklyBudget.value = profile.weeklyBudget === null ? '' : formatEuroInput(profile.weeklyBudget);
  checkRadio(form, 'maxCookingTimeWeekday', profile.maxCookingTimeWeekday ?? 'none');
  for (const { id } of PRIORITIES) el[`priority-${id}`].value = profile.priorities[id];
}

/** Leest de velden uit. Het resultaat gaat daarna door normalizeProfile() (zie profile.js). */
function readForm(form) {
  const el = form.elements;
  const cookTime = form.querySelector('input[name="maxCookingTimeWeekday"]:checked')?.value;
  return {
    adults: Number(el.adults.value),
    children: Number(el.children.value),
    dinnersPerWeek: Number(el.dinnersPerWeek.value),
    includeBreakfastLunch: el.includeBreakfastLunch.checked,
    diet: form.querySelector('input[name="diet"]:checked')?.value,
    allergens: [...form.querySelectorAll('input[name="allergens"]:checked')].map((i) => i.value),
    favoriteCuisines: [...form.querySelectorAll('input[name="favoriteCuisines"]:checked')].map((i) => i.value),
    dislikes: el.dislikes.value,
    weeklyBudget: el.weeklyBudget.value,
    maxCookingTimeWeekday: cookTime === 'none' ? null : Number(cookTime),
    priorities: Object.fromEntries(PRIORITIES.map(({ id }) => [id, Number(el[`priority-${id}`].value)])),
  };
}

function checkRadio(form, name, value) {
  for (const input of form.querySelectorAll(`input[name="${name}"]`)) {
    input.checked = input.value === String(value);
  }
}

/** 75 → "75", 75.5 → "75,50" (Nederlandse notatie in het invoerveld). */
function formatEuroInput(amount) {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace('.', ',');
}

// ---------------------------------------------------------------------------
// HTML-sjablonen (alleen vaste teksten, nooit gebruikersinvoer!)
// ---------------------------------------------------------------------------

function template({ firstVisit, persistent }) {
  return `
  <section class="view">
    <h2 class="view-title">Jouw profiel</h2>
    <p class="intro">
      ${firstVisit ? 'Vul dit eenmalig in; je kunt het later altijd aanpassen.' : 'Wijzigingen worden automatisch opgeslagen.'}
      Alles blijft op dit toestel, je hebt geen account nodig.
    </p>
    ${
      persistent
        ? ''
        : `<p class="notice notice-warn" role="alert">
             Je browser staat opslaan niet toe (bijvoorbeeld in privémodus).
             Je profiel wordt daarom niet onthouden als je de app sluit.
           </p>`
    }
    <p id="pf-completeness" class="notice">
      <span id="pf-completeness-text" aria-live="polite"></span>
      <a href="#/winkels" class="next-link pf-next" hidden>Volgende: kies je winkels →</a>
    </p>

    <form id="profile-form" novalidate>
      <fieldset class="card">
        <legend>Huishouden</legend>
        ${stepper(STEPPERS[0])}
        ${stepper(STEPPERS[1])}
      </fieldset>

      <fieldset class="card">
        <legend>Maaltijden</legend>
        ${stepper(STEPPERS[2])}

        <label class="switch-row">
          <span>
            <span class="field-label">Ontbijt en lunch ook op de lijst</span>
            <span class="hint">Eenvoudige standaardproducten per persoon, zoals brood, beleg en melk.</span>
          </span>
          <input type="checkbox" class="switch" name="includeBreakfastLunch" />
        </label>

        <fieldset class="subfield">
          <legend class="field-label">Maximale kooktijd op doordeweekse dagen</legend>
          <div class="pills">
            ${COOKING_TIME_OPTIONS.map((m) => pill('radio', 'maxCookingTimeWeekday', m ?? 'none', m ? `${m} min` : 'Geen limiet')).join('')}
          </div>
        </fieldset>
      </fieldset>

      <fieldset class="card">
        <legend>Dieet</legend>
        <div class="pills">
          ${DIETS.map((d) => pill('radio', 'diet', d.id, d.label)).join('')}
        </div>
        <p id="pf-halal-hint" class="hint hint-below" hidden>
          Bij halal kiest Weekmand recepten zonder varkensvlees en alcohol.
          Of het vlees halal is, kun je alleen op het etiket of bij de slager controleren.
        </p>
      </fieldset>

      <fieldset class="card">
        <legend>Allergieën en intoleranties</legend>
        <div class="pills">
          ${ALLERGENS.map((a) => pill('checkbox', 'allergens', a.id, a.label)).join('')}
        </div>
        <p class="notice notice-warn notice-inline" role="note">
          <strong>Let op:</strong> Weekmand filtert op de ingrediënten in zijn eigen recepten.
          Controleer altijd het etiket van elk product: productdata kan onvolledig zijn
          en producten kunnen sporen van allergenen bevatten.
        </p>
      </fieldset>

      <fieldset class="card">
        <legend>Favoriete keukens</legend>
        <p class="hint">Gerechten uit deze keukens krijgen voorrang. Niets aangevinkt = geen voorkeur.</p>
        <div class="pills">
          ${CUISINES.map((c) => pill('checkbox', 'favoriteCuisines', c.id, c.label, c.hint)).join('')}
        </div>
      </fieldset>

      <fieldset class="card">
        <legend>Dit lust ik niet</legend>
        <label class="field-label" for="pf-dislikes">Ingrediënten die je wilt vermijden</label>
        <span class="hint" id="pf-dislikes-hint">Scheid met komma's, bijvoorbeeld: champignons, koriander, spruitjes</span>
        <textarea id="pf-dislikes" name="dislikes" rows="3" autocomplete="off" aria-describedby="pf-dislikes-hint"></textarea>
        <div id="pf-dislikes-chips" class="chips" aria-label="Wordt vermeden"></div>
      </fieldset>

      <fieldset class="card">
        <legend>Budget</legend>
        <label class="field-label" for="pf-budget">Weekbudget voor boodschappen</label>
        <span class="hint" id="pf-budget-hint">Voor alle boodschappen van de week, dus ook ontbijt en lunch als je die aanzet.</span>
        <div class="money">
          <span aria-hidden="true">€</span>
          <input id="pf-budget" name="weeklyBudget" type="text" inputmode="decimal" autocomplete="off"
                 placeholder="bijv. 75" aria-describedby="pf-budget-hint pf-budget-error" />
        </div>
        <p id="pf-budget-error" class="error" aria-live="polite"></p>
      </fieldset>

      <fieldset class="card">
        <legend>Wat vind je belangrijk?</legend>
        <p class="hint">Weekmand weegt deze voorkeuren mee bij het kiezen van gerechten.</p>
        ${PRIORITIES.map(slider).join('')}
      </fieldset>

      <a href="#/winkels" id="pf-next-bottom" class="btn btn-primary btn-block pf-next" hidden>Volgende: kies je winkels →</a>
      <button type="button" id="pf-reset" class="danger-btn">Profiel wissen</button>
    </form>

    <div class="save-toast" role="status" aria-live="polite"></div>
  </section>`;
}

function stepper({ name, label, limits, hint }) {
  const hintId = `pf-${name}-hint`;
  return `
    <div class="field">
      <label class="field-label" for="pf-${name}">${label}</label>
      ${hint ? `<span class="hint" id="${hintId}">${hint}</span>` : ''}
      <div class="stepper">
        <button type="button" class="stepper-btn" data-step="-1" data-for="${name}" aria-label="${label}: één minder">−</button>
        <input id="pf-${name}" name="${name}" type="number" inputmode="numeric"
               min="${limits.min}" max="${limits.max}" step="1" ${hint ? `aria-describedby="${hintId}"` : ''} />
        <button type="button" class="stepper-btn" data-step="1" data-for="${name}" aria-label="${label}: één meer">+</button>
      </div>
    </div>`;
}

function pill(type, name, value, label, title = '') {
  const tip = title ? ` title="${title}"` : '';
  const extra = title ? `<small>${title}</small>` : '';
  return `<label class="pill"${tip}><input type="${type}" name="${name}" value="${value}" /><span>${label}${extra}</span></label>`;
}

function slider({ id, label }) {
  const { min, max } = LIMITS.priority;
  return `
    <div class="field">
      <label class="field-label" for="pf-priority-${id}">${label}</label>
      <div class="slider-row">
        <input id="pf-priority-${id}" name="priority-${id}" type="range" min="${min}" max="${max}" step="1" />
        <output id="pf-priority-${id}-out" for="pf-priority-${id}"></output>
      </div>
    </div>`;
}
