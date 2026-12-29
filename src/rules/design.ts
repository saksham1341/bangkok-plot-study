/**
 * Makes the designs. Three shapes, each searched for separately:
 *   tower    one or more compact towers on a low base that holds the parking
 *   slab     one or more long thin blocks
 *   stepped  a building that follows the allowed space and steps back as it rises
 *
 * The search is plain trial and error: try many sizes, angles and positions, work out how high each
 * may go, and keep the one that gets closest to the most floor area the law allows.
 * Whether the result really is legal is decided by `check.ts`, which shares no geometry code with this file.
 */
import { ccw, cutBack, distToSegment, inset, intersect, parts, plain, pointInShape, ringArea, segmentDistance, shapeArea, subtract, union, type Pt, type Ring, type Shape } from './geom'
import { ASSUME, greenStrip, openShare, PARKING, PLAN, TALL } from './law'
import { allowedAt, keepsAt, reachableByFireEngine, type Keep } from './envelope'
import { frontage, roadLines, roadOf, sideOf, type RoadLine } from './site'
import type { Brief, ClassId, ClassResult, Design, DesignShape, Floor, Site, Study } from './types'
import { ZONES } from './zones'

interface Ctx {
  site: Site; brief: Brief; lines: RoadLine[]; c: ClassResult; plotArea: number; tall: boolean
  /** Most floor area the size rules allow, before asking what fits. */
  legal: number
  /** keeps[k] = every "stay d metres from this line" for floor k. Same order on every floor. */
  keeps: Keep[][]
  ground: Shape
  /** Most ground the building may cover. */
  cover: number
}

const contextFor = (site: Site, brief: Brief, c: ClassResult, plotArea: number): Ctx => {
  const lines = roadLines(site), tall = c.id === 'tall'
  // A tall building needs a clear 6 m fire road all round. It can't share ground with the 2 m planted strip, so the two add up.
  const extra: Keep[] = tall ? site.plot.flatMap((_, i) => {
    const r = roadOf(site, i), g = r ? greenStrip(r, brief.reading) : 0
    return g ? [{ a: sideOf(site, i)[0], b: sideOf(site, i)[1], d: TALL.fireRoad + g }] : []
  }) : []
  const legal = Math.min(...c.caps.filter((x) => x.id !== 'space').map((x) => x.value))
  return {
    site, brief, lines, c, plotArea, tall, legal, ground: tall ? reachableByFireEngine(site) : [site.plot],
    keeps: c.slices.map((s) => [...keepsAt(site, lines, c.id, s.top, brief), ...extra]),
    cover: plotArea - Math.max(openShare(brief.use, brief.reading) * plotArea, ZONES[brief.zone].open * c.maxFloorArea),
  }
}

/* ---------- open ground: fire road, way in, planting ---------- */

interface Ground { fireRoad: Shape; links: Ring[]; drive: Ring | null; planting: Shape; plantedNeed: number; ok: boolean }
const groundPlan = (x: Ctx, footprint: Shape): Ground => {
  const { site, brief, tall } = x
  const around = tall ? inset(footprint, -TALL.fireRoad) : []
  const solid = footprint.filter((r) => ringArea(r) > 0)
  const drive = wayIn(x, footprint), open = x.plotArea - shapeArea(footprint)
  const need = Math.max(openShare(brief.use, brief.reading) * x.plotArea, ZONES[brief.zone].open * x.c.maxFloorArea)
  // Half of the open space must be planted. Strict: half of what is left open. Looser: half of what the law requires.
  const plantedNeed = PLAN.plantedShare * (brief.reading === 'strict' ? open : need)
  const green = (extra: Ring[]) => subtract([site.plot], [...solid, ...around, ...extra, ...(drive ? [drive] : [])])
  // Quick no: these fail with or without a link, and finding a link is slow.
  if (tall && solid.length > 1 && (!drive || shapeArea(green([])) < plantedNeed + 0.5)) return { fireRoad: [], links: [], drive, planting: [], plantedNeed, ok: false }
  const links = tall && solid.length > 1 ? joinBlocks(site, solid) : []
  const fireRoad = tall ? subtract(intersect([site.plot], links?.length ? union([...around, ...links.map(ccw)]) : around), footprint) : []
  const planting = green(links ?? [])
  // Two separate blocks need the full fire road between them: if growing each by just under half of it joins them, they are too close.
  const blocks = solid.length
  const apart = !tall || blocks < 2 || parts(inset(footprint, -TALL.fireRoad / 2)).length === blocks
  return { fireRoad, links: links ?? [], drive, planting, plantedNeed, ok: links !== null && shapeArea(planting) >= plantedNeed + 0.5 && (!tall || drive !== null) && apart }
}

/** Two blocks this close share one wide fire road, so no extra link is needed. */
const SHARED = 1.5 * TALL.fireRoad

/**
 * Fire engines must reach every block, not only the one nearest the street. Join the blocks with straight 6 m roads.
 * Each road starts and ends on the middle line of a block's own fire road, 3 m from the wall. Null if there is no room.
 */
const joinBlocks = (site: Site, solid: Ring[]): Ring[] | null => {
  const h = TALL.fireRoad / 2, links: Ring[] = [], joined = [0], waiting = solid.map((_, i) => i).slice(1)
  const middle = solid.map((r) => inset([r], -h)[0] ?? r)
  const spots = middle.map((r, m) => r.flatMap((p, i) => { const q = r[(i + 1) % r.length]; return (r.length > 8 ? [0] : [0, 0.25, 0.5, 0.75]).map((t): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) })
    // At a sharp corner the middle line runs far out. Start where it is no farther than at a square corner.
    .filter((p) => solid[m].some((a, i) => distToSegment(p, a, solid[m][(i + 1) % solid[m].length]) <= h * Math.SQRT2 + 0.02)))
  const between = (a: Ring, b: Ring) => Math.min(...a.map((p, i) => Math.min(...b.map((q, k) => segmentDistance(p, a[(i + 1) % a.length], q, b[(k + 1) % b.length])))))
  while (waiting.length) {
    let done = -1
    for (const w of waiting) if (joined.some((j) => between(solid[j], solid[w]) <= SHARED)) { done = w; break }
    if (done < 0) {
      const lines = waiting.flatMap((w) => joined.flatMap((j) => spots[j].flatMap((p) => spots[w].map((q) => ({ p, q, w, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }))))).sort((a, b) => a.l - b.l)
      const clear = lines.slice(0, 400).find(({ p, q }) =>
        site.plot.every((_, i) => segmentDistance(p, q, ...sideOf(site, i)) >= h + 0.01) && solid.every((r) => r.every((a, i) => segmentDistance(p, q, a, r[(i + 1) % r.length]) >= h - 0.02)))
      if (!clear || clear.l < 0.5) return null
      const { p, q, l } = clear, n: Pt = [(-(q[1] - p[1]) / l) * h, ((q[0] - p[0]) / l) * h]
      links.push([[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]])
      done = clear.w
    }
    joined.push(done); waiting.splice(waiting.indexOf(done), 1)
  }
  return links
}

/** The shortest straight way in from a road: 12 m wide for a tall building (fire engines), else 6 m. */
const wayIn = ({ site, tall }: Ctx, footprint: Shape): Ring | null => {
  const w = tall ? TALL.frontage : ASSUME.driveWidth
  let best: Ring | null = null, bestD = Infinity
  site.plot.forEach((_, i) => {
    const road = roadOf(site, i)
    if (!road || (tall && (road.width < TALL.roadWidth || frontage(site, road.id) < TALL.frontage))) return
    const [a, b] = sideOf(site, i), l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < w) return
    const u: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: Pt = [-u[1], u[0]]
    const steps = Math.max(1, Math.min(24, Math.ceil((l - w) / 4)))
    for (let k = 0; k <= steps; k++) {
      const s = ((l - w) * k) / steps
      // How far in does this lane run before it meets the building?
      let d = Infinity
      for (const r of footprint) r.forEach((p, j) => {
        const q = r[(j + 1) % r.length]
        const [ps, pd] = [(p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] - s, (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]]
        const [qs, qd] = [(q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1] - s, (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]]
        let t0 = 0, t1 = 1
        for (const [f, g] of [[ps, qs], [w - ps, w - qs]]) {
          if (f < 0 && g < 0) { t0 = 2; break }
          if (f < 0) t0 = Math.max(t0, f / (f - g)); else if (g < 0) t1 = Math.min(t1, f / (f - g))
        }
        if (t0 <= t1) d = Math.min(d, pd + (qd - pd) * t0, pd + (qd - pd) * t1)
      })
      if (!(d > 0.01) || d >= bestD - 0.05) continue
      const at = (q: number, h: number): Pt => [a[0] + u[0] * (s + q) + n[0] * h, a[1] + u[1] * (s + q) + n[1] * h]
      const lane: Ring = [at(0, 0), at(w, 0), at(w, d), at(0, d)]
      if (shapeArea(intersect([lane], [site.plot])) < w * d - 0.05 - 0.002 * w) continue
      best = lane; bestD = d
    }
  })
  return best
}

/* ---------- parking and homes ---------- */

const homesOn = (x: Ctx, area: number) => Math.floor((area * ASSUME.efficiency) / x.brief.homeSize)
export const parkingNeed = (brief: Brief, floorArea: number, mainArea: number, height: number, homes: number): number => {
  const large = floorArea > 2000 || (height >= 15 && floorArea > 1000)
  const byUse = brief.use === 'condo' ? (brief.homeSize >= PARKING.bigHome ? homes : 0)
    : brief.use === 'office' ? (mainArea >= 300 ? Math.ceil(mainArea / PARKING.officeAreaPerSpace) : 0)
    : Math.ceil(10 + Math.max(0, Math.min(homes, 100) - 30) / 5 + Math.max(0, homes - 100) / 10)
  return large ? Math.max(byUse, Math.ceil(floorArea / PARKING.areaPerSpace)) : byUse
}

/* ---------- putting floors together ---------- */

/** Turn a stack of floor shapes into a finished design, or null if some rule about the ground can't be met. */
const finish = (x: Ctx, shape: DesignShape, plates: Shape[], parkingFloors: number): Design | null => {
  while (plates.length) {
    const top = plates[plates.length - 1], z = x.c.slices[plates.length - 1].top
    const high = z >= TALL.height
    // The roof: a clear 10 x 10 m square for a building of 23 m or more, and a lift and stair room.
    const square = high ? placeSquare(top, TALL.roofSquare, []) : null
    const roomTop = z + ASSUME.roofRoom.height
    // Strict: the lift room must also stay under the height rule. Looser: small things on the roof are exempt.
    const under = x.brief.reading === 'strict' ? intersect(top, allowedAt(x.site, x.lines, x.c.id, roomTop, x.brief)) : top
    const room = placeSquare(under, ASSUME.roofRoom.size, square ? [square] : []) ?? placeSquare(under, 4, square ? [square] : [])
    if ((high && !square) || (!room && plates.length > 1 && x.c.id !== 'low9')) { plates = plates.slice(0, -1); continue }

    const floors: Floor[] = plates.map((s, k) => ({ bottom: x.c.slices[k].bottom, top: x.c.slices[k].top, shape: s, area: shapeArea(s), use: k === 0 && plates.length > 1 ? 'lobby' : k <= parkingFloors && k < plates.length - 1 ? 'parking' : 'main' }))
    const floorArea = floors.reduce((t, f) => t + f.area, 0)
    const main = floors.filter((f) => f.use === 'main'), mainArea = main.reduce((t, f) => t + f.area, 0)
    const homes = x.brief.use === 'condo' ? main.reduce((t, f) => t + homesOn(x, f.area), 0) : x.brief.use === 'hotel' ? Math.floor(floorArea / x.brief.hotelAreaPerRoom) : 0
    const parkArea = floors.reduce((t, f) => t + (f.use === 'parking' ? f.area : f.use === 'lobby' ? f.area * ASSUME.groundParking : 0), 0)
    const need = parkingNeed(x.brief, floorArea, mainArea, z, homes), have = Math.floor(parkArea / PARKING.bayWithAisle)
    // Not enough bays yet: turn one more floor into parking.
    if (have < need && parkingFloors < plates.length - 2) { parkingFloors++; continue }
    // No floor left to turn over: the building has to be smaller.
    if (have < need && plates.length > 1) { plates = plates.slice(0, -1); parkingFloors = 0; continue }
    if (have < need) return null
    const footprint = plates[0].filter((r) => ringArea(r) > 0), g = groundPlan(x, footprint)
    if (!g.ok) return null
    return {
      shape, cls: x.c.id, floors, floorArea, mainArea, height: z, footprint, footprintArea: shapeArea(footprint), openArea: x.plotArea - shapeArea(footprint),
      roofRoom: room ? { ring: room, bottom: z, top: roomTop } : null, roofSquare: square, fireRoad: g.fireRoad, links: g.links, drive: g.drive, planting: g.planting,
      parking: { needed: need, provided: have }, homes, share: floorArea / x.c.maxFloorArea,
    }
  }
  return null
}

/** Find room for a size x size square inside a shape, clear of some others. */
const placeSquare = (s: Shape, size: number, avoid: Ring[]): Ring | null => {
  const h = size / 2
  for (const p of parts(s)) {
    const angles = new Set<number>()
    const outer = p[0]
    const long = outer.map((a, i) => ({ a, b: outer[(i + 1) % outer.length] })).sort((m, n) => Math.hypot(n.b[0] - n.a[0], n.b[1] - n.a[1]) - Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1])).slice(0, 4)
    long.forEach(({ a, b }) => angles.add(Math.atan2(b[1] - a[1], b[0] - a[0])))
    for (const t of angles) {
      const f = frame(t), q = p.map((r) => r.map(f.to)), xs = q[0].map((v) => v[0]), ys = q[0].map((v) => v[1])
      const x0 = Math.min(...xs) + h, x1 = Math.max(...xs) - h, y0 = Math.min(...ys) + h, y1 = Math.max(...ys) - h
      if (x1 < x0 - 1e-6 || y1 < y0 - 1e-6) continue
      const nx = Math.min(10, Math.ceil((x1 - x0) / 2)) || 1, ny = Math.min(10, Math.ceil((y1 - y0) / 2)) || 1
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
        const cx = x0 + ((x1 - x0) * i) / nx, cy = y0 + ((y1 - y0) * j) / ny
        const sq = ([[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]] as Ring).map(f.back)
        if (avoid.some((o) => shapeArea(intersect([sq], [o])) > 0)) continue
        if (fitsIn(sq, p)) return sq
      }
    }
  }
  return null
}

const frame = (t: number) => {
  const c = Math.cos(t), s = Math.sin(t)
  return { to: ([x, y]: Pt): Pt => [x * c + y * s, -x * s + y * c], back: ([x, y]: Pt): Pt => [x * c - y * s, x * s + y * c] }
}

/** Cut a shape down to a wanted area by pulling its outline in evenly. */
const shrinkTo = (s: Shape, area: number): Shape => {
  if (shapeArea(s) <= area) return s
  let lo = 0, hi = 100
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (shapeArea(inset(s, m)) > area) lo = m; else hi = m }
  return inset(s, hi)
}
/** Remove slivers narrower than `width`, which nobody could use. */
const usable = (s: Shape, width: number): Shape => intersect(inset(inset(s, width / 2), -width / 2), s)

/** Where the ground floor may stand at all, before thinking about open space. */
const legalGround = (x: Ctx): Shape =>
  plain(usable(cutBack(x.ground, x.keeps[0].filter((k) => k.d > 0)), x.tall ? 10 : Math.min(5, Math.sqrt(x.plotArea) / 5)))

/** The largest base inside `from` that leaves enough open and planted ground, no bigger than `want`. */
const baseShape = (x: Ctx, from: Shape, want: number): Shape => {
  const s = shrinkTo(from, Math.min(want, x.cover))
  if (!s.length || groundPlan(x, s).ok) return s
  let good: Shape = [], lo = 0, hi = shapeArea(s)
  for (let i = 0; i < 9; i++) {
    const m = (lo + hi) / 2, q = shrinkTo(s, m)
    if (q.length && groundPlan(x, q).ok) { good = q; lo = m } else hi = m
  }
  return good
}

/* ---------- stepped ---------- */

const stepped = (x: Ctx): Design | null => {
  // If the size limit bites before the space runs out, cover less ground instead of making a pancake.
  const roomy = x.legal < 0.98 * x.c.slices.reduce((t, q) => t + Math.min(q.area, x.cover), 0)
  const want = roomy ? Math.max(200, (1.15 * x.legal) / Math.min(x.c.slices.length, 5)) : Infinity
  const all = legalGround(x)
  if (!all.length) return null
  // On a long or odd plot, a building on part of the land often beats a thin one spread over all of it.
  // So try the whole ground, each separate piece, and pieces cut off along the plot's long direction.
  const tries: Shape[] = [all]
  const p = parts(all)
  if (p.length > 1) tries.push(...p.slice(0, 3))
  const long = longestSide(x.site), f = frame(long), u = all.flat().map((q) => f.to(q)[0]), v = all.flat().map((q) => f.to(q)[1])
  const flat = Math.max(...u) - Math.min(...u) >= Math.max(...v) - Math.min(...v)
  const [lo, hi] = flat ? [Math.min(...u), Math.max(...u)] : [Math.min(...v), Math.max(...v)], B = 5000
  for (const [a, b] of [[0, 0.5], [0, 0.7], [0.3, 1], [0.5, 1], [0.2, 0.8]]) {
    const m = lo + (hi - lo) * a, n = lo + (hi - lo) * b
    tries.push(intersect(all, [((flat ? [[m, -B], [n, -B], [n, B], [m, B]] : [[-B, m], [B, m], [B, n], [-B, n]]) as Ring).map(f.back)]))
  }
  let best: Design | null = null
  for (const t of tries) {
    if (best && best.share > 0.97) break
    if (!t.length || (best && shapeArea(t) * x.c.slices.length < best.floorArea)) continue
    const base = baseShape(x, t, want), d = base.length ? steppedOn(x, base) : null
    if (d && d.floorArea > (best?.floorArea ?? 0) * 1.02) best = d
  }
  return best
}
const longestSide = (s: Site) => s.plot.map((_, i) => sideOf(s, i)).map(([a, b]) => ({ l: Math.hypot(b[0] - a[0], b[1] - a[1]), t: Math.atan2(b[1] - a[1], b[0] - a[0]) })).reduce((a, b) => (b.l > a.l ? b : a)).t

const steppedOn = (x: Ctx, base: Shape): Design | null => {
  const min = x.tall ? 8 : 4, depth = ASSUME.depth[x.brief.use]
  const estimate = Math.min(x.legal, x.c.maxFloorArea)
  const parkArea = parkingNeed(x.brief, estimate, estimate * 0.75, 30, estimate * 0.65 / x.brief.homeSize) * PARKING.bayWithAisle
  const parkFloors = estimate < 1000 ? 0 : Math.min(Math.ceil(parkArea / shapeArea(base)), Math.max(0, x.c.slices.length - 2))
  const plates: Shape[] = []
  let left = x.legal, court: Shape | null = null, shape = base, last: number[] = []
  for (let k = 0; k < x.c.slices.length; k++) {
    const cut = x.keeps[k].filter((q, i) => q.d > (last[i] ?? 0))
    if (cut.length) shape = plain(usable(cutBack(shape, cut), min))
    last = x.keeps[k].map((q) => q.d)
    let plate = shape
    if (k > parkFloors) {
      // Rooms need daylight, so a very deep floor gets an open court in the middle.
      if (!court) { court = inset(inset(shape, depth + 4), -4); if (shapeArea(court) < 150) court = [] }
      if (court.length) plate = usable(subtract(shape, court), min)
    }
    const area = shapeArea(plate)
    if (area < (x.tall ? 180 : 20) && k > 0) break
    if (area > left) {
      const slim = shrinkTo(plate, left)
      if (shapeArea(slim) > (x.tall ? 180 : 20)) plates.push(slim)
      break
    }
    if (plates.length) plate = intersect(plate, plates[plates.length - 1])
    plates.push(plate); left -= shapeArea(plate)
  }
  return finish(x, 'stepped', plates, parkFloors)
}

/* ---------- tower and slab: search over rectangles ---------- */

interface Block { ring: Ring; w: number; d: number; t: number; c: Pt; top: number }
const rect = (c: Pt, w: number, d: number, t: number): Ring => {
  const f = frame(t), o = f.to(c)
  return ([[o[0] - w / 2, o[1] - d / 2], [o[0] + w / 2, o[1] - d / 2], [o[0] + w / 2, o[1] + d / 2], [o[0] - w / 2, o[1] + d / 2]] as Ring).map(f.back)
}
const rectToLine = (r: Ring, a: Pt, b: Pt): number => Math.min(...r.map((p, i) => segmentDistance(p, r[(i + 1) % 4], a, b)))

/**
 * How many floors may this rectangle have here? Compares its distance from each line with what each floor needs.
 * Stops early, with 0, once it can't have more than `least`.
 */
const floorsFor = (x: Ctx, r: Ring, least = 0): number => {
  let n = x.keeps.length
  const first = x.keeps[0], c: Pt = [(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2], reach = Math.hypot(r[2][0] - c[0], r[2][1] - c[1])
  for (let i = 0; i < first.length; i++) {
    if (n <= least) return 0
    // So far off that even a corner pointing straight at it is fine: no need to measure exactly.
    if (distToSegment(c, first[i].a, first[i].b) - reach - 0.003 >= x.keeps[n - 1][i].d) continue
    const have = rectToLine(r, first[i].a, first[i].b) - 0.003
    while (n > 0 && x.keeps[n - 1][i].d > have) n--
  }
  return n
}

/** The same, but optimistic: judged from the centre, with `r` as the least the building reaches outward. */
const floorsAt = (x: Ctx, c: Pt, r: number, least = 0): number => {
  let n = x.keeps.length
  const first = x.keeps[0]
  for (let i = 0; i < first.length; i++) {
    if (n <= least) return 0
    const have = distToSegment(c, first[i].a, first[i].b) - r
    while (n > 0 && x.keeps[n - 1][i].d > have) n--
  }
  return n
}

/** Most trial positions along each direction of a piece of ground. */
const STEPS = 9
/** A slab is at least this many times longer than it is deep. */
const SLAB_LONG = 2

const search = (x: Ctx, shape: 'tower' | 'slab', inside: Shape, taken: Block[], goal: number, lowFloors = 0): Block | null => {
  const { site, brief } = x
  // Angles: along the longest sides of the plot, and along a line through it.
  const sides = site.plot.map((_, i) => sideOf(site, i)).map(([a, b]) => ({ l: Math.hypot(b[0] - a[0], b[1] - a[1]), t: Math.atan2(b[1] - a[1], b[0] - a[0]) })).sort((a, b) => b.l - a.l)
  const angles: number[] = []
  for (const s of sides) { const t = ((s.t % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); if (angles.length < 4 && !angles.some((q) => Math.abs(Math.sin(2 * (q - t))) < 0.07)) angles.push(t) }
  const minSide = x.tall ? 11 : 4
  /** Sizes worth trying on one piece of ground. */
  const sizesFor = (piece: Shape): [number, number][] => {
    const small = Math.sqrt(shapeArea(piece)), out: [number, number][] = []
    if (shape === 'tower') {
      for (const d of [0.25, 0.4, 0.55, 0.7, 0.85, 1].map((f) => Math.max(minSide, f * Math.min(ASSUME.tower[brief.use].side, small)))) for (const a of [1, 1.3, 1.7, 2.1]) out.push([d * a, d])
    } else {
      const deep = ASSUME.slab[brief.use]
      for (const d of new Set([deep, deep * 0.85, Math.max(minSide, Math.min(deep, small * 0.5)), Math.max(minSide, Math.min(deep * 0.7, small * 0.35))])) for (const a of [SLAB_LONG, 2.4, 3, 3.8, 4.8, 6, 7.5]) if (d * a <= 130) out.push([d * a, d])
    }
    return out
  }
  const gap = x.tall ? ASSUME.towerGap : 8
  let best: Block | null = null, bestScore = 0, looks = 250
  const pieces = parts(inside).map((piece) => ({ piece, sizes: sizesFor(piece) }))
  for (const base of angles) for (const t of [base, base + Math.PI / 2]) {
    // Each separate piece of ground gets its own positions. Spread over all of them, the steps would be so wide that a small piece is missed.
    for (const { piece, sizes } of pieces) {
    const f = frame(t), q = piece[0].map(f.to)
    const x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1]))
    for (const [w, d] of sizes) {
      if (w > x1 - x0 + 0.01 || d > y1 - y0 + 0.01) continue
      const area = w * d, ideal = ASSUME.tower[brief.use].plate
      // Nobody builds a needle: height at most a set number of times the narrow side.
      if (x.tall && area < 200) continue
      let most = x.c.slices.length
      while (most > 1 && x.c.slices[most - 1].top > ASSUME.slender * d) most--
      if (most <= lowFloors) continue
      const cost = shape === 'tower' ? 0.03 * Math.min(1, Math.abs(area - ideal) / ideal) + 0.02 * (w / d - 1) : 0
      if (Math.min(1, (area * most) / goal) - cost <= bestScore) continue
      // Rough count of the ground: is there room for the fire road, a way in, and planting?
      const used = taken.reduce((q, b) => q + b.w * b.d, area)
      if (used > x.cover || (x.tall && x.plotArea - used - [...taken, { w, d }].reduce((q, b) => q + 12 * (b.w + b.d) + 144, 100) < PLAN.plantedShare * (brief.reading === 'strict' ? x.plotArea - used : x.plotArea * openShare(brief.use, brief.reading)))) continue
      const nx = Math.min(STEPS, Math.max(1, Math.ceil((x1 - x0 - w) / 3))), ny = Math.min(STEPS, Math.max(1, Math.ceil((y1 - y0 - d) / 3)))
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
        const c = f.back([x0 + w / 2 + ((x1 - x0 - w) * i) / nx, y0 + d / 2 + ((y1 - y0 - d) * j) / ny])
        // Quick test first: could it beat the best so far, judging by its centre alone?
        const least = Math.max(lowFloors, Math.ceil(((bestScore + cost) * goal) / area - 1e-6) - 1)
        if (Math.min(1, (area * Math.min(most, floorsAt(x, c, d / 2, least))) / goal) - cost <= bestScore || !pointInShape(c, piece)) continue
        const r = rect(c, w, d, t)
        const top = Math.min(most, floorsFor(x, r, least))
        if (top <= lowFloors) continue
        const score = Math.min(1, (area * top) / goal) - cost
        if (score <= bestScore) continue
        if (taken.some((o) => pointInShape(c, [o.ring]) || r.some((p, k) => o.ring.some((a, m) => segmentDistance(p, r[(k + 1) % 4], a, o.ring[(m + 1) % 4]) < gap)))) continue
        if (!fitsIn(r, piece)) continue
        // Fire road, way in and planting must work with the building standing here. (A slow test, so only so many looks.)
        if (looks-- <= 0) return best
        if (!groundPlan(x, [...taken.map((o) => o.ring), r]).ok) continue
        // Reach first; then a sensible plate size and proportion (the cost above).
        bestScore = score; best = { ring: r, w, d, t, c, top }
      }
    }
    }
  }
  return best && grow(x, shape, inside, taken, best, lowFloors)
}

/** The sizes tried are far apart, so push each side of the best block outward, a little at a time, while that adds floor area. */
const grow = (x: Ctx, shape: 'tower' | 'slab', inside: Shape, taken: Block[], from: Block, lowFloors: number): Block => {
  const gap = x.tall ? ASSUME.towerGap : 8, deepest = shape === 'slab' ? ASSUME.slab[x.brief.use] : ASSUME.tower[x.brief.use].side
  let best = from, value = from.w * from.d * (from.top - lowFloors)
  for (const step of [3, 1.5, 0.75]) for (let more = true, turns = 0; more && turns < 5; turns++) {
    more = false
    for (const [i, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
      const w = best.w + (i ? 0 : step), d = best.d + (i ? step : 0), short = Math.min(w, d)
      if (short > deepest || Math.max(w, d) > (shape === 'slab' ? 130 : 2.1 * short) || (shape === 'slab' && w < SLAB_LONG * d)) continue
      if (taken.reduce((q, b) => q + b.w * b.d, w * d) > x.cover) continue
      const f = frame(best.t), o = f.to(best.c), c = f.back(i ? [o[0], o[1] + (sign * step) / 2] : [o[0] + (sign * step) / 2, o[1]])
      const ring = rect(c, w, d, best.t)
      let top = floorsFor(x, ring)
      while (x.tall && top > 1 && x.c.slices[top - 1].top > ASSUME.slender * short) top--
      if (w * d * (top - lowFloors) <= value * 1.002 || !fitsIn(ring, inside)) continue
      if (taken.some((b) => pointInShape(c, [b.ring]) || ring.some((p, k) => b.ring.some((a, m) => segmentDistance(p, ring[(k + 1) % 4], a, b.ring[(m + 1) % 4]) < gap)))) continue
      if (!groundPlan(x, [...taken.map((b) => b.ring), ring]).ok) continue
      best = { ring, w, d, t: best.t, c, top }; value = w * d * (top - lowFloors); more = true
    }
  }
  return best
}
/** Is the outline wholly inside the shape? Touching the edge is fine. */
const fitsIn = (r: Ring, s: Shape) => r.every((p) => near(p, s)) && !s.some((ring) => ring.some((a, k) => r.some((p, m) => crosses(p, r[(m + 1) % r.length], a, ring[(k + 1) % ring.length]))))
const near = (p: Pt, s: Shape) => pointInShape(p, s) || s.some((r) => r.some((a, i) => distToSegment(p, a, r[(i + 1) % r.length]) < 0.001))
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const o = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  const e = 0.001 * Math.hypot(b[0] - a[0], b[1] - a[1]), g = 0.001 * Math.hypot(d[0] - c[0], d[1] - c[1])
  const p = o(a, b, c), q = o(a, b, d), r = o(c, d, a), s = o(c, d, b)
  return ((p > e && q < -e) || (p < -e && q > e)) && ((r > g && s < -g) || (r < -g && s > g))
}

const blocks = (x: Ctx, shape: 'tower' | 'slab'): Design | null => {
  const ground = legalGround(x)
  if (!ground.length) return null
  const reach = x.c.maxFloorArea
  const est = parkingNeed(x.brief, reach, reach * 0.75, 30, (reach * 0.65) / x.brief.homeSize) * PARKING.bayWithAisle
  const got: Block[] = []
  let baseFloors = 0, low: Shape[] = [], lowArea = 0
  for (let n = 0; n < 5; n++) {
    const sum = got.reduce((t, b) => t + b.w * b.d * Math.max(0, b.top - baseFloors), lowArea)
    const left = x.legal - sum
    if (left < 0.03 * x.legal) break
    const b = search(x, shape, ground, got, left, baseFloors)
    if (!b || b.top <= baseFloors) break
    const rings = [...got.map((o) => o.ring), b.ring]
    got.push(b)
    if (shape !== 'tower' || reach < 3000) continue
    // A tower stands on a wider base that holds the parking. Grow the base outward from the towers
    // until about four floors of it hold the cars, or until open and planted ground run short.
    const plate = rings.reduce((t, r) => t + shapeArea([r]), 0), want = Math.min(x.cover, Math.max(est / 4, plate * 1.3))
    const grown = (g: number) => plain(usable(intersect(ground, union(rings.flatMap((r) => inset([r], -g)))), 5))
    let a = 0, z = 40, base: Shape = rings
    for (let i = 0; i < 9; i++) {
      const m = (a + z) / 2, q = grown(m)
      if (shapeArea(q) <= want && rings.every((r) => fitsIn(r, q)) && groundPlan(x, q).ok) { a = m; base = q } else z = m
    }
    baseFloors = Math.max(1, Math.min(Math.ceil(est / shapeArea(base)) + 1, Math.floor(x.keeps.length * 0.6), Math.min(...got.map((o) => o.top)) - 1))
    low = []
    for (let k = 0; k < baseFloors; k++) {
      const cut = plain(usable(cutBack(base, x.keeps[k].filter((q) => q.d > 0)), 5))
      low.push(k ? intersect(union([...cut, ...rings]), low[k - 1]) : base)
    }
    lowArea = low.reduce((t, q) => t + shapeArea(q), 0)
  }
  if (!got.length) return null

  // Floors: lower everything evenly until the total is within the legal limit, then slim the plates to land on it.
  const total = (tops: number[], f: number) => got.reduce((t, b, i) => t + b.w * f * b.d * Math.max(0, tops[i] - baseFloors), lowArea)
  let tops = got.map((b) => b.top)
  for (;;) {
    const i = tops.indexOf(Math.max(...tops)), less = tops.map((v, j) => (j === i ? v - 1 : v))
    if (tops[i] - 1 <= baseFloors || total(less, 1) < x.legal) break
    tops = less
  }
  let f = 1
  const plate = total(tops, 1) - lowArea
  if (total(tops, 1) > x.legal && plate > 0) f = Math.max(0.5, (x.legal - lowArea) / plate) * 0.99999
  if (total(tops, f) > x.legal) return null
  const slim = got.map((b) => rect(b.c, b.w * f, b.d, b.t))
  const n = Math.max(...tops)
  const plates: Shape[] = []
  for (let k = 0; k < n; k++) plates.push(k < baseFloors ? low[k] : slim.filter((_, i) => tops[i] > k).map((r) => r))
  // The base was sized for the parking of the largest building allowed. If this one is smaller, the spare base floors
  // can be homes, but only where the base is hardly wider than the towers: deep floors have no daylight.
  const narrow = low.length > 0 && shapeArea(low[0]) <= 1.15 * got.reduce((t, b) => t + b.w * b.d, 0)
  return finish(x, shape, plates.filter((p) => p.length), narrow ? 0 : Math.max(0, baseFloors - 1))
}

/* ---------- choosing ---------- */

const PREFER: ClassId[] = ['low', 'tall', 'low9', 'strip']
export const makeDesign = (site: Site, brief: Brief, study: Study, shape: DesignShape): Design | null => {
  let best: Design | null = null
  const classes = study.classes.filter((c) => !c.blocked && c.slices.length).sort((a, b) => PREFER.indexOf(a.id) - PREFER.indexOf(b.id))
  for (const c of classes) {
    if (best && c.maxFloorArea < best.floorArea * 1.05) continue
    const x = contextFor(site, brief, c, study.plotArea)
    const d = shape === 'stepped' ? stepped(x) : blocks(x, shape)
    // Too small to need the tall rules: the ordinary class covers it.
    if (d && c.id === 'tall' && d.height < TALL.height && d.floorArea < TALL.floorArea) continue
    // The stricter tall class has to earn its place: at least 5% more floor area.
    if (d && d.floorArea > (best ? best.floorArea * 1.05 : 0)) best = d
  }
  return best
}
export const SHAPES: DesignShape[] = ['tower', 'slab', 'stepped']
