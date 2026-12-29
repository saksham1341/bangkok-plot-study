/** The few choices of each step, just above the step bar. */
import type { ReactNode } from 'react'
import { ASSUME, PARKING, STOREYS } from '../rules/law'
import type { Brief, Study } from '../rules/types'
import { Checklist } from './Checklist'
import { EXAMPLES, type Example } from './examples'
import { int, m2 } from './format'
import { blocksOf, nameOf } from './naming'
import { useStore } from './store'
import type { Proposal } from './worker'

/** Close every pop-up, for example when the view is clicked. */
export const shut = () => document.querySelectorAll<HTMLDetailsElement>('details.pop[open]').forEach((d) => { d.open = false })
export const Pop = ({ name, label, children }: { name: string; label: ReactNode; children: ReactNode }) => <details className="pop" name={name}><summary>{label}</summary><div className="pop-body">{children}</div></details>

const open = (e: Example) => { shut(); useStore.getState().place(e.corners, { sides: e.sides, roads: e.roads, sidesByHand: true, design: null, flat: false }) }
const Examples = () => <ul className="examples">{EXAMPLES.map((e) => <li key={e.id}><button onClick={() => open(e)}><strong>{e.name}</strong><span>{e.about}</span></button></li>)}</ul>

export const PlotTray = () => {
  const s = useStore(), has = s.plot.length >= 3
  if (s.drawing) return (
    <div className="tray">
      <button className="primary" disabled={s.drawing.length < 3} onClick={s.finishDrawing}>Finish</button>
      <button disabled={!s.drawing.length} onClick={() => s.set({ drawing: s.drawing!.slice(0, -1) })}>Undo</button>
      <button onClick={() => s.set({ drawing: null })}>Cancel</button>
    </div>
  )
  if (!has) return <div className="tray start"><button className="primary" onClick={s.startDrawing}>Draw a plot</button><span className="or">or try one</span><Examples /></div>
  return (
    <div className="tray">
      <button onClick={s.startDrawing}>Draw a new plot</button>
      <Pop name="tray" label="Examples"><Examples /></Pop>
      {s.activeCorner !== null && s.plot.length > 3 && <button onClick={() => s.removeCorner(s.activeCorner!)}>Remove corner</button>}
    </div>
  )
}

const USES = [['condo', 'Condo'], ['office', 'Office'], ['hotel', 'Hotel']] as const
export const UseTray = ({ onGuess }: { onGuess: () => void }) => {
  const s = useStore()
  return (
    <div className="tray">
      <div className="segmented" role="group" aria-label="What do you want to build?">{USES.map(([k, label]) => <button key={k} aria-pressed={s.use === k} onClick={() => s.set({ use: k, storey: null })}>{label}</button>)}</div>
      {s.sidesByHand && <button onClick={onGuess}>Read roads from the map</button>}
    </div>
  )
}

/** A small drawing of each design's outline from the side. */
const Shape = ({ p }: { p: Proposal }) => (
  <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true"><path d={p.shape === 'tower' ? 'M7 1h8v25H7z' : p.shape === 'slab' ? 'M1 9h20v17H1z' : 'M2 26V10h5V5h5V1h7v25z'} /></svg>
)
export const DesignTray = ({ proposals, picked }: { proposals: Proposal[]; picked: Proposal | null }) => {
  const set = useStore((s) => s.set)
  return (
    <div className="tray cards" role="radiogroup" aria-label="Design">
      {proposals.map((p) => {
        const pass = p.checks.every((c) => c.pass)
        return (
          <button key={p.shape} role="radio" aria-checked={p === picked} disabled={!p.design} onClick={() => set({ design: p.shape })}>
            <Shape p={p} />
            <span><strong>{nameOf(p.shape, p.design)}</strong> {p.design && <em data-pass={pass}>{pass ? 'Passes' : 'Fails'}</em>}
              <small>{p.design ? `${m2(p.design.floorArea)}${blocksOf(p.design) > 1 ? `, ${blocksOf(p.design)} blocks` : ''}` : 'Does not fit'}</small></span>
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
      {picked?.design && <Pop name="tray" label={`All ${picked.checks.length} checks`}><Checklist checks={picked.checks} rule={rule} onPick={(id) => { shut(); set({ rule: id }) }} /></Pop>}
      <div className="segmented" role="group" aria-label="Where the law is unclear, read it" title="Where the law is unclear, read it strictly or loosely">
        <button aria-pressed={brief.reading === 'strict'} onClick={() => set({ reading: 'strict' })}>Strict reading</button>
        <button aria-pressed={brief.reading === 'looser'} onClick={() => set({ reading: 'looser' })}>Loose</button>
      </div>
      <Pop name="tray" label="Assumptions">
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
      <button disabled={!b} onClick={onSave}>Download 3D</button>
    </div>
  )
}
