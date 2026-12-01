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
      role: 'Siivooja',
      workingHours: shifts(MON_FRI, hm(7), hm(15)),
      breakWindow: { startMinutes: hm(11), endMinutes: hm(11, 30) },
    },
    {
      id: 'emp-mika',
      name: 'Mika Korhonen',
      role: 'Siivooja',
      workingHours: shifts(MON_FRI, hm(8), hm(16)),
      breakWindow: { startMinutes: hm(12), endMinutes: hm(12, 30) },
    },
    {
      id: 'emp-sari',
      name: 'Sari Lehtonen',
      role: 'Siivooja (iltavuoro)',
      workingHours: shifts(MON_FRI, hm(12), hm(20)),
      breakWindow: { startMinutes: hm(15, 30), endMinutes: hm(16) },
    },
    {
      id: 'emp-joonas',
      name: 'Joonas Mäkelä',
      role: 'Siivooja',
      workingHours: shifts([1, 2, 3, 4, 5], hm(8), hm(16)),
      breakWindow: { startMinutes: hm(12), endMinutes: hm(12, 30) },
    },
    {
      id: 'emp-liisa',
      name: 'Liisa Heikkinen',
      role: 'Siivooja (osa-aikainen)',
      workingHours: shifts([0, 1, 2, 4], hm(9), hm(15)),
      breakWindow: { startMinutes: hm(11, 30), endMinutes: hm(12) },
    },
  ]

  const customers: Customer[] = [
    { id: 'cus-kallio', name: 'Kalliolan Toimistotalo', address: 'Esimerkkikatu 10', district: 'Kallio' },
    { id: 'cus-kamppi', name: 'Hammaslääkäri Esimerkki', address: 'Mallikuja 4', district: 'Kamppi' },
    { id: 'cus-pasila', name: 'Asunto Oy Pasilan Piha', address: 'Testitie 22', district: 'Pasila' },
    { id: 'cus-hertsi', name: 'Päiväkoti Satumetsä', address: 'Demopolku 7', district: 'Herttoniemi' },
    { id: 'cus-munkki', name: 'Asianajotoimisto Malli', address: 'Näytekatu 15', district: 'Munkkiniemi' },
    { id: 'cus-vuosaari', name: 'Kuntosali Voimapiste', address: 'Harjoitustie 3', district: 'Vuosaari' },
  ]

  const apt = (
    id: string,
    employeeId: string,
    customerId: string,
    offset: number,
    start: number,
    end: number,
    service: string,
  ): CleaningAppointment => ({
    id: `apt-${id}`,
    employeeId,
    customerId,
    date: day(offset),
    startMinutes: start,
    endMinutes: end,
    service,
    status: 'scheduled',
  })

  const appointments: CleaningAppointment[] = [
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
    apt('s1', 'emp-sari', 'cus-munkki', 0, hm(12, 30), hm(15, 30), 'Toimistosiivous'),
    apt('s3', 'emp-sari', 'cus-kallio', 3, hm(17), hm(20), 'Iltasiivous'),
    // Joonas
    apt('j1', 'emp-joonas', 'cus-hertsi', 1, hm(8), hm(11), 'Päiväkodin siivous'),
    apt('j2', 'emp-joonas', 'cus-hertsi', 2, hm(12, 30), hm(16), 'Päiväkodin siivous'),
    apt('j3', 'emp-joonas', 'cus-vuosaari', 3, hm(9), hm(11, 30), 'Pukuhuoneiden siivous'),
    apt('j4', 'emp-joonas', 'cus-pasila', 5, hm(8), hm(12), 'Porrassiivous'),
    // Liisa
    apt('l1', 'emp-liisa', 'cus-vuosaari', 0, hm(9), hm(11, 30), 'Pukuhuoneiden siivous'),
    apt('l2', 'emp-liisa', 'cus-kamppi', 2, hm(9, 30), hm(11, 30), 'Vastaanottotilojen siivous'),
    apt('l3', 'emp-liisa', 'cus-munkki', 2, hm(12), hm(15), 'Perussiivous'),
    apt('l4', 'emp-liisa', 'cus-pasila', 4, hm(12), hm(15), 'Porrassiivous'),
  ]

  const absences: EmployeeAbsence[] = [
    {
      id: 'abs-sari-wed',
      employeeId: 'emp-sari',
      startDate: day(2),
      endDate: day(2),
      reason: 'Sairauspoissaolo',
    },
  ]

  return { employees, customers, appointments, absences, replacementRequests: [] }
}
