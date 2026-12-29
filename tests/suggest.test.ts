/** The guess at which roads a drawn plot faces, on the real map tiles. */
// @ts-expect-error The project has no Node type definitions; Vitest runs in Node.
import { readFileSync } from 'node:fs'
import { beforeAll, expect, test, vi } from 'vitest'
import { EXAMPLES } from '../src/app/examples'
import type { Pt } from '../src/rules/geom'

let tiles: typeof import('../src/data/tiles'), look: typeof import('../src/data/suggest')
beforeAll(async () => {
  vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(`public/${u.slice(u.indexOf('tiles/'))}`), { headers: { 'content-type': 'application/octet-stream' } }))
  tiles = await import('../src/data/tiles'); look = await import('../src/data/suggest')
})
type At = { lon: number; lat: number }
const near = async (at: At) => (await Promise.all(tiles.tilesAround(at, [0, 0], 350).map(({ x, y }) => tiles.loadTile(x, y, at).catch(() => null)))).filter((t) => t !== null)
const faces = (r: ReturnType<typeof look.suggest>) => r.sides.map((s) => (s.kind === 'road' ? r.roads.find((q) => q.id === s.road)!.name : s.kind))
const ASOK: At = { lon: 100.5612, lat: 13.7381 }

test('a road that only passes one end of a side is not in front of it (Sukhumvit, from a plot on Asok Montri Road)', async () => {
  const t = await near(ASOK)
  for (const y of [-112, -106, -100, -94]) expect(faces(look.suggest([[-98, y], [-2, y - 14], [12, -45], [-30, -40], [-34, -75], [-92, -70]], t))).toEqual(['neighbour', 'Asok Montri Road', 'neighbour', 'neighbour', 'neighbour', 'neighbour'])
})
test('a corner plot still gets both roads, and a side drawn onto the road still counts', async () => {
  const t = await near(ASOK)
  // The corner north-west of the junction: one side along each road.
  const corner = faces(look.suggest([[-52, -127], [-22, -147], [0, -130], [13, -50], [-40, -50]], t))
  expect(corner).toContain('Sukhumvit Road'); expect(corner).toContain('Asok Montri Road')
  expect(faces(look.suggest([[-40, -120], [10, -130], [24, -45], [-30, -40]], t))[1]).toBe('Asok Montri Road')
})
test('the examples get their main roads on the right side', async () => {
  for (const e of EXAMPLES) {
    const at = { lon: e.corners[0][0], lat: e.corners[0][1] }, k = 111320, plot = e.corners.map(([x, y]): Pt => [(x - at.lon) * k * Math.cos((at.lat * Math.PI) / 180), (y - at.lat) * k * 0.9935]), got = faces(look.suggest(plot, await near(at)))
    e.sides.forEach((s, i) => { if (s.kind === 'road') expect([e.id, got[i]]).toEqual([e.id, e.roads.find((r) => r.id === s.road)!.name]); if (s.kind === 'river') expect(got[i]).toBe('river') })
  }
})
test('plots along real roads get a road in front, at every angle people draw', async () => {
  let seed = 11, n = 0, front = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const [lon, lat] of [[100.5612, 13.7381], [100.5305, 13.7285], [100.5359, 13.7084], [100.495, 13.722], [100.6, 13.73]]) {
    const t = await near({ lon, lat }), pieces = t.flatMap((x) => x.roads.filter((r) => !r.high).flatMap((r) => r.line.slice(1).map((b, i) => ({ r, a: r.line[i], b })))).filter((g) => Math.hypot(...g.a) < 220 && Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) > 25)
    for (let k = 0; k < 200; k++) {
      const g = pieces[Math.floor(rnd() * pieces.length)], f = Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]) + (rnd() - 0.5) * 0.4 + (rnd() < 0.5 ? Math.PI : 0), u = [Math.cos(f), Math.sin(f)], w = 20 + rnd() * 50, d = 20 + rnd() * 40, off = Math.max(g.r.width, g.r.name?.band ?? 0) / 2 + rnd() * 4
      const p = (a: number, b: number): Pt => [(g.a[0] + g.b[0]) / 2 + u[0] * a - u[1] * (off + b), (g.a[1] + g.b[1]) / 2 + u[1] * a + u[0] * (off + b)]
      n++; if (look.suggest([p(-w / 2, 0), p(w / 2, 0), p(w / 2, d), p(-w / 2, d)], t).sides[0].kind === 'road') front++
    }
  }
  expect(front / n).toBeGreaterThan(0.97)
})
