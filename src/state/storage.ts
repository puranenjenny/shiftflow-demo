import { weekdayOf } from '../domain/dates'
import type { AppState, StoredLoad } from './appState'

export const STORAGE_KEY = 'shiftflow-demo:v1'

interface StoredState {
  version: 1
  state: AppState
}

const DATA_KEYS = ['employees', 'customers', 'appointments', 'absences', 'replacementRequests'] as const

function isObjectArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null)
}

/** Structural check only; it guards against corrupt or hand-edited storage, not against every logic error. */
function isAppState(value: unknown): value is AppState {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<Record<keyof AppState, unknown>>
  const data = s.data as Record<string, unknown> | null | undefined
  if (typeof data !== 'object' || data === null) return false
  if (!DATA_KEYS.every((key) => isObjectArray(data[key]))) return false
  const employees = data.employees as { id?: unknown }[]
  return (
    employees.length > 0 &&
    typeof s.weekStart === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s.weekStart) &&
    weekdayOf(s.weekStart) === 0 &&
    (s.role === 'supervisor' || s.role === 'employee') &&
    employees.some((e) => e.id === s.selectedEmployeeId)
  )
}

export function loadState(storage?: Storage): StoredLoad {
  try {
    const raw = (storage ?? localStorage).getItem(STORAGE_KEY)
    if (raw === null) return { status: 'missing' }
    const parsed = JSON.parse(raw) as { version?: unknown; state?: unknown } | null
    if (parsed?.version === 1 && isAppState(parsed.state)) {
      return { status: 'ok', state: { ...parsed.state, notice: null } }
    }
    return { status: 'invalid' }
  } catch {
    return { status: 'invalid' }
  }
}
export function saveState(state: AppState, storage?: Storage): void {
  try {
    const payload: StoredState = { version: 1, state: { ...state, notice: null } }
    ;(storage ?? localStorage).setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Persistence is best-effort in the demo (e.g. private mode, quota).
  }
}
