import type { ReplacementRequest } from '../domain/types'

/**
 * Messaging abstraction. The demo implementation (Phase 4) only stores
 * messages in the browser; a real integration (e.g. SMS) could replace it.
 */
export interface MessagingService {
  sendReplacementRequest(request: ReplacementRequest): Promise<void>
}
