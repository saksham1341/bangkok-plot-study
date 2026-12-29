/** Finds places by name and coordinates, draws there, undoes and redoes, and uses the view buttons. By mouse and keys on a laptop, by finger on a phone. */
import { clashes, example, HOME, launch, OUT, page, PHONE, read, settled, sideways, step } from './page.mjs'
const b = await launch()
const run = async (name, opt) => {
  const bad = [], p = await page(b, opt, bad), want = (ok, what) => { if (!ok) bad.push(what) }, phone = opt.hasTouch, V = opt.viewport
  const press = (q) => (phone ? p.tap(q) : p.click(q)), tap = (x, y) => (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)), most = async () => { await settled(p); return (await read(p)).most }
  const near = (lon, lat) => p.evaluate(() => document.querySelector('.found-pin')?.getBoundingClientRect().toJSON()).then((r) => !!r && Math.abs(r.x + r.width / 2 - V.width / 2) < 12 && Math.abs(r.bottom - V.height / 2) < 16)
  await p.goto(HOME); await p.waitForSelector('.search input'); await p.waitForTimeout(1200)
  await press('.search input'); await p.keyboard.type('zzqq'); await p.waitForSelector('.found p'); await p.waitForFunction(() => /Nothing found/.test(document.querySelector('.found p')?.textContent)); await p.screenshot({ path: `${OUT}/${name}-find-none.png` })
  await press('.search [aria-label=Clear]'); await p.keyboard.type('asok'); await p.waitForSelector('.found li'); const list = await p.locator('.found li b').allInnerTexts(); want(list[0] === 'Asok', `asok gave ${list[0]}`); await p.screenshot({ path: `${OUT}/${name}-find.png` })
  if (phone) await p.tap('.found li >> nth=0'); else { await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter') }
  await p.waitForTimeout(2100); want(await near(), 'did not fly to the place'); want((await p.locator('.title').innerText()) === 'Draw your plot', 'drawing did not start')
  // Coordinates, then a plot drawn right there.
  await press('.search input'); await p.fill('.search input', '13.70846, 100.53590'); await p.waitForSelector('.found li'); await p.keyboard.press('Enter'); await p.waitForTimeout(2100); want(await near(), 'did not fly to the coordinates')
  const c = [V.width / 2, V.height / 2]; for (const [x, y] of [[-70, -50], [70, -50], [70, 60], [-70, 60]]) { await tap(c[0] + x, c[1] + y); await p.waitForTimeout(400) }
  await p.click('.tray >> text=Undo'); await p.waitForTimeout(100); await tap(c[0] - 60, c[1] + 70); await p.waitForTimeout(400); await p.click('.tray .primary'); await p.waitForTimeout(1500); want((await p.getAttribute('.app', 'data-view')) === '3d', 'no 3D after drawing'); want(!(await p.locator('.found-pin').count()), 'the place mark stayed'); const drawn = await most()
  // Undo and redo with the buttons, also after starting over.
  await example(p, 2); await p.waitForTimeout(900); const ex = await most(); want(ex !== drawn, 'example is the same plot')
  await press('[aria-label=Undo]'); await p.waitForTimeout(900); want((await most()) === drawn, 'undo did not bring the drawn plot back'); await press('[aria-label=Redo]'); await p.waitForTimeout(900); want((await most()) === ex, 'redo did not bring the example back')
  await press('.again'); await p.waitForTimeout(400); want((await p.locator('.start').count()) === 1, 'start over did not clear'); await press('.notice button'); await p.waitForTimeout(1200); want((await most()) === ex, 'start over could not be undone')
  await step(p, 2); const w = await p.inputValue('.stepper input'); await p.locator('.stepper button >> nth=1').click(); await p.locator('.stepper button >> nth=1').click(); await settled(p); await press('[aria-label=Undo]'); want((await p.inputValue('.stepper input')) === w, 'two quick clicks were not undone together')
  if (!phone) {
    await step(p, 3); await settled(p); await p.keyboard.press('Control+z'); await p.waitForTimeout(600); await p.keyboard.press('Control+Shift+z'); await p.waitForTimeout(900); want((await most()) === ex, 'keys did not undo and redo')
    for (const l of ['Zoom in', 'Zoom out', 'Turn north to the top', 'Recentre']) { await p.click(`[aria-label="${l}"]`); await p.waitForTimeout(850); const q = await clashes(p); if (q.length) bad.push(`${l}: ${q}`) }
    await p.click('[aria-label=Help]'); want(await p.isVisible('.keys'), 'help did not open'); await p.screenshot({ path: `${OUT}/${name}-help.png` }); await p.keyboard.press('Escape'); want(!(await p.locator('.pop[open]').count()), 'Escape did not close help')
  }
  if ((await sideways(p)) > 0) bad.push('scrolls sideways'); console.log(name, '| drawn', drawn, '| example', ex, '| errors', bad.length ? bad : 'none')
}
const only = process.env.ONLY, go = (n, o) => run(n, o).catch((e) => console.log(n, 'STOPPED', e.message.slice(0, 400)))
await Promise.all([only !== 'phone' && go('laptop', { viewport: { width: 1366, height: 768 } }), only !== 'laptop' && go('phone', PHONE)])
await b.close()
