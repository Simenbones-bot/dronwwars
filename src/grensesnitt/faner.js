/**
 * Fanene (Kamp, Verksted, Fabrikk, Forskning, Rapport), ressurslinjen og
 * funksjonene som tegner hele grensesnittet på nytt.
 */

import {
  check,
  limits,
  nextStep,
  renderFabSide,
  renderForce,
  renderOrders,
} from '../fabrikk/fabrikk.js';
import { canBuy, renderResearch, renderSyn } from '../forskning/forskning.js';
import { renderAch } from '../forskning/utmerkelser.js';
import { TI } from '../grafikk/ikoner.js';
import { resize } from '../grafikk/kart.js';
import { draw } from '../grafikk/slagmark.js';
import { $, fmt, RM } from './hjelpere.js';
import { B, hud, mode, paused, setPaused } from '../kamp/kamp.js';
import { renderCtrls, renderEnd } from '../kamp/kontroller.js';
import { drawChart } from '../kamp/rapport.js';
import { ENDLESS, FREE, renderOp, renderPips } from '../kampanje/kampanje.js';
import { renderIntro, tut } from '../kampanje/skole.js';
import { S, save } from '../lagring/lagring.js';
import { renderBench } from '../verksted/testbane.js';
import { renderEditor, renderLib } from '../verksted/verksted.js';

export const TABS = [
  ['kamp', 'Kamp', 'Kamp'],
  ['verksted', 'Designverksted', 'Verksted'],
  ['fabrikk', 'Fabrikk', 'Fabrikk'],
  ['forskning', 'Forskning', 'Forskning'],
  ['rapport', 'Etterrapport', 'Rapport'],
];
export let newRep = false;
export function setNewRep(v) {
  return (newRep = v);
}
/* Hvor langt ned hver fane var rullet, så fanene husker plassen sin som i en app. */
const rull = {};
/* fane er sann når spilleren trykket på en av bunnfanene. Da huskes rulleplassen,
   og et nytt trykk på fanen man står på ruller til toppen. */
export function setTab(t, push, fane) {
  if (!TABS.some((x) => x[0] === t)) t = 'kamp';
  const fra = S.tab;
  if (fra !== t) rull[fra] = window.scrollY;
  if (S.tab === 'kamp' && t !== 'kamp' && mode === 'run' && !paused) {
    setPaused(true);
    renderCtrls();
  }
  S.tab = t;
  save();
  TABS.forEach(([k]) => {
    $('v-' + k).hidden = k !== t;
  });
  if (t === 'rapport') {
    newRep = false;
    if (B && B.res) tut('report');
  }
  renderNav();
  if (push !== false) {
    // Kampfanen er hjemmet. Fra kamp til en annen fane legges et nytt steg i
    // historikken, så tilbakeknappen (også på Android) går til kampfanen før
    // appen lukkes. Mellom andre faner byttes steget ut.
    try {
      const home = !location.hash || location.hash === '#kamp';
      if (t !== 'kamp' && home) history.pushState({ tab: 1 }, '', '#' + t);
      else if (t === 'kamp' && history.state && history.state.tab) history.back();
      else history.replaceState(history.state, '', '#' + t);
    } catch (e) {
      location.hash = t;
    }
  }
  if (t === 'kamp') {
    requestAnimationFrame(() => {
      resize();
    });
  }
  if (t === 'rapport' && B && B.res) requestAnimationFrame(drawChart);
  if (fra !== t) {
    const v = $('v-' + t);
    v.classList.remove('inn');
    void v.offsetWidth;
    v.classList.add('inn');
    v.addEventListener('animationend', () => v.classList.remove('inn'), { once: true });
  }
  window.scrollTo({
    top: fane && fra !== t ? rull[t] || 0 : 0,
    behavior: fane && fra === t && !RM ? 'smooth' : 'instant',
  });
}
export function syncBody() {
  const live = mode === 'run' || mode === 'ending';
  document.body.classList.toggle('live', S.tab === 'kamp' && live);
  // Fanen styrer hva toppen viser på mobil (se spill.css).
  document.body.dataset.tab = S.tab;
}
/* Hovedknappen: «Start kamp», eller neste steg når ingen droner er bestilt ennå. */
function goBtn(c, run, blk) {
  const ns = !run && !blk && nextStep(c);
  // Står spilleren allerede på fanen neste steg peker til, gjør knappen ingenting.
  if (ns && ns.tab === S.tab) return '';
  if (ns) return `<button class="go" data-act="tab" data-v="${ns.tab}">${ns.label}</button>`;
  return `<button class="go" data-act="start" ${c.ok && !run && !blk ? '' : 'disabled'}>${run ? 'Kamp pågår' : 'Start kamp'}</button>`;
}
export function renderNav() {
  syncBody();
  $('tabs').innerHTML = TABS.map(
    ([k, l, s]) =>
      `<button class="tabbtn" role="tab" data-act="tab" data-v="${k}" aria-selected="${S.tab === k}"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${TI[k]}</svg><span class="long">${l}</span><span class="short">${s}</span>${(k === 'rapport' && newRep) || (k === 'forskning' && canBuy()) ? '<span class="dot" aria-label="nytt"></span>' : ''}</button>`,
  ).join('');
  const c = check(),
    o = limits(),
    run = mode === 'run' || mode === 'ending',
    blk = S.op === ENDLESS && (S.run.over || !!S.run.offer);
  $('res').innerHTML =
    `<span class="chip ${c.over.c ? 'over' : ''}" title="Budsjett">${fmt(c.t.credits)} / ${fmt(o.budget)} kr</span><span class="chip sec ${c.over.h ? 'over' : ''}" title="Fabrikktid">${c.t.hours} / ${o.hours} t</span><span class="chip sec ${c.over.ch ? 'over' : ''}" title="Avanserte brikker">${c.t.chips} / ${o.chips} brikker</span>${goBtn(c, run, blk)}`;
}

export function renderWork() {
  renderLib();
  renderEditor();
  renderBench();
  renderOrders();
  renderFabSide();
  renderForce();
  renderCtrls();
  renderNav();
  if (S.op === FREE && S.free.foe === 5) renderOp();
  if (!B) {
    draw();
    hud();
  }
}

export function renderAll() {
  renderPips();
  renderNav();
  renderIntro();
  renderOp();
  renderCtrls();
  renderForce();
  renderLib();
  renderEditor();
  renderBench();
  renderOrders();
  renderFabSide();
  renderResearch();
  renderSyn();
  renderAch();
  renderEnd();
  if (mode !== 'run' && mode !== 'ending') draw();
}
