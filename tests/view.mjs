/** Works inside the 3D view: drags corners by mouse, finger and keys, clicks the building, uses the controls on the labels, and turns the view while checking that no labels collide. */
import { clashes, example, HOME, launch, OUT, page, PHONE, read, settled, step } from './page.mjs'
const b = await launch(), num = (t) => Number((t ?? '').replace(/[^\d.]/g, ''))
const run = async (name, opt) => {
  const bad = [], p = await page(b, opt, bad), want = (ok, what) => { if (!ok) bad.push(what) }
  await p.goto(HOME); await example(p); await p.waitForTimeout(2600); await settled(p)
  const c = await p.context().newCDPSession(p), touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const drag = async (sel, dx, dy) => {
    const k = await p.locator(sel).boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 2, seen = new Set(), path = [], at = () => p.evaluate(() => document.querySelector('.knob[data-on]')?.dataset.at.split(',').map(Number))
    const start = (await p.locator(sel).getAttribute('data-at')).split(',').map(Number)
    if (opt.hasTouch) await touch('touchStart', x, y); else { await p.mouse.move(x, y); await p.mouse.down() }
    await p.evaluate(() => { window.__f = []; let l = performance.now(); const g = () => { const t = performance.now(); window.__f.push(t - l); l = t; window.__r = requestAnimationFrame(g) }; g() })
    for (let i = 1; i <= 50; i++) { const q = [x + (dx * i) / 50, y + (dy * i) / 50]; if (opt.hasTouch) await touch('touchMove', ...q); else await p.mouse.move(...q); if (i % 10 === 0) { seen.add((await read(p)).most); path.push(await at()) } }
    // Equal finger steps must move the corner by about equal steps, or the view slid under the finger.
    const steps = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1])); want(Math.max(...steps) < 2 * Math.min(...steps) + 0.3, `corner did not stay under the pointer: ${steps.map((v) => v.toFixed(1))} m`)
    const first = Math.hypot(path[0][0] - start[0], path[0][1] - start[1]); want(first < 2 * steps[0] + 0.3, `corner jumped ${first.toFixed(1)} m when grabbed`)
    const f = await p.evaluate(() => { cancelAnimationFrame(window.__r); const f = window.__f.slice(2).sort((a, b) => a - b); return `median ${f[f.length >> 1].toFixed(1)}, 95% ${f[Math.floor(f.length * 0.95)].toFixed(1)}, worst ${f.at(-1).toFixed(0)} ms` })
    if (opt.hasTouch) await touch('touchEnd'); else await p.mouse.up()
    const t = Date.now(); await settled(p); return { seen: seen.size, f, settle: Date.now() - t }
  }
  const before = await read(p), corners = () => p.locator('.knob:not(.mid)').count(), n = await corners()
  let d = await drag('.knob:not(.mid) >> nth=5', 34, 10); let r = await read(p); console.log(name, '| corner', before.size, before.most, '->', r.size, r.most, '| values seen while dragging', d.seen, '| frames', d.f, '| settled', d.settle, 'ms')
  want(r.size !== before.size, 'corner did not move'); want(d.seen > 1, 'numbers did not follow the drag')
  d = await drag('.knob.mid >> nth=1', 0, 26); want((await corners()) === n + 1, 'side dot did not add a corner'); await p.click('text=Remove corner'); want((await corners()) === n, 'corner not removed')
  if (!opt.hasTouch) { const a = (await read(p)).size; await p.locator('.knob:not(.mid) >> nth=4').focus(); for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight'); await settled(p); want((await read(p)).size !== a, 'arrow keys did nothing') }

  // Step 2: the width on the road's own label, and a side changed from its dot.
  await example(p); await p.waitForTimeout(900); await step(p, 2); await p.waitForTimeout(300)
  const wide = (await read(p)).most; for (let i = 0; i < 22; i++) await p.click('[data-pin=road-A] .stepper button >> nth=0'); await settled(p); r = await read(p); console.log(name, '| road 30 -> 8 m:', wide, '->', r.most ?? r.problem); want(r.most !== wide, 'road width changed nothing')
  await p.locator('.knob.side >> nth=2').evaluate((e) => e.click()); await p.waitForTimeout(200); await p.selectOption('.sides select', 'river'); await settled(p); want((await clashes(p)).length === 0, 'labels collide with a side open'); await p.screenshot({ path: `${OUT}/${name}-side.png` })

  // Steps 3 and 4: click the building itself.
  await example(p); await step(p, 3); await settled(p); await p.waitForTimeout(1200)
  const V = opt.viewport, hits = new Set()
  for (const k of [3, 4]) {
    await step(p, k); await p.waitForTimeout(300)
    for (let x = 0.3; x < 0.72; x += 0.06) for (let y = 0.3; y < 0.66; y += 0.09) {
      if (!(await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [V.width * x, V.height * y]))) continue
      if (opt.hasTouch) await p.touchscreen.tap(V.width * x, V.height * y); else await p.mouse.click(V.width * x, V.height * y)
      await p.waitForTimeout(40); const id = await p.evaluate(() => document.querySelector('.pin[data-open]')?.dataset.pin); if (id) hits.add(`${k}:${id}`)
      const cl = await clashes(p); if (cl.length) bad.push(`step ${k} open ${id}: ${cl}`)
      await p.keyboard.press('Escape')
    }
  }
  console.log(name, '| labels opened by clicking the building:', [...hits].join(', ')); want(hits.size >= 3, 'clicking the building opened too little')

  // Turn, tilt and zoom in every step.
  let turns = 0; const hit = new Set()
  for (const k of [1, 2, 3, 4]) {
    await step(p, k); await p.click('button[aria-label=Recentre]'); await p.waitForTimeout(800)
    for (let i = 0; i < 9; i++) {
      // Wait until the view has come to rest, or a corner can slide under the pointer just before the press.
      await p.waitForFunction(() => { const t = document.querySelector('.pins circle')?.getAttribute('cx'), same = t === window.__at; window.__at = t; return same }, null, { polling: 80 })
      const from = [V.width * 0.5, V.height * 0.62], ok = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', from)
      if (ok && !opt.hasTouch) { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(from[0] + 150, from[1] + (i % 3) * 30 - 30, { steps: 4 }); await p.mouse.up(); if (i % 4 === 3) await p.mouse.wheel(0, i > 4 ? 500 : -500) }
      else if (ok) { await touch('touchStart', ...from); for (let q = 1; q < 5; q++) await touch('touchMove', from[0] + q * 24, from[1]); await touch('touchEnd') }
      await p.waitForTimeout(120); turns++;  for (const q of await clashes(p)) hit.add(`step ${k}: ${q}`)
    }
  }
  if (hit.size) bad.push(...hit); console.log(name, '| turned the view', turns, 'times | errors', bad.length ? bad : 'none')
}
const only = process.env.ONLY
if (only !== 'phone') await run('laptop', { viewport: { width: 1366, height: 768 } })
if (only !== 'laptop') await run('phone', PHONE)
await b.close()
