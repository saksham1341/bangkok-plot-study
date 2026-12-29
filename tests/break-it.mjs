/** Tries to break the finished build with odd plots, bad typing, fast clicks and odd screens. PART=plots, hands or screens. */
import { box, clashes, example, HOME, launch, link, OUT, page, read, settled, sideways, step } from './page.mjs'
const b = await launch(), errors = [], part = process.env.PART ?? 'plots', p = await page(b, { viewport: { width: 1440, height: 900 } }, errors)
const show = async (name, p) => {
  await settled(p); const r = await read(p), c = await clashes(p)
  console.log(`${name}: ${r.most ?? '-'} | ${r.problem ? 'MSG ' + r.problem : r.cards}${r.zone ? ' | ' + r.zone : ''}`)
  if (r.stale || r.bad || r.fails.length || c.length) errors.push(`${name}: ${r.stale ? 'still waiting ' : ''}${r.bad ? 'bad text ' : ''}${r.fails} ${c}`)
}
const circle = (n, r, k = 1) => Array.from({ length: n }, (_, i) => [r * k * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]), S = box(50, 60)
if (part === 'plots') for (const [name, url] of Object.entries({
  crossing: link([[0, 0], [40, 40], [40, 0], [0, 40]]), 'tiny 4x4': link(box(4, 4)), 'small 8x12': link(box(8, 12)), 'shophouse 4x16': link(box(4, 16)), 'huge 600x500': link(box(600, 500)), 'large 380x300': link(box(380, 300)),
  'thin 200x6': link(box(200, 6)), 'thin deep 6x200': link(box(6, 200)), 'L shape': link([[0, 0], [70, 0], [70, 30], [30, 30], [30, 80], [0, 80]]), star: link(circle(20, 40).map(([x, y], i) => (i % 2 ? [x * 0.45, y * 0.45] : [x, y]))),
  '120 corners': link(circle(120, 40)), '300 corners': link(circle(300, 60, 1.4)), triangle: link([[0, 0], [60, 0], [10, 50]]), clockwise: link([[0, 0], [0, 60], [50, 60], [50, 0]], { sides: ['n', 'n', 'n', 'rA'] }),
  'repeated corner': link([[0, 0], [50, 0], [50, 0], [50, 60], [0, 60]]), 'in one line': link([[0, 0], [30, 0], [60, 0]]), 'no road': link(S, { sides: ['n', 'n', 'n', 'n'] }), 'river all round, road': link(S, { sides: ['rA', 'w', 'w', 'w'] }),
  'road 1 m': link(S, { w: 1 }), 'road 200 m': link(S, { w: 200 }), 'not listed': link(S, { listed: 0 }), 'hotel narrow': link(S, { w: 12, use: 'hotel' }), 'office loose': link(S, { use: 'office', loose: 1 }),
  'other zone': link(S, { at: [100.62, 13.8] }), 'zone edge': link(box(90, 60), { at: [100.5358, 13.7125] }), 'edge of Bangkok': link(S, { at: [100.9, 13.9] }), 'outside Bangkok': link(S, { at: [100.3, 13.5] }), 'broken link': HOME + '#hello',
})) {
  await p.goto('about:blank'); await p.goto(url); await p.waitForSelector('.ask'); await p.waitForTimeout(350); await show(name, p)
  if (name === 'broken link') continue
  // Every step must hold up, not only the one the link opens at.
  for (const k of [1, 2, 4]) if (await p.locator(`.steps button >> nth=${k - 1}`).isEnabled()) { await step(p, k); await p.waitForTimeout(80); const r = await read(p), c = await clashes(p); if (r.bad || c.length) errors.push(`${name} step ${k}: ${r.bad ? 'bad text' : ''} ${c}`) }
  if (/star|300|huge|thin 200|triangle/.test(name)) { await step(p, 3).catch(() => {}); await p.waitForTimeout(1100); await p.screenshot({ path: `${OUT}/${name.replace(/ /g, '-')}.png` }) }
}
if (part === 'hands') {
  await p.goto(HOME); await example(p); await p.waitForTimeout(1800)
  // Draw a plot by hand, with a double click on the way and undo.
  await p.click('text=Draw a new plot'); await p.waitForTimeout(700); for (const q of [[620, 280], [830, 300], [815, 500], [610, 490]]) { await p.mouse.click(...q); await p.waitForTimeout(380) }
  await p.click('.tray >> text=Undo'); await p.mouse.click(605, 485); await p.waitForTimeout(380); await p.mouse.click(620, 280); await p.waitForTimeout(2200)
  await step(p, 3); await show('drawn by hand', p); await p.screenshot({ path: `${OUT}/drawn.png` }); await step(p, 2)
  const faces = []; for (let i = 0; i < (await p.locator('.knob.side').count()); i++) { await p.locator('.knob.side').nth(i).evaluate((e) => e.click()); faces.push(await p.locator('.sides select').evaluate((e) => e.selectedOptions[0].textContent)) } console.log('sides', faces.join(', '))
  // One corner, then Escape.
  await step(p, 1); await p.click('text=Draw a new plot'); await p.mouse.click(400, 300); console.log('finish off with 1 corner', await p.locator('.tray .primary').isDisabled()); await p.keyboard.press('Escape'); await show('after Escape', p)
  await example(p); await p.waitForTimeout(900); await step(p, 2)
  const w = p.locator('.road input[type=number]').first(); for (const v of ['', '0', '-5', '1e9', '7.25', '30']) { await w.fill(v); await p.waitForTimeout(200); await show(`road width "${v}"`, p) }
  for (let i = 0; i < 40; i++) await p.click(`.tray .segmented button >> nth=${i % 3}`, { noWaitAfter: true, delay: 0 })
  for (let i = 0; i < 24; i++) await step(p, 1 + ((i * 3) % 4)); await step(p, 4); for (let i = 0; i < 9; i++) await p.click(`.tray .segmented button >> nth=${i % 2}`)
  for (let i = 0; i < 14; i++) await p.click(`.tools .segmented button >> nth=${i % 2}`); await step(p, 3); await show('after 87 fast clicks', p)
  for (let i = 0; i < 9; i++) await example(p, i % 3); await p.waitForTimeout(1000); await step(p, 3); await show('after 9 fast site changes', p)
  // Open every rule from the list: each gets its own label on the building.
  await step(p, 4); const n = await p.locator('.checklist li').count()
  for (let i = 0; i < n; i++) { await p.click('.tray .pop summary >> nth=0'); await p.click(`.checklist button >> nth=${i}`); await p.waitForTimeout(80); const e = await p.evaluate(() => [document.querySelector('.pin[data-open] b')?.textContent, document.querySelector('.pin[data-open]')?.style.visibility, document.querySelector('.effect')?.textContent, document.querySelectorAll('.clause figure').length]); console.log('  rule', JSON.stringify(e)); if (e[1] !== 'visible') errors.push(`rule ${i} has no label`); const c = await clashes(p); if (c.length) errors.push(`${e[0]}: ${c}`) }
  await p.click('text=Copy link'); await p.waitForFunction(() => /Link copied/.test(document.querySelector('.notice')?.textContent), null, { timeout: 3000 }).catch(() => errors.push('no message after Copy link')); console.log('notice', await p.locator('.notice').innerText())
}
if (part === 'screens') for (const [n, w, h] of [['small-phone', 320, 568], ['phone', 360, 640], ['sideways-phone', 740, 360], ['tablet', 820, 1100], ['short', 1024, 600], ['wide', 1920, 1080]]) {
  const q = await page(b, { viewport: { width: w, height: h }, ...(w < 760 ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) }, errors); await q.goto(HOME); await example(q); await q.waitForTimeout(1700)
  for (const t of [1, 2, 3, 4]) { await step(q, t); await settled(q); await q.waitForTimeout(500); await q.screenshot({ path: `${OUT}/${n}-${t}.png` }); const x = await sideways(q), c = await clashes(q); if (x > 0) errors.push(`${n} step ${t} scrolls sideways ${x}`); if (c.length) errors.push(`${n} step ${t}: ${c}`) }
  console.log(n, 'done'); await q.context().close()
}
console.log('errors', [...new Set(errors)]); await b.close()
