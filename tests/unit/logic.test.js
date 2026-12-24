import { describe, expect, it, vi, afterEach } from 'vitest'
import { categorise, cleanDescription, merchantKey } from '../../src/lib/commbank'
import { DEFAULT_CATEGORIES, guessCategory } from '../../src/lib/categories'
import { nextDate, upcomingThisMonth } from '../../src/lib/bills'
import { perWeek } from '../../src/lib/goals'
import { totals } from '../../src/lib/transactions'
import { plannedMonthly, safeToSpend } from '../../src/lib/budget'
import { byCategory, byMonth, cumulative } from '../../src/lib/insights'
import { parseAmount, shiftMonth } from '../../src/lib/format'

const names = DEFAULT_CATEGORIES
afterEach(() => vi.useRealTimers())
const today = (iso) => { vi.useFakeTimers(); vi.setSystemTime(new Date(iso + 'T10:00:00')) }

describe('categories', () => {
  it('guesses from what you type', () => {
    expect(guessCategory('Aldi Rowville', names)).toBe('Groceries')
    expect(guessCategory('Uber Eats', names)).toBe('Eating out')
    expect(guessCategory('Uber trip', names)).toBe('Transport')
    expect(guessCategory('Myki top up', names)).toBe('Transport')
    expect(guessCategory('Kmart', names)).toBe('Shopping')
    expect(guessCategory('random thing', names)).toBeNull()
  })

  it('only suggests categories you still have', () => {
    expect(guessCategory('Kmart', names.filter((n) => n !== 'Shopping'))).toBeNull()
  })

  it('sorts bank lines from different banks', () => {
    const c = (raw, cents) => categorise(raw, cents, names).category
    expect(c('Coles Chadstone Card xx1234 Value Date: 27/11/2026', -4731)).toBe('Groceries')
    expect(c('COLES 0456 CHADSTONE', -4731)).toBe('Groceries')
    expect(c('WITHDRAWAL-OSKO PAYMENT 5678 SAM LEE LUNCH', -1800)).toBe('Eating out')
    expect(c('Transfer to Hariprasadh PayID Phone from CommBank app Rent', -91200)).toBe('Rent')
    expect(c('The Trustee for KAHLOON ENTERPRISES TRUST', -24098)).toBe('Transport')
    expect(c('Direct Credit 141000 Tiger Tribe Pty Tt Wages', 108011)).toBe('Income')
    expect(c('TIGER TRIBE PTY LTD PAY', 108011)).toBe('Income')
    expect(c('Fast Transfer from Saiba Omar To PayID Phone Biriyani', 1800)).toBe('Paid back')
    expect(c('Uber Eats', 5025)).toBe('Paid back')
    expect(c('Kanagasabapathy Cr Ref 123', 100000)).toBe('Family')
    expect(c('Hhg', -500)).toBe('Other')
  })

  it('uses a remembered category first', () => {
    const key = merchantKey(cleanDescription('Mystery Shop Pty Ltd'))
    expect(categorise('Mystery Shop Pty Ltd', -1200, names, { [key]: 'Fun' })).toMatchObject({ category: 'Fun', learned: true })
  })

  it('tidies descriptions', () => {
    expect(cleanDescription('Transfer to Shweta Kumar PayID Phone from CommBank app Palak Paneer')).toBe('Transfer to Shweta Kumar · Palak Paneer')
    expect(cleanDescription('Coles Chadstone Card xx1234 Value Date: 27/11/2026')).toBe('Coles Chadstone')
    expect(cleanDescription('VISA DEBIT PURCHASE CARD 1234 UBER EATS SYDNEY AU')).toBe('Uber Eats Sydney')
    expect(cleanDescription('DEPOSIT-OSKO PAYMENT 1234 TIGER TRIBE PAY')).toBe('From Tiger Tribe Pay')
  })
})

describe('bills', () => {
  it('works out the next due date', () => {
    expect(nextDate('2026-12-28', 'weekly')).toBe('2027-01-04')
    expect(nextDate('2026-11-25', 'fortnightly')).toBe('2026-12-09')
    expect(nextDate('2026-01-31', 'monthly', 31)).toBe('2026-02-28')
    expect(nextDate('2026-02-28', 'monthly', 31)).toBe('2026-03-31')
  })

  it('lists bills still due this month, skipping paused ones', () => {
    today('2026-12-24')
    const up = upcomingThisMonth([
      { id: 'a', name: 'Car rent', amountCents: 24098, frequency: 'weekly', nextDue: '2026-12-26' },
      { id: 'b', name: 'Phone', amountCents: 3899, frequency: 'monthly', nextDue: '2027-01-05' },
      { id: 'c', name: 'Gym', amountCents: 2000, frequency: 'weekly', nextDue: '2026-12-25', paused: true },
    ])
    expect(up.list.map((b) => b.name)).toEqual(['Car rent'])
    expect(up.total).toBe(24098)
  })
})

describe('goals', () => {
  it('works out how much a week is needed', () => {
    today('2026-11-30')
    expect(perWeek({ targetCents: 150000, savedCents: 20000, targetDate: '2027-03-01' })).toBe(10000)
    expect(perWeek({ targetCents: 1000, savedCents: 1000, targetDate: '2027-03-01' })).toBe(0)
    expect(perWeek({ targetCents: 1000, savedCents: 0 })).toBeNull()
  })
})

describe('money totals', () => {
  const items = [
    { type: 'in', category: 'Income', amountCents: 100000 },
    { type: 'in', category: 'Family', amountCents: 50000 },
    { type: 'in', category: 'Paid back', amountCents: 1800 },
    { type: 'out', category: 'Eating out', amountCents: 5400 },
    { type: 'save', category: 'Laptop', amountCents: 5000 },
  ]

  it('takes paid back money off spending and keeps goal savings separate', () => {
    expect(totals(items)).toEqual({ income: 150000, spent: 3600, left: 146400, paidBack: 1800, saved: 5000 })
  })

  it('safe to spend takes off bills still due and goal savings', () => {
    const s = safeToSpend(totals(items), { enabled: false, amountCents: 0 }, 24098)
    expect(s.amount).toBe(150000 - 3600 - 24098 - 5000)
  })

  it('can plan from the lowest pay', () => {
    expect(plannedMonthly({ amountCents: 60000, frequency: 'fortnightly' })).toBe(130000)
    const s = safeToSpend({ income: 150000, spent: 3600, saved: 0 }, { enabled: true, amountCents: 60000, frequency: 'fortnightly' })
    expect(s).toMatchObject({ amount: 126400, planned: 130000, gap: 20000 })
  })
})

describe('insights', () => {
  const tx = [
    { type: 'out', category: 'Rent', amountCents: 120000, date: '2026-11-01' },
    { type: 'out', category: 'Groceries', amountCents: 5000, date: '2026-11-03' },
    { type: 'out', category: 'Groceries', amountCents: 3000, date: '2026-11-10' },
    { type: 'in', category: 'Income', amountCents: 72000, date: '2026-11-06' },
    { type: 'in', category: 'Paid back', amountCents: 1000, date: '2026-11-07' },
    { type: 'out', category: 'Fun', amountCents: 2000, date: '2026-10-05' },
  ]

  it('adds up spending by category, biggest first', () => {
    const r = byCategory(tx.filter((t) => t.date.startsWith('2026-11')), names)
    expect(r.total).toBe(128000)
    expect(r.rows.map((x) => x.name)).toEqual(['Rent', 'Groceries'])
  })

  it('builds month by month totals', () => {
    const m = byMonth(tx, '2026-10', '2026-11')
    expect(m).toEqual([
      { month: '2026-10', income: 0, spent: 2000, saved: -2000 },
      { month: '2026-11', income: 72000, spent: 127000, saved: -55000 },
    ])
  })

  it('builds a running total by day', () => {
    const c = cumulative(tx, '2026-11')
    expect(c).toHaveLength(31)
    expect(c[1]).toBe(120000)
    expect(c[30]).toBe(128000)
  })
})

describe('format', () => {
  it('reads typed amounts', () => {
    expect(parseAmount('12.5')).toBe(1250)
    expect(parseAmount('$1,200')).toBe(120000)
    expect(parseAmount('1.234')).toBeNaN()
    expect(parseAmount('abc')).toBeNaN()
  })
  it('moves between months', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})
