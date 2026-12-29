/** What the labels say in each step. */
import { zoneText, type ZoneStatus } from '../data/zones'
import { STOREYS } from '../rules/law'
import type { Brief, ClassId, Design, Road, Side, Site, Study } from '../rules/types'
import { RuleCard, type Without } from './Checklist'
import { int, m1, m2, rai } from './format'
import { Icon, type IconName } from './Icon'
import { whyLess } from './naming'
import type { Label } from './Pins'
import { building, checkSpot, inner, mid, sideMid, type P3 } from './spots'
import { useStore } from './store'
import type { Proposal } from './worker'
import { ZoneBox } from './ZoneBox'

export interface Facts { study: Study; brief: Brief; site: Site; zone: ZoneStatus | null; picked: Proposal | null; without: Without | null; small: boolean; tall: number }
const CLASS: Record<ClassId, string> = { strip: 'Small, in the road strip', low9: 'Up to 9 m tall', low: 'Under 23 m and 10,000 m²', tall: '23 m or taller' }
const plural = (n: number, w: string) => `${int(n)} ${w}${n === 1 ? '' : 's'}`
const up = (p: P3 | null, or: P3): P3 => p ?? or

export const labelsFor = (step: number, f: Facts): Label[] => {
  const { study, site, picked } = f, plot = site.plot, d = picked?.design ?? null, c = mid(plot), b = d && building(d)
  const roof: P3 = b ? b.roof : [c[0], c[1], Math.min(f.tall, study.best?.tallest ?? 0)]
  const out: Label[] = []
  if (study.fix !== 'plot') {
    const picks = useStore.getState().zone, z = f.zone && zoneText(f.zone, picks)
    const south = plot.reduce((m, p) => (p[0] < m[0] ? p : m), plot[0])
    if (f.zone && z && (step === 1 || (z.tone !== 'ok' && step === 3))) out.push({
      id: 'zone', icon: 'zone', at: [south[0], south[1], 0.6], keep: z.tone !== 'ok', tone: z.tone === 'ok' ? undefined : 'check', body: <ZoneBox zone={f.zone} />,
      head: <><b>{f.brief.zone === 'none' ? 'No zone here' : `Zone ${f.brief.zone}`}</b><small>{picks && picks !== f.zone.id ? 'Chosen by you' : z.tone === 'ok' ? 'See what it allows' : f.brief.zone === 'none' ? 'City plan limits not applied' : z.tone === 'stop' ? 'Government land' : 'Check with the city'}</small></>,
    })
  }
  if (step === 1 && study.fix !== 'plot') out.push({ id: 'size', icon: 'area', at: [c[0], c[1], 0.6], head: <span className="size"><strong>{m2(study.plotArea)}</strong><small>{rai(study.plotArea)}</small></span> })
  if (step < 3 && study.best) out.push({ id: 'most', at: roof, top: true, keep: true, head: <span className="live"><small>Most the rules allow</small><b className="most">{m2(study.best.maxFloorArea)}</b>{!f.small && <small className="why">{study.best.caps[0].why}.</small>}</span>, body: <Limits {...f} /> })
  if (step === 2) out.push(...roads(site))
  if (step === 3) out.push(...facts(f, d, b, roof))
  if (step === 4 && d && picked) out.push(...rules(f, d, picked))
  return out
}

/** One label for each road, with its width right there, and one for the side that was clicked. */
const roads = (site: Site): Label[] => {
  const { roads, sides, plot } = site, on = useStore.getState().activeSide, c = mid(plot)
  const out: Label[] = roads.map((r) => ({
    id: `road-${r.id}`, icon: 'road' as IconName, keep: true, at: up(sideMid(plot, sides, (s) => s.kind === 'road' && s.road === r.id), [c[0], c[1], 0]), tone: r.basis === 'guess' ? 'check' as const : undefined,
    head: <><b>{r.name}</b><small>{r.basis === 'guess' ? 'Our guess, please check' : 'Legal width'}</small></>, tools: <Width road={r} />, body: <RoadMore road={r} />,
  }))
  if (on !== null && plot[on]) {
    const p = plot[on], q = plot[(on + 1) % plot.length], side = sides[on] ?? { kind: 'neighbour' }
    out.push({ id: `side-${on}`, keep: true, at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.6], head: <><b>This side faces</b><small>{m1(Math.hypot(q[0] - p[0], q[1] - p[1]))} long</small></>, tools: <SideEditor i={on} side={side} roads={roads} /> })
  }
  return out
}
const Width = ({ road: r }: { road: Road }) => {
  const set = useStore((s) => s.setRoad), w = Number.isFinite(r.width) ? r.width : NaN
  const to = (v: number) => set(r.id, { width: v, basis: 'you' })
  return (
    <span className="road stepper">
      <button aria-label={`Make ${r.name} narrower`} disabled={!(w > 1)} onClick={() => to(Math.max(1, w - 1))}>−</button>
      <span className="num"><input type="number" min={1} max={200} step={0.5} value={Number.isFinite(w) ? w : ''} aria-label={`Legal width of ${r.name} in metres`} onChange={(e) => to(e.target.valueAsNumber)} /> m</span>
      <button aria-label={`Make ${r.name} wider`} disabled={w >= 200} onClick={() => to(Number.isFinite(w) ? Math.min(200, w + 1) : 12)}>+</button>
    </span>
  )
}
const RoadMore = ({ road: r }: { road: Road }) => {
  const set = useStore((s) => s.setRoad)
  return (
    <>
      <input type="range" min={3} max={60} step={0.5} value={Number.isFinite(r.width) ? Math.min(60, Math.max(3, r.width)) : 3} aria-label={`Width of ${r.name}`} onChange={(e) => set(r.id, { width: e.target.valueAsNumber, basis: 'you' })} />
      <label className="check"><input type="checkbox" checked={r.listed} onChange={(e) => set(r.id, { listed: e.target.checked })} /> Named in the city plan's road lists</label>
      <p className="note">The road decides how big and how tall you may build. {r.note} {r.basis !== 'you' && 'Confirm the legal width with the district office.'}</p>
    </>
  )
}
const SideEditor = ({ i, side, roads }: { i: number; side: Side; roads: Road[] }) => {
  const s = useStore()
  return (
    <span className="sides">
      <select aria-label={`Side ${i + 1} faces`} value={side.kind === 'road' ? `road:${side.road}` : side.kind}
        onChange={(e) => {
          const v = e.target.value
          if (v === 'new') s.addRoad(i)
          else s.setSide(i, v.startsWith('road:') ? { kind: 'road', road: v.slice(5) } : v === 'canal' ? { kind: 'canal', width: 8 } : ({ kind: v } as Side))
        }}>
        <option value="neighbour">Neighbour's land</option>
        {roads.map((r) => <option key={r.id} value={`road:${r.id}`}>{r.name}</option>)}
        <option value="new">Another road…</option>
        <option value="canal">Canal</option>
        <option value="river">Chao Phraya river</option>
      </select>
      {side.kind === 'canal' && <span className="num"><input type="number" min={1} max={200} value={side.width} aria-label="Canal width in metres" onChange={(e) => s.setSide(i, { kind: 'canal', width: e.target.valueAsNumber || 1 })} /> m</span>}
    </span>
  )
}

/** Step 3: the numbers of the picked design, each on the part it describes. */
const facts = (f: Facts, d: Design | null, b: ReturnType<typeof building> | null, roof: P3): Label[] => {
  const { study, brief } = f, best = study.best
  if (!best) return []
  if (!d || !b) return [{ id: 'area', at: roof, top: true, keep: true, head: <span className="live"><small>Most the rules allow</small><b className="most">{m2(best.maxFloorArea)}</b><small className="why">{best.caps[0].why}.</small></span>, body: <Limits {...f} /> }]
  const parked = d.floors.filter((x) => x.use === 'parking').length, green = inner(d.planting) ?? inner(d.fireRoad), less = whyLess(d, study)
  const what = brief.use === 'condo' ? plural(d.homes, 'home') : brief.use === 'hotel' ? plural(d.homes, 'room') : m2(d.mainArea)
  return [
    {
      id: 'area', at: roof, top: true, keep: true, body: <>{less && <p className="why">{less}</p>}<Limits {...f} /></>,
      head: <span className="live"><b>{m2(d.floorArea)}</b><small>{Math.round((100 * d.floorArea) / best.maxFloorArea)}% of the <span className="most">{m2(best.maxFloorArea)}</span> the rules allow</small><span className="used"><span style={{ width: `${Math.min(100, (100 * d.floorArea) / best.maxFloorArea)}%` }} /></span></span>,
    },
    { id: 'tall', icon: 'height', at: b.head, line: [b.foot, b.head], head: <><b>{m1(d.height)} tall</b><small>{plural(d.floors.length, 'floor')}</small></>, body: <Storey use={brief.use} /> },
    {
      id: 'main', icon: brief.use === 'condo' ? 'home' : brief.use === 'hotel' ? 'bed' : 'desk', at: b.main, parts: ['floors'], head: <><b>{what}</b><small>{brief.use === 'condo' ? `${brief.homeSize} m² each on average` : brief.use === 'hotel' ? `${brief.hotelAreaPerRoom} m² of building each` : 'of office floors'}</small></>,
      body: brief.use === 'office' ? <p className="note">Office floors before corridors and lifts are taken off.</p> : <HomeSize use={brief.use} />,
    },
    { id: 'parking', icon: 'car', at: b.parking, parts: ['parking', 'entrance floor'], head: <><b>{plural(d.parking.provided, 'car')}</b><small>{d.parking.needed ? `law asks for ${int(d.parking.needed)}` : 'none required'}</small></>, body: <p className="note">{parked ? `${plural(parked, 'floor')} of parking.` : 'Parking is on the ground floor.'} It counts as floor area.</p> },
    ...(green ? [{ id: 'open', icon: 'tree' as IconName, at: [green[0], green[1], 0.6] as P3, parts: ['planting', 'driveway'], head: <><b>{m2(d.openArea)} open</b><small>building covers {Math.round((100 * d.footprintArea) / study.plotArea)}%</small></>, body: <p className="note">The rules ask for at least {m2(best.openSpace)} of open space, half of it planted.</p> }] : []),
  ]
}
const Storey = ({ use }: { use: Brief['use'] }) => {
  const { storey, set } = useStore(), at = storey ?? STOREYS[use].tall.typical
  return (
    <>
      <label className="slider">Floor to floor <output>{storey === null ? 'usual' : `${storey.toFixed(2)} m`}</output>
        <input type="range" min={STOREYS[use].min} max={STOREYS[use].max} step={0.05} value={at} onChange={(e) => set({ storey: e.target.valueAsNumber })} /></label>
      {storey !== null && <button className="link" onClick={() => set({ storey: null })}>Back to usual heights</button>}
    </>
  )
}
const HomeSize = ({ use }: { use: Brief['use'] }) => {
  const { homeSize, hotelAreaPerRoom, set } = useStore()
  return use === 'condo'
    ? <label className="slider">Average home <output>{homeSize} m²</output><input type="range" min={22} max={150} step={1} value={homeSize} onChange={(e) => set({ homeSize: e.target.valueAsNumber })} /></label>
    : <label className="slider">Building per room <output>{hotelAreaPerRoom} m²</output><input type="range" min={30} max={120} step={1} value={hotelAreaPerRoom} onChange={(e) => set({ hotelAreaPerRoom: e.target.valueAsNumber })} /></label>
}

/** Every ceiling on floor area, smallest first, and what each height class would allow. */
const Limits = ({ study }: Facts) => {
  const b = study.best
  return b && (
    <>
      <h3>What limits this plot</h3>
      <ol className="caps">{b.caps.map((c) => <li key={c.id}><b>{m2(c.value)}</b><span>{c.why}</span></li>)}</ol>
      <h3>By building height</h3>
      <ul className="classes">{study.classes.map((c) => <li key={c.id} data-on={c === b || undefined}><span>{CLASS[c.id]}</span><b>{c.blocked ? 'Not here' : m2(c.maxFloorArea)}</b>{c.blocked && <small>{c.blocked}.</small>}</li>)}</ul>
    </>
  )
}

/** Checks that show best on the building, most telling first. The rest are in the list. */
const FIRST = ['far', 'height', 'water', 'neighbour', 'strip', 'fire-road', 'roof', 'planted', 'zone-height', 'around', 'road-setback', 'parking', 'open']
const SHORT: Record<string, string> = {
  far: 'Floor area ratio', height: 'Height against the road', water: 'Distance to the water', neighbour: 'Distance to neighbours', 'fire-road': 'Fire road all round', roof: 'Rescue space on the roof', planted: 'Planted ground',
  'zone-height': 'Zone height limit', around: 'Clear ground around', 'road-setback': 'Distance to the road', parking: 'Parking', open: 'Open space',
}
/** Step 4: failed checks always show, then the most telling ones, and whichever is open. */
const rules = (f: Facts, d: Design, picked: Proposal): Label[] => {
  const all = picked.checks, open = useStore.getState().rule, most = f.small ? 4 : 7
  const show = new Set([...all.filter((c) => !c.pass).map((c) => c.id), ...(open ? [open] : [])])
  for (const id of FIRST) if (show.size < most && all.some((c) => c.id === id)) show.add(id)
  return all.filter((c) => show.has(c.id)).sort((a, b) => FIRST.indexOf(a.id) - FIRST.indexOf(b.id)).map((c): Label => {
    const s = checkSpot(c, d, f.site.plot, f.site.sides), on = c.id === open
    return {
      id: c.id, at: s.at, line: s.line, top: c.id === 'far', keep: !c.pass, tone: c.pass ? 'pass' : 'fail',
      head: <><b><span className="mark" aria-label={c.pass ? 'Pass' : 'Fail'}><Icon name={c.pass ? 'check' : 'close'} size={15} /></span> {on ? c.title : SHORT[c.id] ?? (c.id === 'strip' ? c.title.replace(/ beside .*/, ' by the road') : c.title)}</b><small>{c.have}</small></>,
      body: <RuleCard check={c} site={f.site} brief={f.brief} tall={d.cls === 'tall'} without={f.without} />,
    }
  })
}
