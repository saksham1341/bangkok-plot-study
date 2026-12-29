/** Buildings between the viewer and the plot must be found, and only those. */
import { expect, test } from 'vitest'
import { bounds, pointInShape, type Pt } from '../src/rules/geom'
import { crosses, hides, marks, type Spot3, type Tall } from '../src/scene/sight'

const tall = (ring: Pt[], h: number): Tall => { const b = bounds([ring]); return { i: 0, ring, box: [b[0], b[1], b[2], b[3]], h } }
const box = (x: number, y: number, w: number, d: number): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]
const PLOT = box(0, 0, 50, 60), EYE: Spot3 = [25, -300, 150]

test('a tower in front hides the plot; one behind, beside or below the line of sight does not', () => {
  const m = marks(PLOT, 90), share = (r: Pt[], h: number) => hides(EYE, m, tall(r, h))
  expect(share(box(0, -80, 50, 30), 120)).toBeGreaterThan(0.8)
  expect(share(box(0, 90, 50, 30), 120)).toBe(0)
  expect(share(box(120, -80, 50, 30), 120)).toBe(0)
  expect(share(box(0, -250, 50, 30), 20)).toBe(0)
})
test('a viewer inside a building is not stuck behind its walls', () => expect(hides([25, -100, 30], marks(PLOT, 90), tall(box(0, -120, 50, 40), 100))).toBeGreaterThan(0.9))
test('agrees with walking along the line in small steps, for 4,000 odd shapes', () => {
  let seed = 5, wrong = 0, through = 0; const r = (a: number, b: number) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a)
  for (let k = 0; k < 4000; k++) {
    const n = 3 + Math.floor(r(0, 6)), ring = Array.from({ length: n }, (_, i): Pt => { const a = (i / n) * 2 * Math.PI, l = r(8, 40); return [l * Math.cos(a), l * Math.sin(a)] }), t = tall(ring, r(20, 100))
    const a: Spot3 = [r(-90, 90), r(-90, 90), r(0, 150)], b: Spot3 = [r(-90, 90), r(-90, 90), r(0, 120)]
    let deep = 0; for (let i = 0; i <= 600; i++) { const q = i / 600, p: Pt = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; if (a[2] + (b[2] - a[2]) * q < t.h && pointInShape(p, [ring])) deep++ }
    const got = crosses(a, b, t); if (got) through++
    // Lines that only graze a corner can go either way in the walk.
    if (deep > 2 && !got) wrong++; if (deep === 0 && got) { let close = 0; for (let i = 0; i <= 20000; i++) { const q = i / 20000; if (a[2] + (b[2] - a[2]) * q < t.h && pointInShape([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q], [ring])) { close = 1; break } } if (!close) wrong++ }
  }
  expect(through).toBeGreaterThan(400); expect(wrong).toBe(0)
})
