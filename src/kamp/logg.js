/**
 * Kamploggen nederst på kartet: hvem som skjøt ned hva.
 */

import { $, esc } from '../grensesnitt/hjelpere.js';
import { sfx } from '../grensesnitt/lyd.js';
import { FORMNAVN } from '../kampanje/kampanje.js';
import { RI } from './kamp.js';

export let FEED = [];
export function setFEED(v) {
  return (FEED = v);
}
export function onEv(e) {
  // Når reserven sendes inn, kommer det både en ordre og en «res»-hendelse.
  // Bare «res» har en tekst, så ordren hoppes over.
  if (e.k === 'cmd' && e.c === 'reserve') return;
  const A = `<span class="${e.s ? 'r' : 'b'}">${esc(e.a || '')}</span>`,
    V = `<span class="${(e.k === 'bat' ? e.s : 1 - e.s) ? 'r' : 'b'}">${esc(e.v)}</span>`;
  let txt =
    e.k === 'bat'
      ? `${V} gikk tom for batteri`
      : e.k === 'hit'
        ? `${A} traff ${V}`
        : e.vk === 'drone'
          ? e.aw === 'kami'
            ? `${A} rammet ${V}`
            : `${A} skjøt ned ${V}`
          : e.aw === 'bomb'
            ? `${A} bombet ${V}`
            : `${A} ødela ${V}`;
  if (e.k === 'cmd')
    txt = e.s
      ? `<span class="r">${esc(RI.cmdr || 'Fienden')}:</span> ${esc(
          {
            focus: 'ta ut ' + (e.v || 'målet').toLowerCase() + '!',
            regroup: 'trekk tilbake!',
            charge: 'fullt angrep!',
            form: 'ny formasjon!',
            pulse: 'EK-puls!',
          }[e.c],
        )}`
      : `<span class="b">Ordre:</span> ${esc(
          {
            focus: 'prioriter ' + (e.v || 'mål'),
            regroup: 'trekk tilbake',
            charge: 'fullt angrep',
            pulse: 'EK-puls mot radiodronene',
            // Bare formasjonsordrer har e.v som formasjon. Objektet regnes ut
            // for alle ordrer, så her må det tåle at e.v mangler.
            form: 'formasjon ' + (FORMNAVN[e.v] || '').toLowerCase(),
          }[e.c],
        )}`;
  if (e.k === 'cmd' && e.s) sfx('cmd', 700, 1);
  if (e.k === 'res')
    txt = e.s
      ? `<span class="r">Fiendens reserve</span> er på vei!`
      : `<span class="b">Reserven din</span> er sendt.`;
  if (e.k === 'kill' && e.vk === 'base') txt = `${A} ødela ${e.s ? 'basen din' : 'fiendens base'}`;
  if (e.k === 'hit' && e.vk === 'base') txt = `${A} traff ${e.s ? 'basen din' : 'fiendens base'}`;
  FEED.unshift({
    h: txt,
    born: performance.now(),
  });
  FEED = FEED.slice(0, 5);
  renderFeed();
}
export function renderFeed() {
  const now = performance.now();
  FEED = FEED.filter((f) => now - f.born < 5000);
  $('feed').innerHTML = FEED.map(
    (f) => `<li style="opacity:${Math.max(0.15, 1 - (now - f.born) / 5000)}">${f.h}</li>`,
  ).join('');
}
