import { useMemo, useState } from 'react'
import TransactionList from '../components/TransactionList'
import { INCOME_CATEGORIES } from '../lib/categories'
import { fmtCents } from '../lib/format'

// Full list with search and filters (FT-14).
export default function TransactionsPage({ items, categories, presetCat = '', loading, onEdit }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(presetCat)
  const [type, setType] = useState('')

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return items.filter((t) =>
      (!cat || t.category === cat) &&
      (!type || t.type === type) &&
      (!s || `${t.note} ${t.category}`.toLowerCase().includes(s))
    )
  }, [items, q, cat, type])

  const filtered = q || cat || type
  const total = shown.reduce((s, t) => s + (t.type === 'in' ? t.amountCents : -t.amountCents), 0)

  return (
    <div className="card">
      <div className="filters">
        <input type="search" placeholder="Search" aria-label="Search transactions" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {[...new Set([...categories, ...INCOME_CATEGORIES, ...(cat ? [cat] : [])])].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Spent and earned</option>
          <option value="out">Spent</option>
          <option value="in">Earned</option>
          <option value="save">Saved to goals</option>
        </select>
      </div>
      {filtered && (
        <p className="muted small">
          {shown.length} match{shown.length === 1 ? '' : 'es'} · {total < 0 ? '−' : '+'}{fmtCents(Math.abs(total))}
          {' '}<button className="link" onClick={() => { setQ(''); setCat(''); setType('') }}>Clear</button>
        </p>
      )}
      {loading
        ? <p className="empty">Loading…</p>
        : <TransactionList items={shown} onEdit={onEdit} emptyText={filtered ? 'No matches.' : 'No transactions this month.'} />}
    </div>
  )
}
