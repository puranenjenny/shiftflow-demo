import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createSeedData } from '../../domain/seedData'
import { AppointmentDetails } from './AppointmentDetails'

const data = createSeedData('2026-12-01')
const appointment = data.appointments[0]!
const customer = data.customers.find((c) => c.id === appointment.customerId)!

describe('customer contact details', () => {
  it('uses non-dialable phone numbers and example.com emails in seed data', () => {
    for (const c of data.customers) {
      expect(c.phone).toContain('XXX')
      expect(c.email).toMatch(/@example\.com$/)
    }
  })

  it('shows contacts to the supervisor only', () => {
    const supervisor = renderToString(
      <AppointmentDetails appointment={appointment} data={data} onClose={() => {}} onEdit={() => {}} onCancelAppointment={() => {}} />,
    )
    const employee = renderToString(<AppointmentDetails appointment={appointment} data={data} onClose={() => {}} />)
    expect(supervisor).toContain(customer.phone)
    expect(supervisor).toContain(customer.email)
    expect(employee).not.toContain(customer.phone)
    expect(employee).not.toContain(customer.email)
  })
})
