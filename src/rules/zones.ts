/**
 * What the 2013 Bangkok city plan allows in each of its zones, for the three uses this tool covers.
 *
 * Read from clauses 8 to 33 (PDF pages 7 to 72). Every zone was read twice, the second time without seeing the first
 * reading, and the two were compared: see tests/zones.test.ts. Numbers only; the code that applies them is elsewhere.
 */
import type { Use } from './types'

export const ZONE_IDS = [
  'ย.1', 'ย.2', 'ย.3', 'ย.4', 'ย.5', 'ย.6', 'ย.7', 'ย.8', 'ย.9', 'ย.10', 'พ.1', 'พ.2', 'พ.3', 'พ.4', 'พ.5',
  'อ.1', 'อ.2', 'อ.3', 'ก.1', 'ก.2', 'ก.3', 'ก.4', 'ก.5', 'ศ.1', 'ศ.2', 'ส.',
] as const
/** 'none' = no zone known. Then only the building regulations apply. */
export type ZoneId = (typeof ZONE_IDS)[number] | 'none'

export type RoadClass = 10 | 12 | 16 | 30
/** Sizes up to `upTo` are allowed if the plot is on a listed road of at least `road` metres (0 = any road), or near a station if `station`. */
export interface Band { upTo: number; road: 0 | RoadClass; station: boolean }

export interface ZoneLaw {
  id: ZoneId
  /** Plain name. */
  name: string
  clause: number
  /** Pages of the city plan PDF: where the uses are listed, and where the ratios are. */
  pages: [uses: number, ratios: number]
  /** Floor area as a multiple of the plot. Null = the plan sets none here. */
  far: number | null
  /** Open space as a share of all floor area. */
  open: number
  /** Clear ground round every building, in metres. */
  around: number
  /** Top of the walls of the top floor, in metres above the road. Null = no such limit. */
  maxTop: number | null
  /** Condos and offices in m², hotels in rooms. An empty list = not allowed. */
  uses: Record<Use, Band[]>
  /** Something the reader must know that the numbers don't show. */
  note?: string
}

/** "2000 10000@10s *@30" = up to 2,000 anywhere; up to 10,000 on a 10 m road or near a station; any size on a 30 m road. */
const bands = (s: string): Band[] => s.split(' ').filter(Boolean).map((b) => {
  const [size, road = ''] = b.split('@')
  return { upTo: size === '*' ? Infinity : Number(size), road: Number(road.replace('s', '')) as Band['road'], station: road.endsWith('s') }
})
const HOMES = ['Low-density homes', 'Medium-density homes', 'High-density homes'], SHOPS = 'Commercial', FARM = 'Rural and farm land', KEEP = 'Protected rural and farm land'
type Row = [id: ZoneId, name: string, clause: number, pages: [number, number], far: number | null, openPercent: number, condo: string, office: string, hotel: string, low?: true, note?: string]
const ROWS: Row[] = [
  ['ย.1', HOMES[0], 8, [7, 9], 1, 40, '', '100', '', true],
  ['ย.2', HOMES[0], 9, [9, 13], 1.5, 20, '1000@16', '100 300@16', '50@16 80@30', true],
  ['ย.3', HOMES[0], 10, [13, 16], 2.5, 12.5, '1000 10000@30s', '300 500@16s', '50@16s 80@30s'],
  ['ย.4', HOMES[0], 11, [16, 20], 3, 10, '2000 10000@10s', '300 500@12s 1000@16s', '50@16s 80@30'],
  ['ย.5', HOMES[1], 12, [20, 23], 4, 7.5, '10000 *@30s', '300 1000@12s', '50 80@16s *@30s'],
  ['ย.6', HOMES[1], 13, [23, 26], 4.5, 6.5, '10000 *@30s', '1000 2000@16s 5000@30s', '50 80@16s *@30s'],
  ['ย.7', HOMES[1], 14, [27, 29], 5, 6, '10000 *@30s', '1000 10000@16s', '50 *@16s'],
  ['ย.8', HOMES[2], 15, [30, 32], 6, 5, '*', '1000 2000@12s 5000@16s 10000@30s', '50 *@16s'],
  ['ย.9', HOMES[2], 16, [33, 35], 7, 4.5, '*', '10000 *@16s', '80 *@12s'],
  ['ย.10', HOMES[2], 17, [35, 37], 8, 4, '*', '10000 *@12s', '80 *@12s'],
  ['พ.1', SHOPS, 18, [37, 40], 5, 6, '5000', '5000 10000@16s', '80 *@16s'],
  ['พ.2', SHOPS, 19, [40, 43], 6, 5, '5000 10000@16s *@30s', '5000 10000@16s *@30s', '80 *@16s'],
  ['พ.3', SHOPS, 20, [44, 46], 7, 4.5, '5000 10000@16s *@30s', '5000 10000@16s *@30s', '80 *@16s'],
  ['พ.4', SHOPS, 21, [46, 48], 8, 4, '*', '10000 *@16s', '80 *@16s'],
  ['พ.5', SHOPS, 22, [48, 50], 10, 3, '*', '10000 *@12s', '80 *@12s'],
  ['อ.1', 'Industry', 23, [51, 52], 2, 15, '2000', '500', ''],
  ['อ.2', 'Industrial estates', 24, [52, 54], 1.5, 20, '2000', '500', ''],
  ['อ.3', 'Warehouses', 25, [54, 56], 1, 40, '1000', '300', ''],
  ['ก.1', KEEP, 26, [56, 58], 0.5, 100, '', '100', '', true],
  ['ก.2', KEEP, 27, [59, 61], 1, 40, '', '100 300@16', '', true],
  ['ก.3', KEEP, 28, [61, 63], 0.5, 100, '', '100', '', true],
  ['ก.4', FARM, 29, [63, 66], 1, 40, '', '100', '', true],
  ['ก.5', FARM, 30, [66, 68], 1, 40, '', '100 300@12', '', true, 'Condos up to 1,000 m² are allowed only within 500 m of a university, which this tool does not check.'],
  ['ศ.1', 'Old town and heritage', 31, [68, 70], 3, 10, '1000', '1000', '50', undefined, 'The old town also has its own height limits. We have not read them, so they are not applied here.'],
  ['ศ.2', 'Old town and heritage', 32, [70, 72], 4, 7.5, '1000', '5000 10000@16', '80', undefined, 'The old town also has its own height limits. We have not read them, so they are not applied here.'],
  ['ส.', 'Government and public services', 33, [72, 72], null, 0, '', '', '', undefined, 'This land is for government, religion, education and public services. Anything else must serve one of those.'],
  ['none', 'No zone', 0, [0, 0], null, 0, '*', '*', '*'],
]
export const ZONES = Object.fromEntries(ROWS.map(([id, name, clause, pages, far, open, condo, office, hotel, low, note]) => [id, {
  id, name, clause, pages, far, open: open / 100, around: low ? 2 : 0, maxTop: low ? 12 : null, uses: { condo: bands(condo), office: bands(office), hotel: bands(hotel) }, note,
} satisfies ZoneLaw])) as Record<ZoneId, ZoneLaw>

export const isZone = (v: unknown): v is ZoneId => typeof v === 'string' && Object.hasOwn(ZONES, v)

export const USE_NAME: Record<Use, string> = { condo: 'Condos', office: 'Offices', hotel: 'Hotels' }
const n = (v: number) => v.toLocaleString('en-US')
export const sizeText = (use: Use, v: number) => (use === 'hotel' ? `${n(v)} rooms` : `${n(v)} m²`)
export const needText = (b: Band) => (b.road ? `a listed road at least ${b.road} m wide${b.station ? ' or a station within 500 m' : ''}` : 'any road')

/** One line for each use: every size this zone allows, and what each needs. */
export const usesText = (z: ZoneLaw): { use: Use; text: string }[] => (['condo', 'office', 'hotel'] as const).map((use) => ({
  use, text: z.uses[use].map((b) => `${b.upTo === Infinity ? 'any size' : `up to ${sizeText(use, b.upTo)}`}${b.road ? ` with ${needText(b)}` : ''}`).join('; ') || 'not allowed',
}))
