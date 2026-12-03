import { useEffect, useReducer, useRef, useState } from 'react'
import { STORAGE_KEY, loadState, parseState, reducer, saveState } from './store'

export interface ExternalEvent {
  id: string
  text: string
}

/**
 * App state persisted in localStorage and kept in sync across windows: the supervisor board,
 * the cleaner's phone view and the customer's link page all see each other's changes live.
 */
export function useAppState() {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)
  const [external, setExternal] = useState<ExternalEvent>()
  const current = useRef(state)
  current.current = state

  useEffect(() => saveState(state), [state])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return
      const incoming = parseState(e.newValue, current.current.selectedDate)
      if (!incoming) return
      const knownIds = new Set(current.current.log.map((l) => l.id))
      const fresh = incoming.log.find((l) => !knownIds.has(l.id))
      dispatch({ type: 'restore', state: incoming })
      if (fresh) setExternal({ id: fresh.id, text: fresh.text })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  return [state, dispatch, external] as const
}

/** Wall-clock time for the event log. */
export function nowHHMM(): string {
  const d = new Date()
  return `${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`
}
