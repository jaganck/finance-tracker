import { useEffect, useState } from 'react'
import { FALLBACK_CATEGORY, INCOME_CATEGORY } from '../lib/categories'
import { fmtCents, parseAmount } from '../lib/format'
import { plannedMonthly } from '../lib/budget'
import { removeCategory, renameCategory, saveSettings } from '../lib/settings'
import { dayLabel, todayIso } from '../lib/format'
import { deleteRule, exportCsv } from '../lib/importer'
import BillsSection from '../components/BillsSection'
import ImportPanel from '../components/ImportPanel'

// Manage categories (FT-17) and plan from lowest pay (FT-21).
export default function SettingsPage({ uid, settings, bills, rules, notify }) {
  const { categories, basePay } = settings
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

  async function add(e) {
    e.preventDefault()
    const problem = checkName(newName)
    if (problem) return setErr(problem)
    setErr('')
    await saveSettings(uid, { categories: [...categories, { name: newName.trim() }] })
    setNewName('')
    notify(`Added ${newName.trim()}`)
  }

  return (
    <>
      <div className="card">
        <h2>Categories</h2>
        <p className="muted small">Renaming a category updates your past transactions too.</p>
        {categories.map((c) => (
          <CategoryRow key={c.name} cat={c} uid={uid} categories={categories} checkName={checkName} notify={notify} />
        ))}
        <form className="addcat" onSubmit={add}>
          <input placeholder="New category" aria-label="New category" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={30} />
          <button className="primary inline">Add</button>
        </form>
        {err && <p className="error">{err}</p>}
      </div>

      <ImportPanel uid={uid} categories={categories.map((c) => c.name)} rules={rules} balance={settings.balance} notify={notify} />
      <BalanceSetCard uid={uid} balance={settings.balance} notify={notify} />
      <BillsSection uid={uid} bills={bills} categories={categories.map((c) => c.name)} notify={notify} />
      <BasePayCard uid={uid} basePay={basePay} notify={notify} />
      <RulesCard uid={uid} rules={rules} notify={notify} />
      <ExportCard uid={uid} notify={notify} />
    </>
  )
}

function CategoryRow({ cat, uid, categories, checkName, notify }) {
  const [mode, setMode] = useState('view') // view | rename | remove
  const [name, setName] = useState(cat.name)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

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
      <form className="catrow edit" onSubmit={doRename}>
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label={`New name for ${cat.name}`} autoFocus maxLength={30} />
        <button className="primary inline" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="link" onClick={() => { setMode('view'); setName(cat.name); setErr('') }}>Cancel</button>
        {err && <p className="error full">{err}</p>}
      </form>
    )
  }

  if (mode === 'remove') {
    return (
      <div className="catrow edit">
        <span>Remove <b>{cat.name}</b>? Its transactions move to {FALLBACK_CATEGORY}.</span>
        <button className="danger inline" disabled={busy} onClick={doRemove}>{busy ? 'Removing…' : 'Remove'}</button>
        <button className="link" onClick={() => setMode('view')}>Cancel</button>
      </div>
    )
  }

  return (
    <div className="catrow">
      <span className="catname">{cat.name}</span>
      <button className="link" onClick={() => setMode('rename')}>Rename</button>
      {cat.name !== FALLBACK_CATEGORY
        ? <button className="link" onClick={() => setMode('remove')}>Remove</button>
        : <span className="link-space" />}
    </div>
  )
}

function BasePayCard({ uid, basePay, notify }) {
  const [amount, setAmount] = useState(basePay.amountCents ? (basePay.amountCents / 100).toString() : '')
  const monthly = plannedMonthly(basePay)
  useEffect(() => { setAmount(basePay.amountCents ? (basePay.amountCents / 100).toString() : '') }, [basePay.amountCents])

  const save = (patch) => saveSettings(uid, { basePay: { ...basePay, ...patch } })

  async function saveAmount() {
    const cents = amount.trim() === '' ? 0 : parseAmount(amount)
    if (!(cents >= 0)) return notify('Enter a pay amount like 650')
    await save({ amountCents: cents })
  }

  return (
    <div className="card">
      <h2>Plan from your lowest pay</h2>
      <p className="muted small">Your pay changes each time, so safe to spend can work from your lowest normal pay. Anything extra that comes in counts as a bonus.</p>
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
      {basePay.amountCents > 0 && <p className="muted small">That's about <b>{fmtCents(monthly)}</b> a month.</p>}
    </div>
  )
}

// Merchants the app has learned a category for (FT-30).
function RulesCard({ uid, rules, notify }) {
  const [open, setOpen] = useState(false)
  const list = Object.entries(rules).sort((a, b) => a[0].localeCompare(b[0]))
  if (!list.length) return null
  return (
    <div className="card">
      <div className="card-head">
        <h2>Remembered categories</h2>
        <button className="link" onClick={() => setOpen(!open)}>{open ? 'Hide' : `Show ${list.length}`}</button>
      </div>
      <p className="muted small">When you change a category during import or when editing, the app remembers it for that merchant.</p>
      {open && (
        <ul className="simple">
          {list.map(([key, cat]) => (
            <li key={key}>
              <span><b className="cap">{key}</b> <span className="muted">→ {cat}</span></span>
              <button className="link" onClick={async () => { await deleteRule(uid, key); notify('Forgot that one') }}>Forget</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Download everything as CSV (FT-32).
function ExportCard({ uid, notify }) {
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    try { const n = await exportCsv(uid); notify(`Downloaded ${n} transactions`) } catch { notify('Could not export. Try again.') }
    setBusy(false)
  }
  return (
    <div className="card">
      <h2>Export</h2>
      <p className="muted small">Download all your transactions as a CSV file. It opens in Excel or Google Sheets, so it works as your own backup.</p>
      <button className="primary inline" onClick={go} disabled={busy}>{busy ? 'Preparing…' : 'Download CSV'}</button>
    </div>
  )
}

// Set the bank balance by hand, e.g. without importing (FT-36).
function BalanceSetCard({ uid, balance, notify }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayIso())
  const [err, setErr] = useState('')

  async function save(e) {
    e.preventDefault()
    const neg = amount.trim().startsWith('-')
    const cents = parseAmount(amount.replace('-', ''))
    if (!(cents >= 0)) return setErr('Enter your balance like 302.29')
    await saveSettings(uid, { balance: { cents: neg ? -cents : cents, date } })
    notify('Bank balance updated')
    setOpen(false); setErr('')
  }

  return (
    <div className="card">
      <div className="card-head">
        <h2>Bank balance</h2>
        {!open && <button className="link" onClick={() => setOpen(true)}>Set by hand</button>}
      </div>
      <p className="muted small">
        {balance ? <>Currently <b>{fmtCents(balance.cents)}</b> as of {dayLabel(balance.date)}. </> : 'Not set yet. '}
        Importing a CommBank file updates this automatically.
      </p>
      {open && (
        <form className="subform" onSubmit={save}>
          <div className="two">
            <label className="field">Balance<div className="money"><span>$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="302.29" autoFocus /></div></label>
            <label className="field">As of<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          </div>
          {err && <p className="error">{err}</p>}
          <div className="row-btns">
            <button className="primary inline">Save</button>
            <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}
