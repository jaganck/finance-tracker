import { fmtCents } from '../lib/format'

export default function SafeToSpend({ safe, isCurrent }) {
  const { amount, planned, gap } = safe
  return (
    <div className={'safe' + (amount < 0 ? ' bad' : '')}>
      <span>{isCurrent ? 'Safe to spend' : 'Left over'}</span>
      <b>{fmtCents(amount)}</b>
      <small>
        {planned != null
          ? <>Planned from your lowest pay ({fmtCents(planned)} a month). {gap >= 0 ? `${fmtCents(gap)} more than planned has come in.` : `${fmtCents(-gap)} still to come in to reach the plan.`}</>
          : 'Income received this month minus what you have spent.'}
      </small>
    </div>
  )
}
