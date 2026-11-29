import BalanceCard from '../components/BalanceCard'
import CategoryChart from '../components/CategoryChart'
import GoalsCard from '../components/GoalsCard'
import SafeToSpend from '../components/SafeToSpend'
import Summary from '../components/Summary'
import TransactionList from '../components/TransactionList'
import UpcomingBills from '../components/UpcomingBills'

export default function HomePage({ uid, balance, balanceAfter, onUpdateBalance, items, sums, safe, cats, upcoming, goals, isCurrent, loading, notify, onEdit, onSeeAll, onPick, onInsights, onManageBills }) {
  return (
    <>
      <BalanceCard balance={balance} after={balanceAfter} onUpdate={onUpdateBalance} />
      <SafeToSpend safe={safe} isCurrent={isCurrent} />
      <Summary {...sums} />
      {isCurrent && <UpcomingBills upcoming={upcoming} onManage={onManageBills} />}
      <div className="card">
        <div className="card-head">
          <h2>Where it went</h2>
          <button className="link" onClick={onInsights}>All charts</button>
        </div>
        <CategoryChart data={cats} onPick={onPick} limit={5} />
      </div>
      <GoalsCard uid={uid} goals={goals} notify={notify} />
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
