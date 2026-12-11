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
