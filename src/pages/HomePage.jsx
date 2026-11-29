import BudgetBars from '../components/BudgetBars'
import SafeToSpend from '../components/SafeToSpend'
import Summary from '../components/Summary'
import TransactionList from '../components/TransactionList'
import Warnings from '../components/Warnings'

export default function HomePage({ items, sums, safe, rows, alerts, isCurrent, loading, onEdit, onSeeAll, onSetBudgets }) {
  return (
    <>
      <SafeToSpend safe={safe} isCurrent={isCurrent} />
      <Warnings list={alerts} />
      <Summary {...sums} />
      <div className="card">
        <div className="card-head">
          <h2>Budget vs spent</h2>
          <button className="link" onClick={onSetBudgets}>Edit budgets</button>
        </div>
        <BudgetBars rows={rows} onSetBudgets={onSetBudgets} />
      </div>
      <div className="card">
        <div className="card-head">
          <h2>Latest</h2>
          {items.length > 5 && <button className="link" onClick={onSeeAll}>See all {items.length}</button>}
        </div>
        {loading
          ? <p className="empty">Loading…</p>
          : <TransactionList items={items.slice(0, 5)} onEdit={onEdit} emptyText="Nothing logged this month. Tap + to add your first one." />}
      </div>
    </>
  )
}
