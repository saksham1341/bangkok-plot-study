/** The few choices of each step, just above the step bar. */
import type { ReactNode } from 'react'
import { ASSUME, PARKING, STOREYS } from '../rules/law'
import type { Brief, Study } from '../rules/types'
import { Checklist } from './Checklist'
import { EXAMPLES, type Example } from './examples'
import { int, m2 } from './format'
import { Icon } from './Icon'
import { DesignThumb, PlotThumb } from './Thumb'
import { blocksOf, nameOf } from './naming'
import { useStore } from './store'
import type { Proposal } from './worker'

/** Close every pop-up, for example when the view is clicked. */
export const shut = () => document.querySelectorAll<HTMLDetailsElement>('details.pop[open]').forEach((d) => { d.open = false })
export const Pop = ({ name, label, title, children }: { name: 'tool' | 'tray'; label: ReactNode; title?: string; children: ReactNode }) => (
  // One name for all, so opening one closes the others.
  <details className="pop" name="pop" data-for={name}><summary aria-label={title} title={title}>{label}<Icon name="down" size={14} /></summary><div className="pop-body">{children}</div></details>
)

const open = (e: Example) => { shut(); useStore.getState().place(e.corners, { sides: e.sides, roads: e.roads, sidesByHand: true, design: null, flat: false }) }
const Examples = () => <ul className="examples">{EXAMPLES.map((e) => <li key={e.id}><button onClick={() => open(e)}><PlotThumb corners={e.corners} /><span><strong>{e.name}</strong><small>{e.about}</small></span></button></li>)}</ul>

export const PlotTray = () => {
  const s = useStore(), has = s.plot.length >= 3
  if (s.drawing) return (
    <div className="tray">
      <button className="primary" disabled={s.drawing.length < 3} onClick={s.finishDrawing}><Icon name="check" />Finish</button>
      <button disabled={!s.drawing.length} onClick={() => s.set({ drawing: s.drawing!.slice(0, -1) })}><Icon name="undo" />Undo</button>
      <button onClick={() => s.set({ drawing: null })}>Cancel</button>
    </div>
  )
  if (!has) return <div className="tray start"><button className="primary" onClick={s.startDrawing}><Icon name="pen" size={20} />Draw a plot</button><span className="or">or try one</span><Examples /></div>
  return (
    <div className="tray">
      <button onClick={s.startDrawing}><Icon name="pen" />Draw a new plot</button>
      <Pop name="tray" label="Examples"><h3>Example plots</h3><Examples /></Pop>
      {s.activeCorner !== null && s.plot.length > 3 && <button onClick={() => s.removeCorner(s.activeCorner!)}><Icon name="trash" />Remove corner</button>}
    </div>
  )
}

const USES = [['condo', 'Condo'], ['office', 'Office'], ['hotel', 'Hotel']] as const
export const UseTray = ({ onGuess }: { onGuess: () => void }) => {
  const s = useStore()
  return (
    <div className="tray">
      <div className="segmented" role="group" aria-label="What do you want to build?">{USES.map(([k, label]) => <button key={k} aria-pressed={s.use === k} onClick={() => s.set({ use: k, storey: null })}>{label}</button>)}</div>
      {s.sidesByHand && <button onClick={onGuess}><Icon name="map" />Read roads from the map</button>}
    </div>
  )
}

export const DesignTray = ({ proposals, picked, busy }: { proposals: Proposal[]; picked: Proposal | null; busy: boolean }) => {
  const set = useStore((s) => s.set)
  if (busy && !proposals.length) return <div className="tray cards" role="status" aria-label="Working out designs">{[0, 1, 2].map((i) => <div key={i} className="ghost-card" />)}</div>
  return (
    <div className="tray cards" role="radiogroup" aria-label="Design">
      {proposals.map((p) => {
        const pass = p.checks.every((c) => c.pass)
        return (
          <button key={p.shape} role="radio" aria-checked={p === picked} disabled={!p.design} onClick={() => set({ design: p.shape })}>
            <DesignThumb design={p.design} />
            <span><strong>{nameOf(p.shape, p.design)}</strong> {p.design && <em data-pass={pass}><Icon name={pass ? 'check' : 'close'} size={13} />{pass ? 'Passes' : 'Fails'}</em>}
              <small>{p.design ? `${m2(p.design.floorArea)}${blocksOf(p.design) > 1 ? `, ${blocksOf(p.design)} blocks` : ''}` : 'Does not fit here'}</small></span>
          </button>
        )
      })}
    </div>
  )
}

export const RuleTray = ({ picked, brief, study, onSave }: { picked: Proposal | null; brief: Brief; study: Study; onSave: () => void }) => {
  const { station, rule, set } = useStore(), b = study.best
  return (
    <div className="tray">
      {picked?.design && <Pop name="tray" label={<><Icon name="list" />All {picked.checks.length} checks</>}><h3>{picked.checks.filter((c) => c.pass).length} of {picked.checks.length} checks pass</h3><Checklist checks={picked.checks} rule={rule} onPick={(id) => { shut(); set({ rule: id }) }} /></Pop>}
      <div className="segmented named" role="group" aria-label="Where the law is unclear, read it" title="Where the law is unclear, read it strictly or loosely">
        <span>Unclear law</span>
        <button aria-pressed={brief.reading === 'strict'} onClick={() => set({ reading: 'strict' })}>Strict</button>
        <button aria-pressed={brief.reading === 'looser'} onClick={() => set({ reading: 'looser' })}>Loose</button>
      </div>
      <Pop name="tray" label={<><Icon name="info" />Assumptions</>}>
        <h3>What this study assumes</h3>
        <ul className="plain">
          <li>A first check, not legal advice. Confirm road widths and zone with the district office.</li>
          {station && <li>Nearest station: {station.name}, {int(station.near)} to {int(station.far)} m from the plot{station.platform ? ', measured to the platform' : ', measured to its centre point because its platform is not mapped'}.</li>}
          <li>Floor heights: {b ? `${b.stack.ground} m for the ground floor, ${b.stack.typical} m above` : `${STOREYS[brief.use].low.typical} m`}. Click the height in step 3 to change this.</li>
          <li>Parking takes {PARKING.bayWithAisle} m² of floor per car, and counts as floor area. {Math.round(ASSUME.groundParking * 100)}% of the ground floor is parking.</li>
          {brief.use === 'condo' && <li>{Math.round(ASSUME.efficiency * 100)}% of each home floor is inside the homes. The rest is corridors, lifts and stairs.</li>}
          <li>Existing buildings on the plot are treated as cleared.</li>
          <li>Separate blocks on the plot are judged together, as one building.</li>
          <li>Floor area bonuses exist in the city plan but are not added.</li>
          <li>Where the law is unclear, "strict" takes the harder reading and "loose" the easier one.</li>
          <li>Zones were traced by us from the printed zoning map and can be off by up to 50 m. A plot that touches two zones follows the one that covers more of it.</li>
          <li>Rules are from the 2013 Bangkok plan, in force today. A new plan is expected in 2027.</li>
        </ul>
      </Pop>
      <button disabled={!b} onClick={onSave}><Icon name="download" />Download 3D</button>
    </div>
  )
}
