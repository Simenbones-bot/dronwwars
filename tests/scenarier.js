/**
 * Faste testscenarier for kampmotoren.
 *
 * `lagResultater(motor)` kjører motoren gjennom et fast sett med situasjoner
 * (alle modulkombinasjoner, dagens oppdrag, fiendens tilpasning, hele kamper med
 * ordre underveis) og returnerer et sammendrag med sjekksummer. Fasiten i
 * `fasit/motor.json` ble laget med den opprinnelige enfilsversjonen av spillet,
 * så testen beviser at oppdelingen i moduler ikke har endret spillets regler.
 *
 * Inndataene lages med en egen, fast tallgenerator, så resultatet er det samme
 * hver gang.
 */
import { createHash } from 'node:crypto';

const J = (x) => JSON.parse(JSON.stringify(x));
const sum = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
/** Kamptilstanden uten tallgeneratoren (en funksjon, som ikke kan sammenlignes). */
const tilstand = (b) => {
  const c = { ...b };
  delete c.R;
  return J(c);
};

export function lagResultater(M) {
  let s = 12345;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(r() * a.length)];
  const ut = {};

  ut.data = sum(
    ['W', 'H', 'MAXT', 'MOD', 'ADD', 'SLOTS', 'CATS', 'ORDERS', 'DEF', 'WX', 'RULES', 'OPS'].map(
      (k) => M[k],
    ),
  );
  ut.kombinasjoner = sum(M.SYN.map((x) => [x.id, x.n, x.d, x.h]));

  // Alle kombinasjoner av moduler, med ulike tilleggsdeler, vær og forbedringer.
  const C = M.CATS.map((c) => c[0]);
  const combos = [];
  (function rec(i, m) {
    if (i === C.length) return void combos.push(m);
    for (const k of Object.keys(M.MOD[C[i]])) rec(i + 1, { ...m, [C[i]]: k });
  })(0, {});
  const addSets = [
    [],
    ['bat'],
    ['rot', 'rot'],
    ['plate', 'opt', 'gim'],
    ['ecm', 'ecm', 'bat', 'rot'],
  ];
  const ups = [undefined, { bat: 1.2, acc: 0.04, hp: 0.1 }];
  const statsUt = [];
  for (const m0 of combos)
    for (const a of addSets) {
      const m = { ...m0, add: a };
      const rad = [
        M.stats(m),
        M.addsOf(m),
        M.synOf(m).map((x) => x.id),
        M.defOrder(m.weapon),
        M.canOrder(m.weapon),
      ];
      for (const wx of Object.keys(M.WX))
        for (const up of ups) rad.push(M.fstats(m, wx, up, a.length > 1));
      statsUt.push(rad);
    }
  ut.antallKombinasjoner = combos.length;
  ut.egenskaper = sum(statsUt);

  // Dagens oppdrag for hver tredje dag i tre år.
  const dager = [];
  for (let y = 2025; y <= 2027; y++)
    for (let mo = 1; mo <= 12; mo++)
      for (let d = 1; d <= 31; d += 3) dager.push(M.daily(y * 10000 + mo * 100 + d));
  ut.dagensOppdrag = sum(dager);
  ut.dagensOppdragEksempel = J(M.daily(20260101));

  function flate() {
    const n = 1 + Math.floor(r() * 4);
    const designs = [];
    for (let i = 0; i < n; i++) {
      const m = pick(combos);
      const add =
        r() < 0.5
          ? []
          : Array.from({ length: Math.floor(r() * 5) }, () => pick(Object.keys(M.ADD)));
      designs.push({
        name: 'D' + i,
        m: { ...m, add },
        order: r() < 0.3 ? pick(['attack', 'hunt', 'guard', 'support']) : undefined,
        count: 1 + Math.floor(r() * 14),
        reserve: r() < 0.2,
      });
    }
    return {
      designs,
      defs: { point: Math.floor(r() * 3), area: Math.floor(r() * 3), ew: Math.floor(r() * 3) },
    };
  }

  // Fiendens tilpasning til spillerens forrige flåte.
  const motsvar = [];
  for (let i = 0; i < 100; i++) {
    const prev = r() < 0.1 ? null : flate();
    for (const op of [M.OPS[5], M.OPS[6], { budget: 1500 + i, final: i % 2 === 0 }])
      motsvar.push(M.counter(J(prev), op));
  }
  ut.motsvar = sum(motsvar);

  // Kostnader og regler for flåter.
  const regler = [];
  for (let i = 0; i < 100; i++) {
    const F = flate();
    regler.push(
      M.totals(F),
      M.RULES.map((rl) => M.ruleCheck(rl.id, F)),
    );
  }
  ut.regler = sum(regler);

  // Hele kamper, med spillerordre underveis slik grensesnittet gir dem.
  const aiKinds = ['def', 'aggr', 'sly', 'mirror'];
  ut.kamper = [];
  for (let i = 0; i < 60; i++) {
    const A = flate();
    const E = i < M.OPS.length - 2 ? J(M.OPS[i].enemy) : flate();
    const opt = {
      wx: pick(Object.keys(M.WX)),
      up: [
        r() < 0.5
          ? {}
          : { bat: 1.2, acc: 0.04, jam: 1, base: 0.25, hp: 0.1, kami: 1.2, ammo: 2, lr: 1.5 },
        {},
      ],
      syn: [r() < 0.7, r() < 0.3],
      ai:
        r() < 0.8
          ? { kind: pick(aiKinds), n: 1 + Math.floor(r() * 3), res: r() < 0.3 ? 0.25 : 0 }
          : null,
      autoRes: 45,
      cmds:
        r() < 0.5
          ? [
              { n: 40, side: 0, k: 'charge', id: 0 },
              { n: 200, side: 0, k: 'regroup', id: 0 },
              { n: 300, side: 0, k: 'reserve', id: 0 },
            ]
          : [],
    };
    const seed = 1 + Math.floor(r() * 99999);
    const b = M.battle(J(A), J(E), seed, J(opt));
    const underveis = [sum(tilstand(b))];
    let n = 0;
    while (!b.over && n < 20000) {
      M.step(b, 0.05);
      n++;
      if (n % 7 === 0 && !b.over) {
        const foe = b.u.find((u) => u.alive && u.side === 1);
        const k = pick(['focus', 'regroup', 'charge', 'reserve', 'none']);
        if (k !== 'none' && r() < 0.05) underveis.push(M.command(b, 0, k, foe && foe.id));
      }
      if (n % 100 === 0) underveis.push(sum(tilstand(b)));
    }
    const res = b.res;
    ut.kamper.push({
      vinner: res.winner,
      hvordan: res.how,
      tid: res.t,
      steg: n,
      slutt: sum(tilstand(b)),
      underveis: sum(underveis),
      uten_ordre: sum(M.run(J(A), J(E), seed, J(opt)).res),
    });
  }
  return ut;
}
