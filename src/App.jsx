import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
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
import { saveSettings, useSettings } from './lib/settings'
import { runDueBills, upcomingThisMonth, useBills } from './lib/bills'
import { takeFromGoal, useGoals } from './lib/goals'
import { saveRules, useRules } from './lib/importer'
import { ADDED_IN_V2 } from './lib/categories'
import { fmtCents, monthOf, todayIso } from './lib/format'
import {
  addTransaction, deleteTransaction, restoreTransaction, totals,
  updateTransaction, useMonthTransactions, useTransactionsAfter, quick,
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
  const { settings, loaded: settingsLoaded } = useSettings(user.uid)
  const { bills, loaded: billsLoaded } = useBills(user.uid)
  const goals = useGoals(user.uid)
  const rules = useRules(user.uid)
  const balanceAfter = useTransactionsAfter(user.uid, settings.balance?.date)
  const sums = totals(items)
  const categoryNames = useMemo(() => settings.categories.map((c) => c.name), [settings.categories])
  const cats = useMemo(() => byCategory(items, categoryNames), [items, categoryNames])
  const [presetCat, setPresetCat] = useState('')
  const showCategory = useCallback((name) => { setPresetCat(name); setTab('list') }, [])
  const upcoming = useMemo(() => upcomingThisMonth(bills), [bills])
  const isCurrent = month === current
  const safe = safeToSpend(sums, settings.basePay, isCurrent ? upcoming.total : 0)
  const notify = useCallback((text) => setToast({ text }), [])
  const online = useOnline()

  // Add Shopping, Health and Gym once for people who set up categories before they existed.
  useEffect(() => {
    if (!settingsLoaded || settings.v2) return
    const have = settings.categories.map((c) => c.name)
    const extra = ADDED_IN_V2.filter((n) => !have.includes(n)).map((name) => ({ name }))
    const list = [...settings.categories]
    const other = list.findIndex((c) => c.name === 'Other')
    list.splice(other >= 0 ? other : list.length, 0, ...extra)
    saveSettings(user.uid, { categories: list, v2: true }).catch(() => {})
  }, [settingsLoaded, settings, user.uid])

  // Add any bills that have come due, once bills have loaded (FT-26).
  const billsRunning = useRef(false)
  useEffect(() => {
    if (!billsLoaded || billsRunning.current) return
    if (!bills.some((b) => !b.paused && b.nextDue <= todayIso())) return
    billsRunning.current = true
    runDueBills(user.uid, bills)
      .then((added) => { if (added.length) notify(`Added ${added.length} bill${added.length === 1 ? '' : 's'}: ${[...new Set(added)].join(', ')}`) })
      .catch(() => notify('Could not add due bills. They will be added next time.'))
      .finally(() => { billsRunning.current = false })
  }, [billsLoaded, bills, user.uid, notify])
  const clearToast = useCallback(() => setToast(null), [])
  const closeForm = useCallback(() => setForm(null), [])

  async function save(data) {
    const failed = () => notify('Could not save that change. Try again.')
    if (form?.tx) {
      await quick(updateTransaction(user.uid, form.tx.id, data), failed)
      setToast({ text: 'Transaction updated' })
      // Changing an imported line's category is remembered for that merchant (FT-30).
      if (form.tx.merchantKey && data.category !== form.tx.category) {
        saveRules(user.uid, { [form.tx.merchantKey]: data.category }).catch(() => {})
      }
    } else {
      await quick(addTransaction(user.uid, data), failed)
      setToast({ text: `Added ${fmtCents(data.amountCents)} ${data.type === 'in' ? 'income' : 'to ' + data.category}` })
    }
    if (monthOf(data.date) !== month) setMonth(monthOf(data.date))
    setForm(null)
  }

  async function remove() {
    const tx = form.tx
    setForm(null)
    try {
      await quick(deleteTransaction(user.uid, tx.id), () => notify('Could not delete. Try again.'))
      if (tx.type === 'save' && tx.goalId) {
        await quick(takeFromGoal(user.uid, tx.goalId, tx.amountCents))
        setToast({ text: `Took ${fmtCents(tx.amountCents)} back out of ${tx.category}` })
        return
      }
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

      {!online && <div className="offline" role="status">You're offline. Changes are saved on this device and will sync when you're back online.</div>}

      <main className="page">
        {(error || authError) && <p className="error">{error || authError}</p>}
        {tab === 'home' && (
          <HomePage
            uid={user.uid} balance={settings.balance} balanceAfter={balanceAfter}
            onUpdateBalance={() => { setPresetCat(''); setTab('settings') }}
            items={items} sums={sums} safe={safe} cats={cats}
            upcoming={upcoming} goals={goals} notify={notify}
            isCurrent={isCurrent} loading={loading}
            onManageBills={() => setTab('settings')}
            onEdit={(tx) => setForm({ tx })} onSeeAll={() => { setPresetCat(''); setTab('list') }}
            onPick={showCategory} onInsights={() => setTab('insights')}
          />
        )}
        {tab === 'list' && <TransactionsPage key={presetCat} presetCat={presetCat} items={items} categories={categoryNames} loading={loading} onEdit={(tx) => setForm({ tx })} />}
        {tab === 'insights' && <InsightsPage uid={user.uid} month={month} current={current} names={categoryNames} onPick={showCategory} />}
        {tab === 'settings' && <SettingsPage uid={user.uid} settings={settings} bills={bills} rules={rules} notify={notify} />}
      </main>

      <button className="fab" aria-label="Add transaction" onClick={() => setForm({})}>+</button>

      <nav className="tabs-bottom">
        {TABS.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setPresetCat(''); setTab(k) }}>{label}</button>
        ))}
      </nav>

      <AnimatePresence>
        {form && (
          <TransactionForm
            key="form"
            initial={form.tx}
            categories={categoryNames}
            defaultDate={month === current ? todayIso() : `${month}-01`}
            onSave={save}
            onDelete={remove}
            onClose={closeForm}
          />
        )}
      </AnimatePresence>
      <Toast toast={toast} onDone={clearToast} />
    </>
  )
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  return online
}
