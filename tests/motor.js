/** Samler den rene spillmotoren (uten DOM) i ett objekt for testene. */
import * as simulering from '../src/kamp/simulering.js';
import * as vaer from '../src/kamp/vaer.js';
import * as deler from '../src/verksted/deler.js';
import * as forsvar from '../src/fabrikk/forsvar.js';
import * as operasjoner from '../src/kampanje/operasjoner.js';
import * as kombinasjoner from '../src/forskning/kombinasjoner.js';

export const motor = {
  ...simulering,
  ...vaer,
  ...deler,
  ...forsvar,
  ...operasjoner,
  ...kombinasjoner,
};
