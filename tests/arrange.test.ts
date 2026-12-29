import { describe, expect, it } from 'vitest'
import { arrange, type Item } from '../src/app/arrange'

/** Small repeatable random numbers. */
const seeded = (n: number) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296 }
const hits = (a: { x: number; y: number }, i: Item, b: { x: number; y: number }, j: Item) => a.x < b.x + j.w - 0.01 && b.x < a.x + i.w - 0.01 && a.y < b.y + j.h - 0.01 && b.y < a.y + i.h - 0.01

describe('labels on the view', () => {
  for (const [name, W, H, wide, below] of [['laptop', 1366, 768, 330, false], ['phone', 375, 740, 170, false], ['phone, under the plot', 375, 740, 230, true]] as const) it(`never overlap and stay on the screen: ${name}`, () => {
    const r = seeded(7), area = { x0: 12, y0: 90, x1: W - 12, y1: H - 150 }
    for (let t = 0; t < 1500; t++) {
      const cx = W * (0.2 + 0.6 * r()), hw = W * (0.03 + 0.3 * r()), cy = H * (0.35 + 0.3 * r()), hh = H * (0.03 + 0.2 * r()), hub = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh }
      const items: Item[] = Array.from({ length: 1 + Math.floor(r() * 8) }, (_, k) => ({ id: `l${k}`, x: hub.x0 + r() * 2 * hw, y: hub.y0 + r() * 2 * hh, w: 90 + r() * (wide - 90), h: 34 + r() * 40, top: k === 0 }))
      const out = arrange(items, area, hub, new Map(), below), at = items.filter((i) => out.has(i.id))
      expect(at.length).toBeGreaterThan(0)
      at.forEach((i, k) => {
        const p = out.get(i.id)!
        expect(p.x).toBeGreaterThanOrEqual(area.x0 - 0.01); expect(p.x + i.w).toBeLessThanOrEqual(area.x1 + 0.01)
        expect(p.y).toBeGreaterThanOrEqual(area.y0 - 0.01); expect(p.y + i.h).toBeLessThanOrEqual(area.y1 + 0.01)
        at.slice(k + 1).forEach((j) => expect(hits(p, i, out.get(j.id)!, j), `${t}: ${i.id} on ${j.id}`).toBe(false))
      })
    }
  })
  it('shows all labels when there is room, and keeps the important one when there is not', () => {
    const items = Array.from({ length: 7 }, (_, k): Item => ({ id: `l${k}`, x: 600 + k * 20, y: 200 + k * 40, w: 200, h: 48 })), hub = { x0: 560, x1: 800, y0: 150, y1: 520 }
    expect(arrange(items, { x0: 12, y0: 90, x1: 1354, y1: 610 }, hub, new Map()).size).toBe(7)
    const tight = arrange(items.map((i) => ({ ...i, keep: i.id === 'l6' })), { x0: 12, y0: 90, x1: 1354, y1: 200 }, hub, new Map())
    expect(tight.has('l6')).toBe(true); expect(tight.size).toBeLessThan(7)
  })
})
