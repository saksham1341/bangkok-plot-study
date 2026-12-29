/** The four steps, in the order a developer thinks: which land, what on it, what fits, and why. */
import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'
import { useStore, type Step } from './store'

export const STEPS: Record<Step, string> = { 1: 'Plot', 2: 'Roads and use', 3: 'Designs', 4: 'Rules' }
const ALL = [1, 2, 3, 4] as const

export const StepBar = ({ ready }: { ready: boolean }) => {
  const { step, go } = useStore()
  return (
    <nav className="steps" aria-label="Steps">
      <ol>
        {ALL.map((n) => (
          <li key={n}>
            <button aria-current={step === n ? 'step' : undefined} data-done={(ready && n < step) || undefined} disabled={n > 1 && !ready} onClick={() => go(n)}><i>{ready && n < step ? <Icon name="check" size={13} /> : n}</i><span>{STEPS[n]}</span></button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** The one line at the top that says what to do now. It takes the focus when the step changes, so keyboards and screen readers start there. */
export const Ask = ({ title, text, bad, fix }: { title: string; text?: ReactNode; bad?: string | null; fix?: { label: string; step: Step } | null }) => {
  const el = useRef<HTMLHeadingElement>(null), { moved, step, go } = useStore()
  useEffect(() => { if (moved) el.current?.focus({ preventScroll: true }) }, [step])
  return (
    <div className="ask" data-bad={bad ? true : undefined}>
      <h2 className="title" ref={el} tabIndex={-1}>{title}</h2>
      {bad ? <p className="problem" role="alert">{bad}</p> : text && <p>{text}</p>}
      {fix && <button onClick={() => go(fix.step)}>{fix.label}</button>}
    </div>
  )
}
