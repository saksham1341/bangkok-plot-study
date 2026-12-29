/**
 * The law behind each check: plain explanation, Thai text, translation, source.
 * Every Thai quote was compared by eye with the page image of the document it links to (28 Dec 2026).
 * Links go to copies kept by the Association of Siamese Architects; the Royal Gazette site does not open for us.
 */
import type { Brief, Site } from './types'
import { sizeText, USE_NAME, needText, ZONES } from './zones'

/** `thai` is left out where we link to the page but have not copied the wording. */
export interface Clause { law: string; thai?: string; english: string; url: string }
export interface Why {
  /** One or two plain sentences: what the rule is for and how we measured it. */
  plain: string
  clauses: Clause[]
  /** Where the law can be read two ways. */
  unclear?: { strict: string; looser: string }
}

const ASA = 'https://download.asa.or.th/03media/04law/'
const plan = (page: number) => `${ASA}cpa/mr56-bma-full.pdf#page=${page}`
const mr55 = (page: number) => `${ASA}cba/mr/mr43-55-upd68(bm).pdf#page=${page}`
const mr33 = (page: number) => `${ASA}cba/mr/mr35-33-upd69.pdf#page=${page}`
const bma = (page: number) => `${ASA}cba/bb/bb44-03.pdf#page=${page}`
const PLAN = 'Bangkok city plan 2013', MR55 = 'Ministerial Regulation 55 (2000)', MR33 = 'Ministerial Regulation 33 (1992, amended 1997)', BMA = 'Bangkok building ordinance 2001'

/** Wording for zone พ.3, copied out. The other zones follow the same pattern with other numbers. */
const SIZE: Record<Brief['use'], Clause> = {
  condo: {
    law: `${PLAN}, clause 20 (9)`, url: plan(44),
    thai: 'การอยู่อาศัยประเภทอาคารอยู่อาศัยรวมที่มีพื้นที่อาคารรวมเกิน ๕,๐๐๐ ตารางเมตร เว้นแต่ … (ข) การอยู่อาศัยที่มีพื้นที่อาคารรวมเกิน ๑๐,๐๐๐ ตารางเมตร ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า ๓๐ เมตร หรือตั้งอยู่ภายในระยะ ๕๐๐ เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน',
    english: 'Not allowed: blocks of homes over 5,000 m² of total building area, except … (b) over 10,000 m² beside a public road at least 30 m wide, or within 500 m of the area around a rail transit station.',
  },
  office: {
    law: `${PLAN}, clause 20 (11)`, url: plan(44),
    thai: 'สำนักงานที่มีพื้นที่ประกอบการเกิน ๕,๐๐๐ ตารางเมตร เว้นแต่ … (ข) สำนักงานที่มีพื้นที่ประกอบการเกิน ๑๐,๐๐๐ ตารางเมตร ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า ๓๐ เมตร หรือตั้งอยู่ภายในระยะ ๕๐๐ เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน',
    english: 'Not allowed: offices over 5,000 m² of operating area, except … (b) over 10,000 m² beside a public road at least 30 m wide, or within 500 m of the area around a rail transit station.',
  },
  hotel: {
    law: `${PLAN}, clause 20 (8)`, url: plan(44),
    thai: 'โรงแรมตามกฎหมายว่าด้วยโรงแรมที่มีจำนวนห้องพักเกิน ๘๐ ห้อง เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า ๑๖ เมตร หรือตั้งอยู่ภายในระยะ ๕๐๐ เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน',
    english: 'Not allowed: hotels with more than 80 rooms, except beside a public road at least 16 m wide, or within 500 m of the area around a rail transit station.',
  },
}

/** The zone's own clause on sizes: copied wording for พ.3, our summary for the rest. */
const sizeClause = ({ zone, use }: Brief): Clause => {
  const z = ZONES[zone]
  if (zone === 'พ.3') return SIZE[use]
  const text = z.uses[use].map((b) => `${b.upTo === Infinity ? 'any larger size' : `up to ${sizeText(use, b.upTo)}`}${b.road ? ` with ${needText(b)}` : ""}`).join('; ')
  return { law: `${PLAN}, clause ${z.clause}`, url: plan(z.pages[0]), english: `Zone ${zone}, ${USE_NAME[use].toLowerCase()}: ${text}.` }
}
const ratio = (zone: Brief['zone'], thai: string, english: string): Clause => {
  const z = ZONES[zone]
  return { law: `${PLAN}, clause ${z.clause}${zone === 'พ.3' ? thai.includes('อัตราส่วนพื้นที่อาคารรวม') ? ' (1)' : ' (2)' : ''}`, url: plan(z.pages[1]), ...(zone === 'พ.3' ? { thai } : {}), english }
}

const STRIP: Record<string, Clause> = {
  naradhiwas: {
    law: 'Bangkok ordinance on Naradhiwas Rajanagarindra Road 1997, clause 3', url: `${ASA}cba/bb/bb40-04.pdf#page=2`,
    thai: 'อาคารที่มีความสูงจากระดับถนนถึงส่วนที่สูงที่สุดของอาคารเกินสิบสองเมตร อาคารที่มีพื้นที่รวมกันทุกชั้นในหลังเดียวกันเกินหนึ่งพันตารางเมตร … ภายในระยะสิบห้าเมตรจากเขตถนนทั้งสองฟากของถนนนราธิวาสราชนครินทร์',
    english: 'Banned, among others: buildings over 12 m from road level to their highest part, and buildings over 1,000 m² in total … within 15 m of the road boundary on both sides of Naradhiwas Rajanagarindra Road.',
  },
  rama3: {
    law: 'Bangkok ordinance on certain building types (no. 2) 2002, clause 3', url: `${ASA}cba/bb/bb45.pdf#page=1`,
    thai: '(10) อาคารที่มีความสูงจากระดับถนนถึงส่วนที่สูงที่สุดของอาคารเกิน 15 เมตร … (11) อาคารที่มีพื้นที่รวมกันทุกชั้นในหลังเดียวกันเกินสองพันตารางเมตร … ภายในระยะสิบห้าเมตรจากเขตถนน',
    english: 'Banned, among others: (10) buildings over 15 m from road level to their highest part … (11) buildings over 2,000 m² in total … within 15 m of the road boundary.',
  },
  ratchada: {
    law: 'Bangkok ordinance on Ratchadaphisek Road 1987, clause 3', url: `${ASA}cba/bb/bb30-03.pdf#page=2`,
    thai: 'ห้ามมิให้บุคคลใดก่อสร้างห้องแถว ตึกแถว อาคารพาณิชย์ อาคารขนาดใหญ่ โรงมหรสพ โรงแรม ศูนย์การค้า คลังสินค้า โรงงานอุตสาหกรรม … ภายในระยะ ๑๕ เมตร จากเขตถนนทั้งสองฟากของถนนรัชดาภิเษก',
    english: 'Nobody may build shophouses, commercial buildings, large buildings, theatres, hotels, shopping centres, warehouses or factories … within 15 m of the road boundary on both sides of Ratchadaphisek Road.',
  },
}

const HIGH: Clause = {
  law: `${MR33}, clause 1`, url: mr33(1),
  thai: '“อาคารสูง” หมายความว่า อาคารที่บุคคลอาจเข้าอยู่หรือเข้าใช้สอยได้โดยมีความสูงตั้งแต่ 23.00 เมตรขึ้นไป การวัดความสูงของอาคารให้วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า',
  english: '“High-rise building” means a building people may occupy or use that is 23.00 m tall or more, measured from the finished ground to the roof deck.',
}
const EDGE: Clause = {
  law: `${MR33}, clause 4`, url: mr33(2),
  thai: 'ส่วนที่เป็นขอบเขตนอกสุดของอาคารสูงหรืออาคารขนาดใหญ่พิเศษไม่ว่าจะอยู่ในระดับเหนือพื้นดินหรือต่ำกว่าระดับพื้นดินต้องห่างจากเขตที่ดินของผู้อื่นหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร',
  english: 'The outermost edge of a high-rise or extra-large building, above or below ground, must be at least 6.00 m from other people’s land and from public roads.',
}

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`
export const whyFor = (id: string, site: Site, brief: Brief, tall: boolean): Why | null => {
  const zone = brief.zone, z = ZONES[zone]
  switch (id) {
    case 'far': return {
      plain: `Add up every floor, including parking and balconies. ${z.far === null ? 'We know no zone limit here. The building regulations hold tall buildings to 10 times the plot.' : `In zone ${z.id} the total may be at most ${z.far} times the area of the plot.`}`,
      clauses: z.far === null ? [] : [ratio(zone, 'มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน ๗ : ๑', `The ratio of total building area to land area is at most ${z.far} : 1.`)],
    }
    case 'use-size': return {
      plain: `${brief.use === 'hotel' ? 'Each zone sets how many rooms a hotel may have.' : 'Each zone sets how big a building may be.'} Bigger ones often need a wide road or a station. A road counts only if the plan names it in its lists and enough of the plot lies along it.${brief.use === 'office' ? ' The law counts operating area. We count all floor area, which is stricter.' : ''}`,
      clauses: zone === 'none' ? [] : [sizeClause(brief)],
      unclear: { strict: 'the whole plot must be within 500 m of the station platform.', looser: 'any part of the plot within 500 m is enough.' },
    }
    case 'class': return { plain: 'At 23 m tall, or 10,000 m² of floor area, a building moves to a stricter set of rules: wider gaps, a fire road all round, a wider road outside.', clauses: [HIGH] }
    case 'neighbour': return tall
      ? { plain: 'We measure from every wall on every floor to every side that touches a neighbour.', clauses: [EDGE] }
      : {
        plain: 'We assume windows or balconies on every side, so the larger distances apply. Blank walls could stand closer, but we don’t offer that.',
        clauses: [{ law: `${MR55}, clause 50`, url: mr55(11), thai: '(1) อาคารที่มีความสูงไม่เกิน 9 เมตร ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 2 เมตร (2) อาคารที่มีความสูงเกิน 9 เมตร แต่ไม่ถึง 23 เมตร ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 3 เมตร', english: '(1) Building up to 9 m tall: wall or balcony at least 2 m from the land boundary. (2) Over 9 m but under 23 m: at least 3 m.' }],
        unclear: { strict: 'a building over 9 m keeps 3 m on every floor.', looser: 'its floors below 9 m may stand 2 m away.' },
      }
    case 'road-setback': return {
      plain: 'The wider the road, the closer you may build to its edge. On narrow roads the distance is measured from the middle of the road.',
      clauses: [
        ...(tall ? [EDGE] : []),
        { law: `${MR55}, clause 41`, url: mr55(9), thai: '(1) ถ้าถนนสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 6 เมตร (2) … ตั้งแต่ 10 เมตรขึ้นไป แต่ไม่เกิน 20 เมตร ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 1 ใน 10 ของความกว้างของถนนสาธารณะ (3) … เกิน 20 เมตรขึ้นไป ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 2 เมตร', english: '(1) Road under 10 m wide: at least 6 m from the middle of the road. (2) 10 to 20 m: at least a tenth of the road’s width from its boundary. (3) Over 20 m: at least 2 m from its boundary.' },
        { law: `${PLAN}, clause 40 (1)`, url: plan(74), thai: 'ให้มีที่ว่างห่างจากแนวเขตทางไม่น้อยกว่า ๒ เมตร เพื่อปลูกต้นไม้', english: 'Keep at least 2 m open from the road boundary, for trees.' },
      ],
      unclear: { strict: 'the 2 m planted strip applies along every road in the plan’s lists.', looser: 'it applies only along the 40 roads in the open space list.' },
    }
    case 'water': return {
      plain: 'Beside the Chao Phraya a building must also step down towards the river: 8 m tall up to 15 m from the bank, 16 m tall up to 45 m.',
      clauses: [
        { law: `${MR55}, clause 42`, url: mr55(9), thai: 'ถ้าแหล่งน้ำสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 3 เมตร แต่ถ้าแหล่งน้ำสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 6 เมตร', english: 'Public water under 10 m wide: at least 3 m from its boundary. 10 m or wider: at least 6 m.' },
        ...(site.sides.some((s) => s.kind === 'river') ? [{ law: 'Bangkok ordinance on the Chao Phraya river banks 1999, clause 4', url: `${ASA}cba/bb/bb42-03.pdf#page=2`, thai: '(2) ภายในระยะเกิน 3 เมตรขึ้นไป แต่ไม่เกิน 15 เมตรจากริมฝั่งแม่น้ำเจ้าพระยาทั้งสองฝั่ง ให้ก่อสร้างอาคารที่มีความสูงไม่เกิน 8 เมตร … (3) ภายในระยะเกิน 15 เมตรขึ้นไป แต่ไม่เกิน 45 เมตรจากริมฝั่งแม่น้ำเจ้าพระยาทั้งสองฝั่ง ให้ก่อสร้างอาคารที่มีความสูงไม่เกิน 16 เมตร', english: '(2) Over 3 m and up to 15 m from either bank of the Chao Phraya: buildings up to 8 m tall. (3) Over 15 m and up to 45 m: buildings up to 16 m tall.' }] : []),
      ],
    }
    case 'height': return {
      plain: 'Stand at any point of the building and look level across the road to its far edge. The building may be twice that distance tall at that point. This is what makes the space slope.',
      clauses: [{ law: `${MR55}, clause 44`, url: mr55(9), thai: 'ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกินสองเท่าของระยะราบ วัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด', english: 'At any point, the height of a building may not exceed twice the level distance from that point, at right angles, to the opposite boundary of the public road nearest to the building.' }],
      unclear: { strict: 'the lift and stair room on the roof counts towards the height.', looser: 'it does not count, following a paragraph added in 2020.' },
    }
    case 'strip': {
      const known = [...new Set(site.roads.filter((r) => site.sides.some((s) => s.kind === 'road' && s.road === r.id)).map((r) => r.strip))].flatMap((k) => (k && STRIP[k] ? [STRIP[k]] : []))
      return {
        plain: known.length ? 'A special local rule keeps large buildings out of the first 15 m beside this road. We read it as a rule for the strip, not for the whole plot, so a tower may stand behind it.' : 'This road is on the list of roads with a special 15 m rule. We have not read this one, so we assume nothing may stand in the strip.',
        clauses: known,
      }
    }
    case 'open': return {
      plain: `Ground with nothing built over it. ${z.open ? `Two rules apply and the larger one wins: a share of the plot, and in zone ${z.id} ${pct(z.open)} of all floor area.` : 'A share of the plot must stay open.'}`,
      clauses: [
        { law: `${BMA}, clause 52`, url: bma(15), thai: '(1) อาคารอยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ที่ดิน (2) … อาคารอื่น ซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ที่ดิน', english: '(1) Homes: at least 30% of the land must stay open. (2) … other buildings not used as homes: at least 10%.' },
        ...(z.open ? [ratio(zone, 'มีอัตราส่วนของที่ว่างต่อพื้นที่อาคารรวมไม่น้อยกว่าร้อยละสี่จุดห้า แต่อัตราส่วนของที่ว่างต้องไม่ต่ำกว่าเกณฑ์ขั้นต่ำของที่ว่างอันปราศจากสิ่งปกคลุมตามกฎหมายว่าด้วยการควบคุมอาคาร', `Open space is at least ${pct(z.open)} of total building area, and never below the minimum in building control law.`)] : []),
      ],
      ...(brief.use === 'hotel' ? { unclear: { strict: 'a hotel is a place to stay, so 30%.', looser: 'a hotel is a public building, so 10%.' } } : {}),
    }
    case 'planted': return {
      plain: 'Half of the open space must be soil where water can sink in and trees can grow. We don’t count driveways or the fire road.',
      clauses: zone === 'none' ? [] : [ratio(zone, 'ให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง', 'Provide ground that water can pass through, for trees, of at least 50% of the open space.')],
      unclear: { strict: 'half of all the ground left open.', looser: 'half of the open space the law requires.' },
    }
    case 'zone-height': return { plain: `Zone ${z.id} is for low buildings. The height is taken from the road to the top of the walls of the highest floor.`, clauses: [{ law: `${PLAN}, clause ${z.clause}`, url: plan(z.pages[1]), english: `Buildings may be at most ${z.maxTop} m tall, from road level to the top of the wall of the highest floor.` }] }
    case 'around': return { plain: `In zone ${z.id} every building needs clear ground on all sides. Two buildings each need their own.`, clauses: [{ law: `${PLAN}, clause ${z.clause}`, url: plan(z.pages[1]), english: `Keep at least ${z.around} m of open ground round the building.` }] }
    case 'tall-road': return { plain: 'Fire engines must be able to reach a tall building, so the road outside must be wide enough.', clauses: [{ law: `${MR33}, clause 2`, url: mr33(2), thai: 'ที่ดินที่ใช้เป็นที่ตั้งของอาคารสูงหรืออาคารขนาดใหญ่พิเศษที่มีพื้นที่อาคารรวมกันทุกชั้นไม่เกิน 30,000 ตารางเมตร ต้องมีด้านหนึ่งด้านใดของที่ดินนั้นยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร', english: 'For a high-rise or extra-large building of up to 30,000 m², one side of the land at least 12.00 m long must touch a public road at least 10.00 m wide. (Above 30,000 m² the road must be 18.00 m wide.)' }] }
    case 'fire-road': return { plain: 'A clear road at least 6 m wide must run all the way round. We keep the 2 m planted strip separate from it, so on some sides the two add up to 8 m.', clauses: [{ law: `${MR33}, clause 3`, url: mr33(2), thai: 'อาคารสูงหรืออาคารขนาดใหญ่พิเศษต้องจัดให้มีถนนที่มีผิวการจราจรกว้างไม่น้อยกว่า 6.00 เมตร ที่ปราศจากสิ่งปกคลุมโดยรอบอาคาร เพื่อให้รถดับเพลิงสามารถเข้าออกได้โดยสะดวก', english: 'A high-rise or extra-large building must have a road with a surface at least 6.00 m wide, with nothing over it, all round the building, so fire engines can get in and out easily.' }] }
    case 'fire-link': return { plain: 'The law asks for a 6 m road round the building that fire engines can use. With separate blocks, we also ask that those roads connect, so an engine can get to each one. That is our reading.', clauses: [] }
    case 'fire-access': return { plain: 'The way in from the public road must stay 12 m wide until it reaches the building.', clauses: [{ law: `${MR33}, clause 2`, url: mr33(2), thai: 'ต้องมีความกว้างไม่น้อยกว่า 12.00 เมตร ยาวต่อเนื่องกันโดยตลอดจนถึงบริเวณที่ตั้งของอาคาร และที่ดินนั้นต้องว่างเพื่อสามารถใช้เป็นทางเข้าออกของรถดับเพลิงได้โดยสะดวกด้วย', english: 'It must be at least 12.00 m wide without a break up to where the building stands, and that land must be clear so fire engines can use it.' }] }
    case 'roof': return { plain: 'People may have to be lifted off the roof in a fire.', clauses: [{ law: `${MR33}, clause 29`, url: mr33(9), thai: 'อาคารสูงต้องมีดาดฟ้าและมีพื้นที่บนดาดฟ้าขนาดกว้าง ยาว ด้านละไม่น้อยกว่า 10.00 เมตร เป็นที่โล่งและว่างเพื่อใช้เป็นทางหนีไฟทางอากาศได้', english: 'A high-rise must have a roof deck with a clear, open area at least 10.00 m by 10.00 m, usable as an escape by air.' }] }
    case 'storey': return { plain: 'Measured from floor to floor.', clauses: [{ law: `${MR55}, clause 22`, url: mr55(5), thai: 'ห้องที่ใช้เป็นที่พักอาศัย บ้านแถว ห้องพักโรงแรม … 2.60 เมตร / ห้องที่ใช้เป็นสำนักงาน … 3.00 เมตร', english: 'Rooms used as homes, row houses, hotel rooms: 2.60 m. Rooms used as offices: 3.00 m.' }] }
    case 'parking': return { plain: `One space for every 120 m² of a large building, or the sum for each use if that is more. We allow 32 m² of floor per car, lanes included.`, clauses: [{ law: `${BMA}, clause 84 (16)`, url: bma(28), thai: 'อาคารขนาดใหญ่ ให้มีที่จอดรถ 1 คันต่อพื้นที่อาคาร 120 ตารางเมตร หรือให้มีที่จอดรถตามจำนวนที่กำหนดของแต่ละประเภทของอาคารที่ใช้เป็นที่ประกอบกิจการในอาคารขนาดใหญ่นั้นรวมกัน ทั้งนี้ ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์บังคับ', english: 'Large building: one parking space per 120 m² of building area, or the sum of the spaces set for each kind of use in the building, whichever is more.' }] }
    case 'inside': return { plain: 'No part of any floor may cross the outline you drew.', clauses: [] }
    case 'stands': return { plain: 'Our own check, not a law: each floor must sit on the floor below, with nothing hanging in the air.', clauses: [] }
  }
  return null
}

/** Rules that shape the space, so it can be shown without them. */
export const SHAPING = ['far', 'use-size', 'zone-height', 'around', 'neighbour', 'road-setback', 'water', 'height', 'strip', 'open'] as const
