/** Opens every example in a real browser and photographs each design, with the names, sizes and checks shown on screen. */
import { chromium } from 'playwright-core'
const OUT = 'data/raw/shots', b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const one = async (i) => {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 860 } })).newPage(), bad = []
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 200)))
  await p.goto(process.env.URL0 ?? 'http://localhost:5199/'); await p.click(`.examples button >> nth=${i}`); await p.waitForTimeout(2500)
  await p.click('.steps button >> nth=2'); await p.waitForFunction(() => document.querySelector('.cards button strong') && !document.querySelector('[data-stale]')); await p.waitForTimeout(3500)
  console.log(i, await p.evaluate(() => document.querySelector('.big').textContent + ' || ' + [...document.querySelectorAll('.cards button')].map((x) => x.innerText.replace(/\n/g, ' ')).join(' | ')))
  for (let d = 0; d < 3; d++) {
    await p.click(`.cards button >> nth=${d}`); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/ex${i}-${d}.png` })
    const note = await p.locator('.designs > .note').innerText({ timeout: 300 }).catch(() => ''); await p.click('.steps button >> nth=3'); console.log(' ', d, await p.locator('.verdict').innerText(), '|', note)
    await p.click('.steps button >> nth=2')
  }
  console.log(' ', i, 'errors', bad.length ? bad : 'none'); await p.context().close()
}
for (const i of [0, 1, 2]) await one(i)
await b.close()
