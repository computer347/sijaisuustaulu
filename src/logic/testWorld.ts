import type { Absence, Cleaner, Customer, Visit } from '../types'
import type { World } from './feasibility'

/** Small helpers for building hand-made test worlds. */
export function cleaner(id: string, homeArea: string, extra: Partial<Cleaner> = {}): Cleaner {
  return { id, name: `${id[0].toUpperCase()}${id.slice(1)} Testinen`, homeArea, skills: [], allergies: [], weeklyContractHours: 30, ...extra }
}

export function customer(id: string, area: string, extra: Partial<Customer> = {}): Customer {
  return { id, name: `Asiakas ${id}`, area, address: 'Testitie 1', pets: [], requiredSkills: [], accessNote: 'Asiakas kotona', regularCleanerIds: [], visitHistory: [], ...extra }
}

export function visit(id: string, customerId: string, date: string, start: number, durationMin: number, cleanerIds: string[]): Visit {
  return { id, customerId, date, start, durationMin, cleanerIds, status: 'normal', original: { date, start, durationMin, cleanerIds }, missingCleanerIds: [] }
}

export function world(customers: Customer[], visits: Visit[], absences: Absence[] = []): World {
  return { customers, visits, absences }
}
