import { fmtCents } from '../lib/format'
import { Empty } from './States'

// Split bar and the top categories (FT-22, FT-37).
export default function WhereItWent({ data, onPick, onInsights, limit = 4 }) {
  const { rows, total } = data
  return (
    <div className="card">
      <div className="card-h"><h2>Where it went</h2><button className="link" onClick={onInsights}>Insights</button></div>
      {!rows.length ? <Empty icon="chart" title="No spending yet" text="Once you spend this month, you'll see where it went here." /> : (
        <>
          <div className="split" role="img" aria-label={`Spending split: ${rows.slice(0, 4).map((r) => `${r.name} ${Math.round(r.pct)}%`).join(', ')}`}>
            {rows.map((r) => <span key={r.name} style={{ flex: r.cents, background: r.colour }} />)}
          </div>
          <ul className="legend">
            {rows.slice(0, limit).map((r) => (
              <li key={r.name}>
                <button onClick={() => onPick(r.name)}>
                  <i style={{ background: r.colour }} />
                  <span className="lname">{r.name}</span>
                  <span className="lamt num">{fmtCents(r.cents)}</span>
                  <span className="lpct">{Math.round(r.pct)}%</span>
                </button>
              </li>
            ))}
          </ul>
          {rows.length > limit && <p className="small" style={{ marginTop: 6 }}>+ {rows.length - limit} more · {fmtCents(total)} in total</p>}
        </>
      )}
    </div>
  )
}
