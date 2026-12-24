import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import Sheet from './Sheet'
import Icon from './Icon'
import { CloseBtn } from './GoalsCard'
import { INCOME_CATEGORIES } from '../lib/categories'
import { parseStatement, parseWithLayout } from '../lib/bankImport'
import { dayLabel, fmtCents } from '../lib/format'
import { buildPreview, importRows, saveRules } from '../lib/importer'
import { layoutsMap, saveBalanceIfNewer, saveLayout } from '../lib/settings'

const STATUS = {
  imported: 'Already imported',
  bill: 'Matches your bill',
  manual: 'Looks like one you added',
}

const HOW = [
  ['CommBank', 'NetBank on a laptop: open the account, Export, choose CSV.'],
  ['ANZ', 'Internet Banking: Transactions, Download, choose CSV or OFX.'],
  ['Westpac / St.George / BankSA / Bank of Melbourne', 'Online banking: Transactions, Export, choose CSV or QIF.'],
  ['NAB', 'Internet Banking: Transaction history, Export, choose CSV.'],
  ['ING / Macquarie / Bankwest / Suncorp / BOQ / Bendigo', 'Look for Export or Download on the transactions page and pick CSV.'],
  ['Up', 'In the app: profile, Data export, CSV.'],
]

// Import a statement from any major Australian bank (FT-28 to FT-31, FT-38).
// CSV, QIF and OFX. If the columns can't be worked out, you pick them once and it's remembered.
export default function ImportPanel({ uid, categories, rules, balance, layouts, notify }) {
  const [rows, setRows] = useState(null)
  const [file, setFile] = useState(null) // { name, text, bank, format }
  const [mapping, setMapping] = useState(null) // needsMapping result
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [show, setShow] = useState('new')
  const [learned, setLearned] = useState({})
  const [latest, setLatest] = useState(null)
  const [help, setHelp] = useState(false)

  async function openPreview(res, name, text) {
    setLatest(res.latest || null)
    if (!res.rows.length) throw new Error("No transactions found in that file. Check it's a transaction export (CSV, QIF or OFX).")
    setFile({ name, text, bank: res.bank, format: res.format })
    setRows(await buildPreview(uid, res.rows, categories, rules))
    setShow('new')
    setLearned({})
    if (res.bad) notify(`${res.bad} line${res.bad === 1 ? '' : 's'} couldn't be read and were left out`)
  }

  async function choose(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr(''); setBusy('Reading file…')
    try {
      const text = await f.text()
      const res = parseStatement(text, f.name, layoutsMap(layouts))
      if (res.needsMapping) { setMapping({ ...res, name: f.name, text }); setBusy(''); return }
      await openPreview(res, f.name, text)
    } catch (ex) {
      setErr(ex.message || 'Could not read that file')
      setRows(null)
    }
    setBusy('')
  }

  async function mapped(layout) {
    const { text, name, signature } = mapping
    setMapping(null); setBusy('Reading file…'); setErr('')
    try {
      const res = parseWithLayout(text, layout, signature)
      if (res.needsMapping || !res.rows.length) throw new Error("Those columns didn't give any transactions. Try again and check the date and amount columns.")
      saveLayout(uid, layouts, signature, layout).catch(() => {})
      await openPreview(res, name, text)
    } catch (ex) {
      setErr(ex.message || 'Could not read that file')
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
      const n = counts.include ? await importRows(uid, rows, file?.bank || 'bank') : 0
      if (Object.keys(learned).length) await saveRules(uid, learned)
      const updated = await saveBalanceIfNewer(uid, balance, latest)
      notify(n
        ? `Imported ${n} transaction${n === 1 ? '' : 's'}${updated ? `, balance now ${fmtCents(latest.cents)}` : ''}`
        : updated ? `Bank balance saved: ${fmtCents(latest.cents)}` : 'Nothing new to import, and your saved balance is already newer')
      setRows(null); setFile(null)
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
    <>
      <div className="group-title" id="import">Import from your bank</div>
      <div className="group">
        <div className="inset stack" style={{ gap: 12 }}>
          {!rows && (
            <>
              <p className="small">Works with CommBank, ANZ, Westpac, NAB, ING, Macquarie, St.George, Bankwest, Suncorp, BOQ, Bendigo and Up. Download a CSV, QIF or OFX file from your bank and pick it here. Lines you've already imported are skipped.</p>
              <label className="filepick">
                <input type="file" accept=".csv,.qif,.ofx,.qfx,.qbo,text/csv" onChange={choose} disabled={!!busy} aria-label="Choose bank file" />
                <span className="btn full"><Icon name="upload" size={18} />{busy || 'Choose bank file'}</span>
              </label>
              <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setHelp(!help)} aria-expanded={help}>{help ? 'Hide' : 'Where do I find the file?'}</button>
              {help && (
                <ul className="rows">
                  {HOW.map(([b, how]) => <li key={b}><div className="row" style={{ cursor: 'default' }}><span className="rmain"><span className="rt">{b}</span><span className="small" style={{ whiteSpace: 'normal' }}>{how}</span></span></div></li>)}
                </ul>
              )}
            </>
          )}
          {err && <p className="error">{err}</p>}

          {rows && (
            <>
              <div className="goal-row"><span className="badge">{file.bank} · {file.format}</span><button className="link" onClick={() => { setRows(null); setFile(null) }} disabled={!!busy}>Cancel</button></div>
              <p className="small">
                <b style={{ color: 'var(--ink)' }}>{file.name}</b>: {rows.length} lines from {dayLabel(dates[0])} to {dayLabel(dates[dates.length - 1])}.
                {' '}Importing <b style={{ color: 'var(--ink)' }}>{counts.include}</b> ({fmtCents(counts.inCents)} in, {fmtCents(counts.outCents)} out)
                {counts.skipped > 0 && <>, skipping {counts.skipped}</>}.
                {latest && <> Bank balance on {dayLabel(latest.date)}: <b style={{ color: 'var(--ink)' }}>{fmtCents(latest.cents)}</b>.</>}
              </p>
              <div className="seg" role="tablist">
                {[['new', `To import ${counts.include}`], ['other', `Other ${counts.other}`], ['skipped', `Skipped ${counts.skipped}`]].map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={show === k} onClick={() => setShow(k)}>{l}</button>
                ))}
              </div>
              {show === 'other' && counts.other > 0 && <p className="small">Pick a category for these. Each choice applies to the same merchant and is remembered next time.</p>}
              <ul className="preview">
                {visible.slice(0, 400).map((r) => (
                  <li key={r.i} className={r.include ? '' : 'off'}>
                    <input type="checkbox" checked={r.include} onChange={() => toggle(r)} aria-label={`Import ${r.clean}`} />
                    <span className="rmain">
                      <span className="rt">{r.clean}</span>
                      <span className="rs">{dayLabel(r.date)}{r.status !== 'new' && <> · <em>{STATUS[r.status]}{r.match?.note ? `: ${r.match.note}` : ''}</em></>}</span>
                    </span>
                    <span className={'amt num' + (r.type === 'in' ? ' in' : '')}>{r.type === 'in' ? '+' : '−'}{fmtCents(r.amountCents)}</span>
                    <select className="input" value={r.category} onChange={(e) => setCategory(r, e.target.value)} aria-label={`Category for ${r.clean}`}>
                      {(r.type === 'in' ? INCOME_CATEGORIES : categories.includes(r.category) ? categories : [...categories, r.category]).map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
              {visible.length > 400 && <p className="small">Showing the first 400 of {visible.length}. All {visible.length} will be imported.</p>}
              {!visible.length && <p className="small" style={{ textAlign: 'center', padding: 12 }}>Nothing here.</p>}
              <div className="sticky-actions">
                <button className="btn green full" disabled={!!busy || (!counts.include && !latest)} onClick={doImport}>
                  {busy || (counts.include ? `Import ${counts.include}` : 'Save balance')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <AnimatePresence>
        {mapping && <MappingSheet key="map" mapping={mapping} onDone={mapped} onClose={() => setMapping(null)} />}
      </AnimatePresence>
    </>
  )
}

// "Pick the columns" for a file we couldn't read by itself (FT-38).
function MappingSheet({ mapping, onDone, onClose }) {
  const { headers, sample, guess } = mapping
  const g = guess || {}
  const [date, setDate] = useState(g.date ?? -1)
  const [desc, setDesc] = useState(g.desc ?? -1)
  const [split, setSplit] = useState(false)
  const [amount, setAmount] = useState(g.amount ?? -1)
  const [debit, setDebit] = useState(-1)
  const [credit, setCredit] = useState(-1)
  const [balance, setBalance] = useState(g.balance ?? -1)
  const [spendPositive, setSpendPositive] = useState(false)
  const [err, setErr] = useState('')

  // Guess the sign: if the amount column is mostly positive, spending is probably shown as positive.
  const looksPositive = useMemo(() => {
    if (amount < 0) return false
    const vals = sample.map((r) => r[amount]).filter(Boolean)
    return vals.length > 0 && vals.every((v) => !String(v).trim().startsWith('-') && !/\(|DR/i.test(v))
  }, [amount, sample])

  function submit(e) {
    e.preventDefault()
    if (date < 0) return setErr('Pick the date column')
    if (desc < 0) return setErr('Pick the description column')
    if (!split && amount < 0) return setErr('Pick the amount column')
    if (split && debit < 0 && credit < 0) return setErr('Pick the money out and money in columns')
    onDone({
      date, desc, payee: -1, balance,
      amount: split ? -1 : amount, debit: split ? debit : -1, credit: split ? credit : -1,
      spendPositive: !split && spendPositive, hasHeader: Boolean(mapping.signature),
    })
  }

  return (
    <Sheet as="form" label="Pick the columns" onClose={onClose} onSubmit={submit}>
      {({ startDrag }) => (
        <>
          <div className="sheet-head" onPointerDown={startDrag}><h2>Pick the columns</h2><CloseBtn onClose={onClose} /></div>
          <p className="small">We couldn't tell which column is which in <b style={{ color: 'var(--ink)' }}>{mapping.name}</b>. Pick them once and files like this import by themselves next time.</p>
          <div className="samplebox">
            <table>
              <thead><tr>{headers.map((h, i) => <th key={i}>{h || `Column ${i + 1}`}</th>)}</tr></thead>
              <tbody>{sample.slice(0, 3).map((r, i) => <tr key={i}>{headers.map((_, j) => <td key={j}>{r[j]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="two">
            <Col headers={headers} sample={sample} label="Date" value={date} onChange={setDate} />
            <Col headers={headers} sample={sample} label="Description" value={desc} onChange={setDesc} />
          </div>
          <div className="seg" role="radiogroup" aria-label="Amount columns">
            <button type="button" role="radio" aria-checked={!split} onClick={() => setSplit(false)}>One amount column</button>
            <button type="button" role="radio" aria-checked={split} onClick={() => setSplit(true)}>Money in and out</button>
          </div>
          {split ? (
            <div className="two">
              <Col headers={headers} sample={sample} label="Money out" value={debit} onChange={setDebit} />
              <Col headers={headers} sample={sample} label="Money in" value={credit} onChange={setCredit} />
            </div>
          ) : (
            <>
              <Col headers={headers} sample={sample} label="Amount" value={amount} onChange={setAmount} />
              <label className="toggle">
                <span>Spending is shown as a positive number{looksPositive && !spendPositive ? <span className="guess"> · looks like it</span> : ''}</span>
                <input type="checkbox" checked={spendPositive} onChange={(e) => setSpendPositive(e.target.checked)} />
              </label>
            </>
          )}
          <Col headers={headers} sample={sample} label="Balance (optional)" value={balance} onChange={setBalance} optional />
          {err && <p className="error">{err}</p>}
          <button className="btn full">Read the file</button>
        </>
      )}
    </Sheet>
  )
}

function Col({ label, value, onChange, optional, headers, sample }) {
  return (
    <label className="field">{label}
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        <option value={-1}>{optional ? 'None' : 'Pick a column'}</option>
        {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}{sample[0]?.[i] ? ` (e.g. ${String(sample[0][i]).slice(0, 24)})` : ''}</option>)}
      </select>
    </label>
  )
}
