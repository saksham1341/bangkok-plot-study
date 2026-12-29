/** Rivers, ponds and parks from the map tiles must be drawn whichever way round their outline runs. */
// @ts-expect-error The project has no Node type definitions; Vitest runs in Node.
import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { ringArea, type Pt, type Ring } from '../src/rules/geom'
import { Tris } from '../src/scene/meshes'

/** Area of the drawn triangles, seen from above. */
const drawn = (t: Tris) => { let a = 0; for (let i = 0; i < t.p.length; i += 9) { const [x0, , z0, x1, , z1, x2, , z2] = t.p.slice(i, i + 9); a += Math.abs((x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0)) / 2 } return a }
const upward = (t: Tris) => { for (let i = 0; i < t.p.length; i += 9) { const [x0, , z0, x1, , z1, x2, , z2] = t.p.slice(i, i + 9); if ((x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0) > 1e-9) return false } return true }
const box = (a: number, b: number): Ring => [[a, a], [b, a], [b, b], [a, b]]
afterEach(() => vi.unstubAllGlobals())

it('draws a clockwise outline, facing up', () => {
  for (const r of [box(0, 10), [...box(0, 10)].reverse()] as Ring[]) { const t = new Tris(); t.ground(r, 0); expect(drawn(t)).toBeCloseTo(100); expect(upward(t)).toBe(true) }
})
it('still leaves real holes open', () => { const t = new Tris(); t.flat([box(0, 10), [...box(3, 7)].reverse()], 0); expect(drawn(t)).toBeCloseTo(84) })
it('draws the whole Chao Phraya, and every pond and park, near the Rama III example', async () => {
  vi.stubGlobal('fetch', async (u: string) => { const b = readFileSync(`public/${u.slice(u.indexOf('tiles/'))}`); return new Response(b, { headers: { 'content-type': 'application/octet-stream' } }) })
  const { loadTile, tilesAround } = await import('../src/data/tiles')
  const o = { lon: 100.5495, lat: 13.6823 }
  let river = 0, clockwise = 0, want = 0, got = 0
  for (const { x, y } of tilesAround(o, [0, 0], 900)) {
    const tile = (await loadTile(x, y, o))!
    for (const [ring, isRiver] of [...tile.water.map((w) => [w.ring, w.river]), ...tile.green.map((g) => [g, false])] as [Pt[], boolean][]) {
      const r = ring.slice(0, -1), t = new Tris(); t.ground(r, 0)
      want += Math.abs(ringArea(r)); got += drawn(t); if (isRiver) river += drawn(t); if (ringArea(r) < 0) clockwise++
    }
  }
  expect(clockwise).toBeGreaterThan(5)
  expect(river).toBeGreaterThan(200_000)
  expect(got / want).toBeCloseTo(1, 2)
})
