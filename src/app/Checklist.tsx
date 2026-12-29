import { whyFor } from '../rules/clauses'
import type { Brief, Check, ClassResult, Site } from '../rules/types'
import { int, m1 } from './format'
import { Icon } from './Icon'

/** The same space with one rule left out, to show what that rule does. */
export interface Without { floorArea: number; tallest: number; now: ClassResult; /** True if the 3D view shows that space in red. */ drawn: boolean }

/** Every check in one list. Clicking one opens its label on the building. */
export const Checklist = ({ checks, rule, onPick }: { checks: Check[]; rule: string | null; onPick: (id: string) => void }) => (
  <ul className="checklist">
    {checks.map((c) => (
      <li key={c.id} data-pass={c.pass} data-open={rule === c.id || undefined}>
        <button onClick={() => onPick(c.id)}><i role="img" aria-label={c.pass ? 'Pass' : 'Fail'}><Icon name={c.pass ? 'check' : 'close'} size={16} /></i><span>{c.title}</span><b>{c.have}</b></button>
      </li>
    ))}
  </ul>
)

/** One rule: what it asks, what it does to this plot, and the law itself. */
export const RuleCard = ({ check: c, site, brief, tall, without }: { check: Check; site: Site; brief: Brief; tall: boolean; without: Without | null }) => {
  const why = whyFor(c.id, site, brief, tall)
  return (
    <div className="clause">
      <p><b>Rule:</b> {c.need}. {why?.plain}</p>
      {without && <p className="effect"><Effect w={without} /></p>}
      {why?.unclear && <p><b>Unclear in the law.</b> Strict: {why.unclear.strict} Looser: {why.unclear.looser} Now using: {brief.reading}.</p>}
      {!!why?.clauses.length && (
        <details>
          <summary>Read the law</summary>
          {why.clauses.map((q) => (
            <figure key={q.law}>
              {q.thai && <blockquote lang="th">{q.thai}</blockquote>}
              <p>{q.english}</p>
              <figcaption><a href={q.url} target="_blank" rel="noreferrer">{q.law}</a></figcaption>
            </figure>
          ))}
        </details>
      )}
    </div>
  )
}

const Effect = ({ w }: { w: Without }) => {
  const area = w.floorArea - w.now.maxFloorArea, up = w.tallest - w.now.tallest
  if (area < 1 && up < 0.1) return <>Without this rule the most you could build would be the same here. Another rule limits it first.</>
  return <>Without this rule: {area >= 1 ? `${int(w.floorArea)} m² instead of ${int(w.now.maxFloorArea)} m²` : 'the same floor area'}{up >= 0.1 ? `, and ${w.tallest > 480 ? 'no height limit' : `${m1(w.tallest)} tall instead of ${m1(w.now.tallest)}`}` : ''}.{w.drawn && ' Shown in red.'}</>
}
