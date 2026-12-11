/**
 * Fremstøt: endeløse runder der fienden vokser, med forsterkninger mellom rundene.
 */

import { ICO } from '../grafikk/ikoner.js';
import { clone, esc } from '../grensesnitt/hjelpere.js';
import { ENDLESS, scaleFleet, seeded } from './kampanje.js';
import { counter, OPS } from './operasjoner.js';
import { S, save } from '../lagring/lagring.js';

export function endlessOp() {
  const r = S.run.round,
    Rn = seeded(S.run.seed * 3 + r * 7),
    wxs = ['klar', 'natt', 'take', 'storm'];
  return {
    n: 'Fremstøt',
    budget: 1000 + 150 * (r - 1),
    hours: 32 + 5 * (r - 1),
    chips: 4 + Math.floor((r - 1) * 0.7),
    endless: true,
    wx: r === 1 ? 'klar' : wxs[Math.floor(Rn() * 4)],
    brief:
      'Hvor langt kommer du? Hver runde får du mer budsjett, men fienden vokser raskere. Ett tap, og fremstøtet er over.',
    intel: [],
  };
}
export function endlessEnemy() {
  const r = S.run.round;
  if (S.run.enemy && S.run.enemy.r === r) return S.run.enemy;
  const o = endlessOp(),
    g = 0.85 + 0.045 * (r - 1),
    Rn = seeded(S.run.seed * 7 + r * 13);
  let fleet,
    why = null,
    doc;
  if (r >= 3 && r % 3 === 0 && S.run.prev) {
    const c = counter(S.run.prev, {
      budget: o.budget * g,
      final: r >= 9,
    });
    fleet = c.fleet;
    why = c.why;
    doc = 'Speilet';
  } else {
    const di = r <= 2 ? Math.floor(Rn() * 2) : Math.floor(Rn() * 5),
      base = OPS[di],
      k = (o.budget / base.budget) * g;
    doc = base.n;
    fleet = scaleFleet(base.enemy, k);
    for (const x in fleet.defs)
      fleet.defs[x] = Math.min(2, Math.round((base.enemy.defs[x] || 0) * Math.min(k, 1.6)));
    if (r >= 5 && Rn() < 0.6) {
      const dj = (di + 1 + Math.floor(Rn() * 4)) % 5,
        b2 = OPS[dj];
      doc += ' og ' + b2.n;
      b2.enemy.designs.forEach((d) => {
        const n = Math.round(d.count * k * 0.4);
        if (n < 1) return;
        const ex = fleet.designs.find((x) => x.name === d.name);
        if (ex) ex.count += n;
        else
          fleet.designs.push({
            ...clone(d),
            count: n,
          });
      });
    }
  }
  S.run.enemy = {
    r,
    fleet,
    why,
    doc,
  };
  save();
  return S.run.enemy;
}
export const AUG = [
  {
    id: 'funds',
    n: 'Krigsobligasjoner',
    d: '+150 kr budsjett i resten av fremstøtet.',
    m: 3,
    ic: 'coin',
  },
  {
    id: 'hours',
    n: 'Nattskift',
    d: '+6 timer fabrikktid.',
    m: 3,
    ic: 'gear',
  },
  {
    id: 'chips',
    n: 'Brikkesmugling',
    d: '+1 avansert brikke.',
    m: 3,
    ic: 'chip',
  },
  {
    id: 'fort',
    n: 'Feltarbeid',
    d: 'Basen din tåler 20 % mer.',
    m: 2,
    ic: 'base',
  },
  {
    id: 'bat',
    n: 'Batteripakker',
    d: '+15 % flytid for dronene dine.',
    m: 2,
    ic: 'bat',
  },
  {
    id: 'acc',
    n: 'Skarpskyttere',
    d: '+3 prosentpoeng presisjon.',
    m: 2,
    ic: 'aim',
  },
  {
    id: 'cmd',
    n: 'Taktisk ledelse',
    d: '+1 ordre i hver kamp.',
    m: 2,
    ic: 'flag',
  },
  {
    id: 'pd',
    n: 'Gratis luftvern',
    d: 'Et ekstra punktforsvar ved basen hver runde, uten kostnad.',
    m: 2,
    ic: 'shield',
  },
  {
    id: 'intel',
    n: 'Etterretningsnett',
    d: 'Du ser alltid fiendens styrke før kampen.',
    m: 1,
    ic: 'eye',
  },
  {
    id: 'sab',
    n: 'Sabotasje',
    d: 'Fienden stiller med 10 % mindre styrke.',
    m: 2,
    ic: 'bomb',
  },
  {
    id: 'jam',
    n: 'Herdet radio',
    d: 'Fiendens jammere når 25 % kortere mot dine radiodroner.',
    m: 1,
    ic: 'radio',
  },
  {
    id: 'vet',
    n: 'Veteraner',
    d: 'Dronene dine tåler 10 % mer.',
    m: 2,
    ic: 'star',
  },
  {
    id: 'kami',
    n: 'Hulladninger',
    d: 'Kamikaze gjør 20 % mer skade.',
    m: 2,
    ic: 'bomb',
  },
  {
    id: 'ammo',
    n: 'Ekstra missiler',
    d: 'Avskjærere får to ekstra missiler.',
    m: 1,
    ic: 'aim',
  },
  {
    id: 'lr',
    n: 'Rask utskyting',
    d: 'Dronene skytes ut 50 % raskere og når frem mer samlet.',
    m: 1,
    ic: 'bolt',
  },
  {
    id: 'loot',
    n: 'Krigsbytte',
    d: '+60 kr budsjett for hver runde du vinner etter dette.',
    m: 1,
    ic: 'coin',
  },
];
export const augs = () => (S.op === ENDLESS ? S.run.aug || {} : {});
export function pickAug() {
  const Rn = seeded(S.run.seed * 11 + S.run.round * 17),
    a = S.run.aug || {},
    pool = AUG.filter((x) => (a[x.id] || 0) < x.m).map((x) => x.id),
    out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Rn() * pool.length), 1)[0]);
  return out;
}
export function augButtons() {
  return `<div class="augs">${(S.run.offer || [])
    .map((id) => {
      const x = AUG.find((y) => y.id === id);
      return `<button class="aug" data-act="aug" data-v="${id}" title="${esc(x.d)}">${ICO[x.ic] || ICO.flag}<div><b>${esc(x.n)}</b><small>${esc(x.d)}</small></div></button>`;
    })
    .join('')}</div>`;
}
