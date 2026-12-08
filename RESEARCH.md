# F1 car viewer: asset, data and stack research

Researched 2026-12-08. Scope: where to get detailed, textured 3D meshes of F1 cars from 1950 to
today for a browser viewer, where the stats come from, and what the rendering stack and asset
pipeline should be. The licence notes are practical observations, **not legal advice**.

---

## 0. Summary

1. **No single library covers 1950 to today with clean licences.** Every route trades cost,
   coverage, quality and licence certainty against each other, so sourcing has to be decided
   car by car.
2. **Sketchfab's free F1 inventory is large from the 1970s on, but you can't trust its licence
   labels.** My survey found the same mesh (identical face count) uploaded by 2–3 different
   accounts under different licences for several cars. One upload is titled "AC - lotus 72d"
   (Assetto Corsa). Treat every free F1 model as unverified until you have checked its
   provenance (§1.1).
3. **There are almost no models of 1950s and early-60s cars anywhere.** Sketchfab returned 0 downloadable matches for
   the Alfa Romeo 158, Maserati 250F, Cooper T51 and Ferrari 156. Paid models exist for some of them
   (CGTrader: Maserati 250F at $129, Lotus 49 at $159, Ferrari 156, Tyrrell P34 at $100), but standard
   marketplace licences forbid shipping a file the user can extract, and that is exactly what a
   browser viewer does (§1.2).
4. **The cars with the fewest models are also the cheapest to model yourself.** A 1950s car is a smooth body
   with four wheels, with no multi-element wings or bargeboards.
5. **Stats data is well covered.** Wikipedia's `{{Racing car}}` infobox has nearly every stat
   field you need (checked on Lotus 49). F1DB (CC BY 4.0, v2026.23.0 from 6 Dec 2026) links chassis to season, entrant, drivers and
   engine. However, F1DB race results carry no chassis ID, so per-car records (wins, poles) have
   to come from Wikipedia or be derived (§3).
6. **Stack:** Vite + TypeScript + three.js r187, GLB files with `EXT_meshopt_compression` and
   `KHR_texture_basisu`, built by a gltf-transform 4.5 pipeline. Liveries ship as separate
   KTX2 sets rather than `KHR_materials_variants` (§4).
7. **Recommendation:** build your own three.js viewer and source each car through a fixed order of
   options (§1.9). Use Sketchfab embeds only to fill gaps temporarily.
8. **Gaussian splats of real cars** (§1.8) are dropped because there is no access to the cars. They would only have
   complemented the mesh path for the 1950s and 60s anyway (lighting baked in, glossy paint hard to capture, no
   parts). The useful leftover: buy a scale model as modelling reference for the self-modelled cars.

---

## 1. Mesh sources

### 1.1 Sketchfab (free CC downloads, Download API, Viewer API embeds)

**Platform status**
- Epic sold Sketchfab and ArtStation to **KitBash** (parent of KitBash3D/Greyscalegorilla);
  announced 10 Aug 2026 ([Epic](https://www.epicgames.com/site/en-US/news/kitbash-acquires-artstation-and-sketchfab),
  [Sketchfab blog](https://sketchfab.com/blogs/community/kitbash-acquires-sketchfab-and-artstation)).
  Roadmap and policy changes are undisclosed ([gamedev.net](https://gamedev.net/news/epic-games-sells-artstation-and-sketchfab-to-kitbash-r5050/)).
- The paid store moved to Fab. Only CC BY and Standard-licensed models were eligible to migrate;
  CC BY-SA and Editorial models were not ([fabbaloo](https://www.fabbaloo.com/news/epic-games-phases-out-sketchfab-in-2025-launches-unified-fab-marketplace),
  [80.lv](https://80.lv/articles/historians-are-concerned-about-epic-games-sketchfab-to-fab-migration)).
- In Oct 2024 Sketchfab said it would support its download, viewer and data APIs "for the
  foreseeable future" ([Sketchfab, 22 Oct 2024](https://sketchfab.com/blogs/community/sketchfab-update-what-you-need-to-know-now-that-fabs-live/)).
  A 2026 guide reports that free CC downloads and the Download API still worked in Sept 2026, and that
  new Terms of Use took effect on 27 Oct 2026 ([cinevva](https://app.cinevva.com/guides/sketchfab-polyhaven-kenney),
  [blendedboris](https://blendedboris.com/our-blog/tpost/sketchfab-terms-of-use)). Both are
  secondary sources, and I didn't read the new terms.
- **Risk:** the platform has a new owner and its policies may change. Whatever you use, download it once and
  archive it with evidence of its licence (the API metadata JSON plus a screenshot of the page). Never hotlink.

**Survey.** Script in [tools/sketchfab_survey.py](tools/sketchfab_survey.py), raw results in
[research/sketchfab-survey-2026-12-08.json](research/sketchfab-survey-2026-12-08.json). It queries the public
`/v3/search` endpoint, takes the top 24 results by likes per query, and keeps only results whose names match the car.

| Car | Year | Downloadable matches | Notes |
|---|---|---|---|
| Alfa Romeo 158 | 1950 | 0 | 1 view-only |
| Mercedes W196 | 1954 | 2 (CC BY) | 377k faces; the other is the 300 SLR sports car |
| Maserati 250F | 1954 | 0 | 1 view-only |
| Cooper T51 | 1959 | 0 | 1 view-only |
| Ferrari 156 "Sharknose" | 1961 | 0 | none |
| Lotus 25 | 1962 | 0 | only an NC-ND scan of a different Lotus |
| Lotus 49 | 1967 | 6 | two near-identical ~1.78M-face meshes from different accounts (CC BY vs CC BY-NC) |
| Lotus 72 | 1970 | 2 | one titled "AC - lotus 72d" (an Assetto Corsa rip) |
| Tyrrell P34 | 1976 | 5 | |
| Ferrari 312T | 1975 | 5 | **same 74,387-face mesh from 3 accounts**, as CC BY and CC BY-NC-SA |
| Lotus 79 | 1978 | 1 | |
| Brabham BT46B | 1978 | 3 | same 126,425-face mesh from 2 accounts |
| McLaren MP4/4 | 1988 | 13 | |
| Williams FW14B | 1992 | 5 | same 56,835-face mesh from 2 accounts |
| Ferrari F2004 | 2004 | 4 | |
| Brawn BGP 001 | 2009 | 1 | |
| Red Bull RB9 | 2013 | 2 | same 41,007-face mesh from 3 accounts |
| Mercedes W11 | 2020 | 1 | CC BY-NC-SA |
| Red Bull RB19 | 2023 | 1 | |
| 2026-regulation cars | 2026 | 20+ | full grids already uploaded |

What the survey shows:
- **The licence labels are not evidence of who made the model.** When one mesh appears under several accounts with
  different licences, at most one of those uploads can be the author's. One account alone made 71 of
  the hits in every era, all labelled CC BY, and shares exact meshes with other accounts.
- Face counts range from about 30k to 3.5M. Expect to retopologise or decimate and rebake materials whatever the source.
- Free models cover the 1970s to today; the 1950s and 60s are effectively empty.

**Provenance checklist for a free model** (all must pass):
- The uploader's portfolio looks like an artist's work: work-in-progress shots, wireframes, consistent style, and other
  original non-F1 work. It should not be a complete grid uploaded across every era.
- No other upload has the same face or vertex count (search by name and compare `faceCount`).
- Nothing in the title, tags, description or texture filenames refers to a game (AC, rFactor, F1 20xx, GT,
  `*_livery_dds`, game-style texture atlases).
- The licence is CC0 or CC BY. CC BY-ND forbids editing the livery, which blocks blanking tobacco logos. CC BY-NC
  is acceptable only if the site stays non-commercial.
- Record the author, URL, licence, download date and your changes on the credits page; CC BY requires attribution.

**Embed route (Viewer API).** You can iframe any public model whose author allows embedding,
including view-only models (for example the Alfa 158, 250F and Cooper T51 ones). A JS API controls the
camera, annotations and materials ([Viewer API](https://sketchfab.com/developers/viewer),
[functions](https://sketchfab.com/developers/viewer/functions)). Some embed options depend on the
paid plan ([help](https://help.sketchfab.com/en/articles/16152734)).
- Pros: no file distribution (the author opted into embedding), zero asset cost, quick.
- Cons: inconsistent scale, lighting and quality between cars; Sketchfab branding; no compare mode or
  custom rendering; a model can disappear at any time; and the embedded model may itself be a rip.
- Use it only as a temporary placeholder for cars you have no asset for yet.

### 1.2 Paid marketplaces (CGTrader, TurboSquid, Fab, RenderHub)

Found today: CGTrader [Lotus 49 1967–70](https://www.cgtrader.com/3d-models/car/racing-car/lotus-49-1967-1970-vray) ($159, RF),
[Lotus 49C](https://www.cgtrader.com/3d-models/car/racing-car/lotus-49c),
[Maserati 250F 1954–60](https://www.cgtrader.com/3d-models/car/racing-car/maserati-250f-1954-1960-grand-prix) ($129, RF),
[Ferrari 156 1961](https://www.cgtrader.com/3d-models/car/sport-car/ferrari-f1-156-1961),
[Tyrrell P34](https://www.cgtrader.com/3d-models/car/sport-car/tyrrell-p34-six-wheeler-formula-1) ($100, editorial, "no-AI"),
[McLaren MP4 1988](https://www.cgtrader.com/3d-models/car/racing-car/mclaren-mp4-1988),
[Mercedes W196 Monza 1954](https://www.cgtrader.com/3d-models/car/racing-car/mercedez-w196-monza-1954);
TurboSquid [Lotus 49 Jim Clark](https://www.turbosquid.com/3d-models/lotus-49-jim-clark-model-2643805) (labelled with a Ford licence);
RenderHub [Lotus 49 1967](https://www.renderhub.com/bug-irl/lotus-49-1967); 2025 and 2026 full-grid packs on CGTrader.
Watch for AI-generated listings: one $2 "McLaren MP4" listing says it was made with AI tools.

**The licence problem:**
- CGTrader royalty-free: you may use a model if it is incorporated so that a third party "cannot retrieve it
  on its own" ([CGTrader help](https://help.cgtrader.com/hc/en-us/articles/360015193418-What-is-the-difference-between-Royalty-Free-and-Editorial-licenses),
  [subscription policy](https://www.cgtrader.com/pages/subscription-fair-use-policy)). Any GLB the browser fetches
  can be retrieved, and obfuscating it doesn't change that.
- TurboSquid: redistributing the files is prohibited unless they are inside a "Creation" users cannot extract them from.
  Trademark and trade-dress rights are **not** licensed, and most branded cars are labelled **Editorial Use Only**
  ([licence](https://www.turbosquid.com/licensing), [FAQ](https://www.turbosquid.com/help/en/articles/9937423-royalty-free-license-faq),
  [brands](https://www.turbosquid.com/help/en/articles/9937426-associated-brands-information)).
- Fab Standard licence: I did not verify its terms for web delivery. Check them before buying.
- **Workaround:** ask the seller in writing: *"May I show this model in a non-commercial, browser-based real-time
  viewer, served as compressed glTF?"* Solo artists often agree or sell a custom licence. Keep the reply.
- These are usually render-oriented models (V-Ray, subdivision surfaces, non-PBR shaders). Budget time to apply
  subdivision, decimate and bake to metallic-roughness PBR.

### 1.3 Game rips and sim mods: ruled out
Assetto Corsa and rFactor mods, Codemasters/EA F1 games and Gran Turismo assets are someone else's copyright.
F1's rights holder has had unlicensed F1 mods removed
([PC Gamer](https://www.pcgamer.com/uk/unlicensed-formula-1-mods-ordered-to-be-removed)). In 2025 a Steam game
was taken down after someone else claimed the car models it had sourced from Sketchfab
([GamingOnLinux](https://www.gamingonlinux.com/2025/07/old-school-rally-gets-hit-with-a-dmca-and-taken-down-from-steam)).
Free models can carry a hidden claim like this.

### 1.4 CAD libraries (GrabCAD and similar)
GrabCAD's site terms allow non-commercial use, and commercial use needs the creator's permission
([terms](https://grabcad.com/terms), [help](https://help.grabcad.com/article/246-how-can-models-be-used-and-shared)).
Most F1 models there are student concept cars in the 2022 regulations: CAD solids with no textures. They are useful as
references at most.

### 1.5 Museum and photogrammetry scans
Almost no public scans of F1 cars exist. The Revs Institute scans its collection, but the scans aren't public
([Hexagon](https://hexagon.com/resources/resource-library/car-museum-preserves-automotive-history-with-3d-scanning)).
Scanning yourself is impractical: glossy paint and chrome, a hands-off policy, and photography or scanning rules that
need the museum's permission. A scan could work for one car you have special access to, but it isn't a general route.

### 1.6 AI image-to-3D (Rodin, Tripo, Meshy, Hunyuan3D, TRELLIS.2)
- 2026 comparisons agree that no tool wins everywhere. Reviewers call the output a base mesh to refine, and textures
  have lighting baked in ([fuser](https://fuser.studio/articles/best-ai-3d-model-generators),
  [arcframe](https://arcframe.ai/blog/best-image-to-3d-ai-models-compared),
  [blenderai](https://blenderai.org/compare/best-image-to-3d-ai)). None of the reviews tested thin parts.
  For F1 that is exactly where they will fail: wing elements, endplates, wishbones, halo, mirrors and lettering on the livery.
- **Licence traps:** the Hunyuan3D 2.0 and 2.1 community licences **exclude the EU, UK and South Korea**
  ([licence](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE)), which matters if you are in the EU.
  TRELLIS.2 is MIT-licensed, but reportedly depends on NVIDIA libraries licensed for research only (single secondary source).
  Some marketplace licences (for example the P34 above) forbid feeding the model to AI.
- **Verdict:** not suitable for hero assets. At most, a blockout for a 1950s body. Worth a one-hour test on an
  Alfa 158 photo during M0.

### 1.7 Self-modelling or commissioning
- **References:** Wikimedia Commons photos (licence per file); blueprint sites (reference only, since the drawings
  are copyrighted); photos of 1:18 and 1:43 scale models; infobox dimensions (wheelbase, track) to fix scale.
- **Rough effort for one hero web asset including UVs and textures (my estimate, not measured):** 1950s–60s
  30–60 h, 1970s–80s 60–100 h, modern cars 120–250 h. For commissions, get quotes; the price depends on detail
  level and whether the artist does the liveries.
- **Free CC0 supporting assets:** Poly Haven HDRIs for studio lighting, ambientCG and Poly Haven materials
  (rubber, carbon weave, brushed aluminium, leather).
- **Optional side project:** ADA Surface. Vintage bodywork (smooth G2 cigar shapes, symmetric about Y = 0) suits
  patch-based Class-A surfacing well. The path would be: curves from a blueprint, then ADA, then IGES, then tessellate
  with OCCT (already in ADA's validation venv), then glTF. It's fun, but keep it off the critical path.

### 1.8 Gaussian splats (capturing real cars)

Added 2026-12-08 after the first pass. **Status: dropped. There is no access to the real cars**, so the decision
(D9 in MILESTONES) is dropped. The analysis is kept below in case access turns up later.

**A fallback that needs no access: scale models.** You could splat or photograph a 1:18 model at home, which gives
controlled, consistent lighting and full 360° coverage. That fixes the baked-lighting and coverage problems, but the
others remain (no parts, one livery, glossy paint), and close up it looks like a scale model (thick decals,
simplified suspension).
- High-end 1:18 vintage F1 models are expensive. CMC: Ferrari 156 Sharknose about $440–650, Maserati 250F about
  $480–720 asking, Mercedes W196 monoposto about $320
  ([modelcar price guide](https://priceguide.modelcar.com/modelcars/cmc?page=6),
  [eBay](https://www.ebay.com/itm/145257578304)). CMR also makes a cheaper 1:18 Ferrari 156
  ([eBay](https://www.ebay.com/p/17036102958)). I didn't find a CMC Alfa 158.
- IP is less clear than with your own capture of a real car. The model maker's sculpt plus licensed decals is
  someone else's product. In the US, *Meshwerks v. Toyota* (10th Cir. 2008) held that faithful digital replicas of
  cars lacked originality, but that says nothing about EU law.
- **Better use of a scale model:** as **modelling reference** for the self-modelled vintage cars, with photos from
  every angle and calliper measurements multiplied by the scale. A cheap 1:43 model is enough for that.

**Why splats fit this project.** A splat captures a real car photorealistically, including thin parts (wishbones,
mesh grilles, wire wheels) and patina, with no modelling time. The cars with no meshes, from the 1950s and 60s,
are the ones sitting in museums and running at historic events. It's also the cleanest licence position: you own
your own capture. What stands in the way is access and permission (museum photography rules, the car owner's OK),
and IP layers 2–5 in §2 still apply.

**What splats can't do here:**
1. **Lighting is baked in.** Each car keeps the venue's spotlights, so a consistent studio look across the roster
   is gone. Relightable 3DGS is still research (ROS-GS, R3GW, NeAR at CVPR 2026, GS-PI)
   ([NeAR](https://openaccess.thecvf.com/content/CVPR2026/papers/Li_NeAR_Coupled_Neural_Asset_Renderer_Stack_CVPR_2026_paper.pdf),
   [ROS-GS](https://orca.cardiff.ac.uk/id/eprint/187960/1/ROS-GS.pdf)).
2. **Glossy paint and chrome are the classic failure case.** View-dependent reflections cause floaters and
   "mirror-world" geometry inside the body, and SH degree 3 can't hold sharp reflections. Car-GS targets exactly
   this problem ([arXiv 2501.11020](https://arxiv.org/html/2501.11020v1)), and glossy-object papers move to 2DGS with
   deferred shading ([Spec-Gloss Surfels](https://arxiv.org/html/2510.02069v1)). On the capture side: diffuse or
   overcast light and many views. Cross-polarisation is the usual photogrammetry trick, but I found no evidence on
   how well it works for splats.
3. **Coverage.** Museum cars stand against walls and behind ropes, and they sit low. The underside, the inside faces
   of the wheels and the cockpit tend to end up as holes, and top-down views need a pole.
4. **No structure.** There are no parts, so no exploded view, no livery switching (you get whatever livery the
   exhibit wears, and museum cars are often restored, rebuilt or replicas), and no wheel spin. Hotspots need
   hand-placed 3D anchors. Compare mode still works once the splat is scaled to the spec wheelbase.
5. **Size.** Splat counts are my estimate; the compression ratios come from PlayCanvas. Raw PLY with SH3 is about
   248 B per splat, so 1M splats is about 250 MB. SOG files are ~15–20× smaller than PLY
   ([PlayCanvas](https://blog.playcanvas.com/playcanvas-open-sources-sog-format-for-gaussian-splatting/)), and SPZ is
   ~10× smaller ([formats](https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/)). A cleaned-up car
   of 0.3–1M splats would therefore be roughly 4–17 MB, about the same as the mesh budget. On phones, per-frame
   sorting is the cost, so cap the splat count per device tier.

**Stack fit**
- **Spark** (`@sparkjsdev/spark` 2.4.0, Oct 2026; World Labs, MIT) is three.js-native. It reads PLY, SPZ, SPLAT,
  KSPLAT and SOG, renders splats in the same `render(scene, camera)` call as meshes, and gained LoD and streaming in
  2.0 ([repo](https://github.com/sparkjsdev/spark), [2.0 post](https://worldlabs.ai/blog/spark-2.0)). It fits D2 without
  changing engine. Mesh overlays such as the ground, dimension lines and hotspot markers composite in; expect edge
  artifacts where a mesh intersects splats.
- **PlayCanvas** (engine 2.24.3; SuperSplat editor; `@playcanvas/splat-transform` 3.13.1 CLI) has the best tooling
  for cleaning, cropping and converting to SOG. Use SuperSplat as the editor even if three.js and Spark render.
- **glTF:** `KHR_gaussian_splatting` was reportedly ratified around Sept 2026
  ([Khronos RC announcement](https://www.khronos.org/news/press/gltf-gaussian-splatting-press-release),
  [radiancefields](https://radiancefields.com/platforms/the-khronos-group); secondary source for the ratification). The SPZ
  compression child extension goes through ratification separately
  ([PR #2531](https://github.com/KhronosGroup/glTF/pull/2531)). I didn't check whether three.js `GLTFLoader` supports
  it, so ship SOG or SPZ files directly for now.
- **Training:** Postshot, Brush (open source), nerfstudio/gsplat, or phone apps (Scaniverse, Polycam, KIRI). Check
  each app's terms on who owns the output.

**Combine both.** The same photo set gives a splat for display *and* a photogrammetry mesh (RealityScan or similar).
Use the mesh as an invisible proxy for the contact shadow, hotspot anchors and the wheelbase scale check. Above all,
it's accurate reference geometry for self-modelling the vintage cars (§1.7). One museum visit can feed both
pipelines.

**Verdict:** splats complement the mesh path but don't replace it. They are a strong option for the cars from the
1950s and 60s **if** you can get to the real cars. Before planning museum trips, test it on any glossy car you can
reach: does clearcoat survive, how big is the file after cleanup, and what frame rate does a phone get?

### 1.9 Sourcing matrix

| Route | 1950–66 | 1967–2005 | 2006–now | Quality | Licence certainty | Cost |
|---|---|---|---|---|---|---|
| Self-model | ✅ easiest era | ⚠️ medium | ❌ very slow | consistent | ✅ yours | time |
| Commission | ✅ | ✅ | ⚠️ expensive | consistent if same artist | ✅ in contract | $$$ |
| Paid model + seller's written OK | ⚠️ some | ✅ many | ✅ packs | varies, render-oriented | ✅ once permission is in writing | $–$$ |
| Sketchfab CC0/CC BY after vetting | ❌ | ✅ many candidates | ✅ | varies | ⚠️ usually unprovable | free |
| Sketchfab embed | ⚠️ a few view-only | ✅ | ✅ | inconsistent | ✅ for display | free |
| ~~Own splat capture~~ (no access) | ✅ if museum or event access | ⚠️ few accessible cars | ⚠️ show cars only | photoreal, baked light, gloss artifacts | ✅ yours (plus venue or owner OK) | travel + time |
| AI image-to-3D | ⚠️ blockout only | ❌ | ❌ | poor on thin parts | ⚠️ tool licence | low |
| Game rips | — | — | — | — | ❌ | — |

**Order of preference per car (by licence certainty):** (1) self-made or commissioned; (2) paid model with the
seller's written OK for web display; (3) a free model that passes every provenance check; (4) a Sketchfab embed as a
temporary placeholder. (Own splat captures would have been a separate option, but they are dropped because there is
no access to the cars; see §1.8.)

---

## 2. IP layers (not legal advice)

1. **Copyright in the mesh file** belongs to the artist and is governed by the licence (§1).
2. **Car design and trade dress.** Some manufacturers enforce these (TurboSquid cites Honda; Ferrari is known for
   it). The risk is low for a non-commercial educational site, and higher if the site makes money.
3. **Team and sponsor trademarks on liveries**, for example Lotus, Ferrari, McLaren, Goodyear and Pirelli sidewall
   lettering. Ship cars "period-correct, minus anything risky".
4. **F1's own marks.** FORMULA 1, F1, GRAND PRIX, F1 GRAND PRIX and the logos belong to Formula One Licensing BV
   ([legal notices](https://formula1.com/en/toolbar/legal-notices.html)). F1's guidelines take a more relaxed
   approach to fans acting without a "materially commercial" purpose, but word marks may be used only descriptively,
   not as nouns or in the possessive ([guidelines](https://www.formula1.com/en/toolbar/guidelines.html)).
   So: no F1 logos, and no "F1" or "Grand Prix" in the site's name.
5. **Tobacco liveries** (Gold Leaf, JPS, Marlboro, Rothmans, West, Mild Seven). In 1990 Philip Morris made Namco
   remove Marlboro branding from arcade racers ([Time Extension](https://timeextension.com/features/flashback-super-monaco-gp-and-the-infamous-marlbobo-lawsuit)).
   Teams themselves ran altered liveries where bans applied ([tobaccotactics](https://tobaccotactics.org/article/motorsport-sponsorship/)).
   I found no clear ruling on historical depictions under the EU Tobacco Advertising Directive. **Default: blank
   the tobacco branding** or use a barcode-style livery, and say so in the credits.
6. **Monetisation changes all of the above.** Ads or donations make the site commercial. Editorial-only models then
   become unusable, and F1's "fan" latitude no longer applies.

Data: facts aren't copyrightable, but Wikipedia's prose is CC BY-SA 4.0, so write your own descriptions.
F1DB is CC BY 4.0, which needs attribution and a link to the licence.

---

## 3. Stats and data sources

### 3.1 Wikipedia `{{Racing car}}` infobox (primary source for per-car stats)
I checked the Lotus 49 article (raw wikitext via `index.php?title=…&action=raw`). Its infobox fields are:
`name, image, caption, constructor, designer, predecessor, successor, entrants, drivers, chassis,
front_suspension, rear_suspension, wheelbase, track, engine_name, capacity, configuration, aspiration,
engine_position, power, gearbox_name, gears, transmission_type, fuel, tyres, weight, debut, races, wins,
poles, fastest_laps, podiums, constructors_championships, drivers_championships`.

Gotchas:
- `{{convert|2413|mm|…}}` templates and `<ref>` tags need stripping.
- Values can be ranges ("420-440 hp @ 9,000-10,000 rpm") or mixed units, as in the `track` field.
- Variants are aggregated: the Lotus 49 article covers the 49, 49B, 49C and 49T together.
- The template is called `{{Racing car}}`, a redirect to `{{Infobox racing car}}`.

### 3.2 F1DB (cross-checks; chassis, season and driver links)
- [github.com/f1db/f1db](https://github.com/f1db/f1db), CC BY 4.0, latest release **v2026.23.0 (2026-12-06)**.
  Formats: CSV, JSON, split JSON, SQL dumps (MySQL, PostgreSQL, SQLite) and a SQLite database.
- From the schema (`src/schema/current/single/f1db.schema.json`):
  - `Chassis {id, constructorId, name, fullName}`
  - `Engine {id, engineManufacturerId, name, fullName, capacity, configuration, aspiration}`. Configuration is an
    enum such as V8, V10, V12, F12, H16 or W12. Aspiration is one of NATURALLY_ASPIRATED, SUPERCHARGED,
    TURBOCHARGED or TURBOCHARGED_HYBRID.
  - `SeasonEntrantConstructor {constructorId, engineManufacturerId, chassis[], engines[], tyreManufacturers[], drivers[]}`
  - `SeasonEntrantDriver {driverId, rounds, …}`
- **Limitation:** `RaceResult` has `constructorId`, `engineManufacturerId` and `tyreManufacturerId` but **no
  chassisId**. You can derive per-car wins and poles only when an entrant ran a single chassis that season.
  Otherwise use the Wikipedia infobox numbers, and flag any disagreement between the two.
- There are no technical specs such as power, weight or wheelbase.

### 3.3 Other sources
- **Jolpica-F1**, the Ergast successor: `https://api.jolpi.ca/ergast/f1/`, limited to 4 req/s burst and 500 req/h
  without authentication ([rate limits](https://github.com/jolpica/jolpica-f1/blob/main/docs/rate_limits.md)). It has
  no chassis data. A static site doesn't need it, since F1DB is a better build-time input.
- **Wikidata:** QIDs for cross-linking, and Commons images via P18. It has few specs.
- **Wikimedia Commons:** period photos for the UI, with attribution per file.
- **OpenF1** (2023+ telemetry): out of scope; a possible later "lap telemetry" feature for modern cars.

---

## 4. Rendering stack and asset pipeline

Versions on npm today: `three` 0.187.0, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9,
`@google/model-viewer` 4.4.0, `@gltf-transform/cli` 4.5.1, `@babylonjs/core` 9.39.0, `meshoptimizer` 1.3.0.
KTX-Software is at v4.4.2.

| Option | Pros | Cons |
|---|---|---|
| `<model-viewer>` | ships in a day; hotspots, AR and `KHR_materials_variants` built in | no compare mode, no custom post-processing, limited scene control |
| Babylon.js | batteries included | heavy; not your ecosystem |
| **three.js (imperative)** | full control; you already use it in ADA Studio | you build the UI glue |
| three.js + R3F/drei | fast UI composition | adds React and R3F; your bias is toward fewer dependencies |

**Recommendation:** three.js imperative viewer module plus a thin UI layer (Preact, or React if you prefer),
built with Vite and TypeScript.

Renderer notes:
- Start with `WebGLRenderer`, since the post-processing ecosystem (GTAO, N8AO, pmndrs/postprocessing) targets it.
  Keep the viewer behind an interface so `WebGPURenderer` with TSL can replace it later. I didn't check the current
  feature parity between the two.
- **Loaders:** `GLTFLoader`, `MeshoptDecoder`, and `KTX2Loader` with the transcoder in a worker. Create them once
  and reuse them across car switches.
- **Materials:**
  - Paint: `MeshPhysicalMaterial` with clearcoat (`KHR_materials_clearcoat`).
  - Carbon: `KHR_materials_anisotropy` plus clearcoat.
  - Tyres: rough rubber with sidewall lettering in a decal or texture (blank or period-correct; see §2).
  - Avoid transmission on visors and screens. It costs an extra pass, so use alpha instead.
- **Lighting and output:**
  - Lighting: a Poly Haven studio HDRI through PMREM.
  - Tone mapping: `NeutralToneMapping` (Khronos PBR Neutral), which keeps livery colours accurate; AgX is the
    alternative.
  - Shadows: a baked contact shadow per car plus an optional GTAO pass.
  - Anti-aliasing: MSAA.
- **Liveries:** three.js doesn't support `KHR_materials_variants` natively. You have to process it by hand
  ([GLTFLoader docs](https://threejs.org/docs/examples/en/loaders/GLTFLoader.html)) or use
  [three-gltf-extensions](https://npmjs.com/package/three-gltf-extensions). Variants also put every livery in the
  same GLB, so every user downloads all of them. **Ship liveries as separate KTX2 texture sets keyed in the car JSON
  and load them on demand.**

**Asset pipeline:**
1. **Blender normalisation (bpy script):**
   - Apply transforms; units in metres; glTF axes (+Y up, +Z forward).
   - Origin on the ground plane, centred laterally and midway between the axles.
   - Rename nodes to the contract: `body`, `wing_front`, `wing_rear`, `floor`, `engine_cover`,
     `wheel_FL/FR/RL/RR` (pivot at the hub; the P34 uses `wheel_FL1/FL2…`), `steering_wheel`, `halo`, `driver`,
     plus `hs_<id>` empties for hotspots.
   - Merge into a few materials and bake to metallic-roughness.
2. **gltf-transform (Node API, in the repo):**
   - `dedup`, `prune`, `weld`, `simplify` for the LODs, `resize`.
   - KTX2: UASTC for livery albedo and normal maps (so lettering stays legible), ETC1S for ORM.
   - meshopt compression ([gltf-transform](https://gltf-transform.dev/)).
3. **Validation:**
   - Khronos glTF-Validator.
   - Contract checks: the wheelbase measured from wheel node positions is within 1.5% of the spec; required nodes
     exist; triangle and texture budgets hold.
   - Use ktxcmp to compare UASTC and ETC1S legibility of livery mips at viewing distance.
4. **Starting budgets (tune after measuring in M1):** hero LOD 150–400k triangles and ≤ ~12 MB per GLB with 2k
   textures; mobile LOD ≤ ~80k triangles and ≤ ~4 MB.
5. **Hosting:** static site. Keep large binaries out of git and serve them from object storage or a CDN with
   immutable, hashed filenames.
