/**
 * Flat geometry, in metres. x = east, y = north.
 *
 * Everything the law asks for comes down to one operation: "stay at least d metres
 * from this line". `capsule` draws the area that is too close to a line, and
 * `subtract` cuts it out of the plot.
 */
import { area as areaOf, difference, EndType, FillRule, inflatePaths, intersect as clipIntersect, JoinType, simplifyPaths, union as clipUnion, type Paths64 } from 'clipper2-ts'

export type Pt = [number, number]
export type Ring = Pt[]
/** One or more outlines. Outer rings run anticlockwise, holes run clockwise. */
export type Shape = Ring[]

/**
 * The clipping library works in whole numbers, so we count in tenths of a millimetre.
 * (Whole millimetres drifted by about 1 mm after cutting a tall tower's shape a hundred times.)
 */
const UNIT = 10000
const toUnits = (s: Shape): Paths64 => s.map((r) => r.map(([x, y]) => ({ x: Math.round(x * UNIT), y: Math.round(y * UNIT) })))
const toMetres = (p: Paths64): Shape => p.map((r) => r.map(({ x, y }) => [x / UNIT, y / UNIT] as Pt))

export const ringArea = (r: Ring): number => {
  let s = 0
  for (let i = 0; i < r.length; i++) {
    const [ax, ay] = r[i]
    const [bx, by] = r[(i + 1) % r.length]
    s += ax * by - bx * ay
  }
  return s / 2
}
export const shapeArea = (s: Shape): number => Math.abs(s.reduce((t, r) => t + ringArea(r), 0))

/** Throw away specks under 0.01 m² that rounding can leave behind. */
const tidy = (p: Paths64): Shape => toMetres(p.filter((r) => Math.abs(areaOf(r)) > 0.01 * UNIT * UNIT))

export const subtract = (a: Shape, cuts: Shape): Shape =>
  a.length === 0 ? [] : cuts.length === 0 ? a : tidy(difference(toUnits(a), toUnits(cuts.map(ccw)), FillRule.NonZero))
export const intersect = (a: Shape, b: Shape): Shape =>
  a.length === 0 || b.length === 0 ? [] : tidy(clipIntersect(toUnits(a), toUnits(b), FillRule.NonZero))
export const union = (a: Shape): Shape => (a.length === 0 ? [] : tidy(clipUnion(toUnits(a), FillRule.NonZero)))

/** Move the outline inward by d metres (outward if d is negative), keeping corners sharp. */
export const inset = (a: Shape, d: number): Shape => (a.length === 0 ? [] : tidy(inflatePaths(toUnits(a), -d * UNIT, JoinType.Miter, EndType.Polygon, 2.5)))

/** Fewer corners: drop those that change the outline by under 2 cm. Pulled in first, so the result never sticks out. */
export const plain = (a: Shape): Shape => (a.length === 0 || a.every((r) => r.length < 9) ? a : tidy(simplifyPaths(toUnits(inset(a, 0.021)), 0.02 * UNIT)))

export const ccw = (r: Ring): Ring => (ringArea(r) < 0 ? [...r].reverse() : r)

export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]
export const len = (a: Pt): number => Math.hypot(a[0], a[1])
export const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Shortest distance from point p to the line segment a-b. */
export const distToSegment = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

/**
 * Every point within d of the segment a-b: a rectangle with rounded ends.
 * The round ends are drawn with straight pieces, so we push them out slightly. Any
 * error then makes the allowed space smaller, never larger. (An earlier test with
 * undersized ends broke the limit on 662 of 2,000 random plots.)
 */
export const capsule = (a: Pt, b: Pt, d: number): Ring => {
  const n = Math.min(64, Math.max(8, Math.ceil(11 * Math.sqrt(d))))
  // 2 mm extra covers rounding.
  const r = (d + 0.002) / Math.cos(Math.PI / 2 / n)
  const t = Math.atan2(b[1] - a[1], b[0] - a[0])
  const out: Ring = []
  // Start half a step round so the straight sides stay exactly d (+2 mm) away.
  for (const [c, from] of [[b, t - Math.PI / 2], [a, t + Math.PI / 2]] as [Pt, number][]) {
    out.push([c[0] + (d + 0.002) * Math.cos(from), c[1] + (d + 0.002) * Math.sin(from)])
    for (let i = 0; i < n; i++) {
      const q = from + (Math.PI * (i + 0.5)) / n
      out.push([c[0] + r * Math.cos(q), c[1] + r * Math.sin(q)])
    }
    out.push([c[0] + (d + 0.002) * Math.cos(from + Math.PI), c[1] + (d + 0.002) * Math.sin(from + Math.PI)])
  }
  return out
}

/**
 * Cut away everything within d of each line. Same result as cutting with capsules, but faster:
 * lines too far off to matter are skipped, and where the shape lies alongside the straight part
 * of a line, the round ends are left out.
 */
export const cutBack = (s: Shape, lines: { a: Pt; b: Pt; d: number }[]): Shape => {
  const cuts: Shape = []
  for (const { a, b, d } of lines) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy)
    if (l < 1e-6) { cuts.push(capsule(a, b, d)); continue }
    const ux = dx / l, uy = dy / l
    let t0 = Infinity, t1 = -Infinity, n0 = Infinity, n1 = -Infinity
    for (const r of s) for (const [x, y] of r) {
      const t = (x - a[0]) * ux + (y - a[1]) * uy, n = (y - a[1]) * ux - (x - a[0]) * uy
      if (t < t0) t0 = t; if (t > t1) t1 = t; if (n < n0) n0 = n; if (n > n1) n1 = n
    }
    const w = d + 0.002
    if (n0 > w + 0.01 || n1 < -w - 0.01 || t0 > l + w + 0.01 || t1 < -w - 0.01) continue
    if (t0 < 0.01 || t1 > l - 0.01) { cuts.push(capsule(a, b, d)); continue }
    const at = (t: number, n: number): Pt => [a[0] + ux * t - uy * n, a[1] + uy * t + ux * n]
    const lo = Math.max(0, t0 - 1), hi = Math.min(l, t1 + 1)
    cuts.push([at(lo, -w), at(hi, -w), at(hi, w), at(lo, w)])
  }
  return subtract(s, cuts)
}

/** Even-odd test, works for shapes with holes. */
export const pointInShape = (p: Pt, s: Shape): boolean => {
  let inside = false
  for (const r of s)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]
      const [xj, yj] = r[j]
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
    }
  return inside
}

export const bounds = (s: Shape): [number, number, number, number] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const r of s) for (const [x, y] of r) {
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  return [x0, y0, x1, y1]
}

/** Split a shape into its separate parts, each keeping its own holes. */
export const parts = (s: Shape): Shape[] => {
  const outer = s.filter((r) => ringArea(r) > 0).map((r) => [r] as Shape)
  for (const h of s.filter((r) => ringArea(r) <= 0)) {
    const home = outer.filter((o) => pointInShape(h[0], [o[0]])).sort((a, b) => ringArea(a[0]) - ringArea(b[0]))[0]
    if (home) home.push(h)
  }
  return outer
}

const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
/** Do segments a-b and c-d cross or touch? */
export const segmentsTouch = (a: Pt, b: Pt, c: Pt, d: Pt): boolean => {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d)
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true
  const on = (p: Pt, q: Pt, r: Pt, k: number) =>
    k === 0 && r[0] >= Math.min(p[0], q[0]) && r[0] <= Math.max(p[0], q[0]) && r[1] >= Math.min(p[1], q[1]) && r[1] <= Math.max(p[1], q[1])
  return on(c, d, a, d1) || on(c, d, b, d2) || on(a, b, c, d3) || on(a, b, d, d4)
}
export const segmentDistance = (a: Pt, b: Pt, c: Pt, d: Pt): number =>
  segmentsTouch(a, b, c, d) ? 0 : Math.min(distToSegment(a, c, d), distToSegment(b, c, d), distToSegment(c, a, b), distToSegment(d, a, b))

/** True when no two sides of the outline cross or touch, except neighbours at their shared corner. */
export const isSimple = (r: Ring): boolean => {
  const n = r.length
  if (n < 3) return false
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const near = j === i + 1 || (i === 0 && j === n - 1)
      if (!near && segmentsTouch(r[i], r[(i + 1) % n], r[j], r[(j + 1) % n])) return false
      if (near && n > 3) {
        // Neighbouring sides folded back on each other make a spike with no area.
        const [p, q, s] = j === i + 1 ? [r[i], r[j], r[(j + 1) % n]] : [r[j], r[0], r[1]]
        const u = sub(p, q), v = sub(s, q)
        const c = (u[0] * v[0] + u[1] * v[1]) / (len(u) * len(v) || 1)
        if (c > 0.999999) return false
      }
    }
  return true
}
