import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, increment, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { todayIso } from './format'

// Goals live at users/{uid}/goals/{id}: { name, targetCents, savedCents, targetDate }
// Money added to a goal is also saved as a transaction with type 'save', so it comes off
// safe to spend for that month but isn't counted as spending in the charts (FT-27).
const col = (uid) => collection(db, 'users', uid, 'goals')

export function useGoals(uid) {
  const [goals, setGoals] = useState([])
  useEffect(() => {
    if (!uid) return
    return onSnapshot(col(uid), (snap) =>
      setGoals(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0))))
  }, [uid])
  return goals
}

export const addGoal = (uid, g) => addDoc(col(uid), { ...g, savedCents: 0, createdAt: serverTimestamp() })
export const updateGoal = (uid, id, g) => updateDoc(doc(col(uid), id), g)
export const deleteGoal = (uid, id) => deleteDoc(doc(col(uid), id))

export async function addToGoal(uid, goal, cents) {
  const batch = writeBatch(db)
  batch.update(doc(col(uid), goal.id), { savedCents: increment(cents) })
  batch.set(doc(collection(db, 'users', uid, 'transactions')), {
    type: 'save', amountCents: cents, category: goal.name, note: `Saved to ${goal.name}`,
    goalId: goal.id, date: todayIso(), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

// Called when a 'save' transaction is deleted, so the goal total goes back down.
export const takeFromGoal = (uid, goalId, cents) => updateDoc(doc(col(uid), goalId), { savedCents: increment(-cents) }).catch(() => {})

// "$58 a week to hit March"
export function perWeek(goal) {
  if (!goal.targetDate) return null
  const left = goal.targetCents - (goal.savedCents || 0)
  if (left <= 0) return 0
  const days = (new Date(goal.targetDate + 'T00:00') - new Date(todayIso() + 'T00:00')) / 86400000
  if (days <= 0) return left
  return Math.ceil(left / Math.max(1, days / 7))
}
