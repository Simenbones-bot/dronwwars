/**
 * Kampen i grensesnittet: starter kampen, kjører løkken med requestAnimationFrame,
 * ordrer og reserve, HUD, effekter og hva som skjer når kampen er over.
 */

import { record } from '../verksted/versjoner.js';
import { check, fleet, limits, renderFabSide, renderOrders } from '../fabrikk/fabrikk.js';
import { ALLDEF } from '../fabrikk/forsvar.js';
import { award, checkAch } from '../forskning/utmerkelser.js';
import { newDecals, toScr, tseed } from '../grafikk/kart.js';
import { frameQ, resetQ } from '../grafikk/kvalitet.js';
import { onFx, P, setP, setShake, shake, stepParts } from '../grafikk/partikler.js';
import { draw } from '../grafikk/slagmark.js';
import { newRep, renderAll, renderNav, setNewRep, setTab, syncBody } from '../grensesnitt/faner.js';
import { $, buzz, clone, esc, mmss, MQ, RM, TOUCH } from '../grensesnitt/hjelpere.js';
import { audioInit, sfx } from '../grensesnitt/lyd.js';
import { toast } from '../grensesnitt/varsler.js';
import { newParts, partName } from '../verksted/deler.js';
import { hover, nameOf, renderTip, setHover } from '../grensesnitt/verktoytips.js';
import { renderCmds, renderCtrls, renderEnd } from './kontroller.js';
import { FEED, onEv, renderFeed, setFEED } from './logg.js';
import { renderReport } from './rapport.js';
import { battle, command, FORMS, formOf, planOf, step, VAKT_T } from './simulering.js';
import { WX } from './vaer.js';
import { dkey, dkeyOf, dstate } from '../kampanje/dagens.js';
import { augs, pickAug } from '../kampanje/fremstot.js';
import {
  bopt,
  chal,
  cmdMax,
  commander,
  DAILY,
  ENDLESS,
  enemy,
  FORMNAVN,
  FREE,
  campNo,
  campOps,
  isC2,
  isCamp,
  op,
  opKey,
  PLANNAVN,
  renderOp,
} from '../kampanje/kampanje.js';
import { OPS } from '../kampanje/operasjoner.js';
import { tut } from '../kampanje/skole.js';
import { S, save } from '../lagring/lagring.js';
import { renderBench } from '../verksted/testbane.js';

export let B = null;
export let mode = 'rest';
export let paused = false;
export function setPaused(v) {
  return (paused = v);
}
export let speed = 2;
export function setSpeed(v) {
  return (speed = v);
}
let acc = 0;
let lastTs = 0;
export let replay = null;
export let RI = {};
let endT = 0;
export let cmdLeft = 0;
export let cmdNext = 0;
export let pickMode = false;
export let cmdKey = '';
export function setCmdKey(v) {
  return (cmdKey = v);
}
let titleTO = 0;
export let vt = 0;
function simStep(q) {
  step(B, 0.05);
  for (const f of B.fx)
    if (!f.seen) {
      f.seen = 1;
      if (!q) onFx(f);
    }
  if (q) {
    B.evi = B.ev.length;
    return;
  }
  const st = B.evi,
    grp = {};
  while (B.evi < B.ev.length) onEv(B.ev[B.evi++]);
  for (let i = st; i < B.ev.length; i++) {
    const e = B.ev[i];
    if (e.k === 'kill' && e.vk === 'drone') {
      const k = e.s + '|' + e.a;
      grp[k] = (grp[k] || 0) + 1;
    }
  }
  for (let i = st; i < B.ev.length; i++) {
    const e = B.ev[i];
    if (e.k === 'kill' && e.s === 0 && e.vk === 'drone') KT.push(B.t);
    if (e.k === 'kill' && e.s === 0 && e.vk === 'def' && B.t > popT) {
      pop('Forsvarsverk ødelagt');
      popT = B.t + 1.5;
    }
  }
  momCheck();
  KT = KT.filter((t) => t > B.t - 1.5);
  if (KT.length >= 4 && B.t > multiCd) {
    pop('Multidrap ×' + KT.length, 'big');
    if (!RM) slow = 0.9;
    multiCd = B.t + 4;
    popT = B.t + 1.5;
    KT = [];
  }
  for (const k in grp)
    if (grp[k] >= 3) {
      const j = k.indexOf('|'),
        sd = +k.slice(0, j);
      FEED.unshift({
        h: `<span class="${sd ? 'r' : 'b'}">${esc(k.slice(j + 1))}</span> tok <b>${grp[k]} droner</b> i ett smell`,
        born: performance.now(),
      });
      setFEED(FEED.slice(0, 5));
      renderFeed();
    }
}
export function launchBattle(F, E, seed, info, opt) {
  if (S.tab !== 'kamp') setTab('kamp');
  opt = opt || bopt();
  RI = info || {};
  RI.tseed = RI.tseed || tseed();
  RI.kinds = {};
  RI.cmax = RI.cmax || cmdMax();
  if (opt.ai && !RI.cmdr) {
    const cm = commander();
    RI.cmdr = cm.n;
    RI.q = cm.q;
    RI.rank = cm.r;
  }
  B = battle(F, E, seed, opt);
  resetQ();
  momReset();
  RI.hadRes = B.rq[0].length > 0;
  RI.resManual = false;
  B.tseed = RI.tseed;
  B.evi = 0;
  setP([]);
  setFEED([]);
  renderFeed();
  setShake(0);
  vt = 0;
  setHover(null);
  newDecals();
  KT = [];
  multiCd = 0;
  slow = 0;
  popT = 0;
  $('pop').className = 'pop';
  $('coach').hidden = true;
  $('coach').textContent = '';
  if (planOf(B, 1))
    FEED.unshift({
      h: `<span class="r">${esc(RI.cmdr || 'Fienden')}</span> har valgt planen <b>${esc(PLANNAVN[planOf(B, 1)][0])}</b>`,
      born: performance.now(),
    });
  renderFeed();
  // Høydepunkt: spol stille fram til like før det store øyeblikket.
  if (RI.fra > 0) {
    while (B.t < RI.fra && !B.over) simStep(true);
    momReset();
  }
  lastBase = B.base[0].hp / B.base[0].maxhp;
  cmdLeft = RI.replay ? 0 : RI.cmax;
  cmdNext = 0;
  setPick(false);
  const moms = RI.replay && replay ? replay.moms : null;
  replay = {
    moms,
    F: clone(F),
    E: clone(E),
    seed,
    opt: clone({
      ...opt,
      cmds: [],
    }),
    cmds: [],
    info: {
      ...RI,
      kinds: null,
      replay: true,
      fra: 0,
      label: RI.practice ? RI.label : 'Reprise av forrige kamp',
    },
  };
  mode = 'run';
  paused = false;
  acc = 0;
  lastTs = 0;
  audioInit();
  syncBody();
  if (MQ.matches) window.scrollTo(0, 0);
  renderEnd();
  titleCard();
  renderCtrls();
  renderNav();
  renderOp();
  renderOrders();
  renderFabSide();
  renderBench();
  $('field').scrollIntoView({
    behavior: 'smooth',
    block: 'nearest',
  });
  requestAnimationFrame(loop);
}
function titleCard() {
  const o = op(),
    sub = RI.practice
      ? 'Øvelse'
      : RI.replay
        ? RI.fra > 0
          ? 'Høydepunkt'
          : 'Reprise'
        : RI.mode === 'endless'
          ? 'Fremstøt'
          : RI.mode === 'daily'
            ? 'Dagens oppdrag'
            : S.op === FREE
              ? 'Fri kamp'
              : (isC2(S.op) ? 'Kampanje 2 · operasjon ' : 'Operasjon ') + (campNo(S.op) + 1);
  const big = RI.practice ? 'Testbane' : RI.mode === 'endless' ? 'Runde ' + RI.round : o.n;
  $('titleslot').innerHTML =
    `<div class="titlecard"><small>${esc(sub)} · ${esc(WX[B.wx].n)}</small><b>${esc(big)}</b></div>`;
  clearTimeout(titleTO);
  titleTO = setTimeout(() => {
    $('titleslot').innerHTML = '';
  }, 2300);
}
export function startBattle() {
  const c = check();
  if (
    !c.ok ||
    mode === 'run' ||
    mode === 'ending' ||
    (S.op === ENDLESS && (S.run.over || S.run.offer))
  )
    return;
  const F = fleet(),
    E = clone(enemy().fleet),
    // En utfordring har fast seed, så alle som tar den, får samme kamp.
    seed = S.op === FREE && chal() ? chal().s : (Date.now() % 100000) + 1;
  S.last = clone(F);
  S.lastPlan = S.plan || 'attack';
  if (S.op === ENDLESS && augs().pd) F.defs.point = (F.defs.point || 0) + augs().pd;
  tut('battle');
  launchBattle(F, E, seed, {
    spent: c.t.credits,
    limit: limits().budget,
    key: opKey(),
    round: S.run.round,
    dkey: dkey(),
    mode: S.op === ENDLESS ? 'endless' : S.op === FREE ? 'free' : S.op === DAILY ? 'daily' : 'camp',
    chal: S.op === FREE ? chal() : null,
  });
}
/** EK-puls fra EK-mastene: jammer radiodronene der de står tettest. */
export function sendPulse() {
  if (!B || mode !== 'run' || RI.replay) return;
  if (command(B, 0, 'pulse')) {
    RI.kinds.pulse = 1;
    sfx('cmd', 200, 1);
    cmdKey = '';
    renderCmds();
    if (paused) {
      draw();
      hud();
    }
  } else
    toast('Ingen EK-puls nå', 'Fienden har ingen radiostyrte droner i lufta, eller pulsen lader.');
}
export function sendRes() {
  if (!B || mode !== 'run' || RI.replay || !B.rq[0].length) return;
  if (command(B, 0, 'reserve')) {
    S.tut.res = 1;
    RI.resManual = B.t < B.autoRes;
    RI.kinds.reserve = 1;
    sfx('cmd', 300, 1);
    cmdKey = '';
    renderCmds();
    if (paused) {
      draw();
      hud();
    }
  }
}
export function setPick(on) {
  pickMode = on;
  if (on) unzoom();
  $('pickhint').hidden = !on;
  $('field').classList.toggle('picking', on);
  cmdKey = '';
  renderCmds();
}
export function issue(k, id) {
  if (!B || mode !== 'run' || RI.replay || cmdLeft <= 0 || B.t < cmdNext) return false;
  if (!command(B, 0, k, id)) return false;
  tut('cmd');
  cmdLeft--;
  cmdNext = B.t + 4;
  RI.kinds[k] = 1;
  sfx('cmd', 300, 1);
  if (k === 'focus') setPick(false);
  else {
    cmdKey = '';
    renderCmds();
  }
  if (paused) {
    draw();
    hud();
  }
  return true;
}
/** Bytter formasjon. Koster ingen ordre og kan gjøres så ofte du vil. */
export function setForm(f) {
  if (!B || mode !== 'run' || RI.replay || !formOf(B, 0)) return false;
  if (!command(B, 0, 'form', FORMS.indexOf(f) + 1)) return false;
  RI.kinds.form = 1;
  sfx('cmd', 300, 1);
  cmdKey = '';
  renderCmds();
  if (paused) {
    draw();
    hud();
  }
  return true;
}
export let COACH = '';
let feedTick = 0;
let KT = [];
let multiCd = 0;
let slow = 0;
let lastBase = 1;
/* Kampøyeblikk: kameraet zoomer kort inn på store treff på basene og på den
   siste fiendtlige dronen, med sakte film og vibrasjon. Øyeblikkene lagres i
   RI.moms, så «Se høydepunktet» kan spille kampen fra like før det største. */
let momCd = 0,
  zoomTO = 0,
  baseHp = [1, 1],
  foeLive = [];
function momReset() {
  momCd = 0;
  baseHp = B.base.map((b) => b.hp / b.maxhp);
  foeLive = B.u.filter((u) => u.alive && u.kind === 'drone' && u.side === 1);
  unzoom();
}
function momCheck() {
  for (let s = 0; s < 2; s++) {
    const b = B.base[s],
      f = Math.max(0, b.hp) / b.maxhp,
      fall = baseHp[s] - f;
    baseHp[s] = f;
    if (fall >= 0.08 && b.hp > 0)
      moment(b.x, b.y, s ? 'Fullt treff på basen' : 'Basen din er truffet', (s ? 2 : 1) + fall * 4);
  }
  const live = foeLive.filter((u) => u.alive);
  if (foeLive.length && !live.length && !B.q[1].length && !B.rq[1].length) {
    const u = foeLive[0];
    moment(u.x, u.y, 'Siste fiendtlige drone nede', 3);
  }
  // Nye droner fra fiendens fabrikk kommer med i lista.
  foeLive = B.u.filter((u) => u.alive && u.kind === 'drone' && u.side === 1);
}
function moment(x, y, txt, v) {
  if (!RI.moms) RI.moms = [];
  RI.moms.push({ t: Math.round(B.t * 10) / 10, txt, v: Math.round(v * 10) / 10 });
  if (B.t < momCd) return;
  momCd = B.t + 10;
  if (B.t > popT) {
    pop(txt, 'big');
    popT = B.t + 1.5;
  }
  buzz([30, 40, 70], S.sound);
  zoom(x, y, 1300);
}
function zoom(x, y, hold) {
  if (RM || pickMode || speed > 2 || paused) return;
  const cv = $('cv'),
    [px, py] = toScr(x, y);
  cv.style.transformOrigin = `${px.toFixed(0)}px ${py.toFixed(0)}px`;
  cv.classList.add('zoom');
  slow = Math.max(slow, 1.1);
  clearTimeout(zoomTO);
  zoomTO = setTimeout(unzoom, hold);
}
function unzoom() {
  clearTimeout(zoomTO);
  const cv = $('cv');
  if (cv) cv.classList.remove('zoom');
}
/** Tidspunktet «Se høydepunktet» starter fra: like før det største øyeblikket. */
export function hiliteFra(moms) {
  if (!moms || !moms.length) return -1;
  let best = moms[0];
  for (const m of moms) if (m.v >= best.v) best = m;
  return best.t > 8 ? Math.max(0, Math.floor(best.t - 6)) : -1;
}
let hurtTO = 0;
let popT = 0;
export const PICKTXT = TOUCH
  ? 'Trykk på et fiendtlig mål.'
  : 'Klikk på et fiendtlig mål. Esc avbryter.';
function pop(txt, cls) {
  const el = $('pop');
  el.textContent = txt;
  el.className = 'pop';
  void el.offsetWidth;
  el.className = 'pop on' + (cls ? ' ' + cls : '');
}
function hurtFlash() {
  const f = $('field');
  f.classList.add('hurt');
  buzz(40, S.sound);
  clearTimeout(hurtTO);
  hurtTO = setTimeout(() => f.classList.remove('hurt'), 60);
}
function confetti(n) {
  if (RM) return;
  const f = $('field'),
    cols = ['var(--blue)', 'var(--warm)', 'var(--star)', 'var(--good)'],
    fh = f.clientHeight + 30 + 'px';
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'conf';
    e.style.left = Math.random() * 100 + '%';
    e.style.background = cols[i % 4];
    e.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's';
    e.style.setProperty('--dx', ((Math.random() - 0.5) * 140).toFixed(0) + 'px');
    e.style.setProperty('--r', (Math.random() * 900 - 450).toFixed(0) + 'deg');
    e.style.setProperty('--fh', fh);
    f.appendChild(e);
    setTimeout(() => e.remove(), 3400);
  }
}
function coachTick() {
  const el = $('coach');
  let t = '';
  if (mode === 'run' && B && !RI.replay && !RI.practice && !pickMode) {
    if (!S.tut.cmd && cmdLeft > 0 && B.t > 4 && B.t < 18)
      t = TOUCH
        ? 'Tips: trykk på mål-knappen og så på en fiende. Dronene dine samler ilden der.'
        : 'Tips: trykk F og klikk på en fiende. Dronene dine samler ilden der.';
    else if (!S.tut.res && B.rq[0].length && B.t > 10 && B.t < 26)
      t = TOUCH
        ? 'Reserven venter ved basen. Send den når fienden har brukt kreftene sine.'
        : 'Reserven venter ved basen. Trykk R når fienden har brukt kreftene sine.';
  }
  if (el.textContent !== t) {
    el.textContent = t;
    el.hidden = !t;
  }
  if (COACH !== t) {
    COACH = t;
    renderCmds();
  }
}
function loop(ts) {
  if (mode !== 'run' && mode !== 'ending') return;
  const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0;
  lastTs = ts;
  if (mode === 'run' && !paused) {
    frameQ(dt);
    const sp = speed * (slow > 0 ? 0.3 : 1);
    if (slow > 0) slow = Math.max(0, slow - dt);
    acc += dt * sp;
    while (acc >= 0.05 && !B.over) {
      simStep();
      acc -= 0.05;
    }
    vt += dt * sp;
    stepParts(dt * sp);
  }
  if (mode === 'ending') {
    endT += dt;
    vt += dt * 0.8;
    stepParts(dt * 0.8);
  }
  draw();
  hud();
  renderTip();
  if ((feedTick += dt) > 0.5) {
    feedTick = 0;
    renderFeed();
    renderCmds();
    coachTick();
  }
  if (mode === 'run' && B.over) {
    mode = 'ending';
    endT = 0;
    if (B.res.how === 'base' && B.res.winner >= 0) {
      const bb = B.base[1 - B.res.winner];
      if (!RI.moms) RI.moms = [];
      RI.moms.push({ t: Math.round(B.t * 10) / 10, txt: 'Basen faller', v: 5 });
      zoom(bb.x, bb.y, 2300);
      buzz([40, 50, 90], S.sound);
    } else if (B.res.how === 'tom') {
      // Seier eller tap fordi én side gikk tom for droner.
      pop(B.res.winner === 0 ? 'Fienden er tom for droner' : 'Du er tom for droner', 'big');
      popT = B.t + 1.5;
    }
    renderCtrls();
  }
  if (mode === 'ending' && endT > (B.res.how === 'base' || B.res.how === 'tom' ? 2.2 : 1)) {
    done();
    return;
  }
  requestAnimationFrame(loop);
}
export function hud() {
  if (!B) {
    $('orderbar').innerHTML = '';
    $('mom').firstChild.style.width = '50%';
    $('hpMe').textContent = '100 %';
    $('hpFoe').textContent = '100 %';
    $('barMe').style.width = '100%';
    $('barFoe').style.width = '100%';
    $('cntMe').textContent = fleet().designs.reduce((a, d) => a + d.count, 0) + ' klare';
    $('cntFoe').textContent = '?';
    $('clock').innerHTML = '0:00';
    return;
  }
  const f = B.base.map((b) => Math.max(0, b.hp) / b.maxhp);
  if (mode === 'run' && f[0] < lastBase - 0.012) hurtFlash();
  lastBase = f[0];
  $('hpMe').textContent = Math.round(f[0] * 100) + ' %';
  $('hpFoe').textContent = Math.round(f[1] * 100) + ' %';
  $('barMe').style.width = f[0] * 100 + '%';
  $('barFoe').style.width = f[1] * 100 + '%';
  const n = [0, 0];
  B.u.forEach((u) => {
    if (u.alive && u.kind === 'drone') n[u.side]++;
  });
  $('cntMe').textContent = n[0] + (B.q[0].length ? ' + ' + B.q[0].length : '');
  $('cntFoe').textContent = n[1] + (B.q[1].length ? ' + ' + B.q[1].length : '');
  $('clock').innerHTML =
    mmss(B.t) +
    (paused && mode === 'run'
      ? '<small>pause</small>'
      : RI.practice
        ? '<small>øvelse</small>'
        : '');
  const C0 = B.cmd[0],
    C1 = B.cmd[1],
    a = [];
  if (planOf(B, 0))
    a.push([
      PLANNAVN[planOf(B, 0)][0] +
        (planOf(B, 0) === 'guard' && B.t >= VAKT_T ? ': motangrep' : '') +
        ' · ' +
        FORMNAVN[formOf(B, 0)].toLowerCase(),
      '',
    ]);
  if (planOf(B, 1)) a.push(['Fienden: ' + PLANNAVN[planOf(B, 1)][0].toLowerCase(), 'r']);
  if (C0.fo && C0.fu > B.t) {
    const tg = B.byId[C0.fo];
    if (tg && tg.alive)
      a.push([
        'Prioriterer ' + nameOf(tg).toLowerCase() + ' · ' + Math.ceil(C0.fu - B.t) + ' s',
        '',
      ]);
  }
  if (C0.reg > B.t) a.push(['Trekker tilbake · ' + Math.ceil(C0.reg - B.t) + ' s', '']);
  if (C0.chg > B.t) a.push(['Fullt angrep · ' + Math.ceil(C0.chg - B.t) + ' s', '']);
  if (B.rq[0].length)
    a.push(['Reserve venter · ' + Math.max(0, Math.ceil(B.autoRes - B.t)) + ' s', '']);
  if (C1.chg > B.t) a.push(['Fienden angriper', 'r']);
  if (C1.reg > B.t) a.push(['Fienden trekker seg tilbake', 'r']);
  if (C1.fo && C1.fu > B.t) {
    const tg = B.byId[C1.fo];
    if (tg && tg.alive) a.push(['Fienden jakter ' + nameOf(tg).toLowerCase(), 'r']);
  }
  $('orderbar').innerHTML =
    mode === 'run' ? a.map((x) => `<span class="${x[1]}">${esc(x[0])}</span>`).join('') : '';
  const v = [0, 0];
  for (const u of B.u) {
    if (!u.alive) continue;
    if (u.kind === 'drone') v[u.side] += u.st.cost;
    else if (u.kind === 'def') v[u.side] += ALLDEF[u.type].c;
  }
  for (let k = 0; k < 2; k++)
    for (const di of B.q[k].concat(B.rq[k])) v[k] += B.st[k].designs[di].cost;
  $('mom').firstChild.style.width = (v[0] + v[1] ? (v[0] / (v[0] + v[1])) * 100 : 50) + '%';
}
export function starsFor(r) {
  if (r.winner !== 0) return 0;
  const ml = r.lostValue[0],
    fl = r.lostValue[1];
  // En seier der fiendens base står urørt (for eksempel bare på tap) gir høyst
  // én stjerne. Ellers kan man vinne uten å angripe, bare med avskjærere.
  if (r.base[1] >= 1) return 1;
  let n = 1;
  if (r.base[0] >= 0.5) n = 2;
  if (r.base[0] >= 0.5 && fl >= 1.5 * ml) n = 3;
  return n;
}
function done() {
  mode = 'done';
  setPick(false);
  const r = B.res,
    live = !RI.replay && !RI.practice,
    win = r.winner === 0;
  unzoom();
  if (replay) replay.cmds = clone(B.cl.filter((c) => c.side === 0));
  if (replay && !RI.replay && !RI.practice) replay.moms = RI.moms || [];
  if (live) {
    B.fleets[0].designs.forEach((fd, i) => {
      const d = S.designs[fd.src];
      if (d && d.name === fd.name) {
        const st = B.st[0].designs[i];
        d.rec = d.rec || {
          b: 0,
          k: 0,
          l: 0,
        };
        d.rec.b++;
        d.rec.k += st.kills;
        d.rec.l += st.lost;
        // Versjonen (Mk) designet kjempet som, til verkstedet og etterrapporten.
        fd.mk = record(d, st, win).mk;
      }
    });
    if (RI.mode === 'camp' && isCamp(S.op)) {
      S.revealed[S.op] = true;
      S.prev = S.last;
      if (win) {
        S.won[S.op] = true;
        const st = starsFor(r),
          had = S.stars[S.op] || 0;
        S.stars[S.op] = Math.max(had, st);
        if (st > had) toast(st + ' av 3 stjerner', `Du fikk ${st - had} nye forskningspoeng.`);
        const lv0 = S.unlocked,
          j = campNo(S.op),
          last = j === campOps(S.op).length - 1;
        if (isC2(S.op)) {
          if (S.unlocked2 <= j + 1) S.unlocked2 = Math.min(campOps(S.op).length, j + 2);
          if (last) award('camp2');
        } else {
          if (S.unlocked <= S.op + 1) S.unlocked = Math.min(OPS.length, S.op + 2);
          if (last) {
            award('camp');
            if (!S.unlocked2) {
              S.unlocked2 = 1;
              toast('Kampanje 2 er åpen', '«Motoffensiven» venter i operasjonslisten.');
            }
          }
        }
        const np = S.allParts ? [] : newParts(lv0, S.unlocked);
        if (np.length)
          toast('Nye deler i verkstedet', np.map(([c, k]) => partName(c, k)).join(', ') + '.');
        if (st === 3) award('star3');
      }
    }
    if (RI.mode === 'endless' && S.op === ENDLESS) {
      if (win) {
        S.run.prev = S.last;
        if (S.run.aug && S.run.aug.loot) S.run.loot = (S.run.loot || 0) + 60;
        S.run.round++;
        S.run.offer = pickAug();
        S.run.enemy = null;
        S.wg = 3;
        S.wgRes = null;
        S.run.best = Math.max(S.run.best, S.run.round - 1);
        if (S.run.round >= 5) award('run5');
        if (S.run.round >= 10) award('run10');
      } else {
        S.run.over = true;
        S.run.best = Math.max(S.run.best, S.run.round - 1);
      }
    }
    if (RI.mode === 'free' && S.op === FREE && RI.chal && chal() === RI.chal) {
      const u = chal();
      u.tries = (u.tries || 0) + 1;
      if (win) u.best = Math.max(u.best || 0, starsFor(r));
    }
    if (RI.mode === 'daily' && S.op === DAILY && RI.dkey === dkey()) {
      const ds = dstate();
      ds.tries++;
      if (win) {
        ds.best = Math.max(ds.best || 0, starsFor(r));
        if (!ds.won) {
          ds.won = true;
          const y = new Date();
          y.setDate(y.getDate() - 1);
          S.daily.streak = S.daily.lastWin === dkeyOf(y) ? (S.daily.streak || 0) + 1 : 1;
          S.daily.lastWin = ds.key;
          award('daily');
          if (S.daily.streak >= 3) award('streak3');
        }
      }
    }
    if (S.ic && S.ic.key === RI.key) S.ic = null;
    checkAch(win);
  }
  if (!RI.practice && !RI.replay) {
    if (win) {
      sfx('fan', 500, 1);
      confetti(starsFor(r) === 3 ? 80 : 45);
      buzz([60, 80, 60], S.sound);
    } else if (r.winner === 1) sfx('lose', 500, 1);
  }
  $('coach').hidden = true;
  setNewRep(true);
  setHover(null);
  save();
  renderReport();
  renderAll();
  renderTip();
  if (MQ.matches && !RI.practice)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const f = $('field');
        if (f && S.tab === 'kamp')
          f.scrollIntoView({
            block: 'center',
            behavior: RM ? 'auto' : 'smooth',
          });
      }),
    );
}
export function skip() {
  if (!B) return;
  let n = 0;
  while (!B.over && n < 20000) {
    simStep(true);
    n++;
  }
  setP([]);
  setFEED([]);
  renderFeed();
  draw();
  hud();
  done();
}
export function toRest() {
  setPick(false);
  unzoom();
  B = null;
  mode = 'rest';
  slow = 0;
  syncBody();
  $('coach').hidden = true;
  setP([]);
  setFEED([]);
  renderFeed();
  setHover(null);
  newDecals();
  RI = {};
  hud();
  renderEnd();
  renderTip();
}
