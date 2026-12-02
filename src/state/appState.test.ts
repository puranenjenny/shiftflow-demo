import { describe, expect, it } from 'vitest'
import { appReducer, createInitialState, resolveInitialState } from './appState'
import { addDays, startOfWeek, weekdayOf } from '../domain/dates'
import { createSeedData } from '../domain/seedData'
import { checkEmployeeAvailability, type UnavailableReason } from '../domain/availability'
import { relevantReasons } from '../components/calendar/messages'
import { loadState, saveState, STORAGE_KEY, STORAGE_VERSION } from './storage'

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map(Object.entries(initial))
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (k) => store.get(k) ?? null,
    key: (i) => [...store.keys()][i] ?? null,
    removeItem: (k) => void store.delete(k),
    setItem: (k, v) => void store.set(k, v),
  }
}

describe('appReducer', () => {
  it('switches role and selected employee', () => {
    const s0 = createInitialState('2026-03-04')
    const s1 = appReducer(s0, { type: 'set-role', role: 'employee' })
    const s2 = appReducer(s1, { type: 'select-employee', employeeId: 'emp-mika' })
    expect(s2.role).toBe('employee')
    expect(s2.selectedEmployeeId).toBe('emp-mika')
  })

  it('reset-demo restores the initial state', () => {
    const changed = appReducer(createInitialState('2026-03-04'), { type: 'set-role', role: 'employee' })
    expect(appReducer(changed, { type: 'reset-demo', today: '2026-03-04' })).toEqual(
      createInitialState('2026-03-04'),
    )
  })
})

describe('storage', () => {
  it('round-trips state under the project-specific key', () => {
    const storage = memoryStorage()
    const state = createInitialState('2026-03-04')
    saveState(state, storage)
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull()
    expect(loadState(storage)).toEqual({ status: 'ok', state })
  })

  it('does not persist the one-off notice', () => {
    const storage = memoryStorage()
    saveState({ ...createInitialState('2026-03-04'), notice: 'week-refreshed' }, storage)
    expect(loadState(storage)).toMatchObject({ status: 'ok', state: { notice: null } })
  })

  it('reports missing and corrupt storage separately', () => {
    expect(loadState(memoryStorage())).toEqual({ status: 'missing' })
    const bad = (raw: string) => loadState(memoryStorage({ [STORAGE_KEY]: raw }))
    expect(bad('{not json')).toEqual({ status: 'invalid' })
    expect(bad('null')).toEqual({ status: 'invalid' })
    expect(bad('{"version":99}')).toEqual({ status: 'invalid' })
    expect(bad('{"version":9,"state":{"data":{"employees":[]}}}')).toEqual({ status: 'invalid' })
    expect(bad('{"version":5,"state":{}}')).toEqual({ status: 'outdated' })
  })

  it('treats saves from an older storage version as outdated', () => {
    const old = JSON.stringify({ version: 1, state: createInitialState('2026-03-04') })
    expect(loadState(memoryStorage({ [STORAGE_KEY]: old }))).toEqual({ status: 'outdated' })
  })

  it('rejects structurally broken state', () => {
    const good = createInitialState('2026-03-04')
    const wrap = (s: unknown) => JSON.stringify({ version: STORAGE_VERSION, state: s })
    const bad = (s: unknown) => loadState(memoryStorage({ [STORAGE_KEY]: wrap(s) })).status
    expect(bad({ ...good, weekStart: 'yesterday' })).toBe('invalid')
    expect(bad({ ...good, weekStart: '2026-03-04' })).toBe('invalid') // not a Monday
    expect(bad({ ...good, selectedEmployeeId: 'emp-unknown' })).toBe('invalid')
    expect(bad({ ...good, role: 'admin' })).toBe('invalid')
    expect(bad({ ...good, data: { ...good.data, appointments: 'x' } })).toBe('invalid')
  })

  it('rejects wrong inner shapes and unknown enum values that would crash rendering', () => {
    const good = createInitialState('2026-03-04')
    const wrap = (s: unknown) => JSON.stringify({ version: STORAGE_VERSION, state: s })
    const bad = (data: Record<string, unknown>) =>
      loadState(memoryStorage({ [STORAGE_KEY]: wrap({ ...good, data: { ...good.data, ...data } }) })).status
    const emp = good.data.employees[0]!
    const appt = good.data.appointments[0]!
    expect(bad({ employees: [{ ...emp, workingHours: undefined }, ...good.data.employees.slice(1)] })).toBe('invalid')
    expect(bad({ customers: [{ id: 'c' }] })).toBe('invalid')
    expect(bad({ absences: [{ id: 'a', employeeId: emp.id, startDate: 'x', endDate: 'y', category: 'sick' }] })).toBe('invalid')
    expect(bad({ appointments: [{ ...appt, status: 'bogus' }] })).toBe('invalid')
  })
})

describe('resolveInitialState', () => {
  const week = '2026-03-04' // Wednesday; Monday is 2026-03-02

  function saved(state: ReturnType<typeof createInitialState>) {
    const storage = memoryStorage()
    saveState(state, storage)
    return loadState(storage)
  }

  it('creates fresh demo data on first launch without a notice', () => {
    const state = resolveInitialState(loadState(memoryStorage()), week)
    expect(state).toEqual(createInitialState(week))
    expect(state.notice).toBeNull()
  })

  it('keeps user changes within the same week, also on other days of that week', () => {
    const edited = {
      ...appReducer(createInitialState(week), { type: 'set-role', role: 'employee' }),
      selectedEmployeeId: 'emp-mika',
    }
    edited.data = { ...edited.data, appointments: edited.data.appointments.slice(1) }
    for (const day of ['2026-03-02', '2026-03-04', '2026-03-08']) {
      expect(resolveInitialState(saved(edited), day)).toEqual(edited)
    }
  })

  it('regenerates stale data when reopened weeks later and tells the user', () => {
    const edited = appReducer(createInitialState(week), { type: 'set-role', role: 'employee' })
    const state = resolveInitialState(saved(edited), '2026-04-15')
    expect(state.notice).toBe('week-refreshed')
    expect(state.weekStart).toBe('2026-04-13')
    expect(state.role).toBe('supervisor')
    expect(state.data).toEqual(createSeedData('2026-04-15'))
  })

  it('handles the week after Sunday and the year boundary', () => {
    const lastWeek = saved(createInitialState('2026-12-31'))
    expect(resolveInitialState(lastWeek, '2027-01-03').notice).toBeNull() // Sunday of the same week
    const next = resolveInitialState(lastWeek, '2027-01-04')
    expect(next.notice).toBe('week-refreshed')
    expect(next.weekStart).toBe('2027-01-04')

    const state = createInitialState('2026-12-31')
    expect(state.weekStart).toBe('2026-12-28')
    const dates = state.data.appointments.map((a) => a.date)
    expect(dates.every((d) => d >= '2026-12-28' && d <= '2027-01-10')).toBe(true)
    expect(dates).toContain('2027-01-01')
  })

  it('restores valid demo data from corrupt storage with a notice', () => {
    const corrupt = loadState(memoryStorage({ [STORAGE_KEY]: '{broken' }))
    const state = resolveInitialState(corrupt, week)
    expect(state.notice).toBe('storage-recovered')
    expect(state.data).toEqual(createSeedData(week))
  })

  it('restores demo data and tells the user when the save is from an older version', () => {
    const old = loadState(memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, state: {} }) }))
    const state = resolveInitialState(old, week)
    expect(state.notice).toBe('storage-outdated')
    expect(state.data).toEqual(createSeedData(week))
  })

  it('reset always generates data for the current week', () => {
    const stale = createInitialState('2026-03-04')
    const reset = appReducer({ ...stale, notice: 'week-refreshed' }, { type: 'reset-demo', today: '2027-01-02' })
    expect(reset).toEqual(createInitialState('2027-01-02'))
    expect(reset.weekStart).toBe('2026-12-28')
    expect(reset.notice).toBeNull()
  })

  it('keeps the demonstration scenarios in every weekday of the year', () => {
    for (let i = 0; i < 14; i++) {
      const today = addDays('2026-12-24', i)
      const data = createSeedData(today)
      expect(data.appointments).toHaveLength(createSeedData('2026-03-04').appointments.length)
      expect(data.absences.map((a) => weekdayOf(a.startDate))).toEqual([2, 2])
      const nextWeek = addDays(startOfWeek(today), 7)
      expect(data.appointments.every((a) => [startOfWeek(today), nextWeek].includes(startOfWeek(a.date)))).toBe(true)
      expect(data.absences.some((a) => a.startDate > today)).toBe(true)
    }
  })
})

describe('create-appointment', () => {
  const today = '2026-03-04'
  const monday = '2026-03-02'
  const valid = {
    id: 'apt-new-1',
    customerId: 'cus-pasila',
    employeeId: 'emp-aino',
    date: monday,
    startMinutes: 7 * 60,
    endMinutes: 8 * 60,
    service: 'Siivouskäynti',
    status: 'scheduled' as const,
  }

  it('adds a valid appointment and persists it through storage', () => {
    const s0 = createInitialState(today)
    const free = { ...valid, date: addDays(monday, 4), startMinutes: 13 * 60, endMinutes: 14 * 60 }
    const clash = s0.data.appointments.find((a) => a.employeeId === free.employeeId && a.date === free.date)
    const candidate = clash ? { ...free, employeeId: 'emp-aino', startMinutes: 14 * 60, endMinutes: 14 * 60 + 30 } : free
    const s1 = appReducer(s0, { type: 'create-appointment', appointment: candidate })
    if (s1 === s0) throw new Error('expected the appointment to be accepted')
    expect(s1.data.appointments).toHaveLength(s0.data.appointments.length + 1)
    const storage = memoryStorage()
    saveState(s1, storage)
    const reloaded = resolveInitialState(loadState(storage), today)
    expect(reloaded.data.appointments.some((a) => a.id === candidate.id)).toBe(true)
  })

  it('accepts Joonas 11:30-12:30 in Kallio after 08:00-11:00 in Herttoniemi (exact 30 min travel), despite duration warnings', () => {
    const s0 = createInitialState(today)
    const tuesday = addDays(monday, 1)
    const proposal = { customerId: 'cus-kallio', employeeId: 'emp-joonas', date: tuesday, startMinutes: 11 * 60 + 30, endMinutes: 12 * 60 + 30 }
    expect(checkEmployeeAvailability(s0.data, proposal)).toEqual([])
    expect(checkEmployeeAvailability(s0.data, { ...proposal, startMinutes: 11 * 60 + 29 }).map((r) => r.code)).toEqual(['insufficient-travel'])
    const s1 = appReducer(s0, {
      type: 'create-appointment',
      appointment: { id: 'apt-regression', ...proposal, service: 'Siivouskäynti', status: 'scheduled' },
    })
    expect(s1.data.appointments.some((a) => a.id === 'apt-regression')).toBe(true)
  })

  it('rejects an invalid appointment and duplicate ids without changing state', () => {
    const s0 = createInitialState(today)
    const outside = { ...valid, startMinutes: 3 * 60, endMinutes: 4 * 60 }
    expect(appReducer(s0, { type: 'create-appointment', appointment: outside })).toBe(s0)
    const existing = s0.data.appointments[0]!
    expect(appReducer(s0, { type: 'create-appointment', appointment: { ...valid, id: existing.id } })).toBe(s0)
  })

  it('treats storage with malformed appointments as invalid', () => {
    const s = createInitialState(today)
    const broken = { ...s, data: { ...s.data, appointments: [{ id: 'x' }] } }
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(broken) })
    expect(loadState(storage).status).toBe('invalid')
  })
})

describe('update-appointment and cancel-appointment', () => {
  const today = '2026-03-04'
  const s0 = createInitialState(today)
  const target = s0.data.appointments.find(
    (a) => a.status === 'scheduled' && a.endMinutes - a.startMinutes >= 120,
  )!
  const changes = (patch: Partial<typeof target> = {}) => ({
    customerId: target.customerId,
    date: target.date,
    startMinutes: target.startMinutes,
    endMinutes: target.endMinutes,
    employeeId: target.employeeId,
    ...patch,
  })
  const find = (s: typeof s0, id: string) => s.data.appointments.find((a) => a.id === id)!

  it('saves an edit, keeps the id and does not conflict with itself', () => {
    const same = appReducer(s0, { type: 'update-appointment', appointmentId: target.id, changes: changes() })
    expect(same).not.toBe(s0)
    const shorter = appReducer(s0, {
      type: 'update-appointment',
      appointmentId: target.id,
      changes: changes({ endMinutes: target.endMinutes - 30 }),
    })
    const edited = find(shorter, target.id)
    expect(edited.id).toBe(target.id)
    expect(edited.endMinutes).toBe(target.endMinutes - 30)
    expect(shorter.data.appointments).toHaveLength(s0.data.appointments.length)
  })

  it('changes the customer within the same district', () => {
    const original = s0.data.customers.find((c) => c.id === target.customerId)!
    const other = s0.data.customers.find((c) => c.id !== original.id && c.district === original.district)
    if (!other) return
    const s1 = appReducer(s0, { type: 'update-appointment', appointmentId: target.id, changes: changes({ customerId: other.id }) })
    expect(find(s1, target.id).customerId).toBe(other.id)
  })

  it('rejects an invalid edit without changing state', () => {
    const outside = changes({ startMinutes: 3 * 60, endMinutes: 4 * 60 })
    expect(appReducer(s0, { type: 'update-appointment', appointmentId: target.id, changes: outside })).toBe(s0)
    const tooShort = changes({ endMinutes: target.startMinutes + 15 })
    expect(appReducer(s0, { type: 'update-appointment', appointmentId: target.id, changes: tooShort })).toBe(s0)
    expect(appReducer(s0, { type: 'update-appointment', appointmentId: 'missing', changes: changes() })).toBe(s0)
  })

  it('cancels instead of deleting, and rejects repeated cancel and editing', () => {
    const s1 = appReducer(s0, { type: 'cancel-appointment', appointmentId: target.id })
    expect(s1.data.appointments).toHaveLength(s0.data.appointments.length)
    expect(find(s1, target.id).status).toBe('cancelled')
    expect(appReducer(s1, { type: 'cancel-appointment', appointmentId: target.id })).toBe(s1)
    expect(appReducer(s1, { type: 'update-appointment', appointmentId: target.id, changes: changes() })).toBe(s1)
  })

  it('lets cancelled appointments stop blocking availability and travel', () => {
    const proposal = {
      customerId: target.customerId,
      date: target.date,
      startMinutes: target.startMinutes,
      endMinutes: target.endMinutes,
    }
    const employee = s0.data.employees.find((e) => e.id === target.employeeId)!
    const before = checkEmployeeAvailability(s0.data, { ...proposal, employeeId: employee.id })
    expect(before.some((r) => r.code === 'overlap')).toBe(true)
    const s1 = appReducer(s0, { type: 'cancel-appointment', appointmentId: target.id })
    expect(checkEmployeeAvailability(s1.data, { ...proposal, employeeId: employee.id })).toEqual([])
  })

  it('removes only cancelled appointments and persists the removal', () => {
    expect(appReducer(s0, { type: 'delete-appointment', appointmentId: target.id })).toBe(s0)
    expect(appReducer(s0, { type: 'delete-appointment', appointmentId: 'missing' })).toBe(s0)
    const cancelled = appReducer(s0, { type: 'cancel-appointment', appointmentId: target.id })
    const removed = appReducer(cancelled, { type: 'delete-appointment', appointmentId: target.id })
    expect(removed.data.appointments).toHaveLength(s0.data.appointments.length - 1)
    expect(removed.data.appointments.some((a) => a.id === target.id)).toBe(false)
    const storage = memoryStorage()
    saveState(removed, storage)
    const reloaded = resolveInitialState(loadState(storage), today)
    expect(reloaded.data.appointments.some((a) => a.id === target.id)).toBe(false)
  })

  it('persists edited and cancelled appointments through storage', () => {
    const edited = appReducer(s0, {
      type: 'update-appointment',
      appointmentId: target.id,
      changes: changes({ endMinutes: target.endMinutes - 30 }),
    })
    const other = s0.data.appointments.find((a) => a.id !== target.id && a.status === 'scheduled')!
    const s1 = appReducer(edited, { type: 'cancel-appointment', appointmentId: other.id })
    const storage = memoryStorage()
    saveState(s1, storage)
    const reloaded = resolveInitialState(loadState(storage), today)
    expect(find(reloaded, target.id).endMinutes).toBe(target.endMinutes - 30)
    expect(find(reloaded, other.id).status).toBe('cancelled')
  })
})

describe('relevantReasons', () => {
  const r = (code: string, extra: object = {}) => ({ code, ...extra }) as unknown as UnavailableReason
  it('shows only the day-off reason on days off', () => {
    expect(relevantReasons([r('overlap'), r('day-off'), r('overlap')]).map((x) => x.code)).toEqual(['day-off'])
  })
  it('shows a single full-day absence reason and keeps partial-day absences with other reasons', () => {
    const full = [r('overlap'), r('absence', { fullDay: true }), r('absence', { fullDay: true })]
    expect(relevantReasons(full)).toHaveLength(1)
    const partial = [r('overlap'), r('absence', { fullDay: false })]
    expect(relevantReasons(partial)).toHaveLength(2)
  })
})
