# Build notes

Facts only: what broke, what the AI got wrong, how it was found, what the tool can't do. Started 28 Dec 2026.

## How to run

| What | Command |
|---|---|
| Work on it | `pnpm exec vite --port 5199` |
| Finished build | `pnpm exec vite build`, then `pnpm exec vite preview --port 5198` |
| All rule tests (about 25 s) | `pnpm exec vitest run` |
| Browser tests, with the finished build running | `node tests/browser.mjs`, `node tests/flow.mjs`, `node tests/early.mjs`, `node tests/drag.mjs`, `node tests/break-it.mjs` (set `PART` to `plots`, `hands` or `phone`) |
| Hosting trial, after a build (starts its own server) | `node tests/hosted.mjs` |

## Mistakes the AI made, and how they were found

| Mistake | Found by |
|---|---|
| Rounded ends of the "too close" areas were drawn slightly too small. 662 of 2,000 random plots broke a limit. | Random plots |
| Height was allowed from the wider road when the narrow road's side was up to 60 m, though the building itself could be longer. | The separate checker |
| Hotels and offices came out with too little parking. | The separate checker |
| Some upper floors hung over the floor below by up to 5 m². | The separate checker |
| Two blocks of one design could stand under 6 m apart, leaving no room for the fire road. | The separate checker, on an example site |
| A roof room stood 5 cm too high. The room was allowed to stick out of the permitted shape by a sliver. | The separate checker, 1 of 2,779 designs |
| The checker itself was wrong twice: it missed thin spikes, and it misread wide roads beside U-shaped plots. | Working through failures by hand |
| Towers of 108 floors on 562 m² plates: legal, not sensible. Height is now at most 8 times the narrow side. | Reading the results for the example sites |
| Tower and slab fell back to small buildings on two example sites, because the way in for fire engines was only tested after a spot was chosen. | Looking at the 3D view |
| The first accuracy figure for the traced zoning map was too good, because the test areas overlapped the ones used to align it. | Rechecking the method |
| The first zone trace read brown ink as red. | Looking at the traced map |
| The Chao Phraya was labelled a canal, because the river shapes in the map data have no name. | Looking at the Rama III example |
| A plot drawn slightly short of the road gave no result at all. | Drawing by hand in a real browser |
| `research/02-building-law.md` gives 2,000 m² for the Naradhiwas strip. The ordinance says 1,000 m². The tool uses 1,000. | Reading the page image |
| The first interface opened on a finished building, showed 61 controls at once and gave drawing the smallest space. | Saksham, using it |
| Clicking an example right after opening could take 7 s to show the plot, because it waited for the whole background map. Now about 1 s. | A screenshot at a large screen size |
| After the redesign, shared links took 4 to 8 s to show designs on a simulated 10 Mbit connection, because the map of all Bangkok loaded first. Now 2.2 to 2.6 s. | Rerunning the hosting trial |

## Tests, last run 29 Dec

- 90 automated tests pass. 58 are worked by hand from the law.
- 4,000 random plots for the allowed space, and 1,650 for the designs (some shrunk, some enlarged). The 3,758 designs broke no rule in the checker, and their floor areas add up.
- The checker shares the numbers in the law with the design code, but no geometry code. A wrong number in `law.ts` would fool both. The hand-worked tests are the guard against that.
- 15 tests damage a good design on purpose, or check the area maths, to show the checker notices.
- Browser: 27 odd plots and bad links, bad road widths, 40 fast clicks, 24 fast step changes, 12 fast site changes, five screen sizes, and the four steps from an empty map to the rules. No page errors.
- Speed on this laptop (AMD built-in graphics, Edge without a window): 69 frames a second while dragging the plot on the large map, 89 while dragging a corner, 90 while turning the view. Slowest single frame: 123 ms. First page about 2 s after opening, from this computer, not over the internet.
- Hosting trial on this computer, copying how Cloudflare says it serves files, with a slowed connection: a shared link shows its designs after about 1.6 s at 40 Mbit and 2.3 s at 10 Mbit. The first visit loads about 1 MB, plus the background map. Not yet measured on the real site.

## Known limits

Law
- Only zone พ.3 of the 2013 plan. A new plan is expected in 2027.
- About 34 other roads have special strip rules we have not read. There we assume nothing may stand in the 15 m strip.
- Floor area bonuses in the plan are not added.
- Office size is judged on all floor area. The law counts operating area, so our answer is on the strict side.
- Blank walls closer to a neighbour, corner cut-offs at road junctions, airport height limits and environmental review are not covered.
- We treat the 15 m strips as rules for the strip, not the whole plot. That is our reading.

Data
- Zone areas are traced from the printed map. 90% of test points were within 24 m, the worst 47 m. The tool warns within 50 m of an edge.
- Legal road widths come from the plan's lists where the road is named. Others are guesses to confirm.
- Where a station's platform is not mapped, distance is measured to its centre point.
- Building heights around the site are mostly estimates. They were not checked by hand near the examples.
- Lanes that cross a drawn plot are ignored.

Designs
- Existing buildings on the plot count as cleared.
- Several blocks on one plot are checked as one building.
- Parking uses 32 m² per car, with no separate ramps.
- Lifts, stairs and columns are not drawn. Homes are 75% of each home floor.
- Moving a plot slightly can change a design a little, because the search tries positions on a grid.
- The 3D file was checked as a valid file with all its parts, but not opened in SketchUp, Rhino or Blender.
