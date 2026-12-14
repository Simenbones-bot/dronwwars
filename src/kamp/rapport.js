/**
 * Etterrapporten: lærdom, styrke over tid og tabellen over alle enheter.
 */

import { ALLDEF } from '../fabrikk/forsvar.js';
import { defSVG, droneSVG } from '../grafikk/tegninger.js';
import { $, esc, fmt, mmss } from '../grensesnitt/hjelpere.js';
import { B, hiliteFra, replay, RI, starsFor } from './kamp.js';
import { actsHtml } from './kontroller.js';
import { WX } from './vaer.js';
import { op, partLvl, PLANNAVN } from '../kampanje/kampanje.js';
import { BEATS, COUNTER, planOf } from './simulering.js';
import { role } from '../verksted/verksted.js';
import { mkTxt, sig, verdict } from '../verksted/versjoner.js';
import { ADD, addsOf, isSub, needLvl, nSlots, part } from '../verksted/deler.js';
import { S } from '../lagring/lagring.js';

function lessons() {
  const me = B.st[0],
    foe = B.st[1],
    L = [],
    F = B.fleets[0];
  const p0 = planOf(B, 0),
    p1 = planOf(B, 1);
  if (p0 && p1 && BEATS[p1] === p0)
    L.push([
      `Fienden valgte ${PLANNAVN[p1][0].toLowerCase()}, som slår ${PLANNAVN[p0][0].toLowerCase()}. ${PLANNAVN[COUNTER[p1]][0]} slår ${PLANNAVN[p1][0].toLowerCase()}, og en formasjon på flanken kan redde en plan som ikke passet.`,
      { plan: COUNTER[p1] },
    ]);
  else if (p0 && p1 && BEATS[p0] === p1)
    L.push(
      `Planen din, ${PLANNAVN[p0][0].toLowerCase()}, slo fiendens ${PLANNAVN[p1][0].toLowerCase()}. Dronene dine traff bedre i kampene mellom droner.`,
    );
  const jam = me.designs.reduce((a, d) => a + d.jam, 0);
  if (jam > 8)
    L.push([
      `Radiostyrte droner var jammet i til sammen ${Math.round(jam)} sekunder. Fiber eller autonom styring tåler jamming, men koster mer.`,
      fixPart(worst('jam'), 'link', ['fiber', 'auto']),
    ]);
  const bat = me.designs.reduce((a, d) => a + d.bat, 0);
  if (bat)
    L.push([
      `${bat} droner gikk tom for batteri. Tunge design med svak motor har kort flytid. Logistikk teller.`,
      fixAdd(worst('bat'), 'bat'),
    ]);
  if (foe.defs.area.kills >= 4)
    L.push(
      `Fiendens områdeluftvern tok ${foe.defs.area.kills} droner. Tette svermer er sårbare for sprengladninger.`,
    );
  if (foe.defs.point.kills >= 4)
    L.push(
      `Punktforsvaret tok ${foe.defs.point.kills} droner. Det sliter når mange kommer samtidig, men vinner mot få.`,
    );
  if (
    F.designs.some(
      (d) => d.m.link === 'fiber' && d.m.weapon === 'kami' && (planOf(B, 0) || d.order) !== 'hunt',
    ) &&
    B.base[1].hp >= B.base[1].maxhp * 0.97
  )
    L.push(
      'Fiberkablene rekker ikke frem til fiendens base. Fiberdroner egner seg mot fremskutte mål og forsvar.',
    );
  const bmb = me.designs.filter((d, i) => F.designs[i].m.weapon === 'bomb' && d.built >= 2);
  if (bmb.length && bmb.every((d) => !d.dmg))
    L.push([
      'Bombeflyene nådde aldri frem til målene. Mett luftvernet med billige kamikaze først, eller gi dem fiberstyring mot EK-master.',
      fixPart(me.designs.indexOf(bmb[0]), 'link', ['fiber']),
    ]);
  const eb = B.ev.filter(
    (e) => e.k === 'kill' && e.s === 1 && e.aw === 'bomb' && e.vk === 'def',
  ).length;
  if (eb)
    L.push(
      `Fiendens bombefly slo ut ${eb} av forsvarsverkene dine. Jaktdroner og avskjærere tar dem før de når frem.`,
    );
  // Design som ble skutt ned av fiendens droner uten å ha panser.
  if (B.dd) {
    const av = {};
    for (const x of B.dd)
      if (x.s === 0 && x.k === 'drone' && ['mg', 'intc'].includes(x.aw))
        av[x.di] = (av[x.di] || 0) + 1;
    const di = Object.keys(av)
      .map(Number)
      .filter((i) => av[i] >= 4 && F.designs[i] && F.designs[i].m.armor === 'none')
      .sort((a, b) => av[b] - av[a])[0];
    if (di != null)
      L.push([
        `Fiendens kanoner og avskjærere skjøt ned ${av[di]} ${me.designs[di].name}. Lett panser gjør dem tøffere for litt mer vekt.`,
        fixPart(di, 'armor', ['light']),
      ]);
  }
  const ml = B.res.lostValue[0],
    fl = B.res.lostValue[1];
  if (ml > fl * 1.8 && fl > 0)
    L.push(
      `Du brukte ${(ml / fl).toFixed(1).replace('.', ',')} kr for hver krone fienden tapte. Dyrt tap for så lite effekt.`,
    );
  else if (fl > ml * 1.8 && ml > 0)
    L.push(
      `Fienden tapte ${(fl / ml).toFixed(1).replace('.', ',')} kr for hver krone du tapte. God kostnadsbalanse.`,
    );
  const eff = me.designs
    .filter((d) => d.built && d.kills)
    .map((d) => ({
      n: d.name,
      v: (d.cost * (d.lost + d.used)) / d.kills,
      k: d.kills,
    }))
    .sort((a, b) => a.v - b.v)[0];
  if (eff)
    L.push(
      eff.v === 0
        ? `${eff.n} ødela ${eff.k} mål uten å tape en eneste drone.`
        : `Mest kostnadseffektiv: ${eff.n}, med ${fmt(eff.v)} kr i tap per ødelagt mål.`,
    );
  const idle = me.designs.filter((d) => d.built >= 2 && !d.kills && !d.dmg);
  if (idle.length)
    L.push(
      `${idle.map((d) => d.name).join(' og ')} gjorde ingen skade. Se på ordre, sensor og styring.`,
    );
  if (!L.length) L.push('Jevn kamp. Se tabellen for hvilke design som bar seieren.');
  return L.slice(0, 5).map((x) => (Array.isArray(x) ? x : [x, null]));
}
/** Designet (indeks i kampen) med mest av et tall, for eksempel jammet tid. */
function worst(k) {
  const D = B.st[0].designs;
  let bi = -1;
  D.forEach((d, i) => {
    if (d[k] > 0 && (bi < 0 || d[k] > D[bi][k])) bi = i;
  });
  return bi;
}
/** Designet i verkstedet som kjempet som nr. i, hvis det fortsatt er likt. */
function liveDesign(i) {
  if (RI.replay || RI.practice || i < 0) return -1;
  const fd = B.fleets[0].designs[i],
    d = fd && S.designs[fd.src];
  return d && d.name === fd.name && sig(d.m) === sig(fd.m) ? fd.src : -1;
}
/** Forslag om å bytte en del: den første som er åpen og ikke montert alt. */
function fixPart(i, c, ks) {
  const j = liveDesign(i);
  if (j < 0) return null;
  const d = S.designs[j];
  if (isSub(d.m)) return null;
  const k = ks.find((k) => d.m[c] !== k && needLvl(c, k) <= partLvl());
  return k ? { i: j, c, k } : null;
}
/** Forslag om en tilleggsdel, når det er et ledig festepunkt. */
function fixAdd(i, k) {
  const j = liveDesign(i);
  if (j < 0) return null;
  const d = S.designs[j],
    a = addsOf(d.m);
  if (isSub(d.m) || a.length >= nSlots(d.m.frame) || a.filter((x) => x === k).length >= 2)
    return null;
  return needLvl('add', k) <= partLvl() ? { i: j, c: 'add', k } : null;
}
const FIXNAVN = {
  'link.fiber': 'fiberstyring',
  'link.auto': 'autonom styring',
  'armor.light': 'lett panser',
  'add.bat': 'ekstra batteri',
};
/** Teksten på knappen for et forslag. */
function fixTxt(f) {
  if (f.plan) return `Bruk «${PLANNAVN[f.plan][0]}» neste gang`;
  const d = S.designs[f.i],
    n = FIXNAVN[f.c + '.' + f.k] || (f.c === 'add' ? ADD[f.k].n : part(f.c, f.k).n).toLowerCase();
  return `Prøv ${n} på ${d.name}`;
}
/** Knappen som gjør forslaget. Lagres i FIX, så klikket vet hva som skal skje. */
export let FIX = [];
function fixBtn(f) {
  if (!f) return '';
  FIX.push(f);
  return `<button class="ghost sm fix" data-act="fix" data-i="${FIX.length - 1}">${esc(fixTxt(f))}</button>`;
}
function finding() {
  const T = B.trace;
  if (T.length < 2) return 'Styrke over tid';
  const lead = (v) => (v[0] > v[1] * 1.05 ? 0 : v[1] > v[0] * 1.05 ? 1 : -1);
  const end = lead(T[T.length - 1].v);
  let cross = null;
  for (let i = 1; i < T.length; i++) {
    const a = lead(T[i - 1].v),
      b = lead(T[i].v);
    if (b !== -1 && b !== a)
      cross = {
        t: T[i].t,
        s: b,
      };
  }
  const who = (s) => (s ? 'Fienden' : 'Du');
  if (end === -1) return 'Styrkene var jevne til slutt';
  if (!cross || cross.t < 3) return `${who(end)} hadde overtaket hele kampen`;
  return `${who(end)} tok overtaket etter ${mmss(cross.t)}`;
}
/* Dødskartet: hvor dronene dine falt, og hva som tok dem. */
const ARSAK = [
  ['luftvern', 'Luftvern', 'var(--red)'],
  ['droner', 'Fiendens droner', 'var(--warm)'],
  ['batteri', 'Tomt batteri', 'var(--mute)'],
  ['basen', 'Basen', 'var(--ink)'],
];
const arsak = (aw) =>
  aw === 'bat' ? 'batteri' : aw === 'base' ? 'basen' : ALLDEF[aw] ? 'luftvern' : 'droner';
/** Hvilket design dødskartet viser: -1 er alle. */
let DDSEL = -1,
  DDB = null;
export function setDDSEL(v) {
  return (DDSEL = v);
}
const SONE = ['nær basen din', 'midt på kartet', 'nær fiendens base'];
function deathMap() {
  if (!B.dd) return '';
  if (DDB !== B) {
    DDB = B;
    DDSEL = -1;
  }
  const W = B.W,
    H = B.H,
    F = B.fleets[0].designs;
  if (DDSEL >= F.length) DDSEL = -1;
  const mine = B.dd.filter((x) => x.s === 0 && x.k === 'drone' && (DDSEL < 0 || x.di === DDSEL)),
    foe = B.dd.filter((x) => x.s === 1);
  const n = {};
  for (const x of mine) n[arsak(x.aw)] = (n[arsak(x.aw)] || 0) + 1;
  // Den vanligste årsaken og hvor på kartet den slo til.
  const top = ARSAK.filter(([k]) => n[k]).sort((a, b) => n[b[0]] - n[a[0]])[0];
  let txt = mine.length ? '' : 'Ingen av disse dronene ble skutt ned.';
  if (top) {
    const z = [0, 0, 0];
    for (const x of mine) if (arsak(x.aw) === top[0]) z[Math.min(2, Math.floor((x.x / W) * 3))]++;
    const zi = z.indexOf(Math.max(...z));
    txt = `${n[top[0]]} av ${mine.length} tap kom fra ${top[1].toLowerCase()}, flest ${SONE[zi]}.`;
  }
  const r = W / 90,
    sea = B.sea
      ? `<rect x="0" y="${B.sea}" width="${W}" height="${H - B.sea}" fill="var(--river)"/>`
      : '';
  const bases = B.base
    .map(
      (b, s) =>
        `<rect x="${b.x - r * 1.6}" y="${b.y - r * 1.6}" width="${r * 3.2}" height="${r * 3.2}" rx="${r / 2}" fill="${s ? 'var(--red)' : 'var(--blue)'}" opacity=".85"/>`,
    )
    .join('');
  const dots = foe
    .map((x) => `<circle cx="${x.x}" cy="${x.y}" r="${r * 0.55}" fill="var(--red)" opacity=".35"/>`)
    .join('');
  const xs = mine
    .map((x) => {
      const c = ARSAK.find(([k]) => k === arsak(x.aw))[2];
      return `<path d="M${x.x - r} ${x.y - r}L${x.x + r} ${x.y + r}M${x.x + r} ${x.y - r}L${x.x - r} ${x.y + r}" stroke="${c}" stroke-width="${r * 0.55}" stroke-linecap="round"/>`;
    })
    .join('');
  const pick =
    F.length > 1
      ? `<div class="ddsel" role="group" aria-label="Vis tap for"><button data-act="ddsel" data-i="-1" aria-pressed="${DDSEL < 0}">Alle</button>${F.map((d, i) => `<button data-act="ddsel" data-i="${i}" aria-pressed="${DDSEL === i}">${esc(d.name)}</button>`).join('')}</div>`
      : '';
  const leg = ARSAK.filter(([k]) => n[k])
    .map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${n[k]}</span>`)
    .join('');
  return `<div class="ddmap"><h3>Hvor dronene dine falt</h3><p class="muted">${esc(txt)}</p>${pick}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(txt)}"><rect width="${W}" height="${H}" fill="var(--map)"/>${sea}${bases}${dots}${xs}</svg><div class="ddleg">${leg}<span><i class="foe"></i>Fiendens tap ${foe.length}</span></div></div>`;
}
/** Hvordan nye versjoner av designene gjorde det, for design som nettopp fikk en ny Mk. */
function verLines() {
  if (RI.replay || RI.practice) return '';
  const L = [];
  for (const fd of B.fleets[0].designs) {
    const d = S.designs[fd.src];
    if (!fd.mk || fd.mk < 2 || !d || d.name !== fd.name) continue;
    const v = verdict(d);
    if (v) L.push(`${d.name}: ${v}`);
  }
  return L.length
    ? `<h3 style="font-size:18px;margin:14px 0 6px">Versjoner</h3><ul class="lessons">${L.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
    : '';
}
export function renderReport() {
  if (!B || !B.res) {
    $('reportCard').innerHTML =
      `<div class="empty"><h2>Ingen kamp ennå</h2><p class="muted">Etterrapporten kommer her når du har kjempet en kamp.</p><button class="go" data-act="tab" data-v="kamp" style="width:auto;padding:10px 24px">Til kampen</button></div>`;
    return;
  }
  FIX = [];
  const r = B.res,
    me = B.st[0],
    foe = B.st[1],
    o = op(),
    camp = !RI.practice && RI.mode === 'camp';
  const t = r.winner === 0 ? ['Seier', 'win'] : r.winner === 1 ? ['Tap', 'loss'] : ['Uavgjort', ''];
  const how =
    r.how === 'base'
      ? r.winner === 0
        ? 'Fiendens base er ødelagt.'
        : 'Basen din er ødelagt.'
      : r.how === 'tom'
        ? (r.winner === 0
            ? 'Fienden gikk tom for droner mens basen din sto.'
            : 'Du gikk tom for droner mens fiendens base sto.') +
          (r.winner === 0 && r.base[1] >= 1
            ? ' Fiendens base ble ikke skadet, så seieren gir høyst én stjerne.'
            : '')
        : r.how === 'skade'
          ? 'Avgjort på skade mot basene.'
          : r.how === 'tap'
            ? 'Ingen base falt. Avgjort på verdien hver side tapte.' +
              (r.winner === 0 && r.base[1] >= 1
                ? ' Fiendens base ble ikke skadet, så seieren gir høyst én stjerne.'
                : '')
            : 'Ingen side fikk et klart overtak.';
  const ml = r.lostValue[0],
    fl = r.lostValue[1],
    stars = starsFor(r);
  const rows = (st, F, cls, col) =>
    st.designs
      .map((d, i) => {
        const m = F.designs[i].m;
        return `<tr class="${cls}"><td><div>${droneSVG(m, col)}<span>${esc(d.name)}${F.designs[i].mk ? ' ' + mkTxt(F.designs[i].mk) : ''} <span class="muted">${esc(role(m).toLowerCase())}</span></span></div></td><td>${d.built}</td><td>${d.lost}</td><td>${d.used}</td><td>${d.ret}</td><td>${Math.round(d.jam)}</td><td>${d.kills}</td><td>${fmt(d.dmg)}</td><td>${d.kills ? fmt((d.cost * (d.lost + d.used)) / d.kills) : '–'}</td></tr>`;
      })
      .join('') +
    Object.keys(st.defs)
      .filter((k) => st.defs[k].built)
      .map(
        (k) =>
          `<tr class="${cls}"><td><div>${defSVG(k)}<span>${ALLDEF[k].n}</span></div></td><td>${st.defs[k].built}</td><td>${st.defs[k].lost}</td><td>–</td><td>–</td><td>–</td><td>${st.defs[k].kills}</td><td>${fmt(st.defs[k].dmg)}</td><td>–</td></tr>`,
      )
      .join('');
  const title = RI.practice
    ? 'Øvelse · ' + RI.label
    : 'Etterrapport · ' +
      (RI.mode === 'endless'
        ? 'Fremstøt runde ' + RI.round
        : RI.mode === 'free'
          ? 'Fri kamp'
          : RI.mode === 'daily'
            ? 'Dagens oppdrag'
            : o.n) +
      (RI.replay ? ' · reprise' : '') +
      (B.wx !== 'klar' ? ' · ' + WX[B.wx].n.toLowerCase() : '');
  let h = `<div class="verdict"><div><p class="opno">${esc(title)}</p><h2 class="${t[1]}">${t[0]}</h2>
  ${(camp || (RI.mode === 'daily' && !RI.practice)) && r.winner === 0 ? `<div class="stars" aria-label="${stars} av 3 stjerner">${'<i>★</i>'.repeat(stars)}${'★'.repeat(3 - stars)}</div><p class="muted" style="margin:4px 0 0">Én stjerne for seier, to hvis basen din har minst halvparten igjen, tre hvis fienden i tillegg tapte minst 1,5 ganger så mye som deg. Fiendens base må være skadet for å få mer enn én.</p>` : ''}
  <p style="margin:8px 0 0">${how}</p>
  <div class="figs"><div class="fig"><div class="num">${mmss(r.t)}</div><span>Kampens lengde</span></div>
  <div class="fig"><div class="num">${fmt(ml)} kr</div><span>Dine tap</span></div><div class="fig"><div class="num">${fmt(fl)} kr</div><span>Fiendens tap</span></div>
  <div class="fig"><div class="num">${Math.round(r.base[0] * 100)} / ${Math.round(r.base[1] * 100)} %</div><span>Basene, deg / fiende</span></div></div></div>
  <div><h3 style="font-size:22px;margin-bottom:10px">Lærdom</h3><ul class="lessons">${lessons()
    .map(([l, f]) => `<li>${esc(l)}${fixBtn(f)}</li>`)
    .join('')}</ul>${verLines()}</div></div>
  ${deathMap()}
  <div class="chartbox"><h3>${esc(finding())}</h3><p class="muted" style="margin:2px 0 0">Verdien av styrken hver side hadde igjen, i luften, i kø og på bakken. Stiplede linjer er ordrer og reserver: blå er dine, røde er fiendens.</p><div class="chart" id="chart"></div></div>
  <div class="scroll"><table><thead><tr><th>Enhet</th><th>Bygd</th><th>Tapt</th><th>Brukt</th><th>Hjem</th><th>Jammet s</th><th>Drap</th><th>Skade</th><th>Kr per drap</th></tr></thead><tbody>${rows(me, B.fleets[0], 'me', 'var(--blue)')}${rows(foe, B.fleets[1], 'foe', 'var(--red)')}</tbody></table></div>
  <p class="muted" style="margin:8px 0 0">Brukt betyr at kamikazedronen detonerte. Hjem betyr avskjærere og bombefly som returnerte tomme. Kr per drap regner tapt og brukt materiell.</p>
  <div class="acts">${actsHtml(r)}${replay && hiliteFra(replay.moms) >= 0 ? '<button class="ghost" data-act="hilite">Se høydepunktet</button>' : ''}<button class="ghost" data-act="replay">Se kampen igjen</button><button class="ghost" data-act="tab" data-v="verksted">Til designverkstedet</button></div>`;
  $('reportCard').innerHTML = h;
  chartObs.disconnect();
  chartObs.observe($('chart'));
  drawChart();
}
const chartObs = new ResizeObserver(() => drawChart());
export function drawChart() {
  const el = $('chart');
  if (!el || !B || !B.trace) return;
  const Wd = el.clientWidth,
    Hd = el.clientHeight;
  if (!Wd) return;
  const T = B.trace,
    tm = Math.max(5, T[T.length - 1].t),
    vm = Math.max(...T.map((p) => Math.max(p.v[0], p.v[1])), 100);
  const ml = Wd < 480 ? 42 : 56,
    mr = Wd < 480 ? 54 : 70,
    mt = 10,
    mb = 24,
    x = (t) => ml + ((Wd - ml - mr) * t) / tm,
    y = (v) => mt + (Hd - mt - mb) * (1 - v / vm);
  const step = tm > 90 ? 30 : tm > 40 ? 15 : tm > 15 ? 5 : 2,
    yt = [0, vm / 2, vm].map((v) => Math.round(v / 100) * 100);
  let s = `<svg viewBox="0 0 ${Wd} ${Hd}" role="img" aria-label="Styrke over tid for begge sider">`;
  yt.forEach((v) => {
    s += `<line x1="${ml}" x2="${Wd - mr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${ml - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--mute)">${fmt(v)}</text>`;
  });
  for (let t = 0; t <= tm; t += step)
    s += `<text x="${x(t)}" y="${Hd - 6}" text-anchor="middle" font-size="12" fill="var(--mute)">${mmss(t)}</text>`;
  [
    [0, 'var(--blue)', 'Du'],
    [1, 'var(--red)', 'Fienden'],
  ].forEach(([i, col, lb]) => {
    const d = T.map(
      (p, k) => (k ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v[i]).toFixed(1),
    ).join('');
    const L = T[T.length - 1];
    s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="${x(L.t)}" cy="${y(L.v[i])}" r="4" fill="${col}"/>`;
    const ly = y(L.v[i]) + (i === 0 ? (L.v[0] >= L.v[1] ? -8 : 14) : L.v[1] > L.v[0] ? -8 : 14);
    s += `<text x="${x(L.t) + 8}" y="${ly}" font-size="13" font-weight="600" fill="${col}" style="paint-order:stroke;stroke:var(--panel);stroke-width:4px">${lb}</text>`;
  });
  B.ev
    .filter((e) => (e.k === 'cmd' && e.c !== 'form') || e.k === 'res')
    .slice(0, 12)
    .forEach((e, i) => {
      const X = x(e.t),
        col = e.s ? 'var(--red)' : 'var(--blue)',
        lb =
          e.k === 'res'
            ? 'Reserve'
            : {
                focus: 'Mål',
                regroup: 'Retrett',
                charge: 'Angrep',
                pulse: 'EK-puls',
              }[e.c] || '';
      s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${mt}" y2="${Hd - mb}" stroke="${col}" stroke-dasharray="3 3" opacity=".75"/><text x="${(X + 3).toFixed(1)}" y="${mt + 10 + (i % 3) * 13}" font-size="11" font-weight="600" fill="${col}" style="paint-order:stroke;stroke:var(--panel);stroke-width:3px">${lb}</text>`;
    });
  el.innerHTML = s + '</svg>';
}
