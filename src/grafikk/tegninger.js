/**
 * SVG-tegninger av droner, deler og bakkeforsvar til verksted, fabrikk og rapport.
 */

import { ADD, addsOf, MOD, SLOTS } from '../verksted/deler.js';

const A4 = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
const A6 = [0, 1, 2, 3, 4, 5].map((i) => -Math.PI / 2 + Math.PI / 6 + (i * Math.PI) / 3);
export function geo(m) {
  const heavy = m.frame === 'heavy',
    sz = MOD.frame[m.frame].sz;
  return {
    heavy,
    arms: heavy ? A6 : A4,
    arm: (heavy ? 5.4 : 4.6) * sz,
    rr: (m.motor === 'pow' ? 2.5 : m.motor === 'std' ? 2.1 : 1.7) * sz * (heavy ? 0.82 : 1),
    br: m.frame === 'lite' ? 1.9 : m.frame === 'mid' ? 2.6 : 3.2,
    aw: heavy ? 1.5 : m.frame === 'mid' ? 1.15 : 0.85,
  };
}
export function bodyPath(c, m, r) {
  if (m.frame === 'lite') {
    c.arc(0, 0, r, 0, 6.2832);
  } else if (m.frame === 'mid') {
    c.rect(-r, -r, 2 * r, 2 * r);
  } else {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  }
}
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
export function hardpts(m) {
  const G = geo(m),
    br = G.br * 7.2,
    n = SLOTS[m.frame] || 0;
  const P = G.heavy
    ? [150, 30, 210, 330].map((a) => {
        const r = (a * Math.PI) / 180,
          R = br + 16;
        return [Math.cos(r) * R, Math.sin(r) * R, Math.cos(r) * br * 0.85, Math.sin(r) * br * 0.85];
      })
    : [
        [-1, 11],
        [1, 11],
        [-1, -9],
        [1, -9],
      ].map(([q, y]) => [q * (br + 21), y, q * br * 0.9, y]);
  return P.slice(0, n);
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
export function slotPos(m, c) {
  const G = geo(m),
    br = G.br * 7.2,
    arm = G.arm * 7.2;
  if (c === 'add') {
    const hp = hardpts(m),
      n = addsOf(m).length,
      q = hp[Math.min(n, hp.length - 1)];
    return q ? [q[0], q[1]] : [0, 0];
  }
  if (c === 'motor') {
    const a = G.arms[0];
    return [Math.cos(a) * arm, Math.sin(a) * arm];
  }
  return (
    {
      frame: [0, 0],
      sensor: [0, -br * 0.35],
      link: [0, br * 0.6],
      armor: [br * 0.95, -br * 0.95],
      weapon: [0, -br - 10],
    }[c] || [0, 0]
  );
}
export function svgToPx(svg, x, y) {
  const r = svg.getBoundingClientRect();
  return [r.left + ((x + 56) / 112) * r.width, r.top + ((y + 56) / 112) * r.height];
}
export function droneSVG(m, col, anim, edit) {
  const G = geo(m),
    k = 7.2,
    arm = G.arm * k,
    rr = G.rr * k,
    br = G.br * k;
  let g = '';
  g += `<g transform="translate(5 7)">${G.arms.map((a) => `<circle cx="${Math.cos(a) * arm}" cy="${Math.sin(a) * arm}" r="${rr * 0.9}" fill="var(--shadow)"/>`).join('')}${bodySVG(m, br * 1.25, 'var(--shadow)')}</g>`;
  if (m.link === 'fiber')
    g += `<path d="M0 ${br} C 10 ${br + 16}, -10 ${br + 26}, 6 50" fill="none" stroke="var(--mute)" stroke-width="1.4" stroke-dasharray="3 2"/>`;
  g += G.arms
    .map(
      (a) =>
        `<line x1="0" y1="0" x2="${Math.cos(a) * arm}" y2="${Math.sin(a) * arm}" stroke="var(--ink)" stroke-width="${G.aw * k * 0.75}" stroke-linecap="round"/>`,
    )
    .join('');
  g += G.arms
    .map((a, i) => {
      const x = Math.cos(a) * arm,
        y = Math.sin(a) * arm;
      return `<circle cx="${x}" cy="${y}" r="${rr}" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="1.5"/>${m.motor === 'pow' ? `<circle cx="${x}" cy="${y}" r="${rr * 0.62}" fill="none" stroke="${col}" stroke-opacity=".5"/>` : ''}<g class="${anim ? 'rot' + (i % 2 ? ' ccw' : '') : ''}"><line x1="${x - rr * 0.9}" y1="${y}" x2="${x + rr * 0.9}" y2="${y}" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round" stroke-opacity=".7"/><circle cx="${x}" cy="${y}" r="2.6" fill="var(--ink)"/></g>`;
    })
    .join('');
  const ads = addsOf(m),
    hps = hardpts(m);
  hps.forEach(([x, y, x0, y0], i) => {
    const a = ads[i];
    if (!a && !edit) return;
    g +=
      `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--ink)" stroke-width="2.4"${a ? '' : ' stroke-dasharray="2 2" stroke-opacity=".45"'}/>` +
      (a
        ? addIcon(a, x, y, 1.1, col)
        : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="var(--panel)" fill-opacity=".5" stroke="var(--mute)" stroke-width="1.3" stroke-dasharray="2.5 2"/>`);
  });
  if (m.weapon === 'intc')
    [-1, 1].forEach((s) => {
      const x = s * (br + 7);
      g += `<rect x="${x - 3}" y="-12" width="6" height="24" rx="3" fill="var(--ink)"/><path d="M${x - 3} -12 l3 -6 l3 6z" fill="var(--warm)"/>`;
    });
  if (m.weapon === 'bomb')
    [-1, 1].forEach((s) => {
      const x = s * (br + 10.5);
      g += `<path d="M${x - 3.2} 8 l-2.6 7 h11.6 l-2.6 -7z" fill="var(--ink)"/><ellipse cx="${x}" cy="0" rx="4.9" ry="10.5" fill="var(--ink)"/><rect x="${x - 4.9}" y="-4" width="9.8" height="2.8" fill="var(--warm)"/>`;
    });
  if (m.armor !== 'none') g += bodySVG(m, br + (m.armor === 'heavy' ? 7 : 4), 'var(--ink)');
  g += bodySVG(m, br, col);
  g += `<circle cx="${-br * 0.35}" cy="${-br * 0.35}" r="${br * 0.42}" fill="#fff" fill-opacity=".32"/>`;
  if (m.weapon === 'kami')
    g += `<path d="M${-br * 0.6} ${-br + 2} L0 ${-br - 17} L${br * 0.6} ${-br + 2}z" fill="var(--warm)" stroke="var(--ink)" stroke-width="1.6"/>`;
  if (m.weapon === 'mg')
    g += `<rect x="-5" y="${-br - 18}" width="3.6" height="20" fill="var(--ink)"/><rect x="1.4" y="${-br - 18}" width="3.6" height="20" fill="var(--ink)"/><rect x="-7" y="${-br - 4}" width="14" height="8" rx="2" fill="var(--ink)"/>`;
  if (m.weapon === 'jam')
    [0, 1, 2].forEach((i) => {
      g += `<path d="M${-8 - i * 6} ${-br - 4 - i * 5} Q0 ${-br - 11 - i * 7} ${8 + i * 6} ${-br - 4 - i * 5}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    });
  if (m.weapon === 'scout')
    g += `<circle cy="${-br - 7}" r="7" fill="var(--panel)" stroke="var(--ink)" stroke-width="2.6"/><circle cy="${-br - 7}" r="3" fill="var(--blue)"/>`;
  if (m.sensor === 'cam') g += `<circle cy="${-br * 0.35}" r="3.2" fill="var(--ink)"/>`;
  if (m.sensor === 'th')
    g += `<circle cy="${-br * 0.35}" r="5" fill="var(--warm)" stroke="var(--ink)" stroke-width="1.6"/>`;
  if (m.sensor === 'radar')
    g += `<circle r="${br * 0.6}" fill="none" stroke="var(--panel)" stroke-width="1.8"/><line x1="0" y1="0" x2="${br * 0.42}" y2="${-br * 0.42}" stroke="var(--panel)" stroke-width="1.8"/>`;
  if (m.link === 'radio')
    g += `<line x1="${br * 0.5}" y1="${br * 0.5}" x2="${br * 0.5 + 7}" y2="${br + 13}" stroke="var(--ink)" stroke-width="1.8"/><circle cx="${br * 0.5 + 7}" cy="${br + 13}" r="2.3" fill="var(--ink)"/>`;
  if (m.link === 'fiber')
    g += `<circle cy="${br * 0.55}" r="5.5" fill="var(--panel)" stroke="var(--ink)" stroke-width="2.2"/>`;
  if (m.link === 'auto')
    g += `<rect x="-5.5" y="${br * 0.3}" width="11" height="11" rx="1.5" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.8"/><rect x="-2.2" y="${br * 0.3 + 3.3}" width="4.4" height="4.4" fill="var(--ink)"/>`;
  if (edit)
    g += `<g class="hs"><circle r="${(br * 0.95).toFixed(1)}" data-act="tcat" data-c="frame"><title>Skrog</title></circle>${G.arms.map((a) => `<circle cx="${(Math.cos(a) * arm).toFixed(1)}" cy="${(Math.sin(a) * arm).toFixed(1)}" r="${rr.toFixed(1)}" data-act="tcat" data-c="motor"><title>Motor</title></circle>`).join('')}<circle cy="${(-br - 10).toFixed(1)}" r="9" data-act="tcat" data-c="weapon"><title>Last</title></circle><circle cy="${(-br * 0.35).toFixed(1)}" r="6" data-act="tcat" data-c="sensor"><title>Sensor</title></circle><circle cy="${(br * 0.6).toFixed(1)}" r="6" data-act="tcat" data-c="link"><title>Styring</title></circle>${hps.map(([x, y], i) => (ads[i] ? `<circle class="rm" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9.5" data-act="unadd" data-i="${i}"><title>Ta av ${ADD[ads[i]].n.toLowerCase()}</title></circle>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" data-act="tcat" data-c="add"><title>Ledig festepunkt</title></circle>`)).join('')}</g>`;
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${g}</svg>`;
}
export function defSVG(k) {
  const b = `<circle r="34" fill="var(--panel2)" stroke="var(--ink)" stroke-width="3" stroke-dasharray="7 4"/>`;
  if (k === 'point')
    return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${b}<circle r="17" fill="var(--blue)" stroke="var(--ink)" stroke-width="3"/><rect x="-6" y="-48" width="5" height="34" fill="var(--ink)"/><rect x="1" y="-48" width="5" height="34" fill="var(--ink)"/></svg>`;
  if (k === 'area')
    return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${b}<rect x="-20" y="-22" width="40" height="40" rx="4" fill="var(--blue)" stroke="var(--ink)" stroke-width="3"/>${[
      [-9, -11],
      [9, -11],
      [-9, 7],
      [9, 7],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="var(--ink)"/>`)
      .join('')}</svg>`;
  return `<svg viewBox="-56 -56 112 112" aria-hidden="true">${b}<line x1="0" y1="22" x2="0" y2="-18" stroke="var(--ink)" stroke-width="5"/>${[14, 24, 34].map((r) => `<path d="M${-r * 0.75} ${-16 - r * 0.25} Q0 ${-16 - r * 0.95} ${r * 0.75} ${-16 - r * 0.25}" fill="none" stroke="var(--blue)" stroke-width="3.4"/>`).join('')}</svg>`;
}
