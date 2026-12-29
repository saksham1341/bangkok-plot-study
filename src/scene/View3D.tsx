import { useEffect, useRef } from 'react'
import { useStore } from '../app/store'
import type { Tile } from '../data/tiles'
import type { Design, Slice, Use } from '../rules/types'
import { SiteScene } from './SiteScene'

/** Which parts of the design each check is about. */
const LIT: Record<string, string[]> = { planted: ['planting'], 'fire-road': ['driveway'], 'fire-access': ['driveway'], 'fire-link': ['driveway'], roof: ['rescue area'], parking: ['parking', 'entrance floor'], open: ['planting', 'driveway'] }

/** Lets tests and the console look at the scene. */
export const sceneRef: { current: SiteScene | null } = { current: null }

export const View3D = ({ viewHeight, slices, showEnvelope, ghost, design, use, sun, onTiles, large }: { large: boolean; ghost: Slice[]; viewHeight: number; slices: Slice[]; showEnvelope: boolean; design: Design | null; use: Use; sun: { azimuth: number; altitude: number }; onTiles: (t: Tile[]) => void }) => {
  const host = useRef<HTMLDivElement>(null)
  const { anchor, plot, sides, activeSide, dragging, flight, rule } = useStore()
  const tallest = Math.min(slices.at(-1)?.top ?? 30, viewHeight)

  useEffect(() => {
    const s = new SiteScene(host.current!)
    sceneRef.current = s
    if (import.meta.env.DEV) Object.assign(window, { scene: s, store: useStore })
    return () => { s.stop(); sceneRef.current = null }
  }, [])
  useEffect(() => { sceneRef.current?.setPlot(plot, sides, activeSide) }, [plot, sides, activeSide])
  useEffect(() => { sceneRef.current?.setEnvelope(slices, showEnvelope, dragging) }, [slices, showEnvelope, dragging])
  useEffect(() => { sceneRef.current?.setDesign(design, use) }, [design, use])
  useEffect(() => { sceneRef.current?.setGhost(ghost) }, [ghost])
  useEffect(() => { sceneRef.current?.light((rule && LIT[rule]) || []) }, [design, use, rule])
  useEffect(() => { sceneRef.current?.setSun(sun.azimuth, sun.altitude) }, [sun.azimuth, sun.altitude, flight])
  // Fetch the city once the plot has stopped moving.
  useEffect(() => {
    if (dragging || plot.length < 3) return
    const t = setTimeout(() => sceneRef.current?.loadCity(anchor, onTiles), 60)
    return () => clearTimeout(t)
  }, [anchor, plot, dragging, onTiles])
  useEffect(() => { if (plot.length >= 3) sceneRef.current?.fly(tallest) }, [flight, large])

  return <div className="view3d" ref={host} role="img" aria-label="3D view of the plot, the allowed space and the buildings around it" />
}
