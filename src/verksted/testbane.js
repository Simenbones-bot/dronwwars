/**
 * Testbanen: kjører ett design mot fienden eller et annet design 20 ganger.
 */

import { limits, maxFit } from '../fabrikk/fabrikk.js';
import { $, clone, esc } from '../grensesnitt/hjelpere.js';
import { mode } from '../kamp/kamp.js';
import { run } from '../kamp/simulering.js';
import { WX } from '../kamp/vaer.js';
import { bopt, curWx, ENDLESS, enemy, op } from '../kampanje/kampanje.js';
import { S } from '../lagring/lagring.js';
import { complete, stats } from './deler.js';
import { role } from './verksted.js';
import { mkNow, mkTxt, prevVer } from './versjoner.js';

export let TR = null;
export function setTR(v) {
  return (TR = v);
}
let testBusy = false;
export function renderBench() {
  const od = S.test.opp !== 'e' && S.designs[+S.test.opp.slice(1)];
  if (S.test.opp !== 'e' && (S.test.opp === 'd' + S.sel || !od || !complete(od.m)))
    S.test.opp = 'e';
  const d = S.designs[S.sel];
  if (!complete(d.m)) {
    $('bench').innerHTML =
      `<h2>Testbane</h2><p class="muted" style="margin:0">${esc(d.name)} er ikke ferdig ennå. Monter alle delene, så kan du teste den her.</p>`;
    return;
  }
  const T = S.test,
    opts = S.designs
      .map((x, i) =>
        i === S.sel || !complete(x.m)
          ? ''
          : `<button class="opt" data-act="topp" data-v="d${i}" aria-pressed="${T.opp === 'd' + i}"><b>${esc(x.name)}</b><small>${role(x.m).split(' · ')[0]}</small></button>`,
      )
      .join('');
  let h = `<h2>Testbane</h2><p class="muted" style="margin:0">Se hvordan ${esc(d.name)} klarer seg alene. Resultatene påvirker ikke kampanjen.</p>
 <div class="row2"><div><h3 style="font:600 14px Barlow,sans-serif;color:var(--mute);margin:0 0 6px">Motstander</h3><div class="opts"><button class="opt" data-act="topp" data-v="e" aria-pressed="${T.opp === 'e'}"><b>Fienden</b><small>${esc(op().n)}</small></button>${opts}</div>
  ${T.opp !== 'e' ? `<h3 style="font:600 14px Barlow,sans-serif;color:var(--mute);margin:12px 0 6px">Budsjett per side</h3><div class="seg">${[400, 800, 1200].map((v) => `<button data-act="tbud" data-v="${v}" aria-pressed="${T.bud === v}">${v} kr</button>`).join('')}</div>` : ''}</div>
 <div><p style="margin:0 0 10px;font-size:15px" id="tdesc">${esc(benchDesc())}</p><div class="duo"><button class="go" data-act="trun" ${testBusy ? 'disabled' : ''} style="font-size:19px;min-height:44px;padding:8px">Kjør 20 tester</button><button class="ghost" data-act="twatch" ${mode === 'run' || mode === 'ending' ? 'disabled' : ''}>Se én kamp</button></div>`;
  if (testBusy) h += `<p class="wg" id="tprog" style="margin-top:10px">Tester …</p>`;
  else if (TR && TR.key === benchKey()) {
    const n = TR.n;
    h += `<div class="wdl" role="img" aria-label="${TR.w} seire, ${TR.d} uavgjort, ${TR.l} tap"><i style="width:${(TR.w / n) * 100}%;background:var(--blue)">${TR.w || ''}</i><i style="width:${(TR.d / n) * 100}%;background:var(--mute)">${TR.d || ''}</i><i style="width:${(TR.l / n) * 100}%;background:var(--red)">${TR.l || ''}</i></div><p class="wg">${esc(TR.txt)}</p>`;
    if (TR.ab)
      h += `<div class="ab"><div class="abrow"><span>${esc(mkTxt(mkNow(S.designs[S.sel])))}</span><span class="abbar"><i style="width:${(TR.w / n) * 100}%"></i></span><b>${TR.w}</b></div><div class="abrow old"><span>${esc(TR.ab.mk)}</span><span class="abbar"><i style="width:${(TR.ab.w / n) * 100}%"></i></span><b>${TR.ab.w}</b></div><p class="wg">${esc(TR.ab.txt)}</p></div>`;
  }
  h += `</div></div>`;
  $('bench').innerHTML = h;
}
function benchKey() {
  return JSON.stringify([
    S.designs[S.sel],
    S.test,
    curWx(),
    S.diff,
    S.up,
    S.test.opp === 'e'
      ? [S.op, S.free, S.run.round, S.prev && S.op >= 5]
      : S.designs[+S.test.opp.slice(1)],
  ]);
}
export function benchFleets() {
  const d = S.designs[S.sel],
    st = stats(d.m),
    T = S.test;
  if (T.opp === 'e') {
    const o = limits(),
      n = Math.max(
        1,
        maxFit(st, {
          c: o.budget,
          h: o.hours,
          ch: o.chips,
        }),
      );
    return {
      A: {
        designs: [
          {
            name: d.name,
            m: {
              ...d.m,
            },
            order: d.order,
            count: n,
          },
        ],
        defs: {},
      },
      E: clone(enemy().fleet),
      P: prevFleet(d, o),
      na: n,
      opt: bopt(),
      label: `${n} × ${d.name} mot fienden i ${S.op === ENDLESS ? 'fremstøtet' : op().n}`,
    };
  }
  const od = S.designs[+T.opp.slice(1)],
    os = stats(od.m),
    na = Math.max(1, Math.floor(T.bud / st.cost)),
    nb = Math.max(1, Math.floor(T.bud / os.cost));
  return {
    A: {
      designs: [
        {
          name: d.name,
          m: {
            ...d.m,
          },
          order: d.order,
          count: na,
        },
      ],
      defs: {},
    },
    E: {
      designs: [
        {
          name: od.name === d.name ? od.name + ' (B)' : od.name,
          m: {
            ...od.m,
          },
          order: od.order,
          count: nb,
        },
      ],
      defs: {},
    },
    na,
    nb,
    opt: bopt(true),
    label: `${na} × ${d.name} mot ${nb} × ${od.name}`,
  };
}
/** Den forrige versjonen av designet med hele budsjettet, til A/B-testen. */
function prevFleet(d, o) {
  const pv = prevVer(d);
  if (!pv || !complete(pv.m)) return null;
  const n = Math.max(1, maxFit(stats(pv.m), { c: o.budget, h: o.hours, ch: o.chips }));
  return {
    mk: pv.mk,
    n,
    F: { designs: [{ name: d.name, m: clone(pv.m), order: d.order, count: n }], defs: {} },
  };
}
function benchDesc() {
  const f = benchFleets(),
    w = curWx();
  return (
    f.label +
    (S.test.opp === 'e' ? ', med hele budsjettet på ett design' : ', for samme pris') +
    (w !== 'klar' ? ', i ' + WX[w].n.toLowerCase() : '') +
    '.' +
    (f.P ? ` ${mkTxt(f.P.mk)} kjører de samme kampene, så du ser om endringen hjalp.` : '')
  );
}
export function runBench() {
  if (testBusy) return;
  if (S.test.opp !== 'e' && !S.designs[+S.test.opp.slice(1)]) S.test.opp = 'e';
  testBusy = true;
  renderBench();
  const f = benchFleets(),
    key = benchKey(),
    N = 20;
  let i = 0,
    w = 0,
    d = 0,
    l = 0,
    pw = 0;
  const tick = () => {
    for (let k = 0; k < 2 && i < N; k++, i++) {
      const r = run(clone(f.A), clone(f.E), 5003 + i * 197, f.opt).res;
      r.winner === 0 ? w++ : r.winner === 1 ? l++ : d++;
      // A/B: den forrige versjonen mot samme fiende med samme seed.
      if (f.P && run(clone(f.P.F), clone(f.E), 5003 + i * 197, f.opt).res.winner === 0) pw++;
    }
    const p = $('tprog');
    if (p) p.textContent = `Tester ${i} av ${N} …`;
    if (i < N) setTimeout(tick, 0);
    else {
      testBusy = false;
      const nm = S.designs[S.sel].name;
      const nk = mkTxt(mkNow(S.designs[S.sel]));
      TR = {
        key,
        n: N,
        w,
        d,
        l,
        ab: f.P
          ? {
              mk: mkTxt(f.P.mk),
              w: pw,
              txt:
                w - pw >= 3
                  ? `${nk} er bedre: ${w} seire mot ${pw} for ${mkTxt(f.P.mk)}.`
                  : pw - w >= 3
                    ? `${nk} er dårligere: ${w} seire mot ${pw} for ${mkTxt(f.P.mk)}. Trykk «Angre» i verkstedet for å gå tilbake.`
                    : `Omtrent likt: ${nk} vinner ${w}, ${mkTxt(f.P.mk)} vinner ${pw}.`,
            }
          : null,
        txt:
          w >= 14
            ? `${nm} vinner klart: ${w} av ${N}.`
            : w >= 8
              ? `Jevnt: ${nm} vinner ${w} av ${N}.`
              : `${nm} taper oftest: bare ${w} av ${N} seire.`,
      };
      renderBench();
    }
  };
  setTimeout(tick, 20);
}
