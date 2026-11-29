import { useEffect, useRef, useState } from 'react'
import { INCOME_CATEGORY, guessCategory } from '../lib/categories'
import { parseAmount, todayIso } from '../lib/format'

// Add or edit a transaction (FT-13, FT-15). Slides up from the bottom on phones.
export default function TransactionForm({ initial, categories, defaultDate, onSave, onDelete, onClose }) {
  const editing = Boolean(initial)
  const [type, setType] = useState(initial?.type || 'out')
  const [amount, setAmount] = useState(initial ? (initial.amountCents / 100).toFixed(2) : '')
  const [note, setNote] = useState(initial?.note || '')
  const [category, setCategory] = useState(initial?.category && initial.type === 'out' ? initial.category : categories[0])
  const [date, setDate] = useState(initial?.date || defaultDate || todayIso())
  const [picked, setPicked] = useState(editing) // stop guessing once you pick a category yourself
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const amountRef = useRef(null)

  useEffect(() => {
    amountRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function changeNote(v) {
    setNote(v)
    if (!picked && type === 'out') {
      const g = guessCategory(v, categories)
      if (g) setCategory(g)
    }
  }

  async function submit(e) {
    e.preventDefault()
    const cents = parseAmount(amount)
    if (!(cents > 0)) return setError('Enter an amount above $0, e.g. 12.50')
    if (!date) return setError('Pick a date')
    setError('')
    setSaving(true)
    try {
      await onSave({
        type,
        amountCents: cents,
        category: type === 'in' ? INCOME_CATEGORY : category,
        note: note.trim(),
        date,
      })
    } catch {
      setError('Could not save. Check your connection and try again.')
      setSaving(false)
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sheet" onSubmit={submit} aria-label={editing ? 'Edit transaction' : 'Add transaction'}>
        <div className="sheet-head">
          <h2>{editing ? 'Edit transaction' : 'Add transaction'}</h2>
          <button type="button" className="icon dark" aria-label="Close" onClick={onClose}>×</button>
        </div>

        <div className="seg" role="radiogroup" aria-label="Type">
          <button type="button" role="radio" aria-checked={type === 'out'} className={type === 'out' ? 'on' : ''} onClick={() => setType('out')}>Spent</button>
          <button type="button" role="radio" aria-checked={type === 'in'} className={type === 'in' ? 'on' : ''} onClick={() => setType('in')}>Earned</button>
        </div>

        <label>Amount
          <div className="amount-input">
            <span>$</span>
            <input ref={amountRef} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
        </label>

        <label>{type === 'in' ? 'From' : 'What for'}
          <input placeholder={type === 'in' ? 'e.g. Weekly pay' : 'e.g. Aldi'} value={note} onChange={(e) => changeNote(e.target.value)} maxLength={80} />
        </label>

        <div className="two">
          {type === 'out' ? (
            <label>Category
              <select value={category} onChange={(e) => { setCategory(e.target.value); setPicked(true) }}>
                {(categories.includes(category) ? categories : [...categories, category]).map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          ) : (
            <label>Category<input value={INCOME_CATEGORY} disabled /></label>
          )}
          <label>Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
        </div>

        {error && <p className="error">{error}</p>}

        <button className="primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add'}</button>
        {editing && <button type="button" className="danger" onClick={onDelete}>Delete</button>}
      </form>
    </div>
  )
}
