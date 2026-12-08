# Open-Wheel Archive

A browser viewer for World Championship single-seaters from 1950 to today: pick a car on the
timeline, orbit a textured 3D model, read its specs and record.

Non-commercial fan project with no affiliation to any team, sponsor or championship owner.

## Run

```sh
npm install
npm run dev        # http://localhost:5181
```

## How it fits together

| Path | What |
|---|---|
| `src/viewer/` | three.js studio viewer: loading, auto-fit of arbitrary models, contact shadow |
| `src/ui/` | timeline, stats panel, credits |
| `src/data/roster.ts` | the cars, with name patterns and Wikipedia titles |
| `src/data/picks.json` | the chosen 3D model per car (`glb` = self-hosted, `sketchfab` = embed) |
| `src/data/infobox.json` | generated: Wikipedia `{{Racing car}}` infobox facts |
| `src/data/models.json` | generated from picks + catalogue: credit, licence, provenance flags |
| `research/` | research notes, the Sketchfab catalogue (`CATALOG.md`) |
| `RESEARCH.md`, `MILESTONES.md` | background research and the live plan |

### Tools

```sh
npm run catalog                   # sweep Sketchfab's public search API → research/CATALOG.md
node tools/apply-picks.ts         # src/data/picks.json → src/data/models.json
npm run cardata                   # Wikipedia infoboxes → src/data/infobox.json
npm run download -- [car-id ...]  # GLBs of 'glb' picks → raw/<car>/<uid>/ (needs a token, below)
npm run assets -- [car-id ...]    # raw/ → public/cars/<car>/model.glb (meshopt + WebP)
node tools/contact-sheet.ts out.png <uid-prefix> ...   # thumbnails for curation
```

`npm run download` needs your Sketchfab API token (sketchfab.com → Settings → Password & API),
either in the `SKETCHFAB_API_TOKEN` environment variable or in `~/.sketchfab-token`.

A `glb` car without a built file falls back to its Sketchfab embed, so the site works before any
download.

## Licences and provenance

- `raw/` and `public/cars/` are gitignored. Third-party models are never committed.
- Every model is credited in the app with its author and licence. The app also shows the
  catalogue's provenance flags, such as an identical mesh under another account or a game-rip
  keyword. **No model here has had its provenance verified** (see RESEARCH.md §1.1). Check each
  one before any public deployment, and blank tobacco liveries (MILESTONES D5).
- Specs and records are facts from Wikipedia infoboxes; descriptions are original.
