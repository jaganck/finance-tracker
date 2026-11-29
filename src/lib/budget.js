// Rough monthly income from the lowest normal pay (FT-21).
export function plannedMonthly(basePay) {
  const per = basePay.frequency === 'weekly' ? 52 : 26
  return Math.round((basePay.amountCents * per) / 12)
}

// Safe to spend (FT-20, FT-21): income minus spent, minus bills still due this month and money put into goals.
export function safeToSpend({ income, spent, saved = 0 }, basePay, billsDue = 0) {
  const planned = basePay.enabled && basePay.amountCents > 0 ? plannedMonthly(basePay) : null
  const base = planned ?? income
  return { amount: base - spent - billsDue - saved, planned, gap: planned != null ? income - planned : 0, billsDue, saved }
}
