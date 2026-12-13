/**
 * Dagens oppdrag: samme oppdrag for alle hver dag, med regel, forsøk og rekke.
 */

import { toast } from '../grensesnitt/varsler.js';
import { starTxt } from './kampanje.js';
import { daily } from './operasjoner.js';
import { S } from '../lagring/lagring.js';

const MONTHS = [
  'januar',
  'februar',
  'mars',
  'april',
  'mai',
  'juni',
  'juli',
  'august',
  'september',
  'oktober',
  'november',
  'desember',
];
export const dkeyOf = (d) =>
  d.getFullYear() +
  '-' +
  String(d.getMonth() + 1).padStart(2, '0') +
  '-' +
  String(d.getDate()).padStart(2, '0');
export const dkey = () => dkeyOf(new Date());
let DCACHE = null;
export function dgen() {
  const k = dkey();
  if (!DCACHE || DCACHE.k !== k) {
    const d = new Date();
    DCACHE = {
      k,
      x: daily(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()),
    };
  }
  return DCACHE.x;
}
export function dstate() {
  const k = dkey();
  S.daily = S.daily || {};
  if (S.daily.key !== k) {
    S.daily.key = k;
    S.daily.tries = 0;
    S.daily.best = 0;
    S.daily.won = false;
  }
  return S.daily;
}
export function dailyOp() {
  const x = dgen();
  return {
    n: 'Operasjon ' + x.code,
    budget: x.budget,
    hours: x.hours,
    chips: x.chips,
    daily: true,
    wx: x.wx,
    brief:
      'Samme oppdrag for alle som spiller i dag. Forskningen din står over, så alle stiller likt.',
    intel: ['Fienden ligner mest på «' + x.docName + '».'],
  };
}
export const dlabel = () => {
  const d = new Date();
  return d.getDate() + '. ' + MONTHS[d.getMonth()];
};
export function untilMidnight() {
  const d = new Date(),
    m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1),
    mins = Math.max(1, Math.round((m - d) / 60000));
  return Math.floor(mins / 60) + ' t ' + (mins % 60) + ' min';
}
export function shareDaily() {
  const x = dgen(),
    ds = dstate(),
    txt = `Dronefabrikken · Dagens oppdrag ${dlabel()}\nOperasjon ${x.code} · regel: ${x.rn}\n${ds.best ? starTxt(ds.best) : 'Ikke løst ennå'} · ${ds.tries} forsøk${S.daily.streak > 1 && ds.won ? ' · ' + S.daily.streak + ' dager på rad' : ''}`;
  shareText(txt);
}
/** Deler tekst med telefonens delingsmeny, ellers kopieres den. */
export function shareText(txt) {
  const ok = () => toast('Kopiert', 'Lim inn resultatet der du vil dele det.'),
    bad = () => toast('Kunne ikke kopiere', txt.replace(/\n/g, ' · '));
  // Telefonens delingsmeny når den finnes, ellers utklippstavlen.
  if (navigator.share) {
    navigator.share({ text: txt }).catch((e) => {
      if (e && e.name !== 'AbortError') navigator.clipboard.writeText(txt).then(ok, bad);
    });
    return;
  }
  try {
    navigator.clipboard.writeText(txt).then(ok, bad);
  } catch (e) {
    bad();
  }
}
