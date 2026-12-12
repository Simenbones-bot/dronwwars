/**
 * Kampanjens operasjoner, fienden som tilpasser seg spilleren («Speilet»),
 * reglene for dagens oppdrag og generatoren for dagens oppdrag. Ren logikk.
 */

import { DEF } from '../fabrikk/forsvar.js';
import { rng } from '../kamp/simulering.js';
import { defOrder, stats } from '../verksted/deler.js';

export const D = (name, frame, motor, sensor, link, armor, weapon, count, order) => ({
  name,
  m: {
    frame,
    motor,
    sensor,
    link,
    armor,
    weapon,
  },
  count,
  order: order || defOrder(weapon),
});
export const OPS = [
  {
    n: 'Grensepatrulje',
    ai: {
      kind: 'def',
      n: 1,
    },
    wx: 'klar',
    budget: 1000,
    hours: 32,
    chips: 4,
    brief: 'En fiendtlig enhet tester grensen. Lav kompleksitet, få ressurser.',
    intel: ['Små, billige droner er observert.', 'Noen få litt større droner patruljerer.'],
    enemy: {
      designs: [
        D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 9),
        D('Vaktbikkje', 'mid', 'std', 'cam', 'radio', 'light', 'mg', 3),
      ],
      defs: {
        point: 0,
        area: 0,
        ew: 0,
      },
    },
  },
  {
    n: 'Svermen',
    ai: {
      kind: 'aggr',
      n: 2,
    },
    wx: 'natt',
    budget: 1150,
    hours: 38,
    chips: 4,
    brief: 'Fienden satser alt på antall. Masseprodusert, enkelt og radiostyrt.',
    intel: [
      'Fabrikken deres går for fullt med én enkel modell.',
      'Signaletterretning: alt styres over radio.',
    ],
    enemy: {
      designs: [D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 22)],
      defs: {
        point: 0,
        area: 0,
        ew: 0,
      },
    },
  },
  {
    n: 'Jernveggen',
    ai: {
      kind: 'def',
      n: 2,
    },
    wx: 'klar',
    budget: 1300,
    hours: 40,
    chips: 6,
    brief: 'Fienden har brukt sine beste brikker på noen få, svært avanserte jaktdroner.',
    intel: [
      'Få, men tungt pansrede droner med radar.',
      'De går ikke på radio. Jamming hjelper lite.',
    ],
    enemy: {
      designs: [D('Kraken', 'heavy', 'pow', 'radar', 'auto', 'heavy', 'mg', 3)],
      defs: {
        point: 0,
        area: 0,
        ew: 0,
      },
    },
  },
  {
    n: 'Støyveggen',
    ai: {
      kind: 'sly',
      n: 2,
      res: 0.25,
    },
    wx: 'take',
    budget: 1350,
    hours: 42,
    chips: 6,
    brief: 'Fienden har bygget opp elektronisk krigføring rundt basen sin.',
    intel: [
      'Kraftige jammere er observert nær fiendens base.',
      'Fiendens egne droner er mest radiostyrte kanondroner.',
    ],
    enemy: {
      designs: [
        D('Gauk', 'mid', 'std', 'th', 'auto', 'light', 'jam', 1),
        D('Vepsebol', 'mid', 'std', 'cam', 'radio', 'light', 'mg', 5),
        D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 6),
      ],
      defs: {
        point: 0,
        area: 0,
        ew: 1,
      },
    },
  },
  {
    n: 'Festningen',
    ai: {
      kind: 'aggr',
      n: 1,
    },
    wx: 'natt',
    budget: 1700,
    hours: 50,
    chips: 8,
    brief: 'Et tungt forsvart knutepunkt. Fienden har gravd seg ned bak luftvern.',
    intel: ['Både punkt- og områdeluftvern er bekreftet.', 'Avskjærere patruljerer nær basen.'],
    enemy: {
      designs: [
        D('Ørn', 'mid', 'std', 'th', 'radio', 'none', 'intc', 2),
        D('Vepsebol', 'mid', 'std', 'th', 'radio', 'light', 'mg', 2),
      ],
      defs: {
        point: 1,
        area: 1,
        ew: 1,
      },
    },
  },
  {
    n: 'Speilet',
    ai: {
      kind: 'mirror',
      n: 3,
    },
    wx: 'klar',
    budget: 1600,
    hours: 48,
    chips: 7,
    adaptive: true,
    brief: 'Fienden har studert hvordan du kjempet i forrige operasjon, og bygget et svar.',
    intel: [
      'Fienden tilpasser seg det du brukte sist.',
      'Det som virket før, virker kanskje ikke nå.',
    ],
  },
  {
    n: 'Siste front',
    ai: {
      kind: 'sly',
      n: 3,
      res: 0.3,
    },
    wx: 'storm',
    budget: 1800,
    hours: 54,
    chips: 8,
    adaptive: true,
    final: true,
    brief: 'Fiendens hovedstyrke. Alt de har lært, samlet på én slagmark.',
    intel: ['Fienden kombinerer sverm, eliter og luftvern.', 'De har også tilpasset seg deg.'],
  },
];
/* Kampanje 2, «Motoffensiven». Låses opp når kampanje 1 er vunnet. Fienden har
   alle deler og bruker dem sammen, så hver operasjon krever et svar på flere ting
   samtidig. Indeksene i S.op ligger etter dagens oppdrag (se C2 i kampanje.js). */
export const OPS2 = [
  {
    n: 'Brohodet',
    ai: {
      kind: 'aggr',
      n: 2,
    },
    wx: 'klar',
    budget: 1800,
    hours: 52,
    chips: 8,
    brief: 'Vi går i land på kysten. Fienden har lært av jammingen din og styrer med fiber.',
    intel: [
      'Kamikazedronene deres går på fiber. Jamming biter ikke på dem.',
      'Noen kanondroner med termisk kamera dekker stranden.',
    ],
    enemy: {
      designs: [
        D('Snøre', 'lite', 'std', 'cam', 'fiber', 'none', 'kami', 16),
        D('Vepsebol', 'mid', 'std', 'th', 'radio', 'light', 'mg', 5),
      ],
      defs: {
        point: 1,
        area: 0,
        ew: 0,
      },
    },
  },
  {
    n: 'Bombeløypa',
    ai: {
      kind: 'sly',
      n: 2,
      res: 0.25,
    },
    wx: 'natt',
    budget: 1900,
    hours: 54,
    chips: 8,
    brief: 'Om natten flyr fiendens bombedroner lavt over jordene mot forsvaret vårt.',
    intel: [
      'Tunge bombedroner går etter bakkeforsvaret ditt først.',
      'Avskjærere eskorterer bombeflyene.',
    ],
    enemy: {
      designs: [
        D('Tordivel', 'mid', 'pow', 'th', 'fiber', 'light', 'bomb', 5),
        D('Ørn', 'mid', 'std', 'th', 'radio', 'none', 'intc', 3),
        D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 10),
      ],
      defs: {
        point: 0,
        area: 1,
        ew: 0,
      },
    },
  },
  {
    n: 'Radarkjeden',
    ai: {
      kind: 'def',
      n: 2,
    },
    wx: 'take',
    budget: 2000,
    hours: 56,
    chips: 10,
    brief: 'I fjellene ser fiendens radar gjennom tåka. Kameraer er nesten blinde her.',
    intel: [
      'Selvstyrte jaktdroner med radar ser deg før du ser dem.',
      'En speiderdrone leder dem mot målene.',
    ],
    enemy: {
      designs: [
        D('Kraken', 'heavy', 'pow', 'radar', 'auto', 'heavy', 'mg', 4),
        D('Falkøye', 'mid', 'std', 'radar', 'auto', 'light', 'scout', 1),
        D('Stikk', 'lite', 'std', 'cam', 'auto', 'none', 'kami', 7),
      ],
      defs: {
        point: 1,
        area: 0,
        ew: 0,
      },
    },
  },
  {
    n: 'Bykjernen',
    ai: {
      kind: 'def',
      n: 3,
    },
    wx: 'natt',
    budget: 2100,
    hours: 58,
    chips: 10,
    brief: 'Fienden har gjort sentrum til et fort, med luftvern på takene.',
    intel: [
      'To punktforsvar og ett områdeluftvern er bekreftet.',
      'Pansrede kanondroner holder seg nær basen.',
    ],
    enemy: {
      designs: [
        D('Hammer', 'mid', 'std', 'th', 'radio', 'heavy', 'mg', 4, 'hunt'),
        D('Ørn', 'mid', 'std', 'th', 'radio', 'none', 'intc', 2),
      ],
      defs: {
        point: 2,
        area: 1,
        ew: 0,
      },
    },
  },
  {
    n: 'Stormfloden',
    ai: {
      kind: 'aggr',
      n: 3,
    },
    wx: 'storm',
    budget: 2200,
    hours: 60,
    chips: 10,
    brief: 'Fienden angriper i full storm med alt de har, før vi rekker å grave oss ned.',
    intel: [
      'Store svermer av kamikazedroner, både på radio og fiber.',
      'Jammere følger svermen for å slå ut styringen din.',
    ],
    enemy: {
      designs: [
        D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 16),
        D('Snøre', 'lite', 'std', 'cam', 'fiber', 'none', 'kami', 9),
        D('Gauk', 'mid', 'std', 'th', 'auto', 'light', 'jam', 2),
      ],
      defs: {
        point: 0,
        area: 0,
        ew: 1,
      },
    },
  },
  {
    n: 'Ekkoet',
    ai: {
      kind: 'mirror',
      n: 3,
    },
    wx: 'take',
    budget: 2200,
    hours: 60,
    chips: 10,
    adaptive: true,
    brief: 'General Speil er tilbake, og denne gangen har han hele arsenalet.',
    intel: [
      'Fienden tilpasser seg det du brukte sist.',
      'Han går etter det dyreste utstyret ditt først.',
    ],
  },
  {
    n: 'Hovedkvarteret',
    ai: {
      kind: 'sly',
      n: 3,
      res: 0.3,
    },
    wx: 'storm',
    budget: 2400,
    hours: 64,
    chips: 11,
    adaptive: true,
    final: true,
    brief: 'Fiendens hovedkvarter. Vinner vi her, er krigen over.',
    intel: [
      'Alt fienden har lært i begge kampanjene, samlet på én slagmark.',
      'De har tilpasset seg deg, og holder igjen en reserve.',
    ],
  },
];
export function counter(prev, op) {
  const P =
    prev && prev.designs
      ? prev
      : {
          designs: [],
          defs: {},
        };
  let n = 0,
    radio = 0,
    kami = 0,
    heavy = 0,
    cost = 0,
    intc = 0,
    fiber = 0,
    auto = 0,
    cheap = 0,
    hc = 0;
  P.designs.forEach((d) => {
    const s = stats(d.m);
    n += d.count;
    cost += s.cost * d.count;
    if (d.m.link === 'radio') radio += d.count;
    if (d.m.link === 'fiber') fiber += d.count;
    if (d.m.link === 'auto') auto += d.count;
    if (d.m.weapon === 'kami') kami += d.count;
    if (d.m.frame === 'heavy') {
      heavy += d.count;
      hc += s.cost * d.count;
    }
    if (s.cost < 80) cheap += d.count;
    if (d.m.weapon === 'intc') intc += d.count;
  });
  const avg = n ? cost / n : 100,
    why = [];
  const F = {
    designs: [],
    defs: {
      point: 0,
      area: 0,
      ew: 0,
    },
  };
  let bud = op.budget * (op.final ? 1.05 : 0.95);
  const core = bud * 0.45;
  const spec = (d) => {
    if (bud - stats(d.m).cost * d.count < core)
      d.count = Math.max(1, Math.floor((bud - core) / stats(d.m).cost));
    return add(d);
  };
  const add = (d) => {
    const c = stats(d.m).cost * d.count;
    if (c <= bud) {
      F.designs.push(d);
      bud -= c;
      return true;
    }
    d.count = Math.floor(bud / stats(d.m).cost);
    if (d.count > 0) {
      F.designs.push(d);
      bud -= stats(d.m).cost * d.count;
    }
    return false;
  };
  const def = (k, q) => {
    for (let i = 0; i < q; i++)
      if (bud - DEF[k].c >= core) {
        F.defs[k]++;
        bud -= DEF[k].c;
      }
  };
  if (n && radio / n > 0.45) {
    def('ew', 1);
    spec(D('Gauk', 'mid', 'std', 'th', 'auto', 'light', 'jam', 1));
    why.push('Du brukte mye radiostyring, så fienden har satset på jamming.');
  }
  if (cheap >= 14) {
    def('area', 1);
    spec(D('Klipper', 'mid', 'std', 'th', 'auto', 'light', 'mg', 3, 'hunt'));
    why.push('Du kom med mange billige droner, så fienden har områdeluftvern og jaktdroner.');
  }
  if ((cost && hc / cost > 0.35) || (n && avg >= 170)) {
    spec(D('Ørn', 'mid', 'std', 'th', 'radio', 'none', 'intc', 3, 'hunt'));
    spec(D('Stikk', 'lite', 'std', 'cam', 'auto', 'none', 'kami', 3, 'hunt'));
    why.push('Du brukte dyre droner, så fienden jakter dem med billige kamikazedroner.');
  }
  if (n && kami / n > 0.5) {
    def('point', op.final ? 2 : 1);
    why.push('Mesteparten av styrken din var kamikaze, så fienden har mer punktforsvar.');
  }
  if ((P.defs.point || 0) + (P.defs.area || 0) + (P.defs.ew || 0) >= 2) {
    spec(D('Tordivel', 'mid', 'pow', 'th', 'fiber', 'light', 'bomb', 3));
    why.push(
      'Du gravde deg ned bak luftvern, så fienden har bombedroner som går etter forsvaret ditt ovenfra.',
    );
  }
  if (n && (fiber + auto) / n > 0.5) {
    spec(D('Hammer', 'mid', 'std', 'th', 'radio', 'heavy', 'mg', 4, 'hunt'));
    why.push('Du unngikk radio, så fienden har droppet jamming og satset på pansrede kanondroner.');
  }
  if (intc >= 4) {
    spec(D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 10));
    why.push(
      'Du hadde mange avskjærere, så fienden kommer med flere billige mål enn du har missiler.',
    );
  }
  if (!why.length) why.push('Fienden har bygget en balansert styrke.');
  if (op.final) {
    def('point', 1);
    add(D('Kraken', 'heavy', 'pow', 'radar', 'auto', 'heavy', 'mg', 2));
  }
  add(
    D(
      'Vepsebol',
      'mid',
      'std',
      'th',
      'radio',
      'light',
      'mg',
      Math.max(
        2,
        Math.floor(
          bud /
            2 /
            stats({
              frame: 'mid',
              motor: 'std',
              sensor: 'th',
              link: 'radio',
              armor: 'light',
              weapon: 'mg',
            }).cost,
        ),
      ),
    ),
  );
  add(D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 99));
  const m = {};
  F.designs = F.designs
    .filter((d) => d.count > 0)
    .filter((d) => {
      const k = d.name;
      if (m[k]) {
        m[k].count += d.count;
        return false;
      }
      m[k] = d;
      return true;
    });
  return {
    fleet: F,
    why,
  };
}
const BOMBSQ = {
  n: 'Bombeskvadronen',
  budget: 1400,
  enemy: {
    designs: [
      D('Tordivel', 'mid', 'pow', 'th', 'radio', 'light', 'bomb', 4),
      D('Vepsebol', 'mid', 'std', 'th', 'radio', 'light', 'mg', 3),
      D('Mygg', 'lite', 'eco', 'cam', 'radio', 'none', 'kami', 8),
    ],
    defs: {
      point: 1,
      area: 0,
      ew: 0,
    },
  },
};
const DOCS = [...OPS.slice(0, 5), BOMBSQ];
const nBomb = (F) =>
  F.designs.filter((d) => d.m.weapon === 'bomb').reduce((a, d) => a + d.count, 0);
export const RULES = [
  {
    id: 'lite',
    n: 'Fjærvekt',
    d: 'Bare lette skrog er tillatt.',
    bad: [4, 5],
    nowx: ['storm'],
    f: (d) => d.m.frame !== 'lite',
  },
  {
    id: 'nodef',
    n: 'Ingen murer',
    d: 'Du får ikke bygge bakkeforsvar.',
    fd: (F) => (Object.values(F.defs).some((v) => v > 0) ? 'Fjern bakkeforsvaret.' : ''),
  },
  {
    id: 'kami',
    n: 'Enveisbillett',
    d: 'Bare kamikaze som last.',
    bad: [4, 5],
    f: (d) => d.m.weapon !== 'kami',
  },
  {
    id: 'two',
    n: 'To modeller',
    d: 'Høyst to design i produksjon.',
    fd: (F) => (F.designs.length > 2 ? 'Bare to design kan ha antall over null.' : ''),
  },
  {
    id: 'silent',
    n: 'Radiotaushet',
    d: 'Ingen radiostyrte droner. Til gjengjeld får du tre ekstra brikker.',
    bad: [1, 4, 5],
    chx: 3,
    f: (d) => d.m.link === 'radio',
  },
  {
    id: 'noord',
    n: 'Brutt samband',
    d: 'Du kan ikke gi ordrer under kampen.',
    bad: [4],
  },
  {
    id: 'nochip',
    n: 'Brikkemangel',
    d: 'Ingen avanserte brikker denne gangen.',
    bad: [4],
    chips: 0,
  },
  {
    id: 'heavy',
    n: 'Tungt materiell',
    d: 'Ingen lette skrog.',
    bad: [4],
    f: (d) => d.m.frame === 'lite',
  },
  {
    id: 'bomb',
    n: 'Bombetokt',
    d: 'Minst to bombefly i styrken. Du får 250 kr ekstra til dem.',
    docs: [3, 4],
    bud: 250,
    fd: (F) => (nBomb(F) < 2 ? 'Bygg minst to bombefly.' : ''),
  },
  {
    id: 'nokami',
    n: 'Alle kommer hjem',
    d: 'Ingen kamikaze.',
    f: (d) => d.m.weapon === 'kami',
  },
];
export function ruleCheck(id, F) {
  const r = RULES.find((x) => x.id === id);
  if (!r) return '';
  if (r.f) {
    const bad = F.designs.filter((d) => d.count > 0 && r.f(d));
    if (bad.length) return bad.map((d) => d.name).join(', ') + ' bryter regelen.';
  }
  return r.fd
    ? r.fd({
        designs: F.designs.filter((d) => d.count > 0),
        defs: F.defs,
      })
    : '';
}
const CODES = [
  'Nordlys',
  'Isbre',
  'Fjordsild',
  'Stormkast',
  'Midnattsol',
  'Blåfjell',
  'Granskog',
  'Havørn',
  'Polarnatt',
  'Fjellvind',
  'Sølvrev',
  'Jernfjell',
  'Skumring',
  'Kvitstein',
  'Brattberg',
  'Rimfrost',
];
const DCMD = [
  'Major Vinter',
  'Oberst Nordlys',
  'Kaptein Skjær',
  'Major Fjell',
  'Oberst Tåke',
  'General Brann',
  'Kaptein Ravn',
];
export function daily(seed) {
  let h = seed | 0;
  h = h ^ 61 ^ (h >>> 16);
  h = (h + (h << 3)) | 0;
  h ^= h >>> 4;
  h = Math.imul(h, 0x27d4eb2d);
  h ^= h >>> 15;
  const R = rng(((h >>> 0) % 2147483646) + 1);
  R();
  R();
  const pick = (a) => a[Math.floor(R() * a.length)];
  const rule = pick(RULES),
    docs = (rule.docs || [0, 1, 2, 3, 4, 5]).filter((i) => !(rule.bad || []).includes(i)),
    di = pick(docs),
    base = DOCS[di];
  let wx = pick(['klar', 'klar', 'natt', 'take', 'storm']);
  if ((rule.nowx || []).includes(wx)) wx = 'klar';
  const budget = 1150 + 50 * Math.floor(R() * 10),
    kind = pick(['def', 'aggr', 'sly', 'mirror']),
    n = 1 + Math.floor(R() * 3);
  const k = (budget / base.budget) * 0.8,
    E = {
      designs: base.enemy.designs.map((d) => ({
        ...d,
        m: {
          ...d.m,
        },
        count: Math.max(1, Math.round(d.count * k)),
      })),
      defs: {},
    };
  for (const x of ['point', 'area', 'ew'])
    E.defs[x] = Math.min(2, Math.round((base.enemy.defs[x] || 0) * Math.min(k, 1.5)));
  return {
    rule: rule.id,
    rn: rule.n,
    rd: rule.d,
    doc: di,
    docName: base.n,
    wx,
    budget: budget + (rule.bud || 0),
    hours: Math.round(budget * 0.03) + 4 + (rule.bud ? 4 : 0),
    chips: rule.chips === 0 ? 0 : 4 + Math.floor(R() * 4) + (rule.chx || 0),
    ai: {
      kind,
      n,
      res: kind === 'sly' ? 0.25 : 0,
    },
    fleet: E,
    code: pick(CODES),
    cmdr: pick(DCMD),
  };
}
