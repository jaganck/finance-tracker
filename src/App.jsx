import { useCallback, useMemo, useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { configMissing } from './firebase'
import MonthSwitcher from './components/MonthSwitcher'
import TransactionForm from './components/TransactionForm'
import Toast from './components/Toast'
import HomePage from './pages/HomePage'
import TransactionsPage from './pages/TransactionsPage'
import SettingsPage from './pages/SettingsPage'
import InsightsPage from './pages/InsightsPage'
import { safeToSpend } from './lib/budget'
import { byCategory } from './lib/insights'
import { useSettings } from './lib/settings'
import { fmtCents, monthOf, todayIso } from './lib/format'
import {
  addTransaction, deleteTransaction, restoreTransaction, totals,
  updateTransaction, useMonthTransactions,
} from './lib/transactions'

const TABS = [['home', 'Home'], ['list', 'Transactions'], ['insights', 'Insights'], ['settings', 'Settings']]

export default function App() {
  const { user, loading, error, signIn, signOut } = useAuth()

  if (configMissing) {
    return (
      <main className="center">
        <div className="card narrow">
          <h1>Firebase not connected</h1>
          <p>Add your Firebase settings to <code>.env.local</code> (see <code>.env.example</code>), then restart the app.</p>
        </div>
      </main>
    )
  }

  if (loading) return <main className="center"><p className="muted">Loading…</p></main>

  if (!user) {
    return (
      <main className="center">
        <div className="card narrow">
          <h1>Finance Tracker</h1>
          <p className="muted">Track your income, spending and budgets on your phone and laptop.</p>
          <button className="primary" onClick={signIn}>Sign in with Google</button>
          {error && <p className="error">{error}</p>}
        </div>
      </main>
    )
  }

  return <Tracker user={user} signOut={signOut} authError={error} />
}

function Tracker({ user, signOut, authError }) {
  const current = monthOf(todayIso())
  const [month, setMonth] = useState(current)
  const [tab, setTab] = useState('home')
  const [form, setForm] = useState(null) // null | { tx?: existing transaction }
  const [toast, setToast] = useState(null)
  const { items, loading, error } = useMonthTransactions(user.uid, month)
  const { settings } = useSettings(user.uid)
  const sums = totals(items)
  const categoryNames = useMemo(() => settings.categories.map((c) => c.name), [settings.categories])
  const cats = useMemo(() => byCategory(items, categoryNames), [items, categoryNames])
  const [presetCat, setPresetCat] = useState('')
  const showCategory = useCallback((name) => { setPresetCat(name); setTab('list') }, [])
  const safe = safeToSpend(sums, settings.basePay)
  const notify = useCallback((text) => setToast({ text }), [])
  const clearToast = useCallback(() => setToast(null), [])
  const closeForm = useCallback(() => setForm(null), [])

  async function save(data) {
    if (form?.tx) {
      await updateTransaction(user.uid, form.tx.id, data)
      setToast({ text: 'Transaction updated' })
    } else {
      await addTransaction(user.uid, data)
      setToast({ text: `Added ${fmtCents(data.amountCents)} ${data.type === 'in' ? 'income' : 'to ' + data.category}` })
    }
    if (monthOf(data.date) !== month) setMonth(monthOf(data.date))
    setForm(null)
  }

  async function remove() {
    const tx = form.tx
    setForm(null)
    try {
      await deleteTransaction(user.uid, tx.id)
      setToast({ text: `Deleted ${tx.note || tx.category}`, undo: () => restoreTransaction(user.uid, tx) })
    } catch {
      setToast({ text: 'Could not delete. Check your connection.' })
    }
  }

  const first = user.displayName?.split(' ')[0]

  return (
    <>
      <header className="top">
        <div className="bar">
          <strong>Finance Tracker</strong>
          <nav className="tabs-top">
            {TABS.map(([k, label]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setPresetCat(''); setTab(k) }}>{label}</button>
            ))}
          </nav>
          <div className="who">
            {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />}
            <span className="name">{first}</span>
            <button className="ghost" onClick={signOut}>Sign out</button>
          </div>
        </div>
        <MonthSwitcher month={month} onChange={setMonth} current={current} />
      </header>

      <main className="page">
        {(error || authError) && <p className="error">{error || authError}</p>}
        {tab === 'home' && (
          <HomePage
            items={items} sums={sums} safe={safe} cats={cats}
            isCurrent={month === current} loading={loading}
            onEdit={(tx) => setForm({ tx })} onSeeAll={() => { setPresetCat(''); setTab('list') }}
            onPick={showCategory} onInsights={() => setTab('insights')}
          />
        )}
        {tab === 'list' && <TransactionsPage key={presetCat} presetCat={presetCat} items={items} categories={categoryNames} loading={loading} onEdit={(tx) => setForm({ tx })} />}
        {tab === 'insights' && <InsightsPage uid={user.uid} month={month} current={current} names={categoryNames} onPick={showCategory} />}
        {tab === 'settings' && <SettingsPage uid={user.uid} settings={settings} notify={notify} />}
      </main>

      <button className="fab" aria-label="Add transaction" onClick={() => setForm({})}>+</button>

      <nav className="tabs-bottom">
        {TABS.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setPresetCat(''); setTab(k) }}>{label}</button>
        ))}
      </nav>

      {form && (
        <TransactionForm
          initial={form.tx}
          categories={categoryNames}
          defaultDate={month === current ? todayIso() : `${month}-01`}
          onSave={save}
          onDelete={remove}
          onClose={closeForm}
        />
      )}
      <Toast toast={toast} onDone={clearToast} />
    </>
  )
}
