import { useState } from 'react'
import { dayLabel, fmtCents, parseAmount, todayIso } from '../lib/format'
import { addBill, deleteBill, updateBill } from '../lib/bills'
import { quick } from '../lib/transactions'

const FREQ = { weekly: 'Weekly', fortnightly: 'Fortnightly', monthly: 'Monthly' }

// Recurring bills in Settings (FT-25).
export default function BillsSection({ uid, bills, categories, notify }) {
  const [editing, setEditing] = useState(null) // null | 'new' | bill

  return (
    <div className="card" id="bills">
      <div className="card-head">
        <h2>Recurring bills</h2>
        <button className="link" onClick={() => setEditing('new')}>+ Add bill</button>
      </div>
      <p className="muted small">Bills are added to your transactions automatically when they come due.</p>
      {editing && <BillForm uid={uid} bill={editing === 'new' ? null : editing} categories={categories} onDone={() => setEditing(null)} notify={notify} />}
      {!bills.length && !editing && <p className="empty">No bills yet. Add things like rent, phone and subscriptions.</p>}
      <ul className="simple">
        {bills.map((b) => (
          <li key={b.id} className={b.paused ? 'paused' : ''}>
            <button className="row" onClick={() => setEditing(b)}>
              <span className="main">
                <span className="note">{b.name}{b.paused && ' (paused)'}</span>
                <span className="chip">{FREQ[b.frequency]} · {b.category} · next {dayLabel(b.nextDue)}</span>
              </span>
              <span className="amt">{fmtCents(b.amountCents)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BillForm({ uid, bill, categories, onDone, notify }) {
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
    try {
      await quick(bill ? updateBill(uid, bill.id, data) : addBill(uid, data), () => notify('Could not save the bill. Try again.'))
      notify(bill ? 'Bill updated' : `Bill added: ${data.name}`)
      onDone()
    } catch { setErr('Could not save. Try again.') }
  }

  async function togglePause() {
    await quick(updateBill(uid, bill.id, { paused: !bill.paused }))
    notify(bill.paused ? `${bill.name} turned back on` : `${bill.name} paused`)
    onDone()
  }

  async function remove() {
    await quick(deleteBill(uid, bill.id))
    notify(`Deleted ${bill.name}. Past payments stay in your transactions.`)
    onDone()
  }

  return (
    <form className="subform" onSubmit={save}>
      <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Phone" maxLength={40} /></label>
      <div className="two">
        <label className="field">Amount<div className="money"><span>$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="35.00" /></div></label>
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
      {nextDue < todayIso() && <p className="muted small">That date has passed, so it will be added as soon as you save.</p>}
      {err && <p className="error">{err}</p>}
      <div className="row-btns">
        <button className="primary inline">{bill ? 'Save' : 'Add bill'}</button>
        <button type="button" className="link" onClick={onDone}>Cancel</button>
        {bill && <button type="button" className="link" onClick={togglePause}>{bill.paused ? 'Turn back on' : 'Pause'}</button>}
        {bill && !confirm && <button type="button" className="link danger-text" onClick={() => setConfirm(true)}>Delete</button>}
        {bill && confirm && <button type="button" className="danger inline" onClick={remove}>Yes, delete</button>}
      </div>
    </form>
  )
}
