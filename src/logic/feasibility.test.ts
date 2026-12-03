import { describe, expect, it } from 'vitest'
import { checkFeasibility, type Slot } from './feasibility'
import { cleaner, customer, visit, world } from './testWorld'
import { CLEANERS, CUSTOMERS, SEED_ABSENCES, WEEK, generateVisits } from '../data/seed'

const D = '2026-12-07'
const h = (x: number) => x * 60

describe('feasibility (hard constraints)', () => {
  const kallio = customer('k', 'Kallio')
  const anna = cleaner('anna', 'Kallio')

  it('allows a free cleaner', () => {
    const w = world([kallio], [])
    expect(checkFeasibility(anna, { date: D, start: h(9), durationMin: 120, customer: kallio }, w).ok).toBe(true)
  })

  it('blocks an overlapping visit', () => {
    const w = world([kallio], [visit('v1', 'k', D, h(10), 120, ['anna'])])
    const f = checkFeasibility(anna, { date: D, start: h(11), durationMin: 60, customer: kallio }, w)
    expect(f.ok).toBe(false)
    expect(f.reasons.map((r) => r.code)).toContain('overlap')
  })

  it('blocks when travel from the previous visit is too tight', () => {
    const far = customer('f', 'Järvenpää')
    // previous visit in Järvenpää ends 10:00, Järvenpää → Kallio is 105 min
    const w = world([kallio, far], [visit('v1', 'f', D, h(8), 120, ['anna'])])
    const f = checkFeasibility(anna, { date: D, start: h(11), durationMin: 60, customer: kallio }, w)
    expect(f.reasons.map((r) => r.code)).toEqual(['arrive'])
    // 10:00 + 105 min = 11:45 → OK
    expect(checkFeasibility(anna, { date: D, start: h(11.75), durationMin: 60, customer: kallio }, w).ok).toBe(true)
  })

  it('blocks when the cleaner could not reach the next visit after', () => {
    const far = customer('f', 'Järvenpää')
    const w = world([kallio, far], [visit('v1', 'f', D, h(12), 120, ['anna'])])
    const f = checkFeasibility(anna, { date: D, start: h(10), durationMin: 60, customer: kallio }, w)
    expect(f.reasons.map((r) => r.code)).toEqual(['next'])
  })

  it('blocks a dog allergy when the customer has a dog', () => {
    const dogHome = customer('d', 'Kallio', { pets: ['koira'] })
    const allergic = cleaner('bea', 'Kallio', { allergies: ['koira'] })
    const f = checkFeasibility(allergic, { date: D, start: h(9), durationMin: 60, customer: dogHome }, world([dogHome], []))
    expect(f.reasons.map((r) => r.code)).toEqual(['allergy'])
  })

  it('blocks a missing required skill', () => {
    const windows = customer('w', 'Kallio', { requiredSkills: ['ikkunat'] })
    const f = checkFeasibility(anna, { date: D, start: h(9), durationMin: 60, customer: windows }, world([windows], []))
    expect(f.reasons.map((r) => r.code)).toEqual(['skill'])
    const skilled = cleaner('sami', 'Kallio', { skills: ['ikkunat'] })
    expect(checkFeasibility(skilled, { date: D, start: h(9), durationMin: 60, customer: windows }, world([windows], [])).ok).toBe(true)
  })

  it('blocks a sick cleaner (from the given time) and visits outside 07–18', () => {
    const w = world([kallio], [], [{ id: 'a', cleanerId: 'anna', date: D, fromMin: h(12), kind: 'sairas' }])
    const slot = (start: number, dur = 60): Slot => ({ date: D, start, durationMin: dur, customer: kallio })
    expect(checkFeasibility(anna, slot(h(9)), w).ok).toBe(true)
    expect(checkFeasibility(anna, slot(h(13)), w).reasons[0].code).toBe('absent')
    expect(checkFeasibility(anna, slot(h(17.5)), world([kallio], [])).reasons[0].code).toBe('dayBounds')
  })
})

describe('seed data', () => {
  it('every seeded visit is feasible for its own cleaners', () => {
    const visits = generateVisits()
    const w = world(CUSTOMERS, visits, SEED_ABSENCES)
    for (const v of visits) {
      const c = CUSTOMERS.find((x) => x.id === v.customerId)!
      for (const id of v.cleanerIds) {
        const cl = CLEANERS.find((x) => x.id === id)!
        const f = checkFeasibility(cl, { date: v.date, start: v.start, durationMin: v.durationMin, customer: c, excludeVisitId: v.id }, w)
        expect(f.reasons, `${v.id} / ${id}`).toEqual([])
      }
    }
  })

  it('covers the whole demo week', () => {
    const dates = new Set(generateVisits().map((v) => v.date))
    expect([...dates].sort()).toEqual(WEEK)
  })
})
