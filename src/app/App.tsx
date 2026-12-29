import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadStations, nearestStation, type Station } from '../data/stations'
import { suggest } from '../data/suggest'
import type { Tile } from '../data/tiles'
import { loadZones, zoneFeatures, zoneStatus, type Zones } from '../data/zones'
import { PlotMap } from '../map/PlotMap'
import { SHAPING } from '../rules/clauses'
import { study } from '../rules/envelope'
import type { Brief, Site } from '../rules/types'
import { sunAt } from '../scene/sun'
import { saveModel } from '../scene/download'
import { View3D } from '../scene/View3D'
import { PlotStep, shapeProblem } from './PlotStep'
import { Designs, Live, Rules } from './Results'
import { pack, unpack } from './share'
import { SitePanel } from './SitePanel'
import { StepBar, STEPS } from './Steps'
import { SunPanel } from './SunPanel'
import { useStore, type Step } from './store'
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
  // The map is large in step 1 and the 3D view after that, unless the user swaps them.
  const [swapped, setSwapped] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { setSwapped(false); panel.current?.scrollTo(0, 0) }, [s.step])

  useEffect(() => { loadStations().then(setStations, () => setStations([])); loadZones().then(setZones, () => setZones(null))
    if (!opened && location.hash.length > 1) setNotice('That link could not be read. Draw a plot or pick an example.')
    window.addEventListener('hashchange', readLink)
    return () => window.removeEventListener('hashchange', readLink)
  }, [])
  // Keep the address up to date, so a reload or a copied address brings back the same study.
  useEffect(() => {
    if (s.dragging || s.drawing) return
    if (s.plot.length < 3) { if (s.moved && location.hash) history.replaceState(null, '', location.pathname + location.search); return }
    const t = setTimeout(() => history.replaceState(null, '', `#${pack(useStore.getState())}`), 400)
    return () => clearTimeout(t)
  }, [s])
  const [notice, setNotice] = useState('')
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(t) }, [notice])
  const share = async () => {
    const link = `${location.origin}${location.pathname}#${pack(useStore.getState())}`
    history.replaceState(null, '', link)
    try { await navigator.clipboard.writeText(link); setNotice('Link copied. It opens this exact plot and design.') } catch { setNotice('Copy the address of this page. It opens this exact plot and design.') }
  }
  useEffect(() => { if (s.plot.length >= 3) s.set({ station: nearestStation(stations, s.anchor, s.plot) }) }, [stations, s.anchor, s.plot])

  // When the map tiles arrive, guess what each side faces, unless the user has said so.
  const seen = useRef<Tile[]>([])
  const onTiles = useCallback((tiles: Tile[]) => {
    seen.current = tiles
    const st = useStore.getState()
    if (st.sidesByHand || st.dragging || st.plot.length < 3) return
    st.applySuggestion(suggest(st.plot, tiles))
  }, [])

  const zone = useMemo(() => (zones && s.plot.length >= 3 ? zoneStatus(zones, s.anchor, s.plot) : null), [zones, s.anchor, s.plot])
  const zoneId = s.zone ?? zone?.id ?? 'none', waiting = zones === undefined && !s.zone
  const brief: Brief = useMemo(() => ({ zone: zoneId, use: s.use, reading: s.reading, storey: s.storey, homeSize: s.homeSize, hotelAreaPerRoom: s.hotelAreaPerRoom }), [zoneId, s.use, s.reading, s.storey, s.homeSize, s.hotelAreaPerRoom])
  const site: Site = useMemo(() => ({ plot: s.plot, sides: s.sides, roads: s.roads, station: s.station }), [s.plot, s.sides, s.roads, s.station])
  const result = useMemo(() => study(site, brief), [site, brief])
  const drawnZones = useMemo(() => (zones ? zoneFeatures(zones) : null), [zones])
  const { proposals, fresh } = useDesigns(site, brief, !result.problem && !waiting)

  // Show the picked design, or the best other one if that shape does not fit here.
  const picked = proposals.find((p) => p.shape === s.design && p.design) ?? proposals.filter((p) => p.design).reduce<Proposal | null>((a, b) => (!a || b.design!.floorArea > a.design!.floorArea * 1.02 ? b : a), null)
  const design = picked?.design ?? null
  const slices = (design && result.classes.find((c) => c.id === design.cls && !c.blocked)?.slices) || result.best?.slices || NONE
  const without = useMemo(() => {
    const shown = design && result.classes.find((c) => c.id === design.cls)
    if (!shown || !s.rule || !(SHAPING as readonly string[]).includes(s.rule)) return null
    const c = study(site, { ...brief, without: s.rule }).classes.find((q) => q.id === shown.id)
    return c && !c.blocked ? { slices: c.slices, floorArea: c.maxFloorArea, tallest: c.tallest, now: shown } : null
  }, [site, brief, result, design, s.rule])
  const sun = useMemo(() => sunAt(s.day, s.hour), [s.day, s.hour])

  const has = s.plot.length >= 3 && !s.drawing, ready = has && !shapeProblem(result)
  const mapBig = !has || (s.step === 1) !== swapped
  const props = { study: result, brief, zone, proposals, picked, fresh, site, without, station: s.station }
  const swap = <button className="swap" onClick={() => setSwapped(!swapped)}>{mapBig ? 'Enlarge 3D' : 'Enlarge map'}</button>

  return (
    <div className="app" data-step={s.step} data-stale={(waiting || (!!result.best && !fresh)) || undefined}>
      <header>
        <h1>Plot study <span>Bangkok</span></h1>
        <StepBar ready={ready} />
        {s.plot.length >= 3 && <button className="again" onClick={s.clear}>Start over</button>}
      </header>
      {notice && <p className="notice" role="status">{notice}</p>}
      <section className="panel" aria-label={STEPS[s.step]}>
        <div className="body" ref={panel}>
          {s.step === 1 && <PlotStep study={result} zone={zone} />}
          {s.step === 2 && <SitePanel onGuess={() => { s.set({ sidesByHand: false }); s.applySuggestion(suggest(s.plot, seen.current)) }} />}
          {s.step === 3 && <Designs {...props} />}
          {s.step === 4 && <Rules {...props} />}
        </div>
        {has && (
          <footer>
            {s.step !== 3 && <Live study={result} />}
            <div className="buttons">
              {s.step > 1 && <button onClick={() => s.go((s.step - 1) as Step)}>Back</button>}
              {s.step < 4 && <button className="primary" disabled={!ready} onClick={() => s.go((s.step + 1) as Step)}>Next: {STEPS[(s.step + 1) as Step]}</button>}
              {s.step === 4 && <button className="primary" onClick={share}>Copy link</button>}
              {s.step === 4 && <button disabled={!result.best} onClick={() => saveModel(s.plot, design, s.use, slices).then(() => setNotice('3D file saved (.glb, in metres).'), () => setNotice('The 3D file could not be made.'))}>Download 3D</button>}
            </div>
          </footer>
        )}
      </section>
      <main>
        <div className={mapBig ? 'big-view' : 'inset'}>
          <PlotMap zones={drawnZones} small={!mapBig} />
          {!mapBig && swap}
        </div>
        <div className={mapBig ? 'inset' : 'big-view'} hidden={!has}>
          <View3D large={!mapBig} viewHeight={result.best ? Math.max(110, (4 * result.best.maxFloorArea) / (0.32 * result.plotArea)) : 30} slices={slices} showEnvelope={envelope} ghost={without && s.rule !== 'far' && s.rule !== 'use-size' && s.rule !== 'open' ? without.slices : NONE} design={building ? design : null} use={s.use} sun={sun} onTiles={onTiles} />
          {mapBig ? swap : (
            <>
              <div className="view-tools">
                <label><input type="checkbox" checked={building} onChange={(e) => setBuilding(e.target.checked)} /> Building</label>
                <label><input type="checkbox" checked={envelope} onChange={(e) => setEnvelope(e.target.checked)} /> Allowed space</label>
                <SunPanel altitude={sun.altitude} />
              </div>
              <p className="credits">Map © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Buildings also from Overture Maps, Microsoft, Google Open Buildings. Heights are approximate.</p>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
const NONE: never[] = []
