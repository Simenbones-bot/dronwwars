/**
 * SVG-tegninger av droner, deler og bakkeforsvar til verksted, fabrikk og rapport.
 */

import { ADD, addsOf, isSub, MOD, nSlots, part } from '../verksted/deler.js';

const A4 = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
const A6 = [0, 1, 2, 3, 4, 5].map((i) => -Math.PI / 2 + Math.PI / 6 + (i * Math.PI) / 3);
export function geo(m) {
  const heavy = m.frame === 'heavy',
    sz = (part('frame', m.frame) || MOD.frame.lite).sz;
  return {
    heavy,
    arms: heavy ? A6 : A4,
    arm: (heavy ? 5.4 : 4.6) * sz,
    rr: (m.motor === 'pow' ? 2.5 : m.motor === 'std' ? 2.1 : 1.7) * sz * (heavy ? 0.82 : 1),
    br: m.frame === 'lite' ? 1.9 : m.frame === 'mid' ? 2.6 : 3.2,
    aw: heavy ? 1.5 : m.frame === 'mid' ? 1.15 : 0.85,
  };
}
/* Halv bredde og halv lengde på skroget. Lette og middels skrog er avlange
   plater (slik de fleste FPV-droner er bygd), tungt skrog er en sekskant. */
export function bodyDim(m, r) {
  if (m.frame === 'lite') return { hw: r * 0.72, hl: r * 1.05 };
  if (m.frame === 'mid') return { hw: r * 0.86, hl: r * 1.05 };
  return { hw: r * 0.866, hl: r };
}
function rrect(c, x, y, w, h, q) {
  c.moveTo(x + q, y);
  c.arcTo(x + w, y, x + w, y + h, q);
  c.arcTo(x + w, y + h, x, y + h, q);
  c.arcTo(x, y + h, x, y, q);
  c.arcTo(x, y, x + w, y, q);
  c.closePath();
}
export function bodyPath(c, m, r) {
  if (m.frame === 'heavy') {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  } else {
    const { hw, hl } = bodyDim(m, r);
    rrect(c, -hw, -hl, 2 * hw, 2 * hl, r * (m.frame === 'lite' ? 0.36 : 0.22));
  }
}
function bodySVG(m, r, fill, extra) {
  const x = extra || '';
  if (m.frame === 'heavy') {
    let p = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      p.push((Math.cos(a) * r).toFixed(2) + ',' + (Math.sin(a) * r).toFixed(2));
    }
    return `<polygon points="${p.join(' ')}" fill="${fill}"${x}/>`;
  }
  const { hw, hl } = bodyDim(m, r);
  return `<rect x="${(-hw).toFixed(2)}" y="${(-hl).toFixed(2)}" width="${(2 * hw).toFixed(2)}" height="${(2 * hl).toFixed(2)}" rx="${(r * (m.frame === 'lite' ? 0.36 : 0.22)).toFixed(2)}" fill="${fill}"${x}/>`;
}
/* Mål i SVG-koordinater (verkstedet tegner i 112 × 112 med dronen i midten). */
function dims(m) {
  const G = geo(m),
    // Tunge droner skaleres ned så de får plass i tegningen.
    k = Math.min(7.2, 50 / (G.arm + 2.5 * part('frame', m.frame).sz * (G.heavy ? 0.82 : 1))),
    br = G.br * k;
  return { G, br, arm: G.arm * k, rr: G.rr * k, ...bodyDim(m, br) };
}
/* Armene sortert: fremre par og bakre par, hver som [venstre, høyre]. */
function armPairs(G) {
  const by = (f) => G.arms.filter((a) => f(Math.sin(a))).sort((a, b) => Math.cos(a) - Math.cos(b));
  return { front: by((v) => v < -0.3), rear: by((v) => v > 0.3) };
}
/* Batteripakkene ligger side om side midt på skroget. Den første er
   hovedbatteriet, resten er ekstra batterier. */
function packs(m, nb) {
  const { hw, hl } = dims(m),
    n = 1 + nb,
    W = hw * 1.3,
    pw = W / n;
  return Array.from({ length: n }, (_, i) => ({
    x: -W / 2 + pw * i + 0.35,
    w: pw - 0.7,
    y: -hl * 0.36,
    h: hl * 0.92,
  }));
}
/* Hver tilleggsdel har sin egen, naturlige plass:
   batteri ved siden av hovedbatteriet, panserplater langs sidene, zoomoptikk
   ved siden av kameraet, stabilisator rundt kameraet og våpenfestet,
   antistøyantenner på de bakre armene og ekstra rotorpar som koaksiale
   propeller på fremre og bakre armpar. j er 0 for første og 1 for andre. */
function addXY(m, k, j, nb) {
  const D = dims(m),
    s = j ? 1 : -1,
    P = armPairs(D.G);
  if (k === 'bat') {
    const p = packs(m, nb)[j + 1];
    return [p.x + p.w / 2, p.y + p.h / 2];
  }
  if (k === 'plate') return [s * (D.hw + 2.4), 0];
  if (k === 'opt') return [s * D.hw * 0.62, -D.hl * 0.72];
  if (k === 'gim') return j ? [0, -D.hl - 1] : [0, -D.hl * 0.72];
  if (k === 'ecm') {
    const a = P.rear[j] || P.rear[0];
    return [Math.cos(a) * D.arm * 0.55, Math.sin(a) * D.arm * 0.55];
  }
  if (k === 'rot') {
    const a = (j ? P.rear : P.front)[1],
      R = D.arm + D.rr * 0.55;
    return [Math.cos(a) * R, Math.sin(a) * R];
  }
  return [0, 0];
}
const nOf = (a, k) => a.filter((x) => x === k).length;
/* Plassen til hver montert tilleggsdel, i samme rekkefølge som addsOf(m). */
export function addSpots(m) {
  if (isSub(m)) {
    const cnt = {};
    return addsOf(m).map((k, i) => {
      const j = (cnt[k] = (cnt[k] || 0) + 1) - 1;
      return [...SUBSPOT(m)[i], k, j];
    });
  }
  const ads = addsOf(m),
    nb = nOf(ads, 'bat'),
    cnt = {};
  return ads.map((k) => {
    const j = (cnt[k] = (cnt[k] || 0) + 1) - 1;
    return [...addXY(m, k, j, nb), k, j];
  });
}
/* Hvor en ny tilleggsdel av typen k ville havnet, eller null om den ikke får plass. */
export function nextAddPos(m, k) {
  const ads = addsOf(m);
  if (ads.length >= nSlots(m.frame)) return null;
  if (!ADD[k]) return [0, 0];
  if (isSub(m)) return nOf(ads, k) >= 2 ? null : SUBSPOT(m)[ads.length];
  const j = nOf(ads, k);
  if (j >= 2) return null;
  return addXY(m, k, j, nOf(ads, 'bat') + (k === 'bat' ? 1 : 0));
}
function addIcon(k, x, y, sc, col) {
  const I = 'var(--ink)';
  let g = '';
  if (k === 'bat')
    g = `<rect x="-6" y="-4" width="11" height="8" rx="1.6" fill="var(--good)" stroke="${I}" stroke-width="1.3"/><rect x="5" y="-1.6" width="1.8" height="3.2" fill="${I}"/><path d="M-3.4 0h4M-1.4 -2v4" stroke="${I}" stroke-width="1.2"/>`;
  else if (k === 'rot')
    g = `<circle r="6.5" fill="${col}" fill-opacity=".18" stroke="${col}" stroke-width="1.3"/><line x1="-5.8" y1="0" x2="5.8" y2="0" stroke="${I}" stroke-width="1.6" stroke-linecap="round"/><circle r="1.5" fill="${I}"/>`;
  else if (k === 'plate') {
    const p = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      p.push((Math.cos(a) * 6.5).toFixed(1) + ',' + (Math.sin(a) * 6.5).toFixed(1));
    }
    g = `<polygon points="${p.join(' ')}" fill="${I}"/><circle r="1.4" fill="var(--panel)"/>`;
  } else if (k === 'opt')
    g = `<rect x="-6.5" y="-4.5" width="8" height="9" rx="1.5" fill="${I}"/><circle cx="2.5" r="4.4" fill="var(--panel)" stroke="${I}" stroke-width="1.6"/><circle cx="2.5" r="1.8" fill="var(--blue)"/>`;
  else if (k === 'gim')
    g = `<circle r="6" fill="var(--panel)" stroke="${I}" stroke-width="1.5"/><ellipse rx="6" ry="2.6" fill="none" stroke="${I}" stroke-width="1.3"/><circle r="2" fill="var(--warm)"/>`;
  else if (k === 'ecm')
    g = `<circle r="6.5" fill="var(--panel)" stroke="${I}" stroke-width="1.2"/><line x1="0" y1="4.5" x2="0" y2="-3" stroke="${I}" stroke-width="1.6"/><path d="M-3.4 -4.6 Q-5.4 -2 -3.4 .6M3.4 -4.6 Q5.4 -2 3.4 .6" fill="none" stroke="${I}" stroke-width="1.2"/><line x1="-4.6" y1="4.6" x2="4.6" y2="-4.6" stroke="var(--red)" stroke-width="1.4"/>`;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc})">${g}</g>`;
}
export function partIcon(c, k) {
  const I = 'var(--ink)',
    Bl = 'var(--blue)',
    Wm = 'var(--warm)';
  let g = subIcon(c, k, I, Bl, Wm);
  if (g);
  else if (c === 'frame')
    g =
      [45, 135, 225, 315]
        .map((a) => {
          const r = (a * Math.PI) / 180;
          return `<line x1="0" y1="0" x2="${(Math.cos(r) * 10).toFixed(1)}" y2="${(Math.sin(r) * 10).toFixed(1)}" stroke="${I}" stroke-width="1.6"/>`;
        })
        .join('') +
      bodySVG(
        {
          frame: k,
        },
        k === 'lite' ? 4.2 : k === 'mid' ? 5.2 : 6.4,
        Bl,
      );
  else if (c === 'motor') {
    const r = k === 'eco' ? 5.5 : k === 'std' ? 7.5 : 9.5;
    g = `<circle r="${r}" fill="${Bl}" fill-opacity=".18" stroke="${Bl}" stroke-width="1.4"/>${k === 'pow' ? `<circle r="${r * 0.6}" fill="none" stroke="${Bl}" stroke-opacity=".6"/>` : ''}<line x1="${-r * 0.9}" y1="0" x2="${r * 0.9}" y2="0" stroke="${I}" stroke-width="1.8" stroke-linecap="round"/><circle r="1.6" fill="${I}"/>`;
  } else if (c === 'sensor')
    g =
      k === 'cam'
        ? `<rect x="-6.5" y="-5" width="13" height="10" rx="2" fill="${I}"/><circle r="3" fill="var(--panel)"/><circle r="1.3" fill="${Bl}"/>`
        : k === 'th'
          ? `<circle r="6.5" fill="${Wm}" stroke="${I}" stroke-width="1.6"/><circle r="2.2" fill="${I}"/>`
          : `<circle r="7.5" fill="none" stroke="${I}" stroke-width="1.6"/><circle r="3.6" fill="none" stroke="${I}" stroke-width="1.2"/><line x1="0" y1="0" x2="5.3" y2="-5.3" stroke="${Wm}" stroke-width="2"/>`;
  else if (c === 'link')
    g =
      k === 'radio'
        ? `<line x1="0" y1="8" x2="0" y2="-3" stroke="${I}" stroke-width="1.8"/><circle cy="-4.5" r="2.1" fill="${I}"/><path d="M-5 -8 Q-7.5 -4.5 -5 -1M5 -8 Q7.5 -4.5 5 -1" fill="none" stroke="${I}" stroke-width="1.3"/>`
        : k === 'fiber'
          ? `<circle cx="-2" cy="-2" r="5.5" fill="var(--panel)" stroke="${I}" stroke-width="2"/><path d="M2 3 C 7 7, 1 9, 9 10" fill="none" stroke="var(--mute)" stroke-width="1.4" stroke-dasharray="2 1.5"/>`
          : `<rect x="-5.5" y="-5.5" width="11" height="11" rx="1.5" fill="var(--panel)" stroke="${I}" stroke-width="1.6"/><rect x="-2.2" y="-2.2" width="4.4" height="4.4" fill="${I}"/>` +
            [-3, 0, 3]
              .map(
                (v) =>
                  `<line x1="${v}" y1="-8.5" x2="${v}" y2="-5.5" stroke="${I}"/><line x1="${v}" y1="5.5" x2="${v}" y2="8.5" stroke="${I}"/>`,
              )
              .join('');
  else if (c === 'armor') {
    const sh = 'M0 -8.5 L7 -5.5 L6.2 3 Q4.2 7.4 0 9.4 Q-4.2 7.4 -6.2 3 L-7 -5.5z';
    g =
      k === 'none'
        ? `<path d="${sh}" fill="none" stroke="var(--mute)" stroke-width="1.4" stroke-dasharray="2.5 2"/>`
        : k === 'light'
          ? `<path d="${sh}" fill="none" stroke="${I}" stroke-width="2.2"/>`
          : `<path d="${sh}" fill="${I}"/><path d="M0 -4.5 L3.2 -3 L2.8 2 Q1.8 4.4 0 5.4" fill="none" stroke="var(--panel)" stroke-width="1.2"/>`;
  } else if (c === 'weapon')
    g =
      k === 'kami'
        ? `<path d="M-5.5 7 L0 -9 L5.5 7z" fill="${Wm}" stroke="${I}" stroke-width="1.4"/>`
        : k === 'mg'
          ? `<rect x="-3.8" y="-10" width="2.8" height="14" fill="${I}"/><rect x="1" y="-10" width="2.8" height="14" fill="${I}"/><rect x="-5.5" y="2" width="11" height="6.5" rx="1.5" fill="${I}"/>`
          : k === 'intc'
            ? `<rect x="-2.7" y="-6" width="5.4" height="15" rx="2.7" fill="${I}"/><path d="M-2.7 -6 l2.7 -4.5 l2.7 4.5z" fill="${Wm}"/>`
            : k === 'jam'
              ? [0, 1, 2]
                  .map(
                    (i) =>
                      `<path d="M${-3 - i * 3} ${5 - i * 3.5} Q0 ${1 - i * 4.5} ${3 + i * 3} ${5 - i * 3.5}" fill="none" stroke="${I}" stroke-width="1.7"/>`,
                  )
                  .join('')
              : k === 'scout'
                ? `<circle r="6.5" fill="var(--panel)" stroke="${I}" stroke-width="2.3"/><circle r="2.8" fill="${Bl}"/>`
                : k === 'relay'
                  ? `<line x1="0" y1="8" x2="0" y2="-6" stroke="${I}" stroke-width="2"/><circle cy="-7" r="2.2" fill="${Bl}"/><path d="M-6 -2 Q-8 -7 -6 -12 M6 -2 Q8 -7 6 -12" fill="none" stroke="${I}" stroke-width="1.6"/><rect x="-4" y="5" width="8" height="4" rx="1" fill="${I}"/>`
                  : k === 'decoy'
                    ? `<path d="M-5.5 7 L0 -9 L5.5 7z" fill="none" stroke="${I}" stroke-width="1.6" stroke-dasharray="2.4 1.6"/><circle cy="1.5" r="2.2" fill="${Wm}"/>`
                    : `<path d="M-3 6.5 l-2 4 h10 l-2 -4z" fill="${I}"/><ellipse rx="4.8" ry="8" fill="${I}"/><rect x="-4.8" y="-3" width="9.6" height="2.4" fill="${Wm}"/>`;
  else g = addIcon(k, 0, 0, 1.3, 'var(--blue)');
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true">${g}</svg>`;
}
export function slotPos(m, c) {
  if (isSub(m)) {
    const { hw, hl } = subDim(m);
    return (
      {
        frame: [0, 0],
        motor: [0, hl + 5],
        sensor: [0, -hl * 0.78],
        link: [0, hl * 0.5],
        armor: [hw + 4, -10],
        weapon: [0, -hl - 6],
      }[c] || [0, 0]
    );
  }
  const D = dims(m);
  if (c === 'add') return [0, 0];
  if (c === 'motor') {
    const a = D.G.arms[0];
    return [Math.cos(a) * D.arm, Math.sin(a) * D.arm];
  }
  return (
    {
      frame: [0, 0],
      sensor: [0, -D.hl * 0.72],
      link: [0, D.hl * 0.8],
      armor: [D.hw + 3, -D.hl * 0.6],
      weapon: [0, -D.hl - 10],
    }[c] || [0, 0]
  );
}
export function svgToPx(svg, x, y) {
  const r = svg.getBoundingClientRect();
  return [r.left + ((x + 56) / 112) * r.width, r.top + ((y + 56) / 112) * r.height];
}
const f1 = (v) => v.toFixed(1);
/* To propellblader som en sti i absolutte koordinater (CSS-rotasjonen trenger
   at gruppen ikke har egen transform). */
function blades(x, y, L, w, a0) {
  let d = '';
  for (const a of [a0, a0 + Math.PI]) {
    const ux = Math.cos(a),
      uy = Math.sin(a),
      px = -uy,
      py = ux,
      P = (t, q) => f1(x + ux * L * t + px * w * q) + ' ' + f1(y + uy * L * t + py * w * q);
    d += `M${P(0.12, 0.35)} Q${P(0.45, 1.15)} ${P(1, 0.25)} L${P(0.98, -0.3)} Q${P(0.5, -0.6)} ${P(0.12, -0.35)}Z`;
  }
  return d;
}
const DASH = 'fill="none" stroke="var(--mute)" stroke-width="1.2" stroke-dasharray="2.5 2"';
export function droneSVG(m, col, anim, edit) {
  if (isSub(m)) return subSVG(m, col, anim, edit);
  const D = dims(m),
    G = D.G,
    { arm, rr, br, hw, hl } = D,
    I = 'var(--ink)',
    ads = addsOf(m),
    spots = addSpots(m),
    P = armPairs(G),
    nb = nOf(ads, 'bat'),
    coax = new Set();
  spots.forEach(([, , k, j]) => {
    if (k === 'rot') (j ? P.rear : P.front).forEach((a) => coax.add(a));
  });
  let g = '';
  // Skygge
  g += `<g transform="translate(5 7)">${G.arms.map((a) => `<circle cx="${f1(Math.cos(a) * arm)}" cy="${f1(Math.sin(a) * arm)}" r="${f1(rr * 0.9)}" fill="var(--shadow)"/>`).join('')}${bodySVG(m, br * 1.2, 'var(--shadow)')}</g>`;
  if (m.link === 'fiber')
    g += `<path d="M0 ${f1(hl * 0.8)} C 10 ${f1(hl + 16)}, -10 ${f1(hl + 26)}, 6 56" fill="none" stroke="var(--mute)" stroke-width="1.3" stroke-dasharray="3 2"/>`;
  // Våpen som henger under skroget og stikker frem
  if (m.weapon === 'kami')
    g += `<rect x="-2.9" y="${f1(-hl - 5)}" width="5.8" height="${f1(hl * 0.9 + 5)}" rx="1.2" fill="var(--olive)" stroke="${I}" stroke-width="1"/><path d="M-2.9 ${f1(-hl - 5)} C -2.9 ${f1(-hl - 12)}, -1 ${f1(-hl - 16)}, 0 ${f1(-hl - 17)} C 1 ${f1(-hl - 16)}, 2.9 ${f1(-hl - 12)}, 2.9 ${f1(-hl - 5)}Z" fill="var(--warm)" stroke="${I}" stroke-width="1.1"/><circle cy="${f1(-hl - 17)}" r="1.1" fill="${I}"/>`;
  if (m.weapon === 'mg')
    g += `<rect x="-1" y="${f1(-hl - 18)}" width="2" height="${f1(hl * 0.6 + 18)}" fill="${I}"/><rect x="-1.9" y="${f1(-hl - 20)}" width="3.8" height="3" rx=".6" fill="${I}"/><rect x="-3" y="${f1(-hl - 3)}" width="6" height="${f1(hl * 0.8)}" rx="1" fill="var(--carbon)" stroke="${I}" stroke-width=".9"/><rect x="${f1(hw * 0.35)}" y="${f1(-hl * 0.55)}" width="${f1(hw * 0.75)}" height="${f1(hl * 0.6)}" rx="1" fill="var(--olive)" stroke="${I}" stroke-width=".9"/>`;
  // Tunge droner har en arm rett ut til siden, så skinnene sitter litt lenger frem.
  const ry = G.heavy ? -18 : 0;
  if (m.weapon === 'intc')
    [-1, 1].forEach((sd) => {
      const x = sd * (hw + 8);
      g += `<g transform="translate(0 ${ry})">`;
      g += `<line x1="${f1(sd * hw * 0.6)}" y1="0" x2="${f1(x)}" y2="0" stroke="${I}" stroke-width="2"/><path d="M${f1(x - 4)} 13 l1.6 -4 h4.8 l1.6 4z" fill="${I}"/><rect x="${f1(x - 2.5)}" y="-11" width="5" height="22" rx="2.2" fill="var(--panel2)" stroke="${I}" stroke-width="1.1"/><path d="M${f1(x - 2.5)} -9 C ${f1(x - 2.5)} -13, ${f1(x - 1)} -15, ${f1(x)} -15.5 C ${f1(x + 1)} -15, ${f1(x + 2.5)} -13, ${f1(x + 2.5)} -9z" fill="var(--warm)" stroke="${I}" stroke-width="1"/></g>`;
    });
  if (m.weapon === 'bomb')
    [-1, 1].forEach((sd) => {
      const x = sd * (hw + 9);
      g += `<g transform="translate(0 ${ry})">`;
      g += `<line x1="${f1(sd * hw * 0.6)}" y1="-1" x2="${f1(x)}" y2="-1" stroke="${I}" stroke-width="2.2"/><path d="M${f1(x - 4.5)} 12.5 h9 l-1.4 -4.5 h-6.2z" fill="${I}"/><path d="M${f1(x)} -11 C ${f1(x + 5.4)} -10, ${f1(x + 5.4)} 4, ${f1(x + 2)} 9 h-4 C ${f1(x - 5.4)} 4, ${f1(x - 5.4)} -10, ${f1(x)} -11z" fill="var(--olive)" stroke="${I}" stroke-width="1.1"/><rect x="${f1(x - 4.6)}" y="-4" width="9.2" height="2.2" fill="var(--warm)"/></g>`;
    });
  // Armer i karbonfiber, smalere ut mot motoren
  g += G.arms
    .map((a) => {
      const ux = Math.cos(a),
        uy = Math.sin(a),
        w0 = G.aw * (br / G.br) * 0.5,
        w1 = w0 * 0.62,
        pt = (t, w) => f1(ux * arm * t - uy * w) + ',' + f1(uy * arm * t + ux * w);
      return `<polygon points="${pt(0, w0)} ${pt(1, w1)} ${pt(1, -w1)} ${pt(0, -w0)}" fill="var(--carbon)" stroke="${I}" stroke-width=".7"/><line x1="${f1(ux * arm * 0.3 - uy * w1 * 0.35)}" y1="${f1(uy * arm * 0.3 + ux * w1 * 0.35)}" x2="${f1(ux * arm * 0.85 - uy * w1 * 0.35)}" y2="${f1(uy * arm * 0.85 + ux * w1 * 0.35)}" stroke="#fff" stroke-opacity=".16" stroke-width="1"/>`;
    })
    .join('');
  // Motorer og propeller
  const bell = rr * (m.motor === 'pow' ? 0.36 : m.motor === 'std' ? 0.32 : 0.28);
  g += G.arms
    .map((a, i) => {
      const x = Math.cos(a) * arm,
        y = Math.sin(a) * arm,
        a0 = 0.6 + i * 1.1;
      if (!m.motor)
        return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr * 0.28)}" fill="var(--panel)" stroke="var(--mute)" stroke-width="1.2"/><circle cx="${f1(x)}" cy="${f1(y)}" r=".9" fill="var(--mute)"/>${edit ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" ${DASH}/>` : ''}`;
      let o = '';
      if (coax.has(a))
        o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr * 1.08)}" fill="${col}" fill-opacity=".07" stroke="${col}" stroke-opacity=".55" stroke-width="1"/><g class="${anim ? 'rot' + (i % 2 ? '' : ' ccw') : ''}"><path d="${blades(x, y, rr * 1.02, rr * 0.15, a0 + 1.57)}" fill="${I}" fill-opacity=".38"/></g>`;
      o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" fill="${col}" fill-opacity=".1" stroke="${col}" stroke-opacity=".8" stroke-width="1.1"/>`;
      if (coax.has(a))
        o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(bell * 1.4)}" fill="var(--carbon)" stroke="${I}" stroke-width=".8"/>`;
      o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(bell)}" fill="var(--metal)" stroke="${I}" stroke-width="1"/>`;
      if (m.motor === 'pow')
        o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(bell * 0.66)}" fill="none" stroke="${I}" stroke-width=".8" stroke-dasharray="1.2 1"/>`;
      o += `<g class="${anim ? 'rot' + (i % 2 ? ' ccw' : '') : ''}"><path d="${blades(x, y, rr * 0.95, rr * 0.15, a0)}" fill="${I}" fill-opacity=".78"/><circle cx="${f1(x)}" cy="${f1(y)}" r="1.5" fill="${I}"/></g>`;
      return o;
    })
    .join('');
  // Panserskall rundt skroget
  if (m.armor === 'light' || m.armor === 'heavy')
    g += bodySVG(
      m,
      br + (m.armor === 'heavy' ? 5.5 : 3),
      'var(--olive)',
      ` stroke="${I}" stroke-width="1.1"`,
    );
  if (m.armor === 'heavy')
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sy]) => {
      g += `<circle cx="${f1(sx * (hw + 2.6))}" cy="${f1(sy * (hl + 1.2))}" r="1" fill="${I}"/>`;
    });
  // Panserplater langs sidene
  spots.forEach(([x, , k]) => {
    if (k !== 'plate') return;
    g += `<rect x="${f1(x - 1.8)}" y="${f1(-hl * 0.62)}" width="3.6" height="${f1(hl * 1.24)}" rx=".8" fill="var(--olive)" stroke="${I}" stroke-width="1"/><circle cx="${f1(x)}" cy="${f1(-hl * 0.45)}" r=".8" fill="${I}"/><circle cx="${f1(x)}" cy="${f1(hl * 0.45)}" r=".8" fill="${I}"/>`;
  });
  // Skroget: karbonplate med toppdeksel i lagfargen og avstandsskruer
  g += bodySVG(m, br, 'var(--carbon)', ` stroke="${I}" stroke-width="1"`);
  g += bodySVG(m, br * 0.84, col);
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sy]) => {
    g += `<circle cx="${f1(sx * hw * 0.62)}" cy="${f1(sy * hl * 0.74)}" r="1.1" fill="var(--metal)" stroke="${I}" stroke-width=".5"/>`;
  });
  // Batterier: hovedbatteriet følger med motoren, ekstra batterier ligger ved siden av
  if (m.motor || nb) {
    const pk = packs(m, nb);
    pk.forEach((p, i) => {
      if (!i && !m.motor) return;
      g += `<rect x="${f1(p.x)}" y="${f1(p.y)}" width="${f1(p.w)}" height="${f1(p.h)}" rx="1.3" fill="var(--lipo)" stroke="${I}" stroke-width=".9"/><rect x="${f1(p.x + 0.8)}" y="${f1(p.y + 1)}" width="${f1(Math.max(0.6, p.w - 1.6))}" height="2" fill="${i ? 'var(--good)' : 'var(--panel)'}" fill-opacity="${i ? 1 : 0.55}"/>`;
    });
    const x0 = pk[m.motor ? 0 : 1].x,
      x1 = pk[pk.length - 1].x + pk[pk.length - 1].w;
    [0.05, 0.38].forEach((t) => {
      g += `<rect x="${f1(x0 - 1.2)}" y="${f1(-hl * 0.36 + hl * 0.92 * t + hl * 0.15)}" width="${f1(x1 - x0 + 2.4)}" height="1.8" fill="${I}" fill-opacity=".75"/>`;
    });
  }
  // Sensor foran på skroget
  const sy = -hl * 0.72;
  if (m.sensor === 'cam')
    g += `<rect x="-3.2" y="${f1(sy - 2.6)}" width="6.4" height="5.2" rx="1.2" fill="${I}"/><circle cy="${f1(sy - 0.4)}" r="1.8" fill="var(--blue)"/><circle cx="-.6" cy="${f1(sy - 1)}" r=".5" fill="#fff"/>`;
  else if (m.sensor === 'th')
    g += `<rect x="-4.2" y="${f1(sy - 3)}" width="8.4" height="6" rx="1.4" fill="${I}"/><circle cy="${f1(sy - 0.3)}" r="2.5" fill="var(--warm)" stroke="var(--carbon)" stroke-width="1"/>`;
  else if (m.sensor === 'radar')
    g += `<rect x="${f1(-hw * 0.6)}" y="${f1(sy - 2.6)}" width="${f1(hw * 1.2)}" height="4.6" rx=".8" fill="var(--panel2)" stroke="${I}" stroke-width="1.1"/>${[-0.3, 0, 0.3].map((t) => `<line x1="${f1(hw * t)}" y1="${f1(sy - 2.2)}" x2="${f1(hw * t)}" y2="${f1(sy + 1.6)}" stroke="${I}" stroke-width=".6"/>`).join('')}`;
  else if (edit) g += `<circle cy="${f1(sy)}" r="4.2" ${DASH}/>`;
  // Styring bak på skroget
  const ly = hl * 0.8;
  if (m.link === 'radio')
    g += `<rect x="-2.6" y="${f1(ly - 1.6)}" width="5.2" height="3.4" rx=".8" fill="${I}"/>${[-1, 1].map((sd) => `<line x1="${sd * 1.4}" y1="${f1(ly + 1)}" x2="${sd * 6}" y2="${f1(hl + 11)}" stroke="${I}" stroke-width="1.4" stroke-linecap="round"/><circle cx="${sd * 6}" cy="${f1(hl + 11)}" r="1.6" fill="${I}"/>`).join('')}`;
  else if (m.link === 'fiber')
    g += `<circle cy="${f1(ly)}" r="4.6" fill="var(--panel)" stroke="${I}" stroke-width="1.6"/><circle cy="${f1(ly)}" r="2.6" fill="none" stroke="var(--mute)" stroke-width=".8"/><circle cy="${f1(ly)}" r="1.1" fill="${I}"/>`;
  else if (m.link === 'auto')
    g += `<rect x="-4" y="${f1(ly - 3)}" width="8" height="6" rx="1" fill="var(--panel)" stroke="${I}" stroke-width="1.3"/><rect x="-1.6" y="${f1(ly - 1.6)}" width="3.2" height="3.2" fill="${I}"/>`;
  else if (edit) g += `<circle cy="${f1(ly)}" r="4.2" ${DASH}/>`;
  // Last foran
  const wy = -hl - 6;
  if (m.weapon === 'jam')
    g +=
      `<rect x="-5" y="${f1(-hl - 3)}" width="10" height="5" rx="1" fill="var(--panel2)" stroke="${I}" stroke-width="1.2"/>` +
      [0, 1, 2]
        .map(
          (i) =>
            `<path d="M${-5 - i * 4} ${f1(-hl - 5 - i * 4)} Q0 ${f1(-hl - 10 - i * 6)} ${5 + i * 4} ${f1(-hl - 5 - i * 4)}" fill="none" stroke="${I}" stroke-width="1.6"/>`,
        )
        .join('');
  else if (m.weapon === 'scout')
    g += `<circle cy="${f1(wy)}" r="6" fill="var(--panel)" stroke="${I}" stroke-width="2"/><circle cy="${f1(wy)}" r="2.8" fill="var(--blue)"/><circle cx="-1" cy="${f1(wy - 1)}" r=".8" fill="#fff"/>`;
  // Relé: en kort mast med antenne foran på skroget.
  else if (m.weapon === 'relay')
    g += `<rect x="-3" y="${f1(-hl - 3)}" width="6" height="4" rx="1" fill="var(--panel2)" stroke="${I}" stroke-width="1.1"/><line x1="0" y1="${f1(-hl - 3)}" x2="0" y2="${f1(-hl - 14)}" stroke="${I}" stroke-width="1.6"/><circle cy="${f1(-hl - 15)}" r="2" fill="var(--blue)" stroke="${I}" stroke-width=".8"/>${[-1, 1].map((sd) => `<path d="M${sd * 5} ${f1(-hl - 8)} Q${sd * 8} ${f1(-hl - 13)} ${sd * 5} ${f1(-hl - 18)}" fill="none" stroke="${I}" stroke-width="1.2"/>`).join('')}`;
  // Lokkedue: en lett skjerm formet som en stridsspiss, med radarreflektor.
  else if (m.weapon === 'decoy')
    g += `<path d="M-5 ${f1(-hl - 1)} L0 ${f1(-hl - 14)} L5 ${f1(-hl - 1)}z" fill="var(--sand)" stroke="${I}" stroke-width="1.1" stroke-dasharray="2 1.2"/><circle cy="${f1(-hl - 5)}" r="1.8" fill="var(--metal)" stroke="${I}" stroke-width=".7"/>`;
  else if (!m.weapon && edit)
    g += `<rect x="-5" y="${f1(-hl - 15)}" width="10" height="13" rx="2" ${DASH}/>`;
  // Tilleggsdeler som sitter oppå
  spots.forEach(([x, y, k, j]) => {
    if (k === 'opt')
      g += `<rect x="${f1(x - 1.9)}" y="${f1(y - 2)}" width="3.8" height="6" rx="1" fill="${I}"/><circle cx="${f1(x)}" cy="${f1(y - 2)}" r="2" fill="var(--blue)" stroke="${I}" stroke-width=".9"/>`;
    else if (k === 'gim')
      g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${j ? 4.4 : 5.4}" fill="none" stroke="var(--metal)" stroke-width="1.6"/><path d="M${f1(x - (j ? 4.4 : 5.4))} ${f1(y)} h-1.6 M${f1(x + (j ? 4.4 : 5.4))} ${f1(y)} h1.6" stroke="${I}" stroke-width="1.6"/>`;
    else if (k === 'ecm')
      g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="3.4" fill="var(--panel2)" stroke="${I}" stroke-width="1.1"/>${[0, 1, 2, 3].map((q) => `<circle cx="${f1(x + Math.cos(q * 1.571) * 1.7)}" cy="${f1(y + Math.sin(q * 1.571) * 1.7)}" r=".55" fill="${I}"/>`).join('')}`;
  });
  if (edit)
    g += `<g class="hs"><circle r="${f1(br * 0.95)}" data-act="tcat" data-c="frame"><title>Skrog</title></circle>${G.arms.map((a) => `<circle cx="${f1(Math.cos(a) * arm)}" cy="${f1(Math.sin(a) * arm)}" r="${f1(rr)}" data-act="tcat" data-c="motor"><title>Motor</title></circle>`).join('')}<circle cy="${f1(-hl - 10)}" r="9" data-act="tcat" data-c="weapon"><title>Last</title></circle><circle cy="${f1(sy)}" r="6" data-act="tcat" data-c="sensor"><title>Sensor</title></circle><circle cy="${f1(ly)}" r="6" data-act="tcat" data-c="link"><title>Styring</title></circle>${spots.map(([x, y, k], i) => `<circle class="rm" cx="${f1(x)}" cy="${f1(y)}" r="${k === 'bat' ? 5 : 6.5}" data-act="unadd" data-i="${i}"><title>Ta av ${ADD[k].n.toLowerCase()}</title></circle>`).join('')}</g>`;
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${g}</svg>`;
}
/* Ikoner for bakkeforsvaret i fabrikken: sandsekkvoll og våpenet sett ovenfra. */
export function defSVG(k) {
  const I = 'var(--ink)',
    b = `<circle r="38" fill="var(--concrete)"/><circle r="34" fill="none" stroke="var(--sand)" stroke-width="9"/><circle r="38.5" fill="none" stroke="${I}" stroke-width="1.4" stroke-dasharray="6 3" stroke-opacity=".5"/><circle r="29.5" fill="none" stroke="${I}" stroke-width="1.4" stroke-dasharray="6 3" stroke-opacity=".5"/>`;
  let g = '';
  if (k === 'point')
    g = `<rect x="-7.5" y="-50" width="5" height="36" fill="${I}"/><rect x="2.5" y="-50" width="5" height="36" fill="${I}"/><rect x="-9" y="-52" width="8" height="5" fill="${I}"/><rect x="1" y="-52" width="8" height="5" fill="${I}"/><circle r="18" fill="var(--blue)" stroke="${I}" stroke-width="3"/><rect x="-11" y="-5" width="22" height="12" rx="2" fill="var(--carbon)"/><circle cx="-6" cy="-7" r="6" fill="#fff" fill-opacity=".25"/>`;
  else if (k === 'area')
    g =
      `<rect x="-16" y="-28" width="32" height="56" rx="3" fill="var(--olive)" stroke="${I}" stroke-width="3"/><rect x="-14" y="-28" width="28" height="12" rx="2" fill="var(--carbon)"/><rect x="-14.5" y="-11" width="29" height="34" rx="2" fill="var(--blue)" stroke="${I}" stroke-width="3"/>` +
      [
        [-7, -2],
        [7, -2],
        [-7, 14],
        [7, 14],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${I}"/>`)
        .join('');
  else if (k === 'mine')
    // Sjømine under vann: kule med horn
    return `<svg viewBox="-56 -56 112 112" aria-hidden="true"><circle r="40" fill="var(--river)"/>${[
      0, 1, 2, 3, 4, 5,
    ]
      .map((i) => {
        const a = (i * Math.PI) / 3,
          c = Math.cos(a),
          sn = Math.sin(a);
        return `<line x1="${(c * 14).toFixed(1)}" y1="${(sn * 14).toFixed(1)}" x2="${(c * 25).toFixed(1)}" y2="${(sn * 25).toFixed(1)}" stroke="${I}" stroke-width="4" stroke-linecap="round"/>`;
      })
      .join(
        '',
      )}<circle r="17" fill="var(--carbon)" stroke="${I}" stroke-width="3"/><circle r="6" fill="var(--blue)"/></svg>`;
  else if (k === 'boat')
    // Patruljebåt sett ovenfra
    return `<svg viewBox="-56 -56 112 112" aria-hidden="true"><circle r="40" fill="var(--river)"/><path d="M-36 -11 H18 L38 0 L18 11 H-36 Z" fill="var(--metal)" stroke="${I}" stroke-width="3" stroke-linejoin="round"/><rect x="-22" y="-7" width="18" height="14" rx="2" fill="var(--blue)" stroke="${I}" stroke-width="2.5"/><circle cx="14" r="5" fill="var(--carbon)"/><path d="M14 0 H30" stroke="${I}" stroke-width="3.4" stroke-linecap="round"/></svg>`;
  else if (k === 'asw')
    // Sonarbøye i vannet med dypvannsbomber
    return `<svg viewBox="-56 -56 112 112" aria-hidden="true"><circle r="40" fill="var(--river)"/>${[
      30, 22,
    ]
      .map(
        (r) =>
          `<circle r="${r}" fill="none" stroke="var(--panel)" stroke-width="2" stroke-opacity=".7"/>`,
      )
      .join(
        '',
      )}<circle r="14" fill="var(--blue)" stroke="${I}" stroke-width="3"/><circle r="5" fill="var(--warm)" stroke="${I}" stroke-width="2"/>${[
      -1, 1,
    ]
      .map(
        (sd) =>
          `<rect x="${sd * 24 - 5}" y="-8" width="10" height="16" rx="5" fill="var(--carbon)" stroke="${I}" stroke-width="2"/>`,
      )
      .join('')}</svg>`;
  else
    g =
      [0, 2.09, 4.19]
        .map(
          (a) =>
            `<line x1="6" y1="-6" x2="${(6 + Math.cos(a) * 27).toFixed(1)}" y2="${(-6 + Math.sin(a) * 27).toFixed(1)}" stroke="${I}" stroke-width="1.5" stroke-opacity=".5"/>`,
        )
        .join('') +
      `<rect x="-22" y="4" width="25" height="17" rx="2" fill="var(--blue)" stroke="${I}" stroke-width="3"/><circle cx="6" cy="-6" r="7" fill="var(--carbon)"/><path d="M-8 -6 H20 M6 -20 V8" stroke="${I}" stroke-width="3.4" stroke-linecap="round"/>` +
      [10, 17]
        .map(
          (r) =>
            `<path d="M${6 - r * 0.7} ${-6 - r * 0.7} A ${r} ${r} 0 0 1 ${6 + r * 0.7} ${-6 - r * 0.7}" fill="none" stroke="var(--blue)" stroke-width="2.6"/>`,
        )
        .join('');
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${b}${g}</svg>`;
}

/* ---- Undervannsdroner (kampanje 2) ---- */
/* Halv bredde og halv lengde på ubåtskroget i verkstedets 112 × 112. */
function subDim(m) {
  return m.frame === 'ubt' ? { hw: 13, hl: 42 } : { hw: 10, hl: 36 };
}
/* Hvor tykt panseret rundt ubåtskroget er. */
function subPad(m) {
  return m.armor === 'heavy' ? 4.5 : m.armor === 'light' ? 2.5 : 0;
}
/* Plassene til tilleggsdeler på et ubåtskrog: parvis langs sidene, utenpå
   panseret. Med torpedoer sitter rørene midtskips, og lommene flyttes akter
   for rørene i stedet for å ligge oppå dem. */
function SUBSPOT(m) {
  const { hw, hl } = subDim(m),
    p = subPad(m),
    // Lommen ligger inntil skroget (eller panseret) der det er på sitt bredeste.
    side = (y) => (hw + p) * Math.sqrt(Math.max(0, 1 - (y / (hl + p)) ** 2)) + 3.5,
    ys = m.weapon === 'torp' ? [hl * 0.25 + 7, hl * 0.25 + 7, hl * 0.25 + 20] : [-8, -8, 14];
  return ys.map((y, i) => [(i === 1 ? 1 : -1) * side(i === 2 ? y - 6 : y), y]);
}
function subIcon(c, k, I, Bl, Wm) {
  if (c === 'frame' && (k === 'ubl' || k === 'ubt')) {
    const w = k === 'ubt' ? 5 : 3.8;
    return `<ellipse rx="${w}" ry="10.5" fill="var(--carbon)" stroke="${I}" stroke-width="1"/><ellipse cy="-1" rx="${w * 0.55}" ry="5.5" fill="${Bl}"/><rect x="-1.6" y="-4" width="3.2" height="4" fill="${I}"/>`;
  }
  if (c === 'motor' && k === 'prop')
    return `<circle r="2" fill="${I}"/><path d="M0 0 C 3 -6, 7 -6, 7 -2 Z M0 0 C -3 6, -7 6, -7 2 Z M0 0 C 6 3, 6 7, 2 7 Z M0 0 C -6 -3, -6 -7, -2 -7 Z" fill="${Bl}" stroke="${I}" stroke-width=".8"/>`;
  if (c === 'motor' && k === 'vjet')
    return `<rect x="-5" y="-9" width="10" height="13" rx="3" fill="var(--metal)" stroke="${I}" stroke-width="1.2"/><ellipse cy="5" rx="6.5" ry="3" fill="${I}"/><path d="M-3 9 q3 3 6 0" fill="none" stroke="${Bl}" stroke-width="1.4"/>`;
  if (c === 'sensor' && (k === 'sonar' || k === 'psonar'))
    return (
      `<circle cy="4" r="4.2" fill="var(--panel2)" stroke="${I}" stroke-width="1.4"/>` +
      (k === 'sonar' ? [6, 9.5] : [6])
        .map(
          (r) =>
            `<path d="M${-r} ${4 - r * 0.7} A ${r} ${r} 0 0 1 ${r} ${4 - r * 0.7}" fill="none" stroke="${Bl}" stroke-width="1.5"/>`,
        )
        .join('')
    );
  if (c === 'link' && k === 'akust')
    return `<rect x="-3" y="1" width="6" height="7" rx="1" fill="${I}"/>${[4, 7]
      .map(
        (r) =>
          `<path d="M${-r} ${1 - r * 0.6} Q0 ${-r * 1.4} ${r} ${1 - r * 0.6}" fill="none" stroke="${I}" stroke-width="1.3"/>`,
      )
      .join('')}`;
  if (c === 'weapon' && k === 'torp')
    return `<rect x="-2.6" y="-9" width="5.2" height="17" rx="2.6" fill="var(--metal)" stroke="${I}" stroke-width="1.2"/><path d="M-2.6 -6 C -2.6 -10, 2.6 -10, 2.6 -6" fill="${Wm}"/><path d="M-4 9 h8" stroke="${I}" stroke-width="1.4"/>`;
  return '';
}
/* Undervannsdrone i verkstedet, sett ovenfra med baugen opp. */
function subSVG(m, col, anim, edit) {
  const { hw, hl } = subDim(m),
    I = 'var(--ink)',
    spots = addSpots(m);
  const hull = (rw, rl, fill, extra) =>
    `<ellipse rx="${f1(rw)}" ry="${f1(rl)}" fill="${fill}"${extra || ''}/>`;
  let g = '';
  // Vannflate og skygge
  g += `<ellipse cx="4" cy="6" rx="${f1(hw * 1.2)}" ry="${f1(hl * 1.05)}" fill="var(--shadow)"/>`;
  // Torpedorør langs sidene, festet utenpå panseret så de alltid synes
  if (m.weapon === 'torp')
    [-1, 1].forEach((sd) => {
      const x = sd * (hw + subPad(m) + 3.5);
      g += `<rect x="${f1(x - 2.6)}" y="${f1(-hl * 0.7)}" width="5.2" height="${f1(hl * 0.95)}" rx="2.6" fill="var(--metal)" stroke="${I}" stroke-width="1"/><path d="M${f1(x - 2.6)} ${f1(-hl * 0.55)} C ${f1(x - 2.6)} ${f1(-hl * 0.78)}, ${f1(x + 2.6)} ${f1(-hl * 0.78)}, ${f1(x + 2.6)} ${f1(-hl * 0.55)}z" fill="var(--warm)" stroke="${I}" stroke-width=".9"/>`;
    });
  // Panser rundt skroget
  if (m.armor === 'light' || m.armor === 'heavy')
    g += hull(
      hw + (m.armor === 'heavy' ? 4.5 : 2.5),
      hl + (m.armor === 'heavy' ? 4.5 : 2.5),
      'var(--olive)',
      ` stroke="${I}" stroke-width="1.1"`,
    );
  // Skroget, dekket i lagfargen og tårnet
  g += hull(hw, hl, 'var(--carbon)', ` stroke="${I}" stroke-width="1.2"`);
  g += hull(hw * 0.62, hl * 0.72, col);
  g += `<rect x="${f1(-hw * 0.45)}" y="${f1(-hl * 0.32)}" width="${f1(hw * 0.9)}" height="${f1(hl * 0.36)}" rx="${f1(hw * 0.4)}" fill="var(--carbon)" stroke="${I}" stroke-width="1"/>`;
  g += `<line x1="${f1(-hw * 1.1)}" y1="${f1(-hl * 0.15)}" x2="${f1(hw * 1.1)}" y2="${f1(-hl * 0.15)}" stroke="${I}" stroke-width="2.2" stroke-linecap="round"/>`;
  // Ror bak
  g += `<path d="M${f1(-hw * 0.9)} ${f1(hl * 0.86)} h${f1(hw * 1.8)} M0 ${f1(hl * 0.7)} v${f1(hl * 0.3)}" stroke="${I}" stroke-width="2" stroke-linecap="round"/>`;
  // Motor bak: propell eller vannjet
  const my = hl + 5;
  if (m.motor === 'prop')
    g += `<g class="${anim ? 'rot' : ''}"><path d="${blades(0, my, 7, 2.2, 0.4)}" fill="${I}" fill-opacity=".8"/><path d="${blades(0, my, 7, 2.2, 1.97)}" fill="${I}" fill-opacity=".8"/></g><circle cy="${f1(my)}" r="1.8" fill="var(--metal)" stroke="${I}" stroke-width=".8"/>`;
  else if (m.motor === 'vjet')
    g += `<rect x="-5" y="${f1(hl - 4)}" width="10" height="10" rx="3" fill="var(--metal)" stroke="${I}" stroke-width="1.1"/><ellipse cy="${f1(my + 2)}" rx="5" ry="2.2" fill="${I}"/>`;
  else if (edit) g += `<circle cy="${f1(my)}" r="6" ${DASH}/>`;
  // Sensor i baugen
  const sy = -hl * 0.78;
  if (m.sensor === 'sonar' || m.sensor === 'psonar') {
    g += `<circle cy="${f1(sy)}" r="${m.sensor === 'sonar' ? 4.6 : 3.4}" fill="var(--panel2)" stroke="${I}" stroke-width="1.1"/>`;
    if (m.sensor === 'sonar')
      g += [9, 14]
        .map(
          (r) =>
            `<path d="M${-r * 0.8} ${f1(sy - r * 0.6)} A ${r} ${r} 0 0 1 ${r * 0.8} ${f1(sy - r * 0.6)}" fill="none" stroke="var(--blue)" stroke-width="1.2" stroke-opacity=".6"/>`,
        )
        .join('');
  } else if (edit) g += `<circle cy="${f1(sy)}" r="4.2" ${DASH}/>`;
  // Styring på ryggen bak tårnet
  const ly = hl * 0.5;
  if (m.link === 'akust')
    g += `<rect x="-2.6" y="${f1(ly - 2.5)}" width="5.2" height="5" rx="1" fill="${I}"/><path d="M-5 ${f1(ly + 4)} q5 4 10 0" fill="none" stroke="var(--panel)" stroke-width="1.1"/>`;
  else if (m.link === 'auto')
    g += `<rect x="-3.8" y="${f1(ly - 3)}" width="7.6" height="6" rx="1" fill="var(--panel)" stroke="${I}" stroke-width="1.2"/><rect x="-1.5" y="${f1(ly - 1.5)}" width="3" height="3" fill="${I}"/>`;
  else if (edit) g += `<circle cy="${f1(ly)}" r="4.2" ${DASH}/>`;
  // Stridshode i baugen for kamikaze
  if (m.weapon === 'kami')
    g += `<path d="M${f1(-hw * 0.55)} ${f1(-hl + 3)} C ${f1(-hw * 0.5)} ${f1(-hl - 8)}, ${f1(hw * 0.5)} ${f1(-hl - 8)}, ${f1(hw * 0.55)} ${f1(-hl + 3)}z" fill="var(--warm)" stroke="${I}" stroke-width="1.1"/>`;
  else if (!m.weapon && edit)
    g += `<rect x="-5" y="${f1(-hl - 14)}" width="10" height="12" rx="2" ${DASH}/>`;
  // Tilleggsdeler i side-lommer
  spots.forEach(([x, y, k]) => {
    g += `<g transform="translate(${f1(x)} ${f1(y)})"><rect x="-4" y="-6" width="8" height="12" rx="2" fill="var(--panel2)" stroke="${I}" stroke-width=".9"/>${addIcon(k, 0, 0, 0.55, 'var(--blue)')}</g>`;
  });
  if (edit)
    g += `<g class="hs"><circle r="${f1(hw * 1.4)}" data-act="tcat" data-c="frame"><title>Skrog</title></circle><circle cy="${f1(my)}" r="7" data-act="tcat" data-c="motor"><title>Motor</title></circle><circle cy="${f1(-hl - 6)}" r="8" data-act="tcat" data-c="weapon"><title>Last</title></circle><circle cy="${f1(sy)}" r="6" data-act="tcat" data-c="sensor"><title>Sensor</title></circle><circle cy="${f1(ly)}" r="6" data-act="tcat" data-c="link"><title>Styring</title></circle>${spots.map(([x, y, k], i) => `<circle class="rm" cx="${f1(x)}" cy="${f1(y)}" r="6.5" data-act="unadd" data-i="${i}"><title>Ta av ${ADD[k].n.toLowerCase()}</title></circle>`).join('')}</g>`;
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${g}</svg>`;
}
