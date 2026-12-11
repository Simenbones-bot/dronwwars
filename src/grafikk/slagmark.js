/**
 * Tegner slagmarken: droner med skygge og rotorer, baser, bakkeforsvar, vær,
 * ordremarkører, og oppstillingen før kampen.
 */

import { fleet } from '../fabrikk/fabrikk.js';
import { DEF } from '../fabrikk/forsvar.js';
import { C, colors, RGB, rgba } from './farger.js';
import {
  baseM,
  ctx,
  curTSeed,
  dec,
  DPR,
  K,
  OX,
  OY,
  ROT,
  setTerr,
  terr,
  terrain,
  TS,
  tx,
} from './kart.js';
import { drawParts, puff, shake } from './partikler.js';
import { paintBase, paintDef } from './anlegg.js';
import { canvasPainter, extent, geo, paintDrone } from './drone.js';
import { RM } from '../grensesnitt/hjelpere.js';
import { hover } from '../grensesnitt/verktoytips.js';
import { B, mode, paused, vt } from '../kamp/kamp.js';
import { battle, H, W } from '../kamp/simulering.js';
import { curWx, enemy, FREE, known } from '../kampanje/kampanje.js';
import { S } from '../lagring/lagring.js';
import { stats } from '../verksted/deler.js';

export function droneShape(c, m, col, t, jam, ammo, wreck, lod) {
  paintDrone(canvasPainter(c, col, C, lod || 1), m, { t, jam, ammo, wreck });
  if (!wreck && (t * 1.1 + extent(m)) % 1 < 0.07) {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, geo(m).bh * 0.55, 0.45, 0, 6.29);
    c.fill();
  }
}
function droneScale(m) {
  const G = geo(m);
  return Math.max(1, 13 / (G.arm * 2 * K));
}
function altOf(u) {
  return u.parked ? 0 : B && u.born !== undefined ? Math.min(1, (B.t - u.born) / 0.7) : 1;
}
function drawDrone(u, col, t) {
  const al = altOf(u),
    g = droneScale(u.m) * (0.62 + 0.38 * al),
    a = Math.atan2(u.vy, u.vx) + Math.PI / 2,
    jx = u.jam ? Math.sin(t * 61 + u.ph * 9) * 1.2 : 0;
  ctx.save();
  ctx.translate(u.x + jx, u.y);
  ctx.rotate(a + (u.jam ? Math.sin(t * 23 + u.ph) * 0.4 : 0));
  ctx.scale(g, g);
  droneShape(
    ctx,
    u.m,
    col,
    t,
    u.jam && Math.floor(t * 10 + u.ph * 3) % 2 === 0,
    u.ammo,
    false,
    g * K * extent(u.m) > 22 ? 2 : 1,
  );
  ctx.restore();
  if (u.jam) {
    ctx.strokeStyle = rgba('ink', 0.55);
    ctx.lineWidth = 0.8 / K;
    ctx.beginPath();
    const y = u.y - (9 * g) / 1.3;
    for (let i = 0; i < 5; i++) {
      const x = u.x - 5 + i * 2.5;
      i ? ctx.lineTo(x, y + (i % 2 ? -1.6 : 1.6)) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  if (u.hp < u.maxhp * 0.5 && mode === 'run' && !paused && Math.random() < 0.25)
    puff(u.x, u.y, 1.8, 0.7, true);
}
function drawShadow(u) {
  const G = geo(u.m),
    al = altOf(u),
    g = droneScale(u.m) * (0.62 + 0.38 * al);
  ctx.fillStyle = C.shadow;
  ctx.beginPath();
  ctx.ellipse(u.x + 1 + 4 * al, u.y + 1 + 7 * al, G.arm * 1.25 * g, G.arm * 1.05 * g, 0, 0, 6.29);
  ctx.fill();
}
function lights(list, t) {
  for (const u of list) {
    if (u.kind !== 'drone' && !u.parked) {
      ctx.fillStyle = 'rgba(255,214,120,.85)';
      ctx.beginPath();
      ctx.arc(u.x + 6, u.y - 6, 1.6, 0, 6.29);
      ctx.arc(u.x - 6, u.y + 6, 1.6, 0, 6.29);
      ctx.fill();
      continue;
    }
    const k = u.side ? 'red' : 'blue';
    ctx.fillStyle = rgba(k, 0.22);
    ctx.beginPath();
    ctx.arc(u.x, u.y, 9, 0, 6.29);
    ctx.fill();
    if ((t * 1.1 + (u.ph || 0)) % 1 < 0.1) {
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath();
      ctx.arc(u.x, u.y, 2.8, 0, 6.29);
      ctx.fill();
    }
  }
}
function wxOver(wx, t) {
  const dk = RGB.bg[0] < 90;
  if (wx === 'natt') {
    ctx.fillStyle = dk ? 'rgba(0,3,16,.5)' : 'rgba(8,16,46,.56)';
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(0,0,10,0)');
    g.addColorStop(1, 'rgba(0,0,12,.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (wx === 'take') {
    ctx.fillStyle = dk ? 'rgba(150,156,150,.15)' : 'rgba(240,242,236,.32)';
    ctx.fillRect(0, 0, W, H);
    const c = dk ? '150,156,150' : '242,244,238';
    for (let i = 0; i < 7; i++) {
      const x = ((i * 173 + t * 7) % 1300) - 150,
        y = 60 + ((i * 97) % 440),
        r = 150 + (i % 3) * 45,
        g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${c},${dk ? 0.22 : 0.5})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  } else if (wx === 'storm') {
    ctx.fillStyle = dk ? 'rgba(0,5,16,.24)' : 'rgba(30,42,58,.17)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = dk ? 'rgba(190,200,215,.3)' : 'rgba(50,62,78,.3)';
    ctx.lineWidth = 0.9 / K;
    ctx.save();
    if (ROT) ctx.setTransform(K * DPR, 0, 0, K * DPR, OX * DPR, OY * DPR);
    const WW = ROT ? H : W,
      HH = ROT ? W : H;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = ((i * 73.3 + t * 240) % (WW + 120)) - 60,
        y = ((i * 131.7 + t * 560) % (HH + 100)) - 50;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 7, y + 16);
    }
    ctx.stroke();
    ctx.restore();
    if (!RM && (t * 0.23) % 1 < 0.012) {
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fillRect(0, 0, W, H);
    }
  }
}
function aimOf(u, dir) {
  return u.ax !== undefined ? Math.atan2(u.ay - u.y, u.ax - u.x) : dir > 0 ? 0 : Math.PI;
}
function drawGround(u, col, t, hp) {
  const dir = u.side ? -1 : 1;
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.lineWidth = 1.1 / K;
  if (u.kind === 'base') {
    paintBase(canvasPainter(ctx, col, C, 2), dir, t);
    if (hp && mode === 'run' && !paused) {
      const f = Math.max(0, u.hp / u.maxhp);
      if (f < 0.7 && Math.random() < 0.35)
        puff(u.x + (Math.random() - 0.5) * 24, u.y + (Math.random() - 0.5) * 24, 4, 1.6, true);
      if (f < 0.4) {
        ctx.fillStyle = rgba('warm', 0.6 + Math.random() * 0.3);
        ctx.beginPath();
        ctx.arc(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          3 + Math.random() * 3,
          0,
          6.29,
        );
        ctx.fill();
      }
    }
  } else paintDef(canvasPainter(ctx, col, C, 2), u.type, u.type === 'ew' ? 0 : aimOf(u, dir), t);
  ctx.restore();
  if (hp && u.hp < u.maxhp) {
    const y = u.y + (u.kind === 'base' ? 52 : 17),
      w = u.kind === 'base' ? 60 : 26;
    ctx.fillStyle = rgba('ink', 0.25);
    ctx.fillRect(u.x - w / 2, y, w, 3);
    ctx.fillStyle = col;
    ctx.fillRect(u.x - w / 2, y, w * Math.max(0, u.hp / u.maxhp), 3);
  }
}
function ring(x, y, r, col, dash, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1 / K;
  ctx.setLineDash(dash ? [5 / K, 5 / K] : []);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.29);
  ctx.stroke();
  ctx.restore();
}
function pulses(x, y, R, col, t) {
  for (let i = 0; i < 3; i++) {
    const q = (t * 0.7 + i / 3) % 1;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.35 * (1 - q);
    ctx.lineWidth = 1.4 / K;
    ctx.beginPath();
    ctx.arc(x, y, R * q, 0, 6.29);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function begin() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(terr, 0, 0);
  if (dec) ctx.drawImage(dec, 0, 0);
  const sx = shake ? (Math.random() - 0.5) * shake : 0,
    sy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.setTransform(...baseM(sx, sy));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
}
export function draw() {
  if (!terr || S.tab !== 'kamp') return;
  if (TS !== curTSeed()) {
    colors();
    setTerr(terrain());
  }
  begin();
  const side = [C.blue, C.red],
    t = vt;
  if (!B) {
    drawRest();
    ctx.restore();
    return;
  }
  for (const u of B.u) {
    if (!u.alive) continue;
    if (u.kind === 'def') {
      if (u.type === 'ew') {
        ring(u.x, u.y, DEF.ew.jam, side[u.side], true, 0.45);
        pulses(u.x, u.y, DEF.ew.jam, side[u.side], t);
      } else ring(u.x, u.y, DEF[u.type].rng, side[u.side], true, 0.16);
    }
    if (u.kind === 'drone' && u.wp === 'jam') {
      ring(u.x, u.y, 125, side[u.side], true, 0.35);
      pulses(u.x, u.y, 125, side[u.side], t + u.ph);
    }
  }
  for (const u of B.u) if (u.alive && u.kind !== 'drone') drawGround(u, side[u.side], t, true);
  const ds = B.u.filter((u) => u.alive && u.kind === 'drone');
  ctx.lineWidth = 0.7 / K;
  for (const u of ds)
    if (u.link === 'fiber') {
      const b = B.base[u.side],
        dir = u.side ? -1 : 1,
        x0 = b.x + dir * 34,
        mx = (x0 + u.x) / 2,
        my = (b.y + u.y) / 2 + 28;
      ctx.strokeStyle = rgba('mute', 0.5);
      ctx.beginPath();
      ctx.moveTo(x0, b.y);
      ctx.quadraticCurveTo(mx, my, u.x, u.y);
      ctx.stroke();
    }
  drawParts(false);
  if (B.wx === 'natt') wxOver('natt', t);
  for (const u of ds) drawShadow(u);
  for (const u of ds) {
    drawDrone(u, side[u.side], t);
    if (u.mk > B.t) {
      ctx.strokeStyle = side[1 - u.side];
      ctx.lineWidth = 1 / K;
      const r = 9;
      ctx.beginPath();
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].forEach(([a, b]) => {
        ctx.moveTo(u.x + a * r, u.y + b * r * 0.4);
        ctx.lineTo(u.x + a * r, u.y + b * r);
        ctx.lineTo(u.x + a * r * 0.4, u.y + b * r);
      });
      ctx.stroke();
    }
  }
  if (hover && hover.alive) {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.4 / K;
    ctx.setLineDash([3 / K, 2 / K]);
    ctx.beginPath();
    ctx.arc(hover.x, hover.y, Math.max(12, 14 / K), 0, 6.29);
    ctx.stroke();
    ctx.setLineDash([]);
    if (hover.st && hover.st.rng) {
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(hover.x, hover.y, hover.st.rng, 0, 6.29);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  if (B.wx === 'natt')
    lights(
      B.u.filter((u) => u.alive),
      t,
    );
  else if (B.wx !== 'klar') wxOver(B.wx, t);
  drawParts(true);
  const C0 = B.cmd[0];
  if (C0.fo && C0.fu > B.t) {
    const tg = B.byId[C0.fo];
    if (tg && tg.alive) {
      const r = (tg.kind === 'base' ? 36 : tg.kind === 'def' ? 21 : 14) + Math.sin(t * 6) * 2;
      ctx.save();
      ctx.translate(tg.x, tg.y);
      ctx.rotate(t * 1.2);
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 2.2 / K;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(r, -r * 0.35);
        ctx.lineTo(r, -r);
        ctx.lineTo(r * 0.35, -r);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (C0.reg > B.t) {
    const x = B.base[0].x + 170,
      y = H / 2;
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 1.4 / K;
    ctx.setLineDash([4 / K, 4 / K]);
    ctx.beginPath();
    ctx.arc(x, y, 110, 0, 6.29);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 2 / K;
    ctx.beginPath();
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
    ctx.fillStyle = C.blue;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 13, y - 10);
    ctx.lineTo(x, y - 6);
    ctx.fill();
  }
  ctx.restore();
}
function drawRest() {
  const F = fleet(),
    E = enemy().fleet,
    side = [C.blue, C.red];
  const pre = battle(
    F,
    {
      designs: [],
      defs: E.defs,
    },
    1,
  );
  for (const u of pre.u)
    if (u.kind === 'def') {
      if (u.type === 'ew') ring(u.x, u.y, DEF.ew.jam, side[u.side], true, 0.45);
      else ring(u.x, u.y, DEF[u.type].rng, side[u.side], true, 0.16);
    }
  const kn = known(),
    wx = curWx();
  if (!kn) {
    const g = ctx.createLinearGradient(560, 0, 740, 0);
    g.addColorStop(0, rgba('bg', 0));
    g.addColorStop(1, C.fog);
    ctx.fillStyle = g;
    ctx.fillRect(560, 0, 440, H);
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    ctx.textAlign = 'center';
    ctx.fillStyle = C.mute;
    for (let i = 0; i < 14; i++) {
      ctx.globalAlpha = 0.3 + r() * 0.4;
      ctx.font = `700 ${16 + r() * 16}px "Barlow Condensed","Arial Narrow",sans-serif`;
      tx(ctx, 'fillText', '?', 740 + r() * 170, 60 + r() * 440);
    }
    ctx.globalAlpha = 1;
  }
  const parked = [];
  if (kn) {
    let n = 0;
    const tot = E.designs.reduce((a, d) => a + d.count, 0),
      rows = Math.max(5, Math.min(9, Math.ceil(tot / 4)));
    E.designs.forEach((d) => {
      const st = stats(d.m);
      for (let i = 0; i < d.count; i++) {
        const col = Math.floor(n / rows),
          row = n % rows;
        parked.push({
          x: W - 118 - col * 30,
          y: 95 + row * (370 / (rows - 1)),
          vx: -1,
          vy: 0,
          st,
          m: d.m,
          wp: d.m.weapon,
          ammo: st.ammo || 4,
          hp: 1,
          maxhp: 1,
          ph: n + 50,
          parked: 1,
          side: 1,
          kind: 'drone',
        });
        n++;
      }
    });
  }
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(14, 13 / K)}px Barlow,sans-serif`;
  ctx.fillStyle = C.ink;
  if (!ROT)
    ctx.fillText(
      kn ? (S.op === FREE ? 'Fiendens styrke' : 'Fiendens styrke, kjent') : 'Ukjent fiendestyrke',
      830,
      H - 28,
    );
  for (const u of pre.u) if (u.kind !== 'drone') drawGround(u, side[u.side], 0, false);
  let n = 0;
  const tot = F.designs.reduce((a, d) => a + d.count, 0),
    rows = Math.max(5, Math.min(9, Math.ceil(tot / 4))),
    list = [];
  F.designs.forEach((d) => {
    const st = stats(d.m);
    for (let i = 0; i < d.count; i++) {
      const col = Math.floor(n / rows),
        row = n % rows;
      list.push({
        x: 118 + col * 30,
        y: 95 + row * (370 / (rows - 1)),
        vx: 1,
        vy: 0,
        st,
        m: d.m,
        wp: d.m.weapon,
        ammo: st.ammo || 4,
        hp: 1,
        maxhp: 1,
        ph: n,
        parked: 1,
        side: 0,
        kind: 'drone',
      });
      n++;
    }
  });
  if (wx === 'natt') wxOver('natt', 0);
  list.forEach(drawShadow);
  list.forEach((u) => drawDrone(u, C.blue, u.ph * 0.37));
  parked.forEach(drawShadow);
  parked.forEach((u) => drawDrone(u, C.red, u.ph * 0.37));
  if (wx === 'natt') lights(list.concat(parked), 0);
  else if (wx !== 'klar') wxOver(wx, 0);
  if (!tot) {
    ctx.fillStyle = C.mute;
    ctx.font = `600 ${Math.max(15, 14 / K)}px Barlow,sans-serif`;
    ctx.textAlign = ROT ? 'center' : 'left';
    tx(ctx, 'fillText', 'Ingen droner i ordre', ROT ? 190 : 110, ROT ? H / 2 : H / 2 + 4);
  }
}
