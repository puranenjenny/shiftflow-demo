import { formatDateFi, formatMinutes } from "../../domain/dates";
import { findSubstitutes } from "../../domain/substitutes";
import { useApp } from "../../state/AppContext";
import type { UnavailableReason } from "../../domain/availability";
import {
  reasonMessage,
  relevantReasons,
  warningMessage,
} from "../calendar/messages";

/** Someone absent on a day off is listed with just those two causes; others use the normal filter. */
function unavailableReasons(reasons: UnavailableReason[]): UnavailableReason[] {
  const hasBoth =
    reasons.some((r) => r.code === "day-off") &&
    reasons.some((r) => r.code === "absence");
  return hasBoth
    ? reasons.filter((r) => r.code === "day-off" || r.code === "absence")
    : relevantReasons(reasons);
}

/** Supervisor overview of appointments that need a substitute, with ranked candidates computed live on every render. */
export function SubstitutePanel() {
  const { state } = useApp();
  const { data } = state;
  const needing = data.appointments
    .filter((a) => a.status === "needs-substitute")
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.startMinutes - b.startMinutes,
    );

  return (
    <section className="panel" aria-labelledby="substitute-heading">
      <div className="panel-header">
        <h3 id="substitute-heading">Sijaisten haku</h3>
      </div>
      <p className="hint">
        Varausaste kertoo, kuinka suuri osa työajasta on jo varattu käynneille.
      </p>
      {needing.length === 0 ? (
        <p className="hint">Ei käyntejä, jotka tarvitsevat sijaisen.</p>
      ) : (
        <ul className="substitute-list">
          {needing.map((a) => {
            const customer = data.customers.find((c) => c.id === a.customerId);
            const absent = data.employees.find((e) => e.id === a.employeeId);
            const { candidates, dayOff, unavailable } = findSubstitutes(
              data,
              a,
            );
            return (
              <li
                key={a.id}
                className="substitute-item"
                aria-labelledby={`sub-${a.id}`}
              >
                <div className="substitute-card-header">
                  <div className="substitute-card-top">
                    <span className="substitute-when">
                      {formatDateFi(a.date)} {formatMinutes(a.startMinutes)}–
                      {formatMinutes(a.endMinutes)}
                    </span>
                    <span className="substitute-status">
                      <span aria-hidden="true">⚠ </span>Tarvitsee sijaisen
                    </span>
                  </div>
                  <h4 id={`sub-${a.id}`}>{customer?.name}</h4>
                  <p className="hint">
                    {customer?.district} · poissa: {absent?.name}
                  </p>
                  {customer && (
                    <p className="hint">
                      Asiakas: {customer.phone} · {customer.email}
                    </p>
                  )}
                </div>
                {candidates.length === 0 ? (
                  <p className="form-errors">
                    <span aria-hidden="true">✕ </span>
                    Ei sopivaa sijaista. Tarkista syyt alta ja järjestä
                    sijaisuus manuaalisesti tai siirrä käynti tarvittaessa.
                  </p>
                ) : (
                  <>
                    <h5>Sopivat sijaiset</h5>
                    <ol
                      className="candidate-list"
                      aria-label="Sopivat sijaiset parhaasta alkaen"
                    >
                      {candidates.map((c) => (
                        <li key={c.employee.id}>
                          <div className="candidate-head">
                            <span>
                              <strong>{c.employee.name}</strong>
                              <span className="hint">
                                {" "}
                                · {c.employee.phone}
                              </span>
                            </span>
                            <span className="avail avail-yes">
                              ✓ Käytettävissä
                            </span>
                          </div>
                          <div className="hint">
                            Päivän varausaste {c.dailyLoadPercent} % · viikon
                            varausaste {c.weeklyLoadPercent} % · siirtymäaika{" "}
                            {c.travelMinutes} min
                          </div>
                          {c.warnings.map((w) => (
                            <p
                              key={w.code}
                              className="form-warnings"
                              role="note"
                            >
                              {warningMessage(w)}
                            </p>
                          ))}
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                {dayOff.length > 0 && (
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
