/**
 * Lerretet og det topografiske kartet: høydekoter, elv, vei og skog, og
 * omregning mellom kartet og skjermen. På stående telefon roteres kartet.
 */

import { C, colors, RGB, rgba } from './farger.js';
import { draw } from './slagmark.js';
import { $ } from '../grensesnitt/hjelpere.js';
import { B } from '../kamp/kamp.js';
import { H as H0, seaLine, W as W0 } from '../kamp/simulering.js';
import { FREE, isCamp, op } from '../kampanje/kampanje.js';
import { S } from '../lagring/lagring.js';

const cv = $('cv');
export const ctx = cv.getContext('2d');
export let K = 1;
export let DPR = 1;
export let OX = 0;
export let OY = 0;
export let terr = null;
export function setTerr(v) {
  return (terr = v);
}
export let dec = null;
export let dctx = null;
let RX0 = 505;
let RP = 0;
export let TS = null;
/* Kartets størrelse. Havkart (kampanje 2) er større og har hav under linjen
   SEA. Settes fra kampen som pågår, eller fra valgt operasjon før kampen. */
export let W = W0,
  H = H0,
  SEA = 0;
export function mapNow() {
  if (B && B.W) return { w: B.W, h: B.H, sea: B.sea || 0 };
  const m = op().map;
  return m ? { w: m.w, h: m.h, sea: m.sea ? seaLine(m.h) : 0 } : { w: W0, h: H0, sea: 0 };
}
const mapKey = () => W + 'x' + H + 's' + SEA;
/** Kystlinjen på havkart: litt bølgete rundt SEA. */
export const coastY = (x) => SEA + Math.sin(x / 90 + RP) * 6 + Math.sin(x / 31) * 2.5;
const riverX = (y) => RX0 + Math.sin(y / 70 + RP) * 26 + Math.sin(y / 23 + RP * 2) * 6;
export function tseed() {
  return isCamp(S.op)
    ? 4242 + S.op * 977
    : S.op === FREE
      ? 777 + S.free.foe * 31 + S.free.size * 7
      : 3001 + (S.run.seed % 997) + S.run.round * 131;
}
export const curTSeed = () => (B && B.tseed ? B.tseed : tseed());
/** Om kartet må måles opp på nytt fordi kartstørrelsen er endret. */
export function mapChanged() {
  const m = mapNow();
  return m.w !== W || m.h !== H || m.sea !== SEA;
}
/* Stående telefon: kartet roteres, egen base nederst og fienden øverst. */
export let ROT = false;
/* Plass til knapperaden nederst på kartet (mobil under kamp). */
let SIDE = false;
const SB = 58;
export function baseM(sx, sy) {
  sx = sx || 0;
  sy = sy || 0;
  return ROT
    ? [0, -K * DPR, K * DPR, 0, (OX + sy * K) * DPR, (OY + (W - sx) * K) * DPR]
    : [K * DPR, 0, 0, K * DPR, (OX + sx * K) * DPR, (OY + sy * K) * DPR];
}
export function toScr(x, y) {
  return ROT ? [OX + y * K, OY + (W - x) * K] : [OX + x * K, OY + y * K];
}
export function toWorld(px, py) {
  return ROT ? [W - (py - OY) / K, (px - OX) / K] : [(px - OX) / K, (py - OY) / K];
}
export function tx(c, fn, str, x, y) {
  if (!ROT) return c[fn](str, x, y);
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 2);
  c[fn](str, 0, 0);
  c.restore();
}
/* Høyeste oppløsning lerretet tegnes i (piksler per CSS-piksel). Senkes av
   seg selv når telefonen ikke klarer å tegne kampen jevnt, eller av valget
   «Grafikk: enkel». Færre piksler er det som hjelper mest på svake telefoner. */
export let QCAP = 2;
export function setQCAP(v) {
  return (QCAP = v);
}
export function resize() {
  const f = $('field'),
    r = f.getBoundingClientRect();
  if (!r.width) return;
  DPR = Math.min(QCAP, window.devicePixelRatio || 1);
  const nw = Math.round(r.width * DPR),
    nh = Math.round(r.height * DPR),
    rot = r.height > r.width * 1.08;
  const nm = mapNow();
  const side = f.classList.contains('sidectl');
  if (
    terr &&
    nw === cv.width &&
    nh === cv.height &&
    rot === ROT &&
    side === SIDE &&
    nm.w === W &&
    nm.h === H &&
    nm.sea === SEA
  ) {
    draw();
    return;
  }
  const mp = mapNow(),
    k0 = mapKey();
  W = mp.w;
  H = mp.h;
  SEA = mp.sea;
  const old = rot === ROT && k0 === mapKey() ? dec : null;
  ROT = rot;
  SIDE = side;
  f.classList.toggle('portrait', ROT);
  cv.width = nw;
  cv.height = nh;
  if (ROT) {
    const it = 76,
      ib = 26 + (SIDE ? SB : 0),
      ah = Math.max(60, r.height - it - ib);
    K = Math.min(r.width / H, ah / W);
    OX = (r.width - H * K) / 2;
    OY = it + (ah - W * K) / 2;
  } else {
    K = Math.min(r.width / W, r.height / H);
    OX = (r.width - W * K) / 2;
    OY = (r.height - H * K) / 2;
  }
  colors();
  terr = terrain();
  newDecals(old);
  draw();
}
export function newDecals(keep) {
  dec = document.createElement('canvas');
  dec.width = cv.width || 1;
  dec.height = cv.height || 1;
  dctx = dec.getContext('2d');
  if (keep && keep.width) dctx.drawImage(keep, 0, 0, dec.width, dec.height);
  dctx.setTransform(...baseM());
}
/* Landskap for slagmarken. Bare utseende: motoren bruker ikke terrenget.
   Kampanjens operasjoner har hvert sitt, andre kamper velger ut fra seeden. */
const JORDER = [
  [150, 60, 70, 90, 0.3],
  [130, 400, 90, 70, -0.2],
  [790, 80, 80, 70, 0.25],
  [800, 420, 80, 80, -0.3],
];
const LAND = {
  skog: { hills: 10, hh: 1, tree: 0.4, trees: 2600, fields: JORDER.slice(0, 2), houses: 0 },
  jorde: {
    hills: 7,
    hh: 0.7,
    tree: 1.4,
    trees: 900,
    fields: [
      ...JORDER,
      [250, 150, 110, 80, 0.15],
      [620, 380, 120, 90, -0.12],
      [260, 420, 100, 70, 0.4],
      [640, 110, 100, 80, -0.35],
    ],
    houses: 6,
  },
  fjell: { hills: 16, hh: 1.5, tree: 1.1, trees: 1000, fields: [], houses: 0 },
  by: { hills: 8, hh: 0.8, tree: 1.2, trees: 900, fields: JORDER, houses: 26 },
  kyst: { hills: 9, hh: 0.9, tree: 0.9, trees: 1400, fields: JORDER.slice(2), houses: 8, sea: 1 },
};
// Landskap per operasjon (indeks i S.op). 10–16 er kampanje 2.
const KAMPANJE_LAND = ['skog', 'jorde', 'fjell', 'by', 'by', 'kyst', 'fjell'];
KAMPANJE_LAND.push(...[, , ,], 'jorde', 'skog', 'fjell', 'by', 'jorde', 'fjell', 'by');
export function landOf(seed) {
  const i = (seed - 4242) / 977;
  if (Number.isInteger(i) && KAMPANJE_LAND[i]) return KAMPANJE_LAND[i];
  const k = Object.keys(LAND);
  return k[seed % k.length];
}
export const LANDNAVN = {
  skog: 'Skog',
  jorde: 'Jordbruk',
  fjell: 'Fjell',
  by: 'Tettsted',
  kyst: 'Kyst',
};
/* Havet på havkart: alt under kystlinjen, med strand, dybde og bølger. */
function seaArea(g, r) {
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  const shore = () => {
    g.beginPath();
    g.moveTo(-10, H + 10);
    g.lineTo(-10, coastY(0));
    for (let x = 0; x <= W + 10; x += 8) g.lineTo(x, coastY(x));
    g.lineTo(W + 10, H + 10);
    g.closePath();
  };
  shore();
  g.fillStyle = C.bank;
  g.fill();
  g.save();
  g.translate(0, 6);
  shore();
  g.fillStyle = C.river;
  g.fill();
  const dg = g.createLinearGradient(0, SEA, 0, H);
  dg.addColorStop(0, rgba('ink', 0));
  dg.addColorStop(1, rgba('ink', 0.16));
  g.fillStyle = dg;
  g.fill();
  g.restore();
  // Dybdekurver langs kysten
  g.strokeStyle = rgba('panel', 0.35);
  g.lineWidth = 0.8 / K;
  for (const d of [40, 95, 170]) {
    g.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = coastY(x) + d + Math.sin(x / (60 + d) + d) * (6 + d / 12);
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  // Små bølger
  g.strokeStyle = rgba('panel', 0.5);
  g.lineWidth = 0.9 / K;
  for (let i = 0; i < 70; i++) {
    const x = r() * W,
      y = SEA + 30 + r() * (H - SEA - 40);
    g.beginPath();
    g.moveTo(x - 4, y);
    g.quadraticCurveTo(x, y - 2.5, x + 4, y);
    g.stroke();
  }
  g.restore();
}
export function terrain() {
  const t = document.createElement('canvas');
  t.width = cv.width;
  t.height = cv.height;
  const g = t.getContext('2d');
  g.fillStyle = C.bg;
  g.fillRect(0, 0, t.width, t.height);
  g.setTransform(...baseM());
  const SEED = curTSeed();
  TS = SEED;
  RX0 = SEED === 4242 ? 505 : 470 + (SEED % 70);
  RP = SEED === 4242 ? 0 : (SEED % 628) / 100;
  let s = SEED;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const L = LAND[landOf(SEED)];
  // Landskapet tegnes alltid i 1000 × 560. På havkart forstørres det og
  // flyttes, så veien går mellom basene og havet dekker den nederste delen.
  const LW = W0,
    LH = H0;
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  if (SEA) {
    const k = W / LW;
    g.translate(0, SEA - 95 - 300 * k);
    g.scale(k, k);
  }
  const hills = [];
  for (let i = 0; i < L.hills; i++)
    hills.push({
      x: 120 + r() * 760,
      y: 30 + r() * 500,
      r: 60 + r() * 120,
      h: (0.5 + r() * 0.7) * L.hh,
    });
  // Kysten ligger langs den ene langsiden av kartet.
  const seaY = (x) => 62 + Math.sin(x / 120 + RP) * 16 + Math.sin(x / 37) * 5;
  const GX = 200,
    GY = 112,
    cw = LW / GX,
    ch = LH / GY,
    hf = new Float32Array((GX + 1) * (GY + 1));
  let mn = 1e9,
    mx = -1e9;
  for (let j = 0; j <= GY; j++)
    for (let i = 0; i <= GX; i++) {
      const x = i * cw,
        y = j * ch;
      let v = 0.12 * Math.sin(x / 95 + 1) * Math.cos(y / 80) + 0.06 * Math.sin(x / 37 + y / 53);
      for (const q of hills)
        v += q.h * Math.exp(-((x - q.x) ** 2 + ((y - q.y) * 1.25) ** 2) / (q.r * q.r));
      const rv = Math.abs(x - riverX(y));
      if (rv < 60) v -= 0.25 * (1 - rv / 60);
      hf[j * (GX + 1) + i] = v;
      mn = Math.min(mn, v);
      mx = Math.max(mx, v);
    }
  for (let i = 0; i < hf.length; i++) hf[i] = (hf[i] - mn) / (mx - mn);
  const sc = document.createElement('canvas');
  sc.width = GX;
  sc.height = GY;
  const sg = sc.getContext('2d'),
    img = sg.createImageData(GX, GY),
    lo = RGB.map,
    hi = RGB.hi;
  for (let j = 0; j < GY; j++)
    for (let i = 0; i < GX; i++) {
      const idx = j * (GX + 1) + i,
        h = hf[idx],
        dx = hf[idx + 1] - hf[Math.max(0, idx - 1)],
        dy = hf[idx + GX + 1] - hf[Math.max(0, idx - GX - 1)];
      const sh = Math.max(0.9, Math.min(1.07, 1 + (-dx - dy) * 2.2)),
        o = (j * GX + i) * 4;
      for (let c = 0; c < 3; c++)
        img.data[o + c] = Math.min(255, (lo[c] + (hi[c] - lo[c]) * h) * sh);
      img.data[o + 3] = 255;
    }
  sg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(sc, 0, 0, LW, LH);
  L.fields.forEach(([x, y, w, h2, a]) => {
    g.save();
    g.translate(x + w / 2, y + h2 / 2);
    g.rotate(a);
    g.fillStyle = C.field;
    g.fillRect(-w / 2, -h2 / 2, w, h2);
    g.strokeStyle = rgba('contour', 0.6);
    g.lineWidth = 0.6;
    for (let k = -w / 2 + 4; k < w / 2; k += 5) {
      g.beginPath();
      g.moveTo(k, -h2 / 2);
      g.lineTo(k, h2 / 2);
      g.stroke();
    }
    g.restore();
  });
  const lv = [];
  for (let l = 0.08; l < 1; l += 0.08) lv.push(l);
  lv.forEach((L, li) => {
    g.beginPath();
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const a = hf[j * (GX + 1) + i],
          b = hf[j * (GX + 1) + i + 1],
          c = hf[(j + 1) * (GX + 1) + i + 1],
          d = hf[(j + 1) * (GX + 1) + i];
        const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const x = i * cw,
          y = j * ch,
          f = (p, q) => (L - p) / (q - p);
        const T = [x + cw * f(a, b), y],
          R = [x + cw, y + ch * f(b, c)],
          Bt = [x + cw * f(d, c), y + ch],
          Lf = [x, y + ch * f(a, d)];
        const seg = {
          1: [Lf, Bt],
          2: [Bt, R],
          3: [Lf, R],
          4: [T, R],
          5: [Lf, T, Bt, R],
          6: [T, Bt],
          7: [Lf, T],
          8: [Lf, T],
          9: [T, Bt],
          10: [T, R, Lf, Bt],
          11: [T, R],
          12: [Lf, R],
          13: [R, Bt],
          14: [Lf, Bt],
        }[idx];
        for (let k = 0; k < seg.length; k += 2) {
          g.moveTo(seg[k][0], seg[k][1]);
          g.lineTo(seg[k + 1][0], seg[k + 1][1]);
        }
      }
    g.strokeStyle = C.contour;
    g.lineWidth = ((li % 4 === 3 ? 1.3 : 0.65) / K) * Math.min(1, K * 1.6);
    g.globalAlpha = li % 4 === 3 ? 0.9 : 0.6;
    g.stroke();
  });
  g.globalAlpha = 1;
  const fh = (x, y) => {
    const i = Math.min(GX, Math.max(0, Math.round(x / cw))),
      j = Math.min(GY, Math.max(0, Math.round(y / ch)));
    return hf[j * (GX + 1) + i];
  };
  for (let n = 0; n < L.trees; n++) {
    const x = r() * LW,
      y = r() * LH,
      h = fh(x, y),
      nz = Math.sin(x / 41) + Math.sin(y / 33 + x / 90) + Math.sin(x / 17 - y / 29) * 0.5;
    if (
      x < 175 ||
      x > 825 ||
      Math.abs(x - riverX(y)) < 24 ||
      h < 0.3 ||
      h > 0.85 ||
      nz < L.tree ||
      (L.sea && y < seaY(x) + 12)
    )
      continue;
    const rr = 2.4 + r() * 2.6;
    g.fillStyle = rgba('forest', 0.75);
    g.beginPath();
    g.arc(x, y, rr, 0, 6.29);
    g.fill();
    g.fillStyle = rgba('ink', 0.12);
    g.beginPath();
    g.arc(x + rr * 0.35, y + rr * 0.35, rr * 0.6, 0, 6.29);
    g.fill();
  }
  const rp = () => {
    g.beginPath();
    for (let y = -10; y <= LH + 10; y += 6) {
      const x = riverX(y);
      y < 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (L.sea) {
    const sea = () => {
      g.beginPath();
      g.moveTo(0, 0);
      for (let x = 0; x <= LW; x += 10) g.lineTo(x, seaY(x));
      g.lineTo(LW, 0);
      g.closePath();
    };
    sea();
    g.fillStyle = C.bank;
    g.fill();
    g.save();
    g.beginPath();
    g.rect(0, 0, LW, LH);
    g.clip();
    g.translate(0, -7);
    sea();
    g.fillStyle = C.river;
    g.fill();
    g.restore();
  }
  rp();
  g.strokeStyle = C.bank;
  g.lineWidth = 20;
  g.stroke();
  rp();
  g.strokeStyle = C.river;
  g.lineWidth = 11;
  g.stroke();
  rp();
  g.strokeStyle = rgba('panel', 0.45);
  g.lineWidth = 1.2;
  g.setLineDash([10, 14]);
  g.stroke();
  g.setLineDash([]);
  const pts = [
    [92, 280],
    [200, 318],
    [330, 260],
    [440, 296],
    [riverX(300), 300],
    [575, 304],
    [680, 250],
    [800, 300],
    [908, 280],
  ];
  const road = () => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx2 = (pts[i][0] + pts[i + 1][0]) / 2,
        my2 = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(pts[i][0], pts[i][1], mx2, my2);
    }
    g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  };
  road();
  g.strokeStyle = C.roadedge;
  g.lineWidth = 8;
  g.stroke();
  road();
  g.strokeStyle = C.road;
  g.lineWidth = 5.5;
  g.stroke();
  road();
  g.strokeStyle = rgba('roadedge', 0.7);
  g.lineWidth = 0.7;
  g.setLineDash([6, 6]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = C.roadedge;
  g.fillRect(riverX(300) - 17, 295, 34, 10);
  g.fillStyle = C.road;
  g.fillRect(riverX(300) - 17, 296.5, 34, 7);
  // Hus langs veien. Holder avstand til basene, elva og veien selv.
  const roadY = (x) => {
    for (let i = 1; i < pts.length; i++)
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1],
          [x1, y1] = pts[i];
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      }
    return pts[pts.length - 1][1];
  };
  for (let n = 0, tries = 0; n < L.houses && tries < L.houses * 12; tries++) {
    const x = 200 + r() * 600,
      side = r() < 0.5 ? -1 : 1,
      y = roadY(x) + side * (14 + r() * 32),
      w = 9 + r() * 7,
      h2 = 7 + r() * 4,
      a = (r() - 0.5) * 0.5;
    if (Math.abs(x - riverX(y)) < 30) continue;
    n++;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = C.shadow;
    g.fillRect(-w / 2 + 1.5, -h2 / 2 + 1.5, w, h2);
    g.fillStyle = C.roof;
    g.fillRect(-w / 2, -h2 / 2, w, h2);
    g.strokeStyle = rgba('ink', 0.35);
    g.lineWidth = 0.5;
    g.strokeRect(-w / 2, -h2 / 2, w, h2);
    g.beginPath();
    g.moveTo(-w / 2, 0);
    g.lineTo(w / 2, 0);
    g.stroke();
    g.restore();
  }
  g.restore();
  if (SEA) seaArea(g, r);
  g.strokeStyle = rgba('ink', 0.08);
  g.lineWidth = 0.6 / K;
  for (let x = 100; x < W; x += 100) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 80; y < H; y += 100) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.fillStyle = rgba('ink', 0.4);
  g.font = `600 ${(11 / K) * Math.min(1, K * 1.4)}px Barlow,sans-serif`;
  g.textAlign = 'center';
  'ABCDEFGHIJKLMNOP'
    .slice(0, Math.round(W / 100))
    .split('')
    .forEach((l, i) => tx(g, 'fillText', l, 50 + i * 100, ROT ? H - 12 : H - 6));
  g.strokeStyle = rgba('ink', 0.25);
  g.lineWidth = 1.2 / K;
  g.strokeRect(0, 0, W, H);
  return t;
}
