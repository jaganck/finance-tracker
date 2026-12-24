import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import Sheet from './Sheet'
import Icon from './Icon'
import { Empty } from './States'
import { fmtCents, parseAmount } from '../lib/format'
import { addGoal, addToGoal, deleteGoal, perWeek, updateGoal } from '../lib/goals'
import { quick } from '../lib/transactions'

const monthYear = (iso) => new Date(iso + 'T00:00').toLocaleDateString('en-AU', { month: 'short', year: 'numeric' })

// Savings goals on Home (FT-27), with their forms in a sheet (FT-37).
export default function GoalsCard({ uid, goals, notify }) {
  const [sheet, setSheet] = useState(null) // null | { mode: 'new' | 'edit' | 'add', goal }
  const close = () => setSheet(null)

  return (
    <div className="card">
      <div className="card-h"><h2>Savings goals</h2><button className="link" onClick={() => setSheet({ mode: 'new' })}>+ New goal</button></div>
      {!goals.length && <Empty icon="save" title="Save for something" text="Set a goal and see how much a week gets you there." action="Add a goal" onAction={() => setSheet({ mode: 'new' })} />}
      {goals.map((g) => <GoalRow key={g.id} goal={g} onEdit={() => setSheet({ mode: 'edit', goal: g })} onAdd={() => setSheet({ mode: 'add', goal: g })} />)}
      <AnimatePresence>
        {sheet?.mode === 'add' && <AddMoneySheet key="add" uid={uid} goal={sheet.goal} onClose={close} notify={notify} />}
        {(sheet?.mode === 'new' || sheet?.mode === 'edit') && <GoalSheet key="goal" uid={uid} goal={sheet.goal} onClose={close} notify={notify} />}
      </AnimatePresence>
    </div>
  )
}

function GoalRow({ goal, onEdit, onAdd }) {
  const saved = goal.savedCents || 0
  const pct = goal.targetCents ? Math.min(100, (saved / goal.targetCents) * 100) : 0
  const full = Math.floor(pct / 10)
  const week = perWeek(goal)
  const done = saved >= goal.targetCents
  return (
    <div className="goal">
      <div className="goal-row">
        <button className="gname" onClick={onEdit}>{goal.name}</button>
        <span className="small">{goal.targetDate ? `by ${monthYear(goal.targetDate)}` : ''}</span>
      </div>
      <div className="blocks" role="progressbar" aria-label={`${goal.name} progress`} aria-valuenow={Math.round(pct)} aria-valuemin="0" aria-valuemax="100">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={i < full ? 'on' : i === full && pct % 10 > 0 ? 'part' : ''} style={i === full ? { '--p': `${(pct % 10) * 10}%` } : undefined} />
        ))}
      </div>
      <div className="goal-row">
        <span className="small"><b className="num" style={{ color: 'var(--ink)', fontSize: 15 }}>{fmtCents(saved)}</b> of {fmtCents(goal.targetCents)}
          {!done && week != null && <> · {fmtCents(week)} a week</>}{done && ' · reached!'}</span>
        {!done && <button className="btn sm soft" onClick={onAdd}>+ Add money</button>}
      </div>
    </div>
  )
}

function AddMoneySheet({ uid, goal, onClose, notify }) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const cents = parseAmount(amount)
  async function save(e) {
    e.preventDefault()
    if (!(cents > 0)) return
    setBusy(true)
    await quick(addToGoal(uid, goal, cents), () => notify('Could not save that. Try again.'))
    notify(`Added ${fmtCents(cents)} to ${goal.name}`)
    onClose()
  }
  return (
    <Sheet as="form" label={`Add money to ${goal.name}`} onClose={onClose} onSubmit={save}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}><h2>Add to {goal.name}</h2><CloseBtn onClose={onClose} /></div>
          <label className="field">Amount<div className="money-in"><span>$</span><input inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="50" /></div></label>
          <p className="small">This comes off your safe to spend, but doesn't count as spending in your charts.</p>
          <button className="btn green full" disabled={busy || !(cents > 0)}>{busy ? 'Adding…' : cents > 0 ? `Add ${fmtCents(cents)}` : 'Add'}</button>
        </>
      )}
    </Sheet>
  )
}

function GoalSheet({ uid, goal, onClose, notify }) {
  const [name, setName] = useState(goal?.name || '')
  const [target, setTarget] = useState(goal ? (goal.targetCents / 100).toString() : '')
  const [date, setDate] = useState(goal?.targetDate || '')
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')
  async function save(e) {
    e.preventDefault()
    const cents = parseAmount(target)
    if (!name.trim()) return setErr('Give the goal a name')
    if (!(cents > 0)) return setErr('Enter a target like 1500')
    const data = { name: name.trim(), targetCents: cents, targetDate: date || null }
    await quick(goal ? updateGoal(uid, goal.id, data) : addGoal(uid, data), () => notify('Could not save the goal. Try again.'))
    notify(goal ? 'Goal updated' : `Goal added: ${data.name}`)
    onClose()
  }
  async function remove() {
    await quick(deleteGoal(uid, goal.id))
    notify(`Deleted goal ${goal.name}`)
    onClose()
  }
  return (
    <Sheet as="form" label={goal ? 'Edit goal' : 'New goal'} onClose={onClose} onSubmit={save}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}><h2>{goal ? 'Edit goal' : 'New goal'}</h2><CloseBtn onClose={onClose} /></div>
          <label className="field">Goal<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. New laptop" maxLength={40} autoFocus={!goal} /></label>
          <div className="two">
            <label className="field">Target<div className="money-in"><span>$</span><input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="1500" /></div></label>
            <label className="field">By (optional)<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          </div>
          {err && <p className="error">{err}</p>}
          <button className="btn full">{goal ? 'Save' : 'Add goal'}</button>
          {goal && (confirm
            ? <button type="button" className="btn danger full" onClick={remove}>Yes, delete this goal</button>
            : <button type="button" className="btn danger full" onClick={() => setConfirm(true)}>Delete goal</button>)}
        </>
      )}
    </Sheet>
  )
}

export function CloseBtn({ onClose }) {
  return <button type="button" className="iconbtn" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}><Icon name="close" size={18} /></button>
}
