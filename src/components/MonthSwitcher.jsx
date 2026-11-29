import { monthLabel, shiftMonth } from '../lib/format'

export default function MonthSwitcher({ month, onChange, current }) {
  return (
    <div className="month">
      <button className="icon" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>‹</button>
      <span>{monthLabel(month)}</span>
      <button className="icon" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}>›</button>
      {month !== current && <button className="link light" onClick={() => onChange(current)}>This month</button>}
    </div>
  )
}
