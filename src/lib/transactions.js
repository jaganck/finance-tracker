import { useEffect, useState } from 'react'
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore'
import { db } from '../firebase'
import { PAID_BACK } from './categories'

// Data lives at users/{uid}/transactions/{id}
// { type: 'out' | 'in', amountCents, category, note, date: 'YYYY-MM-DD', createdAt, updatedAt }
const col = (uid) => collection(db, 'users', uid, 'transactions')

// Live list of one month's transactions, newest first (FT-16).
export function useMonthTransactions(uid, month) {
  const [state, setState] = useState({ items: [], loading: true, error: '' })

  useEffect(() => {
    if (!uid) return
    setState((s) => ({ ...s, loading: true }))
    const q = query(
      col(uid),
      where('date', '>=', `${month}-01`),
      where('date', '<=', `${month}-31`),
      orderBy('date', 'desc')
    )
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        // Same day: most recently added first.
        items.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        setState({ items, loading: false, error: '' })
      },
      () => setState({ items: [], loading: false, error: 'Could not load transactions. Check your connection.' })
    )
  }, [uid, month])

  return state
}

export const addTransaction = (uid, t) =>
  addDoc(col(uid), { ...t, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })

export const updateTransaction = (uid, id, t) =>
  updateDoc(doc(col(uid), id), { ...t, updatedAt: serverTimestamp() })

export const deleteTransaction = (uid, id) => deleteDoc(doc(col(uid), id))

// Used by Undo: puts a deleted transaction back with the same id.
export function restoreTransaction(uid, t) {
  const { id, ...data } = t
  return setDoc(doc(col(uid), id), data)
}

// Income excludes "Paid back"; paid back money comes off spent instead. Goal savings are separate.
export function totals(items) {
  let income = 0, out = 0, paidBack = 0, saved = 0
  for (const t of items) {
    if (t.type === 'save') saved += t.amountCents
    else if (t.type === 'in') t.category === PAID_BACK ? (paidBack += t.amountCents) : (income += t.amountCents)
    else out += t.amountCents
  }
  const spent = out - paidBack
  return { income, spent, left: income - spent, paidBack, saved }
}

// Live list for a range of months, e.g. the last 6 for charts (FT-23, FT-24).
export function useRangeTransactions(uid, firstMonth, lastMonth) {
  const [state, setState] = useState({ items: [], loading: true })

  useEffect(() => {
    if (!uid) return
    setState((s) => ({ ...s, loading: true }))
    const q = query(
      col(uid),
      where('date', '>=', `${firstMonth}-01`),
      where('date', '<=', `${lastMonth}-31`),
      orderBy('date', 'desc')
    )
    return onSnapshot(
      q,
      (snap) => setState({ items: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false }),
      () => setState({ items: [], loading: false })
    )
  }, [uid, firstMonth, lastMonth])

  return state
}

// Everything logged after a date, for the estimated bank balance (FT-36).
export function useTransactionsAfter(uid, date) {
  const [items, setItems] = useState([])
  useEffect(() => {
    if (!uid || !date) { setItems([]); return }
    return onSnapshot(
      query(col(uid), where('date', '>', date), orderBy('date', 'asc')),
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setItems([])
    )
  }, [uid, date])
  return items
}

// Offline, Firestore saves to the device straight away but only confirms once it reaches
// the server. Don't make people wait for that: carry on after a moment, and report a real failure.
export function quick(promise, onFail) {
  promise.catch((e) => onFail?.(e))
  return Promise.race([promise.catch(() => {}), new Promise((r) => setTimeout(r, 700))])
}
