import { fmtCents } from '../lib/format'

export default function BudgetBars({ rows, onSetBudgets }) {
  if (!rows.length) {
    return (
      <p className="empty">
        No budgets yet. <button className="link" onClick={onSetBudgets}>Set your budgets</button>
      </p>
    )
  }
  return (
    <div className="bars">
      {rows.map((r) => (
        <div key={r.name} className={'barrow' + (r.over ? ' over' : r.pct >= 80 ? ' near' : '')}>
          <div className="bl">
            <span>{r.name}</span>
            <span className="num">{fmtCents(r.spent)} <i>of {fmtCents(r.budget)}</i></span>
          </div>
          <div className="track"><b style={{ width: Math.min(100, r.pct).toFixed(1) + '%' }} /></div>
          <div className="bs">
            {r.budget === 0 ? 'No budget set' : r.over ? `Over by ${fmtCents(r.spent - r.budget)}` : `${fmtCents(r.budget - r.spent)} left`}
          </div>
        </div>
      ))}
    </div>
  )
}
