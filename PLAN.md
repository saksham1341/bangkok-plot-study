# The plan

Status: approved by Saksham, 28 Dec ("Yes, start building"). Written 28 Dec 2026, 7:35 pm. Deadline 30 Dec, 6:57 pm (Indian time).

## What we are building

A web page where anyone can draw a plot in Bangkok, say which road it faces and what they want to
build, and at once see what the law allows and three designs that fit, in 3D among the real buildings.

It covers **every zone of the 2013 city plan** (D15; the first version knew only พ.3). Each place gets the laws we
know for its zone, and the tool says how sure it is.

## What people see (three layers)

1. **The view is the page.** The 3D scene or the flat map fills the screen, with labels on the plot and
   building: floor area, height, homes, parking, open space. Three designs with pass or fail (D16).
   People can search for a place, and undo or redo any change (D17).
2. **Why.** Every rule in plain words, with its value, clause, Thai text, translation and link. A
   switch between the strict and the looser reading where the law is unclear.
3. **The working.** How each number was reached, the assumptions, and where the data came from.

## How the allowed space is worked out

The idea that keeps this simple and exact: **slice the building into floors, and work out a flat shape
for each floor.** Every rule becomes "stay this far from that line".

- Boundary rule: stay 2, 3 or 6 m from each plot edge, depending on height and size.
- Road rule: stay back from the road by an amount set by its width.
- Height rule: no point may be taller than twice its distance to the far side of the road. For a floor
  whose top is at height z, that means: stay at least z / 2 from the far side of the road. Higher floors
  move back.
- Special strips: 15 m beside the 37 listed roads. Steps of 3, 15 and 45 m beside the river.

Stack the slices and you get the 3D shape. Because each slice is a flat shape with an exact area, the
floor areas add up by construction, and odd plot shapes need no special treatment.

Then the total limits apply: floor area at most 7 times the plot, the condo, office and hotel size
limits tied to the road or a station, open space, and planting.

**Example.** A 40 x 50 m plot (2,000 m²), condo, on a listed road, no station nearby:

| Legal road width | Most floor area | Why |
|---|---|---|
| 12 m | 5,000 m² | bigger condos need a 16 m road |
| 16 m | 10,000 m² | bigger condos need a 30 m road |
| 30 m | 14,000 m² | 7 x plot area |

These are ceilings. The slices may allow less.

## How the designs are made

Three shapes: a **tower**, a **slab** and a **stepped** building. For each, the code tries many
positions, angles, sizes and floor counts inside the slices, and keeps the best one.

A separate **checker** then measures the finished design against every rule from scratch. It does not
trust the code that made the design.

## Data

| What | From | Notes |
|---|---|---|
| Buildings | Overture Maps, heights from Google and OpenStreetMap | cut into small tiles, loaded near the plot |
| Zone | official map in the 2013 regulation, p. 101 | we trace all 26 zone types; warn near edges |
| Road class | the regulation's own road lists | suggested by name, confirmed by the user |
| Roads, water, stations | OpenStreetMap | prepared in advance |
| Drawing map | OpenFreeMap | free, no key |

## Order of work

| When | Piece | Shown to Saksham |
|---|---|---|
| Mon night | Rules and slices, with hand-worked tests | numbers matching the worked examples |
| Tue early | Draw a plot, set the road, see the allowed space. **First version online** | working link |
| Tue midday | Real surroundings, zone map, example sites | the three sites in 3D |
| Tue evening | Three designs, checklist, condo, office, hotel | designs changing live |
| Tue night | Layers, clause details, unclear-law switch, homes and parking | full first version |
| Wed morning | Share link, download, sun and shadows. Try to break it | list of what broke and the fixes |
| Wed 1 pm | **Stop adding features.** Write-up interview | draft in Saksham's words |
| Wed 4 pm | Submit | receipt ID, about 3 hours spare |

After each piece: a short walk-through, because Saksham must be able to explain and change it live.

**If time runs short:** first shrink coverage to the areas around the examples (D11).

## Not included

- The draft plan expected in 2027.
- Building cost (not picked).
- Gemini features. The code leaves a place for them; nothing shows on screen (D7).
- Floor area bonuses. The tool mentions they exist but does not add them.
- It is a first check, not legal advice. The tool says so.

## Known risks

- We read copies of the laws hosted by the architects' association, not the Gazette itself.
- Traced zones are accurate to roughly 13 m or worse. Plots near an edge get a warning.
- Heights of nearby towers can be wrong. We check the ones near the example sites by hand.
- Legal road width comes from the user. It is shown as an assumption on every result.

## Needs Saksham's OK when we get there

- Making the GitHub repository public, and its name.
- Installing Cloudflare's tool and signing in, or using GitHub Pages instead.
- Any billed Gemini call.
- What to do about private details in the raw transcripts.
