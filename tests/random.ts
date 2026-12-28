/** Random odd plots: stars, L and U shapes, slivers, flags, many corners; random roads, water and strips. */
import type { Pt } from '../src/rules/geom'
import type { Road, Side, Site, StripId } from '../src/rules/types'
import { seeded } from './helpers'

export const randomSite = (seed: number): Site => {
  const r = seeded(seed)
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)]
  const kind = Math.floor(r() * 7)
  const S = 8 + r() * 90
  let p: Pt[]
  if (kind <= 2) {
    // Star-shaped, 3 to 24 corners, often concave.
    const n = 3 + Math.floor(r() * (kind === 2 ? 22 : 8))
    p = Array.from({ length: n }, (_, j) => {
      const t = (2 * Math.PI * (j + r() * 0.8)) / n
      const d = S * (0.3 + 0.7 * r())
      return [d * Math.cos(t), d * Math.sin(t)]
    })
  } else {
    const w = S * (0.5 + r()), d = S * (0.5 + r()), a = 0.15 + 0.7 * r(), b = 0.15 + 0.7 * r()
    p = kind === 3 ? [[0, 0], [w, 0], [w, d], [0, d]]
      : kind === 4 ? [[0, 0], [w, 0], [w, d * b], [w * a, d * b], [w * a, d], [0, d]]
      : kind === 5 ? [[0, 0], [w * a, 0], [w * a, d * b], [w, d * b], [w, d], [0, d]]
      : [[0, 0], [w, 0], [w, d], [w * (0.5 + a / 2), d], [w * (0.5 + a / 2), d * b], [w * (a / 2), d * b], [w * (a / 2), d], [0, d]]
    const t = r() * Math.PI * 2, c = Math.cos(t), s = Math.sin(t)
    p = p.map(([x, y]) => [x * c - y * s, x * s + y * c])
  }
  const widths = [4, 6, 8, 9.99, 10, 12, 16, 20, 25, 30, 45, 60]
  const strips: (StripId | null)[] = [null, null, null, null, 'naradhiwas', 'rama3', 'ratchada']
  const road = (id: string): Road => ({ id, name: id, width: r() < 0.7 ? pick(widths) : 3 + r() * 50, listed: r() < 0.6, greenStrip: r() < 0.2, strip: pick(strips) })
  const roads = [road('A'), road('B')]
  const sides: Side[] = p.map(() => {
    const k = r()
    return k < 0.2 ? { kind: 'road', road: 'A' } : k < 0.3 ? { kind: 'road', road: 'B' } : k < 0.36 ? { kind: 'canal', width: 3 + r() * 20 } : k < 0.41 ? { kind: 'river' } : { kind: 'neighbour' }
  })
  sides[Math.floor(r() * p.length)] = { kind: 'road', road: 'A' }
  const near = r() * 900
  return { plot: p, sides, roads, station: r() < 0.3 ? { name: 'S', near, far: near + 2 * S } : null }
}
