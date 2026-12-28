/** Where the sun stands over Bangkok. Standard almanac formula, good to a fraction of a degree. */
export const sunAt = (dayOfYear: number, hour: number, lat = 13.73, lon = 100.54): { azimuth: number; altitude: number } => {
  const r = Math.PI / 180, g = (2 * Math.PI * (dayOfYear - 1 + (hour - 12) / 24)) / 365
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  // Thai clocks run on 105 degrees east.
  const ha = ((hour * 60 + eq + 4 * (lon - 105)) / 4 - 180) * r
  const up = Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(ha))
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * r) - Math.sin(lat * r) * Math.cos(ha))
  return { azimuth: (az / r + 360) % 360, altitude: up / r }
}
