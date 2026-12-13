/**
 * Dronedeler (skrog, motor, sensor, styring, panser, last), tilleggsdeler og
 * festepunkter, og utregningen av en drones tall (fart, struktur, rekkevidde,
 * pris, fabrikktid og brikker). Ren logikk uten DOM.
 */

export const MOD = {
  frame: {
    lite: {
      n: 'Lett',
      d: 'Lite og vanskelig å treffe, men tåler lite.',
      hp: 10,
      w: 1,
      c: 10,
      t: 0.5,
      sz: 0.8,
      ev: 0.08,
    },
    mid: {
      n: 'Middels',
      d: 'Allrounder. Tåler en del og bærer mer utstyr.',
      hp: 28,
      w: 2.5,
      c: 35,
      t: 1.5,
      sz: 1,
      ev: 0,
    },
    heavy: {
      n: 'Tung',
      d: 'Robust plattform. Stort mål som krever kraftig motor.',
      hp: 65,
      w: 5,
      c: 90,
      t: 3.5,
      sz: 1.3,
      ev: -0.06,
    },
  },
  motor: {
    eco: {
      n: 'Sparsom',
      d: 'Billig og lang flytid, men svak. Blir treg med tung last.',
      th: 3.2,
      w: 0.5,
      end: 150,
      c: 8,
      t: 0.3,
    },
    std: {
      n: 'Standard',
      d: 'Balansert fart og flytid.',
      th: 6.5,
      w: 1,
      end: 110,
      c: 20,
      t: 0.6,
    },
    pow: {
      n: 'Kraftig',
      d: 'Høy fart og løfteevne, men kort flytid.',
      th: 12,
      w: 1.8,
      end: 75,
      c: 45,
      t: 1,
    },
  },
  sensor: {
    cam: {
      n: 'Kamera',
      d: 'Billig, men kort rekkevidde og middels presisjon.',
      rng: 95,
      acc: 0.55,
      w: 0.2,
      c: 5,
      t: 0,
    },
    th: {
      n: 'Termisk',
      d: 'Ser lenger og treffer bedre.',
      rng: 130,
      acc: 0.68,
      w: 0.4,
      c: 30,
      t: 0.5,
    },
    radar: {
      n: 'Radar',
      d: 'Lang rekkevidde og høy presisjon. Krever én brikke.',
      rng: 180,
      acc: 0.78,
      w: 0.8,
      c: 70,
      t: 1,
      ch: 1,
    },
  },
  link: {
    radio: {
      n: 'Radio',
      d: 'Billig, men mister kontrollen nær fiendens jammere.',
      c: 5,
      t: 0,
    },
    fiber: {
      n: 'Fiber',
      d: 'Kan ikke jammes, men er tregere og kabelen rekker ikke helt frem til fiendens base.',
      c: 15,
      t: 0.3,
      spd: 0.85,
      leash: 0.8,
    },
    auto: {
      n: 'Autonom',
      d: 'Kan ikke jammes og treffer litt bedre. Krever én brikke.',
      c: 60,
      t: 1,
      ch: 1,
      acc: 0.06,
    },
  },
  armor: {
    none: {
      n: 'Ingen',
      d: 'Lettest og billigst.',
      hp: 0,
      w: 0,
      c: 0,
      t: 0,
    },
    light: {
      n: 'Lett',
      d: '+15 i struktur.',
      hp: 15,
      w: 1,
      c: 20,
      t: 0.5,
    },
    heavy: {
      n: 'Tungt',
      d: '+40 i struktur, men tungt å bære.',
      hp: 40,
      w: 3,
      c: 50,
      t: 1.2,
    },
  },
  weapon: {
    kami: {
      n: 'Kamikaze',
      d: 'Stuper inn i målet. Stor skade, men bare én gang. På et lett skrog er sprengladningen mindre.',
      w: 1,
      c: 20,
      t: 0.2,
      gr: 1,
    },
    mg: {
      n: 'Maskinkanon',
      d: 'Mange små skudd. Treffer både droner og bakkemål.',
      w: 1.2,
      c: 30,
      t: 0.5,
      gr: 1,
    },
    intc: {
      n: 'Avskjærer',
      d: 'Fire missiler mot droner. Kan ikke treffe bakkemål. Flyr hjem tom.',
      w: 1.5,
      c: 55,
      t: 0.8,
    },
    jam: {
      n: 'Jammer',
      d: 'Slår ut radiostyrte fiendedroner rundt seg. Krever én brikke.',
      w: 1,
      c: 50,
      t: 0.8,
      ch: 1,
    },
    scout: {
      n: 'Speider',
      d: 'Ser langt og markerer mål, så egne droner treffer bedre.',
      w: 0.3,
      c: 20,
      t: 0.3,
    },
    bomb: {
      n: 'Bomber',
      d: 'To tunge bomber som knuser luftvern og EK-master. Basen er herdet og tar halv skade. Kan ikke treffe droner, og flyr hjem når lasten er sluppet.',
      w: 1.6,
      c: 40,
      t: 0.6,
      gr: 1,
    },
    relay: {
      n: 'Relé',
      d: 'Forsterker radiosignalet rundt seg, så egne radiostyrte droner der ikke kan jammes. Virker ikke hvis releet selv blir jammet. Kan ikke skade fienden.',
      w: 0.4,
      c: 25,
      t: 0.4,
    },
    decoy: {
      n: 'Lokkedue',
      d: 'Ser ut som en angrepsdrone. Fiendens luftvern og droner skyter på den først, så de andre slipper unna. Kan ikke skade fienden.',
      w: 0.1,
      c: 6,
      t: 0.2,
    },
  },
};
/* Deler for undervannsdroner (kampanje 2, hav og kyst). De ligger i en egen
   tabell, så luftdronene og alt som går gjennom MOD er som før. Panser og
   autonom styring deles med luftdronene. Et design er en undervannsdrone når
   skroget er et ubåtskrog (se isSub). */
export const SEA = {
  frame: {
    ubl: {
      n: 'Lett ubåtskrog',
      d: 'Smalt og stille skrog. Går bare i havet, og luftvern ser det ikke.',
      hp: 24,
      w: 2,
      c: 40,
      t: 1.2,
      sz: 1,
      ev: 0.02,
      sub: 1,
      slots: 2,
    },
    ubt: {
      n: 'Tungt ubåtskrog',
      d: 'Trykkskrog som tåler mye og bærer mer, men er tregt.',
      hp: 62,
      w: 4,
      c: 95,
      t: 3,
      sz: 1.3,
      ev: -0.04,
      sub: 1,
      slots: 3,
    },
  },
  motor: {
    prop: {
      n: 'Propell',
      d: 'Stille og sparsom. Lang gangtid, men lav fart.',
      th: 5,
      w: 0.8,
      end: 170,
      c: 15,
      t: 0.4,
    },
    vjet: {
      n: 'Vannjet',
      d: 'Rask under vann, men bruker mye strøm.',
      th: 9,
      w: 1.4,
      end: 105,
      c: 40,
      t: 0.8,
    },
  },
  sensor: {
    psonar: {
      n: 'Passiv sonar',
      d: 'Lytter etter fienden. Billig, men kort rekkevidde.',
      rng: 110,
      acc: 0.58,
      w: 0.3,
      c: 12,
      t: 0.2,
    },
    sonar: {
      n: 'Aktiv sonar',
      d: 'Sender ut lydpulser. Ser langt og treffer bedre.',
      rng: 160,
      acc: 0.72,
      w: 0.6,
      c: 38,
      t: 0.6,
    },
  },
  link: {
    akust: {
      n: 'Akustisk',
      d: 'Styres med lyd gjennom vannet. Jamming når ikke ned dit.',
      c: 10,
      t: 0.2,
    },
  },
  weapon: {
    torp: {
      n: 'Torpedo',
      d: 'To torpedoer med lang rekkevidde. Treffer undervannsdroner og fiendens havn. Går hjem når de er brukt.',
      w: 1.4,
      c: 45,
      t: 0.6,
      gr: 1,
    },
  },
};
/* Delene en undervannsdrone kan bruke i hver kategori: egne deler pluss noen
   av luftdronenes. */
export const SEA_SHARED = {
  link: ['auto'],
  armor: ['none', 'light', 'heavy'],
  weapon: ['kami'],
};
/* Tilleggsdeler som passer på en undervannsdrone. */
export const SUB_ADD = ['bat', 'plate', 'gim'];
/** Én del, enten den er for luft (MOD) eller undervann (SEA). */
export const part = (c, k) => (MOD[c] && MOD[c][k]) || (SEA[c] && SEA[c][k]) || null;
/** Om designet er en undervannsdrone. */
export const isSub = (m) => !!(m && SEA.frame[m.frame]);
/** Delene som kan velges i en kategori for et luft- eller undervannsdesign. */
export function partsFor(c, sub) {
  if (!sub) return Object.keys(MOD[c]);
  return [...(SEA_SHARED[c] || []), ...Object.keys(SEA[c] || {})];
}
/* Et tomt undervannsdesign: bare et lett ubåtskrog. */
export const blankSub = () => ({
  frame: 'ubl',
  motor: null,
  sensor: null,
  link: null,
  armor: 'none',
  weapon: null,
});
export const CATS = [
  ['frame', 'Skrog'],
  ['motor', 'Motor'],
  ['sensor', 'Sensor'],
  ['link', 'Styring'],
  ['armor', 'Panser'],
  ['weapon', 'Last'],
];
export const ORDERS = {
  attack: ['Angrep', 'Går rett mot fiendens base og forsvar.'],
  hunt: ['Jakt', 'Jakter fiendens droner først.'],
  guard: ['Vakt', 'Forsvarer egen side av slagmarken.'],
  support: ['Støtte', 'Følger egne droner.'],
};
export function defOrder(wp) {
  return wp === 'kami' || wp === 'bomb' || wp === 'torp'
    ? 'attack'
    : wp === 'mg'
      ? 'hunt'
      : wp === 'intc'
        ? 'guard'
        : 'support';
}
export function canOrder(wp) {
  return wp === 'kami' || wp === 'mg' || wp === 'intc' || wp === 'torp';
}
/* Deler som låses opp gjennom kampanjen. Tallet er hvor mange operasjoner som
   må være åpne (S.unlocked): 2 betyr etter seier i operasjon 1, og så videre.
   Deler som ikke står her, er åpne fra start. */
export const UNLOCK = {
  frame: { heavy: 3 },
  motor: { pow: 3 },
  sensor: { th: 2, radar: 5 },
  link: { fiber: 4, auto: 5 },
  armor: { heavy: 3 },
  weapon: { intc: 2, decoy: 3, jam: 4, relay: 4, bomb: 5, scout: 6 },
  add: { plate: 2, opt: 3, ecm: 4, gim: 5 },
};
export const needLvl = (c, k) => (UNLOCK[c] && UNLOCK[c][k]) || 1;
/** Delene i et design som krever et høyere nivå enn lvl, som [kategori, nøkkel]. */
export function lockedIn(m, lvl) {
  const out = [];
  for (const [c] of CATS) if (m[c] && needLvl(c, m[c]) > lvl) out.push([c, m[c]]);
  for (const k of new Set(Array.isArray(m.add) ? m.add : []))
    if (needLvl('add', k) > lvl) out.push(['add', k]);
  return out;
}
/** Delene som blir åpne når nivået går fra «fra» til «til». */
export function newParts(fra, til) {
  const out = [];
  for (const c in UNLOCK)
    for (const k in UNLOCK[c]) if (UNLOCK[c][k] > fra && UNLOCK[c][k] <= til) out.push([c, k]);
  return out;
}
export const partName = (c, k) => (c === 'add' ? ADD[k] : part(c, k)).n;
/* Tilleggsdeler monteres på festepunkter. Antall festepunkter følger skroget. */
export const ADD = {
  bat: {
    n: 'Ekstra batteri',
    d: '+30 % flytid.',
    w: 0.5,
    c: 12,
    t: 0.2,
  },
  rot: {
    n: 'Ekstra rotorpar',
    d: '+20 % skyvekraft, altså mer fart.',
    w: 0.35,
    c: 22,
    t: 0.3,
  },
  plate: {
    n: 'Panserplate',
    d: '+10 struktur, men tung.',
    w: 1,
    c: 20,
    t: 0.3,
    hp: 10,
  },
  opt: {
    n: 'Zoomoptikk',
    d: '+15 % sensorrekkevidde.',
    w: 0.1,
    c: 16,
    t: 0.2,
  },
  gim: {
    n: 'Stabilisator',
    d: '+5 prosentpoeng presisjon.',
    w: 0.2,
    c: 28,
    t: 0.2,
  },
  ecm: {
    n: 'Antistøyantenne',
    d: 'Radiostyring jammes bare på halvt så langt hold.',
    w: 0.2,
    c: 15,
    t: 0.2,
  },
};
/** Antall festepunkter for et skrog, også ubåtskrog. */
export const nSlots = (f) => SLOTS[f] || (SEA.frame[f] && SEA.frame[f].slots) || 0;
export const SLOTS = {
  lite: 2,
  mid: 3,
  heavy: 4,
};
/* Hver tilleggsdel kan monteres høyst to ganger. */
export const addsOf = (m) => {
  const c = {};
  return (Array.isArray(m.add) ? m.add : [])
    .filter((k) => ADD[k] && (c[k] = (c[k] || 0) + 1) <= 2)
    .slice(0, nSlots(m.frame));
};
/* Deler som må velges før dronen kan bygges. Et nytt design starter med bare
   skroget, og disse er tomme (null) til spilleren monterer noe. */
const NIL = { w: 0, c: 0, t: 0, hp: 0, th: 0, end: 0, rng: 0, acc: 0 };
export const missing = (m) => CATS.map((x) => x[0]).filter((c) => !part(c, m[c]));
export const complete = (m) => missing(m).length === 0;
/* Et tomt design: bare et lett skrog, ingenting montert. */
export const blankM = () => ({
  frame: 'lite',
  motor: null,
  sensor: null,
  link: null,
  armor: 'none',
  weapon: null,
});
export function stats(m) {
  const f = part('frame', m.frame) || MOD.frame.lite,
    mo = part('motor', m.motor) || NIL,
    s = part('sensor', m.sensor) || NIL,
    l = part('link', m.link) || NIL,
    a = part('armor', m.armor) || NIL,
    w = part('weapon', m.weapon) || NIL;
  const P = [f, mo, s, l, a, w],
    ad = addsOf(m),
    na = (k) => ad.filter((x) => x === k).length;
  const weight = f.w + mo.w + s.w + a.w + w.w + ad.reduce((t, k) => t + ADD[k].w, 0);
  let speed = Math.max(12, Math.min(165, (55 * mo.th * (1 + 0.2 * na('rot'))) / weight));
  if (l.spd) speed *= l.spd;
  // Under vann går alt saktere enn i lufta.
  if (f.sub) speed = Math.max(12, speed * 0.75);
  const hp = f.hp + a.hp + (ADD.plate.hp || 12) * na('plate');
  const rng = Math.round(s.rng * (m.weapon === 'scout' ? 1.5 : 1) * (1 + 0.15 * na('opt')));
  const acc = Math.min(0.92, s.acc + (l.acc || 0) + 0.05 * na('gim'));
  // En lokkedue flyr uberegnelig og er vanskelig å treffe, så den holder luftvernet opptatt.
  const ev = Math.max(
    0,
    Math.min(
      m.weapon === 'decoy' ? 0.5 : 0.4,
      0.04 + speed / 600 + f.ev + (m.weapon === 'decoy' ? 0.15 : 0),
    ),
  );
  const end = Math.round(
    mo.end * Math.max(0.6, Math.min(1.25, 1.35 - weight / 12)) * (1 + 0.3 * na('bat')),
  );
  let cost = 0,
    time = 0,
    chips = 0;
  P.forEach((p) => {
    cost += p.c;
    time += p.t;
    chips += p.ch || 0;
  });
  ad.forEach((k) => {
    cost += ADD[k].c;
    time += ADD[k].t;
  });
  return {
    ...(na('ecm')
      ? {
          ecm: Math.max(0.35, 1 - 0.5 * na('ecm')),
        }
      : {}),
    hp,
    speed: Math.round(speed),
    rng,
    acc,
    ev,
    end,
    cost,
    gun: m.weapon === 'mg' ? (m.frame === 'heavy' ? 6 : m.frame === 'lite' ? 3 : 4) : 0,
    time: Math.round(time * 10) / 10,
    chips,
    weight: Math.round(weight * 10) / 10,
    sz: f.sz,
    ...(m.weapon === 'bomb' || m.weapon === 'torp'
      ? {
          ammo: 2,
        }
      : {}),
    ...(f.sub ? { sub: 1 } : {}),
    // Et lett skrog bærer en mindre sprengladning: 70 % skade mot bakkemål og
    // 60 % mot droner. Slik vinner ikke en billig sverm alt alene.
    ...(m.weapon === 'kami' && m.frame === 'lite' ? { wh: 0.7, whd: 0.6 } : {}),
  };
}
