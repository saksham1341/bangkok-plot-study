/** Shared by the browser tests: opens the finished build in the Edge that Windows already has, and reads what the screen says. */
import { chromium } from 'playwright-core'
export const OUT = 'data/raw/shots', HOME = process.env.URL0 ?? 'http://localhost:5198/'
export const launch = () => chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
export const PHONE = { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
/** A new page. Every error the page reports goes into `bad`. */
export const page = async (b, opt, bad) => {
  const p = await (await b.newContext(opt)).newPage()
  p.setDefaultTimeout(9000); p.on('pageerror', (e) => bad.push('page error: ' + e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 200)))
  return p
}
export const step = (p, n) => p.click(`.steps button >> nth=${n - 1}`)
export const example = async (p, i = 0) => {
  if (!(await p.locator('.start').count())) { await step(p, 1); if (!(await p.locator('.tray .pop[open]').count())) await p.click('.tray .pop summary') }
  await p.click(`.examples button >> nth=${i}`)
}
/** Wait until the numbers on screen belong to the current plot. */
export const settled = (p) => p.waitForFunction(() => !document.querySelector('.app[data-stale]'), null, { timeout: 12000 }).catch(() => {})
export const read = (p) => p.evaluate(() => {
  const t = (q) => document.querySelector(q)?.textContent?.trim() || undefined
  return {
    title: t('.title'), most: t('.most'), size: t('.size strong'), why: t('.why'), problem: t('.ask .problem'), zone: t('[data-pin=zone] .pin-head span'), cards: [...document.querySelectorAll('.cards button')].map((x) => x.innerText.replace(/\s+/g, ' ')).join(' | '),
    stale: !!document.querySelector('.app[data-stale]'), bad: /NaN|undefined|Infinity|null/.test(document.body.innerText), fails: [...document.querySelectorAll('.cards em[data-pass=false], .pin[data-tone=fail]')].map((x) => x.innerText),
  }
})
/** Labels that lie on top of each other, or partly off the screen or under a bar. Should be empty. */
export const clashes = (p) => p.evaluate(() => {
  const r = [...document.querySelectorAll('.pin')].filter((e) => e.style.visibility === 'visible').map((e) => ({ id: e.dataset.pin, b: e.getBoundingClientRect() })), out = []
  const top = document.querySelector('.bar-top').getBoundingClientRect().bottom, low = document.querySelector('.bar-bottom').getBoundingClientRect().top
  const look = document.querySelector('.look')?.getBoundingClientRect()
  r.forEach((a, i) => {
    if (look && a.b.right > look.left && a.b.bottom > look.top && a.b.top < look.bottom) out.push(`${a.id} on the view buttons`)
    if (a.b.left < -1 || a.b.right > innerWidth + 1 || a.b.top < top - 1 || a.b.bottom > low + 1) out.push(`${a.id} off the free area`)
    r.slice(i + 1).forEach((c) => { if (a.b.left < c.b.right - 1 && c.b.left < a.b.right - 1 && a.b.top < c.b.bottom - 1 && c.b.top < a.b.bottom - 1) out.push(`${a.id} on ${c.id}`) })
  })
  return out
})
export const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
/** A small study packed into a link. `at` is [longitude, latitude]; `plot` is in metres from there. */
export const link = (plot, { at = [100.5363, 13.7084], sides, w = 30, listed = 1, use = 'condo', loose = 0, home = HOME } = {}) => {
  const K = 111320 * Math.cos((at[1] * Math.PI) / 180)
  return home + '#' + Buffer.from(JSON.stringify({ v: 1, p: plot.map(([x, y]) => [at[0] + x / K, at[1] + y / 110600]), s: sides ?? plot.map((_, i) => (i ? 'n' : 'rA')), r: [['A', 'Test road', w, listed, 0, '', 'you', '']], u: use, l: loose, h: null, a: 35, m: 50, d: null, t: [355, 10] })).toString('base64url')
}
export const box = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]]
