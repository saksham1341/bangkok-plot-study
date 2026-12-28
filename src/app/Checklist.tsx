import { useState } from 'react'
import type { Check, Reading } from '../rules/types'
import { useStore } from './store'

export const Checklist = ({ checks, good, reading }: { checks: Check[]; good: number; reading: Reading }) => {
  const [open, setOpen] = useState<string | null>(null)
  const set = useStore((s) => s.set)
  return (
    <div className="checklist">
      <h3>{good === checks.length ? `Passes all ${checks.length} checks` : `Fails ${checks.length - good} of ${checks.length} checks`}<small>{reading} reading</small></h3>
      <ul>
        {checks.map((c) => (
          <li key={c.id} data-pass={c.pass} onPointerEnter={() => set({ rule: c.id })} onPointerLeave={() => set({ rule: null })}>
            <button aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
              <i aria-label={c.pass ? 'Pass' : 'Fail'}>{c.pass ? '✓' : '✕'}</i><span>{c.title}</span><b>{c.have}</b>
            </button>
            {open === c.id && <div className="clause"><p>Rule: {c.need}.</p></div>}
          </li>
        ))}
      </ul>
    </div>
  )
}
