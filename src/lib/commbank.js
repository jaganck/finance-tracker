import { FALLBACK_CATEGORY, FAMILY_CATEGORY, INCOME_CATEGORY, PAID_BACK, guessCategory } from './categories'

// Reads a CommBank NetBank CSV export (FT-28).
// Works with "Transaction Date, Description, Amount, Balance" (with or without a header)
// and the older "Date, Amount, Description, Balance" layout.

function splitCsvLine(line) {
  const out = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') q = false
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

const isAmount = (s) => /^[+-]?\$?[\d,]*\.?\d+$/.test(s.replace(/\s/g, ''))
const toCents = (s) => Math.round(parseFloat(s.replace(/[$,\s]/g, '')) * 100)

function toIso(d) {
  let m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (m) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3]
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? d : null
}

export function parseCommBank(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  const rows = []
  let bad = 0
  for (const line of lines) {
    const c = splitCsvLine(line)
    if (c.length < 3) { bad++; continue }
    if (/date/i.test(c[0]) && !toIso(c[0])) continue // header
    const date = toIso(c[0])
    let amount, desc
    if (isAmount(c[2] || '') && !isAmount(c[1])) { desc = c[1]; amount = c[2] } // date, desc, amount, balance
    else if (isAmount(c[1])) { amount = c[1]; desc = c[2] } // date, amount, desc, balance
    const balance = c[3] && isAmount(c[3]) ? toCents(c[3]) : null
    if (!date || amount == null || !desc) { bad++; continue }
    const cents = toCents(amount)
    if (!cents) continue
    rows.push({ date, raw: desc, cents, balance })
  }
  // Same date, amount and description can appear twice on one day (two coffees).
  // Number them so re-importing the same file skips exactly the same lines.
  const seen = {}
  for (const r of rows) {
    const base = `${r.date}|${r.cents}|${r.raw}`
    seen[base] = (seen[base] || 0) + 1
    r.importKey = `${base}|${seen[base]}`
  }
  return { rows, bad, latest: latestBalance(rows) }
}

// Balance after the newest transaction in the file (FT-36).
// CommBank lists newest first; if a file is oldest first, the last line of the newest day wins.
function latestBalance(rows) {
  const withBal = rows.filter((r) => r.balance != null)
  if (!withBal.length) return null
  const newestFirst = withBal[0].date >= withBal[withBal.length - 1].date
  const maxDate = withBal.reduce((m, r) => (r.date > m ? r.date : m), withBal[0].date)
  const sameDay = withBal.filter((r) => r.date === maxDate)
  const row = newestFirst ? sameDay[0] : sameDay[sameDay.length - 1]
  return { date: row.date, cents: row.balance }
}

// Tidy description for display, e.g. "Transfer to Shweta Kumar · Palak Paneer".
export function cleanDescription(raw) {
  let s = raw
  let m = s.match(/^Transfer to (.+?) (?:PayID Phone )?from CommBank app ?(.*)$/i)
  if (m) return m[2] ? `Transfer to ${m[1]} · ${m[2]}` : `Transfer to ${m[1]}`
  m = s.match(/^Fast Transfer from (.+?) (?:To PayID Phone|Credit to Account|to PayID) ?(.*)$/i) || s.match(/^Fast Transfer from (\S+(?: \S+)?) (.*)$/i)
  if (m) {
    const note = /\/|\d{6,}/.test(m[2]) ? '' : m[2] // drop payment reference codes
    return note ? `From ${m[1]} · ${note}` : `From ${m[1]}`
  }
  m = s.match(/^Direct Credit \d+ (.+?)(?: [A-Za-z0-9]{10,}.*)?$/i)
  if (m) s = m[1]
  s = s.replace(/^Direct Debit \d+ /i, '')
  s = s.replace(/ Card xx\d{4}.*$/i, '')
  s = s.replace(/ \(via [A-Za-z]+\)/i, '')
  s = s.replace(/ (?:Vi|Ql|Ns|AU) Aus\b/gi, '').replace(/ AU Aus\b/gi, '').replace(/ Aus$/i, '')
  s = s.replace(/^Kanagasabapathy Cr Ref.*/i, 'Transfer from family')
  s = s.replace(/^The Trustee for KAHLOON ENTERPRISES TRUST$/i, 'Car rent · Kahloon')
  s = s.replace(/^Superior Rental.*/i, 'Car rental · Superior Rental')
  return s.replace(/\s{2,}/g, ' ').trim()
}

// Key used to remember a category for a merchant (FT-30): drops shop locations and numbers.
export function merchantKey(clean) {
  return clean
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/\b\d+\b/g, '')
    .replace(/[^a-z&' ·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Picks a category for one bank line (FT-29). Learned rules win over built in ones.
export function categorise(raw, cents, names, learned = {}) {
  const clean = cleanDescription(raw)
  const key = merchantKey(clean)
  if (learned[key] && (names.includes(learned[key]) || learned[key] === PAID_BACK || learned[key] === FAMILY_CATEGORY || learned[key] === INCOME_CATEGORY)) {
    return { category: learned[key], clean, key, learned: true }
  }

  if (cents > 0) {
    let category = INCOME_CATEGORY
    if (/^Kanagasabapathy Cr Ref/i.test(raw)) category = FAMILY_CATEGORY
    else if (/wages|salary|payroll|uber b\.?v|didi mobility|western union|\bato\b|centrelink/i.test(raw)) category = INCOME_CATEGORY
    else if (/^Fast Transfer from|^Transfer from/i.test(raw)) category = PAID_BACK // friends paying you back
    else if (!/^Direct Credit|^Deposit/i.test(raw)) category = PAID_BACK // refund from a shop
    return { category, clean, key, learned: false }
  }

  // PayID transfers: use the note you typed, e.g. "Rent", "Bills", "Lunch".
  const t = raw.match(/^Transfer to .+? from CommBank app ?(.*)$/i)
  const text = t ? (t[1] || '') : raw
  const category = guessCategory(text, names) || (names.includes(FALLBACK_CATEGORY) ? FALLBACK_CATEGORY : names[0])
  return { category, clean, key, learned: false }
}
