// Rough monthly income from the lowest normal pay (FT-21).
export function plannedMonthly(basePay) {
  const per = basePay.frequency === 'weekly' ? 52 : 26
  return Math.round((basePay.amountCents * per) / 12)
}

// Safe to spend (FT-20, FT-21). Bills still due get taken off once recurring bills exist (Phase 5).
export function safeToSpend({ income, spent }, basePay, billsDue = 0) {
  const planned = basePay.enabled && basePay.amountCents > 0 ? plannedMonthly(basePay) : null
  const base = planned ?? income
  return { amount: base - spent - billsDue, planned, gap: planned != null ? income - planned : 0 }
}
