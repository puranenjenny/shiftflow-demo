/** Feedback (errors or success text) that is only valid for the form values it was produced for. */
export interface KeyedFeedback<T> {
  key: string
  value: T
}

export const formKey = (customerId: string, date: string, start: string, end: string, employeeId: string) =>
  [customerId, date, start, end, employeeId].join('|')

/** Returns the stored feedback only while the form values still match; otherwise the empty value. */
export function currentFeedback<T>(stored: KeyedFeedback<T>, key: string, empty: T): T {
  return stored.key === key ? stored.value : empty
}
