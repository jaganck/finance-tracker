import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import Sheet from './Sheet'
import Icon from './Icon'
import { CloseBtn } from './GoalsCard'
import { Empty } from './States'
import { dayLabel, fmtCents, parseAmount, todayIso } from '../lib/format'
import { addBill, deleteBill, updateBill } from '../lib/bills'
import { quick } from '../lib/transactions'

const FREQ = { weekly: 'Weekly', fortnightly: 'Fortnightly', monthly: 'Monthly' }
const short = (iso) => new Date(iso + 'T00:00').toLocaleDateString('en-AU', { month: 'short' }).toUpperCase()

// Recurring bills in Settings (FT-25), edited in a sheet (FT-37).
export default function BillsSection({ uid, bills, categories, notify }) {
  const [editing, setEditing] = useState(null) // null | 'new' | bill
  return (
    <>
      <div className="group-title" id="bills">Recurring bills</div>
      <div className="group">
        {!bills.length && <Empty icon="calendar" title="No bills yet" text="Add rent, phone and subscriptions. They're added for you when due." />}
        {bills.map((b) => (
          <button key={b.id} className="srow" onClick={() => setEditing(b)} style={b.paused ? { opacity: 0.55 } : undefined}>
            <span className="ico date"><small>{short(b.nextDue)}</small><b>{+b.nextDue.slice(8)}</b></span>
            <span className="rmain"><span className="rt">{b.name}{b.paused && ' (paused)'}</span><span className="rs">{FREQ[b.frequency]} · {b.category} · next {dayLabel(b.nextDue)}</span></span>
            <span className="amt num">{fmtCents(b.amountCents)}</span>
          </button>
        ))}
        <button className="srow" onClick={() => setEditing('new')}><span className="ico"><Icon name="plus" /></span><span className="rmain rt" style={{ color: 'var(--green)' }}>Add a bill</span></button>
      </div>
      <AnimatePresence>
        {editing && <BillSheet key="bill" uid={uid} bill={editing === 'new' ? null : editing} categories={categories} onClose={() => setEditing(null)} notify={notify} />}
      </AnimatePresence>
    </>
  )
}

function BillSheet({ uid, bill, categories, onClose, notify }) {
  const [name, setName] = useState(bill?.name || '')
  const [amount, setAmount] = useState(bill ? (bill.amountCents / 100).toFixed(2) : '')
  const [category, setCategory] = useState(bill?.category || (categories.includes('Bills') ? 'Bills' : categories[0]))
  const [frequency, setFrequency] = useState(bill?.frequency || 'monthly')
  const [nextDue, setNextDue] = useState(bill?.nextDue || todayIso())
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')

  async function save(e) {
    e.preventDefault()
    const cents = parseAmount(amount)
    if (!name.trim()) return setErr('Give the bill a name')
    if (!(cents > 0)) return setErr('Enter an amount like 35')
    if (!nextDue) return setErr('Pick the next due date')
    const data = { name: name.trim(), amountCents: cents, category, frequency, nextDue }
    await quick(bill ? updateBill(uid, bill.id, data) : addBill(uid, data), () => notify('Could not save the bill. Try again.'))
    notify(bill ? 'Bill updated' : `Bill added: ${data.name}`)
    onClose()
  }
  async function togglePause() {
    await quick(updateBill(uid, bill.id, { paused: !bill.paused }))
    notify(bill.paused ? `${bill.name} turned back on` : `${bill.name} paused`)
    onClose()
  }
  async function remove() {
    await quick(deleteBill(uid, bill.id))
    notify(`Deleted ${bill.name}. Past payments stay in your transactions.`)
    onClose()
  }

  return (
    <Sheet as="form" label={bill ? 'Edit bill' : 'New bill'} onClose={onClose} onSubmit={save}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}><h2>{bill ? 'Edit bill' : 'New bill'}</h2><CloseBtn onClose={onClose} /></div>
          <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Phone" maxLength={40} autoFocus={!bill} /></label>
          <div className="two">
            <label className="field">Amount<div className="money-in"><span>$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="35.00" /></div></label>
            <label className="field">Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {(categories.includes(category) ? categories : [...categories, category]).map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <div className="two">
            <label className="field">How often
              <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                {Object.entries(FREQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="field">Next due<input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} /></label>
          </div>
          {nextDue < todayIso() && <p className="small">That date has passed, so it's added as soon as you save. To avoid doubling up with an import, pick the next upcoming date.</p>}
          {err && <p className="error">{err}</p>}
          <button className="btn full">{bill ? 'Save' : 'Add bill'}</button>
          {bill && <button type="button" className="btn quiet full" onClick={togglePause}>{bill.paused ? 'Turn back on' : 'Pause'}</button>}
          {bill && (confirm
            ? <button type="button" className="btn danger full" onClick={remove}>Yes, delete this bill</button>
            : <button type="button" className="btn danger full" onClick={() => setConfirm(true)}>Delete bill</button>)}
        </>
      )}
    </Sheet>
  )
}
