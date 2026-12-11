/**
 * Skriver ny fasit for motortesten fra dagens kode. Bruk bare etter en bevisst
 * endring av spillreglene: `npm run fasit`.
 */
import { writeFileSync } from 'node:fs';
import { motor } from './motor.js';
import { lagResultater } from './scenarier.js';

const fil = new URL('./fasit/motor.json', import.meta.url);
writeFileSync(fil, JSON.stringify(lagResultater(motor), null, 1) + '\n');
console.log('Skrev', fil.pathname);
