import Icon, { hasIcon } from './Icon'
import { dayLabel, fmtCents } from '../lib/format'

export function TxRow({ t, onEdit }) {
  const kind = t.type === 'save' ? 'save' : t.type === 'in' ? 'in' : ''
  const icon = t.type === 'save' ? 'save' : hasIcon(t.category) ? t.category : t.type === 'in' ? 'Income' : 'Other'
  const sub = t.type === 'save' ? 'Savings goal' : `${t.category}${t.billId ? ' · bill' : ''}`
  return (
    <button className="row" onClick={() => onEdit(t)}>
      <span className={'ico ' + kind}><Icon name={icon} size={19} /></span>
      <span className="rmain">
        <span className="rt">{t.note || t.category}</span>
        <span className="rs">{sub}</span>
      </span>
      <span className={'amt ' + kind}>{t.type === 'in' ? '+' : t.type === 'save' ? '→ ' : '−'}{fmtCents(t.amountCents)}</span>
    </button>
  )
}

// Grouped by day, newest first. Tap a row to edit (FT-14, FT-15).
export default function TransactionList({ items, onEdit, grouped = true }) {
  if (!grouped) {
    return <ul className="rows">{items.map((t) => <li key={t.id}><TxRow t={t} onEdit={onEdit} /></li>)}</ul>
  }
  const days = []
  for (const t of items) {
    const last = days[days.length - 1]
    if (last && last.date === t.date) last.items.push(t)
    else days.push({ date: t.date, items: [t] })
  }
  return (
    <div>
      {days.map((d) => {
        const net = d.items.reduce((s, t) => s + (t.type === 'save' ? 0 : t.type === 'in' ? t.amountCents : -t.amountCents), 0)
        return (
          <section key={d.date}>
            <h3 className="day"><span>{dayLabel(d.date)}</span>{d.items.some((t) => t.type !== 'save') && <span className="num">{net < 0 ? '−' : '+'}{fmtCents(Math.abs(net))}</span>}</h3>
            <div className="card tight"><ul className="rows">{d.items.map((t) => <li key={t.id}><TxRow t={t} onEdit={onEdit} /></li>)}</ul></div>
          </section>
        )
      })}
    </div>
  )
}
