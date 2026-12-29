/**
 * Thousands of random odd plots. For each, random points are tested against the law with plain
 * distance arithmetic written separately here, and compared with the shapes the engine made.
 */
import { expect, it } from 'vitest'
import { study } from '../src/rules/envelope'
import { bounds, isSimple, type Pt } from '../src/rules/geom'
import type { Reading, Site, Use } from '../src/rules/types'
import readings from './zone-readings.json'
import { brief, randomZone, seeded } from './helpers'
import { randomSite } from './random'

const seg = (p: Pt, a: Pt, b: Pt) => {
  const vx = b[0] - a[0], vy = b[1] - a[1]
  let t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy)
  t = t < 0 ? 0 : t > 1 ? 1 : t
  return Math.sqrt((a[0] + t * vx - p[0]) ** 2 + (a[1] + t * vy - p[1]) ** 2)
}
const inside = (p: Pt, rings: Pt[][]) => {
  let c = 0
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length]
    if (a[1] <= p[1] !== b[1] <= p[1] && a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) > p[0]) c++
  }
  return c % 2 === 1
}
/** Closest legal distance shortfall in metres: negative means the point breaks a rule. Only rules that use the true sides. */
const slack = (s: Site, p: Pt, z: number, cls: string, reading: Reading, around = 0) => {
  let m = Infinity
  s.plot.forEach((a, i) => {
    const b = s.plot[(i + 1) % s.plot.length], side = s.sides[i], d = seg(p, a, b)
    let need = Math.max(around, cls === 'tall' ? 6 : 0)
    if (side.kind === 'neighbour') need = Math.max(need, cls === 'low9' || (reading === 'looser' && z <= 9) ? 2 : 3)
    if (side.kind === 'canal') need = Math.max(need, side.width >= 10 ? 6 : 3)
    if (side.kind === 'river') need = Math.max(need, z > 16 ? 45 : z > 8 ? 15 : 6)
    if (side.kind === 'road') {
      const w = s.roads.find((r) => r.id === side.road)!
      need = Math.max(need, w.width < 10 ? 6 - w.width / 2 : w.width > 20 ? 2 : w.width / 10)
      if (w.strip && cls !== 'strip') need = Math.max(need, 15)
    }
    m = Math.min(m, d - need)
  })
  return m
}

const uses: Use[] = ['condo', 'office', 'hotel']
/** Zone limits from the second reading of the plan, not from the table the engine uses. */
const law: Record<string, { far: number | null; open: number | null; around: number; height: number | null }> = readings
export const envelopeBatch = (batch: number, count = 1000) =>
  it(`batch ${batch}, ${count} plots: every allowed point obeys the distances, higher floors never exceed lower ones, areas add up`, () => {
    let studied = 0, points = 0
    const bad: string[] = []
    for (let k = 0; k < count; k++) {
      const seed = batch * 100000 + k
      const s = randomSite(seed), r = seeded(seed + 7)
      if (!isSimple(s.plot)) continue
      const reading: Reading = r() < 0.5 ? 'strict' : 'looser'
      const zone = randomZone(seed), z = law[zone] ?? { far: null, open: 0, around: 0, height: null }
      const st = study(s, brief({ use: uses[k % 3], reading, zone }))
      if (st.plotArea < 20) { expect(st.problem).toMatch(/under 20/); continue }
      if (zone !== 'พ.3' && st.problem) { expect(st.problem).toMatch(/zone/i); continue }
      expect(st.problem).toBeNull()
      studied++
      for (const c of st.classes) {
        if (c.blocked) { expect(c.maxFloorArea).toBe(0); continue }
        c.slices.forEach((f, i) => {
          if (i && f.area > c.slices[i - 1].area + 0.05) bad.push(`${seed} ${c.id} floor ${i} grows`)
          for (const ring of f.shape) for (const v of ring) if (slack(s, v, f.top, c.id, reading, z.around) < -0.0005) bad.push(`${seed} ${c.id} corner breaks by ${-slack(s, v, f.top, c.id, reading, z.around)}`)
        })
        const f = c.slices[Math.floor(r() * c.slices.length)], [x0, y0, x1, y1] = bounds(f.shape)
        for (let q = 0; q < 12; q++) {
          const p: Pt = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)]
          if (!inside(p, f.shape)) continue
          points++
          if (!inside(p, [s.plot]) || slack(s, p, f.top, c.id, reading, z.around) < -0.0005) bad.push(`${seed} ${c.id} point`)
        }
        const fits = c.slices.reduce((t, x) => t + Math.min(x.area, c.maxFootprint), 0)
        if (c.maxFloorArea > fits + 1) bad.push(`${seed} ${c.id} claims more floor area than fits`)
        if (c.maxFloorArea > (z.far ?? (c.id === 'tall' ? 10 : Infinity)) * st.plotArea + 1e-6) bad.push(`${seed} ${zone} over the floor area ratio`)
        if (c.openSpace < ((z.open ?? 0) / 100) * c.maxFloorArea - 1e-6) bad.push(`${seed} ${zone} open space short`)
        if (z.height !== null && c.tallest > z.height + 0.002) bad.push(`${seed} ${zone} too tall`)
      }
    }
    expect(bad.slice(0, 5)).toEqual([])
    expect(studied).toBeGreaterThan(count / 2)
    expect(points).toBeGreaterThan(1000)
  })

export const nothingLost = () => it('an L-shaped plot loses no space it should keep: engine shape matches the law point by point', () => {
  // Both ways: allowed points are inside the shape, and points that clearly pass are not lost.
  let lost = 0, seen = 0
  for (let k = 0; k < 400; k++) {
    const s = randomSite(500000 + k)
    s.roads.forEach((r) => { r.strip = null; r.width = Math.max(r.width, 25) })
    if (!isSimple(s.plot)) continue
    const st = study(s, brief())
    if (st.problem) continue
    const c = st.classes.find((x) => x.id === 'low')!
    if (c.blocked) continue
    const f = c.slices[0], [x0, y0, x1, y1] = bounds([s.plot]), r = seeded(k)
    for (let q = 0; q < 40; q++) {
      const p: Pt = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)]
      if (!inside(p, [s.plot]) || slack(s, p, f.top, 'low', 'strict') < 0.05) continue
      seen++
      if (!inside(p, f.shape)) lost++
    }
  }
  expect(seen).toBeGreaterThan(1000)
  expect(lost).toBe(0)
})
