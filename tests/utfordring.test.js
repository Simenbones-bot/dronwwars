/** Tester utfordringskodene i src/kampanje/utfordring.js. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fraKode, gyldig, lagUtfordring, tilKode } from '../src/kampanje/utfordring.js';

const F = {
  designs: [
    {
      name: 'Hveps',
      m: {
        frame: 'lite',
        motor: 'std',
        sensor: 'cam',
        link: 'radio',
        armor: 'none',
        weapon: 'kami',
        add: ['bat'],
      },
      count: 10,
      order: 'attack',
    },
    {
      name: 'Ål',
      m: {
        frame: 'ubl',
        motor: 'prop',
        sensor: 'psonar',
        link: 'akust',
        armor: 'none',
        weapon: 'kami',
        add: [],
      },
      count: 2,
      order: 'attack',
    },
  ],
  defs: { point: 1, area: 0, ew: 0 },
};
const lim = { budget: 1500, hours: 46, chips: 7 };

test('utfordring: koden gir samme utfordring tilbake', () => {
  const u = lagUtfordring(F, 'hunt', lim, 'natt', 123456);
  assert.equal(u.f.designs.length, 1, 'undervannsdroner skal ikke være med');
  const k = tilKode(u);
  assert.match(k, /^DFU1\.[A-Za-z0-9_-]+$/);
  assert.ok(k.length < 600, 'koden er for lang til en lenke');
  assert.deepEqual(fraKode(k), u);
  assert.deepEqual(fraKode('https://x.no/?utfordring=' + k + '#kamp'), u);
});

test('utfordring: ugyldige koder avvises', () => {
  assert.equal(fraKode('tull'), null);
  assert.equal(fraKode('DFU1.tull'), null);
  const u = lagUtfordring(F, 'attack', lim, 'klar', 9);
  assert.ok(gyldig(u));
  assert.equal(gyldig({ ...u, b: 100 }), false, 'flåten koster mer enn budsjettet');
  const v = JSON.parse(JSON.stringify(u));
  v.f.designs[0].m.weapon = 'laser';
  assert.equal(gyldig(v), false, 'ukjent del');
});
