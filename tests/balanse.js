/**
 * Balansevakt: spiller hver kampanjeoperasjon med noen typiske flåter og teller
 * hvor ofte hver flåtetype vinner. Ren logikk, ingen DOM, deterministisk med seed.
 *
 * Flåtene fylles opp til operasjonens budsjett, fabrikktid og brikker, slik en
 * spiller ville gjort. Spilleren veksler mellom de tre planene, og fienden
 * velger planen sjefen sin liker best, som i spillet.
 *
 * Brukes av `tests/balanse.test.js` (stopper en PR som gjør én flåtetype
 * dominerende) og `npm run balanse` (skriver ut hele tabellen).
 */
import { run, COUNTER, PLANS } from '../src/kamp/simulering.js';
import { totals } from '../src/fabrikk/forsvar.js';
import { OPS, OPS2, D, counter } from '../src/kampanje/operasjoner.js';

/** Typiske flåter. Hver post er [design, vekt]: vekten styrer blandingen. */
export const FLATER = {
  Kamikazesverm: [[D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 0), 1]],
  Kanondroner: [
    [D('Kanon', 'mid', 'std', 'cam', 'radio', 'light', 'mg', 0), 2],
    [D('Stikk', 'lite', 'std', 'cam', 'radio', 'none', 'kami', 0), 1],
  ],
  Panser: [
    [D('Bjørn', 'heavy', 'pow', 'th', 'radio', 'heavy', 'mg', 0), 1],
    [D('Kanon', 'mid', 'std', 'th', 'radio', 'light', 'mg', 0), 1],
  ],
  Bombefly: [
    [D('Bombe', 'mid', 'pow', 'th', 'fiber', 'light', 'bomb', 0), 1],
    [D('Lokk', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 0), 2],
  ],
  Lokkeduer: [
    [D('Stikk', 'lite', 'std', 'cam', 'radio', 'none', 'kami', 0), 3],
    [D('Due', 'lite', 'std', 'cam', 'radio', 'none', 'decoy', 0), 1],
  ],
  Relé: [
    [D('Stikk', 'lite', 'std', 'cam', 'radio', 'none', 'kami', 0), 5],
    [D('Relé', 'lite', 'std', 'cam', 'radio', 'none', 'relay', 0), 1],
  ],
  Jegere: [
    [D('Jeger', 'mid', 'pow', 'radar', 'auto', 'light', 'intc', 0), 1],
    [D('Stikk', 'lite', 'std', 'th', 'fiber', 'none', 'kami', 0), 2],
  ],
};
/** Ekstra flåte på havkart: undervannsdroner sammen med luftdroner. */
export const HAVFLATER = {
  Ubåter: [
    [D('Hai', 'ubl', 'vjet', 'sonar', 'akust', 'light', 'torp', 0), 1],
    [D('Ål', 'ubl', 'prop', 'psonar', 'akust', 'none', 'kami', 0), 1],
    [D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 0), 2],
  ],
};

const kopi = (x) => JSON.parse(JSON.stringify(x));

/** Fyller en flåte til operasjonens grenser. Vektene avgjør rekkefølgen. */
export function fyll(op, mal) {
  const f = { designs: mal.map(([d]) => ({ ...kopi(d), count: 0 })), defs: {} };
  const passer = () => {
    const t = totals(f);
    return t.credits <= op.budget && t.hours <= op.hours && t.chips <= op.chips;
  };
  for (let runde = 0; runde < 200; runde++) {
    let la = false;
    mal.forEach(([, v], i) => {
      for (let k = 0; k < v; k++) {
        f.designs[i].count++;
        if (passer()) la = true;
        else f.designs[i].count--;
      }
    });
    if (!la) break;
  }
  f.designs = f.designs.filter((d) => d.count > 0);
  return f;
}

const FAV = { def: 'guard', aggr: 'attack', sly: 'hunt' };

/** Spiller én operasjon med én flåte, n ganger. Gir andelen seire (0–1). */
export function spill(op, flate, n) {
  let seire = 0;
  for (let i = 0; i < n; i++) {
    const plan = PLANS[i % 3];
    const ai = {
      ...op.ai,
      pl: op.ai.kind === 'mirror' ? COUNTER[plan] : FAV[op.ai.kind] || 'attack',
    };
    const opt = {
      wx: op.wx,
      up: [{}, {}],
      syn: [true, false],
      ai,
      autoRes: 45,
      ...(op.map ? { map: op.map } : {}),
      plan: [plan, null],
      form: ['spre', null],
    };
    // Fienden som tilpasser seg, svarer på flåten du kom med sist: her den samme.
    const fiende = op.adaptive ? counter(flate, op).fleet : op.enemy;
    const r = run(kopi(flate), kopi(fiende), 7001 + i * 131, opt).res;
    if (r.winner === 0) seire++;
  }
  return seire / n;
}

/**
 * Hele tabellen: for hver kampanje, hver flåtetype og hver operasjon.
 * Gir { kampanje: { flåte: { ops: [andel …], snitt } } }.
 */
export function balanse(n = 12) {
  const ut = {};
  for (const [navn, ops, ekstra] of [
    ['Kampanje 1', OPS, {}],
    ['Kampanje 2', OPS2, HAVFLATER],
  ]) {
    ut[navn] = {};
    for (const [fn, mal] of Object.entries({ ...FLATER, ...ekstra })) {
      const andeler = ops.map((op) => spill(op, fyll(op, mal), n));
      ut[navn][fn] = { ops: andeler, snitt: andeler.reduce((a, b) => a + b, 0) / andeler.length };
    }
  }
  return ut;
}
