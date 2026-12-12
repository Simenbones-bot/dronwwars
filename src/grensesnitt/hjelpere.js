/**
 * Små hjelpefunksjoner for grensesnittet: escaping, formatering, DOM-oppslag og
 * mediespørringer. Importerer ingenting, så den kan brukes fra alle moduler.
 */

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const fmt = (n) => Math.round(n).toLocaleString('nb-NO');
export const mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
export const $ = (id) => document.getElementById(id);
export const MQ = matchMedia('(max-width:700px)');
export const TOUCH = matchMedia('(pointer: coarse)').matches;
/* Kort vibrasjon på telefoner som støtter det. Følger lydvalget, så «Lyd: av»
   også slår av vibrasjonen. */
let lastBuzz = 0;
export function buzz(p, on) {
  if (!on || !navigator.vibrate) return;
  const t = performance.now();
  if (t - lastBuzz < 400) return;
  lastBuzz = t;
  try {
    navigator.vibrate(p);
  } catch (e) {}
}
