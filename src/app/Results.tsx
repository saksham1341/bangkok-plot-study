import type { Brief, ClassId, Site, Study } from '../rules/types'
import { int, m1, m2, rai } from './format'

const CLASS: Record<ClassId, string> = { strip: 'Small building in the road strip', low9: 'Up to 9 m tall', low: 'Under 23 m and 10,000 m²', tall: '23 m or taller' }

export const Results = ({ study, brief }: { study: Study; site: Site; brief: Brief }) => {
  const b = study.best
  return (
    <div className="results">
      <div className="lead">
        <h2>Most you can build</h2>
        {b ? <><p className="big">{int(b.maxFloorArea)} <small>m² of floor area</small></p><p className="why">{b.caps[0].why}.</p></> : <p className="problem">{study.problem ?? 'Nothing fits on this plot under these rules.'}</p>}
      </div>
      {b && (
        <dl className="facts">
          <div><dt>Plot</dt><dd>{m2(study.plotArea)}<small>{rai(study.plotArea)}</small></dd></div>
          <div><dt>Floor area ratio</dt><dd>{(b.maxFloorArea / study.plotArea).toFixed(2)}<small>of 7 allowed</small></dd></div>
          <div><dt>Tallest point</dt><dd>{m1(b.tallest)}<small>{b.slices.length} floors</small></dd></div>
          <div><dt>Open space needed</dt><dd>{m2(b.openSpace)}<small>half of it planted</small></dd></div>
        </dl>
      )}
      <h2>Limits, tightest first</h2>
      <ol className="caps">{b?.caps.map((c) => <li key={c.id}><b>{m2(c.value)}</b><span>{c.why}</span></li>)}</ol>
      <h2>By building height</h2>
      <ul className="classes">
        {study.classes.map((c) => <li key={c.id} data-on={c === b || undefined}><span>{CLASS[c.id]}</span><b>{c.blocked ? 'Not here' : m2(c.maxFloorArea)}</b>{c.blocked && <small>{c.blocked}.</small>}</li>)}
      </ul>
      <p className="note">Reading: {brief.reading}. A first check, not legal advice.</p>
    </div>
  )
}
