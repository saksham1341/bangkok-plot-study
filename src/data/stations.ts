import { distToSegment, type Pt } from '../rules/geom'
import type { Site } from '../rules/types'
import { toLocal, type LonLat } from './project'

export interface Station { th: string; en: string; ref: string; c: [number, number]; p: [number, number][][] }
let all: Promise<Station[]> | null = null
export const loadStations = (): Promise<Station[]> => (all ??= fetch(`${import.meta.env.BASE_URL}stations.json`).then((r) => r.json()))

/** Nearest station, measured to its platform where the platform is mapped, otherwise to its centre point. */
export const nearestStation = (stations: Station[], o: LonLat, plot: Pt[]): (NonNullable<Site['station']> & { platform: boolean }) | null => {
  let best: (NonNullable<Site['station']> & { platform: boolean }) | null = null
  for (const s of stations) {
    const c = toLocal(o, ...s.c)
    if (Math.hypot(c[0] - plot[0][0], c[1] - plot[0][1]) > 6000) continue
    const shapes = s.p.length ? s.p.map((r) => r.map((q) => toLocal(o, ...q))) : [[c]]
    const to = (p: Pt) => Math.min(...shapes.map((r) => (r.length === 1 ? Math.hypot(r[0][0] - p[0], r[0][1] - p[1]) : Math.min(...r.slice(1).map((q, i) => distToSegment(p, r[i], q))))))
    const d = plot.map(to)
    // Sides can pass closer to a platform than any corner does.
    const mid = plot.map((p, i) => { const q = plot[(i + 1) % plot.length]; return Math.min(...shapes.flat().map((v) => distToSegment(v, p, q))) })
    const near = Math.min(...d, ...mid), far = Math.max(...d)
    if (!best || near < best.near) best = { name: s.en || s.th, near, far, platform: s.p.length > 0 }
  }
  return best
}
