/**
 * Rekruttskolen: de seks stegene som lærer nye spillere spillet.
 */

import { award } from '../forskning/utmerkelser.js';
import { $, TOUCH } from '../grensesnitt/hjelpere.js';
import { toast } from '../grensesnitt/varsler.js';
import { S, save } from '../lagring/lagring.js';

const SCHOOL = [
  [
    'design',
    'Bygg en drone',
    'Monter motor, sensor, styring og last på det tomme skroget i verkstedet.',
    'verksted',
  ],
  [
    'order',
    'Bestill i fabrikken',
    'Juster antall innenfor budsjett, fabrikktid og brikker.',
    'fabrikk',
  ],
  [
    'battle',
    'Start en kamp',
    'Velg plan: Vakt, Angrip base eller Jakt. Under kampen kan du bytte formasjon når du vil.',
    '',
  ],
  [
    'cmd',
    'Gi en ordre',
    TOUCH
      ? 'Under kamp: trykk på mål-knappen og så på en fiende. Eller trekk dronene tilbake, eller gå til fullt angrep.'
      : 'Under kamp: F og klikk på en fiende, T for retrett, A for fullt angrep.',
    '',
  ],
  ['report', 'Les etterrapporten', 'Se hva som virket, og hva det kostet i kroner.', 'rapport'],
  [
    'test',
    'Test før du kjemper',
    'Kjør testbanen i verkstedet eller et krigsspill fra kampfanen.',
    'verksted',
  ],
];
export function tut(k) {
  S.tut = S.tut || {};
  if (S.tut[k]) return;
  S.tut[k] = 1;
  save();
  if (SCHOOL.every((x) => S.tut[x[0]])) {
    award('recruit');
    toast('Rekruttskolen fullført', 'Du kan det du trenger. Lykke til, sjef.');
  }
  renderIntro();
}
export function renderIntro() {
  const el = $('intro');
  S.tut = S.tut || {};
  el.hidden = !S.school;
  if (!S.school) return;
  const n = SCHOOL.filter((x) => S.tut[x[0]]).length,
    all = n === SCHOOL.length;
  el.innerHTML = `<div class="schoolhead"><h2>Rekruttskolen</h2><span class="muted">${n} av ${SCHOOL.length} fullført${all ? '' : ' · gir én utmerkelse'}</span><button class="ghost sm" data-act="intro">${all ? 'Lukk' : 'Skjul'}</button></div><div class="steps">${SCHOOL.map(
    ([k, t, d, tab], i) => {
      const ok = !!S.tut[k],
        before = SCHOOL.slice(0, i).filter((x) => !S.tut[x[0]]).length,
        later = !ok && before >= 2,
        next = !ok && before === 0;
      return `<div class="s ${ok ? 'ok' : ''}${later ? ' later' : ''}${next ? ' next' : ''}"><b>${ok ? '✓' : i + 1}</b><div><strong>${t}</strong>${d}${tab && !ok ? ` <button class="linkish" data-act="tab" data-v="${tab}">Vis meg</button>` : ''}</div></div>`;
    },
  ).join('')}</div>`;
}
