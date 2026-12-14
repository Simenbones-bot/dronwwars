/**
 * Røyktest i nettleseren: spiller gjennom det en ny spiller gjør, på mobil og
 * desktop, og feiler hvis siden kaster en feil eller noe viktig mangler.
 *
 * Kjør etter `npm run build` med `npm run test:nettleser`. Testen starter selv
 * `vite preview` på port 4199 og bruker Playwright med Chromium. Den kjører i
 * GitHub Actions på hver pull request (se .github/workflows/nettleser.yml).
 * Den kjøres ikke i `npm test`, fordi Netlify ikke har en nettleser.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

// Playwright finnes som global pakke i skyøkta og installeres i GitHub Actions.
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4199;
const URL = `http://localhost:${PORT}/`;

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});
async function ventPaaServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(URL)).ok) return;
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Fikk ikke kontakt med vite preview');
}

async function spill(navn, oppsett) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(oppsett);
  const p = await ctx.newPage();
  const feil = [];
  p.on('pageerror', (e) => feil.push(e.message));
  p.on('console', (m) => m.type() === 'error' && feil.push(m.text()));
  const synlig = (sel) => p.locator(sel + ':visible').first();
  const steg = (t) => console.log(`  ${navn}: ${t}`);

  await p.goto(URL);
  await p.waitForTimeout(600);
  steg('startsiden lastet');

  // En ny spiller får neste steg på hovedknappen i stedet for en grå «Start kamp».
  assert.match(
    await synlig('#res [data-act="tab"][data-v="verksted"]').innerText(),
    /Bygg en drone/,
  );
  steg('hovedknappen viser neste steg');

  // Bygg den tomme dronen ferdig i verkstedet.
  await synlig('#tabs [data-v="verksted"]').click();
  for (const [c, k] of [
    ['motor', 'eco'],
    ['sensor', 'cam'],
    ['link', 'radio'],
    ['weapon', 'kami'],
  ]) {
    await synlig(`.trtabs [data-act="tcat"][data-c="${c}"]`).click();
    await synlig(`.part[data-c="${c}"][data-k="${k}"]`).click();
  }
  const ferdig = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('dronefabrikken.v1'));
    return s.designs[0].m;
  });
  assert.deepEqual(
    [ferdig.motor, ferdig.sensor, ferdig.link, ferdig.weapon],
    ['eco', 'cam', 'radio', 'kami'],
  );
  steg('dronen er bygget');
  // Ferdig drone svever i verkstedet og har flygekort.
  assert.ok(await synlig('.flykart').isVisible(), 'flygekortet mangler i verkstedet');
  assert.ok(await synlig('.stage .svtxt').isVisible(), 'svevetekst mangler i verkstedet');
  steg('flygekort i verkstedet');

  // Låste deler skal ikke kunne monteres av en ny spiller.
  await synlig('.trtabs [data-act="tcat"][data-c="sensor"]').click();
  await synlig('.part[data-c="sensor"][data-k="th"]').click({ force: true });
  const sensor = await p.evaluate(
    () => JSON.parse(localStorage.getItem('dronefabrikken.v1')).designs[0].m.sensor,
  );
  assert.equal(sensor, 'cam', 'en låst del ble montert');
  steg('låst del ble stoppet');

  // Bestill i fabrikken.
  // «Fyll opp» ligger bak et trykk på navnet til dronen.
  await synlig('#tabs [data-v="fabrikk"]').click();
  await synlig('#orders [data-act="fbinfo"][data-k="d0"]').click();
  await synlig('[data-act="max"][data-i="0"]').click();
  steg('bestilt i fabrikken');

  // Start kampen, hopp til resultatet og sjekk at den ble ferdig.
  // Velg plan før kampen og bytt formasjon underveis.
  await synlig('#tabs [data-v="kamp"]').click();
  await synlig('[data-act="plan"][data-v="hunt"]').click();
  const plan = await p.evaluate(() => JSON.parse(localStorage.getItem('dronefabrikken.v1')).plan);
  assert.equal(plan, 'hunt', 'planen ble ikke lagret');
  await synlig('[data-act="start"]').click();
  await p.waitForTimeout(1500);
  await synlig('[data-act="form"][data-v="venstre"]').click();
  await p.waitForTimeout(200);
  assert.equal(
    await synlig('[data-act="form"][data-v="venstre"]').getAttribute('aria-pressed'),
    'true',
    'formasjonen ble ikke byttet',
  );
  steg('plan valgt og formasjon byttet');
  // En ordre skal ikke stoppe kampen (kamploggen krasjet før på alle ordrer
  // unntatt formasjon). Klokka må gå videre etterpå.
  await synlig('[data-act="cmd"][data-k="regroup"]').click();
  const klokke = await p.locator('#clock').innerText();
  await p.waitForTimeout(1500);
  assert.notEqual(await p.locator('#clock').innerText(), klokke, 'kampen stoppet etter en ordre');
  steg('ordre gitt, kampen går videre');
  // På mobil ligger fart og innstillinger i en meny på kartet.
  if (navn === 'mobil') {
    await synlig('[data-act="fmenu"]').click();
    assert.ok(await p.locator('.fmpanel').isVisible(), 'menyen på kartet åpnet seg ikke');
    await synlig('[data-act="fmenu"]').click();
    steg('menyen på kartet virker');
  }
  await synlig('[data-act="skip"]').click();
  await p.waitForTimeout(3000);
  const res = await p.evaluate(() => JSON.parse(localStorage.getItem('dronefabrikken.v1')).last);
  assert.ok(res, 'kampen lagret ikke noe resultat');
  steg('kampen er ferdig');
  // Kampen føres inn på dronens første versjon (Mk I).
  const ver = await p.evaluate(
    () => JSON.parse(localStorage.getItem('dronefabrikken.v1')).designs[0].ver,
  );
  assert.equal(ver && ver.length && ver[0].mk, 1, 'kampen ble ikke ført på Mk I');
  assert.equal(ver[0].b, 1);
  steg('kampen er ført på Mk I');

  // Etterrapporten og de andre fanene skal tegnes uten feil.
  for (const t of ['rapport', 'forskning', 'verksted', 'fabrikk', 'kamp']) {
    await synlig(`#tabs [data-v="${t}"]`).click();
    await p.waitForTimeout(150);
  }
  steg('alle faner tegnet');

  // Etterrapporten har et dødskart over hvor dronene falt.
  await synlig('#tabs [data-v="rapport"]').click();
  assert.ok(await p.locator('.ddmap svg').count(), 'dødskartet mangler i etterrapporten');
  steg('dødskart i etterrapporten');

  // Endres delene etter en kamp, blir neste kamp Mk II.
  await synlig('#tabs [data-v="verksted"]').click();
  assert.ok(await synlig('.vers').isVisible(), 'versjonene vises ikke i verkstedet');
  await synlig('.trtabs [data-act="tcat"][data-c="motor"]').click();
  await synlig('.part[data-c="motor"][data-k="std"]').click();
  assert.match(await synlig('.dcard[aria-pressed="true"] .mk').innerText(), /Mk II/);
  steg('ny versjon etter endring');

  // Lag en kode av fremgangen og les den inn igjen.
  await p.locator('.savebox summary').click();
  await synlig('[data-act="saveExport"]').click();
  const kode = await p.inputValue('#saveCode');
  assert.match(kode, /^DF1\./);
  await synlig('[data-act="saveImport"]').click();
  await synlig('[data-act="saveImport"]').click();
  steg('kode for fremgangen virker');

  // En lagring der kampanje 1 er vunnet, skal få kampanje 2 åpnet ved migrering.
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('dronefabrikken.v1'));
    s.won = { 6: true };
    s.unlocked = 7;
    delete s.unlocked2;
    localStorage.setItem('dronefabrikken.v1', JSON.stringify(s));
  });
  await p.reload();
  await p.waitForTimeout(600);
  await synlig('#tabs [data-v="kamp"]').click();
  await synlig('.pip.c2').click();
  await p.waitForTimeout(200);
  assert.match(await synlig('#opcard .opno').innerText(), /Kampanje 2/);
  assert.equal(await p.locator('.pip.c2[disabled]').count(), 6);
  steg('kampanje 2 er åpen etter kampanje 1');

  // I kampanje 2 kan verkstedet bygge undervannsdroner.
  await synlig('#tabs [data-v="verksted"]').click();
  await synlig('[data-act="domain"][data-v="sea"]').click();
  const skrog = await p.evaluate(
    () => JSON.parse(localStorage.getItem('dronefabrikken.v1')).designs[0].m.frame,
  );
  assert.equal(skrog, 'ubl', 'dronen ble ikke en undervannsdrone');
  steg('undervannsdrone i verkstedet');

  // På havkart kan fabrikken bestille sjøminer og patruljebåter.
  await synlig('#tabs [data-v="fabrikk"]').click();
  await synlig('[data-act="def"][data-k="mine"][data-v="1"]').click();
  await synlig('[data-act="def"][data-k="boat"][data-v="1"]').click();
  const defs = await p.evaluate(() => JSON.parse(localStorage.getItem('dronefabrikken.v1')).defs);
  assert.equal(defs.mine, 1);
  assert.equal(defs.boat, 1);
  steg('sjømine og patruljebåt bestilt');

  // En lenke med en utfordring fra en venn åpner den i fri kamp.
  const ufr =
    'DFU1.WzEsW1siSHZlcHMiLFsibGl0ZSIsInN0ZCIsImNhbSIsInJhZGlvIiwibm9uZSIsImthbWkiXSxbXSwxMiwiYXR0YWNrIl1dLHsicG9pbnQiOjAsImFyZWEiOjAsImV3IjowfSwiYXR0YWNrIiwxMTUwLDM4LDQsIm5hdHQiLDIxNTE4XQ';
  await p.goto(URL + '?utfordring=' + ufr);
  await p.waitForTimeout(800);
  assert.match(await synlig('#opcard .opno').innerText(), /Utfordring/);
  assert.equal(new globalThis.URL(p.url()).search, '', 'koden ble ikke fjernet fra adressen');
  steg('utfordring fra lenke åpnet');

  assert.deepEqual(feil, [], `feil i nettleseren (${navn})`);
  await browser.close();
}

let kode = 0;
try {
  await ventPaaServer();
  console.log('Røyktest i nettleseren');
  await spill('mobil', { ...devices['Pixel 7'] });
  await spill('desktop', { viewport: { width: 1366, height: 900 } });
  console.log('Alt i orden.');
} catch (e) {
  console.error(e);
  kode = 1;
} finally {
  server.kill();
}
process.exit(kode);
