/** Labels that sit on the view and point at the thing they describe, and the round handles on the plot. They follow the map or the 3D view as it moves. */
import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { toLonLat } from '../data/project'
import { mapRef } from '../map/PlotMap'
import type { Pt } from '../rules/geom'
import { sceneRef } from '../scene/View3D'
import { arrange, type Item } from './arrange'
import { Icon, type IconName } from './Icon'
import type { P3 } from './spots'
import { useStore } from './store'

export interface Label {
  id: string; at: P3; head: ReactNode; icon?: IconName
  /** Controls that are always there, next to the name. */
  tools?: ReactNode
  /** Shown when the label is open. */
  body?: ReactNode
  tone?: 'pass' | 'fail' | 'check'; top?: boolean; keep?: boolean
  /** A measured distance to draw in the view. */
  line?: [P3, P3]
  /** Parts of the building to light up while the pointer is on the label. */
  parts?: string[]
}
export interface Safe { top: number; bottom: number }

const flat = (x: number, y: number, map: boolean, z = 0): Pt | null => {
  if (!map) return sceneRef.current?.project(x, y, z) ?? null
  const m = mapRef.current
  if (!m) return null
  const q = m.project(toLonLat(useStore.getState().anchor, [x, y]) as [number, number])
  return [q.x, q.y]
}

export const Pins = ({ labels, open, onOpen, map, safe, tall, stale }: { labels: Label[]; open: string | null; onOpen: (id: string | null) => void; map: boolean; safe: Safe; tall: number; stale: boolean }) => {
  const root = useRef<HTMLDivElement>(null), was = useRef(new Map<string, 'left' | 'right'>()), now = useRef({ labels, map, safe, tall, open })
  now.current = { labels, map, safe, tall, open }
  const { plot, step } = useStore()

  const place = useCallback(() => {
    const el = root.current, { labels, map, safe, tall, open } = now.current
    if (!el) return
    const W = el.clientWidth, H = el.clientHeight, plot = useStore.getState().plot
    const at = (p: P3) => flat(p[0], p[1], map, p[2])
    // The plot and building as they appear on the screen; the labels go to either side of it.
    const pts = plot.flatMap((p) => [at([p[0], p[1], 0]), ...(map ? [] : [at([p[0], p[1], tall * 0.6])])]).filter((p): p is Pt => !!p)
    const hub = pts.length ? { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) } : { x0: W / 2, x1: W / 2, y0: H / 2, y1: H / 2 }
    // Measure everything first and write afterwards, so the browser lays the page out once and not once per label.
    const items: Item[] = [], spot = new Map<string, Pt>(), pins = new Map<string, HTMLElement>(), size = new Map<string, Pt>()
    for (const l of labels) {
      const p = at(l.at), pin = el.querySelector<HTMLElement>(`[data-pin="${CSS.escape(l.id)}"]`)
      if (!p || !pin) continue
      const w = pin.offsetWidth, h = pin.offsetHeight
      spot.set(l.id, p); pins.set(l.id, pin); size.set(l.id, [w, h]); items.push({ id: l.id, x: p[0], y: l.top && map ? hub.y0 : p[1], w, h, top: l.top && l.id !== open, keep: l.keep || l.id === open })
    }
    // On a phone an open label lies across the bottom, and the others stay above it.
    const narrow = W < 760, sheet = narrow ? items.findIndex((i) => i.id === open) : -1, area = { x0: narrow ? 8 : 12, y0: safe.top + 8, x1: W - (narrow ? 8 : 62), y1: H - safe.bottom - 8 }
    const low = sheet < 0 ? null : items.splice(sheet, 1)[0]
    if (low) area.y1 -= low.h + 8
    const out = arrange(items, area, hub, was.current, W < 980 && useStore.getState().step < 3)
    if (low) out.set(low.id, { x: (W - low.w) / 2, y: area.y1 + 8, side: 'left' })
    for (const l of labels) {
      const pin = pins.get(l.id) ?? el.querySelector<HTMLElement>(`[data-pin="${CSS.escape(l.id)}"]`), [w, h] = size.get(l.id) ?? [0, 0], lead = el.querySelector<SVGLineElement>(`[data-lead="${CSS.escape(l.id)}"]`), dot = el.querySelector<SVGCircleElement>(`[data-dot="${CSS.escape(l.id)}"]`), rule = el.querySelector<SVGLineElement>(`[data-rule="${CSS.escape(l.id)}"]`)
      const o = out.get(l.id), p = spot.get(l.id), show = !!o && !!p
      if (pin) { pin.style.visibility = show ? 'visible' : 'hidden'; if (o) pin.style.transform = `translate(${Math.round(o.x)}px, ${Math.round(o.y)}px)` }
      lead?.setAttribute('visibility', show ? 'visible' : 'hidden'); dot?.setAttribute('visibility', show ? 'visible' : 'hidden')
      if (o && p && pin) {
        const x = o.side === 'top' ? Math.max(o.x + 10, Math.min(p[0], o.x + w - 10)) : o.side === 'left' ? o.x + w : o.x, y = o.side === 'top' ? o.y + h : Math.max(o.y + 10, Math.min(p[1], o.y + h - 10))
        line(lead, [x, y], p); dot?.setAttribute('cx', `${p[0]}`); dot?.setAttribute('cy', `${p[1]}`)
      }
      const a = l.line && at(l.line[0]), b = l.line && at(l.line[1])
      rule?.setAttribute('visibility', a && b && !map ? 'visible' : 'hidden')
      if (a && b) line(rule, a, b)
    }
    el.querySelectorAll<HTMLElement>('[data-at]').forEach((k) => {
      const [x, y] = k.dataset.at!.split(',').map(Number), p = at([x, y, 0.5])
      // No room for this dot between its two corners on the screen: it shows again when you zoom in.
      const [a, b] = k.dataset.ends ? [0, 2].map((i) => { const e = k.dataset.ends!.split(',').map(Number); return at([e[i], e[i + 1], 0.5]) }) : [null, null]
      k.style.visibility = p && !(a && b && len(a, b) < 44) ? 'visible' : 'hidden'
      if (p) k.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -50%)`
    })
    const needle = document.querySelector<SVGElement>('.compass svg')
    if (needle) needle.style.transform = `rotate(${map ? 0 : sceneRef.current?.heading() ?? 0}rad)`
  }, [])

  useLayoutEffect(place)
  useEffect(() => {
    const scene = sceneRef.current
    if (scene) scene.onFrame = () => { if (!now.current.map) place() }
    mapRef.onMove = () => { if (now.current.map) place() }
    const ro = new ResizeObserver(place)
    ro.observe(root.current!)
    // Fonts can arrive after the first measure and change the size of every label.
    document.fonts?.ready.then(place)
    return () => { if (scene) scene.onFrame = null; mapRef.onMove = null; ro.disconnect() }
  }, [])

  const light = (l: Label | null) => { if (!useStore.getState().rule) sceneRef.current?.light(l?.parts ?? [], true) }
  return (
    <div className="pins" ref={root} data-stale={stale || undefined}>
      <svg aria-hidden="true">
        {labels.map((l) => <g key={l.id} data-tone={l.tone}>{l.line && <line className="measure" data-rule={l.id} />}<line className="lead-line" data-lead={l.id} /><circle data-dot={l.id} r="4" /></g>)}
      </svg>
      {labels.map((l) => {
        const on = open === l.id
        return (
          <section key={l.id} className={l.top ? 'pin top' : 'pin'} data-pin={l.id} data-tone={l.tone} data-open={on || undefined} onPointerEnter={() => light(l)} onPointerLeave={() => light(null)}>
            <div className="pin-row">
              {l.body ? <button className="pin-head" aria-expanded={on} onClick={() => onOpen(on ? null : l.id)}>{l.icon && <Icon name={l.icon} />}<span>{l.head}</span><i>{on ? <Icon name="close" size={16} /> : <Icon name="chevron" size={14} />}</i></button> : <div className="pin-head">{l.icon && <Icon name={l.icon} />}<div>{l.head}</div></div>}
              {l.tools}
            </div>
            {on && l.body && <div className="pin-body">{l.body}</div>}
          </section>
        )
      })}
      {step === 1 && !map && plot.length <= 40 && <Corners />}
      {step === 2 && plot.length <= 40 && <SideDots />}
    </div>
  )
}
const line = (el: SVGLineElement | null, a: Pt, b: Pt) => { el?.setAttribute('x1', `${a[0]}`); el?.setAttribute('y1', `${a[1]}`); el?.setAttribute('x2', `${b[0]}`); el?.setAttribute('y2', `${b[1]}`) }
const len = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Handles for reshaping the plot in 3D. Arrow keys move the focused corner by a metre, ten with Shift. */
const Corners = () => {
  const { plot, activeCorner, dragging } = useStore(), n = plot.length
  const grab = (i: number, isNew: boolean) => (e: PointerEvent) => {
    if (e.button) return
    e.stopPropagation()
    const x0 = e.clientX, y0 = e.clientY, st = useStore.getState(), a = plot[i], b = plot[(i + 1) % n], k = isNew ? i + 1 : i, id = e.pointerId
    // Hold the corner where it was gripped, so it does not jump to the pointer.
    const from = sceneRef.current?.ground(x0, y0), at: Pt = isNew ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a
    if (!from) return
    let moved = false
    // The panel below may change height now. Keep the view still, or the ground would slide under the finger.
    if (sceneRef.current) sceneRef.current.held = true
    if (!isNew) st.set({ activeCorner: i })
    const move = (q: globalThis.PointerEvent) => {
      if (q.pointerId !== id || (!moved && Math.hypot(q.clientX - x0, q.clientY - y0) < 3)) return
      if (!moved) { moved = true; if (isNew) st.splitSide(i, at); st.set({ dragging: true, activeCorner: k }) }
      const p = sceneRef.current?.ground(q.clientX, q.clientY)
      if (p) st.moveCorner(k, [at[0] + p[0] - from[0], at[1] + p[1] - from[1]])
    }
    const end = (q: globalThis.PointerEvent) => {
      if (q.pointerId !== id) return
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end)
      if (sceneRef.current) sceneRef.current.held = false
      if (moved) st.set({ dragging: false })
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end)
  }
  const nudge = (i: number) => (e: React.KeyboardEvent) => {
    const d = ({ ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, Pt>)[e.key]
    if (!d) return
    e.preventDefault()
    const by = e.shiftKey ? 10 : 1, t = sceneRef.current?.heading() ?? 0, c = Math.cos(t), s = Math.sin(t)
    useStore.getState().moveCorner(i, [plot[i][0] + by * (d[0] * c - d[1] * s), plot[i][1] + by * (d[0] * s + d[1] * c)])
  }
  return (
    <>
      {plot.map((p, i) => <button key={`c${i}`} className="knob" data-at={`${p[0]},${p[1]}`} data-on={activeCorner === i || undefined} aria-label={`Corner ${i + 1}. Drag, or use the arrow keys, to move it.`} onFocus={() => useStore.getState().set({ activeCorner: i })} onPointerDown={grab(i, false)} onKeyDown={nudge(i)} onContextMenu={(e) => { e.preventDefault(); useStore.getState().removeCorner(i) }} />)}
      {plot.map((p, i) => { const q = plot[(i + 1) % n]; return <span key={`m${i}`} className="knob mid" data-ends={`${p[0]},${p[1]},${q[0]},${q[1]}`} data-at={`${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2}`} title="Drag to add a corner" onPointerDown={grab(i, true)} /> })}
      {dragging && activeCorner !== null && plot[activeCorner] && [activeCorner, (activeCorner + n - 1) % n].map((i) => { const p = plot[i], q = plot[(i + 1) % n]; return <span key={`l${i}`} className="length" data-at={`${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2}`}>{len(p, q).toFixed(1)} m</span> })}
    </>
  )
}

/** A dot on every side. Clicking it opens a label where you say what lies beyond that side. */
const SideDots = () => {
  const { plot, sides, activeSide, set } = useStore()
  return <>{plot.map((p, i) => {
    const q = plot[(i + 1) % plot.length], k = sides[i]?.kind ?? 'neighbour'
    return <button key={i} className="knob side" data-kind={k} data-on={activeSide === i || undefined} data-at={`${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2}`} aria-label={`Side ${i + 1}, ${len(p, q).toFixed(1)} m, faces ${k === 'neighbour' ? "a neighbour's land" : `a ${k}`}. Change it.`} onClick={() => set({ activeSide: activeSide === i ? null : i, open: null })} />
  })}</>
}
