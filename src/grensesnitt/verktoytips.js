/**
 * Verktøytipset som viser struktur, batteri og status når du peker på en enhet.
 */

import { ALLDEF } from '../fabrikk/forsvar.js';
import { SYN } from '../forskning/kombinasjoner.js';
import { K, toScr, toWorld } from '../grafikk/kart.js';
import { $, esc } from './hjelpere.js';
import { B, mode } from '../kamp/kamp.js';
import { ORDERS } from '../verksted/deler.js';
import { role } from '../verksted/verksted.js';

export let hover = null;
export function setHover(v) {
  return (hover = v);
}
export function pickAt(e, foe) {
  if (!B || mode === 'rest') return null;
  const r = $('field').getBoundingClientRect(),
    wp = toWorld(e.clientX - r.left, e.clientY - r.top),
    lx = wp[0],
    ly = wp[1];
  let best = null,
    bd = Math.max(foe ? 20 : 10, (foe ? 34 : 16) / K) ** 2;
  for (const u of B.u) {
    if (!u.alive || u.mine || (!foe && u.kind === 'base') || (foe && u.side !== 1)) continue;
    const rr = u.kind === 'base' ? 28 : 0,
      d = Math.max(0, Math.hypot(u.x - lx, u.y - ly) - rr) ** 2;
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  return best;
}
export function nameOf(u) {
  return u.kind === 'drone'
    ? B.fleets[u.side].designs[u.di].name
    : u.kind === 'base'
      ? u.side
        ? 'Fiendens base'
        : 'Din base'
      : ALLDEF[u.type].n;
}
export function renderTip() {
  const el = $('tip');
  if (!hover || !hover.alive || !B) {
    el.hidden = true;
    if (hover && !hover.alive) hover = null;
    return;
  }
  const u = hover,
    col = u.side ? 'var(--red)' : 'var(--blue)';
  let h = `<b style="color:${col}">${esc(nameOf(u))}</b> <span class="muted" style="font-size:12px">${u.side ? 'fiende' : 'din'}</span><br>`;
  if (u.kind === 'drone') {
    h += `<span class="muted" style="font-size:12px">${esc(role(u.m))} · ${ORDERS[u.order][0].toLowerCase()}</span><div class="tb"><i style="width:${Math.max(0, (u.hp / u.maxhp) * 100)}%;background:${col}"></i></div>Struktur ${Math.ceil(u.hp)} / ${u.maxhp} · batteri ${Math.max(0, Math.round(u.bat))} s`;
    if (u.wp === 'intc') h += `<br>Missiler igjen: ${u.ammo}`;
    if (u.wp === 'bomb') h += `<br>Bomber igjen: ${u.ammo}`;
    if (u.jam) h += `<br><b style="color:var(--warm)">Jammet</b>`;
    if (u.mk > B.t) h += `<br>Markert av speider`;
    if (u.st.syn)
      h += `<br><span style="color:var(--good)">★ ${u.st.syn.map((id) => SYN.find((x) => x.id === id).n).join(', ')}</span>`;
  } else
    h += `<div class="tb"><i style="width:${Math.max(0, (u.hp / u.maxhp) * 100)}%;background:${col}"></i></div>Struktur ${Math.ceil(u.hp)} / ${u.maxhp}`;
  el.innerHTML = h;
  el.hidden = false;
  const f = $('field'),
    sp = toScr(u.x, u.y),
    px = sp[0],
    py = sp[1],
    w = el.offsetWidth,
    hh = el.offsetHeight;
  el.style.left = Math.max(6, Math.min(f.clientWidth - w - 6, px + 14)) + 'px';
  el.style.top = Math.max(6, Math.min(f.clientHeight - hh - 6, py - hh - 12)) + 'px';
}
