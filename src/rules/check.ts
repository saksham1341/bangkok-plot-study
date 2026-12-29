/**
 * The checker. It takes a finished building and measures it against each rule from scratch.
 *
 * It does not import any geometry from the code that made the building. Distances, areas and overlaps are
 * worked out here in a different way, so a mistake in the maker shows up as a failed check instead of being
 * repeated. The only things shared are the numbers of the law (`law.ts`) and the list of checks to show.
 */
import { ASSUME, canalSetback, greenStrip, openShare, PARKING, PLAN, riverSetback, ROAD_TEST, roadSetback, STRIPS, TALL } from './law'
import type { Brief, Check, Design, Road, Site } from './types'
import { ZONES, type RoadClass } from './zones'

type P = [number, number]
type R = P[]

/* ---------- measuring, written separately from geom.ts ---------- */

export const shoelace = (r: R): number => r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + (p[0] - r[0][0]) * (q[1] - r[0][1]) - (q[0] - r[0][0]) * (p[1] - r[0][1]) }, 0) / 2
export const areaOf = (s: R[]): number => Math.abs(s.reduce((t, r) => t + shoelace(r), 0))
const pointLine = (p: P, a: P, b: P): number => {
  const vx = b[0] - a[0], vy = b[1] - a[1], q = vx * vx + vy * vy
  const t = q ? Math.min(1, Math.max(0, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / q)) : 0
  return Math.sqrt((a[0] + t * vx - p[0]) ** 2 + (a[1] + t * vy - p[1]) ** 2)
}
/** Winding by crossing count. */
export const within = (p: P, s: R[]): boolean => {
  let c = 0
  for (const r of s) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length]
    if (a[1] <= p[1] !== b[1] <= p[1] && a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) > p[0]) c++
  }
  return c % 2 === 1
}
/** Shortest distance from an outline to a line. Two straight lines that don't cross are closest at an end point. */
const gap = (s: R[], a: P, b: P): number => {
  let m = Infinity
  for (const r of s) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length]
    const side = (u: P, v: P, w: P) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
    if (side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0) return 0
    m = Math.min(m, pointLine(p, a, b), pointLine(a, p, q), pointLine(b, p, q))
  }
  return m
}
const apart = (s: R[], t: R[]): number => Math.min(Infinity, ...t.flatMap((r) => r.map((p, i) => gap(s, p, r[(i + 1) % r.length]))))
/**
 * Area of the places where `test` is true, given which shapes a place is inside.
 * Cuts the drawing into upright strips at every corner and crossing; inside a strip every piece is a simple trapezium.
 */
export const areaWhere = (shapes: R[][], test: (inside: boolean[]) => boolean): number => {
  const e: { a: P; b: P; s: number }[] = []
  shapes.forEach((sh, s) => sh.forEach((r) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (Math.abs(p[0] - q[0]) > 1e-9) e.push(p[0] < q[0] ? { a: p, b: q, s } : { a: q, b: p, s }) })))
  const xs = e.flatMap((k) => [k.a[0], k.b[0]])
  const y = (k: { a: P; b: P }, x: number) => k.a[1] + ((x - k.a[0]) / (k.b[0] - k.a[0])) * (k.b[1] - k.a[1])
  for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) {
    const x0 = Math.max(e[i].a[0], e[j].a[0]), x1 = Math.min(e[i].b[0], e[j].b[0])
    if (x1 - x0 < 1e-9) continue
    const d0 = y(e[i], x0) - y(e[j], x0), d1 = y(e[i], x1) - y(e[j], x1)
    if (d0 * d1 < 0) xs.push(x0 + ((x1 - x0) * d0) / (d0 - d1))
  }
  xs.sort((a, b) => a - b)
  let total = 0
  for (let i = 0; i + 1 < xs.length; i++) {
    const w = xs[i + 1] - xs[i]
    if (w < 1e-7) continue
    const m = (xs[i] + xs[i + 1]) / 2
    const hit = e.filter((k) => k.a[0] <= m && k.b[0] > m).map((k) => ({ y: y(k, m), s: k.s })).sort((a, b) => a.y - b.y)
    const inside = shapes.map(() => false)
    for (let k = 0; k + 1 < hit.length; k++) {
      inside[hit[k].s] = !inside[hit[k].s]
      if (test(inside)) total += (hit[k + 1].y - hit[k].y) * w
    }
  }
  return total
}
const overlap = (a: R[], b: R[]) => areaWhere([a, b], (i) => i[0] && i[1])
const outside = (a: R[], b: R[]) => areaWhere([a, b], (i) => i[0] && !i[1])

/* ---------- the site, read again from the drawing ---------- */

const reader = (site: Site) => {
  const n = site.plot.length
  const flip = shoelace(site.plot) < 0 ? -1 : 1
  const edge = (i: number): [P, P] => [site.plot[i], site.plot[(i + 1) % n]]
  const roadAt = (i: number): Road | undefined => { const s = site.sides[i]; return s.kind === 'road' ? site.roads.find((r) => r.id === s.road) : undefined }
  /** Walk along the road past the end of the side, a metre at a time, until the plot is in the way or 300 m have passed. */
  const stretched = (i: number): { near: [P, P]; far: [P, P] } => {
    const [a, b] = edge(i), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o: P = [u[1] * flip, -u[0] * flip]
    const walk = (from: P, dir: 1 | -1) => {
      let k = 0
      // Start 2 cm inside the side, so a neighbouring side that turns outward right at the corner is seen.
      const at = (k: number, m = k - 0.02): P => [from[0] + dir * u[0] * m + o[0] * 0.3, from[1] + dir * u[1] * m + o[1] * 0.3]
      while (k < 300 && !within(at(k + 1), [site.plot]) && gap([site.plot], at(k), at(k + 1)) > 0) k++
      return k
    }
    const p = walk(a, -1), q = walk(b, 1), w = roadAt(i)!.width
    const near: [P, P] = [[a[0] - u[0] * p, a[1] - u[1] * p], [b[0] + u[0] * q, b[1] + u[1] * q]]
    return { near, far: near.map((v): P => [v[0] + o[0] * w, v[1] + o[1] * w]) as [P, P] }
  }
  const roads = site.roads.filter((r) => site.sides.some((s) => s.kind === 'road' && s.road === r.id))
  /** Longest unbroken run along a road. */
  const run = (id: string) => {
    let best = 0, t = 0
    for (let k = 0; k < 2 * n; k++) { const [a, b] = edge(k % n); t = roadAt(k % n)?.id === id ? t + Math.hypot(b[0] - a[0], b[1] - a[1]) : 0; best = Math.max(best, t) }
    const all = site.plot.reduce((s, _, i) => { const [a, b] = edge(i); return s + Math.hypot(b[0] - a[0], b[1] - a[1]) }, 0)
    return Math.min(best, all)
  }
  const deep = (id: string) => Math.max(...site.plot.map((p) => Math.min(...site.plot.map((_, i) => (roadAt(i)?.id === id ? pointLine(p, ...edge(i)) : Infinity)))))
  const counts = (r: Road, w: RoadClass) => r.listed && r.width >= w && run(r.id) >= ROAD_TEST[w].frontage && deep(r.id) <= ROAD_TEST[w].within
  return { n, edge, roadAt, stretched, roads, run, counts }
}

/* ---------- the checks ---------- */

const f1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('en-US')
const f0 = (v: number) => Math.round(v).toLocaleString('en-US')
/** Room for rounding: 1 mm on distances, 0.05 m² on areas. */
const MM = 0.001, SQ = 0.05

export const checkDesign = (site: Site, brief: Brief, d: Design): Check[] => {
  const out: Check[] = []
  const add = (id: string, title: string, pass: boolean, have: string, need: string, note?: string) => out.push({ id, title, pass, have, need, note })
  const s = reader(site), zone = ZONES[brief.zone]
  const plot = Math.abs(shoelace(site.plot))
  const floors = d.floors.map((f) => ({ ...f, area: areaOf(f.shape) }))
  const total = floors.reduce((t, f) => t + f.area, 0)
  const roof = Math.max(...floors.map((f) => f.top)), highest = Math.max(roof, d.roofRoom?.top ?? 0)
  const tall = roof >= TALL.height || total >= TALL.floorArea
  const foot = floors[0].shape.filter((r) => Math.abs(shoelace(r)) === Math.max(...floors[0].shape.map((q) => Math.abs(shoelace(q)))) || shoelace(r) > 0)
  // Nothing may stick out above ground beyond the first floor, or stand on air.
  const float = Math.max(0, ...floors.slice(1).map((f, i) => (f.shape === floors[i].shape ? 0 : outside(f.shape, floors[i].shape))))
  // A strict reading counts the lift room on the roof as part of the building's height.
  const layers: { z: number; shape: R[] }[] = floors.map((f) => ({ z: f.top, shape: f.shape }))
  if (d.roofRoom && brief.reading === 'strict') layers.push({ z: d.roofRoom.top, shape: [d.roofRoom.ring] })

  // 1. Size
  const far = zone.far === null ? (tall ? TALL.far : Infinity) : zone.far
  add('far', 'Floor area ratio', total <= far * plot + SQ, `${(total / plot).toFixed(2)} (${f0(total)} m²)`, far === Infinity ? 'no limit known here' : `at most ${far} (${f0(far * plot)} m²)`)
  const near = !!site.station && (brief.reading === 'strict' ? site.station.far : site.station.near) <= PLAN.stationWithin
  // Go up the zone's list of sizes until one is not open to this plot.
  let most = 0, why = 'not allowed in this zone'
  for (const step of zone.uses[brief.use]) {
    const road = step.road === 0 ? null : s.roads.find((r) => s.counts(r, step.road as RoadClass))
    if (step.road !== 0 && !road && !(near && step.station)) continue
    if (step.upTo > most) { most = step.upTo; why = step.road === 0 ? 'any road' : road ? `listed ${step.road} m road` : `station within ${PLAN.stationWithin} m` }
  }
  const unit = brief.use === 'hotel' ? 'rooms' : 'm²', fits = brief.use === 'hotel' ? d.homes <= most && total <= most * brief.hotelAreaPerRoom + SQ : total <= most + SQ
  add('use-size', `${{ condo: 'Condo', office: 'Office', hotel: 'Hotel' }[brief.use]} size for this zone and road`, fits, brief.use === 'hotel' ? `${f0(d.homes)} rooms` : `${f0(total)} m²`, most === Infinity ? `no limit (${why})` : `at most ${f0(most)} ${unit} (${why})`)
  if (zone.maxTop !== null) add('zone-height', 'Height limit of the zone', roof <= zone.maxTop + 2 * MM, `${f1(roof)} m`, `at most ${zone.maxTop} m to the top of the walls`)
  add('class', 'Right set of rules used', tall === (d.cls === 'tall') && (d.cls !== 'low9' || roof <= 9.0011), tall ? `${f1(roof)} m and ${f0(total)} m²: tall building rules` : `${f1(roof)} m and ${f0(total)} m²: ordinary rules`, 'tall rules from 23 m or 10,000 m²')
  add('stands', 'Every floor stands on the one below', float < SQ, float < SQ ? 'yes' : `${f1(float)} m² hangs over`, 'no overhang')

  // 2. Distances from each side of the plot, at every floor
  const within1 = floors[0].shape.every((r) => r.every((p) => within(p, [site.plot]) || site.plot.some((_, i) => pointLine(p, ...s.edge(i)) < MM)))
  let nb = { slack: Infinity, have: 0, need: 0 }, rd = { ...nb }, water = { ...nb }, hasN = false, hasW = false
  site.plot.forEach((_, i) => {
    const side = site.sides[i], [a, b] = s.edge(i)
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return
    let last: R[] | null = null, dist = 0
    for (const l of floors) {
      if (l.shape !== last) { dist = gap(l.shape, a, b); last = l.shape }
      const six = tall ? TALL.edge : 0
      const put = (o: typeof nb, need: number) => (dist - need < o.slack ? { slack: dist - need, have: dist, need } : o)
      if (side.kind === 'neighbour') { hasN = true; nb = put(nb, Math.max(six, roof <= 9.0011 || (brief.reading === 'looser' && l.top <= 9) ? 2 : 3)) }
      else if (side.kind === 'road') { const r = s.roadAt(i)!; rd = put(rd, Math.max(six, roadSetback(r.width), greenStrip(r, brief.reading))) }
      else { hasW = true; water = put(water, Math.max(six, side.kind === 'canal' ? canalSetback(side.width) : riverSetback(l.top))) }
    }
  })
  add('inside', 'Inside the plot', within1, within1 ? 'yes' : 'no', 'all of it')
  if (hasN) add('neighbour', "Distance to the neighbours' land", nb.slack >= -MM, `${f1(nb.have)} m at the tightest`, `at least ${f1(nb.need)} m`)
  add('road-setback', 'Distance to the road', rd.slack >= -MM, `${f1(rd.have)} m at the tightest`, `at least ${f1(rd.need)} m`)
  if (hasW) add('water', 'Distance to the water', water.slack >= -MM, `${f1(water.have)} m at the tightest`, `at least ${f1(water.need)} m`)

  if (zone.around) {
    const outer = foot.filter((r) => shoelace(r) > 0)
    // Every building needs its own clear ground, so two of them stand twice as far apart.
    const edge = Math.min(...site.plot.map((_, i) => gap(floors[0].shape, ...s.edge(i)))), between = Math.min(Infinity, ...outer.flatMap((r, i) => outer.slice(i + 1).map((q) => apart([r], [q])))) / 2
    add('around', 'Clear ground round the building', Math.min(edge, between) >= zone.around - MM, `${f1(Math.min(edge, between))} m at the tightest`, `at least ${zone.around} m on every side`)
  }

  // 3. Height against road width: every corner of every floor
  const measured = heightRoadsFor(site, s, foot)
  let hs = { slack: Infinity, have: 0, need: 0 }
  site.plot.forEach((_, i) => {
    const r = s.roadAt(i)
    if (!r || !measured.has(r.id)) return
    const { far } = s.stretched(i)
    for (const l of layers) {
      // Land beside a road is at least the road's width from its far side. This matters only on U-shaped plots,
      // where a wide road drawn into the notch would reach across the other arm.
      const h = 2 * Math.max(r.width, gap(l.shape, ...far))
      if (h - l.z < hs.slack) hs = { slack: h - l.z, have: l.z, need: h }
    }
  })
  if (measured.size) add('height', 'Height against the road', hs.slack >= -2 * MM, `${f1(hs.have)} m at the tightest point`, `at most ${f1(hs.need)} m there (twice the distance to the far side of the road)`)

  // 4. Special 15 m strips
  const strips = site.plot.flatMap((_, i) => { const r = s.roadAt(i); return r?.strip ? [{ i, r, rule: STRIPS[r.strip] }] : [] })
  if (strips.length) {
    const free = Math.min(...strips.map((q) => gap(floors[0].shape, ...s.stretched(q.i).near)))
    const small = strips.every((q) => q.rule.uses.includes(brief.use) && highest - (d.roofRoom ? ASSUME.roofRoom.height : 0) <= q.rule.maxTop + MM && total <= q.rule.maxFloorArea + SQ)
    const depth = Math.max(...strips.map((q) => q.rule.depth))
    add('strip', `${depth} m strip beside ${strips[0].r.name}`, free >= depth - MM || small, free >= depth - MM ? `starts ${f1(free)} m back` : `${f1(roof)} m, ${f0(total)} m² inside the strip`, free >= depth - MM ? `at least ${depth} m back` : `only small buildings (${strips[0].rule.maxTop} m, ${f0(strips[0].rule.maxFloorArea)} m²)`)
  }

  // 5. Open and planted ground
  const covered = areaOf(foot), open = plot - covered
  const need = Math.max(openShare(brief.use, brief.reading) * plot, zone.open * total)
  add('open', 'Open space', open >= need - SQ, `${f0(open)} m² (${Math.round((100 * open) / plot)}% of the plot)`, `at least ${f0(need)} m²`)
  const plantNeed = PLAN.plantedShare * (brief.reading === 'strict' ? open : need), planted = areaOf(d.planting)
  const clash = overlap(d.planting, foot) + (d.fireRoad.length ? overlap(d.planting, d.fireRoad) : 0) + (d.drive ? overlap(d.planting, [d.drive]) : 0) + outside(d.planting, [site.plot])
  add('planted', 'Planted ground', planted >= plantNeed - SQ && clash < 0.5, `${f0(planted)} m²`, `at least ${f0(plantNeed)} m², clear of buildings and driveways`)

  // 6. Extra rules for tall buildings
  if (tall) {
    const ok = (w: number) => s.roads.some((r) => r.width >= w && s.run(r.id) >= TALL.frontage)
    const w = total > TALL.bigFloorArea ? TALL.bigRoadWidth : TALL.roadWidth, widest = Math.max(...s.roads.map((r) => r.width))
    add('tall-road', 'Road wide enough for a tall building', ok(w), `${f1(widest)} m`, `at least ${w} m, with ${TALL.frontage} m of the plot along it`)
    // Clear all round: nothing planted and no plot line within 6 m of the walls.
    const edge = Math.min(...site.plot.map((_, i) => gap(foot, ...s.edge(i)))), green = apart(foot, d.planting)
    // Between separate blocks the gap must also be at least 6 m.
    const outer = foot.filter((r) => shoelace(r) > 0), between = Math.min(Infinity, ...outer.flatMap((r, i) => outer.slice(i + 1).map((q) => apart([r], [q]))))
    const clear = Math.min(edge, green, between)
    add('fire-road', 'Clear road round the building for fire engines', clear >= TALL.fireRoad - 0.02, `${f1(clear)} m wide at the narrowest`, `at least ${TALL.fireRoad} m`)
    // Every block must be reached: side by side over a shared road, or joined by a clear 6 m link.
    if (outer.length > 1) {
      const link = (r: R) => {
        const side = (i: number, j: number) => Math.hypot(r[i][0] - r[j][0], r[i][1] - r[j][1]), mid = (i: number, j: number): P => [(r[i][0] + r[j][0]) / 2, (r[i][1] + r[j][1]) / 2]
        const good = r.length === 4 && Math.min(side(0, 3), side(1, 2)) >= TALL.fireRoad - 0.02 && outside([r], [site.plot]) < 0.1 && overlap([r], foot) < 0.2 && overlap([r], d.planting) < 0.2
        return good ? [mid(0, 3), mid(1, 2)] : null
      }
      const ends = d.links.map(link).filter((q) => q !== null), // A link starts on the middle line of a block's fire road: 3 m from a wall, or 4.24 m from a corner.
        at = (p: P, o: R) => gap([o], p, p) <= (TALL.fireRoad / 2) * Math.SQRT2 + 0.05
      const reached = new Set([0])
      for (let more = true; more;) {
        more = false
        outer.forEach((o, i) => {
          if (reached.has(i)) return
          if ([...reached].some((j) => apart([outer[j]], [o]) <= 1.5 * TALL.fireRoad + 0.02 || ends.some(([p, q]) => (at(p, outer[j]) && at(q, o)) || (at(q, outer[j]) && at(p, o))))) { reached.add(i); more = true }
        })
      }
      add('fire-link', 'Fire engines can reach every block', reached.size === outer.length, `${reached.size} of ${outer.length} blocks`, `a clear road ${TALL.fireRoad} m wide between them`)
    }
    const lane = d.drive
    const laneOk = !!lane && Math.hypot(lane[1][0] - lane[0][0], lane[1][1] - lane[0][1]) >= TALL.frontage - MM && outside([lane], [site.plot]) < 0.2 && overlap([lane], foot) < 0.2 && gap(foot, lane[2], lane[3]) < 0.05 &&
      site.plot.some((_, i) => { const r = s.roadAt(i); return !!r && r.width >= TALL.roadWidth && pointLine(lane[0], ...s.edge(i)) < 0.01 && pointLine(lane[1], ...s.edge(i)) < 0.01 })
    add('fire-access', 'Clear way in from the road', laneOk, laneOk ? `${TALL.frontage} m wide` : 'not found', `at least ${TALL.frontage} m wide`)
  }
  if (roof >= TALL.height) {
    const q = d.roofSquare, topFloor = floors[floors.length - 1].shape
    const side = q ? Math.min(...q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1]))) : 0
    const ok = !!q && side >= TALL.roofSquare - MM && areaOf([q]) >= TALL.roofSquare ** 2 - SQ && outside([q], topFloor) < SQ && (!d.roofRoom || overlap([q], [d.roofRoom.ring]) < SQ)
    add('roof', 'Clear space on the roof for rescue', ok, ok ? '10 x 10 m' : 'not found', 'at least 10 x 10 m')
  }

  // 7. Inside
  const storey = Math.min(...floors.filter((f) => f.use === 'main').map((f) => f.top - f.bottom)), least = brief.use === 'office' ? 3 : 2.6
  add('storey', 'Ceiling height', storey >= least - MM, `${storey.toFixed(2)} m floor to floor`, `at least ${least.toFixed(1)} m`)
  const mainArea = floors.filter((f) => f.use === 'main').reduce((t, f) => t + f.area, 0)
  const byUse = brief.use === 'condo' ? (brief.homeSize >= PARKING.bigHome ? d.homes : 0)
    : brief.use === 'office' ? (mainArea >= 300 ? Math.ceil(mainArea / PARKING.officeAreaPerSpace) : 0)
    : Math.ceil(10 + Math.max(0, Math.min(d.homes, 100) - 30) / 5 + Math.max(0, d.homes - 100) / 10)
  const large = total > 2000 || (roof >= 15 && total > 1000)
  const spaces = Math.max(byUse, large ? Math.ceil(total / PARKING.areaPerSpace) : 0)
  const parkArea = floors.reduce((t, f) => t + (f.use === 'parking' ? f.area : f.use === 'lobby' ? f.area * ASSUME.groundParking : 0), 0), room = Math.floor(parkArea / PARKING.bayWithAisle + 1e-6)
  add('parking', 'Parking', room >= spaces, `room for ${f0(room)} cars`, spaces ? `at least ${f0(spaces)}` : 'none needed at this size')
  return out
}

/** MR55 cl. 45-46, measured on the finished building: may height be taken from the wider road only? */
const heightRoadsFor = (site: Site, s: ReturnType<typeof reader>, foot: R[]): Set<string> => {
  const all = new Set(s.roads.map((r) => r.id))
  if (s.roads.length !== 2 || s.roads[0].width === s.roads[1].width) return all
  const [wide, narrow] = s.roads[0].width > s.roads[1].width ? s.roads : [s.roads[1], s.roads[0]]
  const along = (id: string) => {
    let best = 0, u: P = [1, 0]
    for (let i = 0; i < s.n; i++) if (s.roadAt(i)?.id === id) { const [a, b] = s.edge(i), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l] } }
    const t = foot.flat().map((p) => p[0] * u[0] + p[1] * u[1])
    return Math.max(...t) - Math.min(...t)
  }
  const corner = site.plot.some((_, i) => { const a = s.roadAt(i)?.id, b = s.roadAt((i + 1) % s.n)?.id; return !!a && !!b && a !== b })
  if (corner) return along(narrow.id) <= 60 + MM ? new Set([wide.id]) : all
  let between = Infinity
  for (let i = 0; i < s.n; i++) for (let j = 0; j < s.n; j++) if (s.roadAt(i)?.id === wide.id && s.roadAt(j)?.id === narrow.id) between = Math.min(between, gap([s.edge(i)], ...s.edge(j)))
  return between <= 60 && along(wide.id) <= 60 + MM ? new Set([wide.id]) : all
}
