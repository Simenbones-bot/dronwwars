/**
 * Fabrikken: bestilling av droner og bakkeforsvar innenfor budsjett, fabrikktid
 * og brikker, og kortet «Din styrke» i kampfanen.
 */

import { ALLDEF, DEF, SEADEF, totals } from './forsvar.js';
import { ICO, TI } from '../grafikk/ikoner.js';
import { defSVG, droneSVG } from '../grafikk/tegninger.js';
import { $, esc, fmt, TOUCH } from '../grensesnitt/hjelpere.js';
import { mode } from '../kamp/kamp.js';
import { dgen } from '../kampanje/dagens.js';
import { augs } from '../kampanje/fremstot.js';
import { DAILY, ENDLESS, op, opKey, partLvl, seaOp, upOn } from '../kampanje/kampanje.js';
import { ruleCheck } from '../kampanje/operasjoner.js';
import { HIST, S } from '../lagring/lagring.js';
import { complete, isSub, lockedIn, partName, stats } from '../verksted/deler.js';
import { role } from '../verksted/verksted.js';

export function fleet() {
  return {
    designs: S.designs
      .map((d, i) => ({
        name: d.name,
        m: {
          ...d.m,
        },
        order: d.order,
        count: d.count,
        src: i,
        reserve: !!d.reserve,
      }))
      .filter((d) => d.count > 0 && complete(d.m)),
    defs: defsNow(),
  };
}
/** Bakkeforsvaret i ordre. Ubåtvern, sjøminer og patruljebåter finnes bare på havkart. */
function defsNow() {
  const d = { ...S.defs };
  if (!seaOp()) for (const k in SEADEF) delete d[k];
  return d;
}
/** Forsvarstypene som kan bestilles i valgt operasjon. */
const defKeys = () => Object.keys(seaOp() ? ALLDEF : DEF);
/** Tekst om et design i ordre er en undervannsdrone utenfor havkart, ellers ''. */
function seaCheck(F) {
  if (seaOp()) return '';
  const d = F.designs.find((x) => isSub(x.m));
  return d
    ? `«${d.name}» er en undervannsdrone og kan bare brukes på havkart i kampanje 2. Sett antallet til null.`
    : '';
}
export function limits() {
  const o = op(),
    a = augs();
  let b = o.budget,
    h = o.hours,
    c = o.chips;
  if (upOn()) {
    if (S.up.funds) b = Math.round(b * 1.1);
    if (S.up.prod) h = Math.round(h * 1.15);
    if (S.up.chips) c += 1;
  }
  if (S.op === ENDLESS) {
    b += 150 * (a.funds || 0) + (S.run.loot || 0);
    h += 6 * (a.hours || 0);
    c += a.chips || 0;
  }
  if (S.ic && S.ic.key === opKey()) b -= 80;
  return {
    budget: b,
    hours: h,
    chips: c,
  };
}
/** Advarsel når ingen droner i ordre kan skade fiendens base, ellers ''. */
export function noHarm(F) {
  if (!F.designs.length) return '';
  return F.designs.some((d) => ['kami', 'mg', 'bomb', 'torp'].includes(d.m.weapon))
    ? ''
    : 'Ingen av dronene kan skade fiendens base. Ta med kamikaze, maskinkanon eller bombefly, ellers får du høyst én stjerne.';
}
/** Tekst om et design i ordre bruker deler som ikke er låst opp, ellers ''. */
function lockCheck(F) {
  const lv = partLvl();
  for (const d of F.designs) {
    const l = lockedIn(d.m, lv);
    if (l.length)
      return `«${d.name}» har deler som ikke er låst opp ennå (${l.map(([c, k]) => partName(c, k).toLowerCase()).join(', ')}). Bytt dem i verkstedet.`;
  }
  return '';
}
export function check() {
  const F = fleet(),
    t = totals(F),
    o = limits(),
    rv = S.op === DAILY ? ruleCheck(dgen().rule, F) : '',
    lk = lockCheck(F) || seaCheck(F);
  return {
    t,
    rv,
    lk,
    over: {
      c: t.credits > o.budget,
      h: t.hours > o.hours,
      ch: t.chips > o.chips,
    },
    ok:
      t.credits <= o.budget &&
      t.hours <= o.hours &&
      t.chips <= o.chips &&
      t.drones > 0 &&
      !rv &&
      !lk,
  };
}
/** Neste steg for en ny spiller når ingen droner er bestilt: { tab, label } eller null. */
export function nextStep(c) {
  if (c.ok || c.t.drones || c.lk || c.rv) return null;
  return S.designs.some((d) => complete(d.m))
    ? { tab: 'fabrikk', label: 'Bestill droner' }
    : { tab: 'verksted', label: 'Bygg en drone' };
}
export function maxFit(st, left) {
  let n = Math.floor(left.c / st.cost);
  n = Math.min(n, Math.floor(left.h / st.time + 1e-6));
  if (st.chips) n = Math.min(n, Math.floor(left.ch / st.chips));
  return Math.max(0, n);
}

export function renderForce() {
  const F = fleet(),
    c = check();
  let h = `<h3 style="font-size:22px;margin-bottom:8px">Din styrke</h3>`;
  if (!F.designs.length)
    h += `<p class="muted" style="margin:0 0 10px">Ingen droner i ordre ennå.</p>`;
  else
    h += `<div class="force">${F.designs.map((d) => `<span title="${esc(d.name)}${d.reserve ? ' (reserve)' : ''}">${droneSVG(d.m, 'var(--blue)')}× ${d.count}${d.reserve ? '<small class="muted" style="font-weight:600">R</small>' : ''}</span>`).join('')}${defKeys()
      .filter((k) => S.defs[k])
      .map((k) => `<span title="${ALLDEF[k].n}">${defSVG(k)}× ${S.defs[k]}</span>`)
      .join(
        '',
      )}${S.op === ENDLESS && augs().pd ? `<span title="Gratis punktforsvar fra forsterkning">${defSVG('point')}+${augs().pd}</span>` : ''}</div>${F.designs.some((d) => d.reserve) ? '<p class="muted" style="margin:-4px 0 8px;font-size:13px">R betyr reserve.</p>' : ''}`;
  h += `<p class="muted" style="margin:0 0 10px">${c.t.drones} droner · ${fmt(c.t.credits)} kr brukt</p><div class="duo"><button class="ghost sm" data-act="tab" data-v="verksted">Designverksted</button><button class="ghost sm" data-act="tab" data-v="fabrikk">Fabrikk</button></div>`;
  $('forcecard').innerHTML = h;
}

/* Hvilken rad i fabrikken som viser detaljer: 'd3' for design 3, 'f:point' for
   et forsvar, eller null. Bare én rad er åpen om gangen. */
let aapen = null;
/** Åpner eller lukker detaljene for en rad i fabrikken. */
export function toggleInfo(k) {
  aapen = aapen === k ? null : k;
}
/* Små ikoner for pris, tid og brikker. */
const KLOKKE = `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="14" cy="14" r="10"/><path d="M14 8v6l4 3"/></svg>`;
/* Skiftenøkkelen fra verkstedfanen. */
const NOKKEL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TI.verksted}</svg>`;
/** Pris, tid og brikker som små merkelapper med ikon. */
function kost(kr, t, ch) {
  return `<span class="fb-kost"><span>${ICO.coin}${fmt(kr)} kr</span><span>${KLOKKE}${String(t).replace('.', ',')} t</span>${ch ? `<span class="fb-ch">${ICO.chip}${ch}</span>` : ''}</span>`;
}
/** Antallsvelger med − og +. */
function stepper(act, attr, n, navn) {
  return `<div class="step"><button data-act="${act}" ${attr} data-v="-1" aria-label="Færre ${navn}">−</button><output>${n}</output><button data-act="${act}" ${attr} data-v="1" aria-label="Flere ${navn}">+</button></div>`;
}
/** Navnet på en rad som knapp: et trykk viser eller skjuler detaljene. */
function navnKnapp(k, navn, ekstra) {
  return `<button class="fb-nm" data-act="fbinfo" data-k="${k}" aria-expanded="${aapen === k}"><b>${navn}</b>${ekstra || ''}<i class="fb-pil" aria-hidden="true"></i></button>`;
}

export function renderOrders() {
  const ferdige = S.designs.map((d, i) => [d, i]).filter(([d]) => complete(d.m)),
    uferdige = S.designs.length - ferdige.length;
  let h = `<div class="fb-topp"><h2>Droner</h2><div class="fb-verk"><button class="ghost sm fb-ikon" data-act="undo" ${HIST.length ? '' : 'disabled'} aria-label="Angre" title="Angre">↶</button><button class="ghost sm" data-act="clear" title="Sett alle antall til null">Nullstill</button></div></div>`;
  if (!ferdige.length)
    h += `<div class="fb-tom">${NOKKEL}<p>Du har ingen ferdige droner ennå.</p><button class="go" data-act="tab" data-v="verksted">Bygg en drone</button></div>`;
  h += ferdige
    .map(([d, i]) => {
      const st = stats(d.m),
        k = 'd' + i,
        ap = aapen === k;
      let r = `<div class="fb-rad${d.count ? ' valgt' : ''}${ap ? ' aapen' : ''}">${droneSVG(d.m, 'var(--blue)')}<div class="fb-midt">${navnKnapp(k, esc(d.name), d.reserve ? ' <span class="fb-r">Reserve</span>' : '')}${kost(st.cost, st.time, st.chips)}</div>${stepper('qty', `data-i="${i}"`, d.count, esc(d.name))}`;
      if (ap)
        r += `<div class="fb-mer"><p>${role(d.m)}${d.count ? ` · ${d.count} stk koster ${fmt(st.cost * d.count)} kr` : ''}</p><div class="fb-valg"><button class="ghost sm" data-act="max" data-i="${i}">Fyll opp</button><button class="ghost sm rsv" data-act="rsv" data-i="${i}" aria-pressed="${!!d.reserve}">Reserve</button></div><p class="fb-hjelp"><b>Fyll opp</b> bestiller så mange som ressursene rekker. <b>Reserve</b> venter ved basen til du sender den ${TOUCH ? 'med «Send reserven»' : 'med tast R'}, eller etter 45 sekunder.</p></div>`;
      return r + '</div>';
    })
    .join('');
  if (uferdige)
    h += `<button class="fb-uferdig" data-act="tab" data-v="verksted">${NOKKEL}<span>${uferdige} ${uferdige === 1 ? 'uferdig design' : 'uferdige design'}</span><b>Til verkstedet</b></button>`;
  else if (ferdige.length)
    h += `<button class="fb-uferdig" data-act="tab" data-v="verksted">${NOKKEL}<span>Nytt eller endret design</span><b>Til verkstedet</b></button>`;
  $('orders').innerHTML = h;
}
/** Ressursene øverst i fabrikken: budsjett, fabrikktid og brikker som tre målere. */
function renderRes(c, o) {
  const fx =
    upOn() && (S.up.funds || S.up.prod || S.up.chips) ? ' Inkluderer forskningen din.' : '';
  const mt = (ik, navn, v, max, unit, over) =>
    `<div class="fb-mal${over ? ' over' : ''}" title="${navn}: ${fmt(v)} av ${fmt(max)} ${unit}.${fx}">${ik}<b>${fmt(v)}<small>/${fmt(max)}${unit ? ' ' + unit : ''}</small></b><span class="tr"><i style="width:${Math.min(100, max ? (v / max) * 100 : 0)}%"></i></span><span class="fb-mnavn">${navn}</span></div>`;
  let h = `<div class="fb-maler">${mt(ICO.coin, 'Budsjett', c.t.credits, o.budget, 'kr', c.over.c)}${mt(KLOKKE, 'Fabrikktid', c.t.hours, o.hours, 't', c.over.h)}${mt(ICO.chip, 'Brikker', c.t.chips, o.chips, '', c.over.ch)}</div>`;
  const tips = c.over.ch
    ? 'For få brikker. Radar, autonomi, jammere og noen forsvar bruker dem.'
    : c.over.h
      ? 'Fabrikken rekker ikke alt. Enklere design bygges raskere.'
      : c.over.c
        ? 'Over budsjett.'
        : S.ic && S.ic.key === opKey()
          ? '80 kr er brukt på etterretning.'
          : '';
  if (tips)
    h += `<p class="fb-tips${c.over.c || c.over.h || c.over.ch ? ' over' : ''}">${tips}</p>`;
  $('fabres').innerHTML = h;
}
export function renderFabSide() {
  const c = check(),
    o = limits();
  renderRes(c, o);
  let h = '';
  if (c.lk) h += `<p class="warn">${esc(c.lk)}</p>`;
  const nh = noHarm(fleet());
  if (nh) h += `<p class="warn">${esc(nh)}</p>`;
  if (S.op === DAILY) {
    const x = dgen();
    h += `<div class="rulebox"><b>Dagens regel: ${esc(x.rn)}</b><span>${c.rv ? esc(c.rv) : esc(x.rd)}</span></div>`;
  }
  h += `<h2>Bakkeforsvar</h2>`;
  h += defKeys()
    .map((k) => {
      const D = ALLDEF[k],
        n = S.defs[k] || 0,
        ap = aapen === 'f:' + k;
      return `<div class="fb-rad${n ? ' valgt' : ''}${ap ? ' aapen' : ''}">${defSVG(k)}<div class="fb-midt">${navnKnapp('f:' + k, D.n)}${kost(D.c, D.t, D.ch ? 1 : 0)}</div>${stepper('def', `data-k="${k}"`, n, D.n)}${ap ? `<div class="fb-mer"><p>${esc(D.d)} Står ved egen base.</p></div>` : ''}</div>`;
    })
    .join('');
  h += `<div style="margin-top:16px"><button class="go" data-act="start" ${c.ok && mode !== 'run' && mode !== 'ending' ? '' : 'disabled'}>Start kamp</button></div>`;
  $('fabside').innerHTML = h;
}
