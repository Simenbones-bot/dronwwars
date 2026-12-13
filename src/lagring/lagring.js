/**
 * Spillets lagrede tilstand (S), lagring i localStorage, oppgradering av gamle
 * lagringer og angre-historikk. Nøkkelen må ikke endres, ellers mister
 * spillerne fremgangen sin.
 */

import { renderWork } from '../grensesnitt/faner.js';
import { DAILY, isC2 } from '../kampanje/kampanje.js';
import { blankM } from '../verksted/deler.js';
import { setTR, TR } from '../verksted/testbane.js';
import { sig } from '../verksted/versjoner.js';

export const KEY = 'dronefabrikken.v1';
export function fresh() {
  return {
    op: 0,
    unlocked: 1,
    // Hvor mange operasjoner i kampanje 2 som er åpne (0 til kampanje 1 er vunnet).
    unlocked2: 0,
    sel: 0,
    // Nye spillere får ingen ferdige droner: de starter med ett tomt skrog.
    designs: [
      {
        name: 'Min første drone',
        m: blankM(),
        order: 'attack',
        count: 0,
      },
    ],
    defs: {
      point: 0,
      area: 0,
      ew: 0,
    },
    prev: null,
    enemy: null,
    won: {},
    stars: {},
    revealed: {},
    wg: 3,
    wgRes: null,
    // Kampplanen spilleren velger før kampen, og den som ble brukt sist.
    plan: 'attack',
    lastPlan: null,
    last: null,
    sound: true,
    free: {
      foe: 1,
      size: 1,
      wx: 'klar',
    },
    intro: true,
    cmp: -1,
    test: {
      opp: 'e',
      bud: 800,
    },
    tab: 'kamp',
    up: {},
    ach: {},
    run: newRunObj(0),
    diff: 1,
    ic: null,
    wxWins: {},
    school: true,
    tut: {},
    daily: {},
    syn: {},
    // Nye spillere låser opp deler gjennom kampanjen (se UNLOCK i deler.js).
    allParts: false,
    // Grafikk: «auto» senker oppløsningen selv ved behov, «enkel» er alltid lav.
    gfx: 'auto',
  };
}
export function newRunObj(best) {
  return {
    round: 1,
    best: best || 0,
    seed: (Date.now() % 99991) + 1,
    prev: null,
    over: false,
    enemy: null,
    aug: {},
    loot: 0,
    offer: null,
  };
}
export let S = null;
export function setS(v) {
  return (S = v);
}
export let HIST = [];
export function setHIST(v) {
  return (HIST = v);
}
export function save() {
  S.ts = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
/* Fremgangen som en kode spilleren kan ta vare på og lime inn igjen, for
   eksempel før appen avinstalleres eller på en ny telefon. Koden er S som
   JSON, kodet med base64 og merket med «DF1.» foran. */
const CODE = 'DF1.';
export function saveCode() {
  const b = new TextEncoder().encode(JSON.stringify(S));
  let t = '';
  for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return CODE + btoa(t);
}
/** Leser en kode fra saveCode(). Gir null hvis koden ikke er gyldig. */
export function readCode(code) {
  try {
    const c = String(code || '').replace(/\s+/g, '');
    if (!c.startsWith(CODE)) return null;
    const t = atob(c.slice(CODE.length));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(t, (x) => x.charCodeAt(0))));
    return valid(o) ? o : null;
  } catch (e) {
    return null;
  }
}
export function valid(s) {
  return s && Array.isArray(s.designs) && s.designs.length && s.defs && typeof s.op === 'number';
}
export function snap() {
  HIST.push(
    JSON.stringify({
      d: S.designs,
      f: S.defs,
      s: S.sel,
    }),
  );
  if (HIST.length > 40) HIST.shift();
}
export function undo() {
  const h = HIST.pop();
  if (!h) return;
  const o = JSON.parse(h);
  S.designs = o.d;
  S.defs = o.f;
  S.sel = o.s;
  S.wgRes = null;
  setTR(null);
  save();
  renderWork();
}

export function migrate() {
  const f = fresh();
  for (const k of ['won', 'stars', 'revealed', 'free', 'test', 'up', 'ach', 'run', 'wxWins'])
    if (!S[k]) S[k] = f[k];
  for (const k of ['wg', 'sound', 'intro', 'cmp', 'tab', 'diff']) if (S[k] == null) S[k] = f[k];
  if (!S.free.wx) S.free.wx = 'klar';
  if (!S.plan) S.plan = 'attack';
  if (S.op > DAILY && !isC2(S.op)) S.op = 0;
  // Har spilleren alt vunnet kampanje 1, er første operasjon i kampanje 2 åpen.
  if (S.unlocked2 == null) S.unlocked2 = S.won[6] ? 1 : 0;
  if (!S.daily) S.daily = {};
  if (S.school == null) S.school = true;
  if (!S.tut) {
    S.tut = {};
    if (S.last || Object.keys(S.won).length) {
      S.tut.design = 1;
      S.tut.order = 1;
      S.tut.battle = 1;
    }
  }
  // Lagringer fra før delene ble låst, beholder alle deler.
  if (S.allParts == null) S.allParts = true;
  if (!S.gfx) S.gfx = 'auto';
  // Design som har kjempet før versjonene kom, får kampene sine som Mk I.
  for (const d of S.designs || [])
    if (d.rec && d.rec.b && !d.ver)
      d.ver = [{ mk: 1, sig: sig(d.m), b: d.rec.b, w: null, k: d.rec.k, l: d.rec.l, kr: null }];
  if (S.ic === undefined) S.ic = null;
  if (!S.syn) S.syn = {};
  if (!S.run.aug) S.run.aug = {};
  if (S.run.loot == null) S.run.loot = 0;
  if (S.run.offer === undefined) S.run.offer = null;
}
