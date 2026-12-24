import { FALLBACK_CATEGORY, FAMILY_CATEGORY, INCOME_CATEGORY, PAID_BACK, guessCategory } from './categories'

import { parseStatement } from './bankImport'

// Kept for older code paths: CommBank files go through the multi-bank reader now (FT-38).
export function parseCommBank(text) {
  const r = parseStatement(text, 'commbank.csv')
  return { rows: r.rows || [], bad: r.bad || 0, latest: r.latest || null }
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
  // Other banks (FT-38): drop card and payment type prefixes, value dates and card numbers.
  s = s.replace(/^(?:eftpos|visa|mastercard|debit card|card)(?: debit)? (?:purchase|payment)?\s*(?:card \d{4}\s*)?-?\s*/i, '')
  s = s.replace(/^withdrawal-(?:osko payment|online)\s*\d*\s*/i, '').replace(/^deposit-(?:osko payment|online)\s*\d*\s*/i, 'From ')
  s = s.replace(/\s*value date:?\s*\d{1,2}\/\d{1,2}\/\d{2,4}/i, '')
  s = s.replace(/\s+(?:xx|x{4}|\*{4})\d{4}\b/gi, '').replace(/\s+card \d{4}\b/gi, '')
  s = s.replace(/\s+(?:AU|AUS)$/, '')
  s = s.replace(/^Kanagasabapathy Cr Ref.*/i, 'Transfer from family')
  s = s.replace(/^The Trustee for KAHLOON ENTERPRISES TRUST$/i, 'Car rent · Kahloon')
  s = s.replace(/^Superior Rental.*/i, 'Car rental · Superior Rental')
  s = s.replace(/\s{2,}/g, ' ').trim()
  // ALL CAPS descriptions (NAB, Westpac, ANZ) read better in title case.
  if (s.length > 3 && raw === raw.toUpperCase() && /[A-Z]{3}/.test(raw)) {
    s = s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\b(Pty|Ltd)\b/g, (w) => w)
  }
  return s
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
    else if (/wages|salary|payroll|\bpay\b|uber b\.?v|didi mobility|western union|\bato\b|centrelink|interest|dividend/i.test(raw)) category = INCOME_CATEGORY
    else if (/refund|reversal|cashback/i.test(raw)) category = PAID_BACK
    else if (/^Fast Transfer from|^Transfer from|osko|payid|internet transfer|inter-bank credit|^deposit-/i.test(raw)) category = PAID_BACK // friends paying you back
    else if (guessCategory(raw)) category = PAID_BACK // money back from a shop you spend at
    return { category, clean, key, learned: false }
  }

  // PayID transfers: use the note you typed, e.g. "Rent", "Bills", "Lunch".
  const t = raw.match(/^Transfer to .+? from CommBank app ?(.*)$/i)
  const text = t ? (t[1] || '') : raw
  const category = guessCategory(text, names) || (names.includes(FALLBACK_CATEGORY) ? FALLBACK_CATEGORY : names[0])
  return { category, clean, key, learned: false }
}
