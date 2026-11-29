import { useMemo, useState } from 'react'
import { INCOME_CATEGORIES } from '../lib/categories'
import { parseCommBank } from '../lib/commbank'
import { dayLabel, fmtCents } from '../lib/format'
import { buildPreview, importRows, saveRules } from '../lib/importer'
import { saveBalanceIfNewer } from '../lib/settings'

const STATUS = {
  imported: 'Already imported',
  bill: 'Matches your bill',
  manual: 'Looks like one you added',
}

// Import a CommBank CSV: choose file, check the preview, import (FT-28 to FT-31).
export default function ImportPanel({ uid, categories, rules, balance, notify }) {
  const [rows, setRows] = useState(null)
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [show, setShow] = useState('new') // new | other | skipped | all
  const [learned, setLearned] = useState({})
  const [latest, setLatest] = useState(null)

  async function choose(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErr(''); setBusy('Reading file…'); setFileName(file.name)
    try {
      const { rows: parsed, bad, latest: bal } = parseCommBank(await file.text())
      setLatest(bal)
      if (!parsed.length) throw new Error('No transactions found. Make sure it is the CSV export from NetBank.')
      setRows(await buildPreview(uid, parsed, categories, rules))
      setShow('new')
      setLearned({})
      if (bad) notify(`${bad} line${bad === 1 ? '' : 's'} couldn't be read and were left out`)
    } catch (ex) {
      setErr(ex.message || 'Could not read that file')
      setRows(null)
    }
    setBusy('')
  }

  // Changing one line's category changes every line from the same merchant, and is remembered.
  function setCategory(row, category) {
    setRows((rs) => rs.map((r) => (r.key === row.key && r.type === row.type && r.include ? { ...r, category } : r.i === row.i ? { ...r, category } : r)))
    setLearned((l) => ({ ...l, [row.key]: category }))
  }

  const toggle = (row) => setRows((rs) => rs.map((r) => (r.i === row.i ? { ...r, include: !r.include } : r)))

  async function doImport() {
    setBusy('Importing…')
    try {
      const n = counts.include ? await importRows(uid, rows) : 0
      if (Object.keys(learned).length) await saveRules(uid, learned)
      const updated = await saveBalanceIfNewer(uid, balance, latest)
      notify(n
        ? `Imported ${n} transaction${n === 1 ? '' : 's'}${updated ? `, balance now ${fmtCents(latest.cents)}` : ''}`
        : updated ? `Bank balance saved: ${fmtCents(latest.cents)}` : 'Nothing new to import, and your saved balance is already newer')
      setRows(null)
    } catch {
      setErr('Import stopped part way. Run it again: lines already imported will be skipped.')
    }
    setBusy('')
  }

  const counts = useMemo(() => {
    if (!rows) return null
    const c = { include: 0, other: 0, skipped: 0, inCents: 0, outCents: 0 }
    for (const r of rows) {
      if (r.include) {
        c.include++
        r.type === 'in' ? (c.inCents += r.amountCents) : (c.outCents += r.amountCents)
        if (r.category === 'Other') c.other++
      } else c.skipped++
    }
    return c
  }, [rows])

  const visible = useMemo(() => {
    if (!rows) return []
    if (show === 'new') return rows.filter((r) => r.include)
    if (show === 'other') return rows.filter((r) => r.include && r.category === 'Other')
    if (show === 'skipped') return rows.filter((r) => !r.include)
    return rows
  }, [rows, show])

  const dates = rows?.map((r) => r.date).sort()

  return (
    <div className="card" id="import">
      <h2>Import from CommBank</h2>
      {!rows && (
        <>
          <p className="muted small">
            On your laptop, log in to NetBank, open your account, click <b>Export</b> and choose <b>CSV</b>. Then pick that file here.
            Lines you've already imported are skipped, so it's safe to import overlapping dates.
          </p>
          <label className="filepick">
            <input type="file" accept=".csv,text/csv" onChange={choose} disabled={!!busy} />
            <span className="primary-like">{busy || 'Choose CSV file'}</span>
          </label>
        </>
      )}
      {err && <p className="error">{err}</p>}

      {rows && (
        <>
          <p className="small">
            <b>{fileName}</b>: {rows.length} lines from {dayLabel(dates[0])} to {dayLabel(dates[dates.length - 1])}.
            {' '}Importing <b>{counts.include}</b> ({fmtCents(counts.inCents)} in, {fmtCents(counts.outCents)} out)
            {counts.skipped > 0 && <>, skipping {counts.skipped}</>}.
            {latest && <> Bank balance on {dayLabel(latest.date)}: <b>{fmtCents(latest.cents)}</b>.</>}
          </p>
          <div className="seg small-seg wide" role="tablist">
            {[['new', `To import (${counts.include})`], ['other', `Other (${counts.other})`], ['skipped', `Skipped (${counts.skipped})`]].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={show === k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>{l}</button>
            ))}
          </div>
          {show === 'other' && counts.other > 0 && <p className="muted small">Pick a category for these. Each choice applies to the same merchant and is remembered next time.</p>}
          <ul className="preview">
            {visible.slice(0, 400).map((r) => (
              <li key={r.i} className={r.include ? '' : 'off'}>
                <input type="checkbox" checked={r.include} onChange={() => toggle(r)} aria-label={`Import ${r.clean}`} />
                <span className="pmain">
                  <span className="note">{r.clean}</span>
                  <span className="chip">{dayLabel(r.date)}{r.status !== 'new' && <> · <em>{STATUS[r.status]}{r.match?.note ? `: ${r.match.note}` : ''}</em></>}</span>
                </span>
                <span className={'amt' + (r.type === 'in' ? ' in' : '')}>{r.type === 'in' ? '+' : '−'}{fmtCents(r.amountCents)}</span>
                <select value={r.category} onChange={(e) => setCategory(r, e.target.value)} aria-label={`Category for ${r.clean}`}>
                  {(r.type === 'in' ? INCOME_CATEGORIES : categories.includes(r.category) ? categories : [...categories, r.category]).map((c) => <option key={c}>{c}</option>)}
                </select>
              </li>
            ))}
          </ul>
          {visible.length > 400 && <p className="muted small">Showing the first 400 of {visible.length}. All {visible.length} will be imported.</p>}
          {!visible.length && <p className="empty">Nothing here.</p>}
          <div className="row-btns sticky-actions">
            <button className="primary inline" disabled={!!busy || (!counts.include && !latest)} onClick={doImport}>
              {busy || (counts.include ? `Import ${counts.include}` : 'Save balance')}
            </button>
            <button className="link" onClick={() => setRows(null)} disabled={!!busy}>Cancel</button>
          </div>
        </>
      )}
    </div>
  )
}
