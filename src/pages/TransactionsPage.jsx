import { useMemo, useState } from 'react'
import TransactionList from '../components/TransactionList'
import Icon from '../components/Icon'
import { Empty, Skeleton } from '../components/States'
import { INCOME_CATEGORIES } from '../lib/categories'
import { fmtCents } from '../lib/format'

const TYPES = [['', 'All'], ['out', 'Spent'], ['in', 'Earned'], ['save', 'Saved']]

// Activity: the month's list with search and filters (FT-14), in design C (FT-37).
export default function TransactionsPage({ items, categories, presetCat = '', loading, onEdit, onAdd }) {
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
  const total = shown.reduce((s, t) => s + (t.type === 'save' ? 0 : t.type === 'in' ? t.amountCents : -t.amountCents), 0)
  const clear = () => { setQ(''); setCat(''); setType('') }

  return (
    <div className="stack">
      <h1 className="pagetitle">Activity</h1>
      <label className="search">
        <Icon name="search" size={18} />
        <input type="search" placeholder="Search notes and categories" aria-label="Search transactions" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="filterbar">
        <div className="chips" role="group" aria-label="Type">
          {TYPES.map(([k, label]) => <button key={k} className="chip" aria-pressed={type === k} onClick={() => setType(k)}>{label}</button>)}
        </div>
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className="input">
          <option value="">Any category</option>
          {[...new Set([...categories, ...INCOME_CATEGORIES, ...(cat ? [cat] : [])])].map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {filtered && (
        <div className="resultline">
          <span>{shown.length} match{shown.length === 1 ? '' : 'es'} · <span className="num">{total < 0 ? '−' : '+'}{fmtCents(Math.abs(total))}</span></span>
          <button className="link" onClick={clear}>Clear</button>
        </div>
      )}
      {loading ? <Skeleton lines={5} />
        : shown.length ? <TransactionList items={shown} onEdit={onEdit} />
        : <div className="card">{filtered
            ? <Empty icon="search" title="No matches" text="Try another word or clear the filters." action="Clear filters" onAction={clear} />
            : <Empty icon="list" title="Nothing this month" text="Add what you spend or earn, or import a bank file in Settings." action="Add one" onAction={onAdd} />}</div>}
    </div>
  )
}
