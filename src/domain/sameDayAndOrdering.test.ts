import { describe, expect, it } from 'vitest'
import { validateAbsence } from './absences'
import type { AbsenceInput } from './absences'
import { createSeedData } from './seedData'
import { rankAvailableEmployees } from './substitutes'
import { weekdayName } from './dates'
import { appReducer, createInitialState } from '../state/appState'
import { absenceConfirmationText, absenceProblemMessage } from '../components/calendar/messages'

const TODAY = '2026-03-02'
const input = (startDate: string, endDate = startDate): AbsenceInput => ({
  employeeId: 'emp-aino',
  category: 'sick',
  startDate,
  endDate,
})

describe('same-day absence rule', () => {
  const data = createSeedData(TODAY)

  it('rejects employee absences starting today but accepts tomorrow', () => {
    expect(validateAbsence(data, input(TODAY), TODAY, 'employee')).toEqual([{ code: 'same-day-not-allowed' }])
    expect(validateAbsence(data, input('2026-03-03'), TODAY, 'employee')).toEqual([])
  })

  it('still lets supervisors register same-day absences', () => {
    expect(validateAbsence(data, input(TODAY), TODAY, 'supervisor')).toEqual([])
  })

  it('reports past dates as in-past for employees', () => {
    expect(validateAbsence(data, input('2026-03-01'), TODAY, 'employee')).toEqual([{ code: 'in-past' }])
  })

  it('enforces the rule in the reducer based on the active role', () => {
    const base = createInitialState(TODAY)
    const absence = { id: 'abs-x', ...input(TODAY) }
    const action = { type: 'add-absence' as const, absence, today: TODAY, now: '2026-03-02T08:00:00Z' }
    const asEmployee = appReducer({ ...base, role: 'employee' }, action)
    expect(asEmployee.data.absences.some((a) => a.id === 'abs-x')).toBe(false)
    const asSupervisor = appReducer({ ...base, role: 'supervisor' }, action)
    expect(asSupervisor.data.absences.some((a) => a.id === 'abs-x')).toBe(true)
  })

  it('has the specified Finnish message', () => {
    expect(absenceProblemMessage({ code: 'same-day-not-allowed' })).toBe(
      'Poissaoloa ei voi ilmoittaa samalle päivälle. Ilmoita äkillisestä poissaolosta soittamalla esihenkilöllesi.',
    )
  })
})

describe('absenceConfirmationText', () => {
  it('handles zero, one and many affected appointments', () => {
    expect(absenceConfirmationText(0).count).toBe('Ei vaikutusta käynteihin')
    expect(absenceConfirmationText(1).count).toBe('1 käynti tarvitsee sijaisen')
    expect(absenceConfirmationText(3).count).toBe('3 käyntiä tarvitsee sijaisen')
  })
})

describe('rankAvailableEmployees', () => {
  const data = createSeedData(TODAY)
  const slot = { customerId: data.customers[0]!.id, date: '2026-03-04', startMinutes: 480, endMinutes: 600 }

  it('ranks by daily load, weekly load, travel and name', () => {
    const ranked = rankAvailableEmployees(data, slot, data.employees)
    for (let i = 1; i < ranked.length; i++) {
      const a = ranked[i - 1]!
      const b = ranked[i]!
      expect(
        a.dailyLoadPercent - b.dailyLoadPercent || a.weeklyLoadPercent - b.weeklyLoadPercent || a.travelMinutes - b.travelMinutes || a.employee.name.localeCompare(b.employee.name, 'fi'),
      ).toBeLessThanOrEqual(0)
    }
  })

  it('excludes cancelled appointments from rates', () => {
    const target = data.appointments.find((a) => a.status !== 'cancelled')!
    const employee = data.employees.find((e) => e.id === target.employeeId)!
    const before = rankAvailableEmployees(data, slot, [employee])[0]!
    const cancelled = { ...data, appointments: data.appointments.map((a) => (a.id === target.id ? { ...a, status: 'cancelled' as const } : a)) }
    const after = rankAvailableEmployees(cancelled, slot, [employee])[0]!
    expect(after.weeklyLoadPercent).toBeLessThanOrEqual(before.weeklyLoadPercent)
  })
})

describe('Finnish weekday names', () => {
  it('are capitalized', () => {
    expect(weekdayName('2026-12-02')).toBe('Keskiviikko')
    expect(weekdayName('2026-12-02', true)).toBe('Ke')
  })
})