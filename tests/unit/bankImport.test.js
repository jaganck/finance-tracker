import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectFormat, parseDate, parseMoney, parseStatement, parseWithLayout } from '../../src/lib/bankImport'

const file = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8')
const parse = (name) => parseStatement(file(name), name)

// Every sample has Coles -47.31 on 29 Nov 2026 and pay +1080.11 on 28 Nov 2026.
const BANKS = [
  ['commbank.csv', 'CommBank', 3],
  ['nab.csv', 'NAB', 3],
  ['anz.csv', 'ANZ or Bendigo', 3],
  ['anz-month-names.csv', 'ANZ or Bendigo', 2],
  ['westpac.csv', 'Westpac', 3],
  ['stgeorge.csv', 'St.George', 2],
  ['macquarie.csv', 'Macquarie', 2],
  ['macquarie-transaction.csv', 'Macquarie', 2],
  ['ing.csv', 'ING', 2],
  ['bankwest.csv', 'Bankwest', 2],
  ['bendigo.csv', 'ANZ or Bendigo', 2],
  ['suncorp.csv', 'Suncorp', 2],
  ['boq.csv', 'BOQ', 2],
  ['westpac.qif', 'QIF file', 2],
  ['anz.ofx', 'ANZ', 2],
]

describe('bank statements', () => {
  for (const [name, bank, count] of BANKS) {
    it(`reads ${name}`, () => {
      const r = parse(name)
      expect(r.needsMapping).toBeFalsy()
      expect(r.bad).toBe(0)
      expect(r.rows).toHaveLength(count)
      expect(r.bank).toBe(bank)
      const coles = r.rows.find((x) => /coles/i.test(x.raw))
      expect(coles.date).toBe('2026-11-29')
      expect(coles.cents).toBe(-4731)
      const pay = r.rows.find((x) => x.cents > 0)
      expect(pay.date).toBe('2026-11-28')
      expect(pay.cents).toBe(108011)
    })
  }

  it('reads Up, using the settled date and the total with round up', () => {
    const r = parse('up.csv')
    expect(r.bank).toBe('Up')
    expect(r.rows[0]).toMatchObject({ date: '2026-11-30', cents: -4800, raw: 'Coles Coles Chadstone' })
    expect(r.rows[1]).toMatchObject({ date: '2026-11-28', cents: 108011 })
  })

  it('finds the latest balance', () => {
    expect(parse('commbank.csv').latest).toEqual({ date: '2026-11-29', cents: 30229 })
    expect(parse('nab.csv').latest).toEqual({ date: '2026-11-29', cents: 30229 })
    expect(parse('suncorp.csv').latest).toEqual({ date: '2026-11-29', cents: 30229 })
    expect(parse('anz.ofx').latest).toEqual({ date: '2026-11-29', cents: 30229 })
    expect(parse('westpac.csv').latest).toBeNull()
  })

  it('gives each line a stable import key, numbering repeats on the same day', () => {
    const text = '29/11/2026,-4.50,Coffee\n29/11/2026,-4.50,Coffee\n'
    const keys = parseStatement(text, 'x.csv').rows.map((r) => r.importKey)
    expect(keys).toEqual(['2026-11-29|-450|Coffee|1', '2026-11-29|-450|Coffee|2'])
    expect(parseStatement(text, 'x.csv').rows.map((r) => r.importKey)).toEqual(keys)
  })

  it('spots month first dates', () => {
    const r = parse('us-dates.csv')
    expect(r.rows[0].date).toBe('2026-11-29')
  })

  it('asks for the columns when it cannot tell, then remembers the layout', () => {
    const r = parse('unknown.csv')
    expect(r.needsMapping).toBe(true)
    expect(r.headers).toEqual(['When', 'What', 'How much'])
    const done = parseWithLayout(file('unknown.csv'), { date: 0, desc: 1, amount: 2, debit: -1, credit: -1, balance: -1, payee: -1, spendPositive: true }, r.signature)
    expect(done.rows.map((x) => x.cents)).toEqual([-4731, 108011])
    expect(r.guess).toMatchObject({ date: 0, amount: 2, desc: 1 })
  })

  it('skips header and blank lines and counts unreadable ones', () => {
    const r = parseStatement('Date,Description,Amount\n29/11/2026,Coles,-1\nnot a date,Oops,-2\n\n', 'x.csv')
    expect(r.rows).toHaveLength(1)
    expect(r.bad).toBe(1)
  })
})

describe('helpers', () => {
  it('reads money in many styles', () => {
    expect(parseMoney('-$1,234.56')).toBe(-123456)
    expect(parseMoney('(12.30)')).toBe(-1230)
    expect(parseMoney('12.30 DR')).toBe(-1230)
    expect(parseMoney('12.30 CR')).toBe(1230)
    expect(parseMoney('+5')).toBe(500)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
  })

  it('reads dates in many styles', () => {
    expect(parseDate('05/11/2026')).toBe('2026-11-05')
    expect(parseDate('5/11/26')).toBe('2026-11-05')
    expect(parseDate('05-Nov-2026')).toBe('2026-11-05')
    expect(parseDate('5 Nov 2026')).toBe('2026-11-05')
    expect(parseDate('05 Nov 26')).toBe('2026-11-05')
    expect(parseDate('2026-11-05T09:00:00+11:00')).toBe('2026-11-05')
    expect(parseDate('20261105')).toBe('2026-11-05')
    expect(parseDate('31/02/2026')).toBeNull()
    expect(parseDate('hello')).toBeNull()
  })

  it('detects the file type', () => {
    expect(detectFormat('!Type:Bank\nD1/1/2026')).toBe('QIF')
    expect(detectFormat('OFXHEADER:100')).toBe('OFX')
    expect(detectFormat('a,b,c', 'x.QFX')).toBe('OFX')
    expect(detectFormat('Date,Amount')).toBe('CSV')
  })
})
