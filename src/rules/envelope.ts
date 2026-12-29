/**
 * The allowed space, floor by floor.
 *
 * For each floor we start from the plot and cut away everything that is too close to a line:
 * plot sides, roads, water, the special road strips, and the far side of the road (height rule).
 * What is left is the flat shape that floor may fill. Stacked up, the shapes are the 3D envelope.
 */
import { capsule, cutBack, parts, ringArea, segmentDistance, shapeArea, subtract, type Pt, type Ring, type Shape } from './geom'
import { canalSetback, floorStack, greenStrip, openShare, PLAN, riverSetback, ROAD_TEST, roadSetback, STRIPS, TALL } from './law'
import { cleanSite, frontage, heightRoads, plotDepthFrom, plotProblem, roadLines, roadOf, sideOf, touchingRoads, type RoadLine } from './site'
import type { Brief, Cap, ClassId, ClassResult, Site, Study } from './types'
import { needText, sizeText, USE_NAME, usesText, ZONES, type RoadClass } from './zones'

const MAX_HEIGHT = 500

/** Distance to keep from side i for a part of the building whose top is at height z. */
export const sideSetback = (site: Site, i: number, cls: ClassId, z: number, brief: Brief): number => {
  const side = site.sides[i]
  const off = brief.without
  if (off && (side.kind === 'road' ? off === 'road-setback' : side.kind === 'neighbour' ? off === 'neighbour' : off === 'water')) return 0
  const tall = cls === 'tall' ? TALL.edge : 0
  if (side.kind === 'road') {
    const road = roadOf(site, i)!
    return Math.max(tall, roadSetback(road.width), greenStrip(road, brief.reading), brief.without === 'around' ? 0 : ZONES[brief.zone].around)
  }
  if (side.kind === 'canal') return Math.max(tall, canalSetback(side.width))
  if (side.kind === 'river') return Math.max(tall, riverSetback(z))
  if (tall) return tall
  // MR55 cl. 50: 2 m for a building up to 9 m tall, 3 m above that, for walls with windows.
  // Strict: a taller building keeps 3 m on every floor. Looser (BMA44 cl. 54): its lower floors may use 2 m.
  if (cls === 'low9') return 2
  return brief.reading === 'looser' && z <= 9 ? 2 : 3
}

/** May this class put anything inside a road's special 15 m strip? */
const stripOpen = (line: RoadLine, cls: ClassId, brief: Brief): boolean =>
  !line.road.strip || (cls === 'strip' && STRIPS[line.road.strip].uses.includes(brief.use))

/** "Stay d metres from the line a-b." Every rule about position becomes one of these. */
export interface Keep { a: Pt; b: Pt; d: number }

/** Everything a floor with its top at height z must stay away from. The list has the same order at every height. */
export const keepsAt = (site: Site, lines: RoadLine[], cls: ClassId, z: number, brief: Brief): Keep[] => {
  const out: Keep[] = site.plot.map((_, i) => {
    const [a, b] = sideOf(site, i)
    return { a, b, d: sideSetback(site, i, cls, z, brief) }
  })
  const measured = heightRoads(site).ids
  for (const l of lines) {
    if (!stripOpen(l, cls, brief) && brief.without !== 'strip') out.push({ a: l.a, b: l.b, d: STRIPS[l.road.strip!].depth })
    // Height rule (MR55 cl. 44): height is at most twice the distance to the far side of the road.
    // Turned round: a part at height z must stay z / 2 away from that far side.
    if (measured.has(l.road.id)) out.push({ a: l.farA, b: l.farB, d: z / 2 > l.road.width && brief.without !== 'height' ? z / 2 : 0 })
  }
  return out
}

/** The flat shape a floor with its top at height z may fill. */
export const allowedAt = (site: Site, lines: RoadLine[], cls: ClassId, z: number, brief: Brief): Shape =>
  cutBack([site.plot], keepsAt(site, lines, cls, z, brief).filter((k) => k.d > 0))

/**
 * High-rise only: a strip 12 m wide must run from a qualifying road to the building (MR33 cl. 2).
 * Keep only the parts of the allowed shape that such a strip can reach.
 */
export const reachableByFireEngine = (site: Site): Shape => {
  const cuts: Ring[] = []
  site.plot.forEach((_, i) => { if (site.sides[i].kind !== 'road') cuts.push(capsule(...sideOf(site, i), TALL.edge - 0.01)) })
  const roads = new Set(touchingRoads(site).filter((r) => r.width >= TALL.roadWidth && frontage(site, r.id) >= TALL.frontage).map((r) => r.id))
  return parts(subtract([site.plot], cuts)).filter((part) => part.some((r) => r.some((p, k) => {
    const q = r[(k + 1) % r.length]
    return site.plot.some((_, i) => { const x = site.sides[i]; return x.kind === 'road' && roads.has(x.road) && segmentDistance(p, q, ...sideOf(site, i)) < 0.02 })
  }))).flat()
}

export const nearStation = (site: Site, brief: Brief): boolean =>
  // Unclear whether the whole plot must be inside 500 m. Strict: yes. Looser: any part.
  !!site.station && (brief.reading === 'strict' ? site.station.far : site.station.near) <= PLAN.stationWithin

/** Does the plot pass the plan's test for a road of this class (cl. 36)? */
export const hasListedRoad = (site: Site, width: RoadClass): boolean =>
  touchingRoads(site).some((r) => r.listed && r.width >= width && frontage(site, r.id) >= ROAD_TEST[width].frontage && plotDepthFrom(site, r.id) <= ROAD_TEST[width].within)

/** Largest size of this use the plan allows here, in m² or rooms. 0 = none. */
export const sizeLimit = (site: Site, brief: Brief): number =>
  Math.max(0, ...ZONES[brief.zone].uses[brief.use].filter((b) => !b.road || (b.station && nearStation(site, brief)) || hasListedRoad(site, b.road)).map((b) => b.upTo))

/** Ceiling on total floor area from the zone's size rules for each use. */
const useCap = (site: Site, brief: Brief): Cap | null => {
  const max = sizeLimit(site, brief)
  if (brief.without === 'use-size' || max === Infinity) return null
  const name = USE_NAME[brief.use], size = sizeText(brief.use, max), next = ZONES[brief.zone].uses[brief.use].find((b) => b.upTo > max)
  const why = next ? `${name} over ${size} need ${needText(next)}` : `Zone ${brief.zone} allows ${name.toLowerCase()} up to ${size}`
  return brief.use === 'hotel' ? { id: 'use-size', value: max * brief.hotelAreaPerRoom, why: `${why}. ${max} rooms at ${brief.hotelAreaPerRoom} m² each` } : { id: 'use-size', value: max, why }
}

/** Why this use can't be built here at all, or null. */
const useProblem = (site: Site, brief: Brief): string | null => {
  if (sizeLimit(site, brief) > 0) return null
  const z = ZONES[brief.zone], name = USE_NAME[brief.use].toLowerCase(), first = z.uses[brief.use][0]
  if (first) return `In zone ${z.id}, ${name} need ${needText(first)}. This plot has ${first.station ? 'neither' : 'none'}.`
  const other = usesText(z).filter((u) => u.text !== 'not allowed').map((u) => `${USE_NAME[u.use]}: ${u.text}.`)
  return `Zone ${z.id} does not allow ${name}. ${other.length ? other.join(' ') : z.note ?? ''}`.trim()
}

const studyClass = (site: Site, lines: RoadLine[], brief: Brief, id: ClassId, plotArea: number): ClassResult => {
  const stack = floorStack(brief.use, id, brief.storey), zone = ZONES[brief.zone]
  const strips = lines.flatMap((l) => (l.road.strip ? [STRIPS[l.road.strip]] : []))
  const own = id === 'tall' ? MAX_HEIGHT : id === 'low9' ? 9.001 : id === 'strip' ? Math.min(...strips.map((s) => s.maxTop)) + 0.001 : TALL.height
  const roofBelow = zone.maxTop === null || brief.without === 'zone-height' ? own : Math.min(own, zone.maxTop + 0.001)
  const res: ClassResult = { id, blocked: null, stack, roofBelow, slices: [], caps: [], maxFloorArea: 0, maxFootprint: 0, openSpace: 0, volume: 0, tallest: 0 }

  let ground: Shape = [site.plot]
  const roads = touchingRoads(site)
  if (id === 'tall') {
    if (roofBelow < TALL.height) { res.blocked = `Zone ${zone.id} allows walls up to ${zone.maxTop} m tall`; return res }
    const ok = roads.filter((r) => r.width >= TALL.roadWidth && frontage(site, r.id) >= TALL.frontage)
    if (!ok.length) {
      res.blocked = roads.some((r) => r.width >= TALL.roadWidth)
        ? 'A building of 23 m or more needs at least 12 m of plot along a road 10 m wide'
        : 'A building of 23 m or more needs a road at least 10 m wide'
      return res
    }
    ground = reachableByFireEngine(site)
    if (!ground.length) { res.blocked = 'No 12 m wide way in for fire engines'; return res }
  }

  // Distances only ever grow with height, so each floor starts from the shape below it
  // and is cut again only where a distance has changed.
  let bottom = 0
  let shape = ground
  let done: number[] = []
  for (let k = 0; ; k++) {
    const top = bottom + (k === 0 ? stack.ground : stack.typical)
    if (top >= roofBelow) break
    const keeps = keepsAt(site, lines, id, top, brief)
    const last = done
    shape = cutBack(shape, keeps.filter((x, i) => x.d > (last[i] ?? 0)))
    done = keeps.map((x) => x.d)
    const area = shapeArea(shape)
    if (area < 1) break
    res.slices.push({ bottom, top, shape, area })
    res.volume += area * (top - bottom)
    bottom = top
  }
  res.tallest = bottom
  if (!res.slices.length) { res.blocked = 'The setbacks leave no room on this plot'; return res }

  // MR33 cl. 5 also holds tall buildings to 10 times the plot, in every zone.
  const far = zone.far ?? (id === 'tall' ? TALL.far : null)
  const caps: Cap[] = brief.without === 'far' || far === null ? [] : [{ id: 'far', value: far * plotArea, why: `Floor area may be at most ${far} times the plot` }]
  const use = useCap(site, brief)
  if (use) caps.push(use)
  if (id === 'tall') {
    if (!roads.some((r) => r.width >= TALL.bigRoadWidth && frontage(site, r.id) >= TALL.frontage))
      caps.push({ id: 'big-road', value: TALL.bigFloorArea, why: 'Over 30,000 m² needs a road at least 18 m wide' })
  } else if (id === 'strip') caps.push({ id: 'strip', value: Math.min(...strips.map((s) => s.maxFloorArea)), why: 'Only small buildings may stand in the 15 m strip beside this road' })
  else caps.push({ id: 'low-size', value: TALL.floorArea - 1, why: 'At 10,000 m² the stricter rules for extra-large buildings begin' })

  // Open space and floor area pull against each other: more ground covered means more floor area,
  // but also less open ground, and the open ground must be a set share of the floor area. Find the balance.
  const legal = Math.min(...caps.map((c) => c.value))
  const free = brief.without === 'open'
  const mostGround = free ? plotArea : plotArea * (1 - openShare(brief.use, brief.reading))
  const fits = (g: number) => res.slices.reduce((t, s) => t + Math.min(s.area, g), 0)
  const allowed = (g: number) => (zone.open ? (plotArea - g) / zone.open : Infinity)
  let lo = 0, hi = Math.min(mostGround, res.slices[0].area)
  if (!free && fits(hi) > allowed(hi)) for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (fits(m) <= allowed(m)) lo = m; else hi = m }
  const space = fits(hi)
  caps.push({ id: 'space', value: space, why: roofBelow < own ? `What fits under ${zone.maxTop} m, the most zone ${zone.id} allows` : id === 'tall' ? 'What fits inside the setbacks and the height rule' : id === 'low' ? 'What fits under 23 m, inside the setbacks and open space rule' : 'What fits inside the setbacks and the height limit' })
  res.caps = caps.sort((a, b) => a.value - b.value)
  res.maxFloorArea = Math.min(legal, space)
  res.openSpace = Math.max(zone.open * res.maxFloorArea, plotArea - mostGround)
  res.maxFootprint = plotArea - res.openSpace
  return res
}

export const study = (input: Site, brief: Brief): Study => {
  const site = cleanSite(input)
  const problem = plotProblem(site)
  const plotArea = Math.abs(ringArea(site.plot))
  if (problem) return { plotArea: Number.isFinite(plotArea) ? plotArea : 0, problem, fix: /road/.test(problem) ? 'site' : 'plot', classes: [], best: null }
  const no = useProblem(site, brief)
  if (no) return { plotArea, problem: no, fix: 'site', classes: [], best: null }
  const lines = roadLines(site)
  const ids: ClassId[] = ['low9', 'low', 'tall']
  if (lines.some((l) => l.road.strip) && lines.every((l) => stripOpen(l, 'strip', brief))) ids.unshift('strip')
  const classes = ids.map((id) => studyClass(site, lines, brief, id, plotArea))
  // On a tie, name the most ordinary building: under 23 m first.
  const order: ClassId[] = ['low', 'tall', 'low9', 'strip']
  const best = classes.filter((c) => !c.blocked).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).reduce<ClassResult | null>((b, c) => (!b || c.maxFloorArea > b.maxFloorArea + 0.5 ? c : b), null)
  return { plotArea, problem: null, fix: null, classes, best }
}

