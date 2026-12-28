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
import { EXAMPLES, type Example } from './examples'
import { Results } from './Results'
import { pack, unpack } from './share'
import { SitePanel } from './SitePanel'
import { SunPanel } from './SunPanel'
import { useStore } from './store'
import { useDesigns } from './useDesigns'
import type { Proposal } from './worker'

const open = (e: Example) => useStore.getState().place(e.corners, { sides: e.sides, roads: e.roads, sidesByHand: true })

export const App = () => {
  const s = useStore()
  const [zones, setZones] = useState<Zones | null>(null)
  const [stations, setStations] = useState<Station[]>([])
  const [envelope, setEnvelope] = useState(true)
  const [building, setBuilding] = useState(true)
  const [tab, setTab] = useState<'map' | 'view' | 'numbers'>('view')

  useEffect(() => { loadStations().then(setStations, () => setStations([])); loadZones().then(setZones, () => setZones(null))
    const read = () => { const g = location.hash.length > 1 ? unpack(location.hash) : null; if (g) s.place(g.corners, g.more); return !!g }
    if (!read()) { open(EXAMPLES[0]); setNotice(location.hash.length > 1 ? 'That link could not be read, so here is an example.' : '') }
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  // Keep the address up to date, so a reload or a copied address brings back the same study.
  useEffect(() => {
    if (s.dragging || s.drawing || s.plot.length < 3) return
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

  const brief: Brief = useMemo(() => ({ use: s.use, reading: s.reading, storey: s.storey, homeSize: s.homeSize, hotelAreaPerRoom: s.hotelAreaPerRoom }), [s.use, s.reading, s.storey, s.homeSize, s.hotelAreaPerRoom])
  const site: Site = useMemo(() => ({ plot: s.plot, sides: s.sides, roads: s.roads, station: s.station }), [s.plot, s.sides, s.roads, s.station])
  const result = useMemo(() => study(site, brief), [site, brief])
  const zone = useMemo(() => (zones && s.plot.length >= 3 ? zoneStatus(zones, s.anchor, s.plot) : null), [zones, s.anchor, s.plot])
  const drawnZones = useMemo(() => zones && zoneFeatures(zones), [zones])
  const { proposals, fresh } = useDesigns(site, brief, !result.problem)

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

  return (
    <div className="app" data-tab={tab}>
      <header>
        <h1>Plot study <span>Bangkok, zone พ.3</span></h1>
        <nav aria-label="Example sites">
          <span>Try</span>
          {EXAMPLES.map((e) => <button key={e.id} title={e.about} onClick={() => open(e)}>{e.name}</button>)}
        </nav>
        <div className="actions">
          <button onClick={share} disabled={s.plot.length < 3}>Copy link</button>
          <button disabled={!result.best} onClick={() => saveModel(s.plot, design, s.use, slices).then(() => setNotice('3D file saved (.glb, in metres).'), () => setNotice('The 3D file could not be made.'))}>Download 3D</button>
        </div>
      </header>
      {notice && <p className="notice" role="status">{notice}</p>}
      <section className="left" aria-label="Site">
        <PlotMap zones={drawnZones} />
        <SitePanel onGuess={() => { s.set({ sidesByHand: false }); s.applySuggestion(suggest(s.plot, seen.current)) }} />
      </section>
      <main>
        <View3D viewHeight={result.best ? Math.max(110, (4 * result.best.maxFloorArea) / (0.32 * result.plotArea)) : 30} slices={slices} showEnvelope={envelope} ghost={without && s.rule !== 'far' && s.rule !== 'use-size' && s.rule !== 'open' ? without.slices : NONE} design={building ? design : null} use={s.use} sun={sun} onTiles={onTiles} />
        <div className="view-tools">
          <label><input type="checkbox" checked={building} onChange={(e) => setBuilding(e.target.checked)} /> Building</label>
          <label><input type="checkbox" checked={envelope} onChange={(e) => setEnvelope(e.target.checked)} /> Allowed space</label>
        </div>
        <SunPanel altitude={sun.altitude} />
        <p className="credits">Buildings © OpenStreetMap contributors, Overture Maps, Microsoft, Google Open Buildings. Heights are approximate.</p>
      </main>
      <section className="right" aria-label="Results"><Results study={result} brief={brief} zone={zone} proposals={proposals} picked={picked} fresh={fresh} site={site} without={without} station={s.station} /></section>
      <div className="tabs" role="tablist">
        {(['map', 'view', 'numbers'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{{ map: 'Plot', view: '3D', numbers: 'Results' }[t]}</button>)}
      </div>
    </div>
  )
}
const NONE: never[] = []
