/** Opens every example, picks each design, and photographs it with its labels. */
import { clashes, example, HOME, launch, OUT, page, read, settled, step } from './page.mjs'
const b = await launch(), bad = [], p = await page(b, { viewport: { width: 1440, height: 860 } }, bad)
await p.goto(HOME)
for (const i of [0, 1, 2]) {
  await example(p, i); await p.waitForTimeout(1500); await step(p, 3); await settled(p); console.log(i, JSON.stringify(await read(p)))
  for (let d = 0; d < 3; d++) {
    await p.click(`.cards button >> nth=${d}`); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/ex${i}-${d}.png` }); const c = await clashes(p); if (c.length) bad.push(`${i} ${d}: ${c}`)
    const facts = await p.locator('.pin').allInnerTexts(); await step(p, 4); const t = (await read(p)).title; if (!/passes all/.test(t)) bad.push(t); console.log('  ', t, '|', facts.map((x) => x.replace(/\s+/g, ' ').replace(' ›', '')).join(' | ')); await step(p, 3)
  }
}
console.log('errors', bad.length ? bad : 'none'); await b.close()
