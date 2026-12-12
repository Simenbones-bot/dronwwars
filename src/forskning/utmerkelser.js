/**
 * Utmerkelser: hva som gir dem, og kortet som viser dem.
 */

import { $ } from '../grensesnitt/hjelpere.js';
import { sfx } from '../grensesnitt/lyd.js';
import { toast } from '../grensesnitt/varsler.js';
import { B, RI } from '../kamp/kamp.js';
import { OPS } from '../kampanje/operasjoner.js';
import { S } from '../lagring/lagring.js';

const ACH = [
  ['first', 'Første seier', 'Vinn en kamp.'],
  ['swarm', 'Svermlogikk', 'Vinn med minst 30 droner bygget.'],
  ['few', 'Få, men gode', 'Vinn med fem droner eller færre.'],
  ['blitz', 'Lynkrig', 'Ødelegg fiendens base på under 25 sekunder.'],
  ['clean', 'Ingen tap', 'Vinn uten å miste en drone. Kamikaze som treffer teller ikke.'],
  ['ew', 'Elektronisk krigfører', 'Få fiendens droner jammet i til sammen 60 sekunder i én kamp.'],
  ['silent', 'Radiostille', 'Vinn uten radiostyrte droner.'],
  ['thrift', 'Sparsommelig', 'Vinn med under 60 % av budsjettet brukt.'],
  ['breaker', 'Festningsknuser', 'Ødelegg tre forsvarsverk i én kamp.'],
  ['wall', 'Luftvernet holder', 'La bakkeforsvaret ditt skyte ned 15 droner i én kamp.'],
  ['ace', 'Ess', 'Få ett design til å ødelegge 10 mål i én kamp.'],
  ['mono', 'Ett design er nok', 'Vinn med bare ett design.'],
  ['cmd', 'Kommandør', 'Bruk alle tre ordretypene i én seier.'],
  ['wx', 'Allværs', 'Vinn i natt, tåke og storm.'],
  ['run5', 'Fremstøt 5', 'Nå runde 5 i fremstøt.'],
  ['run10', 'Fremstøt 10', 'Nå runde 10 i fremstøt.'],
  ['star3', 'Perfeksjonist', 'Få tre stjerner på en operasjon.'],
  ['camp', 'Generalstab', 'Vinn hele kampanjen.'],
  ['camp2', 'Krigen er vunnet', 'Vinn kampanje 2, «Motoffensiven».'],
  ['reserve', 'Reservene avgjør', 'Vinn en kamp der du sendte reserven selv.'],
  ['syn4', 'Ingeniør', 'Oppdag fire kombinasjoner.'],
  ['syn8', 'Sjefsingeniør', 'Oppdag alle kombinasjonene.'],
  ['outfox', 'Revejakt', 'Slå Feltmarskalk Rev på Krevende.'],
  ['aug5', 'Godt rustet', 'Ha fem forsterkninger i ett fremstøt.'],
  ['sead', 'Luftvernknuser', 'Slå ut to bakkemål med bomber i én kamp.'],
  ['recruit', 'Rekruttskolen', 'Fullfør alle stegene i rekruttskolen.'],
  ['daily', 'Dagens helt', 'Vinn dagens oppdrag.'],
  ['streak3', 'Tre på rad', 'Vinn dagens oppdrag tre dager på rad.'],
];
export function renderAch() {
  const n = Object.keys(S.ach).length;
  $('achcard').innerHTML =
    `<h2>Utmerkelser</h2><p class="muted" style="margin:0">${n} av ${ACH.length}. Hver utmerkelse gir ett forskningspoeng. De fleste teller i alle moduser unntatt testbanen.</p><div class="achs">${ACH.map((a) => `<div class="ach ${S.ach[a[0]] ? 'got' : ''}"><i>★</i><div><b>${a[1]}</b>${a[2]}</div></div>`).join('')}</div>`;
}
export function award(id) {
  if (S.ach[id]) return;
  const a = ACH.find((x) => x[0] === id);
  if (!a) return;
  S.ach[id] = 1;
  toast('Utmerkelse: ' + a[1], a[2] + ' Ett forskningspoeng.');
  sfx('cmd', 500, 1);
}
export function checkAch(win) {
  const me = B.st[0],
    foe = B.st[1],
    r = B.res,
    F = B.fleets[0],
    built = me.designs.reduce((a, d) => a + d.built, 0),
    lost = me.designs.reduce((a, d) => a + d.lost, 0);
  if (win) {
    award('first');
    if (built >= 30) award('swarm');
    if (built <= 5) award('few');
    if (r.how === 'base' && r.t < 25) award('blitz');
    if (lost === 0) award('clean');
    if (!F.designs.some((d) => d.m.link === 'radio')) award('silent');
    if (RI.limit && RI.spent < 0.6 * RI.limit) award('thrift');
    if (F.designs.length === 1) award('mono');
    if (RI.kinds && RI.kinds.focus && RI.kinds.regroup && RI.kinds.charge) award('cmd');
    if (B.wx !== 'klar') {
      S.wxWins[B.wx] = 1;
      if (S.wxWins.natt && S.wxWins.take && S.wxWins.storm) award('wx');
    }
  }
  if (foe.designs.reduce((a, d) => a + d.jam, 0) >= 60) award('ew');
  if (Object.values(foe.defs).reduce((a, d) => a + d.lost, 0) >= 3) award('breaker');
  if (me.defs.point.kills + me.defs.area.kills >= 15) award('wall');
  if (me.designs.some((d) => d.kills >= 10)) award('ace');
  if (win && RI.resManual) award('reserve');
  if (
    B.ev.filter((e) => e.k === 'kill' && e.s === 0 && e.aw === 'bomb' && e.vk !== 'drone').length >=
    2
  )
    award('sead');
  if (win && RI.mode === 'camp' && S.op === OPS.length - 1 && S.diff === 2) award('outfox');
}
