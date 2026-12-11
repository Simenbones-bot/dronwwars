/**
 * Tegning av droner sett ovenfra. Den samme tegnekoden brukes både til SVG i
 * verkstedet, fabrikken og rapporten, og til lerretet på slagmarken. En «maler»
 * oversetter de enkle figurene (sirkel, rektangel, mangekant, strek) til det
 * mediet som tegnes på.
 *
 * Mål er i dronens egne enheter, med nesen mot negativ y. Delene har faste
 * plasser slik en ekte drone er bygd: batteri på toppen midt på, kamera i
 * nesen, antenner bak, våpen under nesen, og tilleggsdeler der de hører hjemme
 * (ekstra batteri ved siden av hovedbatteriet, koaksiale rotorer på motorene,
 * panserplate under skroget, zoomoptikk ved kameraet og så videre).
 */

import { addsOf, MOD } from '../verksted/deler.js';

const A4 = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
const A6 = [0, 1, 2, 3, 4, 5].map((i) => -Math.PI / 2 + Math.PI / 6 + (i * Math.PI) / 3);

/* Skrogplaten: bredde, lengde og armtykkelse for hvert skrog. */
const PLATE = {
  lite: { bw: 1.9, bh: 3.3, aw: 0.46 },
  mid: { bw: 2.7, bh: 4.3, aw: 0.66 },
  heavy: { bw: 4.4, bh: 4.4, aw: 0.82 },
};
const MOTOR = { eco: 0.42, std: 0.55, pow: 0.7 };

/** Grunnmål for en drone. Uten skrog brukes middels som omriss. */
export function geo(m) {
  const fk = MOD.frame[m.frame] ? m.frame : 'mid',
    heavy = fk === 'heavy',
    sz = MOD.frame[fk].sz,
    P = PLATE[fk];
  return {
    fk,
    heavy,
    sz,
    arms: heavy ? A6 : A4,
    arm: (heavy ? 5.4 : 4.6) * sz,
    rr: (m.motor === 'pow' ? 2.5 : m.motor === 'eco' ? 1.7 : 2.1) * sz * (heavy ? 0.82 : 1),
    br: fk === 'lite' ? 1.9 : fk === 'mid' ? 2.6 : 3.2,
    aw: P.aw,
    bw: P.bw,
    bh: P.bh,
    mr: (MOTOR[m.motor] || 0.5) * sz,
  };
}
/** Hvor langt dronen strekker seg fra sentrum (til propellspissen). */
export const extent = (m) => {
  const G = geo(m);
  return G.arm + G.rr;
};

/* Hvilke motorpar som får koaksiale rotorer for hver «ekstra rotorpar». */
function coaxPairs(G, n) {
  const P = G.heavy
    ? [
        [1, 4],
        [0, 3],
      ]
    : [
        [0, 2],
        [1, 3],
      ];
  return P.slice(0, n).flat();
}

/**
 * Plassen til en del i dronens enheter. Brukes til tegning, trykkflater og
 * animasjonen når en del slippes på dronen.
 */
export function partPos(m, c, k, n) {
  const G = geo(m),
    s = G.sz,
    nose = -G.bh / 2,
    tail = G.bh / 2;
  if (c === 'frame') return [0, 0];
  if (c === 'motor') {
    const a = G.arms[0];
    return [Math.cos(a) * G.arm, Math.sin(a) * G.arm];
  }
  if (c === 'sensor') return [0, nose + 0.2 * s];
  if (c === 'link') return [0, tail + 0.4 * s];
  if (c === 'armor') return [G.bw / 2, 0];
  if (c === 'weapon') return [0, nose - 1.3 * s];
  if (c === 'add') {
    const side = n ? -1 : 1;
    if (k === 'bat') return [side * batW(G) * 1.12, 0.15 * s];
    if (k === 'rot') {
      const i = coaxPairs(G, n + 1).slice(-2)[0],
        a = G.arms[i];
      return [Math.cos(a) * G.arm, Math.sin(a) * G.arm];
    }
    if (k === 'plate') return [-side * (G.bw / 2 + 0.35 + n * 0.3), 0.6 * s];
    if (k === 'opt') return [side * 0.75 * s, nose - 0.35 * s];
    if (k === 'gim') return [0, nose + 0.2 * s];
    if (k === 'ecm') return [side * (G.bw / 2 - 0.1), tail - 0.1];
  }
  return [0, 0];
}
const batW = (G) => (G.heavy ? 1.5 : G.fk === 'mid' ? 1.05 : 0.8);

/* ---------- Malere ---------- */

const f2 = (v) => +v.toFixed(2);
/** Maler som lager SVG-tekst. Farger er navn på CSS-variabler, «col» er lagfargen. */
export function svgPainter(col) {
  const out = [],
    cl = (k) => (k === 'col' ? col : /^(#|rgb|var|none)/.test(k) ? k : `var(--${k})`),
    st = (o) =>
      `fill="${o.f ? cl(o.f) : 'none'}"` +
      (o.s
        ? ` stroke="${cl(o.s)}" stroke-width="${f2(o.w || 0.12)}"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.cap ? ` stroke-linecap="${o.cap}"` : ''} stroke-linejoin="round"`
        : '') +
      (o.a != null && o.a < 1 ? ` opacity="${o.a}"` : '');
  return {
    lod: 2,
    out,
    circ(x, y, r, o) {
      out.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" ${st(o)}/>`);
    },
    ell(x, y, rx, ry, o) {
      out.push(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rx)}" ry="${f2(ry)}" ${st(o)}/>`);
    },
    rect(x, y, w, h, r, o) {
      out.push(
        `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}"${r ? ` rx="${f2(r)}"` : ''} ${st(o)}/>`,
      );
    },
    poly(p, o) {
      out.push(
        `<${o.open ? 'polyline' : 'polygon'} points="${p.map(([x, y]) => f2(x) + ',' + f2(y)).join(' ')}" ${st(o)}/>`,
      );
    },
    line(x1, y1, x2, y2, o) {
      out.push(
        `<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" ${st({ cap: 'round', ...o, f: null })}/>`,
      );
    },
    group(attr, fn) {
      out.push(`<g ${attr}>`);
      fn();
      out.push('</g>');
    },
  };
}
/** Maler som tegner på et lerret. C er fargene lest fra CSS. */
export function canvasPainter(c, col, C, lod) {
  const cl = (k) => (k === 'col' ? col : C[k] || k);
  const paint = (o) => {
    const a = o.a == null ? 1 : o.a;
    if (o.f) {
      c.globalAlpha = a;
      c.fillStyle = cl(o.f);
      c.fill();
    }
    if (o.s) {
      c.globalAlpha = a;
      c.strokeStyle = cl(o.s);
      c.lineWidth = o.w || 0.12;
      c.lineCap = o.cap || 'round';
      c.lineJoin = 'round';
      c.stroke();
    }
    c.globalAlpha = 1;
  };
  return {
    lod,
    circ(x, y, r, o) {
      c.beginPath();
      c.arc(x, y, r, 0, 6.2832);
      paint(o);
    },
    ell(x, y, rx, ry, o) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, 6.2832);
      paint(o);
    },
    rect(x, y, w, h, r, o) {
      c.beginPath();
      if (r && c.roundRect) c.roundRect(x, y, w, h, r);
      else c.rect(x, y, w, h);
      paint(o);
    },
    poly(p, o) {
      c.beginPath();
      p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      if (!o.open) c.closePath();
      paint(o);
    },
    line(x1, y1, x2, y2, o) {
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      paint({ ...o, f: null });
    },
    group(attr, fn) {
      fn();
    },
  };
}

/* ---------- Byggeklosser ---------- */

const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** Propell med to avsmalnende blader, dreid vinkelen a. */
function blades(P, x, y, r, a, o) {
  const half = [
    [0.18, -0.16],
    [r * 0.45, -0.3 * Math.min(1, r / 2)],
    [r * 0.93, -0.12],
    [r * 0.96, 0.04],
    [r * 0.5, 0.13],
    [0.18, 0.15],
  ];
  for (const s of [0, Math.PI])
    P.poly(
      half.map(([px, py]) => {
        const [qx, qy] = rot(px, py, a + s);
        return [x + qx, y + qy];
      }),
      o,
    );
}
/** Hylse sett ovenfra (missil, bombe, stridshode) langs y-aksen. */
function shell(P, x, y0, y1, w, body, tip, fins) {
  const L = y1 - y0;
  P.rect(x - w / 2, y0 + w * 0.6, w, L - w * 0.6, w * 0.25, { f: body, s: 'hw', w: 0.06 });
  P.poly(
    [
      [x - w / 2, y0 + w * 0.62],
      [x, y0 - w * 0.25],
      [x + w / 2, y0 + w * 0.62],
    ],
    { f: tip },
  );
  if (fins && P.lod > 1)
    P.poly(
      [
        [x - w * 1.05, y1 + w * 0.1],
        [x - w / 2, y1 - w * 0.9],
        [x + w / 2, y1 - w * 0.9],
        [x + w * 1.05, y1 + w * 0.1],
      ],
      { f: 'hw' },
    );
}
function platePath(G, grow) {
  const w = G.bw / 2 + grow,
    h = G.bh / 2 + grow;
  if (G.heavy) {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      p.push([Math.cos(a) * w * 1.04, Math.sin(a) * h * 1.04]);
    }
    return p;
  }
  const c = Math.min(w, h) * 0.38;
  return [
    [-w + c, -h],
    [w - c, -h],
    [w, -h + c],
    [w, h - c],
    [w - c, h],
    [-w + c, h],
    [-w, h - c],
    [-w, -h + c],
  ];
}
function battery(P, x, y, w, h, main) {
  P.rect(x - w / 2, y - h / 2, w, h, w * 0.14, { f: 'cell', s: 'hw', w: 0.07 });
  P.rect(x - w / 2 + 0.1, y - h * 0.18, w - 0.2, h * 0.3, 0.05, {
    f: main ? 'good' : 'star',
    a: 0.85,
  });
  if (P.lod > 1) {
    P.line(x - w / 2 - 0.06, y - h * 0.32, x + w / 2 + 0.06, y - h * 0.32, { s: 'hw', w: 0.16 });
    P.line(x - w / 2 - 0.06, y + h * 0.32, x + w / 2 + 0.06, y + h * 0.32, { s: 'hw', w: 0.16 });
    P.line(x - w * 0.22, y + h / 2, x - w * 0.22, y + h / 2 + 0.35, { s: 'red', w: 0.09 });
    P.line(x + w * 0.05, y + h / 2, x + w * 0.05, y + h / 2 + 0.35, { s: 'hw', w: 0.09 });
  }
}

/**
 * Tegner en drone med maleren P.
 * o.t: tid for propellene, o.spin: SVG-animasjon, o.edit: vis tomme plasser,
 * o.jam: jammet (grå), o.ammo: missiler/bomber igjen, o.wreck: vrak.
 */
export function paintDrone(P, m, o = {}) {
  const G = geo(m),
    s = G.sz,
    ads = addsOf(m),
    na = (k) => ads.filter((x) => x === k).length,
    hasF = !!MOD.frame[m.frame],
    hasM = !!MOD.motor[m.motor],
    nose = -G.bh / 2,
    tail = G.bh / 2,
    bw2 = G.bw / 2,
    ghost = { s: 'mute', w: 0.1, d: '0.35 0.25', a: 0.8 },
    motors = G.arms.map((a) => [Math.cos(a) * G.arm, Math.sin(a) * G.arm]),
    body = o.jam ? 'mute' : 'col';

  /* Skygge under dronen (bare i SVG, slagmarken tegner sin egen). */
  if (o.shadow && hasF) {
    P.group('transform="translate(0.9 1.3)"', () => {
      motors.forEach(([x, y]) => {
        P.line(0, 0, x, y, { s: 'shadow', w: G.aw });
        if (hasM) P.circ(x, y, G.rr * 0.9, { f: 'shadow', a: 0.45 });
      });
      P.poly(platePath(G, 0.1), { f: 'shadow' });
    });
  }
  if (!hasF) {
    /* Tom monteringsbukk: bare et stiplet omriss av et skrog. */
    motors.forEach(([x, y]) => {
      P.line(0, 0, x, y, ghost);
      P.circ(x, y, G.rr * 0.8, ghost);
    });
    P.poly(platePath(G, 0), { ...ghost, f: 'panel', a: 0.6 });
    return;
  }

  /* Panserplate(r) som tillegg: under skroget, så kantene stikker ut. */
  for (let i = na('plate'); i > 0; i--) {
    const pp = platePath(G, 0.32 + i * 0.3);
    P.poly(pp, { f: 'hw2', s: 'hw', w: 0.08 });
    if (P.lod > 1)
      pp.forEach(([x, y], j) => j % 2 === 0 && P.circ(x * 0.93, y * 0.93, 0.09, { f: 'hw' }));
  }
  /* Last som henger under skroget og stikker frem. */
  if (m.weapon === 'kami') {
    shell(P, 0, nose - 1.7 * s, tail - 0.4 * s, 0.85 * s, 'hw2', 'warm', true);
    if (P.lod > 1) P.rect(-0.43 * s, nose - 0.95 * s, 0.86 * s, 0.22 * s, 0, { f: 'warm' });
  }
  if (m.weapon === 'mg') {
    P.rect(-0.42 * s, nose - 0.4 * s, 0.84 * s, 1.6 * s, 0.1, { f: 'hw', s: 'hw2', w: 0.06 });
    P.line(0, nose - 0.2 * s, 0, nose - 2.5 * s, { s: 'hw', w: 0.24 * s, cap: 'butt' });
    P.rect(-0.2 * s, nose - 2.75 * s, 0.4 * s, 0.4 * s, 0.05, { f: 'hw' });
    P.rect(bw2 - 0.1, -0.2 * s, 0.75 * s, 1.3 * s, 0.08, { f: 'hw2', s: 'hw', w: 0.06 });
  }
  if (m.weapon === 'bomb') {
    const left = o.ammo == null ? 2 : Math.min(2, o.ammo);
    [-1, 1].slice(0, left).forEach((d) => {
      const x = d * (bw2 + 0.55 * s);
      P.line(d * bw2 * 0.6, 0.2, x, 0.2, { s: 'hw', w: 0.16 });
      shell(P, x, -1.1 * s, 1.5 * s, 0.75 * s, 'hw', 'hw', true);
      P.rect(x - 0.375 * s, -0.35 * s, 0.75 * s, 0.2 * s, 0, { f: 'warm' });
    });
  }

  /* Armer og motorfester. Tungt skrog har rør med klemmer. */
  const aw = G.aw * (m.armor === 'heavy' ? 1.25 : 1);
  motors.forEach(([x, y]) => {
    P.line(0, 0, x, y, { s: 'hw', w: aw, cap: G.heavy ? 'butt' : 'round' });
    if (P.lod > 1 && !G.heavy)
      P.line(x * 0.3, y * 0.3, x * 0.92, y * 0.92, { s: 'hw2', w: aw * 0.22, a: 0.6 });
    if (G.heavy && P.lod > 1) P.circ(x * 0.55, y * 0.55, aw * 0.62, { f: 'hw2', s: 'hw', w: 0.08 });
  });
  if (m.armor === 'heavy')
    motors.forEach(([x, y]) =>
      P.line(x * 0.25, y * 0.25, x * 0.62, y * 0.62, { s: 'hw2', w: aw * 1.15, cap: 'butt' }),
    );

  /* Skrogplate med lagfarget deksel. Panser legges som en bredere plate. */
  if (m.armor === 'light' || m.armor === 'heavy') {
    const g = m.armor === 'heavy' ? 0.42 : 0.24;
    P.poly(platePath(G, g), { f: 'hw2', s: 'hw', w: 0.1 });
    if (P.lod > 1) platePath(G, g - 0.12).forEach(([x, y]) => P.circ(x, y, 0.07, { f: 'hw' }));
  }
  P.poly(platePath(G, 0), { f: 'hw' });
  P.poly(platePath(G, -0.18), { f: body, s: 'hw', w: 0.06 });
  if (P.lod > 1) P.poly(platePath(G, -0.5), { f: '#fff', a: 0.14 });

  /* Avskjærermissiler på skinner langs sidene. */
  if (m.weapon === 'intc') {
    const left = o.ammo == null ? 4 : Math.min(4, o.ammo);
    for (let i = 0; i < left; i++) {
      const d = i % 2 ? -1 : 1,
        x = d * (bw2 + (0.35 + Math.floor(i / 2) * 0.55) * s);
      shell(P, x, nose - 0.4 * s, tail - 0.3 * s, 0.4 * s, 'metal', 'warm', true);
    }
    if (P.lod > 1)
      [-1, 1].forEach((d) =>
        P.line(d * bw2, -0.4, d * (bw2 + 0.35 * s), -0.4, { s: 'hw', w: 0.14 }),
      );
  }

  /* Batteri på toppen, ekstra batterier ved siden av. */
  const bwid = batW(G),
    bh = G.bh * (G.heavy ? 0.55 : 0.5);
  battery(P, 0, 0.15 * s, bwid, bh, true);
  for (let i = 0; i < na('bat'); i++) {
    const [x, y] = partPos(m, 'add', 'bat', i);
    battery(P, x, y, bwid * 0.85, bh * 0.92, false);
  }

  /* Styring bak. */
  if (m.link === 'radio') {
    [-1, 1].forEach((d) => {
      const x0 = d * bw2 * 0.35,
        x1 = d * (bw2 * 0.35 + 0.9 * s),
        y1 = tail + 1.2 * s;
      P.line(x0, tail - 0.25, x1, y1, { s: 'hw', w: 0.12 });
      P.ell(x1, y1, 0.17 * s, 0.17 * s, { f: 'hw' });
    });
  }
  if (m.link === 'fiber') {
    const w = 1.6 * s,
      h = 0.95 * s,
      y = tail + 0.05;
    P.rect(-w / 2, y - h / 2, w, h, 0.12, { f: 'metal', s: 'hw', w: 0.08 });
    if (P.lod > 1)
      for (let i = 1; i < 6; i++)
        P.line(-w / 2 + (w * i) / 6, y - h / 2 + 0.08, -w / 2 + (w * i) / 6, y + h / 2 - 0.08, {
          s: 'mute',
          w: 0.05,
        });
    P.line(0, y + h / 2, 0.2, y + h / 2 + 0.5, { s: 'mute', w: 0.07 });
  }
  if (m.link === 'auto') {
    const w = 1.2 * s,
      h = 0.8 * s,
      y = tail - 0.2 * s;
    P.rect(-w / 2, y - h / 2, w, h, 0.08, { f: 'hw2', s: 'hw', w: 0.06 });
    if (P.lod > 1)
      for (let i = 1; i < 5; i++)
        P.line(-w / 2 + (w * i) / 5, y - h / 2 + 0.07, -w / 2 + (w * i) / 5, y + h / 2 - 0.07, {
          s: 'hw',
          w: 0.06,
        });
    P.circ(0, tail + 0.45 * s, 0.32 * s, { f: 'panel', s: 'hw', w: 0.08 });
    P.circ(0, tail + 0.45 * s, 0.1 * s, { f: 'hw' });
  }
  /* Antistøyantenner: små panelantenner i bakhjørnene. */
  for (let i = 0; i < na('ecm'); i++) {
    const [x, y] = partPos(m, 'add', 'ecm', i);
    P.rect(x - 0.3 * s, y - 0.3 * s, 0.6 * s, 0.6 * s, 0.06, { f: 'panel', s: 'hw', w: 0.08 });
    P.circ(x, y, 0.13 * s, { f: 'hw' });
  }

  /* Jammer: retningsantenner i fremre hjørner og en stav i midten. */
  if (m.weapon === 'jam') {
    [-1, 1].forEach((d) => {
      const cx = d * (bw2 + 0.15),
        cy = nose + 0.2;
      P.poly(
        [
          [cx - d * 0.05, cy + 0.5 * s],
          [cx + d * 0.75 * s, cy - 0.35 * s],
          [cx + d * 0.35 * s, cy - 0.75 * s],
          [cx - d * 0.45 * s, cy + 0.1 * s],
        ],
        { f: 'hw', s: 'hw2', w: 0.06 },
      );
    });
    P.line(0, nose + 0.3, 0, nose - 0.9 * s, { s: 'hw', w: 0.14 });
    P.circ(0, nose - 0.9 * s, 0.16 * s, { f: 'warm' });
  }
  /* Speider: stor kamerakule under nesen. */
  if (m.weapon === 'scout') {
    P.circ(0, nose - 0.75 * s, 0.85 * s, { f: 'metal', s: 'hw', w: 0.1 });
    P.circ(0, nose - 1.0 * s, 0.38 * s, { f: 'hw' });
    P.circ(0, nose - 1.0 * s, 0.18 * s, { f: 'blue' });
  }

  /* Sensor i nesen, med stabilisator og zoomoptikk rundt. */
  const sy = nose + 0.2 * s;
  if (na('gim'))
    P.rect(-0.75 * s, sy - 0.55 * s, 1.5 * s, 0.95 * s, 0.3 * s, {
      s: 'hw',
      w: 0.12 + 0.08 * na('gim'),
    });
  for (let i = 0; i < na('opt'); i++) {
    const [x, y] = partPos(m, 'add', 'opt', i);
    P.rect(x - 0.2 * s, y - 0.55 * s, 0.4 * s, 1.0 * s, 0.08, { f: 'hw', s: 'hw2', w: 0.05 });
    P.circ(x, y - 0.5 * s, 0.17 * s, { f: 'blue' });
  }
  if (m.sensor === 'cam') {
    P.rect(-0.38 * s, sy - 0.3 * s, 0.76 * s, 0.6 * s, 0.1, { f: 'hw' });
    P.circ(0, sy - 0.32 * s, 0.24 * s, { f: 'hw2', s: 'hw', w: 0.05 });
    P.circ(0, sy - 0.32 * s, 0.1 * s, { f: 'blue' });
  }
  if (m.sensor === 'th') {
    P.circ(0, sy - 0.1 * s, 0.55 * s, { f: 'metal', s: 'hw', w: 0.08 });
    P.rect(-0.3 * s, sy - 0.62 * s, 0.6 * s, 0.4 * s, 0.08, { f: 'hw' });
    P.circ(0, sy - 0.42 * s, 0.12 * s, { f: 'warm' });
  }
  if (m.sensor === 'radar') {
    const w = 1.7 * s;
    P.rect(-w / 2, sy - 0.5 * s, w, 0.55 * s, 0.1, { f: 'metal', s: 'hw', w: 0.08 });
    if (P.lod > 1)
      for (let i = 1; i < 6; i++)
        P.line(-w / 2 + (w * i) / 6, sy - 0.42 * s, -w / 2 + (w * i) / 6, sy - 0.03 * s, {
          s: 'hw2',
          w: 0.05,
        });
  }

  /* Motorer og propeller. */
  const coax = coaxPairs(G, na('rot'));
  motors.forEach(([x, y], i) => {
    if (!hasM) {
      if (o.edit) P.circ(x, y, G.rr * 0.8, ghost);
      P.circ(x, y, 0.32 * s, { f: 'hw2', s: 'hw', w: 0.08 });
      return;
    }
    const cx = coax.includes(i),
      r = G.rr;
    if (!o.wreck) {
      P.circ(x, y, r, { f: 'prop', a: cx ? 0.2 : 0.12 });
      P.circ(x, y, r, { s: 'col', w: 0.13, a: 0.75 });
      if (cx) P.circ(x, y, r * 0.82, { s: 'col', w: 0.08, a: 0.45 });
    }
    P.circ(x, y, G.mr * (cx ? 1.15 : 1), { f: 'hw2', s: 'hw', w: 0.1 });
    if (m.motor === 'pow' && P.lod > 1) P.circ(x, y, G.mr * 0.65, { s: 'hw', w: 0.07 });
    if (o.wreck) return;
    const dir = i % 2 ? -1 : 1,
      a0 = (o.t || 0) * 47 * dir + i * 1.7,
      bo = { f: 'prop', a: 0.85 };
    const draw = () => {
      blades(P, x, y, r * 0.95, a0, bo);
      if (cx) blades(P, x, y, r * 0.88, a0 + Math.PI / 2, { f: 'prop', a: 0.55 });
    };
    if (o.spin) P.group(`class="rot${dir < 0 ? ' ccw' : ''}"`, draw);
    else draw();
    P.circ(x, y, G.mr * 0.35, { f: 'hw' });
  });

  /* Tomme plasser i verkstedet. */
  if (o.edit) {
    const e = (c, r) => {
      const [x, y] = partPos(m, c);
      P.circ(x, y, r * s, ghost);
    };
    if (!MOD.sensor[m.sensor]) e('sensor', 0.5);
    if (!MOD.link[m.link]) e('link', 0.55);
    if (!MOD.weapon[m.weapon]) e('weapon', 0.75);
  }
}
