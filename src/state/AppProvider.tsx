import { useEffect, useMemo, useReducer, useRef } from 'react'
import type { ReactNode } from 'react'
import { AppContext } from './AppContext'
import { toIsoDate } from '../domain/dates'
import { createSimulatedMessagingService } from '../services/messagingService'
import { appReducer, resolveInitialState } from './appState'
import { loadState, saveState } from './storage'

const messaging = createSimulatedMessagingService()

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, undefined, () => resolveInitialState(loadState(), toIsoDate(new Date())))
  // Requests that exist at load were already "sent" in an earlier session; only new ones are delivered.
  const notified = useRef<Set<string> | null>(null)

  useEffect(() => {
    saveState(state)
    notified.current ??= new Set(state.data.replacementRequests.map((r) => r.id))
    const known = notified.current
    for (const request of state.data.replacementRequests) {
      if (known.has(request.id)) continue
      known.add(request.id)
      void messaging.sendReplacementRequest(request)
    }
  }, [state])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
