import { weekdayOf } from '../domain/dates'
import type { AppState, StoredLoad } from './appState'

export const STORAGE_KEY = 'shiftflow-demo:v1'

/** Bump when the persisted shape or the seed rules change; older saves are replaced by fresh demo data. */
export const STORAGE_VERSION = 8

interface StoredState {
  version: typeof STORAGE_VERSION
  state: AppState
}

const DATA_KEYS = ['employees', 'customers', 'appointments', 'absences', 'replacementRequests'] as const

function isObjectArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null)
}

const APPOINTMENT_STATUSES = ['scheduled', 'needs-substitute', 'replacement-requested', 'cancelled']
const REQUEST_STATUSES = ['pending', 'accepted', 'declined', 'cancelled', 'filled', 'expired']
const CLOSE_REASONS = [
  'substitute-confirmed',
  'supervisor-cancelled',
  'appointment-changed',
  'appointment-cancelled',
  'absence-removed',
  'unavailable',
]
const ABSENCE_CATEGORIES = ['sick', 'other']
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOneOf(value: unknown, allowed: string[]): boolean {
  return typeof value === 'string' && allowed.includes(value)
}

function isTimeRange(value: unknown): boolean {
  return isRecord(value) && Number.isInteger(value.startMinutes) && Number.isInteger(value.endMinutes)
}

function isEmployee(value: unknown): boolean {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.phone === 'string' &&
    Array.isArray(value.workingHours) &&
    value.workingHours.every((h) => isTimeRange(h) && Number.isInteger((h as { weekday: unknown }).weekday))
  )
}

function isCustomer(value: unknown): boolean {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.address === 'string' &&
    typeof value.district === 'string'
  )
}

function isAbsence(value: unknown): boolean {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.employeeId === 'string' &&
    typeof value.startDate === 'string' &&
    ISO_DATE.test(value.startDate) &&
    typeof value.endDate === 'string' &&
    ISO_DATE.test(value.endDate) &&
    isOneOf(value.category, ABSENCE_CATEGORIES) &&
    (value.timeRange === undefined || isTimeRange(value.timeRange))
  )
}

function isAppointment(value: unknown): boolean {
  if (!isRecord(value)) return false
  const a = value
  return (
    typeof a.id === 'string' &&
    typeof a.customerId === 'string' &&
    typeof a.employeeId === 'string' &&
    typeof a.date === 'string' &&
    ISO_DATE.test(a.date) &&
    isOneOf(a.status, APPOINTMENT_STATUSES) &&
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
    isOneOf(r.status, REQUEST_STATUSES) &&
    (r.closeReason === undefined || isOneOf(r.closeReason, CLOSE_REASONS))
  )
}

/** Structural check only; it guards against corrupt or hand-edited storage, not against every logic error. */
function isAppState(value: unknown): value is AppState {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<Record<keyof AppState, unknown>>
  const data = s.data as Record<string, unknown> | null | undefined
  if (typeof data !== 'object' || data === null) return false
  if (!DATA_KEYS.every((key) => isObjectArray(data[key]))) return false
  if (!(data.employees as unknown[]).every(isEmployee)) return false
  if (!(data.customers as unknown[]).every(isCustomer)) return false
  if (!(data.absences as unknown[]).every(isAbsence)) return false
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
