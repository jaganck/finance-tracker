import { shiftMonth } from './format'
import { PAID_BACK } from './categories'

// First colour follows the theme (ink on Paper, lime on Night); the rest read well on both (FT-37).
export const PALETTE = ['var(--c1)', '#7AA7FF', '#E8A33D', '#3FB68B', '#C07BE0', '#F2766B', '#5BC0DE', '#A3A86A', '#B08968', '#8E9AAF', '#E27396', '#6C8EAD']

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
