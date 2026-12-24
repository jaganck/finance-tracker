import { useState } from 'react'
import { fmtCents } from '../lib/format'
import { Empty } from './States'

const fmt0 = (c) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(Math.round(c / 100))

// Spending per category with a donut / bars toggle (FT-22). Tap a category to see its transactions.
export default function CategoryChart({ data, onPick, limit, defaultMode = 'donut' }) {
  const [mode, setMode] = useState(() => {
    try { return localStorage.getItem('ft-chart-mode') || defaultMode } catch { return defaultMode }
  })
  const pick = (m) => { setMode(m); try { localStorage.setItem('ft-chart-mode', m) } catch { /* ignore */ } }

  const { rows, total } = data
  if (!rows.length) return <Empty icon="chart" title="No spending yet" text="Charts fill in as you log or import spending." />
  const list = limit ? rows.slice(0, limit) : rows

  return (
    <div>
      <div className="seg" role="radiogroup" aria-label="Chart type" style={{ width: 170, marginTop: 12 }}>
        <button role="radio" aria-checked={mode === 'donut'} onClick={() => pick('donut')}>Donut</button>
        <button role="radio" aria-checked={mode === 'bars'} onClick={() => pick('bars')}>Bars</button>
      </div>

      {mode === 'donut' ? (
        <div className="donut-wrap">
          <Donut rows={rows} total={total} onPick={onPick} />
          <ul className="legend">
            {list.map((r) => (
              <li key={r.name}>
                <button onClick={() => onPick?.(r.name)}>
                  <i style={{ background: r.colour }} />
                  <span className="lname">{r.name}</span>
                  <span className="lamt num">{fmtCents(r.cents)}</span>
                  <span className="lpct">{Math.round(r.pct)}%</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="hbars">
          {list.map((r) => (
            <li key={r.name}>
              <button onClick={() => onPick?.(r.name)}>
                <span className="hb-top"><span>{r.name}</span><span className="num">{fmtCents(r.cents)} <em>{Math.round(r.pct)}%</em></span></span>
                <span className="track"><b style={{ width: ((r.cents / rows[0].cents) * 100).toFixed(1) + '%', background: r.colour }} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {limit && rows.length > limit && <p className="small">+ {rows.length - limit} more in Insights</p>}
    </div>
  )
}

function Donut({ rows, total, onPick }) {
  const size = 180, stroke = 30, r = (size - stroke) / 2, c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg className="donut" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Spending by category, total ${fmtCents(total)}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      {rows.map((row) => {
        const len = (row.cents / total) * c
        const gap = rows.length > 1 ? Math.min(2, len / 3) : 0
        const el = (
          <circle
            key={row.name} cx={size / 2} cy={size / 2} r={r} fill="none"
            style={{ stroke: row.colour, cursor: onPick ? 'pointer' : 'default' }} strokeWidth={stroke}
            strokeDasharray={`${Math.max(len - gap, 0)} ${c}`} strokeDashoffset={-offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            onClick={() => onPick?.(row.name)}
          ><title>{`${row.name}: ${fmtCents(row.cents)}`}</title></circle>
        )
        offset += len
        return el
      })}
      <text x="50%" y="46%" textAnchor="middle" className="d-label">Spent</text>
      <text x="50%" y="60%" textAnchor="middle" className="d-total">{fmt0(total)}</text>
    </svg>
  )
}
