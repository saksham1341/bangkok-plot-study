import { zoneText, type ZoneStatus } from '../data/zones'
import { ASSUME, PARKING, STOREYS } from '../rules/law'
import type { Brief, ClassId, Design, DesignShape, Site, Study } from '../rules/types'
import { Checklist, type Without } from './Checklist'
import { int, m1, m2, rai } from './format'
import { useStore } from './store'
import type { Proposal } from './worker'

const CLASS: Record<ClassId, string> = { strip: 'Small, in the road strip', low9: 'Up to 9 m tall', low: 'Under 23 m and 10,000 m²', tall: '23 m or taller' }
const nameOf = (shape: DesignShape, d: Design | null) => ({ tower: d && d.height < 23 ? 'Compact' : 'Tower', slab: 'Slab', stepped: 'Stepped' })[shape]

/** An outline that crosses itself or has almost no area has no sensible zone either. */
const badShape = (s: Study) => !!s.problem && !/road/.test(s.problem)

interface Props { study: Study; brief: Brief; zone: ZoneStatus | null; proposals: Proposal[]; picked: Proposal | null; fresh: boolean; site: Site; without: Without | null; station: { name: string; near: number; far: number; platform: boolean } | null }
export const Results = ({ study, brief, zone, proposals, picked, fresh, site, without, station }: Props) => {
  const set = useStore((s) => s.set)
  const b = study.best, d = picked?.design ?? null
  const z = zone && !badShape(study) && zoneText(zone)
  const good = picked?.checks.filter((c) => c.pass).length ?? 0
  return (
    <div className="results">
      {z && <p className="zone" data-tone={z.tone}>{z.text}</p>}
      <div className="lead">
        <h2>{zone?.where === 'out' ? 'What พ.3 rules would allow, if they applied' : 'Most the rules allow'}</h2>
        {b ? <><p className="big">{int(b.maxFloorArea)} <small>m² of floor area</small></p><p className="why">{b.caps[0].why}.</p></> : <p className="problem">{study.problem ?? `Nothing fits here. ${study.classes.find((c) => c.id === 'low')?.blocked ?? 'The rules leave no room'}.`}</p>}
      </div>
      {b && (
        <dl className="facts">
          <div><dt>Plot</dt><dd>{m2(study.plotArea)}<small>{rai(study.plotArea)}</small></dd></div>
          <div><dt>Floor area ratio</dt><dd>{(b.maxFloorArea / study.plotArea).toFixed(2)}<small>of 7 allowed</small></dd></div>
          <div><dt>Tallest point</dt><dd>{m1(b.tallest)}<small>{b.slices.length} floors</small></dd></div>
          <div><dt>Open space needed</dt><dd>{m2(b.openSpace)}<small>half of it planted</small></dd></div>
        </dl>
      )}

      {b && (
        <section className="designs" data-stale={!fresh || undefined}>
          <h2>Designs that fit</h2>
          <div className="cards" role="radiogroup" aria-label="Design">
            {proposals.map((p) => {
              const pass = p.checks.every((c) => c.pass)
              return (
                <button key={p.shape} role="radio" aria-checked={p === picked} disabled={!p.design} onClick={() => set({ design: p.shape })}>
                  <strong>{nameOf(p.shape, p.design)}</strong>
                  {p.design ? <><span>{m2(p.design.floorArea)}</span><span>{p.design.floors.length} floors</span><em data-pass={pass}>{pass ? 'Passes' : 'Fails'}</em></> : <span>Does not fit</span>}
                </button>
              )
            })}
          </div>
          {fresh && !d && <p className="problem">None of our three shapes fits here. The plot may be too small or narrow for a usable floor, its open space or its parking.</p>}
          {d && (
            <>
              <dl className="facts">
                <div><dt>Height</dt><dd>{m1(d.height)}<small>{d.floors.length} floors, {d.floors.filter((f) => f.use === 'parking').length} of them parking</small></dd></div>
                {brief.use === 'condo' && <div><dt>Homes</dt><dd>{int(d.homes)}<small>of {brief.homeSize} m² on average</small></dd></div>}
                {brief.use === 'hotel' && <div><dt>Rooms</dt><dd>{int(d.homes)}<small>{brief.hotelAreaPerRoom} m² of building each</small></dd></div>}
                {brief.use === 'office' && <div><dt>Office floors</dt><dd>{m2(d.mainArea)}<small>before corridors and lifts</small></dd></div>}
                <div><dt>Parking</dt><dd>{int(d.parking.provided)}<small>{d.parking.needed ? `cars; the law asks for ${int(d.parking.needed)}` : 'none required at this size'}</small></dd></div>
                <div><dt>Ground covered</dt><dd>{Math.round((100 * d.footprintArea) / study.plotArea)}%<small>{m2(d.openArea)} left open</small></dd></div>
              </dl>
              {d.share < 0.97 && <p className="note">Uses {Math.round(d.share * 100)}% of the most the rules allow. {d.shape === 'stepped' ? 'The rest is lost to courts for daylight, planting and the fire road.' : 'This shape can’t fill every corner of the allowed space.'}</p>}
              <Checklist checks={picked!.checks} good={good} site={site} brief={brief} tall={d.cls === 'tall'} without={without} />
            </>
          )}
        </section>
      )}

      {b && (
        <details>
          <summary>What limits this plot</summary>
          <ol className="caps">{b.caps.map((c) => <li key={c.id}><b>{m2(c.value)}</b><span>{c.why}</span></li>)}</ol>
          <h3>By building height</h3>
          <ul className="classes">
            {study.classes.map((c) => <li key={c.id} data-on={c === b || undefined}><span>{CLASS[c.id]}</span><b>{c.blocked ? 'Not here' : m2(c.maxFloorArea)}</b>{c.blocked && <small>{c.blocked}.</small>}</li>)}
          </ul>
        </details>
      )}
      <details>
        <summary>Assumptions and data</summary>
        <ul className="plain">
          {station && <li>Nearest station: {station.name}, {int(station.near)} to {int(station.far)} m from the plot{station.platform ? ', measured to the platform' : ', measured to its centre point because its platform is not mapped'}.</li>}
          <li>Floor heights: {b ? `${b.stack.ground} m for the ground floor, ${b.stack.typical} m above` : `${STOREYS[brief.use].low.typical} m`}. You can change this on the left.</li>
          <li>Parking takes {PARKING.bayWithAisle} m² of floor per car, and counts as floor area. {Math.round(ASSUME.groundParking * 100)}% of the ground floor is parking.</li>
          {brief.use === 'condo' && <li>{Math.round(ASSUME.efficiency * 100)}% of each home floor is inside the homes. The rest is corridors, lifts and stairs.</li>}
          <li>Existing buildings on the plot are treated as cleared.</li>
          <li>One building per plot. Floor area bonuses exist in the city plan but are not added.</li>
          <li>Zone areas were traced by us from the printed zoning map and can be off by up to 50 m.</li>
          <li>Rules are from the 2013 Bangkok plan, in force today. A new plan is expected in 2027.</li>
        </ul>
      </details>
      <p className="note">A first check, not legal advice. Confirm road widths and zone with the district office.</p>
    </div>
  )
}
