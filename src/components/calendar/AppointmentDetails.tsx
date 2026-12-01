import { useState } from 'react'
import { formatDateFi, formatMinutes, weekdayName } from '../../domain/dates'
import type { SchedulingData } from '../../domain/availability'
import type { CleaningAppointment } from '../../domain/types'
import { ConfirmDialog } from '../ConfirmDialog'
import { STATUS_ICON, STATUS_LABEL } from './messages'

interface Props {
  appointment: CleaningAppointment
  data: SchedulingData
  onClose: () => void
  /** Supervisor actions; omit both for the read-only employee view. */
  onEdit?: () => void
  onCancelAppointment?: () => void
  onDeleteAppointment?: () => void
}

export function AppointmentDetails({ appointment: a, data, onClose, onEdit, onCancelAppointment, onDeleteAppointment }: Props) {
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null)
  const customer = data.customers.find((c) => c.id === a.customerId)
  const employee = data.employees.find((e) => e.id === a.employeeId)
  const cancelled = a.status === 'cancelled'
  const when = `${weekdayName(a.date)} ${formatDateFi(a.date)}, ${formatMinutes(a.startMinutes)}–${formatMinutes(a.endMinutes)}`
  const canManage = Boolean(onEdit && onCancelAppointment)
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
        {canManage && customer && (
          <>
            <dt>Yhteystiedot</dt>
            <dd>
              {customer.phone}
              <br />
              {customer.email}
            </dd>
          </>
        )}
        <dt>Ajankohta</dt>
        <dd>{when}</dd>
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
      {canManage && cancelled && <p className="details-note">Peruttua käyntiä ei voi muokata.</p>}
      <div className="details-actions">
        {canManage && !cancelled && (
          <>
            <button type="button" className="btn" onClick={onEdit}>
              Muokkaa
            </button>
            <button type="button" className="btn btn-danger" onClick={() => setConfirm('cancel')}>
              Peruuta käynti
            </button>
          </>
        )}
        {canManage && cancelled && onDeleteAppointment && (
          <button type="button" className="btn btn-danger" onClick={() => setConfirm('delete')}>
            Poista kalenterista
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          Sulje tiedot
        </button>
      </div>
      {canManage && (
        <ConfirmDialog
          open={confirm !== null}
          title={confirm === 'delete' ? 'Poistetaanko käynti kalenterista?' : 'Perutaanko käynti?'}
          description={
            confirm === 'delete'
              ? 'Käynti poistetaan pysyvästi kalenterista. Toimintoa ei voi perua.'
              : 'Käynti jää kalenteriin Peruttu-tilassa. Työntekijän aika vapautuu uusiin varauksiin.'
          }
          details={[
            { label: 'Asiakas', value: customer?.name ?? 'tuntematon' },
            { label: 'Päivämäärä', value: `${weekdayName(a.date)} ${formatDateFi(a.date)}` },
            { label: 'Aika', value: `${formatMinutes(a.startMinutes)}–${formatMinutes(a.endMinutes)}` },
          ]}
          confirmLabel={confirm === 'delete' ? 'Poista pysyvästi' : 'Peruuta käynti'}
          cancelLabel="Takaisin"
          onConfirm={() => {
            const action = confirm
            setConfirm(null)
            if (action === 'delete') onDeleteAppointment?.()
            else onCancelAppointment?.()
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </aside>
  )
}
