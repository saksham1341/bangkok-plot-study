/** Saves the design as a .glb file, a common 3D format. Units are metres. */
import * as THREE from 'three'
import type { Design, Slice, Use } from '../rules/types'
import type { Pt } from '../rules/geom'
import { drawDesign } from './building'
import { envelopeGeometry, Tris } from './meshes'

export const modelFor = (plot: Pt[], design: Design | null, use: Use, slices: Slice[]): THREE.Group => {
  const root = new THREE.Group()
  root.name = 'Plot study'
  const ground = new Tris()
  ground.flat([plot], 0)
  const p = new THREE.Mesh(ground.geometry(), new THREE.MeshStandardMaterial({ color: 0xf6efe0, side: THREE.DoubleSide }))
  p.name = 'Plot'
  root.add(p)
  if (design) {
    const g = new THREE.Group()
    drawDesign(g, design, use)
    g.name = `Design (${design.shape})`
    // Trees are only decoration, and many programs can't read repeated objects.
    g.children.filter((o) => o instanceof THREE.InstancedMesh).forEach((o) => g.remove(o))
    g.children.forEach((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const m = o.material as THREE.MeshLambertMaterial
      o.material = new THREE.MeshStandardMaterial({ color: m.color, map: m.map, side: m.side, roughness: 0.9, metalness: 0 })
    })
    root.add(g)
  }
  if (slices.length) {
    const e = new THREE.Mesh(envelopeGeometry(slices).faces, new THREE.MeshStandardMaterial({ color: 0xf2a33a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }))
    e.name = 'Allowed space'
    root.add(e)
  }
  return root
}

export const saveModel = async (plot: Pt[], design: Design | null, use: Use, slices: Slice[]) => {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
  const data = (await new GLTFExporter().parseAsync(modelFor(plot, design, use, slices), { binary: true })) as ArrayBuffer
  const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' })), a = document.createElement('a')
  a.href = url
  a.download = `plot-study-${design?.shape ?? 'space'}.glb`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return data.byteLength
}
