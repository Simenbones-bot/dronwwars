/**
 * Leser fargene fra CSS-variablene slik at lerretet følger lyst og mørkt tema.
 */

import { $ } from '../grensesnitt/hjelpere.js';

export const C = {};
export const RGB = {};
export function colors() {
  const p = $('probe');
  [
    'map',
    'hi',
    'ink',
    'mute',
    'line',
    'contour',
    'blue',
    'red',
    'warm',
    'river',
    'bank',
    'forest',
    'road',
    'roadedge',
    'field',
    'fog',
    'panel',
    'panel2',
    'smoke',
    'shadow',
    'bg',
    'good',
    'star',
    'hw',
    'hw2',
    'metal',
    'prop',
    'cell',
    'roof',
    'conc',
  ].forEach((k) => {
    p.style.color = `var(--${k})`;
    const v = getComputedStyle(p).color;
    C[k] = v;
    const m = v.match(/[\d.]+/g);
    RGB[k] = m ? m.slice(0, 3).map(Number) : [128, 128, 128];
  });
}
export const rgba = (k, a) => `rgba(${RGB[k][0]},${RGB[k][1]},${RGB[k][2]},${a})`;
