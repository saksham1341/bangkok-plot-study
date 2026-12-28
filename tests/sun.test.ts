import { expect, it } from 'vitest'
import { sunAt } from '../src/scene/sun'
/** Noon height = 90 - latitude +- tilt of the earth. In June the sun over Bangkok stands north of overhead. */
const top = (day: number) => Array.from({ length: 200 }, (_, i) => ({ h: 11 + i / 100, ...sunAt(day, 11 + i / 100) })).reduce((a, b) => (b.altitude > a.altitude ? b : a))
it('sun over Bangkok', () => {
  const dec = top(355), jun = top(172), mar = top(80)
  expect(dec.altitude).toBeCloseTo(90 - 13.73 - 23.44, 0); expect(Math.abs(dec.azimuth - 180)).toBeLessThan(3)
  expect(jun.altitude).toBeCloseTo(90 + 13.73 - 23.44, 0); expect(Math.min(jun.azimuth, 360 - jun.azimuth)).toBeLessThan(6)
  expect(mar.altitude).toBeCloseTo(90 - 13.73, 0)
  // 100.54 E on a clock set for 105 E: the sun is highest about 18 minutes late, shifted by the time of year.
  expect(dec.h).toBeGreaterThan(12.2); expect(dec.h).toBeLessThan(12.35)
  expect(sunAt(355, 9).azimuth).toBeLessThan(180); expect(sunAt(355, 16).azimuth).toBeGreaterThan(180)
  expect(sunAt(355, 6).altitude).toBeLessThan(0); expect(sunAt(172, 6.5).altitude).toBeGreaterThan(0)
})
