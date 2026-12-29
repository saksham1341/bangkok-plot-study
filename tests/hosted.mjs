/** Serves dist/ the way Cloudflare Pages documents it (missing file = home page with 200, text compressed, .bin not) and loads it on slowed connections. */
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize, extname } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import { chromium } from 'playwright-core'
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' }
const zip = new Map(); let missed = 0
const pack = (f) => zip.get(f) ?? zip.set(f, brotliCompressSync(readFileSync(f), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })).get(f)
for (const f of ['index.html', 'zones.json', 'stations.json']) pack(join('dist', f))
const s = createServer((q, r) => {
  let f = normalize(join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname)))
  if (!f.startsWith('dist') || !existsSync(f) || statSync(f).isDirectory()) { if (q.url !== '/') missed++; f = join('dist', 'index.html') }
  const t = type[extname(f)] ?? 'application/octet-stream', small = /text|json/.test(t)
  r.writeHead(200, { 'content-type': t, 'cache-control': 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff', ...(small ? { 'content-encoding': 'br' } : {}) }); r.end(small ? pack(f) : readFileSync(f))
}).listen(0, '127.0.0.1')
await new Promise((ok) => s.on('listening', ok))
const home = `http://127.0.0.1:${s.address().port}/`
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const link = (o) => { const K = 111320 * Math.cos((o[1] * Math.PI) / 180), p = [[0, 0], [50, 0], [50, 60], [0, 60]].map(([x, y]) => [o[0] + x / K, o[1] + y / 110600]); return home + '#' + Buffer.from(JSON.stringify({ v: 1, p, s: ['rA', 'n', 'n', 'n'], r: [['A', 'Test road', 30, 1, 0, '', 'you', '']], u: 'condo', l: 0, h: null, a: 35, m: 50, d: null, t: [355, 10] })).toString('base64url') }
for (const [name, url, mbit, ms] of [['warm-up', link([100.5363, 13.7084]), 0, 0], ['home broadband 40 Mbit', link([100.5363, 13.7084]), 40, 40], ['phone signal 10 Mbit', link([100.5363, 13.7084]), 10, 100], ['empty first page, 10 Mbit', home, 10, 100], ['edge of the map data', link([100.9, 13.9]), 40, 40], ['outside the map data', link([100.3, 13.5]), 40, 40]]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(), bad = [], own = {}
  p.on('pageerror', (e) => bad.push('page error: ' + e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 160)))
  const d = await c.newCDPSession(p); await d.send('Network.enable'); const kind = {}
  d.on('Network.responseReceived', (e) => { if (e.response.url.startsWith(home)) kind[e.requestId] = e.response.url.includes('/tiles/') ? 'tiles' : /\.js/.test(e.response.url) ? 'code' : 'other' })
  d.on('Network.loadingFinished', (e) => { const k = kind[e.requestId]; if (k) own[k] = (own[k] ?? 0) + e.encodedDataLength / 1000 })
  if (mbit) await d.send('Network.emulateNetworkConditions', { offline: false, latency: ms, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 6e5 })
  const before = missed, t = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('.cards button strong, .examples, .lead .problem', { timeout: 25000 }); const first = Date.now() - t
  await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => bad.push('network never went quiet')); const all = Date.now() - t
  const seen = await p.evaluate(() => ({ big: document.querySelector('.big')?.firstChild?.textContent, zone: document.querySelector('.zone')?.textContent.slice(0, 45) }))
  if (name !== 'warm-up') console.log(`${name}: usable after ${first} ms, all quiet ${all} ms | kB ${Object.entries(own).map(([k, v]) => k + ' ' + Math.round(v)).join(', ')} | missing files answered with home page: ${missed - before} | ${seen.big} m², ${seen.zone} | problems ${bad.length ? JSON.stringify([...new Set(bad)]) : 'none'}`)
  await c.close()
}
await b.close(); s.close()
