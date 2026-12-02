// Tijdelijk scherm voor onderdelen die in een latere fase gebouwd worden.

export function renderPlaceholderView(container, { icon, title, text, phase }) {
  const section = document.createElement('section');
  section.className = 'view placeholder';

  const iconEl = document.createElement('div');
  iconEl.className = 'big';
  iconEl.setAttribute('aria-hidden', 'true');
  iconEl.textContent = icon;

  const h2 = document.createElement('h2');
  h2.className = 'view-title';
  h2.textContent = title;

  const p = document.createElement('p');
  p.textContent = text;

  const badge = document.createElement('p');
  badge.className = 'notice';
  badge.textContent = `Komt in fase ${phase}.`;

  section.append(iconEl, h2, p, badge);
  container.append(section);
}
