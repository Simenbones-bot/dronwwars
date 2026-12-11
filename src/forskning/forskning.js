/**
 * Forskning (oppgraderinger kjøpt for poeng) og oversikten over kombinasjoner.
 */

import { SYN, synOf } from './kombinasjoner.js';
import { award } from './utmerkelser.js';
import { ICO } from '../grafikk/ikoner.js';
import { $, esc } from '../grensesnitt/hjelpere.js';
import { sfx } from '../grensesnitt/lyd.js';
import { toast } from '../grensesnitt/varsler.js';
import { S } from '../lagring/lagring.js';

export const UPG = [
  {
    id: 'funds',
    n: 'Innkjøpsavtale',
    d: '+10 % budsjett i kampanjen og fremstøt.',
    c: 4,
    ic: 'coin',
  },
  {
    id: 'prod',
    n: 'Effektiv produksjon',
    d: '+15 % fabrikktid.',
    c: 3,
    ic: 'gear',
  },
  {
    id: 'chips',
    n: 'Brikkeavtale',
    d: '+1 avansert brikke.',
    c: 3,
    ic: 'chip',
  },
  {
    id: 'bat',
    n: 'Bedre batterier',
    d: '+20 % flytid for alle dine droner.',
    c: 3,
    ic: 'bat',
  },
  {
    id: 'acc',
    n: 'Bedre målsøking',
    d: '+4 prosentpoeng presisjon for alle dine droner.',
    c: 4,
    ic: 'aim',
  },
  {
    id: 'jam',
    n: 'Herdet radio',
    d: 'Fiendens jammere når 25 % kortere mot dine radiodroner.',
    c: 4,
    ic: 'radio',
  },
  {
    id: 'base',
    n: 'Forsterket base',
    d: 'Basen din tåler 25 % mer.',
    c: 3,
    ic: 'base',
  },
  {
    id: 'cmd',
    n: 'Ekstra ordre',
    d: 'Én ekstra ordre i hver kamp.',
    c: 3,
    ic: 'flag',
  },
];
export function points() {
  const stars = Object.values(S.stars).reduce((a, b) => a + b, 0),
    ach = Object.keys(S.ach).length,
    spent = UPG.filter((u) => S.up[u.id]).reduce((a, u) => a + u.c, 0);
  return {
    stars,
    ach,
    spent,
    free: stars + ach - spent,
  };
}
export function canBuy() {
  const p = points();
  return UPG.some((u) => !S.up[u.id] && u.c <= p.free);
}
export function renderResearch() {
  const p = points();
  let h = `<h2>Forskning</h2><div class="pts"><span class="num">${p.free}</span><span>forskningspoeng ledig</span></div>
 <p class="muted" style="margin:0">Du tjener ett poeng per stjerne i kampanjen (${p.stars} nå) og ett per utmerkelse (${p.ach} nå). Brukt så langt: ${p.spent}. Forskningen gjelder i kampanjen og i fremstøt. Fri kamp bruker ingen forskning, så der kan du sammenligne rent.</p>
 <div class="upgs">${UPG.map((u) => {
   const dn = !!S.up[u.id];
   return `<div class="upg ${dn ? 'done' : ''}">${ICO[u.ic]}<b>${u.n}</b><p>${u.d}</p><div class="act">${dn ? '<span class="muted" style="font-size:13px">Ferdig forsket</span>' : `<button class="ghost sm" data-act="upg" data-v="${u.id}" ${p.free >= u.c ? '' : 'disabled'} style="width:100%">Forsk · ${u.c} poeng</button>`}</div></div>`;
 }).join('')}</div>`;
  if (p.spent)
    h += `<button class="linkbtn" data-act="respec" style="margin-top:10px">Tilbakestill forskningen og få poengene igjen</button>`;
  $('research').innerHTML = h;
}
export function renderSyn() {
  const n = Object.keys(S.syn || {}).length;
  $('syncard').innerHTML =
    `<h2>Kombinasjoner</h2><p class="muted" style="margin:0">${n} av ${SYN.length} oppdaget. Noen modulkombinasjoner gir en ekstra fordel for dine droner. Gåtene hinter om hva som skal til. Du oppdager dem ved å bygge dem i verkstedet.</p><div class="syns">${SYN.map((x) => (S.syn[x.id] ? `<div class="synj got"><b>★ ${x.n}</b>${esc(x.d)}</div>` : `<div class="synj"><b>???</b>${esc(x.h)}</div>`)).join('')}</div>`;
}
export function discover() {
  S.syn = S.syn || {};
  for (const d of S.designs)
    for (const x of synOf(d.m))
      if (!S.syn[x.id]) {
        S.syn[x.id] = 1;
        toast('Ny kombinasjon: ' + x.n, x.d);
        sfx('cmd', 500, 1);
      }
  const n = Object.keys(S.syn).length;
  if (n >= 4) award('syn4');
  if (n >= SYN.length) award('syn8');
}
