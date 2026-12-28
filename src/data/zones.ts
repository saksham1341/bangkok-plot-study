/** Where zone พ.3 is, traced from the printed zoning map, so positions are good to a few tens of metres only. */
import type { FeatureCollection } from 'geojson'
import { bounds, intersect, pointInShape, segmentDistance, shapeArea, type Pt, type Shape } from '../rules/geom'
import { toLocal, type LonLat } from './project'

type Rings = [number, number][][]
export interface Zones { area: Rings[]; blocks: { n: string; at: Rings[] }[] }
export interface ZoneStatus { where: 'in' | 'edge' | 'part' | 'out'; block: string | null; share: number; toEdge: number }

/** 90% of test points on the traced map were within 24 m, the worst 47 m. Closer to an edge than this, we warn. */
export const ZONE_DOUBT = 50

let all: Promise<Zones> | null = null
export const loadZones = (): Promise<Zones> => (all ??= fetch(`${import.meta.env.BASE_URL}zones.json`).then((r) => r.json()))
export const zoneFeatures = (z: Zones): FeatureCollection => ({
  type: 'FeatureCollection', features: z.area.map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: p } })),
})

export const zoneStatus = (z: Zones, o: LonLat, plot: Pt[]): ZoneStatus => {
  const [x0, y0, x1, y1] = bounds([plot]), pad = 400
  const local = (polys: Rings[]): Shape[] => polys.map((p) => p.map((r) => r.slice(0, -1).map(([lon, lat]): Pt => toLocal(o, lon, lat))))
    .filter((s) => { const b = bounds(s); return b[0] < x1 + pad && b[2] > x0 - pad && b[1] < y1 + pad && b[3] > y0 - pad })
  const near = local(z.area), total = shapeArea([plot])
  const share = total > 0 ? Math.min(1, near.reduce((t, s) => t + shapeArea(intersect([plot], s)), 0) / total) : 0
  let toEdge = Infinity
  for (const s of near) for (const r of s) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; plot.forEach((p, k) => { toEdge = Math.min(toEdge, segmentDistance(a, b, p, plot[(k + 1) % plot.length])) }) })
  const c: Pt = [(x0 + x1) / 2, (y0 + y1) / 2]
  const block = share < 0.01 ? null : z.blocks.find((b) => local(b.at).some((s) => pointInShape(c, s)))?.n ?? null
  return { where: share < 0.001 ? (toEdge < ZONE_DOUBT ? 'edge' : 'out') : share < 0.999 ? 'part' : toEdge < ZONE_DOUBT ? 'edge' : 'in', block, share, toEdge }
}
/** What to tell the user, and how loudly. */
export const zoneText = (s: ZoneStatus): { tone: 'ok' | 'check' | 'stop'; text: string } => {
  const block = s.block ? ` (block พ.3-${s.block})` : ''
  if (s.where === 'in') return { tone: 'ok', text: `Inside zone พ.3${block}.` }
  if (s.where === 'part') return { tone: 'check', text: `Only about ${Math.round(s.share * 100)}% of this plot is inside zone พ.3 on our traced map. The part outside follows other rules. Check the zone with the city.` }
  if (s.where === 'edge') return { tone: 'check', text: `${s.share > 0.5 ? `Inside zone พ.3${block}, but` : 'Just outside zone พ.3,'} about ${Math.round(s.toEdge)} m from its edge. Our traced map can be off by up to ${ZONE_DOUBT} m, so check the zone with the city.` }
  return { tone: 'stop', text: 'This plot is outside zone พ.3, the only zone this tool covers. The numbers below use พ.3 rules and do not apply here.' }
}
