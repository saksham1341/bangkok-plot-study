import type { Pt, Ring, Shape } from './geom'
import type { ZoneId } from './zones'

export type Use = 'condo' | 'office' | 'hotel'
/** Where the law can be read two ways: strict (default) or looser. See DECISIONS.md, D4. */
export type Reading = 'strict' | 'looser'
/** 'other' = a road on the list of special strips whose ordinance we have not read. */
export type StripId = 'naradhiwas' | 'rama3' | 'ratchada' | 'other'

export interface Road {
  id: string
  name: string
  /** Legal width (right-of-way) in metres, not the asphalt. */
  width: number
  /** Named in lists 11-14 of the 2013 plan, so it can count as a "16 m" or "30 m" road. */
  listed: boolean
  /** One of the 40 roads where the plan asks for a 2 m planted strip. */
  greenStrip?: boolean
  // Where the width came from: the plan's list, our guess, or typed by the user.
  basis?: 'list' | 'guess' | 'you'
  note?: string
  /** A road with a special 15 m strip ordinance. */
  strip?: StripId | null
}

/** What lies beyond one side of the plot. */
export type Side =
  | { kind: 'neighbour' }
  | { kind: 'road'; road: string }
  | { kind: 'canal'; width: number }
  | { kind: 'river' }

export interface Site {
  /** Corners in metres, anticlockwise. Side i runs from corner i to corner i + 1. */
  plot: Pt[]
  sides: Side[]
  roads: Road[]
  /** Distance to the nearest station platform, from the nearest and the farthest corner. */
  station: { name: string; near: number; far: number } | null
}

export interface Brief {
  use: Use
  /** City plan zone, from our traced map or chosen by the user. */
  zone: ZoneId
  reading: Reading
  /** Floor-to-floor height of a typical floor. Null = the usual value for the use and building class. */
  storey: number | null
  /** Hotel: total floor area per room. Condo: average home size, inside the walls. */
  hotelAreaPerRoom: number
  homeSize: number
  /** Only for the "without this rule" view: one rule to leave out. Never set for real results. */
  without?: string
}

/**
 * The law treats buildings differently by size, so we work out each class separately.
 *  strip  very small, may stand in a 15 m road strip
 *  low9   up to 9 m tall
 *  low    under 23 m and under 10,000 m²
 *  tall   23 m or more, or 10,000 m² or more ("high-rise" / "extra-large")
 */
export type ClassId = 'strip' | 'low9' | 'low' | 'tall'

export interface FloorStack { ground: number; parking: number; typical: number }

/** One floor of allowed space. */
export interface Slice { bottom: number; top: number; shape: Shape; area: number }

/** One legal ceiling on total floor area. */
export interface Cap { id: string; value: number; why: string }

export interface ClassResult {
  id: ClassId
  /** Reason this class cannot be built here, or null if it can. */
  blocked: string | null
  stack: FloorStack
  /** Roof floor must stay below this height. */
  roofBelow: number
  slices: Slice[]
  /** All ceilings, smallest first. `caps[0]` is what limits the plot. */
  caps: Cap[]
  maxFloorArea: number
  /** Largest ground coverage that still leaves the required open space at `maxFloorArea`. */
  maxFootprint: number
  openSpace: number
  volume: number
  tallest: number
}

export interface Study {
  plotArea: number
  /** Problems that stop the study, in plain words. */
  problem: string | null
  /** Where to fix it: the outline in step 1, or the roads, use and zone in step 2. */
  fix: 'plot' | 'site' | null
  classes: ClassResult[]
  best: ClassResult | null
}

export type DesignShape = 'tower' | 'slab' | 'stepped'
export interface Floor { bottom: number; top: number; shape: Shape; area: number; use: 'lobby' | 'parking' | 'main' }
/** A finished building. Everything the checker needs is in here as plain shapes. */
export interface Design {
  shape: DesignShape
  cls: ClassId
  floors: Floor[]
  floorArea: number
  /** Floor area of the homes, offices or hotel floors, without parking and lobby. */
  mainArea: number
  /** Ground to roof deck. */
  height: number
  footprint: Shape
  footprintArea: number
  openArea: number
  roofRoom: { ring: Ring; bottom: number; top: number } | null
  /** Clear 10 x 10 m on the roof. */
  roofSquare: Ring | null
  fireRoad: Shape
  /** With more than one block: 6 m roads that join their fire roads together. Also part of `fireRoad`. */
  links: Ring[]
  /** Way in from the road, straight to the building. */
  drive: Ring | null
  planting: Shape
  parking: { needed: number; provided: number }
  /** Homes or hotel rooms. 0 for offices. */
  homes: number
  /** Floor area as a share of the most the rules allow in this class. */
  share: number
}

/** One line of the pass or fail list. */
export interface Check { id: string; title: string; pass: boolean; have: string; need: string; note?: string }
