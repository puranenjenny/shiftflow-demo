import type { AppointmentProposal } from './availability'
import type { CleaningAppointment } from './types'

export const DEFAULT_SERVICE = 'Siivouskäynti'

/** Deterministic unique id: apt-new-1, apt-new-2, ... */
export function nextAppointmentId(appointments: CleaningAppointment[]): string {
  const used = new Set(appointments.map((a) => a.id))
  let n = 1
  while (used.has(`apt-new-${n}`)) n++
  return `apt-new-${n}`
}

export function buildAppointment(
  id: string,
  proposal: AppointmentProposal,
  service: string = DEFAULT_SERVICE,
): CleaningAppointment {
  return { id, ...proposal, service, status: 'scheduled' }
}
