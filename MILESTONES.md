# MILESTONES: F1 car viewer (1950 to today)

A web page with a car selector, a detailed textured 3D model of each car, and its stats.
Background and sources: [RESEARCH.md](RESEARCH.md). This file is the live plan; update it as the
work happens.

Status: `[ ]` todo · `[~]` in progress · `[x]` done · `[-]` dropped

---

## Decisions

| ID | Decision | Status |
|---|---|---|
| D1 | Own three.js viewer. Sketchfab embeds only as temporary placeholders. | **v1**: each car has `kind: glb \| sketchfab`; a `glb` car falls back to its embed until the file is built |
| D2 | Vite + TypeScript + three r187, imperative viewer module; thin UI layer (Preact, or React if preferred) | **v1**: Vite 8, TS 7, three 0.187, no UI framework (a 30-line `h()` helper) |
| D3 | Assets: GLB + `EXT_meshopt_compression` + `KHR_texture_basisu`; liveries as separate KTX2 sets, not `KHR_materials_variants` | **v1**: meshopt + WebP (≤2048 px); KTX2 waits for KTX-Software (not installed) |
| D4 | Order of sourcing options per car: self-made/commissioned → paid model with the seller's written OK for web display → vetted CC0/CC BY → Sketchfab embed | proposed |
| D5 | Non-commercial site; no F1 logos; no "F1" or "Grand Prix" in the site name; credits page. **Tobacco liveries are shown as raced** (user decision 2026-12-08) | proposed, depends on Q1 |
| D6 | One hand-curated JSON per car, seeded from the Wikipedia infobox and F1DB; every field records its source | proposed |
| D7 | SI units internally (mm, kg, cc, kW); metric/imperial toggle in the UI | proposed |
| D8 | GLB contract: metres; +Y up, +Z forward; origin on the ground midway between the axles; node names per RESEARCH §4 | proposed |
| D9 | ~~Each car's asset `kind` is `mesh` or `splat`~~ | **dropped 2026-12-08**: no access to the real cars (RESEARCH §1.8) |

### Open questions (answer in M0)
- **Q1:** Will the site be public, and could it ever make money (ads, donations)? This decides how strict D4 and D5 have to be.
- **Q2:** What is the budget for paid models or commissions (none, roughly $500, or more)?
- **Q3:** How much modelling do you want to do yourself (none, vintage cars only, all of them)?
- **Q4:** How many cars: an MVP of 5, then about 20?

---

## Candidate roster

Sketchfab counts come from the survey on 2026-12-08 and are downloadable models with matching names, unverified (see RESEARCH §1.1).

| # | Car | Year | Why it's on the list | Free (Sketchfab) | Paid found | Likely route |
|---|---|---|---|---|---|---|
| 1 | **Alfa Romeo 158 "Alfetta"** | 1950 | first World Championship car | 0 | — | self-model ★MVP |
| 2 | Mercedes-Benz W196 | 1954 | streamliner and open-wheel bodies | 2 | CGTrader (Monza) | paid/vetted |
| 3 | Maserati 250F | 1957 | classic front-engined car | 0 | CGTrader $129 | paid + OK / self |
| 4 | Cooper T51 | 1959 | mid-engined revolution | 0 | — | self-model |
| 5 | Ferrari 156 "Sharknose" | 1961 | 1.5 L era | 0 | CGTrader | paid + OK / self |
| 6 | Lotus 25 | 1962 | monocoque | 0 | — | self-model |
| 7 | **Lotus 49** | 1967 | Cosworth DFV as a stressed member; first wings | 6 | CGTrader $159, TurboSquid, RenderHub | paid + OK ★MVP |
| 8 | Lotus 72 | 1970 | wedge shape, side radiators | 2 (one is an AC rip) | — | vet / commission |
| 9 | Tyrrell P34 | 1976 | six wheels | 5 | CGTrader $100 (editorial) | vet / paid + OK |
| 10 | Ferrari 312T | 1975 | transverse gearbox | 5 (duplicate meshes) | — | vet carefully |
| 11 | **Lotus 79** | 1978 | ground effect | 1 | — | vet / commission ★MVP |
| 12 | Brabham BT46B | 1978 | fan car | 3 (duplicates) | — | vet carefully |
| 13 | **McLaren MP4/4** | 1988 | turbo era peak | 13 | CGTrader (MP4 1988) | vet / paid ★MVP |
| 14 | Williams FW14B | 1992 | active suspension | 5 (duplicates) | — | vet carefully |
| 15 | Ferrari F2004 | 2004 | V10 peak | 4 | — | vet |
| 16 | Brawn BGP 001 | 2009 | double diffuser | 1 | — | vet |
| 17 | Red Bull RB9 | 2013 | end of the V8 era | 2 (duplicates) | — | vet carefully |
| 18 | Mercedes W11 | 2020 | hybrid era peak | 1 (NC-SA) | — | vet / paid |
| 19 | **Red Bull RB19** | 2023 | ground effect returns | 1 | packs | vet / paid ★MVP |
| 20 | 2026-regulation car | 2026 | active aero; new power units | 20+ | packs | vet / paid |

MVP, one car per era: **Alfa Romeo 158, Lotus 49, Lotus 79, McLaren MP4/4, Red Bull RB19**.

**v1 roster (2026-12-08, built):** 24 cars in [src/data/roster.ts](src/data/roster.ts); model per car in [src/data/picks.json](src/data/picks.json), picked from the full Sketchfab sweep ([research/CATALOG.md](research/CATALOG.md)) by thumbnail review. Changes from the table above: the Lotus 79 is replaced by the **Lotus 78** (no usable 79 model exists); added **Ferrari 375 F1** (1951), **BRM P261** (1964), **Honda RA272** (1965) and **McLaren M23** (1974), which have good models. The Maserati 250F, Ferrari 156 and Lotus 25 have no usable model anywhere and show "No 3D model". 15 cars are marked `glb` (downloaded and built locally, ~43 MB total), 6 are embed-only (view-only on Sketchfab).

---

## M0: Sourcing and decisions (1–2 evenings)
- [ ] Answer Q1–Q4 and lock D1–D8
- [ ] Sourcing sheet for the 5 MVP cars: candidates, licence, provenance evidence (the RESEARCH §1.1 checklist) and cost
- [ ] Email 2–3 sellers (the Lotus 49 and an MP4/4 or RB19 seller) asking permission for a real-time web viewer
- [ ] AI spike: one hour of image-to-3D on an Alfa 158 photo; decide whether AI blockouts are worth using
- [ ] Pick a CC0 studio HDRI on Poly Haven
- [-] Splat spike and museum list (dropped with D9: no access to the real cars)
- [ ] Optional: buy a 1:43 model of the Alfa 158 as modelling reference (photos from every angle, calliper measurements multiplied by the scale)

**Exit:** every MVP car has a route whose licence is clear.

## M1: Viewer core
- [x] Scaffold Vite + TS + three r187
- [~] Shared `GLTFLoader` + `MeshoptDecoder` (KTX2Loader waits for D3's KTX2 step)
- [x] Studio scene: `RoomEnvironment` through PMREM (HDRI later), `NeutralToneMapping`, baked contact shadow, MSAA, OrbitControls with polar and zoom limits, idle turntable, render-on-demand
- [~] `Viewer`: `load()`, `clear()`, `reset()`, `resetView()`, disposal of geometry/materials/textures; auto-fit of arbitrary models (orientation, nose direction, scale to spec length) in `viewer/fit.ts`. `setLivery()`/`focusHotspot()` not yet.
- [~] Stats line (triangles, materials, textures, length); no frame-time HUD yet
- [-] `SplatCar` (dropped with D9)
- [x] Plumbing tested with a synthetic car (`tools/make-test-car.ts`: built along X, nose backwards, in cm) through `build-assets` → meshopt → viewer

**Exit:** switching between two GLBs ten times leaves `renderer.info.memory` flat, and the scene holds 60 fps on a laptop iGPU.

## M2: Asset pipeline
- [ ] Write `docs/glb-contract.md`: units, axes, origin, node names, material slots, hotspot empties
- [ ] Blender bpy normalisation script
- [~] `tools/build-assets.ts` (gltf-transform Node API): drop display plinths/ground planes and stray meshes, scan names for game references, dedup, prune, weld, flatten+join, simplify to 400k tris, WebP ≤2048, meshopt, `public/cars/manifest.json` with content hashes (cache-busting; also how the app knows what's built). No LODs or KTX2 yet.
- [ ] Validator: glTF-Validator plus contract checks (wheelbase vs spec within 1.5%, required nodes, triangle and texture budgets)
- [~] `raw/<car>/<uid>/provenance.json` written by `tools/sketchfab-download.ts` (API metadata, licence, download date, flags)
- [ ] Use ktxcmp to check livery mip legibility, UASTC vs ETC1S

**Exit:** `npm run assets` turns `raw/<car>/` into `public/cars/<car>/` and fails on any contract violation.

## M3: Data pipeline
- [~] TS types in `src/data/types.ts` (infobox, model source, fit); no JSON Schema yet
- [x] `tools/fetch-infobox.ts`: MediaWiki raw wikitext, then `{{Racing car}}` parsing (a hand-rolled parser of about 150 LOC; no wikitext dependency), then a draft JSON. Handle `{{convert}}`, refs, ranges and variants.
- [ ] `tools/f1db-check.ts`: read the F1DB release (SQLite or split JSON), list seasons, entrants, drivers and engines per chassis, derive wins and poles where the entrant ran one chassis, and flag disagreements with the infobox
- [ ] Review the 5 MVP records by hand; write your own prose (no copied Wikipedia text)

**Exit:** 5 reviewed car JSONs, with every field sourced.

## M4: UI shell
- [~] Selector: decade timeline, ←/→ keys, deep links `#/lotus-49`; no thumbnails yet
- [~] Stats panel: headline tiles, spec sheet, drivers, sources with provenance flags; no unit toggle
- [x] Credits per car, plus a site-wide credits dialog
- [ ] Progressive loading: thumbnail first, then LOD2, then the hero model

**Exit:** the MVP roster can be browsed end to end with placeholder or real assets.

## M5: MVP content (5 cars)
- [ ] Alfa Romeo 158 (self-modelled)
- [ ] Lotus 49
- [ ] Lotus 79
- [ ] McLaren MP4/4
- [ ] Red Bull RB19

**Exit:** all five pass M2 validation and M3 review. The MVP can be deployed.

## M6: Showcase features
- [ ] Hotspots from `hs_*` nodes, with text from the car JSON (innovations such as the DFV as a stressed member, ground-effect sidepods)
- [ ] Livery switcher (KTX2 sets loaded on demand), including the 1967 green-and-yellow vs 1968 Gold Leaf Lotus 49
- [ ] Compare mode: ghost overlay aligned at the front axle, or side by side, with dimension lines (length, wheelbase, track)
- [ ] Exploded view (offsets along vectors authored per part)
- [ ] Wheel spin and steering; cockpit camera

**Exit:** every feature works on all MVP cars.

## M7: Performance and mobile
- [ ] Pick the LOD by screen-space size and device tier; texture budget per tier
- [ ] Preload the next and previous cars; immutable hashed asset URLs
- [ ] Measure on a real phone and fix the worst offender

**Exit:** budgets in RESEARCH §4 are met on the target devices.

## M8: Deploy (if Q1 = public)
- [~] GitHub Pages via Actions (`.github/workflows/pages.yml`), repo made public 2026-12-08. Embeds only: third-party models are never deployed; a model ships only when it is cleared and committed on purpose (`cleared` in picks.json + a `.gitignore` negation). Asset CDN/cache headers later.
- [ ] Turntable thumbnails and OG images rendered headlessly (Playwright)
- [ ] Accessibility: keyboard selector, `prefers-reduced-motion` stops the auto-rotate

## M9: Roster expansion
- [x] 2026-12-09: **244 cars** (24 curated + 220 generated). Pipeline: `wiki-cars.ts` (732 F1 car articles with an infobox) → `sketchfab-catalog.ts --extra` (targeted search per car, two passes) → `match-cars.ts` (maker + chassis code + year) → thumbnail review (`review-sheets.ts`, decisions pinned by uid in `research/review.json`) → `extend-roster.ts` → infobox, picks, download, build.
- [ ] Retry the 51 second-pass queries that Sketchfab rate-limited, and re-run the first targeted pass: about 190 non-pick candidates were lost to a resume bug (fixed) before matching.
- [ ] Hand-written blurbs for generated cars (they currently get an infobox summary).
- [ ] Hotspots per car

---

## Risks

| ID | Risk | Mitigation |
|---|---|---|
| R1 | Free models are rips or relicensed (the survey found duplicate meshes under different licences) | provenance checklist; prefer self-made or permitted models |
| R2 | Sketchfab policy changes under KitBash | archive downloads with licence evidence; nothing depends on Sketchfab at runtime except optional embeds |
| R3 | Modern cars take 120–250 h each to model | buy with permission or commission; keep the modern count small |
| R4 | Per-car stats are ambiguous (variants aggregated; F1DB has no chassis on results) | every field sourced; "variant" field; disagreements shown, not hidden |
| R5 | Mobile memory with 2k–4k liveries | per-tier textures; KTX2; dispose on switch |
| R6 | Trademark or tobacco complaint | credits page; each car can be disabled with one flag. Tobacco liveries stay as raced (user decision 2026-12-08) |
| R7 | ~~Splat cars look inconsistent next to mesh cars~~ | n/a: splats dropped |

## Progress log
- 2026-12-08: Research done (RESEARCH.md). Sketchfab survey script and results saved under `tools/` and `research/` (no git repo yet).
- 2026-12-08: Gaussian splats evaluated (RESEARCH §1.8). Added D9, an M0 spike, M1 `SplatCar` and R7.
- 2026-12-08: No access to the real cars, so D9, the splat spike, `SplatCar` and R7 are dropped. The 1950s and 60s gap stays with self-modelling or paid models with the seller's permission. Added an optional scale-model reference item to M0.
- 2026-12-08: **v1 built.** Full Sketchfab sweep: 1,912 models, 1,324 whole F1 cars, 654 downloadable, 107 sharing an identical mesh with another account (66 under a different licence); see research/CATALOG.md. Viewer, timeline, stats panel, credits, infobox pipeline, download + asset tools. Downloads wait for a Sketchfab API token.
- 2026-12-08: Downloaded and built the 15 `glb` cars (≈390 MB raw → ≈43 MB; MP4/4 3.5M tris/106 MB → 400k/2.4 MB). All checked in the viewer: orientation and scale OK after two pipeline fixes, a turntable disc under the MP4/4 and four stray meshes in the P34. **The P34 file contains a material named `2021_Lamborghini_Essenza_SCV12_CSR2_Coloured`** (CSR Racing 2, a mobile game): flagged `game-asset-names`. Mobile layout fixed (timeline no longer scrolls the page; sticky on narrow screens). Project moved to `D:\f13d`; private repo github.com/borosbence2/open-wheel-archive created and pushed (user authorised commits and pushes for this project).
- 2026-12-08: Deployed to GitHub Pages (repo made public by the user's choice; Pages on a private repo needs a paid plan). The public site shows Sketchfab embeds for every car; `tools/manifest.ts` runs in every build so CI only lists committed models.
- 2026-12-08: Decision: tobacco liveries are fine to present as raced. Dropped the `tobacco-livery` flag and the blanking plan (D5, M6, R6).
- 2026-12-09: Roster expanded to 244 cars from the whole catalogue (user: "use whatever we can"). Review rejected 23 false or junk matches (anime figures for "RAM 02", a champagne bucket for "BAR 005", road cars for MP4/12 and SF90, untextured meshes, a Minecraft/LEGO/diecast-box set) and swapped 11 to better runner-ups. Search box and per-decade counts added for the long timeline.
- 2026-12-09: Started the next round (user: publish a vetted tier, timeline thumbnails, F1DB data, Sketchfab-style viewer options). Vetting done: 11 cars pass (research/publish-tier.json); new scanner signals for Real Racing / Asphalt rips and re-uploads (32 cars now flagged). Not yet done: the 'cleared' publish mechanism and committing those 11 GLBs, thumbnails on timeline cards, F1DB drivers/seasons + champions filter, infobox '{{F1|year}}' rendering fix, viewer options (first-person navigation, depth of field, AO, bloom, inspect, screenshot, fullscreen). Also reject the MCL39 pick (concept car, wrong car).
- 2026-12-09: **Public site now shows the site's own viewer for 11 vetted cars** (cleared in src/data/cleared.json; licence link and a changes note in each credit, as CC BY asks). Timeline cards show Sketchfab preview thumbnails. F1DB joined for 239/244 cars (seasons, entrants, drivers, titles; shared-season titles marked with an asterisk); 'Title winners' filter (50 cars). Infobox `{{F1|year}}` now renders as the year. Viewer options: orbit/first-person navigation, lighting and background presets, exposure, depth of field (click to focus), GTAO, bloom, vignette, clay/wireframe, screenshot, fullscreen. MCL39 pick replaced (the old one was a concept car).
- 2026-12-09: More information per car: up to 6 freely licensed Wikimedia Commons photos (lead image, Wikidata P18, Commons category) with author/licence/source credit and a lightbox; references from each Wikipedia article's citations (2,419 across 240 cars); links to Wikipedia, Wikidata, Commons, F1DB and the Sketchfab model. Wikimedia rate-limits per IP: tools/fetch-media.ts waits 1.5 s between requests, honours Retry-After and resumes from raw/media-cache.json.
