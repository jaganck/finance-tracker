import { shiftMonth } from './format'
import { PAID_BACK } from './categories'

export const PALETTE = ['#2b4ab3', '#e0115f', '#f5a623', '#0d9488', '#8b5cf6', '#0ea5e9', '#65a30d', '#64748b', '#c2410c', '#be185d', '#0f766e', '#a16207']

// Stable colour per category, based on its place in the user's list.
export function colourFor(name, names) {
  const i = names.indexOf(name)
  if (i >= 0) return PALETTE[i % PALETTE.length]
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

// Spending per category for one month, biggest first (FT-22).
export function byCategory(items, names) {
  const map = {}
  let total = 0
  for (const t of items) {
    if (t.type !== 'out') continue
    map[t.category] = (map[t.category] || 0) + t.amountCents
    total += t.amountCents
  }
  const rows = Object.entries(map)
    .map(([name, cents]) => ({ name, cents, pct: total ? (cents / total) * 100 : 0, colour: colourFor(name, names) }))
    .sort((a, b) => b.cents - a.cents)
  return { rows, total }
}

// Income vs spending for each of the months from first to last (FT-23).
export function byMonth(items, first, last) {
  const months = []
  for (let m = first; m <= last; m = shiftMonth(m, 1)) months.push({ month: m, income: 0, spent: 0 })
  const idx = Object.fromEntries(months.map((m, i) => [m.month, i]))
  for (const t of items) {
    const i = idx[t.date.slice(0, 7)]
    if (i === undefined) continue
    if (t.type === 'save') continue
    if (t.type === 'in') t.category === PAID_BACK ? (months[i].spent -= t.amountCents) : (months[i].income += t.amountCents)
    else months[i].spent += t.amountCents
  }
  return months.map((m) => ({ ...m, saved: m.income - m.spent }))
}

// Running total of spending by day of month: index 0 = before day 1 (FT-24).
export function cumulative(items, month) {
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  const daily = Array(days + 1).fill(0)
  for (const t of items) if (t.type === 'out' && t.date.startsWith(month)) daily[+t.date.slice(8, 10)] += t.amountCents
  const out = [0]
  for (let d = 1; d <= days; d++) out.push(out[d - 1] + daily[d])
  return out
}
