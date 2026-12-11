/**
 * Grafikkvalitet: hvor skarpt slagmarken tegnes og hvor mange partikler den
 * har. «Auto» starter skarpt og senker oppløsningen av seg selv hvis kampen går
 * under 40 bilder i sekundet. «Enkel» bruker lavest oppløsning hele tiden.
 * Det som er lært, lagres i S.gfxCap, så neste kamp starter riktig.
 */

import { QCAP, resize, setQCAP } from './kart.js';
import { setPMAX } from './partikler.js';
import { S, save } from '../lagring/lagring.js';

const STEPS = [2, 1.5, 1];

/** Setter oppløsning og partikler ut fra S. Kalles ved oppstart og ved bytte. */
export function applyQuality() {
  const enkel = S.gfx === 'enkel';
  setQCAP(enkel ? 1 : STEPS.includes(S.gfxCap) ? S.gfxCap : 2);
  setPMAX(enkel || S.gfxLow ? 300 : 900);
  resize();
}

let n = 0,
  sum = 0,
  warm = 0;
/** Nullstiller målingen, for eksempel når en ny kamp starter. */
export function resetQ() {
  n = 0;
  sum = 0;
  warm = 0;
}
/** Kalles for hvert bilde i en kamp som går, med tiden siden forrige bilde. */
export function frameQ(dt) {
  if (S.gfx === 'enkel' || document.hidden || !dt) return;
  // Det første sekundet hopper vi over: da bygges terreng og lyd.
  if ((warm += dt) < 1) return;
  n++;
  sum += dt;
  if (sum < 2) return;
  const fps = n / sum;
  n = 0;
  sum = 0;
  if (fps >= 40) return;
  const i = STEPS.indexOf(QCAP);
  if (i >= 0 && i < STEPS.length - 1) {
    S.gfxCap = STEPS[i + 1];
    setQCAP(S.gfxCap);
    save();
    resize();
  } else if (!S.gfxLow) {
    S.gfxLow = true;
    setPMAX(300);
    save();
  }
}
