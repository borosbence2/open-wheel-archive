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

Growing the roster from the catalogue:

```sh
node tools/wiki-cars.ts                                  # every F1 car article with an infobox → research/wiki-f1-cars.json
node tools/sketchfab-catalog.ts --extra research/wiki-f1-cars.json   # search Sketchfab for each car, merged into the catalogue
node tools/match-cars.ts                                 # models ↔ cars, ranked candidates → research/car-matches.json
node tools/extend-roster.ts                              # review.json decisions → src/data/roster-extra.json + picks
npm run cardata && node tools/apply-picks.ts && npm run download && npm run assets
```

Curated cars live in `src/data/roster.ts` with hand-written blurbs; generated ones in
`src/data/roster-extra.json` get a summary built from their infobox.

`npm run download` needs your Sketchfab API token (sketchfab.com → Settings → Password & API),
either in the `SKETCHFAB_API_TOKEN` environment variable or in `~/.sketchfab-token`.

A `glb` car without a built file falls back to its Sketchfab embed, so the site works before any
download.

## Deploy

Every push to `master` builds and deploys to GitHub Pages (`.github/workflows/pages.yml`):
https://borosbence2.github.io/open-wheel-archive/

Third-party models are not in the repo, so on the public site every car shows its Sketchfab embed.
To publish a model of your own (self-made, commissioned, or bought with the seller's written OK for
web display):

1. Put its GLB at `raw/<car-id>/<any-name>/model.glb` and run `npm run assets -- <car-id>`.
2. In `src/data/picks.json`, set the car's `kind` to `glb` and add `"cleared": "<where the permission is recorded>"`,
   then run `node tools/apply-picks.ts`.
3. Add `!public/cars/<car-id>/` to `.gitignore`, commit `public/cars/<car-id>/model.glb`, push.

## Licences and provenance

- `raw/` and `public/cars/` are gitignored. Third-party models are never committed.
- Every model is credited in the app with its author and licence. The app also shows the
  catalogue's provenance flags, such as an identical mesh under another account or a game-rip
  keyword. **No model here has had its provenance verified** (see RESEARCH.md §1.1). Check each
  one before any public deployment. Liveries are shown as raced, tobacco sponsors included.
- Specs and records are facts from Wikipedia infoboxes; descriptions are original.
