/** Packs the whole study into the part of the address after #, and reads it back. Nothing is sent to a server. */
import { toLonLat } from '../data/project'
import type { Road, Side, StripId } from '../rules/types'
import { isZone } from '../rules/zones'
import type { State } from './store'

type Packed = {
  v: 1; p: [number, number][]; s: string[]
  r: [id: string, name: string, width: number, listed: 0 | 1, green: 0 | 1, strip: string, basis: string, note: string][]
  u: string; l: 0 | 1; h: number | null; a: number; m: number; d: string | null; t: [number, number]
  /** Zone, only if the user chose one. */
  z?: string
}
type Saved = Pick<State, 'zone' | 'use' | 'reading' | 'storey' | 'homeSize' | 'hotelAreaPerRoom' | 'design' | 'day' | 'hour' | 'sides' | 'roads' | 'sidesByHand'>

export const pack = (s: State): string => {
  const data: Packed = {
    v: 1,
    // Seven decimals of a degree is about one centimetre.
    p: s.plot.map((q) => toLonLat(s.anchor, q).map((x) => Math.round(x * 1e7) / 1e7) as [number, number]),
    s: s.sides.map((x) => (x.kind === 'road' ? `r${x.road}` : x.kind === 'canal' ? `c${x.width}` : x.kind === 'river' ? 'w' : 'n')),
    r: s.roads.map((r) => [r.id, r.name, r.width, r.listed ? 1 : 0, r.greenStrip ? 1 : 0, r.strip ?? '', r.basis ?? '', r.note ?? '']),
    u: s.use, l: s.reading === 'looser' ? 1 : 0, h: s.storey, a: s.homeSize, m: s.hotelAreaPerRoom, d: s.design, t: [s.day, s.hour], ...(s.zone ? { z: s.zone } : {}),
  }
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const num = (v: unknown, lo: number, hi: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')
const oneOf = <T extends string>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or)

/** Read a link. Anyone can edit a link, so every value is checked. Returns null if it makes no sense. */
export const unpack = (hash: string): { corners: [number, number][]; more: Saved } | null => {
  try {
    const raw = atob(hash.replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/'))
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))) as Packed
    if (d.v !== 1 || !Array.isArray(d.p) || d.p.length < 3 || d.p.length > 300 || !Array.isArray(d.s) || !Array.isArray(d.r)) return null
    // Bangkok and a little around it.
    if (!d.p.every((c) => Array.isArray(c) && c[0] > 100 && c[0] < 101.2 && c[1] > 13.3 && c[1] < 14.2)) return null
    const roads = d.r.slice(0, 26).map((r): Road => ({
      id: text(r[0], 4), name: text(r[1], 80) || 'Road', width: num(r[2], 1, 200, 8), listed: r[3] === 1, greenStrip: r[4] === 1,
      strip: oneOf<StripId | ''>(r[5], ['naradhiwas', 'rama3', 'ratchada', 'other', ''], '') || null, basis: oneOf(r[6], ['list', 'guess', 'you'] as const, 'you'), note: text(r[7], 240),
    }))
    const sides = d.p.map((_, i): Side => {
      const k = text(d.s[i], 12)
      if (k[0] === 'r' && roads.some((r) => r.id === k.slice(1))) return { kind: 'road', road: k.slice(1) }
      if (k[0] === 'c') return { kind: 'canal', width: num(Number(k.slice(1)), 1, 200, 8) }
      return { kind: k === 'w' ? 'river' : 'neighbour' }
    })
    const t = Array.isArray(d.t) ? d.t : []
    return {
      corners: d.p.map((c) => [c[0], c[1]]),
      more: {
        sides, roads, sidesByHand: true, zone: isZone(d.z) && d.z !== 'none' ? d.z : null, use: oneOf(d.u, ['condo', 'office', 'hotel'] as const, 'condo'), reading: d.l === 1 ? 'looser' : 'strict',
        storey: d.h === null ? null : num(d.h, 2.6, 6, 3), homeSize: num(d.a, 22, 150, 35), hotelAreaPerRoom: num(d.m, 30, 120, 50),
        design: d.d === null ? null : oneOf(d.d, ['tower', 'slab', 'stepped'] as const, 'tower'), day: num(t[0], 1, 365, 355), hour: num(t[1], 6, 18.5, 10),
      },
    }
  } catch { return null }
}
