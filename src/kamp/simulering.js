/**
 * Kampmotoren. Ren logikk uten DOM: oppretter en kamp, flytter droner, skyter,
 * jammer, gir ordrer og avgjør vinneren. Alt er deterministisk gitt samme seed,
 * så krigsspill, testbane og reprise gir samme resultat hver gang.
 */

import { ALLDEF, DEF, SEADEF } from '../fabrikk/forsvar.js';
import { SYN } from '../forskning/kombinasjoner.js';
import { WX } from './vaer.js';
import { canOrder, defOrder, MOD, part, stats } from '../verksted/deler.js';

export const W = 1000;
export const H = 560;
const W0 = W,
  H0 = H;
/** Hvor havet begynner på et havkart med høyde h. */
export const seaLine = (h) => Math.round(h * 0.6);
export const MAXT = 150;
/** Hvor langt en relédrone forsterker signalet. */
export const RELE_R = 150;
/** EK-puls: radius, hvor lenge den varer, og ventetid mellom hver. */
export const PULS = { r: 170, varer: 7, vent: 20 };
/** Hvor mange EK-pulser en side har: én per EK-mast som står. */
export const pulsMaks = (b, s) =>
  b.u.filter((u) => u.alive && u.kind === 'def' && u.type === 'ew' && u.side === s).length;
/** Hvor mange EK-pulser som er brukt, og når neste kan sendes. */
export const pulsBrukt = (b, s) => b.cmd[s].pn || 0;
export const pulsKlar = (b, s) => b.cmd[s].pc || 0;
/* Kampplanen spilleren velger før kampen, og formasjonene som kan byttes
   underveis. Uten plan (gamle kamper, motortesten) følger dronene ordren som
   står på hvert design, akkurat som før. */
/** Planen og formasjonen til en side, eller null i kamper uten plan. */
export const planOf = (b, s) => (b.plan ? b.plan[s] : null);
export const formOf = (b, s) => (b.form ? b.form[s] : null);
export const PLANS = ['guard', 'attack', 'hunt'];
export const FORMS = ['spre', 'midt', 'venstre', 'hoyre'];
/* Vakt går over til motangrep etter så mange sekunder. */
export const VAKT_T = 50;
/* Hvilken plan som slår hvilken: Vakt slår Angrip, Angrip slår Jakt, Jakt slår Vakt. */
export const BEATS = { guard: 'attack', attack: 'hunt', hunt: 'guard' };
export const COUNTER = { attack: 'guard', hunt: 'attack', guard: 'hunt' };
/** Fiendens plan: oftest sjefens favoritt, ellers en av de andre. */
export function rollPlan(pl, seed) {
  if (!pl) return null;
  const R = rng(Math.floor(seed || 7) * 31 + 11);
  R();
  const x = R();
  if (x < 0.6) return pl;
  const o = PLANS.filter((p) => p !== pl);
  return o[x < 0.8 ? 0 : 1];
}
export function fstats(m, wx, up, syn) {
  const s = stats(m),
    w = WX[wx] || WX.klar;
  up = up || {};
  if (w.sens && w.sens[m.sensor]) {
    const q = w.sens[m.sensor];
    s.rng = Math.round(s.rng * q[0]);
    s.acc = Math.max(0.2, s.acc + q[1]);
  }
  // Vær påvirker ikke farten under vann.
  if (w.spd && w.spd[m.frame]) {
    s.speed = Math.max(10, Math.round(s.speed * w.spd[m.frame]));
    s.ev = Math.max(0, Math.min(0.4, 0.04 + s.speed / 600 + part('frame', m.frame).ev));
  }
  if (w.end) s.end = Math.round(s.end * w.end);
  if (w.acc) s.acc = Math.max(0.2, s.acc + w.acc);
  if (up.bat) s.end = Math.round(s.end * up.bat);
  if (up.acc) s.acc = Math.min(0.95, s.acc + up.acc);
  if (up.hp) s.hp = Math.round(s.hp * (1 + up.hp));
  if (syn)
    for (const x of SYN)
      if (x.t(m)) {
        x.f(s);
        (s.syn = s.syn || []).push(x.id);
      }
  return s;
}
export function rng(seed) {
  let s = Math.floor(seed) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function reg(b, u) {
  u.id = b.nid++;
  b.byId[u.id] = u;
  b.u.push(u);
  return u;
}
export function battle(blue, red, seed, opt) {
  opt = opt || {};
  const R = rng(seed || 7),
    up = opt.up || [],
    // Havkart (kampanje 2): større kart med hav langs den ene langsiden.
    // Vannet er alt under linjen sea. Uten map er kartet som før.
    mp = opt.map || {},
    W = mp.w || W0,
    H = mp.h || H0,
    sea = mp.sea ? seaLine(H) : 0;
  const b = {
    t: 0,
    u: [],
    fx: [],
    ev: [],
    trace: [],
    nt: 1,
    over: false,
    res: null,
    R,
    seed: seed || 7,
    q: [[], []],
    lt: [0, 0],
    st: [],
    base: [],
    W,
    H,
    fleets: [blue, red],
    wx: opt.wx || 'klar',
    up: [up[0] || {}, up[1] || {}],
    cmd: [{}, {}],
    cl: [],
    sched: (opt.cmds || []).slice(),
    n: 0,
    nid: 1,
    byId: {},
    syn: opt.syn || [false, false],
    rq: [[], []],
    autoRes: opt.autoRes || 45,
    ai: opt.ai
      ? {
          ...opt.ai,
          left: opt.ai.n || 0,
          next: 0,
          did: 0,
        }
      : null,
    ait: 0,
  };
  // Bare havkart får de nye feltene, så landkampene er helt som før.
  if (sea) {
    b.sea = sea;
    b.port = [];
  }
  // Plan og formasjon legges bare til når kampen har plan, så tilstanden til
  // gamle kamper (og motortesten) er uendret.
  // Dødskartet i etterrapporten: hvor droner og forsvar falt. Bare med opt.spor,
  // så tilstanden i motortesten er som før.
  if (opt.spor) b.dd = [];
  if (opt.plan) {
    b.form = [null, null];
    b.plan = [opt.plan[0] || null, opt.plan[1] || null];
    if (b.plan[0] && !b.plan[1] && b.ai && b.ai.pl) b.plan[1] = rollPlan(b.ai.pl, b.seed);
    for (let s = 0; s < 2; s++) if (b.plan[s]) b.form[s] = (opt.form && opt.form[s]) || 'spre';
  }
  [blue, red].forEach((F, side) => {
    const dir = side ? -1 : 1,
      bx = side ? W - 60 : 60;
    const st = {
      designs: F.designs.map((d) => ({
        name: d.name,
        cost: stats(d.m).cost,
        built: 0,
        lost: 0,
        used: 0,
        bat: 0,
        ret: 0,
        jam: 0,
        kills: 0,
        dmg: 0,
      })),
      defs: {},
      base: {
        kills: 0,
        dmg: 0,
      },
    };
    for (const k in sea ? ALLDEF : DEF)
      st.defs[k] = {
        built: F.defs[k] || 0,
        lost: 0,
        kills: 0,
        dmg: 0,
      };
    b.st.push(st);
    const bh = Math.round(400 * (1 + (b.up[side].base || 0))),
      by = sea ? sea - 95 : H / 2;
    // Havnen ligger i vannet nedenfor basen. Undervannsdroner treffer basen der.
    if (sea) b.port.push({ x: bx + dir * 40, y: sea + 50, side });
    const base = reg(b, {
      kind: 'base',
      side,
      x: bx,
      y: by,
      hp: bh,
      maxhp: bh,
      r: 24,
      cd: 0,
      alive: true,
    });
    b.base.push(base);
    const slots = [
      [100, 0],
      [96, -112],
      [96, 112],
      [128, -210],
      [128, 210],
      [150, -60],
      [150, 60],
    ];
    let si = 0;
    ['ew', 'point', 'area'].forEach((k) => {
      for (let i = 0; i < (F.defs[k] || 0) && si < slots.length; i++) {
        const s = slots[si++];
        reg(b, {
          kind: 'def',
          type: k,
          side,
          x: bx + dir * s[0],
          y: by + s[1] * (sea ? 0.7 : 1),
          hp: DEF[k].hp,
          maxhp: DEF[k].hp,
          r: 13,
          cd: R() * 0.5,
          alive: true,
        });
      }
    });
    if (sea)
      for (let i = 0; i < (F.defs.asw || 0); i++)
        reg(b, {
          kind: 'def',
          type: 'asw',
          side,
          x: bx + dir * (120 + i * 70),
          y: sea + 28 + (i % 2) * 40,
          hp: SEADEF.asw.hp,
          maxhp: SEADEF.asw.hp,
          r: 13,
          cd: R() * 0.5,
          alive: true,
        });
    if (sea) {
      // Patruljebåter går fram og tilbake foran havnen.
      for (let i = 0; i < (F.defs.boat || 0); i++) {
        const x0 = bx + dir * 140,
          x1 = bx + dir * 420;
        reg(b, {
          kind: 'def',
          type: 'boat',
          side,
          x: x0 + (x1 - x0) * (0.3 + 0.4 * (i % 2)),
          y: sea + 95 + (i % 3) * 45,
          px: [Math.min(x0, x1), Math.max(x0, x1)],
          vd: i % 2 ? -1 : 1,
          hp: SEADEF.boat.hp,
          maxhp: SEADEF.boat.hp,
          r: 14,
          cd: R() * 0.5,
          acd: R(),
          alive: true,
        });
      }
      // Sjøminer i et belte foran havnen. De ligger i L.mine, ikke i L.defs,
      // så ingen kan sikte på dem.
      for (let i = 0; i < (F.defs.mine || 0); i++)
        reg(b, {
          kind: 'def',
          type: 'mine',
          mine: 1,
          side,
          x: bx + dir * (230 + (i >> 1) * 48 + (i % 2) * 22),
          y: sea + 22 + ((i * 3) % 5) * 22,
          hp: 1,
          maxhp: 1,
          r: 6,
          cd: 0,
          alive: true,
        });
    }
    const mx = Math.max(0, ...F.designs.map((d) => d.count));
    const ares = (side === 1 && b.ai && b.ai.res) || 0;
    for (let i = 0; i < mx; i++)
      F.designs.forEach((d, di) => {
        if (i < d.count)
          (d.reserve || (ares && i >= d.count - Math.floor(d.count * ares))
            ? b.rq[side]
            : b.q[side]
          ).push(di);
      });
  });
  // Sider som startet med droner. En side uten droner fra start (for eksempel
  // bare bakkeforsvar) taper ikke på at den er tom.
  b.had = [0, 1].map((s) => b.q[s].length + b.rq[s].length > 0);
  trace(b);
  return b;
}
/** Fører et tap inn på dødskartet: sted, side, design og hva som tok det. */
function spor(b, u, aw) {
  b.dd.push({
    t: Math.round(b.t * 10) / 10,
    x: Math.round(u.x),
    y: Math.round(u.y),
    s: u.side,
    k: u.kind,
    di: u.kind === 'drone' ? u.di : -1,
    ty: u.kind === 'def' ? u.type : '',
    aw,
  });
}
function nm(b, u) {
  return u.kind === 'drone'
    ? b.fleets[u.side].designs[u.di].name
    : u.kind === 'def'
      ? ALLDEF[u.type].n
      : 'Basen';
}
function trace(b) {
  const v = [0, 0];
  for (const u of b.u) {
    if (!u.alive) continue;
    if (u.kind === 'drone') v[u.side] += u.st.cost;
    else if (u.kind === 'def') v[u.side] += ALLDEF[u.type].c;
  }
  for (let s = 0; s < 2; s++)
    for (const di of b.q[s].concat(b.rq[s])) v[s] += b.st[s].designs[di].cost;
  b.trace.push({
    t: Math.round(b.t * 10) / 10,
    v,
    hp: b.base.map((x) => Math.max(0, x.hp) / x.maxhp),
  });
}
function launch(b, side) {
  const di = b.q[side].shift(),
    F = b.fleets[side],
    d = F.designs[di],
    st = fstats(d.m, b.wx, b.up[side], b.syn[side]),
    dir = side ? -1 : 1,
    R = b.R;
  b.st[side].designs[di].built++;
  const u = reg(b, {
    kind: 'drone',
    side,
    di,
    m: d.m,
    st,
    born: b.t,
    wp: d.m.weapon,
    link: d.m.link,
    order:
      planOf(b, side) && canOrder(d.m.weapon) ? planOf(b, side) : d.order || defOrder(d.m.weapon),
    x: st.sub ? b.port[side].x + dir * 20 : b.base[side].x + dir * 34,
    y: st.sub ? b.port[side].y + (R() - 0.5) * 40 : MY(b) + (R() - 0.5) * 300,
    ...(st.sub ? { sub: 1 } : {}),
    vx: dir * st.speed * 0.6,
    vy: 0,
    hp: st.hp,
    maxhp: st.hp,
    r: 4 + st.sz * 3,
    cd: R() * 0.4,
    ammo: (st.ammo || 4) + (d.m.weapon === 'bomb' ? 0 : b.up[side].ammo || 0),
    bat: st.end,
    alive: true,
    jam: false,
    mk: -1,
    ph: R() * 6.28,
  });
  if (formOf(b, side)) u.y = laneY(b, u);
}
/** Høyden basene står på: midt på kartet, eller over kysten på havkart. */
const MY = (b) => (b.sea ? b.sea - 95 : b.H / 2);
/* Sprengladningen til en kamikazedrone: mindre på lette skrog (se stats). */
const whOf = (u) => u.st.wh || 1;
const whDr = (u) => u.st.whd || 1;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
function evOf(b, t) {
  if (t.kind !== 'drone') return 0;
  const e = t.mk > b.t ? t.st.ev * 0.4 : t.st.ev;
  return t.rush ? Math.min(0.6, e + PB.rush) : e;
}
/* Planene slår hverandre i ring. Droner med planen som slår fiendens plan
   treffer bedre mot fiendens droner: Vakt er klar for angriperne, Angrip
   flyr fra jegerne, og Jakt plukker ned vaktene som venter. */
const PB = { slag: 0.2, unna: 0.15, rush: 0.1, fart: 1.2 };
function pb(b, u, t) {
  const p = planOf(b, u.side),
    q = t.kind === 'drone' ? planOf(b, t.side) : null;
  if (!p || !q) return 0;
  return BEATS[p] === q ? PB.slag : BEATS[q] === p ? -PB.unna : 0;
}
function rec(b, src, amt, kill) {
  let e;
  if (src.kind === 'drone') e = b.st[src.side].designs[src.di];
  else if (src.kind === 'def') e = b.st[src.side].defs[src.type];
  else e = b.st[src.side].base;
  e.dmg += amt;
  if (kill) e.kills++;
}
function hurt(b, src, t, amt) {
  if (!t.alive) return;
  const real = Math.min(amt, t.hp);
  t.hp -= amt;
  const dead = t.hp <= 0;
  rec(b, src, real, dead);
  if (t.kind !== 'drone' && amt >= 20)
    b.fx.push({
      k: 'num',
      x: t.x,
      y: t.y - 12,
      v: Math.round(real),
      a: 0,
      s: t.side,
    });
  if (!dead && t.kind !== 'drone' && amt >= 40)
    b.ev.push({
      t: b.t,
      k: 'hit',
      s: src.side,
      a: nm(b, src),
      v: nm(b, t),
      vk: t.kind,
    });
  if (dead) {
    t.alive = false;
    b.fx.push({
      k: 'boom',
      x: t.x,
      y: t.y,
      r: t.kind === 'drone' ? 10 + t.r : 34,
      a: 0,
      s: t.side,
      kind: t.kind,
    });
    if (t.kind === 'drone')
      b.fx.push({
        k: 'down',
        x: t.x,
        y: t.y,
        vx: t.vx,
        vy: t.vy,
        m: t.m,
        sz: t.st.sz,
        a: 0,
        s: t.side,
      });
    b.ev.push({
      t: b.t,
      k: 'kill',
      s: src.side,
      a: nm(b, src),
      v: nm(b, t),
      vk: t.kind,
      aw: src.kind === 'drone' ? src.wp : src.type || 'base',
    });
    if (t.kind === 'drone') b.st[t.side].designs[t.di].lost++;
    else if (t.kind === 'def') b.st[t.side].defs[t.type].lost++;
    if (b.dd) spor(b, t, src.kind === 'drone' ? src.wp : src.type || 'base');
  }
}
function move(b, u, tx, ty, dt, mult) {
  const dir = u.side ? -1 : 1;
  if (u.link === 'fiber') {
    const lim = b.base[u.side].x + dir * b.W * MOD.link.fiber.leash;
    if (dir > 0 ? tx > lim : tx < lim) tx = lim;
  }
  if (u.sub) ty = Math.max(b.sea + 12, ty);
  const dx = tx - u.x,
    dy = ty - u.y,
    d = Math.hypot(dx, dy) || 1,
    sp = u.st.speed * (mult || 1);
  let vx = d < 4 ? 0 : (dx / d) * sp,
    vy = d < 4 ? 0 : (dy / d) * sp;
  const k = Math.min(1, dt * 3.2);
  u.vx += (vx - u.vx) * k;
  u.vy += (vy - u.vy) * k;
  u.x += u.vx * dt;
  u.y += u.vy * dt;
  u.x = Math.max(8, Math.min(b.W - 8, u.x));
  u.y = Math.max(u.sub ? b.sea + 12 : 14, Math.min(b.H - 14, u.y));
}
function stand(b, u, t, dist, dt) {
  const dx = t.x - u.x,
    dy = t.y - u.y,
    d = Math.hypot(dx, dy) || 1;
  if (d > dist) return move(b, u, t.x, t.y, dt);
  const s = u.ph > 3.14 ? 1 : -1,
    px = (-dy / d) * s,
    py = (dx / d) * s,
    back = (dist - d) / dist;
  move(b, u, u.x + px * 40 - (dx / d) * back * 40, u.y + py * 40 - (dy / d) * back * 40, dt, 0.7);
}
function reach(b, u, g) {
  if (u.link !== 'fiber') return true;
  return Math.abs(g.x - b.base[u.side].x) - g.r <= b.W * MOD.link.fiber.leash;
}
function nearest(list, u, pred) {
  let best = null,
    bd = 1e12;
  for (const e of list) {
    if (!e.alive || (pred && !pred(e))) continue;
    // Lokkeduer ser ut som angrepsdroner og blir valgt før de som er like nær.
    const d = e.wp === 'decoy' && e.side !== u.side ? d2(u, e) * 0.3 : d2(u, e);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
/* Linjen en drone holder i formasjonen. Liten y er venstre sett fra egen base,
   både på liggende skjerm og på stående telefon. */
function laneY(b, u) {
  // Luftrommet: hele kartet på land, over kysten på havkart.
  const f = formOf(b, u.side),
    h = ((u.id * 0.618) % 1) - 0.5,
    bot = b.sea || b.H,
    my = MY(b);
  if (f === 'midt') return my + h * 90;
  if (f === 'venstre' || f === 'hoyre') {
    const y = 125 + h * 130;
    return (f === 'venstre') === !u.side ? y : bot - y;
  }
  return my + h * 440 * (bot / H0);
}
/* Om et mål ligger på den delen av slagmarken formasjonen går mot. */
function inForm(b, u, e) {
  const f = formOf(b, u.side),
    my = MY(b);
  if (f === 'venstre' || f === 'hoyre')
    return (f === 'venstre') === !u.side ? e.y < my + 30 : e.y > my - 30;
  if (f === 'midt') return Math.abs(e.y - my) < 130;
  return true;
}
/* Bakkemål: formasjonen velger mål på sin side først. Uten formasjon som før. */
function pickG(b, u, list, pred) {
  const f = formOf(b, u.side);
  if (f && f !== 'spre') {
    const t = nearest(list, u, (e) => pred(e) && inForm(b, u, e));
    if (t) return t;
  }
  return nearest(list, u, pred);
}
/* Flyr mot et bakkemål langs formasjonens linje til den er nær nok. */
function toward(b, u, t, dt, mult) {
  // Angrip base: full fart mot bakkemål, vanskeligere å treffe for jegerne.
  if (planOf(b, u.side) === 'attack' && t.kind !== 'drone') {
    u.rush = true;
    mult = (mult || 1) * PB.fart;
  }
  if (formOf(b, u.side) && t.kind !== 'drone' && Math.abs(t.x - u.x) > 230)
    return move(b, u, t.x, laneY(b, u), dt, mult);
  move(b, u, t.x, t.y, dt, mult);
}
function sees(b, u, e) {
  return e.kind !== 'drone' || e.mk > b.t || d2(u, e) <= u.st.rng * u.st.rng;
}
function act(b, u, dt, L) {
  const R = b.R,
    side = u.side,
    foe = 1 - side,
    dir = side ? -1 : 1,
    eb = b.base[foe],
    ob = b.base[side];
  u.bat -= dt * (u.idle ? 0.3 : 1);
  u.idle = false;
  if (u.rush) u.rush = false;
  if (u.bat <= 0) {
    u.alive = false;
    b.st[side].designs[u.di].bat++;
    b.st[side].designs[u.di].lost++;
    b.fx.push({
      k: 'down',
      x: u.x,
      y: u.y,
      vx: u.vx * 0.4,
      vy: u.vy * 0.4,
      m: u.m,
      sz: u.st.sz,
      a: 0,
      s: side,
      bat: 1,
    });
    b.ev.push({
      t: b.t,
      k: 'bat',
      s: side,
      v: nm(b, u),
    });
    return;
  }
  if (u.cd > 0) u.cd -= dt;
  u.ph += dt * 0.15;
  if (u.jam) {
    b.st[side].designs[u.di].jam += dt;
    if (u.dr === undefined || R() < dt * 1.2) u.dr = Math.atan2(u.vy, u.vx) + (R() - 0.5) * 2.6;
    move(b, u, u.x + Math.cos(u.dr) * 120, u.y + Math.sin(u.dr) * 120, dt, 0.45);
    if (u.wp === 'kami') {
      for (const g of L.gr[foe]) {
        if (g.alive && d2(u, g) < (g.r + 6) ** 2) {
          if (R() < Math.min(0.95, u.st.acc + 0.3) * 0.35)
            hurt(b, u, g, 55 * whOf(u) * (u.st.gm || 1) * (b.up[side].kami || 1));
          boom(b, u, 1);
          return;
        }
      }
    }
    return;
  }
  const vis = (e) => sees(b, u, e);
  const foeD = L.dr[foe],
    foeG = L.defs[foe];
  const CM = b.cmd[side],
    rg = CM.reg > b.t,
    pl = planOf(b, side),
    lane = formOf(b, side) ? laneY(b, u) : 0;
  let ord = CM.chg > b.t ? (u.wp === 'intc' ? 'hunt' : 'attack') : u.order;
  if (pl === 'guard' && ord === 'guard' && b.t >= VAKT_T) ord = u.wp === 'intc' ? 'hunt' : 'attack';
  let fo = CM.fo && CM.fu > b.t ? b.byId[CM.fo] : null;
  // Luftdroner kan ikke angripe undervannsdroner.
  if (fo && (!fo.alive || fo.sub)) fo = null;
  const rx = ob.x + dir * 170,
    ry = lane || MY(b) + (((u.id * 0.618) % 1) - 0.5) * 220;
  if (u.wp === 'kami') {
    if (rg) {
      move(b, u, rx, ry, dt);
      return;
    }
    let t = null;
    if (fo && reach(b, u, fo)) t = fo;
    if (!t && ord === 'hunt') t = nearest(foeD, u, vis);
    if (!t && ord === 'guard' && pl) {
      // Vakt med kamikaze: venter på egen side og rammer droner som kommer.
      const gp = { x: ob.x + dir * 230, y: lane };
      t = nearest(foeD, u, (e) => vis(e) && d2(e, gp) < 300 * 300);
      if (!t) {
        u.idle = true;
        move(b, u, gp.x + Math.cos(u.ph * 3) * 25, gp.y + Math.sin(u.ph * 3) * 40, dt, 0.5);
        return;
      }
    }
    if (!t) t = pickG(b, u, foeG, (e) => vis(e) && reach(b, u, e));
    if (!t && reach(b, u, eb)) t = eb;
    if (!t && u.link === 'fiber') t = nearest(foeD, u, vis);
    if (!t) {
      move(b, u, eb.x, lane || MY(b) + ((u.ph % 1) - 0.5) * 200, dt);
      return;
    }
    toward(b, u, t, dt);
    if (d2(u, t) < (t.r + 6) ** 2) {
      if (t.kind === 'drone') {
        if (u.cd <= 0) {
          if (R() < (u.st.acc + 0.05 + (u.st.ha || 0) + pb(b, u, t)) * (1 - evOf(b, t))) {
            hurt(b, u, t, 55 * whDr(u) * (b.up[side].kami || 1));
            boom(b, u);
          } else u.cd = 0.8;
        }
      } else {
        if (R() < Math.min(0.95, u.st.acc + 0.3))
          hurt(b, u, t, 55 * whOf(u) * (u.st.gm || 1) * (b.up[side].kami || 1));
        boom(b, u, 1);
      }
    }
    return;
  }
  if (u.wp === 'bomb') {
    if (u.ammo <= 0) {
      move(b, u, ob.x, ob.y, dt);
      if (d2(u, ob) < 30 * 30) {
        u.alive = false;
        b.st[side].designs[u.di].ret++;
      }
      return;
    }
    if (rg) {
      move(b, u, rx, ry, dt);
      return;
    }
    let t = fo && fo.kind !== 'drone' && reach(b, u, fo) ? fo : null;
    if (!t) t = pickG(b, u, foeG, (e) => reach(b, u, e));
    if (!t && reach(b, u, eb)) t = eb;
    if (!t) {
      move(
        b,
        u,
        ob.x + dir * b.W * MOD.link.fiber.leash * 0.92,
        lane || MY(b) + (((u.id * 0.618) % 1) - 0.5) * 260,
        dt,
      );
      return;
    }
    toward(b, u, t, dt);
    if (u.cd <= 0 && d2(u, t) < (t.r + 8) ** 2) {
      u.cd = 1;
      u.ammo--;
      const hit = R() < Math.min(0.95, u.st.acc + 0.3),
        sp = hit ? 6 : 44;
      b.fx.push({
        k: 'bomb',
        x: u.x,
        y: u.y,
        x2: t.x + (R() - 0.5) * sp,
        y2: t.y + (R() - 0.5) * sp,
        a: 0,
        s: side,
        hit,
      });
      if (hit) hurt(b, u, t, t.kind === 'base' ? 35 : 70);
    }
    return;
  }
  if (u.wp === 'mg') {
    let t = null;
    const gp = {
      x: ob.x + dir * 240,
      y: lane || MY(b),
    };
    if (rg) {
    } else if (fo && reach(b, u, fo)) t = fo;
    else if (ord === 'hunt') {
      t = nearest(foeD, u, vis);
      if (!t) t = pickG(b, u, foeG, (e) => vis(e) && reach(b, u, e));
      if (!t && reach(b, u, eb)) t = eb;
    } else if (ord === 'attack') {
      t = pickG(b, u, foeG, (e) => vis(e) && reach(b, u, e));
      if (!t && reach(b, u, eb)) t = eb;
    } else {
      t = nearest(foeD, u, (e) => vis(e) && d2(e, gp) < 300 * 300);
    }
    if (rg) move(b, u, rx, ry, dt);
    else if (t && lane && t.kind !== 'drone' && Math.abs(t.x - u.x) > 230) toward(b, u, t, dt);
    else if (t) stand(b, u, t, t.kind === 'drone' ? 48 : 58, dt);
    else if (ord === 'guard') {
      u.idle = true;
      move(b, u, gp.x + Math.cos(u.ph * 3) * 30, gp.y + Math.sin(u.ph * 3) * 60, dt, 0.6);
    } else move(b, u, eb.x, lane || MY(b), dt);
    const mr = (u.st.mgr || 70) ** 2;
    let s = t && d2(u, t) <= mr ? t : null;
    if (!(fo && s === fo) && (!s || s.kind !== 'drone')) {
      const n = nearest(foeD, u, (e) => d2(u, e) <= mr && vis(e));
      if (n && (!s || ord !== 'attack')) s = n;
    }
    if (s && u.cd <= 0) {
      u.cd = 0.35;
      const hit =
        s.kind === 'drone' ? R() < (u.st.acc + pb(b, u, s)) * (1 - evOf(b, s)) : R() < 0.9;
      b.fx.push({
        k: 'tr',
        x: u.x,
        y: u.y,
        x2: s.x + (hit ? 0 : (R() - 0.5) * 16),
        y2: s.y + (hit ? 0 : (R() - 0.5) * 16),
        a: 0,
        s: side,
      });
      if (hit) hurt(b, u, s, u.st.gun);
    }
    return;
  }
  if (u.wp === 'intc') {
    if (u.ammo <= 0) {
      move(b, u, ob.x, ob.y, dt);
      if (d2(u, ob) < 30 * 30) {
        u.alive = false;
        b.st[side].designs[u.di].ret++;
      }
      return;
    }
    const gp = {
      x: ob.x + dir * 220,
      y: lane || MY(b),
    };
    let t = rg
      ? nearest(foeD, u, (e) => vis(e) && d2(u, e) <= 140 * 140)
      : fo && fo.kind === 'drone'
        ? fo
        : ord === 'guard'
          ? nearest(foeD, u, (e) => vis(e) && d2(e, gp) < 340 * 340)
          : nearest(foeD, u, vis);
    if (rg) move(b, u, rx, ry, dt);
    if (t) {
      if (!rg) stand(b, u, t, 100, dt);
      if (u.cd <= 0 && d2(u, t) <= 140 * 140) {
        u.cd = 2.2;
        u.ammo--;
        const hit = R() < Math.min(0.95, u.st.acc + 0.15 + pb(b, u, t)) * (1 - evOf(b, t) * 0.5);
        b.fx.push({
          k: 'ms',
          x: u.x,
          y: u.y,
          x2: t.x,
          y2: t.y,
          a: 0,
          s: side,
          hit,
        });
        if (hit) hurt(b, u, t, 34);
      }
    } else if (rg) {
    } else if (ord === 'guard') {
      u.idle = true;
      move(b, u, gp.x + Math.cos(u.ph * 2) * 40, gp.y + Math.sin(u.ph * 2) * 90, dt, 0.5);
    } else move(b, u, b.W / 2 + dir * 60, lane || MY(b) + Math.sin(u.ph * 2) * 120, dt, 0.7);
    return;
  }
  // Lokkedue: flyr foran angrepet og sirkler like utenfor fiendens luftvern, så
  // det skyter på den i stedet for på de ekte dronene.
  if (u.wp === 'decoy') {
    if (rg) {
      move(b, u, rx, ry, dt);
      return;
    }
    const g = nearest(foeG, u) || eb,
      sv = Math.sin(u.ph * 4 + u.id);
    // Holder seg like foran de ekte angrepsdronene, så den når luftvernet samtidig med dem.
    const M = L.dr[side].filter((e) => e.wp === 'kami' || e.wp === 'mg' || e.wp === 'bomb');
    if (M.length) {
      let mx = 0;
      for (const e of M) mx += e.x;
      mx /= M.length;
      if (Math.abs(g.x - mx) > 200) {
        move(b, u, mx + dir * 60, g.y + sv * 70, dt);
        return;
      }
    }
    move(b, u, g.x - dir * 95, g.y + sv * 70, dt);
    return;
  }
  const mates = L.dr[side].filter(
    (e) => e.wp !== 'jam' && e.wp !== 'scout' && e.wp !== 'relay' && e.wp !== 'decoy' && e.ammo > 0,
  );
  let cx = ob.x + dir * 150,
    cy = MY(b);
  if (mates.length) {
    cx = 0;
    cy = 0;
    mates.forEach((e) => {
      cx += e.x;
      cy += e.y;
    });
    cx /= mates.length;
    cy /= mates.length;
  }
  const th = nearest(
    foeD,
    u,
    (e) =>
      vis(e) &&
      d2(u, e) < (u.wp === 'scout' ? 95 : 60) ** 2 &&
      (e.wp === 'mg' || e.wp === 'intc' || e.wp === 'kami'),
  );
  if (th) {
    const dx = u.x - th.x,
      dy = u.y - th.y,
      d = Math.hypot(dx, dy) || 1;
    move(b, u, u.x + (dx / d) * 60 - dir * 20, u.y + (dy / d) * 60, dt);
    return;
  }
  if (u.wp === 'jam' || u.wp === 'relay') move(b, u, cx - dir * 40, cy + Math.sin(u.ph) * 20, dt);
  else move(b, u, mates.length ? cx + dir * 70 : b.W / 2, cy + Math.sin(u.ph * 2) * 50, dt);
}
/* Undervannsdroner. De går bare i havet, ser bare andre undervannsdroner og
   ubåtvern, og treffer fiendens base gjennom havnen. Luftdroner og luftvern
   ser dem ikke (de ligger i L.sub, ikke i L.dr). */
function subAct(b, u, dt, L) {
  const R = b.R,
    side = u.side,
    foe = 1 - side,
    dir = side ? -1 : 1,
    eb = b.base[foe],
    ep = b.port[foe],
    op = b.port[side];
  u.bat -= dt * (u.idle ? 0.3 : 1);
  u.idle = false;
  if (u.bat <= 0) {
    u.alive = false;
    b.st[side].designs[u.di].bat++;
    b.st[side].designs[u.di].lost++;
    b.ev.push({ t: b.t, k: 'bat', s: side, v: nm(b, u) });
    if (b.dd) spor(b, u, 'bat');
    return;
  }
  if (u.cd > 0) u.cd -= dt;
  u.ph += dt * 0.15;
  const vis = (e) => sees(b, u, e),
    foeS = L.sub[foe],
    // Torpedoer går også etter patruljebåter. Kamikaze-ubåter tar dem bare på ordre.
    foeA = L.defs[foe].filter((g) => g.type === 'asw' || (g.type === 'boat' && u.wp === 'torp')),
    CM = b.cmd[side],
    rg = CM.reg > b.t,
    ord = CM.chg > b.t ? 'attack' : u.order,
    home = { x: op.x + dir * 150, y: op.y + (((u.id * 0.618) % 1) - 0.5) * 80 };
  let fo = CM.fo && CM.fu > b.t ? b.byId[CM.fo] : null;
  if (
    fo &&
    (!fo.alive || !(fo.sub || fo.type === 'asw' || fo.type === 'boat' || fo.kind === 'base'))
  )
    fo = null;
  // Basen treffes gjennom havnen: målet er havnen, skaden går til basen.
  const portT = eb.alive ? { x: ep.x, y: ep.y, r: 18, port: 1 } : null;
  const pick = () => {
    if (fo) return fo.kind === 'base' ? portT : fo;
    let t = null;
    if (ord === 'hunt' || ord === 'guard') t = nearest(foeS, u, vis);
    if (!t && ord !== 'guard') t = nearest(foeA, u, vis) || portT;
    if (!t && ord === 'attack') t = nearest(foeS, u, vis);
    return t;
  };
  const strike = (t, amt) => hurt(b, u, t.port ? eb : t, amt);
  if (u.wp === 'torp' && u.ammo <= 0) {
    move(b, u, op.x, op.y, dt);
    if (d2(u, op) < 30 * 30) {
      u.alive = false;
      b.st[side].designs[u.di].ret++;
    }
    return;
  }
  if (rg) {
    move(b, u, home.x, home.y, dt);
    return;
  }
  const t = pick();
  if (!t) {
    if (ord === 'guard') {
      u.idle = true;
      move(b, u, home.x + Math.cos(u.ph * 3) * 40, home.y + Math.sin(u.ph * 3) * 30, dt, 0.6);
    } else move(b, u, ep.x, ep.y, dt);
    return;
  }
  if (u.wp === 'kami') {
    move(b, u, t.x, t.y, dt);
    if (d2(u, t) < (t.r + 6) ** 2) {
      if (t.kind === 'drone') {
        if (u.cd <= 0) {
          if (R() < (u.st.acc + 0.05) * (1 - evOf(b, t))) {
            strike(t, 55);
            boom(b, u);
          } else u.cd = 0.8;
        }
      } else {
        if (R() < Math.min(0.95, u.st.acc + 0.3)) strike(t, t.port ? 45 : 55);
        boom(b, u, 1);
      }
    }
    return;
  }
  // Torpedo: holder avstand og skyter på langt hold.
  stand(b, u, t, 105, dt);
  if (u.cd <= 0 && d2(u, t) <= 130 * 130) {
    u.cd = 2.4;
    u.ammo--;
    const hit =
      t.kind === 'drone'
        ? R() < Math.min(0.95, u.st.acc + 0.1) * (1 - evOf(b, t))
        : R() < Math.min(0.95, u.st.acc + 0.25);
    b.fx.push({
      k: 'torp',
      x: u.x,
      y: u.y,
      x2: t.x + (hit ? 0 : (R() - 0.5) * 40),
      y2: t.y + (hit ? 0 : (R() - 0.5) * 40),
      a: 0,
      s: side,
      hit,
    });
    if (hit) strike(t, t.port ? 40 : 60);
  }
}
function boom(b, u, g) {
  u.alive = false;
  b.st[u.side].designs[u.di].used++;
  b.fx.push({
    k: 'boom',
    x: u.x,
    y: u.y,
    r: g ? 20 : 16,
    a: 0,
    s: u.side,
    g: g ? 1 : 0,
  });
}
/* Sjømina sprenger når en fiendtlig undervannsdrone kommer nær, og skader
   alle undervannsdroner i sprengradiusen. Den brukes opp, men regnes ikke som tapt. */
function mineAct(b, u, L) {
  const k = SEADEF.mine,
    foeS = L.sub[1 - u.side];
  if (!foeS.some((e) => e.alive && d2(u, e) < k.rng * k.rng)) return;
  u.alive = false;
  b.fx.push({ k: 'boom', x: u.x, y: u.y, r: 26, a: 0, s: u.side, g: 1 });
  b.fx.push({ k: 'dc', x: u.x, y: u.y, a: 0, s: u.side });
  for (const e of foeS) {
    if (!e.alive) continue;
    const d = Math.sqrt(d2(u, e));
    if (d < k.blast) hurt(b, u, e, k.dmg * (1 - (0.5 * d) / k.blast));
  }
}
/* Patruljebåten: går fram og tilbake, skyter på luftdroner og slipper
   dypvannsbomber på undervannsdroner. */
function boatAct(b, u, dt, L) {
  const R = b.R,
    k = SEADEF.boat,
    foe = 1 - u.side;
  u.x += u.vd * k.spd * dt;
  if (u.x < u.px[0]) u.vd = 1;
  if (u.x > u.px[1]) u.vd = -1;
  if (u.cd > 0) u.cd -= dt;
  if (u.acd > 0) u.acd -= dt;
  if (u.acd <= 0) {
    const s = nearest(L.sub[foe], u, (e) => d2(u, e) < k.asw * k.asw);
    if (s) {
      u.acd = k.acd;
      const hit = R() < 0.55 * (1 - evOf(b, s));
      b.fx.push({
        k: 'dc',
        x: s.x + (hit ? 0 : (R() - 0.5) * 30),
        y: s.y + (hit ? 0 : (R() - 0.5) * 30),
        a: 0,
        s: u.side,
      });
      if (hit) hurt(b, u, s, k.adm);
    }
  }
  if (u.cd > 0) return;
  const t = nearest(L.dr[foe], u, (e) => d2(u, e) < k.rng * k.rng);
  if (!t) return;
  u.cd = k.cd;
  u.ax = t.x;
  u.ay = t.y;
  const hit = R() < k.acc * (1 - evOf(b, t));
  b.fx.push({
    k: 'tr',
    x: u.x,
    y: u.y,
    x2: t.x + (hit ? 0 : (R() - 0.5) * 14),
    y2: t.y + (hit ? 0 : (R() - 0.5) * 14),
    a: 0,
    s: u.side,
  });
  if (hit) hurt(b, u, t, k.dmg);
}
function defAct(b, u, dt, L) {
  const R = b.R,
    foe = 1 - u.side,
    D = L.dr[foe];
  if (u.type === 'boat') return boatAct(b, u, dt, L);
  if (u.cd > 0) u.cd -= dt;
  if (u.cd > 0) return;
  if (u.kind === 'base') {
    const t = nearest(D, u, (e) => d2(u, e) < 100 * 100);
    if (t) {
      u.cd = 0.7;
      u.ax = t.x;
      u.ay = t.y;
      const hit = R() < 0.5 * (1 - evOf(b, t));
      b.fx.push({
        k: 'tr',
        x: u.x,
        y: u.y,
        x2: t.x,
        y2: t.y,
        a: 0,
        s: u.side,
      });
      if (hit) hurt(b, u, t, 4);
    }
    return;
  }
  if (u.type === 'asw') {
    // Ubåtvernet treffer bare undervannsdroner.
    const k = SEADEF.asw,
      t = nearest(L.sub[foe], u, (e) => d2(u, e) < k.rng * k.rng);
    if (t) {
      u.cd = k.cd;
      u.ax = t.x;
      u.ay = t.y;
      const hit = R() < k.acc * (1 - evOf(b, t));
      b.fx.push({
        k: 'dc',
        x: t.x + (hit ? 0 : (R() - 0.5) * 30),
        y: t.y + (hit ? 0 : (R() - 0.5) * 30),
        a: 0,
        s: u.side,
      });
      if (hit) hurt(b, u, t, k.dmg);
    }
    return;
  }
  const k = DEF[u.type];
  if (u.type === 'point') {
    const t = nearest(D, u, (e) => d2(u, e) < k.rng * k.rng);
    if (t) {
      u.cd = k.cd;
      u.ax = t.x;
      u.ay = t.y;
      const hit = R() < k.acc * (1 - evOf(b, t));
      b.fx.push({
        k: 'tr',
        x: u.x,
        y: u.y,
        x2: t.x + (hit ? 0 : (R() - 0.5) * 14),
        y2: t.y + (hit ? 0 : (R() - 0.5) * 14),
        a: 0,
        s: u.side,
      });
      if (hit) hurt(b, u, t, k.dmg);
    }
  }
  if (u.type === 'area') {
    let best = null,
      bn = 0;
    for (const e of D) {
      if (!e.alive) continue;
      const dd = d2(u, e);
      if (dd < k.min * k.min || dd > k.rng * k.rng) continue;
      let n = 0;
      for (const o of D) if (o.alive && d2(e, o) < k.splash * k.splash) n++;
      if (n > bn) {
        bn = n;
        best = e;
      }
    }
    if (best) {
      u.cd = k.cd;
      u.ax = best.x;
      u.ay = best.y;
      let ix = best.x,
        iy = best.y;
      if (R() > k.acc) {
        const a = R() * 6.28;
        ix += Math.cos(a) * 36;
        iy += Math.sin(a) * 36;
      }
      b.fx.push({
        k: 'ms',
        x: u.x,
        y: u.y,
        x2: ix,
        y2: iy,
        a: 0,
        s: u.side,
        hit: true,
        big: 1,
      });
      b.fx.push({
        k: 'blast',
        x: ix,
        y: iy,
        r: k.splash,
        a: 0,
        s: u.side,
      });
      for (const e of D) {
        if (!e.alive) continue;
        const d = Math.sqrt((e.x - ix) ** 2 + (e.y - iy) ** 2);
        if (d < k.splash) hurt(b, u, e, k.dmg * (1 - (0.5 * d) / k.splash));
      }
    }
  }
}
function release(b, s) {
  if (!b.rq[s].length) return false;
  b.q[s].push(...b.rq[s]);
  b.rq[s] = [];
  b.ev.push({
    t: b.t,
    k: 'res',
    s,
  });
  return true;
}
function aiThink(b) {
  const ai = b.ai;
  if (b.t < b.ait) return;
  b.ait = b.t + 0.5;
  const s = 1,
    o = 0,
    eb = b.base[s];
  let mine = 0,
    theirs = 0,
    near = 0,
    top = null,
    tv = -1;
  for (const u of b.u) {
    if (!u.alive) continue;
    if (u.kind === 'drone') {
      if (u.side === s) mine += u.st.cost;
      else {
        theirs += u.st.cost;
        if (u.sub) continue;
        if (Math.abs(u.x - eb.x) < 330) near++;
        if (u.st.cost > tv) {
          tv = u.st.cost;
          top = u;
        }
      }
    } else if (u.kind === 'def' && u.side === o && ai.kind === 'sly') {
      const c = ALLDEF[u.type].c;
      if (c > tv) {
        tv = c;
        top = u;
      }
    }
  }
  for (const di of b.q[s].concat(b.rq[s])) mine += b.st[s].designs[di].cost;
  for (const di of b.q[o].concat(b.rq[o])) theirs += b.st[o].designs[di].cost;
  const ratio = mine / Math.max(1, theirs);
  if (b.rq[s].length && near >= 3) release(b, s);
  // Fienden med EK-master sender EK-puls når minst fire radiodroner står samlet.
  if (pulsMaks(b, s) > pulsBrukt(b, s) && b.t >= pulsKlar(b, s) && b.t >= 8) {
    const R = b.u.filter(
      (u) => u.alive && u.kind === 'drone' && !u.sub && u.side === o && u.link === 'radio',
    );
    if (R.some((u) => R.filter((e) => d2(u, e) < PULS.r * PULS.r).length >= 4))
      command(b, s, 'pulse');
  }
  if (ai.left <= 0 || b.t < ai.next) return;
  const C = b.cmd[s],
    go = (k, id) => {
      if (command(b, s, k, id)) {
        ai.left--;
        ai.next = b.t + 6;
      }
    };
  if (ai.kind === 'aggr') {
    if (!ai.did && b.t >= 4) {
      ai.did = 1;
      go('charge');
    } else if (ai.did && ratio > 1.3 && !(C.chg > b.t)) go('charge');
  } else if (ai.kind === 'def') {
    if (b.t > 8 && (near >= 4 || ratio < 0.7) && !(C.reg > b.t)) go('regroup');
  } else if (ai.kind === 'sly') {
    if (b.t >= 8 && ratio >= 1 && top && !(C.fo && C.fu > b.t)) go('focus', top.id);
    else if (b.t > 10 && ratio < 0.6 && !(C.reg > b.t)) go('regroup');
  } else if (ai.kind === 'mirror') {
    if (b.t >= 6 && top && !(C.fo && C.fu > b.t)) go('focus', top.id);
    else if (ratio > 1.4 && !(C.chg > b.t)) go('charge');
  }
}
export function command(b, side, k, id) {
  const c = b.cmd[side];
  if (k === 'focus') {
    const t = b.byId[id];
    if (!t || !t.alive || t.side === side) return false;
    c.fo = id;
    c.fu = b.t + 12;
  } else if (k === 'regroup') {
    c.reg = b.t + 7;
    c.chg = 0;
  } else if (k === 'charge') {
    c.chg = b.t + 12;
    c.reg = 0;
  } else if (k === 'reserve') {
    if (!release(b, side)) return false;
  } else if (k === 'pulse') {
    // EK-puls: jammer fiendens radiodroner der de står tettest, i noen sekunder.
    if (pulsBrukt(b, side) >= pulsMaks(b, side) || b.t < pulsKlar(b, side)) return false;
    const R = b.u.filter(
      (u) => u.alive && u.kind === 'drone' && !u.sub && u.side !== side && u.link === 'radio',
    );
    if (!R.length) return false;
    let best = R[0],
      bn = -1;
    for (const u of R) {
      const n = R.filter((e) => d2(u, e) < PULS.r * PULS.r).length;
      if (n > bn) {
        bn = n;
        best = u;
      }
    }
    c.pn = (c.pn || 0) + 1;
    c.pc = b.t + PULS.vent;
    if (!b.pz) b.pz = [];
    b.pz.push({ s: side, x: Math.round(best.x), y: Math.round(best.y), til: b.t + PULS.varer });
  } else if (k === 'form') {
    const f = FORMS[id - 1];
    if (!f || !planOf(b, side) || b.form[side] === f) return false;
    b.form[side] = f;
  } else return false;
  b.cl.push({
    n: b.n,
    side,
    k,
    id: id || 0,
  });
  b.ev.push({
    t: b.t,
    k: 'cmd',
    s: side,
    c: k,
    v: k === 'focus' ? nm(b, b.byId[id]) : k === 'form' ? formOf(b, side) : '',
  });
  return true;
}
export function step(b, dt) {
  if (b.over) return;
  while (b.sched.length && b.sched[0].n <= b.n) {
    const c = b.sched.shift();
    command(b, c.side, c.k, c.id);
  }
  b.n++;
  b.t += dt;
  for (let s = 0; s < 2; s++) if (b.rq[s].length && b.t >= b.autoRes) release(b, s);
  if (b.ai) aiThink(b);
  for (let s = 0; s < 2; s++) {
    b.lt[s] -= dt;
    while (b.lt[s] <= 0 && b.q[s].length) {
      launch(b, s);
      b.lt[s] += 1 / (7 * (b.up[s].lr || 1));
    }
    if (!b.q[s].length && b.lt[s] < 0) b.lt[s] = 0;
  }
  const L = {
    dr: [[], []],
    defs: [[], []],
    gr: [[], []],
    jam: [[], []],
    sub: [[], []],
    mine: [[], []],
  };
  for (const u of b.u) {
    if (!u.alive) continue;
    if (u.sub) L.sub[u.side].push(u);
    else if (u.mine) L.mine[u.side].push(u);
    else if (u.kind === 'drone') {
      L.dr[u.side].push(u);
      if (u.wp === 'jam')
        L.jam[u.side].push({
          x: u.x,
          y: u.y,
          r: 125 * (u.st.jr || 1),
        });
    } else {
      L.gr[u.side].push(u);
      if (u.kind === 'def') {
        L.defs[u.side].push(u);
        if (u.type === 'ew')
          L.jam[u.side].push({
            x: u.x,
            y: u.y,
            r: DEF.ew.jam,
          });
      }
    }
  }
  if (b.pz) for (const p of b.pz) if (p.til > b.t) L.jam[p.s].push({ x: p.x, y: p.y, r: PULS.r });
  for (let s = 0; s < 2; s++) {
    const jr = b.up[s].jam ? 0.75 : 1;
    // Relédroner som ikke selv er jammet (fra forrige steg), forsterker signalet
    // rundt seg, så egne radiodroner der ikke kan jammes.
    const rel = L.dr[s].filter((r) => r.wp === 'relay' && !r.jam);
    for (const u of L.dr[s]) {
      const rf =
        rel.length && u.wp !== 'relay' && rel.some((r) => d2(u, r) < RELE_R * RELE_R) ? 0 : 1;
      u.jam =
        u.link === 'radio' &&
        L.jam[1 - s].some(
          (j) => (u.x - j.x) ** 2 + (u.y - j.y) ** 2 < (j.r * jr * (u.st.ecm || 1) * rf) ** 2,
        );
    }
  }
  for (let s = 0; s < 2; s++)
    for (const u of L.dr[s]) {
      if (u.wp !== 'scout' || u.jam) continue;
      const r2 = u.st.rng * u.st.rng;
      for (const e of L.dr[1 - s]) if (d2(u, e) < r2) e.mk = b.t + 0.6;
      for (const e of L.defs[1 - s]) if (d2(u, e) < r2) e.mk = b.t + 0.6;
    }
  for (let s = 0; s < 2; s++) for (const u of L.dr[s]) if (u.alive) act(b, u, dt, L);
  for (let s = 0; s < 2; s++) for (const u of L.sub[s]) if (u.alive) subAct(b, u, dt, L);
  for (let s = 0; s < 2; s++) for (const u of L.gr[s]) if (u.alive) defAct(b, u, dt, L);
  for (let s = 0; s < 2; s++) for (const u of L.mine[s]) mineAct(b, u, L);
  b.u = b.u.filter((u) => u.alive || u.kind === 'base');
  for (const f of b.fx) f.a += dt;
  b.fx = b.fx.filter(
    (f) =>
      f.a <
      (f.k === 'tr'
        ? 0.12
        : f.k === 'ms'
          ? 0.35
          : f.k === 'torp'
            ? 0.9
            : f.k === 'down'
              ? 1.2
              : 0.7),
  );
  if (b.t >= b.nt) {
    b.nt += 1;
    trace(b);
  }
  const canHit = (s) =>
    b.q[s].length > 0 ||
    b.rq[s].length > 0 ||
    b.u.some(
      (u) =>
        u.alive &&
        u.side === s &&
        u.kind === 'drone' &&
        (u.wp === 'kami' || u.wp === 'mg' || ((u.wp === 'bomb' || u.wp === 'torp') && u.ammo > 0)),
    );
  // Droner igjen: i lufta, under vann, i kø på rullebanen eller i reserve.
  const hasDr = (s) =>
    b.q[s].length > 0 ||
    b.rq[s].length > 0 ||
    b.u.some((u) => u.alive && u.side === s && u.kind === 'drone');
  const tom = [0, 1].map((s) => b.had[s] && !hasDr(s));
  if (!b.base[0].alive || !b.base[1].alive) finish(b);
  // Går den ene siden tom for droner mens den andre har droner og base igjen,
  // har den andre vunnet. Går begge tom samtidig, avgjøres kampen som før.
  else if (tom[0] !== tom[1]) finish(b, tom[0] ? 1 : 0);
  else if (b.t >= MAXT || (!canHit(0) && !canHit(1))) finish(b);
}
function finish(b, tomFor) {
  b.over = true;
  trace(b);
  const f = b.base.map((x) => Math.max(0, x.hp) / x.maxhp);
  const val = [0, 1].map((s) => {
    const st = b.st[s];
    let v = 0;
    st.designs.forEach((d) => (v += d.cost * (d.lost + d.used)));
    for (const k in st.defs) v += ALLDEF[k].c * st.defs[k].lost;
    return v;
  });
  let w = null,
    how = '';
  if (tomFor != null) {
    w = tomFor;
    how = 'tom';
  } else if (f[0] <= 0 && f[1] > 0) {
    w = 1;
    how = 'base';
  } else if (f[1] <= 0 && f[0] > 0) {
    w = 0;
    how = 'base';
  } else if (Math.abs(f[0] - f[1]) >= 0.03) {
    w = f[0] > f[1] ? 0 : 1;
    how = 'skade';
  } else if (Math.max(val[0], val[1]) > 1.3 * Math.min(val[0], val[1]) + 40) {
    w = val[0] > val[1] ? 1 : 0;
    how = 'tap';
  }
  b.res = {
    winner: w,
    how,
    t: b.t,
    base: f,
    lostValue: val,
    timeout: b.t >= MAXT,
  };
}
export function run(blue, red, seed, opt) {
  const b = battle(blue, red, seed, opt);
  let n = 0;
  while (!b.over && n < 20000) {
    step(b, 0.05);
    n++;
  }
  return b;
}
