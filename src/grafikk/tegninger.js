/**
 * SVG-tegninger av droner, deler og bakkeforsvar til verksted, fabrikk og rapport.
 */

import { ADD, addsOf } from '../verksted/deler.js';
import { paintDef } from './anlegg.js';
import { extent, geo, paintDrone, partPos, svgPainter } from './drone.js';

export { geo };

function bodySVG(m, r, fill) {
  if (m.frame === 'lite') return `<circle r="${r}" fill="${fill}"/>`;
  if (m.frame === 'mid')
    return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" rx="${r * 0.22}" fill="${fill}"/>`;
  let p = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    p.push((Math.cos(a) * r).toFixed(2) + ',' + (Math.sin(a) * r).toFixed(2));
  }
  return `<polygon points="${p.join(' ')}" fill="${fill}"/>`;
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
  let g = '';
  if (c === 'frame')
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
                : `<path d="M-3 6.5 l-2 4 h10 l-2 -4z" fill="${I}"/><ellipse rx="4.8" ry="8" fill="${I}"/><rect x="-4.8" y="-3" width="9.6" height="2.4" fill="${Wm}"/>`;
  else g = addIcon(k, 0, 0, 1.3, 'var(--blue)');
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true">${g}</svg>`;
}
/** Skalaen fra dronens enheter til SVG-enheter (viewBox er 112 bred). */
export function svgK(m) {
  return Math.min(8, 53 / extent(m));
}
/** Plassen til en del i SVG-enheter. For tilleggsdeler: plassen til neste av typen k. */
export function slotPos(m, c, k) {
  const sk = svgK(m);
  if (c === 'add') {
    if (!k) return [0, 0];
    const n = addsOf(m).filter((x) => x === k).length;
    return partPos(m, 'add', k, Math.min(1, n)).map((v) => v * sk);
  }
  return partPos(m, c).map((v) => v * sk);
}
/** Plassene til de monterte tilleggsdelene, i samme rekkefølge som m.add. */
export function hardpts(m) {
  const sk = svgK(m),
    seen = {};
  return addsOf(m).map((k) => {
    const n = (seen[k] = (seen[k] || 0) + 1) - 1;
    return partPos(m, 'add', k, n).map((v) => v * sk);
  });
}
export function svgToPx(svg, x, y) {
  const r = svg.getBoundingClientRect();
  return [r.left + ((x + 56) / 112) * r.width, r.top + ((y + 56) / 112) * r.height];
}
export function droneSVG(m, col, anim, edit) {
  const sk = svgK(m),
    P = svgPainter(col);
  paintDrone(P, m, { shadow: true, spin: anim, edit });
  let hs = '';
  if (edit) {
    const G = geo(m),
      s = G.sz * sk,
      c = (cat, r, t) => {
        const [x, y] = slotPos(m, cat);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * s).toFixed(1)}" data-act="tcat" data-c="${cat}"><title>${t}</title></circle>`;
      };
    hs =
      `<g class="hs"><circle r="${((G.bh / 2) * sk).toFixed(1)}" data-act="tcat" data-c="frame"><title>Skrog</title></circle>` +
      G.arms
        .map(
          (a) =>
            `<circle cx="${(Math.cos(a) * G.arm * sk).toFixed(1)}" cy="${(Math.sin(a) * G.arm * sk).toFixed(1)}" r="${(G.rr * sk).toFixed(1)}" data-act="tcat" data-c="motor"><title>Motor</title></circle>`,
        )
        .join('') +
      c('weapon', 1, 'Last') +
      c('sensor', 0.6, 'Sensor') +
      c('link', 0.7, 'Styring') +
      hardpts(m)
        .map(
          ([x, y], i) =>
            `<circle class="rm" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" data-act="unadd" data-i="${i}"><title>Ta av ${ADD[addsOf(m)[i]].n.toLowerCase()}</title></circle>`,
        )
        .join('') +
      '</g>';
  }
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true"><g transform="scale(${sk.toFixed(3)})">${P.out.join('')}</g>${hs}</svg>`;
}
export function defSVG(k) {
  const P = svgPainter('var(--blue)');
  paintDef(P, k, k === 'area' ? -Math.PI / 2 : -Math.PI / 4, 0);
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true"><g transform="scale(3.6)">${P.out.join('')}</g></svg>`;
}
