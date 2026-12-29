import { describe, expect, it } from 'vitest'
import { EXAMPLES } from '../src/app/examples'
import { pack, unpack } from '../src/app/share'
import { useStore } from '../src/app/store'
import { study } from '../src/rules/envelope'
import { brief } from './helpers'

describe('share link', () => {
  for (const e of EXAMPLES) it(`${e.id}: opens the same study`, () => {
    const st = useStore.getState()
    st.place(e.corners, { sides: e.sides, roads: e.roads, sidesByHand: true, use: 'hotel', reading: 'looser', storey: 3.35, design: 'slab', hour: 15.5 })
    const a = useStore.getState(), g = unpack('#' + pack(a))!
    st.place(g.corners, g.more)
    const b = useStore.getState()
    for (const k of ['sides', 'use', 'reading', 'storey', 'design', 'hour', 'homeSize'] as const) expect(b[k]).toEqual(a[k])
    const total = (s: typeof a) => study({ plot: s.plot, sides: s.sides, roads: s.roads, station: null }, brief({ use: s.use, reading: s.reading, storey: s.storey })).best!.maxFloorArea
    expect(Math.abs(total(b) - total(a)) / total(a)).toBeLessThan(0.0005)
  })
  it('keeps Thai names', () => {
    useStore.getState().place(EXAMPLES[0].corners, { sides: EXAMPLES[0].sides, roads: EXAMPLES[0].roads.map((r) => ({ ...r, name: 'ถนนจันทน์' })) })
    expect(unpack(pack(useStore.getState()))!.more.roads[0].name).toBe('ถนนจันทน์')
  })
  it('keeps a zone the user chose, and ignores one that does not exist', () => {
    const st = useStore.getState(), e = EXAMPLES[0]
    st.place(e.corners, { sides: e.sides, roads: e.roads, zone: 'ย.10' })
    expect(unpack(pack(useStore.getState()))!.more.zone).toBe('ย.10')
    st.place(e.corners, { sides: e.sides, roads: e.roads })
    expect(unpack(pack(useStore.getState()))!.more.zone).toBeNull()
    expect(unpack(pack({ ...useStore.getState(), zone: 'constructor' as never }))!.more.zone).toBeNull()
  })
  it('refuses nonsense and tames bad values', () => {
    for (const h of ['', '#', '#abc', '#e30', '#%%%', '#' + btoa('{"v":1}'), '#' + btoa('{"v":1,"p":[[0,0],[1,1],[2,2]],"s":[],"r":[]}')]) expect(unpack(h)).toBeNull()
    const g = unpack(btoa(JSON.stringify({ v: 1, p: [[100.5, 13.7], [100.501, 13.7], [100.5, 13.701]], s: ['rZ', 'c-5'], r: [['A', '<img>', 1e99, 1, 0, 'evil', 'x', 5]], u: 'castle', l: 9, h: 99, a: -1, m: 'x', d: 'blob', t: null })))!
    expect(g.more.sides).toEqual([{ kind: 'neighbour' }, { kind: 'canal', width: 1 }, { kind: 'neighbour' }])
    expect(g.more).toMatchObject({ use: 'condo', reading: 'strict', storey: 6, homeSize: 22, design: 'tower' })
    expect(g.more.roads[0]).toMatchObject({ width: 200, strip: null })
  })
})
