/** Loads the small map tiles made by data/build_tiles.py (buildings, roads, rail, water, parks). */
import type { Pt } from '../rules/geom'
import type { StripId } from '../rules/types'
import { toLocal, toLonLat, type LonLat } from './project'

export interface RoadName {
  th: string; en: string
  /** Lower end of the width band in the plan's road lists, or 0 if the road is not named there. */
  band: number
  /** True when this exact stretch was checked against the "from ... to ..." in the list. */
  sure: boolean
  strip: StripId | null; green: boolean
  from: string; to: string; ref: string
}
export interface Tile {
  /** West, south, east and north edge, in local metres. */
  box: [number, number, number, number]
  roads: { width: number; high: boolean; name: RoadName | null; line: Pt[] }[]
  rail: Pt[][]
  water: { river: boolean; ring: Pt[] }[]
  canals: Pt[][]
  green: Pt[][]
  /** Corner counts, heights in metres (0 = unknown) and height sources, one per building; then all corners in a row. */
  count: Uint8Array; height: Float32Array; source: Uint8Array; corners: Float32Array
}

const Z = 16, N = 2 ** Z
export const tileX = (lon: number) => Math.floor(((lon + 180) / 360) * N)
export const tileY = (lat: number) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N)
const west = (x: number) => (x / N) * 360 - 180
const south = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / N))) * 180) / Math.PI

const cache = new Map<string, Promise<ArrayBuffer | null>>()
const fetchTile = (x: number, y: number): Promise<ArrayBuffer | null> => {
  const k = `${x}/${y}`
  let p = cache.get(k)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}tiles/${k}.bin`).then(async (r) => {
      // A missing tile (outside Bangkok) can come back as an HTML page, so check the type too.
      if (!r.ok || r.headers.get('content-type')?.includes('html')) return null
      return r.arrayBuffer()
    })
    p.catch(() => cache.delete(k))
    cache.set(k, p)
  }
  return p
}

const parse = (buf: ArrayBuffer, x: number, y: number, o: LonLat): Tile => {
  const v = new DataView(buf)
  const jl = v.getUint32(0, true)
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl)))
  // Local position of the tile's south-west corner, and metres per millionth of a degree.
  const [ox, oy] = toLocal(o, west(x), south(y))
  const [px, py] = toLocal(o, west(x) + 1e-3, south(y) + 1e-3)
  const kx = (px - ox) / 1000, ky = (py - oy) / 1000
  const line = (a: number[], from: number): Pt[] => {
    const out: Pt[] = []
    let cx = 0, cy = 0
    for (let i = from; i < a.length; i += 2) { cx += a[i]; cy += a[i + 1]; out.push([ox + cx * kx, oy + cy * ky]) }
    return out
  }
  const names: RoadName[] = j.n.map((n: [string, string, number, number, string, number, string, string, string]) => {
    // Without an English name the text came out of the PDF with vowels missing, so we don't show it.
    const nice = (s: string) => { const [th, en] = s.split('|'); return en || (th === 'ถนนพระรามที่ 3' ? 'Rama III Road' : '') }
    return { th: n[0], en: n[1], band: n[2], sure: !!n[3], strip: (n[4] || null) as StripId | null, green: !!n[5], from: nice(n[6]), to: nice(n[7]), ref: n[8] }
  })
  let p = 4 + jl
  const n = v.getUint32(p, true); p += 4
  const count = new Uint8Array(buf, p, n); p += n + (n % 2)
  const height = new Float32Array(n), source = new Uint8Array(n)
  let total = 0
  for (let i = 0; i < n; i++, p += 2) { const h = v.getUint16(p, true); height[i] = (h & 0x3fff) / 10; source[i] = h >> 14; total += count[i] }
  const corners = new Float32Array(total * 2)
  for (let i = 0; i < total * 2; i += 2, p += 4) { corners[i] = ox + v.getInt16(p, true) * kx; corners[i + 1] = oy + v.getInt16(p + 2, true) * ky }
  return {
    box: [ox, oy, ...toLocal(o, west(x + 1), south(y - 1))],
    roads: j.r.map((r: number[]) => ({ width: r[0], high: !!r[1], name: r[2] < 0 ? null : names[r[2]], line: line(r, 3) })),
    rail: j.l.map((r: number[]) => line(r, 0)), canals: j.c.map((r: number[]) => line(r, 0)), green: j.g.map((r: number[]) => line(r, 0)),
    water: j.w.map((r: number[]) => ({ river: !!r[0], ring: line(r, 1) })),
    count, height, source, corners,
  }
}

/** Tiles touching a circle around a local point, nearest first. */
export const tilesAround = (o: LonLat, c: Pt, radius: number): { x: number; y: number }[] => {
  const [w, s] = toLonLat(o, [c[0] - radius, c[1] - radius]), [e, n] = toLonLat(o, [c[0] + radius, c[1] + radius])
  const out: { x: number; y: number; d: number }[] = []
  for (let x = tileX(w); x <= tileX(e); x++) for (let y = tileY(n); y <= tileY(s); y++) {
    const a = toLocal(o, west(x), south(y)), b = toLocal(o, west(x + 1), south(y - 1))
    const dx = Math.max(a[0] - c[0], 0, c[0] - b[0]), dy = Math.max(a[1] - c[1], 0, c[1] - b[1])
    const d = Math.hypot(dx, dy)
    if (d <= radius) out.push({ x, y, d: Math.hypot((a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1]) })
  }
  return out.sort((p, q) => p.d - q.d)
}
export const loadTile = async (x: number, y: number, o: LonLat): Promise<Tile | null> => {
  const b = await fetchTile(x, y)
  return b && parse(b, x, y, o)
}
