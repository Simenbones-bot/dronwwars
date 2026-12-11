/**
 * Bakkeforsvar (punktforsvar, områdeforsvar, EK-mast) og summen av hva en
 * bestilling koster i kroner, fabrikktid og brikker. Ren logikk uten DOM.
 */

import { stats } from '../verksted/deler.js';

export const DEF = {
  point: {
    n: 'Punktforsvar',
    d: 'Rask kanon med radar. Sterk mot få droner om gangen.',
    c: 120,
    t: 3,
    ch: 0,
    hp: 130,
    rng: 150,
    cd: 0.22,
    dmg: 5,
    acc: 0.62,
  },
  area: {
    n: 'Områdeforsvar',
    d: 'Rakett med sprengradius. Knuser tette svermer, svakt helt nært.',
    c: 220,
    t: 5,
    ch: 1,
    hp: 110,
    rng: 250,
    min: 45,
    cd: 2.6,
    dmg: 24,
    splash: 42,
    acc: 0.85,
  },
  ew: {
    n: 'EK-mast',
    d: 'Jammer radiostyrte droner i stor radius rundt basen.',
    c: 150,
    t: 3,
    ch: 1,
    hp: 100,
    jam: 150,
  },
};
export function totals(fleet) {
  let c = 0,
    t = 0,
    ch = 0,
    n = 0;
  fleet.designs.forEach((d) => {
    const s = stats(d.m);
    c += s.cost * d.count;
    t += s.time * d.count;
    ch += s.chips * d.count;
    n += d.count;
  });
  for (const k in DEF) {
    const q = fleet.defs[k] || 0;
    c += DEF[k].c * q;
    t += DEF[k].t * q;
    ch += DEF[k].ch * q;
  }
  return {
    credits: c,
    hours: Math.round(t * 10) / 10,
    chips: ch,
    drones: n,
  };
}
