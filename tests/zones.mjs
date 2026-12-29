/** Opens one plot in every zone, in the finished build, and reads what the tool says. Same start as browser.mjs. PART=0 or 1 runs half. */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const HOME = process.env.URL0 ?? 'http://localhost:5198/', OUT = 'data/raw/shots', PART = Number(process.env.PART ?? 0)
const Z = JSON.parse(readFileSync('public/zones.json', 'utf8')).areas
const inside = ([x, y], p) => p.reduce((c, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }, false)
// The spot farthest from any border, on a coarse grid over the zone's largest area.
const spot = (z) => {
  const p = Z.filter((a) => a.z === z).sort((a, b) => b.p[0].length - a.p[0].length)[0].p, x = p[0].map((c) => c[0]), y = p[0].map((c) => c[1]), lo = [Math.min(...x), Math.min(...y)], hi = [Math.max(...x), Math.max(...y)]
  let best = [-1, null]
  for (let i = 1; i < 25; i++) for (let j = 1; j < 25; j++) { const q = [lo[0] + ((hi[0] - lo[0]) * i) / 25, lo[1] + ((hi[1] - lo[1]) * j) / 25]; if (!inside(q, p)) continue; const d = Math.min(...p.flat().map((c) => Math.hypot(c[0] - q[0], c[1] - q[1]))); if (d > best[0]) best = [d, q] }
  return best[1]
}
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(), errors = []
p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200))); p.on('pageerror', (e) => errors.push('page error: ' + e.message))
const names = [...new Set(Z.map((a) => a.z))].filter((_, i) => i % 2 === PART)
for (const z of names) {
  const o = spot(z), at = ([x, y]) => [o[0] + (x - 25) / 108150, o[1] + (y - 30) / 110600]
  for (const use of ['condo', 'office']) {
    const d = { v: 1, p: [[0, 0], [50, 0], [50, 60], [0, 60]].map(at), s: ['rA', 'n', 'n', 'n'], r: [['A', 'Test road', 16, 1, 0, '', 'you', '']], u: use, l: 0, h: null, a: 35, m: 50, d: null, t: [355, 10] }
    await p.goto('about:blank'); await p.goto(HOME + '#' + Buffer.from(JSON.stringify(d)).toString('base64url')); await p.waitForSelector('.lead'); await p.waitForFunction(() => !document.querySelector('[data-stale]'), null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(150)
    const r = await p.evaluate(() => { const t = (q) => document.querySelector(q)?.textContent?.trim() ?? ''; return { big: t('.big'), why: t('.lead .why'), msg: t('.lead .problem p'), zone: t('.zone'), cards: [...document.querySelectorAll('.cards button em')].map((x) => x.textContent), stale: !!document.querySelector('[data-stale]'), bad: /NaN|undefined|Infinity|null/.test(document.body.innerText), of: document.querySelector('.facts + .caps')?.previousElementSibling?.textContent.match(/of [\d.]+ allowed in zone \S+/)?.[0] } })
    if (r.cards.includes('Fails') || r.bad || r.stale) errors.push(`${z} ${use} ${JSON.stringify(r)}`)
    console.log(`${z} ${use}: ${r.big || '-'} | ${r.why || r.msg} | ${r.cards.join(',')} | ${r.zone}`)
  }
}
await p.screenshot({ path: `${OUT}/zone-${PART}.png` }); console.log('errors', [...new Set(errors)]); await b.close()
