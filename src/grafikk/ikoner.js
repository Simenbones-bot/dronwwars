/**
 * Ikoner: faner, vær, forskning, forsterkninger og fiendens sjef.
 */

export function badge(r, side) {
  const st = [];
  for (let i = 0; i < r; i++)
    st.push(`<circle cx="${20 - (r - 1) * 4 + i * 8}" cy="31" r="2.6" fill="#fff"/>`);
  return `<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2l17 6v14c0 11-8 19-17 22C11 41 3 33 3 22V8z" fill="${side ? 'var(--red)' : 'var(--blue)'}"/><path d="M11 14l9 6 9-6" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>${st.join('')}</svg>`;
}
export const TI = {
  kamp: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  verksted:
    '<path d="M14.6 5.4a4.2 4.2 0 0 0-5.5 5.3l-5.5 5.5a1.9 1.9 0 0 0 2.7 2.7l5.5-5.5a4.2 4.2 0 0 0 5.3-5.5l-2.7 2.7-2.4-.5-.5-2.4z"/>',
  fabrikk: '<path d="M3 20h18M4 20V11l5 3v-3l5 3V5h4v15"/><path d="M8 17h1M12 17h1"/>',
  forskning:
    '<path d="M9 3h6M10 3v6l-5.2 9.1A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.9L14 9V3"/><path d="M7.4 15h9.2"/>',
  rapport: '<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
};
export const WXI = {
  klar:
    '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="5.5" fill="var(--warm)"/>' +
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => {
        const a = (i * Math.PI) / 4;
        return `<line x1="${(14 + Math.cos(a) * 8.5).toFixed(1)}" y1="${(14 + Math.sin(a) * 8.5).toFixed(1)}" x2="${(14 + Math.cos(a) * 12).toFixed(1)}" y2="${(14 + Math.sin(a) * 12).toFixed(1)}" stroke="var(--warm)" stroke-width="2" stroke-linecap="round"/>`;
      })
      .join('') +
    '</svg>',
  natt: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M17 3a11 11 0 1 0 8 17A9 9 0 0 1 17 3z" fill="var(--ink)"/><circle cx="22" cy="7" r="1.3" fill="var(--warm)"/></svg>',
  take:
    '<svg viewBox="0 0 28 28" aria-hidden="true">' +
    [7, 12, 17, 22]
      .map(
        (y, i) =>
          `<line x1="${3 + (i % 2) * 4}" y1="${y}" x2="${25 - (i % 2) * 4}" y2="${y}" stroke="var(--mute)" stroke-width="2.6" stroke-linecap="round"/>`,
      )
      .join('') +
    '</svg>',
  storm:
    '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M7 16a5 5 0 0 1 8-6a4.5 4.5 0 0 1 7.5 3.2A3.4 3.4 0 0 1 21.5 20H8.5A3.2 3.2 0 0 1 7 16z" fill="var(--mute)"/><path d="M15 20l-3 4h4l-2 3.5" fill="none" stroke="var(--warm)" stroke-width="2" stroke-linejoin="round"/></svg>',
};
const sv = (p) =>
  `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICO = {
  coin: sv(
    '<ellipse cx="14" cy="8" rx="9" ry="3.5"/><path d="M5 8v6c0 2 4 3.5 9 3.5s9-1.5 9-3.5V8M5 14v6c0 2 4 3.5 9 3.5s9-1.5 9-3.5v-6"/>',
  ),
  gear: sv(
    '<circle cx="14" cy="14" r="4.5"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7]
        .map((i) => {
          const a = (i * Math.PI) / 4;
          return `<line x1="${(14 + Math.cos(a) * 7.5).toFixed(1)}" y1="${(14 + Math.sin(a) * 7.5).toFixed(1)}" x2="${(14 + Math.cos(a) * 11).toFixed(1)}" y2="${(14 + Math.sin(a) * 11).toFixed(1)}"/>`;
        })
        .join(''),
  ),
  chip: sv(
    '<rect x="8" y="8" width="12" height="12" rx="1.5"/><rect x="11.5" y="11.5" width="5" height="5"/><path d="M11 4v4M17 4v4M11 20v4M17 20v4M4 11h4M4 17h4M20 11h4M20 17h4"/>',
  ),
  bat: sv(
    '<rect x="4" y="9" width="18" height="11" rx="2"/><path d="M24 12.5v4M14 11l-3 4h4l-3 4"/>',
  ),
  aim: sv(
    '<circle cx="14" cy="14" r="8"/><circle cx="14" cy="14" r="2"/><path d="M14 2v5M14 21v5M2 14h5M21 14h5"/>',
  ),
  radio: sv(
    '<path d="M14 26V13"/><circle cx="14" cy="11" r="2"/><path d="M9 6a7 7 0 0 0 0 10M19 6a7 7 0 0 1 0 10M6 3a11 11 0 0 0 0 16M22 3a11 11 0 0 1 0 16"/>',
  ),
  base: sv('<path d="M3 24h22M6 24V12l8-5 8 5v12"/><rect x="11" y="16" width="6" height="8"/>'),
  flag: sv('<path d="M7 26V3"/><path d="M7 4h14l-3 5 3 5H7"/>'),
  shield: sv('<path d="M14 3l9 3v8c0 6-4 10-9 12-5-2-9-6-9-12V6z"/>'),
  eye: sv(
    '<path d="M2 14s5-8 12-8 12 8 12 8-5 8-12 8S2 14 2 14z"/><circle cx="14" cy="14" r="3.5"/>',
  ),
  bomb: sv('<circle cx="12" cy="16" r="8"/><path d="M17 10l4-4M21 6l2-1M21 6l1 2"/>'),
  star: sv('<path d="M14 3l3.2 6.6 7.3 1-5.3 5 1.3 7.2L14 19.4l-6.5 3.4 1.3-7.2-5.3-5 7.3-1z"/>'),
  bolt: sv('<path d="M16 3L6 16h7l-2 9 10-13h-7z"/>'),
};
