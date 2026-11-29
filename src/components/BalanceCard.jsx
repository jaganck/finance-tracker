import { dayLabel, fmtCents } from '../lib/format'

// Real bank balance from the last import, plus anything logged since (FT-36).
export default function BalanceCard({ balance, after, onUpdate }) {
  if (!balance) {
    return (
      <div className="balance empty-bal">
        <span>Bank balance</span>
        <button className="link" onClick={onUpdate}>Set up</button>
      </div>
    )
  }
  const moved = after.filter((t) => t.type !== 'save').reduce((s, t) => s + (t.type === 'in' ? t.amountCents : -t.amountCents), 0)
  const n = after.filter((t) => t.type !== 'save').length
  return (
    <div className="balance">
      <div>
        <span>Bank balance</span>
        <b>{fmtCents(balance.cents)}</b>
        <small>as of {dayLabel(balance.date)}</small>
      </div>
      {n > 0 && (
        <div className="est">
          <span>Estimated now</span>
          <b>{fmtCents(balance.cents + moved)}</b>
          <small>{n} logged since</small>
        </div>
      )}
      <button className="link" onClick={onUpdate}>Update</button>
    </div>
  )
}
