import { useEffect, useRef, useState } from 'react'
import { STOREYS } from '../rules/law'
import type { Side } from '../rules/types'
import { m1 } from './format'
import { Title } from './Steps'
import { useStore } from './store'

const USES = [['condo', 'Condo'], ['office', 'Office'], ['hotel', 'Hotel']] as const

/** Step 2: the use, the roads and what lies beyond each side. */
export const SitePanel = ({ onGuess }: { onGuess: () => void }) => {
  const s = useStore()
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => { if (s.activeSide !== null) list.current?.children[s.activeSide]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [s.activeSide])

  // Show the list when a side is picked on the map, or when no side has a road yet.
  const [open, setOpen] = useState(false)
  useEffect(() => { if (s.activeSide !== null) setOpen(true) }, [s.activeSide])
  const faces = (['road', 'river', 'canal', 'neighbour'] as const).map((k) => [s.sides.filter((x) => x.kind === k).length, { road: 'road', river: 'river', canal: 'canal', neighbour: 'neighbour' }[k]] as const).filter(([n]) => n)

  return (
    <>
      <Title>Roads and use</Title>
      <fieldset className="segmented">
        <legend>What do you want to build?</legend>
        {USES.map(([k, label]) => <button key={k} aria-pressed={s.use === k} onClick={() => s.set({ use: k, storey: null })}>{label}</button>)}
      </fieldset>

      <div>
        <h3>How wide is the road?</h3>
        <p className="soft">The road decides how big and how tall you may build.</p>
      </div>
      {!s.roads.length && <p className="problem">No side faces a public road. A building needs one, so mark which side does, below.</p>}
      {s.roads.map((r) => (
        <div className="road" key={r.id}>
          <div className="road-head">
            <strong>{r.name}</strong>
            <span className="num"><input type="number" min={1} max={200} step={0.5} value={Number.isFinite(r.width) ? r.width : ''} aria-label={`Legal width of ${r.name} in metres`}
              onChange={(e) => s.setRoad(r.id, { width: e.target.valueAsNumber, basis: 'you' })} /> m</span>
          </div>
          <input type="range" min={3} max={60} step={0.5} value={Number.isFinite(r.width) ? Math.min(60, Math.max(3, r.width)) : 3} aria-label={`Legal width of ${r.name}`}
            onChange={(e) => s.setRoad(r.id, { width: e.target.valueAsNumber, basis: 'you' })} />
          <label className="check"><input type="checkbox" checked={r.listed} onChange={(e) => s.setRoad(r.id, { listed: e.target.checked })} /> Named in the city plan's road lists</label>
          {r.note && <p className="note">{r.note} {r.basis !== 'you' && 'Confirm the legal width with the district office.'}</p>}
        </div>
      ))}

      <details open={open || !s.roads.length} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>What each side faces <small>{faces.map(([n, k]) => `${n} ${k}${n > 1 ? 's' : ''}`).join(', ')}</small></summary>
      {s.sidesByHand && s.plot.length > 2 && <button className="link" onClick={onGuess}>Read from the map again</button>}
      <ul className="sides" ref={list}>
        {s.plot.map((p, i) => {
          const q = s.plot[(i + 1) % s.plot.length], side = s.sides[i] ?? { kind: 'neighbour' }
          return (
            <li key={i} data-on={s.activeSide === i || undefined} data-kind={side.kind} onPointerEnter={() => s.set({ activeSide: i })} onPointerLeave={() => s.set({ activeSide: null })}>
              <span>{m1(Math.hypot(q[0] - p[0], q[1] - p[1]))}</span>
              <select aria-label={`Side ${i + 1} faces`} value={side.kind === 'road' ? `road:${side.road}` : side.kind}
                onChange={(e) => {
                  const v = e.target.value
                  if (v === 'new') s.addRoad(i)
                  else s.setSide(i, v.startsWith('road:') ? { kind: 'road', road: v.slice(5) } : v === 'canal' ? { kind: 'canal', width: 8 } : ({ kind: v } as Side))
                }}>
                <option value="neighbour">Neighbour's land</option>
                {s.roads.map((r) => <option key={r.id} value={`road:${r.id}`}>{r.name}</option>)}
                <option value="new">Another road…</option>
                <option value="canal">Canal</option>
                <option value="river">Chao Phraya river</option>
              </select>
              {side.kind === 'canal' && <span className="num"><input type="number" min={1} max={200} value={side.width} aria-label="Canal width in metres" onChange={(e) => s.setSide(i, { kind: 'canal', width: e.target.valueAsNumber || 1 })} /> m</span>}
            </li>
          )
        })}
      </ul>
      </details>

      <details>
        <summary>Floor heights and sizes</summary>
        <label className="slider">Floor to floor
          <input type="range" min={STOREYS[s.use].min} max={STOREYS[s.use].max} step={0.05} value={s.storey ?? STOREYS[s.use].tall.typical} onChange={(e) => s.set({ storey: e.target.valueAsNumber })} />
          <output>{s.storey === null ? 'usual' : `${s.storey.toFixed(2)} m`}</output>
        </label>
        {s.storey !== null && <button onClick={() => s.set({ storey: null })}>Back to usual heights</button>}
        {s.use === 'condo' && <label className="slider">Average home <input type="range" min={22} max={150} step={1} value={s.homeSize} onChange={(e) => s.set({ homeSize: e.target.valueAsNumber })} /><output>{s.homeSize} m²</output></label>}
        {s.use === 'hotel' && <label className="slider">Building per room <input type="range" min={30} max={120} step={1} value={s.hotelAreaPerRoom} onChange={(e) => s.set({ hotelAreaPerRoom: e.target.valueAsNumber })} /><output>{s.hotelAreaPerRoom} m²</output></label>}
      </details>
    </>
  )
}
