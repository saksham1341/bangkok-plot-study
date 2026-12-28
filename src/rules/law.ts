/**
 * The numbers in the law, in one place. Each has the clause it comes from.
 * Plan = 2013 Bangkok city plan. MR55 / MR33 = building regulations no. 55 / 33.
 * BMA44 = Bangkok building ordinance 2001. Sources: research/01, 02 and 04.
 */
import type { ClassId, FloorStack, Reading, Road, StripId, Use } from './types'

export const PLAN = {
  far: 7, //                Plan cl. 20 (1): floor area up to 7x the plot
  openSpaceOfFloorArea: 0.045, // Plan cl. 20 (2)
  plantedShare: 0.5, //     Plan cl. 20 (2)
  stationWithin: 500, //    Plan cl. 20 (8)-(11), measured as in cl. 37
  freeSize: 5000, //        Plan cl. 20 (9), (11): any road
  midSize: 10000, //        Plan cl. 20 (9), (11): needs a 16 m road
  hotelFreeRooms: 80, //    Plan cl. 20 (8)
  greenStrip: 2, //         Plan cl. 40 (1)
}

/** Plan cl. 36: when a road counts as a "16 m" or "30 m" road. */
export const ROAD_TEST = {
  16: { frontage: 16, within: 300 },
  30: { frontage: 30, within: 500 },
} as const

export const TALL = {
  height: 23, //       MR33 cl. 1: 23.00 m exactly is already a high-rise
  floorArea: 10000, // MR33 cl. 1: 10,000 m² exactly is already extra-large
  edge: 6, //          MR33 cl. 4: every side, above and below ground
  fireRoad: 6, //      MR33 cl. 3
  far: 10, //          MR33 cl. 5
  roadWidth: 10, //    MR33 cl. 2, up to 30,000 m²
  bigRoadWidth: 18, // MR33 cl. 2, above 30,000 m²
  bigFloorArea: 30000,
  frontage: 12, //     MR33 cl. 2
  roofSquare: 10, //   MR33 cl. 29: clear 10 x 10 m on the roof (high-rise only)
}

/** Share of the land that must stay open. BMA44 cl. 52 and MR33 cl. 6. */
export const openShare = (use: Use, reading: Reading): number =>
  // A hotel is lodging (30%) but also listed as a public building (10%). Unclear, so it follows the switch.
  use === 'condo' || (use === 'hotel' && reading === 'strict') ? 0.3 : 0.1

/** MR55 cl. 41, BMA44 cl. 50: distance from the road's legal edge. */
export const roadSetback = (width: number): number => (width < 10 ? 6 - width / 2 : width <= 20 ? width / 10 : 2)

/** MR55 cl. 42, Plan cl. 40 (2). */
export const canalSetback = (width: number): number => (width < 10 ? 3 : 6)

/** Chao Phraya ordinance 1999 cl. 4: distance from the bank needed by a part whose top is at height z. */
export const riverSetback = (z: number): number => (z <= 8 ? 6 : z <= 16 ? 15 : 45)

/** Ordinances for the 15 m beside certain roads. What may still stand there, if anything. */
export const STRIPS: Record<StripId, { depth: number; maxTop: number; maxFloorArea: number; uses: Use[] }> = {
  naradhiwas: { depth: 15, maxTop: 12, maxFloorArea: 1000, uses: ['condo'] },
  rama3: { depth: 15, maxTop: 15, maxFloorArea: 2000, uses: ['condo'] },
  // On the list of 37 roads with a strip rule, but we have not read this one. We assume nothing may stand there.
  other: { depth: 15, maxTop: 0, maxFloorArea: 0, uses: [] },
  // Bans "large buildings": over 2,000 m², or 15 m and over 1,000 m².
  ratchada: { depth: 15, maxTop: 14.99, maxFloorArea: 2000, uses: ['condo'] },
}

/** Usual storey heights. Assumptions, not law; legal minimum is 2.6 m (homes, hotel) or 3.0 m (office). */
export const STOREYS: Record<Use, { low: FloorStack; tall: FloorStack; min: number; max: number }> = {
  condo: { low: { ground: 3.2, parking: 2.8, typical: 2.8 }, tall: { ground: 4.5, parking: 3, typical: 3.2 }, min: 2.6, max: 5 },
  office: { low: { ground: 4, parking: 3, typical: 3.75 }, tall: { ground: 5, parking: 3, typical: 4 }, min: 3, max: 6 },
  hotel: { low: { ground: 4.2, parking: 3, typical: 3.1 }, tall: { ground: 5.5, parking: 3, typical: 3.4 }, min: 2.6, max: 5 },
}

export const floorStack = (use: Use, cls: ClassId, storey: number | null): FloorStack => {
  const base = STOREYS[use][cls === 'tall' ? 'tall' : 'low']
  if (storey === null) return base
  return { ground: Math.max(storey, Math.min(base.ground, storey + 1.3)), parking: Math.min(base.parking, storey), typical: storey }
}

/** Parking, BMA44 cl. 84 and MR7: large buildings need 1 space per 120 m² of all floor area, or the sum by use if more. */
export const PARKING = { areaPerSpace: 120, bayWithAisle: 32, officeAreaPerSpace: 60, bigHome: 60 }

/** A 2 m planted strip: the plan's clause points both to a list of 40 roads and to every listed road. */
export const greenStrip = (road: Road, reading: Reading): number =>
  road.greenStrip || (reading === 'strict' && road.listed && road.width >= 10) ? PLAN.greenStrip : 0

/** Design assumptions. These are ours, not the law's. */
export const ASSUME = {
  /** Share of a home floor that is inside the homes; the rest is corridors, lifts and stairs. */
  efficiency: 0.75,
  /** Share of the ground floor used for parking; the rest is the entrance, bins and plant rooms. */
  groundParking: 0.6,
  driveWidth: 6,
  roofRoom: { size: 6, height: 3 },
  /** Tallest a tower or slab may be, as a multiple of its narrow side. */
  slender: 8,
  /** Clear distance between two towers. */
  towerGap: 14,
  /** Deepest floor that still gets daylight, window to window. */
  depth: { condo: 21, hotel: 19, office: 32 } as Record<Use, number>,
  slab: { condo: 18, hotel: 17, office: 24 } as Record<Use, number>,
  tower: { condo: { side: 34, plate: 850 }, hotel: { side: 32, plate: 800 }, office: { side: 42, plate: 1300 } } as Record<Use, { side: number; plate: number }>,
}
