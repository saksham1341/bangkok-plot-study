# Decisions

Each entry has the options, what we chose, and Saksham's reason. Reasons in quotation marks are
Saksham's own words, unedited. "Picked from options" means Saksham chose it without adding a reason,
so the reason still needs to come from them.

All dates are Indian time. Clock: started 28 Dec 2026, 6:57 pm. Deadline: 30 Dec 2026, 6:57 pm.

---

## D1. Which Bangkok zone (28 Dec)

**Choice: พ.3 (commercial).**

| Option | For | Against |
|---|---|---|
| **พ.3** | 43 separate areas. Condo size depends on the road: up to 5,000 m² on any road, 10,000 m² on a 16 m road, full size on a 30 m road or within 500 m of a station. Floor area up to 7x the plot. | Smaller limits on narrow roads |
| พ.5 | Looser rules per plot. Floor area up to 10x the plot. | 7 areas. The plan does not limit condos by road. Silicon Bricks' public example is here. |
| ย.9, ย.10 | Condos allowed freely. 30 and 13 areas. | Residential zones. The plan does not limit condos by road. |

**Saksham's reason:** "we'll choose the zone which supports more variety and freedom, increasing the
possible client base of the project"

That reason pointed two ways: พ.5 gives each plot more freedom, พ.3 reaches more plots. Asked which
mattered more, Saksham picked "พ.3: more clients".

Evidence: area counts come from the annex of the 2013 plan (pp. 102-196). They count areas, not land
size. Rules read on pp. 43-46 and 48-50.

## D2. Who it is for (28 Dec)

**Choice: everyone, in layers.** Clean and standard at first, with depth for those who want it.

Options offered: the developer; an architect or analyst.

**Saksham's reason:** "we'll cater to all audience, though it can be layered so they can get into depth
if they want to, otherwise clean and standard"

## D3. Building types (28 Dec)

**Choice: condo, office and hotel.** Picked from options.

Others offered: condo and office; condo only.

## D4. Where the law is unclear (28 Dec)

**Choice: let the user switch.** Strict reading by default, with a switch to see the looser one.
Picked from options.

Others offered: strict only, labelled; generous only, labelled. Suggested by the AI: strict only.
Cost accepted: more to build, test and explain.

## D5. Where people can draw a plot (28 Dec)

**Choice: as much of Bangkok as the data allows**, with example sites to start from.

Options offered: central Bangkok plus 3 examples (AI's suggestion); the 3 example areas only; one area only.

**Saksham's reason:** "maximal coverage, see if we can get more data"

This goes further than any option offered. The legal rules still cover one zone, พ.3, so a plot
elsewhere must be clearly marked as outside the zone the tool knows.

## D6. How designs are made (28 Dec)

**Choice: our own rules plus a search.** Code tries many sizes and positions for a few building shapes
and keeps the best that pass every rule. Picked from options.

Others offered: fixed templates; AI-generated shapes.

## D7. Gemini in the public tool (28 Dec)

**Choice: leave room for it, but show nothing until it exists.** No empty buttons or "coming soon".

Options offered: later, only if time allows; plan for it now; none at all.

**Saksham's reason:** "have place for it to put in later but no broken UI UX until it gets built if ever"

The key is on a billed account. No billed call is made until Saksham sets a spending limit.

## D8. Map and 3D layout (28 Dec)

**Choice: a large 3D scene, with a flat map for drawing.** Picked from options.

Other offered: one tilted 3D map. In a test on this laptop the separate scene took about 4 ms a frame
and the combined map up to 16.6 ms. Smooth motion needs under 16.7 ms.

## D9. Technology (28 Dec)

**Choice: TypeScript, everything in the browser.** React for panels, Three.js for 3D, rules in plain
TypeScript. Python only prepares map data beforehand. Picked from options.

Others offered: Python server plus web page; Rust compiled for the browser.

## D10. Extras after the core works (28 Dec)

**Choice: homes and parking count, share link and download, sun and shadows.** Picked from options.

Not picked: rough building cost.

## D11. What to cut first if time runs short (28 Dec)

**Choice: coverage first.** Shrink from all of Bangkok to the areas around the examples, and keep the
features. Picked from options, against the AI's suggestion (extras first, then hotel).

## D12. How we prove it is correct (28 Dec)

**Choice: three layers.** Hand-worked examples from the law; thousands of random odd plots; trying to
break it in a real browser. The checklist is computed separately from the design code.
Picked from options.

## D13. Where it goes online (28 Dec)

**Choice: Cloudflare.** Picked from options, no reason added yet.

Other offered: GitHub Pages, which needs no new install, but on a free account the code would have to
be public.

Note from the AI (29 Dec): the assignment asks for a public code link, so the code has to be public either
way. That was the drawback given above for GitHub Pages. The choice stands unless Saksham changes it.

**Public name: `bangkok-plot-study`** (29 Dec), for the site and the code. Saksham also approved publishing
all the code, notes and history on GitHub. The code went public on 29 Dec; the site followed the same evening at
https://bangkok-plot-study.pages.dev, on Saksham's personal Cloudflare account.

## D14. How people move through the tool (29 Dec)

**Choice: four guided steps** (Plot, Roads and use, Designs, Rules), opening on a map that asks for a plot.
Picked from options.

Others offered: a start screen followed by a tidied version of the old screen; the old screen with its
parts reordered and numbered. For the first view: a finished example, as before.

**Saksham's reason for changing it:** "the interface and the flow isn't the most intuitive. it needs to have a logical flow"

## D15. More zones (29 Dec)

**Choice: the whole map.** Every place gets the laws we know for it, and the tool says how sure it is.
This replaces "one zone" in D1 and D5.

Options offered: the five commercial zones, then the dense residential ones if time allows (AI's
suggestion); commercial only; every homes and commercial zone. Saksham went further than all three.

**In Saksham's words:** "the whole map, sure we have better infromation on laws of some zones so they
apply there, every place gets whatever laws we know of it"

## D16. The view is the page (29 Dec)

**Choice: labels on the scene.** The 3D view or map fills the page. Each number sits on the part it
describes and opens there. The four steps stay, in a bar at the bottom. The side panel is gone.
Picked from mock-up pictures.

Other offered: one small floating card for the totals and designs.

**Also chosen: draw on the flat map, reshape in both.** Corners can be dragged in 3D too.
Other offered: drawing and reshaping on the flat map only.

**Saksham's reason:** "i like the flow of the platform, but the UI is still lacking. one can get lost /
confused. we need to make it interactive right inside the 3d / 2d view, it should be the hero part of
the page. data should live inside it."

## D17. Polish to a paid product (29 Dec)

**Choice: add finding a place, and undo and redo.** Picked from options. Not picked: a client report,
and comparing designs side by side.

**Choice: a refined architect's model for the 3D look.** A pale city with depth, soft shadows, sky, water
and trees. Only their own building is drawn in detail. Other offered: a realistic city.

**In Saksham's words:** "this flow and ui is better. now it needs polishing, make this an actual product
grade someone pays for. fully professional end to end experience."

Note from the AI: the place list is a file we made from open map data. What people type in the search box
is not sent anywhere.
