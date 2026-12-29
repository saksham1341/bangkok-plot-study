import { useStore } from './store'

const DAYS = [{ day: 80, name: 'March' }, { day: 172, name: 'June' }, { day: 266, name: 'September' }, { day: 355, name: 'December' }]
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export const SunPanel = ({ altitude }: { altitude: number }) => {
  const { day, hour, set } = useStore()
  return (
    <details className="sun">
      <summary>Sun and shadows</summary>
      <label>Time <input type="range" min={6} max={18.5} step={0.25} value={hour} aria-label="Time of day" onChange={(e) => set({ hour: e.target.valueAsNumber })} /></label>
      <output>{clock(hour)}{altitude <= 0 ? ', sun is down' : ''}</output>
      <select value={day} aria-label="Time of year" onChange={(e) => set({ day: Number(e.target.value) })}>{DAYS.map((d) => <option key={d.day} value={d.day}>21 {d.name}</option>)}</select>
    </details>
  )
}
