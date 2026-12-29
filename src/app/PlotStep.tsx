import { ZONE_KEY, type ZoneStatus } from '../data/zones'
import type { Study } from '../rules/types'
import { EXAMPLES, type Example } from './examples'
import { m2, rai } from './format'
import { Title } from './Steps'
import { useStore } from './store'
import { ZoneBox } from './ZoneBox'

const open = (e: Example) => useStore.getState().place(e.corners, { sides: e.sides, roads: e.roads, sidesByHand: true, design: null })

/** Step 1: draw the plot, or start from an example. */
export const PlotStep = ({ study, zone }: { study: Study; zone: ZoneStatus | null }) => {
  const s = useStore(), has = s.plot.length >= 3
  const bad = shapeProblem(study)
  if (s.drawing) return (
    <>
      <Title>Draw your plot</Title>
      <p>{!s.zoomed && !s.drawing.length ? 'Click your area on the map to zoom in.' : s.drawing.length < 3 ? 'Click the map at each corner of your land.' : 'Click the first corner to finish, or add more corners.'}</p>
      <div className="buttons">
        <button className="primary" disabled={s.drawing.length < 3} onClick={s.finishDrawing}>Finish</button>
        <button disabled={!s.drawing.length} onClick={() => s.set({ drawing: s.drawing!.slice(0, -1) })}>Undo</button>
        <button onClick={() => s.set({ drawing: null })}>Cancel</button>
      </div>
    </>
  )
  return (
    <>
      <Title>{has ? 'Your plot' : 'Where is your plot?'}</Title>
      {has ? (
        <>
          {bad ? <p className="problem">{bad}</p> : <p className="size"><strong>{m2(study.plotArea)}</strong> {rai(study.plotArea)}</p>}
          {zone && !bad && <ZoneBox zone={zone} />}
          <p className="soft">Drag a corner to move it. Drag a small dot to add a corner. Drag the middle to move the whole plot.</p>
          <div className="buttons">
            {s.activeCorner !== null && s.plot.length > 3 && <button onClick={() => s.removeCorner(s.activeCorner!)}>Remove corner</button>}
            <button onClick={s.startDrawing}>Draw a new plot</button>
          </div>
        </>
      ) : (
        <>
          <p>Draw your land on the map to see what the law lets you build on it.</p>
          <div className="buttons"><button className="primary" onClick={s.startDrawing}>Draw a plot</button></div>
          <ul className="key" aria-label="Zones on the map">{ZONE_KEY.map(([name, colors]) => <li key={name}>{colors.map((c) => <i key={c} style={{ background: c }} />)} {name}</li>)}</ul>
        </>
      )}
      <h3>{has ? 'Or switch to an example' : 'Or start from an example'}</h3>
      <ul className="examples">
        {EXAMPLES.map((e) => <li key={e.id}><button onClick={() => open(e)}><strong>{e.name}</strong><span>{e.about}</span></button></li>)}
      </ul>
    </>
  )
}

/** Problems with the outline itself are fixed in step 1; the road, use and zone in step 2. */
export const shapeProblem = (s: Study) => (s.fix === 'plot' ? s.problem : null)
