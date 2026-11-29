import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { pad, todayIso } from './format'

// Bills live at users/{uid}/bills/{id}
// { name, amountCents, category, frequency: 'weekly'|'fortnightly'|'monthly', nextDue: 'YYYY-MM-DD', dayOfMonth, paused }
const col = (uid) => collection(db, 'users', uid, 'bills')

export function useBills(uid) {
  const [bills, setBills] = useState([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (!uid) return
    return onSnapshot(col(uid), (snap) => {
      setBills(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.nextDue.localeCompare(b.nextDue)))
      setLoaded(true)
    }, () => setLoaded(true))
  }, [uid])
  return { bills, loaded }
}

const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Next due date after `date`. Monthly bills keep their day (31st becomes the 30th or 28th in short months).
export function nextDate(date, frequency, dayOfMonth) {
  const [y, m, d] = date.split('-').map(Number)
  if (frequency === 'weekly' || frequency === 'fortnightly') {
    const dt = new Date(y, m - 1, d + (frequency === 'weekly' ? 7 : 14))
    return iso(dt)
  }
  const want = dayOfMonth || d
  const last = new Date(y, m + 1, 0).getDate()
  return iso(new Date(y, m, Math.min(want, last)))
}

export const addBill = (uid, b) =>
  addDoc(col(uid), { ...b, dayOfMonth: +b.nextDue.slice(8, 10), paused: false, createdAt: serverTimestamp() })

export const updateBill = (uid, id, b) =>
  updateDoc(doc(col(uid), id), { ...b, ...(b.nextDue ? { dayOfMonth: +b.nextDue.slice(8, 10) } : {}) })

export const deleteBill = (uid, id) => deleteDoc(doc(col(uid), id))

// Adds every bill that has come due as a transaction (FT-26).
// The transaction id is fixed per bill and date, so two devices can't add it twice.
export async function runDueBills(uid, bills) {
  const today = todayIso()
  const added = []
  for (const b of bills) {
    if (b.paused || !b.nextDue || b.nextDue > today) continue
    let due = b.nextDue
    let guard = 0
    while (due <= today && guard++ < 60) {
      await setDoc(doc(db, 'users', uid, 'transactions', `bill_${b.id}_${due}`), {
        type: 'out', amountCents: b.amountCents, category: b.category, note: b.name,
        date: due, billId: b.id, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      })
      added.push(b.name)
      due = nextDate(due, b.frequency, b.dayOfMonth)
    }
    await updateDoc(doc(col(uid), b.id), { nextDue: due })
  }
  return added
}

// Bills still to come between today and the end of this month (for Home and safe to spend).
export function upcomingThisMonth(bills) {
  const today = todayIso()
  const end = today.slice(0, 8) + '31'
  const list = []
  for (const b of bills) {
    if (b.paused || !b.nextDue) continue
    let due = b.nextDue
    let guard = 0
    while (due <= end && guard++ < 10) {
      if (due >= today) list.push({ ...b, due })
      due = nextDate(due, b.frequency, b.dayOfMonth)
    }
  }
  list.sort((a, b) => a.due.localeCompare(b.due))
  return { list, total: list.reduce((s, b) => s + b.amountCents, 0) }
}
