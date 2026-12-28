import type { Pt } from '../src/rules/geom'
import type { Brief, Road, Side, Site } from '../src/rules/types'

export const brief = (b: Partial<Brief> = {}): Brief => ({ use: 'condo', reading: 'strict', storey: null, hotelAreaPerRoom: 50, homeSize: 35, ...b })
export const road = (width: number, r: Partial<Road> = {}): Road => ({ id: 'A', name: 'Road A', width, listed: false, ...r })
/** Plot with the road along its first side and neighbours on the rest. */
export const plotOn = (plot: Pt[], roads: Road[], extra: Record<number, Side> = {}): Site => ({
  plot, roads, station: null,
  sides: plot.map((_, i) => extra[i] ?? (i === 0 ? { kind: 'road', road: 'A' } : { kind: 'neighbour' })),
})
export const rect = (w: number, d: number): Pt[] => [[0, 0], [w, 0], [w, d], [0, d]]
/** Repeatable random numbers, so a failure can be replayed. */
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
