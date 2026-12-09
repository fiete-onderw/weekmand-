// Kleine hulpjes om schermen te bouwen.
//
// h('p', { class: 'hint' }, 'Tekst') maakt <p class="hint">Tekst</p>.
// Tekst wordt altijd als TEKST toegevoegd (nooit als HTML). Dat is belangrijk:
// productnamen komen van buiten (supermarktdata) en mogen nooit als code uitgevoerd worden.

import { icon } from './icons.js';
import { euro } from '../format.js';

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

/** Vervangt de inhoud van een element. Lege waarden (false, null) worden overgeslagen. */
export function setContent(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
}

let toastTimer = null;

/**
 * Korte melding onderin het scherm ("Opgeslagen").
 * Met `action` ({ label, onClick }) krijgt de melding een knop, bijvoorbeeld "Ongedaan maken".
 * Zo'n melding blijft langer staan, en blijft staan zolang je er met muis of toetsenbord op zit.
 */
export function toast(text, action = null) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
    window.addEventListener('hashchange', () => el.classList.remove('visible')); // niet over het volgende scherm
    const hold = () => clearTimeout(toastTimer);
    const release = () => {
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('visible'), 2500);
    };
    el.addEventListener('pointerenter', hold);
    el.addEventListener('focusin', hold);
    el.addEventListener('pointerleave', release);
    el.addEventListener('focusout', release);
  }
  el.replaceChildren(
    h('span', {}, text),
    action &&
      h(
        'button',
        {
          type: 'button',
          class: 'toast-action',
          onclick: () => {
            el.classList.remove('visible');
            action.onClick();
          },
        },
        action.label,
      ),
  );
  el.classList.toggle('has-action', Boolean(action));
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), action ? 6000 : 2000);
}

/**
 * Paneel dat van onderen inschuift (recept, ander product kiezen).
 * @returns {() => void} functie om het paneel te sluiten
 */
export function openSheet(title, ...content) {
  document.querySelector('dialog.sheet')?.remove();
  const dialog = h(
    'dialog',
    { class: 'sheet', 'aria-label': title },
    h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => close() }, 'Sluiten')),
    h('div', { class: 'sheet-body' }, ...content),
  );
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dialog.classList.add('closing');
    const done = () => {
      dialog.close();
      dialog.remove();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else setTimeout(done, 200);
  };
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close(); // tik naast het paneel = sluiten
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  window.addEventListener('hashchange', close, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return close;
}

/** Grijze blokken die "aan het laden" laten zien. */
export function skeleton(...heights) {
  return heights.map((height) => h('div', { class: 'skeleton', style: `height:${height}px`, 'aria-hidden': 'true' }));
}

/** Kop van een scherm, met optioneel een knop rechts. */
export function pageHead(title, sub = null, action = null) {
  return h('div', { class: 'page-head' }, h('div', {}, h('h1', { class: 'page-title' }, title), sub && h('p', { class: 'page-sub' }, sub)), action);
}

/** Melding met icoon. */
export function banner(kind, text, link = null) {
  return h(
    'div',
    { class: `banner${kind === 'warn' ? ' banner-warn' : ''}`, role: kind === 'warn' ? 'note' : null },
    icon(kind === 'warn' ? 'alert' : 'info'),
    h('div', { class: 'banner-body' }, h('p', {}, text), link && h('a', { class: 'link-btn', href: link.href }, link.label, icon('chevron', 16))),
  );
}

/**
 * De kassastrook (docs/ontwerp.md): plakt onderaan en toont een totaal, wat er over is van het budget,
 * een balk en een korte notitie. Gebruikt op de lijst (balk = in je mandje) en het menu (balk = budget).
 */
export function receipt({ label, total, budget, bar, note }) {
  const share = budget ? total / budget : 0;
  const level = share > 1 ? 'over' : share > 0.9 ? 'near' : 'ok';
  return h(
    'div',
    { class: `receipt ${level}`, role: 'status', 'aria-live': 'polite' },
    h(
      'div',
      { class: 'receipt-row' },
      h('span', { class: 'receipt-total' }, `${label} `, h('span', { class: 'amount' }, euro(total))),
      h('span', { class: 'receipt-budget' }, budget ? (total > budget ? `${euro(total - budget)} boven budget` : `nog ${euro(budget - total)} over`) : 'geen budget ingesteld'),
    ),
    h(
      'div',
      { class: 'receipt-row' },
      h('span', { class: 'receipt-bar', 'aria-hidden': 'true' }, h('span', { style: `transform:scaleX(${Math.min(1, Math.max(0, bar)).toFixed(3)})` })),
      h('span', { class: 'receipt-count' }, note),
    ),
  );
}
