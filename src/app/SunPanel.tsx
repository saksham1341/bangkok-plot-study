import { Icon } from './Icon'
import { useStore } from './store'
import { Pop } from './Trays'

const DAYS = [{ day: 80, name: 'March' }, { day: 172, name: 'June' }, { day: 266, name: 'September' }, { day: 355, name: 'December' }]
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export const SunPanel = ({ altitude }: { altitude: number }) => {
  const { day, hour, set } = useStore()
  return (
    <Pop name="tool" title="Sun and shadows" label={<><Icon name="sun" /><span className="word">{clock(hour)}</span></>}>
      <h3>Sun and shadows</h3>
      <label className="slider">Time of day <output>{clock(hour)}{altitude <= 0 ? ', sun is down' : ''}</output><input type="range" min={6} max={18.5} step={0.25} value={hour} onChange={(e) => set({ hour: e.target.valueAsNumber })} /></label>
      <label className="check">Time of year <select value={day} onChange={(e) => set({ day: Number(e.target.value) })}>{DAYS.map((d) => <option key={d.day} value={d.day}>21 {d.name}</option>)}</select></label>
    </Pop>
  )
}
