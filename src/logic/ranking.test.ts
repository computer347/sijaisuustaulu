import { describe, expect, it } from 'vitest'
import { rankCandidates, rankForSlot, WEIGHTS } from './ranking'
import { cleaner, customer, visit, world } from './testWorld'
import { CLEANERS, WEEK } from '../data/seed'
import { initialState, reducer, worldOf } from '../state/store'

const MON = WEEK[0]
const sickAino = () => reducer(initialState(), { type: 'markSick', cleanerId: 'aino', date: MON, fromMin: 0, at: '08:00' })

describe('ranking (seeded scenarios)', () => {
  it('continuity candidate (Helmi, 5 visits) outranks the closer stranger (Jussi, lives in Tikkurila)', () => {
    const s = sickAino()
    const v = s.visits.find((x) => x.id === 'c01-12-07')!
    const r = rankCandidates(v, worldOf(s), CLEANERS)
    const ids = r.candidates.map((c) => c.cleaner.id)
    expect(ids[0]).toBe('helmi')
    const helmi = r.candidates.find((c) => c.cleaner.id === 'helmi')!
    const jussi = r.candidates.find((c) => c.cleaner.id === 'jussi')!
    expect(jussi.extraTravelMin).toBeLessThan(helmi.extraTravelMin)
    expect(helmi.score).toBeGreaterThan(jussi.score)
    expect(helmi.chips.map((c) => c.text)).toContain('✅ Käynyt asiakkaalla 5 kertaa')
    // the sick cleaner herself is listed as unavailable
    expect(r.blocked.find((b) => b.cleaner.id === 'aino')!.reasons[0].text).toBe('Sairaana')
  })

  it('Jussi is penalised for going over his weekly contract', () => {
    const s = sickAino()
    const v = s.visits.find((x) => x.id === 'c01-12-07')!
    const jussi = rankCandidates(v, worldOf(s), CLEANERS).candidates.find((c) => c.cleaner.id === 'jussi')!
    expect(jussi.chips.map((c) => c.text)).toContain('⚠️ Ylittää viikon sopimustunnit 1,5 h')
    expect(jussi.breakdown.find((b) => b.label.startsWith('Ylitys'))!.points).toBe(-15)
  })

  it('the dog-allergic continuity candidate (Elina) is blocked with a reason', () => {
    const s = sickAino()
    const v = s.visits.find((x) => x.id === 'c02-12-07')!
    const r = rankCandidates(v, worldOf(s), CLEANERS)
    const elina = r.blocked.find((b) => b.cleaner.id === 'elina')!
    expect(elina.reasons.map((x) => x.code)).toEqual(['allergy'])
    expect(r.candidates[0].cleaner.id).toBe('mari')
  })

  it('the late Järvenpää window-cleaning visit has no feasible substitute', () => {
    const s = sickAino()
    const v = s.visits.find((x) => x.id === 'c04-12-07')!
    const r = rankCandidates(v, worldOf(s), CLEANERS)
    expect(r.candidates).toEqual([])
    expect(r.blocked).toHaveLength(CLEANERS.length)
  })

  it('pair visit: the remaining partner is not offered as a candidate', () => {
    const s = sickAino()
    const v = s.visits.find((x) => x.id === 'c03-12-07')!
    const r = rankCandidates(v, worldOf(s), CLEANERS)
    expect([...r.candidates, ...r.blocked].map((c) => c.cleaner.id)).not.toContain('mari')
  })
})

describe('ranking (weights)', () => {
  const D = '2026-12-07'
  const c = customer('x', 'Kallio')

  it('overtime is penalised 10 points per hour', () => {
    const busy = cleaner('busy', 'Kallio', { weeklyContractHours: 10 })
    const free = cleaner('free', 'Kallio', { weeklyContractHours: 10 })
    const visits = [visit('a', 'x', '2026-12-08', 8 * 60, 600, ['busy'])] // 10 h already booked
    const r = rankForSlot({ date: D, start: 9 * 60, durationMin: 120, customer: c }, world([c], visits), [busy, free])
    const b = r.candidates.find((x) => x.cleaner.id === 'busy')!
    expect(b.breakdown.find((l) => l.label.startsWith('Ylitys'))!.points).toBe(-2 * WEIGHTS.perOvertimeHour)
    expect(r.candidates[0].cleaner.id).toBe('free')
  })

  it('continuity bonus is capped', () => {
    const veteran = cleaner('vet', 'Kallio')
    const cust = customer('y', 'Kallio', { visitHistory: [{ cleanerId: 'vet', count: 100 }] })
    const r = rankForSlot({ date: D, start: 9 * 60, durationMin: 60, customer: cust }, world([cust], []), [veteran])
    expect(r.candidates[0].breakdown.find((l) => l.label.startsWith('Tuttu'))!.points).toBe(WEIGHTS.continuityCap)
  })
})
