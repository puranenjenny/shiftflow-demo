import { AppointmentWhen } from "../calendar/AppointmentWhen";
import { caseStateOf, currentCase, displayStatus, retryCandidateIds } from "../../domain/replacementRequests";
import type { CaseState } from "../../domain/replacementRequests";
import { findSubstitutes } from "../../domain/substitutes";
import { useApp } from "../../state/AppContext";
import type { ReplacementRequest } from "../../domain/types";
import type { UnavailableReason } from "../../domain/availability";
import {
  reasonMessage,
  relevantReasons,
  warningMessage,
} from "../calendar/messages";
import {
  CLOSE_REASON_LABEL,
  REQUEST_STATUS_ICON,
  REQUEST_STATUS_LABEL,
} from "../calendar/requestMessages";

const CASE_STATUS: Record<CaseState, { icon: string; label: string }> = {
  pending: { icon: "⏳", label: "Sijaispyynnöt lähetetty" },
  unresolved: { icon: "⚠", label: "Tarvitsee sijaisen" },
  resolved: { icon: "✓", label: "Sijainen vahvistettu" },
};

const CASE_ORDER: Record<CaseState, number> = { unresolved: 0, pending: 1, resolved: 2 };

/** Someone absent on a day off is listed with just those two causes; others use the normal filter. */
function unavailableReasons(reasons: UnavailableReason[]): UnavailableReason[] {
  const hasBoth =
    reasons.some((r) => r.code === "day-off") &&
    reasons.some((r) => r.code === "absence");
  return hasBoth
    ? reasons.filter((r) => r.code === "day-off" || r.code === "absence")
    : relevantReasons(reasons);
}

function RequestStatus({ request }: { request: ReplacementRequest }) {
  const shown = displayStatus(request)
  return (
    <span className={`request-badge request-${shown}`}>
      <span aria-hidden="true">{REQUEST_STATUS_ICON[shown]} </span>
      {REQUEST_STATUS_LABEL[shown]}
    </span>
  )
}

function RequestLine({ request }: { request: ReplacementRequest | undefined }) {
  if (!request) return null
  return (
    <div className="candidate-request">
      <RequestStatus request={request} />
      {request.closeReason && <span className="hint"> {CLOSE_REASON_LABEL[request.closeReason]}</span>}
    </div>
  )
}

/** Supervisor overview of appointments that need a substitute, with ranked candidates computed live on every render. */
export function SubstitutePanel() {
  const { state, dispatch } = useApp();
  const { data } = state;
  const cases = data.appointments
    .map((a) => ({ a, caseState: caseStateOf(data, a) }))
    .filter((c): c is { a: typeof c.a; caseState: CaseState } => c.caseState !== null)
    .sort(
      (x, y) =>
        CASE_ORDER[x.caseState] - CASE_ORDER[y.caseState] ||
        x.a.date.localeCompare(y.a.date) ||
        x.a.startMinutes - y.a.startMinutes,
    );

  return (
    <section className="panel" aria-labelledby="substitute-heading">
      <div className="panel-header">
        <h3 id="substitute-heading">Sijaisten haku</h3>
      </div>
      <p className="hint">
        Varausaste kertoo, kuinka suuri osa työajasta on jo varattu käynneille.
      </p>
      {cases.length === 0 ? (
        <p className="hint">Ei käyntejä, jotka tarvitsevat sijaisen.</p>
      ) : (
        <ul className="substitute-list">
          {cases.map(({ a, caseState }) => {
            const customer = data.customers.find((c) => c.id === a.customerId);
            const absent = data.employees.find((e) => e.id === a.employeeId);
            const requests = currentCase(data.replacementRequests, a.id);
            const resolved = caseState === "resolved";
            const originalId = requests[0]?.originalEmployeeId ?? a.employeeId;
            const original = data.employees.find((e) => e.id === originalId);
            const requestOf = new Map(requests.map((r) => [r.candidateEmployeeId, r]))
            const retryable = retryCandidateIds(data, a).length;
            const { candidates, dayOff, unavailable } = resolved
              ? { candidates: [], dayOff: [], unavailable: [] }
              : findSubstitutes(data, a);
            const status = CASE_STATUS[caseState];
            return (
              <li
                key={a.id}
                className={`substitute-item substitute-${caseState}`}
                aria-labelledby={`sub-${a.id}`}
              >
                <div className="substitute-card-header">
                  <div className="substitute-card-top">
                    <span className="substitute-when">
                      <AppointmentWhen appointment={a} />
                    </span>
                    <span className="substitute-status">
                      <span aria-hidden="true">{status.icon} </span>
                      {status.label}
                    </span>
                  </div>
                  <h4 id={`sub-${a.id}`}>{customer?.name}</h4>
                  <p className="hint">
                    {customer?.district} · poissa: {resolved ? original?.name : absent?.name}
                  </p>
                  {customer && (
                    <p className="hint">
                      Asiakas: {customer.phone} · {customer.email}
                    </p>
                  )}
                </div>
                {resolved && (
                  <p className="request-feedback">
                    <span aria-hidden="true">✓ </span>
                    Sijainen: <strong>{absent?.name}</strong> · {absent?.phone}
                  </p>
                )}
                {resolved && requests.length > 0 && (
                  <>
                    <h5>Sijaispyynnöt</h5>
                    <ul className="contact-list" aria-label="Sijaispyyntöjen tilat">
                      {requests.map((r) => (
                        <li key={r.id}>
                          <div className="candidate-head">
                            <strong>{data.employees.find((e) => e.id === r.candidateEmployeeId)?.name}</strong>
                            <RequestStatus request={r} />
                          </div>
                          {r.closeReason && <div className="hint">{CLOSE_REASON_LABEL[r.closeReason]}</div>}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {!resolved && candidates.length > 0 && (
                  <>
                    <h5>Sopivat sijaiset</h5>
                    <ol className="candidate-list" aria-label="Sopivat sijaiset parhaasta alkaen">
                      {candidates.map((c) => {
                        const r = requestOf.get(c.employee.id)
                        return (
                          <li key={c.employee.id}>
                            <div className="candidate-head">
                              <span>
                                <strong>{c.employee.name}</strong>
                                <span className="hint"> · {c.employee.phone}</span>
                              </span>
                              <span className="avail avail-yes">✓ Käytettävissä</span>
                            </div>
                            <div className="hint">
                              Päivän varausaste {c.dailyLoadPercent} % · viikon varausaste {c.weeklyLoadPercent} % ·
                              siirtymäaika {c.travelMinutes} min
                            </div>
                            {r && (
                              <div className="candidate-request">
                                <RequestStatus request={r} />
                                {r.closeReason && <span className="hint"> {CLOSE_REASON_LABEL[r.closeReason]}</span>}
                              </div>
                            )}
                            {c.warnings.map((w) => (
                              <p key={w.code} className="form-warnings" role="note">
                                {warningMessage(w)}
                              </p>
                            ))}
                          </li>
                        )
                      })}
                    </ol>
                  </>
                )}
                {!resolved && candidates.length === 0 && caseState === "unresolved" && (
                  <p className="form-errors">
                    <span aria-hidden="true">✕ </span>
                    Ei sopivaa sijaista. Tarkista syyt alta ja järjestä sijaisuus manuaalisesti tai siirrä käynti
                    tarvittaessa.
                  </p>
                )}
                {caseState === "pending" && (
                  <div className="details-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        dispatch({ type: "cancel-requests", appointmentId: a.id, now: new Date().toISOString() })
                      }
                    >
                      Peruuta sijaispyynnöt
                    </button>
                  </div>
                )}
                {caseState === "unresolved" && retryable > 0 && (
                  <div className="details-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        dispatch({ type: "retry-requests", appointmentId: a.id, now: new Date().toISOString() })
                      }
                    >
                      Lähetä pyynnöt uudelleen
                    </button>
                  </div>
                )}
                {caseState === "unresolved" && retryable === 0 && candidates.length > 0 && (
                  <p className="hint">
                    Kaikki sopivat sijaiset ovat jo hylänneet pyynnön. Voit muokata käyntiä tai ottaa yhteyttä
                    manuaalisesti.
                  </p>
                )}                {dayOff.length > 0 && (
                  <>
                    <h5>Vapaapäivä</h5>
                    <p className="hint">
                      Ei automaattista ehdotusta. Vaihtoehto manuaaliseen
                      yhteydenottoon.
                    </p>
                    <ul className="contact-list">
                      {dayOff.map((u) => (
                        <li key={u.employee.id}>
                          <strong>{u.employee.name}</strong>
                          <span className="hint"> · {u.employee.phone}</span>
                          <RequestLine request={requestOf.get(u.employee.id)} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {unavailable.length > 0 && (
                  <details className="unavailable-group">
                    <summary>Ei käytettävissä ({unavailable.length})</summary>
                    <ul className="reason-list">
                      {unavailable.map((u) => (
                        <li key={u.employee.id}>
                          <strong>{u.employee.name}</strong>
                          <span className="hint"> · {u.employee.phone}</span>
                          <RequestLine request={requestOf.get(u.employee.id)} />
                          <ul>
                            {unavailableReasons(u.reasons).map((r, i) => (
                              <li key={i}>{reasonMessage(r, data)}</li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
