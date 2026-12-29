/** Which city plan zone a plot is in, from our tracing of the printed zoning map. Good to a few tens of metres only. */
import type { FeatureCollection } from 'geojson'
import { bounds, intersect, segmentDistance, shapeArea, type Pt, type Shape } from '../rules/geom'
import { ZONES, type ZoneId } from '../rules/zones'
import { toLocal, toLonLat, type LonLat } from './project'

type Rings = [number, number][][]
interface Packed { areas: { z: ZoneId; p: Rings }[]; unsure: { z: [ZoneId, ZoneId]; p: Rings }[] }
interface Area<Z> { z: Z; p: Rings; box: [number, number, number, number] }
export interface Zones { areas: Area<ZoneId>[]; unsure: Area<[ZoneId, ZoneId]>[] }
export interface ZoneStatus {
  /** The zone most of the plot is in. 'none' where the map shows none. */
  id: ZoneId
  /** Share of the plot in that zone. */
  share: number
  /** The other zone on the plot, or the nearest one round it, and how far away it starts. */
  other: ZoneId | null
  toEdge: number
  /** Set where we could not settle which of two zones this is. */
  or: ZoneId | null
}

/** 90% of test points on the traced map were within 24 m, the worst 47 m. Closer to another zone than this, we warn. */
export const ZONE_DOUBT = 50

const box = (p: Rings): Area<never>['box'] => { const x = p[0].map((c) => c[0]), y = p[0].map((c) => c[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }
export const readZones = (d: Packed): Zones => ({ areas: d.areas.map((a) => ({ ...a, box: box(a.p) })), unsure: d.unsure.map((a) => ({ ...a, box: box(a.p) })) })
let all: Promise<Zones> | null = null
export const loadZones = (): Promise<Zones> => (all ??= fetch(`${import.meta.env.BASE_URL}zones.json`).then((r) => r.json()).then(readZones))

/** One colour for each kind of land, close to the printed map's. */
export const zoneColor = (z: ZoneId): string => {
  const n = Number(z.split('.')[1])
  if (z[0] === 'ย') return n <= 4 ? '#e3c81c' : n <= 7 ? '#ee9530' : '#b0602f'
  return { พ: '#d1495b', อ: '#8d5fc0', ก: '#3f9a68', ศ: '#c9a37a', ส: '#4d7cc9' }[z[0]] ?? '#888888'
}
export const ZONE_KEY = [['Homes: low, medium, high density', ['#e3c81c', '#ee9530', '#b0602f']], ['Commercial', ['#d1495b']], ['Industry', ['#8d5fc0']], ['Rural', ['#3f9a68']], ['Old town', ['#c9a37a']], ['Government', ['#4d7cc9']]] as const
export const zoneFeatures = (z: Zones): FeatureCollection => ({
  type: 'FeatureCollection', features: z.areas.map((a) => ({ type: 'Feature', properties: { z: a.z, c: zoneColor(a.z) }, geometry: { type: 'Polygon', coordinates: a.p } })),
})

const REACH = 400
export const zoneStatus = (z: Zones, o: LonLat, plot: Pt[]): ZoneStatus => {
  const [x0, y0, x1, y1] = bounds([plot]), low = toLonLat(o, [x0 - REACH, y0 - REACH]), high = toLonLat(o, [x1 + REACH, y1 + REACH])
  const near = <Z>(list: Area<Z>[]): { z: Z; s: Shape }[] => list.filter((a) => a.box[0] < high[0] && a.box[2] > low[0] && a.box[1] < high[1] && a.box[3] > low[1])
    .map((a) => ({ z: a.z, s: a.p.map((r) => r.slice(0, -1).map(([lon, lat]): Pt => toLocal(o, lon, lat))) }))
  const total = shapeArea([plot]), areas = near(z.areas), shares = new Map<ZoneId, number>()
  const part = (s: Shape) => (total > 0 ? shapeArea(intersect([plot], s)) / total : 0)
  for (const a of areas) { const k = part(a.s); if (k > 0) shares.set(a.z, (shares.get(a.z) ?? 0) + k) }
  const none = 1 - [...shares.values()].reduce((a, b) => a + b, 0)
  if (none > 0.02) shares.set('none', none)
  const [main, second] = [...shares].sort((a, b) => b[1] - a[1])
  const id = main?.[0] ?? 'none', share = Math.min(1, main?.[1] ?? 1)
  let toEdge = Infinity, other: ZoneId | null = null
  if (second && second[1] > 0.01) { other = second[0]; toEdge = 0 } else for (const a of areas) if (a.z !== id) for (const r of a.s) r.forEach((p, i) => {
    const q = r[(i + 1) % r.length]
    plot.forEach((c, k) => { const d = segmentDistance(p, q, c, plot[(k + 1) % plot.length]); if (d < toEdge) { toEdge = d; other = a.z } })
  })
  const doubt = near(z.unsure).find((u) => part(u.s) > 0.05)
  return { id, share, other, toEdge, or: doubt ? doubt.z.find((q) => q !== id) ?? null : null }
}

const label = (z: ZoneId) => (z === 'none' ? 'no zone on our map' : `zone ${z}`)
/** What to tell the user, and how loudly. `picked` = the zone the user chose instead of ours. */
export const zoneText = (s: ZoneStatus, picked: ZoneId | null = null): { tone: 'ok' | 'check' | 'stop'; text: string } => {
  if (picked && picked !== s.id) return { tone: 'check', text: `You chose zone ${picked.replace(/\.$/, '')}. Our map says ${s.id === 'none' ? 'no zone' : s.id.replace(/\.$/, '')} here.` }
  const z = ZONES[s.id], is = `Zone ${s.id}: ${z.name.toLowerCase()}.`, note = z.note ? ` ${z.note}` : ''
  if (s.id === 'none') return { tone: 'stop', text: 'Our zoning map shows no zone here. That is so on army and palace land, at some large road junctions, and outside the city. The city plan’s limits are not applied, only the building regulations. If you know the zone, choose it below.' }
  if (s.or) return { tone: 'check', text: `${is} It could also be ${s.or}: we could not place the border between the two here. Check with the city.${note}` }
  if (s.other && s.toEdge === 0) return { tone: 'check', text: `${is} That covers about ${Math.min(99, Math.round(s.share * 100))}% of the plot; the rest is in ${label(s.other)}. We use ${s.id} rules for all of it. Check with the city.${note}` }
  if (s.other && s.toEdge < ZONE_DOUBT) return { tone: 'check', text: `${is} Zone ${s.other} starts about ${Math.max(1, Math.round(s.toEdge))} m away, and our map can be off by up to ${ZONE_DOUBT} m. Check with the city.${note}` }
  return { tone: z.id === 'ส.' ? 'stop' : note ? 'check' : 'ok', text: `${is}${note}` }
}
