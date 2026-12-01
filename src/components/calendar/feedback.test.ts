import { describe, expect, it } from 'vitest'
import { currentFeedback, formKey } from './feedback'

describe('form feedback lifecycle', () => {
  const key = formKey('c1', '2026-03-02', '11:30', '12:30', 'e1')
  const success = { key, value: 'Käynti on lisätty kalenteriin.' }

  it('shows feedback while the values are unchanged', () => expect(currentFeedback(success, key, '')).toBe(success.value))

  it.each([
    ['customer', formKey('c2', '2026-03-02', '11:30', '12:30', 'e1')],
    ['date', formKey('c1', '2026-03-03', '11:30', '12:30', 'e1')],
    ['start', formKey('c1', '2026-03-02', '11:00', '12:30', 'e1')],
    ['end', formKey('c1', '2026-03-02', '11:30', '13:00', 'e1')],
    ['employee', formKey('c1', '2026-03-02', '11:30', '12:30', 'e2')],
  ])('hides outdated feedback when the %s changes', (_field, changed) =>
    expect(currentFeedback(success, changed, '')).toBe(''))

  it('hides feedback again if the user types the old value back only after a change was made elsewhere', () => {
    expect(currentFeedback({ key: '', value: ['x'] }, key, [])).toEqual([])
  })
})
