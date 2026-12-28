/** Longitude/latitude to flat local metres (x east, y north) around an anchor point. Exact to a few cm at plot scale. */
import type { Pt } from '../rules/geom'

export interface LonLat { lon: number; lat: number }

const rad = Math.PI / 180
/** Metres per degree on the WGS84 globe. */
export const perDegree = (lat: number): Pt => [
  111412.84 * Math.cos(lat * rad) - 93.5 * Math.cos(3 * lat * rad) + 0.118 * Math.cos(5 * lat * rad),
  111132.92 - 559.82 * Math.cos(2 * lat * rad) + 1.175 * Math.cos(4 * lat * rad),
]
export const toLocal = (o: LonLat, lon: number, lat: number): Pt => {
  const [kx, ky] = perDegree(o.lat)
  return [(lon - o.lon) * kx, (lat - o.lat) * ky]
}
export const toLonLat = (o: LonLat, [x, y]: Pt): [number, number] => {
  const [kx, ky] = perDegree(o.lat)
  return [o.lon + x / kx, o.lat + y / ky]
}
