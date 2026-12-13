/**
 * Versjoner av et design (Mk I, Mk II …) med statistikk fra kampene. Ren logikk.
 *
 * Et design får en ny versjon når delene endres etter at det har vært i kamp.
 * Endringer før første kamp hører til samme versjon. Versjonene ligger i
 * `d.ver` som [{ mk, sig, b, w, k, l, kr }]: kamper, seire, ødelagte mål,
 * tapte droner og kroner tapt.
 */
import { CATS } from './deler.js';

/** Fingeravtrykk for delene i et design. Rekkefølgen på tilleggsdelene teller ikke. */
export function sig(m) {
  const a = Array.isArray(m.add) ? m.add.slice().sort() : [];
  return CATS.map(([c]) => m[c] || '-').join('/') + (a.length ? '+' + a.join(',') : '');
}

const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Versjonsnummer med romertall: 2 → «Mk II». */
export const mkTxt = (n) => 'Mk ' + (ROM[n] || n);

/** Versjonen designet har nå, også når endringene ikke har vært i kamp ennå. */
export function mkNow(d) {
  const v = d.ver,
    last = v && v[v.length - 1];
  if (!last) return 1;
  if (last.sig === sig(d.m) || !last.b) return last.mk;
  return last.mk + 1;
}

/** Fører én kamp inn på riktig versjon. st er designets tall fra kampen. */
export function record(d, st, win) {
  const s = sig(d.m);
  if (!d.ver) d.ver = [];
  let last = d.ver[d.ver.length - 1];
  if (!last || (last.sig !== s && last.b)) {
    last = { mk: last ? last.mk + 1 : 1, sig: s, b: 0, w: 0, k: 0, l: 0, kr: 0 };
    d.ver.push(last);
  } else if (last.sig !== s) last.sig = s;
  // Delene lagres, så testbanen kan kjøre den gamle versjonen mot den nye.
  last.m = JSON.parse(JSON.stringify(d.m));
  last.b++;
  if (win) last.w++;
  last.k += st.kills;
  last.l += st.lost;
  last.kr += st.cost * (st.lost + st.used);
  // Holder lagringen liten: de eldste versjonene ut etter ti.
  if (d.ver.length > 10) d.ver.splice(0, d.ver.length - 10);
  return last;
}

/** Den siste versjonen som har vært i kamp og har andre deler enn designet nå. */
export function prevVer(d) {
  const s = sig(d.m),
    v = (d.ver || []).filter((x) => x.b && x.m && x.sig !== s);
  return v.length ? v[v.length - 1] : null;
}
/**
 * Sammenligner de to siste versjonene som har vært i kamp. Gir en setning, eller
 * null når det ikke er noe å sammenligne ennå.
 */
export function verdict(d) {
  const v = (d.ver || []).filter((x) => x.b);
  if (v.length < 2) return null;
  const a = v[v.length - 2],
    b = v[v.length - 1];
  const ka = a.k / a.b,
    kb = b.k / b.b;
  const f = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
  if (b.b < 2)
    return `${mkTxt(b.mk)} har bare én kamp bak seg. Spill et par til før du dømmer den.`;
  if (kb > ka * 1.15)
    return `${mkTxt(b.mk)} er bedre enn ${mkTxt(a.mk)}: ${f(kb)} mål per kamp mot ${f(ka)}.`;
  if (kb < ka * 0.85)
    return `${mkTxt(b.mk)} gjør det dårligere enn ${mkTxt(a.mk)}: ${f(kb)} mål per kamp mot ${f(ka)}. Angre endringen, eller prøv noe annet.`;
  return `${mkTxt(b.mk)} og ${mkTxt(a.mk)} ødelegger omtrent like mye: ${f(kb)} mot ${f(ka)} mål per kamp.`;
}
