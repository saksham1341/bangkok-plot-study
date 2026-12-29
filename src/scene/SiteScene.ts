/** The 3D view. Plain Three.js: it is told what to show, and draws a frame only when something changed. */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { LonLat } from '../data/project'
import { loadTile, tilesAround, type Tile } from '../data/tiles'
import { bounds, pointInShape, segmentsTouch, type Pt, type Shape } from '../rules/geom'
import type { Design, Side, Slice, Use } from '../rules/types'
import { designMaterials, drawDesign } from './building'
import { cityTrees, groundShade, shadeMesh, makeSky, makeWater, crown, setTree, treeSpots, type Spot } from './city'
import { hides, marks, TALL, type Spot3, type Tall } from './sight'
import { band, buildingGeometry, envelopeGeometry, Tris } from './meshes'

export const COLOURS = {
  ground: 0xdadfda, road: 0xf8f8f5, high: 0xe6e6e0, rail: 0xc7ccca, park: 0xbfd0ab, building: 0xffffff, edge: 0x6d7c7a,
  plot: 0x0f5c5c, plotFill: 0xf6efe0, envelope: 0xf2a33a, envelopeLine: 0xb86f10,
}
export const SIDE_COLOURS: Record<Side['kind'], number> = { neighbour: 0x5d6b69, road: 0xd1495b, canal: 0x2f7f9d, river: 0x2f7f9d }

interface Loaded { tile: Tile; group: THREE.Group; buildings: ReturnType<typeof buildingGeometry> | null; tall: Tall[]; trees: { mesh: THREE.InstancedMesh; spots: Spot[]; gone: Set<number> } | null }
const VIEW = 700
/** The user's system asks for less movement. */
const STILL = matchMedia('(prefers-reduced-motion: reduce)')

export class SiteScene {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(38, 1, 1, 6000)
  readonly renderer: THREE.WebGLRenderer
  readonly controls: OrbitControls
  readonly sun = new THREE.DirectionalLight(0xfff7ea, 2.6)
  private fill = new THREE.HemisphereLight(0xe8f0fa, 0xc6c4ba, 1.45)
  private sky = makeSky()
  /** Meshes for the proposed design; also what the download contains. */
  readonly design = new THREE.Group()
  private city = new THREE.Group()
  private envelope = new THREE.Group()
  private ghost = new THREE.Group()
  private lit = new THREE.Group()
  private plotGroup = new THREE.Group()
  /** Buildings between the viewer and the plot, drawn as glass. */
  private glass = new THREE.Group()
  private fading = new Map<string, { of: NonNullable<Loaded['buildings']>; tall: Tall; now: number; to: number }>()
  private look = { again: true, last: 0, height: 60 }
  private tiles = new Map<string, Loaded>()
  private wanted = 0
  private plot: Pt[] = []
  private anchor: LonLat | null = null
  private dirty = true
  private flight: { t: number; from: THREE.Vector3; to: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3 } | null = null
  private raf = 0
  private shadows = true
  private rise = 1
  /** Size of the view, kept so that placing labels does not make the browser measure the page again. */
  private size: [number, number] = [1, 1]
  private shaded = 0
  private mats = {
    building: new THREE.MeshLambertMaterial({ color: COLOURS.building, vertexColors: true }),
    road: new THREE.MeshLambertMaterial({ color: COLOURS.road, side: THREE.DoubleSide }),
    high: new THREE.MeshLambertMaterial({ color: COLOURS.high, side: THREE.DoubleSide }),
    rail: new THREE.MeshLambertMaterial({ color: COLOURS.rail, side: THREE.DoubleSide }),
    water: makeWater(this.sky.uniforms.horizon),
    glass: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false }),
    glassLine: new THREE.LineBasicMaterial({ color: COLOURS.edge, transparent: true, opacity: 0.3, depthWrite: false }),
    edge: new THREE.LineBasicMaterial({ color: COLOURS.edge, transparent: true, opacity: 0.3 }),
    park: new THREE.MeshLambertMaterial({ color: COLOURS.park, side: THREE.DoubleSide }),
    plot: new THREE.MeshLambertMaterial({ color: COLOURS.plotFill, side: THREE.DoubleSide }),
    envelope: new THREE.MeshLambertMaterial({ color: COLOURS.envelope, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, emissive: COLOURS.envelope, emissiveIntensity: 0.35 }),
    envelopeLine: new THREE.LineBasicMaterial({ color: COLOURS.envelopeLine, transparent: true, opacity: 0.42 }),
    ghost: new THREE.MeshBasicMaterial({ color: 0xd1495b, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
    ghostLine: new THREE.LineBasicMaterial({ color: 0xd1495b, transparent: true, opacity: 0.75 }),
    lit: new THREE.MeshBasicMaterial({ color: 0xf2a33a, transparent: true, opacity: 0.6, depthTest: false }),
  }
  /** Called after each drawn frame, so the labels can follow the view. */
  onFrame: (() => void) | null = null
  /** False while the flat map is shown: nothing is drawn then. */
  private active = true
  /** Pixels covered by the bars at the top and bottom. */
  private safe = { top: 0, bottom: 0 }
  /** How far the picture is shifted now, in pixels. It glides to its new place, and stays put while a corner is held. */
  private shift = 0
  held = false
  private ray = new THREE.Raycaster()
  /** Milliseconds spent on recent frames, for the speed check. */
  frames: number[] = []

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    // Only useful while writing shaders, and it makes the page wait for the graphics card at the start.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.mats.building.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float away; varying float vAway;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAway = away;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAway;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vAway > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < vAway) discard;')
    }
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.scene.fog = new THREE.Fog(0xffffff, 520, 1450)
    host.appendChild(this.renderer.domElement)

    this.scene.add(this.sky.mesh, this.fill, this.sun, this.sun.target)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.radius = 2.2
    this.sun.shadow.normalBias = 0.6
    this.setSun(135, 50)

    const ground = new THREE.Mesh(new THREE.CircleGeometry(3000, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: COLOURS.ground }))
    ground.receiveShadow = true
    ground.position.y = -0.05
    this.scene.add(ground, this.city, this.plotGroup, this.envelope, this.ghost, this.design, this.lit, this.glass)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.12
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03
    this.controls.minDistance = 25
    this.controls.maxDistance = 1400
    this.controls.addEventListener('change', () => { this.dirty = true })
    this.controls.addEventListener('start', () => { this.flight = null })
    this.camera.position.set(120, 140, 180)
    const ro = new ResizeObserver(() => this.resize())
    ro.observe(host)
    this.stop = () => { cancelAnimationFrame(this.raf); ro.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.renderer.domElement.remove() }
    this.resize()
    this.warmUp()
    this.loop()
  }
  /**
   * The first time a surface is drawn, the graphics card needs up to a second to prepare for it, and the page would freeze.
   * So have it prepare everything in the background as soon as the page opens. Until then nothing is drawn, but the labels already follow.
   */
  private ready = false
  private warmUp() {
    const g = new THREE.Group(), shape = new THREE.BoxGeometry(1, 1, 1), n = shape.getAttribute('position').count, { edge, envelopeLine, ghostLine, glassLine, ...solid } = this.mats
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    for (const m of [...Object.values(solid), ...designMaterials(), edgeMaterial('road')]) g.add(new THREE.Mesh(shape, m))
    for (const m of [edge, envelopeLine, ghostLine, glassLine]) g.add(new THREE.LineSegments(shape, m))
    for (const m of designMaterials()) g.add(new THREE.InstancedMesh(shape, m, 1))
    const tree = cityTrees([[0, 0, 1]]), shade = shadeMesh(shape, new THREE.DataTexture(new Uint8Array(4), 1, 1))
    g.add(tree!, shade)
    this.scene.add(g)
    const done = () => { if (this.ready) return; this.ready = true; this.scene.remove(g); this.redraw(true) }
    this.renderer.compileAsync(this.scene, this.camera).then(done, done)
    this.scene.remove(g)
    setTimeout(done, 4000)
  }
  stop: () => void

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1
    this.size = [w, h]
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.setViewOffset(w, h, 0, this.shift, w, h)
    this.dirty = true
  }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    // Shift the picture so its middle is the middle of the free space between the bars.
    const off = (this.safe.bottom - this.safe.top) / 2 - this.shift
    if (off && !this.held) { this.shift += Math.abs(off) < 0.5 || STILL.matches || !this.ready ? off : off * 0.2; this.camera.setViewOffset(...this.size, 0, this.shift, ...this.size); this.dirty = true }
    if (this.flight) {
      const f = this.flight
      f.t = Math.min(1, f.t + 1 / 45)
      const e = 1 - (1 - f.t) ** 3
      this.camera.position.lerpVectors(f.from, f.to, e)
      this.controls.target.lerpVectors(f.a, f.b, e)
      if (f.t === 1) this.flight = null
      this.dirty = true
    }
    if (this.rise < 1) {
      this.rise = Math.min(1, this.rise + 1 / 32)
      this.design.scale.y = Math.max(0.01, 1 - (1 - this.rise) ** 3)
      this.redraw(true)
    }
    this.controls.update()
    if (this.active && this.ready) this.keepInSight()
    if (!this.dirty || !this.active) return
    this.dirty = false
    this.look.again = true
    if (!this.ready) { this.camera.updateMatrixWorld(); this.onFrame?.(); return }
    // Haze starts behind the plot however far away the viewer stands, as on a phone.
    const fog = this.scene.fog as THREE.Fog, far = this.camera.position.distanceTo(this.controls.target)
    fog.near = Math.max(480, far + 160); fog.far = fog.near + 930
    // The nearest thing drawn moves out with the viewer too. Otherwise river and ground, centimetres apart, flicker through each other from far away.
    const near = Math.max(0.5, far * 0.02)
    if (Math.abs(near / this.camera.near - 1) > 0.05) { this.camera.near = near; this.camera.updateProjectionMatrix() }
    const t = performance.now()
    // Shadows are the slowest part. While things change quickly, renew them a few times a second and once at the end.
    if (this.shadows && (t - this.shaded > 110 || this.rise < 1)) { this.renderer.shadowMap.needsUpdate = true; this.shadows = false; this.shaded = t } else if (this.shadows) this.dirty = true
    this.renderer.render(this.scene, this.camera)
    this.frames.push(performance.now() - t)
    if (this.frames.length > 240) this.frames.shift()
    this.onFrame?.()
  }
  /** Turn buildings that stand in the way into glass, and back again once they no longer do. Their shadows stay. */
  private keepInSight() {
    const t = performance.now()
    if (this.look.again && t - this.look.last > 120 && this.plot.length >= 3) {
      this.look.again = false; this.look.last = t
      const e = this.camera.position, eye: Spot3 = [e.x, -e.z, e.y], spots = marks(this.plot, this.look.height)
      const xs = [eye[0], ...spots.map((s) => s[0])], ys = [eye[1], ...spots.map((s) => s[1])], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      let changed = false
      this.fading.forEach((f, k) => { if (this.tiles.get(k.split('#')[0])?.buildings !== f.of) { this.fading.delete(k); changed = true } })
      this.tiles.forEach(({ buildings: of, tall }, k) => {
        if (of) for (const b of tall) {
          if (b.box[0] > x1 || b.box[2] < x0 || b.box[1] > y1 || b.box[3] < y0) { const f = this.fading.get(`${k}#${b.i}`); if (f?.to) { f.to = 0; changed = true } continue }
          // Once clear, a building stays clear until it hides almost nothing, so it does not flicker at the limit.
          const f = this.fading.get(`${k}#${b.i}`), to = !of.hidden[b.i] && hides(eye, spots, b) > (f?.to ? 0.03 : 0.08) ? 1 : 0
          if (to === (f?.to ?? 0)) continue
          changed = true
          if (f) f.to = to; else this.fading.set(`${k}#${b.i}`, { of, tall: b, now: 0, to })
        }
      })
      if (changed) this.drawGlass()
    }
    this.fading.forEach((f, k) => {
      if (f.now === f.to) return
      f.now = STILL.matches ? f.to : Math.min(1, Math.max(0, f.now + (f.to ? 0.1 : -0.1)))
      if (Math.abs(f.now - f.to) < 0.01) f.now = f.to
      const from = f.of.start[f.tall.i], n = f.of.start[f.tall.i + 1] - from
      ;(f.of.away.array as Uint8Array).fill(Math.round(f.now * 255), from, from + n)
      f.of.away.addUpdateRange(from, n); f.of.away.needsUpdate = true
      if (!f.now) this.fading.delete(k)
      this.dirty = true
    })
  }
  private drawGlass() {
    clear(this.glass)
    const p: number[] = [], line: number[] = []
    this.fading.forEach(({ of, tall: { i, ring, h }, to }) => {
      if (!to) return
      const all = of.geometry.getAttribute('position').array
      for (let k = of.start[i] * 3; k < of.start[i + 1] * 3; k++) p.push(all[k])
      ring.forEach(([x, y], j) => {
        const [a, b] = ring[(j + ring.length - 1) % ring.length], [c, d] = ring[(j + 1) % ring.length], turn = Math.abs(Math.sin(Math.atan2(y - b, x - a) - Math.atan2(d - y, c - x)))
        if (turn > 0.55) line.push(x, 0, -y, x, h, -y)
      })
    })
    if (p.length) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), l = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(line, 3))
      this.glass.add(new THREE.Mesh(g, this.mats.glass), new THREE.LineSegments(l, this.mats.glassLine))
    }
    this.dirty = true
  }
  redraw(shadows = false) { if (shadows) this.shadows = true; this.dirty = true }

  setActive(on: boolean) { this.active = on; this.dirty = true }
  setSafe(top: number, bottom: number) { if (this.safe.top !== top || this.safe.bottom !== bottom) this.safe = { top, bottom } }

  /** Where a point lands on the screen, in pixels from the top left of the view. Null if it is behind the viewer. */
  project(x: number, y: number, z: number): Pt | null {
    const v = new THREE.Vector3(x, z, -y).project(this.camera)
    return v.z > 1 ? null : [((v.x + 1) / 2) * this.size[0], ((1 - v.y) / 2) * this.size[1]]
  }
  private aim(clientX: number, clientY: number) {
    const b = this.renderer.domElement.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2(((clientX - b.left) / b.width) * 2 - 1, 1 - ((clientY - b.top) / b.height) * 2), this.camera)
  }
  /** The point on the ground under the pointer, or null above the horizon or very far away. */
  ground(clientX: number, clientY: number): Pt | null {
    this.aim(clientX, clientY)
    const v = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
    return v && v.distanceTo(this.controls.target) < 1500 ? [v.x, -v.z] : null
  }
  /** The part of the design under the pointer. */
  partAt(clientX: number, clientY: number): string | null {
    this.aim(clientX, clientY)
    return this.ray.intersectObjects(this.design.children.filter((o) => !(o instanceof THREE.InstancedMesh)), false)[0]?.object.name ?? null
  }
  /** Closer (below 1) or farther (above 1). */
  zoom(by: number) {
    const b = this.controls.target.clone(), d = this.camera.position.clone().sub(b), l = THREE.MathUtils.clamp(d.length() * by, this.controls.minDistance, this.controls.maxDistance)
    this.go(b.clone().add(d.setLength(l)), b)
  }
  /** Turn until north is at the top. */
  north() {
    const b = this.controls.target.clone(), d = this.camera.position.clone().sub(b)
    this.go(b.clone().add(new THREE.Vector3(0, d.y, Math.hypot(d.x, d.z))), b)
  }
  private go(to: THREE.Vector3, b: THREE.Vector3) {
    if (STILL.matches) { this.flight = null; this.camera.position.copy(to); this.controls.target.copy(b); this.dirty = true } else this.flight = { t: 0, from: this.camera.position.clone(), to, a: this.controls.target.clone(), b }
  }
  /** Which way the viewer looks, in radians, so that arrow keys can move things the way they appear. */
  heading() { return this.controls.getAzimuthalAngle() }

  /** Sun direction: degrees clockwise from north, and degrees above the horizon. */
  setSun(azimuth: number, altitude: number) {
    const a = (azimuth * Math.PI) / 180, h = (Math.max(altitude, 1) * Math.PI) / 180, d = 900
    const c = this.centre()
    this.sun.target.position.set(c[0], 0, -c[1])
    this.sun.position.set(c[0] + d * Math.sin(a) * Math.cos(h), d * Math.sin(h), -c[1] - d * Math.cos(a) * Math.cos(h))
    this.sun.target.updateMatrixWorld()
    // Low sun is warm and soft, high sun is white and hard. The haze at the horizon takes the same colour.
    const day = THREE.MathUtils.smoothstep(altitude, 2, 38), mix = (out: THREE.Color, low: number, high: number) => out.set(low).lerp(new THREE.Color(high), day)
    mix(this.sun.color, 0xffc48e, 0xfff7ea); this.sun.intensity = altitude <= 0 ? 0 : 1.9 + day * 0.8; this.fill.intensity = 1.75 - day * 0.25
    const u = this.sky.uniforms
    mix(u.horizon.value, 0xf3dfcd, 0xe8edee); mix(u.zenith.value, 0x9db3c9, 0xa6c4d8); mix(u.glow.value, 0xffa65c, 0xfff0d0)
    u.sun.value.copy(this.sun.position).sub(this.sun.target.position).normalize()
    this.scene.fog!.color.copy(u.horizon.value)
    const s = this.sun.shadow.camera, r = 380
    s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 50; s.far = 2200
    s.updateProjectionMatrix()
    this.redraw(true)
  }
  private centre(): Pt {
    if (!this.plot.length) return [0, 0]
    const [x0, y0, x1, y1] = bounds([this.plot])
    return [(x0 + x1) / 2, (y0 + y1) / 2]
  }

  /** Move the camera so the plot and a building of this height fill the view. */
  fly(height: number, instant = false) {
    const [x0, y0, x1, y1] = bounds([this.plot.length ? this.plot : [[-30, -30], [30, 30]]])
    const h = Math.min(height, 200), radius = Math.hypot(x1 - x0, y1 - y0, h) / 2 + 12
    const b = new THREE.Vector3((x0 + x1) / 2, h * 0.42, -(y0 + y1) / 2)
    // Far enough for a ball around the plot and building to fit the narrower way of the view.
    const tall = this.host.clientHeight || 1, free = Math.max(0.35, (tall - this.safe.top - this.safe.bottom) / tall)
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(free, this.camera.aspect * (this.host.clientWidth < 760 ? 1.05 : 0.8)))
    const to = b.clone().add(new THREE.Vector3(0.62, 0.46, 0.78).normalize().multiplyScalar((radius / Math.sin(half)) * 0.95))
    if (instant) { this.camera.position.copy(to); this.controls.target.copy(b); this.dirty = true } else this.go(to, b)
  }

  setPlot(plot: Pt[], sides: Side[], active: number | null) {
    this.plot = plot
    clear(this.plotGroup)
    if (plot.length >= 3) {
      const t = new Tris()
      t.flat([plot], 0.32)
      const fill = new THREE.Mesh(t.geometry(), this.mats.plot)
      fill.receiveShadow = true
      this.plotGroup.add(fill)
      plot.forEach((a, i) => {
        const b = plot[(i + 1) % plot.length], e = new Tris()
        band(e, [a, b], i === active ? 1.8 : 0.9, 0.6)
        this.plotGroup.add(new THREE.Mesh(e.geometry(), edgeMaterial(sides[i]?.kind ?? 'neighbour')))
      })
      this.hideCovered()
    }
    this.redraw()
  }

  setEnvelope(slices: Slice[], visible: boolean, quick = false) {
    clear(this.envelope)
    if (visible && slices.length) {
      const g = envelopeGeometry(slices, quick && slices.length > 15 ? 4 : 1)
      this.envelope.add(new THREE.Mesh(g.faces, this.mats.envelope), new THREE.LineSegments(g.lines, this.mats.envelopeLine))
    }
    this.redraw()
  }

  /** The space as it would be without one rule, drawn in red around the real one. */
  setGhost(slices: Slice[]) {
    clear(this.ghost)
    if (slices.length) {
      const g = envelopeGeometry(slices)
      this.ghost.add(new THREE.Mesh(g.faces, this.mats.ghost), new THREE.LineSegments(g.lines, this.mats.ghostLine))
    }
    this.redraw()
  }

  /** Light up the parts of the design a rule or label is about. */
  light(names: string[], soft = false) {
    this.mats.lit.opacity = soft ? 0.28 : 0.6
    this.lit.clear()
    this.design.children.forEach((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && names.includes(o.name)) this.lit.add(new THREE.Mesh(o.geometry, this.mats.lit)) })
    this.redraw()
  }

  /** `rise`: let a new design grow out of the ground instead of appearing at once. */
  setDesign(d: Design | null, use: Use, rise = false) {
    clear(this.design)
    this.lit.clear()
    if (d) drawDesign(this.design, d, use)
    this.look.height = d ? Math.max(12, d.height) : 40
    this.rise = d && rise && !STILL.matches ? 0 : 1
    this.design.scale.y = Math.max(0.01, this.rise)
    this.redraw(true)
  }

  /** Load the city around the plot. Safe to call often: it only fetches what is missing. */
  async loadCity(anchor: LonLat, onTiles: (t: Tile[]) => void) {
    const turn = ++this.wanted
    if (this.anchor !== anchor) {
      this.anchor = anchor
      this.tiles.forEach((t) => clear(t.group))
      this.tiles.clear()
      this.city.clear()
    }
    const need = tilesAround(anchor, this.centre(), VIEW)
    const keys = new Set(need.map((t) => `${t.x}/${t.y}`))
    this.tiles.forEach((t, k) => { if (!keys.has(k)) { this.city.remove(t.group); clear(t.group); this.tiles.delete(k) } })
    let turnToBuild: Promise<unknown> = Promise.resolve()
    const loaded = need.map(({ x, y }) => this.tiles.get(`${x}/${y}`)?.tile ?? loadTile(x, y, anchor).catch(() => null))
    need.forEach(({ x, y }, i) => {
      const k = `${x}/${y}`
      if (this.tiles.has(k)) return
      // One tile at a time, nearest first, with a breath in between, so the plot and the page stay quick while the city fills in.
      turnToBuild = turnToBuild.then(async () => {
        const tile = await loaded[i]
        await new Promise((r) => setTimeout(r))
        if (!tile || turn !== this.wanted || this.tiles.has(k)) return
        this.tiles.set(k, this.buildTile(tile))
        this.hideCovered()
        this.redraw(true)
      })
    })
    const all = await Promise.all(loaded)
    if (turn === this.wanted) onTiles(all.filter((t) => t !== null))
  }

  private buildTile(tile: Tile): Loaded {
    const group = new THREE.Group()
    const add = (t: Tris, m: THREE.Material, cast = false) => {
      if (!t.p.length) return
      const mesh = new THREE.Mesh(t.geometry(), m)
      mesh.receiveShadow = true
      mesh.castShadow = cast
      group.add(mesh)
    }
    const park = new Tris(), water = new Tris(), road = new Tris(), high = new Tris(), rail = new Tris()
    for (const r of tile.green) park.ground(r.slice(0, -1), 0.02)
    for (const w of tile.water) water.ground(w.ring.slice(0, -1), 0.05)
    for (const c of tile.canals) band(water, c, 6, 0.04)
    for (const r of tile.roads) if (r.high) deck(high, r.line, r.width, 13); else band(road, r.line, r.width, 0.1 + r.width / 600)
    for (const r of tile.rail) deck(rail, r, 8, 14)
    add(park, this.mats.park); add(water, this.mats.water); add(road, this.mats.road); add(high, this.mats.high, true); add(rail, this.mats.rail, true)
    let buildings: Loaded['buildings'] = null
    const tall: Tall[] = []
    for (let i = 0, c = 0; i < tile.count.length; c += tile.count[i++] * 2) {
      if (tile.height[i] < TALL) continue
      const ring = Array.from({ length: tile.count[i] }, (_, j): Pt => [tile.corners[c + j * 2], tile.corners[c + j * 2 + 1]]), b = bounds([ring])
      tall.push({ i, ring, box: [b[0], b[1], b[2], b[3]], h: tile.height[i] })
    }
    if (tile.count.length) {
      buildings = buildingGeometry(tile)
      const mesh = new THREE.Mesh(buildings.geometry, this.mats.building)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh, new THREE.LineSegments(buildings.edges, this.mats.edge))
      const shade = groundShade(tile)
      if (shade) group.add(shade)
    }
    const spots = treeSpots(tile), mesh = cityTrees(spots)
    if (mesh) group.add(mesh)
    this.city.add(group)
    return { tile, group, buildings, tall, trees: mesh && { mesh, spots, gone: new Set() } }
  }

  /** Existing buildings that stand on the plot are assumed cleared, so hide them. */
  private hideCovered() {
    if (this.plot.length < 3) return
    const [x0, y0, x1, y1] = bounds([this.plot]), shape: Shape = [this.plot]
    this.tiles.forEach(({ tile, buildings, trees }) => {
      // Only trees near the plot can change, and only those that do change are written.
      if (trees && tile.box[0] < x1 + 5 && tile.box[2] > x0 - 5 && tile.box[1] < y1 + 5 && tile.box[3] > y0 - 5 || trees?.gone.size) {
        let changed = false
        trees!.spots.forEach(([x, y, s], i) => {
          const hide = x > x0 - 3 && x < x1 + 3 && y > y0 - 3 && y < y1 + 3 && [[x - 3, y - 3], [x + 3, y - 3], [x + 3, y + 3], [x - 3, y + 3], [x, y]].some((p) => pointInShape(p as Pt, shape))
          if (hide === trees!.gone.has(i)) return
          changed = true
          if (hide) trees!.gone.add(i); else trees!.gone.delete(i)
          setTree(trees!.mesh, i, x, y, hide ? 0 : s)
        })
        if (changed) { trees!.mesh.instanceMatrix.needsUpdate = true; this.redraw(true) }
      }
      if (!buildings) return
      const pos = buildings.geometry.getAttribute('position') as THREE.BufferAttribute
      let c = 0, changed = false
      for (let i = 0; i < tile.count.length; i++) {
        const m = tile.count[i], from = c
        c += m * 2
        const ring: Pt[] = []
        let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity
        for (let j = 0; j < m; j++) {
          const x = tile.corners[from + j * 2], y = tile.corners[from + j * 2 + 1]
          a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y)
        }
        let hide = 0
        if (a0 < x1 && a1 > x0 && b0 < y1 && b1 > y0) {
          for (let j = 0; j < m; j++) ring.push([tile.corners[from + j * 2], tile.corners[from + j * 2 + 1]])
          // Pull the outline in by a tenth so a neighbour that only touches the line stays.
          const mx = ring.reduce((t, p) => t + p[0], 0) / m, my = ring.reduce((t, p) => t + p[1], 0) / m
          const r = ring.map((p): Pt => [mx + (p[0] - mx) * 0.85, my + (p[1] - my) * 0.85])
          hide = pointInShape([mx, my], shape) || r.some((p) => pointInShape(p, shape)) || this.plot.some((p) => pointInShape(p, [r])) ||
            r.some((p, j) => this.plot.some((q, k) => segmentsTouch(p, r[(j + 1) % m], q, this.plot[(k + 1) % this.plot.length]))) ? 1 : 0
        }
        if (hide !== buildings.hidden[i]) {
          buildings.hidden[i] = hide
          changed = true
          // Hidden buildings are sunk far below the ground.
          for (let k = buildings.start[i]; k < buildings.start[i + 1]; k++) pos.setY(k, pos.getY(k) + (hide ? -5000 : 5000))
          const e = buildings.edges.getAttribute('position') as THREE.BufferAttribute
          for (let k = from; k < c; k++) e.setY(k, e.getY(k) + (hide ? -5000 : 5000))
          e.needsUpdate = true
        }
      }
      if (changed) { pos.needsUpdate = true; this.redraw(true) }
    })
  }
}

/** A raised road or railway: top, underside, and pillars. */
const deck = (t: Tris, line: Pt[], width: number, z: number) => {
  band(t, line, width, z)
  band(t, line, width, z - 1.4)
  let run = 15
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.01) continue
    const u: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: Pt = [-u[1] * width / 2, u[0] * width / 2]
    t.walls([[[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]], z - 1.4, z)
    for (; run < l; run += 30) {
      const x = a[0] + u[0] * run, y = a[1] + u[1] * run
      t.walls([[[x - 1, y - 1], [x + 1, y - 1], [x + 1, y + 1], [x - 1, y + 1]]], 0, z - 1.4)
    }
    run -= l
  }
}
export const clear = (g: THREE.Object3D) => {
  // Tree crowns share one shape and stay; a shade picture belongs to its own tile.
  g.traverse((o) => { const m = o as THREE.Mesh, map = (m.material as THREE.MeshBasicMaterial | undefined)?.alphaMap; if (o instanceof THREE.InstancedMesh) o.dispose(); if (m.geometry !== crown) m.geometry?.dispose(); if (map) { map.dispose(); (m.material as THREE.Material).dispose() } })
  g.clear()
}

const edges = new Map<string, THREE.Material>()
const edgeMaterial = (k: Side['kind']) => {
  if (!edges.has(k)) edges.set(k, new THREE.MeshBasicMaterial({ color: SIDE_COLOURS[k], side: THREE.DoubleSide }))
  return edges.get(k)!
}
