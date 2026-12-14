/**
 * Appfølelse i nettleseren og i Android-appen: oppstartsskjerm, ingen meny ved
 * langt trykk, lett vibrasjon på fanene og frakoblet bruk (service worker).
 * Stilene ligger i styles/app.css.
 */

import { S } from '../lagring/lagring.js';
import { $, buzz, RM, TOUCH } from './hjelpere.js';

/* Skjul oppstartsskjermen når spillet er tegnet første gang. */
export function startet() {
  const el = $('oppstart');
  if (!el) return;
  requestAnimationFrame(() => {
    el.classList.add('ut');
    setTimeout(() => el.remove(), RM ? 0 : 350);
  });
}

/* Langt trykk på telefonen skal ikke åpne nettleserens meny (kopier, lagre
   bilde …), bortsett fra i tekstfelt der spilleren limer inn koder. */
if (TOUCH)
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('input, textarea, [contenteditable]')) e.preventDefault();
  });

/* Kort, lett vibrasjon når en fane eller hovedknappen trykkes, som i en app.
   Følger lydvalget, som resten av vibrasjonene. */
document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType !== 'touch') return;
    const b = e.target.closest('.tabbtn, .go');
    if (b && !b.disabled) buzz(8, S && S.sound);
  },
  { passive: true },
);

/* Service worker: spillet kan startes uten nett etter første besøk, slik en
   app kan. Bare i det publiserte bygget over https, og ikke i Android-appen,
   der filene allerede ligger på telefonen. */
if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  location.protocol === 'https:' &&
  !window.Capacitor
) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
