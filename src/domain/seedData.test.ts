import { describe, expect, it } from 'vitest'
import { createSeedData } from './seedData'
import { addDays, hm, startOfWeek, weekdayOf } from './dates'
import { checkAllEmployees, checkEmployeeAvailability } from './availability'

describe('dates', () => {
  it('computes Monday-based weeks', () => {
    expect(weekdayOf('2026-03-02')).toBe(0)
    expect(weekdayOf('2026-03-08')).toBe(6)
    expect(startOfWeek('2026-03-08')).toBe('2026-03-02')
    expect(addDays('2026-03-31', 1)).toBe('2026-04-01')
  })
})

describe('createSeedData', () => {
  const data = createSeedData('2026-03-04')

  it('has the agreed amount of demo data', () => {
    expect(data.employees).toHaveLength(5)
    expect(data.customers).toHaveLength(6)
    expect(data.appointments.length).toBeGreaterThanOrEqual(15)
    expect(data.appointments.length).toBeLessThanOrEqual(48)
  })

  it('has realistic schedules: at most five working days and weekend shifts', () => {
    for (const e of data.employees) {
      expect(new Set(e.workingHours.map((h) => h.weekday)).size, e.id).toBeLessThanOrEqual(5)
    }
    const weekdaysWithAppointments = new Set(data.appointments.map((a) => weekdayOf(a.date)))
    expect(weekdaysWithAppointments.has(5)).toBe(true)
    expect(weekdaysWithAppointments.has(6)).toBe(true)
  })

  it('is deterministic and week-relative', () => {
    expect(createSeedData('2026-03-04')).toEqual(createSeedData('2026-03-06'))
    const shifted = createSeedData('2026-03-11')
    expect(shifted.appointments[0]?.date).toBe('2026-03-09')
  })

  it('has unique ids and valid references', () => {
    const ids = data.appointments.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const a of data.appointments) {
      expect(data.employees.some((e) => e.id === a.employeeId)).toBe(true)
      expect(data.customers.some((c) => c.id === a.customerId)).toBe(true)
      expect(a.startMinutes).toBeLessThan(a.endMinutes)
    }
  })

  it('keeps every appointment inside the employee working hours', () => {
    for (const a of data.appointments) {
      const emp = data.employees.find((e) => e.id === a.employeeId)
      const hours = emp?.workingHours.find((h) => h.weekday === weekdayOf(a.date))
      expect(hours, a.id).toBeDefined()
      expect(a.startMinutes).toBeGreaterThanOrEqual(hours?.startMinutes ?? Infinity)
      expect(a.endMinutes).toBeLessThanOrEqual(hours?.endMinutes ?? 0)
    }
  })

  it('has no overlapping appointments for the same employee', () => {
    for (const a of data.appointments) {
      for (const b of data.appointments) {
        if (a.id < b.id && a.employeeId === b.employeeId && a.date === b.date) {
          expect(a.endMinutes <= b.startMinutes || b.endMinutes <= a.startMinutes, `${a.id}/${b.id}`).toBe(true)
        }
      }
    }
  })
})

describe('second-week seed', () => {
  it('has unique appointment and absence ids across both weeks', () => {
    const d = createSeedData('2026-12-30')
    expect(new Set(d.appointments.map((a) => a.id)).size).toBe(d.appointments.length)
    expect(new Set(d.absences.map((a) => a.id)).size).toBe(d.absences.length)
    expect(d.absences.map((a) => a.id)).toContain('abs-sari-wed')
  })

  // Every weekday, including month and year boundaries: next week's Wednesday keeps both scenarios.
  for (let i = 0; i < 9; i++) {
    const today = addDays('2026-12-28', i)
    it(`keeps the next-week substitute scenarios when opened on ${today}`, () => {
      const d = createSeedData(today)
      const nextWed = addDays(startOfWeek(today), 9)
      expect(nextWed > today).toBe(true)
      const free = (start: number) => {
        const a = d.appointments.find((x) => x.date === nextWed && x.employeeId === 'emp-aino' && x.startMinutes === hm(start))!
        return checkAllEmployees(d, a, { ignoreAppointmentId: a.id })
          .filter((r) => r.employee.id !== a.employeeId && r.reasons.length === 0)
          .map((r) => r.employee.id)
      }
      expect(free(8).sort()).toEqual(['emp-joonas', 'emp-mika'])
      expect(free(13)).toEqual([])
    })
  }
})

describe('seed data against the scheduling rules', () => {
  // Includes a year boundary and a weekend.
  for (const today of ['2026-03-04', '2026-12-31', '2027-01-03', '2028-02-29']) {
    const d = createSeedData(today)
    const wednesday = addDays(startOfWeek(today), 2)

    it(`has no rule violations in ${today}`, () => {
      for (const a of d.appointments) {
        const reasons = checkEmployeeAvailability(d, a, { ignoreAppointmentId: a.id })
        expect(reasons, a.id).toEqual([])
      }
    })

    it(`keeps the substitute scenarios in ${today}`, () => {
      const asProposal = (id: string) => {
        const a = d.appointments.find((x) => x.id === id)!
        return { customerId: a.customerId, date: a.date, startMinutes: a.startMinutes, endMinutes: a.endMinutes }
      }
      const free = (id: string) => {
        const a = d.appointments.find((x) => x.id === id)!
        return checkAllEmployees(d, asProposal(id), { ignoreAppointmentId: id })
          .filter((r) => r.employee.id !== a.employeeId && r.reasons.length === 0)
          .map((r) => r.employee.id)
      }
      const wed = d.appointments.filter((a) => a.date === wednesday)
      const morning = wed.find((a) => a.employeeId === 'emp-aino' && a.startMinutes === hm(8))!
      const vuosaari = wed.find((a) => a.startMinutes === hm(13) && a.endMinutes === hm(15) && a.employeeId !== 'emp-sari')
      expect(free(morning.id).length).toBeGreaterThanOrEqual(2)
      if (vuosaari) expect(free(vuosaari.id)).toEqual([])
    })
  }
})
