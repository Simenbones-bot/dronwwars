/**
 * Designverkstedet: biblioteket med design, editoren der deler monteres,
 * statistikk, råd og ordrevalg.
 */

import { synOf } from '../forskning/kombinasjoner.js';
import {
  addSpots,
  droneSVG,
  nextAddPos,
  partIcon,
  slotPos,
  svgToPx,
} from '../grafikk/tegninger.js';
import { changed } from '../grensesnitt/hendelser.js';
import { $, esc, fmt, RM, TOUCH } from '../grensesnitt/hjelpere.js';
import { audioInit, sfx } from '../grensesnitt/lyd.js';
import { toast } from '../grensesnitt/varsler.js';
import { fstats } from '../kamp/simulering.js';
import { WX } from '../kamp/vaer.js';
import { curWx, isC2, partLvl, unlockTxt } from '../kampanje/kampanje.js';
import { tut } from '../kampanje/skole.js';
import { HIST, S, snap } from '../lagring/lagring.js';
import { mkNow, mkTxt, verdict } from './versjoner.js';
import {
  ADD,
  addsOf,
  canOrder,
  CATS,
  defOrder,
  lockedIn,
  missing,
  isSub,
  needLvl,
  MOD,
  nSlots,
  ORDERS,
  part,
  partsFor,
  SUB_ADD,
  stats,
} from './deler.js';

export const MAXD = 10;
const NAMES = [
  'Hveps',
  'Falk',
  'Ugle',
  'Spurv',
  'Ravn',
  'Hauk',
  'Kråke',
  'Svale',
  'Gribb',
  'Lerke',
  'Glente',
  'Terne',
  'Måke',
  'Stær',
  'Lom',
  'Fjellvåk',
];
export const TPL = [
  [
    'Kamikazesverm',
    'Billig og mange. Går rett på basen.',
    {
      frame: 'lite',
      motor: 'eco',
      sensor: 'cam',
      link: 'radio',
      armor: 'none',
      weapon: 'kami',
    },
    'attack',
  ],
  [
    'Jaktdrone',
    'Kanondrone som jakter fiendens droner.',
    {
      frame: 'mid',
      motor: 'std',
      sensor: 'th',
      link: 'radio',
      armor: 'light',
      weapon: 'mg',
    },
    'hunt',
  ],
  [
    'Avskjærer',
    'Fire missiler. Vokter egen side.',
    {
      frame: 'mid',
      motor: 'std',
      sensor: 'th',
      link: 'radio',
      armor: 'none',
      weapon: 'intc',
    },
    'guard',
  ],
  [
    'Jammer',
    'Slår ut fiendens radiodroner rundt seg.',
    {
      frame: 'mid',
      motor: 'std',
      sensor: 'cam',
      link: 'auto',
      armor: 'none',
      weapon: 'jam',
    },
    'support',
  ],
  [
    'Speider',
    'Ser langt og markerer mål for andre.',
    {
      frame: 'lite',
      motor: 'std',
      sensor: 'th',
      link: 'fiber',
      armor: 'none',
      weapon: 'scout',
    },
    'support',
  ],
  [
    'Rambukk',
    'Pansret fiberkamikaze mot fremskutt forsvar.',
    {
      frame: 'mid',
      motor: 'pow',
      sensor: 'cam',
      link: 'fiber',
      armor: 'heavy',
      weapon: 'kami',
    },
    'attack',
  ],
  [
    'Elite',
    'Tung, autonom og dyr. Få, men farlige.',
    {
      frame: 'heavy',
      motor: 'pow',
      sensor: 'radar',
      link: 'auto',
      armor: 'heavy',
      weapon: 'mg',
    },
    'hunt',
  ],
  [
    'Bombefly',
    'To tunge bomber mot luftvern og EK-master. Fiberstyrt, så den kan ikke jammes.',
    {
      frame: 'mid',
      motor: 'pow',
      sensor: 'th',
      link: 'fiber',
      armor: 'light',
      weapon: 'bomb',
    },
    'attack',
  ],
  [
    'Blank',
    'Et nøytralt utgangspunkt.',
    {
      frame: 'mid',
      motor: 'std',
      sensor: 'cam',
      link: 'radio',
      armor: 'none',
      weapon: 'mg',
    },
    'hunt',
  ],
];
export let showTpl = false;
export function setShowTpl(v) {
  return (showTpl = v);
}
export let delAsk = -1;
export function setDelAsk(v) {
  return (delAsk = v);
}
function partDelta(m, c, k, st) {
  const s2 = stats({
    ...m,
    [c]: k,
  });
  const ch = [
    ['Fart', 'speed', 1],
    ['Struktur', 'hp', 1],
    ['Sensor', 'rng', 1],
    ['Presisjon', 'acc', 100],
    ['Flytid', 'end', 1],
  ]
    .map(([n, f, mul]) => ({
      n,
      dv: Math.round((s2[f] - st[f]) * mul),
      rel: Math.abs(s2[f] - st[f]) / Math.max(1e-6, Math.abs(st[f])),
    }))
    .filter((x) => Math.abs(x.dv) >= 1)
    .sort((a, b) => b.rel - a.rel)
    .slice(0, 2);
  return (
    ch
      .map(
        (x) =>
          `<span class="${x.dv > 0 ? 'up' : 'dn'}">${x.n} ${x.dv > 0 ? '+' : '−'}${Math.abs(x.dv)}</span>`,
      )
      .join(' ') || '<span>Samme tall</span>'
  );
}
export let TRAYCAT = 'frame';
let trayInit = false;
export function setTRAYCAT(v) {
  return (TRAYCAT = v);
}
export let FLY = false;
export function setFLY(v) {
  return (FLY = v);
}
let LASTCHG = null;
let PENDFX = null;
const TCATS = [...CATS, ['add', 'Tillegg']];
function snd(off) {
  audioInit();
  sfx(off ? 'unsnap' : 'snap', 500, 1);
}
function chgMark() {
  LASTCHG = {
    sel: S.sel,
    st: stats(S.designs[S.sel].m),
    t: performance.now(),
  };
}
export function equip(c, k) {
  const d = S.designs[S.sel];
  if (!d || !part(c, k) || d.m[c] === k) return false;
  if (!partsFor(c, isSub(d.m)).includes(k)) return false;
  if (needLvl(c, k) > partLvl()) {
    toast(part(c, k).n + ' er ikke låst opp ennå', unlockTxt(needLvl(c, k)) + '.');
    return false;
  }
  tut('design');
  snap();
  chgMark();
  const was = d.m[c];
  d.m[c] = k;
  if (c === 'weapon') d.order = defOrder(k);
  // På et tomt skrog går delevelgeren videre til neste del som mangler.
  if (!part(c, was)) {
    const mi = missing(d.m);
    if (mi.length) TRAYCAT = mi[0];
  }
  if (c === 'frame') {
    const a = addsOf(d.m),
      had = Array.isArray(d.m.add) ? d.m.add.length : 0;
    if (had > a.length) {
      const n = had - a.length;
      d.m.add = a;
      toast(
        part('frame', k).n + ' har ' + nSlots(k) + ' festepunkter',
        n === 1 ? 'Én tilleggsdel ble tatt av.' : n + ' tilleggsdeler ble tatt av.',
      );
    }
  }
  PENDFX = {
    c,
    t: performance.now(),
  };
  snd();
  changed();
  return true;
}
/** Bytter mellom luftdrone og undervannsdrone. Delene tas av, men panser og
    navn beholdes, og «Angre» henter det gamle designet tilbake. */
export function setDomain(v) {
  const d = S.designs[S.sel];
  if (!d || (v === 'sea') === isSub(d.m)) return;
  snap();
  chgMark();
  d.m = {
    frame: v === 'sea' ? 'ubl' : 'lite',
    motor: null,
    sensor: null,
    link: null,
    armor: d.m.armor || 'none',
    weapon: null,
  };
  d.order = 'attack';
  TRAYCAT = 'motor';
  toast(
    v === 'sea' ? 'Undervannsdrone' : 'Luftdrone',
    v === 'sea'
      ? 'Går bare i havet. Luftvern ser den ikke, men ubåtvern og sonar gjør.'
      : 'Delene ble tatt av. Trykk «Angre» for å få dem tilbake.',
  );
  snd();
  changed();
}
export function addOn(k) {
  const d = S.designs[S.sel],
    a = addsOf(d.m),
    n = nSlots(d.m.frame);
  if (!ADD[k]) return false;
  if (isSub(d.m) && !SUB_ADD.includes(k)) {
    toast('Passer ikke under vann', ADD[k].n + ' kan ikke monteres på en undervannsdrone.');
    return false;
  }
  if (needLvl('add', k) > partLvl()) {
    toast(ADD[k].n + ' er ikke låst opp ennå', unlockTxt(needLvl('add', k)) + '.');
    return false;
  }
  if (a.length >= n) {
    toast('Alle festepunkter er i bruk', 'Ta av en del først, eller velg et større skrog.');
    return false;
  }
  if (a.filter((x) => x === k).length >= 2) {
    toast('Høyst to av hver', 'Samme tilleggsdel kan monteres høyst to ganger.');
    return false;
  }
  tut('design');
  snap();
  chgMark();
  d.m.add = [...a, k];
  PENDFX = {
    c: 'add',
    i: a.length,
    t: performance.now(),
  };
  snd();
  changed();
  return true;
}
export function unAdd(i) {
  const d = S.designs[S.sel],
    a = addsOf(d.m);
  if (i < 0 || i >= a.length) return;
  snap();
  chgMark();
  a.splice(i, 1);
  d.m.add = a;
  snd(1);
  changed();
}
function burst(pos) {
  const sv = document.querySelector('#stdr svg'),
    stg = $('stage');
  if (!sv || !stg) return;
  const r = stg.getBoundingClientRect(),
    q = svgToPx(sv, pos[0], pos[1]);
  stg.classList.remove('snapped');
  void stg.offsetWidth;
  stg.classList.add('snapped');
  if (RM) return;
  const e = document.createElement('i');
  e.className = 'burst';
  e.style.left = q[0] - r.left + 'px';
  e.style.top = q[1] - r.top + 'px';
  stg.appendChild(e);
  setTimeout(() => e.remove(), 700);
}
export function showTarget(cat, k) {
  const d = S.designs[S.sel],
    sv = document.querySelector('#stdr svg'),
    stg = $('stage'),
    tr = $('tring'),
    lb = $('slotlbl');
  if (!sv || !stg || !tr || !lb) return;
  let pos = null,
    label;
  if (cat === 'add') {
    const a = addsOf(d.m);
    pos = nextAddPos(d.m, k);
    if (a.length >= nSlots(d.m.frame)) label = 'Alle festepunkter er i bruk';
    else if (!pos) label = 'Høyst to av hver';
    else label = 'Slipp for å montere ' + (ADD[k] ? ADD[k].n.toLowerCase() : 'tillegget');
  } else {
    pos = slotPos(d.m, cat);
    label = 'Slipp for å bytte ' + (CATS.find((x) => x[0] === cat) || ['', ''])[1].toLowerCase();
  }
  const r = stg.getBoundingClientRect();
  if (pos) {
    const q = svgToPx(sv, pos[0], pos[1]);
    tr.style.left = q[0] - r.left + 'px';
    tr.style.top = q[1] - r.top + 'px';
    tr.hidden = false;
  }
  lb.textContent = label;
  lb.hidden = false;
}
export function hideTarget() {
  const tr = $('tring'),
    lb = $('slotlbl');
  if (tr) tr.hidden = true;
  if (lb) lb.hidden = true;
}
const CATN = Object.fromEntries(CATS);
export const role = (m) => {
  const a = addsOf(m).length,
    mi = missing(m);
  if (mi.length) return 'Uferdig · mangler ' + mi.map((c) => CATN[c].toLowerCase()).join(', ');
  return (
    (isSub(m) ? 'Undervann · ' : '') +
    part('weapon', m.weapon).n +
    ' · ' +
    part('link', m.link).n.toLowerCase() +
    (a ? ' · ' + a + ' tillegg' : '')
  );
};
function hints(d, st) {
  const m = d.m,
    L = [],
    wx = curWx(),
    w = WX[wx],
    mi = missing(m);
  if (mi.length)
    return [
      `Dronen er ikke ferdig. Monter ${mi.map((c) => CATN[c].toLowerCase()).join(', ')} før du kan bestille den i fabrikken.`,
    ];
  if (wx !== 'klar') {
    const fs = fstats(m, wx);
    if (w.sens && fs.rng !== st.rng)
      L.push(
        `${w.n} i denne operasjonen: sensoren ser ${fs.rng} i stedet for ${st.rng}, og presisjonen blir ${Math.round(fs.acc * 100)} %.`,
      );
    else if (w.spd && fs.speed !== st.speed)
      L.push(`${w.n} i denne operasjonen: farten blir ${fs.speed} i stedet for ${st.speed}.`);
  }
  if (['jam', 'scout', 'relay', 'decoy'].includes(m.weapon))
    L.push(
      'Støttedrone: den kan ikke skade fienden selv. Bestill den sammen med kamikaze, maskinkanon eller bombefly.',
    );
  else if (m.weapon === 'intc')
    L.push(
      'Avskjæreren treffer bare droner. For å skade fiendens base trenger du også kamikaze, maskinkanon eller bombefly.',
    );
  const ad = addsOf(m);
  if (ad.includes('ecm') && m.link !== 'radio')
    L.push('Antistøyantennen hjelper bare radiostyrte droner. Her er den dødvekt.');
  if (ad.includes('opt') && m.weapon === 'kami' && m.sensor === 'radar')
    L.push('Radar ser allerede langt. Zoomoptikken gir lite her.');
  if (st.speed < 35)
    L.push(
      `Svært treg (${st.speed}). Motoren er for svak for vekten, så dronen blir et lett mål. Prøv kraftigere motor eller mindre panser.`,
    );
  if (st.end < 50)
    L.push(`Kort flytid (${st.end} s). Den kan gå tom for batteri før den gjør nytte.`);
  if (m.link === 'fiber' && m.weapon === 'kami' && d.order !== 'hunt')
    L.push(
      'Fiberkabelen rekker ikke til fiendens base. Bruk den mot fremskutt forsvar, eller sett ordre Jakt.',
    );
  if (m.weapon === 'decoy' && st.cost > 60)
    L.push('En lokkedue skal være billig. Den blir skutt ned, det er hele poenget.');
  if (m.link === 'radio' && st.cost >= 150)
    L.push('Dyr drone på radiostyring. Én fiendtlig jammer kan gjøre den verdiløs.');
  if (m.weapon === 'intc' && m.sensor === 'cam')
    L.push('Avskjærere treffer langt bedre med termisk sensor eller radar.');
  if (['jam', 'scout', 'relay', 'decoy'].includes(m.weapon) && m.frame === 'heavy')
    L.push('Støttedroner trenger sjelden tungt skrog. Det spiser budsjett.');
  if (m.weapon === 'kami' && m.frame === 'heavy')
    L.push('Et tungt skrog brukes bare én gang som kamikaze. Det er dyrt per treff.');
  if (m.weapon === 'bomb' && m.link === 'fiber')
    L.push(
      'Fiberkabelen rekker ikke fiendens base, men bombene når fremskutt luftvern og EK-master. Akkurat der de gjør mest nytte.',
    );
  if (m.weapon === 'bomb' && m.link === 'radio')
    L.push(
      'Radiostyrte bombefly blir jammet nær fiendens EK-mast, og det er ofte det første målet de flyr mot. Vurder fiber.',
    );
  if (st.chips >= 2) L.push(`Bruker ${st.chips} brikker. Det begrenser hvor mange du kan bygge.`);
  return L.slice(0, 3);
}
export function renderLib() {
  let h = S.designs
    .map((d, i) => {
      const st = stats(d.m);
      return `<button class="dcard" data-act="sel" data-i="${i}" aria-pressed="${i === S.sel}">${droneSVG(d.m, 'var(--blue)')}<div><div class="nm">${esc(d.name)}${d.ver ? ` <span class="mk">${mkTxt(mkNow(d))}</span>` : ''}</div><small>${role(d.m)}</small><small>${st.cost} kr · ${st.time} t${st.chips ? ' · ' + st.chips + ' brikke' + (st.chips > 1 ? 'r' : '') : ''}${d.count ? ` · <span class="inord">${d.count} i ordre</span>` : ''}</small>${d.rec && d.rec.b ? `<small>${d.rec.k} drap i ${d.rec.b} ${d.rec.b === 1 ? 'kamp' : 'kamper'}</small>` : ''}${synOf(
        d.m,
      )
        .map((x) => `<small class="syntag">★ ${x.n}</small>`)
        .join('')}</div></button>`;
    })
    .join('');
  if (S.designs.length < MAXD)
    h += `<div class="newwrap"><button class="newbtn" data-act="newblank">+ Ny drone fra tomt skrog</button><button class="ghost sm" data-act="newtpl" aria-expanded="${showTpl}">Eller start fra en mal</button></div>`;
  else
    h += `<p class="muted" style="margin:0">Du har ${MAXD} design, som er maks. Slett et for å lage nytt.</p>`;
  if (showTpl)
    h += `<div><p class="muted" style="margin:6px 0 0">Velg et utgangspunkt:</p><div class="tpls">${TPL.map(
      (t, i) => {
        const lk = lockedIn(t[2], partLvl()).length > 0;
        return `<button class="tpl${lk ? ' locked' : ''}" data-act="tpl" data-i="${i}"${lk ? ' aria-disabled="true"' : ''}>${droneSVG(t[2], 'var(--blue)')}<b>${t[0]}</b><small>${lk ? 'Har deler som ikke er låst opp ennå.' : t[1]}</small></button>`;
      },
    ).join('')}</div></div>`;
  $('lib').innerHTML = h;
}
/** Versjonene av designet med tallene fra kampene, nyeste først. */
function verHtml(d) {
  const v = (d.ver || []).filter((x) => x.b);
  if (!v.length) return '';
  const nu = mkNow(d),
    f1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ','),
    vd = verdict(d);
  const rows = v
    .slice()
    .reverse()
    .map(
      (x) =>
        `<tr${x.mk === nu ? ' class="cur"' : ''}><th scope="row">${mkTxt(x.mk)}</th><td>${x.b}</td><td>${x.w == null ? '–' : x.w}</td><td>${f1(x.k / x.b)}</td><td>${f1(x.l / x.b)}</td><td>${x.kr == null || !x.k ? '–' : fmt(Math.round(x.kr / x.k))}</td></tr>`,
    )
    .join('');
  const ny =
    nu > v[v.length - 1].mk
      ? `<p class="muted">Du har endret delene. Neste kamp blir ${mkTxt(nu)}, så du kan se om endringen hjalp.</p>`
      : '';
  return `<div class="mod vers"><h3>Versjoner</h3>${vd ? `<p class="vd">${esc(vd)}</p>` : ''}<div class="scroll"><table><thead><tr><th>Versjon</th><th>Kamper</th><th>Seire</th><th title="Ødelagte mål per kamp">Mål/kamp</th><th title="Tapte droner per kamp">Tap/kamp</th><th title="Kroner tapt per ødelagt mål">Kr/mål</th></tr></thead><tbody>${rows}</tbody></table></div>${ny}</div>`;
}
/* Verkstedet som leketøy: dronen svever over matta. Jo mer motoren løfter i
   forhold til vekten, jo høyere og lettere svever den. Tung last får den til å
   henge lavt og vugge tregt. Uten motor står den på bakken. */
function svev(m, st) {
  if (!m.motor) return { lift: 0, per: 3, cls: ' ground', txt: 'Uten motor står den på bakken' };
  const lift = Math.max(0, Math.min(1, (st.speed - 30) / 110)),
    per = (3.8 - lift * 1.8).toFixed(1),
    sub = isSub(m);
  const txt = sub
    ? lift < 0.25
      ? 'Tung i vannet, går tregt'
      : 'Glir rolig i vannet'
    : lift < 0.25
      ? 'Tung last, henger lavt'
      : lift < 0.6
        ? 'Svever stødig'
        : 'Lett, svever høyt';
  return { lift: lift.toFixed(2), per, cls: sub ? ' sea' : lift < 0.25 ? ' heavy' : '', txt };
}
/* Flygekort: hvor langt dronen kommer på ett batteri, målt mot veien fra egen
   base til fiendens base. Samme tall som motoren bruker (fart og flytid). */
const VEI = 830,
  VEI_SJO = 1250;
function flyKart(m, st) {
  if (!m.motor || !m.frame) return '';
  const sub = isSub(m),
    vei = sub ? VEI_SJO : VEI,
    fram = st.speed ? vei / st.speed : 1e9,
    rekk = st.speed * st.end,
    andel = rekk / vei,
    hjem = m.weapon === 'bomb' || m.weapon === 'scout' || m.weapon === 'jam',
    maal = sub ? 'havna til fienden' : 'fiendens base';
  const x = (v) => (10 + Math.min(2, v) * 140).toFixed(1);
  let txt;
  if (andel < 1)
    txt = `Batteriet tar slutt etter ${Math.round(andel * 100)} % av veien til ${maal}. ${m.link === 'fiber' ? 'Fiberdroner går uansett ikke helt fram.' : 'Den bør forsvare eller ta mål på din side.'}`;
  else if (hjem && andel < 2)
    txt = `Når ${maal} etter ${Math.round(fram)} s, men rekker ikke hjem igjen.`;
  else
    txt = `Når ${maal} etter ${Math.round(fram)} s og har ${Math.max(0, Math.round(st.end - fram))} s batteri igjen der.`;
  return `<div class="flykart" aria-label="Flygekort"><svg viewBox="0 0 300 44" aria-hidden="true">
<line x1="10" y1="22" x2="290" y2="22" class="vei"/>
<line x1="10" y1="22" x2="${x(andel)}" y2="22" class="rekk${andel < 1 ? ' kort' : ''}"/>
<circle cx="10" cy="22" r="5" class="egen"/><rect x="146" y="16" width="12" height="12" class="mal"/>
${hjem ? '<circle cx="290" cy="22" r="4" class="hjem"/>' : ''}
<text x="10" y="42">Din base</text><text x="152" y="42" text-anchor="middle">${sub ? 'Havna' : 'Fienden'}</text>${hjem ? '<text x="290" y="42" text-anchor="end">Hjem igjen</text>' : ''}
<path d="M${x(andel)} 12v20" class="slutt"/></svg>
<p><b>Fart ${st.speed}</b> · ${sub ? 'gangtid' : 'flytid'} ${st.end} s · rekkevidde ${andel >= 2 ? 'over 2' : (Math.floor(andel * 10) / 10).toString().replace('.', ',')} × veien</p><p class="muted">${txt}</p></div>`;
}
export function renderEditor() {
  if (S.sel >= S.designs.length) S.sel = 0;
  const d = S.designs[S.sel],
    st = stats(d.m),
    ads = addsOf(d.m),
    nsl = nSlots(d.m.frame),
    sub = isSub(d.m);
  const cd = S.cmp >= 0 && S.cmp < S.designs.length && S.cmp !== S.sel ? S.designs[S.cmp] : null,
    cs = cd ? stats(cd.m) : null;
  const dl = (a, b, unit, inv, pct) => {
    if (!cs) return '';
    const v = a - b;
    if (Math.abs(v) < (pct ? 0.005 : 0.05)) return `<span class="dl muted">±0</span>`;
    const good = inv ? v < 0 : v > 0;
    return `<span class="dl ${good ? 'up' : 'dn'}">${v > 0 ? '+' : '−'}${pct ? Math.round(Math.abs(v) * 100) : Math.abs(Math.round(v * 10) / 10)}${unit || ''}</span>`;
  };
  const lc =
    LASTCHG && LASTCHG.sel === S.sel && performance.now() - LASTCHG.t < 2500 ? LASTCHG.st : null;
  const fl = (k, v, pct, inv) => {
    if (!lc) return '';
    const dv = v - lc[k];
    if (Math.abs(dv) < (pct ? 0.005 : 0.05)) return '';
    const good = inv ? dv < 0 : dv > 0;
    return `<em class="chg ${good ? 'up' : 'dn'}">${dv > 0 ? '+' : '−'}${pct ? Math.round(Math.abs(dv) * 100) : Math.abs(Math.round(dv * 10) / 10)}</em>`;
  };
  // Første gang verkstedet vises med et uferdig design, åpnes delen som mangler.
  if (!trayInit) {
    trayInit = true;
    const mi = missing(d.m);
    if (mi.length) TRAYCAT = mi[0];
  }
  if (TRAYCAT !== 'add' && !MOD[TRAYCAT]) TRAYCAT = 'frame';
  const tc = TRAYCAT;
  let h = `<div class="edhead"><input id="dname" class="dname" maxlength="16" aria-label="Navn på design" value="${esc(d.name)}">
  <button class="ghost sm" data-act="dup" ${S.designs.length >= MAXD ? 'disabled' : ''}>Dupliser</button>
  <button class="ghost sm" data-act="undo" ${HIST.length ? '' : 'disabled'}>Angre</button>
  ${S.designs.length > 1 ? (delAsk === S.sel ? `<button class="ghost sm" data-act="del" style="color:var(--red);border-color:var(--red)">Bekreft sletting</button>` : `<button class="ghost sm" data-act="delask">Slett</button>`) : ''}</div>
 <div class="build"><div class="bl">`;
  const fd = Math.max(2.4, Math.min(9, 320 / Math.max(1, st.speed))).toFixed(1),
    sv = svev(d.m, st);
  h += `<div class="stage${FLY ? ' fly' : ''}${sv.cls}" id="stage" style="--fd:${fd}s;--lift:${sv.lift};--per:${sv.per}s">${FLY ? '' : `<span class="svtxt">${sv.txt}</span>`}<div class="mat" aria-hidden="true"></div><div class="dr" id="stdr">${droneSVG(d.m, 'var(--blue)', true, true)}</div><div class="tring" id="tring" hidden></div><div class="slotlbl" id="slotlbl" hidden></div>
  ${FLY ? `<span class="flyinfo">Fart ${st.speed} · ${sub ? 'gangtid' : 'flytid'} ${st.end} s</span>` : ''}<span class="tag">${part('frame', d.m.frame).n}${sub ? '' : ' skrog'} · festepunkter ${ads.length} av ${nsl}</span><button class="ghost sm flybtn" data-act="fly" aria-pressed="${FLY}">${FLY ? (sub ? 'Stopp' : 'Land') : sub ? 'Prøvekjør' : 'Prøvefly'}</button></div>
  <div class="price"><span><b>${fmt(st.cost)}</b> kr${dl(st.cost, cs ? cs.cost : 0, '', true)}${fl('cost', st.cost, false, true)}</span><span><b>${st.time}</b> t${dl(st.time, cs ? cs.time : 0, '', true)}${fl('time', st.time, false, true)}</span><span><b>${st.chips}</b> brikker${dl(st.chips, cs ? cs.chips : 0, '', true)}${fl('chips', st.chips, false, true)}</span></div>`;
  const bars = [
    ['Fart', 'speed', 165, ''],
    ['Struktur', 'hp', 105, ''],
    ['Sensor', 'rng', 270, ''],
    ['Presisjon', 'acc', 1, '%'],
    ['Unnvikelse', 'ev', 0.4, '%'],
    ['Flytid', 'end', 190, ' s'],
  ];
  h +=
    `<div class="statbox">` +
    bars
      .map(([n, k, max, u]) => {
        const v = st[k],
          pct = u === '%',
          txt = pct ? Math.round(v * 100) + '%' : v + u;
        return `<div class="stat"><span>${n}</span><span class="tr"><i style="width:${Math.max(3, Math.min(100, (v / max) * 100))}%"></i>${cs ? `<u style="left:calc(${Math.min(100, (cs[k] / max) * 100)}% - 1px)"></u>` : ''}</span><span>${txt}${dl(v, cs ? cs[k] : 0, '', false, pct)}${fl(k, v, pct)}</span></div>`;
      })
      .join('') +
    (cs
      ? `<p class="muted" style="margin:4px 0 0;font-size:12px">Oransje strek viser ${esc(cd.name)}.</p>`
      : '') +
    `</div>${flyKart(d.m, st)}</div><div class="br">`;
  // På havkart (kampanje 2) kan dronen bygges for lufta eller for under vann.
  if (isC2(S.op) || sub)
    h += `<div class="domain" role="group" aria-label="Hvor dronen skal gå"><button data-act="domain" data-v="air" aria-pressed="${!sub}">Luft</button><button data-act="domain" data-v="sea" aria-pressed="${sub}">Undervann</button></div>`;
  h += `<div class="tray"><div class="trtabs" role="tablist" aria-label="Deler">${TCATS.map(([c, l]) => `<button role="tab" data-act="tcat" data-c="${c}" aria-selected="${c === tc}">${l}${c === 'add' ? ` <small>${ads.length}/${nsl}</small>` : ''}</button>`).join('')}</div><div class="parts">`;
  const lvl = partLvl();
  if (tc === 'add') {
    const full = ads.length >= nsl;
    h += Object.keys(ADD)
      .filter((k) => !sub || SUB_ADD.includes(k))
      .map((k) => {
        const A = ADD[k],
          n = ads.filter((x) => x === k).length,
          lk = needLvl('add', k) > lvl,
          dis = full || n >= 2 || lk;
        return `<button class="part${lk ? ' locked' : ''}" data-act="addon" data-c="add" data-k="${k}" aria-pressed="${n > 0}"${dis ? ' aria-disabled="true"' : ''}><span class="pic">${partIcon('add', k)}</span><b>${A.n}</b><small>${A.c} kr</small><small class="eff">${lk ? esc(unlockTxt(needLvl('add', k))) : esc(A.d)}</small>${n ? `<i class="cnt">×${n}</i>` : ''}</button>`;
      })
      .join('');
  } else {
    const M = Object.fromEntries(partsFor(tc, sub).map((k) => [k, part(tc, k)]));
    h += Object.keys(M)
      .map((k) => {
        const on = d.m[tc] === k,
          lk = !on && needLvl(tc, k) > lvl;
        return `<button class="part${lk ? ' locked' : ''}" data-act="mod" data-c="${tc}" data-k="${k}" aria-pressed="${on}"${lk ? ' aria-disabled="true"' : ''}><span class="pic">${partIcon(tc, k)}</span><b>${M[k].n}</b><small>${M[k].c} kr${M[k].ch ? ' · brikke' : ''}</small><small class="eff">${on ? 'Montert' : lk ? esc(unlockTxt(needLvl(tc, k))) : partDelta(d.m, tc, k, st)}</small></button>`;
      })
      .join('');
  }
  h += `</div><p class="trdesc">${tc === 'add' ? `Festepunkter: ${ads.length} av ${nsl} i bruk. Hver tilleggsdel har sin egen plass på dronen, og samme del kan monteres høyst to ganger. ${ads.length ? 'Trykk på en montert del på dronen for å ta den av.' : ''}` : part(tc, d.m[tc]) ? esc(part(tc, d.m[tc]).d) : 'Ingenting montert ennå. Velg en del.'}</p><p class="trhelp">${TOUCH ? 'Dra en del opp på dronen, eller trykk på den.' : 'Dra en del over på dronen, eller klikk på den.'} Trykk på dronen for å velge del.</p></div>`;
  h +=
    `<div class="info">` +
    synOf(d.m)
      .map(
        (x) =>
          `<div class="syn"><span aria-hidden="true">★</span><div><b>Kombinasjon: ${x.n}.</b> ${esc(x.d)}</div></div>`,
      )
      .join('');
  if (S.designs.length > 1)
    h += `<label class="cmp">Sammenlign med <select id="cmp"><option value="-1">ingen</option>${S.designs.map((x, i) => (i === S.sel ? '' : `<option value="${i}" ${i === S.cmp ? 'selected' : ''}>${esc(x.name)}</option>`)).join('')}</select></label>`;
  const H2 = hints(d, st);
  h += verHtml(d);
  h += `<ul class="hints">${H2.length ? H2.map((x) => `<li>${esc(x)}</li>`).join('') : '<li class="ok">Ingen åpenbare svakheter. Prøv den i testbanen under.</li>'}</ul>`;
  if (!d.m.weapon)
    h += `<div class="mod"><h3>Ordre</h3><p style="margin:0">Velg last først. Ordren avhenger av hva dronen bærer.</p></div>`;
  else if (canOrder(d.m.weapon))
    h += `<div class="mod"><h3>Ordre</h3><p style="margin:0">Følger planen du velger før kampen: Vakt, Angrip base eller Jakt.</p></div>`;
  else
    h += `<div class="mod"><h3>Ordre</h3><p style="margin:0">${d.m.weapon === 'bomb' ? 'Bombetokt: flyr mot nærmeste luftvern, deretter basen, og drar hjem når bombene er sluppet.' : d.m.weapon === 'decoy' ? 'Lokkedue: flyr foran og sirkler like utenfor fiendens luftvern, så det skyter på den først.' : 'Støtte: følger egne droner og holder seg unna fiendens kanoner.'}</p></div>`;
  h += `</div></div></div>`;
  $('editor').innerHTML = h;
  if (PENDFX && performance.now() - PENDFX.t < 900) {
    const P = PENDFX;
    PENDFX = null;
    const pos = P.c === 'add' ? addSpots(d.m)[P.i] || [0, 0] : slotPos(d.m, P.c);
    requestAnimationFrame(() => burst(pos));
  }
}
export function uniqueName(base) {
  const used = S.designs.map((d) => d.name);
  if (!used.includes(base)) return base;
  for (const s of ['B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const n = (base.length > 13 ? base.slice(0, 13) : base) + ' ' + s;
    if (!used.includes(n)) return n;
  }
  return base + ' ' + (S.designs.length + 1);
}
export function freshName() {
  const used = S.designs.map((d) => d.name);
  return NAMES.find((x) => !used.includes(x)) || 'Drone ' + (S.designs.length + 1);
}
