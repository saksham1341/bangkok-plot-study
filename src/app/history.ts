/** Undo and redo for everything that changes the study. Looking around, opening labels and changing step are not steps to undo. */
import { create } from 'zustand'
import { useStore, type State } from './store'

const KEYS = ['anchor', 'plot', 'sides', 'roads', 'sidesByHand', 'use', 'zone', 'reading', 'storey', 'homeSize', 'hotelAreaPerRoom', 'design'] as const
type Snap = Pick<State, (typeof KEYS)[number]>
const snap = (s: State): Snap => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as Snap
/** Changes of the same thing that follow each other this quickly, like a slider being moved, are undone together. */
const TOGETHER = 700, MOST = 100

interface History { past: Snap[]; future: Snap[] }
export const useHistory = create<History>()(() => ({ past: [], future: [] }))

let now: Snap = snap(useStore.getState()), last = { keys: '', at: 0 }, restoring = false
useStore.subscribe((s) => {
  if (restoring || s.dragging) return
  const changed = KEYS.filter((k) => s[k] !== now[k])
  if (!changed.length) return
  const next = snap(s), keys = changed.join(), t = Date.now(), before = now
  now = next
  // Sides and roads read from the map follow from the plot; they are not something the user did.
  if (!s.sidesByHand && !before.sidesByHand && changed.every((k) => k === 'sides' || k === 'roads')) return
  const together = keys === last.keys && t - last.at < TOGETHER && !changed.includes('plot')
  last = { keys, at: t }
  if (!together) useHistory.setState((h) => ({ past: [...h.past, before].slice(-MOST), future: [] }))
})

const go = (to: Snap) => {
  const s = useStore.getState(), jump = to.anchor !== s.anchor || !s.plot.length || !to.plot.length
  now = to; last = { keys: '', at: 0 }; restoring = true
  s.set({ ...to, ...(to.plot.length ? {} : { step: 1 as const }), moved: true, drawing: null, activeSide: null, activeCorner: null, open: null, rule: null, flight: s.flight + (jump ? 1 : 0) })
  restoring = false
}
/** While drawing, undo takes back the last corner instead. */
export const undo = () => {
  const s = useStore.getState(), { past, future } = useHistory.getState()
  if (s.drawing) return s.set({ drawing: s.drawing.length ? s.drawing.slice(0, -1) : null })
  if (!past.length || s.dragging) return
  useHistory.setState({ past: past.slice(0, -1), future: [now, ...future] })
  go(past.at(-1)!)
}
export const redo = () => {
  const { past, future } = useHistory.getState(), s = useStore.getState()
  if (!future.length || s.drawing || s.dragging) return
  useHistory.setState({ past: [...past, now], future: future.slice(1) })
  go(future[0])
}
