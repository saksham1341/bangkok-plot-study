import type { FeatureCollection } from 'geojson'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadStations, nearestStation, type Station } from '../data/stations'
import { suggest } from '../data/suggest'
import type { Tile } from '../data/tiles'
import { PlotMap } from '../map/PlotMap'
import { study } from '../rules/envelope'
import type { Brief, Site } from '../rules/types'
import { View3D } from '../scene/View3D'
import { EXAMPLES } from './examples'
import { Results } from './Results'
import { SitePanel } from './SitePanel'
import { useStore } from './store'

export const App = () => {
  const s = useStore()
  const [zones] = useState<FeatureCollection | null>(null)
  const [stations, setStations] = useState<Station[]>([])
  const [envelope, setEnvelope] = useState(true)
  const [tab, setTab] = useState<'map' | 'view' | 'numbers'>('view')

  useEffect(() => { loadStations().then(setStations, () => setStations([])); useStore.getState().place(EXAMPLES[0].corners) }, [])
  useEffect(() => { if (s.plot.length >= 3) s.set({ station: nearestStation(stations, s.anchor, s.plot) }) }, [stations, s.anchor, s.plot])

  // When the map tiles arrive, guess what each side faces, unless the user has said so.
  const onTiles = useCallback((tiles: Tile[]) => {
    const st = useStore.getState()
    if (st.sidesByHand || st.dragging || st.plot.length < 3) return
    st.applySuggestion(suggest(st.plot, tiles))
  }, [])

  const brief: Brief = useMemo(() => ({ use: s.use, reading: s.reading, storey: s.storey, homeSize: s.homeSize, hotelAreaPerRoom: s.hotelAreaPerRoom }), [s.use, s.reading, s.storey, s.homeSize, s.hotelAreaPerRoom])
  const site: Site = useMemo(() => ({ plot: s.plot, sides: s.sides, roads: s.roads, station: s.station }), [s.plot, s.sides, s.roads, s.station])
  const result = useMemo(() => study(site, brief), [site, brief])
  const slices = result.best?.slices ?? NONE

  return (
    <div className="app" data-tab={tab}>
      <header>
        <h1>Plot study <span>Bangkok, zone พ.3</span></h1>
        <nav aria-label="Example sites">
          {EXAMPLES.map((e) => <button key={e.id} title={e.about} onClick={() => s.place(e.corners)}>{e.name}</button>)}
        </nav>
      </header>
      <section className="left" aria-label="Site">
        <PlotMap zones={zones} />
        <SitePanel />
      </section>
      <main>
        <View3D slices={slices} showEnvelope={envelope} onTiles={onTiles} />
        <div className="view-tools"><label><input type="checkbox" checked={envelope} onChange={(e) => setEnvelope(e.target.checked)} /> Allowed space</label></div>
        <p className="credits">Buildings: © OpenStreetMap contributors, Overture Maps, Microsoft, Google Open Buildings (heights approximate)</p>
      </main>
      <section className="right" aria-label="Results"><Results study={result} site={site} brief={brief} /></section>
      <div className="tabs" role="tablist">
        {(['map', 'view', 'numbers'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{{ map: 'Plot', view: '3D', numbers: 'Results' }[t]}</button>)}
      </div>
    </div>
  )
}
const NONE: never[] = []
