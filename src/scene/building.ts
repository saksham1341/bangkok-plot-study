/** Draws a design: walls with windows, terraces and roof, and the ground around it. */
import * as THREE from 'three'
import { inset, parts, pointInShape, bounds, subtract, type Pt, type Shape } from '../rules/geom'
import type { Design, Floor, Use } from '../rules/types'
import { Tris } from './meshes'

const LOOK: Record<Use, { wall: string; glass: [string, string]; frame: string; slab: string }> = {
  condo: { wall: '#efe7d9', glass: ['#8fb0ba', '#5d8592'], frame: '#c9bda8', slab: '#fffdf8' },
  office: { wall: '#c3d0d3', glass: ['#86aebb', '#4b7a89'], frame: '#e9f0f0', slab: '#f7fafa' },
  hotel: { wall: '#e8d5bb', glass: ['#86a2a3', '#547072'], frame: '#b8956a', slab: '#fff6e8' },
}
const BAY = 3.4
/** The window pattern covers this many bays and floors before it repeats, so no two neighbours look the same. */
const MANY = 4

const wallTexture = (size: number, paint: (c: CanvasRenderingContext2D, s: number) => void) => {
  const el = document.createElement('canvas')
  el.width = el.height = size
  paint(el.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(el)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
/** One window: glass that is darker at the top where the slab shades it, a lighter reflection, sometimes a blind. */
const pane = (c: CanvasRenderingContext2D, l: (typeof LOOK)[Use], x: number, y: number, w: number, h: number, k: number) => {
  const g = c.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, l.glass[1]); g.addColorStop(0.35, l.glass[k > 0.5 ? 0 : 1]); g.addColorStop(1, l.glass[0])
  c.fillStyle = g; c.fillRect(x, y, w, h)
  if (k > 0.72) { c.fillStyle = 'rgba(255,250,238,.5)'; c.fillRect(x, y, w, h * (0.25 + (k * 9) % 0.45)) }
  c.fillStyle = 'rgba(20,34,36,.3)'; c.fillRect(x, y, w, h * 0.09); c.fillRect(x, y, Math.max(1, w * 0.05), h)
}
const facade = (use: Use) => wallTexture(1024, (c, s) => {
  const l = LOOK[use], b = s / MANY
  c.fillStyle = l.wall; c.fillRect(0, 0, s, s)
  for (let i = 0; i < MANY; i++) for (let j = 0; j < MANY; j++) {
    const x = i * b, y = j * b, k = Math.abs(Math.sin(i * 12.9 + j * 78.2 + 3) * 43758.5) % 1, k2 = (k * 13) % 1
    if (use === 'office') {
      pane(c, l, x + b * 0.03, y + b * 0.14, b * 0.46, b * 0.76, k); pane(c, l, x + b * 0.52, y + b * 0.14, b * 0.46, b * 0.76, k2)
      c.fillStyle = l.frame; c.fillRect(x, y, b * 0.03, b); c.fillRect(x + b * 0.49, y + b * 0.1, b * 0.025, b)
    } else {
      // A wide opening with a balcony rail, and a narrow window beside it.
      pane(c, l, x + b * 0.09, y + b * 0.13, b * 0.56, b * 0.79, k); pane(c, l, x + b * 0.76, y + b * 0.2, b * 0.15, b * 0.5, k2)
      c.fillStyle = l.frame; c.fillRect(x + b * 0.36, y + b * 0.13, b * 0.02, b * 0.79)
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + b * 0.06, y + b * 0.6, b * 0.62, b * 0.32)
      c.fillStyle = l.frame; c.fillRect(x + b * 0.06, y + b * 0.58, b * 0.62, b * 0.03)
    }
    c.fillStyle = 'rgba(30,40,40,.22)'; c.fillRect(x, y, b, b * 0.035)
    c.fillStyle = l.slab; c.fillRect(x, y + b * 0.92, b, b * 0.08)
  }
})
const garage = () => wallTexture(128, (c, s) => {
  c.fillStyle = '#c9cfcc'; c.fillRect(0, 0, s, s)
  c.fillStyle = '#7b8684'; for (let k = 0; k < 6; k++) c.fillRect(0, s * (0.14 + k * 0.125), s, s * 0.05)
  c.fillStyle = '#eef1ef'; c.fillRect(0, s * 0.94, s, s * 0.06)
})
const shopfront = () => wallTexture(128, (c, s) => {
  c.fillStyle = '#4f6e74'; c.fillRect(0, 0, s, s)
  c.fillStyle = '#e8ece9'; c.fillRect(0, 0, s * 0.04, s); c.fillRect(s * 0.5, 0, s * 0.03, s); c.fillRect(0, s * 0.88, s, s * 0.12)
})

/** Walls whose pattern repeats every bay along and once per floor up. */
class Walls {
  p: number[] = []; uv: number[] = []; n: number[] = []
  constructor(private many = 1) {}
  add(s: Shape, z0: number, z1: number, level = 0) {
    for (const r of s) {
      let run = 0
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (l < 1e-6) return
        const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l
        // Long straight walls get a whole number of bays; the small pieces of a curve share one running count.
        const whole = l > BAY * 1.5, u0 = whole ? 0 : run / BAY, u1 = whole ? Math.round(l / BAY) : (run + l) / BAY
        run += l
        const put = (q: Pt, z: number, u: number, v: number) => { this.p.push(q[0], z, -q[1]); this.uv.push(u / this.many, (level + v) / this.many); this.n.push(nx, 0, -ny) }
        put(a, z0, u0, 0); put(b, z0, u1, 0); put(b, z1, u1, 1); put(a, z0, u0, 0); put(b, z1, u1, 1); put(a, z1, u0, 1)
      })
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    return g
  }
}

const flat = (color: number) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })
let mats: { walls: Record<Use, THREE.Material>; parking: THREE.Material; lobby: THREE.Material; roof: THREE.Material; terrace: THREE.Material; rim: THREE.Material; plant: THREE.Material; road: THREE.Material; leaf: THREE.Material; trunk: THREE.Material; mark: THREE.Material } | null = null
const materials = () => (mats ??= {
  walls: { condo: new THREE.MeshLambertMaterial({ map: facade('condo') }), office: new THREE.MeshLambertMaterial({ map: facade('office') }), hotel: new THREE.MeshLambertMaterial({ map: facade('hotel') }) },
  parking: new THREE.MeshLambertMaterial({ map: garage() }), lobby: new THREE.MeshLambertMaterial({ map: shopfront() }),
  roof: flat(0xd3d5ce), rim: flat(0xffffff), terrace: flat(0xa9c492), plant: flat(0x9fbf86), road: flat(0xc9c8c1), leaf: new THREE.MeshLambertMaterial({ color: 0x6b9a5f, flatShading: true }), trunk: flat(0x8a7560), mark: flat(0x0f5c5c),
})

/** Every surface a design can have, so the graphics card can get ready for them before the first one is drawn. */
export const designMaterials = (): THREE.Material[] => { const { walls, ...rest } = materials(); return [...Object.values(walls), ...Object.values(rest)] }

export const drawDesign = (group: THREE.Group, d: Design, use: Use) => {
  const m = materials()
  const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, name: string, cast = true) => {
    if (!g.getAttribute('position')?.count) return
    const o = new THREE.Mesh(g, mat)
    o.name = name; o.castShadow = cast; o.receiveShadow = true
    group.add(o)
  }
  const walls: Record<Floor['use'], Walls> = { main: new Walls(MANY), parking: new Walls(), lobby: new Walls() }
  const roof = new Tris(), terrace = new Tris(), rim = new Tris()
  d.floors.forEach((f, i) => {
    walls[f.use].add(f.shape, f.bottom, f.top, f.use === 'main' ? i % MANY : 0)
    const next = d.floors[i + 1]
    if (!next) { roof.flat(f.shape, f.top); rim.flat(subtract(f.shape, inset(f.shape, 0.55)), f.top + 0.05) }
    else if (next.shape !== f.shape && Math.abs(next.area - f.area) > 0.05) terrace.flat(subtract(f.shape, next.shape), f.top + 0.02)
    // Towers of different heights: the lower roof is caught by the line above.
  })
  if (d.roofRoom) { roof.walls([d.roofRoom.ring], d.roofRoom.bottom, d.roofRoom.top); roof.flat([d.roofRoom.ring], d.roofRoom.top) }
  mesh(walls.main.geometry(), m.walls[use], 'floors'); mesh(walls.parking.geometry(), m.parking, 'parking'); mesh(walls.lobby.geometry(), m.lobby, 'entrance floor')
  mesh(roof.geometry(), m.roof, 'roof'); mesh(terrace.geometry(), m.terrace, 'terraces'); mesh(rim.geometry(), m.rim, 'roof', false)
  if (d.roofSquare) { const t = new Tris(); t.flat(subtract([d.roofSquare], inset([d.roofSquare], 0.35)), d.height + 0.08); mesh(t.geometry(), m.mark, 'rescue area', false) }

  const road = new Tris(), plant = new Tris()
  road.flat(d.fireRoad, 0.42); if (d.drive) road.flat([d.drive], 0.46)
  plant.flat(d.planting, 0.38)
  mesh(road.geometry(), m.road, 'driveway', false); mesh(plant.geometry(), m.plant, 'planting', false)
  trees(group, d.planting, m)
}

/** Trees on the planted ground, on a loose grid. Just for looks; positions are not a planting plan. */
const trees = (group: THREE.Group, planting: Shape, m: ReturnType<typeof materials>) => {
  const spots: [number, number, number][] = []
  for (const part of parts(inset(planting, 1.1))) {
    const [x0, y0, x1, y1] = bounds(part)
    for (let x = Math.ceil(x0 / 5) * 5; x <= x1 && spots.length < 260; x += 5) for (let y = Math.ceil(y0 / 5) * 5; y <= y1; y += 5) {
      const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1, p: Pt = [x + (h - 0.5) * 2.4, y + (((h * 7) % 1) - 0.5) * 2.4]
      if (h > 0.12 && pointInShape(p, part)) spots.push([p[0], p[1], 0.75 + h * 0.6])
    }
  }
  if (!spots.length) return
  const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 1), m.leaf, spots.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 3, 5), m.trunk, spots.length)
  const q = new THREE.Matrix4()
  spots.forEach(([x, y, s], i) => {
    leaf.setMatrixAt(i, q.compose(new THREE.Vector3(x, 4.1 * s, -y), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.15, s)))
    trunk.setMatrixAt(i, q.compose(new THREE.Vector3(x, 1.4 * s, -y), new THREE.Quaternion(), new THREE.Vector3(s, s, s)))
  })
  leaf.castShadow = true; leaf.receiveShadow = true; leaf.name = 'trees'; trunk.name = 'trunks'
  group.add(leaf, trunk)
}
