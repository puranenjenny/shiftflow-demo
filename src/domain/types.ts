/** ISO calendar date, e.g. "2026-03-02". */
export type IsoDate = string

/** Minutes since midnight (0–1440). */
export type Minutes = number

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = Monday … 6 = Sunday

export type District = 'Kallio' | 'Kamppi' | 'Pasila' | 'Herttoniemi' | 'Munkkiniemi' | 'Vuosaari'

export interface TimeRange {
  startMinutes: Minutes
  endMinutes: Minutes
}

/** Working hours for one weekday; weekdays without an entry are days off. */
export interface WorkingHours extends TimeRange {
  weekday: Weekday
}

export interface Employee {
  id: string
  name: string
  role: string
  /** Clearly fictional placeholder, shown to supervisors only. */
  phone: string
  workingHours: WorkingHours[]
}

export interface Customer {
  id: string
  name: string
  address: string
  /** Fictional placeholder contact details, shown to the supervisor only. */
  phone: string
  email: string
  /** All demo customers are in Helsinki. */
  district: District
}

export type AppointmentStatus =
  | 'scheduled' // assigned and confirmed
  | 'needs-substitute' // assigned employee is unavailable, no replacement yet
  | 'replacement-requested' // broadcast request is pending
  | 'cancelled'

export interface CleaningAppointment extends TimeRange {
  id: string
  customerId: string
  employeeId: string
  date: IsoDate
  service: string
  status: AppointmentStatus
  notes?: string
}

/** Simple category only; no medical details are collected. */
export type AbsenceCategory = 'sick' | 'other'

/** Absence over one or more days; without a time range it covers whole days. */
export interface EmployeeAbsence {
  id: string
  employeeId: string
  startDate: IsoDate
  endDate: IsoDate
  /** Present for partial-day absences. */
  timeRange?: TimeRange
  category: AbsenceCategory
}

export type ReplacementRequestStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'cancelled' // cancelled by supervisor
  | 'filled' // another employee accepted first
  | 'expired' // revalidation failed or appointment changed

/** Why a request (or the whole replacement case) was closed without a normal response. */
export type RequestCloseReason =
  | 'substitute-confirmed'
  | 'supervisor-cancelled'
  | 'appointment-changed'
  | 'appointment-cancelled'
  | 'absence-removed'
  | 'unavailable'

/**
 * One request per (appointment, candidate). Requests of one replacement case share `caseId`;
 * a retry for the same case adds requests with the same `caseId`.
 */
export interface ReplacementRequest {
  id: string
  caseId: string
  appointmentId: string
  candidateEmployeeId: string
  originalEmployeeId: string
  status: ReplacementRequestStatus
  createdAt: string
  respondedAt?: string
  closeReason?: RequestCloseReason
}
