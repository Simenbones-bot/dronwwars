# Dronefabrikken

Et strategispill for mobil og nettleser om dronekrig. Spilleren designer droner i
et verksted (drar deler og tilleggsdeler på dem), bestiller dem i en fabrikk
innenfor budsjett, fabrikktid og brikker, og ser dem kjempe på et topografisk kart.
Spillet har kampanje, fri kamp, fremstøt, dagens oppdrag, testbane, forskning,
utmerkelser og etterrapport. All tekst i spillet er på norsk bokmål.

Koden er ren JavaScript uten rammeverk og uten avhengigheter i nettleseren. Vite
brukes bare til å bygge. Spillet var opprinnelig én HTML-fil og ble delt opp i
moduler uten at spillet endret seg.

## Viktig: alt bygges i skyen

Eieren av repoet kan ikke installere noe på sin egen maskin (ingen Node, npm, Git
eller editor-verktøy lokalt). Derfor:

- Kjør alle kommandoer selv i skyøkta (Claude Code på claude.ai/code), aldri be
  eieren kjøre noe i en terminal.
- Lever endringer som commits på en gren og en pull request. Netlify bygger hver
  pull request og lager en forhåndsvisning eieren kan åpne på mobilen, og
  publiserer `main` når den endres.
- Forklar resultatet med lenker (pull request, forhåndsvisning), ikke med
  instruksjoner om lokale verktøy.

## Kommandoer (i skyøkta)

```bash
npm install        # installer Vite (eneste avhengighet, bare for bygging)
npm run dev        # utviklingsserver
npm test           # regresjonstest av kampmotoren (node:test, ingen pakker)
npm run build      # bygger til dist/
npm run preview    # serverer dist/ lokalt i skyøkta
npm run fasit      # lager ny fasit for motortesten (bare ved bevisste regelendringer)
npm run test:nettleser  # røyktest i Chromium (etter build). Kjører også i GitHub Actions
npm run android    # bygger og kopierer spillet inn i Android-prosjektet (krever Node 24)
```

Capacitor-verktøyet krever Node 24. Har skyøkta Node 22, kjør det slik:
`npx -y node@24 node_modules/@capacitor/cli/bin/capacitor sync android`.

Krav: Node 22.12 eller nyere (samme som Netlify bruker, se `netlify.toml`).

## Struktur

```
index.html              Markup for hele spillet (fanene ligger i samme side)
public/favicon.svg
public/sw.js            Service worker: spillet kan startes uten nett etter første besøk
public/manifest.webmanifest  Appmanifest (navn, farger, ikoner) for PWA og app
public/icons/           Appikoner: ikon.svg er kilden, PNG-ene er laget fra den
netlify.toml            Byggoppsett for Netlify (test + build, publiser dist/)
src/
  main.js               Inngang: laster CSS og moduler, henter lagring, starter spillet
  styles/
    base.css            Grunnleggende nullstilling (marg, [hidden], safe area)
    fonter.css          @font-face for Barlow og Barlow Condensed (lokale filer)
    spill.css           Alt utseendet til spillet. Rekkefølgen på reglene betyr noe
    app.css             Appfølelse: ingen markering/sprett/zoom, trykkrespons, fanepille,
                        faneoverganger og oppstartsskjerm. Lastes etter spill.css
  fonts/                woff2-filer og lisensen (SIL Open Font License, OFL.txt)
  kamp/
    simulering.js       Kampmotoren (ren logikk, deterministisk med seed)
    vaer.js             Vær og hvordan det påvirker dronene
    kamp.js             Kampløkken i nettleseren, ordrer, reserve, HUD
    kontroller.js       Kontrollpanel, sluttkort og krigsspill
    logg.js             Kamploggen
    rapport.js          Etterrapporten
  verksted/
    deler.js            Deler, tilleggsdeler og utregning av dronens tall (ren logikk)
    verksted.js         Designverkstedet
    dra.js              Dra og slipp av deler
    testbane.js         Testbanen
  fabrikk/
    forsvar.js          Bakkeforsvar og kostnad for en bestilling (ren logikk)
    fabrikk.js          Fabrikken og kortet «Din styrke»
  kampanje/
    operasjoner.js      Operasjoner (OPS og kampanje 2 i OPS2), fienden som tilpasser seg,
                        dagens oppdrag (ren logikk)
    kampanje.js         Valgt operasjon, fiende, sjef, vanskelighetsgrad
    dagens.js           Dagens oppdrag i grensesnittet
    fremstot.js         Fremstøt og forsterkninger
    skole.js            Rekruttskolen for nye spillere
  forskning/
    kombinasjoner.js    Kombinasjoner av deler (ren logikk)
    forskning.js        Oppgraderinger og oversikt over kombinasjoner
    utmerkelser.js      Utmerkelser
  lagring/
    lagring.js          Spillets tilstand S, localStorage, migrering og angre
  grafikk/
    farger.js           Leser farger fra CSS-variabler (lyst og mørkt tema)
    kart.js             Lerretet og det topografiske kartet
    slagmark.js         Tegner droner, baser, vær og oppstilling
    partikler.js        Eksplosjoner, røyk, sporlys, krater
    kvalitet.js         Grafikkvalitet: senker oppløsning og partikler når kampen hakker
    tegninger.js        SVG-tegninger av droner og deler
    ikoner.js           Ikoner
  grensesnitt/
    faner.js            Faner, ressurslinje og «tegn alt på nytt». Husker rulleplass per fane
    app.js              Oppstartsskjerm, ingen meny ved langt trykk, vibrasjon på fanene,
                        registrerer service worker (bare publisert bygg over https)
    hendelser.js        Alle klikk og taster (én felles lytter, data-act på knapper)
    hjelpere.js         Små hjelpefunksjoner ($, esc, fmt …)
    lyd.js              Lydeffekter med Web Audio
    varsler.js          Varsler (toasts)
    verktoytips.js      Verktøytips på slagmarken
tests/
  motor.test.js         Regresjonstest for motoren
  scenarier.js          Faste scenarier testen kjører
  fasit/motor.json      Fasit laget fra den opprinnelige enfilsversjonen
  nettleser/royktest.mjs  Spiller gjennom spillet i Chromium på mobil og desktop
.github/workflows/nettleser.yml  Kjører motortest, bygg og røyktest på hver pull request
.github/workflows/android.yml    Bygger Android-APK med Capacitor (se «Android-appen»)
capacitor.config.json   Capacitor: app-ID, navn, at web-filene ligger i dist/
android/                Android-prosjektet fra Capacitor (Gradle). Web-filene kopieres
                        inn ved bygging og ligger ikke i repoet
```

## Hvordan koden henger sammen

- **Motoren er ren.** `kamp/simulering.js`, `kamp/vaer.js`, `verksted/deler.js`,
  `fabrikk/forsvar.js`, `kampanje/operasjoner.js` og `forskning/kombinasjoner.js`
  bruker ikke DOM, `Math.random` eller klokka. Kamper styres av en seed, så
  krigsspill, testbane og reprise gir samme resultat hver gang. Hold det slik.
- **Tilstand.** Alt som lagres ligger i objektet `S` i `lagring/lagring.js`.
  `save()` skriver det til localStorage under nøkkelen `dronefabrikken.v1`.
- **Delte variabler mellom moduler.** ES-moduler kan ikke tilordne til en
  importert variabel. Variabler som andre moduler må endre, har en setter ved
  siden av seg (`setS`, `setPaused`, `setSpeed`, `setTR` …). Bruk den i stedet for
  å gjøre om variabelen til et objekt.
- **Hendelser.** Knapper har `data-act="…"`. Den felles lytteren i
  `grensesnitt/hendelser.js` avgjør hva som skjer. Dra og slipp ligger i
  `verksted/dra.js`. Begge importeres i `main.js` for å registrere lytterne.
- **Kampanjer i `S.op`.** 0–6 er kampanje 1, så kommer fri kamp (`FREE`), fremstøt
  (`ENDLESS`) og dagens oppdrag (`DAILY`). Kampanje 2 ligger etter dem fra `C2`
  (10–16), så gamle lagringer beholder sine indekser. Bruk `isCamp`, `isC2`,
  `campOps` og `campNo` i `kampanje/kampanje.js` i stedet for `S.op < FREE`.
  `S.unlocked2` sier hvor mange operasjoner i kampanje 2 som er åpne.
- **Havkart og undervannsdroner (kampanje 2).** Operasjoner med `map` (se
  `SEAMAP` i `operasjoner.js`) får et større kart med hav under `seaLine(h)`.
  Undervannsdeler ligger i `SEA` i `deler.js`, ikke i `MOD`, og ubåtvernet i
  `SEADEF` i `forsvar.js`, så landkampene og motorfasiten er uendret. Bruk
  `part(c, k)`, `isSub(m)`, `partsFor(c, sub)` og `ALLDEF` når koden må tåle
  begge. I motoren ligger undervannsdroner i `L.sub` og styres av `subAct`.
  Luftdroner og luftvern ser dem ikke. Kartstørrelsen i grafikken er `W`, `H`
  og `SEA` i `grafikk/kart.js`, og de settes fra kampen eller valgt operasjon.
- **Tegning.** `renderAll()` i `grensesnitt/faner.js` tegner grensesnittet på nytt
  fra `S`. Slagmarken tegnes på et lerret (`grafikk/`).

## Regler for endringer

- **Spillere må ikke miste fremgangen.** Ikke endre nøkkelen
  `dronefabrikken.v1`. Endres formatet på `S`, legg til oppgradering av gamle
  lagringer i `migrate()` i `lagring/lagring.js`.
- **Ingen eksterne ressurser.** Ingen CDN, Google Fonts eller sporing. Fonter og
  ikoner ligger i repoet. Nye fonter må ha en lisens som tillater det (OFL), og
  lisensfilen skal ligge ved.
- **Norsk.** All tekst spilleren ser er på norsk bokmål. Kommentarer og
  dokumentasjon skrives også på norsk.
- **CSS-rekkefølgen i `spill.css` betyr noe.** Senere regler overstyrer tidligere.
- **Mobil først.** Spillet brukes mest på telefon: faner nederst, stående kart,
  store trykkflater. Sjekk endringer både på mobil og desktop.
- **Ren refaktorering skal ikke endre spillet.** Kjør `npm test`. Feiler
  motortesten etter en bevisst endring av regler eller balanse, kjør
  `npm run fasit` og forklar endringen i commit-meldingen.
- **`<html>` har med vilje ikke `lang`-attributt.** Med `lang="nb"` viser
  nettleseren sitater i `<q>` som «» i stedet for "", og det endrer oppsettet litt.
  Legg det til som en egen, bevisst endring.
- Kodestil: Prettier med `.prettierrc.json` (`npx prettier --write src`).

## Sjekke spillet i nettleseren

Chromium og Playwright er forhåndsinstallert i skyøkta. Bygg med
`npm run build`, server `dist/` (for eksempel `npm run preview`) og bruk
Playwright for å klikke gjennom spillet og ta skjermbilder i mobil- og
desktopstørrelse. Skjermbilder kan sendes til eieren.

## Kjente feil

Ingen kjente feil fra originalen står igjen. Nullstillingen (`syn` i
`fresh()`) og «Ordre: undefined» i kamploggen er rettet.

## Android-appen

Appen er spillet pakket inn med Capacitor. Det finnes ingen egen app-kode: alt
som endres i `src/` blir med i appen ved neste bygg.

- GitHub Actions (`android.yml`) bygger en APK på hver pull request (artefakt på
  kjøringen) og på `main`. Fra `main` publiseres den som forhåndsutgivelsen
  `android-test` med fast lenke:
  https://github.com/Simenbones-bot/dronwwars/releases/download/android-test/dronefabrikken.apk
- Testversjonene signeres med `android/app/test.keystore`. Nøkkelen er ikke
  hemmelig og brukes bare til testing, men den må ikke byttes: da kan nye
  versjoner ikke installeres over de gamle, og lagringen går tapt ved
  avinstallering. Play-utgaven skal ha en egen opplastingsnøkkel i GitHub Secrets.
- `versionCode` settes fra byggenummeret (`VERSJONSKODE`), så hver ny APK er nyere.
- App-ID-en `no.dronefabrikken.app` kan ikke endres etter første publisering i Play.
- Ikonene i `android/app/src/main/res` er laget fra `public/icons/ikon.svg`.

## Publisering (Netlify)

Netlify leser `netlify.toml`: kjører `npm test && npm run build` med Node 22 og
publiserer `dist/`. `main` er produksjon, og hver pull request får en egen
forhåndsvisning. Feiler testen eller bygget, blir ingenting publisert.
