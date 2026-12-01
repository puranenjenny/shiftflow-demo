import { useEffect, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import { AppContext } from './AppContext'
import { toIsoDate } from '../domain/dates'
import { appReducer, resolveInitialState } from './appState'
import { loadState, saveState } from './storage'

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, undefined, () => resolveInitialState(loadState(), toIsoDate(new Date())))

  useEffect(() => {
    saveState(state)
  }, [state])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
