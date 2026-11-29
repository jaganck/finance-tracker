import { dayLabel, fmtCents } from '../lib/format'

// Bills still due this month (FT-25).
export default function UpcomingBills({ upcoming, onManage }) {
  const { list, total } = upcoming
  return (
    <div className="card">
      <div className="card-head">
        <h2>Upcoming bills</h2>
        <button className="link" onClick={onManage}>Manage</button>
      </div>
      {list.length === 0
        ? <p className="empty">No more bills due this month.</p>
        : (
          <>
            <ul className="simple">
              {list.map((b) => (
                <li key={b.id + b.due}>
                  <span><b>{b.name}</b> <span className="muted small-inline">{dayLabel(b.due)}</span></span>
                  <span className="amt">{fmtCents(b.amountCents)}</span>
                </li>
              ))}
            </ul>
            <div className="total"><span>Still to pay this month</span><b>{fmtCents(total)}</b></div>
          </>
        )}
    </div>
  )
}
