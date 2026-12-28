/** Hand-worked answers from research/02-building-law.md section 8, research/01-zoning.md and PLAN.md. */
import { describe, expect, it } from 'vitest'
import { cutsAt, study } from '../src/rules/envelope'
import { pointInShape, shapeArea, subtract, type Pt } from '../src/rules/geom'
import { canalSetback, riverSetback, roadSetback } from '../src/rules/law'
import { frontage, heightRoads, roadLines } from '../src/rules/site'
import type { Brief, ClassId, Site } from '../src/rules/types'
import { brief, plotOn, rect, road } from './helpers'

const cls = (s: Site, id: ClassId, b: Partial<Brief> = {}) => study(s, brief(b)).classes.find((c) => c.id === id)!
const at = (s: Site, id: ClassId, z: number, b: Partial<Brief> = {}) => subtract([s.plot], cutsAt(s, roadLines(s), id, z, brief(b)))
const plot = rect(40, 50)

describe('road setback', () => {
  it.each([[6, 3], [8, 2], [10, 1], [12, 1.2], [18, 1.8], [20, 2], [30, 2]])('a %d m road needs %d m', (w, s) => expect(roadSetback(w)).toBeCloseTo(s, 9))
})

describe('case A: 40 x 50 m plot, building under 23 m', () => {
  it.each([[6, 1496], [8, 1530], [10, 1564], [12, 1557.2], [18, 1536.8], [30, 1530]])('road %d m leaves %d m²', (w, area) =>
    expect(shapeArea(at(plotOn(plot, [road(w)]), 'low', 5))).toBeCloseTo(area, -0.5))
  it('ground covered is held to 1,400 m² by the 30% open space rule', () => expect(cls(plotOn(plot, [road(12)]), 'low').maxFootprint).toBeCloseTo(1400, 1))
  it.each([[6, 34195.5], [8, 35113.5], [10, 35963.5], [12, 35815.6]])('volume to 23 m on a %d m road is about %d m³', (w, v) => {
    const s = plotOn(plot, [road(w)])
    let t = 0
    for (let z = 0; z < 23; z += 0.25) t += shapeArea(at(s, 'low', z + 0.125)) * 0.25
    expect(Math.abs(t - v) / v).toBeLessThan(0.001)
  })
})

describe('case B: same plot, high-rise, 12 m road', () => {
  const s = plotOn(plot, [road(12)])
  it('6 m all round leaves 1,064 m²', () => expect(Math.abs(shapeArea(at(s, 'tall', 30)) - 1064)).toBeLessThan(0.5))
  it.each<[number, number, boolean]>([[6.01, 35.9, true], [6.01, 36.2, false], [20, 63.9, true], [20, 64.1, false], [5.9, 10, false]])('a point %d m from the road at %d m high: allowed = %s', (y, z, ok) =>
    expect(pointInShape([20, y], at(s, 'tall', z))).toBe(ok))
  it.each([[10, 74480], [12, 78736], [18, 91504], [30, 117040]])('volume on a %d m road is about %d m³', (w, v) => {
    const q = plotOn(plot, [road(w)])
    let t = 0
    for (let z = 0; z < 200; z += 0.5) t += shapeArea(at(q, 'tall', z + 0.25)) * 0.5
    expect(Math.abs(t - v) / v).toBeLessThan(0.002)
  })
  // We keep 2 mm extra on every side: 2 mm x 132 m of edge x 21 floors is about 5.5 m², so allow 6.
  it('floors of 3.2 m: 19,992 m² by floor 21, 20,574 m² by floor 22', () => {
    let t = 0
    const sums: number[] = []
    for (let f = 1; f <= 22; f++) sums.push((t += shapeArea(at(s, 'tall', f * 3.2))))
    expect(Math.abs(sums[20] - 19992)).toBeLessThan(6)
    expect(Math.abs(sums[21] - 20574.4)).toBeLessThan(6)
  })
})

describe('floor area ceilings for a condo on 2,000 m² (PLAN.md)', () => {
  it.each([[12, 5000], [16, 10000], [30, 14000]])('listed road of %d m allows up to %d m²', (w, max) => {
    const c = cls(plotOn(plot, [road(w, { listed: true })]), 'tall')
    expect(Math.min(...c.caps.filter((x) => x.id !== 'space').map((x) => x.value))).toBe(max)
  })
  it('a wide road that is not on the list does not count', () => expect(study(plotOn(plot, [road(40)]), brief()).best!.maxFloorArea).toBe(5000))
  it('a station within 500 m lifts the size limit', () => {
    const s = { ...plotOn(plot, [road(12)]), station: { name: 'X', near: 300, far: 360 } }
    expect(cls(s, 'tall').maxFloorArea).toBe(14000)
  })
  it('a plot only partly within 500 m counts in the looser reading only', () => {
    const s = { ...plotOn(plot, [road(12)]), station: { name: 'X', near: 470, far: 530 } }
    expect(cls(s, 'tall').maxFloorArea).toBe(5000)
    expect(cls(s, 'tall', { reading: 'looser' }).maxFloorArea).toBe(14000)
  })
  it('a 30 m road needs 30 m of frontage, a 16 m road 16 m', () => {
    expect(study(plotOn(rect(29, 69), [road(30, { listed: true })]), brief()).best!.maxFloorArea).toBeLessThanOrEqual(10000)
    expect(study(plotOn(rect(15, 134), [road(30, { listed: true })]), brief()).best!.maxFloorArea).toBeLessThanOrEqual(5000)
  })
  it('5,000 m² plot: 5,000 / 10,000 / 35,000 m²', () => {
    const s = (w: number) => Math.min(...cls(plotOn(rect(50, 100), [road(w, { listed: true })]), 'tall').caps.filter((x) => x.id !== 'space').map((x) => x.value))
    expect([s(12), s(16), s(30)]).toEqual([5000, 10000, 35000])
  })
})

describe('building class', () => {
  it('no high-rise on a road under 10 m', () => expect(cls(plotOn(plot, [road(9.9)]), 'tall').blocked).toMatch(/10 m wide/))
  it('no high-rise with under 12 m on the road', () => expect(cls(plotOn(rect(11.9, 100), [road(20)]), 'tall').blocked).toMatch(/12 m of plot/))
  it('the lower class stops below 23 m and below 10,000 m²', () => {
    const c = cls(plotOn(rect(100, 100), [road(30, { listed: true })]), 'low')
    expect(c.tallest).toBeLessThan(23)
    expect(c.maxFloorArea).toBe(9999)
  })
  it('over 30,000 m² needs an 18 m road', () => {
    const near = { station: { name: 'X', near: 10, far: 200 } }
    expect(cls({ ...plotOn(rect(100, 100), [road(17)]), ...near }, 'tall').maxFloorArea).toBe(30000)
    expect(cls({ ...plotOn(rect(100, 100), [road(18)]), ...near }, 'tall').maxFloorArea).toBeGreaterThan(30000)
  })
  it('a flag plot with an 8 m neck has no way in for fire engines, a 14 m neck does', () => {
    const flag = (w: number): Pt[] => [[0, 0], [w, 0], [w, 30], [60, 30], [60, 80], [0, 80]]
    // Road also runs along the neck side only, so frontage equals the neck width.
    expect(cls(plotOn(flag(8), [road(20)]), 'tall').blocked).toBeTruthy()
    expect(cls(plotOn(flag(14), [road(20)]), 'tall').blocked).toBeNull()
  })
})

describe('special strips and water', () => {
  it('nothing large within 15 m of Naradhiwas', () => {
    const s = plotOn(rect(60, 90), [road(40, { listed: true, strip: 'naradhiwas' })])
    expect(pointInShape([30, 14.9], at(s, 'low', 5))).toBe(false)
    expect(pointInShape([30, 15.1], at(s, 'low', 5))).toBe(true)
  })
  it('the strip also covers the part of the plot behind a neighbour', () => {
    const l: Pt[] = [[0, 0], [20, 0], [20, 8], [60, 8], [60, 60], [0, 60]]
    const s = plotOn(l, [road(40, { strip: 'naradhiwas' })])
    expect(pointInShape([50, 13], at(s, 'low', 5))).toBe(false)
  })
  it('a condo up to 1,000 m² and 12 m may use the Naradhiwas strip, an office may not', () => {
    const s = plotOn(rect(20, 18), [road(40, { listed: true, strip: 'naradhiwas' })])
    const condo = study(s, brief()).best!
    expect(condo.id).toBe('strip')
    expect(condo.maxFloorArea).toBeLessThanOrEqual(1000)
    expect(condo.tallest).toBeLessThanOrEqual(12)
    expect(study(s, brief({ use: 'office' })).classes.some((c) => c.id === 'strip')).toBe(false)
  })
  it.each([[8, 6], [8.1, 15], [16, 15], [16.1, 45], [100, 45]])('river: a part %d m tall stays %d m from the bank', (z, d) => expect(riverSetback(z)).toBe(d))
  it('canals: 3 m under 10 m wide, 6 m from there', () => expect([canalSetback(9.9), canalSetback(10)]).toEqual([3, 6]))
})

describe('two roads', () => {
  const s = (w1: number, w2: number, p = plot) => plotOn(p, [road(w1), road(w2, { id: 'B' })], { 1: { kind: 'road', road: 'B' } })
  it('corner: height is measured to the wider road', () => expect([...heightRoads(s(30, 8)).ids]).toEqual(['A']))
  it('corner with over 60 m on the narrower road: both roads count', () => expect(heightRoads(s(30, 8, rect(40, 61))).ids.size).toBe(2))
  it('equal roads: both count', () => expect(heightRoads(s(12, 12)).ids.size).toBe(2))
  it('each road keeps its own setback', () => {
    const a = at(s(30, 8), 'low', 5)
    expect(pointInShape([20, 1.9], a)).toBe(false)
    expect(pointInShape([20, 2.1], a)).toBe(true)
    expect(pointInShape([38.1, 25], a)).toBe(false)
    expect(pointInShape([37.9, 25], a)).toBe(true)
  })
  it('frontage adds up neighbouring sides on one road, also across corner 0', () => {
    const p: Pt[] = [[20, 0], [40, 0], [40, 50], [0, 50], [0, 0]]
    expect(frontage(plotOn(p, [road(20)], { 4: { kind: 'road', road: 'A' } }), 'A')).toBeCloseTo(40, 6)
  })
})

describe('unclear law: strict against looser', () => {
  it('lower floors may stand 2 m from a neighbour in the looser reading', () => {
    const s = plotOn(plot, [road(12)])
    expect(pointInShape([2.5, 25], at(s, 'low', 6))).toBe(false)
    expect(pointInShape([2.5, 25], at(s, 'low', 6, { reading: 'looser' }))).toBe(true)
    expect(pointInShape([2.5, 25], at(s, 'low', 12, { reading: 'looser' }))).toBe(false)
  })
  it('hotel open space: 30% strict, 10% looser', () => {
    const s = { ...plotOn(plot, [road(12)]), station: { name: 'X', near: 10, far: 90 } }
    expect(cls(s, 'low', { use: 'hotel' }).openSpace).toBeCloseTo(600, 0)
    expect(cls(s, 'low', { use: 'hotel', reading: 'looser' }).openSpace).toBeLessThan(500)
  })
})
