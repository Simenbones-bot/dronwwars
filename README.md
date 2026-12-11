# Dronefabrikken

Strategispill om dronekrig for mobil og nettleser: design droner i verkstedet,
bestill dem i fabrikken og se dem kjempe på et topografisk kart.

Spillet er ren JavaScript og bygges med [Vite](https://vite.dev). Netlify bygger
og publiserer det automatisk. Se [CLAUDE.md](CLAUDE.md) for struktur, kommandoer
og regler for endringer.

## Publisere med Netlify

1. Logg inn på [app.netlify.com](https://app.netlify.com) (du kan logge inn med GitHub).
2. Velg **Add new project → Import an existing project → GitHub**.
3. Gi Netlify tilgang til repoet `dronwwars` og velg det.
4. Byggoppsettet hentes fra `netlify.toml` (byggkommando `npm test && npm run build`,
   mappe `dist`). Trykk **Deploy**.

Etter det publiseres `main` hver gang den endres, og hver pull request får en egen
forhåndsvisning.

## Lisenser

Fontene Barlow og Barlow Condensed ligger i `src/fonts/` under SIL Open Font
License 1.1 (se `src/fonts/OFL.txt`).
