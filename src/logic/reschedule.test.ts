import { describe, expect, it } from 'vitest'
import { findRescheduleSlots } from './reschedule'
import { checkFeasibility } from './feasibility'
import { CLEANERS, CUSTOMERS, WEEK } from '../data/seed'
import { initialState, reducer, worldOf } from '../state/store'

describe('reschedule', () => {
  const s = reducer(initialState(), { type: 'markSick', cleanerId: 'aino', date: WEEK[0], fromMin: 0, at: '08:00' })
  const v = s.visits.find((x) => x.id === 'c04-12-07')!
  const w = worldOf(s)
  const slots = findRescheduleSlots(v, w, CLEANERS, WEEK)

  it('returns at most 3 slots, sorted by time', () => {
    expect(slots.length).toBeGreaterThan(0)
    expect(slots.length).toBeLessThanOrEqual(3)
    const keys = slots.map((o) => `${o.date} ${String(o.start).padStart(4, '0')}`)
    expect([...keys].sort()).toEqual(keys)
    expect(slots.every((o) => o.date > v.date)).toBe(true)
  })

  it('every slot is feasible', () => {
    const customer = CUSTOMERS.find((c) => c.id === v.customerId)!
    for (const o of slots) {
      for (const id of o.cleanerIds) {
        const f = checkFeasibility(CLEANERS.find((c) => c.id === id)!, { date: o.date, start: o.start, durationMin: v.original.durationMin, customer, excludeVisitId: v.id }, w)
        expect(f.reasons).toEqual([])
      }
    }
  })

  it('prefers the regular cleaner after a one-day absence', () => {
    expect(slots[0]).toMatchObject({ date: WEEK[1], cleanerIds: ['aino'], regular: true })
  })
})
