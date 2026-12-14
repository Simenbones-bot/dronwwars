/**
 * Inngangen til spillet: laster stilark og moduler, henter lagret fremgang og
 * tegner alt for første gang.
 */

import './styles/base.css';
import './styles/fonter.css';
import './styles/spill.css';
import './styles/app.css';
// Moduler som registrerer hendelseslyttere når de lastes.
import './verksted/dra.js';
import './grensesnitt/hendelser.js';
import { discover, renderSyn } from './forskning/forskning.js';
import { colors } from './grafikk/farger.js';
import { resize, setTerr, terr, terrain } from './grafikk/kart.js';
import { applyQuality } from './grafikk/kvalitet.js';
import { draw } from './grafikk/slagmark.js';
import { startet } from './grensesnitt/app.js';
import { renderAll, renderNav, TABS } from './grensesnitt/faner.js';
import { $ } from './grensesnitt/hjelpere.js';
import { hud, PICKTXT } from './kamp/kamp.js';
import { renderReport } from './kamp/rapport.js';
import { enemy, FREE } from './kampanje/kampanje.js';
import { fraKode } from './kampanje/utfordring.js';
import { toast } from './grensesnitt/varsler.js';
import { fresh, KEY, migrate, S, save, setS, valid } from './lagring/lagring.js';
import { renderEditor, renderLib } from './verksted/verksted.js';

function start() {
  setS(null);
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (valid(v)) setS(v);
  } catch (e) {}
  if (!S) setS(fresh());
  // Be nettleseren om å ikke rydde bort lagringen når det blir lite plass.
  try {
    navigator.storage.persist().catch(() => {});
  } catch (e) {}
  migrate();
  // ?test=1 i adressen skrur på testmodus (alle nivåer åpne), ?test=0 skrur den av.
  try {
    const t = new URLSearchParams(location.search).get('test');
    if (t != null) S.testAll = t !== '0';
  } catch (e) {}
  // ?utfordring=DFU1.… i adressen åpner en utfordring fra en venn i fri kamp.
  let nyChal = null;
  try {
    const q = new URLSearchParams(location.search),
      k = q.get('utfordring');
    if (k) {
      nyChal = fraKode(k);
      q.delete('utfordring');
      const rest = q.toString();
      history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
  } catch (e) {}
  if (nyChal) {
    S.free.chal = { ...nyChal, tries: 0, best: 0 };
    S.op = FREE;
    S.tab = 'kamp';
    setTimeout(
      () => toast('Utfordring fra en venn', 'Bygg en flåte som slår vennens, og start kampen.'),
      600,
    );
  }
  enemy();
  setTimeout(() => {
    discover();
    save();
    renderSyn();
    renderLib();
    renderEditor();
    renderNav();
  }, 900);
  const h = location.hash.slice(1);
  if (TABS.some((x) => x[0] === h)) S.tab = h;
  if (S.tab === 'rapport') S.tab = 'kamp';
  // Startes spillet på en annen fane enn kamp, legges kampfanen under i
  // historikken, så tilbakeknappen fører dit først.
  try {
    if (S.tab !== 'kamp') {
      history.replaceState(null, '', '#kamp');
      history.pushState({ tab: 1 }, '', '#' + S.tab);
    }
  } catch (e) {}
  TABS.forEach(([k]) => {
    $('v-' + k).hidden = k !== S.tab;
  });
  applyQuality();
  const ro = new ResizeObserver(() => resize());
  ro.observe($('field'));
  const re = () => {
    colors();
    setTerr(terrain());
    draw();
  };
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', re);
  } catch (e) {}
  if (document.fonts)
    document.fonts.ready.then(() => {
      if (terr) re();
    });
  $('pickhint').textContent = PICKTXT;
  renderAll();
  renderReport();
  hud();
  startet();
}

start();
