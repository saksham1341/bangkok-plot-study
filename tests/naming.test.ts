/** Names must match the shape on screen. */
import { expect, it } from 'vitest'
import { blocksOf, nameOf, STEPS_BACK, taper, whyLess } from '../src/app/naming'
import { EXAMPLES } from '../src/app/examples'
import { toLocal } from '../src/data/project'
import { makeDesign, SHAPES } from '../src/rules/design'
import { study } from '../src/rules/envelope'
import { cleanSite } from '../src/rules/site'
import { brief } from './helpers'

it('names, block counts and reasons for the three examples', () => {
  const rows: string[] = []
  for (const e of EXAMPLES) {
    const o = { lon: e.corners[0][0], lat: e.corners[0][1] }, site = cleanSite({ plot: e.corners.map((c) => toLocal(o, c[0], c[1])), sides: e.sides, roads: e.roads, station: null })
    for (const reading of ['strict', 'looser'] as const) {
      const b = brief({ reading }), st = study(site, b)
      const names = SHAPES.map((s) => {
        const d = makeDesign(site, b, st, s)!, n = nameOf(s, d), top = taper(d)
        if (n === 'Stepped') expect(top).toBeLessThanOrEqual(STEPS_BACK)
        // Parking may round up by a floor or so, but must not eat a third of the building.
        expect(d.parking.provided).toBeLessThan(1.35 * d.parking.needed)
        // A design well below the limit always says why; one that gets close says nothing.
        expect(whyLess(d, st) !== null).toBe(d.floorArea < 0.97 * st.best!.maxFloorArea)
        if (whyLess(d, st)) rows.push(`   ${n}: ${whyLess(d, st)}`)
        return `${n} ${blocksOf(d)}b ${Math.round(d.floorArea)} taper ${top.toFixed(2)}`
      })
      expect(new Set(names.map((n) => n.split(' ')[0])).size).toBe(3)
      rows.push(`${e.id} ${reading}: ${names.join(' | ')}`)
    }
  }
  console.log(rows.join('\n'))
  // Two straight blocks were once called "Stepped" here.
  expect(rows.find((r) => r.startsWith('naradhiwas strict'))).toContain('Fitted 2b')
  expect(rows.find((r) => r.startsWith('rama3 strict'))).toContain('Stepped 1b')
})
