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
/* Bakkeforsvar som bare finnes på havkart (kampanje 2). Egen tabell, så
   landkampene er som før. Ubåtvernet står i vannkanten ved havnen. */
export const SEADEF = {
  asw: {
    n: 'Ubåtvern',
    d: 'Sonarbøyer og dypvannsbomber ved havnen. Treffer bare undervannsdroner.',
    c: 140,
    t: 3,
    ch: 0,
    hp: 120,
    rng: 170,
    cd: 1.1,
    dmg: 16,
    acc: 0.6,
  },
  mine: {
    n: 'Sjømine',
    d: 'Ligger skjult under vann foran havnen. Sprenger undervannsdroner som kommer nær. Fienden ser den ikke.',
    c: 35,
    t: 1,
    ch: 0,
    hp: 1,
    rng: 24,
    blast: 28,
    max: 6,
    dmg: 70,
  },
  boat: {
    n: 'Patruljebåt',
    d: 'Går fram og tilbake foran havnen. Kanon mot luftdroner og dypvannsbomber mot undervannsdroner. Kan senkes.',
    c: 170,
    t: 4,
    ch: 1,
    hp: 110,
    rng: 120,
    cd: 0.4,
    dmg: 5,
    acc: 0.4,
    asw: 70,
    acd: 1.8,
    adm: 14,
    spd: 20,
  },
};
/** Alt bakkeforsvar, også det som bare finnes på havkart. */
export const ALLDEF = { ...DEF, ...SEADEF };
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
  for (const k in ALLDEF) {
    const q = fleet.defs[k] || 0;
    c += ALLDEF[k].c * q;
    t += ALLDEF[k].t * q;
    ch += ALLDEF[k].ch * q;
  }
  return {
    credits: c,
    hours: Math.round(t * 10) / 10,
    chips: ch,
    drones: n,
  };
}
