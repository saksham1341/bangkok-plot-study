/** Random odd plots: every design the maker returns must pass every line of the separate checker. */
import { expect, it } from 'vitest'
import { checkDesign, areaOf } from '../src/rules/check'
import { makeDesign, SHAPES } from '../src/rules/design'
import { study } from '../src/rules/envelope'
import { isSimple } from '../src/rules/geom'
import type { Reading, Use } from '../src/rules/types'
import { brief, randomZone, seeded } from './helpers'
import { randomSite } from './random'

const uses: Use[] = ['condo', 'office', 'hotel']
export const designBatch = (batch: number, count: number, scale = 1) =>
  it(`batch ${batch}, ${count} plots: no design breaks a rule and floor areas add up`, () => {
    const bad: string[] = [], times: number[] = []
    let made = 0, tried = 0
    for (let k = 0; k < count; k++) {
      const seed = 7_000_000 + batch * 100_000 + k, s = randomSite(seed), r = seeded(seed + 3)
      if (scale !== 1) s.plot = s.plot.map(([x, y]) => [x * scale, y * scale])
      if (!isSimple(s.plot)) continue
      const reading: Reading = r() < 0.5 ? 'strict' : 'looser'
      const zone = randomZone(seed)
      const b = brief({ zone, use: uses[k % 3], reading, homeSize: 25 + r() * 60 })
      const st = study(s, b)
      if (st.problem || !st.best) continue
      for (const shape of SHAPES) {
        tried++
        const t = performance.now(), d = makeDesign(s, b, st, shape)
        times.push(performance.now() - t);
        if (!d) continue
        made++
        for (const c of checkDesign(s, b, d)) if (!c.pass) bad.push(`${seed} ${b.use} ${zone} ${shape} ${d.cls} ${c.id}: ${c.have}; ${c.need}`)
        if (Math.abs(d.floors.reduce((t, f) => t + areaOf(f.shape), 0) - d.floorArea) > 0.01 * d.floors.length) bad.push(`${seed} ${shape} areas do not add up`)
        if (d.floorArea > st.classes.find((c) => c.id === d.cls)!.maxFloorArea + 0.5) bad.push(`${seed} ${shape} ${d.cls} more than the limit: ${d.floorArea}`)
      }
    }
    times.sort((a, b) => a - b)
    console.log(`batch ${batch}: ${made} designs of ${tried}; search ms median ${times[times.length >> 1].toFixed(0)}, 95% ${times[Math.floor(times.length * 0.95)].toFixed(0)}, max ${times.at(-1)!.toFixed(0)}; ${bad.length} failures`)
    const kinds = new Map<string, number>(); bad.forEach((x) => { const q = x.split(' ').slice(3, 6).join(' '); kinds.set(q, (kinds.get(q) ?? 0) + 1) })
    if (bad.length) console.log([...kinds].sort((a, b) => b[1] - a[1]).slice(0, 14), bad.slice(0, 12))
    expect(bad.length).toBe(0)
    expect(made).toBeGreaterThan(tried * 0.3)
  })
