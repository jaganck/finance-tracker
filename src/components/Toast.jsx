import { useEffect } from 'react'

// Short message at the bottom, with an optional Undo button.
export default function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onDone, toast.undo ? 6000 : 3000)
    return () => clearTimeout(t)
  }, [toast, onDone])

  if (!toast) return null
  return (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      {toast.undo && <button onClick={() => { toast.undo(); onDone() }}>Undo</button>}
    </div>
  )
}
