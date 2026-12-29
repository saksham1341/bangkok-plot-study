/** Clicks an example the moment the page opens: the plot must show at once, not after the whole background has loaded. Then measures turning the view and dragging the whole plot on the map. */
import { example, HOME, launch, page, read, settled } from './page.mjs'
const b = await launch(), bad = []
for (const [w, h] of [[1920, 1080], [1366, 768]]) {
  const p = await page(b, { viewport: { width: w, height: h } }, bad)
  await p.goto(HOME, { waitUntil: 'commit' }); await p.waitForSelector('.examples'); await p.click('.examples button >> nth=0'); const t = Date.now()
  await p.waitForSelector('.knob', { state: 'attached' }); await p.waitForFunction(() => [...document.querySelectorAll('.knob')].some((k) => k.style.visibility === 'visible')); const seen = Date.now() - t
  await settled(p); console.log(`${w}x${h}: plot shown after ${seen} ms, designs after ${Date.now() - t} ms`)
  if (w > 1400) { await p.context().close(); continue }
  await p.waitForTimeout(2500)
  const frames = async (move) => { await p.evaluate(() => { window.__f = []; let l = performance.now(); const g = () => { const t = performance.now(); window.__f.push(t - l); l = t; window.__r = requestAnimationFrame(g) }; g() }); for (let i = 1; i <= 120; i++) { await move(i / 120); await p.waitForTimeout(8) } return p.evaluate(() => { cancelAnimationFrame(window.__r); const f = window.__f.slice(2).sort((a, b) => a - b); return `median ${f[f.length >> 1].toFixed(1)}, 95% ${f[Math.floor(f.length * 0.95)].toFixed(1)}, worst ${f.at(-1).toFixed(0)} ms` }) }
  await p.mouse.move(300, 560); await p.mouse.down(); console.log('turning the view:', await frames((t) => p.mouse.move(300 + 200 * Math.sin(t * 9), 560 + 40 * Math.sin(t * 5)))); await p.mouse.up()
  await p.click('.tools >> text=2D'); await p.waitForTimeout(1200); const before = (await read(p)).most; let at = null
  for (let x = 450; x < 900 && !at; x += 9) for (let y = 330; y < 560 && !at; y += 9) { await p.mouse.move(x, y); if (await p.evaluate(() => document.querySelector('.map canvas').style.cursor === 'move')) at = [x + 2, y + 2] }
  if (!at) bad.push('could not find the plot on the map'); else { await p.mouse.move(...at); await p.mouse.down(); console.log('moving the plot on the map:', await frames((t) => p.mouse.move(at[0] + 40 * Math.sin(t * 9), at[1] + 20 * Math.sin(t * 7)))); await p.mouse.up(); await settled(p); console.log('floor area', before, '->', (await read(p)).most ?? (await read(p)).problem) }
}
console.log('errors', bad.length ? bad : 'none'); await b.close()
