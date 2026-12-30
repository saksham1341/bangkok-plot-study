# Build notes

Facts only: what broke, what the AI got wrong, how it was found, what the tool can't do. Started 28 Dec 2026.

## How to run

| What | Command |
|---|---|
| Work on it | `pnpm exec vite --port 5199` |
| Finished build | `pnpm exec vite build`, then `pnpm exec vite preview --port 5198` |
| All rule tests (about 30 s, or over a minute if the computer is busy) | `pnpm exec vitest run` |
| Browser tests, with the finished build running on port 5198 | `node tests/flow.mjs` and `node tests/view.mjs` (set `ONLY` to `laptop` or `phone`), `node tests/break-it.mjs` (set `PART` to `plots`, `hands` or `screens`), `node tests/zones.mjs` (set `PART` to `0` or `1`), `node tests/examples.mjs`, `node tests/pick-zone.mjs`, `node tests/find-undo.mjs` (search, undo, view buttons), `node tests/towers.mjs` (a plot among towers), `node tests/failing.mjs` (what people see when something does not load), `node tests/early.mjs` (speed) |
| Trace the zone map again (about 1 min; needs the scan in `sources/`) | see the top of `data/trace_all_zones.py` |
| Make the list of places again | `data/fetch_districts.py`, then `data/fetch_landmarks.py`, then `data/build_places.py` (see the top of each) |
| Put a build online (https://bangkok-plot-study.pages.dev) | `wrangler pages deploy dist --project-name bangkok-plot-study --branch main`, in WSL, where wrangler is signed in. Set `CLOUDFLARE_ACCOUNT_ID` to the personal account, because there are two. Takes about 2 min. |
| Test the live site | set `URL0=https://bangkok-plot-study.pages.dev/` before a browser test |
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
| The Chao Phraya was missing from the 3D view, with many ponds and parks. About half the map outlines run clockwise, and the drawing code reads a clockwise outline as a hole. In the tiles checked: all 208 river pieces, 1,345 of 2,356 other water areas and 2,494 of 6,343 green areas. | Looking at the Rama III example in the 3D view, then tracing it through the tile data |
| Tower and slab stayed at 9,999 m² on the Naradhiwas example, though 28,476 m² is allowed. The plot has two separate pieces of buildable ground, and the search stepped right over the front one, which has the only way in for fire engines. | Questioning why two of three designs were so small, then testing every position |
| With separate blocks, the rear block's fire road could be cut off from the street by planting. The checker didn't look for this. Both now do. | Rereading the ground plan while fixing the search |
| "Stepped" on the Naradhiwas example was two straight towers. The name now comes from the finished shape: "Stepped" only if a block really gets smaller as it rises, otherwise "Fitted". | Looking at the 3D view |
| A tower smaller than the limit kept parking sized for the largest one: 271 spaces where 155 were needed. | Reading the numbers on the Naradhiwas example |
| The first trace of all zones guessed where one zone ends and the next begins inside the same colour. Many of those borders were wrong. They follow canals the guess ignored, or are written only as distances ("1,000 m from Ram Inthra Road"). 135 corrections, 8 of them marked as unsettled. | Reading each area's written description against the map |
| Two zone labels, พ.4-5 and พ.5-5, were read the wrong way round, which put Wongwian Yai in the wrong zone. | A second check against the written descriptions |
| A street name printed in brown was read as a strip of zone ย.9, and a 130 m block (ย.5-2) was dropped as print noise. | Listing every small patch on the finished map |
| Big road junctions came out as "no zone". | Looking at the map in the tool |
| The four-step version still kept its numbers in a side panel, away from the building they describe. | Saksham, using it |
| A new map layer had the same name as one in the background map. The page then said the map had not loaded, and on a phone that message covered a button. | Screenshots of the new layout |
| Labels could overlap when the view was moved low on the screen. | 4,500 random label layouts |
| On a phone, a dot between two close corners could not be grabbed. | Dragging it in the phone test |
| On narrow screens, grabbing a corner in 3D could throw it up to 29 m from the finger. The panel below changed height, and the view re-centred in the middle of the drag. The view now stays still until release. An existing phone test failed on it, but only because the numbers happened to stop changing. It now measures the jump itself. | The phone test |
| The first click on a plot could freeze the page for about a second while the graphics card prepared. It now prepares in the background when the page opens. The plot shows after about 0.3 to 0.9 s, before 0.9 to 1.8 s. | Measuring what the page was waiting for |
| River and ground flickered through each other when seen from far away. | Screenshots |
| In the first place list, every place got the wrong district, because each district was compared with itself. | Checking known places |
| Terminal 21 and other shopping centres were missing from the search. They were filtered out as shops. | A test with names people would type |
| Trees were left out along the main roads, because those are stored as two 10 m halves and the limit was 11 m. | Screenshots |
| A click in the middle of the map while "Loading the map" was showing did nothing, because the message itself was in the way. The first failure on the live site was blamed on Cloudflare's 522 errors. | The flow test failing 1 time in 3 on the live site, then tracing the click |
| Haze hid the plot in far views on a phone, and evening light was almost black. | Screenshots |

| Among towers, neighbouring buildings hid most of the plot and the design. The three examples stand among lower buildings, so none of our tests showed it. Tall buildings in the way now turn to glass, with their outline and shadow kept. | Drawing a plot by hand near Asok on the live site |
| The road guess was too generous. A side counted as facing a road if one of three points on it was near. A plot on Asok Montri Road was given Sukhumvit Road (30 m) as well, though that road only passes one end of the side. Now a road must run along at least half of the side, within about 23 degrees of it. This changed the main number a lot: an L-shaped plot of about 4,760 m² beside Asok Montri Road went from 47,632 m² to 30,000 m². A second hand-drawn L-shaped plot there went from 64,605 m² to 30,000 m². The AI's first message about this fault said the total might not change. That was wrong. | Another AI session, by drawing an L-shaped plot by hand at Asok on the live site |
| Pressing Enter in the search box before the list of places had loaded did nothing, and said nothing. The next clicks then zoomed the map instead of drawing. Enter is now remembered: the box says the list is loading, then the map goes to the best match. Typing again or closing the box cancels it. If the list fails or has no match, the box says so. | The same session, using the live site |

## Tests, last run 30 Dec

- 176 automated tests pass.
- The limits of all 26 zones were read twice from the regulation, the second time without seeing the first reading. A test compares the two. They agree on every limit.
- Half of the random plots are in พ.3, the rest in other zones or none.
- Browser: a condo and an office on one plot in each of the 26 zones. No failed checks, no page errors.
- Zone map: of 496 labels, 489 lie in or within 160 m of their own zone. The other 7 belong to small areas labelled from a distance. พ.3 matches the earlier hand trace, apart from roads and junctions now being filled in.
- 4,000 random plots for the allowed space, and 1,650 for the designs (some shrunk, some enlarged). The 3,132 designs broke no rule in the checker, and their floor areas add up.
- The checker shares the numbers in the law with the design code, but no geometry code. A wrong number in `law.ts` would fool both. The hand-worked tests are the guard against that.
- 17 tests damage a good design on purpose, or check the area maths, to show the checker notices.
- One test reads the real map tiles near the Rama III example and checks that every river, pond and park outline is drawn in full.
- Browser, after the move to labels on the view: every design of the three examples, 28 odd plots and bad links in every step, bad road widths, 87 fast clicks, 9 fast site changes, every rule opened, six more screen sizes from 320 to 1920 pixels wide, corners dragged in 3D by mouse, finger and keys, and the view turned 72 times. No page errors, no labels on top of each other.
- Browser, after the polish: places found by name and coordinates, a plot drawn there, undo and redo by button and keys, start over undone, on laptop and phone. With no 3D, no background map, no place list, no city tiles, no zone map or a broken link, the page says so or carries on, and stays usable.
- Speed on this laptop (AMD built-in graphics, Edge without a window): turning the 3D view, typical frame 11 ms, worst 14 ms. Dragging a corner in 3D with the building updating, typical frame 4 ms, slowest 5% over 52 ms, worst 64 ms, with another heavy program open. Side by side under the same load, the version before the polish was about as fast.
- Hosting trial on this computer, copying how Cloudflare says it serves files, with a slowed connection: a shared link shows its designs after about 0.6 s at 40 Mbit and 1 s at 10 Mbit. The first visit loads about 1.1 MB, plus the background map.
- Road guess, on the real map: the Asok plot gets Asok Montri Road only, a corner plot gets both roads, and the examples keep their main roads. Of 1,000 random plots placed along real roads, more than 97% get a road in front.
- Among towers at Asok: the garden on the plot is visible from the first view and after turning, on laptop and phone. Turning there is as fast as before (typical frame 11 ms).
- Clicks and searches made while the map is still loading are tested too, with the background map held back.
- Enter pressed before the list of places has loaded: six cases with the list held back (found, no match, failed, text changed, box closed with Esc, clicked elsewhere). All six fail on the version before the fix.
- Live site, 29 Dec: the full flow, search and undo, the examples, corners dragged by mouse and finger, rough handling and failed loading all pass on it. 420 of 420 randomly picked files load. A copied link opens the same design on a laptop and a simulated phone, settled after about 2.3 s on this connection. In the first few minutes after the site was created some files answered with error 522. That stopped by itself.

## Known limits

Screen
- Plots with more than 40 corners have no handles in 3D or dots for their sides. Reshape them on the flat map.
- The whole plot can be moved on the flat map, not in 3D.
- Buildings under 18 m, raised roads and railways can still stand in front of the plot. Only taller buildings turn to glass.
- While drawing, two clicks less than a third of a second apart count as a double click, even far apart. A very fast clicker can lose a corner.
- Search knows districts, stations, roads, lanes and larger landmarks. It does not know house numbers, and some lanes only have a Thai name.
- Street and park trees are for looks. They do not show where real trees stand.

Law
- Condos, offices and hotels in the 26 zones of the 2013 plan. A new plan is expected in 2027. Houses, shops, factories and other uses are not covered.
- พ.3 is the zone we know best. It has the copied Thai wording. For the other zones the tool gives our English summary and a link to the page.
- The old town (ศ.1, ศ.2) also has its own height limits. We have not read them. The tool says so there.
- Other local building rules in districts outside the examples were not searched for.
- In ก.5, condos up to 1,000 m² are allowed within 500 m of a university. The tool does not check this, says so, and treats them as not allowed.
- Exceptions for state low-income housing, and for research offices, are not included.
- Where a plot covers two zones, the zone with the larger share is used for all of it, with a warning.
- On army and palace land the map shows no zone. There only the building regulations are applied, and the tool says so.
- About 34 other roads have special strip rules we have not read. There we assume nothing may stand in the 15 m strip.
- Floor area bonuses in the plan are not added.
- Office size is judged on all floor area. The law counts operating area, so our answer is on the strict side.
- Blank walls closer to a neighbour, corner cut-offs at road junctions, airport height limits and environmental review are not covered.
- We treat the 15 m strips as rules for the strip, not the whole plot. That is our reading.

Data
- Zone areas are traced from the printed map. 90% of test points were within 24 m, the worst 47 m. The tool warns within 50 m of an edge. Borders that are only described in words, not printed, can be off by a further 25 m or so.
- Eight small places where the border could not be settled carry a warning naming both zones. The largest is a strip on the south side of Sukhumvit Road, east of Soi 24 (ย.10 or ย.9).
- Which side faces which road is a guess from the map, to be checked. A road that runs along less than half of a side is left out, and has to be set by hand.
- Legal road widths come from the plan's lists where the road is named. Others are guesses to confirm.
- Where a station's platform is not mapped, distance is measured to its centre point.
- Building heights around the site are mostly estimates. They were not checked by hand near the examples.
- Lanes that cross a drawn plot are ignored.
- Islands in rivers and ponds are painted as water, because the map tiles keep only outer outlines.

Designs
- Existing buildings on the plot count as cleared.
- Several blocks on one plot are checked as one building.
- On the Naradhiwas example the tower uses 65% of the limit and the slab 54%. Their floors are plain rectangles, separate blocks need clear ground between them, and we stop a block at 8 times its narrow side. The design that follows the outline uses 99%. The tool says so on screen. Our search tries many positions but does not prove that nothing larger fits.
- That separate blocks need fire roads that connect is our reading. The law only asks for a road round the building.
- Parking uses 32 m² per car, with no separate ramps.
- Lifts, stairs and columns are not drawn. Homes are 75% of each home floor.
- Moving a plot slightly can change a design a little, because the search tries positions on a grid.
- The 3D file was checked as a valid file with all its parts, but not opened in SketchUp, Rhino or Blender.
