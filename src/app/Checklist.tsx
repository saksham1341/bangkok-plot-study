import { useEffect } from 'react'
import { whyFor } from '../rules/clauses'
import type { Brief, Check, ClassResult, Site } from '../rules/types'
import { int, m1 } from './format'
import { useStore } from './store'

/** The same space with one rule left out, to show what that rule does. */
export interface Without { floorArea: number; tallest: number; now: ClassResult }

export const Checklist = ({ name, checks, good, site, brief, tall, without }: { name: string; checks: Check[]; good: number; site: Site; brief: Brief; tall: boolean; without: Without | null }) => {
  const { rule, set } = useStore()
  // Close a line that no longer exists, for example after the river side is gone.
  useEffect(() => { if (rule && !checks.some((c) => c.id === rule)) set({ rule: null }) }, [checks, rule])
  return (
    <div className="checklist">
      <p className="verdict" data-pass={good === checks.length}>{name}: {good === checks.length ? `passes all ${checks.length} checks` : `fails ${checks.length - good} of ${checks.length} checks`}</p>
      <p className="soft">Open a line to see the law and what the rule does to this plot.</p>
      <ul>
        {checks.map((c) => {
          const open = rule === c.id, why = open ? whyFor(c.id, site, brief, tall) : null
          return (
            <li key={c.id} data-pass={c.pass} data-open={open || undefined}>
              <button aria-expanded={open} onClick={() => set({ rule: open ? null : c.id })}>
                <i aria-label={c.pass ? 'Pass' : 'Fail'}>{c.pass ? '✓' : '✕'}</i><span>{c.title}</span><b>{c.have}</b>
              </button>
              {open && (
                <div className="clause">
                  <p><b>Rule:</b> {c.need}. {why?.plain}</p>
                  {without && <p className="effect"><Effect w={without} /></p>}
                  {why?.unclear && <p><b>Unclear in the law.</b> Strict: {why.unclear.strict} Looser: {why.unclear.looser} Now using: {brief.reading}.</p>}
                  {why?.clauses.map((q) => (
                    <figure key={q.law}>
                      {q.thai && <blockquote lang="th">{q.thai}</blockquote>}
                      <p>{q.english}</p>
                      <figcaption><a href={q.url} target="_blank" rel="noreferrer">{q.law}</a></figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const Effect = ({ w }: { w: Without }) => {
  const area = w.floorArea - w.now.maxFloorArea, up = w.tallest - w.now.tallest
  if (area < 1 && up < 0.1) return <>Without this rule the most you could build would be the same here. Another rule limits it first.</>
  return <>Without this rule: {area >= 1 ? `${int(w.floorArea)} m² instead of ${int(w.now.maxFloorArea)} m²` : 'the same floor area'}{up >= 0.1 ? `, and ${w.tallest > 480 ? 'no height limit' : `${m1(w.tallest)} tall instead of ${m1(w.now.tallest)}`}` : ''}.</>
}
