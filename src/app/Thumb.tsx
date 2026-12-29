/** Small pictures made from the real shapes: a design seen from the air, and the outline of a plot. */
import { useMemo } from 'react'
import type { Pt } from '../rules/geom'
import type { Design } from '../rules/types'

const TILT = 0.55
/** Turn the picture so the long way of the building runs across it, a little to one side. */
const turnFor = (d: Design): number => {
  const p = d.footprint.flat(), n = p.length, mx = p.reduce((t, q) => t + q[0], 0) / n, my = p.reduce((t, q) => t + q[1], 0) / n
  let xx = 0, yy = 0, xy = 0
  for (const q of p) { xx += (q[0] - mx) ** 2; yy += (q[1] - my) ** 2; xy += (q[0] - mx) * (q[1] - my) }
  return 0.42 - Math.atan2(2 * xy, xx - yy) / 2
}
export const DesignThumb = ({ design: d }: { design: Design | null }) => {
  const art = useMemo(() => {
    if (!d) return null
    const turn = turnFor(d), c = Math.cos(turn), s = Math.sin(turn), see = (p: Pt, z: number): Pt => [p[0] * c - p[1] * s, -(p[0] * s + p[1] * c) * TILT - z * 0.6]
    const faces: { p: Pt[]; k: string; z: number; near: number }[] = []
    let from = 0
    d.floors.forEach((f, i) => {
      const next = d.floors[i + 1]
      if (next && next.use === f.use && next.shape.length === f.shape.length && Math.abs(next.area - f.area) < 0.5) return
      const z0 = d.floors[from].bottom, z1 = f.top
      for (const r of f.shape) {
        const depth = (p: Pt) => p[0] * s + p[1] * c, near = -r.reduce((t, p) => t + depth(p), 0) / r.length
        r.forEach((a, j) => {
          const b = r[(j + 1) % r.length], nx = b[1] - a[1], ny = -(b[0] - a[0])
          // Only walls that face the viewer.
          if (nx * s + ny * c < 0) faces.push({ p: [see(a, z0), see(b, z0), see(b, z1), see(a, z1)], k: `${nx * c - ny * s > 0 ? 'right' : 'left'} ${f.use}`, z: z0, near: near - 0.001 })
        })
        faces.push({ p: r.map((p) => see(p, z1)), k: 'top', z: z0, near })
      }
      from = i + 1
    })
    faces.sort((a, b) => a.z - b.z || a.near - b.near || (a.k === 'top' ? 1 : 0) - (b.k === 'top' ? 1 : 0))
    return faces
  }, [d])
  if (!art) return <svg className="thumb" viewBox="0 0 10 10" aria-hidden="true" />
  return <svg className="thumb" viewBox={frame(art.flatMap((f) => f.p))} aria-hidden="true">{art.map((f, i) => <path key={i} className={f.k} d={`M${f.p.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`} />)}</svg>
}
const frame = (p: Pt[]) => {
  const x = p.map((q) => q[0]), y = p.map((q) => q[1]), x0 = Math.min(...x), y0 = Math.min(...y), w = Math.max(...x) - x0, h = Math.max(...y) - y0, m = Math.max(w, h) * 0.04
  return `${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m}`
}
export const PlotThumb = ({ corners }: { corners: [number, number][] }) => { const p = corners.map(([x, y]): Pt => [x * 97200, -y * 100000]); return <svg className="thumb plot" viewBox={frame(p)} aria-hidden="true"><path d={`M${p.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`} /></svg> }
