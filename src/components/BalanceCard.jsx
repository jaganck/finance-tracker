import useWidth from './useWidth'
import { dayLabel, fmtCents } from '../lib/format'

// Bank balance with its trend through the month (FT-36, FT-37).
export default function BalanceCard({ balance, after, series, onUpdate }) {
  const [ref, W] = useWidth()
  if (!balance) {
    return (
      <div className="card">
        <div className="card-h"><span className="small">Bank balance</span><button className="link" onClick={onUpdate}>Set up</button></div>
        <p className="small" style={{ marginTop: 4 }}>Import a bank file or set your balance in Settings to see it here.</p>
      </div>
    )
  }
  const since = after.filter((t) => t.type !== 'save')
  const moved = since.reduce((s, t) => s + (t.type === 'in' ? t.amountCents : -t.amountCents), 0)
  const H = 56
  let path = '', area = ''
  if (W && series.length > 1) {
    const min = Math.min(...series), max = Math.max(...series), span = max - min
    // A flat month draws a level line through the middle rather than along the bottom edge.
    const pts = series.map((v, i) => [(i / (series.length - 1)) * W, span ? 8 + (H - 16) * (1 - (v - min) / span) : H / 2])
    path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')
    area = `${path}L${W},${H}L0,${H}Z`
  }
  return (
    <div className="card balance">
      <div className="card-h">
        <span className="small">Bank balance</span>
        <button className="link" onClick={onUpdate} style={{ fontWeight: 500, color: 'var(--muted)' }}>as of {dayLabel(balance.date)}</button>
      </div>
      <div className="big num" data-testid="balance">{fmtCents(balance.cents)}</div>
      {since.length > 0 && <p className="small" style={{ marginTop: 6 }}>Estimated now <b style={{ color: 'var(--ink)' }} className="num">{fmtCents(balance.cents + moved)}</b> · {since.length} logged since</p>}
      <div ref={ref}>
        {path
          ? <svg className="spark" width={W + 40} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
              <path d={area} fill="var(--green)" fillOpacity="0.1" />
              <path d={path} fill="none" stroke="var(--green)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
          : <div className="nospark" />}
      </div>
    </div>
  )
}
