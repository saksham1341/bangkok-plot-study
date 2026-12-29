/** Everything the user can change, in one place. The rules, 3D view and panels all read from here. */
import { create } from 'zustand'
import type { LonLat } from '../data/project'
import { toLocal, toLonLat } from '../data/project'
import type { Suggestion } from '../data/suggest'
import { ringArea, type Pt } from '../rules/geom'
import type { DesignShape, Reading, Road, Side, Site, Use } from '../rules/types'
import type { ZoneId } from '../rules/zones'

/** 1 plot, 2 roads and use, 3 designs, 4 rules. */
export type Step = 1 | 2 | 3 | 4

export interface State {
  step: Step
  /** True once the user has changed step, so the first page load does not grab the focus. */
  moved: boolean
  /** True when the map is close enough to place corners. */
  zoomed: boolean
  /** Local metres are measured from here. */
  anchor: LonLat
  plot: Pt[]
  sides: Side[]
  roads: Road[]
  /** True once the user has labelled a side by hand; we then stop re-guessing the sides. */
  sidesByHand: boolean
  /** Corners placed so far while drawing a new plot, or null when not drawing. */
  drawing: Pt[] | null
  dragging: boolean
  activeSide: number | null
  activeCorner: number | null
  station: (NonNullable<Site['station']> & { platform: boolean }) | null
  use: Use
  /** Zone chosen by the user, or null to take it from the traced map. */
  zone: ZoneId | null
  reading: Reading
  storey: number | null
  homeSize: number
  hotelAreaPerRoom: number
  /** The design the user picked, or null for the largest. */
  design: DesignShape | null
  /** Sun: day of the year and hour on the clock. */
  day: number
  hour: number
  /** True to look at the flat map, false for 3D. */
  flat: boolean
  /** The label that is open on the view, in steps 1 to 3. */
  open: string | null
  /** The check that is open in step 4; the 3D view shows what it does. */
  rule: string | null
  /** The place last found with the search box, marked on the map until a plot is drawn. */
  found: { name: string; at: [number, number] } | null
  /** Changes when the camera should fly to the plot. */
  flight: number
}
export interface Actions {
  set: (s: Partial<State>) => void
  /** Load a plot given in degrees and make it the new centre. */
  place: (corners: [number, number][], more?: Partial<State>) => void
  go: (step: Step) => void
  /** Back to an empty map. */
  clear: () => void
  startDrawing: () => void
  finishDrawing: () => void
  moveCorner: (i: number, p: Pt) => void
  splitSide: (i: number, p: Pt) => void
  removeCorner: (i: number) => void
  shift: (from: Pt[], d: Pt) => void
  setSide: (i: number, s: Side) => void
  setRoad: (id: string, r: Partial<Road>) => void
  addRoad: (i: number) => void
  applySuggestion: (s: Suggestion) => void
}
const N: Side = { kind: 'neighbour' }
/** Remove roads no side uses any more. */
const usedRoads = (roads: Road[], sides: Side[]) => roads.filter((r) => sides.some((s) => s.kind === 'road' && s.road === r.id))

export const useStore = create<State & Actions>()((set, get) => ({
  step: 1, moved: false, zoomed: false, anchor: { lon: 100.548, lat: 13.722 }, plot: [], sides: [], roads: [], sidesByHand: false, drawing: null, dragging: false, activeSide: null, activeCorner: null,
  station: null, use: 'condo', zone: null, reading: 'strict', storey: null, homeSize: 35, hotelAreaPerRoom: 50, design: null, day: 355, hour: 10, flat: false, open: null, rule: null, found: null, flight: 0,
  set: (s) => set(s),
  place: (corners, more = {}) => {
    const n = corners.length
    const anchor = { lon: corners.reduce((t, c) => t + c[0], 0) / n, lat: corners.reduce((t, c) => t + c[1], 0) / n }
    let plot = corners.map((c) => toLocal(anchor, c[0], c[1]))
    // Given sides belong to the corners as given, so then keep the order. The rules turn it round themselves.
    if (!more.sides && ringArea(plot) < 0) plot = plot.reverse()
    set((s) => ({ anchor, plot, sides: plot.map(() => N), roads: [], sidesByHand: false, drawing: null, dragging: false, activeSide: null, activeCorner: null, station: null, zone: null, open: null, found: null, flight: s.flight + 1, ...more }))
  },
  go: (step) => set({ step, moved: true, open: null, rule: null, activeSide: null, activeCorner: null, drawing: null }),
  clear: () => set((s) => ({ step: 1, found: null, moved: true, plot: [], sides: [], roads: [], sidesByHand: false, drawing: null, design: null, open: null, rule: null, station: null, zone: null, activeSide: null, activeCorner: null, flight: s.flight + 1 })),
  startDrawing: () => set({ drawing: [], open: null, activeSide: null, activeCorner: null }),
  finishDrawing: () => {
    const { drawing, anchor, place } = get()
    if (!drawing || drawing.length < 3) return
    place(drawing.map((p) => toLonLat(anchor, p)), { design: null })
  },
  moveCorner: (i, p) => set((s) => ({ plot: s.plot.map((q, k) => (k === i ? p : q)) })),
  splitSide: (i, p) => set((s) => ({
    plot: [...s.plot.slice(0, i + 1), p, ...s.plot.slice(i + 1)],
    sides: [...s.sides.slice(0, i + 1), s.sides[i], ...s.sides.slice(i + 1)], activeCorner: i + 1, activeSide: null,
  })),
  removeCorner: (i) => set((s) => {
    if (s.plot.length <= 3) return {}
    const sides = s.sides.filter((_, k) => k !== i)
    return { plot: s.plot.filter((_, k) => k !== i), sides, roads: usedRoads(s.roads, sides), activeCorner: null, activeSide: null }
  }),
  // Moved well away: the old road labels no longer fit, so read them from the map again.
  shift: (from, d) => set((s) => ({ plot: from.map((p) => [p[0] + d[0], p[1] + d[1]]), sidesByHand: s.sidesByHand && Math.hypot(d[0], d[1]) < 15 })),
  setSide: (i, side) => set((s) => {
    const sides = s.sides.map((x, k) => (k === i ? side : x))
    return { sides, roads: usedRoads(s.roads, sides), sidesByHand: true }
  }),
  setRoad: (id, r) => set((s) => ({ roads: s.roads.map((x) => (x.id === id ? { ...x, ...r } : x)), sidesByHand: true })),
  addRoad: (i) => set((s) => {
    const id = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((c) => !s.roads.some((r) => r.id === c)) ?? `R${s.roads.length}`
    const sides = s.sides.map((x, k): Side => (k === i ? { kind: 'road', road: id } : x))
    return { sides, roads: usedRoads([...s.roads, { id, name: `Road ${id}`, width: 12, listed: false, strip: null, basis: 'guess', note: 'Enter the legal width.' }], sides), sidesByHand: true }
  }),
  applySuggestion: (g) => set({ sides: g.sides, roads: g.roads }),
}))
