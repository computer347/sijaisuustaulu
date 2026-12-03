import { useEffect } from 'react'

export interface ToastData {
  id: number
  text: string
  onUndo?: () => void
}

/** Gmail/Linear-style toast with "Kumoa", visible for about 6 seconds. */
export function Toast({ toast, onDone }: { toast: ToastData; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 6000)
    return () => clearTimeout(t)
  }, [toast.id, onDone])
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{toast.text}</span>
      {toast.onUndo && (
        <button
          className="toast__undo"
          onClick={() => {
            toast.onUndo?.()
            onDone()
          }}
        >
          Kumoa
        </button>
      )}
      <button className="toast__close" onClick={onDone} aria-label="Sulje ilmoitus">
        ✕
      </button>
    </div>
  )
}
