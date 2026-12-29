/** Which buildings stand between the viewer and the plot. Those are drawn as clear glass, so the design is never hidden. */
import type { Pt } from '../rules/geom'

export type Spot3 = [number, number, number]
/** A building tall enough to hide something: its number in the tile, outline, box and height. */
export interface Tall { i: number; ring: Pt[]; box: [number, number, number, number]; h: number }
/** Lower buildings hide little, and leaving them solid keeps the street in the picture. */
export const TALL = 18

/** Points on the plot and up the building that should stay in sight. */
export const marks = (plot: Pt[], height: number): Spot3[] => {
  const mx = plot.reduce((t, p) => t + p[0], 0) / plot.length, my = plot.reduce((t, p) => t + p[1], 0) / plot.length
  const some = plot.length > 12 ? plot.filter((_, i) => i % Math.ceil(plot.length / 12) === 0) : plot
  return [0, 0.3, 0.6, 0.9].flatMap((k) => some.map(([x, y]): Spot3 => (k ? [mx + (x - mx) * 0.75, my + (y - my) * 0.75, k * height] : [x, y, 1])))
}

/** Does the straight line from `a` to `b` pass through the building? */
export const crosses = (a: Spot3, b: Spot3, t: Tall): boolean => {
  if (Math.min(a[2], b[2]) >= t.h || Math.max(a[0], b[0]) < t.box[0] || Math.min(a[0], b[0]) > t.box[2] || Math.max(a[1], b[1]) < t.box[1] || Math.min(a[1], b[1]) > t.box[3]) return false
  const dx = b[0] - a[0], dy = b[1] - a[1], at: number[] = []
  let inside = false
  for (let i = 0, j = t.ring.length - 1; i < t.ring.length; j = i++) {
    const [x0, y0] = t.ring[j], [x1, y1] = t.ring[i], ex = x1 - x0, ey = y1 - y0, d = dx * ey - dy * ex
    if (y1 > a[1] !== y0 > a[1] && a[0] < ((x0 - x1) * (a[1] - y1)) / (y0 - y1) + x1) inside = !inside
    if (Math.abs(d) < 1e-9) continue
    const s = ((x0 - a[0]) * ey - (y0 - a[1]) * ex) / d, u = ((x0 - a[0]) * dy - (y0 - a[1]) * dx) / d
    if (s > 0 && s < 1 && u >= 0 && u < 1) at.push(s)
  }
  if (inside) at.push(0)
  at.sort((p, q) => p - q)
  if (at.length % 2) at.push(1)
  // The line is over the building between each pair; it passes through if it is below the roof there.
  for (let i = 0; i < at.length; i += 2) if (Math.min(a[2] + (b[2] - a[2]) * at[i], a[2] + (b[2] - a[2]) * at[i + 1]) < t.h) return true
  return false
}
/** The share of the marks this building hides. */
export const hides = (eye: Spot3, spots: Spot3[], t: Tall) => spots.reduce((n, s) => n + (crosses(eye, s, t) ? 1 : 0), 0) / (spots.length || 1)
