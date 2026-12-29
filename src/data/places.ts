/** The search box: finds a place by name or coordinates in our own list. Nothing typed here is sent anywhere. */
export type PlaceKind = 'point' | 'district' | 'area' | 'station' | 'road' | 'landmark' | 'lane'
export interface Place { kind: PlaceKind; name: string; /** The name in the other language, if we have it. */ also: string; district: string; at: [number, number] }
type Row = [th: string, en: string, lon: number, lat: number, district: number]
interface Packed { districts: string[]; places: Record<Exclude<PlaceKind, 'point'>, Row[]> }
interface Entry { kind: Exclude<PlaceKind, 'point'>; row: Row; keys: string[] }
export interface Places { districts: string[]; entries: Entry[] }

export const KIND: Record<PlaceKind, string> = { point: 'Coordinates', district: 'District', area: 'Subdistrict', station: 'Station', road: 'Road', landmark: 'Landmark', lane: 'Lane' }
/** How close to zoom in on each kind. */
export const ZOOM: Record<PlaceKind, number> = { point: 17.4, district: 13.6, area: 14.6, station: 16.4, road: 16, landmark: 16.8, lane: 17.2 }
const ORDER: Record<PlaceKind, number> = { point: 0, district: 0, station: 0.05, road: 0.5, area: 0.8, landmark: 1, lane: 1.4 }

/** Lower case, no punctuation, and one spelling for the words people shorten. */
const clean = (s: string) => ` ${s.normalize('NFC').toLowerCase().replace(/[.,/()'"’-]+/g, ' ')} `.replace(/ rd /g, ' road ').replace(/ thanon /g, ' ').replace(/ rama ix /g, ' rama 9 ').replace(/ rama iv /g, ' rama 4 ').replace(/ rama iii /g, ' rama 3 ').replace(/ rama ii /g, ' rama 2 ').replace(/ rama i /g, ' rama 1 ').replace(/ rama vi /g, ' rama 6 ').replace(/\s+/g, ' ').trim()
/** Thai names start with the kind of place; people often leave that out. */
const bare = (s: string) => s.replace(/^(ถนน|ซอย|เขต|แขวง|soi )\s*/, '')
export const readPlaces = (d: Packed): Places => ({
  districts: d.districts,
  entries: (Object.keys(d.places) as Entry['kind'][]).flatMap((kind) => d.places[kind].map((row) => { const k = [row[0], row[1]].filter(Boolean).map(clean); return { kind, row, keys: [...new Set([...k, ...k.map(bare)])] } })),
})
let all: Promise<Places> | null = null
export const loadPlaces = (): Promise<Places> => (all ??= fetch(`${import.meta.env.BASE_URL}places.json`).then((r) => { if (!r.ok) throw new Error('no list'); return r.json() }).then(readPlaces).catch((e) => { all = null; throw e }))

/** "13.7083, 100.5355", in either order, or a map link that contains such a pair. */
export const readPoint = (text: string): [number, number] | null => {
  const m = /(-?\d{1,3}\.\d+)\s*(?:°\s*[NnEe]?)?\s*[, ]\s*(-?\d{1,3}\.\d+)/.exec(text)
  if (!m) return null
  const a = Number(m[1]), b = Number(m[2]), ok = (lon: number, lat: number) => lon > 100.1 && lon < 101.1 && lat > 13.35 && lat < 14.1
  return ok(b, a) ? [b, a] : ok(a, b) ? [a, b] : null
}

export const search = (p: Places, text: string, most = 7): Place[] => {
  const at = readPoint(text)
  if (at) return [{ kind: 'point', name: `${at[1].toFixed(5)}, ${at[0].toFixed(5)}`, also: '', district: '', at }]
  const q = clean(text), words = q.split(' ')
  if (q.length < 2 && !/\d/.test(q)) return []
  const found: { e: Entry; s: number }[] = []
  for (const e of p.entries) {
    let best = Infinity
    for (const k of e.keys) {
      const i = k.indexOf(q)
      // Whole name, start of the name, start of a word, anywhere; then all words in any order.
      const s = k === q ? 0 : i === 0 ? (k[q.length] === ' ' ? 1 : 1.6) : i > 0 ? (k[i - 1] === ' ' ? 2.4 : 3.4) : words.length > 1 && words.every((w) => ` ${k}`.includes(` ${w}`)) ? 3 : Infinity
      best = Math.min(best, s + k.length / 200)
    }
    if (best < Infinity) found.push({ e, s: best + ORDER[e.kind] })
  }
  const thai = /[\u0e00-\u0e7f]/.test(text)
  return found.sort((a, b) => a.s - b.s).slice(0, most).map(({ e: { kind, row } }) => {
    const [first, second] = thai ? [row[0], row[1]] : [row[1], row[0]]
    return { kind, name: first || second, also: first ? second : '', district: p.districts[row[4]] ?? '', at: [row[2] / 1e5, row[3] / 1e5] }
  })
}
