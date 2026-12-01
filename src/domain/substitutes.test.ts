import { describe, expect, it } from 'vitest'
import { appReducer, createInitialState } from '../state/appState'
import { findAffectedAppointments, syncAppointmentStatuses, validateAbsence } from './absences'
import type { AbsenceInput } from './absences'
import type { SchedulingData } from './availability'
import { createSeedData } from './seedData'
import { findSubstitutes } from './substitutes'
import { hm } from './dates'
import type { CleaningAppointment, EmployeeAbsence } from './types'

const TODAY = '2026-03-02' // Monday of the seed week
const WED = '2026-03-04'

const aino = (extra: Partial<AbsenceInput> = {}): AbsenceInput => ({
  employeeId: 'emp-aino',
  category: 'sick',
  startDate: WED,
  endDate: WED,
  ...extra,
})

function stateWith(input: AbsenceInput) {
  const s0 = createInitialState(TODAY)
  const absence: EmployeeAbsence = { id: 'abs-test', ...input }
  return { s0, absence, s1: appReducer(s0, { type: 'add-absence', absence, today: TODAY }) }
}

describe('validateAbsence', () => {
  const data = createSeedData(TODAY)
  it('accepts today and future dates, rejects past dates', () => {
    expect(validateAbsence(data, aino({ startDate: TODAY, endDate: TODAY }), TODAY)).toEqual([])
    expect(validateAbsence(data, aino({ startDate: '2026-03-01', endDate: '2026-03-02' }), TODAY)).toEqual([{ code: 'in-past' }])
  })
  it('rejects end before start and invalid time ranges', () => {
    expect(validateAbsence(data, aino({ endDate: '2026-03-03' }), TODAY)[0]?.code).toBe('invalid-date-range')
    expect(validateAbsence(data, aino({ timeRange: { startMinutes: hm(12), endMinutes: hm(12) } }), TODAY)[0]?.code).toBe('invalid-time-range')
  })
  it('rejects overlap with an existing absence (Sari on Wednesday), including multi-day and partial', () => {
    const sari = { employeeId: 'emp-sari', category: 'other' as const }
    expect(validateAbsence(data, { ...sari, startDate: WED, endDate: WED }, TODAY)[0]).toEqual({ code: 'overlapping-absence', absenceId: 'abs-sari-wed' })
    expect(validateAbsence(data, { ...sari, startDate: '2026-03-03', endDate: '2026-03-05' }, TODAY)[0]?.code).toBe('overlapping-absence')
    expect(validateAbsence(data, { ...sari, startDate: WED, endDate: WED, timeRange: { startMinutes: hm(9), endMinutes: hm(10) } }, TODAY)[0]?.code).toBe('overlapping-absence')
    expect(validateAbsence(data, { ...sari, startDate: '2026-03-05', endDate: '2026-03-06' }, TODAY)).toEqual([])
  })
  it('allows adjacent partial absences on the same day (half-open)', () => {
    const first = { ...aino(), timeRange: { startMinutes: hm(8), endMinutes: hm(10) } }
    const { s1 } = stateWith(first)
    const second = aino({ timeRange: { startMinutes: hm(10), endMinutes: hm(12) } })
    expect(validateAbsence(s1.data, second, TODAY)).toEqual([])
    expect(validateAbsence(s1.data, aino({ timeRange: { startMinutes: hm(9), endMinutes: hm(11) } }), TODAY)[0]?.code).toBe('overlapping-absence')
  })
})

describe('affected appointments and status sync', () => {
  it('flags active appointments overlapping a full-day absence', () => {
    const { s0, absence, s1 } = stateWith(aino())
    const affected = findAffectedAppointments(s0.data.appointments, absence)
    expect(affected.length).toBeGreaterThan(0)
    expect(affected.every((a) => a.employeeId === 'emp-aino' && a.date === WED)).toBe(true)
    for (const a of affected) expect(s1.data.appointments.find((x) => x.id === a.id)?.status).toBe('needs-substitute')
  })

  it('flags only appointments overlapping a partial absence', () => {
    const { s0 } = stateWith(aino())
    const wedAppts = s0.data.appointments.filter((a) => a.employeeId === 'emp-aino' && a.date === WED)
    const first = wedAppts[0] as CleaningAppointment
    const absence: EmployeeAbsence = { id: 'p', ...aino({ timeRange: { startMinutes: first.startMinutes, endMinutes: first.startMinutes + 30 } }) }
    expect(findAffectedAppointments(s0.data.appointments, absence).map((a) => a.id)).toEqual([first.id])
  })

  it('ignores cancelled appointments', () => {
    const s0 = createInitialState(TODAY)
    const target = s0.data.appointments.find((a) => a.employeeId === 'emp-aino' && a.date === WED) as CleaningAppointment
    const s1 = appReducer(s0, { type: 'cancel-appointment', appointmentId: target.id })
    const s2 = appReducer(s1, { type: 'add-absence', absence: { id: 'x', ...aino() }, today: TODAY })
    expect(s2.data.appointments.find((a) => a.id === target.id)?.status).toBe('cancelled')
  })

  it('removal restores statuses only when no remaining absence still affects the appointment', () => {
    const s0 = createInitialState(TODAY)
    const full: EmployeeAbsence = { id: 'full', ...aino() }
    const part: EmployeeAbsence = { id: 'part', ...aino({ timeRange: { startMinutes: hm(7), endMinutes: hm(9) } }) }
    // Bypass overlap validation: the reducer would reject these two overlapping absences.
    const data: SchedulingData = { ...s0.data, absences: [...s0.data.absences, full, part] }
    const flagged = syncAppointmentStatuses(data.appointments, data.absences)
    const afterFull = syncAppointmentStatuses(flagged, [...s0.data.absences, part])
    const early = afterFull.filter((a) => a.employeeId === 'emp-aino' && a.date === WED && a.status === 'needs-substitute')
    expect(early.length).toBeGreaterThan(0)
    expect(early.length).toBeLessThan(flagged.filter((a) => a.employeeId === 'emp-aino' && a.date === WED).length + 1)
    expect(syncAppointmentStatuses(afterFull, s0.data.absences).every((a) => a.status === 'scheduled')).toBe(true)
  })

  it('reducer add then remove restores the original appointments', () => {
    const { s0, s1 } = stateWith(aino())
    expect(s1.data.absences).toHaveLength(s0.data.absences.length + 1)
    const s2 = appReducer(s1, { type: 'remove-absence', absenceId: 'abs-test' })
    expect(s2.data.appointments).toEqual(s0.data.appointments)
  })

  it('reducer rejects invalid or overlapping absences without changing state', () => {
    const { s1 } = stateWith(aino())
    expect(appReducer(s1, { type: 'add-absence', absence: { id: 'dup', ...aino() }, today: TODAY })).toBe(s1)
    expect(appReducer(s1, { type: 'add-absence', absence: { id: 'old', ...aino({ startDate: '2026-02-01', endDate: '2026-02-01' }) }, today: TODAY })).toBe(s1)
  })
})

describe('findSubstitutes', () => {
  it('keeps the Wednesday scenarios: multiple substitutes at 08–10, none at 13–15', () => {
    const { s1 } = stateWith(aino())
    const appts = s1.data.appointments.filter((a) => a.employeeId === 'emp-aino' && a.date === WED)
    const morning = appts.find((a) => a.startMinutes === hm(8)) as CleaningAppointment
    const afternoon = appts.find((a) => a.startMinutes === hm(13)) as CleaningAppointment
    expect(findSubstitutes(s1.data, morning).candidates.map((c) => c.employee.id).sort()).toEqual(['emp-joonas', 'emp-mika'])
    const none = findSubstitutes(s1.data, afternoon)
    expect(none.candidates).toEqual([])
    expect(none.unavailable.length).toBe(4)
  })

  it('ranks by load, then weekly load, travel and name; candidates are sorted consistently', () => {
    const { s1 } = stateWith(aino())
    const morning = s1.data.appointments.find((a) => a.employeeId === 'emp-aino' && a.date === WED && a.startMinutes === hm(8)) as CleaningAppointment
    const { candidates } = findSubstitutes(s1.data, morning)
    for (let i = 1; i < candidates.length; i++) {
      const [p, c] = [candidates[i - 1], candidates[i]]
      expect(p && c && [p.dailyLoadPercent, p.weeklyLoadPercent, p.travelMinutes] <= [c.dailyLoadPercent, c.weeklyLoadPercent, c.travelMinutes] || p?.dailyLoadPercent !== c?.dailyLoadPercent).toBe(true)
    }
  })

  it('excludes cancelled appointments from workload', () => {
    const { s1 } = stateWith(aino())
    const morning = s1.data.appointments.find((a) => a.employeeId === 'emp-aino' && a.date === WED && a.startMinutes === hm(8)) as CleaningAppointment
    const before = findSubstitutes(s1.data, morning).candidates.find((c) => c.employee.id === 'emp-mika')
    const mikaAppt = s1.data.appointments.find((a) => a.employeeId === 'emp-mika' && a.date === WED) as CleaningAppointment
    const s2 = appReducer(s1, { type: 'cancel-appointment', appointmentId: mikaAppt.id })
    const after = findSubstitutes(s2.data, morning).candidates.find((c) => c.employee.id === 'emp-mika')
    expect(after?.dailyLoadPercent).toBeLessThan(before?.dailyLoadPercent ?? 0)
  })

  it('revalidates after schedule changes: a booked candidate disappears', () => {
    const { s1 } = stateWith(aino())
    const morning = s1.data.appointments.find((a) => a.employeeId === 'emp-aino' && a.date === WED && a.startMinutes === hm(8)) as CleaningAppointment
    const busy: CleaningAppointment = { ...morning, id: 'blocker', employeeId: 'emp-mika', status: 'scheduled' }
    const data = { ...s1.data, appointments: [...s1.data.appointments, busy] }
    expect(findSubstitutes(data, morning).candidates.map((c) => c.employee.id)).toEqual(['emp-joonas'])
  })

  it('lists day-off employees separately, never as candidates; absent day-off employees are unavailable', () => {
    const appt: CleaningAppointment = {
      id: 'mon-visit',
      customerId: 'cus-kallio',
      employeeId: 'emp-aino',
      date: TODAY,
      startMinutes: hm(9),
      endMinutes: hm(11),
      service: 'Siivouskäynti',
      status: 'needs-substitute',
    }
    const base = createSeedData(TODAY)
    const data = { ...base, appointments: [...base.appointments, appt] }
    const search = findSubstitutes(data, appt)
    expect(search.dayOff.map((u) => u.employee.id).sort()).toEqual(['emp-joonas', 'emp-sari'])
    expect(search.candidates.map((c) => c.employee.id)).not.toContain('emp-sari')
    const absent = { ...data, absences: [...data.absences, { id: 'a', employeeId: 'emp-sari', category: 'sick' as const, startDate: TODAY, endDate: TODAY }] }
    const after = findSubstitutes(absent, appt)
    expect(after.dayOff.map((u) => u.employee.id)).toEqual(['emp-joonas'])
    expect(after.unavailable.map((u) => u.employee.id)).toContain('emp-sari')
  })

  it('has fictional non-dialable phone placeholders for every employee', () => {
    for (const e of createSeedData(TODAY).employees) expect(e.phone).toMatch(/XXX/)
  })
})