/**
 * Små varsler (toasts) øverst til høyre, eller øverst på mobil.
 */

import { $, esc, MQ } from './hjelpere.js';

const TQ = [];
export function toast(title, txt) {
  if (MQ.matches && $('toasts').children.length >= 2) {
    TQ.push([title, txt]);
    return;
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<b>${esc(title)}</b><span>${esc(txt)}</span>`;
  $('toasts').appendChild(el);
  setTimeout(
    () => {
      el.remove();
      if (TQ.length) toast(...TQ.shift());
    },
    MQ.matches ? 3400 : 5000,
  );
}
