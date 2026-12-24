import { useMemo } from 'react'
import CategoryChart from '../components/CategoryChart'
import MonthlyChart from '../components/MonthlyChart'
import PaceChart from '../components/PaceChart'
import { byCategory, byMonth, cumulative } from '../lib/insights'
import { monthLabel, shiftMonth } from '../lib/format'
import { useRangeTransactions } from '../lib/transactions'
import { Skeleton } from '../components/States'

// All the charts for the selected month (FT-22, FT-23, FT-24).
export default function InsightsPage({ uid, month, current, names, onPick }) {
  const first = shiftMonth(month, -5)
  const { items, loading } = useRangeTransactions(uid, first, month)

  const data = useMemo(() => {
    const monthItems = items.filter((t) => t.date.startsWith(month))
    const last = shiftMonth(month, -1)
    const thisCum = cumulative(items, month)
    const days = thisCum.length - 1
    const upto = month === current ? new Date().getDate() : month > current ? 0 : days
    return {
      cats: byCategory(monthItems, names),
      months: byMonth(items, first, month),
      thisCum, lastCum: cumulative(items, last), upto, last,
    }
  }, [items, month, current, first, names])

  if (loading) return <div className="stack"><h1 className="pagetitle">Insights</h1><Skeleton big lines={4} /><Skeleton lines={3} /></div>

  return (
    <div className="stack">
      <h1 className="pagetitle">Insights</h1>
      <div className="card">
        <h2>Spending by category</h2>
        <p className="small">{monthLabel(month)}. Tap a category to see its transactions.</p>
        <CategoryChart data={data.cats} onPick={onPick} />
      </div>
      <div className="card">
        <h2>Spending pace</h2>
        <p className="small">Running total through {monthLabel(month)} against {monthLabel(data.last)}.</p>
        <PaceChart thisMonth={data.thisCum} lastMonth={data.lastCum} upto={data.upto} />
      </div>
      <div className="card">
        <h2>Month by month</h2>
        <p className="small">Last 6 months up to {monthLabel(month)}.</p>
        <MonthlyChart months={data.months} selected={month} />
      </div>
    </div>
  )
}
