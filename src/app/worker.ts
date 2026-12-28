/** Runs the design search away from the page, so dragging stays smooth. */
import { checkDesign } from '../rules/check'
import { makeDesign, SHAPES } from '../rules/design'
import { study } from '../rules/envelope'
import { cleanSite } from '../rules/site'
import type { Brief, Check, Design, DesignShape, Site } from '../rules/types'

export interface Job { id: number; site: Site; brief: Brief }
export interface Proposal { shape: DesignShape; design: Design | null; checks: Check[] }
export interface Done { id: number; proposals: Proposal[]; ms: number }

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const t = performance.now(), site = cleanSite(data.site), st = study(site, data.brief)
  const proposals = SHAPES.map((shape): Proposal => {
    const design = st.problem ? null : makeDesign(site, data.brief, st, shape)
    return { shape, design, checks: design ? checkDesign(site, data.brief, design) : [] }
  })
  self.postMessage({ id: data.id, proposals, ms: performance.now() - t } satisfies Done)
}
