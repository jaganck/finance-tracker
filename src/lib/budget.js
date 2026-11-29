// Rough monthly income from the lowest normal pay (FT-21).
export function plannedMonthly(basePay) {
  const per = basePay.frequency === 'weekly' ? 52 : 26
  return Math.round((basePay.amountCents * per) / 12)
}

// Spent per category for a list of transactions.
export function spentByCategory(items) {
  const by = {}
  for (const t of items) if (t.type === 'out') by[t.category] = (by[t.category] || 0) + t.amountCents
  return by
}

// One row per category with a budget or spending, in the user's order (FT-18).
export function budgetRows(categories, items) {
  const by = spentByCategory(items)
  const rows = categories.map((c) => ({ name: c.name, budget: c.budgetCents || 0, spent: by[c.name] || 0 }))
  // Spending in a category that isn't in the list any more still shows.
  for (const name of Object.keys(by)) if (!categories.some((c) => c.name === name)) rows.push({ name, budget: 0, spent: by[name] })
  return rows
    .filter((r) => r.budget > 0 || r.spent > 0)
    .map((r) => ({ ...r, pct: r.budget ? (r.spent / r.budget) * 100 : r.spent ? 100 : 0, over: r.spent > r.budget }))
}

// Categories at 80% or more of budget (FT-19).
export function warnings(rows) {
  return rows
    .filter((r) => r.budget > 0 && r.pct >= 80)
    .sort((a, b) => b.pct - a.pct)
    .map((r) => ({ ...r, level: r.spent > r.budget ? 'over' : r.pct >= 100 ? 'full' : 'near' }))
}

// Safe to spend (FT-20, FT-21). Bills still due get taken off once recurring bills exist (Phase 5).
export function safeToSpend({ income, spent }, basePay, billsDue = 0) {
  const planned = basePay.enabled && basePay.amountCents > 0 ? plannedMonthly(basePay) : null
  const base = planned ?? income
  return { amount: base - spent - billsDue, planned, gap: planned != null ? income - planned : 0 }
}
