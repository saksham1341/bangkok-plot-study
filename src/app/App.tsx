import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { loadStations, nearestStation, type Station } from '../data/stations'
import { suggest } from '../data/suggest'
import type { Tile } from '../data/tiles'
import { loadZones, ZONE_KEY, zoneFeatures, zoneStatus, type Zones } from '../data/zones'
import { mapRef, PlotMap } from '../map/PlotMap'
import { SHAPING } from '../rules/clauses'
import { study as work } from '../rules/envelope'
import type { Brief, Site, Study } from '../rules/types'
import { sunAt } from '../scene/sun'
import { saveModel } from '../scene/download'
import { sceneRef, View3D } from '../scene/View3D'
import { Help } from './Help'
import { redo, undo, useHistory } from './history'
import { Icon } from './Icon'
import { labelsFor } from './labels'
import { nameOf } from './naming'
import { Pins, type Safe } from './Pins'
import { Search } from './Search'
import { pack, unpack } from './share'
import { Ask, StepBar, STEPS } from './Steps'
import { SunPanel } from './SunPanel'
import { useStore, type Step } from './store'
import { DesignTray, PlotTray, Pop, RuleTray, shut, UseTray } from './Trays'
import { useDesigns } from './useDesigns'
import type { Proposal } from './worker'

/** Load the study in the address, if there is one. */
const readLink = () => {
  const g = location.hash.length > 1 ? unpack(location.hash) : null
  if (g) useStore.getState().place(g.corners, { ...g.more, step: 3 })
  return !!g
}
// Before the first draw, so the map opens at the plot and does not first download all of Bangkok.
const opened = readLink()

export const App = () => {
  const s = useStore()
  // undefined = still loading, null = could not be loaded
  const [zones, setZones] = useState<Zones | null | undefined>(undefined)
  const [stations, setStations] = useState<Station[]>([])
  const [envelope, setEnvelope] = useState(true)
  const [building, setBuilding] = useState(true)
  const [no3d, setNo3d] = useState(false), [city, setCity] = useState<unknown>(null), [copied, setCopied] = useState(false)
  const past = useHistory((h) => h.past.length), future = useHistory((h) => h.future.length)
  // The bars at the top and bottom cover part of the view, so the view and the labels keep clear of them.
  const top = useRef<HTMLDivElement>(null), bottom = useRef<HTMLDivElement>(null), [safe, setSafe] = useState<Safe>({ top: 70, bottom: 150 }), [small, setSmall] = useState(innerWidth < 760)
  useLayoutEffect(() => {
    const read = () => { setSafe({ top: Math.round(top.current!.getBoundingClientRect().bottom), bottom: Math.round(innerHeight - bottom.current!.getBoundingClientRect().top) }); setSmall(innerWidth < 760) }
    const ro = new ResizeObserver(read)
    ro.observe(top.current!); ro.observe(bottom.current!); ro.observe(document.body); read()
    return () => ro.disconnect()
  }, [])

  useEffect(() => { loadStations().then(setStations, () => setStations([])); loadZones().then(setZones, () => setZones(null))
    if (!opened && location.hash.length > 1) say('That link could not be read. Draw a plot or pick an example.')
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range' && e.target.type !== 'checkbox'
      if (e.key === 'Escape') { const d = document.querySelector<HTMLDetailsElement>('details.pop[open]'); if (d) { d.querySelector('summary')?.focus(); shut(); e.preventDefault() } }
      if (typing || e.altKey || !(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' || k === 'y') { e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo() }
    }
    window.addEventListener('hashchange', readLink); window.addEventListener('keydown', key, true)
    return () => { window.removeEventListener('hashchange', readLink); window.removeEventListener('keydown', key, true) }
  }, [])
  // Keep the address up to date, so a reload or a copied address brings back the same study.
  useEffect(() => {
    if (s.dragging || s.drawing) return
    if (s.plot.length < 3) { if (s.moved && location.hash) history.replaceState(null, '', location.pathname + location.search); return }
    const t = setTimeout(() => history.replaceState(null, '', `#${pack(useStore.getState())}`), 400)
    return () => clearTimeout(t)
  }, [s])
  const [notice, setNotice] = useState<{ text: string; undo?: boolean } | null>(null), say = (text: string, undo = false) => setNotice({ text, undo })
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), notice.undo ? 8000 : 4500); return () => clearTimeout(t) }, [notice])
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 2200); return () => clearTimeout(t) }, [copied])
  const share = async () => {
    const link = `${location.origin}${location.pathname}#${pack(useStore.getState())}`
    history.replaceState(null, '', link)
    try { await navigator.clipboard.writeText(link); setCopied(true); say('Link copied. It opens this exact plot and design.') } catch { say('Copy the address of this page. It opens this exact plot and design.') }
  }
  useEffect(() => { if (s.plot.length >= 3) s.set({ station: nearestStation(stations, s.anchor, s.plot) }) }, [stations, s.anchor, s.plot])

  // When the map tiles arrive, guess what each side faces, unless the user has said so.
  const seen = useRef<Tile[]>([])
  const onTiles = useCallback((tiles: Tile[]) => {
    seen.current = tiles; setCity(useStore.getState().anchor)
    const st = useStore.getState()
    if (st.sidesByHand || st.dragging || st.plot.length < 3) return
    st.applySuggestion(suggest(st.plot, tiles))
  }, [])

  const zone = useMemo(() => (zones && s.plot.length >= 3 ? zoneStatus(zones, s.anchor, s.plot) : null), [zones, s.anchor, s.plot])
  const zoneId = s.zone ?? zone?.id ?? 'none', waiting = zones === undefined && !s.zone
  const brief: Brief = useMemo(() => ({ zone: zoneId, use: s.use, reading: s.reading, storey: s.storey, homeSize: s.homeSize, hotelAreaPerRoom: s.hotelAreaPerRoom }), [zoneId, s.use, s.reading, s.storey, s.homeSize, s.hotelAreaPerRoom])
  const site: Site = useMemo(() => ({ plot: s.plot, sides: s.sides, roads: s.roads, station: s.station }), [s.plot, s.sides, s.roads, s.station])
  const study = useMemo(() => work(site, brief), [site, brief])
  const drawnZones = useMemo(() => (zones ? zoneFeatures(zones) : null), [zones])
  const { proposals, fresh } = useDesigns(site, brief, !study.problem && !waiting)

  // Show the picked design, or the best other one if that shape does not fit here.
  const picked = proposals.find((p) => p.shape === s.design && p.design) ?? proposals.filter((p) => p.design).reduce<Proposal | null>((a, b) => (!a || b.design!.floorArea > a.design!.floorArea * 1.02 ? b : a), null)
  const design = picked?.design ?? null
  const slices = (design && study.classes.find((c) => c.id === design.cls && !c.blocked)?.slices) || study.best?.slices || NONE
  const without = useMemo(() => {
    const shown = design && study.classes.find((c) => c.id === design.cls)
    if (!shown || !s.rule || !(SHAPING as readonly string[]).includes(s.rule)) return null
    const c = work(site, { ...brief, without: s.rule }).classes.find((q) => q.id === shown.id)
    return c && !c.blocked ? { slices: c.slices, floorArea: c.maxFloorArea, tallest: c.tallest, now: shown, drawn: !UNSEEN.includes(s.rule) } : null
  }, [site, brief, study, design, s.rule])
  const sun = useMemo(() => sunAt(s.day, s.hour), [s.day, s.hour])

  const has = s.plot.length >= 3 && !s.drawing, ready = has && study.fix !== 'plot'
  // Drawing always happens on the flat map. After that it is 3D, unless the user picks 2D.
  const map = !has || s.flat || no3d, best = study.best
  const tall = design ? design.height * 1.15 : best ? Math.min(best.tallest, Math.max(60, (4 * best.maxFloorArea) / (0.32 * study.plotArea))) : 30
  const labels = useMemo(() => (has ? labelsFor(s.step, { study, brief, site, zone, picked, without, small, tall }) : []), [has, s.step, s.activeSide, s.rule, s.zone, study, brief, site, zone, picked, without, small, tall])
  const openLabel = (id: string | null) => { shut(); s.set(s.step === 4 ? { rule: id } : { open: id }) }
  /** A click on the building opens the label about that part. */
  const pick = (part: string | null) => {
    shut()
    const id = part && (s.step === 3 ? PART_FACT : s.step === 4 ? PART_RULE : {})[part]
    openLabel(id && (s.step === 3 || picked?.checks.some((c) => c.id === id)) ? id : null)
    if (s.activeSide !== null) s.set({ activeSide: null })
  }
  const place = has ? [...s.roads].sort((a, b) => b.width - a.width)[0]?.name ?? 'Your plot' : 'Bangkok'
  useEffect(() => { document.title = `${has ? `${place}, ` : ''}Plot study${has ? '' : ', Bangkok'}` }, [has, place])
  const zoom = (by: number) => { if (map) mapRef.current?.zoomTo(mapRef.current.getZoom() + (by < 1 ? 1 : -1)); else sceneRef.current?.zoom(by) }
  const look = (
    <button onClick={() => s.set({ flight: s.flight + 1 })} aria-label="Recentre" title="Bring the plot back to the middle"><Icon name="centre" /></button>
  )
  const good = picked?.checks.filter((c) => c.pass).length ?? 0, total = picked?.checks.length ?? 0

  return (
    <div className="app" data-step={s.step} data-empty={!has || undefined} data-view={map ? '2d' : '3d'} data-stale={(waiting || (!!best && !fresh)) || undefined} onPointerDown={(e) => { if (e.target instanceof HTMLCanvasElement) shut() }}>
      <main>
        <div className="view" hidden={!map}><PlotMap zones={drawnZones} active={map} footprint={design?.footprint ?? NONE} safe={safe} /></div>
        <div className="view" hidden={map}>
          <View3D active={!map} safe={safe} tall={tall} slices={slices} showEnvelope={envelope} ghost={without?.drawn ? without.slices : NONE} design={building ? design : null} use={s.use} sun={sun} onTiles={onTiles} onPick={pick} onFail={() => setNo3d(true)} />
        </div>
        {has && <Pins labels={labels} open={s.step === 4 ? s.rule : s.open} onOpen={openLabel} map={map} safe={safe} tall={tall} stale={!!best && !fresh} />}
        {!map && <p className="credits">Map © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Buildings also from Overture Maps, Microsoft, Google Open Buildings. Heights are approximate.</p>}
        {!map && city !== s.anchor && <p className="wait">Loading the city around your plot</p>}
        {map && !has && <ul className="key" aria-label="Zones on the map">{ZONE_KEY.map(([name, colors]) => <li key={name}>{colors.map((c) => <i key={c} style={{ background: c }} />)} {name}</li>)}</ul>}
      </main>

      <div className="bar-top" ref={top}>
        <div className="brand">
          <h1><Mark /><span>Plot study</span><small>{place}</small></h1>
          {(has || past > 0 || future > 0) && (
            <div className="group" role="group" aria-label="Changes">
              <button aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!past} onClick={undo}><Icon name="undo" /></button>
              <button aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!future} onClick={redo}><Icon name="redo" /></button>
              {has && <button className="again" aria-label="Start over" title="Start over with an empty map" onClick={() => { s.clear(); say('Plot removed.', true) }}><Icon name="restart" /></button>}
            </div>
          )}
        </div>
        <div className="lead">
          <Ask {...asking(s.step, { study, drawing: s.drawing, zoomed: s.zoomed, has, map, noRoad: !s.roads.length, verdict: design && picked ? { name: nameOf(picked.shape, design), good, total } : null, none: !!best && fresh && !design })} />
          {!has && !s.drawing?.length && <Search />}
        </div>
        <div className="tools">
          {has && <div className="segmented" role="group" aria-label="View"><button aria-pressed={map} onClick={() => s.set({ flat: true })}>2D</button><button aria-pressed={!map} disabled={no3d} title={no3d ? 'This browser cannot show 3D' : undefined} onClick={() => s.set({ flat: false })}>3D</button></div>}
          {has && small && look}
          {!map && <SunPanel altitude={sun.altitude} />}
          {!map && <Pop name="tool" title="Layers" label={<Icon name="layers" />}>
            <h3>Show</h3>
            <label className="check"><input type="checkbox" checked={building} onChange={(e) => setBuilding(e.target.checked)} /> Building</label>
            <label className="check"><input type="checkbox" checked={envelope} onChange={(e) => setEnvelope(e.target.checked)} /> Allowed space (orange)</label>
          </Pop>}
          {!small && <Help map={map} />}
        </div>
      </div>
      {!small && (
        <div className="look" role="group" aria-label="Move the view" style={{ bottom: map ? 40 : 30 }}>
          {has && !map && <button className="compass" aria-label="Turn north to the top" title="Turn north to the top" onClick={() => sceneRef.current?.north()}><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2 14.500 11h-7Z" fill="#d1495b" /><path d="M11 20 7.500 11h7Z" fill="#b9c4c2" /></svg></button>}
          {has && look}
          <button aria-label="Zoom in" title="Zoom in" onClick={() => zoom(0.72)}><Icon name="plus" /></button>
          <button aria-label="Zoom out" title="Zoom out" onClick={() => zoom(1.4)}><Icon name="minus" /></button>
        </div>
      )}

      <div className="bar-bottom" ref={bottom}>
        {s.step === 1 && <PlotTray />}
        {s.step === 2 && <UseTray onGuess={() => { s.set({ sidesByHand: false, activeSide: null }); s.applySuggestion(suggest(s.plot, seen.current)) }} />}
        {s.step === 3 && best && <DesignTray proposals={proposals} picked={picked} busy={!fresh} />}
        {s.step === 4 && <RuleTray picked={picked} brief={brief} study={study} onSave={() => saveModel(s.plot, design, s.use, slices).then(() => say('3D file saved (.glb, in metres).'), () => say('The 3D file could not be made. Try again.'))} />}
        {has && (
          <div className="dock">
            <StepBar ready={ready} />
            {s.step < 4 ? <button className="primary next" disabled={!ready} onClick={() => s.go((s.step + 1) as Step)}><b>Next<span>: {STEPS[(s.step + 1) as Step]}</span></b><Icon name="chevron" size={16} /></button> : <button className="primary next" onClick={share}><Icon name={copied ? 'check' : 'link'} /><b>{copied ? 'Copied' : 'Copy link'}</b></button>}
          </div>
        )}
      </div>
      <div className="notice" role="status" style={{ bottom: safe.bottom + 12 }}>{notice && <p key={notice.text}>{notice.text}{notice.undo && <button onClick={() => { undo(); setNotice(null) }}>Undo</button>}</p>}</div>
    </div>
  )
}
const NONE: never[] = []
const Mark = () => <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 28V14l8-4v4l8-6v20z" fill="#0f5c5c" /><path d="M20 28V12l8 4v12z" fill="#f2a33a" /></svg>
/** Rules whose missing space would look the same, so it is not drawn in red. */
const UNSEEN = ['far', 'use-size', 'open']
const PART_FACT: Record<string, string> = { floors: 'main', terraces: 'main', roof: 'area', 'rescue area': 'area', parking: 'parking', 'entrance floor': 'parking', driveway: 'open', planting: 'open' }
const PART_RULE: Record<string, string> = { floors: 'height', terraces: 'height', roof: 'roof', 'rescue area': 'roof', parking: 'parking', 'entrance floor': 'parking', driveway: 'fire-road', planting: 'planted' }

/** What the line at the top says: what to do now, or what is wrong and where to fix it. */
const asking = (step: Step, f: { study: Study; drawing: unknown[] | null; zoomed: boolean; has: boolean; map: boolean; noRoad: boolean; verdict: { name: string; good: number; total: number } | null; none: boolean }): Parameters<typeof Ask>[0] => {
  const { study } = f
  if (f.drawing) return { title: 'Draw your plot', text: !f.zoomed && !f.drawing.length ? 'Find your area below, or click it on the map to zoom in.' : f.drawing.length < 3 ? 'Click the map at each corner of your land.' : 'Click the first corner to finish, or add more corners.' }
  if (!f.has) return { title: 'Where is your plot?', text: 'Find the area, then draw your land to see what the law lets you build on it.' }
  const bad = study.problem ?? (study.best ? null : `Nothing fits here. ${study.classes.find((c) => c.id === 'low')?.blocked ?? 'The rules leave no room'}.`)
  // The outline is fixed in step 1; the roads, use and zone in step 2.
  const where: Step = study.fix === 'plot' || !study.problem ? 1 : 2
  const fix = bad && where !== step && !(step === 1 && where === 2) ? { step: where, label: where === 1 ? 'Change the plot' : 'Change the use or road' } : null
  if (step === 1) return { title: 'Your plot', text: f.map ? 'Drag a corner to reshape it, or the middle to move it.' : 'Drag a corner to reshape it. Drag anywhere else to look around.', bad, fix }
  if (step === 2) return { title: 'Roads and use', text: 'Set how wide each road is. Click a dot to change what that side faces.', bad: f.noRoad ? 'No side faces a public road, and a building needs one. Click the dot on the side that does.' : bad }
  if (step === 3) return { title: 'What you can build', text: 'Pick a design below. Click a label or the building for more.', bad: bad ?? (f.none ? 'None of our three shapes fits here. The plot may be too small or narrow for a usable floor, its open space or its parking.' : null), fix }
  const v = f.verdict
  return { title: v ? `${v.name}: ${v.good === v.total ? `passes all ${v.total} checks` : `fails ${v.total - v.good} of ${v.total} checks`}` : 'Does it pass?', text: v ? 'Click a label to see the rule and what it does here.' : undefined, bad: bad ?? (f.none ? 'None of our three shapes fits here, so there is no design to check.' : null), fix }
}
