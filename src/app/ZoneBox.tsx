import { zoneText, type ZoneStatus } from '../data/zones'
import { isZone, USE_NAME, usesText, ZONE_IDS, ZONES } from '../rules/zones'
import { useStore } from './store'

/** The zone, how sure we are, and a way to change it. */
export const ZoneBox = ({ zone }: { zone: ZoneStatus }) => {
  const picked = useStore((s) => s.zone), set = useStore((s) => s.set)
  const t = zoneText(zone, picked), z = ZONES[picked ?? zone.id]
  return (
    <div className="zone-box">
      <p className="zone" data-tone={t.tone}>{t.text}</p>
      <label className="pick">Zone
        <select value={picked ?? ''} onChange={(e) => set({ zone: isZone(e.target.value) ? e.target.value : null })}>
          <option value="">{zone.id === 'none' ? 'None, from our map' : `${zone.id}, from our map`}</option>
          {ZONE_IDS.map((id) => <option key={id} value={id}>{id} {ZONES[id].name}</option>)}
        </select>
      </label>
      {z.id !== 'none' && (
        <details>
          <summary>What zone {z.id} allows</summary>
          <dl className="allows">
            {z.far !== null && <div><dt>Floor area</dt><dd>up to {z.far} times the plot</dd></div>}
            {z.maxTop !== null && <div><dt>Height</dt><dd>up to {z.maxTop} m</dd></div>}
            {usesText(z).map((u) => <div key={u.use}><dt>{USE_NAME[u.use]}</dt><dd>{u.text}</dd></div>)}
          </dl>
        </details>
      )}
    </div>
  )
}
