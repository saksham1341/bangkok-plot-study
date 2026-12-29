/** Tries to break the finished build in a real browser. Same start as browser.mjs. */
import { chromium } from 'playwright-core'
const OUT = process.argv[2] ?? 'data/raw/shots', HOME = process.env.URL0 ?? 'http://localhost:5198/'
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const errors = []
const step = (p, n) => p.click(`.steps button >> nth=${n - 1}`), example = async (p, i = 0) => { await step(p, 1); await p.click(`.examples button >> nth=${i}`) }
const page = async (w, h, extra = {}) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, ...extra })).newPage()
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200))); p.on('pageerror', (e) => errors.push('page error: ' + e.message))
  return p
}
const O = [100.5363, 13.7084], K = 111320 * Math.cos((O[1] * Math.PI) / 180), ll = ([x, y], o = O) => [o[0] + x / K, o[1] + y / 110600]
const link = (plot, sides, { o = O, w = 30, listed = 1, use = 'condo', loose = 0 } = {}) =>
  HOME + '#' + Buffer.from(JSON.stringify({ v: 1, p: plot.map((q) => ll(q, o)), s: sides ?? plot.map((_, i) => (i ? 'n' : 'rA')), r: [['A', 'Test road', w, listed, 0, '', 'you', '']], u: use, l: loose, h: null, a: 35, m: 50, d: null, t: [355, 10] })).toString('base64url')
const read = (p) => p.evaluate(() => { const t = (q) => document.querySelector(q)?.textContent?.trim(); return { big: document.querySelector('.big')?.firstChild?.textContent, live: document.querySelector('.live b')?.textContent, problem: [...document.querySelectorAll('.problem')].map((x) => x.querySelector('p')?.textContent ?? x.textContent).join(' / ') || undefined, why: t('.why'), zone: t('.zone'), cards: [...document.querySelectorAll('.cards button')].map((x) => x.innerText.replace(/\n/g, ' ')).join(' | '), stale: !!document.querySelector('[data-stale]'), bad: /NaN|undefined|Infinity|null/.test(document.body.innerText), fails: [...document.querySelectorAll('.checklist li[data-pass=false]')].map((x) => x.innerText) } })
const show = async (name, p) => { await p.waitForFunction(() => !document.querySelector('[data-stale]'), null, { timeout: 12000 }).catch(() => {}); const r = await read(p); console.log(`${name}: ${r.big ? r.big + 'm²' : r.live ?? '-'} | ${r.why ?? ''} ${r.problem ? 'MSG ' + r.problem : ''} | ${r.cards} | ${r.zone ?? ''}${r.stale ? ' STILL WAITING' : ''}${r.bad ? ' BAD TEXT' : ''}${r.fails.length ? ' FAILS ' + r.fails : ''}`); return r }
const circle = (n, r, k = 1) => Array.from({ length: n }, (_, i) => [r * k * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)])
const R = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]]

const p = await page(1440, 900)
const part = process.env.PART ?? 'plots'
if (part === 'plots') for (const [name, url] of Object.entries({
  crossing: link([[0, 0], [40, 40], [40, 0], [0, 40]]), 'tiny 4x4': link(R(4, 4)), 'small 8x12': link(R(8, 12)), 'shophouse 4x16': link(R(4, 16)), 'huge 600x500': link(R(600, 500)), 'large 380x300': link(R(380, 300)),
  'thin 200x6': link(R(200, 6)), 'thin deep 6x200': link(R(6, 200)), 'L shape': link([[0, 0], [70, 0], [70, 30], [30, 30], [30, 80], [0, 80]]), 'star': link(circle(20, 40).map(([x, y], i) => (i % 2 ? [x * 0.45, y * 0.45] : [x, y]))),
  '120 corners': link(circle(120, 40)), '300 corners': link(circle(300, 60, 1.4)), triangle: link([[0, 0], [60, 0], [10, 50]]), 'clockwise': link([[0, 0], [0, 60], [50, 60], [50, 0]], ['n', 'n', 'n', 'rA']),
  'repeated corner': link([[0, 0], [50, 0], [50, 0], [50, 60], [0, 60]]), 'in one line': link([[0, 0], [30, 0], [60, 0]]), 'no road': link(R(50, 60), ['n', 'n', 'n', 'n']), 'river all round, road': link(R(50, 60), ['rA', 'w', 'w', 'w']),
  'road 1 m': link(R(50, 60), null, { w: 1 }), 'road 200 m': link(R(50, 60), null, { w: 200 }), 'not listed': link(R(50, 60), null, { listed: 0 }), 'hotel narrow': link(R(50, 60), null, { w: 12, use: 'hotel' }), 'office loose': link(R(50, 60), null, { use: 'office', loose: 1 }),
  'outside zone': link(R(50, 60), null, { o: [100.62, 13.8] }), 'zone edge': link(R(90, 60), null, { o: [100.5358, 13.7125] }), 'edge of Bangkok': link(R(50, 60), null, { o: [100.9, 13.9] }), 'outside Bangkok': link(R(50, 60), null, { o: [100.3, 13.5] }), 'broken link': HOME + '#hello',
})) { await p.goto('about:blank'); await p.goto(url); await p.waitForSelector('.lead, .examples'); await p.waitForTimeout(500); await show(name, p); if (/star|300|huge|large|thin 200|broken/.test(name)) { await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${name.replace(/ /g, '-')}.png` }) } }

if (part === 'hands') {
  await p.goto(HOME); await example(p); await p.waitForTimeout(3000)
  const m = await p.locator('.map canvas').boundingBox(), at = (x, y) => [m.x + x, m.y + y]
  // Draw a plot by hand, with a double click on the way and undo.
  await p.click('text=Draw a new plot'); for (const q of [[220, 180], [430, 200], [415, 400], [210, 390]]) { await p.mouse.click(...at(...q)); await p.waitForTimeout(380) }
  await p.click('text=Undo'); await p.mouse.click(...at(205, 385)); await p.waitForTimeout(380); await p.mouse.click(...at(220, 180)); await p.waitForTimeout(3000)
  await step(p, 3); await show('drawn by hand', p); await step(p, 2); console.log('sides', await p.evaluate(() => [...document.querySelectorAll('.sides select')].map((x) => x.selectedOptions[0].textContent).join(', ')))
  await p.screenshot({ path: `${OUT}/drawn.png` })
  // Two-corner outline, cancel, Escape.
  await step(p, 1); await p.click('text=Draw a new plot'); await p.mouse.click(...at(100, 100)); console.log('finish off with 1 corner', await p.locator('text=Finish').isDisabled()); await p.keyboard.press('Escape'); await show('after Escape', p)
  await example(p); await p.waitForTimeout(900); await step(p, 2)
  // Road width typed badly.
  const w = p.locator('.road input[type=number]').first()
  if (await w.count()) for (const v of ['', '0', '-5', '1e9', '7.25', '30']) { await w.fill(v); await p.waitForTimeout(250); await show(`road width "${v}"`, p) }
  // Fast switching.
  for (let i = 0; i < 40; i++) await p.click(`.segmented button >> nth=${i % 3}`, { noWaitAfter: true, delay: 0 })
  for (let i = 0; i < 24; i++) await step(p, 1 + ((i * 3) % 4)); await step(p, 4); for (let i = 0; i < 9; i++) await p.click(`.segmented button >> nth=${i % 2}`); await step(p, 3); await show('after 40 fast clicks', p)
  for (let i = 0; i < 12; i++) await example(p, i % 3); await p.waitForTimeout(1200); await step(p, 3); await show('after 12 fast site changes', p)
  // Open every rule.
  await step(p, 4); const n = await p.locator('.checklist li > button').count(); for (let i = 0; i < n; i++) { await p.locator('.checklist li > button').nth(i).click(); await p.waitForTimeout(60); const e = await p.evaluate(() => [document.querySelector('.checklist li[data-open] span')?.textContent, document.querySelector('.effect')?.textContent, document.querySelectorAll('.clause figure').length]); console.log('  rule', JSON.stringify(e)) }
  await p.click('text=Copy link').catch(() => {}); console.log('notice', await p.evaluate(() => document.querySelector('.notice')?.textContent))
}
if (part === 'phone') for (const [n, w, h] of [['phone', 360, 640], ['tablet', 820, 1100], ['short', 1024, 600], ['wide', 1920, 1080]]) {
  const q = await page(w, h, n === 'phone' ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}); await q.goto(HOME); await example(q); await q.waitForTimeout(2500)
  console.log(n, 'sideways scroll', await q.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await q.screenshot({ path: `${OUT}/${n}.png` })
  for (const t of [2, 3, 4]) { await step(q, t); await q.waitForTimeout(t === 3 ? 1600 : 500); await q.screenshot({ path: `${OUT}/${n}-${t}.png` }); const x = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) errors.push(`${n} step ${t} scrolls sideways ${x}`) }
}
console.log('errors', [...new Set(errors)]); await b.close()
