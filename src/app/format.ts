export const int = (n: number) => Math.round(n).toLocaleString('en-US')
export const m2 = (n: number) => `${int(n)} m²`
export const m1 = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('en-US')} m`
/** Thai land units: 1 rai = 4 ngan = 400 square wah = 1,600 m². */
export const rai = (n: number) => {
  let w = Math.round(n / 4)
  const r = Math.floor(w / 400); w -= r * 400
  const g = Math.floor(w / 100); w -= g * 100
  return `${r} rai ${g} ngan ${w} sq wah`
}
