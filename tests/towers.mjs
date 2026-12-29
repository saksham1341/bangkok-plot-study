/** A plot among towers, at the Asok junction: the buildings in front must turn to glass, so the garden on the plot is seen from every side. */
import { launch, link, page, PHONE, settled } from './page.mjs'
const b = await launch()
await Promise.all([['laptop', { viewport: { width: 1366, height: 768 } }], ['phone', PHONE]].map(async ([name, opt]) => {
  const bad = [], p = await page(b, opt, bad), want = (ok, what) => { if (!ok) bad.push(what) }
  await p.goto(link([[-98, -100], [-2, -114], [12, -45], [-30, -40], [-34, -75], [-92, -66]], { at: [100.5612, 13.7381], sides: ['n', 'rA', 'n', 'n', 'n', 'n'], w: 16 })); await settled(p); await p.waitForTimeout(3500)
  // The cards themselves would cover the garden on a phone.
  await p.addStyleTag({ content: '.pin, .bar-top, .bar-bottom { opacity: 0 !important; }' })
  const green = async () => { const shot = (await p.screenshot({ type: 'jpeg' })).toString('base64'); return p.evaluate(async (src) => {
    const i = new Image(); i.src = 'data:image/jpeg;base64,' + src; await i.decode(); const k = i.width / innerWidth, c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), g = c.getContext('2d'); g.drawImage(i, 0, 0)
    // Look for the dark green of planting on the plot, around the point the "open" label marks.
    const m = document.querySelectorAll('.pins circle'), best = [...m].map((q) => { const r = q.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, d = g.getImageData(Math.max(0, (x - 40) * k), (y - 25) * k, 80 * k, 50 * k).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j + 1] > d[j] + 8 && d[j + 1] > d[j + 2] + 25) n++; return (400 * n) / d.length })
    return Math.round(Math.max(...best)) }, shot) }
  const g1 = await green(); let g2 = g1; if (!opt.hasTouch) { await p.mouse.move(700, 500); await p.mouse.down(); await p.mouse.move(1150, 480, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(900); g2 = await green() }
  console.log(name, '| garden seen among towers, percent of the picture around its label', g1, g2); want(g1 > 35 && g2 > 35, 'towers hide the plot')
  console.log(name, '| errors', bad.length ? bad : 'none')
}))
await b.close()
