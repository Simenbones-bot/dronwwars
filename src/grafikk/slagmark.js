/**
 * Tegner slagmarken: droner med skygge og rotorer, baser, bakkeforsvar, vær,
 * ordremarkører, og oppstillingen før kampen.
 */

import { fleet } from '../fabrikk/fabrikk.js';
import { ALLDEF, DEF } from '../fabrikk/forsvar.js';
import { C, colors, RGB, rgba } from './farger.js';
import {
  baseM,
  ctx,
  curTSeed,
  dec,
  DPR,
  H,
  K,
  mapChanged,
  resize,
  SEA,
  W,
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
import { bodyDim, bodyPath, geo } from './tegninger.js';
import { RM } from '../grensesnitt/hjelpere.js';
import { hover } from '../grensesnitt/verktoytips.js';
import { B, mode, paused, vt } from '../kamp/kamp.js';
import { battle, PULS, RELE_R } from '../kamp/simulering.js';
import { curWx, enemy, FREE, known, op } from '../kampanje/kampanje.js';
import { S } from '../lagring/lagring.js';
import { isSub, stats } from '../verksted/deler.js';

export function droneShape(c, m, col, t, jam, ammo, wreck) {
  const G = geo(m),
    arm = G.arm,
    rr = G.rr,
    br = G.br,
    { hw, hl } = bodyDim(m, br);
  c.lineCap = 'round';
  c.strokeStyle = C.carbon;
  c.lineWidth = G.aw;
  c.beginPath();
  for (const a of G.arms) {
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * arm, Math.sin(a) * arm);
  }
  c.stroke();
  G.arms.forEach((a, i) => {
    const x = Math.cos(a) * arm,
      y = Math.sin(a) * arm;
    c.fillStyle = col;
    c.globalAlpha = wreck ? 0.1 : 0.2;
    c.beginPath();
    c.arc(x, y, rr, 0, 6.29);
    c.fill();
    c.globalAlpha = wreck ? 0.4 : 0.8;
    c.strokeStyle = col;
    c.lineWidth = 0.45;
    c.stroke();
    if (!wreck) {
      const ra = t * (i % 2 ? -47 : 47) + i * 1.7;
      c.globalAlpha = 0.65;
      c.strokeStyle = C.ink;
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(x + Math.cos(ra) * rr * 0.9, y + Math.sin(ra) * rr * 0.9);
      c.lineTo(x - Math.cos(ra) * rr * 0.9, y - Math.sin(ra) * rr * 0.9);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = C.metal;
    c.strokeStyle = C.ink;
    c.lineWidth = 0.2;
    c.beginPath();
    c.arc(x, y, Math.max(0.5, rr * 0.3), 0, 6.29);
    c.fill();
    c.stroke();
  });
  if (m.weapon === 'intc' && ammo > 0) {
    for (let k = 0; k < ammo; k++) {
      const sx = (k % 2 ? 1 : -1) * (hw + 1.1 + Math.floor(k / 2) * 1.2);
      c.fillStyle = C.ink;
      c.fillRect(sx - 0.45, -1.9, 0.9, 3.8);
      c.fillStyle = C.warm;
      c.fillRect(sx - 0.45, -2.5, 0.9, 0.7);
    }
  }
  if (m.weapon === 'bomb' && ammo > 0) {
    for (let k = 0; k < Math.min(4, ammo); k++) {
      const sx = (k % 2 ? 1 : -1) * (hw + 1.6 + Math.floor(k / 2) * 1.7);
      c.fillStyle = C.ink;
      c.beginPath();
      c.ellipse(sx, 0.2, 0.8, 1.75, 0, 0, 6.29);
      c.fill();
      c.fillStyle = C.warm;
      c.fillRect(sx - 0.8, -0.6, 1.6, 0.42);
    }
  }
  if (m.armor !== 'none') {
    c.fillStyle = C.ink;
    c.beginPath();
    bodyPath(c, m, br + (m.armor === 'heavy' ? 1.1 : 0.6));
    c.fill();
  }
  if (m.weapon === 'kami') {
    // Stridshode festet under skroget, med spissen frem
    c.fillStyle = C.olive;
    c.fillRect(-0.45, -hl - 0.8, 0.9, hl);
    c.fillStyle = C.warm;
    c.strokeStyle = C.ink;
    c.lineWidth = 0.25;
    c.beginPath();
    c.moveTo(-0.5, -hl - 0.7);
    c.quadraticCurveTo(-0.45, -hl - 2.6, 0, -hl - 2.9);
    c.quadraticCurveTo(0.45, -hl - 2.6, 0.5, -hl - 0.7);
    c.closePath();
    c.fill();
    c.stroke();
  }
  if (m.weapon === 'mg') {
    c.fillStyle = C.ink;
    c.fillRect(-0.22, -hl - 3.1, 0.44, 3.3);
    c.fillRect(-0.38, -hl - 3.3, 0.76, 0.5);
  }
  // Skroget: karbonplate med toppdeksel i lagfargen
  c.fillStyle = C.carbon;
  c.beginPath();
  bodyPath(c, m, br);
  c.fill();
  c.fillStyle = jam ? C.mute : col;
  c.beginPath();
  bodyPath(c, m, br * 0.82);
  c.fill();
  // Hovedbatteriet midt på
  c.fillStyle = C.lipo;
  c.fillRect(-hw * 0.42, -hl * 0.34, hw * 0.84, hl * 0.86);
  c.fillStyle = 'rgba(255,255,255,.3)';
  c.fillRect(-hw * 0.42, -hl * 0.34, hw * 0.84, hl * 0.16);
  if (m.weapon === 'jam') {
    c.strokeStyle = C.ink;
    c.lineWidth = 0.4;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(0, -hl + 0.5, 1 + i * 0.9, -2.4, -0.74);
      c.stroke();
    }
  }
  if (m.weapon === 'relay') {
    // Mast med kule på toppen og to signalbuer, tydelig nok til å se på kartet
    const ty = -hl - 3.2;
    c.strokeStyle = C.ink;
    c.lineWidth = 0.75;
    c.beginPath();
    c.moveTo(0, -hl);
    c.lineTo(0, ty);
    c.stroke();
    c.lineWidth = 0.45;
    c.beginPath();
    c.arc(0, ty, 1.7, -0.75, 0.75);
    c.stroke();
    c.beginPath();
    c.arc(0, ty, 1.7, Math.PI - 0.75, Math.PI + 0.75);
    c.stroke();
    c.fillStyle = col;
    c.beginPath();
    c.arc(0, ty, 0.85, 0, 6.29);
    c.fill();
    c.lineWidth = 0.3;
    c.stroke();
  }
  if (m.weapon === 'decoy') {
    c.fillStyle = C.sand || C.panel;
    c.beginPath();
    c.moveTo(-0.9, -hl);
    c.lineTo(0, -hl - 2);
    c.lineTo(0.9, -hl);
    c.fill();
  }
  if (m.weapon === 'scout') {
    c.fillStyle = C.panel;
    c.strokeStyle = C.ink;
    c.lineWidth = 0.45;
    c.beginPath();
    c.arc(0, -hl - 1.2, 1.2, 0, 6.29);
    c.fill();
    c.stroke();
  }
  c.fillStyle = C.ink;
  c.fillRect(-0.6, -hl * 0.72 - 0.5, 1.2, 1);
  if (m.sensor === 'th') {
    c.fillStyle = C.warm;
    c.beginPath();
    c.arc(0, -hl * 0.72, 0.5, 0, 6.29);
    c.fill();
  }
  if (m.sensor === 'radar') {
    c.strokeStyle = C.panel;
    c.lineWidth = 0.35;
    const ra = t * 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(ra) * br * 0.65, Math.sin(ra) * br * 0.65);
    c.stroke();
  }
  if (m.link === 'auto') {
    c.fillStyle = C.panel;
    c.fillRect(-0.7, hl * 0.55, 1.4, 1.1);
  }
  if (!wreck && (t * 1.1 + arm) % 1 < 0.07) {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, hl * 0.8, 0.6, 0, 6.29);
    c.fill();
  }
}
/* Undervannsdrone sett ovenfra: smalt skrog med tårn, sett gjennom vannet. */
export function subShape(c, m, col, t) {
  const big = m.frame === 'ubt',
    hl = big ? 15 : 11,
    hw = big ? 4.2 : 3.1;
  c.fillStyle = C.carbon;
  c.beginPath();
  c.ellipse(0, 0, hw, hl, 0, 0, 6.29);
  c.fill();
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(0, -hl * 0.15, hw * 0.55, hl * 0.55, 0, 0, 6.29);
  c.fill();
  c.fillStyle = C.carbon;
  c.fillRect(-hw * 0.45, -hl * 0.35, hw * 0.9, hl * 0.32);
  // Ror og propell bak
  c.strokeStyle = C.carbon;
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-hw * 1.3, hl * 0.82);
  c.lineTo(hw * 1.3, hl * 0.82);
  c.stroke();
  c.strokeStyle = rgba('panel', 0.8);
  c.lineWidth = 0.7;
  const a = t * 14;
  c.beginPath();
  c.moveTo(Math.cos(a) * 2, hl + Math.sin(a) * 0.6);
  c.lineTo(-Math.cos(a) * 2, hl - Math.sin(a) * 0.6);
  c.stroke();
  if (m.weapon === 'torp') {
    c.fillStyle = C.metal;
    c.fillRect(-hw - 1.2, -hl * 0.5, 1.2, hl * 0.6);
    c.fillRect(hw, -hl * 0.5, 1.2, hl * 0.6);
  }
}
function drawSub(u, col, t) {
  // Ubåten er minst 20 skjermpunkter lang, så den ikke blir mindre enn merket.
  const g = Math.max(1, 20 / (24 * K)),
    a = Math.atan2(u.vy, u.vx) + Math.PI / 2;
  // Kjølvann
  if (!u.parked) {
    ctx.strokeStyle = rgba('panel', 0.45);
    ctx.lineWidth = 1.2 / K;
    const bx = u.x - Math.cos(a - Math.PI / 2) * 14 * g,
      by = u.y - Math.sin(a - Math.PI / 2) * 14 * g;
    ctx.beginPath();
    ctx.moveTo(u.x, u.y);
    ctx.lineTo(bx - Math.cos(a) * 4, by - Math.sin(a) * 4);
    ctx.moveTo(u.x, u.y);
    ctx.lineTo(bx + Math.cos(a) * 4, by + Math.sin(a) * 4);
    ctx.stroke();
  }
  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.translate(u.x, u.y);
  ctx.rotate(a);
  ctx.scale(g, g);
  subShape(ctx, u.m, col, t + (u.ph || 0));
  ctx.restore();
  // Fiendens merke er mindre på ubåter og sitter ved siden av skroget.
  if (u.side === 1) {
    const r = 3.6 / K;
    ctx.save();
    ctx.translate(u.x + 6 * g + r, u.y - 6 * g);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = C.ink;
    ctx.strokeStyle = C.panel;
    ctx.lineWidth = 0.9 / K;
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.strokeRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }
}
/* Havnen på havkart: kai ut fra basen og et skip ved kaia. */
function drawPort(p, col) {
  const dir = p.side ? -1 : 1,
    L = 1 / K,
    by = p.y - 50 - 145;
  ctx.save();
  ctx.lineWidth = 1 * L;
  // Vei ned til kaia
  ctx.strokeStyle = C.roadedge;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p.x - dir * 40, by + 100);
  ctx.quadraticCurveTo(p.x - dir * 30, p.y - 60, p.x - dir * 10, p.y - 40);
  ctx.stroke();
  ctx.strokeStyle = C.road;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Kai
  box(p.x - dir * 18 - 9, p.y - 50, 18, 46, C.concrete, C.ink);
  box(p.x - 26, p.y - 8, 52, 12, C.concrete, C.ink);
  // Skip ved kaia
  ctx.translate(p.x + dir * 8, p.y + 20);
  ctx.fillStyle = C.shadow;
  ctx.beginPath();
  ctx.ellipse(2, 2, 26, 7, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = C.metal;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1 * L;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.quadraticCurveTo(-20, -7, 18, -6);
  ctx.lineTo(28, 0);
  ctx.lineTo(18, 6);
  ctx.quadraticCurveTo(-20, 7, -26, 0);
  ctx.fill();
  ctx.stroke();
  box(-10, -4, 12, 8, col, C.ink);
  box(6, -2.5, 6, 5, C.roof, C.ink);
  ctx.restore();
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
  droneShape(ctx, u.m, col, t, u.jam && Math.floor(t * 10 + u.ph * 3) % 2 === 0, u.ammo);
  ctx.restore();
  // Fiendens droner har et lite, mørkt rutermerke, så lagene kan skilles uten
  // å se forskjell på blått og rødt (fargeblinde, sterkt sollys).
  if (u.side === 1) {
    const r = 5 / K,
      G = geo(u.m),
      d = G.arm * g * 0.95;
    ctx.save();
    ctx.translate(u.x + d, u.y - d);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = C.ink;
    ctx.strokeStyle = C.panel;
    ctx.lineWidth = 0.9 / K;
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.strokeRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }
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
    if (u.mine) continue;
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
/* Basen sett ovenfra: grusplass med HESCO-voll og port mot veien,
   kommandobygg med flatt tak (taket malt i lagfargen), buet hangar,
   to oppskytningsplasser, containere og kjøretøy. Tegnes i basens egne
   koordinater, med fienden i retning dir. */
function box(x, y, w, h, fill, line) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (line) {
    ctx.strokeStyle = line;
    ctx.strokeRect(x, y, w, h);
  }
}
function drawBase(dir, col, t) {
  const L = 1 / K,
    ink = C.ink;
  // Grusplass
  ctx.fillStyle = rgba('concrete', 0.92);
  ctx.fillRect(-40, -48, 80, 96);
  ctx.fillStyle = rgba('ink', 0.05);
  for (let i = 0; i < 26; i++) {
    const x = ((i * 37) % 76) - 38,
      y = ((i * 53) % 90) - 45;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  // Kjørespor fra porten inn til hangaren
  ctx.strokeStyle = rgba('ink', 0.12);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(dir * 42, 0);
  ctx.quadraticCurveTo(dir * 4, 2, -dir * 6, 16);
  ctx.stroke();
  // HESCO-voll rundt hele basen, med åpning mot veien
  ctx.lineWidth = 0.5 * L;
  const cell = (x, y) => {
    ctx.fillStyle = C.sand;
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.strokeStyle = rgba('ink', 0.45);
    ctx.strokeRect(x - 2, y - 2, 4, 4);
  };
  for (let x = -38; x <= 38; x += 4.2) {
    cell(x, -46);
    cell(x, 46);
  }
  for (let y = -41.8; y <= 42; y += 4.2) {
    cell(-dir * 38, y);
    if (Math.abs(y) > 8) cell(dir * 38, y);
  }
  // Kommandobygget
  const hx = -dir * 12,
    hy = -14;
  box(hx - 13 + 2.5, hy - 12 + 2.5, 26, 24, C.shadow);
  ctx.lineWidth = 1.4 * L;
  box(hx - 13, hy - 12, 26, 24, C.roof, ink);
  ctx.fillStyle = col;
  ctx.fillRect(hx - 10, hy - 9, 20, 18);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.fillRect(hx - 10, hy - 9, 20, 5);
  ctx.lineWidth = 0.6 * L;
  box(hx + dir * 3 - 2.5, hy + 3, 5, 4, C.metal, ink);
  box(hx + dir * 3 - 2.5, hy - 6, 5, 4, C.metal, ink);
  // Radar på taket
  ctx.save();
  ctx.translate(hx - dir * 6, hy - 4);
  ctx.fillStyle = C.metal;
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, 6.29);
  ctx.fill();
  ctx.rotate(t * 1.6);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6 * L;
  ctx.beginPath();
  ctx.moveTo(-5.5, 0);
  ctx.lineTo(5.5, 0);
  ctx.stroke();
  ctx.restore();
  // Hangar med buet tak (ribber på tvers)
  const gx = -dir * 12,
    gy = 22;
  box(gx - 13 + 2.5, gy - 10 + 2.5, 26, 20, C.shadow);
  const gr = ctx.createLinearGradient(0, gy - 10, 0, gy + 10);
  gr.addColorStop(0, rgba('ink', 0.35));
  gr.addColorStop(0.45, C.roof);
  gr.addColorStop(1, rgba('ink', 0.4));
  ctx.fillStyle = C.roof;
  ctx.fillRect(gx - 13, gy - 10, 26, 20);
  ctx.fillStyle = gr;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(gx - 13, gy - 10, 26, 20);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba('ink', 0.35);
  ctx.lineWidth = 0.5 * L;
  ctx.beginPath();
  for (let x = gx - 10; x < gx + 13; x += 3.2) {
    ctx.moveTo(x, gy - 10);
    ctx.lineTo(x, gy + 10);
  }
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2 * L;
  ctx.strokeRect(gx - 13, gy - 10, 26, 20);
  // Hangarport mot plassen
  ctx.fillStyle = C.carbon;
  ctx.fillRect(gx + dir * 13 - (dir > 0 ? 0 : 1.6), gy - 7, 1.6, 14);
  // Oppskytningsplasser med H
  [-1, 1].forEach((k) => {
    const px = dir * 24,
      py = k * 26;
    ctx.fillStyle = rgba('roof', 0.9);
    ctx.beginPath();
    ctx.arc(px, py, 8.5, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = rgba('ink', 0.55);
    ctx.lineWidth = 0.8 * L;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 1.3 * L;
    ctx.beginPath();
    ctx.arc(px, py, 6.6, 0, 6.29);
    ctx.moveTo(px - 2.4, py - 3.2);
    ctx.lineTo(px - 2.4, py + 3.2);
    ctx.moveTo(px + 2.4, py - 3.2);
    ctx.lineTo(px + 2.4, py + 3.2);
    ctx.moveTo(px - 2.4, py);
    ctx.lineTo(px + 2.4, py);
    ctx.stroke();
  });
  // Containere og kjøretøy
  ctx.lineWidth = 0.6 * L;
  box(-dir * 33 - 2.5, 33, 5, 10, C.olive, ink);
  box(-dir * 26.5 - 2.5, 33, 5, 10, C.metal, ink);
  [-1, 1].forEach((k) => {
    const vx = dir * 8 + k * 4,
      vy = 38;
    box(vx - 2, vy - 4, 4, 8.5, C.olive, ink);
    box(vx - 2, vy - 4, 4, 2.6, C.carbon);
  });
}
/* Bakkeforsvar: sandsekkvoll rundt, og selve våpenet eller masta i midten. */
function drawDef(u, dir, col) {
  const L = 1 / K,
    ink = C.ink;
  if (u.type === 'mine') {
    // Sjømine rett under overflaten: mørk kule med horn
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2 * L;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
      ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
    }
    ctx.stroke();
    ctx.fillStyle = C.carbon;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  if (u.type === 'boat') {
    // Patruljebåt sett ovenfra: skrog med spiss baug i fartsretningen, kanon foran
    const v = u.vd || dir;
    ctx.fillStyle = rgba('panel', 0.35);
    ctx.beginPath();
    ctx.ellipse(-v * 16, 0, 12, 4, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = C.metal;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1 * L;
    ctx.beginPath();
    ctx.moveTo(-v * 15, -5);
    ctx.lineTo(v * 8, -5);
    ctx.lineTo(v * 16, 0);
    ctx.lineTo(v * 8, 5);
    ctx.lineTo(-v * 15, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    box(-v * 6 - 4, -3, 8, 6, col, ink);
    const a = aimOf(u, v);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6 * L;
    ctx.beginPath();
    ctx.moveTo(v * 7, 0);
    ctx.lineTo(v * 7 + Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.stroke();
    ctx.fillStyle = C.carbon;
    ctx.beginPath();
    ctx.arc(v * 7, 0, 2.2, 0, 6.29);
    ctx.fill();
    return;
  }
  if (u.type === 'asw') {
    // Sonarbøye med dypvannsbomber på en liten flåte
    ctx.fillStyle = rgba('panel', 0.35);
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, 6.29);
    ctx.fill();
    box(-10, -4, 20, 8, C.metal, ink);
    ctx.fillStyle = col;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1 * L;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, 6.29);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.warm;
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, 6.29);
    ctx.fill();
    return;
  }
  ctx.fillStyle = rgba('concrete', 0.9);
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = C.sand;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, 6.29);
  ctx.stroke();
  ctx.strokeStyle = rgba('ink', 0.45);
  ctx.lineWidth = 0.5 * L;
  ctx.setLineDash([2.2, 1.2]);
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, 6.29);
  ctx.arc(0, 0, 9.5, 0, 6.29);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1 * L;
  if (u.type === 'ew') {
    // Liten container med utstyr, og en bardunert mast med antenner
    ctx.strokeStyle = rgba('ink', 0.5);
    ctx.lineWidth = 0.5 * L;
    ctx.beginPath();
    [0, 2.09, 4.19].forEach((a) => {
      ctx.moveTo(2, -2);
      ctx.lineTo(2 + Math.cos(a) * 8.5, -2 + Math.sin(a) * 8.5);
    });
    ctx.stroke();
    ctx.lineWidth = 1 * L;
    box(-7, 1, 8, 5.5, col, ink);
    ctx.fillStyle = C.carbon;
    ctx.beginPath();
    ctx.arc(2, -2, 2.2, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1 * L;
    ctx.beginPath();
    ctx.moveTo(-2.5, -2);
    ctx.lineTo(6.5, -2);
    ctx.moveTo(2, -6.5);
    ctx.lineTo(2, 2.5);
    ctx.stroke();
  } else {
    ctx.rotate(aimOf(u, dir) + Math.PI / 2);
    if (u.type === 'point') {
      // Tvillingkanon på dreiekrans
      ctx.fillStyle = ink;
      ctx.fillRect(-2.4, -15, 1.6, 11);
      ctx.fillRect(0.8, -15, 1.6, 11);
      ctx.fillRect(-2.8, -15.5, 2.4, 1.6);
      ctx.fillRect(0.4, -15.5, 2.4, 1.6);
      ctx.fillStyle = col;
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, 6.29);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.carbon;
      ctx.fillRect(-3.5, -1.5, 7, 4);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.beginPath();
      ctx.arc(-1.8, -2.2, 2, 0, 6.29);
      ctx.fill();
    } else {
      // Rakettkjøretøy: førerhus foran og utskytningskasse med fire rør
      box(-5, -9, 10, 18, C.olive, ink);
      box(-4.4, -9, 8.8, 4, C.carbon);
      box(-4.6, -3.5, 9.2, 11, col, ink);
      ctx.fillStyle = ink;
      [
        [-2.2, -1],
        [2.2, -1],
        [-2.2, 4.4],
        [2.2, 4.4],
      ].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, 6.29);
        ctx.fill();
      });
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
    drawBase(dir, col, t);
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
  } else drawDef(u, dir, col);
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
  if (mapChanged()) return resize();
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
    if (!u.alive || u.mine) continue;
    if (u.kind === 'def') {
      if (u.type === 'ew') {
        ring(u.x, u.y, DEF.ew.jam, side[u.side], true, 0.45);
        pulses(u.x, u.y, DEF.ew.jam, side[u.side], t);
      } else ring(u.x, u.y, ALLDEF[u.type].rng, side[u.side], true, 0.16);
    }
    if (u.kind === 'drone' && u.wp === 'jam') {
      ring(u.x, u.y, 125, side[u.side], true, 0.35);
      pulses(u.x, u.y, 125, side[u.side], t + u.ph);
    }
    // Relédronen viser området der signalet er forsterket.
    if (u.kind === 'drone' && u.wp === 'relay' && !u.jam)
      ring(u.x, u.y, RELE_R, side[u.side], true, 0.18);
  }
  // EK-pulser som virker nå.
  if (B.pz)
    for (const p of B.pz)
      if (p.til > B.t) {
        ring(p.x, p.y, PULS.r, side[p.s], false, 0.5);
        pulses(p.x, p.y, PULS.r, side[p.s], t * 2);
      }
  if (B.port) for (const p of B.port) drawPort(p, side[p.side]);
  // Fiendens sjøminer er skjult til de smeller.
  for (const u of B.u)
    if (u.alive && u.kind !== 'drone' && !(u.mine && u.side)) drawGround(u, side[u.side], t, true);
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
  for (const u of ds) if (!u.sub) drawShadow(u);
  for (const u of ds) {
    if (u.sub) {
      drawSub(u, side[u.side], t);
      continue;
    }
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
      y = B.base[0].y;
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
    { map: op().map },
  );
  for (const u of pre.u)
    if (u.kind === 'def' && !u.mine) {
      if (u.type === 'ew') ring(u.x, u.y, DEF.ew.jam, side[u.side], true, 0.45);
      else ring(u.x, u.y, ALLDEF[u.type].rng, side[u.side], true, 0.16);
    }
  if (pre.port) for (const p of pre.port) drawPort(p, side[p.side]);
  // Oppstilling: luftdroner på land, undervannsdroner i vannet ved havnen.
  const yTop = SEA ? 60 : 95,
    ySpan = SEA ? SEA - 150 : 370,
    park = (u, n, rows, dir, sub) => {
      const col = Math.floor(n / rows),
        row = n % rows;
      if (sub) {
        const p = pre.port[u.side];
        u.x = p.x + dir * (70 + col * 26);
        u.y = p.y - 10 + row * 26;
      } else {
        u.x = dir > 0 ? 118 + col * 30 : W - 118 - col * 30;
        u.y = yTop + row * (ySpan / (rows - 1));
      }
      u.sub = sub ? 1 : 0;
      return u;
    };
  const kn = known(),
    wx = curWx();
  if (!kn) {
    const g = ctx.createLinearGradient(W * 0.56, 0, W * 0.74, 0);
    g.addColorStop(0, rgba('bg', 0));
    g.addColorStop(1, C.fog);
    ctx.fillStyle = g;
    ctx.fillRect(W * 0.56, 0, W * 0.44, H);
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    ctx.textAlign = 'center';
    ctx.fillStyle = C.mute;
    for (let i = 0; i < 14; i++) {
      ctx.globalAlpha = 0.3 + r() * 0.4;
      ctx.font = `700 ${16 + r() * 16}px "Barlow Condensed","Arial Narrow",sans-serif`;
      tx(ctx, 'fillText', '?', W * 0.74 + r() * W * 0.17, 60 + r() * (H - 120));
    }
    ctx.globalAlpha = 1;
  }
  const parked = [];
  if (kn) {
    let n = 0,
      ns = 0;
    const tot = E.designs.reduce((a, d) => a + d.count, 0),
      rows = Math.max(5, Math.min(9, Math.ceil(tot / 4)));
    E.designs.forEach((d) => {
      const st = stats(d.m),
        sb = isSub(d.m);
      for (let i = 0; i < d.count; i++) {
        parked.push(
          park(
            {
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
            },
            sb ? ns : n,
            sb ? 3 : rows,
            -1,
            sb,
          ),
        );
        sb ? ns++ : n++;
      }
    });
  }
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(14, 13 / K)}px Barlow,sans-serif`;
  ctx.fillStyle = C.ink;
  if (!ROT)
    ctx.fillText(
      kn ? (S.op === FREE ? 'Fiendens styrke' : 'Fiendens styrke, kjent') : 'Ukjent fiendestyrke',
      W * 0.83,
      H - 28,
    );
  for (const u of pre.u)
    if (u.kind !== 'drone' && !(u.mine && u.side)) drawGround(u, side[u.side], 0, false);
  let n = 0,
    ns = 0;
  const tot = F.designs.reduce((a, d) => a + d.count, 0),
    rows = Math.max(5, Math.min(9, Math.ceil(tot / 4))),
    list = [];
  F.designs.forEach((d) => {
    const st = stats(d.m),
      sb = isSub(d.m);
    for (let i = 0; i < d.count; i++) {
      list.push(
        park(
          {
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
          },
          sb ? ns : n,
          sb ? 3 : rows,
          1,
          sb,
        ),
      );
      sb ? ns++ : n++;
    }
  });
  if (wx === 'natt') wxOver('natt', 0);
  const dd = (u, col) => (u.sub ? drawSub(u, col, u.ph * 0.37) : drawDrone(u, col, u.ph * 0.37));
  list.forEach((u) => u.sub || drawShadow(u));
  list.forEach((u) => dd(u, C.blue));
  parked.forEach((u) => u.sub || drawShadow(u));
  parked.forEach((u) => dd(u, C.red));
  if (wx === 'natt') lights(list.concat(parked), 0);
  else if (wx !== 'klar') wxOver(wx, 0);
  if (!tot) {
    ctx.fillStyle = C.mute;
    ctx.font = `600 ${Math.max(15, 14 / K)}px Barlow,sans-serif`;
    ctx.textAlign = ROT ? 'center' : 'left';
    tx(ctx, 'fillText', 'Ingen droner i ordre', ROT ? 190 : 110, ROT ? H / 2 : H / 2 + 4);
  }
}
