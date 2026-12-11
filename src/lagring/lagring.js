/**
 * Spillets lagrede tilstand (S), lagring i localStorage, oppgradering av gamle
 * lagringer og angre-historikk. Nøkkelen må ikke endres, ellers mister
 * spillerne fremgangen sin.
 */

import { renderWork } from '../grensesnitt/faner.js';
import { DAILY } from '../kampanje/kampanje.js';
import { setTR, TR } from '../verksted/testbane.js';

export const KEY = 'dronefabrikken.v1';
export function fresh() {
  return {
    op: 0,
    unlocked: 1,
    sel: 0,
    designs: [
      {
        name: 'Hveps',
        m: {
          frame: 'lite',
          motor: 'eco',
          sensor: 'cam',
          link: 'radio',
          armor: 'none',
          weapon: 'kami',
        },
        order: 'attack',
        count: 9,
      },
      {
        name: 'Falk',
        m: {
          frame: 'mid',
          motor: 'std',
          sensor: 'th',
          link: 'radio',
          armor: 'light',
          weapon: 'mg',
        },
        order: 'hunt',
        count: 4,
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
  if (S.op > DAILY) S.op = 0;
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
  if (S.ic === undefined) S.ic = null;
  if (!S.syn) S.syn = {};
  if (!S.run.aug) S.run.aug = {};
  if (S.run.loot == null) S.run.loot = 0;
  if (S.run.offer === undefined) S.run.offer = null;
}
