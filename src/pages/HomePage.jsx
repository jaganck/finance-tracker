import CategoryChart from '../components/CategoryChart'
import SafeToSpend from '../components/SafeToSpend'
import Summary from '../components/Summary'
import TransactionList from '../components/TransactionList'

export default function HomePage({ items, sums, safe, cats, isCurrent, loading, onEdit, onSeeAll, onPick, onInsights }) {
  return (
    <>
      <SafeToSpend safe={safe} isCurrent={isCurrent} />
      <Summary {...sums} />
      <div className="card">
        <div className="card-head">
          <h2>Where it went</h2>
          <button className="link" onClick={onInsights}>All charts</button>
        </div>
        <CategoryChart data={cats} onPick={onPick} limit={5} />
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
