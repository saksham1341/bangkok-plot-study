/**
 * Turns flat shapes (x east, y north, metres) into 3D triangles.
 * Three.js has y pointing up, so a map point (x, y) at height z becomes (x, z, -y).
 */
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three'
import { ccw, parts, subtract, type Pt, type Ring, type Shape } from '../rules/geom'
import type { Slice } from '../rules/types'
import type { Tile } from '../data/tiles'

export class Tris {
  p: number[] = []
  c: number[] = []
  constructor(private coloured = false) {}
  v(x: number, y: number, z: number, shade = 1) { this.p.push(x, z, -y); if (this.coloured) this.c.push(shade, shade, shade) }
  /** Flat face at height z, looking up (or down). */
  flat(s: Shape, z: number, up = true, shade = 1) {
    for (const part of parts(s)) {
      const v = part.map((r) => r.map(([x, y]) => new Vector2(x, y)))
      const all = v.flat()
      for (const [a, b, c] of ShapeUtils.triangulateShape(v[0], v.slice(1)))
        for (const i of up ? [a, b, c] : [a, c, b]) this.v(all[i].x, all[i].y, z, shade)
    }
  }
  /**
   * One outer outline from the map tiles, such as a river, pond or park. The tiles hold only outer outlines, and
   * about half run clockwise, which `flat` would take for a hole. So turn those round first.
   */
  ground(r: Ring, z: number) { if (r.length > 2) this.flat([ccw(r)], z) }
  /** Vertical faces round every ring. */
  walls(s: Shape, z0: number, z1: number, low = 1, high = 1) {
    for (const r of s) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length]
      this.v(a[0], a[1], z0, low); this.v(b[0], b[1], z0, low); this.v(b[0], b[1], z1, high)
      this.v(a[0], a[1], z0, low); this.v(b[0], b[1], z1, high); this.v(a[0], a[1], z1, high)
    }
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3))
    if (this.coloured) g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3))
    g.computeVertexNormals()
    return g
  }
}
export const lineGeometry = (p: number[]): BufferGeometry => {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  return g
}
const ringLines = (out: number[], r: Ring, z: number) => {
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; out.push(a[0], z, -a[1], b[0], z, -b[1]) }
}

/** The allowed space as one glass block: outer walls, terraces where it steps back, and outlines at each step. */
export const envelopeGeometry = (slices: Slice[], every = 1): { faces: BufferGeometry; lines: BufferGeometry } => {
  const t = new Tris()
  const lines: number[] = []
  // Floors with the same shape are drawn as one block.
  let from = 0, drawn = -100
  // A line at every step would be a blur on a tall shape, so keep them well apart.
  const gap = Math.max(12, (slices.at(-1)?.top ?? 0) / 14)
  slices.forEach((s, i) => {
    const next = slices[i + 1]
    // While dragging, `every` groups floors to stay quick; each group is drawn with its smallest (top) floor.
    if (next && (Math.abs(next.area - s.area) < 0.05 || (i + 1) % every)) return
    t.walls(s.shape, slices[from].bottom, s.top)
    t.flat(next ? subtract(s.shape, next.shape) : s.shape, s.top)
    for (const r of s.shape) {
      if (!next || s.top - drawn >= gap) ringLines(lines, r, s.top)
      if (from === 0) ringLines(lines, r, 0.15)
      if (from === 0 || !next) for (let k = 0; k < r.length; k++) if (isCorner(r, k)) lines.push(r[k][0], slices[from].bottom, -r[k][1], r[k][0], s.top, -r[k][1])
    }
    if (s.top - drawn >= gap) drawn = s.top
    from = i + 1
  })
  return { faces: t.geometry(), lines: lineGeometry(lines) }
}
/** Only mark real corners, not the many small steps of a rounded end. */
const isCorner = (r: Ring, k: number) => {
  const a = r[(k + r.length - 1) % r.length], b = r[k], c = r[(k + 1) % r.length]
  const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
  return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 0.35
}

/** A road or railway drawn as a flat band of a given width. */
export const band = (t: Tris, line: Pt[], width: number, z: number) => {
  const h = width / 2
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.01) continue
    const nx = (-(b[1] - a[1]) / l) * h, ny = ((b[0] - a[0]) / l) * h
    t.v(a[0] - nx, a[1] - ny, z); t.v(b[0] - nx, b[1] - ny, z); t.v(b[0] + nx, b[1] + ny, z)
    t.v(a[0] - nx, a[1] - ny, z); t.v(b[0] + nx, b[1] + ny, z); t.v(a[0] + nx, a[1] + ny, z)
    // Fill the wedge at bends with a small six-sided patch.
    if (i + 2 < line.length) for (let k = 0; k < 6; k++) {
      const q = (k * Math.PI) / 3, w = ((k + 1) * Math.PI) / 3
      t.v(b[0], b[1], z); t.v(b[0] + h * Math.cos(q), b[1] + h * Math.sin(q), z); t.v(b[0] + h * Math.cos(w), b[1] + h * Math.sin(w), z)
    }
  }
}

export const UNKNOWN_HEIGHT = 5

/** All buildings of a tile in one mesh. `start` says where each building's triangles begin, so single ones can be hidden. */
export const buildingGeometry = (t: Tile): { geometry: BufferGeometry; edges: BufferGeometry; start: Uint32Array; hidden: Uint8Array; away: BufferAttribute } => {
  const n = t.count.length
  const start = new Uint32Array(n + 1)
  let tris = 0
  for (let i = 0; i < n; i++) { start[i] = tris * 3; tris += t.count[i] * 2 + Math.max(0, t.count[i] - 2) }
  start[n] = tris * 3
  const pos = new Float32Array(tris * 9), nor = new Float32Array(tris * 9), col = new Uint8Array(tris * 9)
  // Roof outlines, two points per side, in the same order as `corners`.
  const line = new Float32Array(t.corners.length * 3)
  let c = 0
  for (let i = 0; i < n; i++) {
    const m = t.count[i], h = t.height[i] || UNKNOWN_HEIGHT
    let k = start[i] * 3
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, shade: number) => {
      pos[k] = x; pos[k + 1] = z; pos[k + 2] = -y
      nor[k] = nx; nor[k + 1] = nz; nor[k + 2] = -ny
      col[k] = shade * warm; col[k + 1] = shade * mid; col[k + 2] = shade * cool; k += 3
    }
    // Darker near the ground: a cheap stand-in for the shade between buildings.
    const low = 168, high = Math.min(250, 216 + h * 0.6)
    // A slight difference from one building to the next, like card from different sheets.
    const v = Math.abs(Math.sin(t.corners[c] * 12.9898 + t.corners[c + 1] * 78.233) * 43758.5453) % 1, tone = 0.94 + v * 0.06, lean = ((v * 7) % 1) * 0.025
    const warm = tone, mid = tone * (1 - lean * 0.45), cool = tone * (1 - lean)
    const pts: Vector2[] = []
    for (let j = 0; j < m; j++) {
      const a = c + j * 2, b = c + ((j + 1) % m) * 2
      const ax = t.corners[a], ay = t.corners[a + 1], bx = t.corners[b], by = t.corners[b + 1]
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l
      put(ax, ay, 0, nx, ny, 0, low); put(bx, by, 0, nx, ny, 0, low); put(bx, by, h, nx, ny, 0, high)
      put(ax, ay, 0, nx, ny, 0, low); put(bx, by, h, nx, ny, 0, high); put(ax, ay, h, nx, ny, 0, high)
      line.set([ax, h + 0.05, -ay, bx, h + 0.05, -by], a * 3)
      pts.push(new Vector2(ax, ay))
    }
    for (const [p, q, r] of ShapeUtils.triangulateShape(pts, [])) {
      if (k >= start[i + 1] * 3) break
      for (const v of [p, q, r]) put(pts[v].x, pts[v].y, h, 0, 0, 1, high)
    }
    c += m * 2
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('normal', new BufferAttribute(nor, 3))
  g.setAttribute('color', new BufferAttribute(col, 3, true))
  // 0 = solid, 255 = not drawn, because it stands in front of the plot.
  const away = new BufferAttribute(new Uint8Array(tris * 3), 1, true)
  g.setAttribute('away', away)
  const edges = new BufferGeometry()
  edges.setAttribute('position', new BufferAttribute(line, 3))
  return { geometry: g, edges, start, hidden: new Uint8Array(n), away }
}
