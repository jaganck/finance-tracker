import Icon from './Icon'
import { shiftMonth } from '../lib/format'

const label = (month, current) => {
  const [y, m] = month.split('-').map(Number)
  const sameYear = month.slice(0, 4) === current.slice(0, 4)
  return new Date(y, m - 1, 1).toLocaleDateString('en-AU', sameYear ? { month: 'long' } : { month: 'short', year: 'numeric' })
}

// Month pill in the header: ‹ December › (FT-16, FT-37).
export default function MonthSwitcher({ month, onChange, current }) {
  return (
    <div className="monthpill" role="group" aria-label="Month">
      <button aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}><Icon name="left" size={18} /></button>
      <span aria-live="polite">{label(month, current)}</span>
      {month === current
        ? <button aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}><Icon name="right" size={18} /></button>
        : <button className="now" onClick={() => onChange(current)}>Now</button>}
    </div>
  )
}
