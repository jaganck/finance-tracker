import { fmtCents } from '../lib/format'

const whole = (c) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(Math.round(c / 100))
const weekday = (iso) => new Date(iso + 'T00:00').toLocaleDateString('en-AU', { weekday: 'short' })

// Safe to spend + Bills due side by side, then In / Out / Saved (FT-20, FT-25, FT-37).
export default function HomeTiles({ safe, upcoming, sums, isCurrent, daysLeft, onBills }) {
  const perDay = daysLeft > 0 && safe.amount > 0 ? Math.floor(safe.amount / daysLeft) : 0
  const names = [...new Map(upcoming.list.map((b) => [b.name, b])).values()].slice(0, 2)
  const savedPct = sums.income > 0 ? Math.round((sums.left / sums.income) * 100) : null
  return (
    <>
      <div className="tiles">
        <div className={'tile hero' + (safe.amount < 0 ? ' bad' : '')} data-testid="safe">
          <span className="lbl">{isCurrent ? 'Safe to spend' : 'Left over'}</span>
          <span className="val num">{whole(safe.amount)}</span>
          <span className="foot">
            {safe.planned != null ? `Planned from your lowest pay` : isCurrent && perDay > 0 ? `≈ ${whole(perDay)} a day for ${daysLeft} day${daysLeft === 1 ? '' : 's'}` : isCurrent ? 'Income minus spending this month' : 'Income minus spending'}
          </span>
        </div>
        <button className="tile" onClick={onBills} aria-label={`Bills due ${fmtCents(upcoming.total)}. Manage bills`}>
          <span className="lbl">Bills due</span>
          <span className="val num">{whole(upcoming.total)}</span>
          <span className="foot">{isCurrent ? (names.length ? names.map((b) => `${b.name} ${weekday(b.due)}`).join(' · ') : 'Nothing else due this month') : 'For this month'}</span>
        </button>
      </div>
      <div className="stats">
        <div className="stat"><div className="lbl">In</div><div className="val num pos">+{whole(sums.income)}</div></div>
        <div className="stat"><div className="lbl">Out</div><div className="val num">−{whole(Math.max(0, sums.spent))}</div></div>
        <div className="stat"><div className="lbl">Saved</div><div className={'val num' + (savedPct != null && savedPct < 0 ? ' neg' : '')}>{savedPct == null ? '–' : `${savedPct}%`}</div></div>
      </div>
    </>
  )
}
