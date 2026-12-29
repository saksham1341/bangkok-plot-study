/** What to call a design. Taken from the finished building, so the name always matches the picture. */
import { pointInShape, ringArea, type Pt, type Ring } from '../rules/geom'
import { ASSUME, TALL } from '../rules/law'
import type { Design, DesignShape, Study } from '../rules/types'

export const blocksOf = (d: Design) => d.footprint.length

/**
 * How much of its ground floor the most stepped block still has three quarters of the way up: 1 = straight, 0.5 = half as big.
 * Each block is measured by its outer walls, so an inner court, or one block ending lower than another, doesn't count.
 * A trim on the last few floors doesn't count either: from the street that still looks like a straight tower.
 */
export const taper = (d: Design): number => Math.min(...d.footprint.map((base) => {
  const sizes = d.floors.map((f) => f.shape.filter((r) => ringArea(r) > 0 && pointInShape(middle(r), [base])).reduce((t, r) => t + ringArea(r), 0)).filter((a) => a > 0)
  return sizes.length < 3 ? 1 : sizes[Math.floor(0.75 * (sizes.length - 1))] / sizes[0]
}))
const middle = (r: Ring): Pt => [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length]

/** "Stepped" only if a block clearly gets smaller as it rises. Otherwise it is straight blocks fitted to the plot's outline. */
export const STEPS_BACK = 0.85
export const nameOf = (shape: DesignShape, d: Design | null): string => {
  if (shape === 'slab') return 'Slab'
  if (shape === 'tower') return d && d.height < TALL.height ? 'Compact' : 'Tower'
  return !d || taper(d) <= STEPS_BACK ? 'Stepped' : 'Fitted'
}

/** Narrow side of the tallest block, on its top floor. */
const thinnest = (d: Design): number => {
  const r = d.floors[d.floors.length - 1].shape[0]
  return Math.min(...r.map((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) }))
}

/** Why a design stays well below the most the rules allow, in plain words. Null if it gets close. */
export const whyLess = (d: Design, study: Study): string | null => {
  const best = study.best
  if (!best || d.floorArea >= 0.97 * best.maxFloorArea) return null
  const used = `Uses ${Math.round((100 * d.floorArea) / best.maxFloorArea)}% of the most the rules allow. `
  if (best.id === 'tall' && d.cls !== 'tall')
    return `${used}To go bigger it must follow the rules for tall buildings: 6 m of clear road all round and a 12 m way in. We found no larger version of this shape that has room for both on this plot.`
  if (d.shape === 'stepped') return `${used}The rest is lost to courts for daylight, planting and the fire road.`
  const why = [`Every floor is a ${d.shape === 'slab' ? 'long, narrow' : 'plain'} rectangle, so some of the allowed ground stays empty.`]
  if (blocksOf(d) > 1) why.push('Separate blocks also need clear ground between them.')
  if (thinnest(d) * ASSUME.slender <= d.height + 4) why.push(`We also stop a block at ${ASSUME.slender} times its narrow side, our own limit for a sensible tower.`)
  return used + why.join(' ')
}
