/**
 * Lydeffekter laget med Web Audio. Ingen lydfiler.
 */

import { S } from '../lagring/lagring.js';

const SND = {
  c: null,
  m: null,
  nb: null,
  last: {},
};
export function audioInit() {
  if (!S.sound) return;
  try {
    if (!SND.c) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      const c = new A(),
        m = c.createGain();
      m.gain.value = 0.45;
      m.connect(c.destination);
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate),
        d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      SND.c = c;
      SND.m = m;
      SND.nb = nb;
    }
    if (SND.c.state === 'suspended') SND.c.resume().catch(() => {});
  } catch (e) {}
}
export function sfx(kind, x, vol) {
  const c = SND.c;
  if (
    !c ||
    !S.sound ||
    c.state !== 'running' ||
    (S.tab !== 'kamp' && kind !== 'snap' && kind !== 'unsnap')
  )
    return;
  const now = c.currentTime,
    gap = {
      snap: 0.05,
      unsnap: 0.05,
      mg: 0.04,
      boom: 0.07,
      big: 0.18,
      hit: 0.09,
      ms: 0.09,
      down: 0.15,
      cmd: 0.12,
      whistle: 0.12,
      fan: 0.5,
      lose: 0.5,
    }[kind];
  if (now - (SND.last[kind] || 0) < gap) return;
  SND.last[kind] = now;
  try {
    let out = SND.m;
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, (x / 500 - 1) * 0.8));
      p.connect(SND.m);
      out = p;
    }
    if (kind === 'snap' || kind === 'unsnap') {
      const o = c.createOscillator(),
        g = c.createGain(),
        up = kind === 'snap';
      o.type = 'triangle';
      o.frequency.setValueAtTime(up ? 660 : 880, now);
      o.frequency.exponentialRampToValueAtTime(up ? 1320 : 420, now + 0.07);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09 * vol, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      o.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + 0.14);
      return;
    }
    if (kind === 'cmd') {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(660, now);
      o.frequency.setValueAtTime(990, now + 0.06);
      g.gain.setValueAtTime(0.045 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + 0.17);
      return;
    }
    if (kind === 'fan' || kind === 'lose') {
      const nt = kind === 'fan' ? [523, 659, 784, 1047] : [392, 330, 262];
      nt.forEach((f, i) => {
        const o = c.createOscillator(),
          g = c.createGain(),
          t0 = now + i * 0.12,
          L = i === nt.length - 1 ? 0.7 : 0.22;
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.07 * vol, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + L);
        o.connect(g);
        g.connect(out);
        o.start(t0);
        o.stop(t0 + L + 0.02);
      });
      return;
    }
    if (kind === 'whistle') {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(1500, now);
      o.frequency.exponentialRampToValueAtTime(420, now + 0.4);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.035 * vol, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      o.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + 0.44);
      return;
    }
    if (kind === 'down') {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(820, now);
      o.frequency.exponentialRampToValueAtTime(160, now + 0.6);
      g.gain.setValueAtTime(0.05 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      o.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + 0.65);
      return;
    }
    const n = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    n.buffer = SND.nb;
    n.connect(f);
    f.connect(g);
    g.connect(out);
    let dur = 0.05;
    if (kind === 'mg') {
      f.type = 'bandpass';
      f.frequency.value = 2300;
      f.Q.value = 0.9;
      g.gain.setValueAtTime(0.16 * vol, now);
    } else if (kind === 'ms') {
      f.type = 'bandpass';
      f.Q.value = 1.2;
      f.frequency.setValueAtTime(800, now);
      f.frequency.exponentialRampToValueAtTime(3000, now + 0.3);
      dur = 0.32;
      g.gain.setValueAtTime(0.1 * vol, now);
    } else {
      const big = kind === 'big';
      f.type = 'lowpass';
      f.frequency.setValueAtTime(big ? 750 : 1200, now);
      f.frequency.exponentialRampToValueAtTime(80, now + (big ? 1.1 : 0.45));
      dur = big ? 1.2 : 0.5;
      g.gain.setValueAtTime((big ? 0.8 : kind === 'hit' ? 0.55 : 0.35) * vol, now);
      const o = c.createOscillator(),
        og = c.createGain();
      o.frequency.setValueAtTime(big ? 75 : 115, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.32);
      og.gain.setValueAtTime((big ? 0.7 : 0.3) * vol, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      o.connect(og);
      og.connect(out);
      o.start(now);
      o.stop(now + 0.4);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    n.start(now, Math.random() * 0.5);
    n.stop(now + dur + 0.03);
  } catch (e) {}
}
