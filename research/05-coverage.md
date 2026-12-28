# How far can coverage go?

Checked 2026-12-28, after Saksham asked for "maximal coverage, see if we can get more data".

| Layer | What we found | Status |
|---|---|---|
| Buildings | About 3.03 million building shapes in a box around Bangkok (Overture, release 2026-12-16). The box also takes in parts of neighbouring provinces. Only about 24,000 have a height or floor count, so Google's 2.5D heights are needed. About 11,000 tiles of roughly 500 m contain buildings. | TESTED (counted) |
| Zone map | Page 101 of the 2013 regulation is the official land-use map: 6744 x 4768 pixels, 1:75,000, with a survey grid. About 13 m per pixel. | TESTED (opened) |
| Example sites | On that map all three points fall in red areas labelled พ.3: Rama III in พ.3-36, Naradhiwas in พ.3-30, Khlong Toei beside the labels พ.3-26 and พ.3-28. | TESTED (rough alignment) |
| Legal road width | No open dataset. But the regulation's annex names roads in bands: 10-11.99, 12-15.99, 16-29.99 and 30 m or more (lists 11 to 14, from p. 221). A road's name can suggest its band; the user confirms it. | READ in 01-zoning.md |
| City map server, data.go.th | Refuse automated access. Not used. | TESTED |

## What this allows

- Draw anywhere in Bangkok, with real surroundings.
- Suggest the zone from the official map instead of asking the user to know it.
- Suggest the road class from the law's own list.

## Limits to show in the tool

- 13 m per pixel is too coarse for a plot that touches a zone edge. Such plots need a warning.
- The Khlong Toei block number needs checking: 01-zoning.md says พ.3-27, the map suggests พ.3-26 or 28.
- The alignment so far is rough. It must be done properly from the grid marks and tested on known roads.
