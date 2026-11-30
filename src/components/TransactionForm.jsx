import { useEffect, useRef, useState } from 'react'
import Sheet from './Sheet'
import { INCOME_CATEGORIES, INCOME_CATEGORY, PAID_BACK, guessCategory } from '../lib/categories'
import { dayLabel, fmtCents, parseAmount, todayIso } from '../lib/format'

// Add or edit a transaction (FT-13, FT-15) in a draggable sheet (FT-37).
export default function TransactionForm({ initial, categories, defaultDate, onSave, onDelete, onClose }) {
  const editing = Boolean(initial)
  const [type, setType] = useState(initial?.type || 'out')
  const [amount, setAmount] = useState(initial ? (initial.amountCents / 100).toFixed(2) : '')
  const [note, setNote] = useState(initial?.note || '')
  const [category, setCategory] = useState(initial?.category && initial.type === 'out' ? initial.category : categories[0])
  const [incomeCat, setIncomeCat] = useState(initial?.type === 'in' && INCOME_CATEGORIES.includes(initial.category) ? initial.category : INCOME_CATEGORY)
  const [date, setDate] = useState(initial?.date || defaultDate || todayIso())
  const [picked, setPicked] = useState(editing) // stop guessing once you pick a category yourself
  const [guessed, setGuessed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const amountRef = useRef(null)

  // Focus the amount once the sheet has arrived, so the keyboard doesn't fight the animation.
  useEffect(() => {
    const t = setTimeout(() => amountRef.current?.focus(), 250)
    return () => clearTimeout(t)
  }, [])

  // Validate as you type, not on submit.
  const cents = parseAmount(amount)
  const amountHint = amount.trim() && !(cents > 0) ? 'Use numbers only, e.g. 12.50' : ''

  function changeNote(v) {
    setNote(v)
    if (!picked && type === 'out') {
      const g = guessCategory(v, categories)
      if (g) { setCategory(g); setGuessed(true) } else setGuessed(false)
    }
  }

  async function submit(e) {
    e.preventDefault()
    if (!(cents > 0)) { setError('Enter an amount above $0, e.g. 12.50'); amountRef.current?.focus(); return }
    if (!date) return setError('Pick a date')
    setError('')
    setSaving(true)
    try {
      await onSave({ type, amountCents: cents, category: type === 'in' ? incomeCat : category, note: note.trim(), date })
    } catch {
      setError('Could not save. Try again.')
      setSaving(false)
    }
  }

  if (initial?.type === 'save') {
    return (
      <Sheet label="Goal saving" onClose={onClose}>
        {({ startDrag }) => (
          <>
            <div className="sheet-head" onPointerDown={startDrag}>
              <h2>Saved to {initial.category}</h2>
              <button type="button" className="icon dark" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}>×</button>
            </div>
            <p className="big-line"><b>{fmtCents(initial.amountCents)}</b> on {dayLabel(initial.date)}</p>
            <p className="muted small">Deleting this takes the money back out of the goal.</p>
            <button type="button" className="danger" onClick={onDelete}>Delete</button>
          </>
        )}
      </Sheet>
    )
  }

  return (
    <Sheet as="form" label={editing ? 'Edit transaction' : 'Add transaction'} onClose={onClose} onSubmit={submit}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}>
            <h2>{editing ? 'Edit transaction' : 'Add transaction'}</h2>
            <button type="button" className="icon dark" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}>×</button>
          </div>

          <div className="seg" role="radiogroup" aria-label="Type">
            <button type="button" role="radio" aria-checked={type === 'out'} className={type === 'out' ? 'on' : ''} onClick={() => setType('out')}>Spent</button>
            <button type="button" role="radio" aria-checked={type === 'in'} className={type === 'in' ? 'on' : ''} onClick={() => setType('in')}>Earned</button>
          </div>

          <label>Amount
            <div className={'amount-input' + (amountHint ? ' invalid' : '')}>
              <span>$</span>
              <input ref={amountRef} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={Boolean(amountHint)} />
            </div>
            {amountHint && <span className="hint-bad">{amountHint}</span>}
          </label>

          <label>{type === 'in' ? 'From' : 'What for'}
            <input placeholder={type === 'in' ? 'e.g. Weekly pay' : 'e.g. Aldi'} value={note} onChange={(e) => changeNote(e.target.value)} maxLength={80} />
          </label>

          <div className="two">
            {type === 'out' ? (
              <label>Category{guessed && !picked && <span className="hint-ok"> · guessed</span>}
                <select value={category} onChange={(e) => { setCategory(e.target.value); setPicked(true) }}>
                  {(categories.includes(category) ? categories : [...categories, category]).map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
            ) : (
              <label>Category
                <select value={incomeCat} onChange={(e) => setIncomeCat(e.target.value)}>
                  {INCOME_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
            )}
            <label>Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
          </div>

          {type === 'in' && incomeCat === PAID_BACK && <p className="muted small">Paid back money comes off your total spent instead of counting as income.</p>}
          {error && <p className="error">{error}</p>}

          <button className="primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add'}</button>
          {editing && <button type="button" className="danger" onClick={onDelete}>Delete</button>}
        </>
      )}
    </Sheet>
  )
}
