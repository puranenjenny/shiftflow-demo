import { describe, expect, it } from 'vitest'
import { absenceSavedDetail } from './messages'

describe('absenceSavedDetail', () => {
  it('handles zero affected appointments', () => {
    expect(absenceSavedDetail(0, 'supervisor')).toBe('Poissaolo ei vaikuta yhteenkään käyntiin.')
  })

  it('uses singular and plural wording', () => {
    expect(absenceSavedDetail(1, 'supervisor')).toContain('1 käyntiin, jolle on etsitty sijaista')
    expect(absenceSavedDetail(2, 'supervisor')).toContain('2 käyntiin, joille on etsitty sijaisia')
  })

  it('adds the employee reassurance only for employees', () => {
    expect(absenceSavedDetail(2, 'employee')).toContain('Sinun ei tarvitse etsiä sijaista itse.')
    expect(absenceSavedDetail(2, 'supervisor')).not.toContain('Sinun')
  })
})
