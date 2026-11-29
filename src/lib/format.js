const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' })

export const fmtCents = (cents) => money.format((cents || 0) / 100)

export const pad = (n) => String(n).padStart(2, '0')

export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const monthOf = (iso) => iso.slice(0, 7)

export function shiftMonth(month, by) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })
}

export function dayLabel(iso) {
  const today = todayIso()
  const d = new Date(iso + 'T00:00')
  const y = new Date(); y.setDate(y.getDate() - 1)
  const yesterday = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`
  if (iso === today) return 'Today'
  if (iso === yesterday) return 'Yesterday'
  return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })
}

// "12.50", "$1,200" or "12" -> cents. Returns NaN if it isn't a valid amount.
export function parseAmount(text) {
  const clean = String(text).replace(/[$,\s]/g, '')
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return NaN
  return Math.round(parseFloat(clean) * 100)
}
