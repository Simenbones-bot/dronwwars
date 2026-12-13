/**
 * Hvilken operasjon som er valgt (kampanje, fri kamp, fremstøt eller dagens
 * oppdrag), fiendens styrke og sjef, vanskelighetsgrad, og operasjonskortet.
 */

import { fleet, limits } from '../fabrikk/fabrikk.js';
import { ALLDEF } from '../fabrikk/forsvar.js';
import { badge, WXI } from '../grafikk/ikoner.js';
import { LANDNAVN, landOf, tseed } from '../grafikk/kart.js';
import { renderAll, setTab } from '../grensesnitt/faner.js';
import { $, clone, esc, fmt, MQ } from '../grensesnitt/hjelpere.js';
import { mode, toRest } from '../kamp/kamp.js';
import { renderReport } from '../kamp/rapport.js';
import { COUNTER } from '../kamp/simulering.js';
import { WX } from '../kamp/vaer.js';
import { dailyOp, dgen, dkey, dlabel, dstate, untilMidnight } from './dagens.js';
import { AUG, augButtons, augs, endlessEnemy, endlessOp } from './fremstot.js';
import { counter, OPS, OPS2 } from './operasjoner.js';
import { kindFor } from './utfordring.js';
import { S, save } from '../lagring/lagring.js';
import { part } from '../verksted/deler.js';
import { setTR, TR } from '../verksted/testbane.js';

export const FREE = OPS.length;
export const ENDLESS = OPS.length + 1;
export const DAILY = OPS.length + 2;
/* Kampanje 2 ligger etter dagens oppdrag i S.op, så indeksene til fri kamp,
   fremstøt og dagens oppdrag i gamle lagringer er de samme som før. */
export const C2 = DAILY + 1;
export const isC2 = (i) => i >= C2 && i < C2 + OPS2.length;
/** Om operasjon i hører til en kampanje (1 eller 2). */
export const isCamp = (i) => i < FREE || isC2(i);
/** Operasjonslisten operasjon i hører til, og nummeret i den. */
export const campOps = (i) => (isC2(i) ? OPS2 : OPS);
export const campNo = (i) => (isC2(i) ? i - C2 : i);
/** Om operasjon i er åpnet. */
// Testmodus (S.testAll): alle operasjoner i begge kampanjer og alle deler er åpne.
// Vanlig fremgang (S.unlocked, S.unlocked2) endres ikke, så den kan skrus av igjen.
export const opOpen = (i) =>
  S.testAll || (isC2(i) ? i - C2 < (S.unlocked2 || 0) : i >= FREE || i < S.unlocked);
export const DIFF = ['Lett', 'Normal', 'Krevende'];
const FOES = ['Grensepatrulje', 'Svermen', 'Jernveggen', 'Støyveggen', 'Festningen', 'Speilet'];
const SIZES = [
  {
    n: 'Liten',
    budget: 1000,
    hours: 32,
    chips: 4,
  },
  {
    n: 'Middels',
    budget: 1500,
    hours: 46,
    chips: 7,
  },
  {
    n: 'Stor',
    budget: 2000,
    hours: 60,
    chips: 10,
  },
];
/** Utfordringen fra en venn, hvis en er åpen (ligger i fri kamp). */
export const chal = () => (S.free && S.free.chal) || null;
function chalOp(u) {
  return {
    n: 'Utfordring fra en venn',
    budget: u.b,
    hours: u.h,
    chips: u.c,
    free: true,
    chal: true,
    wx: u.wx,
    brief:
      'En venn har sendt deg flåten sin. Slå den med samme budsjett og samme kamp. Forskningen står over, så dere stiller likt.',
    intel: ['Vennen valgte planen «' + PLANNAVN[u.p][0] + '».'],
  };
}
function freeOp() {
  if (chal()) return chalOp(chal());
  const z = SIZES[S.free.size],
    f = S.free.foe;
  return {
    n: 'Fri kamp',
    budget: z.budget,
    hours: z.hours,
    chips: z.chips,
    free: true,
    wx: S.free.wx || 'klar',
    brief: 'Velg motstander, størrelse og vær, og test ideene dine uten å påvirke kampanjen.',
    intel:
      f === 5
        ? ['Speilet bygger et motsvar mot styrken du har i fabrikken akkurat nå.']
        : [
            'Fienden bruker samme lære som i operasjonen «' +
              FOES[f] +
              '», skalert til ' +
              z.n.toLowerCase() +
              ' størrelse.',
          ],
  };
}
export const seeded = (v) => {
  let s = Math.abs(Math.floor(v)) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
export const op = () =>
  S.op === FREE
    ? freeOp()
    : S.op === ENDLESS
      ? endlessOp()
      : S.op === DAILY
        ? dailyOp()
        : campOps(S.op)[campNo(S.op)];
export const curWx = () => op().wx || 'klar';
/** Om valgt operasjon foregår på et havkart med undervannsdroner. */
export const seaOp = () => !!(op().map && op().map.sea);
export const opKey = () =>
  S.op === DAILY
    ? 'd' + dkey()
    : S.op === ENDLESS
      ? 'e' + S.run.seed + '_' + S.run.round
      : S.op === FREE
        ? 'f'
        : 'c' + S.op;
export function scaleFleet(E, k) {
  const F = clone(E);
  F.designs.forEach((d) => (d.count = Math.max(1, Math.round(d.count * k))));
  for (const x in F.defs) F.defs[x] = Math.min(2, Math.round(F.defs[x] * k));
  return F;
}
function baseEnemy() {
  if (S.op === DAILY)
    return {
      fleet: clone(dgen().fleet),
      why: null,
    };
  if (S.op === FREE && chal())
    return {
      fleet: clone(chal().f),
      why: null,
    };
  if (S.op === FREE) {
    const o = freeOp(),
      f = S.free.foe;
    if (f === 5) {
      const c = counter(fleet(), o);
      return {
        fleet: c.fleet,
        why: c.why,
      };
    }
    const base = OPS[f],
      k = o.budget / base.budget,
      E = clone(base.enemy);
    E.designs.forEach((d) => (d.count = Math.max(1, Math.round(d.count * k))));
    for (const x in E.defs) E.defs[x] = Math.min(2, Math.round(E.defs[x] * Math.min(k, 1.5)));
    return {
      fleet: E,
      why: null,
    };
  }
  if (S.op === ENDLESS) return endlessEnemy();
  const o = op();
  if (!o.adaptive)
    return {
      fleet: o.enemy,
      why: null,
    };
  if (!S.enemy || S.enemy.op !== S.op) {
    const c = counter(S.prev, o);
    S.enemy = {
      op: S.op,
      fleet: c.fleet,
      why: c.why,
    };
    save();
  }
  return S.enemy;
}
const KIND = {
  def: ['Forsiktig', 'Trekker styrken hjem når du presser på.'],
  aggr: ['Aggressiv', 'Går til fullt angrep tidlig, og igjen når det går bra.'],
  sly: ['Listig', 'Holder igjen en reserve og prioriterer det mest verdifulle du har.'],
  mirror: ['Speilvendt', 'Studerer deg og går etter ditt dyreste utstyr først.'],
};
const CAMP = [
  {
    n: 'Sersjant Bakke',
    r: 1,
    q: [
      'Vi holder linjen. Ingen unødvendige risikoer.',
      'Grensen holder. Gå hjem.',
      'Trekk dere tilbake. Det var bare en test.',
    ],
  },
  {
    n: 'Kaptein Sverm',
    r: 2,
    q: [
      'Dere kan ikke skyte ned alle sammen.',
      'Flere enn dere rakk å telle.',
      'Neste gang kommer vi med dobbelt så mange.',
    ],
  },
  {
    n: 'Major Jern',
    r: 3,
    q: ['Kvalitet slår mengde. Alltid.', 'Jern brister ikke.', 'Umulig. Panseret var perfekt.'],
  },
  {
    n: 'Oberst Støy',
    r: 3,
    q: [
      'Hører dere meg? Nei, det gjør dere ikke.',
      'Stille som graven.',
      'Signalet deres kom gjennom. Imponerende.',
    ],
  },
  {
    n: 'Oberst Ild',
    r: 4,
    q: [
      'Bak muren er vi trygge, og vi slår først.',
      'Ingen kommer seg gjennom Festningen.',
      'Muren er brutt. Dette var ikke planen.',
    ],
  },
  {
    n: 'General Speil',
    r: 4,
    q: [
      'Jeg har sett hvordan du tenker.',
      'Jeg visste hva du ville gjøre.',
      'Du gjorde noe jeg ikke så komme.',
    ],
  },
  {
    n: 'Feltmarskalk Rev',
    r: 5,
    q: ['Alt du har lært, har jeg lært bedre.', 'Sjakk matt.', 'Godt spilt. Krigen er din.'],
  },
];
const CAMP2 = [
  {
    n: 'Kommandør Tråd',
    r: 3,
    q: [
      'Jam så mye du vil. Fiberen hører ikke etter.',
      'Stranden er vår.',
      'Dere fant en vei inn. Det skjer ikke igjen.',
    ],
  },
  {
    n: 'Kommandør Dyp',
    r: 4,
    q: [
      'Dere ser lufta. Vi er under den.',
      'Havet tok dere, slik det tar alle.',
      'Sonaren deres var bedre enn vår i dag.',
    ],
  },
  {
    n: 'Oberst Bombe',
    r: 4,
    q: [
      'Først forsvaret ditt. Så resten.',
      'Ingenting står igjen etter oss.',
      'Bombeløypa er stengt. Foreløpig.',
    ],
  },
  {
    n: 'Generalmajor Mur',
    r: 4,
    q: [
      'Hvert tak er et luftvern, og havna er stengt. Velkommen.',
      'Havnebyen faller ikke.',
      'Gatene og havna er deres. Jeg trekker meg ut.',
    ],
  },
  {
    n: 'Generalløytnant Flom',
    r: 5,
    q: ['Stormen er på vår side.', 'Floden tok dere.', 'Dere holdt stand i stormen. Respekt.'],
  },
  {
    n: 'General Speil',
    r: 5,
    q: [
      'Vi møtes igjen. Jeg har ikke glemt deg.',
      'Speilet viste meg alt.',
      'Du lærte raskere enn meg denne gangen.',
    ],
  },
  {
    n: 'Feltmarskalk Rev',
    r: 5,
    q: [
      'Siste gang. Nå har jeg alt, både i lufta og under vann.',
      'Reven vinner alltid til slutt.',
      'Krigen er over. Du vant den.',
    ],
  },
];
const ENAMES = [
  'Løytnant Grå',
  'Kaptein Torden',
  'Major Frost',
  'Oberst Skygge',
  'General Uvær',
  'Marskalk Natt',
];
export function commander() {
  if (S.op === DAILY) {
    const x = dgen();
    return {
      n: x.cmdr,
      r: 3,
      ai: x.ai,
      q: [
        'Dagens oppdrag er mitt. Kom an.',
        'Bedre lykke i morgen.',
        'Godt løst. Det var ingen enkel regel.',
      ],
    };
  }
  if (isCamp(S.op)) {
    const c = (isC2(S.op) ? CAMP2 : CAMP)[campNo(S.op)];
    return {
      ...c,
      ai: op().ai,
    };
  }
  if (S.op === FREE && chal())
    return {
      n: 'Vennen din',
      r: 2,
      ai: { kind: kindFor(chal().p), n: 2 },
      q: [
        'Her er flåten min. Slå den hvis du kan.',
        'Prøv igjen. Den er ikke umulig.',
        'Godt spilt. Send en tilbake.',
      ],
    };
  if (S.op === FREE) {
    const f = S.free.foe;
    if (f < 5)
      return {
        ...CAMP[f],
        ai: OPS[f].ai,
      };
    return {
      ...CAMP[5],
      ai: {
        kind: 'mirror',
        n: 3,
      },
    };
  }
  const r = S.run.round,
    Rn = seeded(S.run.seed * 5 + r * 19),
    ks = ['def', 'aggr', 'sly', 'mirror'],
    kind = r < 2 ? 'def' : ks[Math.floor(Rn() * 4)];
  return {
    n: ENAMES[Math.min(ENAMES.length - 1, Math.floor((r - 1) / 2))],
    r: Math.min(5, 1 + Math.floor(r / 2)),
    ai: {
      kind,
      n: Math.min(3, 1 + Math.floor(r / 3)),
      res: kind === 'sly' ? 0.25 : 0,
    },
    q: [
      'Runde ' + r + '. La oss se hva du har lært.',
      'Fremstøtet stopper her.',
      'Du presser på, men neste runde blir verre.',
    ],
  };
}
export function enemy() {
  const e = baseEnemy();
  let k = [0.75, 1, 1.2][S.diff];
  if (S.op === ENDLESS) k *= 1 - 0.1 * (augs().sab || 0);
  if (S.op === FREE || S.op === DAILY || Math.abs(k - 1) < 1e-9) return e;
  return {
    ...e,
    fleet: scaleFleet(e.fleet, k),
  };
}
/* Hvor langt spilleren har kommet, for delene som låses opp. Dagens oppdrag er
   likt for alle, så der er alle deler åpne. */
export const partLvl = () =>
  S.allParts || S.testAll || S.op === DAILY || isC2(S.op) ? 99 : S.unlocked;
/** Teksten som sier hva som låser opp en del. */
export const unlockTxt = (lvl) =>
  'Låses opp når du vinner ' + (OPS[lvl - 2] ? '«' + OPS[lvl - 2].n + '»' : 'kampanjen');
export const upOn = () => isCamp(S.op) || S.op === ENDLESS;
function myUp() {
  const u = upOn() ? S.up : {},
    a = augs(),
    bat = (u.bat ? 1.2 : 1) * (1 + 0.15 * (a.bat || 0));
  return {
    bat: bat > 1 ? bat : 0,
    acc: (u.acc ? 0.04 : 0) + 0.03 * (a.acc || 0),
    jam: u.jam || a.jam ? 1 : 0,
    base: (u.base ? 0.25 : 0) + 0.2 * (a.fort || 0),
    hp: 0.1 * (a.vet || 0),
    kami: a.kami ? 1 + 0.2 * a.kami : 0,
    ammo: 2 * (a.ammo || 0),
    lr: a.lr ? 1.5 : 0,
  };
}
export const cmdMax = () =>
  S.op === DAILY && dgen().rule === 'noord'
    ? 0
    : 3 + (upOn() && S.up.cmd ? 1 : 0) + (augs().cmd || 0);
/* Kampplanene spilleren velger mellom før kampen. */
export const PLANNAVN = {
  guard: ['Vakt', 'Dronene vokter egen side og går til motangrep etter 50 sekunder.'],
  attack: ['Angrip base', 'Full fart mot fiendens forsvar og base. Lar dronene være.'],
  hunt: ['Jakt', 'Jakter fiendens droner først, og tar basen etterpå.'],
};
export const FORMNAVN = {
  venstre: 'Venstre',
  midt: 'Midt',
  hoyre: 'Høyre',
  spre: 'Spre ut',
};
/* Hvilken plan hver type sjef helst velger. Speilvendt velger planen som slår
   den du brukte sist. */
export function favPlan(kind) {
  if (kind === 'mirror') return COUNTER[S.lastPlan || 'attack'];
  return { def: 'guard', aggr: 'attack', sly: 'hunt' }[kind] || 'attack';
}
export function bopt(duel) {
  const ai = duel ? null : commander().ai;
  return {
    wx: curWx(),
    up: [duel || !upOn() ? {} : myUp(), {}],
    syn: duel ? [true, true] : [true, false],
    ai: ai && { ...ai, pl: favPlan(ai.kind) },
    autoRes: 45,
    spor: true,
    ...(op().map ? { map: op().map } : {}),
    ...(duel
      ? {}
      : {
          plan: [S.plan || 'attack', S.op === FREE && chal() ? chal().p : null],
          form: ['spre', null],
        }),
  };
}
export const known = () =>
  S.op === FREE ||
  (isCamp(S.op) && S.revealed[S.op]) ||
  !!(S.ic && S.ic.key === opKey()) ||
  (S.op === ENDLESS && !!augs().intel) ||
  (S.op === DAILY && dstate().tries > 0);
export const starTxt = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
export function renderPips() {
  let h = OPS.map(
    (o, i) =>
      `<button class="pip ${S.won[i] ? 'won' : ''} ${i === S.op ? 'cur' : ''}" data-act="op" data-i="${i}" ${opOpen(i) ? '' : 'disabled'} title="${esc(o.n)}${S.stars[i] ? ' · ' + S.stars[i] + ' av 3 stjerner' : ''}"><b>${i + 1}</b><span class="lbl">${esc(o.n)}</span>${S.stars[i] ? `<span class="st">${starTxt(S.stars[i])}</span>` : ''}</button>`,
  ).join('');
  if (S.unlocked2 || S.testAll)
    h +=
      '<span class="pipsep" aria-hidden="true">Kampanje 2</span>' +
      OPS2.map((o, j) => {
        const i = C2 + j;
        return `<button class="pip c2 ${S.won[i] ? 'won' : ''} ${i === S.op ? 'cur' : ''}" data-act="op" data-i="${i}" ${opOpen(i) ? '' : 'disabled'} title="Kampanje 2: ${esc(o.n)}${S.stars[i] ? ' · ' + S.stars[i] + ' av 3 stjerner' : ''}"><b>${j + 1}</b><span class="lbl">${esc(o.n)}</span>${S.stars[i] ? `<span class="st">${starTxt(S.stars[i])}</span>` : ''}</button>`;
      }).join('');
  h += `<button class="pip free ${S.op === FREE ? 'cur' : ''}" data-act="op" data-i="${FREE}" title="Fri kamp"><b>F</b><span class="lbl">Fri kamp</span></button>`;
  h += `<button class="pip free ${S.op === ENDLESS ? 'cur' : ''}" data-act="op" data-i="${ENDLESS}" title="Fremstøt${S.run.best ? ' · rekord ' + S.run.best + ' runder' : ''}"><b>∞</b><span class="lbl">Fremstøt${S.run.best ? ' · ' + S.run.best : ''}</span></button>`;
  const ds = dstate();
  h += `<button class="pip free day ${S.op === DAILY ? 'cur' : ''}" data-act="op" data-i="${DAILY}" title="Dagens oppdrag${ds.best ? ' · ' + ds.best + ' av 3 stjerner i dag' : ''}"><b>D</b><span class="lbl">Dagens oppdrag</span>${ds.best ? `<span class="st">${starTxt(ds.best)}</span>` : '<i class="new" aria-label="nytt i dag"></i>'}</button>`;
  const pe = $('pips');
  pe.innerHTML = h;
  if (MQ.matches) {
    const c = pe.querySelector('.cur');
    if (c) {
      const pr = pe.getBoundingClientRect(),
        cr = c.getBoundingClientRect();
      pe.scrollLeft += cr.left - pr.left - (pr.width - cr.width) / 2;
    }
  }
}
/* Om «Detaljer» i operasjonskortet er åpnet på mobil. Huskes mens siden er åpen. */
let opMore = false;
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.id === 'opmore' && MQ.matches) opMore = e.target.open;
  },
  true,
);
export function renderOp() {
  const o = op(),
    e = enemy(),
    wx = curWx(),
    W2 = WX[wx];
  let intel = o.intel.map((t) => `<li>${esc(t)}</li>`).join('');
  if (S.op === ENDLESS && e.doc)
    intel += `<li>${e.doc === 'Speilet' ? 'Fienden har studert forrige runde din og bygget et motsvar.' : 'Etterretning: fienden ligner mest på «' + esc(e.doc) + '».'}</li>`;
  if (e.why) intel += e.why.map((t) => `<li>${esc(t)}</li>`).join('');
  const dk = Object.keys(ALLDEF).filter((k) => e.fleet.defs[k]);
  intel += `<li class="k">Kjente bakkemål: ${dk.length ? dk.map((k) => e.fleet.defs[k] + ' × ' + ALLDEF[k].n.toLowerCase()).join(', ') : 'bare basen'}.</li>`;
  const kn = known();
  if (kn)
    intel += `<li class="k">${S.op === FREE ? 'Fiendens styrke' : S.ic && S.ic.key === opKey() ? 'Etterretning (kjøpt)' : 'Fra forrige forsøk'}: ${e.fleet.designs.map((d) => d.count + ' × ' + esc(d.name) + ' (' + part('weapon', d.m.weapon).n.toLowerCase() + ', ' + part('link', d.m.link).n.toLowerCase() + ')').join(', ')}.</li>`;
  const head =
    S.op === FREE
      ? chal()
        ? 'Utfordring'
        : 'Sandkasse'
      : S.op === ENDLESS
        ? 'Fremstøt'
        : S.op === DAILY
          ? 'Dagens oppdrag · ' + dlabel()
          : (isC2(S.op) ? 'Kampanje 2 · operasjon ' : 'Operasjon ') +
            (campNo(S.op) + 1) +
            ' av ' +
            campOps(S.op).length;
  let h = `<p class="opno">${head}${isCamp(S.op) && S.stars[S.op] ? ' · ' + starTxt(S.stars[S.op]) : ''}${S.op !== FREE && S.op !== DAILY && S.diff !== 1 ? ' · ' + DIFF[S.diff].toLowerCase() : ''}</p><h2>${esc(S.op === ENDLESS ? 'Runde ' + S.run.round : o.n)}</h2><p class="brief">${esc(o.brief)}</p>`;
  if (S.op === DAILY) {
    const x = dgen(),
      ds = dstate(),
      sk = S.daily.streak || 0;
    h += `<div class="rulebox"><b>Dagens regel: ${esc(x.rn)}</b><span>${esc(x.rd)}</span></div><div class="runbox"><span>I dag<br><b>${ds.best ? starTxt(ds.best) : 'Ikke løst'}</b></span><span>Forsøk<br><b>${ds.tries}</b></span><span>På rad<br><b>${sk} ${sk === 1 ? 'dag' : 'dager'}</b></span></div><p class="muted" style="margin:-4px 0 10px;font-size:13px">Nytt oppdrag om ${untilMidnight()}.${ds.tries ? ` <button class="linkish" data-act="share">${navigator.share ? 'Del resultatet' : 'Kopier resultatet'}</button>` : ''}</p>`;
  }
  if (S.op === ENDLESS) {
    const a = S.run.aug || {},
      ks = Object.keys(a).filter((k) => a[k]);
    h += `<div class="runbox"><span>Rekord<br><b>${S.run.best} ${S.run.best === 1 ? 'runde' : 'runder'}</b></span><span>Budsjett nå<br><b>${fmt(limits().budget)} kr</b></span></div>`;
    if (ks.length)
      h += `<div class="augchips">${ks
        .map((k) => {
          const x = AUG.find((y) => y.id === k);
          return `<span title="${esc(x.d)}">${esc(x.n)}${a[k] > 1 ? ' ×' + a[k] : ''}</span>`;
        })
        .join('')}</div>`;
    if (S.run.offer && !S.run.over)
      h += `<p style="margin:0 0 4px"><b>Velg en forsterkning før neste runde:</b></p>${augButtons()}<div style="height:10px"></div>`;
  }
  const cm = commander(),
    kd = KIND[cm.ai.kind];
  // På mobil ligger sjef, vær og etterretning bak «Detaljer», så kartet kommer
  // høyere opp. På større skjermer er de alltid åpne.
  const more = !MQ.matches || opMore;
  h += `<details class="opmore" id="opmore"${more ? ' open' : ''}><summary>${esc(cm.n)} · ${esc(W2.n)} · etterretning</summary>`;
  // På mobil ligger oppdragsteksten her inne i stedet for over (se spill.css).
  h += `<p class="briefin">${esc(o.brief)}</p>`;
  h += `<div class="cmdr">${badge(cm.r, 1)}<div><b>${esc(cm.n)}</b> <span class="k">${kd[0]}</span><q>${esc(cm.q[0])}</q><p>${kd[1]} Har ${cm.ai.n} ${cm.ai.n === 1 ? 'ordre' : 'ordrer'}${cm.ai.res ? ' og holder igjen en reserve' : ''}. Velger oftest planen «${PLANNAVN[favPlan(cm.ai.kind)][0]}»${cm.ai.kind === 'mirror' ? ', den som slår planen du brukte sist' : ''}.</p></div></div>`;
  if (S.op === FREE && chal()) {
    const u = chal();
    h += `<div class="runbox"><span>Forsøk<br><b>${u.tries || 0}</b></span><span>Beste<br><b>${u.best ? starTxt(u.best) : u.tries ? 'Ikke slått' : '–'}</b></span></div><div class="duo" style="margin-bottom:12px"><button class="ghost sm" data-act="chalShare" ${u.tries ? '' : 'disabled'}>Del resultatet</button><button class="ghost sm" data-act="chalEnd">Avslutt utfordringen</button></div>`;
  } else if (S.op === FREE)
    h += `<div class="pick"><span class="muted">Motstander</span><div class="opts">${FOES.map((n, i) => `<button class="opt" data-act="ffoe" data-i="${i}" aria-pressed="${S.free.foe === i}"><b>${esc(n)}</b></button>`).join('')}</div>
  <span class="muted">Størrelse</span><div class="opts">${SIZES.map((z, i) => `<button class="opt" data-act="fsize" data-i="${i}" aria-pressed="${S.free.size === i}"><b>${z.n}</b><small>${fmt(z.budget)} kr</small></button>`).join('')}</div>
  <span class="muted">Vær</span><div class="opts" style="grid-template-columns:repeat(4,minmax(0,1fr))">${Object.keys(
    WX,
  )
    .map(
      (k) =>
        `<button class="opt" data-act="fwx" data-v="${k}" aria-pressed="${(S.free.wx || 'klar') === k}" style="padding:6px 4px"><b>${WX[k].n.replace('Klart vær', 'Klart')}</b></button>`,
    )
    .join(
      '',
    )}</div></div><div class="chalin"><label for="chalCode" class="muted">Har du fått en utfordring? Lim inn koden eller lenken.</label><div class="duo"><input id="chalCode" autocomplete="off" spellcheck="false" placeholder="DFU1.…"><button class="ghost sm" data-act="chalPaste" type="button">Åpne</button></div></div><div style="height:12px"></div>`;
  h += `<div class="wxrow">${WXI[wx]}<div><b>${W2.n}</b>${esc(W2.d)}</div></div><ul class="intel">${intel}<li class="k">Terreng: ${LANDNAVN[landOf(tseed())].toLowerCase()}.</li></ul>`;
  if (!kn)
    h += `<button class="ghost sm" data-act="intel" style="margin-top:10px;width:100%" ${mode === 'run' || mode === 'ending' ? 'disabled' : ''}>Kjøp etterretning · koster 80 kr av budsjettet</button>`;
  h += `</details>`;
  $('opcard').innerHTML = h;
}
/** Åpner en utfordring fra en venn i fri kamp. */
export function openChal(u) {
  if (mode === 'run' || mode === 'ending') return false;
  S.free.chal = { ...u, tries: 0, best: 0 };
  S.op = FREE;
  S.wg = 3;
  S.wgRes = null;
  setTR(null);
  toRest();
  enemy();
  save();
  renderAll();
  setTab('kamp');
  return true;
}
/** Avslutter utfordringen, så fri kamp blir som før. */
export function endChal() {
  if (mode === 'run' || mode === 'ending') return;
  S.free.chal = null;
  S.wgRes = null;
  enemy();
  save();
  renderAll();
}
export function goOp(i) {
  if (i < 0 || !(i <= DAILY || isC2(i)) || !opOpen(i) || mode === 'run' || mode === 'ending')
    return;
  S.op = i;
  S.wg = 3;
  S.wgRes = null;
  setTR(null);
  toRest();
  enemy();
  save();
  renderAll();
  renderReport();
  if (S.tab === 'rapport') setTab('kamp');
}
