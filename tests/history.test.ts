import { beforeEach, expect, test, vi } from 'vitest'
import { redo, undo, useHistory } from '../src/app/history'
import { useStore } from '../src/app/store'

const s = () => useStore.getState(), steps = () => useHistory.getState().past.length
const box: [number, number][] = [[100.535, 13.708], [100.536, 13.708], [100.536, 13.709], [100.535, 13.709]]
beforeEach(() => { vi.useFakeTimers(); s().clear(); vi.advanceTimersByTime(5000); s().place(box); vi.advanceTimersByTime(5000); useHistory.setState({ past: [], future: [] }) })
test('undo and redo go back and forth over every kind of change', () => {
  const start = s().plot
  s().moveCorner(0, [-80, -80]); vi.advanceTimersByTime(1000); s().set({ use: 'hotel' }); vi.advanceTimersByTime(1000); s().set({ reading: 'looser' })
  expect(steps()).toBe(3)
  undo(); undo(); undo(); undo()
  expect([s().plot, s().use, s().reading]).toEqual([start, 'condo', 'strict'])
  redo(); redo(); redo(); redo()
  expect([s().plot[0], s().use, s().reading]).toEqual([[-80, -80], 'hotel', 'looser'])
})
test('a drag or a slider is one step, two separate changes are two', () => {
  s().set({ dragging: true }); for (let i = 0; i < 30; i++) s().moveCorner(1, [50 + i, 0]); s().set({ dragging: false }); expect(steps()).toBe(1)
  vi.advanceTimersByTime(1000); for (let i = 0; i < 20; i++) { s().set({ homeSize: 40 + i }); vi.advanceTimersByTime(40) } expect(steps()).toBe(2)
  vi.advanceTimersByTime(1000); s().set({ homeSize: 90 }); expect(steps()).toBe(3)
})
test('roads read from the map are not a step, and do not lose what can be redone', () => {
  s().set({ use: 'office' }); undo(); expect(useHistory.getState().future.length).toBe(1)
  s().applySuggestion({ sides: s().plot.map(() => ({ kind: 'neighbour' as const })), roads: [] })
  expect([steps(), useHistory.getState().future.length]).toEqual([0, 1])
})
test('start over can be undone, looking around is not a step, and drawing takes back corners', () => {
  const plot = s().plot; s().go(3); s().set({ open: 'area', flat: true, hour: 15 }); expect(steps()).toBe(0)
  s().clear(); expect(s().plot).toEqual([]); undo(); expect(s().plot).toEqual(plot)
  s().startDrawing(); s().set({ drawing: [[0, 0], [5, 0]] }); undo(); expect(s().drawing).toEqual([[0, 0]]); undo(); undo(); expect(s().drawing).toBeNull(); expect(s().plot).toEqual(plot)
})
