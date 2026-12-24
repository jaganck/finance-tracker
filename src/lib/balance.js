// End-of-day bank balance for each day of a month, from the last saved balance (FT-36, FT-37).
// balance: { cents, date }. monthItems: that month's transactions. after: everything after balance.date.
// Returns [] when the saved balance is newer than the month (we can't work backwards without those days).
const net = (t) => (t.type === 'save' ? 0 : t.type === 'in' ? t.amountCents : -t.amountCents)

export function balanceSeries(balance, monthItems, after, month, upto) {
  if (!balance) return []
  const last = `${month}-31`
  if (balance.date > last) return []
  const out = []
  for (let d = 1; d <= upto; d++) {
    const day = `${month}-${String(d).padStart(2, '0')}`
    let v = balance.cents
    if (day <= balance.date) {
      for (const t of monthItems) if (t.date > day && t.date <= balance.date) v -= net(t)
    } else {
      for (const t of after) if (t.date > balance.date && t.date <= day) v += net(t)
    }
    out.push(v)
  }
  return out
}
