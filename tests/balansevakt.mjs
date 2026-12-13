/**
 * Balansevakten: `npm run balanse`. Kjører i GitHub Actions på hver pull request.
 *
 * Skriver ut hvor ofte hver typisk flåte vinner hver operasjon, og feiler hvis
 * én flåtetype vinner mer enn GRENSE av kampene i en kampanje. Da har en
 * endring gjort én enkel strategi for sterk (slik kamikazesvermen var før PR 12).
 *
 * Tabellen skrives også til sammendraget av kjøringen i GitHub Actions.
 */
import { appendFileSync } from 'node:fs';
import { balanse } from './balanse.js';
import { OPS, OPS2 } from '../src/kampanje/operasjoner.js';

const GRENSE = 0.6;
const N = Number(process.env.BALANSE_N) || 12;
const pst = (x) => Math.round(x * 100) + ' %';

const u = balanse(N);
const feil = [];
let md = `## Balansevakt\n\nAndel seire for typiske flåter, ${N} kamper per operasjon. Grense: ingen flåte over ${pst(GRENSE)} i snitt.\n`;
for (const [k, rader] of Object.entries(u)) {
  const ops = k === 'Kampanje 1' ? OPS : OPS2;
  console.log(`\n${k}`);
  md += `\n### ${k}\n\n| Flåte | ${ops.map((o) => o.n).join(' | ')} | Snitt |\n| --- |${ops.map(() => ' ---: |').join('')} ---: |\n`;
  for (const [f, r] of Object.entries(rader)) {
    console.log(
      `  ${f.padEnd(14)} ${r.ops.map((x) => String(Math.round(x * 100)).padStart(4)).join('')}   snitt ${pst(r.snitt)}`,
    );
    md += `| ${f} | ${r.ops.map(pst).join(' | ')} | ${pst(r.snitt)} |\n`;
    if (r.snitt > GRENSE) feil.push(`${f} vinner ${pst(r.snitt)} i ${k.toLowerCase()}`);
  }
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
if (feil.length) {
  console.error(`\nFor sterk flåtetype (grense ${pst(GRENSE)}):\n- ${feil.join('\n- ')}`);
  process.exit(1);
}
console.log(`\nIngen flåtetype vinner over ${pst(GRENSE)} i snitt.`);
