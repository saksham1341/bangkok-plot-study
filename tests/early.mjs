/** Clicks an example the moment the page opens. The plot must be on the map quickly, not after the whole background has loaded. */
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
for (const [w, h] of [[1920, 1080], [1366, 768], [1920, 1080]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(), bad = []
  p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
  await p.goto(process.env.URL0 ?? 'http://localhost:5198/', { waitUntil: 'commit' }); await p.waitForSelector('.examples'); await p.click('.examples button >> nth=0')
  const t = Date.now(), m = await p.locator('.map canvas').boundingBox(); let seen = null
  while (Date.now() - t < 9000 && !seen) { for (const x of [0.28, 0.32, 0.36, 0.4]) { await p.mouse.move(m.x + m.width * x, m.y + m.height * 0.51); if (await p.evaluate(() => document.querySelector('.map canvas').style.cursor) === 'move') { seen = Date.now() - t; break } } await p.waitForTimeout(40) }
  console.log(`${w}x${h}: plot on the map after`, seen, 'ms | errors', bad.length ? bad : 'none')
}
await b.close()
