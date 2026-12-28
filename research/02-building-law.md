# Bangkok building-control rules as geometry

Research date: 2026-12-28. Scope: everything that shapes the 3D space a building may fill, **except** city-plan FAR/OSR by zone (see the separate zoning note). This is an engineering reading of the law for a feasibility tool, not legal advice.

---

## 0. The short version

Put the plot's road edge on `y = 0`, the plot on `y > 0`, and the opposite side of the road at `y = -W` (`W` = full public right-of-way width, เขตทาง, not just the asphalt).

| | Low-rise condo (height < 23 m **and** < 10,000 m² per building) | High-rise (height ≥ 23 m) **or** extra-large (≥ 10,000 m²) |
|---|---|---|
| Road needed | any public road (parking of 15+ cars needs a public way ≥ 6 m) | W ≥ 10 m up to 30,000 m²; W ≥ 18 m above that; plot frontage ≥ 12 m |
| Setback from road edge | W < 10: `6 − W/2`; 10–20: `W/10`; > 20: `2` | `max(6, same formula)` = 6 |
| Setback from other plot lines | 3 m with openings/balconies if building > 9 m tall (2 m if ≤ 9 m); blind wall 1 m (≤ 15 m tall) or 2 m (> 15 m) | 6 m all round, **above and below ground** |
| Sloping height plane | `z ≤ 2 · (y + W)` | the same |
| Flat height cap | rooftop floor below 23 m | none in these regulations |
| Uncovered open space (residential) | ≥ 30 % of land | ≥ 30 % of land |
| FAR in these regulations | none | ≤ 10 : 1 |

The city-plan FAR/OSR, special height zones, and airport zones apply on top. The strictest result always wins.

---

## 1. Sources, and how far to trust them

**Not reachable:** the Royal Gazette site (ratchakitcha.soc.go.th) returned HTTP 403, and dpt.go.th and krisdika did not respond to my tools. I therefore worked from copies hosted by the Association of Siamese Architects (ASA), which publishes (a) Gazette page scans and (b) its own consolidated texts with a footnote for every amendment, plus Gazette PDFs on reic.or.th and DPT publications on yotathai.com. ASA and yotathai are not government sites; the documents they host are government documents.

| Key | Document | URL | What I read |
|---|---|---|---|
| **MR55** | Ministerial Regulation No. 55 (B.E. 2543), consolidated with Nos. 58, 61, 66, 68 | https://download.asa.or.th/03media/04law/cba/mr/mr43-55-upd68(bm).pdf | Full text |
| MR55-G | Gazette vol. 117 pt 75 ก, 7 Aug 2543 (scan) | https://download.asa.or.th/03media/04law/cba/mr/mr43-55.pdf | Compared cl. 33–50 by eye |
| MR68 | No. 68 (B.E. 2563), Gazette vol. 137 pt 98 ก, 3 Dec 2563 | https://download.asa.or.th/03media/04law/cba/mr/mr63-68.pdf | cl. 1–3 |
| **MR33** | Ministerial Regulation No. 33 (B.E. 2535), consolidated with Nos. 42, 50, 69 | https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf | Outline-related clauses |
| MR50-G | No. 50 (B.E. 2540), Gazette vol. 114 pt 67 ก, 11 Nov 2540 (scan) | https://download.asa.or.th/03media/04law/cba/mr/mr40-50.pdf | cl. 2–8 checked against the consolidation |
| **BMA44** | Bangkok ordinance on building control B.E. 2544, Gazette vol. 118 special pt 75 ง, 3 Aug 2544 | https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf | Consolidated text; **no Gazette scan found** |
| **Act** | Building Control Act B.E. 2522, consolidated to 2560 | https://download.asa.or.th/03media/04law/cba/cba22-upd60.pdf | s. 4, 9, 10, 13 |
| MR7 | No. 7 (B.E. 2517), parking, consolidated with Nos. 41 and 64 | https://download.asa.or.th/03media/04law/cba/mr/mr17-07-upd64.pdf | Full text |
| MR41 | No. 41 (B.E. 2537), size of parking space | https://download.asa.or.th/03media/04law/cba/mr37-41.pdf | Full text |
| **DPT-M** | DPT illustrated manual to MR55 | linked from https://www.yotathai.com/yotanews/rule55-buildinglaw-manual | pp. 31–32 (height plane) |
| **DPT-Q** | DPT collected official replies 2562 (2019) | https://data.yotathai.org/downloads/2562-3118b575/85ca7e4557-2562.pdf | pp. 42–43, 79, 81–84, 89, 134 |
| EIA | MNRE notification, Gazette vol. 141 special pt 4 ง, 5 Jan 2567 | https://asa-files.sgp1.cdn.digitaloceanspaces.com/03media/04law/eqa/ma66-06.pdf | Items 29–32 |
| EIA-2 | No. 2 amendment, Gazette vol. 142 special pt 260 ง, 31 Jul 2568 | https://asa-files.sgp1.cdn.digitaloceanspaces.com/03media/04law/eqa/ma68(02)-10.pdf | Via ASA's summary |

**Status labels**

- **CONFIRMED** – I read the wording in one of the documents above.
- **CONFIRMED-C** – I read it only in ASA's consolidated BMA44 text, not a Gazette scan. DPT's 2019 letter quotes BMA44 cl. 49 word for word and calls it "in force at present", which independently supports the copy.
- **SECONDARY** – from a news article, thesis abstract or summary.
- **UNCONFIRMED** – not found; stated as such.

**Thai text.** The ASA PDFs lose some tone marks and vowels when extracted (this is worst in BMA44). I restored them. Quotes marked "…" are excerpts. Re-copy from the PDF before showing any quote to end users.

**Are these the latest versions?** ASA's index (its MR55 file was last changed in September 2026) lists nothing newer on these subjects: the newest numbered regulation is No. 72 (Nov 2568), about rooftop solar panels. My searches found no No. 73 or later. That is evidence, not proof, because the Gazette index itself was unreachable.

---

## 2. Which rule wins: ministerial regulation or Bangkok ordinance?

**Act s. 9** – CONFIRMED
> "ในกรณีที่ได้มีการออกกฎกระทรวงกำหนดเรื่องใดตามมาตรา 8 แล้ว ให้ราชการส่วนท้องถิ่นถือปฏิบัติตามกฎกระทรวงนั้น เว้นแต่เป็นกรณีตามมาตรา 10"

Where a ministerial regulation covers a subject, local government must follow it, except under s. 10.

**Act s. 10** – CONFIRMED
> "(1) เป็นการออกข้อบัญญัติท้องถิ่นกำหนดรายละเอียดในเรื่องนั้นเพิ่มเติมจากที่กำหนดไว้ในกฎกระทรวงโดยไม่ขัดหรือแย้งกับกฎกระทรวงดังกล่าว (2) เป็นการออกข้อบัญญัติท้องถิ่นกำหนดเรื่องนั้นขัดหรือแย้งกับกฎกระทรวงดังกล่าวเนื่องจากมีความจำเป็นหรือมีเหตุผลพิเศษเฉพาะท้องถิ่น"

An ordinance may (1) add detail that does not conflict, or (2) conflict for special local reasons, but only with approval of the Building Control Committee **and** the Minister.

**In practice**
- BMA44 (Aug 2001) came after MR55 (Aug 2000), so its *stricter* rules read as added detail under s. 10(1). Apply both and take the stricter.
- Where BMA44 is *more lenient* (cl. 49 para 2, the 80 m road rule; cl. 50, the small-house exemption), it needs s. 10(2) approval. I did not find evidence of that approval. Conservative: ignore the lenient version, or offer it as an option that is off by default.
- MR68 (2020) is later than BMA44. If the two conflict, s. 9 para 3 favours the ministerial regulation, but that paragraph is written for ordinances made *before* any regulation existed. Conservative: do not rely on MR68's relaxation (R3).

---

## 3. Measuring height and floor area

There are **three different heights**. Use the right one for each test.

| Name in code | Used for | From | To | Source |
|---|---|---|---|---|
| `H_class` | "Is it a high-rise (≥ 23 m)?" | ground level as constructed | **rooftop floor**; for gable/hip roofs, top of the top storey's wall | Act s. 4; MR33 cl. 1; BMA44 cl. 5(110) |
| `H_plane` (MR55) | 2 × distance rule | road level **or** ground level as constructed | **highest part of the building**; gable/hip: top of top-storey wall | MR55 cl. 44 para 2 |
| `H_plane` (BMA44) | the same rule in Bangkok | **road level** | **highest part of the building**, no gable exception | BMA44 cl. 5(7) |

> MR33 cl. 1: "“อาคารสูง” หมายความว่า อาคารที่บุคคลอาจเข้าอยู่หรือเข้าใช้สอยได้โดยมีความสูงตั้งแต่ 23.00 เมตรขึ้นไป การวัดความสูงของอาคารให้วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า สำหรับอาคารทรงจั่วหรือปั้นหยาให้วัดจากระดับพื้นดินที่ก่อสร้างถึงยอดผนังของชั้นสูงสุด"

"High-rise": a building people may occupy or use, 23.00 m or more in height, measured from constructed ground level to the rooftop floor; for gable or hip roofs, to the top of the top storey's wall. **23.00 m exactly is a high-rise**, so low-rise means `H_class < 23.00`.

> BMA44 cl. 5(7): "“ความสูงของอาคาร” หมายความว่า ส่วนสูงของอาคารวัดตามแนวดิ่งจากระดับถนนขึ้นไปถึงส่วนของอาคารที่สูงที่สุด"

"Building height": measured vertically from road level to the highest part of the building.

A 22.9 m low-rise may therefore have a parapet and stair core above 23 m, but those parts still count under the sloping plane.

**Floor area** – MR33 cl. 1 as amended by No. 50 – CONFIRMED
> "“พื้นที่อาคาร” หมายความว่า พื้นที่ของพื้นของอาคารแต่ละชั้นที่บุคคลเข้าอยู่หรือเข้าใช้สอยได้ภายในขอบเขตด้านนอกของคานหรือภายในพื้นนั้น หรือภายในขอบเขตด้านนอกของผนังของอาคาร และหมายความรวมถึงเฉลียงหรือระเบียงด้วย แต่ไม่รวมพื้นดาดฟ้าและบันไดนอกหลังคา"

Every floor people can enter or use, to the **outer** edge of beams, slab or walls, **including balconies and verandas, excluding the roof deck and stairs outside the roof**. The definition does not exclude car parks or basements, so count them. BMA44 cl. 5(62) is similar but omits the roof-deck exclusion. Skybridges meeting MR55 cl. 32/1 are not counted. The city plan may count FAR area differently; use the zoning note for that.

**Extra-large building:** total floor area (or any one floor) ≥ 10,000 m² in one building. All of MR33's outline rules apply to it **even if it is under 23 m**.

**Large building (อาคารขนาดใหญ่):** > 2,000 m², or ≥ 15 m tall and > 1,000 m². Matters for parking.

---

## 4. Rules, one by one

Notation: `W` road right-of-way width; `S` setback into the plot from the road edge; `d_far(p)` horizontal distance from point `p` to the far side of the road; `A` land area; `H` building height; `z` height of a point.

### R1. Setback from a public road

**MR55 cl. 41** – CONFIRMED – clause not amended (No. 68 added a definition of "building line")
> "อาคารที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะที่มีความกว้างน้อยกว่า 6 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 3 เมตร
> อาคารที่สูงเกินสองชั้นหรือเกิน 8 เมตร ห้องแถว ตึกแถว บ้านแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะ … ที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะ
> (1) ถ้าถนนสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 6 เมตร
> (2) ถ้าถนนสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป แต่ไม่เกิน 20 เมตร ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 1 ใน 10 ของความกว้างของถนนสาธารณะ
> (3) ถ้าถนนสาธารณะนั้นมีความกว้างเกิน 20 เมตรขึ้นไป ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 2 เมตร"

Near a public road narrower than 6 m, set the building line back at least 3 m from the road centre. Buildings over two storeys or over 8 m, and shophouses, commercial, factory and public buildings: (1) road < 10 m: 6 m from the **centre**; (2) 10–20 m: one tenth of the road width from the road **boundary**; (3) > 20 m: 2 m from the boundary.

**BMA44 cl. 50** – CONFIRMED-C – same numbers. It adds "large buildings" to the list and exempts dwellings of up to 3 storeys or 10 m with ≤ 1,000 m²; MR55 has no such exemption.

**Geometry** (any condo, office or hotel over 8 m tall): every part of the building satisfies `dist(p, road edge) ≥ S(W)`:
```
S = 6 − W/2   if W < 10
S = W/10      if 10 ≤ W ≤ 20
S = 2         if W > 20
```
For a small building (≤ 2 storeys, ≤ 8 m, not one of the listed uses): `S = max(0, 3 − W/2)`.

"Building line" (แนวอาคาร, added 2020) means the outermost wall, column or stair, excluding open external fire stairs. Eaves and canopies are not named. **Conservative:** keep everything, balconies included, out of the strip. Under cl. 43 any canopy must be ≥ 3.25 m above the pavement.

### R2. Height versus road width (the sloping plane)

**MR55 cl. 44** – CONFIRMED – para 3 added by No. 68 (2020)
> "ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกินสองเท่าของระยะราบ วัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด
> ความสูงของอาคารให้วัดแนวดิ่งจากระดับถนนหรือระดับพื้นดินที่ก่อสร้างขึ้นไปถึงส่วนของอาคารที่สูงที่สุด สำหรับอาคารทรงจั่วหรือปั้นหยาให้วัดถึงยอดผนังของชั้นสูงสุด"

The height of the building at any point must not exceed twice the horizontal distance measured from that point, perpendicular to the opposite boundary of the public road nearest the building. Height is measured vertically from road level or constructed ground level to the highest part; for gable or hip roofs, to the top of the top storey's wall.

**BMA44 cl. 49 para 1** – CONFIRMED-C (also quoted in DPT-Q p. 82) – the same rule, using "แนวถนนด้านตรงข้าม" (opposite road line).

**Geometry:** for every point `p` of the building at height `z`: `d_far(p) ≥ z/2`, i.e. `z ≤ 2·d_far(p)`. For a straight road, `d_far = y + W`, giving a plane that starts at height `2W` over the road edge and rises 2 m per metre into the plot.

It is a **sloping plane applied point by point**, not one cap for the whole building. DPT's own manual (DPT-M p. 31) draws a 1:2 line cutting a stepped tower, and calls this the reason for stepped buildings.

**Canal or footpath next to the road.** DPT's letter มท 0710/12984 of 4 Sep 2562 (DPT-Q pp. 81–82), answering BMA about a site facing a 22.20–22.45 m road + 10.16–10.89 m canal + 1.50 m public footpath, said the case was comparable to an earlier appeal ruling that allowed the widths to be added. So `W_plane` may include a contiguous public canal, footpath or parallel road. Offer it as an option, off by default. Keep plain `W` for the setback formula, which the letter does not address.

### R3. Things on the roof

**MR55 cl. 44 para 3** (No. 68) – CONFIRMED
> "ในกรณีที่อาคารนั้นมีสิ่งที่สร้างขึ้นอย่างอื่นเป็นอาคารตามกฎหมายว่าด้วยการควบคุมอาคารตั้งอยู่บนหลังคา ดาดฟ้า หรือส่วนหนึ่งส่วนใดของอาคารด้วย ไม่ต้องนำความสูงของสิ่งที่สร้างขึ้นอย่างอื่นนั้น มาคิดรวมเป็นความสูงของอาคาร"

"Other constructed things" that legally count as buildings (tanks, masts and similar) on the roof are not added to the height. Whether a lift machine room or stair housing qualifies is unclear. **Conservative:** count parapets, stair and lift housings under the plane.

**MR55 cl. 51** (No. 68) – CONFIRMED: tanks ≥ 100 m³, transmission structures and other such structures ≥ 10 m tall need a distance from every plot line of `clamp(height/8, 3, 6)` m.

### R4. Two roads and corner plots

**MR55 cl. 45** (road on two sides) – CONFIRMED
> "อาคารหลังเดียวกันซึ่งมีถนนสาธารณะสองสายขนาดไม่เท่ากันขนาบอยู่เมื่อระยะระหว่างถนนสาธารณะสองสายนั้นไม่เกิน 60 เมตร และส่วนกว้างของอาคารตามแนวถนนสาธารณะที่กว้างกว่าไม่เกิน 60 เมตร ความสูงของอาคาร ณ จุดใดต้องไม่เกินสองเท่าของระยะราบที่ใกล้ที่สุดจากจุดนั้นไปตั้งฉากกับแนวเขตถนนสาธารณะด้านตรงข้ามของสายที่กว้างกว่า"

One building between two public roads of unequal width: if the roads are ≤ 60 m apart and the building is ≤ 60 m wide along the wider road, height is limited by the far side of the **wider** road only.

**MR55 cl. 46** (corner) – CONFIRMED
> "อาคารหลังเดียวกันซึ่งอยู่ที่มุมถนนสาธารณะสองสายขนาดไม่เท่ากัน ความสูงของอาคาร ณ จุดใดต้องไม่เกินสองเท่าของระยะราบที่ใกล้ที่สุด จากจุดนั้นไปตั้งฉากกับแนวเขตถนนสาธารณะด้านตรงข้ามของสายที่กว้างกว่า และความยาวของอาคารตามแนวถนนสาธารณะที่แคบกว่าต้องไม่เกิน 60 เมตร"

One building at the corner of two unequal roads: use the far side of the **wider** road; its length along the narrower road must not exceed 60 m (15 m for shophouses). DPT-M p. 32 draws both cases.

**Geometry**
```
if conditions met:  z ≤ 2 · d_far(p, wider road)
otherwise:          z ≤ 2 · min over all roads of d_far(p, road)     (conservative)
```
Setback R1 still applies to **each** road with that road's own `W`.

**BMA44 cl. 49 para 2** – CONFIRMED-C
> "กรณีอาคารตั้งอยู่ริมหรือห่างไม่เกิน 100 เมตร จากถนนสาธารณะที่กว้างไม่น้อยกว่า 80 เมตร และมีทางเข้าออกจากอาคารสู่ทางสาธารณะนั้นกว้างไม่น้อยกว่า 12 เมตร ให้คิดความสูงของอาคารจากความกว้างของถนนสาธารณะที่กว้างที่สุดเป็นเกณฑ์"

A building on, or within 100 m of, a public road ≥ 80 m wide with an access ≥ 12 m wide to it may use the widest road. This is a relaxation (see section 2): option, off by default.

**BMA44 cl. 51** (corner splay) – CONFIRMED-C
> "ที่ดินที่อยู่มุมถนนสาธารณะที่กว้างตั้งแต่ 3 เมตรขึ้นไปแต่ไม่เกิน 8 เมตร และมีมุมหักน้อยกว่า 135 องศา รั้วหรือกำแพงกั้นเขตต้องปาดมุมมีระยะไม่น้อยกว่า 4 เมตร และทำมุมกับแนวถนนสาธารณะเป็นมุมเท่าๆ กัน ห้ามมิให้รั้ว กำแพง หรือส่วนของอาคารยื่นล้ำเข้ามาในที่ดินส่วนที่ปาดมุม"

At a corner of roads 3–8 m wide with an angle under 135°, cut the corner by an isosceles triangle whose **cut edge is ≥ 4 m**; no fence, wall or building part may enter it. For interior angle θ, each leg = `2 / sin(θ/2)` (2.83 m at 90°). MR55 cl. 5 has the fence rule with no 8 m upper limit.

### R5. Distance from plot boundaries (non-high-rise)

**MR55 cl. 50** – CONFIRMED – not amended
> "ผนังของอาคารที่มีหน้าต่าง ประตู ช่องระบายอากาศหรือช่องแสง หรือระเบียงของอาคารต้องมีระยะห่างจากแนวเขตที่ดิน ดังนี้
> (1) อาคารที่มีความสูงไม่เกิน 9 เมตร ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 2 เมตร
> (2) อาคารที่มีความสูงเกิน 9 เมตร แต่ไม่ถึง 23 เมตร ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 3 เมตร
> ผนังของอาคารที่อยู่ห่างเขตที่ดินน้อยกว่าตามที่กำหนดไว้ใน (1) หรือ (2) ต้องอยู่ห่างจากเขตที่ดินไม่น้อยกว่า 50 เซนติเมตร เว้นแต่จะก่อสร้างชิดเขตที่ดินและอาคารดังกล่าวจะก่อสร้างได้สูงไม่เกิน 15 เมตร …"

Walls with windows, doors, vents or lights, and balconies: ≥ 2 m from the boundary if the building is ≤ 9 m tall, ≥ 3 m if > 9 m and < 23 m. Closer walls must be blind and ≥ 0.50 m away, unless built on the line, in which case the building may be at most 15 m tall and the neighbour must consent in writing. The roof edge on that side needs a solid parapet ≥ 1.80 m.

**BMA44 cl. 54** – CONFIRMED-C
> "อาคารด้านชิดที่ดินเอกชน ช่องเปิด ประตู หน้าต่าง ช่องระบายอากาศ หรือริมระเบียงสำหรับชั้น 2 ลงมาหรือสูงไม่เกิน 9 เมตร ต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 2 เมตร และสำหรับชั้น 3 ขึ้นไปหรือสูงเกิน 9 เมตร ต้องห่างไม่น้อยกว่า 3 เมตร"

Next to private land, openings and balcony edges on floors 1–2 or up to 9 m: 2 m; floor 3 up or above 9 m: 3 m.

**BMA44 cl. 55** – CONFIRMED-C – **stricter than MR55**
> "อาคารที่มีความสูงไม่เกิน 15 เมตร ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 1 เมตร ยกเว้นบ้านพักอาศัยที่มีพื้นที่ไม่เกิน 300 ตารางเมตร
> อาคารที่มีความสูงเกิน 15 เมตร ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 2 เมตร
> ที่ว่างตามวรรคหนึ่งและวรรคสองจะใช้ร่วมกับที่ว่างของอาคารอีกหลังหนึ่งไม่ได้ เว้นแต่ใช้ร่วมกับที่ว่างของอาคารสูงหรืออาคารขนาดใหญ่พิเศษ"

Buildings ≤ 15 m tall need ≥ 1 m of open space all round (except houses ≤ 300 m²); > 15 m need ≥ 2 m. This space cannot be shared with another building's, except a high-rise's or extra-large building's. In Bangkok this removes MR55's zero-lot-line and 0.5 m options for condos.

**Geometry** (Bangkok, side and rear edges, conservative):

| Building height H | Edge with openings/balcony | Blind edge |
|---|---|---|
| ≤ 9 m | 2 m | 1 m |
| 9 < H ≤ 15 | 3 m | 1 m |
| 15 < H < 23 | 3 m | 2 m |

Default to "with openings". Offer "blind wall" per edge.

### R6. High-rise / extra-large: road and frontage

**MR33 cl. 2** as replaced by No. 50 – CONFIRMED against the Gazette scan
> "ที่ดินที่ใช้เป็นที่ตั้งของอาคารสูงหรืออาคารขนาดใหญ่พิเศษที่มีพื้นที่อาคารรวมกันทุกชั้นไม่เกิน 30,000 ตารางเมตร ต้องมีด้านหนึ่งด้านใดของที่ดินนั้นยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร ยาวต่อเนื่องกันโดยตลอดจนไปเชื่อมต่อกับถนนสาธารณะอื่นที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร
> สำหรับ … มากกว่า 30,000 ตารางเมตร … ไม่น้อยกว่า 18.00 เมตร …
> ที่ดินด้านที่ติดถนนสาธารณะ … ต้องมีความกว้างไม่น้อยกว่า 12.00 เมตร ยาวต่อเนื่องกันโดยตลอดจนถึงบริเวณที่ตั้งของอาคาร และที่ดินนั้นต้องว่างเพื่อสามารถใช้เป็นทางเข้าออกของรถดับเพลิงได้โดยสะดวกด้วย"

Up to 30,000 m² total: one side of the plot ≥ 12 m long must adjoin a public road with right-of-way ≥ 10 m, continuous until it meets another public road ≥ 10 m. Over 30,000 m²: both roads ≥ 18 m. The plot must stay ≥ 12 m wide from the road to the building, and that strip must be clear for fire engines.

**Test:** `frontage ≥ 12`, `W ≥ 10` (or 18), user confirms the road stays that wide to the next qualifying road, and a 12 m wide clear corridor fits from road to building. DPT's 2562 reply (DPT-Q pp. 42–43), citing Central Administrative Court case 1412/2552, says one qualifying connection is enough; the road need not be that wide along its whole length or in every direction.

### R7. High-rise / extra-large: 6 m perimeter

**MR33 cl. 4** (No. 50) – CONFIRMED against the Gazette scan
> "ส่วนที่เป็นขอบเขตนอกสุดของอาคารสูงหรืออาคารขนาดใหญ่พิเศษไม่ว่าจะอยู่ในระดับเหนือพื้นดินหรือต่ำกว่าระดับพื้นดินต้องห่างจากเขตที่ดินของผู้อื่นหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร ทั้งนี้ ไม่รวมถึงส่วนที่เป็นฐานรากของอาคาร"

The outermost part of the building, **above or below ground**, must be ≥ 6 m from others' land or a public road, foundations excepted.

**MR33 cl. 3** (No. 50) – CONFIRMED against the Gazette scan
> "อาคารสูงหรืออาคารขนาดใหญ่พิเศษต้องจัดให้มีถนนที่มีผิวการจราจรกว้างไม่น้อยกว่า 6.00 เมตร ที่ปราศจากสิ่งปกคลุมโดยรอบอาคาร เพื่อให้รถดับเพลิงสามารถเข้าออกได้โดยสะดวก"

A road with a carriageway ≥ 6 m, uncovered, must run all round the building for fire engines. It may lie in the no-build strip beside a road. If a road-widening line is in force, count from that line.

**Geometry:** `footprint(all levels, including basement) ⊆ inset(plot, 6 m)`. The 6 m ring stays uncovered at every height, so no overhang or balcony may project into it. The inset must be computed from every edge of the polygon.

### R8. High-rise / extra-large: FAR, open space, roof, vehicles

All MR33 – CONFIRMED.
- **cl. 5 (No. 50):** "…อัตราส่วนพื้นที่อาคารรวมกันทุกชั้นของอาคารทุกหลังต่อพื้นที่ดินที่ใช้เป็นที่ตั้งอาคารไม่เกิน 10 ต่อ 1" – total floor area of **all buildings on the site** ÷ land ≤ 10. The city plan is normally lower.
- **cl. 6 (No. 50):** "(1) อาคารที่อยู่อาศัยต้องมีที่ว่างไม่น้อยกว่าร้อยละ 30 ของพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร (2) … ร้อยละ 10 …" – open space ≥ 30 % of land for residential, ≥ 10 % otherwise; any residential part triggers 30 %.
- **cl. 29 (No. 50), high-rise only:** "อาคารสูงต้องมีดาดฟ้าและมีพื้นที่บนดาดฟ้าขนาดกว้าง ยาว ด้านละไม่น้อยกว่า 10.00 เมตร เป็นที่โล่งและว่างเพื่อใช้เป็นทางหนีไฟทางอากาศได้" – there must be a flat roof with a clear 10 × 10 m area. **The envelope therefore cannot taper to a point:** the top usable plate must contain a 10 × 10 m square.
- **cl. 29/1 (No. 69, 2021):** one uncovered fire-engine bay ≥ 3 × 10 m and one ambulance bay ≥ 2.4 × 7 m (2.85 m clear height), the latter ≤ 60 m walk from the fire lift or exit.
- **cl. 22:** at least 2 fire stairs from the top floor or roof to the ground, ≤ 60 m apart along the corridor.

### R9. Basements

- **MR33 cl. 7 (No. 50)** – CONFIRMED: "พื้นของอาคารที่ต่ำกว่าระดับพื้นดินตามวรรคหนึ่ง ห้ามใช้เป็นที่อยู่อาศัย" – below-ground floors may not be dwellings; separate ventilation and wastewater systems required.
- **MR33 cl. 8 (No. 50)** – CONFIRMED: from the 3rd basement level down, or ≥ 7 m below the road in front, needs lifts and pressurised fire stairs.
- **Outline:** 6 m from every plot line (R7) for high-rise/extra-large.
- **Low-rise basement:** I found no explicit underground distance in MR55. R1's setback is not limited to above ground. **Conservative:** use the above-ground setbacks below ground too.

### R10. Open space (non-high-rise)

**MR55 cl. 33** – CONFIRMED
> "(1) อาคารอยู่อาศัย และอาคารอยู่อาศัยรวม ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ชั้นใดชั้นหนึ่งที่มากที่สุดของอาคาร (2) ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะ และอาคารอื่นซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ชั้นใดชั้นหนึ่งที่มากที่สุดของอาคาร แต่ถ้าอาคารดังกล่าวใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)"

30 % (residential, including mixed use) or 10 % (other) **of the largest floor**.

**BMA44 cl. 52(1)–(2)** – CONFIRMED-C
> "(1) อาคารอยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ที่ดิน (2) … ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ที่ดิน แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)"

The same percentages **of the land area**. This is always at least as strict, because the largest floor cannot exceed the land.

**Geometry:** `area(union of the vertical projections of everything higher than 1.20 m) ≤ 0.70·A` (residential) or `0.90·A` (other). Open space may hold pools, parking, waste areas and uncovered structures ≤ 1.20 m high. Area under a qualifying skybridge counts as open. A fully buried basement does not reduce it.

### R11. Front open space and "being beside the public way" (Bangkok only)

**BMA44 cl. 52(6)** – CONFIRMED-C (excerpt)
> "อาคารพาณิชย์ โรงงานอุตสาหกรรม คลังสินค้า อาคารสาธารณะ อาคารสูงเกิน 2 ชั้นหรือสูงเกิน 8 เมตร ยกเว้นอาคารอยู่อาศัยสูงไม่เกิน 3 ชั้น ที่ไม่อยู่ริมทางสาธารณะ ให้มีที่ว่างด้านหน้ากว้างไม่น้อยกว่า 6 เมตร อาคารตามวรรคหนึ่งถ้าสูงเกิน 3 ชั้น ให้มีที่ว่างกว้างไม่น้อยกว่า 12 เมตร"

**BMA44 cl. 53** – CONFIRMED-C
> "แนวอาคารด้านที่ประชิดติดริมทางสาธารณะ ต้องมีความยาวมากกว่า 1 ใน 8 ส่วนของความยาวเส้นรอบรูปภายนอกของอาคาร ทั้งนี้ แนวอาคารด้านที่ประชิดติดทางสาธารณะต้องห่างทางสาธารณะไม่เกิน 20 เมตร"

A building counts as beside the public way, and avoids the front-space rule, only if the façade facing it is **longer than 1/8 of the building's outer perimeter and within 20 m** of it. Otherwise it needs a front open space ≥ 6 m wide, or ≥ 12 m if over 3 storeys, running for ≥ 1/6 of the perimeter and linked to the public way by an internal road ≥ 6 m wide (≥ 5 m clear if it passes under a building).

**Checklist test:** `facade_len > perimeter/8 AND facade_dist ≤ 20`; if false, require the 6/12 m front space. This mostly affects flag-shaped plots.

**BMA44 cl. 52(7)** – CONFIRMED-C: commercial and public buildings (which MR55 defines to include hotels and shopping centres) need an uncovered walkway ≥ 2 m wide behind the building. Set the rear edge to at least 2 m for these.

### R12. Canals, rivers, lakes

**MR55 cl. 42** – CONFIRMED; BMA44 has no equivalent, so this governs
> "…ถ้าแหล่งน้ำสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 3 เมตร แต่ถ้าแหล่งน้ำสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 6 เมตร สำหรับ… แหล่งน้ำสาธารณะขนาดใหญ่ เช่น บึง ทะเลสาบ หรือทะเล … ไม่น้อยกว่า 12 เมตร"

**Geometry:** distance from the water's boundary ≥ 3 m (width < 10 m), 6 m (≥ 10 m), 12 m (marsh, lake, sea). Bridges, dams, fences, drains, piers, signs and open parking are exempt.

Where a state agency has built a flood wall, measure from the wall's water-side face, not the title boundary: DPT มท 0710/4433, 9 Sep 2562 (DPT-Q p. 79), about the Chao Phraya in Samphanthawong. For the tool, use the plot edge as the water boundary; that is conservative when the wall lies outside the plot.

### R13. Distance between buildings on the same land

**MR55 cl. 48**, fully replaced by No. 61 (2550) – CONFIRMED. Applies to buildings under 23 m.

| Wall A | Wall B | Minimum gap |
|---|---|---|
| openings, ≤ 9 m | openings, ≤ 9 m | 4 m |
| openings, ≤ 9 m | openings, 9–23 m | 5 m |
| openings, 9–23 m | openings, 9–23 m | 6 m |
| blind, ≤ 15 m | openings, ≤ 9 m | 2 m |
| blind, ≤ 15 m | openings, 9–23 m | 3 m |
| blind, 15–23 m | openings, ≤ 9 m | 2.5 m |
| blind, 15–23 m | openings, 9–23 m | 3.5 m |
| blind, 15–23 m | blind, 15–23 m | 1 m |

> Excerpt, (1)(ค): "อาคารที่มีความสูงเกิน 9 เมตร แต่ไม่ถึง 23 เมตร ผนังหรือระเบียงของอาคารต้องอยู่ห่างจากผนังหรือระเบียงของอาคารอื่นที่มีความสูงเกิน 9 เมตร แต่ไม่ถึง 23 เมตร ไม่น้อยกว่า 6 เมตร"

BMA44 cl. 55 (unshared open space) also applies: two buildings over 15 m need 2 + 2 = 4 m even if both walls are blind; take the larger. For a high-rise, cl. 48 gives no number; the 6 m fire road round each building (R7) sets a 6 m minimum gap.

### R14. Interior rules that set the number of floors and units

| Rule | Value | Source | Status |
|---|---|---|---|
| Unit size, อาคารอยู่อาศัยรวม | ≥ 20 m² internal per unit ("ต้องมีพื้นที่ภายในแต่ละหน่วยที่ใช้เพื่อการอยู่อาศัยไม่น้อยกว่า 20 ตารางเมตร") | MR55 cl. 19 | CONFIRMED |
| Bedroom | ≥ 8 m², narrow side ≥ 2.50 m | MR55 cl. 20 | CONFIRMED |
| Corridor | ≥ 1.50 m (อาคารอยู่อาศัยรวม, office, public) | MR55 cl. 21 | CONFIRMED |
| Vertical height, dwelling, hotel room, corridor | ≥ 2.60 m **floor to floor** | MR55 cl. 22 | CONFIRMED |
| Vertical height, office, restaurant | ≥ 3.00 m floor to floor | MR55 cl. 22 | CONFIRMED |
| Vertical height, shop, meeting room | ≥ 3.50 m floor to floor | MR55 cl. 22 | CONFIRMED |
| Balcony height | ≥ 2.20 m | MR55 cl. 22 | CONFIRMED |
| Parking floor | ≥ 2.10 m clear | MR41 cl. 4 | CONFIRMED |
| Low-rise fire stair | ≥ 1, for 4 storeys up to 23 m | MR55 cl. 27 | CONFIRMED |
| Fire stairs in Bangkok | ≤ 60 m apart; dead end ≤ 10 m | BMA44 cl. 44 | CONFIRMED-C |

**Correction to the brief:** the legal height is **floor to floor, not floor to ceiling**. MR55 cl. 22: "ระยะดิ่งตามวรรคหนึ่งให้วัดจากพื้นถึงพื้น". DPT repeated this in writing on 31 Oct 2562 (DPT-Q p. 89). The legal minimum for a condo storey is therefore 2.60 m; real projects use more, so make storey height an input.

### R15. Parking

MR7 (1974, amended by Nos. 41 and 64) is still listed as current by ASA, and I found no replacement. BMA44 chapter 9 applies as well. BMA44 cl. 85: use the larger total; round each use **up**.

| Use | Trigger | Spaces, BMA44 cl. 83–84 | Spaces, MR7 cl. 2–3 (old Bangkok municipality area) |
|---|---|---|---|
| Condo | units ≥ 60 m² | 1 per unit | 1 per unit |
| Office | ≥ 300 m² | 1 per 60 m² | 1 per 60 m² |
| Hotel | BMA44: any; MR7: hall or commercial area ≥ 300 m² | 10 for the first 30 rooms; 1 per 5 rooms to 100; then 1 per 10 | 1 per 10 m² of hall + 1 per 20 m² of commercial area |
| Hall (ห้องโถง) | in hotels, large buildings | 1 per 10 m² | 1 per 10 m² |
| **Any large building** | > 2,000 m², or ≥ 15 m tall and > 1,000 m² | 1 per 120 m² **or** the sum by use, whichever is greater | same |

> BMA44 cl. 84(3): "อาคารอยู่อาศัยรวมหรืออาคารชุด ให้มีที่จอดรถ 1 คันต่อ 1 ห้องชุด"
> BMA44 cl. 84(16): "อาคารขนาดใหญ่ ให้มีที่จอดรถ 1 คันต่อพื้นที่อาคาร 120 ตารางเมตร หรือให้มีที่จอดรถตามจำนวนที่กำหนดของแต่ละประเภทของอาคารที่ใช้เป็นที่ประกอบกิจการในอาคารขนาดใหญ่นั้นรวมกัน ทั้งนี้ ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์บังคับ"

Status: BMA44 CONFIRMED-C; MR7 CONFIRMED.

**For a condo:** `spaces = max(ceil(GFA/120), number of units ≥ 60 m²)` once it is a large building. With small units, GFA/120 usually decides.

**Space size** (BMA44 cl. 86; MR41 cl. 2, both read): width ≥ 2.40 m; length ≥ 5.00 m perpendicular, ≥ 6.00 m parallel or < 30°, ≥ 5.50 m when angled. MR41 adds that 5.00 m perpendicular bays may not be on a one-way aisle.
**Aisle** (BMA44 cl. 88): 3.5 m (< 30°), 5.5 m (30–60°), 6 m (> 60°). Entrance ≥ 6 m two-way, 3.5 m one-way.
**Location:** entrance centreline ≥ 20 m from a junction, ≥ 50 m from the foot of a bridge ramp; ≥ 15 spaces need a public way ≥ 6 m (cl. 89–91). Ramps ≤ 15 %, straight sections rise ≤ 5 m; curved: inner radius ≥ 6 m, ≤ 12 % (cl. 99).
**Mechanical car-park building** (MR41 cl. 6): 6 m from others' land and public roads if ≥ 23 m tall, 3 m if lower. MR33 does not apply to these (cl. 1 ทวิ).

### R16. EIA thresholds (information only)

**EIA item 31** – CONFIRMED (read on the page)
> "อาคารอยู่อาศัยรวมตามกฎหมายว่าด้วยการควบคุมอาคาร – ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ ๘๐ ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ ๔,๐๐๐ ตารางเมตรขึ้นไป"

Residential (condo, apartment): **≥ 80 units or ≥ 4,000 m² of usable area.** Hotels (item 30): the same figures by rooms. The 2025 amendment changed item 27 (high-rise and extra-large buildings used for shops or private offices, or beside listed rivers and coasts; ≥ 23 m or ≥ 10,000 m²) per ASA's summary (SECONDARY); I saw no change to items 30–31. "พื้นที่ใช้สอย" (usable area) is not the same term as พื้นที่อาคาร; conservatively compare GFA.

---

## 5. Special height limits in Bangkok

These depend on location, so the tool needs map layers or a clear "check this" warning. **I could not compile a complete list.**

| Area | Limit | Source | Status |
|---|---|---|---|
| New Parliament (Kiak Kai), parts of Bang Sue and Dusit | Zone 1 (0–200 m from the compound): **16 m**. Zone 2 (next 100 m): **23 m**; 16 m if 15–45 m from the river. Both: 3–15 m from the Chao Phraya, 8 m; 0–3 m, no buildings. Height is to the **highest part**. | Ministerial Regulation B.E. 2560, Gazette vol. 134 pt 25 ก, 28 Feb 2560: https://reic.or.th/Upload/25_353_1540363439_85809.PDF | CONFIRMED text; current status not re-checked |
| Narathiwat Ratchanakharin Rd, both sides, Surawong to the river | Within **15 m of the road boundary**: no shophouses, commercial or large buildings, hotels, or anything > 12 m tall or > 2,000 m² | BMA ordinance B.E. 2540: https://infocenter.oic.go.th/FILEWEB/CABINFOCENTER3/DRAWER084/GENERAL/DATA0000/00000367.PDF | CONFIRMED text; not in the 2566 repeal list; current status unconfirmed |
| **37 main roads** with similar 15 m strips | No construction within 15 m of the road boundary (listed types) | Chula thesis abstract, 2017: https://digital.car.chula.ac.th/chulaetd/1231 | SECONDARY; **road list not obtained** |
| Inner Rattanakosin | 16 m | BMA ordinance 2528, via https://www.thebangkokinsight.com/news/columnists/1636065/ (Apr 2569) | SECONDARY |
| Outer Rattanakosin | 16 m; 37 m in one sub-area | BMA ordinance 2530, same article | SECONDARY |
| Don Mueang air-safety zone | Area ก: approach funnels to 15 km, naming parts of **Bang Sue, Dusit, Phaya Thai, Chatuchak**, Bang Khen, Don Mueang. Area ข: 6 km round the airport. | Gazette vol. 114 pt 86 ง, 28 Oct 2540: https://download.asa.or.th/03media/04law/ava/ma40-bkk.pdf (map: ma40-bkk_map.jpg) | CONFIRMED zone; **no height figure in the notice** |
| Suvarnabhumi air-safety zone | Lat Krabang, Prawet, Min Buri, Nong Chok, Khlong Sam Wa, Saphan Sung; no central districts | Gazette vol. 125 special pt 26 ง, 6 Feb 2551: https://download.asa.or.th/03media/04law/ava/ma51-smp.pdf | CONFIRMED zone |

Eleven older area ordinances, including the one round the Thailand Cultural Centre, were repealed on 22 Mar 2566 (https://download.asa.or.th/03media/04law/cba/bb/bb66.pdf, CONFIRMED).

From memory, not verified: building inside an air-safety zone needs permission from the civil aviation authority under the Air Navigation Act, and there are further height controls along parts of the Chao Phraya and round some palaces. Treat both as open questions.

---

## 6. Ambiguities, and what to code

| # | Question | Options | Conservative default |
|---|---|---|---|
| 1 | cl. 44: one height for the building, or point by point? | (a) sloping plane; (b) whole-building cap from the front wall | (a) is DPT's own published reading. (b) is stricter but contradicted by the manual. **Use (a).** |
| 2 | Is `W` the asphalt or the right-of-way? | carriageway; เขตทาง | Text says เขต (boundary). Use the right-of-way; if the user knows only the asphalt, that number is safe for the plane and the R6 test, but **not** for R1 on wider roads (asphalt 10 m gives S = 1.0, a true 18 m right-of-way gives 1.8). With uncertain W, use S = 2 for W ≥ 10. |
| 3 | Distance when the road bends or `p` is off the end of the frontage | (a) perpendicular to the extended line; (b) shortest distance to the actual far edge | (a) never exceeds (b) for one straight segment. Offset the road edge by W, extend it past the plot, take the minimum. |
| 4 | Base level: road or ground? | "ระดับถนนหรือระดับพื้นดิน" gives no rule for choosing; BMA44 says road | Measure from the **lower** of the two. |
| 5 | Does "highest part" include parapets, stair and lift housings? | yes / only as MR68 exempts | Count them. |
| 6 | Corner building > 60 m along the narrower road | (a) forbidden; (b) loses the wider-road benefit | Text says "must not exceed 60 m". Flag as **fail**, and also show the envelope using the stricter road. |
| 7 | Two roads of equal width | cl. 45–46 say "unequal" only | Minimum over both roads. |
| 8 | 2 m / 3 m opening distance: by building height (MR55) or by level (BMA44)? | whole wall 3 m; lower floors 2 m | Whole building 3 m if H > 9 m. |
| 9 | May blind walls sit on the plot line? | MR55 yes (≤ 15 m, with consent); BMA44 cl. 55 requires 1–2 m | No, in Bangkok. |
| 10 | Is a hotel "residential" for open space? | อาคารอยู่อาศัย covers temporary stays (30 %); hotels are listed as public buildings (10 %) | 30 %; let the user switch to 10 %. |
| 11 | Does the 1-per-unit parking rule cover all units, or only those ≥ 60 m²? | both readings possible | Count units ≥ 60 m², then apply the GFA/120 test. The strict version counts all units if any is ≥ 60 m². |
| 12 | Does GFA for the 120 m² parking test include parking floors? | the definition does not exclude them | Include them. |
| 13 | May balconies enter the setback? | "building line" names wall, column, stair only | No projections. |
| 14 | "Height" for the 9/15/23 m bands in cl. 48, 50, 54, 55 | rooftop floor or highest part; not defined for these clauses | Highest part for 9 and 15 m; rooftop floor for the 23 m class. |

---

## 7. How the rules combine, by road width

Straight road, plot behind it. `H_front` = height allowed by the plane at the minimum setback; "depth to 23 m" = distance from the road edge at which the plane reaches 23 m. All values computed from sections 4–5 formulas.

| W (m) | Low-rise setback S | Low-rise H_front = 2(S+W) | Depth to 23 m | High-rise allowed? | High-rise H_front at 6 m | Depth for 60 m | Depth for 100 m |
|---|---|---|---|---|---|---|---|
| 6 | 3.0 | 18.0 | 5.5 | **No** | – | – | – |
| 8 | 2.0 | 20.0 | 3.5 | **No** | – | – | – |
| 10 | 1.0 | 22.0 | 1.5 | Yes, ≤ 30,000 m² | 32 | 20 | 40 |
| 12 | 1.2 | 26.4 → capped < 23 | 1.2 | Yes, ≤ 30,000 m² | 36 | 18 | 38 |
| 18 | 1.8 | 39.6 → capped < 23 | 1.8 | Yes, > 30,000 m² too | 48 | 12 | 32 |
| 30 | 2.0 | 64.0 → capped < 23 | 2.0 | Yes, > 30,000 m² too | 72 | 6 | 20 |

What this shows:
- **6 and 8 m roads:** only low-rise, under 10,000 m² per building. The plane trims the front top edge.
- **10–12 m roads:** both types are legal; a high-rise loses 6 m on every side and steps back.
- **From W = 12 m** the plane never touches a sub-23 m rooftop floor; only the 23 m cap matters. Parapets and stair cores still need checking.
- **Smallest high-rise plot:** 6 + 10 + 6 = 22 m in each direction, from the 6 m ring and the 10 × 10 m roof.

**Order of operations for the tool**
1. Offset each edge by its setback and intersect (inset polygon). Subtract the corner splay and water strips.
2. Extrude to the class cap (just under 23 m, or unlimited).
3. Cut with the plane(s) `z ≤ 2·d_far`.
4. Cut with any special-zone cap.
5. Check areas: coverage, FAR 10 (high-rise/extra-large), city-plan FAR/OSR, then parking, then EIA.
6. If low-rise GFA reaches 10,000 m², switch to the high-rise rules and recompute.

---

## 8. Worked example (use as a test)

**Plot:** rectangle, 40 m along the road × 50 m deep; `A = 2,000 m²`; vertices (0,0) (40,0) (40,50) (0,50). Road on `y = 0`, **W = 12 m**. Condo, openings on all sides. Flat ground at road level. No special zones. City-plan limits ignored.

### Case A: low-rise
- Setbacks: road `12/10 = 1.2`; sides and rear `3`. Buildable region: `3 ≤ x ≤ 37`, `1.2 ≤ y ≤ 47`.
- Plane at the front: `2(1.2 + 12) = 26.4 > 23`, so it does not cut. Cap: 23 m.
- Region area = 34 × 45.8 = **1,557.2 m²** = 77.86 % of the land → **exceeds 70 %**. Largest footprint = **1,400 m²**.
- Envelope volume = 1,557.2 × 23 = **35,815.6 m³**.
- EIA: any scheme with ≥ 80 units or ≥ 4,000 m² of usable area triggers it.

### Case B: high-rise
- Road test: W = 12 ≥ 10, frontage 40 ≥ 12 → pass up to 30,000 m².
- Inset 6 m: `6 ≤ x ≤ 34`, `6 ≤ y ≤ 44`; 28 × 38 = **1,064 m²** = 53.2 % → open space passes.
- Plane: `z ≤ 2(y + 12)`: 36 m at y = 6, **112 m** at y = 44.
- Envelope volume = 28 × (56² − 18²) = **78,736 m³**.
- FAR cap here: 10 × 2,000 = **20,000 m²**.
- Floors at 3.2 m floor to floor, no parapet: full plates up to floor 11 (35.2 m); floor 12 starts at y = 7.2 (1,030.4 m²). Cumulative area is **19,992.0 m² at floor 21** (67.2 m) and 20,574.4 m² at floor 22, so FAR 10 stops it at **21 floors**. By geometry alone, 28 floors fit before the plate is less than 10 m deep.
- Parking at 19,992 m²: ceil(19,992 / 120) = **167 spaces**.

### Point tests, Case B
| Point (y, z) | 2(y + 12) | Expected |
|---|---|---|
| (6, 36.0) | 36 | inside (on the limit) |
| (6, 36.1) | 36 | outside |
| (20, 64.0) | 64 | inside |
| (20, 64.1) | 64 | outside |
| (5.9, 10) | – | outside (6 m ring) |

### Case A with other road widths (same plot)
| W | S | Region area m² | Envelope volume m³ |
|---|---|---|---|
| 6 | 3.0 | 1,496.0 | 34,195.5 |
| 8 | 2.0 | 1,530.0 | 35,113.5 |
| 10 | 1.0 | 1,564.0 | 35,963.5 |
| 12 | 1.2 | 1,557.2 | 35,815.6 |
| 18 | 1.8 | 1,536.8 | 35,346.4 |
| 30 | 2.0 | 1,530.0 | 35,190.0 |

Case B volume for W = 10 / 18 / 30: 74,480 / 91,504 / 117,040 m³. Volumes use a cap of exactly 23 m; the legal cap is "less than 23".

---

## 9. Not confirmed

1. **No direct access** to the Royal Gazette, DPT or Krisdika sites. No Gazette scan of BMA44 seen; ASA shows no amendment to it, but absence was not independently proven.
2. **No replacement for MR7 (parking)** found; not proven that none exists.
3. **The 37-road list** for the 15 m strips, and whether each ordinance is still in force. This can remove the front 15 m of a main-road plot, so it is the most important gap.
4. **Rattanakosin limits** come from one news article; no map or primary text.
5. **Chao Phraya and palace-area height controls**: nothing primary found beyond the Parliament zone.
6. **Airport height figures**: the notices define areas, not heights.
7. Whether BMA44's relaxations received s. 10(2) approval.
8. A 2566 draft ordinance requiring green area equal to 50 % of open space passed its first reading (SECONDARY: https://thestandard.co/?p=812829); I found no enactment.
9. Hotel-specific rules (Hotel Act regulations; B.E. 2566 fire-safety regulation) and accessibility rules (B.E. 2548 and 2564) were located but not analysed.
10. EIA-2's effect was taken from ASA's summary.
