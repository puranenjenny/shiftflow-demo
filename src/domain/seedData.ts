import { addDays, hm, startOfWeek } from './dates'
import type {
  CleaningAppointment,
  Customer,
  Employee,
  EmployeeAbsence,
  IsoDate,
  ReplacementRequest,
  WorkingHours,
  Weekday,
} from './types'

export interface DemoData {
  employees: Employee[]
  customers: Customer[]
  appointments: CleaningAppointment[]
  absences: EmployeeAbsence[]
  replacementRequests: ReplacementRequest[]
}

function shifts(days: Weekday[], start: number, end: number): WorkingHours[] {
  return days.map((weekday) => ({ weekday, startMinutes: start, endMinutes: end }))
}

const MON_FRI: Weekday[] = [0, 1, 2, 3, 4]

/*
 * Demo scenarios (week of `today`, Mon = day 0). All data is fictional.
 *
 * If Aino Virtanen becomes unavailable on Wednesday:
 *  - 08:00–10:00 (Kallio): Mika and Joonas are suitable (multiple substitutes).
 *    Mika's next job starts exactly 30 min after it ends (Kallio -> Pasila),
 *    Liisa starts work too late, Sari works afternoons and is absent.
 *  - 13:00–15:00 (Vuosaari): no suitable substitute. Mika, Joonas and Liisa
 *    have overlapping appointments, Sari is absent.
 */
export function createSeedData(today: IsoDate): DemoData {
  const monday = startOfWeek(today)
  const day = (offset: number): IsoDate => addDays(monday, offset)

  const employees: Employee[] = [
    {
      id: 'emp-aino',
      name: 'Aino Virtanen',
      phone: '040 XXX 0001',
      role: 'Siivooja',
      workingHours: shifts(MON_FRI, hm(7), hm(15)),
    },
    {
      id: 'emp-mika',
      name: 'Mika Korhonen',
      phone: '040 XXX 0002',
      role: 'Siivooja',
      workingHours: shifts(MON_FRI, hm(8), hm(16)),
    },
    {
      id: 'emp-sari',
      name: 'Sari Lehtonen',
      phone: '040 XXX 0003',
      role: 'Siivooja (iltavuoro)',
      // Wed–Sun evening shifts; Monday and Tuesday off.
      workingHours: shifts([2, 3, 4, 5, 6], hm(12), hm(20)),
    },
    {
      id: 'emp-joonas',
      name: 'Joonas Mäkelä',
      phone: '040 XXX 0004',
      role: 'Siivooja',
      workingHours: shifts([1, 2, 3, 4, 5], hm(8), hm(16)),
    },
    {
      id: 'emp-liisa',
      name: 'Liisa Heikkinen',
      phone: '040 XXX 0005',
      role: 'Siivooja (osa-aikainen)',
      // Part-time: Mon, Tue, Wed, Fri and Sun.
      workingHours: shifts([0, 1, 2, 4, 6], hm(9), hm(15)),
    },
  ]

  const customers: Customer[] = [
    { id: 'cus-kallio', name: 'Kalliolan Toimistotalo', address: 'Esimerkkikatu 10', phone: '09 XXX 0101', email: 'yhteys.kallio@example.com', district: 'Kallio' },
    { id: 'cus-kamppi', name: 'Hammaslääkäriasema Hymykaari', address: 'Mallikuja 4', phone: '09 XXX 0102', email: 'yhteys.kamppi@example.com', district: 'Kamppi' },
    { id: 'cus-pasila', name: 'Asunto Oy Pasilan Piha', address: 'Testitie 22', phone: '09 XXX 0103', email: 'yhteys.pasila@example.com', district: 'Pasila' },
    { id: 'cus-hertsi', name: 'Päiväkoti Satumetsä', address: 'Demopolku 7', phone: '09 XXX 0104', email: 'yhteys.hertsi@example.com', district: 'Herttoniemi' },
    { id: 'cus-munkki', name: 'Asianajotoimisto Lakipolku', address: 'Näytekatu 15', phone: '09 XXX 0105', email: 'yhteys.munkki@example.com', district: 'Munkkiniemi' },
    { id: 'cus-vuosaari', name: 'Kuntosali Voimapiste', address: 'Harjoitustie 3', phone: '09 XXX 0106', email: 'yhteys.vuosaari@example.com', district: 'Vuosaari' },
  ]

  const weekAppointments = (week: number): CleaningAppointment[] => {
  const apt = (
    id: string,
    employeeId: string,
    customerId: string,
    offset: number,
    start: number,
    end: number,
    service: string,
  ): CleaningAppointment => ({
    id: week === 0 ? `apt-${id}` : `apt-${id}-w${week + 1}`,
    employeeId,
    customerId,
    date: day(offset + 7 * week),
    startMinutes: start,
    endMinutes: end,
    service,
    status: 'scheduled',
  })

  return [
    // Aino
    apt('a1', 'emp-aino', 'cus-kallio', 0, hm(7, 30), hm(9, 30), 'Toimistosiivous'),
    apt('a3', 'emp-aino', 'cus-kamppi', 1, hm(8), hm(10), 'Vastaanottotilojen siivous'),
    apt('a4', 'emp-aino', 'cus-kallio', 2, hm(8), hm(10), 'Toimistosiivous'),
    apt('a5', 'emp-aino', 'cus-vuosaari', 2, hm(13), hm(15), 'Pukuhuoneiden siivous'),
    apt('a6', 'emp-aino', 'cus-munkki', 3, hm(7, 30), hm(10, 30), 'Perussiivous'),
    apt('a7', 'emp-aino', 'cus-hertsi', 4, hm(9), hm(11), 'Päiväkodin siivous'),
    // Mika
    apt('m1', 'emp-mika', 'cus-kamppi', 0, hm(8), hm(10), 'Vastaanottotilojen siivous'),
    apt('m3', 'emp-mika', 'cus-pasila', 2, hm(10, 30), hm(12), 'Porrassiivous'),
    apt('m4', 'emp-mika', 'cus-vuosaari', 2, hm(13), hm(16), 'Perussiivous'),
    apt('m5', 'emp-mika', 'cus-munkki', 3, hm(8), hm(12), 'Toimistosiivous'),
    // Sari
    apt('s1', 'emp-sari', 'cus-munkki', 5, hm(12, 30), hm(15, 30), 'Toimistosiivous'),
    apt('s3', 'emp-sari', 'cus-kallio', 3, hm(17), hm(20), 'Iltasiivous'),
    apt('s4', 'emp-sari', 'cus-hertsi', 6, hm(13), hm(15, 30), 'Päiväkodin siivous'),
    // Joonas
    apt('j1', 'emp-joonas', 'cus-hertsi', 1, hm(8), hm(11), 'Päiväkodin siivous'),
    apt('j2', 'emp-joonas', 'cus-hertsi', 2, hm(12, 30), hm(16), 'Päiväkodin siivous'),
    apt('j3', 'emp-joonas', 'cus-vuosaari', 3, hm(9), hm(11, 30), 'Pukuhuoneiden siivous'),
    apt('j4', 'emp-joonas', 'cus-pasila', 5, hm(8), hm(12), 'Porrassiivous'),
    // Liisa
    apt('l1', 'emp-liisa', 'cus-vuosaari', 0, hm(9), hm(11, 30), 'Pukuhuoneiden siivous'),
    apt('l2', 'emp-liisa', 'cus-kamppi', 2, hm(9), hm(11), 'Vastaanottotilojen siivous'),
    apt('l3', 'emp-liisa', 'cus-munkki', 2, hm(12), hm(15), 'Perussiivous'),
    apt('l4', 'emp-liisa', 'cus-pasila', 4, hm(12), hm(15), 'Porrassiivous'),
    apt('l5', 'emp-liisa', 'cus-kamppi', 6, hm(12), hm(15), 'Vastaanottotilojen siivous'),
  ]
  }

  // The same weekly pattern is seeded for the current and the next week, so next week's Wednesday
  // (always in the future) can be used for the absence scenarios on any weekday.
  const appointments = [...weekAppointments(0), ...weekAppointments(1)]

  const absences: EmployeeAbsence[] = [0, 1].map((week) => ({
    id: week === 0 ? 'abs-sari-wed' : `abs-sari-wed-w${week + 1}`,
    employeeId: 'emp-sari',
    startDate: day(2 + 7 * week),
    endDate: day(2 + 7 * week),
    category: 'sick',
  }))

  return { employees, customers, appointments, absences, replacementRequests: [] }
}
