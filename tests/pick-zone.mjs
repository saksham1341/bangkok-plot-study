/** Changes the zone by hand and checks that the answer, the law shown and the shared link follow. */
import { clashes, example, HOME, launch, OUT, page, read, settled, step } from './page.mjs'
const b = await launch(), bad = [], p = await page(b, { viewport: { width: 1366, height: 768 } }, bad)
const now = async () => { await settled(p); const r = await read(p), c = await clashes(p); if (c.length) bad.push(String(c)); return r.problem ?? r.most }, zone = () => p.locator('.zone').innerText()
const show = async () => { await step(p, 1); await p.click('[data-pin=zone] .pin-head') }
await p.goto(HOME); await example(p); await p.waitForTimeout(1500); console.log('from the map:', await now())
await show(); await p.click('.zone-box summary')
for (const z of ['ย.10', 'ย.2', 'ก.1', 'ส.', 'พ.5']) { await p.selectOption('.pick select', z); await p.waitForTimeout(300); console.log(z, '|', await now(), '|', await zone(), '|', (await p.locator('.allows').innerText().catch(() => 'no list')).replace(/\n/g, ' ')) }
await p.screenshot({ path: `${OUT}/pick.png` }); await p.waitForTimeout(600); await p.reload(); await p.waitForSelector('.cards strong'); console.log('after reload:', await now(), '|', (await read(p)).zone)
await step(p, 4); await p.click('[data-pin=far] .pin-head'); console.log('law:', (await p.locator('.clause').innerText()).replace(/\n/g, ' '))
await show(); await p.selectOption('.pick select', 'ก.1'); await step(p, 3); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/banned.png` }); console.log('banned:', await now()); await p.click('.ask button'); console.log('button leads to:', (await read(p)).title)
await show(); await p.selectOption('.pick select', ''); console.log('back to the map:', await now()); console.log('errors', bad); await b.close()
