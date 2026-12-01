import { weekdayOf } from '../domain/dates'
import type { AppState, StoredLoad } from './appState'

export const STORAGE_KEY = 'shiftflow-demo:v1'

/** Bump when the persisted shape or the seed rules change; older saves are replaced by fresh demo data. */
export const STORAGE_VERSION = 7

interface StoredState {
  version: typeof STORAGE_VERSION
  state: AppState
}

const DATA_KEYS = ['employees', 'customers', 'appointments', 'absences', 'replacementRequests'] as const

function isObjectArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null)
}

function isAppointment(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const a = value as Record<string, unknown>
  return (
    typeof a.id === 'string' &&
    typeof a.customerId === 'string' &&
    typeof a.employeeId === 'string' &&
    typeof a.date === 'string' &&
    typeof a.status === 'string' &&
    Number.isInteger(a.startMinutes) &&
    Number.isInteger(a.endMinutes)
  )
}

function isRequest(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const r = value as Record<string, unknown>
  return (
    typeof r.id === 'string' &&
    typeof r.caseId === 'string' &&
    typeof r.appointmentId === 'string' &&
    typeof r.candidateEmployeeId === 'string' &&
    typeof r.originalEmployeeId === 'string' &&
    typeof r.status === 'string'
  )
}

/** Structural check only; it guards against corrupt or hand-edited storage, not against every logic error. */
function isAppState(value: unknown): value is AppState {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<Record<keyof AppState, unknown>>
  const data = s.data as Record<string, unknown> | null | undefined
  if (typeof data !== 'object' || data === null) return false
  if (!DATA_KEYS.every((key) => isObjectArray(data[key]))) return false
  if (!(data.appointments as unknown[]).every(isAppointment)) return false
  if (!(data.replacementRequests as unknown[]).every(isRequest)) return false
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
    if (typeof parsed?.version === 'number' && parsed.version < STORAGE_VERSION) return { status: 'outdated' }
    if (parsed?.version === STORAGE_VERSION && isAppState(parsed.state)) {
      return { status: 'ok', state: { ...parsed.state, notice: null } }
    }
    return { status: 'invalid' }
  } catch {
    return { status: 'invalid' }
  }
}
export function saveState(state: AppState, storage?: Storage): void {
  try {
    const payload: StoredState = { version: STORAGE_VERSION, state: { ...state, notice: null } }
    ;(storage ?? localStorage).setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Persistence is best-effort in the demo (e.g. private mode, quota).
  }
}
