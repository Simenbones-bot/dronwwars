/**
 * Alle klikk, taster og pekerhendelser. Knapper bruker data-act, og én felles
 * lytter på document avgjør hva som skal skje.
 */

import { ALLDEF } from '../fabrikk/forsvar.js';
import {
  check,
  limits,
  maxFit,
  renderFabSide,
  renderForce,
  renderOrders,
  toggleInfo,
} from '../fabrikk/fabrikk.js';
import { discover, points, renderSyn, UPG } from '../forskning/forskning.js';
import { award } from '../forskning/utmerkelser.js';
import { applyQuality } from '../grafikk/kvalitet.js';
import { draw } from '../grafikk/slagmark.js';
import { renderAll, renderNav, renderWork, setTab } from './faner.js';
import { $, clone, fmt, MQ, TOUCH } from './hjelpere.js';
import { audioInit } from './lyd.js';
import { toast } from './varsler.js';
import { hover, pickAt, renderTip, setHover } from './verktoytips.js';
import {
  B,
  hud,
  issue,
  launchBattle,
  mode,
  paused,
  pickMode,
  PICKTXT,
  hiliteFra,
  replay,
  RI,
  sendPulse,
  sendRes,
  setForm,
  setPaused,
  setPick,
  setSpeed,
  skip,
  speed,
  startBattle,
  toRest,
} from '../kamp/kamp.js';
import { renderCtrls, renderEnd, toggleMenu, wargame } from '../kamp/kontroller.js';
import { FIX, renderReport, setDDSEL } from '../kamp/rapport.js';
import { mkNow, mkTxt } from '../verksted/versjoner.js';
import { shareDaily, shareText } from '../kampanje/dagens.js';
import { fraKode, gyldig, lagUtfordring, tilKode } from '../kampanje/utfordring.js';
import { planOf } from '../kamp/simulering.js';
import { AUG } from '../kampanje/fremstot.js';
import {
  chal,
  endChal,
  goOp,
  openChal,
  opKey,
  partLvl,
  renderOp,
  starTxt,
} from '../kampanje/kampanje.js';
import { renderIntro, tut } from '../kampanje/skole.js';
import {
  fresh,
  HIST,
  migrate,
  newRunObj,
  readCode,
  S,
  save,
  saveCode,
  setHIST,
  setS,
  snap,
  undo,
} from '../lagring/lagring.js';
import { blankM, complete, lockedIn, stats } from '../verksted/deler.js';
import { benchFleets, renderBench, runBench, setTR, TR } from '../verksted/testbane.js';
import {
  addOn,
  delAsk,
  equip,
  FLY,
  freshName,
  MAXD,
  renderEditor,
  renderLib,
  setDelAsk,
  setDomain,
  setFLY,
  setShowTpl,
  setTRAYCAT,
  showTpl,
  TPL,
  TRAYCAT,
  unAdd,
  uniqueName,
} from '../verksted/verksted.js';

/** «Prøv en fiks» fra etterrapporten: bytter delen og åpner verkstedet. */
function tryFix(f) {
  if (!f) return;
  if (f.plan) {
    S.plan = f.plan;
    save();
    setTab('kamp');
    renderAll();
    toast('Ny plan valgt', 'Planen gjelder fra neste kamp. Du kan bytte den igjen før start.');
    return;
  }
  if (!S.designs[f.i]) return;
  S.sel = f.i;
  setTRAYCAT(f.c);
  setTab('verksted');
  const d = S.designs[f.i],
    ok = f.c === 'add' ? addOn(f.k) : equip(f.c, f.k);
  if (ok)
    toast(
      d.name + ' er endret',
      `Neste kamp blir ${mkTxt(mkNow(d))}. Kjør testbanen for å se den mot ${mkTxt(mkNow(d) - 1)}.`,
    );
  renderWork();
}
/** Adressen spillet ligger på. Appen har ingen egen nettadresse, så den bruker nettsiden. */
const SITE = 'https://dronwwars.netlify.app/';
function siteUrl() {
  return /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)
    ? location.origin + location.pathname
    : SITE;
}
/** «Utfordre en venn»: lager en kode av flåten som nettopp kjempet og deler den. */
function makeChal() {
  if (!B || !B.res || RI.practice || RI.replay || B.sea) return;
  const u = lagUtfordring(
    B.fleets[0],
    planOf(B, 0) || S.lastPlan || 'attack',
    limits(),
    B.wx,
    Date.now(),
  );
  if (!gyldig(u)) {
    toast('Kan ikke lage utfordring', 'Flåten passer ikke i budsjettet for denne operasjonen.');
    return;
  }
  const k = tilKode(u);
  shareText(
    `Dronefabrikken: Klarer du å slå flåten min? ${fmt(u.b)} kr budsjett, samme kamp for oss begge.\n${siteUrl()}?utfordring=${k}\n\nEller lim inn koden under «Fri kamp»: ${k}`,
  );
}
/** Deler hvordan det gikk med utfordringen. */
function shareChal() {
  const u = chal();
  if (!u || !u.tries) return;
  shareText(
    u.best
      ? `Dronefabrikken: Jeg slo flåten din! ${starTxt(u.best)} etter ${u.tries} ${u.tries === 1 ? 'forsøk' : 'forsøk'}.`
      : `Dronefabrikken: Flåten din holdt stand mot meg i ${u.tries} forsøk. Jeg kommer tilbake.`,
  );
}
export function changed() {
  S.wgRes = null;
  setDelAsk(-1);
  discover();
  save();
  renderWork();
  renderSyn();
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = t.dataset.act,
    i = +t.dataset.i;
  if (a === 'tab') {
    const same = S.tab === t.dataset.v,
      fane = t.classList.contains('tabbtn');
    setTab(t.dataset.v, true, fane);
    if (t.dataset.v === 'kamp' && mode === 'done') renderEnd();
    if (MQ.matches && !same && !fane) window.scrollTo(0, 0);
  } else if (a === 'sel') {
    S.sel = i;
    setDelAsk(-1);
    if (S.cmp === i) S.cmp = -1;
    save();
    renderLib();
    renderEditor();
    renderBench();
  } else if (a === 'newblank') {
    if (S.designs.length >= MAXD) return;
    snap();
    S.designs.push({
      name: freshName(),
      m: blankM(),
      order: 'attack',
      count: 0,
    });
    S.sel = S.designs.length - 1;
    setShowTpl(false);
    setTRAYCAT('motor');
    changed();
  } else if (a === 'newtpl') {
    setShowTpl(!showTpl);
    renderLib();
  } else if (a === 'tpl') {
    if (lockedIn(TPL[i][2], partLvl()).length) {
      toast('Malen er ikke åpen ennå', 'Den bruker deler du låser opp senere i kampanjen.');
      return;
    }
    tut('design');
    snap();
    const T = TPL[i];
    S.designs.push({
      name: freshName(),
      m: {
        ...T[2],
      },
      order: T[3],
      count: 0,
    });
    S.sel = S.designs.length - 1;
    setShowTpl(false);
    changed();
  } else if (a === 'dup') {
    if (S.designs.length >= MAXD) return;
    snap();
    const d = S.designs[S.sel],
      c = clone(d);
    c.name = uniqueName(d.name);
    c.count = 0;
    delete c.rec;
    delete c.ver;
    S.designs.splice(S.sel + 1, 0, c);
    S.cmp = S.sel;
    S.sel = S.sel + 1;
    changed();
  } else if (a === 'delask') {
    setDelAsk(S.sel);
    renderEditor();
  } else if (a === 'del') {
    snap();
    S.designs.splice(S.sel, 1);
    if (S.cmp === S.sel) S.cmp = -1;
    else if (S.cmp > S.sel) S.cmp--;
    S.sel = Math.max(0, S.sel - 1);
    if (S.test.opp !== 'e') S.test.opp = 'e';
    changed();
  } else if (a === 'undo') undo();
  else if (a === 'mod') equip(t.dataset.c, t.dataset.k);
  else if (a === 'domain') setDomain(t.dataset.v);
  else if (a === 'addon') addOn(t.dataset.k);
  else if (a === 'unadd') unAdd(+t.dataset.i);
  else if (a === 'tcat') {
    setTRAYCAT(t.dataset.c);
    renderEditor();
  } else if (a === 'fly') {
    setFLY(!FLY);
    renderEditor();
  } else if (a === 'order') {
    snap();
    S.designs[S.sel].order = t.dataset.k;
    changed();
  } else if (a === 'qty') {
    tut('order');
    snap();
    const d = S.designs[i];
    if (!complete(d.m)) return;
    d.count = Math.max(0, Math.min(60, d.count + +t.dataset.v));
    changed();
  } else if (a === 'max') {
    tut('order');
    snap();
    const d = S.designs[i],
      o = limits();
    if (!complete(d.m)) return;
    d.count = 0;
    const c = check().t;
    d.count = Math.min(
      60,
      maxFit(stats(d.m), {
        c: o.budget - c.credits,
        h: o.hours - c.hours,
        ch: o.chips - c.chips,
      }),
    );
    changed();
  } else if (a === 'clear') {
    snap();
    S.designs.forEach((d) => (d.count = 0));
    for (const k in S.defs) S.defs[k] = 0;
    changed();
  } else if (a === 'def') {
    snap();
    const k = t.dataset.k;
    S.defs[k] = Math.max(0, Math.min(ALLDEF[k].max || 2, (S.defs[k] || 0) + +t.dataset.v));
    changed();
  } else if (a === 'topp') {
    S.test.opp = t.dataset.v;
    save();
    renderBench();
  } else if (a === 'tbud') {
    S.test.bud = +t.dataset.v;
    save();
    renderBench();
  } else if (a === 'trun') {
    if (!complete(S.designs[S.sel].m)) return;
    tut('test');
    runBench();
  } else if (a === 'twatch') {
    if (mode === 'run' || mode === 'ending' || !complete(S.designs[S.sel].m)) return;
    const f = benchFleets();
    launchBattle(
      clone(f.A),
      clone(f.E),
      (Date.now() % 100000) + 7,
      {
        practice: true,
        label: 'Testbane: ' + f.label,
        mode: 'practice',
      },
      f.opt,
    );
  } else if (a === 'start') {
    if (S.tab !== 'kamp') setTab('kamp');
    startBattle();
  } else if (a === 'pause') {
    setPaused(!paused);
    renderCtrls();
    hud();
  } else if (a === 'speed') {
    setSpeed(+t.dataset.v);
    renderCtrls();
  } else if (a === 'skip') skip();
  else if (a === 'fmenu') toggleMenu();
  else if (a === 'wg') {
    tut('test');
    wargame();
  } else if (a === 'sound') {
    S.sound = !S.sound;
    save();
    if (S.sound) audioInit();
    renderCtrls();
  } else if (a === 'fs') {
    const f = $('field');
    try {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (f.requestFullscreen) f.requestFullscreen().catch(() => {});
    } catch (err) {}
  } else if (a === 'intro') {
    S.intro = false;
    S.school = false;
    save();
    renderIntro();
  } else if (a === 'share') shareDaily();
  else if (a === 'next') goOp(S.op + 1);
  else if (a === 'retry') {
    toRest();
    S.wgRes = null;
    renderAll();
    setTab('kamp');
  } else if (a === 'chalMake') makeChal();
  else if (a === 'chalShare') shareChal();
  else if (a === 'chalEnd') endChal();
  else if (a === 'chalPaste') {
    const u = fraKode($('chalCode') && $('chalCode').value);
    if (!u) toast('Ugyldig kode', 'Lim inn hele koden eller lenken. Koden begynner med DFU1.');
    else if (openChal(u))
      toast('Utfordringen er åpen', 'Bygg en flåte som slår vennens, og start kampen.');
  } else if (a === 'pulse') sendPulse();
  else if (a === 'ddsel') {
    setDDSEL(i);
    renderReport();
  } else if (a === 'fix') tryFix(FIX[i]);
  else if (a === 'replay' || a === 'hilite') {
    const fra = a === 'hilite' && replay ? hiliteFra(replay.moms) : 0;
    if (replay && mode !== 'run' && mode !== 'ending')
      launchBattle(
        clone(replay.F),
        clone(replay.E),
        replay.seed,
        { ...clone(replay.info), fra: Math.max(0, fra) },
        {
          ...clone(replay.opt),
          cmds: clone(replay.cmds || []),
        },
      );
  } else if (a === 'op') goOp(i);
  else if (a === 'ffoe') {
    S.free.foe = i;
    S.wgRes = null;
    setTR(null);
    save();
    renderOp();
    renderCtrls();
    renderBench();
    if (!B) draw();
  } else if (a === 'fsize') {
    S.free.size = i;
    S.wgRes = null;
    setTR(null);
    save();
    renderOp();
    renderNav();
    renderOrders();
    renderFabSide();
    renderCtrls();
    renderBench();
    if (!B) draw();
  } else if (a === 'cmd') {
    const k = t.dataset.k;
    if (k === 'focus') setPick(!pickMode);
    else issue(k);
  } else if (a === 'sendres') sendRes();
  else if (a === 'form') setForm(t.dataset.v);
  else if (a === 'plan') {
    if (mode === 'run' || mode === 'ending' || !['guard', 'attack', 'hunt'].includes(t.dataset.v))
      return;
    S.plan = t.dataset.v;
    S.wgRes = null;
    save();
    renderCtrls();
  } else if (a === 'fbinfo') {
    toggleInfo(t.dataset.k);
    renderOrders();
    renderFabSide();
  } else if (a === 'rsv') {
    snap();
    const d = S.designs[i];
    d.reserve = !d.reserve;
    changed();
  } else if (a === 'aug') {
    const id = t.dataset.v;
    if (!S.run.offer || !S.run.offer.includes(id)) return;
    S.run.aug = S.run.aug || {};
    S.run.aug[id] = (S.run.aug[id] || 0) + 1;
    S.run.offer = null;
    S.run.enemy = null;
    const x = AUG.find((y) => y.id === id);
    toast('Forsterkning: ' + x.n, x.d);
    if (Object.values(S.run.aug).reduce((p, q) => p + q, 0) >= 5) award('aug5');
    save();
    renderAll();
  } else if (a === 'intel') {
    if (mode === 'run' || mode === 'ending') return;
    S.ic = {
      key: opKey(),
    };
    S.wgRes = null;
    save();
    renderAll();
  } else if (a === 'diff') {
    S.diff = +t.dataset.v;
    S.wgRes = null;
    setTR(null);
    save();
    renderAll();
  } else if (a === 'fwx') {
    S.free.wx = t.dataset.v;
    S.wgRes = null;
    setTR(null);
    save();
    renderAll();
  } else if (a === 'newrun') {
    if (mode === 'run' || mode === 'ending') return;
    S.run = newRunObj(S.run.best);
    S.wg = 3;
    S.wgRes = null;
    setTR(null);
    toRest();
    save();
    renderAll();
    renderReport();
    setTab('kamp');
  } else if (a === 'upg') {
    const u = UPG.find((x) => x.id === t.dataset.v);
    if (u && !S.up[u.id] && points().free >= u.c) {
      S.up[u.id] = 1;
      S.wgRes = null;
      setTR(null);
      save();
      toast('Forsket: ' + u.n, u.d);
      renderAll();
    }
  } else if (a === 'respec') {
    if (t.dataset.sure) {
      S.up = {};
      S.wgRes = null;
      setTR(null);
      save();
      renderAll();
    } else {
      t.dataset.sure = '1';
      t.textContent = TOUCH
        ? 'Sikker? Trykk igjen for å tilbakestille'
        : 'Sikker? Klikk igjen for å tilbakestille';
    }
  } else if (a === 'testall') {
    S.testAll = !S.testAll;
    save();
    renderAll();
    toast(
      S.testAll ? 'Alle nivåer er åpne' : 'Vanlige nivåer',
      S.testAll
        ? 'Testmodus: alle operasjoner i begge kampanjer og alle deler er åpne.'
        : 'Bare nivåene du har spilt deg fram til er åpne igjen.',
    );
  } else if (a === 'gfx') {
    S.gfx = S.gfx === 'enkel' ? 'auto' : 'enkel';
    // Tilbake til «auto» prøver full oppløsning igjen.
    if (S.gfx === 'auto') {
      delete S.gfxCap;
      delete S.gfxLow;
    }
    save();
    applyQuality();
    renderCtrls();
    toast(
      S.gfx === 'enkel' ? 'Enkel grafikk' : 'Grafikk: auto',
      S.gfx === 'enkel'
        ? 'Lavere oppløsning og færre partikler. Kampen går jevnere på svake telefoner.'
        : 'Full oppløsning. Spillet senker den selv hvis kampen hakker.',
    );
  } else if (a === 'saveExport') {
    const ta = $('saveCode');
    ta.value = saveCode();
    ta.select();
    const ok = () => toast('Koden er kopiert', 'Lim den inn i et notat og ta vare på den.'),
      bad = () => toast('Koden er laget', 'Merk teksten i feltet og kopier den selv.');
    try {
      navigator.clipboard.writeText(ta.value).then(ok, bad);
    } catch (e) {
      bad();
    }
  } else if (a === 'saveImport') {
    const o = readCode($('saveCode').value);
    if (!o) {
      toast('Ugyldig kode', 'Lim inn hele koden. Den begynner med DF1.');
      delete t.dataset.sure;
      t.textContent = 'Hent fremgang fra kode';
    } else if (t.dataset.sure) {
      const snd = S.sound;
      setS(o);
      migrate();
      S.sound = snd;
      setHIST([]);
      setTR(null);
      toRest();
      save();
      renderAll();
      renderReport();
      setTab('kamp');
      $('saveCode').value = '';
      t.textContent = 'Hent fremgang fra kode';
      delete t.dataset.sure;
      toast('Fremgangen er hentet', 'Alt fra koden er lagt inn.');
    } else {
      t.dataset.sure = '1';
      t.textContent = TOUCH
        ? 'Sikker? Dette erstatter fremgangen her. Trykk igjen'
        : 'Sikker? Dette erstatter fremgangen her. Klikk igjen';
    }
  } else if (a === 'reset') {
    if (t.dataset.sure) {
      const snd = S.sound;
      setS(fresh());
      S.sound = snd;
      setHIST([]);
      setTR(null);
      toRest();
      save();
      renderAll();
      renderReport();
      setTab('kamp');
      t.textContent = 'Start kampanjen på nytt';
      delete t.dataset.sure;
    } else {
      t.dataset.sure = '1';
      t.textContent = TOUCH
        ? 'Sikker? Trykk igjen for å nullstille'
        : 'Sikker? Klikk igjen for å nullstille';
    }
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'cmp') {
    S.cmp = +e.target.value;
    save();
    renderEditor();
  }
});
let nameSnap = false;
document.addEventListener('focusin', (e) => {
  if (e.target.id === 'dname') nameSnap = false;
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'dname') {
    if (!nameSnap) {
      snap();
      nameSnap = true;
    }
    S.designs[S.sel].name = e.target.value.slice(0, 16) || 'Uten navn';
    save();
    renderLib();
    renderOrders();
    renderForce();
    renderBench();
  }
});
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && S.tab !== 'kamp') {
    e.preventDefault();
    undo();
    return;
  }
  if (S.tab !== 'kamp' || mode !== 'run' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ') {
    e.preventDefault();
    setPaused(!paused);
    renderCtrls();
    hud();
  } else if (e.key === '1' || e.key === '2' || e.key === '4') {
    setSpeed(+e.key);
    renderCtrls();
  } else if (e.key === 'f' || e.key === 'F') {
    if (!RI.replay) setPick(!pickMode);
  } else if (e.key === 't' || e.key === 'T') issue('regroup');
  else if (e.key === 'r' || e.key === 'R') sendRes();
  else if (e.key === 'a' || e.key === 'A') issue('charge');
  else if ('qQwWeEsS'.includes(e.key))
    setForm({ q: 'venstre', w: 'midt', e: 'hoyre', s: 'spre' }[e.key.toLowerCase()]);
  else if (e.key === 'Escape' && pickMode) setPick(false);
});
const fieldEl = $('field');
fieldEl.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    setHover(pickAt(e, pickMode));
    if (paused || mode !== 'run') {
      draw();
      renderTip();
    }
  }
});
fieldEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.endcard')) return;
  if (pickMode && B && mode === 'run') {
    const u = pickAt(e, true);
    if (u) issue('focus', u.id);
    else {
      const h = $('pickhint');
      h.textContent = TOUCH
        ? 'Ingen fiende der. Trykk nærmere et fiendtlig mål.'
        : 'Ingen fiende der. Klikk nærmere et fiendtlig mål.';
      setTimeout(() => {
        h.textContent = PICKTXT;
      }, 1600);
    }
    return;
  }
  setHover(pickAt(e));
  if (paused || mode !== 'run') {
    draw();
    renderTip();
  }
});
fieldEl.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') {
    setHover(null);
    renderTip();
    if (paused) draw();
  }
});
addEventListener('hashchange', () => {
  const h = location.hash.slice(1) || 'kamp';
  if (h !== S.tab) setTab(h, false);
});
/* Kampen pauses når appen eller fanen legges i bakgrunnen, for eksempel når
   telefonen ringer eller spilleren bytter app. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'run' && !paused) {
    setPaused(true);
    renderCtrls();
    hud();
  }
});
