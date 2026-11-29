import { useEffect, useState } from 'react'
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore'
import { db } from '../firebase'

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

export function totals(items) {
  let income = 0, spent = 0
  for (const t of items) t.type === 'in' ? (income += t.amountCents) : (spent += t.amountCents)
  return { income, spent, left: income - spent }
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
