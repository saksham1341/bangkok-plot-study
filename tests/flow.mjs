/** Goes through the four steps as a first-time visitor: finds the area, draws a plot, sets the road, picks a design, reads the rules. */
import { chromium } from 'playwright-core'
const OUT = 'data/raw/shots', HOME = process.env.URL0 ?? 'http://localhost:5199/'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const run = async (name, opt) => {
  const c = await b.newContext(opt), p = await c.newPage(), bad = []
  p.setDefaultTimeout(9000); p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 200)))
  const shot = (n) => p.screenshot({ path: `${OUT}/${name}-${n}.png` }), title = () => p.locator('.title').innerText()
  const say = async (what) => console.log(`${name} | ${what} | ${await title()} | ${(await p.locator('.live, .big').first().innerText().catch(() => '')).replace(/\n/g, ' ')} | controls ${await p.locator('button:visible, input:visible, select:visible, summary:visible').count()} | panel ${await p.evaluate(() => { const e = document.querySelector('.body'); return (e.scrollHeight / e.clientHeight).toFixed(1) })} screens`)
  try {
    await p.goto(HOME); await p.waitForSelector('.examples'); await p.waitForTimeout(2500); await say('open'); await shot('0-open')
    if (await p.locator('.steps button >> nth=1').isEnabled()) bad.push('step 2 open without a plot')
    // Find the area: the first click zooms in, the next ones are corners.
    const m = await p.locator('.map canvas').boundingBox(), at = (x, y) => [m.x + m.width * x, m.y + m.height * y]
    await p.click('text=Draw a plot'); await p.mouse.click(...at(0.5, 0.45)); await p.waitForTimeout(1700); console.log(name, '| hint', await p.locator('.body p').first().innerText())
    for (const q of [[0.42, 0.35], [0.58, 0.35], [0.58, 0.6], [0.42, 0.6], [0.42, 0.35]]) { await p.mouse.click(...at(...q)); await p.waitForTimeout(380) }
    await p.waitForTimeout(2500); await say('drawn'); await shot('1-plot')
    for (const n of [2, 3, 4]) { await p.click('footer .primary'); await p.waitForTimeout(1500); await say(`step ${n}`); await shot(n) }
    // A rule opens its law and its effect; an example still loads from step 1; start over empties the map.
    await p.click('.checklist li > button >> nth=0'); await p.waitForTimeout(400); console.log(name, '| effect', await p.locator('.effect').innerText().catch(() => 'none'))
    await p.click('.steps button >> nth=0'); await p.click('.examples button >> nth=0'); await p.waitForTimeout(2200); await say('example'); await shot('5-example')
    await p.click('.steps button >> nth=2'); await p.waitForTimeout(1500); await say('example designs'); await shot('6-designs')
    await p.click('.swap'); await p.waitForTimeout(900); await shot('7-swapped')
    await p.reload(); await p.waitForSelector('.cards button strong'); await say('after reload')
    await p.click('.again'); await p.waitForTimeout(1200); await say('start over'); console.log(name, '| address after start over', JSON.stringify(new URL(p.url()).hash))
  } catch (e) { console.log(name, 'STOPPED', e.message.split('\n')[0]); await shot('stopped') }
  console.log(name, '| sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), '| errors', bad.length ? bad : 'none')
}
const only = process.env.ONLY
if (!only || only === 'laptop') await run('laptop', { viewport: { width: 1366, height: 768 } })
if (!only || only === 'phone') await run('phone', { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await b.close()
