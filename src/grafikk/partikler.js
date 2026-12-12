/**
 * Partikler på slagmarken: eksplosjoner, røyk, rusk, sporlys, missiler, bomber
 * og vrak, og kratrene som blir liggende igjen.
 */

import { C, rgba } from './farger.js';
import { ctx, dctx, K, ROT, tx } from './kart.js';
import { droneShape } from './slagmark.js';
import { RM } from '../grensesnitt/hjelpere.js';
import { sfx } from '../grensesnitt/lyd.js';

export let P = [];
export function setP(v) {
  return (P = v);
}
export let shake = 0;
export function setShake(v) {
  return (shake = v);
}
/* Høyeste antall partikler samtidig. Lavere med enkel grafikk. */
export let PMAX = 900;
export function setPMAX(v) {
  return (PMAX = v);
}
function part(o) {
  if (P.length < PMAX)
    P.push(
      Object.assign(
        {
          a: 0,
          d: 0,
          vx: 0,
          vy: 0,
        },
        o,
      ),
    );
}
export function puff(x, y, r, L, dark) {
  part({
    k: 'smoke',
    x,
    y,
    r,
    L,
    vx: (Math.random() - 0.5) * 8,
    vy: -4 - Math.random() * 6,
    dark,
  });
}
function explode(x, y, sz, big) {
  part({
    k: 'flash',
    x,
    y,
    r: sz * 1.5,
    L: 0.1,
  });
  part({
    k: 'fire',
    x,
    y,
    r: sz,
    L: 0.45 + Math.random() * 0.15,
  });
  part({
    k: 'ring',
    x,
    y,
    r: sz * (big ? 3.2 : 2),
    L: big ? 0.6 : 0.35,
  });
  const n = big ? 14 : 6;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28,
      v = (big ? 60 : 35) * (0.4 + Math.random());
    part({
      k: 'deb',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      L: 0.45 + Math.random() * 0.4,
      r: 0.6 + Math.random() * (big ? 1.6 : 0.9),
    });
  }
  for (let i = 0; i < (big ? 9 : 3); i++)
    puff(
      x + (Math.random() - 0.5) * sz,
      y + (Math.random() - 0.5) * sz,
      sz * (0.5 + Math.random() * 0.6),
      1.4 + Math.random() * (big ? 2.4 : 1.2),
      true,
    );
  if (big && !RM) shake = Math.min(6, shake + (sz > 30 ? 5 : 2.5));
}
function crater(x, y, r) {
  if (!dctx) return;
  const g = dctx;
  g.fillStyle = rgba('ink', 0.16);
  g.beginPath();
  g.arc(x, y, r, 0, 6.29);
  g.fill();
  g.fillStyle = rgba('ink', 0.12);
  g.beginPath();
  g.arc(x, y, r * 0.55, 0, 6.29);
  g.fill();
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * 6.28;
    g.fillStyle = rgba('ink', 0.1);
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1, r * 0.2, 0, 6.29);
    g.fill();
  }
}
export function onFx(f) {
  if (f.k === 'tr') {
    part({
      k: 'tr',
      x: f.x,
      y: f.y,
      x2: f.x2,
      y2: f.y2,
      L: 0.1,
      s: f.s,
    });
    part({
      k: 'flash',
      x: f.x,
      y: f.y,
      r: 2.2,
      L: 0.05,
    });
    sfx('mg', f.x, 0.8);
  } else if (f.k === 'ms') {
    part({
      k: 'ms',
      x: f.x,
      y: f.y,
      x0: f.x,
      y0: f.y,
      x2: f.x2,
      y2: f.y2,
      L: f.big ? 0.3 : 0.25,
      s: f.s,
      big: f.big,
      hit: f.hit,
      bend: (Math.random() - 0.5) * (f.big ? 90 : 40),
    });
    sfx('ms', f.x, f.big ? 1 : 0.7);
  } else if (f.k === 'torp') {
    // Torpedo: langsom stripe gjennom vannet.
    part({
      k: 'ms',
      x: f.x,
      y: f.y,
      x0: f.x,
      y0: f.y,
      x2: f.x2,
      y2: f.y2,
      L: 0.8,
      s: f.s,
      hit: f.hit,
      bend: (Math.random() - 0.5) * 20,
    });
    sfx('ms', f.x, 0.5);
  } else if (f.k === 'dc') {
    // Dypvannsbombe: sprut i vannet.
    part({
      k: 'boom',
      x: f.x,
      y: f.y,
      r: 9,
      d: 0,
    });
    sfx('hit', f.x, 0.6);
  } else if (f.k === 'blast') {
    part({
      k: 'boom',
      x: f.x,
      y: f.y,
      r: f.r * 0.55,
      d: 0.3,
      big: 1,
    });
    part({
      k: 'scorch',
      x: f.x,
      y: f.y,
      r: f.r * 0.45,
      d: 0.3,
      L: 0,
    });
  } else if (f.k === 'boom') {
    const big = f.kind === 'base' || f.kind === 'def';
    explode(f.x, f.y, big ? (f.kind === 'base' ? 34 : 20) : f.g ? 10 : 6 + f.r * 0.25, big || f.g);
    if (f.g || big)
      crater(f.x + (Math.random() - 0.5) * 8, f.y + (Math.random() - 0.5) * 8, big ? 18 : 7);
    sfx(big ? 'big' : f.g ? 'hit' : 'boom', f.x, 1);
    if (f.kind === 'base')
      for (let i = 1; i < 6; i++)
        part({
          k: 'boom',
          x: f.x + (Math.random() - 0.5) * 50,
          y: f.y + (Math.random() - 0.5) * 50,
          r: 12 + Math.random() * 12,
          d: i * 0.22,
          big: 1,
        });
  } else if (f.k === 'bomb') {
    part({
      k: 'bombf',
      x: f.x,
      y: f.y,
      x0: f.x,
      y0: f.y,
      x2: f.x2,
      y2: f.y2,
      L: 0.42,
      hit: f.hit,
      s: f.s,
    });
    sfx('whistle', f.x, 1);
  } else if (f.k === 'num') {
    part({
      k: 'num',
      x: f.x,
      y: f.y,
      v: f.v,
      L: 1.1,
      vx: ROT ? 16 : 0,
      vy: ROT ? 0 : -16,
      s: f.s,
    });
  } else if (f.k === 'down') {
    part({
      k: 'wreck',
      x: f.x,
      y: f.y,
      vx: f.vx * 0.35,
      vy: f.vy * 0.35,
      m: f.m,
      s: f.s,
      L: f.bat ? 1.6 : 1.15,
      rot: Math.atan2(f.vy, f.vx) + 1.57,
      vr: (f.bat ? 2 : 9) * (Math.random() < 0.5 ? -1 : 1),
      bat: f.bat,
    });
    if (!f.bat) sfx('down', f.x, 1);
  }
}
export function stepParts(dt) {
  for (const p of P) {
    if (p.d > 0) {
      p.d -= dt;
      continue;
    }
    p.a += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.k === 'deb') {
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    if (p.k === 'smoke') {
      p.vx *= 0.98;
      p.r += dt * 4;
    }
    if (p.k === 'wreck') {
      p.rot += p.vr * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
      if (!p.bat && Math.random() < dt * 30) puff(p.x, p.y, 2.5, 0.9, true);
      if (p.a >= p.L) {
        crater(p.x, p.y, 3.5);
        puff(p.x, p.y, 4, 0.8, false);
      }
    }
    if (p.k === 'ms') {
      const q = Math.min(1, p.a / p.L),
        len = Math.max(1, Math.hypot(p.x2 - p.x0, p.y2 - p.y0)),
        bx = (p.x0 + p.x2) / 2 + (p.bend * (p.y2 - p.y0)) / len,
        by = (p.y0 + p.y2) / 2 - (p.bend * (p.x2 - p.x0)) / len;
      const nx = (1 - q) ** 2 * p.x0 + 2 * (1 - q) * q * bx + q * q * p.x2,
        ny = (1 - q) ** 2 * p.y0 + 2 * (1 - q) * q * by + q * q * p.y2;
      p.px = p.x;
      p.py = p.y;
      p.x = nx;
      p.y = ny;
      p.vx = 0;
      p.vy = 0;
      if (Math.random() < dt * 60) puff(nx, ny, p.big ? 2.6 : 1.6, p.big ? 0.9 : 0.55, false);
      if (p.a >= p.L && !p.big) {
        if (p.hit)
          part({
            k: 'fire',
            x: p.x2,
            y: p.y2,
            r: 5,
            L: 0.25,
          });
        else puff(p.x2, p.y2, 3, 0.6, false);
      }
    }
    if (p.k === 'bombf') {
      const q = Math.min(1, p.a / p.L),
        e = q * q;
      p.x = p.x0 + (p.x2 - p.x0) * e;
      p.y = p.y0 + (p.y2 - p.y0) * e;
      p.vx = 0;
      p.vy = 0;
      if (p.a >= p.L && !p.done) {
        p.done = 1;
        explode(p.x2, p.y2, p.hit ? 13 : 8, true);
        crater(p.x2, p.y2, p.hit ? 9 : 6);
        sfx('big', p.x2, 0.7);
      }
    }
    if (p.k === 'boom' && !p.done) {
      p.done = 1;
      explode(p.x, p.y, p.r, true);
      sfx('big', p.x, 0.8);
      p.a = p.L = 1;
    }
    if (p.k === 'scorch' && !p.done) {
      p.done = 1;
      crater(p.x, p.y, p.r);
      p.a = p.L = 1;
    }
  }
  P = P.filter((p) => p.d > 0 || p.a < p.L);
  shake *= Math.pow(0.02, dt);
}
export function drawParts(top) {
  for (const p of P) {
    if (p.d > 0) continue;
    const q = p.a / p.L;
    if (top !== (p.k !== 'smoke' && p.k !== 'wreck')) continue;
    if (p.k === 'smoke') {
      ctx.fillStyle = rgba(p.dark ? 'smoke' : 'panel2', (p.dark ? 0.38 : 0.5) * (1 - q));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.29);
      ctx.fill();
    } else if (p.k === 'wreck') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const sc = 1 - q * 0.55;
      ctx.scale(sc, sc);
      ctx.globalAlpha = 1 - q * 0.4;
      droneShape(ctx, p.m, C.mute, 0, true, 0, true);
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (p.k === 'flash') {
      ctx.fillStyle = `rgba(255,250,225,${0.9 * (1 - q)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.29);
      ctx.fill();
    } else if (p.k === 'fire') {
      const r = p.r * (0.6 + q * 0.7);
      ctx.fillStyle = rgba('warm', 0.85 * (1 - q));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = `rgba(255,226,140,${0.9 * (1 - q)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.5, 0, 6.29);
      ctx.fill();
    } else if (p.k === 'ring') {
      ctx.strokeStyle = rgba('warm', 0.7 * (1 - q));
      ctx.lineWidth = 1.4 / K;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.2 + q), 0, 6.29);
      ctx.stroke();
    } else if (p.k === 'deb') {
      ctx.fillStyle = rgba('ink', 1 - q);
      ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    } else if (p.k === 'tr') {
      const a = Math.min(1, p.a / p.L),
        x = p.x + (p.x2 - p.x) * a,
        y = p.y + (p.y2 - p.y) * a,
        bx = p.x + (p.x2 - p.x) * Math.max(0, a - 0.45),
        by = p.y + (p.y2 - p.y) * Math.max(0, a - 0.45);
      ctx.strokeStyle = rgba(p.s ? 'red' : 'blue', 0.35);
      ctx.lineWidth = 2 / K;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,170,.95)';
      ctx.lineWidth = 0.9 / K;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (p.k === 'bombf') {
      const r = 2.2 - q * 1.1;
      ctx.fillStyle = C.shadow;
      ctx.beginPath();
      ctx.arc(p.x2 + (1 - q) * 4, p.y2 + (1 - q) * 6, 1.4, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.62, r, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = C.warm;
      ctx.fillRect(p.x - r * 0.62, p.y - r * 0.3, r * 1.24, r * 0.22);
    } else if (p.k === 'num') {
      ctx.font = `700 ${15 / K}px "Barlow Condensed","Arial Narrow",sans-serif`;
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, (1 - q) * 1.6);
      ctx.lineWidth = 3 / K;
      ctx.strokeStyle = C.panel;
      tx(ctx, 'strokeText', '−' + p.v, p.x, p.y);
      ctx.fillStyle = p.s ? C.warm : C.red;
      tx(ctx, 'fillText', '−' + p.v, p.x, p.y);
      ctx.globalAlpha = 1;
    } else if (p.k === 'ms' && p.px !== undefined) {
      const ang = Math.atan2(p.y - p.py, p.x - p.px);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.fillStyle = C.ink;
      ctx.fillRect(-3, -0.8, 5, 1.6);
      ctx.fillStyle = 'rgba(255,220,140,.95)';
      ctx.beginPath();
      ctx.arc(-3.6, 0, 1.4, 0, 6.29);
      ctx.fill();
      ctx.restore();
    }
  }
}
