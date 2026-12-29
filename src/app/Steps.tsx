/** The four steps, in the order a developer thinks: which land, what on it, what fits, and why. */
import { useEffect, useRef } from 'react'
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
            <button aria-current={step === n ? 'step' : undefined} data-done={(ready && n < step) || undefined} disabled={n > 1 && !ready} onClick={() => go(n)}><i>{n}</i><span>{STEPS[n]}</span></button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** A step's title. It takes the focus when the step changes, so keyboards and screen readers start at the top. */
export const Title = ({ children }: { children: string }) => {
  const el = useRef<HTMLHeadingElement>(null), moved = useStore((s) => s.moved)
  useEffect(() => { if (moved) el.current?.focus({ preventScroll: true }) }, [])
  return <h2 className="title" ref={el} tabIndex={-1}>{children}</h2>
}
