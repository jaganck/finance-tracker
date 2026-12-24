import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useAuth } from './AuthContext.jsx'
import { configMissing, useEmulator } from './firebase'
import Icon from './components/Icon'
import MonthSwitcher from './components/MonthSwitcher'
import TransactionForm from './components/TransactionForm'
import Toast from './components/Toast'
import { Skeleton } from './components/States'
import HomePage from './pages/HomePage'
import TransactionsPage from './pages/TransactionsPage'
import SettingsPage from './pages/SettingsPage'
import InsightsPage from './pages/InsightsPage'
import { safeToSpend } from './lib/budget'
import { byCategory } from './lib/insights'
import { balanceSeries } from './lib/balance'
import { saveSettings, useSettings } from './lib/settings'
import { addBill, nextDate, runDueBills, upcomingThisMonth, useBills } from './lib/bills'
import { takeFromGoal, useGoals } from './lib/goals'
import { saveRules, useRules } from './lib/importer'
import { ADDED_IN_V2 } from './lib/categories'
import { fmtCents, monthOf, todayIso } from './lib/format'
import {
  addTransaction, deleteTransaction, restoreTransaction, totals,
  updateTransaction, useMonthTransactions, useTransactionsAfter, quick,
} from './lib/transactions'

const TABS = [['home', 'Home', 'home'], ['list', 'Activity', 'list'], ['insights', 'Insights', 'chart'], ['settings', 'Settings', 'settings']]

export default function App() {
  const { user, loading, error, signIn, testSignIn, signOut } = useAuth()

  if (configMissing) {
    return (
      <main className="signin">
        <div className="mark">$</div>
        <h1>Firebase not connected</h1>
        <p>Add your Firebase settings to <code>.env.local</code> (see <code>.env.example</code>), then restart the app.</p>
      </main>
    )
  }

  if (loading) return <main className="app"><div className="stack" style={{ marginTop: 64 }}><Skeleton big lines={2} /><Skeleton lines={3} /></div></main>

  if (!user) {
    return (
      <main className="signin">
        <div className="mark">$</div>
        <div>
          <h1>Finance Tracker</h1>
          <p style={{ marginTop: 8 }}>See what came in, what went out, and what's safe to spend. On your phone and laptop, free.</p>
        </div>
        <button className="btn full" onClick={signIn}>Sign in with Google</button>
        {useEmulator && <button className="btn quiet full" onClick={testSignIn}>Sign in for testing</button>}
        {error && <p className="error">{error}</p>}
      </main>
    )
  }

  return <Tracker user={user} signOut={signOut} authError={error} />
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Tracker({ user, signOut, authError }) {
  const current = monthOf(todayIso())
  const [month, setMonth] = useState(current)
  const [tab, setTab] = useState('home')
  const [form, setForm] = useState(null) // null | { tx?: existing transaction }
  const [toast, setToast] = useState(null)
  const [settingsFocus, setSettingsFocus] = useState('')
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

  const today = todayIso()
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const daysLeft = isCurrent ? daysInMonth - Number(today.slice(8)) + 1 : 0
  const upto = isCurrent ? Number(today.slice(8)) : month < current ? daysInMonth : 0
  const series = useMemo(
    () => (upto ? balanceSeries(settings.balance, items, balanceAfter, month, upto) : []),
    [settings.balance, items, balanceAfter, month, upto]
  )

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

  function go(k, focus = '') {
    setPresetCat('')
    setSettingsFocus(focus)
    setTab(k)
    window.scrollTo({ top: 0 })
  }

  async function save(data, repeat) {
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
      // Repeat: this one is logged now, and the next ones become a recurring bill (FT-25).
      if (repeat && data.type === 'out') {
        const name = data.note || data.category
        await quick(addBill(user.uid, { name, amountCents: data.amountCents, category: data.category, frequency: repeat, nextDue: nextDate(data.date, repeat) }), failed)
        setToast({ text: `Added ${fmtCents(data.amountCents)} and set ${name} to repeat` })
      } else {
        setToast({ text: `Added ${fmtCents(data.amountCents)} ${data.type === 'in' ? 'income' : 'to ' + data.category}` })
      }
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

  const first = user.displayName?.split(' ')[0] || (user.isAnonymous ? 'Tester' : 'there')

  return (
    <>
      <div className="app">
        {!online && <div className="offline" role="status">You're offline. Changes are saved on this device and sync when you're back.</div>}
        <header className="head">
          <div>
            <div className="hi">{greeting()}</div>
            <div className="name">{first}</div>
          </div>
          {tab !== 'settings' && <MonthSwitcher month={month} onChange={setMonth} current={current} />}
        </header>

        <main style={{ marginTop: 8 }}>
          {(error || authError) && <p className="error" style={{ margin: '0 4px 10px' }}>{error || authError}</p>}
          {tab === 'home' && (
            <HomePage
              uid={user.uid} balance={settings.balance} balanceAfter={balanceAfter} series={series}
              onUpdateBalance={() => go('settings', 'balance')}
              items={items} sums={sums} safe={safe} cats={cats}
              upcoming={upcoming} goals={goals} notify={notify}
              isCurrent={isCurrent} daysLeft={daysLeft} loading={loading}
              onManageBills={() => go('settings', 'bills')}
              onEdit={(tx) => setForm({ tx })} onSeeAll={() => go('list')}
              onPick={showCategory} onInsights={() => go('insights')} onAdd={() => setForm({})}
            />
          )}
          {tab === 'list' && <TransactionsPage key={presetCat} presetCat={presetCat} items={items} categories={categoryNames} loading={loading} onEdit={(tx) => setForm({ tx })} onAdd={() => setForm({})} />}
          {tab === 'insights' && <InsightsPage uid={user.uid} month={month} current={current} names={categoryNames} onPick={showCategory} />}
          {tab === 'settings' && <SettingsPage uid={user.uid} user={user} settings={settings} bills={bills} rules={rules} notify={notify} signOut={signOut} focus={settingsFocus} />}
        </main>
      </div>

      <nav className="tabbar" aria-label="Main">
        {TABS.slice(0, 2).map(([k, label, icon]) => <Tab key={k} on={tab === k} label={label} icon={icon} onClick={() => go(k)} />)}
        <button className="tab-add" aria-label="Add transaction" onClick={() => setForm({})}><Icon name="plus" size={26} stroke={2.4} /></button>
        {TABS.slice(2).map(([k, label, icon]) => <Tab key={k} on={tab === k} label={label} icon={icon} onClick={() => go(k)} />)}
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

function Tab({ on, label, icon, onClick }) {
  return (
    <button className="tab" aria-current={on ? 'page' : undefined} onClick={onClick}>
      <Icon name={icon} size={22} stroke={on ? 2.3 : 1.9} />
      <span>{label}</span>
    </button>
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
