import { useState } from 'react'
import { formatDateFi, formatMinutes, weekdayName } from '../../domain/dates'
import { canReconsider, evaluateAcceptance } from '../../domain/replacementRequests'
import { findSubstitutes } from '../../domain/substitutes'
import type { ReplacementRequest } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { durationFi, warningMessage } from '../calendar/messages'
import { acceptProblemMessage, CLOSE_REASON_LABEL, REQUEST_STATUS_ICON, REQUEST_STATUS_LABEL } from '../calendar/requestMessages'

interface Feedback {
  kind: 'success' | 'info' | 'error'
  text: string
}

/** The employee's substitute requests: pending ones first, history (accepted, declined, closed) in a collapsed section. */
export function RequestList({ employeeId }: { employeeId: string }) {
  const { state, dispatch } = useApp()
  const { data } = state
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const mine = data.replacementRequests
    .filter((r) => r.candidateEmployeeId === employeeId && data.appointments.some((a) => a.id === r.appointmentId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const pending = mine.filter((r) => r.status === 'pending')
  const history = mine.filter((r) => r.status !== 'pending')

  const accept = (request: ReplacementRequest) => {
    const problem = evaluateAcceptance(data, request.id)
    dispatch({ type: 'accept-request', requestId: request.id, now: new Date().toISOString() })
    if (problem === null) {
      setFeedback({ kind: 'success', text: 'Sijaisuus on vahvistettu. Käynti näkyy nyt kalenterissasi.' })
    } else {
      setFeedback({ kind: 'error', text: acceptProblemMessage(problem) })
    }
  }
  const decline = (request: ReplacementRequest) => {
    dispatch({ type: 'decline-request', requestId: request.id, now: new Date().toISOString() })
    setFeedback({ kind: 'info', text: 'Pyyntö on hylätty. Voit vielä muuttaa päätöstäsi, jos sijaisuutta ei ole vielä täytetty.' })
  }

  const renderItem = (r: ReplacementRequest) => {
    const a = data.appointments.find((x) => x.id === r.appointmentId)
    if (!a) return null
    const customer = data.customers.find((c) => c.id === a.customerId)
    const candidate = findSubstitutes(data, a).candidates.find((c) => c.employee.id === employeeId)
    const open = r.status === 'pending'
    const reconsider = canReconsider(data, r)
    return (
      <li key={r.id} className={`request-item request-${r.status}`} aria-labelledby={`req-${r.id}`}>
        <div className="request-header">
          <div className="substitute-card-top">
            <span className="substitute-when">
              {weekdayName(a.date)} {formatDateFi(a.date)} {formatMinutes(a.startMinutes)}–{formatMinutes(a.endMinutes)}
            </span>
            <span className="substitute-status">
              <span aria-hidden="true">{REQUEST_STATUS_ICON[r.status]} </span>
              {REQUEST_STATUS_LABEL[r.status]}
            </span>
          </div>
          <h4 id={`req-${r.id}`}>{customer?.name}</h4>
          <p className="request-meta">
            {customer?.district} · kesto {durationFi(a.endMinutes - a.startMinutes)}
          </p>
        </div>
        <dl className="request-details">
          <div>
            <dt>Palvelu</dt>
            <dd>{a.service}</dd>
          </div>
          {(open || reconsider) && (
            <div>
              <dt>Siirtymäaika</dt>
              <dd>{candidate ? `${candidate.travelMinutes} min` : 'Et ole enää käytettävissä tähän aikaan.'}</dd>
            </div>
          )}
          {a.notes && (
            <div className="request-detail-wide">
              <dt>Lisätiedot</dt>
              <dd>{a.notes}</dd>
            </div>
          )}
        </dl>
        {(open || reconsider) &&
          candidate?.warnings.map((w) => (
            <p key={w.code} className="form-warnings request-note" role="note">
              {warningMessage(w)}
            </p>
          ))}
        {r.status === 'accepted' && <p className="hint request-note">Käynti on kalenterissasi.</p>}
        {r.closeReason && <p className="hint request-note">{CLOSE_REASON_LABEL[r.closeReason]}</p>}
        {(open || r.status === 'declined') && (
          <div className="request-actions">
            {open && (
              <>
                <button type="button" className="btn" onClick={() => decline(r)}>
                  Hylkää
                </button>
                <button type="button" className="btn btn-primary" onClick={() => accept(r)}>
                  Hyväksy
                </button>
              </>
            )}
            {r.status === 'declined' && (
              <button type="button" className="btn" disabled={!reconsider} onClick={() => accept(r)}>
                Hyväksy sittenkin
              </button>
            )}
          </div>
        )}
      </li>
    )
  }

  return (
    <section className="panel request-panel" aria-labelledby="requests-heading">
      <h3 id="requests-heading" aria-live="polite">
        Sijaispyynnöt ({pending.length})
      </h3>
      {feedback && (
        <p className={feedback.kind === 'error' ? 'form-errors' : 'request-feedback'} role={feedback.kind === 'error' ? 'alert' : 'status'}>
          <span aria-hidden="true">{feedback.kind === 'error' ? '✕ ' : feedback.kind === 'success' ? '✓ ' : 'ℹ '}</span>
          {feedback.text}
        </p>
      )}
      {pending.length > 0 ? (
        <ul className="request-list">{pending.map(renderItem)}</ul>
      ) : (
        <p className="hint">Ei vastausta odottavia pyyntöjä.</p>
      )}
      {history.length > 0 && (
        <details className="request-history">
          <summary>Aiemmat sijaispyynnöt ({history.length})</summary>
          <ul className="request-list">{history.map(renderItem)}</ul>
        </details>
      )}
    </section>
  )
}
