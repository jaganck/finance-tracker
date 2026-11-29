import { fmtCents } from '../lib/format'

export default function Summary({ income, spent, left }) {
  return (
    <div className="summary">
      <div><span>Income</span><b>{fmtCents(income)}</b></div>
      <div><span>Spent</span><b>{fmtCents(spent)}</b></div>
      <div className={left < 0 ? 'bad' : ''}><span>Left</span><b>{fmtCents(left)}</b></div>
    </div>
  )
}
