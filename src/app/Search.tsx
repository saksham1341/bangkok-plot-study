/** Finds a place on the map by name or coordinates, then starts drawing there. */
import { useEffect, useId, useRef, useState } from 'react'
import { KIND, loadPlaces, readPoint, search, ZOOM, type Place, type PlaceKind, type Places } from '../data/places'
import { mapRef } from '../map/PlotMap'
import { Icon, type IconName } from './Icon'
import { useStore } from './store'

const ICON: Record<PlaceKind, IconName> = { point: 'pin', district: 'map', area: 'map', station: 'train', road: 'road', landmark: 'pin', lane: 'road' }
export const Search = () => {
  const [text, setText] = useState(''), [list, setList] = useState<Places | null>(null), [failed, setFailed] = useState(false), [on, setOn] = useState(0), [open, setOpen] = useState(false)
  // Enter was pressed before the list was in: go to the best match once it is. Typing again or closing the box drops this.
  const [go, setGo] = useState(false)
  const id = useId(), box = useRef<HTMLDivElement>(null)
  // The list is about half a megabyte, so it is fetched when someone first goes to the box.
  const need = () => { if (!list) loadPlaces().then((p) => { setList(p); setFailed(false) }, () => { setFailed(true); setGo(false) }) }
  const typed = text.trim(), point = readPoint(typed), found = typed && (list || point) ? search(list ?? { districts: [], entries: [] }, typed) : []
  const shown = open && typed.length > 0, at = Math.min(on, found.length - 1)
  useEffect(() => {
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); setGo(false) } }
    window.addEventListener('pointerdown', out)
    return () => window.removeEventListener('pointerdown', out)
  }, [])
  const pick = (p: Place | undefined) => {
    if (!p) return
    setText(p.name); setOpen(false); (document.activeElement as HTMLElement | null)?.blur()
    const s = useStore.getState()
    s.set({ found: { name: p.name, at: p.at } }); if (!s.drawing) s.startDrawing()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    mapRef.current?.flyTo({ center: p.at, zoom: ZOOM[p.kind], duration: still ? 0 : 1400 })
  }
  useEffect(() => { if (go && list) { setGo(false); pick(found[0]) } }, [go, list])
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); if (found.length) setOn((at + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length) }
    else if (e.key === 'Enter') { e.preventDefault(); if (found.length) pick(found[at]); else if (typed) { setOpen(true); if (!list) { setFailed(false); setGo(true); need() } } }
    else if (e.key === 'Escape') { setGo(false); if (shown) setOpen(false); else setText('') }
  }
  return (
    <div className="search" ref={box}>
      <Icon name="search" />
      <input type="text" inputMode="search" autoComplete="off" spellCheck={false} role="combobox" aria-label="Find a place in Bangkok" aria-expanded={shown} aria-controls={id} aria-activedescendant={shown && found.length ? `${id}-${at}` : undefined}
        placeholder="Find a district, station, road or lane" value={text} onFocus={() => { need(); setOpen(true) }} onChange={(e) => { need(); setText(e.target.value); setOn(0); setOpen(true); setGo(false) }} onKeyDown={key} />
      {text && <button className="plain-button" aria-label="Clear" onClick={() => { setText(''); setGo(false); useStore.getState().set({ found: null }); box.current?.querySelector('input')?.focus() }}><Icon name="close" size={16} /></button>}
      {shown && (
        <div className="found">
          <ul id={id} role="listbox" aria-label="Places">
            {found.map((p, i) => (
              <li key={`${p.kind}${p.name}${p.at}`} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerEnter={() => setOn(i)} onClick={() => pick(p)}>
                <Icon name={ICON[p.kind]} /><span><b>{p.name}</b>{p.also && <em>{p.also}</em>}</span><small>{[KIND[p.kind], p.district].filter(Boolean).join(', ')}</small>
              </li>
            ))}
          </ul>
          {!found.length && <p role="status">{failed ? 'The list of places did not load. You can still find your plot by moving the map.' : !list ? (go ? 'Loading places, then going to the best match' : 'Loading places') : typed.length < 2 ? 'Keep typing' : 'Nothing found. Try the nearest station or main road, or paste coordinates.'}</p>}
        </div>
      )}
    </div>
  )
}
