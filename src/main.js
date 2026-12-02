// Startpunt van de app. Hier wordt alles aan elkaar gekoppeld:
// opslag → schermen → router.

import './style.css';
import { createStore } from './storage.js';
import { startRouter } from './ui/router.js';
import { renderProfileView } from './ui/profileView.js';
import { renderPlaceholderView } from './ui/placeholderView.js';

const store = createStore();

startRouter({
  outlet: document.getElementById('app'),
  nav: document.querySelector('.tabbar'),
  defaultRoute: 'profiel',
  routes: {
    profiel: (el) => renderProfileView(el, { store }),
    winkels: (el) =>
      renderPlaceholderView(el, {
        icon: '🏪',
        title: 'Winkels',
        text: 'Hier kies je straks 1 of 2 supermarkten: via je locatie of door zelf ketens aan te vinken.',
        phase: '3 en 5',
      }),
    menu: (el) =>
      renderPlaceholderView(el, {
        icon: '🍽️',
        title: 'Weekmenu',
        text: 'Hier verschijnt straks je weekmenu, met per gerecht de reden waarom het gekozen is.',
        phase: '2',
      }),
    lijst: (el) =>
      renderPlaceholderView(el, {
        icon: '🛒',
        title: 'Boodschappenlijst',
        text: 'Hier komt straks je lijst, per winkel en afdeling, om af te vinken in de winkel.',
        phase: '4',
      }),
  },
});
