/**
 * Regresjonstest for kampmotoren: kjører de faste scenariene og sammenligner med
 * fasiten fra den opprinnelige enfilsversjonen. Kjør med `npm test`.
 *
 * Feiler testen etter en bevisst endring av spillregler eller balanse, lag ny
 * fasit med `npm run fasit` og forklar endringen i commit-meldingen.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { motor } from './motor.js';
import { lagResultater } from './scenarier.js';

const fasit = JSON.parse(readFileSync(new URL('./fasit/motor.json', import.meta.url), 'utf8'));
const ut = lagResultater(motor);

for (const del of Object.keys(fasit)) {
  if (del === 'kamper') continue;
  test(`motor: ${del}`, () => assert.deepStrictEqual(ut[del], fasit[del]));
}

test('motor: kamper', () => {
  assert.equal(ut.kamper.length, fasit.kamper.length);
  ut.kamper.forEach((k, i) => assert.deepStrictEqual(k, fasit.kamper[i], `kamp nr. ${i}`));
});
