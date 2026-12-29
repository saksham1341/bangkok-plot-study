/** What makes the surroundings read as a model: sky, soft shade on the ground, water and trees. Trees are only for looks; the map data has none. */
import * as THREE from 'three'
import type { Tile } from '../data/tiles'

const LOOK = '#include <common>'
/** A plain gradient sky with a glow round the sun. It is drawn behind everything and turns with the view. */
export const makeSky = () => {
  const uniforms = { horizon: { value: new THREE.Color() }, zenith: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) } }
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 100.0, 1.0); gl_Position = p; }',
    fragmentShader: `${LOOK}
      uniform vec3 horizon, zenith, glow, sun; varying vec3 d;
      void main() {
        vec3 n = normalize(d); float up = clamp(n.y, 0.0, 1.0);
        vec3 c = mix(horizon, zenith, 1.0 - pow(1.0 - up, 3.2));
        c += glow * pow(max(dot(n, sun), 0.0), 7.0) * 0.35 * (1.0 - up);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, uniforms }
}

/** Water that is deeper looking down and picks up the sky at a low angle, with faint ripples. */
export const makeWater = (sky: { value: THREE.Color }) => {
  const m = new THREE.MeshLambertMaterial({ color: 0x8fb8c4, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.sky = sky
    s.vertexShader = s.vertexShader.replace(LOOK, `${LOOK}\nvarying vec3 vAt;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace(LOOK, `${LOOK}
      varying vec3 vAt; uniform vec3 sky;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wave(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 eye = cameraPosition - vAt; float away = length(eye);
      float n = wave(vAt.xz * vec2(0.09, 0.22)) * 0.6 + wave(vAt.xz * vec2(0.31, 0.5) + 7.0) * 0.4 - 0.5;
      float low = pow(1.0 - clamp(eye.y / away, 0.0, 1.0), 2.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, sky, clamp(low * 0.75 + n * 0.22 * smoothstep(900.0, 150.0, away), 0.0, 0.85));`)
  }
  return m
}

type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D
const canvas = (w: number, h: number): Ctx => {
  const c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h)
  return c.getContext('2d', { willReadFrequently: true }) as Ctx
}
/** Calls `ring` with each building's outline as numbers in a row. */
const eachBuilding = (t: Tile, ring: (from: number, n: number, height: number) => void) => { let c = 0; for (let i = 0; i < t.count.length; i++) { ring(c, t.count[i], t.height[i] || 5); c += t.count[i] * 2 } }

const PAD = 24, CELL = 4
/** Soft shade on the ground around buildings, painted once per tile from the outlines and blurred. */
export const groundShade = (t: Tile): THREE.Mesh | null => {
  if (!t.count.length) return null
  const [x0, y0, x1, y1] = t.box, w = Math.ceil((x1 - x0 + 2 * PAD) / CELL), h = Math.ceil((y1 - y0 + 2 * PAD) / CELL), c = canvas(w, h)
  const px = (x: number) => (x - x0 + PAD) / CELL, py = (y: number) => (y1 + PAD - y) / CELL
  eachBuilding(t, (at, n, height) => {
    c.fillStyle = `rgba(255,255,255,${Math.min(1, 0.45 + height / 60)})`; c.beginPath()
    for (let j = 0; j < n; j++) c.lineTo(px(t.corners[at + j * 2]), py(t.corners[at + j * 2 + 1]))
    c.fill()
  })
  const d = c.getImageData(0, 0, w, h).data
  let a = new Float32Array(w * h), b = new Float32Array(w * h)
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]
  // Three passes of a small box blur come close to a round one.
  const R = 2
  for (let pass = 0; pass < 3; pass++) for (const [step, line, lines, next] of [[1, w, h, w], [w, h, w, 1]]) {
    for (let k = 0; k < lines; k++) { let sum = 0; const o = k * next; for (let i = -R; i < line; i++) { if (i + R < line) sum += a[o + (i + R) * step]; if (i - R > 0) sum -= a[o + (i - R - 1) * step]; if (i >= 0) b[o + i * step] = sum / (2 * R + 1) } }
    ;[a, b] = [b, a]
  }
  const px4 = new Uint8Array(w * h * 4)
  // Fade out over the last cells so neighbouring tiles meet without a line.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, e = Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / 3), j = ((h - 1 - y) * w + x) * 4; px4[j + 1] = Math.min(255, a[i] * 1.25 * e); px4[j + 3] = 255 }
  const map = new THREE.DataTexture(px4, w, h)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  const mesh = shadeMesh(new THREE.PlaneGeometry(w * CELL, h * CELL).rotateX(-Math.PI / 2), map)
  mesh.position.set(x0 - PAD + (w * CELL) / 2, 0.21, -(y1 + PAD - (h * CELL) / 2))
  return mesh
}

export const shadeMesh = (g: THREE.BufferGeometry, map: THREE.Texture) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x33474b, alphaMap: map, transparent: true, opacity: 0.42, depthWrite: false })); m.renderOrder = -1; return m }

export type Spot = [x: number, y: number, size: number]
const chance = (x: number, y: number) => Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1
/** Trees along the wider streets and in the parks, wherever the map shows nothing else. */
export const treeSpots = (t: Tile, most = 420): Spot[] => {
  const [x0, y0, x1, y1] = t.box, S = 2, w = Math.ceil((x1 - x0) / S), h = Math.ceil((y1 - y0) / S), c = canvas(w, h)
  const px = (x: number) => (x - x0) / S, py = (y: number) => (y1 - y) / S
  const trace = (r: readonly (readonly [number, number])[]) => { c.beginPath(); for (const p of r) c.lineTo(px(p[0]), py(p[1])) }
  c.fillStyle = '#0f0'; for (const r of t.green) { trace(r); c.fill() }
  // Red is taken: buildings, roads, rail and water, each a little larger than it is.
  c.fillStyle = c.strokeStyle = '#f00'; c.lineJoin = 'round'
  for (const r of t.water) { trace(r.ring); c.fill() }
  const along = (l: readonly (readonly [number, number])[], width: number) => { trace(l); c.lineWidth = width / S; c.stroke() }
  for (const l of t.canals) along(l, 9)
  for (const l of t.rail) along(l, 14)
  for (const r of t.roads) along(r.line, r.width + (r.high ? 8 : 2))
  c.lineWidth = 2
  eachBuilding(t, (at, n) => { c.beginPath(); for (let j = 0; j < n; j++) c.lineTo(px(t.corners[at + j * 2]), py(t.corners[at + j * 2 + 1])); c.closePath(); c.fill(); c.stroke() })
  const d = c.getImageData(0, 0, w, h).data
  const look = (x: number, y: number, ch: number) => { const i = Math.floor(px(x)), j = Math.floor(py(y)); return i < 0 || j < 0 || i >= w || j >= h ? (ch ? 0 : 255) : d[(j * w + i) * 4 + ch] }
  const out: Spot[] = []
  for (const r of t.roads) {
    if (r.high || r.width < 9) continue
    let run = 6
    for (let i = 0; i + 1 < r.line.length; i++) {
      const a = r.line[i], b = r.line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l < 0.01) continue
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, off = r.width / 2 + 3.4
      for (; run < l; run += 11) for (const side of [-1, 1]) {
        const x = a[0] + ux * run - uy * off * side, y = a[1] + uy * run + ux * off * side, k = chance(Math.round(x), Math.round(y))
        if (k > 0.22 && look(x, y, 0) < 30) out.push([x, y, 0.7 + k * 0.45])
      }
      run -= l
    }
  }
  const street = out.length
  for (let x = x0 + 4; x < x1; x += 9) for (let y = y0 + 4; y < y1; y += 9) {
    const k = chance(Math.round(x), Math.round(y)), qx = x + (k - 0.5) * 6, qy = y + (((k * 7) % 1) - 0.5) * 6
    if (k > 0.35 && look(qx, qy, 1) > 200 && look(qx, qy, 0) < 30) out.push([qx, qy, 0.8 + k * 0.7])
  }
  // Too many for one tile: keep the streets and thin the parks out evenly.
  const room = Math.max(0, most - street), parks = out.length - street, keep = parks > room ? room / parks : 1
  return out.filter((_, i) => i < street ? i < most : Math.floor((i - street + 1) * keep) > Math.floor((i - street) * keep))
}
/** An uneven round crown. The same bump for points that meet, so the shape stays closed. */
export const crown = (() => {
  const g = new THREE.IcosahedronGeometry(2.2, 1), p = g.getAttribute('position'), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.82 + 0.36 * chance(Math.round(v.x * 9), Math.round(v.y * 9 + v.z * 31)); p.setXYZ(i, v.x * k, v.y * (v.y < 0 ? 0.72 : 1) * k, v.z * k) }
  g.computeVertexNormals()
  return g
})()
const leaf = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
export const cityTrees = (spots: Spot[]): THREE.InstancedMesh | null => {
  if (!spots.length) return null
  const m = new THREE.InstancedMesh(crown, leaf, spots.length), c = new THREE.Color()
  spots.forEach(([x, y, s], i) => { setTree(m, i, x, y, s); m.setColorAt(i, c.setHSL(0.27 + chance(x, y) * 0.06, 0.24, 0.5 + chance(y, x) * 0.1)) })
  m.castShadow = m.receiveShadow = true
  m.computeBoundingSphere()
  return m
}
const q = new THREE.Matrix4(), none = new THREE.Quaternion()
export const setTree = (m: THREE.InstancedMesh, i: number, x: number, y: number, s: number) => m.setMatrixAt(i, q.compose(new THREE.Vector3(x, 3.1 * s, -y), none, new THREE.Vector3(s, s * 1.15, s)))
