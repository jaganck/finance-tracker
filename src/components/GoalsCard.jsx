import { useState } from 'react'
import { fmtCents, parseAmount } from '../lib/format'
import { addGoal, addToGoal, deleteGoal, perWeek, updateGoal } from '../lib/goals'
import { quick } from '../lib/transactions'

const monthYear = (iso) => new Date(iso + 'T00:00').toLocaleDateString('en-AU', { month: 'short', year: 'numeric' })

// Savings goals on Home (FT-27).
export default function GoalsCard({ uid, goals, notify }) {
  const [editing, setEditing] = useState(null) // null | 'new' | goal

  return (
    <div className="card">
      <div className="card-head">
        <h2>Savings goals</h2>
        <button className="link" onClick={() => setEditing('new')}>+ New goal</button>
      </div>
      {editing && <GoalForm uid={uid} goal={editing === 'new' ? null : editing} onDone={() => setEditing(null)} notify={notify} />}
      {!goals.length && !editing && <p className="empty">No goals yet. Add one to start saving for something.</p>}
      {goals.map((g) => <GoalRow key={g.id} uid={uid} goal={g} onEdit={() => setEditing(g)} notify={notify} />)}
    </div>
  )
}

function GoalRow({ uid, goal, onEdit, notify }) {
  const [adding, setAdding] = useState(false)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const saved = goal.savedCents || 0
  const pct = goal.targetCents ? Math.min(100, (saved / goal.targetCents) * 100) : 0
  const week = perWeek(goal)
  const done = saved >= goal.targetCents

  async function add(e) {
    e.preventDefault()
    const cents = parseAmount(amount)
    if (!(cents > 0)) return notify('Enter an amount like 50')
    setBusy(true)
    try {
      await quick(addToGoal(uid, goal, cents), () => notify('Could not save that. Try again.'))
      notify(`Added ${fmtCents(cents)} to ${goal.name}`)
      setAmount(''); setAdding(false)
    } catch { notify('Could not save. Try again.') }
    setBusy(false)
  }

  return (
    <div className="goal">
      <div className="bl">
        <button className="link plain" onClick={onEdit}>{goal.name}</button>
        <span className="num">{fmtCents(saved)} <i>of {fmtCents(goal.targetCents)}</i></span>
      </div>
      <div className="track"><b style={{ width: pct.toFixed(1) + '%', background: done ? 'var(--in)' : undefined }} /></div>
      <div className="goal-foot">
        <span className="bs">
          {done ? 'Goal reached!' : week != null
            ? `${fmtCents(week)} a week to reach it by ${monthYear(goal.targetDate)}`
            : `${fmtCents(goal.targetCents - saved)} to go`}
        </span>
        {!adding && !done && <button className="link" onClick={() => setAdding(true)}>Add money</button>}
      </div>
      {adding && (
        <form className="addcat" onSubmit={add}>
          <div className="money grow"><span>$</span><input inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus aria-label={`Amount to add to ${goal.name}`} /></div>
          <button className="primary inline" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
          <button type="button" className="link" onClick={() => setAdding(false)}>Cancel</button>
        </form>
      )}
    </div>
  )
}

function GoalForm({ uid, goal, onDone, notify }) {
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
    try {
      await quick(goal ? updateGoal(uid, goal.id, data) : addGoal(uid, data), () => notify('Could not save the goal. Try again.'))
      notify(goal ? 'Goal updated' : `Goal added: ${data.name}`)
      onDone()
    } catch { setErr('Could not save. Try again.') }
  }

  async function remove() {
    await quick(deleteGoal(uid, goal.id))
    notify(`Deleted goal ${goal.name}`)
    onDone()
  }

  return (
    <form className="subform" onSubmit={save}>
      <label className="field">Goal<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. New laptop" maxLength={40} /></label>
      <div className="two">
        <label className="field">Target<div className="money"><span>$</span><input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="1500" /></div></label>
        <label className="field">By (optional)<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      {err && <p className="error">{err}</p>}
      <div className="row-btns">
        <button className="primary inline">{goal ? 'Save' : 'Add goal'}</button>
        <button type="button" className="link" onClick={onDone}>Cancel</button>
        {goal && !confirm && <button type="button" className="link danger-text" onClick={() => setConfirm(true)}>Delete</button>}
        {goal && confirm && <button type="button" className="danger inline" onClick={remove}>Yes, delete goal</button>}
      </div>
    </form>
  )
}
