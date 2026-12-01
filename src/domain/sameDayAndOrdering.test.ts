import { describe, expect, it } from 'vitest'
import { validateAbsence } from './absences'
import type { AbsenceInput } from './absences'
import { orderByAvailability } from './availability'
import { createSeedData } from './seedData'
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

describe('orderByAvailability', () => {
  const employees = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('puts available employees first and keeps order within groups', () => {
    const results = [
      { employee: { id: 'a' }, reasons: ['x'] },
      { employee: { id: 'b' }, reasons: [] },
      { employee: { id: 'c' }, reasons: [] },
    ]
    expect(orderByAvailability(employees, results).map((e) => e.id)).toEqual(['b', 'c', 'a'])
  })

  it('keeps the original order without availability results', () => {
    expect(orderByAvailability(employees, [])).toBe(employees)
  })
})

describe('absenceConfirmationText', () => {
  it('handles zero, one and many affected appointments', () => {
    expect(absenceConfirmationText(0).count).toBe('Ei vaikutusta käynteihin')
    expect(absenceConfirmationText(1).count).toBe('1 käynti tarvitsee sijaisen')
    expect(absenceConfirmationText(3).count).toBe('3 käyntiä tarvitsee sijaisen')
  })
})
