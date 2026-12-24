import BalanceCard from '../components/BalanceCard'
import GoalsCard from '../components/GoalsCard'
import HomeTiles from '../components/HomeTiles'
import TransactionList from '../components/TransactionList'
import WhereItWent from '../components/WhereItWent'
import { Empty, Skeleton } from '../components/States'

export default function HomePage(p) {
  const { uid, items, loading, goals, notify, onEdit, onSeeAll, onAdd } = p
  return (
    <div className="stack">
      <BalanceCard balance={p.balance} after={p.balanceAfter} series={p.series} onUpdate={p.onUpdateBalance} />
      <HomeTiles safe={p.safe} upcoming={p.upcoming} sums={p.sums} isCurrent={p.isCurrent} daysLeft={p.daysLeft} onBills={p.onManageBills} />
      {loading ? <Skeleton lines={4} /> : <WhereItWent data={p.cats} onPick={p.onPick} onInsights={p.onInsights} />}
      <GoalsCard uid={uid} goals={goals} notify={notify} />
      <div className="card tight">
        <div className="card-h" style={{ paddingTop: 10 }}>
          <h2>Latest</h2>
          {items.length > 5 && <button className="link" onClick={onSeeAll}>See all {items.length}</button>}
        </div>
        {loading ? <div style={{ padding: '8px 0 16px' }}><Skeleton lines={3} /></div>
          : items.length ? <TransactionList items={items.slice(0, 5)} onEdit={onEdit} grouped={false} />
          : <Empty icon="plus" title="Nothing logged yet" text="Add what you spend or earn, or import a bank file in Settings." action="Add one" onAction={onAdd} />}
      </div>
    </div>
  )
}
