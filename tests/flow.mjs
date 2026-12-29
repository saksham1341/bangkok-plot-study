/** Goes through the four steps as a first-time visitor, by mouse on a laptop and by finger on a phone. ONLY=laptop or phone runs one. */
import { clashes, example, HOME, launch, OUT, page, PHONE, read, settled, sideways, step } from './page.mjs'
const b = await launch()
const run = async (name, opt) => {
  const bad = [], p = await page(b, opt, bad), shot = (n) => p.screenshot({ path: `${OUT}/${name}-${n}.png` })
  const say = async (what) => { await settled(p); await p.waitForTimeout(200); const r = await read(p), c = await clashes(p); if (c.length) bad.push(`${what}: ${c}`); if (r.bad) bad.push(`${what}: bad text`); console.log(`${name} | ${what} | ${r.title} | ${r.problem ?? r.most ?? ''}`) }
  try {
    await p.goto(HOME); await p.waitForSelector('.examples'); await p.waitForTimeout(1800); await say('open'); await shot('0-open')
    // Find the area: the first click zooms in, the next ones are corners.
    const at = (x, y) => [opt.viewport.width * x, opt.viewport.height * y], tap = (q) => (opt.hasTouch ? p.touchscreen.tap(...at(...q)) : p.mouse.click(...at(...q)))
    await p.click('text=Draw a plot'); await tap([0.5, 0.45]); await p.waitForTimeout(1400); console.log(name, '| hint |', await p.locator('.ask p').innerText())
    for (const q of [[0.42, 0.35], [0.58, 0.35], [0.58, 0.6], [0.42, 0.6], [0.42, 0.35]]) { await tap(q); await p.waitForTimeout(380) }
    await p.waitForTimeout(1500); if ((await p.getAttribute('.app', 'data-view')) !== '3d') bad.push('a finished plot should show in 3D'); await say('drawn'); await shot('1-plot')
    for (const n of [2, 3, 4]) { await p.click('.next'); await p.waitForTimeout(500); await say(`step ${n}`); await shot(n) }
    await p.click('.pin .pin-head >> nth=0'); await p.waitForTimeout(300); await say('rule open'); console.log(name, '| effect |', await p.locator('.effect').innerText().catch(() => 'none')); await shot('5-rule')
    await example(p); await p.waitForTimeout(1500); await say('example'); await step(p, 3); await say('example designs'); await shot('6-designs')
    await p.click('.tools >> text=2D'); await p.waitForTimeout(900); await say('on the map'); await shot('7-map'); await p.click('.tools >> text=3D')
    await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.cards strong'); await say('after reload')
    await p.click('.again'); await p.waitForTimeout(900); await say('start over'); if (new URL(p.url()).hash) bad.push('address kept the plot')
  } catch (e) { bad.push('STOPPED ' + e.message.split('\n').slice(0, 2).join(' ')); await shot('stopped') }
  if ((await sideways(p)) > 0) bad.push('scrolls sideways'); console.log(name, '| errors', bad.length ? bad : 'none')
}
const only = process.env.ONLY
if (only !== 'phone') await run('laptop', { viewport: { width: 1366, height: 768 } })
if (only !== 'laptop') await run('phone', PHONE)
await b.close()
