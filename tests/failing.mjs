/** What people see when something does not work: no 3D, no background map, no place list, no city tiles, a broken link. The tool must say so and stay usable. */
import { box, HOME, launch, link, OUT, page, read, settled, step } from './page.mjs'
const b = await launch(), bad = [], L = { viewport: { width: 1366, height: 768 } }, want = (ok, what) => { if (!ok) bad.push(what) }
const run = async (name, before, body, start = HOME) => {
  const seen = [], p = await page(b, L, seen)
  try { await before(p); await p.goto(start); await body(p) } catch (e) { bad.push(`${name}: ${e.message.slice(0, 200)}`) }
  const crash = seen.filter((x) => x.startsWith('page error')); if (crash.length) bad.push(`${name}: ${crash}`); await p.screenshot({ path: `${OUT}/fail-${name}.png` }); await p.context().close(); console.log(name, 'done')
}
const plot = link(box(50, 40))
// Four pages at a time: more would slow each other down and fail for that reason alone.
const all = [
  () => run('no-3d', (p) => p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) && !this.closest('.map') && !this.className.includes('maplibre') && !window.__map ? null : g.call(this, k, o) } }), async (p) => {
    await p.waitForSelector('.tools'); await settled(p); await step(p, 4); await p.waitForTimeout(500); want((await p.getAttribute('.app', 'data-view')) === '2d', 'no 3D: should show the flat map'); want(await p.locator('.segmented button:text("3D")').isDisabled(), 'no 3D: the button should be off'); want((await p.locator('.pin').count()) > 2, 'no 3D: labels missing')
  }, plot),
  () => run('no-map', (p) => p.route(/openfreemap/, (r) => r.abort()), async (p) => { await p.waitForSelector('.map-note'); await p.click('.examples button >> nth=0'); await p.waitForTimeout(800); await step(p, 3); await settled(p); want(!!(await read(p)).cards, 'no map: designs missing') }),
  () => run('no-places', (p) => p.route(/places\.json/, (r) => r.abort()), async (p) => { await p.click('.search input'); await p.keyboard.type('asok'); await p.waitForFunction(() => /did not load/.test(document.querySelector('.found p')?.textContent)); await p.fill('.search input', '13.7083, 100.5355'); await p.waitForSelector('.found li'); await p.unroute(/places\.json/); await p.fill('.search input', 'asok'); await p.waitForSelector('.found li', { timeout: 6000 }) }),
  () => run('no-city', (p) => p.route(/tiles\/\d+\/\d+\.bin/, (r) => r.abort()), async (p) => { await settled(p); await step(p, 3); want(!!(await read(p)).cards, 'no city: designs missing'); await p.waitForTimeout(1500); want(!(await p.locator('.wait:visible').count()), 'no city: still says it is loading') }, plot),
  () => run('no-zones', (p) => p.route(/(zones|stations)\.json/, (r) => r.abort()), async (p) => { await settled(p); await step(p, 3); await p.waitForTimeout(500); want(!!(await read(p)).cards, 'no zones: designs missing') }, plot),
  // Clicks and searches made while the map is still loading must count. The background is held back until after the click.
  ...['click', 'search'].map((how) => () => run(`early-${how}`, (p) => p.route(/openfreemap/, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue().catch(() => {}) }), async (p) => {
    if (how === 'click') { await p.click('text=Draw a plot'); await p.mouse.click(683, 345) } else { await p.click('.search input'); await p.keyboard.type('13.7083, 100.5355'); await p.waitForSelector('.found li'); await p.keyboard.press('Enter') }
    want(await p.locator('.wait:visible').count(), `early ${how}: the map had already loaded, so this proves nothing`)
    await p.waitForFunction(() => /each corner/.test(document.querySelector('.ask p')?.textContent), null, { timeout: 9000 }).catch(() => bad.push(`early ${how}: the map did not zoom in`))
  })),
  // Enter pressed before the list of places is in. The list is held back until `send` is called.
  ...['goes', 'typed-on', 'escape', 'click-away', 'no-match', 'fails'].map((how) => () => { let send; const held = new Promise((ok) => { send = ok }); return run(`slow-places-${how}`, (p) => p.route(/places\.json/, async (r) => { await held; await (how === 'fails' ? r.abort() : r.continue()).catch(() => {}) }), async (p) => {
    const says = (re) => p.waitForFunction((t) => new RegExp(t).test(document.querySelector('.found p')?.textContent), re, { timeout: 8000 }), title = () => p.locator('.title').innerText(), first = await title()
    await p.click('.search input'); await p.keyboard.type(how === 'no-match' ? 'zzqq' : 'asok'); await p.keyboard.press('Enter'); await says('Loading places, then')
    if (how === 'typed-on') await p.keyboard.type(' m'); if (how === 'escape') await p.keyboard.press('Escape'); if (how === 'click-away') await p.mouse.click(1200, 400)
    const before = how === 'click-away' ? await title() : first, loaded = p.waitForEvent(how === 'fails' ? 'requestfailed' : 'requestfinished', { predicate: (r) => /places\.json/.test(r.url()), timeout: 9000 }); send(); await loaded
    if (how === 'goes') { await p.waitForFunction(() => /Asok/.test(document.querySelector('.found-pin')?.textContent) || document.querySelector('.search input').value === 'Asok', null, { timeout: 8000 }); await p.waitForTimeout(1900); want((await title()) === 'Draw your plot', 'slow places: drawing did not start'); want(await p.locator('.found-pin').count(), 'slow places: the place is not marked'); for (const [x, y] of [[620, 330], [760, 330], [760, 450]]) { await p.mouse.click(x, y); await p.waitForTimeout(400) }; want(!(await p.locator('.tray .primary').isDisabled()), 'slow places: clicks did not become corners'); return }
    if (how === 'no-match') await says('Nothing found'); if (how === 'fails') await says('did not load'); if (how === 'typed-on') await p.waitForSelector('.found li')
    await p.waitForTimeout(800); want(!(await p.locator('.found-pin').count()) && (await title()) === before, `slow places, ${how}: it still went to a place`)
  }) }),
  () => run('bad-link', async () => {}, async (p) => { await p.waitForFunction(() => /could not be read/.test(document.querySelector('.notice')?.textContent)) }, HOME + '#garbage'),
]
for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map((f) => f()))
console.log('errors', bad.length ? bad : 'none'); await b.close()
