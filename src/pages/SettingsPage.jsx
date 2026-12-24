import { useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { FALLBACK_CATEGORY, INCOME_CATEGORY } from '../lib/categories'
import { dayLabel, fmtCents, parseAmount, todayIso } from '../lib/format'
import { plannedMonthly } from '../lib/budget'
import { removeCategory, renameCategory, saveSettings } from '../lib/settings'
import { deleteRule, exportCsv } from '../lib/importer'
import BillsSection from '../components/BillsSection'
import ImportPanel from '../components/ImportPanel'
import Sheet from '../components/Sheet'
import Icon, { hasIcon } from '../components/Icon'
import { CloseBtn } from '../components/GoalsCard'

// Settings in grouped lists (FT-37): account, bank, bills, pay plan (FT-21), categories (FT-17),
// remembered merchants (FT-30), export (FT-32) and sign out.
export default function SettingsPage({ uid, user, settings, bills, rules, notify, signOut, focus }) {
  const { categories, basePay } = settings
  const names = categories.map((c) => c.name)
  const [balanceOpen, setBalanceOpen] = useState(focus === 'balance')

  // Opening Settings from a Home card jumps to the right section.
  useEffect(() => {
    if (!focus || focus === 'balance') return
    const t = setTimeout(() => document.getElementById(focus)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    return () => clearTimeout(t)
  }, [focus])

  return (
    <div className="stack" style={{ gap: 0 }}>
      <h1 className="pagetitle">Settings</h1>
      <div className="group">
        <div className="srow">
          <span className="avatar">{user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : (user.displayName || 'T')[0]}</span>
          <span className="rmain"><span className="rt">{user.displayName || 'Test account'}</span><span className="rs">{user.email || 'Signed in for testing'}</span></span>
        </div>
      </div>

      <div className="group-title">Bank balance</div>
      <div className="group">
        <button className="srow" onClick={() => setBalanceOpen(true)}>
          <span className="ico"><Icon name="bank" /></span>
          <span className="rmain"><span className="rt">{settings.balance ? fmtCents(settings.balance.cents) : 'Not set yet'}</span>
            <span className="rs">{settings.balance ? `As of ${dayLabel(settings.balance.date)} · importing updates it` : 'Import a bank file, or set it by hand'}</span></span>
          <span className="val">Set</span><Icon name="chev" size={18} />
        </button>
      </div>

      <ImportPanel uid={uid} categories={names} rules={rules} balance={settings.balance} layouts={settings.importLayouts} notify={notify} />
      <BillsSection uid={uid} bills={bills} categories={names} notify={notify} />
      <BasePayGroup uid={uid} basePay={basePay} notify={notify} />
      <CategoriesGroup uid={uid} categories={categories} notify={notify} />
      <RulesGroup uid={uid} rules={rules} notify={notify} />
      <ExportGroup uid={uid} notify={notify} />

      <div className="group" style={{ marginTop: 28 }}>
        <button className="srow danger" onClick={signOut}><span className="ico" style={{ background: 'transparent', color: 'inherit' }}><Icon name="out" /></span>Sign out</button>
      </div>
      <p className="small" style={{ textAlign: 'center', padding: '16px 0' }}>Finance Tracker · your data stays in your own Firebase account</p>

      <AnimatePresence>
        {balanceOpen && <BalanceSheet key="bal" uid={uid} balance={settings.balance} notify={notify} onClose={() => setBalanceOpen(false)} />}
      </AnimatePresence>
    </div>
  )
}

function CategoriesGroup({ uid, categories, notify }) {
  const [sheet, setSheet] = useState(null) // null | 'new' | category
  const lower = categories.map((c) => c.name.toLowerCase())
  function checkName(name, except) {
    const n = name.trim()
    if (!n) return 'Enter a name'
    if (n.toLowerCase() === INCOME_CATEGORY.toLowerCase()) return '"Income" is used for earnings'
    if (lower.includes(n.toLowerCase()) && n.toLowerCase() !== except?.toLowerCase()) return `${n} already exists`
    return ''
  }
  return (
    <>
      <div className="group-title" id="categories">Spending categories</div>
      <div className="group">
        {categories.map((c) => (
          <button key={c.name} className="srow" onClick={() => setSheet(c)}>
            <span className="ico"><Icon name={hasIcon(c.name) ? c.name : 'tag'} size={19} /></span>
            <span className="rmain rt" style={{ fontWeight: 500 }}>{c.name}</span>
            <Icon name="chev" size={18} />
          </button>
        ))}
        <button className="srow" onClick={() => setSheet('new')}><span className="ico"><Icon name="plus" /></span><span className="rmain rt" style={{ color: 'var(--green)' }}>Add a category</span></button>
      </div>
      <p className="small" style={{ padding: '8px 8px 0' }}>Renaming a category updates your past transactions too.</p>
      <AnimatePresence>
        {sheet && <CategorySheet key="cat" uid={uid} categories={categories} cat={sheet === 'new' ? null : sheet} checkName={checkName} notify={notify} onClose={() => setSheet(null)} />}
      </AnimatePresence>
    </>
  )
}

function CategorySheet({ uid, categories, cat, checkName, notify, onClose }) {
  const [name, setName] = useState(cat?.name || '')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')

  async function save(e) {
    e.preventDefault()
    if (cat && name.trim() === cat.name) return onClose()
    const problem = checkName(name, cat?.name)
    if (problem) return setErr(problem)
    setBusy(true)
    try {
      if (cat) { await renameCategory(uid, categories, cat.name, name.trim()); notify(`Renamed to ${name.trim()}`) }
      else { await saveSettings(uid, { categories: [...categories, { name: name.trim() }] }); notify(`Added ${name.trim()}`) }
      onClose()
    } catch { setErr('Could not save. Try again.'); setBusy(false) }
  }

  async function remove() {
    setBusy(true)
    try {
      const moved = await removeCategory(uid, categories, cat.name)
      notify(`Removed ${cat.name}${moved ? `, moved ${moved} transaction${moved === 1 ? '' : 's'} to ${FALLBACK_CATEGORY}` : ''}`)
      onClose()
    } catch { notify('Could not remove. Try again.'); setBusy(false) }
  }

  return (
    <Sheet as="form" label={cat ? `Edit ${cat.name}` : 'New category'} onClose={onClose} onSubmit={save}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}><h2>{cat ? 'Edit category' : 'New category'}</h2><CloseBtn onClose={onClose} /></div>
          <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoFocus={!cat} /></label>
          {err && <p className="error">{err}</p>}
          <button className="btn full" disabled={busy}>{busy ? 'Saving…' : cat ? 'Save' : 'Add category'}</button>
          {cat && cat.name !== FALLBACK_CATEGORY && (confirm
            ? <button type="button" className="btn danger full" disabled={busy} onClick={remove}>Yes, remove. Its transactions move to {FALLBACK_CATEGORY}</button>
            : <button type="button" className="btn danger full" onClick={() => setConfirm(true)}>Remove category</button>)}
        </>
      )}
    </Sheet>
  )
}

function BasePayGroup({ uid, basePay, notify }) {
  const [amount, setAmount] = useState(basePay.amountCents ? (basePay.amountCents / 100).toString() : '')
  const monthly = plannedMonthly(basePay)
  useEffect(() => { setAmount(basePay.amountCents ? (basePay.amountCents / 100).toString() : '') }, [basePay.amountCents])

  const save = (patch) => saveSettings(uid, { basePay: { ...basePay, ...patch } })

  async function saveAmount() {
    const cents = amount.trim() === '' ? 0 : parseAmount(amount)
    if (!(cents >= 0)) return notify('Enter a pay amount like 650')
    if (cents !== basePay.amountCents) await save({ amountCents: cents })
  }

  return (
    <>
      <div className="group-title">Plan from your lowest pay</div>
      <div className="group">
        <div className="inset stack" style={{ gap: 12 }}>
          <p className="small">Your pay changes each time, so safe to spend can work from your lowest normal pay. Anything extra counts as a bonus.</p>
          <div className="two">
            <label className="field">Lowest normal pay
              <div className="money-in"><span>$</span>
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
          {basePay.amountCents > 0 && <p className="small">That's about <b className="num" style={{ color: 'var(--ink)' }}>{fmtCents(monthly)}</b> a month.</p>}
        </div>
        <div style={{ padding: '4px 16px' }}>
          <label className="toggle">
            <span>Use this for safe to spend</span>
            <input type="checkbox" checked={basePay.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
          </label>
        </div>
      </div>
    </>
  )
}

// Merchants the app has learned a category for (FT-30).
function RulesGroup({ uid, rules, notify }) {
  const [open, setOpen] = useState(false)
  const list = Object.entries(rules).sort((a, b) => a[0].localeCompare(b[0]))
  if (!list.length) return null
  return (
    <>
      <div className="group-title">Remembered categories</div>
      <div className="group">
        <button className="srow" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="ico"><Icon name="sparkle" /></span>
          <span className="rmain"><span className="rt">{list.length} merchant{list.length === 1 ? '' : 's'}</span><span className="rs">Learned when you change a category</span></span>
          <span className="val">{open ? 'Hide' : 'Show'}</span>
        </button>
        {open && list.map(([key, cat]) => (
          <div key={key} className="catrow">
            <span className="rmain"><span className="rt" style={{ textTransform: 'capitalize' }}>{key}</span><span className="rs">→ {cat}</span></span>
            <button className="link" onClick={async () => { await deleteRule(uid, key); notify('Forgot that one') }}>Forget</button>
          </div>
        ))}
      </div>
    </>
  )
}

// Download everything as CSV (FT-32).
function ExportGroup({ uid, notify }) {
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    try { const n = await exportCsv(uid); notify(`Downloaded ${n} transactions`) } catch { notify('Could not export. Try again.') }
    setBusy(false)
  }
  return (
    <>
      <div className="group-title">Backup</div>
      <div className="group">
        <button className="srow" onClick={go} disabled={busy}>
          <span className="ico"><Icon name="download" /></span>
          <span className="rmain"><span className="rt">{busy ? 'Preparing…' : 'Download all as CSV'}</span><span className="rs">Opens in Excel or Google Sheets</span></span>
        </button>
      </div>
    </>
  )
}

// Set the bank balance by hand (FT-36), in a sheet (FT-37).
function BalanceSheet({ uid, balance, notify, onClose }) {
  const [amount, setAmount] = useState(balance ? (balance.cents / 100).toFixed(2) : '')
  const [date, setDate] = useState(todayIso())
  const [err, setErr] = useState('')

  async function save(e) {
    e.preventDefault()
    const neg = amount.trim().startsWith('-')
    const cents = parseAmount(amount.replace('-', ''))
    if (!(cents >= 0)) return setErr('Enter your balance like 302.29')
    await saveSettings(uid, { balance: { cents: neg ? -cents : cents, date } })
    notify('Bank balance updated')
    onClose()
  }

  return (
    <Sheet as="form" label="Bank balance" onClose={onClose} onSubmit={save}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}><h2>Bank balance</h2><CloseBtn onClose={onClose} /></div>
          <p className="small">What your bank app shows right now. Anything you log after this date moves the estimate on Home.</p>
          <div className="two">
            <label className="field">Balance<div className="money-in"><span>$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="302.29" autoFocus /></div></label>
            <label className="field">As of<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          </div>
          {err && <p className="error">{err}</p>}
          <button className="btn full">Save balance</button>
        </>
      )}
    </Sheet>
  )
}
