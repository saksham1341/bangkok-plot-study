/** Changes the zone by hand and checks that the answer, the law shown and the shared link follow. Same start as browser.mjs. */
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(), bad = []
p.setDefaultTimeout(9000); p.on('pageerror', (e) => bad.push(e.message))
const live = () => p.locator('.live').innerText().then((t) => t.replace(/\n/g, ' ')), step = (n) => p.click(`.steps button >> nth=${n - 1}`)
await p.goto(process.env.URL0 ?? 'http://localhost:5198/'); await p.click('.examples button >> nth=0'); await p.waitForTimeout(2000); console.log('from the map:', await live())
await p.click('.zone-box summary')
for (const z of ['ย.10', 'ย.2', 'ก.1', 'ส.', 'พ.5']) { await p.selectOption('.pick select', z); await p.waitForTimeout(500); console.log(z, '|', await live(), '|', await p.locator('.zone').innerText(), '|', (await p.locator('.allows').innerText().catch(() => 'no list')).replace(/\n/g, ' ')) }
await p.screenshot({ path: 'data/raw/shots/pick.png' }); await p.waitForTimeout(600); await p.reload(); await p.waitForSelector('.cards button strong'); console.log('after reload:', await p.locator('.big').innerText(), '|', await p.locator('.zone').innerText())
await step(4); await p.click('.checklist li > button >> nth=0'); console.log('law:', (await p.locator('.clause').innerText()).replace(/\n/g, ' '))
await step(1); await p.selectOption('.pick select', 'ก.1'); await step(3); await p.waitForTimeout(500); await p.screenshot({ path: 'data/raw/shots/banned.png' }); await p.click('.lead .problem button'); console.log('button leads to:', await p.locator('.title').innerText())
await step(1); await p.selectOption('.pick select', ''); await p.waitForTimeout(500); console.log('back to the map:', await live()); console.log('errors', bad); await b.close()
