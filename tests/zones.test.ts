/** The law in every zone: against a second, blind reading of the plan, then worked by hand, then on random plots. */
import { describe, expect, it } from 'vitest'
import { readZones, zoneStatus, zoneText } from '../src/data/zones'
import { sizeLimit, study } from '../src/rules/envelope'
import type { Site, Use } from '../src/rules/types'
import { ZONE_IDS, ZONES, type ZoneId } from '../src/rules/zones'
import mapText from '../public/zones.json?raw'
import { brief, plotOn, rect, road } from './helpers'
import readings from './zone-readings.json'

type Read = { far: number | null; open: number | null; around: number; height: number | null } & Record<Use, string | [number | null, number, boolean][]>
const second = readings as unknown as Record<string, Read>
const USES: Use[] = ['condo', 'office', 'hotel']

describe('the law table equals the second reading', () => {
  it('covers the same 26 zones', () => expect(Object.keys(second).sort()).toEqual([...ZONE_IDS].sort()))
  it.each([...ZONE_IDS])('%s', (id) => {
    const z = ZONES[id], r = second[id]
    expect(z.far).toBe(r.far)
    expect(z.open * 100).toBeCloseTo(r.open ?? 0, 9)
    expect(z.around).toBe(r.around)
    expect(z.maxTop).toBe(r.height)
    for (const u of USES) {
      const theirs = typeof r[u] === 'string' ? (r[u] === 'free' ? [[Infinity, 0, false]] : []) : r[u].map(([a, b, c]) => [a ?? Infinity, b, c])
      // The university condition on condos in ก.5 can't be checked, so we leave that condo out and say so.
      if (id === 'ก.5' && u === 'condo') { expect(z.uses.condo).toEqual([]); expect(z.note).toMatch(/university/); continue }
      expect(z.uses[u].map((b) => [b.upTo, b.road, b.station]), `${id} ${u}`).toEqual(theirs)
    }
  })
})

const legal = (s: Site, zone: ZoneId, use: Use = 'condo') => {
  const c = study(s, brief({ zone, use })).classes.find((q) => q.id === 'tall')!
  return Math.min(...c.caps.filter((x) => x.id !== 'space').map((x) => x.value))
}
const on = (w: number, listed = true) => plotOn(rect(40, 50), [road(w, { listed })])
describe('worked by hand: 40 x 50 m plot, 2,000 m²', () => {
  it.each<[ZoneId, Use, number, number]>([
    ['ย.3', 'condo', 30, 5000], ['ย.3', 'condo', 16, 1000], ['ย.4', 'condo', 10, 6000], ['ย.5', 'condo', 12, 8000], ['ย.7', 'office', 16, 10000], ['ย.7', 'office', 12, 1000],
    ['ย.8', 'office', 12, 2000], ['ย.8', 'office', 30, 10000], ['ย.8', 'condo', 12, 12000], ['ย.9', 'condo', 12, 14000], ['ย.10', 'condo', 12, 16000], ['พ.1', 'condo', 30, 5000], ['พ.4', 'office', 12, 10000],
    ['พ.4', 'office', 16, 16000], ['พ.5', 'condo', 12, 20000], ['พ.5', 'hotel', 10, 4000], ['พ.5', 'hotel', 12, 20000], ['ศ.1', 'hotel', 30, 2500], ['ศ.2', 'office', 16, 8000], ['อ.1', 'office', 30, 500],
  ])('%s %s on a listed %d m road: at most %d m²', (zone, use, w, max) => expect(legal(on(w), zone, use)).toBe(max))
  it('ย.1 bans condos and hotels but allows a 100 m² office', () => {
    expect(study(on(30), brief({ zone: 'ย.1' }))).toMatchObject({ best: null, fix: 'site', problem: 'Zone ย.1 does not allow condos. Offices: up to 100 m².' })
    expect(study(on(30), brief({ zone: 'ย.1', use: 'office' })).best!.maxFloorArea).toBe(100)
  })
  it('ย.2 condos need a listed 16 m road, and a station does not help', () => {
    const near = { station: { name: 'X', near: 10, far: 90 } }
    expect(study({ ...on(12), ...near }, brief({ zone: 'ย.2' })).problem).toMatch(/16 m/)
    expect(study(on(16), brief({ zone: 'ย.2' })).best!.maxFloorArea).toBe(1000)
    expect(sizeLimit({ ...on(12), ...near }, brief({ zone: 'ย.3' }))).toBe(10000)
  })
  it('ย.2 keeps every building under 12 m and 2 m clear, also from the road', () => {
    const st = study(on(30), brief({ zone: 'ย.2' }))
    expect(st.classes.find((c) => c.id === 'tall')!.blocked).toMatch(/12 m/)
    for (const c of st.classes) if (!c.blocked) { expect(c.tallest).toBeLessThanOrEqual(12.001); for (const f of c.slices) for (const p of f.shape.flat()) expect(p[1]).toBeGreaterThanOrEqual(1.999) }
  })
  it('government land takes none of the three uses', () => { for (const use of USES) expect(study(on(30), brief({ zone: 'ส.', use })).problem).toMatch(/^Zone ส\. does not allow/) })
  it('with no zone, only the building regulations limit the size', () => {
    const st = study(on(30), brief({ zone: 'none' }))
    expect(legal(on(30), 'none')).toBe(20000)
    expect(st.classes.find((c) => c.id === 'low')!.caps.map((c) => c.id)).toEqual(expect.not.arrayContaining(['far', 'use-size']))
  })
})

describe('the traced map', () => {
  const packed = JSON.parse(mapText), zones = readZones(packed)
  const at = (lon: number, lat: number, size = 30) => zoneStatus(zones, { lon, lat }, rect(size, size).map(([x, y]) => [x - size / 2, y - size / 2]))
  it('holds every zone', () => expect(new Set(packed.areas.map((a: { z: string }) => a.z)).size).toBe(26))
  it('zones do not overlap', () => {
    // Sum over random small plots: the shares of all zones can never pass 100%.
    let bad = 0
    for (let k = 0; k < 400; k++) { const s = at(100.38 + (k % 20) * 0.025, 13.65 + Math.floor(k / 20) * 0.015, 200); if (s.share > 1.0001) bad++ }
    expect(bad).toBe(0)
  })
  // Places anyone can check on the city's own map: the three examples, then well-known spots.
  it.each<[string, number, number, ZoneId]>([['Naradhiwas example', 100.5362, 13.7083, 'พ.3'], ['Rama III example', 100.549, 13.6824, 'พ.3'], ['Khlong Toei example', 100.5586, 13.7222, 'พ.3']])('%s', (_, lon, lat, z) => expect(at(lon, lat).id).toBe(z))
  it('says so when a plot crosses two zones, sits near a border, or has none', () => {
    const text = (s: Partial<ReturnType<typeof at>>) => zoneText({ id: 'ย.5', share: 1, other: null, toEdge: Infinity, or: null, ...s })
    expect(text({}).tone).toBe('ok')
    expect(text({ share: 0.6, other: 'ย.4', toEdge: 0 }).text).toMatch(/60% of the plot; the rest is in zone ย\.4/)
    expect(text({ other: 'ย.4', toEdge: 20 }).text).toMatch(/starts about 20 m away/)
    expect(text({ or: 'ย.6' }).text).toMatch(/could also be ย\.6/)
    expect(text({ id: 'none' }).tone).toBe('stop')
  })
})
