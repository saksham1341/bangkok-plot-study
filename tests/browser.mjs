/**
 * Drives the finished build in the Edge that Windows already has: real mouse, real frames, console errors.
 * Run: pnpm exec vite build && pnpm exec vite preview --port 5198, then: node tests/browser.mjs [folder for screenshots]
 */
import { chromium } from 'playwright-core'
const OUT = process.argv[2] ?? 'data/raw/shots', URL0 = process.env.URL0 ?? 'http://localhost:5198/'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const problems = []
const open = async (w, h, extra = {}) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...extra }), p = await c.newPage()
  p.on('console', (m) => m.type() === 'error' && problems.push(m.text())); p.on('pageerror', (e) => problems.push('page error: ' + e.message))
  return p
}
const ready = async (p) => { const t = Date.now(); await p.waitForSelector('.cards button strong', { timeout: 30000, state: 'attached' }); return Date.now() - t }
const look = (p) => p.evaluate(() => ({ area: document.querySelector('.facts dd')?.firstChild?.textContent, big: document.querySelector('.big')?.firstChild?.textContent, problem: document.querySelector('.problem')?.textContent, cards: [...document.querySelectorAll('.cards button')].map((x) => x.innerText.replace(/\n/g, ' ')).join(' | '), zone: document.querySelector('.zone')?.textContent }))
const record = (p) => p.evaluate(() => { window.__f = []; let l = performance.now(); const go = () => { const t = performance.now(); window.__f.push(t - l); l = t; window.__r = requestAnimationFrame(go) }; go() })
const stop = (p) => p.evaluate(() => { cancelAnimationFrame(window.__r); const f = window.__f.slice(2).sort((a, b) => a - b); return { frames: f.length, fps: Math.round((1000 * f.length) / f.reduce((a, b) => a + b, 0)), median: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), worst: +f.at(-1).toFixed(0) } })

const p = await open(1440, 900)
const t0 = Date.now(); await p.goto(URL0); await ready(p); console.log('first numbers after', Date.now() - t0, 'ms')
await p.waitForTimeout(6000); await p.screenshot({ path: `${OUT}/desktop.png` }); console.log(JSON.stringify(await look(p)))
console.log('gpu', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }))
// Drag the whole plot, then a corner, watching frames.
const m = await p.locator('.map canvas').boundingBox(), cx = m.x + m.width / 2, cy = m.y + m.height / 2
const drag = async (x, y, f, n = 140) => { await p.mouse.move(x, y); await p.mouse.down(); await record(p); for (let i = 1; i <= n; i++) { const [a, c] = f(i / n); await p.mouse.move(x + a, y + c); await p.waitForTimeout(8) } const r = await stop(p); await p.mouse.up(); return r }
const corner = JSON.parse(process.env.CORNER ?? 'null')
console.log('drag plot', await drag(cx - 60, cy, (t) => [14 * Math.sin(t * 20), 10 * Math.sin(t * 13)]), JSON.stringify(await look(p)))
if (corner) console.log('drag corner', await drag(corner[0], corner[1], (t) => [-40 * Math.sin(t * 9), 25 * Math.sin(t * 7)]), JSON.stringify(await look(p)))
const v = await p.locator('.view3d canvas').boundingBox()
console.log('orbit', await drag(v.x + v.width / 2, v.y + v.height / 2, (t) => [200 * Math.sin(t * 9), 40 * Math.sin(t * 5)]))
await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/after.png` })
console.log('problems', problems)
await b.close()
