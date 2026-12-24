import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth'
import {
  connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager,
} from 'firebase/firestore'

// For screen tests only (FT-34): talk to the local Firebase emulator instead of the real project.
export const useEmulator = import.meta.env.VITE_USE_EMULATOR === 'true'

// Values come from .env.local (on your laptop) or GitHub secrets (when deployed).
const config = useEmulator
  ? { apiKey: 'demo-key', authDomain: 'demo-ft.firebaseapp.com', projectId: 'demo-ft', appId: 'demo' }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }

export const configMissing = !config.apiKey || !config.projectId

export const app = configMissing ? null : initializeApp(config)
export const auth = app ? getAuth(app) : null
// Keeps a copy of your data on the device, so the app opens and saves with no signal
// and syncs when you're back online (FT-33).
export const db = app
  ? initializeFirestore(app, {
      localCache: useEmulator ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null
if (useEmulator && app) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
export const googleProvider = new GoogleAuthProvider()
