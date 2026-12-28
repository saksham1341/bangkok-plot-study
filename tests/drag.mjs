/** Drags one corner with a mouse and with a finger. The numbers must follow while the button is still down, and settle right after. */
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const run = async (name, opt, touch) => {
  const p = await (await b.newContext(opt)).newPage(), errs = []
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto(process.env.URL0 ?? 'http://localhost:5198/'); await p.waitForSelector('.cards button strong', { state: 'attached' }); await p.waitForTimeout(3500)
  if (touch) { await p.locator('.tabs button', { hasText: 'Plot' }).click(); await p.waitForTimeout(500) }
  const m = await p.locator('.map canvas').boundingBox(), nums = () => p.evaluate(() => [...document.querySelectorAll('.facts dd')].slice(0, 1).map((x) => x.firstChild.textContent) + ' / ' + document.querySelector('.big, .problem')?.firstChild?.textContent + ' / ' + [...document.querySelectorAll('.cards button')].map((x) => x.innerText.split('\n')[1]).join(', '))
  let at = null
  for (let x = m.width - 20; x > m.width / 2 && !at; x -= 6) for (let y = 40; y < m.height - 20 && !at; y += 6) { await p.mouse.move(m.x + x, m.y + y); if (await p.evaluate(() => document.querySelector('.map canvas').style.cursor === 'grab')) at = [m.x + x, m.y + y] }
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
