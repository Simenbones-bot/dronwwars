/**
 * Fabrikken: bestilling av droner og bakkeforsvar innenfor budsjett, fabrikktid
 * og brikker, og kortet «Din styrke» i kampfanen.
 */

import { ALLDEF, DEF, SEADEF, totals } from './forsvar.js';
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
    : 'Ingen av dronene i ordre kan skade fiendens base. Jammere, speidere og avskjærere trenger følge av kamikaze, maskinkanon eller bombefly. Uten dem kan du høyst få én stjerne.';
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

export function renderOrders() {
  const c = check();
  let h = `<h2>Produksjon</h2><p class="muted" style="margin:-4px 0 4px">Bestill antall av hvert design. Bare design med antall over null blir med i kampen.</p>`;
  h += S.designs
    .map((d, i) => {
      const st = stats(d.m);
      if (!complete(d.m))
        return `<div class="line">${droneSVG(d.m, 'var(--blue)')}<div><div class="nm">${esc(d.name)}</div><small>${role(d.m)}</small></div><div class="qty"><button class="ghost sm" data-act="tab" data-v="verksted">Fullfør i verkstedet</button></div></div>`;
      return `<div class="line">${droneSVG(d.m, 'var(--blue)')}<div><div class="nm">${esc(d.name)} <span class="muted" style="font-weight:400">${role(d.m)}</span></div><small>${st.cost} kr · ${st.time} t${st.chips ? ' · ' + st.chips + ' brikke' + (st.chips > 1 ? 'r' : '') : ''} per stk${d.count ? ` · sum ${fmt(st.cost * d.count)} kr` : ''}</small></div><div class="qty"><button class="ghost sm rsv" data-act="rsv" data-i="${i}" aria-pressed="${!!d.reserve}" title="Holdes igjen ved basen til du sender den, eller automatisk etter 45 sekunder">Reserve</button><button class="ghost sm" data-act="max" data-i="${i}" title="Fyll med det som er igjen av ressursene">Maks</button><div class="step"><button data-act="qty" data-i="${i}" data-v="-1" aria-label="Færre ${esc(d.name)}">−</button><output>${d.count}</output><button data-act="qty" data-i="${i}" data-v="1" aria-label="Flere ${esc(d.name)}">+</button></div></div></div>`;
    })
    .join('');
  h += `<p class="muted" style="margin:10px 0 0;font-size:13px"><b>Reserve:</b> design merket som reserve venter ved basen til du sender dem i kampen ${TOUCH ? 'med knappen «Send reserven»' : 'med tast R'}, eller automatisk etter 45 sekunder. Da kan du slå til samlet når fienden har brukt kreftene sine.</p>`;
  h += `<div class="acts" style="margin-top:12px"><button class="ghost sm" data-act="tab" data-v="verksted">Endre design i verkstedet</button><button class="ghost sm" data-act="clear">Nullstill ordre</button><button class="ghost sm" data-act="undo" ${HIST.length ? '' : 'disabled'}>Angre</button></div>`;
  $('orders').innerHTML = h;
}
export function renderFabSide() {
  const c = check(),
    o = limits();
  const mt = (lbl, v, max, unit, over) =>
    `<div class="meter ${over ? 'over' : ''}"><div class="row"><span>${lbl}</span><b>${fmt(v)} / ${fmt(max)} ${unit}</b></div><div class="tr"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></div></div>`;
  let h = `<h2>Ressurser</h2><div class="meters">${mt('Budsjett', c.t.credits, o.budget, 'kr', c.over.c)}${mt('Fabrikktid', c.t.hours, o.hours, 't', c.over.h)}${mt('Avanserte brikker', c.t.chips, o.chips, '', c.over.ch)}</div>`;
  if (upOn() && (S.up.funds || S.up.prod || S.up.chips))
    h += `<p class="muted" style="margin:-8px 0 8px;font-size:13px">Grensene inkluderer forskningen din.</p>`;
  if (S.ic && S.ic.key === opKey())
    h += `<p class="muted" style="margin:-8px 0 8px;font-size:13px">80 kr er brukt på etterretning.</p>`;
  h += `<p class="muted">${c.t.drones} droner i ordre. ${c.over.ch ? 'Brikker er flaskehalsen: radar, autonomi, jammere og noen forsvar krever dem.' : c.over.h ? 'Fabrikken rekker ikke å bygge alt. Enklere design går raskere.' : c.over.c ? 'Over budsjett.' : 'Ubrukte ressurser går tapt.'}</p>`;
  if (c.lk) h += `<p class="warn">${esc(c.lk)}</p>`;
  const nh = noHarm(fleet());
  if (nh) h += `<p class="warn">${esc(nh)}</p>`;
  if (S.op === DAILY) {
    const x = dgen();
    h += `<div class="rulebox"><b>Dagens regel: ${esc(x.rn)}</b><span>${c.rv ? esc(c.rv) : esc(x.rd)}</span></div>`;
  }
  h += `<p class="sect">Bakkeforsvar ved egen base</p>`;
  h += defKeys()
    .map((k) => {
      const D = ALLDEF[k];
      return `<div class="line">${defSVG(k)}<div><div class="nm">${D.n}</div><small>${D.c} kr · ${D.t} t${D.ch ? ' · 1 brikke' : ''}. ${esc(D.d)}</small></div><div class="step"><button data-act="def" data-k="${k}" data-v="-1" aria-label="Færre ${D.n}">−</button><output>${S.defs[k] || 0}</output><button data-act="def" data-k="${k}" data-v="1" aria-label="Flere ${D.n}">+</button></div></div>`;
    })
    .join('');
  h += `<div style="margin-top:16px"><button class="go" data-act="start" ${c.ok && mode !== 'run' && mode !== 'ending' ? '' : 'disabled'}>Start kamp</button></div>`;
  $('fabside').innerHTML = h;
}
