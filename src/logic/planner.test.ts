import { describe, expect, it } from 'vitest'
import { planGreedy, planOpenVisits } from './planner'
import { checkFeasibility } from './feasibility'
import { cleaner, customer, visit, world } from './testWorld'
import { CLEANERS, WEEK } from '../data/seed'
import { FLU_DAY, initialState, reducer, worldOf } from '../state/store'

const h = (x: number) => x * 60
const D = '2026-12-07'

describe('planner (Kata kaikki)', () => {
  it('beats one-at-a-time when the best person for an early visit is the only fit for a later one', () => {
    // early visit: X or Y can do it (X slightly better). Late visit: only X fits (Y is allergic to the cat).
    const early = customer('e', 'Kallio')
    const late = customer('l', 'Kallio', { pets: ['kissa'] })
    const x = cleaner('x', 'Kallio')
    const y = cleaner('y', 'Pasila', { allergies: ['kissa'] })
    const sick = cleaner('s', 'Kallio')
    const v1 = { ...visit('v1', 'e', D, h(9), 120, []), status: 'uncovered' as const, missingCleanerIds: ['s'] }
    const v2 = { ...visit('v2', 'l', D, h(10), 120, []), status: 'uncovered' as const, missingCleanerIds: ['s'] }
    const w = world([early, late], [v1, v2], [{ id: 'a', cleanerId: 's', date: D, fromMin: 0, kind: 'sairas' }])
    const greedy = planGreedy([v1, v2], w, [x, y, sick], [D])
    const plan = planOpenVisits([v1, v2], w, [x, y, sick], [D])
    expect(greedy.items.map((i) => `${i.kind}:${i.cleanerIds}`)).toEqual(['assign:x', 'open:'])
    expect(plan.items.map((i) => `${i.kind}:${i.cleanerIds}`)).toEqual(['assign:y', 'assign:x'])
    expect(plan.value).toBeGreaterThan(greedy.value)
  })

  it('seeded flu day: covers more visits than one at a time, and every step is feasible when applied in order', () => {
    let s = reducer(initialState(), { type: 'scenarioFlu', at: '7.45' })
    const open = s.visits.filter((v) => v.status === 'uncovered')
    expect(open).toHaveLength(6)
    const plan = planOpenVisits(open, worldOf(s), CLEANERS, WEEK)
    const greedy = planGreedy(open, worldOf(s), CLEANERS, WEEK)
    expect(plan.covered).toBeGreaterThan(greedy.covered)
    expect(plan.open).toBe(0)

    // apply step by step and re-check hard constraints against the evolving schedule
    for (const item of plan.items) {
      const w = worldOf(s)
      const v = s.visits.find((x) => x.id === item.visitId)!
      const c = w.customers.find((x) => x.id === v.customerId)!
      const slot = item.kind === 'move' ? { date: item.date!, start: item.start!, durationMin: v.original.durationMin } : { date: v.date, start: v.start, durationMin: v.durationMin }
      for (const id of item.cleanerIds) {
        expect(checkFeasibility(CLEANERS.find((x) => x.id === id)!, { ...slot, customer: c, excludeVisitId: v.id }, w).reasons, `${v.id} → ${id}`).toEqual([])
      }
      if (item.kind === 'assign') s = reducer(s, { type: 'assign', visitId: v.id, cleanerId: item.cleanerIds[0], at: '' })
      if (item.kind === 'move') s = reducer(s, { type: 'reschedule', visitId: v.id, date: item.date!, start: item.start!, cleanerIds: item.cleanerIds, at: '' })
    }
    expect(s.visits.filter((v) => v.status === 'uncovered')).toHaveLength(0)
  })

  it('uses "do it alone" for a pair visit when that fits', () => {
    const s = reducer(initialState(), { type: 'markSick', cleanerId: 'aino', date: WEEK[0], fromMin: 0, at: '' })
    const pair = s.visits.find((v) => v.id === 'c03-12-07')!
    const plan = planOpenVisits([pair], worldOf(s), CLEANERS, WEEK)
    expect(plan.items[0]).toMatchObject({ kind: 'solo', cleanerIds: ['mari'] })
  })

  it('flu scenario marks the three cleaners sick on Thursday', () => {
    const s = reducer(initialState(), { type: 'scenarioFlu', at: '' })
    expect(s.selectedDate).toBe(FLU_DAY.date)
    expect(s.absences.filter((a) => a.kind === 'sairas').map((a) => a.cleanerId).sort()).toEqual([...FLU_DAY.cleanerIds].sort())
  })
})
