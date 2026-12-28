/** Facts about the plot that several rules need: which sides face which road, and how far each road line runs. */
import { ccw, distToSegment, isSimple, len, ringArea, sub, type Pt } from './geom'
import type { Road, Site } from './types'

/** The part of a road that matters to the plot: its near edge, extended past the plot where the road can carry on. */
export interface RoadLine { side: number; road: Road; a: Pt; b: Pt; farA: Pt; farB: Pt }

const REACH = 300

export const sideOf = (s: Site, i: number): [Pt, Pt] => [s.plot[i], s.plot[(i + 1) % s.plot.length]]
export const roadOf = (s: Site, i: number): Road | undefined => {
  const side = s.sides[i]
  return side.kind === 'road' ? s.roads.find((r) => r.id === side.road) : undefined
}

/** How far a line can run from p in direction u before it meets the plot again. */
const freeRun = (s: Site, p: Pt, u: Pt): number => {
  let best = REACH
  for (let i = 0; i < s.plot.length; i++) {
    const [c, d] = sideOf(s, i)
    const e = sub(d, c)
    const den = u[0] * e[1] - u[1] * e[0]
    if (Math.abs(den) < 1e-9) continue
    const w = sub(c, p)
    const t = (w[0] * e[1] - w[1] * e[0]) / den
    const k = (w[0] * u[1] - w[1] * u[0]) / den
    if (t > 1e-6 && k >= 0 && k <= 1) best = Math.min(best, t)
  }
  return best
}

/**
 * A road does not stop where the plot stops, so each road side is extended both ways,
 * until 300 m or until it would run through the plot itself.
 */
export const roadLines = (s: Site): RoadLine[] => {
  const out: RoadLine[] = []
  s.plot.forEach((_, i) => {
    const road = roadOf(s, i)
    if (!road) return
    const [p, q] = sideOf(s, i)
    const l = len(sub(q, p))
    if (l < 1e-6) return
    const u: Pt = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
    const n: Pt = [u[1], -u[0]] // points out of the plot (corners run anticlockwise)
    const at = (c: Pt, along: number, out: number): Pt => [c[0] + u[0] * along + n[0] * out, c[1] + u[1] * along + n[1] * out]
    // Start a hair inside the side, so a neighbouring side that turns outward is seen at once.
    const back = Math.max(0, freeRun(s, at(p, 0.01, 0.3), [-u[0], -u[1]]) - 0.01)
    const on = Math.max(0, freeRun(s, at(q, -0.01, 0.3), u) - 0.01)
    out.push({ side: i, road, a: at(p, -back, 0), b: at(q, on, 0), farA: at(p, -back, road.width), farB: at(q, on, road.width) })
  })
  return out
}

/** Longest unbroken run of sides facing one road, in metres. */
export const frontage = (s: Site, roadId: string): number => {
  const n = s.plot.length
  const on = s.sides.map((x) => x.kind === 'road' && x.road === roadId)
  const l = s.plot.map((_, i) => len(sub(sideOf(s, i)[1], sideOf(s, i)[0])))
  if (on.every(Boolean)) return l.reduce((a, b) => a + b, 0)
  let best = 0
  for (let i = 0; i < n; i++) {
    if (!on[i] || on[(i + n - 1) % n]) continue
    let t = 0
    for (let k = 0; k < n && on[(i + k) % n]; k++) t += l[(i + k) % n]
    best = Math.max(best, t)
  }
  return best
}

/** How far the plot stretches in the direction of a road, in metres. */
export const extentAlong = (s: Site, roadId: string): number => {
  let best = 0, u: Pt = [1, 0]
  s.sides.forEach((x, i) => {
    if (x.kind !== 'road' || x.road !== roadId) return
    const v = sub(sideOf(s, i)[1], sideOf(s, i)[0]), l = len(v)
    if (l > best) { best = l; u = [v[0] / l, v[1] / l] }
  })
  const t = s.plot.map((p) => p[0] * u[0] + p[1] * u[1])
  return Math.max(...t) - Math.min(...t)
}

/** Distance from a road to the farthest corner of the plot. */
export const plotDepthFrom = (s: Site, roadId: string): number =>
  Math.max(...s.plot.map((p) => Math.min(...s.plot.map((_, i) => {
    const x = s.sides[i]
    return x.kind === 'road' && x.road === roadId ? distToSegment(p, ...sideOf(s, i)) : Infinity
  }))))

/** Roads that touch the plot, widest first. */
export const touchingRoads = (s: Site): Road[] =>
  s.roads.filter((r) => s.sides.some((x) => x.kind === 'road' && x.road === r.id)).sort((a, b) => b.width - a.width)

/**
 * MR55 cl. 45-46: with two roads of different width, height may be measured to the wider one,
 * as long as the building is at most 60 m long along the narrower road (corner), or the roads
 * are at most 60 m apart and the building at most 60 m wide (road on two sides).
 * Otherwise we measure to every road and the closest wins.
 * The 60 m is about the building. We use the width of the whole plot in that direction, so any building on it
 * qualifies. (Using the length of the road side alone let some long buildings slip through; the checker caught it.)
 */
export const heightRoads = (s: Site): { ids: Set<string>; widerOnly: boolean; corner: boolean } => {
  const roads = touchingRoads(s)
  const all = { ids: new Set(roads.map((r) => r.id)), widerOnly: false, corner: false }
  if (roads.length !== 2 || roads[0].width === roads[1].width) return all
  const [wide, narrow] = roads
  const n = s.plot.length
  const is = (i: number, r: Road) => { const x = s.sides[(i + n) % n]; return x.kind === 'road' && x.road === r.id }
  const corner = s.plot.some((_, i) => (is(i, wide) && is(i + 1, narrow)) || (is(i, narrow) && is(i + 1, wide)))
  const only = { ids: new Set([wide.id]), widerOnly: true, corner }
  if (corner) return extentAlong(s, narrow.id) <= 60 ? only : { ...all, corner }
  let gap = Infinity
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (is(i, wide) && is(j, narrow)) {
    const [a, b] = sideOf(s, i), [c, d] = sideOf(s, j)
    gap = Math.min(gap, distToSegment(a, c, d), distToSegment(b, c, d), distToSegment(c, a, b), distToSegment(d, a, b))
  }
  return gap <= 60 && extentAlong(s, wide.id) <= 60 ? only : all
}

/** Plain-language reason the plot cannot be studied, or null. */
export const plotProblem = (s: Site): string | null => {
  if (s.plot.length < 3) return 'Draw at least three corners.'
  if (!s.plot.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) return 'A corner has no valid position.'
  if (!isSimple(s.plot)) return 'The outline crosses itself. Move a corner so the sides no longer cross.'
  const a = Math.abs(ringArea(s.plot))
  if (a < 20) return 'This plot is under 20 m². Draw a larger one.'
  if (a > 200_000) return 'This plot is over 200,000 m² (125 rai). Draw a smaller one.'
  if (touchingRoads(s).length === 0) return 'No side faces a public road. A building needs one, so mark which side does.'
  if (touchingRoads(s).some((r) => !(r.width >= 1 && r.width <= 200))) return 'Enter a legal road width between 1 and 200 m.'
  return null
}

/** Drop repeated corners and put them in anticlockwise order, keeping each side's label with its side. */
export const cleanSite = (s: Site): Site => {
  let plot = s.plot, sides = s.sides
  const keep = plot.map((p, i) => len(sub(plot[(i + 1) % plot.length], p)) > 0.05)
  plot = plot.filter((_, i) => keep[i]); sides = sides.filter((_, i) => keep[i])
  if (ringArea(plot) < 0) {
    const n = plot.length
    const r = ccw(plot)
    // Reversing the corners means new side i is the old side n - 2 - i.
    sides = r.map((_, i) => sides[(2 * n - 2 - i) % n])
    plot = r
  }
  return { ...s, plot, sides }
}
