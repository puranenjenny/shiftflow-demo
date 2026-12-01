import { formatDateFi, formatMinutes, weekdayName } from '../../domain/dates'
import type { SchedulingData } from '../../domain/availability'
import type { CleaningAppointment } from '../../domain/types'
import { STATUS_ICON, STATUS_LABEL } from './messages'

interface Props {
  appointment: CleaningAppointment
  data: SchedulingData
  onClose: () => void
}

export function AppointmentDetails({ appointment: a, data, onClose }: Props) {
  const customer = data.customers.find((c) => c.id === a.customerId)
  const employee = data.employees.find((e) => e.id === a.employeeId)
  return (
    <aside className="panel details" aria-labelledby="details-heading">
      <h3 id="details-heading">Käynnin tiedot</h3>
      <dl>
        <dt>Asiakas</dt>
        <dd>{customer?.name}</dd>
        <dt>Osoite</dt>
        <dd>
          {customer?.address}, {customer?.district}
        </dd>
        <dt>Ajankohta</dt>
        <dd>
          {weekdayName(a.date)} {formatDateFi(a.date)}, {formatMinutes(a.startMinutes)}–{formatMinutes(a.endMinutes)}
        </dd>
        <dt>Työntekijä</dt>
        <dd>{employee?.name}</dd>
        <dt>Palvelu</dt>
        <dd>{a.service}</dd>
        <dt>Tila</dt>
        <dd>
          <span aria-hidden="true">{STATUS_ICON[a.status]} </span>
          {STATUS_LABEL[a.status]}
        </dd>
        {a.notes && (
          <>
            <dt>Lisätiedot</dt>
            <dd>{a.notes}</dd>
          </>
        )}
      </dl>
      <button type="button" className="btn" onClick={onClose}>
        Sulje tiedot
      </button>
    </aside>
  )
}
