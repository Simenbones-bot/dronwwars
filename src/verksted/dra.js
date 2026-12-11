/**
 * Dra og slipp av deler fra skuffen opp på dronen i verkstedet.
 */

import { hardpts, slotPos, svgToPx } from '../grafikk/tegninger.js';
import { $ } from '../grensesnitt/hjelpere.js';
import { S } from '../lagring/lagring.js';
import { addsOf } from './deler.js';
import { addOn, equip, hideTarget, showTarget } from './verksted.js';

let DRG = null;
let dragEnd = 0;
function startDrag(e) {
  const c = DRG.c;
  DRG.on = true;
  const g = document.createElement('div');
  g.className = 'dragghost';
  g.innerHTML = c.querySelector('.pic').innerHTML;
  document.body.appendChild(g);
  DRG.g = g;
  document.body.classList.add('dragging');
  const stg = $('stage');
  if (stg) stg.classList.add('armed');
  showTarget(c.dataset.c);
  moveDrag(e);
}
function moveDrag(e) {
  const g = DRG.g;
  g.style.left = e.clientX + 'px';
  g.style.top = e.clientY + 'px';
  const stg = $('stage');
  if (!stg) return;
  const r = stg.getBoundingClientRect(),
    over =
      e.clientX > r.left - 24 &&
      e.clientX < r.right + 24 &&
      e.clientY > r.top - 24 &&
      e.clientY < r.bottom + 40;
  DRG.over = over;
  stg.classList.toggle('hot', over);
}
function endDrag(drop) {
  const g = DRG.g,
    c = DRG.c,
    stg = $('stage'),
    cat = c.dataset.c,
    k = c.dataset.k;
  document.body.classList.remove('dragging');
  if (stg) stg.classList.remove('armed', 'hot');
  hideTarget();
  dragEnd = performance.now();
  if (drop && DRG.over) {
    const d = S.designs[S.sel],
      sv = document.querySelector('#stdr svg'),
      pos = cat === 'add' ? hardpts(d.m)[addsOf(d.m).length] || [0, 0] : slotPos(d.m, cat);
    if (sv) {
      const q = svgToPx(sv, pos[0], pos[1]);
      g.style.transition = 'left .15s ease-in,top .15s ease-in,transform .15s,opacity .15s';
      g.style.left = q[0] + 'px';
      g.style.top = q[1] + 'px';
      g.style.transform = 'translate(-50%,-50%) scale(.55)';
      g.style.opacity = '.3';
    }
    setTimeout(() => {
      g.remove();
      if (cat === 'add') addOn(k);
      else equip(cat, k);
    }, 150);
  } else {
    const r = c.getBoundingClientRect();
    g.style.transition = 'left .2s,top .2s,opacity .2s';
    g.style.left = r.left + r.width / 2 + 'px';
    g.style.top = r.top + r.height / 2 + 'px';
    g.style.opacity = '0';
    setTimeout(() => g.remove(), 220);
  }
}
document.addEventListener('pointerdown', (e) => {
  const c = e.target.closest && e.target.closest('.part');
  if (!c || e.button > 0 || c.getAttribute('aria-disabled') === 'true') return;
  DRG = {
    c,
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    on: false,
    touch: e.pointerType !== 'mouse',
  };
});
document.addEventListener('pointermove', (e) => {
  if (!DRG || e.pointerId !== DRG.id) return;
  if (!DRG.on) {
    const dx = e.clientX - DRG.x,
      dy = e.clientY - DRG.y;
    if (Math.hypot(dx, dy) < 9) return;
    if (DRG.touch && Math.abs(dx) > Math.abs(dy) * 1.1) {
      DRG = null;
      return;
    }
    startDrag(e);
  } else moveDrag(e);
});
document.addEventListener('pointerup', (e) => {
  if (!DRG || e.pointerId !== DRG.id) return;
  if (DRG.on) endDrag(true);
  DRG = null;
});
document.addEventListener('pointercancel', (e) => {
  if (DRG && DRG.on) endDrag(false);
  DRG = null;
});
window.addEventListener(
  'click',
  (e) => {
    if (performance.now() - dragEnd < 350) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);
