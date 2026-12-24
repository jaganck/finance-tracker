// Reads bank statement exports from the major Australian banks (FT-38).
// CSV: finds the date, description, amount (or debit and credit) and balance columns from the
// header row, or from the values when there is no header (CommBank, ANZ, Bendigo).
// Also reads QIF and OFX, which most banks offer as well.
// Returns { rows: [{ date, raw, cents, balance }], bad, latest, bank, format } or, when the
// columns can't be worked out, { needsMapping: true, headers, sample, signature }.

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 }
const pad = (n) => String(n).padStart(2, '0')

// ---------- small readers ----------

export function splitCsvLine(line, sep = ',') {
  const out = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') q = false
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === sep) { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

// "$1,234.56", "-12.30", "(12.30)", "12.30 DR", "+5" -> cents. null if it isn't an amount.
export function parseMoney(s) {
  if (s == null) return null
  let t = String(s).trim()
  if (!t) return null
  let neg = false
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1) }
  if (/\s*DR$/i.test(t)) { neg = true; t = t.replace(/\s*DR$/i, '') }
  t = t.replace(/\s*CR$/i, '')
  t = t.replace(/AUD|\$|,|\s/gi, '')
  if (t.startsWith('-')) { neg = !neg; t = t.slice(1) } else if (t.startsWith('+')) t = t.slice(1)
  if (!/^\d*\.?\d+$/.test(t)) return null
  const cents = Math.round(parseFloat(t) * 100)
  return neg ? -cents : cents
}

// Many date styles; order says whether "5/11/2026" is day first (dmy, Australian) or month first (mdy).
export function parseDate(s, order = 'dmy') {
  if (!s) return null
  const t = String(s).trim()
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/) // 2026-11-05 or 2026-11-05T09:12:00+11:00
  if (m) return valid(+m[1], +m[2], +m[3])
  m = t.match(/^(\d{4})(\d{2})(\d{2})/) // 20261105 (OFX)
  if (m && t.length >= 8 && /^\d{8}/.test(t)) return valid(+m[1], +m[2], +m[3])
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:\s.*)?$/) // 05/11/2026, 5-11-26, 05.11.2026
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    return order === 'mdy' ? valid(y, +m[1], +m[2]) : valid(y, +m[2], +m[1])
  }
  m = t.match(/^(\d{1,2})[\s/-]([A-Za-z]{3,9})[\s/-](\d{2,4})$/) // 05-Nov-2026, 5 Nov 2026, 05 November 26
  const mon = m && MONTHS[m[2].slice(0, 3).toLowerCase()]
  if (mon) {
    const mo = mon
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    return valid(y, mo, +m[1])
  }
  m = t.match(/^([A-Za-z]{3,9})\s(\d{1,2}),?\s(\d{4})$/) // Nov 5, 2026
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return valid(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2])
  m = t.match(/^(\d{1,2})\/(\d{1,2})'(\d{2})$/) // QIF 5/11'26
  if (m) return order === 'mdy' ? valid(2000 + +m[3], +m[1], +m[2]) : valid(2000 + +m[3], +m[2], +m[1])
  return null
}

function valid(y, mo, d) {
  if (!(y > 1990 && y < 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null
  const dt = new Date(y, mo - 1, d)
  if (dt.getMonth() !== mo - 1) return null
  return `${y}-${pad(mo)}-${pad(d)}`
}

// Australian banks write day first, but check: if any first part is over 12 it's day first,
// if any second part is over 12 it must be month first.
function dateOrder(values) {
  let dmy = 0, mdy = 0
  for (const v of values) {
    const m = String(v).trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/)
    if (!m) continue
    if (+m[1] > 12) dmy++
    if (+m[2] > 12) mdy++
  }
  return mdy > dmy ? 'mdy' : 'dmy'
}

// ---------- CSV ----------

const ROLE_PATTERNS = {
  date: [/^(transaction )?date$/i, /^date posted$|^posted date$|^post(ed)? date$|^settled date$|^effective date$|^value date$|^processed date$|^transaction date$/i, /^time$/i, /date/i],
  amount: [/^amount$/i, /^total \(aud\)$|^amount \(aud\)$|^transaction amount$|^amount aud$/i, /^value$|^net amount$/i],
  debit: [/^debit( amount)?$|^withdrawals?( amount)?$|^money out$|^paid out$|^debits?$/i],
  credit: [/^credit( amount)?$|^deposits?( amount)?$|^money in$|^paid in$|^credits?$/i],
  balance: [/balance/i],
  desc: [/^description$|^transaction description$|^narrative$|^narration$|^transaction details$|^details$/i, /^summary$|^memo$|^particulars$|^transaction$/i],
  payee: [/^payee$|^merchant( name)?$|^name$/i],
}

function findRole(headers, role, taken) {
  for (const re of ROLE_PATTERNS[role]) {
    const i = headers.findIndex((h, idx) => !taken.has(idx) && re.test(h))
    if (i >= 0) return i
  }
  return -1
}

function mapFromHeaders(headers) {
  const taken = new Set()
  const pick = (role) => { const i = findRole(headers, role, taken); if (i >= 0) taken.add(i); return i }
  // Up has both "Time" and "Settled Date"; the settled date matches the bank's balance.
  const settled = headers.findIndex((h) => /^settled date$/i.test(h))
  const date = settled >= 0 ? (taken.add(settled), settled) : pick('date')
  const amount = pick('amount')
  const debit = amount < 0 ? pick('debit') : -1
  const credit = amount < 0 ? pick('credit') : -1
  const balance = pick('balance')
  const desc = pick('desc')
  const payee = pick('payee')
  if (date < 0 || (amount < 0 && debit < 0 && credit < 0) || (desc < 0 && payee < 0)) return null
  return { date, amount, debit, credit, balance, desc, payee, hasHeader: true }
}

const looksLikeHeader = (cells) =>
  cells.filter((c) => c && !parseDate(c) && parseMoney(c) == null).length >= Math.ceil(cells.length / 2) &&
  cells.some((c) => /date|amount|description|narrative|debit|credit|balance|details|time|payee/i.test(c))

// No header: guess from the values in the first rows.
function mapFromValues(rows) {
  const n = Math.max(...rows.map((r) => r.length))
  const score = Array.from({ length: n }, () => ({ date: 0, money: 0, neg: 0, text: 0 }))
  for (const r of rows.slice(0, 40)) {
    r.forEach((c, i) => {
      if (!c) return
      if (parseDate(c)) score[i].date++
      else if (parseMoney(c) != null) { score[i].money++; if (parseMoney(c) < 0) score[i].neg++ }
      else score[i].text++
    })
  }
  const rowsN = Math.min(rows.length, 40)
  const date = score.findIndex((s) => s.date >= rowsN * 0.8)
  const moneyCols = score.map((s, i) => ({ ...s, i })).filter((s) => s.money >= rowsN * 0.6 && s.i !== date)
  const textCols = score.map((s, i) => ({ ...s, i })).filter((s) => s.text >= rowsN * 0.6 && s.i !== date)
  if (date < 0 || !moneyCols.length || !textCols.length) return null
  // The amount column has minus signs; the balance is usually the last money column.
  const amountCol = moneyCols.find((s) => s.neg > 0) || moneyCols[0]
  const balanceCol = moneyCols.filter((s) => s.i !== amountCol.i).pop()
  const desc = textCols.sort((a, b) => b.text - a.text)[0].i
  return { date, amount: amountCol.i, debit: -1, credit: -1, balance: balanceCol ? balanceCol.i : -1, desc, payee: -1, hasHeader: false }
}

// Friendly name for the bank, from the header row or layout.
export function detectBank(headers, map, colCount) {
  const h = headers.map((x) => x.toLowerCase())
  const has = (s) => h.some((x) => x === s)
  const hasLike = (re) => h.some((x) => re.test(x))
  if (!map?.hasHeader) {
    if (colCount === 4) return 'CommBank'
    if (colCount === 3) return 'ANZ or Bendigo'
    return 'Bank'
  }
  if (hasLike(/round up/)) return 'Up'
  if (has('bank account') && has('narrative')) return 'Westpac'
  if (has('transaction id') && has('transaction type')) return 'NAB'
  if (has('account name') && hasLike(/cheque\/reference/)) return 'Macquarie'
  if (has('product') && has('subcategory')) return 'Macquarie'
  if (hasLike(/^bsb/) && hasLike(/^cheque/)) return 'Bankwest'
  if (has('summary') && has('balance')) return 'Suncorp'
  if (has('account') && has('debit') && has('credit') && !has('balance')) return 'BOQ'
  if (has('description') && has('credit') && has('debit') && has('balance')) return h.indexOf('credit') < h.indexOf('debit') ? 'ING' : 'St.George'
  if (has('transaction date') && has('description') && has('amount')) return 'CommBank'
  return 'Bank'
}

// Signature of a header row, used to remember a layout you picked by hand.
export const layoutSignature = (headers) => headers.map((x) => x.toLowerCase().replace(/\s+/g, ' ').trim()).join('|')

function rowsFromCsv(text, layouts = {}) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (!lines.length) return { rows: [], bad: 0 }
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ','
  let cells = lines.map((l) => splitCsvLine(l, sep))
  // Some exports put an account name or title line above the header: skip to the header if there is one.
  const plainText = (c) => c.every((x) => !parseDate(x) && parseMoney(x) == null)
  let headerAt = cells.findIndex((c, i) => i < 10 && c.length >= 3 && looksLikeHeader(c))
  // A header with words we don't know (e.g. "When, What, How much"): a text-only first row above dated rows.
  if (headerAt < 0 && cells.length > 1 && cells[0].length >= 3 && plainText(cells[0]) && cells[1].some((x) => parseDate(x))) headerAt = 0
  let headers = []
  let map = null
  if (headerAt >= 0) {
    headers = cells[headerAt]
    cells = cells.slice(headerAt + 1)
    const saved = layouts[layoutSignature(headers)]
    map = saved ? { ...saved, hasHeader: true } : mapFromHeaders(headers)
  } else {
    map = layouts[''] ? { ...layouts[''], hasHeader: false } : mapFromValues(cells)
  }
  if (!map) {
    const guess = mapFromValues(cells)
    return {
      needsMapping: true,
      headers: headers.length ? headers : (cells[0] || []).map((_, i) => `Column ${i + 1}`),
      sample: cells.slice(0, 5),
      signature: layoutSignature(headers),
      guess: guess ? { ...guess, spendPositive: false } : null,
    }
  }
  const order = dateOrder(cells.map((c) => c[map.date]))
  const rows = []
  let bad = 0
  for (const c of cells) {
    if (c.every((x) => !x)) continue
    const date = parseDate(c[map.date], order)
    let cents = null
    if (map.amount >= 0) {
      cents = parseMoney(c[map.amount])
      if (cents != null && map.spendPositive) cents = -cents
    } else {
      const d = parseMoney(c[map.debit]), cr = parseMoney(c[map.credit])
      if (d != null && d !== 0) cents = -Math.abs(d)
      else if (cr != null && cr !== 0) cents = Math.abs(cr)
      else if (d === 0 || cr === 0) cents = 0
    }
    const parts = []
    if (map.payee >= 0 && c[map.payee]) parts.push(c[map.payee])
    if (map.desc >= 0 && c[map.desc] && c[map.desc] !== c[map.payee]) parts.push(c[map.desc])
    const raw = parts.join(' ').replace(/\s+/g, ' ').trim()
    if (!date || cents == null || !raw) { bad++; continue }
    if (!cents) continue
    const balance = map.balance >= 0 ? parseMoney(c[map.balance]) : null
    rows.push({ date, raw, cents, balance })
  }
  return { rows, bad, bank: detectBank(headers, map, cells[0]?.length || 0), format: 'CSV' }
}

// ---------- QIF ----------

function rowsFromQif(text) {
  const rows = []
  let bad = 0, cur = {}
  const lines = text.split(/\r?\n/)
  const dates = lines.filter((l) => l.startsWith('D')).map((l) => l.slice(1))
  const order = dateOrder(dates)
  for (const line of lines) {
    const code = line[0], val = line.slice(1).trim()
    if (code === '!') continue
    if (code === 'D') cur.date = parseDate(val, order)
    else if (code === 'T' || code === 'U') cur.cents = parseMoney(val)
    else if (code === 'P') cur.payee = val
    else if (code === 'M') cur.memo = val
    else if (code === '^') {
      const raw = [cur.payee, cur.memo && cur.memo !== cur.payee ? cur.memo : ''].filter(Boolean).join(' ').trim()
      if (cur.date && cur.cents && raw) rows.push({ date: cur.date, raw, cents: cur.cents, balance: null })
      else if (cur.date || cur.cents) bad++
      cur = {}
    }
  }
  return { rows, bad, bank: 'QIF file', format: 'QIF' }
}

// ---------- OFX / QFX / QBO ----------

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))
  return m ? m[1].trim() : ''
}

function rowsFromOfx(text) {
  const rows = []
  let bad = 0
  const blocks = text.split(/<STMTTRN>/i).slice(1)
  for (const b of blocks) {
    const body = b.split(/<\/STMTTRN>/i)[0]
    const date = parseDate(tag(body, 'DTPOSTED'))
    const cents = parseMoney(tag(body, 'TRNAMT'))
    const name = tag(body, 'NAME'), memo = tag(body, 'MEMO')
    const raw = [name, memo && memo !== name ? memo : ''].filter(Boolean).join(' ').replace(/&amp;/g, '&').trim()
    if (date && cents && raw) rows.push({ date, raw, cents, balance: null })
    else bad++
  }
  let latest = null
  const led = text.match(/<LEDGERBAL>([\s\S]*?)(<\/LEDGERBAL>|<AVAILBAL>|$)/i)
  if (led) {
    const cents = parseMoney(tag(led[1], 'BALAMT')), date = parseDate(tag(led[1], 'DTASOF'))
    if (cents != null && date) latest = { date, cents }
  }
  const org = tag(text, 'ORG')
  return { rows, bad, latest, bank: org || 'OFX file', format: 'OFX' }
}

// ---------- shared ----------

// Balance after the newest transaction. Most banks list newest first; if a file is
// oldest first, the last line of the newest day wins.
export function latestBalance(rows) {
  const withBal = rows.filter((r) => r.balance != null)
  if (!withBal.length) return null
  const newestFirst = withBal[0].date >= withBal[withBal.length - 1].date
  const maxDate = withBal.reduce((m, r) => (r.date > m ? r.date : m), withBal[0].date)
  const sameDay = withBal.filter((r) => r.date === maxDate)
  const row = newestFirst ? sameDay[0] : sameDay[sameDay.length - 1]
  return { date: row.date, cents: row.balance }
}

// Same date, amount and description can appear twice on one day (two coffees).
// Number them so importing the same file again skips exactly the same lines.
function addImportKeys(rows) {
  const seen = {}
  for (const r of rows) {
    const base = `${r.date}|${r.cents}|${r.raw}`
    seen[base] = (seen[base] || 0) + 1
    r.importKey = `${base}|${seen[base]}`
  }
  return rows
}

export function detectFormat(text, fileName = '') {
  const head = text.slice(0, 2000)
  if (/<OFX>|OFXHEADER|<STMTTRN>/i.test(head) || /\.(ofx|qfx|qbo)$/i.test(fileName)) return 'OFX'
  if (/^\s*!Type:/im.test(head) || /\.qif$/i.test(fileName)) return 'QIF'
  return 'CSV'
}

// layouts: { [signature]: { date, amount, debit, credit, balance, desc, payee, spendPositive } } picked by hand.
export function parseStatement(text, fileName = '', layouts = {}) {
  const format = detectFormat(text, fileName)
  const res = format === 'OFX' ? rowsFromOfx(text) : format === 'QIF' ? rowsFromQif(text) : rowsFromCsv(text, layouts)
  if (res.needsMapping) return res
  addImportKeys(res.rows)
  return { ...res, latest: res.latest ?? latestBalance(res.rows) }
}

// Turns a hand-picked mapping into rows (the "pick the columns" screen). signature comes
// from the needsMapping result, so the same layout is found again next time.
export function parseWithLayout(text, layout, signature) {
  return parseStatement(text, 'file.csv', { [signature]: layout })
}
