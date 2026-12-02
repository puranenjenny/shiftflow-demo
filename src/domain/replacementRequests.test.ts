import { describe, expect, it } from 'vitest'
import { appReducer, createInitialState } from '../state/appState'
import type { AppAction, AppState } from '../state/appState'
import { loadState, saveState, STORAGE_KEY } from '../state/storage'
import { hm } from './dates'
import { canReconsider, caseStateOf, currentCase, displayStatus, evaluateAcceptance, latestRequestPerAppointment, pendingRequests } from './replacementRequests'
import type { CleaningAppointment } from './types'

const TODAY = '2026-03-02'
const WED = '2026-03-04'
const NOW = '2026-03-02T10:00:00.000Z'

const run = (state: AppState, ...actions: AppAction[]) => actions.reduce(appReducer, state)
const absent = (id = 'abs-1', employeeId = 'emp-aino'): AppAction => ({
  type: 'add-absence',
  absence: { id, employeeId, category: 'sick', startDate: WED, endDate: WED },
  today: TODAY,
  now: NOW,
})
const find = (s: AppState, id: string) => s.data.appointments.find((a) => a.id === id) as CleaningAppointment
const morningOf = (s: AppState) =>
  s.data.appointments.find((a) => a.employeeId === 'emp-aino' && a.date === WED && a.startMinutes === hm(8)) as CleaningAppointment
const afternoonOf = (s: AppState) =>
  s.data.appointments.find((a) => a.employeeId === 'emp-aino' && a.date === WED && a.startMinutes === hm(13)) as CleaningAppointment
const reqOf = (s: AppState, appointmentId: string, employeeId: string) =>
  s.data.replacementRequests.find((r) => r.appointmentId === appointmentId && r.candidateEmployeeId === employeeId)!

const start = () => run(createInitialState(TODAY), absent())
const accept = (id: string): AppAction => ({ type: 'accept-request', requestId: id, now: NOW })
const decline = (id: string): AppAction => ({ type: 'decline-request', requestId: id, now: NOW })

describe('automatic requests', () => {
  it('sends requests to every eligible candidate and leaves the no-substitute case unresolved', () => {
    const s = start()
    const morning = morningOf(s)
    expect(s.data.replacementRequests.map((r) => r.candidateEmployeeId).sort()).toEqual(['emp-joonas', 'emp-mika'])
    expect(pendingRequests(s.data.replacementRequests, morning.id)).toHaveLength(2)
    expect(morning.status).toBe('replacement-requested')
    expect(caseStateOf(s.data, morning)).toBe('pending')
    expect(afternoonOf(s).status).toBe('needs-substitute')
    expect(caseStateOf(s.data, afternoonOf(s))).toBe('unresolved')
  })

  it('does not create duplicates on retry while requests are pending', () => {
    const s = start()
    const again = run(s, { type: 'retry-requests', appointmentId: morningOf(s).id, now: NOW })
    expect(again).toBe(s)
  })

  it('does not request day-off or absent employees', () => {
    const s = start()
    const ids = s.data.replacementRequests.map((r) => r.candidateEmployeeId)
    expect(ids).not.toContain('emp-sari')
    expect(ids).not.toContain('emp-liisa')
  })
})

describe('accepting', () => {
  it('first valid acceptance reassigns the appointment and closes competitors in one step', () => {
    const s = start()
    const morning = morningOf(s)
    const mika = reqOf(s, morning.id, 'emp-mika')
    const done = run(s, accept(mika.id))
    expect(find(done, morning.id)).toMatchObject({ employeeId: 'emp-mika', status: 'scheduled' })
    expect(reqOf(done, morning.id, 'emp-mika').status).toBe('accepted')
    expect(reqOf(done, morning.id, 'emp-joonas')).toMatchObject({ status: 'filled', closeReason: 'substitute-confirmed' })
    expect(caseStateOf(done.data, find(done, morning.id))).toBe('resolved')
  })

  it('rejects a second acceptance after the case is filled', () => {
    const s = start()
    const morning = morningOf(s)
    const done = run(s, accept(reqOf(s, morning.id, 'emp-mika').id))
    const joonas = reqOf(done, morning.id, 'emp-joonas')
    expect(evaluateAcceptance(done.data, joonas.id)).toBe('filled')
    expect(run(done, accept(joonas.id))).toBe(done)
  })

  it('expires the request when the candidate is no longer available', () => {
    const s = start()
    const morning = morningOf(s)
    const mika = reqOf(s, morning.id, 'emp-mika')
    const blocked = run(s, absent('abs-mika', 'emp-mika'))
    expect(evaluateAcceptance(blocked.data, mika.id)).toBe('unavailable')
    const done = run(blocked, accept(mika.id))
    expect(reqOf(done, morning.id, 'emp-mika')).toMatchObject({ status: 'expired', closeReason: 'unavailable' })
    expect(find(done, morning.id).employeeId).toBe('emp-aino')
    expect(find(done, morning.id).status).toBe('replacement-requested') // Joonas is still pending
  })
})

describe('declining and reconsidering', () => {
  it('returns to needs-substitute when everyone declined, and retry skips decliners', () => {
    const s = start()
    const morning = morningOf(s)
    const done = run(s, decline(reqOf(s, morning.id, 'emp-mika').id), decline(reqOf(s, morning.id, 'emp-joonas').id))
    expect(find(done, morning.id).status).toBe('needs-substitute')
    const retried = run(done, { type: 'retry-requests', appointmentId: morning.id, now: NOW })
    expect(retried).toBe(done) // both candidates declined in the current case
  })

  it('allows "Hyväksy sittenkin" while the case is open, with the same revalidation', () => {
    const s = start()
    const morning = morningOf(s)
    const mika = reqOf(s, morning.id, 'emp-mika')
    const declined = run(s, decline(mika.id))
    expect(canReconsider(declined.data, reqOf(declined, morning.id, 'emp-mika'))).toBe(true)
    const done = run(declined, accept(mika.id))
    expect(find(done, morning.id)).toMatchObject({ employeeId: 'emp-mika', status: 'scheduled' })
    expect(reqOf(done, morning.id, 'emp-joonas').status).toBe('filled')
  })

  it('disables reconsidering once another substitute is confirmed', () => {
    const s = start()
    const morning = morningOf(s)
    const declined = run(s, decline(reqOf(s, morning.id, 'emp-mika').id))
    const done = run(declined, accept(reqOf(declined, morning.id, 'emp-joonas').id))
    const mika = reqOf(done, morning.id, 'emp-mika')
    expect(canReconsider(done.data, mika)).toBe(false)
    expect(run(done, accept(mika.id))).toBe(done)
  })

  it('disables reconsidering after supervisor cancellation or an appointment edit, and starts a new case on retry', () => {
    const s = start()
    const morning = morningOf(s)
    const declined = run(s, decline(reqOf(s, morning.id, 'emp-mika').id))
    const cancelled = run(declined, { type: 'cancel-requests', appointmentId: morning.id, now: NOW })
    expect(reqOf(cancelled, morning.id, 'emp-joonas')).toMatchObject({ status: 'cancelled', closeReason: 'supervisor-cancelled' })
    expect(canReconsider(cancelled.data, reqOf(cancelled, morning.id, 'emp-mika'))).toBe(false)
    expect(find(cancelled, morning.id).status).toBe('needs-substitute')
    const retried = run(cancelled, { type: 'retry-requests', appointmentId: morning.id, now: NOW })
    expect(pendingRequests(retried.data.replacementRequests, morning.id).map((r) => r.candidateEmployeeId).sort()).toEqual(['emp-joonas', 'emp-mika'])
    expect(new Set(retried.data.replacementRequests.map((r) => r.caseId)).size).toBe(2)
  })
})

describe('outdated requests', () => {
  it('shows a declined request of a cancelled case as cancelled and keeps one card per employee and appointment', () => {
    const s = start()
    const morning = morningOf(s)
    const declined = run(s, decline(reqOf(s, morning.id, 'emp-mika').id))
    const cancelled = run(declined, { type: 'cancel-requests', appointmentId: morning.id, now: NOW })
    const mika = reqOf(cancelled, morning.id, 'emp-mika')
    expect(mika.status).toBe('declined') // underlying history is preserved
    expect(displayStatus(mika)).toBe('cancelled')
    expect(canReconsider(cancelled.data, mika)).toBe(false)

    const retried = run(cancelled, { type: 'retry-requests', appointmentId: morning.id, now: NOW })
    const recancelled = run(retried, { type: 'cancel-requests', appointmentId: morning.id, now: NOW })
    const shown = latestRequestPerAppointment(recancelled.data.replacementRequests).filter((r) => r.candidateEmployeeId === 'emp-mika')
    expect(recancelled.data.replacementRequests.filter((r) => r.candidateEmployeeId === 'emp-mika')).toHaveLength(2)
    expect(shown).toHaveLength(1)
    expect(displayStatus(shown[0]!)).toBe('cancelled')
  })

  it('keeps a declined request declined when another substitute filled the case', () => {
    const s = start()
    const morning = morningOf(s)
    const declined = run(s, decline(reqOf(s, morning.id, 'emp-mika').id))
    const done = run(declined, accept(reqOf(declined, morning.id, 'emp-joonas').id))
    expect(displayStatus(reqOf(done, morning.id, 'emp-mika'))).toBe('declined')
  })

  it('closes pending requests when the appointment is cancelled', () => {
    const s = start()
    const morning = morningOf(s)
    const done = run(s, { type: 'cancel-appointment', appointmentId: morning.id })
    expect(pendingRequests(done.data.replacementRequests, morning.id)).toHaveLength(0)
    expect(reqOf(done, morning.id, 'emp-mika')).toMatchObject({ status: 'cancelled', closeReason: 'appointment-cancelled' })
    expect(evaluateAcceptance(done.data, reqOf(done, morning.id, 'emp-mika').id)).toBe('appointment-changed')
  })

  it('closes pending requests when the appointment is manually reassigned', () => {
    const s = start()
    const morning = morningOf(s)
    const done = run(s, {
      type: 'update-appointment',
      appointmentId: morning.id,
      changes: { customerId: morning.customerId, employeeId: 'emp-mika', date: morning.date, startMinutes: morning.startMinutes, endMinutes: morning.endMinutes },
    })
    expect(find(done, morning.id)).toMatchObject({ employeeId: 'emp-mika', status: 'scheduled' })
    expect(pendingRequests(done.data.replacementRequests, morning.id)).toHaveLength(0)
    expect(reqOf(done, morning.id, 'emp-joonas').closeReason).toBe('appointment-changed')
  })
})

describe('absence removal', () => {
  it('closes open cases but never undoes a confirmed substitute', () => {
    const s = start()
    const morning = morningOf(s)
    const confirmed = run(s, accept(reqOf(s, morning.id, 'emp-mika').id))
    const removed = run(confirmed, { type: 'remove-absence', absenceId: 'abs-1', now: NOW })
    expect(find(removed, morning.id)).toMatchObject({ employeeId: 'emp-mika', status: 'scheduled' })
    expect(afternoonOf(removed).status).toBe('scheduled')
  })

  it('cancels pending requests when no absence affects the appointment any more', () => {
    const s = start()
    const morning = morningOf(s)
    const removed = run(s, { type: 'remove-absence', absenceId: 'abs-1', now: NOW })
    expect(find(removed, morning.id).status).toBe('scheduled')
    expect(pendingRequests(removed.data.replacementRequests, morning.id)).toHaveLength(0)
    expect(reqOf(removed, morning.id, 'emp-mika').closeReason).toBe('absence-removed')
  })

  it('does not add an overlapping absence, so the existing case is unaffected', () => {
    const s = run(start(), {
      type: 'add-absence',
      absence: { id: 'abs-2', employeeId: 'emp-aino', category: 'other', startDate: WED, endDate: WED, timeRange: { startMinutes: hm(8), endMinutes: hm(9) } },
      today: TODAY,
      now: NOW,
    })
    // The second absence overlaps the first and is rejected, so state is unchanged.
    expect(s.data.absences.filter((a) => a.employeeId === 'emp-aino' && a.startDate === WED)).toHaveLength(1)
  })
})

describe('persistence', () => {
  it('round-trips requests and does not create new ones on reload', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as Storage
    const s = start()
    saveState(s, storage)
    const loaded = loadState(storage)
    expect(loaded.status).toBe('ok')
    if (loaded.status === 'ok') {
      expect(loaded.state.data.replacementRequests).toEqual(s.data.replacementRequests)
      expect(currentCase(loaded.state.data.replacementRequests, morningOf(s).id)).toHaveLength(2)
    }
    expect(store.has(STORAGE_KEY)).toBe(true)
  })
})
