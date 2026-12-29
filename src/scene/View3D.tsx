import { useEffect, useRef } from 'react'
import { useStore } from '../app/store'
import type { Tile } from '../data/tiles'
import type { Design, Slice, Use } from '../rules/types'
import { SiteScene } from './SiteScene'

/** Which parts of the design each check is about. */
const LIT: Record<string, string[]> = { planted: ['planting'], 'fire-road': ['driveway'], 'fire-access': ['driveway'], 'fire-link': ['driveway'], roof: ['rescue area'], parking: ['parking', 'entrance floor'], open: ['planting', 'driveway'] }

/** Lets the labels, tests and the console look at the scene. */
export const sceneRef: { current: SiteScene | null } = { current: null }

interface Props { active: boolean; safe: { top: number; bottom: number }; ghost: Slice[]; tall: number; slices: Slice[]; showEnvelope: boolean; design: Design | null; use: Use; sun: { azimuth: number; altitude: number }; onTiles: (t: Tile[]) => void; onPick: (part: string | null, clientX: number, clientY: number) => void; onFail: () => void }
export const View3D = ({ active, safe, tall, slices, showEnvelope, ghost, design, use, sun, onTiles, onPick, onFail }: Props) => {
  const host = useRef<HTMLDivElement>(null), pick = useRef(onPick)
  pick.current = onPick
  const { anchor, plot, sides, activeSide, dragging, flight, rule, step } = useStore()

  useEffect(() => {
    let s: SiteScene
    // No 3D on this computer: the flat map still does everything else.
    try { s = new SiteScene(host.current!) } catch { onFail(); return }
    const el = s.renderer.domElement
    el.addEventListener('webglcontextrestored', () => s.redraw(true))
    sceneRef.current = s
    if (import.meta.env.DEV) Object.assign(window, { scene: s, store: useStore })
    // A press that does not move is a click on the building or the ground; anything else turns the view.
    let from: [number, number] | null = null, over: string | null = null
    const down = (e: PointerEvent) => { from = e.isPrimary && !e.button ? [e.clientX, e.clientY] : null }
    const up = (e: PointerEvent) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5) pick.current(s.partAt(e.clientX, e.clientY), e.clientX, e.clientY); from = null }
    const move = (e: PointerEvent) => {
      if (e.buttons || e.pointerType === 'touch' || useStore.getState().step < 3) { el.style.cursor = ''; return }
      const part = s.partAt(e.clientX, e.clientY)
      el.style.cursor = part ? 'pointer' : ''
      if (part !== over && !useStore.getState().rule) s.light(part ? [part] : [], true)
      over = part
    }
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointermove', move)
    return () => { s.stop(); sceneRef.current = null }
  }, [])
  useEffect(() => { sceneRef.current?.setActive(active) }, [active])
  useEffect(() => { sceneRef.current?.setSafe(safe.top, safe.bottom) }, [safe.top, safe.bottom])
  useEffect(() => { sceneRef.current?.setPlot(plot, sides, activeSide) }, [plot, sides, activeSide])
  useEffect(() => { sceneRef.current?.setEnvelope(slices, showEnvelope, dragging) }, [slices, showEnvelope, dragging])
  // Only a design that is new to the eye grows; one that follows a slider or a corner just changes.
  const last = useRef('')
  useEffect(() => {
    const key = `${flight} ${design?.shape}`
    sceneRef.current?.setDesign(design, use, active && !dragging && !!design && key !== last.current)
    if (design) last.current = key
  }, [design, use])
  useEffect(() => { sceneRef.current?.setGhost(ghost) }, [ghost])
  useEffect(() => { sceneRef.current?.light((rule && LIT[rule]) || []) }, [design, use, rule, step])
  useEffect(() => { sceneRef.current?.setSun(sun.azimuth, sun.altitude) }, [sun.azimuth, sun.altitude, flight])
  // Fetch the city once the plot has stopped moving.
  useEffect(() => {
    if (dragging || plot.length < 3) return
    const t = setTimeout(() => sceneRef.current?.loadCity(anchor, onTiles), 60)
    return () => clearTimeout(t)
  }, [anchor, plot, dragging, onTiles])
  // Frame the plot when it is new, and when the 3D view comes up.
  useEffect(() => { if (plot.length >= 3 && active) sceneRef.current?.fly(tall) }, [flight, active])

  return <div className="view3d" ref={host} role="img" aria-label="3D view of the plot, the allowed space and the buildings around it" />
}
