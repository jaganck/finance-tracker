import { useEffect, useState } from 'react'
import { collection, doc, getDocs, onSnapshot, query, setDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { DEFAULT_CATEGORIES, FALLBACK_CATEGORY } from './categories'

// Settings live at users/{uid}/settings/main
// { categories: [{ name }], basePay: { amountCents, frequency: 'weekly' | 'fortnightly', enabled } }
export const DEFAULT_SETTINGS = {
  categories: DEFAULT_CATEGORIES.map((name) => ({ name })),
  basePay: { amountCents: 0, frequency: 'fortnightly', enabled: false },
}

const ref = (uid) => doc(db, 'users', uid, 'settings', 'main')

export function useSettings(uid) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!uid) return
    return onSnapshot(ref(uid), (snap) => {
      const d = snap.data()
      setSettings({
        categories: d?.categories?.length ? d.categories : DEFAULT_SETTINGS.categories,
        basePay: { ...DEFAULT_SETTINGS.basePay, ...(d?.basePay || {}) },
        v2: d ? Boolean(d.v2) : true, // brand new users already get the full list
        balance: d?.balance || null, // { cents, date } from the last import or set by hand (FT-36)
        importLayouts: d?.importLayouts || [], // [{ sig, date, amount, ... }] picked by hand (FT-38)
      })
      setLoaded(true)
    }, () => setLoaded(true))
  }, [uid])

  return { settings, loaded }
}

export const saveSettings = (uid, patch) => setDoc(ref(uid), patch, { merge: true })

// Moves every transaction in one category to another (all months). Used by rename and remove.
export async function moveTransactions(uid, from, to) {
  const snap = await getDocs(query(collection(db, 'users', uid, 'transactions'), where('category', '==', from)))
  const docs = snap.docs
  for (let i = 0; i < docs.length; i += 450) {
    const batch = writeBatch(db)
    docs.slice(i, i + 450).forEach((d) => batch.update(d.ref, { category: to }))
    await batch.commit()
  }
  return docs.length
}

export async function renameCategory(uid, categories, oldName, newName) {
  await moveTransactions(uid, oldName, newName)
  await saveSettings(uid, { categories: categories.map((c) => (c.name === oldName ? { ...c, name: newName } : c)) })
}

export async function removeCategory(uid, categories, name) {
  let list = categories.filter((c) => c.name !== name)
  if (!list.some((c) => c.name === FALLBACK_CATEGORY)) list = [...list, { name: FALLBACK_CATEGORY }]
  const moved = await moveTransactions(uid, name, FALLBACK_CATEGORY)
  await saveSettings(uid, { categories: list })
  return moved
}

// Keeps the newest balance: an older file never overwrites a newer one.
export async function saveBalanceIfNewer(uid, current, latest) {
  if (!latest) return false
  if (current && current.date > latest.date) return false
  await saveSettings(uid, { balance: { cents: latest.cents, date: latest.date } })
  return true
}

// Column layouts picked by hand on the import screen, keyed by the file's header row (FT-38).
// Stored as a list because a header-less file has an empty signature, which can't be a field name.
export const layoutsMap = (list) => Object.fromEntries((list || []).map(({ sig, ...l }) => [sig, l]))
export function saveLayout(uid, list, sig, layout) {
  const next = [...(list || []).filter((l) => l.sig !== sig), { sig, ...layout }].slice(-20)
  return saveSettings(uid, { importLayouts: next })
}
