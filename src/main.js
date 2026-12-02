// Startpunt van de app. Hier wordt alles aan elkaar gekoppeld:
// opslag → schermen → router, en de service worker voor offline gebruik.

import './style.css';
import { createStore } from './storage.js';
import { startRouter } from './ui/router.js';
import { renderProfileView } from './ui/profileView.js';
import { renderStoresView } from './ui/storesView.js';
import { renderMenuView } from './ui/menuView.js';
import { renderListView } from './ui/listView.js';
import { registerServiceWorker } from './pwa.js';

const store = createStore();

startRouter({
  outlet: document.getElementById('app'),
  nav: document.querySelector('.tabbar'),
  defaultRoute: store.load('menu', 1) ? 'lijst' : 'profiel',
  routes: {
    profiel: (el) => renderProfileView(el, { store }),
    winkels: (el) => renderStoresView(el, { store }),
    menu: (el) => renderMenuView(el, { store }),
    lijst: (el) => renderListView(el, { store }),
  },
});

// Alleen in de gepubliceerde versie (niet tijdens `npm run dev`, dat zou verwarrend cachen).
if (import.meta.env.PROD) registerServiceWorker();
