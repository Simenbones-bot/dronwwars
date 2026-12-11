# Dronefabrikken

Et strategispill for mobil og nettleser om dronekrig. Spilleren designer droner i
et verksted (starter blankt og drar deler og tilleggsdeler på dem), bestiller dem i en fabrikk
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
```

Krav: Node 22.12 eller nyere (samme som Netlify bruker, se `netlify.toml`).

## Struktur

```
index.html              Markup for hele spillet (fanene ligger i samme side)
public/favicon.svg
netlify.toml            Byggoppsett for Netlify (test + build, publiser dist/)
src/
  main.js               Inngang: laster CSS og moduler, henter lagring, starter spillet
  styles/
    base.css            Grunnleggende nullstilling (marg, [hidden], safe area)
    fonter.css          @font-face for Barlow og Barlow Condensed (lokale filer)
    spill.css           Alt utseendet til spillet. Rekkefølgen på reglene betyr noe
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
    operasjoner.js      Operasjoner, fienden som tilpasser seg, dagens oppdrag (ren logikk)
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
    drone.js            Tegner droner ovenfra (felles for SVG og lerret, med «malere»)
    anlegg.js           Tegner baser og bakkeforsvar (felles for SVG og lerret)
    slagmark.js         Tegner slagmarken: droner, baser, vær og oppstilling
    partikler.js        Eksplosjoner, røyk, sporlys, krater
    tegninger.js        SVG av droner, deler og forsvar til verksted, fabrikk og rapport
    ikoner.js           Ikoner
  grensesnitt/
    faner.js            Faner, ressurslinje og «tegn alt på nytt»
    hendelser.js        Alle klikk og taster (én felles lytter, data-act på knapper)
    hjelpere.js         Små hjelpefunksjoner ($, esc, fmt …)
    lyd.js              Lydeffekter med Web Audio
    varsler.js          Varsler (toasts)
    verktoytips.js      Verktøytips på slagmarken
tests/
  motor.test.js         Regresjonstest for motoren
  scenarier.js          Faste scenarier testen kjører
  fasit/motor.json      Fasit laget fra den opprinnelige enfilsversjonen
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
- **Tegning.** `renderAll()` i `grensesnitt/faner.js` tegner grensesnittet på nytt
  fra `S`. Slagmarken tegnes på et lerret (`grafikk/`). Droner, baser og forsvar
  tegnes av én felles kode (`grafikk/drone.js`, `grafikk/anlegg.js`) gjennom en
  «maler» som enten lager SVG-tekst eller tegner på lerretet. Hver del har en fast,
  realistisk plass på dronen (`partPos`): batteri på toppen, kamera i nesen,
  antenner bak, last under nesen, ekstra batteri ved siden av hovedbatteriet osv.
  Maskinvarefargene ligger som CSS-variabler (`--hw`, `--metal`, `--roof` …).
- **Blanke droner.** Nye design starter uten deler (`blank()` i
  `lagring/lagring.js`), og det finnes ingen ferdige maler. Et design må ha skrog,
  motor, sensor, styring og last (`ready()` i `verksted/deler.js`) før det kan
  bestilles i fabrikken eller kjøres i testbanen. Panser kan stå tomt.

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

## Kjente feil (fra originalen, ikke rettet ennå)

- Når reserven sendes inn, viser kamploggen «Ordre: undefined».

## Publisering (Netlify)

Netlify leser `netlify.toml`: kjører `npm test && npm run build` med Node 22 og
publiserer `dist/`. `main` er produksjon, og hver pull request får en egen
forhåndsvisning. Feiler testen eller bygget, blir ingenting publisert.
