import { fmtCents } from '../lib/format'

export default function Warnings({ list }) {
  if (!list.length) return null
  return (
    <div className="warnings" role="status">
      {list.map((w) => (
        <p key={w.name} className={w.level}>
          <b>{w.name}</b>{' '}
          {w.level === 'over'
            ? `is over budget by ${fmtCents(w.spent - w.budget)}`
            : w.level === 'full'
              ? 'has used all of its budget'
              : `is at ${Math.floor(w.pct)}% (${fmtCents(w.budget - w.spent)} left)`}
        </p>
      ))}
    </div>
  )
}
