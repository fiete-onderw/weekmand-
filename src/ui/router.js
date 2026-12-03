// Router: bepaalt welk scherm je ziet op basis van het stukje na # in de adresbalk.
// Voorbeeld: ...index.html#/menu → het menuscherm.
//
// Waarom # en geen "echte" paden zoals /menu? GitHub Pages is een simpele
// bestandsserver. Bij /menu zoekt hij een bestand "menu" en geeft een 404.
// Alles na # blijft in de browser, dus dat werkt altijd.

/**
 * @param {object} options
 * @param {Record<string, (el: HTMLElement) => (void | (() => void))>} options.routes
 *   Per schermnaam een functie die het scherm tekent. Die functie mag een
 *   "opruimfunctie" teruggeven; die roepen we aan vóór we naar een ander scherm gaan.
 * @param {string} options.defaultRoute  Scherm als er niets (of iets onbekends) na # staat.
 * @param {HTMLElement} options.outlet   Element waarin het scherm getekend wordt.
 * @param {HTMLElement} options.nav      De tabbalk (om het actieve tabblad te markeren).
 */
export function startRouter({ routes, defaultRoute, outlet, nav }) {
  let cleanup = null;
  let firstRender = true;

  function render() {
    const requested = location.hash.replace(/^#\/?/, '');
    const fallback = typeof defaultRoute === 'function' ? defaultRoute() : defaultRoute;
    const name = Object.hasOwn(routes, requested) ? requested : fallback;

    if (typeof cleanup === 'function') cleanup();
    document.body.dataset.route = name; // de opmaak kan zo per scherm iets anders doen
    outlet.replaceChildren();
    cleanup = routes[name](outlet);

    // Markeer het actieve tabblad (ook voor schermlezers).
    for (const link of nav.querySelectorAll('[data-route]')) {
      if (link.dataset.route === name) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }

    // Bij wisselen van scherm: naar boven, en focus op de inhoud (toegankelijkheid).
    if (!firstRender) {
      window.scrollTo(0, 0);
      outlet.focus({ preventScroll: true });
    }
    firstRender = false;
  }

  window.addEventListener('hashchange', render);
  render();
}
