// Kleine hulpjes om schermen te bouwen.
//
// h('p', { class: 'hint' }, 'Tekst') maakt <p class="hint">Tekst</p>.
// Tekst wordt altijd als TEKST toegevoegd (nooit als HTML). Dat is belangrijk:
// productnamen komen van buiten (supermarktdata) en mogen nooit als code uitgevoerd worden.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

let toastTimer = null;

/** Korte melding onderin het scherm ("Opgeslagen ✓"). */
export function toast(text) {
  let el = document.querySelector('.save-toast.global');
  if (!el) {
    el = h('div', { class: 'save-toast global', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
    window.addEventListener('hashchange', () => el.classList.remove('visible')); // niet over het volgende scherm
  }
  el.textContent = text;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 2200);
}

/**
 * Paneel dat van onderen inschuift (bijv. "kies ander product").
 * @returns {() => void} functie om het paneel te sluiten
 */
export function openSheet(title, ...content) {
  const dialog = h(
    'dialog',
    { class: 'sheet', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => close() }, 'Sluiten')),
    h('div', { class: 'sheet-body' }, ...content),
  );
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close(); // tik naast het paneel = sluiten
  });
  dialog.addEventListener('cancel', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return close;
}

/** Laadscherm terwijl data binnenkomt. */
export function loading(text = 'Even laden…') {
  return h('p', { class: 'loading', role: 'status' }, text);
}

/** Voortgangsbalk voor budget: groen onder budget, oranje bijna, rood erover. */
export function budgetBar(total, budget) {
  const share = budget ? total / budget : 0;
  const level = share > 1 ? 'over' : share > 0.9 ? 'near' : 'ok';
  return h(
    'div',
    { class: `budget-bar ${level}`, role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': budget || 0, 'aria-valuenow': Math.round(total), 'aria-label': 'Weekkosten ten opzichte van budget' },
    h('span', { style: `width:${Math.min(100, Math.round(share * 100))}%` }),
  );
}
