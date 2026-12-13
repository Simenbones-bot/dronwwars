/** Tester versjonene av et design (Mk I, Mk II …) i src/verksted/versjoner.js. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkNow, mkTxt, prevVer, record, sig, verdict } from '../src/verksted/versjoner.js';

const m = () => ({
  frame: 'lite',
  motor: 'std',
  sensor: 'cam',
  link: 'radio',
  armor: 'none',
  weapon: 'kami',
  add: ['bat', 'rot'],
});
const st = (kills, lost = 1) => ({ kills, lost, used: 0, cost: 50 });

test('versjoner: rekkefølgen på tilleggsdeler teller ikke', () => {
  const a = m(),
    b = { ...m(), add: ['rot', 'bat'] };
  assert.equal(sig(a), sig(b));
  assert.equal(mkTxt(3), 'Mk III');
});

test('versjoner: ny Mk bare når delene endres etter en kamp', () => {
  const d = { m: m() };
  assert.equal(mkNow(d), 1);
  record(d, st(2), true);
  assert.equal(d.ver.length, 1);
  record(d, st(4), false);
  assert.deepEqual([d.ver[0].b, d.ver[0].w, d.ver[0].k], [2, 1, 6]);
  d.m.armor = 'light';
  assert.equal(mkNow(d), 2);
  record(d, st(5), true);
  assert.equal(d.ver.length, 2);
  assert.equal(d.ver[1].mk, 2);
});

test('versjoner: sammenligner de to siste versjonene', () => {
  const d = { m: m() };
  record(d, st(1), false);
  record(d, st(1), false);
  assert.equal(verdict(d), null);
  d.m.motor = 'pow';
  record(d, st(3), true);
  assert.match(verdict(d), /bare én kamp/);
  record(d, st(3), true);
  assert.match(verdict(d), /Mk II er bedre enn Mk I/);
});

test('versjoner: forrige versjon til A/B på testbanen', () => {
  const d = { m: m() };
  record(d, st(1), false);
  assert.equal(prevVer(d), null);
  d.m.link = 'fiber';
  const p = prevVer(d);
  assert.equal(p.mk, 1);
  assert.equal(p.m.link, 'radio');
});
