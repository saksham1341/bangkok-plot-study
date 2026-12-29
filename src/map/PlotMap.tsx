/** The flat map: draw a plot, drag its corners, and pick a side to label. */
import type { Feature, FeatureCollection } from 'geojson'
import { AttributionControl, Map as MapGL, Marker, setWorkerUrl, type GeoJSONSource, type MapMouseEvent, type MapTouchEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../app/store'
import { toLocal, toLonLat } from '../data/project'
import type { Pt, Shape } from '../rules/geom'
import { parts } from '../rules/geom'

setWorkerUrl(workerUrl)

const SIDE = { neighbour: '#5d6b69', road: '#d1495b', canal: '#2f7f9d', river: '#2f7f9d' }
const empty = { type: 'FeatureCollection' as const, features: [] }
type F = Feature

/** Closer than this, one can place corners; farther out, a click zooms in instead. */
const CLOSE = 14.5
const START = { center: [100.548, 13.722] as [number, number], zoom: 12.4 }

/** Lets the labels ask where a point is on the map. */
export const mapRef: { current: MapGL | null; onMove: (() => void) | null } = { current: null, onMove: null }

/** `footprint` is the design's outline; `safe` the pixels covered by the bars at the top and bottom. */
export const PlotMap = ({ zones, active, footprint, safe }: { zones: FeatureCollection | null; active: boolean; footprint: Shape; safe: { top: number; bottom: number } }) => {
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<MapGL | null>(null)
  const [ready, setReady] = useState(false), [drawn, setDrawn] = useState(false)
  const [failed, setFailed] = useState(false)
  const s = useStore()

  useEffect(() => {
    const at = useStore.getState()
    const m = new MapGL({
      container: host.current!, style: 'https://tiles.openfreemap.org/styles/positron', ...(at.plot.length ? { center: [at.anchor.lon, at.anchor.lat] as [number, number], zoom: 16.4 } : START),
      minZoom: 9.5, maxZoom: 20, maxBounds: [[100.1, 13.35], [101.1, 14.1]], attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, doubleClickZoom: false,
    })
    map.current = mapRef.current = m
    m.on('move', () => mapRef.onMove?.())
    m.touchZoomRotate.disableRotation()
    m.addControl(new AttributionControl({ compact: true }), 'bottom-left')
    m.on('zoom', () => { const z = m.getZoom() >= CLOSE; if (z !== useStore.getState().zoomed) useStore.getState().set({ zoomed: z }) })
    m.on('error', () => { if (!m.isStyleLoaded()) setFailed(true) })
    m.once('load', () => setDrawn(true))
    // Not 'load': that waits for every background tile, and the plot should show at once.
    m.once('style.load', () => {
      const src = (id: string) => m.addSource(id, { type: 'geojson', data: empty })
      ;['zones', 'plot', 'design', 'sides', 'corners', 'draw'].forEach(src)
      m.addLayer({ id: 'zones', type: 'fill', source: 'zones', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.38, 13, 0.26, 16, 0.12] } })
      m.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': ['get', 'c'], 'line-opacity': 0.7, 'line-width': 1.2, 'line-dasharray': [3, 2] } })
      m.addLayer({ id: 'zones-name', type: 'symbol', source: 'zones', minzoom: 11.5, layout: { 'text-field': ['get', 'z'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-padding': 12 }, paint: { 'text-color': '#1c3331', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } })
      m.addLayer({ id: 'plot', type: 'fill', source: 'plot', paint: { 'fill-color': '#f2a33a', 'fill-opacity': 0.28 } })
      m.addLayer({ id: 'design', type: 'fill', source: 'design', paint: { 'fill-color': '#0f5c5c', 'fill-opacity': 0.55 } })
      m.addLayer({ id: 'sides-hit', type: 'line', source: 'sides', paint: { 'line-width': 18, 'line-opacity': 0 } })
      m.addLayer({ id: 'sides', type: 'line', source: 'sides', layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['case', ['get', 'on'], 7, 3.5] } })
      m.addLayer({ id: 'draw', type: 'line', source: 'draw', filter: ['==', '$type', 'LineString'], paint: { 'line-color': '#0f5c5c', 'line-width': 2.5, 'line-dasharray': [2, 1.4] } })
      m.addLayer({ id: 'draw-pts', type: 'circle', source: 'draw', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': ['case', ['get', 'first'], 8, 5], 'circle-color': '#fff', 'circle-stroke-color': '#0f5c5c', 'circle-stroke-width': 2.5 } })
      m.addLayer({ id: 'mids', type: 'circle', source: 'corners', filter: ['==', 'mid', true], paint: { 'circle-radius': 4, 'circle-color': '#fff', 'circle-stroke-color': '#0f5c5c', 'circle-stroke-width': 1.5, 'circle-opacity': 0.9 } })
      m.addLayer({ id: 'corners', type: 'circle', source: 'corners', filter: ['==', 'mid', false], paint: { 'circle-radius': ['case', ['get', 'on'], 8, ['get', 'many'], 3, 6.5], 'circle-color': ['case', ['get', 'on'], '#f2a33a', '#fff'], 'circle-stroke-color': '#0f5c5c', 'circle-stroke-width': 2.5 } })
      setReady(true)
    })

    const local = (e: MapMouseEvent | MapTouchEvent): Pt => toLocal(useStore.getState().anchor, e.lngLat.lng, e.lngLat.lat)
    const hit = (e: MapMouseEvent | MapTouchEvent, layers: string[], r = 0) =>
      m.getLayer(layers[0]) ? m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers }) : []

    // Drawing: click adds a corner, clicking the first one (or a double click) closes the outline.
    let lastClick = 0
    m.on('click', (e) => {
      const st = useStore.getState()
      if (!st.drawing?.length && (st.drawing || st.plot.length < 3)) {
        if (m.getZoom() < CLOSE) return void m.flyTo({ center: e.lngLat, zoom: 16.6, duration: 900 })
        lastClick = performance.now()
        return st.set({ drawing: [local(e)] })
      }
      if (st.drawing) {
        const now = performance.now(), twice = now - lastClick < 320
        lastClick = now
        if (st.drawing.length >= 3 && (twice || hit(e, ['draw-pts'], 8).some((f) => f.properties.first))) return st.finishDrawing()
        if (twice) return
        st.set({ drawing: [...st.drawing, local(e)] })
        return
      }
      const side = hit(e, ['sides-hit'])[0]
      st.set({ activeSide: side && !hit(e, ['corners', 'mids'], 4).length ? (side.properties.i as number) : null, ...(hit(e, ['corners', 'mids'], 6).length ? {} : { activeCorner: null }) })
    })
    m.on('mousemove', (e) => {
      const st = useStore.getState()
      if (st.drawing) {
        m.getCanvas().style.cursor = 'crosshair'
        drawLine(m, [...st.drawing, local(e)], st.drawing.length)
        return
      }
      if (st.dragging) return
      m.getCanvas().style.cursor = hit(e, ['corners', 'mids'], 6).length ? 'grab' : hit(e, ['sides-hit']).length ? 'pointer' : hit(e, ['plot']).length ? 'move' : ''
    })

    // Dragging: a corner, a midpoint (which becomes a new corner), or the whole plot.
    const press = (e: MapMouseEvent | MapTouchEvent) => {
      const st = useStore.getState()
      if (st.drawing || ('originalEvent' in e && (e.originalEvent as MouseEvent).button === 2)) return
      if ('points' in e && e.points.length > 1) return
      const touch = 'points' in e
      const corner = hit(e, ['corners'], touch ? 14 : 6)[0] ?? hit(e, ['mids'], touch ? 10 : 5)[0]
      let move: ((p: Pt) => void) | null = null
      if (corner) {
        let i = corner.properties.i as number
        if (corner.properties.mid) { st.splitSide(i, local(e)); i++ } else st.set({ activeCorner: i, activeSide: null })
        move = (p) => useStore.getState().moveCorner(i, p)
      } else if (hit(e, ['plot']).length && !hit(e, ['sides-hit']).length) {
        const from = st.plot, at = local(e)
        move = (p) => useStore.getState().shift(from, [p[0] - at[0], p[1] - at[1]])
      }
      if (!move) return
      e.preventDefault()
      const go = move, start = e.point
      let moved = false
      const drag = (x: MapMouseEvent | MapTouchEvent) => {
        if (!moved && Math.hypot(x.point.x - start.x, x.point.y - start.y) < 3) return
        if (!moved) { moved = true; useStore.getState().set({ dragging: true }) }
        go(local(x))
      }
      const end = () => { m.off('mousemove', drag); m.off('touchmove', drag); window.removeEventListener('mouseup', end); window.removeEventListener('touchend', end); useStore.getState().set({ dragging: false }) }
      if (touch) { m.on('touchmove', drag); window.addEventListener('touchend', end) } else { m.on('mousemove', drag); window.addEventListener('mouseup', end) }
    }
    m.on('mousedown', press)
    m.on('touchstart', press)
    m.on('contextmenu', (e) => {
      const st = useStore.getState(), c = hit(e, ['corners'], 6)[0]
      if (st.drawing) st.set({ drawing: st.drawing.slice(0, -1) })
      else if (c) st.removeCorner(c.properties.i as number)
    })
    const key = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.defaultPrevented) return
      if (e.key === 'Escape') st.set({ drawing: null, activeSide: null, activeCorner: null, open: null, rule: null })
      if (e.key === 'Enter' && st.drawing) st.finishDrawing()
      if ((e.key === 'Backspace' || e.key === 'Delete') && st.drawing) st.set({ drawing: st.drawing.slice(0, -1) })
      else if ((e.key === 'Backspace' || e.key === 'Delete') && st.activeCorner !== null) st.removeCorner(st.activeCorner)
    }
    window.addEventListener('keydown', key)
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(host.current!)
    return () => { window.removeEventListener('keydown', key); ro.disconnect(); m.remove(); map.current = mapRef.current = null }
  }, [])

  // Show the current plot.
  useEffect(() => {
    const m = map.current
    if (!ready || !m || !active) return
    const ll = (p: Pt) => toLonLat(s.anchor, p)
    const n = s.plot.length, show = n >= 3 && !s.drawing
    const set = (id: string, features: F[]) => (m.getSource(id) as GeoJSONSource).setData({ type: 'FeatureCollection', features })
    set('plot', show ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...s.plot, s.plot[0]].map(ll)] } }] : [])
    set('sides', show ? s.plot.map((p, i): F => ({ type: 'Feature', properties: { i, c: SIDE[s.sides[i]?.kind ?? 'neighbour'], on: i === s.activeSide }, geometry: { type: 'LineString', coordinates: [ll(p), ll(s.plot[(i + 1) % n])] } })) : [])
    set('corners', show ? s.plot.flatMap((p, i): F[] => {
      const q = s.plot[(i + 1) % n]
      return [
        { type: 'Feature', properties: { i, mid: false, on: i === s.activeCorner, many: n > 40 }, geometry: { type: 'Point', coordinates: ll(p) } },
        ...(n > 40 ? [] : [{ type: 'Feature', properties: { i, mid: true, on: false }, geometry: { type: 'Point', coordinates: ll([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) } } as F]),
      ]
    }) : [])
    if (!s.drawing) (m.getSource('draw') as GeoJSONSource).setData(empty)
    else drawLine(m, s.drawing, s.drawing.length)
    set('design', show && !s.dragging ? parts(footprint).map((rings): F => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: rings.map((r) => [...r, r[0]].map(ll)) } })) : [])
  }, [ready, active, footprint, s.dragging, s.anchor, s.plot, s.sides, s.activeSide, s.activeCorner, s.drawing])

  // Mark the place that was searched for.
  useEffect(() => {
    if (!s.found || !map.current) return
    const el = document.createElement('div')
    el.className = 'found-pin'; el.textContent = s.found.name
    const k = new Marker({ element: el, anchor: 'bottom' }).setLngLat(s.found.at).addTo(map.current)
    return () => { k.remove() }
  }, [s.found])

  useEffect(() => { if (ready && zones) (map.current!.getSource('zones') as GeoJSONSource).setData(zones) }, [ready, zones])

  // Centre on the plot when a new one is loaded, or when the map comes up.
  useEffect(() => {
    const m = map.current, st = useStore.getState()
    if (!ready || !m) return
    m.resize()
    if (st.plot.length < 3) return void (st.flight && m.flyTo({ ...START, duration: 800 }))
    const c = st.plot.map((p) => toLonLat(st.anchor, p)), x = c.map((p) => p[0]), y = c.map((p) => p[1])
    m.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: room(m, safe), maxZoom: 18, duration: active ? 600 : 0 })
  }, [ready, s.flight, active])

  return (
    <div className="map" ref={host} role="application" aria-label="Map for drawing the plot">
      {!drawn && !failed && active && <p className="wait">Loading the map</p>}
      {failed && <p className="map-note">The background map did not load. You can still draw and edit the plot.</p>}
    </div>
  )
}

/** Space to leave round the plot, for the bars above and below and the labels beside it. */
const room = (m: MapGL, safe: { top: number; bottom: number }) => {
  const { clientWidth: w, clientHeight: h } = m.getContainer(), side = Math.min(320, w * 0.24), spare = Math.max(0, h - safe.top - safe.bottom)
  return { top: safe.top + spare * 0.28, bottom: safe.bottom + spare * 0.1, left: side, right: side }
}

const drawLine = (m: MapGL, pts: Pt[], placed: number) => {
  const o = useStore.getState().anchor, c = pts.map((p) => toLonLat(o, p))
  ;(m.getSource('draw') as GeoJSONSource | undefined)?.setData({
    type: 'FeatureCollection',
    features: [
      ...(c.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: placed > 1 && c.length > 2 ? [...c, c[0]] : c } } as F] : []),
      ...c.slice(0, placed).map((q, i): F => ({ type: 'Feature', properties: { first: i === 0 }, geometry: { type: 'Point', coordinates: q } })),
    ],
  })
}
