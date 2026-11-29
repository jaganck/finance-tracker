import Summary from '../components/Summary'
import TransactionList from '../components/TransactionList'

export default function HomePage({ items, sums, loading, onEdit, onSeeAll }) {
  return (
    <>
      <Summary {...sums} />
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
