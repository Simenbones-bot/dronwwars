/**
 * Utfordringskoder: en flåte (design, antall, forsvar og plan) med budsjett, vær
 * og seed, pakket som en kort kode eller lenke. En venn åpner koden og må slå
 * flåten med samme budsjett. Ingen server: alt ligger i koden. Ren logikk.
 */
import { DEF, totals } from '../fabrikk/forsvar.js';
import { PLANS } from '../kamp/simulering.js';
import { WX } from '../kamp/vaer.js';
import { CATS, MOD, ADD } from '../verksted/deler.js';

export const KODE = 'DFU1.';
const MAXD = 6;

/** Lager utfordringen fra flåten som kjempet. Undervannsdroner er ikke med. */
export function lagUtfordring(F, plan, lim, wx, seed) {
  return {
    v: 1,
    f: {
      designs: F.designs
        .filter((d) => MOD.frame[d.m.frame])
        .slice(0, MAXD)
        .map((d) => ({
          name: String(d.name).slice(0, 16),
          m: { ...d.m, add: Array.isArray(d.m.add) ? d.m.add.slice() : [] },
          count: d.count,
          order: d.order,
        })),
      defs: Object.fromEntries(Object.keys(DEF).map((k) => [k, F.defs[k] || 0])),
    },
    p: PLANS.includes(plan) ? plan : 'attack',
    b: lim.budget,
    h: lim.hours,
    c: lim.chips,
    wx: WX[wx] ? wx : 'klar',
    s: Math.max(1, Math.floor(seed) % 99991),
  };
}

const b64 = (s) => {
  const b = new TextEncoder().encode(s);
  let t = '';
  for (const x of b) t += String.fromCharCode(x);
  return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (s) => {
  const t = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(t, (x) => x.charCodeAt(0)));
};

/** Koden for en utfordring. Kort nok til en lenke. */
export function tilKode(u) {
  // Kompakt form: delene som en liste i fast rekkefølge.
  const d = u.f.designs.map((x) => [x.name, CATS.map(([c]) => x.m[c]), x.m.add, x.count, x.order]);
  return KODE + b64(JSON.stringify([u.v, d, u.f.defs, u.p, u.b, u.h, u.c, u.wx, u.s]));
}

/** Leser en kode, eller en hel lenke med ?utfordring=. Gir null hvis den ikke er gyldig. */
export function fraKode(tekst) {
  try {
    let c = String(tekst || '').trim();
    const i = c.indexOf(KODE);
    if (i < 0) return null;
    c = c.slice(i + KODE.length).replace(/[^A-Za-z0-9_-].*$/, '');
    const [v, d, defs, p, b, h, ch, wx, s] = JSON.parse(unb64(c));
    const u = {
      v,
      f: {
        designs: d.map(([name, parts, add, count, order]) => ({
          name: String(name).slice(0, 16),
          m: { ...Object.fromEntries(CATS.map(([c], j) => [c, parts[j]])), add },
          count,
          order,
        })),
        defs: Object.fromEntries(Object.keys(DEF).map((k) => [k, (defs && defs[k]) || 0])),
      },
      p,
      b,
      h,
      c: ch,
      wx,
      s,
    };
    return gyldig(u) ? u : null;
  } catch (e) {
    return null;
  }
}

/** Sjekker at en utfordring bare har kjente deler og holder seg innenfor budsjettet. */
export function gyldig(u) {
  if (!u || u.v !== 1 || !PLANS.includes(u.p) || !WX[u.wx]) return false;
  if (![u.b, u.h, u.c].every((x) => Number.isFinite(x) && x >= 0 && x <= 5000)) return false;
  if (!Number.isInteger(u.s) || u.s < 1 || u.s > 99991) return false;
  const D = u.f.designs;
  if (!Array.isArray(D) || !D.length || D.length > MAXD) return false;
  for (const x of D) {
    if (!Number.isInteger(x.count) || x.count < 1 || x.count > 80) return false;
    for (const [c] of CATS) if (!MOD[c][x.m[c]]) return false;
    if (!Array.isArray(x.m.add) || x.m.add.length > 4 || !x.m.add.every((k) => ADD[k]))
      return false;
    if (!['attack', 'hunt', 'guard', 'support'].includes(x.order)) return false;
  }
  for (const k in u.f.defs) if (!Number.isInteger(u.f.defs[k]) || u.f.defs[k] > 3) return false;
  const t = totals(u.f);
  return t.credits <= u.b && t.hours <= u.h && t.chips <= u.c;
}

/** Sjefstypen som passer til planen vennen valgte. */
export const kindFor = (p) => ({ guard: 'def', attack: 'aggr', hunt: 'sly' })[p] || 'aggr';
