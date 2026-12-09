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
node tools/f1db.ts                                       # seasons, drivers, titles per car from F1DB (raw/f1db/f1db.json)
node tools/fetch-media.ts                                # Commons photos + licences, Wikidata links (slow, resumable)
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

Only **cleared** models are in the repo and on the public site; every other car shows its Sketchfab
embed. A model is cleared in `src/data/cleared.json` (car id, model uid, and a note on why its licence
allows public display). `node tools/apply-picks.ts` applies the clearance only while the pick still
points at that exact model, and rewrites the `.gitignore` allow-list so exactly those cars' built
GLBs are committed. Then build (`npm run assets -- <car-id>`), commit `public/cars/<car-id>/model.glb`
and push. The current 11 cleared cars and the vetting criteria are in `research/publish-tier.json`.

## Viewer options

The **View** button (cars shown in the site's own viewer) offers orbit or first-person navigation
(drag to look, WASD/arrows, Q/E, Shift, Esc), lighting and background presets, exposure, depth of
field (click the car to focus), ambient occlusion, bloom, vignette, clay and wireframe inspection,
screenshot and fullscreen. Settings persist in the browser. Embedded cars use Sketchfab's own viewer.

## Licences and provenance

- `raw/` and `public/cars/` are gitignored. Third-party models are never committed.
- Every model is credited in the app with its author and licence. The app also shows the
  catalogue's provenance flags, such as an identical mesh under another account or a game-rip
  keyword. **No model here has had its provenance verified** (see RESEARCH.md §1.1). Check each
  one before any public deployment. Liveries are shown as raced, tobacco sponsors included.
- Photos are freely licensed files from Wikimedia Commons (non-free images never pass), shown with
  author, linked licence and a link to the file page. References are the citations of each car's
  Wikipedia article.
- Specs and records are facts from Wikipedia infoboxes; seasons, drivers and titles come from
  [F1DB](https://github.com/f1db/f1db) (CC BY 4.0); descriptions are original or generated from those facts.
