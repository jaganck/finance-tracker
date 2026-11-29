import { dayLabel, fmtCents } from '../lib/format'

// Groups transactions by day, newest first. Tap a row to edit (FT-15).
export default function TransactionList({ items, onEdit, emptyText }) {
  if (!items.length) return <p className="empty">{emptyText}</p>

  const days = []
  for (const t of items) {
    const last = days[days.length - 1]
    if (last && last.date === t.date) last.items.push(t)
    else days.push({ date: t.date, items: [t] })
  }

  return (
    <div className="txlist">
      {days.map((d) => {
        const net = d.items.reduce((s, t) => s + (t.type === 'in' ? t.amountCents : -t.amountCents), 0)
        const sign = (t) => (t.type === 'in' ? '+' : t.type === 'save' ? '→ ' : '−')
        return (
          <section key={d.date}>
            <h3><span>{dayLabel(d.date)}</span><span className="muted">{net < 0 ? '−' : '+'}{fmtCents(Math.abs(net))}</span></h3>
            <ul>
              {d.items.map((t) => (
                <li key={t.id}>
                  <button className="row" onClick={() => onEdit(t)}>
                    <span className="main">
                      <span className="note">{t.note || t.category}</span>
                      <span className="chip">{t.type === 'save' ? 'Savings goal' : t.category}{t.billId ? ' · bill' : ''}</span>
                    </span>
                    <span className={'amt' + (t.type === 'in' ? ' in' : t.type === 'save' ? ' save' : '')}>
                      {sign(t)}{fmtCents(t.amountCents)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
