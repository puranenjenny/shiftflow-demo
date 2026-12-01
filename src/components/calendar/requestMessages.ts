import type { AcceptanceProblem } from '../../domain/replacementRequests'
import type { ReplacementRequestStatus, RequestCloseReason } from '../../domain/types'

export const REQUEST_STATUS_LABEL: Record<ReplacementRequestStatus, string> = {
  pending: 'Odottaa vastausta',
  accepted: 'Hyväksytty',
  declined: 'Hylätty',
  cancelled: 'Peruttu',
  filled: 'Täytetty',
  expired: 'Vanhentunut',
}

export const REQUEST_STATUS_ICON: Record<ReplacementRequestStatus, string> = {
  pending: '⏳',
  accepted: '✓',
  declined: '✕',
  cancelled: '–',
  filled: '–',
  expired: '–',
}

export const CLOSE_REASON_LABEL: Record<RequestCloseReason, string> = {
  'substitute-confirmed': 'Toinen sijainen on vahvistettu.',
  'supervisor-cancelled': 'Esihenkilö peruutti sijaispyynnöt.',
  'appointment-changed': 'Käynnin tietoja on muutettu.',
  'appointment-cancelled': 'Käynti on peruttu.',
  'absence-removed': 'Poissaolo on poistettu, sijaista ei enää tarvita.',
  unavailable: 'Työntekijä ei ollut enää käytettävissä.',
}

/** Feedback for an accept attempt that did not succeed. */
export function acceptProblemMessage(problem: AcceptanceProblem): string {
  switch (problem) {
    case 'filled':
      return 'Pyyntöä ei voi hyväksyä: toinen sijainen on jo vahvistettu.'
    case 'already-accepted':
      return 'Olet jo hyväksynyt tämän pyynnön.'
    case 'appointment-changed':
      return 'Pyyntöä ei voi hyväksyä: käynnin tietoja on muutettu tai käynti on peruttu.'
    case 'unavailable':
      return 'Pyyntöä ei voi hyväksyä: et ole enää käytettävissä tähän aikaan. Pyyntö on vanhentunut.'
    case 'closed':
    case 'request-not-found':
      return 'Pyyntöä ei voi enää hyväksyä, koska sijaisuuden haku on päättynyt.'
  }
}
