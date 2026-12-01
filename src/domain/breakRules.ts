import type { Minutes } from './types'

/**
 * Configurable demo business rules for breaks (not legal requirements). Breaks are advisory:
 * they only produce non-blocking warnings, the supervisor is responsible for sufficient breaks.
 */
export interface BreakRules {
  /** Longest continuous work (appointments plus required travel) before a warning is shown. */
  maxContinuousWorkMinutes: Minutes
  /** Free time needed to count as a break and reset the continuous-work counter. Travel does not count. */
  minBreakMinutes: Minutes
}

export const DEFAULT_BREAK_RULES: BreakRules = {
  maxContinuousWorkMinutes: 4 * 60,
  minBreakMinutes: 30,
}
