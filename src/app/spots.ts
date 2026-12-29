/** Where on the plot and the building each fact and each check belongs, in metres: east, north, up. */
import { bounds, parts, pointInShape, ringArea, type Pt, type Ring, type Shape } from '../rules/geom'
import type { Check, Design, Side } from '../rules/types'

export type P3 = [x: number, y: number, z: number]
const off = (p: Pt, a: Pt, b: Pt): { d: number; at: Pt } => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0
  const at: Pt = [a[0] + dx * t, a[1] + dy * t]
  return { d: Math.hypot(p[0] - at[0], p[1] - at[1]), at }
}
/** A point well inside a shape: the best of a coarse grid. */
export const inner = (s: Shape): Pt | null => {
  const big = parts(s).sort((a, b) => ringArea(b[0]) - ringArea(a[0]))[0]
  if (!big?.length) return null
  const [x0, y0, x1, y1] = bounds(big), edges = big.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]] as const))
  let best: Pt | null = null, most = -1
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) {
    const p: Pt = [x0 + ((x1 - x0) * i) / 14, y0 + ((y1 - y0) * j) / 14]
    if (!pointInShape(p, big)) continue
    const d = Math.min(...edges.map(([a, b]) => off(p, a, b).d))
    if (d > most) { most = d; best = p }
  }
  return best ?? big[0][0]
}
export const mid = (r: Ring): Pt => { const [x0, y0, x1, y1] = bounds([r]); return [(x0 + x1) / 2, (y0 + y1) / 2] }
/** Middle of a side, or of the longest side that passes a test. */
export const sideMid = (plot: Pt[], sides: Side[], want: (s: Side, i: number) => boolean): P3 | null => {
  let best: P3 | null = null, most = 0
  plot.forEach((a, i) => {
    const b = plot[(i + 1) % plot.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l > most && want(sides[i] ?? { kind: 'neighbour' }, i)) { most = l; best = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.6] }
  })
  return best
}
const biggest = (s: Shape): Ring => [...s].sort((a, b) => ringArea(b) - ringArea(a))[0]

/** Points on the building: its roof, the homes or offices, the parking, and a line that shows its height. */
export const building = (d: Design) => {
  const last = d.floors[d.floors.length - 1], main = d.floors.filter((f) => f.use === 'main'), park = d.floors.filter((f) => f.use === 'parking')
  const on = (fs: typeof d.floors): P3 => { const f = fs[Math.floor(fs.length / 2)], c = mid(biggest(f.shape)); return [c[0], c[1], (f.bottom + f.top) / 2] }
  const c = mid(biggest(last.shape)), corner = [...biggest(last.shape)].sort((a, b) => b[0] - b[1] - (a[0] - a[1]))[0]
  const foot: P3 = [corner[0] + 3, corner[1] - 3, 0]
  return { roof: [c[0], c[1], d.height] as P3, main: on(main.length ? main : d.floors), parking: on(park.length ? park : d.floors.slice(0, 1)), foot, head: [foot[0], foot[1], d.height] as P3 }
}

/** The shortest gap on the ground between the building and some of the plot's sides. */
const gap = (d: Design, plot: Pt[], sides: Side[], want: (s: Side) => boolean): [P3, P3] | null => {
  let best: [P3, P3] | null = null, least = Infinity
  plot.forEach((a, i) => {
    if (!want(sides[i] ?? { kind: 'neighbour' })) return
    const b = plot[(i + 1) % plot.length]
    for (const r of d.footprint) r.forEach((p, k) => {
      const q = r[(k + 1) % r.length]
      for (const [w, e] of [[p, off(p, a, b).at], [off(a, p, q).at, a], [off(b, p, q).at, b]]) {
        const l = Math.hypot(w[0] - e[0], w[1] - e[1])
        if (l < least) { least = l; best = [[w[0], w[1], 0.6], [e[0], e[1], 0.6]] }
      }
    })
  })
  return best
}

/** The spot a check is about. `line` is a measured distance, given only when it is the very number the check reports. */
export const checkSpot = (c: Check, d: Design, plot: Pt[], sides: Side[]): { at: P3; line?: [P3, P3] } => {
  const b = building(d), ground = (s: Shape): P3 | null => { const p = inner(s); return p && [p[0], p[1], 0.6] }
  const measured = (want: (s: Side) => boolean): { at: P3; line?: [P3, P3] } | null => {
    const l = gap(d, plot, sides, want)
    if (!l) return null
    const at: P3 = [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2, 0.6], same = Math.abs(Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) - parseFloat(c.have)) < 0.1
    return same ? { at, line: l } : { at }
  }
  const road = (s: Side) => s.kind === 'road', body: P3 = b.main
  switch (c.id) {
    case 'far': case 'use-size': case 'class': return { at: b.roof }
    case 'zone-height': return { at: b.head, line: [b.foot, b.head] }
    case 'neighbour': return measured((s) => s.kind === 'neighbour') ?? { at: body }
    case 'road-setback': return measured(road) ?? { at: body }
    case 'water': return measured((s) => s.kind === 'canal' || s.kind === 'river') ?? { at: body }
    case 'around': return measured(() => true) ?? { at: body }
    case 'strip': case 'tall-road': return { at: sideMid(plot, sides, road) ?? body }
    case 'height': return { at: [body[0], body[1], d.height * 0.8] }
    case 'inside': return { at: [plot[0][0], plot[0][1], 0.6] }
    case 'open': case 'planted': return { at: ground(d.planting) ?? ground(d.fireRoad) ?? body }
    case 'fire-road': return { at: ground(d.fireRoad) ?? body }
    case 'fire-link': return { at: ground(d.links) ?? ground(d.fireRoad) ?? body }
    case 'fire-access': return { at: (d.drive && ground([d.drive])) ?? ground(d.fireRoad) ?? body }
    case 'roof': { const p = d.roofSquare && mid(d.roofSquare); return { at: p ? [p[0], p[1], d.height] : b.roof } }
    case 'parking': return { at: b.parking }
    default: return { at: body }
  }
}
