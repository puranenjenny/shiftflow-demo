import { describe, expect, it } from 'vitest'
import { appReducer, createInitialState, resolveInitialState } from './appState'
import { addDays, startOfWeek, weekdayOf } from '../domain/dates'
import { createSeedData } from '../domain/seedData'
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
    expect(bad('{"version":2,"state":{"data":{"employees":[]}}}')).toEqual({ status: 'invalid' })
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
    expect(dates.every((d) => d >= '2026-12-28' && d <= '2027-01-03')).toBe(true)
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
      expect(data.absences.map((a) => weekdayOf(a.startDate))).toEqual([2])
      expect(data.appointments.every((a) => startOfWeek(a.date) === startOfWeek(today))).toBe(true)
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
