/** Drags one corner with a mouse and with a finger. The numbers must follow while the button is still down, and settle right after. */
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const run = async (name, opt, touch) => {
  const p = await (await b.newContext(opt)).newPage(), errs = []
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto(process.env.URL0 ?? 'http://localhost:5198/'); await p.click('.examples button >> nth=0'); await p.waitForTimeout(3500)
  // The mouse drags on the small map in step 3, where the designs show; the finger on the large map in step 1.
  if (!touch) { await p.click('.steps button >> nth=2'); await p.waitForTimeout(1200) }
  const m = await p.locator('.map canvas').boundingBox(), nums = () => p.evaluate(() => (document.querySelector('.size strong')?.textContent ?? '') + ' / ' + document.querySelector('.big, .live b')?.firstChild?.textContent + ' / ' + [...document.querySelectorAll('.cards button')].map((x) => x.innerText.split('\n')[1]).join(', '))
  let at = null
  for (let x = m.width * 0.95; x > m.width * 0.3 && !at; x -= 5) for (let y = 40; y < m.height - 8 && !at; y += 5) { await p.mouse.move(m.x + x, m.y + y); if (await p.evaluate(() => document.querySelector('.map canvas').style.cursor === 'grab')) at = [m.x + x, m.y + y] }
  if (!at) { console.log(name, 'no corner found'); return }
  console.log(name, 'before', await nums())
  const c = await p.context().newCDPSession(p), send = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  if (touch) await send('touchStart', ...at); else { await p.mouse.move(...at); await p.mouse.down() }
  await p.evaluate(() => { window.__f = []; let l = performance.now(); const g = () => { const t = performance.now(); window.__f.push(t - l); l = t; requestAnimationFrame(g) }; g() })
  for (let i = 1; i <= 60; i++) { const x = at[0] - i * 0.6, y = at[1] + i * 0.4; if (touch) await send('touchMove', x, y); else await p.mouse.move(x, y); if (i % 20 === 0) console.log(name, 'still dragging', await nums()) }
  const f = await p.evaluate(() => { const f = window.__f.slice(2).sort((a, b) => a - b); return `median ${f[f.length >> 1].toFixed(1)} ms, 95% ${f[Math.floor(f.length * 0.95)].toFixed(1)} ms, worst ${f.at(-1).toFixed(0)} ms` })
  if (touch) await send('touchEnd'); else await p.mouse.up()
  const t = Date.now(); await p.waitForFunction(() => !document.querySelector('[data-stale]')); console.log(name, 'after', await nums(), '| settled in', Date.now() - t, 'ms | frames', f, '| errors', errs.length ? errs : 'none')
}
await Promise.all([run('mouse', { viewport: { width: 1440, height: 900 } }, false)]); await run('finger', { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true)
await b.close()
