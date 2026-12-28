import { useEffect, useRef, useState } from 'react'
import type { Brief, Site } from '../rules/types'
import type { Done, Job, Proposal } from './worker'

/** Designs for the current plot. While one search runs, only the newest waiting request is kept. */
export const useDesigns = (site: Site, brief: Brief, ok: boolean): { proposals: Proposal[]; fresh: boolean } => {
  const [done, setDone] = useState<Done | null>(null)
  const w = useRef<{ worker: Worker; busy: boolean; next: Job | null } | null>(null)
  const id = useRef(0)
  useEffect(() => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const s = { worker, busy: false, next: null as Job | null }
    w.current = s
    worker.onmessage = ({ data }: MessageEvent<Done>) => {
      s.busy = false
      if (s.next) { s.busy = true; worker.postMessage(s.next); s.next = null }
      setDone(data)
    }
    worker.onerror = () => { s.busy = false; if (s.next) { s.busy = true; worker.postMessage(s.next); s.next = null } }
    return () => { worker.terminate(); w.current = null }
  }, [])
  useEffect(() => {
    const s = w.current
    const job: Job = { id: ++id.current, site, brief }
    if (!s || !ok) return
    if (s.busy) s.next = job
    else { s.busy = true; s.worker.postMessage(job) }
  }, [site, brief, ok])
  return ok && done ? { proposals: done.proposals, fresh: done.id === id.current } : { proposals: [], fresh: ok ? false : true }
}
