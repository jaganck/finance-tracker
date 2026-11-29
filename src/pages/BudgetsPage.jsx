import { useEffect, useState } from 'react'
import { FALLBACK_CATEGORY, INCOME_CATEGORY } from '../lib/categories'
import { fmtCents, parseAmount } from '../lib/format'
import { plannedMonthly } from '../lib/budget'
import { removeCategory, renameCategory, saveSettings } from '../lib/settings'

// Edit categories, budgets and lowest pay (FT-17, FT-21).
export default function BudgetsPage({ uid, settings, notify }) {
  const { categories, basePay } = settings
  const total = categories.reduce((s, c) => s + (c.budgetCents || 0), 0)
  const [newName, setNewName] = useState('')
  const [err, setErr] = useState('')

  const names = categories.map((c) => c.name.toLowerCase())
  function checkName(name, except) {
    const n = name.trim()
    if (!n) return 'Enter a name'
    if (n.toLowerCase() === INCOME_CATEGORY.toLowerCase()) return '"Income" is used for earnings'
    if (names.includes(n.toLowerCase()) && n.toLowerCase() !== except?.toLowerCase()) return `${n} already exists`
    return ''
  }

  async function setBudget(name, text) {
    const cents = text.trim() === '' ? 0 : parseAmount(text)
    if (!(cents >= 0)) return notify('Enter a budget like 400 or 400.50')
    await saveSettings(uid, { categories: categories.map((c) => (c.name === name ? { ...c, budgetCents: cents } : c)) })
  }

  async function add(e) {
    e.preventDefault()
    const problem = checkName(newName)
    if (problem) return setErr(problem)
    setErr('')
    await saveSettings(uid, { categories: [...categories, { name: newName.trim(), budgetCents: 0 }] })
    setNewName('')
    notify(`Added ${newName.trim()}`)
  }

  return (
    <>
      <div className="card">
        <h2>Monthly budgets</h2>
        <p className="muted small">Set how much you want to spend in each category per month. Leave it at $0 for no budget.</p>
        {categories.map((c) => (
          <CategoryRow key={c.name} cat={c} uid={uid} categories={categories} checkName={checkName} setBudget={setBudget} notify={notify} />
        ))}
        <div className="total"><span>Total budget</span><b>{fmtCents(total)} a month</b></div>
        <form className="addcat" onSubmit={add}>
          <input placeholder="New category" aria-label="New category" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={30} />
          <button className="primary inline">Add</button>
        </form>
        {err && <p className="error">{err}</p>}
      </div>

      <BasePayCard uid={uid} basePay={basePay} total={total} notify={notify} />
    </>
  )
}

function CategoryRow({ cat, uid, categories, checkName, setBudget, notify }) {
  const [amount, setAmount] = useState(cat.budgetCents ? (cat.budgetCents / 100).toString() : '')
  const [mode, setMode] = useState('view') // view | rename | remove
  const [name, setName] = useState(cat.name)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  // Keep in step if the budget changes on another device.
  useEffect(() => { setAmount(cat.budgetCents ? (cat.budgetCents / 100).toString() : '') }, [cat.budgetCents])

  async function doRename(e) {
    e.preventDefault()
    if (name.trim() === cat.name) return setMode('view')
    const problem = checkName(name, cat.name)
    if (problem) return setErr(problem)
    setBusy(true)
    try {
      await renameCategory(uid, categories, cat.name, name.trim())
      notify(`Renamed to ${name.trim()}`)
    } catch { setErr('Could not rename. Try again.'); setBusy(false) }
  }

  async function doRemove() {
    setBusy(true)
    try {
      const moved = await removeCategory(uid, categories, cat.name)
      notify(`Removed ${cat.name}${moved ? `, moved ${moved} transaction${moved === 1 ? '' : 's'} to ${FALLBACK_CATEGORY}` : ''}`)
    } catch { notify('Could not remove. Try again.'); setBusy(false) }
  }

  if (mode === 'rename') {
    return (
      <form className="catrow" onSubmit={doRename}>
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label={`New name for ${cat.name}`} autoFocus maxLength={30} />
        <button className="primary inline" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="link" onClick={() => { setMode('view'); setName(cat.name); setErr('') }}>Cancel</button>
        {err && <p className="error full">{err}</p>}
      </form>
    )
  }

  if (mode === 'remove') {
    return (
      <div className="catrow confirm">
        <span>Remove <b>{cat.name}</b>? Its transactions move to {FALLBACK_CATEGORY}.</span>
        <button className="danger inline" disabled={busy} onClick={doRemove}>{busy ? 'Removing…' : 'Remove'}</button>
        <button className="link" onClick={() => setMode('view')}>Cancel</button>
      </div>
    )
  }

  return (
    <div className="catrow">
      <span className="catname">{cat.name}</span>
      <div className="money">
        <span>$</span>
        <input
          inputMode="decimal" placeholder="0" aria-label={`${cat.name} budget`}
          value={amount} onChange={(e) => setAmount(e.target.value)}
          onBlur={() => setBudget(cat.name, amount)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </div>
      <button className="link" onClick={() => setMode('rename')}>Rename</button>
      {cat.name !== FALLBACK_CATEGORY
        ? <button className="link" onClick={() => setMode('remove')}>Remove</button>
        : <span className="link-space" />}
    </div>
  )
}

function BasePayCard({ uid, basePay, total, notify }) {
  const [amount, setAmount] = useState(basePay.amountCents ? (basePay.amountCents / 100).toString() : '')
  const monthly = plannedMonthly(basePay)
  useEffect(() => { setAmount(basePay.amountCents ? (basePay.amountCents / 100).toString() : '') }, [basePay.amountCents])

  async function save(patch) {
    await saveSettings(uid, { basePay: { ...basePay, ...patch } })
  }

  async function saveAmount() {
    const cents = amount.trim() === '' ? 0 : parseAmount(amount)
    if (!(cents >= 0)) return notify('Enter a pay amount like 650')
    await save({ amountCents: cents })
  }

  return (
    <div className="card">
      <h2>Plan from your lowest pay</h2>
      <p className="muted small">Your pay changes each time, so you can plan the month from your lowest normal pay. Then a slow week won't catch you out.</p>
      <div className="two">
        <label className="field">Lowest normal pay
          <div className="money">
            <span>$</span>
            <input inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} onBlur={saveAmount} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </div>
        </label>
        <label className="field">Paid
          <select value={basePay.frequency} onChange={(e) => save({ frequency: e.target.value })}>
            <option value="weekly">Weekly</option>
            <option value="fortnightly">Fortnightly</option>
          </select>
        </label>
      </div>
      <label className="toggle">
        <input type="checkbox" checked={basePay.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
        <span>Use this for safe to spend</span>
      </label>
      {basePay.amountCents > 0 && (
        <p className="muted small">
          That's about <b>{fmtCents(monthly)}</b> a month.
          {total > 0 && (monthly >= total
            ? ` Your budgets fit, with ${fmtCents(monthly - total)} spare.`
            : ` Your budgets add up to ${fmtCents(total - monthly)} more than this.`)}
        </p>
      )}
    </div>
  )
}
