/** Guess what lies beyond each side of a drawn plot, from the road and water shapes in the map tiles. */
import { distToSegment, type Pt } from '../rules/geom'
import type { Road, Side } from '../rules/types'
import type { RoadName, Tile } from './tiles'

export interface Suggestion { sides: Side[]; roads: Road[] }

/** Turn a road from the map into a road with a legal width to confirm. */
export const roadFromName = (id: string, n: RoadName | null, drawn: number): Road => {
  const name = n ? n.en || n.th : 'Unnamed lane'
  if (n?.band) {
    const upto = { 10: '11.99', 12: '15.99', 16: '29.99' }[n.band]
    const stretch = n.from && n.to ? `, from ${n.from} to ${n.to}` : ''
    return {
      id, name, width: n.band, listed: true, greenStrip: n.green, strip: n.strip, basis: 'list',
      note: `City plan list ${n.ref}: ${upto ? `${n.band} to ${upto} m` : '30 m or more'}${stretch}.${n.sure ? '' : ' Check that your stretch is included.'}`,
    }
  }
  return { id, name, width: drawn >= 9 ? 12 : drawn >= 5 ? 8 : 6, listed: false, greenStrip: n?.green, strip: n?.strip ?? null, basis: 'guess', note: 'Not found in the city plan lists. The width is our guess.' }
}

const keyOf = (r: { name: RoadName | null; width: number }) => (r.name ? r.name.th : `unnamed-${r.width}`)

const inRing = (p: Pt, r: Pt[]) => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c
  return c
}

/** What each side faces. If no side touches a road, take the nearest road within 40 m and say so. */
export const suggest = (plot: Pt[], tiles: Tile[]): Suggestion => {
  const first = look(plot, tiles, 0)
  if (first.roads.length || !tiles.length) return first
  const wide = look(plot, tiles, 40), found = wide.gaps.map((g, i) => ({ g, i })).filter((x) => x.g < Infinity).sort((a, b) => a.g - b.g)[0]
  if (!found) return first
  const side = wide.sides[found.i], road = side.kind === 'road' && wide.roads.find((r) => r.id === side.road)
  if (!road) return first
  const note = `The outline you drew does not quite meet this road. We assume the plot reaches it. ${road.note ?? ''}`
  return { sides: first.sides.map((x, i) => (i === found.i ? { kind: 'road', road: 'A' } : x)), roads: [{ ...road, id: 'A', note }] }
}

/** Where along a side we look for a road, and the share of those points a road must reach. A road that only passes one end is not in front of that side. */
const POINTS = [0.06, 0.17, 0.28, 0.39, 0.5, 0.61, 0.72, 0.83, 0.94], ENOUGH = 0.5

/** `extra` = how much farther than usual a road may lie. `gaps` = metres of ground between each side and its road. */
const look = (plot: Pt[], tiles: Tile[], extra: number): Suggestion & { gaps: number[] } => {
  const gaps = plot.map(() => Infinity)
  const roads: Road[] = []
  const seen = new Map<string, string>()
  const sides = plot.map((a, i): Side => {
    const b = plot[(i + 1) % plot.length]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const u: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], out: Pt = [u[1], -u[0]]
    const at = (t: number, d: number): Pt => [a[0] + u[0] * l * t + out[0] * d, a[1] + u[1] * l * t + out[1] * d]
    // Water just outside the middle of the side?
    for (const t of tiles) for (const w of t.water) if (inRing(at(0.5, 12), w.ring) || inRing(at(0.5, 4), w.ring)) return w.river ? { kind: 'river' } : { kind: 'canal', width: 10 }
    // Roads come in short pieces, so add up what each piece reaches before judging the road.
    const near = new Map<string, { gap: number; score: number; name: RoadName | null; width: number; hit: Set<number> }>()
    for (const t of tiles) for (const r of t.roads) {
      if (r.high) continue
      const reach = Math.max(r.width, r.name?.band ?? 0) / 2 + 9 + extra
      for (let k = 0; k + 1 < r.line.length; k++) {
        const c = r.line[k], d = r.line[k + 1], m = Math.hypot(d[0] - c[0], d[1] - c[1])
        if (m < 1) continue
        if (Math.abs(((d[0] - c[0]) * u[0] + (d[1] - c[1]) * u[1]) / m) < (extra ? 0.6 : 0.92)) continue
        const key = keyOf(r)
        POINTS.forEach((q, n) => {
          const far = distToSegment(at(q, 0), c, d)
          // The road must lie outside the plot, not behind it. A side drawn on top of a named road counts.
          if (far >= reach || (!(r.name && far < r.width / 2) && distToSegment(at(q, 3), c, d) >= far)) return
          const e = near.get(key) ?? near.set(key, { gap: Infinity, score: Infinity, name: r.name, width: r.width, hit: new Set() }).get(key)!
          e.hit.add(n)
          e.gap = Math.min(e.gap, far - Math.max(r.width, r.name?.band ?? 0) / 2)
          // Wider roads win over a lane at a similar distance.
          if (far - r.width < e.score) Object.assign(e, { score: far - r.width, name: r.name, width: r.width })
        })
      }
    }
    const best = [...near.values()].filter((e) => e.hit.size >= POINTS.length * ENOUGH).sort((p, q) => p.score - q.score)[0]
    if (best) {
      gaps[i] = best.gap
      const key = keyOf(best)
      if (!seen.has(key)) {
        const id = String.fromCharCode(65 + roads.length)
        seen.set(key, id)
        roads.push(roadFromName(id, best.name, best.width))
      }
      return { kind: 'road', road: seen.get(key)! }
    }
    for (const t of tiles) for (const c of t.canals) for (let k = 0; k + 1 < c.length; k++)
      if (distToSegment(at(0.5, 0), c[k], c[k + 1]) < 12 && distToSegment(at(0.5, 3), c[k], c[k + 1]) < distToSegment(at(0.5, 0), c[k], c[k + 1])) return { kind: 'canal', width: 8 }
    return { kind: 'neighbour' }
  })
  return { sides, roads, gaps }
}
