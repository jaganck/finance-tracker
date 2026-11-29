import { useAuth } from './AuthContext.jsx'
import { configMissing } from './firebase'

export default function App() {
  const { user, loading, error, signIn, signOut } = useAuth()

  if (configMissing) {
    return (
      <main className="center">
        <div className="card">
          <h1>Firebase not connected</h1>
          <p>Add your Firebase settings to <code>.env.local</code> (see <code>.env.example</code>), then restart the app.</p>
        </div>
      </main>
    )
  }

  if (loading) return <main className="center"><p className="muted">Loading…</p></main>

  if (!user) {
    return (
      <main className="center">
        <div className="card">
          <h1>Finance Tracker</h1>
          <p className="muted">Track your income, spending and budgets on your phone and laptop.</p>
          <button className="primary" onClick={signIn}>Sign in with Google</button>
          {error && <p className="error">{error}</p>}
        </div>
      </main>
    )
  }

  return (
    <>
      <header className="top">
        <strong>Finance Tracker</strong>
        <div className="who">
          {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />}
          <span>{user.displayName}</span>
          <button className="ghost" onClick={signOut}>Sign out</button>
        </div>
      </header>
      <main className="page">
        <div className="card">
          <h1>Hi {user.displayName?.split(' ')[0] || 'there'}</h1>
          <p>Setup is working. You're signed in and connected to your own private database.</p>
          <p className="muted">Transactions, budgets and charts come in the next phases.</p>
          {error && <p className="error">{error}</p>}
        </div>
      </main>
    </>
  )
}
