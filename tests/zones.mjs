/** Opens one plot in every zone, in the finished build, and reads what the tool says. PART=0 or 1 runs half. */
import { readFileSync } from 'node:fs'
import { box, HOME, launch, link, OUT, page, read, settled } from './page.mjs'
const PART = Number(process.env.PART ?? 0)
const Z = JSON.parse(readFileSync('public/zones.json', 'utf8')).areas
const inside = ([x, y], p) => p.reduce((c, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }, false)
// The spot farthest from any border, on a coarse grid over the zone's largest area.
const spot = (z) => {
  const p = Z.filter((a) => a.z === z).sort((a, b) => b.p[0].length - a.p[0].length)[0].p, x = p[0].map((c) => c[0]), y = p[0].map((c) => c[1]), lo = [Math.min(...x), Math.min(...y)], hi = [Math.max(...x), Math.max(...y)]
  let best = [-1, null]
  for (let i = 1; i < 25; i++) for (let j = 1; j < 25; j++) { const q = [lo[0] + ((hi[0] - lo[0]) * i) / 25, lo[1] + ((hi[1] - lo[1]) * j) / 25]; if (!inside(q, p)) continue; const d = Math.min(...p.flat().map((c) => Math.hypot(c[0] - q[0], c[1] - q[1]))); if (d > best[0]) best = [d, q] }
  return best[1]
}
const b = await launch(), errors = [], p = await page(b, { viewport: { width: 1366, height: 768 } }, errors)
const names = [...new Set(Z.map((a) => a.z))].filter((_, i) => i % 2 === PART)
for (const z of names) for (const use of ['condo', 'office']) {
  await p.goto('about:blank'); await p.goto(link(box(50, 60), { at: spot(z), w: 16, use })); await p.waitForSelector('.cards strong, .ask .problem'); await settled(p); await p.waitForTimeout(120)
  const r = await read(p)
  if (r.fails.length || r.bad || r.stale) errors.push(`${z} ${use} ${JSON.stringify(r)}`)
  console.log(`${z} ${use}: ${r.most ?? '-'} | ${r.problem ?? r.cards} | ${r.zone ?? ''}`)
}
await p.screenshot({ path: `${OUT}/zone-${PART}.png` }); console.log('errors', [...new Set(errors)]); await b.close()
