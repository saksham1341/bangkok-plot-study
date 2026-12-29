/** Places the labels round the building: two columns beside it and one label above, never on top of each other. */
export interface Item { id: string; /** The spot it points at, in pixels. */ x: number; y: number; w: number; h: number; top?: boolean; /** Kept when there is no room for all. */ keep?: boolean }
export interface Box { x0: number; y0: number; x1: number; y1: number }
export type Spot = { x: number; y: number; side: 'left' | 'right' | 'top' }
const GAP = 8, REACH = 26

/**
 * `area` is the free part of the screen, `hub` the building and plot on it. `was` remembers each label's side,
 * so labels don't jump back and forth while the view turns. A label missing from the answer has no room.
 * `below`: on a narrow screen the side labels go under the plot, as there is no space beside it.
 */
export const arrange = (items: Item[], area: Box, hub: Box, was: Map<string, 'left' | 'right'>, below = false): Map<string, Spot> => {
  const out = new Map<string, Spot>(), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
  const seen = items.filter((i) => i.keep || (i.x > area.x0 - 40 && i.x < area.x1 + 40 && i.y > area.y0 - 60 && i.y < area.y1 + 60))
  const top = seen.find((i) => i.top)
  let lid: Box | null = null
  if (top) {
    const x = clamp(top.x - top.w / 2, area.x0, Math.max(area.x0, area.x1 - top.w)), y = clamp(top.y - top.h - REACH, area.y0, Math.max(area.y0, area.y1 - top.h))
    out.set(top.id, { x, y, side: 'top' }); lid = { x0: x, y0: y, x1: x + top.w, y1: y + top.h }
  }
  const mid = (hub.x0 + hub.x1) / 2, cols = { left: [] as Item[], right: [] as Item[] }
  const tall = (c: Item[]) => c.reduce((t, i) => t + i.h + GAP, -GAP)
  // Labels clearly on one side go first. One near the middle keeps its side, or takes the emptier one.
  const loose = Math.max(30, (hub.x1 - hub.x0) * 0.14), near = (i: Item) => Math.abs(i.x - mid) < loose
  for (const i of seen) if (i !== top && !near(i)) cols[i.x < mid ? 'left' : 'right'].push(i)
  for (const i of seen) if (i !== top && near(i)) cols[was.get(i.id) ?? (tall(cols.left) <= tall(cols.right) ? 'left' : 'right')].push(i)
  const place = (side: 'left' | 'right', i: Item) => (side === 'left' ? clamp(hub.x0 - REACH - i.w, area.x0, area.x1 - i.w) : clamp(hub.x1 + REACH, area.x0, Math.max(area.x0, area.x1 - i.w)))
  const under = (side: 'left' | 'right') => (lid && cols[side].some((i) => { const x = place(side, i); return x < lid!.x1 + GAP && x + i.w > lid!.x0 - GAP }) ? lid.y1 + GAP : area.y0)
  const from = (side: 'left' | 'right') => (below ? Math.max(under(side), Math.min(hub.y1 + 22, area.y1 - Math.max(tall(cols.left), tall(cols.right)))) : under(side))
  const room = (side: 'left' | 'right') => area.y1 - from(side)
  // The label above moves up when the ones beside the building need the space.
  if (top && lid && (['left', 'right'] as const).some((c) => tall(cols[c]) > room(c))) { lid = { ...lid, y0: area.y0, y1: area.y0 + top.h }; out.get(top.id)!.y = area.y0 }
  // Too many on one side: hand over the ones nearest the middle. Still too many: drop the ones that matter least, which come last.
  for (const [a, b] of [['left', 'right'], ['right', 'left']] as const) {
    while (cols[a].length > 1 && tall(cols[a]) > room(a)) {
      const near = [...cols[a]].sort((p, q) => Math.abs(p.x - mid) - Math.abs(q.x - mid))[0]
      if (tall([...cols[b], near]) > room(b)) break
      cols[a].splice(cols[a].indexOf(near), 1); cols[b].push(near)
    }
  }
  for (const side of ['left', 'right'] as const) {
    const c = cols[side]
    while (c.length && tall(c) > room(side)) { const k = [...c].reverse().find((i) => !i.keep); if (!k) break; c.splice(c.indexOf(k), 1) }
    c.sort((p, q) => p.y - q.y || (p.id < q.id ? -1 : 1))
    let y = from(side)
    const ys = c.map((i) => { const at = Math.max(y, i.y - i.h / 2); y = at + i.h + GAP; return at })
    let end = area.y1
    for (let k = c.length - 1; k >= 0; k--) { ys[k] = Math.max(from(side), Math.min(ys[k], end - c[k].h)); end = ys[k] - GAP }
    c.forEach((i, k) => { was.set(i.id, side); out.set(i.id, { x: place(side, i), y: ys[k], side }) })
  }
  // On a narrow screen the two columns can meet. Then stack them all as one, under the plot if they fit there.
  const side = [...out].filter(([id]) => id !== top?.id), size = new Map(seen.map((i) => [i.id, i]))
  const meet = side.some(([a, p], k) => side.slice(k + 1).some(([b, q]) => p.x < q.x + size.get(b)!.w && q.x < p.x + size.get(a)!.w && p.y < q.y + size.get(b)!.h && q.y < p.y + size.get(a)!.h))
  if (meet) {
    if (top && lid) { lid = { ...lid, y0: area.y0, y1: area.y0 + top.h }; out.get(top.id)!.y = area.y0 }
    const order = side.sort((a, b) => a[1].y - b[1].y), need = tall(order.map(([id]) => size.get(id)!)), first = lid ? lid.y1 + GAP : area.y0
    let y = Math.max(first, Math.min(hub.y1 + 22, area.y1 - need))
    for (const [id, p] of order) { const h = size.get(id)!.h; if (y + h > area.y1 && !size.get(id)!.keep) out.delete(id); else { p.y = y; y += h + GAP } }
  }
  return out
}
