import useWidth from './useWidth'
import { fmtCents } from '../lib/format'

const fmt0 = (c) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(Math.round(c / 100))
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p }

// Running spending total this month vs last month (FT-24).
export default function PaceChart({ thisMonth, lastMonth, upto }) {
  const [ref, W] = useWidth()
  const H = 220
  const days = Math.max(thisMonth.length, lastMonth.length) - 1
  const now = thisMonth[upto] || 0
  const lastAtSameDay = lastMonth[Math.min(upto, lastMonth.length - 1)] || 0
  const diff = now - lastAtSameDay
  const max = Math.max(10000, ...thisMonth.slice(0, upto + 1), ...lastMonth) * 1.1 // at least $100 so the axis reads well

  const narrow = W < 480
  const L = narrow ? 44 : 56, R = 12, T = 12, B = 24
  const x = (d) => L + ((W - L - R) * d) / days
  const y = (v) => T + (H - T - B) * (1 - v / max)
  const line = (arr, n) => arr.slice(0, n + 1).map((v, d) => `${d ? 'L' : 'M'}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const step = nice(max / 4)
  const ticks = []
  for (let v = 0; v <= max; v += step) ticks.push(v)

  return (
    <div>
      <p className="small" style={{ marginTop: 6 }}>
        {upto === 0 ? 'Nothing to compare yet.' : diff === 0
          ? `Same as last month by day ${upto}.`
          : <>By day {upto} you've spent <b className={diff > 0 ? 'neg' : 'pos'}>{fmtCents(Math.abs(diff))} {diff > 0 ? 'more' : 'less'}</b> than last month at the same point.</>}
      </p>
      <div className="key2"><span><i className="k-out" />This month</span><span><i className="k-last" />Last month</span></div>
      <div ref={ref} className="pace">
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label="Running spending total, this month against last month">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--line)' }} />
                <text x={L - 6} y={y(v) + 4} textAnchor="end" className="axis">{fmt0(v)}</text>
              </g>
            ))}
            {(narrow ? [1, days] : [1, 8, 15, 22, days]).map((d) => (
              <text key={d} x={x(d)} y={H - 6} textAnchor="middle" className="axis">{d}</text>
            ))}
            <path d={line(lastMonth, lastMonth.length - 1)} fill="none" style={{ stroke: 'var(--muted)' }} strokeWidth="2" strokeDasharray="5 4" />
            <path d={line(thisMonth, upto)} fill="none" style={{ stroke: 'var(--c1)' }} strokeWidth="3" strokeLinejoin="round" />
            {upto > 0 && <circle cx={x(upto)} cy={y(now)} r="5" style={{ fill: 'var(--c1)' }} />}
          </svg>
        )}
      </div>
    </div>
  )
}
