import { fmtCents } from '../lib/format'
import { Empty } from './States'

const short = (m) => {
  const [y, mo] = m.split('-').map(Number)
  return new Date(y, mo - 1, 1).toLocaleDateString('en-AU', { month: 'short' })
}

// Income vs spending for each month, and how much was saved (FT-23).
export default function MonthlyChart({ months, selected }) {
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.spent]))
  const any = months.some((m) => m.income || m.spent)
  if (!any) return <Empty icon="chart" title="Nothing to compare yet" text="Once a month has income or spending, it shows up here." />

  return (
    <div>
      <div className="key2"><span><i className="k-in" />Income</span><span><i className="k-out" />Spent</span></div>
      <div className="mchart" role="img" aria-label="Income and spending by month">
        {months.map((m) => (
          <div key={m.month} className={'mcol' + (m.month === selected ? ' sel' : '')}>
            <div className="mbars">
              <b className="b-in" style={{ height: (m.income / max) * 100 + '%' }} title={`Income ${fmtCents(m.income)}`} />
              <b className="b-out" style={{ height: (m.spent / max) * 100 + '%' }} title={`Spent ${fmtCents(m.spent)}`} />
            </div>
            <span className="mlabel">{short(m.month)}</span>
          </div>
        ))}
      </div>
      <table className="mtable">
        <thead><tr><th>Month</th><th>Income</th><th>Spent</th><th>Saved</th></tr></thead>
        <tbody>
          {[...months].reverse().map((m) => (
            <tr key={m.month} className={m.month === selected ? 'sel' : ''}>
              <td>{short(m.month)}</td>
              <td>{fmtCents(m.income)}</td>
              <td>{fmtCents(m.spent)}</td>
              <td className={m.saved < 0 ? 'neg' : 'pos'}>{m.saved < 0 ? '−' : ''}{fmtCents(Math.abs(m.saved))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
