import { useEffect, useRef, useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import { CloseBtn } from './GoalsCard'
import { INCOME_CATEGORIES, INCOME_CATEGORY, PAID_BACK, guessCategory } from '../lib/categories'
import { dayLabel, fmtCents, todayIso } from '../lib/format'

const REPEAT = { '': 'Repeat: off', weekly: 'Every week', fortnightly: 'Every fortnight', monthly: 'Every month' }
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back']

// Amount typed on the keypad as a string like "12.5". At most 7 digits and 2 decimals.
export function pressKey(value, key) {
  if (key === 'back') return value.slice(0, -1)
  if (key === '.') return value.includes('.') ? value : (value || '0') + '.'
  const [whole, dec] = value.split('.')
  if (dec !== undefined && dec.length >= 2) return value
  if (dec === undefined && whole.replace(/^0+/, '').length >= 7) return value
  if (value === '0') return key
  return value + key
}
const toCents = (v) => (v && v !== '.' ? Math.round(parseFloat(v) * 100) : 0)
const show = (v) => {
  if (!v) return '0'
  const [w, d] = v.split('.')
  const whole = Number(w || 0).toLocaleString('en-AU')
  return d === undefined ? whole : `${whole}.${d}`
}

// Add or edit a transaction (FT-13, FT-15) with the keypad sheet from design C (FT-37).
// Repeat turns the entry into a recurring bill (FT-25).
export default function TransactionForm({ initial, categories, defaultDate, onSave, onDelete, onClose }) {
  const editing = Boolean(initial)
  const [type, setType] = useState(initial?.type || 'out')
  const [value, setValue] = useState(initial ? String(initial.amountCents / 100) : '')
  const [note, setNote] = useState(initial?.note || '')
  const [category, setCategory] = useState(initial?.category && initial.type === 'out' ? initial.category : categories[0])
  const [incomeCat, setIncomeCat] = useState(initial?.type === 'in' && INCOME_CATEGORIES.includes(initial.category) ? initial.category : INCOME_CATEGORY)
  const [date, setDate] = useState(initial?.date || defaultDate || todayIso())
  const [repeat, setRepeat] = useState('')
  const [picked, setPicked] = useState(editing)
  const [guessed, setGuessed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const chipRow = useRef(null)
  const cents = toCents(value)

  // Typing on a laptop keyboard works too, unless you're in the note box.
  useEffect(() => {
    function onKey(e) {
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key === 'Backspace' ? 'back' : e.key === ',' ? '.' : e.key
      if (KEYS.includes(k)) { e.preventDefault(); setValue((v) => pressKey(v, k)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Keep the chosen category chip in view.
  useEffect(() => {
    chipRow.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [category, incomeCat, type])

  function changeNote(v) {
    setNote(v)
    if (!picked && type === 'out') {
      const g = guessCategory(v, categories)
      if (g) { setCategory(g); setGuessed(true) } else setGuessed(false)
    }
  }

  async function submit(e) {
    e.preventDefault()
    if (!(cents > 0)) return setError('Type an amount above $0')
    if (!date) return setError('Pick a date')
    setError('')
    setSaving(true)
    try {
      await onSave({ type, amountCents: cents, category: type === 'in' ? incomeCat : category, note: note.trim(), date }, repeat || null)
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
            <div className="sheet-head" onPointerDown={startDrag}><h2>Saved to {initial.category}</h2><CloseBtn onClose={onClose} /></div>
            <div className="amount"><div className="figure"><span className="cur">$</span>{show(String(initial.amountCents / 100))}</div><div className="sub">on {dayLabel(initial.date)}</div></div>
            <p className="small">Deleting this takes the money back out of the goal.</p>
            <button type="button" className="btn danger full" onClick={onDelete}>Delete</button>
          </>
        )}
      </Sheet>
    )
  }

  const list = type === 'out' ? (categories.includes(category) ? categories : [...categories, category]) : INCOME_CATEGORIES
  const chosen = type === 'out' ? category : incomeCat
  const pick = (c) => { if (type === 'out') { setCategory(c); setPicked(true) } else setIncomeCat(c) }
  const sub = error || (type === 'in' && incomeCat === PAID_BACK ? 'Comes off your total spent' : guessed && !picked && type === 'out' ? `Looks like ${category}` : '')

  return (
    <Sheet as="form" label={editing ? 'Edit transaction' : 'Add transaction'} onClose={onClose} onSubmit={submit}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}>
            <div className="seg" role="radiogroup" aria-label="Type" style={{ width: 200 }} onPointerDown={(e) => e.stopPropagation()}>
              <button type="button" role="radio" aria-checked={type === 'out'} onClick={() => setType('out')}>Spent</button>
              <button type="button" role="radio" aria-checked={type === 'in'} onClick={() => setType('in')}>Earned</button>
            </div>
            <CloseBtn onClose={onClose} />
          </div>

          <div className="amount" aria-live="polite">
            <div className={'figure' + (value ? '' : ' empty')} data-testid="amount"><span className="cur">$</span>{show(value)}</div>
            <div className={'sub' + (error ? ' bad' : '')}>{sub}</div>
          </div>

          <input className="input" aria-label={type === 'in' ? 'From' : 'What for'} placeholder={type === 'in' ? 'From, e.g. Weekly pay' : 'What for, e.g. Aldi'}
            value={note} onChange={(e) => changeNote(e.target.value)} maxLength={80} enterKeyHint="done" />

          <div className="chips" ref={chipRow} role="group" aria-label="Category">
            {list.map((c) => (
              <button type="button" key={c} className="chip" aria-pressed={chosen === c} onClick={() => pick(c)}>
                <Icon name={c} size={16} />{c}
              </button>
            ))}
          </div>

          <div className="optrow">
            <label className="opt">
              <Icon name="calendar" size={18} /><span>{date === todayIso() ? 'Today' : dayLabel(date)}</span>
              <input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
            {editing
              ? <button type="button" className="opt" style={{ color: 'var(--neg)', justifyContent: 'center' }} onClick={onDelete}>Delete</button>
              : <label className="opt">
                  <Icon name="repeat" size={18} /><span>{REPEAT[repeat]}</span>
                  <select aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                    {Object.entries(REPEAT).map(([k, v]) => <option key={k} value={k}>{k ? v : 'Off'}</option>)}
                  </select>
                </label>}
          </div>

          <div className="keypad" aria-label="Amount keypad">
            {KEYS.map((k) => (
              <button type="button" key={k} className="key" aria-label={k === 'back' ? 'Delete digit' : k === '.' ? 'Decimal point' : k}
                onClick={() => setValue((v) => pressKey(v, k))}>
                {k === 'back' ? <Icon name="back" size={22} /> : k}
              </button>
            ))}
          </div>

          <button className="btn green full" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : `Add ${fmtCents(cents)}${repeat ? ` · ${REPEAT[repeat].toLowerCase()}` : ''}`}
          </button>
        </>
      )}
    </Sheet>
  )
}
