/** The checker must notice broken buildings. Take a good design, break one thing, and see the right line fail. */
import { describe, expect, it } from 'vitest'
import { areaWhere, checkDesign } from '../src/rules/check'
import { EXAMPLES } from '../src/app/examples'
import { toLocal } from '../src/data/project'
import { makeDesign, SHAPES } from '../src/rules/design'
import { cleanSite } from '../src/rules/site'
import { study } from '../src/rules/envelope'
import type { Pt, Shape } from '../src/rules/geom'
import type { Design, Site } from '../src/rules/types'
import { brief, plotOn, rect, road } from './helpers'

const site: Site = plotOn(rect(60, 70), [road(30, { listed: true, strip: 'naradhiwas' })])
const b = brief()
const good = makeDesign(site, b, study(site, b), 'tower')!
const fails = (d: Design, s = site, bb = b) => checkDesign(s, bb, d).filter((c) => !c.pass).map((c) => c.id)
const move = (s: Shape, dx: number, dy: number): Shape => s.map((r) => r.map(([x, y]): Pt => [x + dx, y + dy]))
const moved = (dx: number, dy: number): Design => ({ ...good, floors: good.floors.map((f) => ({ ...f, shape: move(f.shape, dx, dy) })) })

describe('checker', () => {
  it('passes the untouched design, a tower of 23 m or more', () => { expect(good.height).toBeGreaterThan(23); expect(fails(good)).toEqual([]) })
  it('too close to a neighbour', () => expect(fails(moved(12, 0))).toContain('neighbour'))
  it('into the 15 m strip', () => expect(fails(moved(0, 14 - Math.min(...good.floors.flatMap((f) => f.shape.flat().map((p) => p[1])))))).toContain('strip'))
  it('outside the plot', () => expect(fails(moved(0, 60))).toContain('inside'))
  it('too many floors: floor area and height', () => {
    const top = good.floors.at(-1)!, extra = Array.from({ length: 40 }, (_, k) => ({ ...top, bottom: top.top + k * 3.2, top: top.top + (k + 1) * 3.2 }))
    const f = fails({ ...good, floors: [...good.floors, ...extra] })
    expect(f).toContain('far'); expect(f).toContain('height')
  })
  it('a floor hanging in the air', () => { const f = good.floors.map((x, i) => (i === good.floors.length - 1 ? { ...x, shape: move(x.shape, 6, 0) } : x)); expect(fails({ ...good, floors: f })).toContain('stands') })
  it('planting missing, or drawn under the building', () => {
    expect(fails({ ...good, planting: [] })).toContain('planted')
    expect(fails({ ...good, planting: good.footprint })).toContain('planted')
  })
  it('planting on the fire road', () => expect(fails({ ...good, planting: [...good.planting, ...good.fireRoad] })).toContain('fire-road'))
  it('no way in, or a narrow one', () => {
    expect(fails({ ...good, drive: null })).toContain('fire-access')
    const [p, q, r, s] = good.drive!, half = (u: Pt, v: Pt): Pt => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]
    expect(fails({ ...good, drive: [p, half(p, q), half(s, r), s] })).toContain('fire-access')
  })
  it('roof square missing or too small', () => {
    expect(fails({ ...good, roofSquare: null })).toContain('roof')
    const c = good.roofSquare!; expect(fails({ ...good, roofSquare: c.map((p): Pt => [c[0][0] + (p[0] - c[0][0]) * 0.9, c[0][1] + (p[1] - c[0][1]) * 0.9]) })).toContain('roof')
  })
  it('parking turned into homes', () => expect(fails({ ...good, floors: good.floors.map((f) => ({ ...f, use: 'main' as const })) })).toContain('parking'))
  it('a road that stops being listed', () => expect(fails(good, { ...site, roads: [road(30, { strip: 'naradhiwas' })] })).toContain('use-size'))
  it('a road that shrinks', () => { const f = fails(good, { ...site, roads: [road(8, { listed: true })] }); expect(f).toContain('tall-road'); expect(f).toContain('height') })
  it('an ordinary building judged as tall', () => expect(fails({ ...good, cls: 'low' })).toContain('class'))
  it('area of overlaps, by hand', () => {
    const a: Shape = [rect(10, 10)], h: Shape = [rect(10, 10), [[2, 2], [2, 4], [4, 4], [4, 2]]], c = move(a, 5, 5)
    expect(areaWhere([a, c], (i) => i[0] && i[1])).toBeCloseTo(25, 6)
    expect(areaWhere([a, c], (i) => i[0] || i[1])).toBeCloseTo(175, 6)
    expect(areaWhere([h, c], (i) => i[0] && !i[1])).toBeCloseTo(71, 6)
    const t: Shape = [[[0, 0], [10, 0], [0, 10]]]
    expect(areaWhere([a, t], (i) => i[0] && !i[1])).toBeCloseTo(50, 6)
  })
})

describe('checker, two blocks on one plot', () => {
  // The Naradhiwas example: one piece of buildable ground on the main road, one behind it.
  const e = EXAMPLES[0], o = { lon: e.corners[0][0], lat: e.corners[0][1] }
  const long: Site = cleanSite({ plot: e.corners.map((c) => toLocal(o, c[0], c[1])), sides: e.sides, roads: e.roads, station: null }), st = study(long, b), two = makeDesign(long, b, st, 'tower')!
  it('Naradhiwas: every shape reaches the tall class and passes, for every use and reading', () => {
    for (const use of ['condo', 'office', 'hotel'] as const) for (const reading of ['strict', 'looser'] as const) for (const shape of SHAPES) {
      const c = brief({ use, reading }), d = makeDesign(long, c, study(long, c), shape)!
      expect([use, reading, shape, d.cls, ...fails(d, long, c)]).toEqual([use, reading, shape, 'tall'])
      expect(d.floorArea).toBeGreaterThan(10000)
    }
  })
  const count = two.footprint.length
  it('makes a design with separate blocks that passes', () => { expect(count).toBeGreaterThan(1); expect(two.links.length).toBe(count - 1); expect(fails(two, long)).toEqual([]) })
  it('no link to the rear block', () => expect(fails({ ...two, links: [] }, long)).toContain('fire-link'))
  it('a link that is planted over, too narrow, or stops short', () => {
    const [p, q, r, s] = two.links[0], mix = (u: Pt, v: Pt, t: number): Pt => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]
    expect(fails({ ...two, planting: [...two.planting, two.links[0]] }, long)).toContain('fire-link')
    expect(fails({ ...two, links: [[p, q, mix(q, r, 0.8), mix(p, s, 0.8)]] }, long)).toContain('fire-link')
    expect(fails({ ...two, links: [[p, mix(p, q, 0.5), mix(s, r, 0.5), s]] }, long)).toContain('fire-link')
  })
})
