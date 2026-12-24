import { useEffect, useState } from 'react'
import { collection, deleteField, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { categorise } from './commbank'

// Learned merchant categories live at users/{uid}/settings/rules: { map: { [merchantKey]: category } } (FT-30)
const rulesRef = (uid) => doc(db, 'users', uid, 'settings', 'rules')

export function useRules(uid) {
  const [rules, setRules] = useState({})
  useEffect(() => {
    if (!uid) return
    return onSnapshot(rulesRef(uid), (snap) => setRules(snap.data()?.map || {}))
  }, [uid])
  return rules
}

export const saveRules = (uid, map) => setDoc(rulesRef(uid), { map }, { merge: true })
export const deleteRule = (uid, key) => setDoc(rulesRef(uid), { map: { [key]: deleteField() } }, { merge: true })

const txCol = (uid) => collection(db, 'users', uid, 'transactions')
const daysBetween = (a, b) => Math.abs(new Date(a + 'T00:00') - new Date(b + 'T00:00')) / 86400000

// Builds the preview: category guess for each line, and marks duplicates (FT-29, FT-31).
export async function buildPreview(uid, rows, names, rules) {
  if (!rows.length) return []
  const dates = rows.map((r) => r.date).sort()
  const from = dates[0], to = dates[dates.length - 1]
  // Look a few days either side so bills on the edge still match.
  const snap = await getDocs(query(txCol(uid), where('date', '>=', shift(from, -4)), where('date', '<=', shift(to, 4))))
  const existing = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  const keys = new Set(existing.map((t) => t.importKey).filter(Boolean))
  const manual = existing.filter((t) => !t.importKey && !t.billId && t.type !== 'save')
  const billTx = existing.filter((t) => t.billId && !t.importKey)
  const usedBill = new Set()
  const usedManual = new Set()

  return rows.map((r, i) => {
    const c = categorise(r.raw, r.cents, names, rules)
    const type = r.cents > 0 ? 'in' : 'out'
    const amountCents = Math.abs(r.cents)
    let status = 'new', match = null
    if (keys.has(r.importKey)) status = 'imported'
    else {
      const bill = type === 'out' && billTx.find((t) => !usedBill.has(t.id) && t.amountCents === amountCents && daysBetween(t.date, r.date) <= 3)
      if (bill) { status = 'bill'; match = bill; usedBill.add(bill.id) }
      else {
        const man = manual.find((t) => !usedManual.has(t.id) && t.type === type && t.amountCents === amountCents && t.date === r.date)
        if (man) { status = 'manual'; match = man; usedManual.add(man.id) }
      }
    }
    return { i, ...r, ...c, type, amountCents, status, match, include: status === 'new' }
  })
}

// Writes the ticked lines (450 per batch, Firestore allows 500).
export async function importRows(uid, rows, source = 'bank') {
  const chosen = rows.filter((r) => r.include)
  for (let i = 0; i < chosen.length; i += 450) {
    const batch = writeBatch(db)
    for (const r of chosen.slice(i, i + 450)) {
      batch.set(doc(txCol(uid)), {
        type: r.type, amountCents: r.amountCents, category: r.category, note: r.clean,
        date: r.date, importKey: r.importKey, merchantKey: r.key, source,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      })
    }
    await batch.commit()
  }
  return chosen.length
}

function shift(isoDate, days) {
  const d = new Date(isoDate + 'T00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

// Downloads every transaction as a CSV file (FT-32).
export async function exportCsv(uid) {
  const snap = await getDocs(query(txCol(uid), orderBy('date', 'asc')))
  const q = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  const label = { in: 'income', out: 'spending', save: 'saved to goal' }
  const lines = ['date,description,category,type,amount']
  snap.forEach((d) => {
    const t = d.data()
    lines.push([t.date, q(t.note || ''), q(t.category || ''), label[t.type] || t.type, (t.amountCents / 100).toFixed(2)].join(','))
  })
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `finance-tracker-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return snap.size
}
