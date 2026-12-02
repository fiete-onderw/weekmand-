// Service worker aanmelden: zorgt dat de app offline werkt (in de winkel zonder bereik).
// Is er een nieuwe versie gepubliceerd, dan tonen we een knop om te vernieuwen.
import { h } from './ui/dom.js';

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      // Alleen herladen als de gebruiker zelf op "Vernieuwen" tikte. Bij de allereerste
      // installatie neemt de service worker ook de controle over; dan NIET herladen,
      // anders raakt een nieuwe gebruiker zijn invoer kwijt.
      let accepted = false;
      const offerUpdate = (worker) => {
        const bar = h(
          'div',
          { class: 'update-bar', role: 'status' },
          h('span', {}, 'Er is een nieuwe versie van Weekmand.'),
          h('button', { type: 'button', class: 'btn btn-primary', onclick: () => {
            accepted = true;
            worker.postMessage('skipWaiting');
          } }, 'Vernieuwen'),
        );
        document.body.append(bar);
      };
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
        });
      });
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (accepted) {
          accepted = false;
          location.reload();
        }
      });
    } catch (e) {
      console.warn('Service worker niet geregistreerd:', e);
    }
  });
}
