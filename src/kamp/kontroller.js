/**
 * Kontrollpanelet ved kartet (start, pause, fart, ordrer, krigsspill) og
 * sluttkortet over kartet.
 */

import { check, fleet, nextStep, noHarm } from '../fabrikk/fabrikk.js';
import { resize } from '../grafikk/kart.js';
import { $, clone, esc, MQ, TOUCH } from '../grensesnitt/hjelpere.js';
import {
  B,
  cmdKey,
  cmdLeft,
  cmdNext,
  COACH,
  mode,
  paused,
  pickMode,
  PICKTXT,
  RI,
  setCmdKey,
  speed,
  starsFor,
} from './kamp.js';
import { BEATS, formOf, pulsBrukt, pulsKlar, pulsMaks, run } from './simulering.js';
import { augButtons } from '../kampanje/fremstot.js';
import {
  bopt,
  C2,
  campNo,
  campOps,
  cmdMax,
  DAILY,
  DIFF,
  ENDLESS,
  enemy,
  FORMNAVN,
  FREE,
  isC2,
  op,
  PLANNAVN,
} from '../kampanje/kampanje.js';
import { OPS } from '../kampanje/operasjoner.js';
/** Om operasjonen er den siste i sin kampanje. */
const lastOp = () => campNo(S.op) === campOps(S.op).length - 1;
import { S, save } from '../lagring/lagring.js';

let wgBusy = false;
/** Om «Innstillinger» er åpen, så den holder seg åpen når panelet tegnes på nytt. */
let setOpen = false;
/** Om menyen på kartet (mobil) er åpen. */
let menuOpen = false;
export function toggleMenu(v) {
  menuOpen = v === undefined ? !menuOpen : v;
  renderCtrls();
}
export function renderCtrls() {
  const c = check(),
    run = mode === 'run' || mode === 'ending';
  let h = '';
  const sp = `<div class="seg spd" role="group" aria-label="Fart">${[1, 2, 4].map((v) => `<button data-act="speed" data-v="${v}" aria-pressed="${speed === v}">${v}×</button>`).join('')}</div>`;
  const extra = `<div class="duo"><button class="ghost" data-act="sound" aria-pressed="${S.sound}">Lyd<span class="lg">:</span> ${S.sound ? 'på' : 'av'}</button>${document.fullscreenEnabled ? '<button class="ghost" data-act="fs">Fullskjerm</button>' : ''}</div><details class="settings"${setOpen ? ' open' : ''}><summary>Innstillinger</summary><div class="ctrls"><button class="ghost" data-act="gfx" aria-pressed="${S.gfx === 'enkel'}" title="Enkel grafikk tegner slagmarken med lavere oppløsning og færre partikler, så kampen går jevnere på svake telefoner.">Grafikk: ${S.gfx === 'enkel' ? 'enkel' : 'auto'}</button><button class="ghost" data-act="testall" aria-pressed="${!!S.testAll}" title="Testmodus åpner alle operasjoner i begge kampanjer og alle deler. Fremgangen din beholdes når du skrur den av.">Alle nivåer: ${S.testAll ? 'åpne' : 'vanlig'}</button></div></details>`;
  if (run) {
    h += `<button class="go alt" data-act="pause" ${mode === 'ending' ? 'disabled' : ''}>${paused ? 'Fortsett' : 'Pause'}</button><div id="cmds"></div>${sp}<button class="ghost" data-act="skip" ${mode === 'ending' ? 'disabled' : ''}><span class="lg">Hopp til resultatet</span><span class="sh">Hopp over</span></button>${extra}`;
    if (RI.label) h += `<p class="muted" style="margin:0">${esc(RI.label)}</p>`;
  } else {
    if (S.op === ENDLESS && S.run.over)
      h += `<p style="margin:0"><b>Fremstøtet er over.</b> Du klarte ${S.run.round - 1} ${S.run.round - 1 === 1 ? 'runde' : 'runder'}. Rekord: ${S.run.best}.</p><button class="go" data-act="newrun">Nytt fremstøt</button>`;
    else if (S.op === ENDLESS && S.run.offer)
      h += `<p style="margin:0;color:var(--blue);font-weight:600">Velg en forsterkning i operasjonskortet før neste runde.</p>`;
    else {
      h += planPick();
      const ns = nextStep(c);
      h += ns
        ? `<button class="go" data-act="tab" data-v="${ns.tab}">${ns.label}</button>`
        : `<button class="go" data-act="start" ${c.ok ? '' : 'disabled'}>${mode === 'done' ? 'Ny kamp' : 'Start kamp'}</button>`;
      if (!c.ok)
        h += `<p class="warn" style="margin:0">${c.lk ? esc(c.lk) : c.rv ? 'Dagens regel: ' + esc(c.rv) : c.t.drones ? 'Styrken er over grensene. Juster i fabrikken.' : 'Fabrikken har ingen droner i ordre.'}</p>`;
      else if (noHarm(fleet())) h += `<p class="warn" style="margin:0">${esc(noHarm(fleet()))}</p>`;
    }
    h += sp + extra;
    if (S.op !== FREE && S.op !== DAILY)
      h += `<div class="diffbox"><span class="muted">Vanskelighetsgrad</span><div class="seg" style="margin-top:4px">${DIFF.map((n, i) => `<button data-act="diff" data-v="${i}" aria-pressed="${S.diff === i}">${n}</button>`).join('')}</div></div>`;
    h += `<button class="ghost wgbtn" data-act="wg" ${(S.op === FREE || S.wg > 0) && c.ok && !wgBusy ? '' : 'disabled'}>Krigsspill: simuler 20 kamper (${S.op === FREE ? 'ubegrenset' : S.wg + ' igjen'})</button>`;
    if (wgBusy) h += `<p class="wg" id="wgp">Simulerer …</p>`;
    else if (S.wgRes)
      h += `<p class="wg"><b>${S.wgRes.w} av ${S.wgRes.n}</b> seire, ${S.wgRes.d} uavgjort. ${S.wgRes.note}</p>`;
    else
      h += `<p class="muted wgtxt" style="margin:0">Krigsspill tester oppsettet mot den forventede trusselen uten å bruke opp styrken. I kamp har du ${cmdMax()} ordrer.</p>`;
  }
  $('ctrls').innerHTML = h;
  fieldMenu(run);
  const st = $('ctrls').querySelector('.settings');
  if (st) st.addEventListener('toggle', () => (setOpen = st.open));
  setCmdKey('');
  if (run) renderCmds();
  else sideCtl(false);
}
/* Små symboler til menyen på kartet. Streker i currentColor, 24×24. */
const MI = {
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  skip: '<path d="M5 5l9 7-9 7zM18 5v14"/>',
  lydpaa:
    '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  lydav: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  meny: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lukk: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const mi = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${MI[k]}</svg>`;
/* Menyen på kartet på mobil: symboler for pause, fart, hopp over, lyd og en
   meny som kan foldes ut med resten av innstillingene. På bred skjerm er den
   skjult, og kontrollpanelet ved siden av kartet brukes som før. */
function fieldMenu(run) {
  const el = $('fieldmenu');
  if (!el) return;
  const end = mode === 'ending',
    nxt = speed === 1 ? 2 : speed === 2 ? 4 : 1;
  let h = '<div class="fmbar">';
  if (run)
    h +=
      `<button class="fmi" data-act="pause" aria-label="${paused ? 'Fortsett' : 'Pause'}" ${end ? 'disabled' : ''}>${mi(paused ? 'play' : 'pause')}</button>` +
      `<button class="fmi fmtxt" data-act="speed" data-v="${nxt}" aria-label="Fart ${speed}×, trykk for ${nxt}×">${speed}×</button>` +
      `<button class="fmi" data-act="skip" aria-label="Hopp til resultatet" ${end ? 'disabled' : ''}>${mi('skip')}</button>`;
  h += `<button class="fmi" data-act="sound" aria-pressed="${S.sound}" aria-label="Lyd ${S.sound ? 'på' : 'av'}">${mi(S.sound ? 'lydpaa' : 'lydav')}</button>`;
  h += `<button class="fmi" data-act="fmenu" aria-expanded="${menuOpen}" aria-label="${menuOpen ? 'Lukk menyen' : 'Meny'}">${mi(menuOpen ? 'lukk' : 'meny')}</button></div>`;
  if (menuOpen) {
    h += `<div class="fmpanel" role="dialog" aria-label="Meny"><span class="muted">Fart</span><div class="seg" role="group" aria-label="Fart">${[1, 2, 4].map((v) => `<button data-act="speed" data-v="${v}" aria-pressed="${speed === v}">${v}×</button>`).join('')}</div>`;
    if (!run && S.op !== FREE && S.op !== DAILY)
      h += `<span class="muted">Vanskelighetsgrad</span><div class="seg" role="group" aria-label="Vanskelighetsgrad">${DIFF.map((n, i) => `<button data-act="diff" data-v="${i}" aria-pressed="${S.diff === i}">${n}</button>`).join('')}</div>`;
    h += `<button class="ghost" data-act="gfx" aria-pressed="${S.gfx === 'enkel'}">Grafikk: ${S.gfx === 'enkel' ? 'enkel' : 'auto'}</button>`;
    h += `<button class="ghost" data-act="testall" aria-pressed="${!!S.testAll}">Alle nivåer: ${S.testAll ? 'åpne' : 'vanlig'}</button>`;
    if (document.fullscreenEnabled) h += `<button class="ghost" data-act="fs">Fullskjerm</button>`;
    if (run && RI.label) h += `<p class="muted">${esc(RI.label)}</p>`;
    h += '</div>';
  }
  el.innerHTML = h;
}
/* Valg av plan før kampen: tre store knapper og hva den valgte gjør. */
export function planPick() {
  const p = S.plan || 'attack';
  return `<div class="planpick"><span class="muted">Plan for kampen</span><div class="opts plans" role="group" aria-label="Plan for kampen">${['guard', 'attack', 'hunt'].map((k) => `<button class="opt" data-act="plan" data-v="${k}" aria-pressed="${p === k}"><b>${PLANNAVN[k][0]}</b><small>slår ${PLANNAVN[BEATS[k]][0].toLowerCase()}</small></button>`).join('')}</div><p class="muted">${esc(PLANNAVN[p][1])}</p></div>`;
}
/* Formasjonsknappene under kampen, i samme rekkefølge som på kartet. */
function formRow(off) {
  const f = formOf(B, 0);
  if (!f) return '';
  const hk = { venstre: 'tast Q', midt: 'tast W', hoyre: 'tast E', spre: 'tast S' };
  return `<div class="forms" role="group" aria-label="Formasjon">${['venstre', 'midt', 'hoyre', 'spre'].map((k) => `<button data-act="form" data-v="${k}" aria-pressed="${f === k}" ${off ? 'disabled' : ''}>${FORMNAVN[k]}${TOUCH ? '' : `<small>${hk[k]}</small>`}</button>`).join('')}</div>`;
}
/* På mobil ligger knappene under kampen i en rad nederst på kartet, så kartet
   kan bli så stort som mulig. Kartet tegnes da litt over raden. */
function sideCtl(on) {
  const f = $('field'),
    v = on && MQ.matches;
  if (f.classList.contains('sidectl') !== v) {
    f.classList.toggle('sidectl', v);
    resize();
  }
  if (!v) $('fieldctl').innerHTML = '';
  return v;
}
/* Små tegninger av formasjonene: tre prikker plassert slik dronene flyr. */
const FIKON = {
  venstre: [3, 5, 7],
  midt: [10, 12, 14],
  hoyre: [17, 19, 21],
  spre: [3, 12, 21],
};
function fIkon(k) {
  return `<svg viewBox="0 0 24 12" width="24" height="12" aria-hidden="true">${FIKON[k].map((x, i) => `<circle cx="${x}" cy="${i === 1 ? 4 : 8}" r="2.2" fill="currentColor"/>`).join('')}</svg>`;
}
/** Knappen for EK-puls. Vises bare når du har EK-master på bakken. */
function pulsState() {
  if (!B.st[0].defs.ew || !B.st[0].defs.ew.built) return null;
  const left = Math.max(0, pulsMaks(B, 0) - pulsBrukt(B, 0)),
    vent = Math.max(0, Math.ceil(pulsKlar(B, 0) - B.t));
  return { left, vent };
}
function pulseBtn(off, cls) {
  const p = pulsState();
  if (!p) return '';
  const dis = off || !p.left || p.vent > 0;
  return `<button class="${cls} puls" data-act="pulse" ${dis ? 'disabled' : ''}>EK-puls${cls === 'resbtn' ? '<br>' : ''}<small>${!p.left ? 'brukt opp' : p.vent > 0 ? `klar om ${p.vent} s` : `${p.left} igjen`}</small></button>`;
}
function sideHtml(off, act, max, cd, rq, auto, hint) {
  const f = formOf(B, 0);
  let h = '<div class="fcrow">';
  if (f)
    h += `<div class="fc left" role="group" aria-label="Formasjon">${['venstre', 'midt', 'hoyre', 'spre'].map((k) => `<button data-act="form" data-v="${k}" aria-pressed="${f === k}" ${off ? 'disabled' : ''}>${fIkon(k)}${k === 'spre' ? 'Spre' : FORMNAVN[k]}</button>`).join('')}</div>`;
  const b = (k, lbl) =>
    `<button data-act="cmd" data-k="${k}" aria-pressed="${!!act[k]}" ${off || ((k !== 'focus' || !pickMode) && (cmdLeft <= 0 || cd > 0)) ? 'disabled' : ''}>${lbl}</button>`;
  h += `<div class="fc right" role="group" aria-label="Ordrer">${b('focus', 'Mål')}${b('regroup', 'Retrett')}${b('charge', 'Angrip')}</div></div>`;
  h += `<div class="fcside">${pulseBtn(off, 'res')}${RI.hadRes && rq ? `<button class="res" data-act="sendres" ${off ? 'disabled' : ''}>Send reserven<small>${rq} droner · ${auto} s</small></button>` : ''}<small>${RI.replay ? 'Reprise' : `Ordrer ${cmdLeft} av ${max}${cd > 0 && cmdLeft > 0 ? ` · ${Math.ceil(cd)} s` : ''}`}</small></div>`;
  if (hint) h += `<p class="fchint">${esc(hint)}</p>`;
  return h;
}
export function renderCmds() {
  const el = $('cmds');
  if (!el || !B) return;
  const max = RI.cmax || cmdMax(),
    cd = Math.max(0, cmdNext - B.t),
    off = !!RI.replay || mode !== 'run';
  const C0 = B.cmd[0],
    act = {
      focus: pickMode || (C0.fo && C0.fu > B.t),
      regroup: C0.reg > B.t,
      charge: C0.chg > B.t,
    };
  const rq = B.rq[0].length,
    auto = Math.max(0, Math.ceil(B.autoRes - B.t));
  const hint = MQ.matches && mode === 'run' ? (pickMode ? PICKTXT : COACH) : '',
    key = JSON.stringify([
      cmdLeft,
      Math.ceil(cd),
      act,
      off,
      max,
      rq,
      rq ? auto : 0,
      hint,
      formOf(B, 0),
      pulsState(),
    ]);
  if (key === cmdKey) return;
  setCmdKey(key);
  if (sideCtl(true)) {
    el.innerHTML = '';
    $('fieldctl').innerHTML = sideHtml(off, act, max, cd, rq, auto, pickMode ? '' : hint);
    return;
  }
  $('fieldctl').innerHTML = '';
  const b = (k, lbl, hk) =>
    `<button data-act="cmd" data-k="${k}" aria-pressed="${!!act[k]}" ${off || ((k !== 'focus' || !pickMode) && (cmdLeft <= 0 || cd > 0)) ? 'disabled' : ''}>${lbl}${TOUCH ? '' : `<small>${hk}</small>`}</button>`;
  el.innerHTML =
    formRow(off) +
    `<div class="cmds">${b('focus', 'Prioriter mål', 'tast F')}${b('regroup', 'Trekk tilbake', 'tast T')}${b('charge', 'Fullt angrep', 'tast A')}</div><p class="muted${hint ? ' tipline' : ''}" style="margin:6px 0 0;font-size:13px">${hint ? esc(hint) : RI.replay ? 'Ordrene spilles av slik du ga dem.' : `Ordrer igjen: ${cmdLeft} av ${max}${cd > 0 && cmdLeft > 0 ? ` · klar om ${Math.ceil(cd)} s` : ''}. Virker også på pause.`}</p>` +
    pulseBtn(off, 'resbtn') +
    (RI.hadRes
      ? rq
        ? `<button class="resbtn" data-act="sendres" ${off ? 'disabled' : ''}>Send reserven: ${rq} droner${TOUCH ? '' : ' · tast R'}<br><small class="muted" style="font-weight:400">Går automatisk om ${auto} s</small></button>`
        : `<p class="muted" style="margin:6px 0 0;font-size:13px">Reserven er sendt.</p>`
      : '');
}
export function renderEnd() {
  const el = $('endcard');
  if (mode !== 'done' || !B || !B.res) {
    el.hidden = true;
    return;
  }
  const r = B.res,
    win = r.winner === 0,
    camp = !RI.practice && (RI.mode === 'camp' || RI.mode === 'daily'),
    st = starsFor(r);
  let t = win ? ['Seier', 'win'] : r.winner === 1 ? ['Tap', 'loss'] : ['Uavgjort', ''],
    sub = RI.practice
      ? RI.label
      : RI.replay
        ? 'Reprise'
        : RI.mode === 'endless'
          ? 'Fremstøt · runde ' + RI.round
          : op().n,
    main = '';
  if (RI.mode === 'endless' && !RI.practice && !RI.replay) {
    if (win) {
      t = ['Runde ' + RI.round + ' klar', 'win'];
      main =
        S.run.offer && S.run.offer.length && S.run.round === RI.round + 1
          ? ''
          : `<button class="ghost" data-act="retry">Neste runde</button>`;
    } else {
      t = ['Fremstøtet er over', 'loss'];
      sub = `Du klarte ${RI.round - 1} ${RI.round - 1 === 1 ? 'runde' : 'runder'}. Rekord: ${S.run.best}.`;
      main = `<button class="ghost" data-act="newrun">Nytt fremstøt</button>`;
    }
  } else if (RI.practice) main = `<button class="ghost" data-act="retry">Tilbake</button>`;
  else if (camp && win && !lastOp() && !RI.replay)
    main = `<button class="ghost" data-act="next">Neste operasjon</button>`;
  else
    main = `<button class="ghost" data-act="retry">${win ? 'Spill igjen' : 'Prøv igjen'}</button>`;
  const cq = RI.q && !RI.practice ? (win ? RI.q[2] : r.winner === 1 ? RI.q[1] : '') : '',
    offer =
      RI.mode === 'endless' && win && !RI.replay && S.run.offer && S.run.round === RI.round + 1;
  el.innerHTML = `<p class="opno" style="margin:0">${esc(sub)}</p><h2 class="${t[1]}">${esc(t[0])}</h2>${camp && win ? `<div class="stars">${'<i>★</i>'.repeat(st)}${'★'.repeat(3 - st)}</div>` : ''}${cq ? `<p class="quote">${esc(RI.cmdr)}: «${esc(cq)}»</p>` : ''}
 ${offer ? `<p style="margin:8px 0 0"><b>Velg en forsterkning.</b> <span class="muted">Detaljer i panelet.</span></p>${augButtons()}<p class="augnote muted">Velg forsterkningen i panelet under kartet.</p>` : ''}<div class="acts"><button class="go" data-act="tab" data-v="rapport" style="font-size:18px;padding:8px 16px;min-height:42px">Se etterrapport</button>${main}</div>`;
  el.hidden = false;
}
export function actsHtml(r) {
  const win = r.winner === 0,
    camp = !RI.practice && RI.mode === 'camp';
  let a = '';
  if (RI.practice) a += `<button class="go" data-act="retry">Tilbake til kampen</button>`;
  else if (RI.mode === 'endless' && !RI.replay)
    a += S.run.over
      ? `<button class="go" data-act="newrun">Nytt fremstøt</button>`
      : S.run.offer
        ? `<button class="go" data-act="tab" data-v="kamp">Velg forsterkning</button>`
        : `<button class="go" data-act="retry">Neste runde</button>`;
  else if (camp && win && !lastOp() && !RI.replay)
    a += `<button class="go" data-act="next">Neste operasjon</button><button class="ghost" data-act="retry">Spill igjen</button>`;
  else
    a += `<button class="${win ? 'ghost' : 'go'}" data-act="retry">${S.op === FREE ? 'Ny fri kamp' : win ? 'Spill igjen' : 'Juster og prøv igjen'}</button>`;
  if (RI.mode === 'daily' && !RI.practice && !RI.replay)
    a += `<button class="ghost" data-act="share">${navigator.share ? 'Del resultatet' : 'Kopier resultatet'}</button>`;
  if (RI.chal && !RI.practice && !RI.replay)
    a += `<button class="ghost" data-act="chalShare">Del resultatet med vennen</button>`;
  // Flåten som nettopp kjempet, kan sendes til en venn som en utfordring.
  if (!RI.practice && !RI.replay && !B.sea)
    a += `<button class="ghost" data-act="chalMake">Utfordre en venn med denne flåten</button>`;
  if (camp && win && lastOp() && !RI.replay)
    a += isC2(S.op)
      ? `<p style="margin:0;font:700 22px 'Barlow Condensed','Arial Narrow',sans-serif">Krigen er vunnet. Prøv fremstøt eller dagens oppdrag.</p>`
      : `<button class="go" data-act="op" data-i="${C2}">Til kampanje 2</button><p style="margin:0;font:700 22px 'Barlow Condensed','Arial Narrow',sans-serif">Kampanjen er vunnet. «Motoffensiven» er åpen.</p>`;
  return a;
}

export function wargame() {
  const free = S.op === FREE;
  if (wgBusy || (!free && S.wg <= 0) || !check().ok) return;
  wgBusy = true;
  if (!free) S.wg--;
  save();
  renderCtrls();
  const F = fleet(),
    E = enemy().fleet,
    N = 20;
  let i = 0,
    w = 0,
    d = 0;
  const tick = () => {
    for (let k = 0; k < 2 && i < N; k++, i++) {
      const r = run(F, clone(E), 9001 + i * 131 + S.wg * 7, bopt()).res;
      if (r.winner === 0) w++;
      else if (r.winner === null) d++;
    }
    const p = $('wgp');
    if (p) p.textContent = `Simulerer ${i} av ${N} …`;
    if (i < N) setTimeout(tick, 0);
    else {
      wgBusy = false;
      const pc = w / N;
      S.wgRes = {
        w,
        d,
        n: N,
        note:
          pc >= 0.75
            ? 'Oppsettet ser solid ut.'
            : pc >= 0.45
              ? 'Jevnt. Små endringer kan vippe det.'
              : 'Dette oppsettet taper oftest. Tenk nytt.',
      };
      save();
      renderCtrls();
    }
  };
  setTimeout(tick, 20);
}

// Når skjermen går fra mobil til bred (eller omvendt) flyttes knappene.
MQ.addEventListener('change', () => {
  setCmdKey('');
  if (B && (mode === 'run' || mode === 'ending')) renderCmds();
});
