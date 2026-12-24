import { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithPopup,
  signInAnonymously,
  signInWithRedirect,
  signOut,
} from 'firebase/auth'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, googleProvider } from './firebase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(auth))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!auth) return
    // Firebase keeps you signed in between visits by default.
    return onAuthStateChanged(auth, async (u) => {
      setUser(u)
      setLoading(false)
      if (u) {
        // Small write to check the database and security rules work (FT-11).
        try {
          await setDoc(
            doc(db, 'users', u.uid),
            { name: u.displayName || '', lastLogin: serverTimestamp() },
            { merge: true }
          )
        } catch (e) {
          setError('Signed in, but could not save to the database. Check the Firestore rules.')
        }
      }
    })
  }, [])

  async function signIn() {
    setError('')
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (e) {
      // Some phones block popups, so fall back to a full page redirect.
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider)
      } else if (e.code !== 'auth/popup-closed-by-user') {
        setError('Sign in failed: ' + (e.code || e.message))
      }
    }
  }

  // Screen tests only: sign in without Google against the emulator (FT-34).
  const testSignIn = () => signInAnonymously(auth).catch((e) => setError('Test sign in failed: ' + e.code))

  const value = { user, loading, error, signIn, testSignIn, signOut: () => signOut(auth) }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
