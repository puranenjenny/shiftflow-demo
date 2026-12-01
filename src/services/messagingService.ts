import type { ReplacementRequest } from '../domain/types'

/**
 * Messaging abstraction. The demo implementation (Phase 4) only stores
 * messages in the browser; a real integration (e.g. SMS) could replace it.
 */
export interface MessagingService {
  sendReplacementRequest(request: ReplacementRequest): Promise<void>
}

/** Simulated delivery: no network, the "sent" messages are only kept for inspection and tests. */
export function createSimulatedMessagingService(): MessagingService & { readonly sent: readonly ReplacementRequest[] } {
  const sent: ReplacementRequest[] = []
  return {
    sent,
    sendReplacementRequest(request) {
      sent.push(request)
      return Promise.resolve()
    },
  }
}
