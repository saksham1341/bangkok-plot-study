/** Draws a design: walls with windows, terraces and roof, and the ground around it. */
import * as THREE from 'three'
import { inset, parts, pointInShape, bounds, subtract, type Pt, type Shape } from '../rules/geom'
import type { Design, Floor, Use } from '../rules/types'
import { Tris } from './meshes'

const LOOK: Record<Use, { wall: string; glass: string; frame: string }> = {
  condo: { wall: '#f4eee3', glass: '#7fa3ad', frame: '#d9cfbd' },
  office: { wall: '#d5e0e2', glass: '#5f8f9c', frame: '#eef4f4' },
  hotel: { wall: '#efdfc8', glass: '#6d8a8c', frame: '#c9a878' },
}
const BAY = 3.4

const wallTexture = (paint: (c: CanvasRenderingContext2D, s: number) => void) => {
  const s = 128, el = document.createElement('canvas')
  el.width = el.height = s
  paint(el.getContext('2d')!, s)
  const t = new THREE.CanvasTexture(el)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const facade = (use: Use) => wallTexture((c, s) => {
  const l = LOOK[use]
  c.fillStyle = l.wall; c.fillRect(0, 0, s, s)
  c.fillStyle = l.glass
  if (use === 'office') { c.fillRect(0, s * 0.16, s, s * 0.7); c.fillStyle = l.frame; c.fillRect(0, 0, s * 0.05, s); c.fillRect(s * 0.5, 0, s * 0.03, s) }
  else {
    c.fillRect(s * 0.12, s * 0.2, s * 0.52, s * 0.66); c.fillRect(s * 0.74, s * 0.2, s * 0.16, s * 0.4)
    c.fillStyle = l.frame; c.fillRect(s * 0.37, s * 0.2, s * 0.025, s * 0.66); c.fillRect(s * 0.06, s * 0.66, s * 0.64, s * 0.05)
  }
  c.fillStyle = '#ffffff'; c.fillRect(0, s * 0.94, s, s * 0.06)
})
const garage = () => wallTexture((c, s) => {
  c.fillStyle = '#c9cfcc'; c.fillRect(0, 0, s, s)
  c.fillStyle = '#7b8684'; for (let k = 0; k < 6; k++) c.fillRect(0, s * (0.14 + k * 0.125), s, s * 0.05)
  c.fillStyle = '#eef1ef'; c.fillRect(0, s * 0.94, s, s * 0.06)
})
const shopfront = () => wallTexture((c, s) => {
  c.fillStyle = '#4f6e74'; c.fillRect(0, 0, s, s)
  c.fillStyle = '#e8ece9'; c.fillRect(0, 0, s * 0.04, s); c.fillRect(s * 0.5, 0, s * 0.03, s); c.fillRect(0, s * 0.88, s, s * 0.12)
})

/** Walls whose pattern repeats every bay along and once per floor up. */
class Walls {
  p: number[] = []; uv: number[] = []; n: number[] = []
  add(s: Shape, z0: number, z1: number) {
    for (const r of s) {
      let run = 0
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (l < 1e-6) return
        const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l
        // Long straight walls get a whole number of bays; the small pieces of a curve share one running count.
        const whole = l > BAY * 1.5, u0 = whole ? 0 : run / BAY, u1 = whole ? Math.round(l / BAY) : (run + l) / BAY
        run += l
        const put = (q: Pt, z: number, u: number, v: number) => { this.p.push(q[0], z, -q[1]); this.uv.push(u, v); this.n.push(nx, 0, -ny) }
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
let mats: { walls: Record<Use, THREE.Material>; parking: THREE.Material; lobby: THREE.Material; roof: THREE.Material; terrace: THREE.Material; plant: THREE.Material; road: THREE.Material; leaf: THREE.Material; trunk: THREE.Material; mark: THREE.Material } | null = null
const materials = () => (mats ??= {
  walls: { condo: new THREE.MeshLambertMaterial({ map: facade('condo') }), office: new THREE.MeshLambertMaterial({ map: facade('office') }), hotel: new THREE.MeshLambertMaterial({ map: facade('hotel') }) },
  parking: new THREE.MeshLambertMaterial({ map: garage() }), lobby: new THREE.MeshLambertMaterial({ map: shopfront() }),
  roof: flat(0xe6e9e5), terrace: flat(0xb9cfa8), plant: flat(0xa9c795), road: flat(0xc3c9c8), leaf: new THREE.MeshLambertMaterial({ color: 0x6f9a68, flatShading: true }), trunk: flat(0x8a7560), mark: flat(0x0f5c5c),
})

export const drawDesign = (group: THREE.Group, d: Design, use: Use) => {
  const m = materials()
  const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, name: string, cast = true) => {
    if (!g.getAttribute('position')?.count) return
    const o = new THREE.Mesh(g, mat)
    o.name = name; o.castShadow = cast; o.receiveShadow = true
    group.add(o)
  }
  const walls: Record<Floor['use'], Walls> = { main: new Walls(), parking: new Walls(), lobby: new Walls() }
  const roof = new Tris(), terrace = new Tris()
  d.floors.forEach((f, i) => {
    walls[f.use].add(f.shape, f.bottom, f.top)
    const next = d.floors[i + 1]
    if (!next) roof.flat(f.shape, f.top)
    else if (next.shape !== f.shape && Math.abs(next.area - f.area) > 0.05) terrace.flat(subtract(f.shape, next.shape), f.top + 0.02)
    // Towers of different heights: the lower roof is caught by the line above.
  })
  if (d.roofRoom) { roof.walls([d.roofRoom.ring], d.roofRoom.bottom, d.roofRoom.top); roof.flat([d.roofRoom.ring], d.roofRoom.top) }
  mesh(walls.main.geometry(), m.walls[use], 'floors'); mesh(walls.parking.geometry(), m.parking, 'parking'); mesh(walls.lobby.geometry(), m.lobby, 'entrance floor')
  mesh(roof.geometry(), m.roof, 'roof'); mesh(terrace.geometry(), m.terrace, 'terraces')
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
