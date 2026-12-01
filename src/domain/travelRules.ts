import type { Customer, Minutes } from './types'

/**
 * Simplified demo assumptions, not real travel estimates:
 * all customers are in Helsinki and the buffer depends only on how far apart the two locations are.
 */
export interface TravelRules {
  sameLocationMinutes: Minutes
  sameDistrictMinutes: Minutes
  differentDistrictMinutes: Minutes
}

export const DEFAULT_TRAVEL_RULES: TravelRules = {
  sameLocationMinutes: 0,
  sameDistrictMinutes: 15,
  differentDistrictMinutes: 30,
}

/** Travel time required between two consecutive appointments at the given customers. */
export function travelBufferMinutes(
  from: Customer,
  to: Customer,
  rules: TravelRules = DEFAULT_TRAVEL_RULES,
): Minutes {
  if (from.id === to.id || from.address === to.address) return rules.sameLocationMinutes
  if (from.district === to.district) return rules.sameDistrictMinutes
  return rules.differentDistrictMinutes
}
