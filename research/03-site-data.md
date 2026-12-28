# Site data and browser 3D for a Bangkok plot tool

Checked on 2026-12-28. Every claim carries one of these labels:

- **TESTED**: I made the request or ran the code and measured the result.
- **READ**: a page or search result says so. "READ (search)" means I saw only a search summary, not the page itself.
- **UNCONFIRMED**: general knowledge, inference, or something I could not check.

## 1. The short answer

| Layer | Use | Why |
|---|---|---|
| Building shapes | Overture Maps buildings, cut to central Bangkok and hosted as our own static file | 26-52% of the buildings in each sample are missing from OpenStreetMap (OSM) alone |
| Building heights | OSM height/levels where present, then Google Open Buildings 2.5D (2023), then a default | OSM/Overture has heights for only 2-23%; adding Google covers 89-95% |
| Roads, stations, canals | OSM, pre-extracted | Good geometry; no legal widths |
| Legal road width (เขตทาง) | **Ask the user to type it** | No open source found |
| Zoning | **Ask the user to pick the zone**, with a link to the official map | The official map server blocked our requests with a bot check |
| Plot boundary | User draws it | No open parcel data found |
| 2D map | MapLibre GL + OpenFreeMap | Free, no key |
| 3D view | Separate plain Three.js scene (react-three-fiber is fine) | 3-4 ms a frame here, against 11-13 ms inside MapLibre |
| Setback geometry | `clipper2-ts`, subtracting one buffer strip per edge | 0 failures in 2,000 random plots |

## 2. Buildings

Sample: 500 m radius around four points (lat, lon): Ari 13.7797,100.5446; Thonglor 13.7300,100.5820; Rama 9 13.7580,100.5655; Sathorn 13.7220,100.5290.

### 2.1 Coverage (TESTED)

| Area | OSM buildings | OSM with height or levels | Overture buildings | Overture with height or floors | Overture + Google raster height >2 m |
|---|---|---|---|---|---|
| Ari | 878 | 222 (25%) | 1,187 | 222 (19%) | 1,086 (91%) |
| Thonglor | 682 | 23 (3%) | 1,230 | 23 (2%) | 1,094 (89%) |
| Rama 9 | 1,031 | 337 (33%) | 1,483 | 337 (23%) | 1,413 (95%) |
| Sathorn | 565 | 89 (16%) | 1,169 | 90 (8%) | 1,075 (92%) |

- Almost all OSM values are `building:levels`. A real `height` tag appears on only 2, 1, 0 and 3 buildings.
- Overture's extra buildings come from Google Open Buildings and Microsoft ML. Mix in the Ari circle: 877 OSM, 258 Google, 52 Microsoft. In Sathorn: 563 OSM, 524 Google, 82 Microsoft.
- I did not compare the extra machine-made shapes with imagery, so some may be false or merged.
- Microsoft footprints and Google polygons were not downloaded separately; these counts are what Overture kept of them.

OSM query (sent by POST to `https://overpass-api.de/api/interpreter`):

```
[out:json][timeout:25];(way["building"](around:500,LAT,LON);relation["building"](around:500,LAT,LON);
way["building:part"](around:500,LAT,LON);way["highway"](around:500,LAT,LON););out body geom;
```

Each took 23-34 s and returned 0.6-1.4 MB, which is too slow for a live demo. Browser requests are allowed (`access-control-allow-origin: *`, TESTED). The operators say apps with many users should run their own instance ([READ](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html)).

Overture query: DuckDB on one file, filtered on `bbox` (0.4-6 s per area), then clipped to the circle:
`https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-12-16.0/theme=buildings/type=building/part-00354-a13deefb-4286-523a-8748-1d7a45db641e-c000.zstd.parquet`

Overture also publishes map tiles at `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-12-16.0/buildings.pmtiles`. They open cross-origin, but the file carries a 60-day expiry (TESTED), and the docs say not to use them in production (READ, search). Make our own copy.

### 2.2 How good are Google's 2.5D heights?

Source: public bucket `open-buildings-temporal-data`, 2023 rasters, band 2 (`building_height`). I took the 75th percentile inside each footprint. Reading the needed windows took about 15 s per area without downloading whole files (TESTED). Areas can straddle two raster tiles, as Thonglor and Rama 9 do, so join them.

Compared with a BMA building layer that has its own heights (section 2.3), 500 m around 13.745,100.534 in Pathum Wan, 710 buildings (TESTED):

| BMA height | Buildings | Median BMA | Median Google | Mean error | Median error |
|---|---|---|---|---|---|
| under 12 m | 181 | 7.9 m | 4.5 m | 5.2 m | 3.7 m |
| 12-30 m | 494 | 14.7 m | 12.5 m | 5.4 m | 3.5 m |
| over 30 m | 35 | 52.0 m | 51.0 m | 19.1 m | 8.8 m |

- Good enough to show surroundings, not for legal or shadow calculations. I did not verify the BMA heights themselves.
- Google states a 1.5 m mean error, but measured only in North America, Europe and Japan. Heights are capped at 100 m and towers may be underestimated ([READ](https://sites.research.google/gr/open-buildings/temporal/)).
- In our data, OSM levels imply about 134 m for Phahonyothin Place while Google gives 92.5 m. Prefer OSM levels where present, and hand-correct towers near demo sites.
- Buildings finished after 2023 will be missing or wrong.
- Metres per storey: BMA data has a median of 3.88 m. I used 3.2 m for OSM levels, which is probably low for offices and shophouses.

### 2.3 Other sources

- **BMA building footprints on ArcGIS Online** (TESTED): `https://services7.arcgis.com/8GmR089jYH7AMqsf/arcgis/rest/services/BMA_building_footprint/FeatureServer/2`. 19,938 buildings, open to browsers, with `BL_HEIGHT` on 710 of 710 sampled. It spans only about 100.516-100.553 E, 13.718-13.753 N and returned 0 buildings at all four sample points. A Chulalongkorn University student account published it, crediting BMA. It has no reuse licence, only "not suitable in engineering map usage". Use it for checking, not in the product, unless BMA agrees.
- **BMA open data** (`data.bangkok.go.th`): the secure connection failed from here with two different clients (TESTED). Contents UNCONFIRMED.
- **GlobalBuildingAtlas (TU Munich)**: worldwide heights, but the height data is licensed non-commercial (READ, search). Avoid.

### 2.4 Licences

- OSM and Overture buildings: ODbL. Show "© OpenStreetMap contributors" and credit Overture, Microsoft (ODbL) and Google Open Buildings (CC BY 4.0) ([READ](https://docs.overturemaps.org/attribution/)).
- Google 2.5D: CC BY 4.0 or ODbL, your choice (READ, same page as above).
- ODbL asks you to share an adapted *database* under ODbL if you use it publicly. Publishing our merged buildings file under ODbL is the simple way to comply (UNCONFIRMED, not legal advice).

## 3. Roads

Vehicle roads within 500 m, from the same OSM query (TESTED):

| Area | Roads | With lanes | With lanes, ignoring service roads | With width |
|---|---|---|---|---|
| Ari | 369 | 18 (5%) | 15 of 104 (14%) | 0 |
| Thonglor | 218 | 13 (6%) | 13 of 112 (12%) | 0 |
| Rama 9 | 287 | 63 (22%) | 53 of 154 (34%) | 0 |
| Sathorn | 301 | 43 (14%) | 42 of 102 (41%) | 19 (6%) |

- Main roads are mostly tagged with lanes. Small sois, where the legal width decides the most, are not: 28 of 328 residential roads.
- The width values I looked at in Sathorn are 2.5-5 m. They look like paved width, not legal width.
- **I found no open dataset of legal right-of-way width.** Searches turned up BMA road tables by district with no sign of a width field (READ, search). BMA's own map server could not be checked.

**Do this:** make road width a required input for each road-facing edge. Prefill nothing that looks official. If a guess helps, label it "estimate - confirm on site or with the district office". Recompute live when it changes, and show which rule the width triggered.

## 4. Zoning, transit, canals, parcels

**Which plan is in force:** the 2013 plan (B.E. 2556) (READ, search). The 4th revision was still a draft on 27 September 2026, in a 90-day public display ending in November ([READ](https://www.thansettakij.com/real-estate/669954)). Later coverage mentions over 5,300 petitions and expects enforcement in 2027 (READ, search). Store the plan version with each result so rules can be swapped.

**Zoning polygons:**

- A government catalogue entry, `BDCTL_POLYGON`, points to `https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/2`. It is dated 2022-08-31, with no licence stated. Its source is the building-control ordinance, so it may not be the city-plan colour zones at all (READ, search).
- That server and `cpudgiportal.bangkok.go.th` both answered 403 with a Cloudflare "Just a moment..." bot check, and no cross-origin header on the reply (TESTED). I did not try to get past it. A browser app or simple server could not rely on it.
- `data.go.th` returned 403 (TESTED).
- ArcGIS Online: four searches found no Bangkok zoning polygons. One item compares the 2013 and draft plans, but as JPEG pictures (TESTED).

**Do this:** let the user choose the zone (e.g. ย.9, พ.3) from a list and link to the official map. For the demo sites, look zones up by hand and store them with the source and date. Longer term, ask BMA for the data.

**Transit and canals (OSM, TESTED):** Greater Bangkok box 13.49-13.96 N, 100.32-100.94 E returned 214 `railway=station` items: 113 subway-type, 55 monorail, 44 untyped, 2 light rail. 102 have no network name and some stations may appear more than once, so clean the list. In the central box 13.70-13.80 N, 100.50-100.62 E there are 518 canal lines; across all 1,146 water features only 32 have a width. Good for "near a canal" prompts, not for measuring a canal setback.

**Parcels:** the Department of Lands site `landsmaps.dol.go.th` timed out from here (TESTED). News reports say it needs a human check, and since June 2023 a ThaiD or government login to see deed numbers. I found no public API or open licence (READ, search). Treat it as somewhere the user looks things up. Never scrape it.

## 5. Photorealistic Google 3D

- **Bangkok appears not to be covered.** Google's [coverage table](https://developers.google.com/maps/coverage.md.txt) has a column "Map Tiles 2D / 3D". Singapore, Malaysia and Japan show two marks; Thailand shows one, and "not available" for "Maps 3D" (TESTED: fetched the table). Reading the single mark as "2D only" is my inference. A final check needs an API key.
- Cost: 1,000 free events a month, then $6.00 per 1,000 ([READ](https://developers.google.com/maps/billing-and-pricing/pricing)).
- Terms: no caching, no tracing or extracting shapes, visible Google logo and credits. Your own 3D objects may be overlaid if not derived from the tiles ([READ](https://developers.google.com/maps/documentation/tile/policies)).
- The key would sit in the browser, so it needs a site restriction and a hard quota (UNCONFIRMED, standard practice).

**Verdict:** don't build on it. Plain extruded buildings also make the proposed design stand out better.

## 6. Base maps

| Option | Key | Terms | Use |
|---|---|---|---|
| [OpenFreeMap](https://openfreemap.org/) | None | Free, commercial use allowed, no request limit, no uptime promise; credit OpenMapTiles and OSM (READ). Works cross-origin and rendered in our test (TESTED) | **Default** |
| [Protomaps](https://docs.protomaps.com/basemaps/downloads) | None | Cut out Bangkok and host the file; linking to their builds is discouraged (READ) | **Fallback** |
| [MapTiler free](https://www.maptiler.com/cloud/pricing/) | Yes | Non-commercial, 5,000 sessions/month, pauses when exceeded (READ) | Avoid for a public tool |
| Mapbox | Public token | 50,000 loads/month free (READ, search). Tokens are visible, and URL limits are [best-effort](https://docs.mapbox.com/accounts/guides/tokens/) (READ) | Only if satellite is essential |
| Esri World Imagery | Tiles load without one (TESTED) | Esri's summary says apps without Esri software need a subscription (READ, search). Working is not permission | Avoid without an account |
| [OSM's own tiles](https://operations.osmfoundation.org/policies/tiles/) | None | No bulk or offline use (READ) | Not needed |

I found no satellite imagery that is clearly free, keyless and allowed in a public tool.

## 7. Technology

### 7.1 Speed test (TESTED)

Machine: this laptop, integrated AMD Radeon Graphics. Canvas 1600 x 900. Real Overture shapes with the heights above, merged into one mesh, one 2048-pixel shadow map, camera circling. Times are for one full frame including waiting for the GPU; 60 frames a second allows 16.7 ms.

| Setup (Sathorn) | Median | 95th percentile |
|---|---|---|
| Plain Three.js, shadows redrawn every frame | 3.7 ms | 4.6 ms |
| Plain Three.js, shadows kept until something changes | 3.1 ms | 3.8 ms |
| MapLibre map alone | 9.3-10.1 ms | 12.3-13.5 ms |
| MapLibre + Three.js layer, shadows kept | 10.6-12.0 ms | 13.5-14.8 ms |
| MapLibre + Three.js layer, shadows redrawn | 12.7 ms | 16.6 ms |

- Rama 9, the densest sample (1,483 buildings, 20,876 triangles), took 3.3 ms in plain Three.js. The meshes took 14-64 ms to build.
- **Pixel density matters more than building count.** An earlier MapLibre run without a density cap took 30 ms median, 42 ms at the 95th percentile. The screen reported double density afterwards, which probably explains it. Cap the pixel ratio at about 1-1.5.
- Limits: one laptop, short runs, no soft-shadow or ambient-occlusion effects, no labels in the plain scene, and the first plain run was slower (5-5.6 ms median, 16 ms at the 95th percentile).

### 7.2 Comparison

Only the first two were run. The deck.gl and CesiumJS rows are UNCONFIRMED general knowledge.

| Option | For | Against |
|---|---|---|
| **MapLibre for 2D + separate Three.js scene** | Fastest; works in plain metres; full control of light, shadow and camera; easy export | Must draw ground and roads ourselves; two views to keep in step |
| MapLibre + Three.js layer | One continuous map with streets and labels for free; worked with v6.23.1 and three 0.188 | 3-4x slower; camera and picking go through map coordinates; shared drawing state is fragile; most examples online predate v6 |
| deck.gl | Excellent for large data layers | Weaker for detailed custom buildings and good-looking shadows |
| CesiumJS | Real globe, terrain and 3D Tiles | Heavy, and its strengths are not needed without photorealistic tiles |

MapLibre v6 is modules-only, needs WebGL2, and removed `map.transform`, which older Three.js examples use ([READ](https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/)).

**Recommended build:**

1. The user draws on a flat MapLibre map. Convert the plot to local metres (UTM zone 47N, or a flat projection centred on the plot).
2. The Three.js scene uses those metres, with the origin at the plot.
3. Load nearby buildings from our static file, merged into one mesh in one quiet colour.
4. Draw roads, canals and parks as flat shapes from pre-extracted OSM data.
5. Keep shadows cached; redraw them only when the design or sun changes. Draw frames only when something moves.
6. Remove context buildings that fall inside the user's plot.

### 7.3 Setbacks with a different distance per edge

Method: for each edge, build a capsule (every point within distance *d* of that edge), then subtract all capsules from the plot. This is exactly "stay at least *d* from this boundary", and it copes with concave plots and plots that split in two. Make the round ends slightly oversized so approximation errors stay on the legal side.

Tested on six awkward shapes (L, flag, dumbbell, nearly straight edge, too small, rectangle) and 2,000 random plots (TESTED):

| Library | Time per plot | Result |
|---|---|---|
| **clipper2-ts 3.0.1** (Boost licence, 35 KB gzipped) | 0.17 ms | 0 violations over 3 cm; the dumbbell split into 2 parts; the too-small plot returned empty |
| polygon-clipping 0.15.7 (MIT, 9 KB) | 0.64 ms | Crashed on 3 of 6 shapes until coordinates were rounded to 1 mm, then no crashes |

- My first version used undersized round ends and broke the 3 cm limit on 662 of 2,000 plots. Keep this test in the project.
- `clipper2-ts` also has a per-vertex distance callback (TESTED: present in the package). It varies by corner, not by edge, so capsules are the safer fit.
- Not tested: clipper2-wasm, JSTS, turf. Turf's buffer takes one distance for the whole shape (UNCONFIRMED).

### 7.4 Export

- **GLB:** Three.js `GLTFExporter` exported the 1,172-shape Sathorn scene in 19 ms as a 1.7 MB file (TESTED). Include it.
- **IFC:** `web-ifc` 0.0.81 (MPL-2.0) installs, with a 1.7 MB engine file. Writing a valid IFC was not tested, and needs storeys and elements rather than a mesh. Leave it as a stretch goal.

## 8. Similar products

- **TestFit** ([READ](https://www.testfit.io/product/site-solver)): live figures per scheme (net area, efficiency, yield on cost), side-by-side options, sort and filter by FAR, parking, height; exports DXF, SKP, glTF, CSV, PDF.
- **Archistar** ([READ](https://www.archistar.ai/)): zoning, setbacks and risks in one view, then many generated schemes with yield, GFA, site coverage and overshadowing. Australia-focused.
- **Deepblocks** ([READ](https://www.deepblocks.com/)): pick a parcel, see zoning capacity, instant 3D massing and a financial model. US only (READ, search).
- **Giraffe** (READ, search): every layout change recalculates area, revenue, cost and return.
- **Autodesk Forma** (READ, search; the product page refused our request): early site design and environmental analysis, linked to Revit.
- **Thai equivalent:** one search found none. That does not prove there isn't one.

**What to copy:** plot and envelope always visible; 2-3 options side by side; a fixed panel with GFA, FAR used against allowed, open space, height and floors; the rule that limits the design named in plain words; instant updates; one-click export.

## 9. Main risks

1. **Wrong legal inputs.** Zone and road width come from the user. Show them as assumptions on every result.
2. **Wrong surrounding heights**, worst for towers. Label the context "approximate" and hand-check demo sites.
3. **Live services failing.** Overpass was slow and OpenFreeMap has no uptime promise. Pre-extract the data and keep a Protomaps fallback.
4. **High-density screens.** Cap the pixel ratio.
5. **Licences.** Show credits on the map and in the 3D view.

## 10. Not confirmed

- What BMA's zoning and road layers contain, their licence, and whether a normal browser can query them.
- Photorealistic coverage of Bangkok by an actual tile request (needs a key).
- Department of Lands reuse terms.
- Accuracy of Google heights in the four sample areas themselves; the only independent check was in Pathum Wan.
- Speed on Intel integrated graphics or older laptops.

Test scripts and raw downloads are in `C:/Users/saksh/AppData/Local/Temp/claude/s/681828297444/scratchpad/sitedata` (temporary folder; may be cleared).
